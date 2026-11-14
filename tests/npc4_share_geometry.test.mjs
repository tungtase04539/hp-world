await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { createHash } = await import('node:crypto');
const THREE = await import('../lib/three.module.js');
const policy = await import('../js/npc4_policy.js');
const { geometryBytes } = await import('../js/gfx/stats.js');
const { attachHelmet } = await import('../js/helmet.js');
const { skinnedBox } = await import('./fixtures/a2g/skinned_box.mjs');
const { accessorData } = await import('../tools/npc4_lite_geom.mjs');

const source = fs.readFileSync(new URL('../js/npc4.js', import.meta.url), 'utf8');
const fixture = skinnedBox(), primitive = fixture.json.meshes[0].primitives[0];
const dense = {};
for (const [name, id] of Object.entries(primitive.attributes)) dense[name] = await accessorData(fixture, id);
dense.indices = await accessorData(fixture, primitive.indices);
dense.morph = await accessorData(fixture, primitive.targets[0].POSITION);
const times = await accessorData(fixture, fixture.json.animations[1].samplers[0].input);
const rotations = await accessorData(fixture, fixture.json.animations[1].samplers[0].output);
const hash = a => createHash('sha256').update(Buffer.from(a.buffer, a.byteOffset, a.byteLength)).digest('hex');
const section = (from, to) => {
  const start = source.indexOf(from), end = source.indexOf(to, start);
  assert.ok(start >= 0 && end > start, 'production slice ' + from);
  return source.slice(start, end);
};
const helpers = source.includes('// Shared NPC4 geometry ownership.')
  ? section('// Shared NPC4 geometry ownership.', '// Public crowd controller;').replaceAll('export function ', 'function ') : '';
function ownership() { return new Function('THREE', helpers + ';return {share:npc4ShareGeometry,release:npc4ReleaseGeometry,evict:npc4EvictGeometry,sources:npc4GeometrySources,users:npc4GeometryUsers,observe:npc4ObserveGeometry,retained:npc4RetainedBytes};')(THREE); }

function asset(url) {
  const scene = new THREE.Group(), hips = new THREE.Bone(), head = new THREE.Bone();
  hips.name = 'Hips'; head.name = 'Head'; head.position.y = 1; hips.add(head); scene.add(hips);
  const g = new THREE.BufferGeometry();
  for (const [semantic, name, width] of [['POSITION','position',3],['NORMAL','normal',3],['TANGENT','tangent',4],['TEXCOORD_0','uv',2],['JOINTS_0','skinIndex',4],['WEIGHTS_0','skinWeight',4]]) {
    const ArrayType = semantic === 'JOINTS_0' ? Uint16Array : Float32Array;
    g.setAttribute(name, new THREE.BufferAttribute(new ArrayType(dense[semantic]), width));
  }
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(dense.indices), 1));
  g.morphAttributes.position = [new THREE.Float32BufferAttribute(dense.morph, 3)];
  g.morphTargetsRelative = true;
  g.name = 'SeamedBox'; g.userData = { fixture: { charts: 6 } }; g.addGroup(0, g.index.count, 0);
  g.computeBoundingBox(); g.computeBoundingSphere();
  const size = url.startsWith('F/') ? 64 : 32;
  const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture({ width: size, height: size }) });
  const mesh = new THREE.SkinnedMesh(g, material); scene.add(mesh); scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([hips, head]));
  return { scene, url, animations: [new THREE.AnimationClip('Walk', 2, [new THREE.QuaternionKeyframeTrack('Hips.quaternion', times, rotations)])] };
}

// Same production slices as npc4_npcqfix. Delivery and work props are the only
// substituted boundaries; geometry, masks, cache, rigs and mixers are real.
function harness(tier = 1) {
  const loaded = [], decoder = { async loadAsync(url) { const result = asset(url); loaded.push(result); return result; } };
  const run = new Function('THREE', 'tier', 'decoder', 'policy', 'attachHelmet', `
    ${helpers}
    const actors=[],riderActors=new Map(),riderPassengers=new Map(),trafficWalkers=new Map();
    const templates=new Map(),failures=new Set(),memoryDeferred=new Set(),root=new THREE.Group();
    const stats={modelLoads:0,modelFailures:0,near:0,mid:0,far:0,total:0};
    const catalog={assets:Object.fromEntries(Array.from({length:8},(_,i)=>{const b='P'+(i+1);return [b,{lite:'L/'+b,full:'F/'+b}];}))};
    const document={createElement:()=>({})};
    ${section('  const atlasScale=', '  const cx=')}
    const riderCanvas={width:1024*atlasScale,height:1024*atlasScale};
    const assetURL=url=>url,SHIRTS=[0x647f86,0xba8470,0x8b778a,0x9b9d74];
    let fetching=false,dead=false,enabled=true,firstAssetAttempted=false,sessionFallback=false;
    const controller={setEnabled(value){enabled=value;}};
    const actorMaterial=m=>m,makeWorkProp=()=>null,alignSoles=()=>{};
    function ensureRig(){throw Error('unexpected legacy rig');}
    ${section('  const memoryLimits', '  let lastGlobalGreet')}
    ${section('function releaseActor(', 'function makeWorkProp(')}
    const roles=[{id:'01',base:'P1',loop:'commute',prop:null}];
    ${section('  let warmSources;', '  const controller = { update,')}
    const warmLifecycle={${section('    async warmupVariants(', '\n    reportFault(').slice(0,-1)}};
    return {actors,templates,root,requestBase,setModel,releaseActor,sourceInUse,npc4CanEvict,disposeTemplate,
      resident,warmupVariants:warmLifecycle.warmupVariants};
  `);
  return { ...run(THREE, tier, decoder, policy, attachHelmet), loaded };
}
const actor = (id, extra = {}) => ({ id, role: { base: 'P6', id: '01', loop: 'commute', prop: null },
  preset: { look: 0, face: 0, outfit: 1, hair: 0 }, useLite: true, scale: 1, tick: 0, x: 0, y: 0, z: 0, yaw: 0, lod: 'near', ...extra });
const meshOf = a => a.model.getObjectByProperty('isSkinnedMesh', true);
async function ready(h, a) { h.actors.push(a); await h.requestBase(a); h.setModel(a); assert.ok(a.model, 'fixture model arrived'); return a; }
const sourceOf = (h, a) => h.templates.get(a.modelSourceKey).scene.getObjectByProperty('isSkinnedMesh', true).geometry;

test('NPCQBpin3 actors share immutable buffers', async () => {
  const h = harness(), people = [];
  for (let i = 0; i < 3; i++) people.push(await ready(h, actor('plain:' + i)));
  const src = sourceOf(h, people[0]), seen = new Set();
  let bytes = geometryBytes(src, seen);
  for (const a of people) {
    const g = meshOf(a).geometry;
    for (const [name, attribute] of Object.entries(src.attributes))
      assert.equal(g.attributes[name], attribute, `NPCQBpin3 ${a.modelSourceKey} attr=${name} shared=false`);
    assert.equal(g.index, src.index, `NPCQBpin3 ${a.modelSourceKey} attr=index shared=false`);
    assert.equal(g.morphAttributes.position, src.morphAttributes.position);
    bytes += geometryBytes(g, seen);
  }
  assert.equal(bytes, geometryBytes(src) + people.length * src.attributes.position.count * 4);
  assert.equal(new Set(people.map(a => meshOf(a).geometry.attributes.aNpcCloth)).size, 3);
  assert.equal(h.loaded.length, 1, 'three actors use one template');
});

test('NPCQBpin3 share interface copies metadata and bounds without mutating source', () => {
  const h = ownership();
  const src = asset('L/P6').scene.getObjectByProperty('isSkinnedMesh', true).geometry;
  src.setDrawRange(3, src.index.count - 3);
  const before = hash(src.attributes.position.array), metadata = structuredClone(src.userData), g = h.share(src, ['position']);
  assert.notEqual(g, src); assert.notEqual(g.attributes.position, src.attributes.position);
  assert.deepEqual(g.attributes.position.array, src.attributes.position.array);
  assert.notEqual(g.morphAttributes.position, src.morphAttributes.position);
  assert.notEqual(g.morphAttributes.position[0], src.morphAttributes.position[0]);
  assert.deepEqual(g.morphAttributes.position[0].array, src.morphAttributes.position[0].array);
  assert.equal(g.morphTargetsRelative, src.morphTargetsRelative);
  assert.deepEqual(g.groups, src.groups); assert.notEqual(g.groups, src.groups); assert.notEqual(g.groups[0], src.groups[0]);
  assert.deepEqual(g.drawRange, src.drawRange); assert.notEqual(g.drawRange, src.drawRange);
  assert.equal(g.name, src.name); assert.notEqual(g.userData.fixture, src.userData.fixture);
  for (const key of ['boundingBox', 'boundingSphere']) { assert.deepEqual(g[key], src[key]); assert.notEqual(g[key], src[key]); }
  assert.ok(g.userData.npc4Shared.includes('index')); assert.ok(!g.userData.npc4Shared.includes('position'));
  g.groups[0].start = 99; g.userData.fixture.charts = 99; g.boundingBox.min.x = -99;
  assert.deepEqual(src.userData, metadata); assert.equal(src.groups[0].start, 0); assert.equal(src.boundingBox.min.x, -1);
  assert.equal(hash(src.attributes.position.array), before);
});

test('NPCQBpin3 aNpcCloth is actor-owned and matches BASE masks for plain, hair, namedRef and useLite', async () => {
  const smooth = (lo, hi, x) => { const t = Math.max(0, Math.min(1, (x-lo)/(hi-lo))); return t*t*(3-2*t); };
  for (const extra of [{useLite:false},{useLite:false,preset:{hair:1}},{namedRef:{}},{useLite:true,preset:{hair:1}}]) {
    const h = harness(3), a = await ready(h, actor('mask', extra)), b = await ready(h, actor('mask2', extra));
    const src = sourceOf(h, a), g = meshOf(a).geometry, pos = src.attributes.position, mask = g.attributes.aNpcCloth;
    assert.notEqual(mask, meshOf(b).geometry.attributes.aNpcCloth);
    const box = src.boundingBox, height = box.max.y-box.min.y, center = (box.min.x+box.max.x)/2, width = box.max.x-box.min.x;
    const expected = new Float32Array(pos.count), channels = ['getX','getY','getZ','getW'];
    for (let i = 0; i < pos.count; i++) {
      const y = (pos.getY(i)-box.min.y)/height, lateral = Math.abs(pos.getX(i)-center);
      let weight = 0; for (const ch of channels) if (/spine|hips|chest|thigh|upleg/i.test(['Hips','Head'][src.attributes.skinIndex[ch](i)])) weight += src.attributes.skinWeight[ch](i);
      expected[i] = !a.namedRef && !a.useLite
        ? smooth(.4,.8,weight)*smooth(.07,.10,y)*(1-smooth(.68,.71,y))*(1-smooth(.21,.24,lateral/width))
        : y < .07 || y > .71 || lateral > width*.24 ? 0 : weight > .6 ? 1 : 0;
    }
    assert.deepEqual(mask.array, expected, 'exact BASE mask: '+JSON.stringify(extra));
    const old = meshOf(b).geometry.attributes.aNpcCloth.array[0]; mask.array[0] = 7;
    assert.equal(meshOf(b).geometry.attributes.aNpcCloth.array[0], old);
  }
});

test('NPCQBpin3 hair owns position, leaves source sha unchanged and cannot bleed across actors', async () => {
  const h = harness(), a = await ready(h, actor('hair1', {preset:{hair:1}}));
  const src = sourceOf(h, a), pristine = hash(src.attributes.position.array);
  assert.equal(pristine, hash(new Float32Array(dense.POSITION)), 'source matches fixture before any hair writes');
  const b = await ready(h, actor('hair2', {preset:{hair:1}})), plain = await ready(h, actor('plain'));
  const ga = meshOf(a).geometry, gb = meshOf(b).geometry;
  assert.notEqual(ga.attributes.position, src.attributes.position); assert.notEqual(ga.attributes.position, gb.attributes.position);
  assert.notEqual(hash(ga.attributes.position.array), pristine, 'hair actually changed actor position');
  assert.deepEqual(ga.attributes.position.array, gb.attributes.position.array);
  const before = hash(gb.attributes.position.array); ga.attributes.position.setX(0, 9);
  assert.equal(hash(gb.attributes.position.array), before); assert.equal(hash(src.attributes.position.array), pristine);
  assert.equal(meshOf(plain).geometry.attributes.position, src.attributes.position);
  const seen = new Set();
  const total = [src,ga,gb,meshOf(plain).geometry].reduce((n,g) => n + geometryBytes(g,seen), 0);
  const own = [ga,gb,meshOf(plain).geometry].reduce((n,g) => n + g.attributes.aNpcCloth.array.byteLength,0)
    + 2*(src.attributes.position.array.byteLength+src.morphAttributes.position[0].array.byteLength);
  assert.equal(total, geometryBytes(src)+own);
});

test('NPCQBpin3 independent skeletons and mixer times deform the shared surface independently', async () => {
  const h = harness(), a = await ready(h, actor('mix1')), b = await ready(h, actor('mix2'));
  const ma = meshOf(a), mb = meshOf(b);
  assert.notEqual(ma.skeleton,mb.skeleton); assert.notEqual(ma.skeleton.bones[0],mb.skeleton.bones[0]);
  assert.equal(ma.geometry.attributes.position,mb.geometry.attributes.position);
  a.mixer.setTime(.2); b.mixer.setTime(.9); a.model.updateMatrixWorld(true); b.model.updateMatrixWorld(true);
  ma.skeleton.update(); mb.skeleton.update();
  const va = new THREE.Vector3().fromBufferAttribute(ma.geometry.attributes.position,0), vb = va.clone();
  ma.applyBoneTransform(0,va); mb.applyBoneTransform(0,vb);
  assert.ok(va.distanceTo(vb)>.01, 'different mixer times move the shared vertices differently');
});

// Execute the pinned r186 renderer subsystems themselves. Only the WebGL
// driver is mocked; source geometries never enter the renderer registry.
function threeFunction(name) {
  const lib = fs.readFileSync(new URL('../lib/three.module.js', import.meta.url), 'utf8');
  const from = lib.indexOf('function ' + name + '('), open = lib.indexOf('{', from);
  assert.ok(from >= 0 && open > from);
  let level = 1, quote = null, line = false, block = false, escaped = false;
  for (let i = open + 1; i < lib.length; i++) {
    const c = lib[i], n = lib[i + 1];
    if (line) { if (c === '\n') line = false; continue; }
    if (block) { if (c === '*' && n === '/') { block = false; i++; } continue; }
    if (quote) { if (escaped) { escaped = false; continue; } if (c === '\\') { escaped = true; continue; } if (c === quote) quote = null; continue; }
    if (c === '/' && n === '/') { line = true; i++; continue; }
    if (c === '/' && n === '*') { block = true; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') level++;
    if (c === '}' && --level === 0) return lib.slice(from, i + 1);
  }
  throw Error('unterminated ' + name);
}
function rendererProbe() {
  let next = 0;
  const live = new Set(), vaos = new Set(), deleted = new Map();
  const gl = {
    FLOAT: 5126, INT: 5124, UNSIGNED_INT: 5125, UNSIGNED_SHORT: 5123,
    ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963, MAX_VERTEX_ATTRIBS: 34921,
    createBuffer() { const b = { id: next++ }; live.add(b); return b; },
    deleteBuffer(b) { assert.ok(live.delete(b), 'a real buffer is deleted only once'); deleted.set(b, (deleted.get(b) ?? 0) + 1); },
    bindBuffer() {}, bufferData() {}, bufferSubData() {}, getParameter() { return 16; },
    createVertexArray() { const v = { id: next++ }; vaos.add(v); return v; },
    deleteVertexArray(v) { assert.ok(vaos.delete(v), 'VAO deleted only once'); },
    bindVertexArray() {}, enableVertexAttribArray() {}, disableVertexAttribArray() {},
    vertexAttribPointer() {}, vertexAttribIPointer() {}, vertexAttribDivisor() {}
  };
  const Attributes = new Function(threeFunction('WebGLAttributes') + ';return WebGLAttributes;')();
  const BindingStates = new Function('IntType', threeFunction('WebGLBindingStates') + ';return WebGLBindingStates;')(THREE.IntType);
  const Geometries = new Function('Uint16BufferAttribute', 'Uint32BufferAttribute', threeFunction('WebGLGeometries') + ';return WebGLGeometries;')(THREE.Uint16BufferAttribute, THREE.Uint32BufferAttribute);
  const attributes = new Attributes(gl), binding = new BindingStates(gl, attributes), info = { memory: { geometries: 0 } };
  const geometries = new Geometries(gl, attributes, info, binding);
  function upload(mesh, pass = 'main') {
    const g = mesh.geometry;
    assert.ok(!g.userData.npc4Released, 'retired aliases are never uploaded or drawn');
    geometries.get(mesh, g); geometries.update(g);
    if (pass === 'hidden') return; // projectObject/compile can upload without a draw callback.
    const hook = pass === 'shadow' ? mesh.onBeforeShadow : mesh.onBeforeRender;
    hook.call(mesh);
    const names = Object.keys(g.attributes);
    const program = { id: pass === 'shadow' ? 2 : 1, getAttributes: () => Object.fromEntries(names.map((n, i) => [n, { location: i, locationSize: 1 }])) };
    binding.setup(mesh, { wireframe: false }, program, g, g.index);
  }
  return { live, vaos, deleted, attributes, geometries, binding, info, upload };
}

test('NPCQBpin3 r186 mixed, shadow and callback-free uploads retire registered owners across repeated eviction', async () => {
  const r = rendererProbe();
  for (const mode of ['mixed', 'shadow', 'hidden']) {
    const h = harness(), people = [];
    for (let i = 0; i < 3; i++) people.push(await ready(h, actor(mode + i, { preset: { hair: i === 0 ? 1 : 0 } })));
    const src = sourceOf(h, people[0]), shared = [src.index, ...Object.values(src.attributes)];
    assert.equal(src._listeners?.dispose, undefined, 'source is never registered');
    let main = 0, shadow = 0;
    const first = meshOf(people[0]);
    const originalMain = first.onBeforeRender, originalShadow = first.onBeforeShadow;
    first.onBeforeRender = function(...args) { main++; originalMain.apply(this, args); };
    first.onBeforeShadow = function(...args) { shadow++; originalShadow.apply(this, args); };
    for (const [i, a] of people.entries()) r.upload(meshOf(a), mode === 'mixed' ? (i === 1 ? 'shadow' : 'main') : mode);
    const uploaded = new Map(shared.filter(a => r.attributes.get(a)).map(a => [a, r.attributes.get(a).buffer]));
    assert.ok(uploaded.size >= 5, 'real renderer allocated immutable vertex attributes');
    assert.equal(r.info.memory.geometries, 3);
    assert.equal(main, mode === 'mixed' ? 1 : 0); assert.equal(shadow, mode === 'shadow' ? 1 : 0);
    const key = people[0].modelSourceKey;
    assert.equal(h.npc4CanEvict(key), false); assert.equal(h.sourceInUse(key), true);
    // The first owner has private hair position, so shared position must be
    // present under a retired alias rather than overwriting that private one.
    const privatePosition = first.geometry.attributes.position;
    h.releaseActor(people[0], h.root);
    assert.equal(first.geometry.attributes.position, privatePosition);
    assert.equal(first.geometry.index, null);
    assert.ok(Object.entries(first.geometry.attributes).some(([n, a]) => n.startsWith('__npc4Retired') && a === src.attributes.position));
    const sourceSeen = new Set(); geometryBytes(src, sourceSeen);
    const retainedPrivate = geometryBytes(first.geometry, sourceSeen);
    assert.equal(h.resident().geometry, h.loaded[0].npcMemory.geometry + retainedPrivate);
    const allSeen = new Set(), totalUnique = [src, first.geometry, ...people.slice(1).map(a => meshOf(a).geometry)].reduce((n, g) => n + geometryBytes(g, allSeen), 0);
    assert.equal(totalUnique, geometryBytes(src) + 3 * src.attributes.position.count * 4 + privatePosition.array.byteLength + first.geometry.morphAttributes.position[0].array.byteLength, 'one seen set counts source plus owned and retained buffers exactly');
    for (const a of people.slice(1)) r.upload(meshOf(a), mode === 'hidden' ? 'hidden' : 'main');
    for (const [attribute, buffer] of uploaded) assert.equal(r.attributes.get(attribute)?.buffer, buffer, 'surviving users retain the original upload');
    h.releaseActor(people[1], h.root);
    assert.equal(h.npc4CanEvict(key), false);
    for (const [attribute, buffer] of uploaded) assert.equal(r.attributes.get(attribute)?.buffer, buffer);
    h.releaseActor(people[2], h.root);
    assert.equal(h.sourceInUse(key), false); assert.equal(h.npc4CanEvict(key), true);
    assert.ok(r.live.size > 0, 'cached template keeps its registered upload owner');
    h.disposeTemplate(h.loaded[0].scene); h.disposeTemplate(h.loaded[0].scene);
    assert.equal(r.live.size, 0); assert.equal(r.vaos.size, 0); assert.equal(r.info.memory.geometries, 0);
    for (const buffer of uploaded.values()) assert.equal(r.deleted.get(buffer), 1);
  }
});

test('NPCQBpin3 direct disposal and helmet swaps retain outgoing private uploads until the final registered owner retires', async () => {
  for (const hair of [0, 1]) {
    const r = rendererProbe(), h = harness(), a = await ready(h, actor('helmet', { preset: { hair } }));
    const b = await ready(h, actor('neighbor')), src = sourceOf(h, a), g = meshOf(a).geometry;
    for (const p of [a, b]) r.upload(meshOf(p));
    const shared = new Map([src.index, ...Object.values(src.attributes)].map(attr => [attr, r.attributes.get(attr)?.buffer]));
    const pristine = hash(src.attributes.position.array), baselineBytes = h.resident().geometry;
    a.trafficHelmet = attachHelmet(a.model, a.modelBones.head, { tier: 1, seed: 2, ownedGeometry: true });
    assert.ok(a.trafficHelmet);
    for (const mounted of [true, false, true, false, true]) {
      a.trafficHelmet.set({ mounted, type: 'motorbike', role: 'driver' }); r.upload(meshOf(a), 'hidden');
      assert.equal(hash(src.attributes.position.array), pristine);
      for (const [attribute, buffer] of shared) if (buffer) assert.equal(r.attributes.get(attribute)?.buffer, buffer);
    }
    g.dispose(); r.upload(meshOf(a), 'shadow');
    h.releaseActor(a, h.root);
    assert.ok(h.resident().geometry > baselineBytes, 'retired private positions and cloth are included in retained byte accounting');
    r.upload(meshOf(b));
    h.releaseActor(b, h.root); h.disposeTemplate(h.loaded[0].scene);
    assert.equal(r.live.size, 0); assert.equal(r.vaos.size, 0); assert.equal(r.info.memory.geometries, 0);
  }
});

test('NPCQBpin3 pending source eviction waits for every actor, including actors uploaded without callbacks', () => {
  const h = ownership(), r = rendererProbe(), src = new THREE.BoxGeometry(1, 2, 1), geometries = [];
  for (let i = 0; i < 3; i++) {
    const g = h.share(src, i === 0 ? ['position', 'tangent'] : []);
    g.setAttribute('aNpcCloth', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1));
    geometries.push(g); r.upload(new THREE.Mesh(g), 'hidden');
  }
  h.evict(src); assert.ok(r.live.size > 0);
  for (const [i, g] of geometries.entries()) {
    h.release(g); h.release(g);
    if (i < 2) { assert.ok(r.live.size > 0); r.upload(new THREE.Mesh(geometries[i + 1]), 'hidden'); }
  }
  assert.equal(r.live.size, 0); assert.equal(r.info.memory.geometries, 0); assert.equal(r.vaos.size, 0);
});

test('NPCQBpin3 ordinary BASE clone disposal restores real renderer geometry and VAO counts', () => {
  const r = rendererProbe(), src = new THREE.BoxGeometry(1, 2, 1), people = [];
  for (let i = 0; i < 3; i++) { const mesh = new THREE.Mesh(src.clone()); people.push(mesh); r.upload(mesh, i === 1 ? 'shadow' : 'main'); }
  assert.equal(r.info.memory.geometries, 3); assert.equal(r.vaos.size, 3);
  for (const mesh of people) mesh.geometry.dispose();
  src.dispose(); assert.equal(r.live.size, 0); assert.equal(r.info.memory.geometries, 0); assert.equal(r.vaos.size, 0);
});

test('NPCQBpin3 render and shadow hooks preserve their existing receivers and arguments', () => {
  const h = ownership(), g = h.share(new THREE.BoxGeometry(1, 2, 1)), mesh = new THREE.Mesh(g), args = [{}, {}, {}], calls = [];
  mesh.onBeforeRender = function(...received) { calls.push(['main', this, received]); };
  mesh.onBeforeShadow = function(...received) { calls.push(['shadow', this, received]); };
  h.observe(mesh); mesh.onBeforeRender(...args); mesh.onBeforeShadow(...args);
  assert.deepEqual(calls, [['main', mesh, args], ['shadow', mesh, args]]);
  assert.equal(h.users.get(g).mainRendered, true); assert.equal(h.users.get(g).shadowRendered, true);
  h.release(g);
});


test('NPCQBpin3 warm-up upload epochs release real buffers and permit the next owner to reuse the same CPU sources', async () => {
  const h = harness(), r = rendererProbe();
  for (let epoch = 0; epoch < 3; epoch++) {
    const groups = await h.warmupVariants({ frame: async () => {} });
    assert.ok(groups.length >= 2);
    for (const group of groups) group.traverse(o => { if (o.isSkinnedMesh) r.upload(o, epoch === 2 ? 'hidden' : 'main'); });
    assert.ok(r.live.size > 0);
    for (const group of groups) { group.userData.hpWarmReleaseGeometry(); group.userData.hpWarmReleaseGeometry(); }
    assert.equal(r.live.size, 0); assert.equal(r.vaos.size, 0); assert.equal(r.info.memory.geometries, 0);
  }
  assert.equal(h.loaded.length, 2, 'warm-up reuses the two live immutable CPU sources');
});

test('NPCQBpin3 warm-up abort releases constructed geometry and a subsequent warm-up remains usable', async () => {
  const h = harness(), r = rendererProbe();
  await assert.rejects(h.warmupVariants({ frame: async () => { throw Error('fixture warm-up abort'); } }), /fixture warm-up abort/);
  const groups = await h.warmupVariants({ frame: async () => {} });
  for (const group of groups) group.traverse(o => { if (o.isSkinnedMesh) r.upload(o, 'hidden'); });
  for (const group of groups) group.userData.hpWarmReleaseGeometry();
  assert.equal(r.live.size, 0); assert.equal(r.info.memory.geometries, 0);
});
