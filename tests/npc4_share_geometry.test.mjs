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

const source = fs.readFileSync(process.env.NPCQBPIN2_SOURCE ?? new URL('../js/npc4.js', import.meta.url), 'utf8');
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
const helpers = source.includes('export function npc4ShareGeometry(')
  ? section('export function npc4ShareGeometry(', '// Public crowd controller;').replaceAll('export function ', 'function ') : '';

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
  const run = new Function('THREE', 'tier', 'decoder', 'policy', `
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
    return {actors,templates,root,requestBase,setModel,releaseActor,sourceInUse,npc4CanEvict,disposeTemplate,
      share:typeof npc4ShareGeometry==='function'?npc4ShareGeometry:null,
      release:typeof npc4ReleaseGeometry==='function'?npc4ReleaseGeometry:null};
  `);
  return { ...run(THREE, tier, decoder, policy), loaded };
}
const actor = (id, extra = {}) => ({ id, role: { base: 'P6', id: '01', loop: 'commute', prop: null },
  preset: { look: 0, face: 0, outfit: 1, hair: 0 }, useLite: true, scale: 1, tick: 0, x: 0, y: 0, z: 0, yaw: 0, lod: 'near', ...extra });
const meshOf = a => a.model.getObjectByProperty('isSkinnedMesh', true);
async function ready(h, a) { h.actors.push(a); await h.requestBase(a); h.setModel(a); assert.ok(a.model, 'fixture model arrived'); return a; }
const sourceOf = (h, a) => h.templates.get(a.modelSourceKey).scene.getObjectByProperty('isSkinnedMesh', true).geometry;

test('NPCQBpin2 npc4 actors share source attributes', async () => {
  const h = harness(), people = [];
  for (let i = 0; i < 3; i++) people.push(await ready(h, actor('plain:' + i)));
  const src = sourceOf(h, people[0]), seen = new Set();
  let bytes = geometryBytes(src, seen);
  for (const a of people) {
    const g = meshOf(a).geometry;
    for (const [name, attribute] of Object.entries(src.attributes))
      assert.equal(g.attributes[name], attribute, `NPCQBpin2 ${a.modelSourceKey} attr=${name} shared=false`);
    assert.equal(g.index, src.index, `NPCQBpin2 ${a.modelSourceKey} attr=index shared=false`);
    assert.equal(g.morphAttributes.position, src.morphAttributes.position);
    bytes += geometryBytes(g, seen);
  }
  assert.equal(bytes, geometryBytes(src) + people.length * src.attributes.position.count * 4);
  assert.equal(new Set(people.map(a => meshOf(a).geometry.attributes.aNpcCloth)).size, 3);
  assert.equal(h.loaded.length, 1, 'three actors use one template');
});

test('NPCQBpin2 share interface copies metadata and bounds without mutating source', () => {
  const h = harness(); assert.equal(typeof h.share, 'function');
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

test('NPCQBpin2 aNpcCloth is actor-owned and matches BASE masks for plain, hair, namedRef and useLite', async () => {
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

test('NPCQBpin2 hair owns position, leaves source sha unchanged and cannot bleed across actors', async () => {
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

test('NPCQBpin2 release preserves live shared buffers, cache protection and exactly-once template eviction', async () => {
  const h = harness(), people = [];
  for (let i = 0; i < 3; i++) people.push(await ready(h, actor('dispose:'+i, {preset:{hair:i===0?1:0}})));
  const key = people[0].modelSourceKey, src = sourceOf(h, people[0]), shared = new Set([src.index,...Object.values(src.attributes),...Object.values(src.morphAttributes).flat()]);
  const freed = new Map(), events = new Map();
  const observe = g => g.addEventListener('dispose', () => {
    events.set(g,(events.get(g)??0)+1);
    // Mirror r186 onGeometryDispose; include morph allocations to catch a
    // retained shared morph owner as well as ordinary vertex/index buffers.
    for (const a of [g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()].filter(Boolean)) freed.set(a,(freed.get(a)??0)+1);
  });
  observe(src); for (const a of people) observe(meshOf(a).geometry);
  assert.equal(h.sourceInUse(key),true); assert.equal(h.npc4CanEvict(key),false);
  for (const [i,a] of people.entries()) {
    const g = meshOf(a).geometry, own = Object.values(g.attributes).filter(attr => !shared.has(attr));
    h.releaseActor(a,h.root); h.release(g);
    assert.equal(events.get(g),1,'double release dispatches once');
    for (const attr of own) assert.equal(freed.get(attr),1,'own upload freed once');
    for (const attr of shared) assert.equal(freed.get(attr),undefined,'template upload retained');
    assert.equal(g.index,null);
    if (i===0) assert.notEqual(g.morphAttributes.position,src.morphAttributes.position);
    else assert.equal(g.morphAttributes.position,undefined);
    if (i < 2) { assert.equal(h.sourceInUse(key),true); assert.equal(h.npc4CanEvict(key),false); }
  }
  assert.equal(h.sourceInUse(key),false); assert.equal(h.npc4CanEvict(key),true);
  h.disposeTemplate(h.templates.get(key).scene); h.templates.delete(key);
  for (const attr of shared) assert.equal(freed.get(attr),1,'shared upload freed once on eviction');
});

test('NPCQBpin2 helmet position swaps cannot delete another actor upload or leak a replacement', async () => {
  for (const hair of [0,1]) {
    const h = harness(), a = await ready(h, actor('helmet', {preset:{hair}})), b = await ready(h, actor('neighbor'));
    const src = sourceOf(h,a), g = meshOf(a).geometry, shared = new Set([src.index,...Object.values(src.attributes),...Object.values(src.morphAttributes).flat()]);
    const live = new Set(shared), freed = new Map();
    const upload = () => { for (const attr of [g.index,...Object.values(g.attributes),...Object.values(g.morphAttributes).flat()].filter(Boolean)) live.add(attr); };
    const remove = geometry => { for (const attr of [geometry.index,...Object.values(geometry.attributes),...Object.values(geometry.morphAttributes).flat()].filter(Boolean)) if (live.delete(attr)) freed.set(attr,(freed.get(attr)??0)+1); };
    g.addEventListener('dispose',()=>remove(g)); src.addEventListener('dispose',()=>remove(src)); upload();
    const before = hash(src.attributes.position.array);
    a.trafficHelmet = attachHelmet(a.model,a.modelBones.head,{tier:1,seed:2,ownedGeometry:true});
    assert.ok(a.trafficHelmet);
    for (const mounted of [true,false,true]) {
      a.trafficHelmet.set({mounted,type:'motorbike',role:'driver'}); upload();
      for (const attr of shared) assert.ok(live.has(attr),'neighbor upload retained through helmet swap');
      assert.equal(hash(src.attributes.position.array),before);
    }
    const replacement = g.attributes.position;
    assert.notEqual(replacement,src.attributes.position);
    h.releaseActor(a,h.root);
    assert.equal(live.has(replacement),false,'compressed replacement released');
    for (const attr of shared) assert.ok(live.has(attr),'neighbor remains live after rider release');
    assert.equal(h.npc4CanEvict(b.modelSourceKey),false);
    h.releaseActor(b,h.root); h.disposeTemplate(h.loaded[0].scene);
    assert.equal(live.size,0,'only source allocations remained until template disposal');
    for (const attr of shared) assert.equal(freed.get(attr),1);
  }
});

test('NPCQBpin2 independent skeletons and mixer times deform the shared surface independently', async () => {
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
