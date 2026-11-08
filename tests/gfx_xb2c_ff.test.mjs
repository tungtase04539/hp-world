import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from 'three';
import { fixture, families, catalog } from './fixtures/gfx_xb2a/inputs.mjs';
import { buildBuildingChunks } from '../js/gfx/kits/lod0.js';
import { buildLod1Chunks } from '../js/gfx/kits/lod1.js';
import { buildLod2Chunks } from '../js/gfx/kits/lod2.js';
import { planCards } from '../tools/gfx/bake_kit_cards.mjs';
import { createKitCellBatch } from '../js/gfx/kits/batch.js';
import { createMaterialLibrary } from '../js/gfx/materials/library.js';
import { kitCacheKey } from '../js/gfx/kits/cache.js';
register('./fixtures/gfx_xb2c/ff_loader.mjs', import.meta.url);
const runtime = await import('../js/gfx/kits/runtime.js?ff-test');

test('world depth warm reaches hidden parents and restores their state after a draw failure', () => {
  const scene = new T.Scene(), parent = new T.Group(), mesh = new T.Mesh(new T.BoxGeometry());
  parent.visible = false; mesh.visible = false; parent.add(mesh); scene.add(parent);
  const light = new T.DirectionalLight(); light.castShadow = true; scene.add(light);
  const camera = light.shadow.camera.clone(), matrix = light.shadow.matrix.clone();
  const renderer = { shadowMap: { needsUpdate: false }, render() {
    assert.equal(parent.visible, true); assert.equal(mesh.visible, true);
    assert.equal(mesh.frustumCulled, false);
    assert.equal(light.shadow.camera.left, -6000);
    light.shadow.matrix.makeTranslation(1, 2, 3);
    throw Error('injected draw failure');
  } };
  assert.throws(() => runtime.testWorldDepth({ scene, renderer }, new T.PerspectiveCamera()), /injected draw failure/);
  assert.equal(parent.visible, false); assert.equal(mesh.visible, false);
  assert.equal(mesh.frustumCulled, true);
  for (const key of ['left', 'right', 'top', 'bottom', 'near', 'far'])
    assert.equal(light.shadow.camera[key], camera[key]);
  assert.deepEqual(light.shadow.camera.projectionMatrix.elements, camera.projectionMatrix.elements);
  assert.deepEqual(light.shadow.matrix.elements, matrix.elements);
  assert.equal(renderer.shadowMap.needsUpdate, true);
  mesh.geometry.dispose(); mesh.material.dispose();
});

// Three r186 supplies position/normal/uv even when a shader does not use them.
// Batched transforms and morphs are texture-backed; an instance matrix is four
// locations, instanceColor one, and skinIndex/skinWeight one each.
function locations(g, { instanced = false, color = false, skin = false } = {}) {
  const attributes = new Map(['position', 'normal', 'uv'].map(name => [name, 1]));
  for (const [name, a] of Object.entries(g.attributes)) attributes.set(name, Math.ceil(a.itemSize / 4));
  if (instanced) attributes.set('instanceMatrix', 4);
  if (color) attributes.set('instanceColor', 1);
  if (skin) { attributes.set('skinIndex', 1); attributes.set('skinWeight', 1); }
  return [...attributes.values()].reduce((a, b) => a + b, 0);
}

test('every real kit geometry layout/profile/LOD fits sixteen attribute locations including Three defaults', async () => {
  runtime.testSession({ THREE: T });
  const inputs = families.map(f => fixture(f));
  const cards = await planCards({ inputs, materials: catalog });
  const rows = [];
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    const library = createMaterialLibrary({ profile, catalog, capacities: 1 });
    await library.ready;
    runtime.testSession({ THREE: T, library });
    for (const input of inputs) {
    const builds = [buildBuildingChunks(input, { profile, catalog }),
      buildLod1Chunks(input, { profile, catalog, cards }), buildLod2Chunks(input, { profile, catalog })];
    for (const [lod, build] of builds.entries()) for (const chunk of [...build.chunks, build.emit].filter(c => c?.tris)) {
      const g = runtime.testGeometry(chunk);
      if (!['emit', 'card', 'lod2'].includes(chunk.kind)) {
        runtime.testBatchLibrary(chunk.kind).prepare(g);
        assert.ok(g.hasAttribute('gfxLayer'), 'include the real XB3 default feeds');
      }
      for (const variant of ['Mesh', 'BatchedMesh', 'InstancedMesh', 'InstancedMesh+color']) {
        const count = locations(g, { instanced: variant.startsWith('InstancedMesh'), color: variant.endsWith('+color') });
        rows.push({ profile, family: input.kitRaw.family, lod, kind: chunk.kind, variant, count });
        assert.ok(count <= 16, JSON.stringify(rows.at(-1)));
      }
      if (chunk.kind === 'emit') assert.ok(locations(g, { instanced: true, color: true, skin: true }) <= 16);
      g.dispose();
    }
    }
    library.dispose();
  }
  assert.ok(rows.length > 1000, 'test must cover real family builders');
});

test('citygen keeps a legacy building until its published kit programs are runnable', () => {
  const state = { on: true, D: { dead: new Uint8Array(3) }, table: { kitAt: () => 'tube_old' },
    selected: new Set(), runnable: new Set(), records: new Map(), loaded: new Map(),
    fades: new Set(), requested: new Set(), slice: [], ticks: [], geoBytes: 0, fallback: new Map() };
  runtime.testSession(state);
  assert.equal(runtime.kitsSkip(1), false, 'uncompiled material suppressed legacy geometry');
  assert.ok(state.selected.has(1));
  state.runnable.add(1);
  assert.equal(runtime.kitsSkip(1), true);
  state.runnable.delete(1);
  state.fallback.set(1, 'LINK_STATUS=false');
  assert.equal(runtime.kitsSkip(1), false);
  assert.equal(runtime.kitsState().fallback.buildings, 1);
});

test('spawn work joins exactly once and never publishes before the renderer barrier', async () => {
  let resolveBuild, builds = 0, reads = 0, writes = 0;
  const state = { on: true, initialized: true, awaitingWarm: true, hourUniform: { value: 19.5 },
    signature: {}, profile: 'T3', worker: null, queue: [], cacheAPI: { kitCacheKey },
    cache: { get: async () => { reads++; return null; }, put: async () => { writes++; } },
    workerAPI: { buildKitSteps: function* () { builds++; return { entries: [], chunks: [] }; } },
    scheduler: { run: gen => new Promise(resolve => { resolveBuild = () => resolve(gen.next().value); }) } };
  runtime.testSession(state);
  const job = { op: 'lod2', cell: '0,0', entries: [] };
  state.queue.push(job);
  const first = runtime.testPrepareJob(job);
  await Promise.resolve();
  assert.equal(runtime.testPrepareJob(job), first, 'reuse the in-flight worker/cache result');
  await runtime.testDrain();
  assert.equal(state.queue.length, 1, 'drain must not publish before kit warm has finished');
  resolveBuild();
  assert.deepEqual(await first, { entries: [], chunks: [] });
  assert.equal(reads, 1); assert.equal(builds, 1); assert.equal(writes, 1);
});

test('real emit batches retain packed window identities through every flush and both draw paths', () => {
  const input = fixture('tube_old'), chunk = buildBuildingChunks(input, { profile: 'T3', catalog }).emit;
  assert.ok(chunk.tris > 0);
  runtime.testSession({ THREE: T, library: {} });
  for (const multiDraw of [false, true]) {
    const batch = createKitCellBatch({ THREE: T, library: runtime.testBatchLibrary('emit'),
      profile: 'T3', cell: { tx: 0, tz: 0 }, poolKey: chunk.poolKey, kind: 'emit', multiDraw,
      capacity: { vertices: chunk.positions.length / 3, indices: chunk.index.length, buildings: 1 },
      emitMaterial: new T.MeshBasicMaterial() });
    batch.add('test', chunk); batch.flush();
    const identity = batch.mesh.geometry.getAttribute('kitIdentity');
    for (let i = 0; i < chunk.kitBld.length; i++) {
      assert.equal(identity.getX(i), chunk.kitBld[i]);
      assert.equal(identity.getY(i), chunk.kitWin[i]);
      assert.equal(identity.getZ(i), chunk.kitWinFB[i * 2]);
      assert.equal(identity.getW(i), chunk.kitWinFB[i * 2 + 1]);
    }
    const bytes = identity.array.slice();
    batch.setVisible('test', true); batch.flush();
    assert.deepEqual(batch.mesh.geometry.getAttribute('kitIdentity').array, bytes);
    assert.ok(locations(batch.mesh.geometry, { instanced: true, color: true, skin: true }) <= 16);
    batch.dispose(); batch.mesh.material.dispose();
  }
});

test('a failed actual kit link preserves legacy coverage and reports building fallback', async () => {
  const old = window.__hp, scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const program = { name: 'forced kit failure', cacheKey: 'fail', program: {},
    diagnostics: { runnable: false }, getAttributes: () => ({ position: { locationSize: 1 } }) };
  const renderer = { properties: { get: () => ({ programs: new Map([['fail', program]]) }) },
    getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => {},
    getContext: () => ({ LINK_STATUS: 35714, getProgramParameter: () => false, getProgramInfoLog: () => 'forced failure' }) };
  const geometry = new T.BoxGeometry(), chunk = { kind: 'lod2', tris: geometry.index.count / 3,
    index: geometry.index.array, positions: geometry.attributes.position.array, normals: geometry.attributes.normal.array,
    uvs: geometry.attributes.uv.array, kitBld: new Float32Array(24).fill(10), bytes: 0 };
  const state = { on: true, THREE: T, root: new T.Group(), profile: 'T1', shadowOn: false,
    programDiagnostics: new Map(), runnable: new Set(), fallback: new Map(), legacyBuffers: new WeakMap(),
    records: new Map([[1, { index: 1, rec: { id: 'failed-kit' }, available: new Set(), initial: false }]]),
    selected: new Set(), loaded: new Map(),
    fades: new Set(), requested: new Set(), slice: [], ticks: [], geoBytes: 0,
    D: { dead: new Uint8Array(2) }, table: { kitAt: () => 'tube_old' },
    coverageBytes: new Uint8Array(3), coverage: new T.DataTexture(new Uint8Array(3), 3, 1),
    fadeBytes: new Uint8Array(3), fade: new T.DataTexture(new Uint8Array(3), 3, 1),
    lod2Material: new T.MeshBasicMaterial(), facade: {}, scheduler: { run: async gen => { for (const _ of gen) {} } },
    library: { tick: () => 0, release() {}, stats: () => ({ MiB: 0 }) } };
  window.__hp = { renderer, scene, camera };
  try {
    runtime.testSession(state);
    await assert.rejects(runtime.testPublish({ op: 'lod2', cell: '0,0', entries: [{ index: 1 }],
      chunks: [chunk], groups: [{ chunk }] }, 'lod2:0,0'), /not runnable/);
    assert.equal(runtime.kitsSkip(1), false);
    assert.equal(state.coverageBytes[2], 0, 'coverage uses RB index + 1');
    assert.equal(state.root.children.length, 0);
    assert.equal(runtime.kitsState().fallback.buildings, 1);
    assert.equal(runtime.kitsState().programDiagnostics[0].runnable, false);
  } finally { window.__hp = old; geometry.dispose(); state.lod2Material.dispose(); state.coverage.dispose(); state.fade.dispose(); }
});

test('a compiled distant shell keeps nearby legacy shops until their requested detail is resident', async () => {
  const old = window.__hp, scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const program = { name: 'valid distant shell', cacheKey: 'shell', program: {},
    diagnostics: { runnable: true }, getAttributes: () => ({ position: { locationSize: 1 } }) };
  const renderer = { properties: { get: () => ({ programs: new Map([['shell', program]]) }) },
    getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => {},
    getContext: () => ({ LINK_STATUS: 35714, getProgramParameter: () => true, getProgramInfoLog: () => '' }) };
  const geometry = new T.BoxGeometry(), chunk = { kind: 'lod2', tris: geometry.index.count / 3,
    index: geometry.index.array, positions: geometry.attributes.position.array, normals: geometry.attributes.normal.array,
    uvs: geometry.attributes.uv.array, kitBld: new Float32Array(24).fill(10), bytes: 0 };
  const entry = { index: 1, rec: { id: 'nearby-night-shop' }, available: new Set(), initial: false, desired: 0 };
  const state = { on: true, THREE: T, root: new T.Group(), profile: 'T1', shadowOn: false,
    programDiagnostics: new Map(), runnable: new Set(), fallback: new Map(),
    records: new Map([[1, entry]]), selected: new Set(), loaded: new Map(),
    fades: new Set(), requested: new Set(), slice: [], ticks: [], geoBytes: 0,
    D: { dead: new Uint8Array(2) }, table: { kitAt: () => 'tube_old' },
    coverageBytes: new Uint8Array(3), coverage: new T.DataTexture(new Uint8Array(3), 3, 1),
    fadeBytes: new Uint8Array(3), fade: new T.DataTexture(new Uint8Array(3), 3, 1),
    lod2Material: new T.MeshBasicMaterial(), scheduler: { run: async gen => { for (const _ of gen) {} } },
    library: { tick: () => 0, release() {}, stats: () => ({ MiB: 0 }) } };
  window.__hp = { renderer, scene, camera };
  try {
    runtime.testSession(state);
    await runtime.testPublish({ op: 'lod2', cell: '0,0', entries: [{ index: 1 }],
      chunks: [chunk], groups: [{ chunk }] }, 'lod2:0,0');
    assert.equal(runtime.kitsSkip(1), false, 'a distant box hid a nearby shop before its detailed facade existed');
    assert.equal(state.coverageBytes[2], 0);
    assert.equal(entry.initial, false);
    assert.equal(state.loaded.get('lod2:0,0').group.children[0].visible, false, 'shell occludes the legacy front');
    entry.desired = 2; runtime.testStartFade(entry);
    assert.equal(entry.level, 2); assert.equal(entry.initial, true);
    assert.equal(runtime.kitsSkip(1), true, 'a far shell can replace legacy when LOD2 is actually requested');
    entry.initial = false; entry.desired = 1; entry.available = new Set([0]);
    runtime.testStartFade(entry);
    assert.equal(entry.initial, true, 'a compiled detailed facade is safe while LOD1 streams');
    assert.equal(entry.level, 0);
  } finally {
    window.__hp = old; geometry.dispose(); state.lod2Material.dispose(); state.coverage.dispose(); state.fade.dispose();
    for (const cell of state.loaded.values()) for (const a of cell.adapters) a.dispose();
  }
});

test('optional warm-step failures do not prevent kit compilation or readiness', async () => {
  const previous = window.__hp, compiled = [], steps = [];
  const scene = new T.Scene(), camera = new T.PerspectiveCamera();
  const renderer = { getRenderTarget: () => null, setRenderTarget() {}, shadowMap: {},
    compileAsync: async object => { compiled.push(object); }, render() {},
    properties: { get: () => ({ programs: new Map() }) }, info: { programs: [] } };
  const material = new T.MeshBasicMaterial();
  const facade = { createFacadeCardMaterial: () => material };
  const library = { warm: async () => {
    assert.equal(renderer.shadowMap.needsUpdate, true, 'cloned shadow maps must be allocated before the shared-library draw');
    steps.push('kits');
  }, info: () => ({ pools: [{ allocated: true, key: 'albedo:test' }] }),
    material: () => material, prepare: () => {}, batchParams: () => {}, stats: () => ({ MiB: 0 }) };
  const state = { on: true, THREE: T, profile: 'T1', shadowOn: false, library, facade,
    emitMaterial: material, lod2Material: material, depth: material, warm: { registerWarm() {} },
    hourUniform: { value: 19.5 }, wet: { WEATHER_WET_U: { value: 0 } },
    cacheAPI: { openKitCache: async () => {
      assert.ok(steps.includes('kits'), 'timed cache work must follow renderer warm-up');
      steps.push('cache'); return { stats: { hits: 0, misses: 0 } };
    } },
    warmErrors: [], programDiagnostics: new Map(), initialized: true, queue: [],
    loaded: new Map([['lod0:0,0', { lod: 0 }]]), records: new Map(), selected: new Set(),
    fades: new Set(), requested: new Set(), slice: [], ticks: [], geoBytes: 0, bootCell: '0,0',
    resolveReady() { steps.push('ready'); } };
  window.__hp = { scene, camera, renderer, pState: { pos: { x: 0, z: 0 } },
    player: { ready: Promise.reject(Error('player 404')) },
    horizonCity: { start: async () => { steps.push('horizon'); throw Error('horizon 404'); } },
    npc4: { warmupVariants: async () => { steps.push('npc4'); throw Error('npc4 404'); } } };
  try {
    runtime.testSession(state);
    await runtime.testFinishWarm();
    assert.ok(steps.includes('kits'));
    assert.ok(steps.includes('horizon') && steps.includes('npc4'));
    assert.ok(compiled.length > 0);
    assert.ok(state.warmErrors.some(e => e.step === 'player'));
    assert.ok(state.warmErrors.some(e => e.step === 'npc4'));
    assert.ok(state.variantsWarm);
    assert.equal(state.ready, true, 'a failed optional step must not strand the Start barrier');
    assert.ok(steps.indexOf('ready') > steps.indexOf('kits'));
    assert.ok(steps.indexOf('cache') > steps.indexOf('kits'));
    assert.ok(steps.indexOf('ready') > steps.indexOf('cache'));
  } finally { window.__hp = previous; material.dispose(); }
});

test('LOD1 shops use the current open state and cache it independently of the closed facade', async () => {
  const requestLog = [], entry = { index: 1, rec: { id: 'night-shop', kit: 'tube_old' }, lay: {} };
  const state = { on: true, initialized: true, profile: 'T1', signature: {}, bootCell: '0,0',
    queue: [{ op: 'lod1', cell: '0,0', entries: [entry] }], requested: new Set(['lod1:0,0']),
    loaded: new Map(), records: new Map(), selected: new Set(), fades: new Set(), slice: [], ticks: [],
    hourUniform: { value: 19.5 }, geoBytes: 0, resolveReady() {},
    shop: { slotFamily: () => 'D3-K', shopfrontSlots: () => [{ index: 0 }],
      chooseFront: () => ({ plugin: 'open-night' }), shopfrontData: { plugins: { 'open-night': { hours: [[8, 22]] } } } },
    cacheAPI: { kitCacheKey }, cache: { get: async () => null },
    scheduler: { run: async generator => { for (const _ of generator) {} } },
    workerAPI: { *buildKitSteps(request) { requestLog.push(request); throw Error('stop after real shop-state selection'); } },
  };
  const error = console.error;
  try {
    console.error = () => {}; runtime.testSession(state); await runtime.testDrain();
    assert.equal(requestLog[0].states[1][0].state, 'open', 'LOD1 baked a closed shop at 19:30');
    assert.equal(requestLog[0].states[1][0].open, true);
    const key = hour => kitCacheKey({ profile: 'T1', lod: 1, cell: '0,0', hour });
    assert.notEqual(key('open'), key('closed'), 'night LOD1 cannot reuse the closed facade packet');
  } finally { console.error = error; }
});

test('legacy boards attach within fifteen centimetres of their matching kit facade including corner side faces', () => {
  const rec = { footprint: [[0, 0], [8, 0], [8, 12], [0, 12]], frontEdge: 0 };
  for (const [anchor, edge, x, z] of [
    [[3, 3.4, -.27, Math.PI, 4, 0], 0, 3, -.05],
    [[8.27, 3.4, 6, Math.PI / 2, 4, 0], 1, 8.05, 6],
    [[3, 3.4, 12.27, 0, 4, 0], 2, 3, 12.05],
  ]) {
    const p = runtime.testSignPlacement(anchor, rec);
    assert.equal(p.edge, edge);
    assert.ok(Math.abs(p.x - x) < 1e-6 && Math.abs(p.z - z) < 1e-6);
    assert.ok(Math.abs(p.offset - .27) < 1e-6);
  }
});

test('night sign instances stay attached after atlas updates and return to legacy on a failed kit', () => {
  const old = window.__hp, scene = new T.Scene(), mesh = new T.InstancedMesh(new T.PlaneGeometry(), new T.MeshBasicMaterial(), 1);
  const matrix = new T.Matrix4().makeTranslation(8.27, 3.4, 6); mesh.setMatrixAt(0, matrix);
  const state = { runnable: new Set([2]), fallback: new Map(),
    records: new Map([[2, { index: 2, rec: { footprint: [[0,0],[8,0],[8,12],[0,12]] } }]]) };
  const atlas = { mesh, signs: [{ id: 0, x: 8.27, y: 3.4, z: 6 }], lru: { owner: [0] } };
  window.__hp = { scene, world: { shopSignAtlas: atlas, signAnchor: { at: [[8.27, 3.4, 6, Math.PI/2, 4, 2]] } } };
  try {
    runtime.testSession(state); runtime.testInstallSigns();
    scene.onBeforeRender();
    assert.ok(Math.abs(mesh.instanceMatrix.array[12] - 8) <= .15, 'lit board floats outside the facade budget');
    mesh.setMatrixAt(0, matrix); scene.onBeforeRender();
    assert.ok(Math.abs(mesh.instanceMatrix.array[12] - 8) <= .15, 'atlas refresh lost the alignment');
    runtime.testReplacement(2, false);
    assert.ok(Math.abs(mesh.instanceMatrix.array[12] - 8.27) < 1e-5, 'legacy pose must be restored when coverage changes');
    runtime.testReplacement(2, true);
    assert.ok(Math.abs(mesh.instanceMatrix.array[12] - 8) <= .15, 'publishing a ready kit must align its board before another frame');
    state.runnable.clear(); state.fallback.set(2, 'forced link failure'); scene.onBeforeRender();
    assert.ok(Math.abs(mesh.instanceMatrix.array[12] - 8.27) < 1e-5, 'fallback must preserve the legacy board pose');
  } finally { window.__hp = old; mesh.geometry.dispose(); mesh.material.dispose(); }
});

test('T1 kit sign face preserves its night mask and colour while T3 keeps the original lamp', () => {
  const old = window.__hp;
  try {
    for (const profile of ['T1', 'T3']) {
      const scene = new T.Scene(), night = { value: 0 }, map = new T.DataTexture();
      const material = new T.MeshLambertMaterial({ map });
      material.onBeforeCompile = shader => {
        shader.uniforms.uSignNight = night;
        shader.uniforms.uSignGlow = { value: .35 };
      };
      const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, 1);
      const atlas = { mesh, signs: [], lru: { owner: [] } };
      window.__hp = { scene, world: { shopSignAtlas: atlas, signAnchor: { at: [] } } };
      runtime.testSession({ profile, records: new Map() });
      runtime.testInstallSigns();
      const shader = { uniforms: {}, fragmentShader: T.ShaderLib.lambert.fragmentShader };
      material.onBeforeCompile(shader);
      assert.equal(shader.uniforms.uSignGlow.value, profile === 'T1' ? .42 : .35);
      assert.equal(shader.uniforms.uSignNight, night, 'the daylight/night mask must remain live');
      assert.equal(shader.fragmentShader, T.ShaderLib.lambert.fragmentShader);
      assert.equal(material.map, map, 'retain the original text and board colour');
      night.value = 1;
      assert.equal(shader.uniforms.uSignNight.value, 1);
      material.dispose(); map.dispose(); mesh.geometry.dispose();
    }
  } finally { window.__hp = old; }
});

test('T1 shared sign material restores its hooks and recompiles on session fault or off', () => {
  const old = window.__hp;
  try {
    for (const exit of ['fault', 'off']) {
      const material = new T.MeshLambertMaterial();
      const compile = shader => { shader.uniforms.uSignGlow = { value: .35 }; };
      const key = function () { assert.equal(this, material); return 'legacy-sign'; };
      material.onBeforeCompile = compile; material.customProgramCacheKey = key;
      const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, 1);
      window.__hp = { scene: new T.Scene(), world: { shopSignAtlas: { mesh, signs: [], lru: { owner: [] } }, signAnchor: { at: [] } } };
      const state = { on: true, profile: 'T1', records: new Map(), readinessSettled: true, loggedError: true };
      runtime.testSession(state); runtime.testInstallSigns();
      const active = { uniforms: {} }; material.onBeforeCompile(active);
      assert.equal(active.uniforms.uSignGlow.value, .42);
      assert.equal(material.customProgramCacheKey(), 'legacy-sign:xb2chfu:t1-sign-face');
      const version = material.version;
      if (exit === 'fault') runtime.testFault(Error('injected after install'));
      else runtime.testOff('injected after install');
      assert.equal(material.onBeforeCompile, compile, exit);
      assert.equal(material.customProgramCacheKey, key, exit);
      assert.equal(material.customProgramCacheKey(), 'legacy-sign');
      assert.equal(active.uniforms.uSignGlow.value, .35, 'cached programs retain live uniforms across a key change');
      assert.equal(material.userData.kitSignFaceGain, undefined);
      assert.equal(material.version, version + 1, 'restored shader must recompile');
      const restored = { uniforms: {} }; material.onBeforeCompile(restored);
      assert.equal(restored.uniforms.uSignGlow.value, .35);
      runtime.testOff('repeat cleanup');
      assert.equal(material.version, version + 1, 'cleanup is idempotent');
      material.dispose(); mesh.geometry.dispose();
    }
  } finally { window.__hp = old; }
});

test('flag-off preparation leaves the shared sign material and shader version inert', async () => {
  const old = window.__hp, material = new T.MeshLambertMaterial();
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey, version = material.version;
  window.__hp = { world: { shopSignAtlas: { mesh: { material } } } };
  try {
    const offRuntime = await import('../js/gfx/kits/runtime.js?off-sign-inert');
    assert.equal(await offRuntime.prepareKits({ search: '' }), false);
    assert.equal(material.onBeforeCompile, compile);assert.equal(material.customProgramCacheKey, key);
    assert.equal(material.version, version);assert.equal(material.userData.kitSignFaceGain, undefined);
  } finally { window.__hp = old;material.dispose(); }
});

test('context restore rechecks program links before hiding the legacy building again', async () => {
  const old = window.__hp, scene = new T.Scene(), root = new T.Group(), group = new T.Group();
  const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); group.add(mesh); root.add(group); scene.add(root);
  const program = { name: 'forced restored failure', cacheKey: 'restore', program: {}, getAttributes: () => ({}) };
  const canvas = new EventTarget(), renderer = { domElement: canvas, shadowMap: {}, initTexture() {},
    getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => {},
    properties: { get: () => ({ programs: new Map([['restore', program]]) }) },
    getContext: () => ({ LINK_STATUS: 35714, getProgramParameter: () => false, getProgramInfoLog: () => 'forced' }) };
  const state = { on: true, THREE: T, initialized: true, root, queue: [], programDiagnostics: new Map(),
    runnable: new Set([2]), fallback: new Map(), records: new Map([[2, { initial: true }]]),
    coverageBytes: new Uint8Array([0,0,0,255]),
    coverage: new T.DataTexture(new Uint8Array(4), 4, 1), fade: new T.DataTexture(new Uint8Array(4), 4, 1),
    loaded: new Map([['lod0:0,0', { group, indices: [2] }]]) };
  window.__hp = { scene, renderer, camera: new T.PerspectiveCamera() };
  try {
    runtime.testSession(state); runtime.testRecovery(renderer);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    await new Promise(resolve => setImmediate(resolve)); scene.onAfterRender();
    assert.equal(state.coverageBytes[3], 0);
    assert.equal(state.runnable.has(2), false);
    assert.match(state.fallback.get(2), /LINK_STATUS/);
    assert.equal(group.parent, root);
    assert.equal(group.visible, false);
  } finally { window.__hp = old; mesh.geometry.dispose(); mesh.material.dispose(); state.coverage.dispose(); state.fade.dispose(); }
});

test('context restore keeps legacy visible for a compiled shell whose nearby detail is still pending', async () => {
  const old = window.__hp, scene = new T.Scene(), root = new T.Group(), group = new T.Group();
  const mesh = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial()); group.add(mesh); root.add(group); scene.add(root);
  const program = { name: 'restored distant shell', cacheKey: 'restored-shell', program: {},
    diagnostics: { runnable: true }, getAttributes: () => ({ position: { locationSize: 1 } }) };
  const canvas = new EventTarget(), renderer = { domElement: canvas, shadowMap: {}, initTexture() {},
    getRenderTarget: () => null, setRenderTarget() {}, compileAsync: async () => {},
    properties: { get: () => ({ programs: new Map([['restored-shell', program]]) }) },
    getContext: () => ({ LINK_STATUS: 35714, getProgramParameter: () => true, getProgramInfoLog: () => '' }) };
  const state = { on: true, THREE: T, initialized: true, root, queue: [], programDiagnostics: new Map(),
    runnable: new Set(), fallback: new Map(), records: new Map([[2, { initial: false, desired: 0, available: new Set([2]) }]]),
    coverageBytes: new Uint8Array(4), coverage: new T.DataTexture(new Uint8Array(4), 4, 1),
    fade: new T.DataTexture(new Uint8Array(4), 4, 1), loaded: new Map([['lod2:0,0', { group, indices: [2] }]]) };
  window.__hp = { scene, renderer, camera: new T.PerspectiveCamera() };
  try {
    runtime.testSession(state); runtime.testRecovery(renderer);
    canvas.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    canvas.dispatchEvent(new Event('webglcontextrestored'));
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state.coverageBytes[3], 0, 'restored shell hid an unready nearby shop');
    assert.equal(state.runnable.has(2), false);
    assert.equal(group.parent, root);
  } finally { window.__hp = old; mesh.geometry.dispose(); mesh.material.dispose(); state.coverage.dispose(); state.fade.dispose(); }
});
