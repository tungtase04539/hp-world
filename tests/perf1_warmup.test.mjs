import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'node:module';
import * as THREE from '../lib/three.module.js';
register('./net/loader.mjs', import.meta.url);

const root = process.env.PERF1_TEST_ROOT || fileURLToPath(new URL('../', import.meta.url));

test('PERF1 main starts horizon before Start and opens boot only after bounded warm-up', () => {
  const source = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');
  const startBody = source.slice(source.indexOf('async function startGame()'), source.indexOf("boot.step('shaders')"));
  assert.ok(!startBody.includes('horizonCity.start()'), 'horizon must start before startGame, not inside it');
  const warm = source.indexOf('warmupScene('), finish = source.indexOf('boot.finish()');
  assert.ok(warm >= 0 && finish > warm, 'warmupScene must run before boot.finish');
  assert.match(source.slice(warm, finish), /\.then\(/, 'Start readiness is chained to the warm-up result');
  assert.ok(source.indexOf('horizonCity.start()') >= 0 && source.indexOf('horizonCity.start()') < source.indexOf("await boot.step('actors')"));
  assert.ok(source.indexOf('npc4?.prefetchWarmup()') >= 0 && source.indexOf('npc4?.prefetchWarmup()') < source.indexOf('const player ='));
  assert.ok(!source.slice(warm, finish).includes('player.ride('), 'warm-up must not change the private live player state');
});

async function api(t) {
  const file = new URL('../js/warmup.js', import.meta.url);
  // Base proof above fails on behaviour before a missing new-module import.
  if (!fs.existsSync(file)) { t.skip('Warm-up module absent on base; source contract is the regression assertion'); return null; }
  return import(file);
}

function fixture({ pendingCompile = false } = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 3200);
  camera.position.set(15, 8, 80); camera.rotation.set(.1, .6, .03); camera.updateMatrixWorld(true);
  scene.fog = new THREE.FogExp2(0x8899aa, .0004);
  const sun = new THREE.DirectionalLight(); sun.castShadow = true;
  sun.shadow.camera.left = -75; sun.shadow.camera.right = 75; sun.shadow.camera.top = 80; sun.shadow.camera.bottom = -80;
  sun.shadow.camera.near = .5; sun.shadow.camera.far = 200; sun.shadow.camera.updateProjectionMatrix(); scene.add(sun);
  const hidden = new THREE.Group(); hidden.visible = false; hidden.name = 'hidden-at-boot'; scene.add(hidden);
  const material = new THREE.MeshLambertMaterial(); material.name = 'invisible';
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), material); mesh.castShadow = true; mesh.layers.set(4); hidden.add(mesh);
  const calls = [], programs = new Map(), compiledMaterials = new Set(), releases = new Map();
  let target = null;
  const keyOf = m => m.userData.testKey || m.name || m.type;
  function acquire(m) {
    if (compiledMaterials.has(m)) return;
    compiledMaterials.add(m); const key = keyOf(m); programs.set(key, (programs.get(key) || 0) + 1);
    m.addEventListener('dispose', () => { programs.set(key, programs.get(key) - 1); if (programs.get(key) === 0) releases.set(key, (releases.get(key) || 0) + 1); });
  }
  const renderer = {
    shadowMap: { enabled: true, needsUpdate: false, autoUpdate: false },
    getRenderTarget: () => target, setRenderTarget: value => { target = value; },
    compileAsync(object, c, lighting) {
      const names = []; object.traverse(o => { for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) { acquire(m); names.push(m.name || m.type); } });
      calls.push({ kind: 'compile', names, target, lighting });
      return pendingCompile ? new Promise(() => {}) : Promise.resolve();
    },
    initTexture(texture) { calls.push({ kind: 'texture', texture }); },
    render(object, c) {
      calls.push({ kind: 'render', yaw: c.rotation.y, shadowWidth: sun.shadow.camera.right - sun.shadow.camera.left });
      object.traverseVisible(o => {
        for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) acquire(m);
        if (o.castShadow && renderer.shadowMap.needsUpdate) calls.push({ kind: 'depth', mesh: o.name || o.type });
      });
      renderer.shadowMap.needsUpdate = false;
    },
  };
  const horizon = { ready: false, start() { calls.push({ kind: 'horizon-start' }); const m = new THREE.MeshLambertMaterial(); m.name = 'late-horizon'; const o = new THREE.Mesh(new THREE.PlaneGeometry(), m); scene.add(o); this.ready = true; }, update() { calls.push({ kind: 'horizon-update' }); }, stats: () => ({ pending: 0 }) };
  const variantMaterial = new THREE.MeshStandardMaterial(); variantMaterial.name = 'npc-real-variant'; variantMaterial.userData.testKey = 'npc-variant';
  variantMaterial.map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  const variant = new THREE.SkinnedMesh(new THREE.BoxGeometry(), variantMaterial); variant.name = 'representative';
  variant.bind(new THREE.Skeleton([]));
  return { scene, camera, sun, hidden, mesh, calls, renderer, horizon, variant, variantMaterial, releases, programs, acquire };
}

function snapshot(f) {
  const c = f.camera, s = f.sun.shadow.camera;
  return { camera: [c.position.toArray(), c.quaternion.toArray(), c.scale.toArray(), c.projectionMatrix.toArray(), c.matrix.toArray(), c.matrixWorld.toArray(), c.matrixWorldInverse.toArray(), c.near, c.far, c.layers.mask],
    shadow: [s.left, s.right, s.top, s.bottom, s.near, s.far, s.projectionMatrix.toArray(), f.renderer.shadowMap.needsUpdate, f.renderer.shadowMap.autoUpdate],
    visible: [f.hidden.visible, f.mesh.visible, f.mesh.layers.mask, f.mesh.frustumCulled], target: f.renderer.getRenderTarget() };
}

test('PERF1 warms late horizon, real variant, hidden mesh, textures and shadow depth; restores state', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture(), before = snapshot(f), target = {};
  const result = await module.warmupScene({ ...f, renderTarget: target, frame: () => Promise.resolve(),
    variants: async () => [f.variant], updateLate: () => f.horizon.update(), render: () => f.renderer.render(f.scene, f.camera) });
  assert.equal(result.reason, 'complete');
  const names = f.calls.filter(c => c.kind === 'compile').flatMap(c => c.names);
  for (const name of ['late-horizon', 'npc-real-variant', 'invisible']) assert.ok(names.includes(name), name);
  assert.ok(f.calls.some(c => c.kind === 'texture' && c.texture === f.variantMaterial.map));
  assert.ok(f.calls.some(c => c.kind === 'depth'));
  assert.ok(new Set(f.calls.filter(c => c.kind === 'render').map(c => c.yaw)).size >= 4);
  assert.ok(f.calls.some(c => c.kind === 'render' && c.shadowWidth > 150));
  assert.equal(f.variant.parent, null, 'representative is not visible after warm-up');
  assert.deepEqual(snapshot(f), before);
  assert.ok(result.retained.has(f.variantMaterial));
  const actorMaterial = f.variantMaterial.clone(); f.acquire(actorMaterial); actorMaterial.dispose();
  assert.equal(f.releases.get('npc-variant') || 0, 0, 'disposing the last real actor must not release the warmed program');
});

test('PERF1 readiness waits for completion or timeout and timeout restores state', async t => {
  const module = await api(t); if (!module) return;
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const f = fixture({ pendingCompile: true }), before = snapshot(f); let ready = false;
  const promise = module.warmupScene({ ...f, timeoutMs: 25, now: () => 0, frame: () => Promise.resolve(), variants: async () => [f.variant], render: () => f.renderer.render(f.scene, f.camera) }).then(r => { ready = true; return r; });
  t.mock.timers.tick(5); await new Promise(resolve => setImmediate(resolve)); assert.equal(ready, false);
  t.mock.timers.tick(20);
  const result = await promise; assert.equal(result.reason, 'timeout'); assert.equal(ready, true);
  assert.deepEqual(snapshot(f), before); assert.equal(f.variant.parent, null);
});

test('PERF1 landmark fade and original programs survive source material disposal', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture(); f.mesh.name = 'lmp_test_wall';
  const result = await module.warmupScene({ ...f, frame: () => Promise.resolve(), variants: async () => [],
    render: () => f.renderer.render(f.scene, f.camera) });
  assert.equal(result.reason, 'complete');
  f.mesh.material.dispose();
  assert.equal(f.releases.get('invisible') || 0, 0);
  assert.ok([...result.retained].some(m => m !== f.mesh.material && m.transparent));
});

test('PERF1 warm-up preserves the caller random stream even on a rejected provider', async t => {
  const module = await api(t); if (!module) return;
  const f = fixture(), random = Math.random; let draws = 0;
  Math.random = () => { draws++; return .42; };
  try {
    const result = await module.warmupScene({ ...f, frame: () => Promise.resolve(), variants: async () => { new THREE.Mesh(); throw Error('provider'); }, render: () => f.renderer.render(f.scene, f.camera) });
    assert.equal(result.reason, 'complete'); assert.deepEqual(result.stats.providerErrors, ['provider']); assert.ok(result.stats.stages.drawMs >= 0, 'resident draw still runs'); assert.equal(draws, 0); Math.random(); assert.equal(draws, 1);
  } finally { Math.random = random; }
});

const deferred = () => { let resolve; const promise = new Promise(yes => { resolve = yes; }); return { promise, resolve }; };
const flush = () => new Promise(resolve => setImmediate(resolve));

test('PERF1 independent providers, scene/bloom compilation and uploads overlap; deadline stops all continuations', async t => {
  const { warmupScene } = await api(t);
  const f = fixture(), provider = deferred(), compilation = deferred(), uploads = deferred(), frames = [];
  let variantsStarted = false, uploadsStarted = false, now = 0, signal, released = 0;
  f.variant.userData.hpWarmReleaseGeometry = () => { released++; };
  f.horizon.start = () => {}; // Never ready: resident work must still start.
  const compile = f.renderer.compileAsync;
  f.renderer.compileAsync = (...args) => { compile(...args); return compilation.promise; };
  const pending = warmupScene({ ...f, now: () => now, timeoutMs: 50000,
    frame: () => { const next = deferred(); frames.push(next); return next.promise; },
    bloomMaterials: [new THREE.MeshBasicMaterial({ name: 'bloom-overlap' })],
    variants: options => { variantsStarted = true; signal = options.signal; return provider.promise; },
    uploadTextures: () => { uploadsStarted = true; return uploads.promise; } });
  await flush();
  assert.ok(variantsStarted && uploadsStarted, 'neither content provider nor horizon can serialize resident uploads');
  const names = f.calls.filter(c => c.kind === 'compile').flatMap(c => c.names);
  assert.ok(names.includes('invisible') && names.includes('bloom-overlap'), 'scene and bloom compile while providers are unresolved');
  now = 1500;
  for (const frame of frames) frame.resolve();
  compilation.resolve(); uploads.resolve(); provider.resolve([f.variant]);
  const result = await pending;
  assert.equal(result.reason, 'timeout'); assert.equal(result.stats.budgetMs, 1500);
  assert.equal(result.stats.renders, 0); assert.equal(signal.aborted, true);
  assert.equal(f.variant.parent, null); assert.equal(released, 1);
  assert.equal(f.calls.filter(c => c.kind === 'compile').length, 2, 'no new compile after deadline');
});

test('PERF1 default timer opens readiness at 1500 ms even when every provider hangs', async t => {
  const { warmupScene } = await api(t), f = fixture({ pendingCompile: true });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let complete = false;
  const pending = warmupScene({ ...f, now: () => 0, timeoutMs: 12000,
    frame: () => new Promise(() => {}), variants: () => new Promise(() => {}) }).then(result => { complete = true; return result; });
  t.mock.timers.tick(1499); await flush(); assert.equal(complete, false);
  t.mock.timers.tick(1);
  const result = await pending;
  assert.equal(result.reason, 'timeout'); assert.equal(result.stats.budgetMs, 1500);
});

test('PERF1 unrelated async callers retain the seed 314159 stream across warm-up yields', async t => {
  const { warmupScene, createWarmRandom } = await api(t), f = fixture();
  // Isolate warm-only work; horizon's real scene content is pre-existing here.
  f.horizon = null;
  const provider = deferred(), original = Math.random, seeded = createWarmRandom(314159), expected = createWarmRandom(314159);
  const values = [];
  Math.random = seeded;
  try {
    const pending = warmupScene({ ...f, frame: async () => {
      await Promise.resolve(); assert.equal(Math.random, seeded); values.push(Math.random());
    }, variants: async ({ sync }) => {
      await provider.promise;
      return sync(() => [new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())]);
    } });
    await flush(); assert.equal(Math.random, seeded); values.push(Math.random());
    provider.resolve();
    assert.equal((await pending).reason, 'complete');
    assert.equal(Math.random, seeded);
    assert.deepEqual(values, values.map(() => expected()));
    assert.equal(Math.random(), expected(), 'no UUID consumes the unrelated stream');
  } finally { Math.random = original; }
});

test('PERF1 every hidden caster/material group enters the real shadow pass and all flags restore on render failure', async t => {
  const { warmupScene } = await api(t), f = fixture();
  f.sun.visible = false; f.sun.layers.set(3); f.sun.shadow.autoUpdate = false; f.sun.shadow.needsUpdate = false;
  f.mesh.material.visible = false;
  const cutout = new THREE.MeshBasicMaterial({ alphaTest: .5 }); cutout.visible = false;
  f.mesh.material = [f.mesh.material, cutout];
  const custom = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); f.mesh.customDepthMaterial = custom;
  const before = snapshot(f), shadowMatrix = f.sun.shadow.matrix.toArray();
  const visited = [];
  let renders = 0;
  f.renderer.render = (scene, camera) => {
    if (renders++) throw new Error('draw failure');
    assert.equal(f.sun.visible, true);
    assert.ok(f.sun.layers.test(camera.layers)); assert.equal(f.sun.shadow.needsUpdate, true);
    scene.traverseVisible(o => {
      if (!o.castShadow || !o.isMesh) return;
      assert.equal(o.frustumCulled, false); assert.ok(o.layers.test(camera.layers));
      for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
        assert.equal(material.visible, true); visited.push([o, material, o.customDepthMaterial]);
      }
    });
    f.sun.shadow.matrix.makeTranslation(1, 2, 3); f.sun.shadow.needsUpdate = false;
    throw new Error('draw failure');
  };
  const result = await warmupScene({ ...f, horizon: null, frame: () => Promise.resolve() });
  assert.equal(result.reason, 'error'); assert.equal(result.error, 'draw failure');
  assert.equal(visited.filter(([object]) => object === f.mesh).length, 2);
  assert.ok(visited.every(([, , depth]) => depth === custom));
  assert.deepEqual(snapshot(f), before); assert.deepEqual(f.sun.shadow.matrix.toArray(), shadowMatrix);
  assert.equal(f.sun.visible, false); assert.equal(f.sun.layers.mask, 8);
  assert.equal(f.sun.shadow.needsUpdate, false); assert.equal(f.sun.shadow.autoUpdate, false);
  assert.ok(f.mesh.material.every(m => !m.visible));
});

test('PERF1 compile slices yield at the budget and never start a later batch after expiry', async t => {
  const { warmupScene } = await api(t), f = fixture();
  for (let i = 0; i < 24; i++) f.scene.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  let now = 0, batches = 0, yielded = 0;
  f.renderer.compileAsync = () => { batches++; now += 9; return Promise.resolve(); };
  const result = await warmupScene({ ...f, horizon: null, now: () => now,
    frame: async () => { yielded++; now = 1500; } });
  assert.equal(result.reason, 'timeout'); assert.equal(batches, 1); assert.equal(yielded, 1);
  assert.equal(result.stats.renders, 0);
});

test('PERF1 hung NPC delivery does not prevent resident shadow warm-up or upload pumping', async t => {
  const { warmupScene } = await api(t), f = fixture();
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let pumps = 0, releaseUpload;
  const pending = warmupScene({ ...f, horizon: null, now: () => 0,
    variants: () => new Promise(() => {}), frame: () => new Promise(() => {}),
    uploadTextures: () => new Promise(resolve => { releaseUpload = resolve; }),
    pumpUploads: budget => { assert.equal(budget, 8); pumps++; releaseUpload(); } });
  await flush();
  assert.equal(pumps, 1); assert.ok(f.calls.some(call => call.kind === 'depth'));
  t.mock.timers.tick(1500); assert.equal((await pending).reason, 'timeout');
});

test('XB4HFUFU installed class sharing warms published landmark originals without phantom fade owners',async t=>{
 const module=await api(t);if(!module)return;const f=fixture();f.mesh.name='lmp_test_wall';f.scene.userData.gfx4hSharedWarm=true;
 const result=await module.warmupScene({...f,frame:()=>Promise.resolve(),variants:async()=>[],render:()=>f.renderer.render(f.scene,f.camera)});
 assert.equal(result.reason,'complete');assert.ok([...result.retained].some(m=>m!==f.mesh.material&&m.name===f.mesh.material.name));
 assert.ok(![...result.retained].some(m=>m.name===f.mesh.material.name&&m.transparent));
});
