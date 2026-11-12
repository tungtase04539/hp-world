import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import * as THREE from '../../lib/three.module.js';

const root = new URL('../../', import.meta.url);
const sha = b => createHash('sha256').update(b).digest('hex');
const copy = x => structuredClone(x);
const holdFactory = () => ({ before() {}, apply() {} });
let modules;
async function feature() {
  for (const name of ['registry', 'renderer', 'flag']) assert.ok(await fs.stat(new URL(`js/npcm/${name}.js`, root)).then(() => true, () => false),
    `FEATURE NPCM4: ${name} must provide body lookup, verified leases and persistent actor animation`);
  return modules ??= Promise.all(['registry', 'renderer', 'flag'].map(n => import(new URL(`js/npcm/${n}.js`, root))));
}
const rigModule = await import('../../js/npc5/rig.js');
const { NPCM_CANONICAL, restFromSkeleton, compensateAll } = await import('../../js/npcm/retarget.js');
const parents = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 12, 13, 14, 11, 16, 17, 17, 11, 20, 21, 22];

function bodyScene({ paletteReverse = false } = {}) {
  const scene = new THREE.Group(), armature = new THREE.Group(); armature.scale.setScalar(.01); scene.add(armature);
  const bones = rigModule.NPC5_JOINTS.map((name, i) => {
    const bone = new THREE.Bone(); bone.name = name;
    bone.position.set(0, i === 0 ? 80 : /Leg|Foot/.test(name) ? -15 : 5, 0);
    return bone;
  });
  bones.forEach((b, i) => (parents[i] < 0 ? armature : bones[parents[i]]).add(b)); scene.updateMatrixWorld(true);
  const palette = paletteReverse ? [...bones].reverse() : bones;
  const skeleton = new THREE.Skeleton(palette); skeleton.calculateInverses();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.1, 0, 0, .1, 0, 0, 0, 1.6, 0], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([palette.indexOf(bones[0]), 0, 0, 0, palette.indexOf(bones[0]), 0, 0, 0, palette.indexOf(bones[0]), 0, 0, 0], 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  g.setIndex([0, 1, 2]); g.userData.npc5Crown = 1.6;
  const material = new THREE.MeshStandardMaterial({ map: new THREE.Texture(), roughness: .25, metalness: .4 });
  const mesh = new THREE.SkinnedMesh(g, material); mesh.bind(skeleton, new THREE.Matrix4()); scene.add(mesh);
  return { scene, animations: [], mesh, skeleton };
}

function fixture({ count = 1, tier = 3, paletteReverse = false } = {}) {
  const template = bodyScene(), donorRest = restFromSkeleton(template.skeleton);
  const clips = NPCM_CANONICAL.map(name => new THREE.AnimationClip(name, 2, [
    new THREE.QuaternionKeyframeTrack('Hips.quaternion', [0, 2], [0, 0, 0, 1, 0, .04, 0, Math.sqrt(1 - .04 ** 2)]),
    new THREE.VectorKeyframeTrack('Hips.position', [0, 2], [0, 80, 0, 0, 81, 0]),
  ]));
  const packs = { f_y: { clips, donor: { rest: donorRest } } }, files = new Map(), parsed = [], textures = [], requests = [];
  const rows = Array.from({ length: count }, (_, i) => {
    const id = 'test_' + i, descriptors = {};
    for (const level of ['hero_t3', 'hero_t2', 'hero_lite', 'l0', 'l1', 'tile128', 'tile256']) {
      const bytes = Buffer.from(id + ':' + level), path = id + '/' + level; files.set(path, bytes);
      descriptors[level] = { path, bytes: bytes.length, sha256: sha(bytes), tris: level.startsWith('tile') ? undefined : 1,
        textures: level.startsWith('hero') || level.startsWith('tile') ? [{ w: 2, h: 2, gpuBytes: 20 }] : [] };
    }
    return { id, canonicalId: `npc.test_${i}`, row: i + 1, named: true, sex: 'F', age: 24, band: 'Y', heightM: 1.6,
      status: 'ready', rigSha256: 'a'.repeat(64), clipClass: 'f_y', files: descriptors, crown: 1.6,
      sockets: rigModule.NPC5_SOCKETS.map(([id, joint, offset]) => [id, joint, offset.map(n => n * 100), true]), restWorld: {}, tint: {} };
  });
  const pending = { ...rows[0], id: 'pending', canonicalId: 'npc.pending', status: 'pending-export', files: null };
  const bodies = { schema: 'npcm-bodies/1', phase: 1, bodies: [...rows, pending] };
  const fetch = async (url, { signal } = {}) => {
    requests.push(String(url)); if (signal?.aborted) throw new DOMException('cancelled', 'AbortError');
    return new Response(files.get(String(url)) ?? '', { status: files.has(String(url)) ? 200 : 404 });
  };
  const parse = async (_bytes, context) => {
    if (context.kind === 'texture') { const t = new THREE.Texture(); textures.push(t); return t; }
    const gltf = bodyScene({ paletteReverse }); parsed.push(gltf); return gltf;
  };
  return { bodies, tier, resolveURL: p => p, fetch, parse, packs, rows, files, parsed, textures, requests, clips, donorRest };
}
function setup(M, options = {}, rendererOptions = {}) {
  const f = fixture(options), registry = M[0].createNpcmRegistry(f), scene = new THREE.Scene();
  const renderer = M[1].createNpcmRenderer({ registry, tier: f.tier, scene,
    renderer: { info: { render: { calls: 0, triangles: 0 } } }, holdFactory, ...rendererOptions });
  return { ...f, registry, renderer, scene };
}
const actorState = (slot, value) => ({ actors: { [slot]: value } });
function resources(gltf) {
  const set = new Set(); gltf.scene.traverse(o => { if (o.geometry) set.add(o.geometry); for (const m of [o.material].flat().filter(Boolean)) {
    set.add(m); for (const v of Object.values(m)) if (v?.isTexture) set.add(v);
  } }); return set;
}

test('FEATURE NPCM4: dormant registry, renderer and pure flag are published', async () => {
  const M = await feature(); assert.equal(M[0].NPCM_BODIES_SCHEMA, 'npcm-bodies/1');
  for (const [search, expected] of [['', false], ['?npcm=1', true], ['npcm=1&x=2', true], ['?npcm=true', false], ['?npcm=0&npcm=1', false]])
    assert.equal(M[2].npcmEnabled(search), expected);
  const provides = [
    ['js/npcm/flag.js', 'export function npcmEnabled\\b'], ['js/npcm/registry.js', "export const NPCM_BODIES_SCHEMA\\s*=\\s*'npcm-bodies/1'"],
    ['js/npcm/registry.js', 'export function createNpcmRegistry\\b'], ['js/npcm/renderer.js', 'export function createNpcmRenderer\\b'],
    ['js/npcm/renderer.js', 'extensions'], ['js/npc5/rig.js', 'sockets = NPC5_SOCKETS'],
    ['content/v2/npcm/bodies.json', '"schema": "npcm-bodies/1"'], ['content/v2/npcm/bodies.json', '"canonicalId": "npc\\.n37_ong_khai"'],
    ['tools/npcm/bodies.mjs', '\\bpin\\b'],
  ];
  for (const [file, expression] of provides) assert.match(await fs.readFile(new URL(file, root), 'utf8'), new RegExp(expression, 'm'), file);
  const child = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', '--input-type=module', '-e', `
    globalThis.fetch = () => { throw Error('unexpected fetch') };
    for (const name of ['registry', 'renderer', 'flag']) await import('./js/npcm/' + name + '.js');
  `], { cwd: root, timeout: 20000, encoding: 'utf8' }); assert.equal(child.status, 0, child.stderr);
});

test('unknown/pending/error bodies fall back without throwing or replacing a live actor', async () => {
  const f = setup(await feature());
  assert.deepEqual(f.registry.resolve('unknown'), { fallback: true, reason: 'NPCM_BODY_UNKNOWN' });
  assert.equal(f.registry.resolve('npc.pending').reason, 'NPCM_BODY_PENDING');
  assert.equal(f.registry.resolve('npc.test_0').id, 'test_0');
  const live = f.renderer.bind('a', 'test_0', { distance: 40 }); await live.ready;
  assert.equal(f.renderer.bind('a', 'pending').reason, 'NPCM_BODY_PENDING'); assert.equal(f.renderer.info().actors.length, 1);
  f.renderer.release('a');
  f.files.set('test_0/l1', Buffer.from('test_0/lX'));
  const bad = f.renderer.bind('bad', 'test_0', { distance: 40 }); const failure = await bad.ready;
  assert.equal(failure.fallback, true); assert.equal(failure.reason, 'NPCM_BODY_ERROR'); assert.equal(failure.error, 'NPCM_FILE_HASH');
  assert.equal(f.registry.resolve('test_0').reason, 'NPCM_BODY_ERROR');
  f.renderer.dispose(); f.registry.dispose(); assert.equal(f.registry.info().refs, 0);
});

test('tier hero caps 0/1/2/4, tier file choice and dialogue rank before distance', async t => {
  const M = await feature();
  for (const tier of [0, 1, 2, 3]) await t.test('tier ' + tier, async () => {
    const f = setup(M, { count: 6, tier });
    for (let i = 0; i < 6; i++) await f.renderer.bind(i, 'test_' + i, { distance: 3 }).ready;
    await f.renderer.update({ dt: 1 / 30 });
    assert.equal(f.renderer.info().heroes, [0, 1, 2, 4][tier]);
    if (tier <= 1) assert.equal(f.renderer.info().actors.some(a => a.lod === 'l0'), false);
    if (tier) assert.ok(f.requests.some(p => p.endsWith(['', 'hero_lite', 'hero_t2', 'hero_t3'][tier])));
    await f.renderer.update(actorState(5, { distance: 20, dialogue: true }));
    assert.equal(f.renderer.info().actors.find(a => a.slot === 5).lod, tier ? 'hero' : 'l1');
    await f.renderer.update({ actors: Object.fromEntries(Array.from({ length: 6 }, (_, i) => [i, { distance: 10, dialogue: false }])) });
    if (tier <= 1) assert.ok(f.renderer.info().actors.every(a => a.lod === 'l1'));
    f.renderer.dispose(); f.registry.dispose(); assert.equal(f.registry.info().refs, 0);
  });
});

test('l1 -> hero -> l1 reuses rig/mixer/action and preserves Walk time within 1e-6', async () => {
  const observations = [], extension = { attach: ctx => observations.push(ctx) };
  const f = setup(await feature(), {}, { extensions: [extension] });
  const mixers = new Set(), originalUpdate = THREE.AnimationMixer.prototype.update;
  THREE.AnimationMixer.prototype.update = function(dt) { mixers.add(this); return originalUpdate.call(this, dt); };
  try {
    const actor = f.renderer.bind('a', 'test_0', { distance: 40 }); await actor.ready;
    await f.renderer.update({ dt: .2, ...actorState('a', { clip: 'Walk' }) });
    const rig = observations[0].rig, mixer = [...mixers].find(m => m.getRoot() === rig.clone);
    assert.ok(mixer); const clip = rig.source.animations.find(c => c.name === 'Walk'), action = mixer.clipAction(clip), before = action.time;
    assert.ok(before > 0);
    await f.renderer.update(actorState('a', { distance: 3 }));
    await f.renderer.update(actorState('a', { distance: 40 }));
    assert.equal(observations.length, 3); assert.ok(observations.every(ctx => ctx.rig === rig)); assert.equal(mixers.size, 1);
    assert.equal(mixer.clipAction(clip), action); assert.equal(actor.info.clip, 'Walk'); assert.ok(Math.abs(action.time - before) <= 1e-6);
    await f.renderer.update({ dt: .1, ...actorState('a', { motion: { speed: 0 }, talking: true }) }); assert.equal(actor.info.clip, 'Talk');
    await f.renderer.update(actorState('a', { motion: { speed: 1 }, talking: true })); assert.equal(actor.info.clip, 'Walk');
    await f.renderer.update(actorState('a', { clip: 'Idle', talking: true })); assert.equal(actor.info.clip, 'Idle');
  } finally { THREE.AnimationMixer.prototype.update = originalUpdate; f.renderer.dispose(); f.registry.dispose(); }
});

test('source clips are compensated copies once per body and finite at 30 Hz over every canonical clip', async () => {
  const M = await feature(), f = fixture(), registry = M[0].createNpcmRegistry(f), lease = await registry.acquire('test_0', 'l1');
  const source = await registry.source('test_0'), again = await registry.source('npc.test_0');
  assert.equal(source.animations, again.animations); assert.deepEqual(source.animations.map(c => c.name), NPCM_CANONICAL);
  const expected = compensateAll(f.clips, f.donorRest, restFromSkeleton(f.parsed[0].skeleton));
  source.animations.forEach((clip, i) => { assert.notEqual(clip, f.clips[i]); assert.notEqual(clip.tracks[0].values, f.clips[i].tracks[0].values);
    assert.deepEqual(Array.from(clip.tracks[0].values), Array.from(expected[i].tracks[0].values)); });
  const rig = rigModule.createNpc5Rig({ source, root: new THREE.Group(), look: f.rows[0], holdFactory });
  for (const clip of NPCM_CANONICAL) for (let n = 0; n < 30; n++) { rig.update({ clip, dt: 1 / 30 });
    assert.ok(rig.skeleton.bones.every(b => b.matrixWorld.elements.every(Number.isFinite))); }
  assert.equal(registry.info().compensations, 1); rig.dispose(); lease.release(); registry.dispose();
});

test('default sockets equal explicit NPC5_SOCKETS and joint-local offsets stay in source joint space', () => {
  const source = bodyScene(), look = { sex: 'F', band: 'Y', age: 24, heightM: 1.6 };
  const a = rigModule.createNpc5Rig({ source, root: new THREE.Group(), look, holdFactory });
  const b = rigModule.createNpc5Rig({ source, root: new THREE.Group(), look, sockets: rigModule.NPC5_SOCKETS, holdFactory });
  for (const [id, matrix] of a.restSockets) assert.deepEqual(matrix.elements, b.restSockets.get(id).elements);
  const rows = rigModule.NPC5_SOCKETS.map(([id, joint], i) => [id, joint, [i + .1, i + .2, i + .3], 'joint-local']);
  const c = rigModule.createNpc5Rig({ source, root: new THREE.Group(), look, sockets: rows, holdFactory });
  for (const [id, joint, offset] of rows) { assert.deepEqual(c.sockets.get(id).position.toArray(), offset); assert.equal(c.sockets.get(id).parent.name, joint); }
  a.dispose(); b.dispose(); c.dispose(); for (const r of resources(source)) r.dispose();
});

test('labelled controls: bytes/hash before parse, hero/resident/payload budgets, failed cache is empty', async t => {
  const M = await feature();
  for (const [label, code, change, lod] of [
    ['byte mismatch', 'NPCM_FILE_BYTES', f => f.files.set('test_0/l1', Buffer.from('short')), 'l1'],
    ['hash mismatch', 'NPCM_FILE_HASH', f => f.files.set('test_0/l1', Buffer.from('test_0/lX')), 'l1'],
    ['tile hash mismatch', 'NPCM_FILE_HASH', f => { const b = Buffer.from(f.files.get('test_0/tile128')); b[0] ^= 1; f.files.set('test_0/tile128', b); }, 'l1'],
    ['hero bytes overrun', 'NPCM_HERO_BUDGET', f => { f.rows[0].files.hero_t3.textures[0].gpuBytes = 25 * 1048576; }, 'hero'],
    ['resident overrun', 'NPCM_TEXTURE_BUDGET', f => { f.rows[0].files.tile128.textures[0].gpuBytes = 97 * 1048576; }, 'l1'],
    ['first payload overrun', 'NPCM_PAYLOAD_BUDGET', f => { f.rows[0].files.l1.bytes = 5 * 1048576; }, 'l1'],
  ]) await t.test(label, async () => {
    const f = fixture(); change(f); const registry = M[0].createNpcmRegistry(f);
    await assert.rejects(registry.acquire('test_0', lod), new RegExp(code));
    assert.equal(f.parsed.length, 0); assert.equal(f.textures.length, 0);
    assert.equal(registry.info().refs, 0); assert.equal(registry.info().bytes, 0); assert.equal(registry.info().cache.length, 0); registry.dispose();
  });
});

test('incompatible rest/bind is rejected and an existing actor keeps its rig and visual', async () => {
  const M = await feature(), f = fixture(), original = f.parse; let count = 0;
  f.parse = async (bytes, ctx) => {
    const result = await original(bytes, ctx);
    if (ctx.kind === 'body' && ++count > 1) {
      result.skeleton.bones[0].position.y += 5; result.scene.updateMatrixWorld(true); result.skeleton.calculateInverses();
    }
    return result;
  };
  const registry = M[0].createNpcmRegistry(f), observations = [], renderer = M[1].createNpcmRenderer({ registry, scene: new THREE.Scene(), tier: 3,
    holdFactory, extensions: [{ attach: ctx => observations.push(ctx) }] });
  const handle = renderer.bind('a', 'test_0', { distance: 40 }); await handle.ready;
  await renderer.update({ dt: .2, ...actorState('a', { clip: 'Walk' }) }); const rig = observations[0].rig;
  const result = await renderer.update(actorState('a', { distance: 3 }));
  assert.equal(result[0].fallback, true); assert.equal(result[0].error, 'NPC5_INCOMPATIBLE_BIND');
  assert.equal(handle.info.lod, 'l1'); assert.equal(observations.length, 1); assert.equal(observations[0].rig, rig);
  assert.equal(registry.info().refs, 1); renderer.dispose(); registry.dispose();
  const bad = fixture(), badParse = bad.parse;
  bad.parse = async (bytes, ctx) => { const gltf = await badParse(bytes, ctx); if (ctx.kind === 'body') gltf.skeleton.boneInverses[0].elements[12] += 1; return gltf; };
  const invalid = M[0].createNpcmRegistry(bad); await assert.rejects(invalid.acquire('test_0', 'l1'), /NPCM_INCOMPATIBLE_BIND/);
  assert.equal(invalid.info().refs, 0); assert.equal(invalid.info().bytes, 0); invalid.dispose();
});

test('release during clip loading and dispose during decoding immediately free leases and later objects', async () => {
  const M = await feature(), f = fixture(); let resumePack, beganPack;
  const started = new Promise(resolve => { beganPack = resolve; }), held = new Promise(resolve => { resumePack = resolve; });
  const pack = f.packs.f_y; f.packs.f_y = async () => { beganPack(); await held; return pack; };
  const registry = M[0].createNpcmRegistry(f), renderer = M[1].createNpcmRenderer({ registry, tier: 3, scene: new THREE.Scene(), holdFactory });
  const handle = renderer.bind('a', 'test_0', { distance: 40 }); await started; assert.equal(registry.info().refs, 1);
  renderer.release('a'); assert.equal(registry.info().refs, 0); resumePack(); await handle.ready; renderer.dispose(); registry.dispose();
  const late = fixture(); let resumeParse, beganParse, gltf;
  const entered = new Promise(resolve => { beganParse = resolve; }), paused = new Promise(resolve => { resumeParse = resolve; });
  late.parse = async (_bytes, ctx) => { assert.equal(ctx.kind, 'body'); gltf = bodyScene(); beganParse(); await paused; return gltf; };
  const cancelled = M[0].createNpcmRegistry(late), pending = cancelled.acquire('test_0', 'l1'), failure = assert.rejects(pending, { name: 'AbortError' });
  await entered; const disposals = [...resources(gltf)].map(resource => { const count = { value: 0 }; resource.addEventListener('dispose', () => count.value++); return count; });
  cancelled.dispose(); assert.equal(cancelled.info().refs, 0); resumeParse(); await failure;
  assert.ok(disposals.every(n => n.value === 1)); assert.equal(cancelled.info().bytes, 0);
});

test('pending reservations enforce combined hero bytes and the first payload includes its verified pack', async () => {
  const M = await feature(), f = fixture({ count: 2, tier: 1 });
  f.rows.forEach(row => { row.files.hero_lite.textures[0].gpuBytes = 3 * 1048576; });
  let resume; const barrier = new Promise(resolve => { resume = resolve; }), fetcher = f.fetch; f.fetch = async (...args) => { await barrier; return fetcher(...args); };
  const registry = M[0].createNpcmRegistry(f), first = registry.acquire('test_0', 'hero');
  await assert.rejects(registry.acquire('test_1', 'hero'), /NPCM_HERO_BUDGET/); assert.equal(registry.info().refs, 1);
  resume(); const lease = await first; lease.release(); registry.dispose();
  const large = fixture({ tier: 0 }); large.packs.f_y = { schema: 'npcm-clips/1', path: 'pack', bytes: 3 * 1048576,
    sha256: 'a'.repeat(64), donor: { rest: large.donorRest } };
  const limited = M[0].createNpcmRegistry(large), l1 = await limited.acquire('test_0', 'l1');
  await assert.rejects(limited.source('test_0'), /NPCM_PAYLOAD_BUDGET/); assert.equal(large.requests.includes('pack'), false);
  l1.release(); limited.dispose();
});

test('pack bytes/hash precede parsing; a class pack is shared and body compensation stays private', async () => {
  const M = await feature();
  for (const corrupt of ['bytes', 'hash', null]) {
    const f = fixture({ count: 2 }), bytes = Buffer.from('shared-pack'), original = f.parse; let packParses = 0;
    f.packs.f_y = { schema: 'npcm-clips/1', path: 'pack.glb', bytes: bytes.length, sha256: sha(bytes), donor: { rest: f.donorRest } };
    f.files.set('pack.glb', corrupt === 'bytes' ? Buffer.from('bad') : corrupt === 'hash' ? Buffer.from('shared-pacX') : bytes);
    f.parse = async (data, ctx) => ctx.kind === 'pack' ? (packParses++, { scene: new THREE.Group(), animations: f.clips }) : original(data, ctx);
    const registry = M[0].createNpcmRegistry(f), lease = await registry.acquire('test_0', 'l1'), initialPayload = registry.info().firstPayload.bytes;
    if (corrupt) {
      await assert.rejects(registry.source('test_0'), new RegExp(corrupt === 'bytes' ? 'NPCM_FILE_BYTES' : 'NPCM_FILE_HASH')); assert.equal(packParses, 0);
    } else {
      const originalValues = Array.from(f.clips[0].tracks[0].values), a = await registry.source('test_0'), b = await registry.source('test_1');
      assert.equal(packParses, 1); assert.notEqual(a.animations[0], b.animations[0]); assert.equal(registry.info().compensations, 2);
      assert.deepEqual(Array.from(f.clips[0].tracks[0].values), originalValues);
      assert.equal(registry.info().firstPayload.bytes, initialPayload + bytes.length); assert.equal(registry.info().firstPayload.files.at(-1), 'pack.glb');
    }
    lease.release(); registry.dispose(); assert.equal(registry.info().refs, 0);
  }
});

test('shared leases and cancellation retain other consumers and dispose each GPU object once', async () => {
  const M = await feature(), f = fixture(); let resume;
  const original = f.fetch, barrier = new Promise(resolve => { resume = resolve; }); f.fetch = async (...args) => { await barrier; return original(...args); };
  const registry = M[0].createNpcmRegistry(f), controller = new AbortController();
  const first = registry.acquire('test_0', 'l1', { signal: controller.signal });
  const firstResult = assert.rejects(first, { name: 'AbortError' }); const second = registry.acquire('test_0', 'l1');
  controller.abort(); resume(); await firstResult; const lease = await second, other = await registry.acquire('test_0', 'l1');
  assert.equal(lease.gltf, other.gltf); assert.equal(f.parsed.length, 1); assert.equal(registry.info().refs, 2);
  const disposals = new Map(); for (const resource of [...resources(f.parsed[0]), ...f.textures]) {
    disposals.set(resource, 0); resource.addEventListener('dispose', () => disposals.set(resource, disposals.get(resource) + 1));
  }
  lease.release(); lease.release(); assert.equal(registry.info().refs, 1); other.release();
  registry.dispose(); registry.dispose(); assert.equal(registry.info().refs, 0); assert.equal(registry.info().bytes, 0);
  assert.ok([...disposals.values()].every(n => n === 1));
});

test('extension attach/update/detach order, palette remap, compatible guard and disposal', async () => {
  const events = [], contexts = [], extension = {
    attach(ctx) { events.push('attach:' + ctx.lod); contexts.push(ctx); }, update(ctx) { events.push('update:' + ctx.lod); },
    detach(ctx) { events.push('detach:' + ctx.lod); }, dispose() { events.push('dispose'); },
  };
  const f = setup(await feature(), { paletteReverse: true }, { extensions: [extension] });
  const handle = f.renderer.bind('a', 'test_0', { distance: 40 }); await handle.ready;
  assert.equal(contexts[0].meshes.length, 1); assert.equal(contexts[0].meshes[0].skeleton, contexts[0].rig.skeleton);
  assert.equal(contexts[0].meshes[0].geometry.attributes.skinIndex.getX(0), 0);
  let checks = 0; const rig = contexts[0].rig, compatible = rig.compatible;
  rig.compatible = source => { checks++; return compatible(source); };
  await f.renderer.update(actorState('a', { distance: 3, clip: 'Walk' }));
  assert.equal(checks, 1); assert.equal(contexts[1].meshes[0].material, f.parsed[1].mesh.material);
  assert.equal(contexts[1].meshes[0].material.roughness, .8); assert.equal(contexts[1].meshes[0].material.metalness, 0);
  f.renderer.release('a'); f.renderer.dispose(); f.registry.dispose();
  assert.deepEqual(events.filter(e => !e.startsWith('update:')), ['attach:l1', 'detach:l1', 'attach:hero', 'detach:hero', 'dispose']);
  assert.equal(f.scene.children.length, 0); assert.equal(f.registry.info().refs, 0);
});

test('recycled slots keep the old body until verification, then release it before promotion', async () => {
  const M = await feature(), f = fixture({ count: 2, tier: 1 });
  f.rows.forEach(row => { row.files.hero_lite.textures[0].gpuBytes = 3 * 1048576; });
  const registry = M[0].createNpcmRegistry(f), scene = new THREE.Scene(), renderer = M[1].createNpcmRenderer({ registry, scene, tier: 1, holdFactory });
  const a = renderer.bind('slot', 'test_0', { distance: 3 }); await a.ready; assert.equal(a.info.lod, 'hero');
  const b = renderer.bind('slot', 'test_1', { distance: 3 }); assert.equal(a.root.parent, scene); await b.ready;
  assert.equal(a.root.parent, null); assert.equal(b.info.lod, 'l1'); await renderer.update({}); assert.equal(b.info.lod, 'hero');
  const hidden = renderer.bind('slot', 'test_0', { distance: 1000 }); await hidden.ready;
  assert.equal(b.root.parent, null); assert.equal(hidden.info.lod, 'hidden'); assert.equal(registry.info().refs, 0);
  renderer.dispose(); registry.dispose();
});

test('real trial_f L1 uses npc5Crown for height within 1 cm and manifest sockets', async () => {
  await feature(); const { parseNode } = await import('../../tools/npcm/registry_smoke.mjs');
  const manifest = JSON.parse(await fs.readFile(new URL('fixtures/export/trial_f/manifest.json', import.meta.url)));
  const bytes = await fs.readFile(new URL('fixtures/export/trial_f/l1.glb', import.meta.url));
  const source = await parseNode(bytes, { kind: 'body', file: manifest.files.l1 });
  const actorRoot = new THREE.Group(), rig = rigModule.createNpc5Rig({ source, root: actorRoot, look: { sex: 'F', band: 'Y', age: 24, heightM: manifest.heightM },
    sockets: manifest.sockets.map(([id, joint, offset]) => [id, joint, offset, 'joint-local']), holdFactory });
  const skinned = []; source.scene.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); }); assert.equal(skinned.length, 1);
  assert.ok(skinned[0].geometry.userData.npc5Crown > 1.5);
  assert.ok(Math.abs(skinned[0].geometry.userData.npc5Crown * rig.info().scale - 1.6) <= .01);
  source.scene.updateMatrixWorld(true); skinned[0].skeleton.update(); let top = -Infinity; const point = new THREE.Vector3();
  for (let i = 0; i < skinned[0].geometry.attributes.position.count; i++) {
    skinned[0].getVertexPosition(i, point).applyMatrix4(skinned[0].matrixWorld); top = Math.max(top, point.y);
  }
  assert.ok(Math.abs(top * rig.info().scale - 1.6) <= .01);
  for (const [id, , offset] of manifest.sockets) assert.deepEqual(rig.sockets.get(id).position.toArray(), offset);
  rig.dispose(); for (const r of resources(source)) r.dispose();
});

test('bodies build/check: 12 named + two extras, deterministic row join, pin verifies every file', async () => {
  await feature(); const B = await import('../../tools/npcm/bodies.mjs');
  const choices = JSON.parse(await fs.readFile(new URL('fixtures/registry/choices.json', import.meta.url))),
    rigged = JSON.parse(await fs.readFile(new URL('fixtures/registry/rigged_sha256.json', import.meta.url)));
  const bodies = B.build({ choices, rigged }); assert.deepEqual(B.build({ choices, rigged }), bodies);
  assert.equal(B.check(bodies).named, 12); assert.equal(bodies.bodies.length, 14);
  assert.deepEqual(bodies.bodies.filter(r => r.named).map(r => r.row), [1, 2, 5, 8, 9, 12, 14, 22, 37, 44, 46, 51]);
  assert.equal(bodies.bodies.find(r => r.id === 'thao_hoa').concept.regenerated, true);
  const committed = JSON.parse(await fs.readFile(new URL('content/v2/npcm/bodies.json', root))); assert.deepEqual(committed, bodies);
  const wrong = copy(bodies); wrong.bodies[0].canonicalId = 'npc.wrong'; assert.throws(() => B.check(wrong), /BINDING/);
  const wrongClass = copy(bodies); wrongClass.bodies[0].clipClass = 'm_e'; assert.throws(() => B.check(wrongClass), /CLIP_CLASS/);
  const cli = spawnSync(process.execPath, ['tools/npcm/bodies.mjs', 'check', 'content/v2/npcm/bodies.json'], { cwd: root, timeout: 20000, encoding: 'utf8' });
  assert.equal(cli.status, 0, cli.stderr);
  for (const sex of ['M', 'F']) for (const band of ['Y', 'A', 'M', 'E']) assert.equal(B.clipClass(sex, band),
    sex === 'M' ? (['Y', 'A'].includes(band) ? 'm_y' : 'm_e') : (['Y', 'A'].includes(band) ? 'f_y' : 'f_me'));
  const dir = await fs.mkdtemp(new URL('fixtures/registry/.pin-', import.meta.url));
  try {
    const f = fixture(), manifest = { schema: 'npcm-body/1', files: f.rows[0].files, crown: 1.6, heightM: 1.6,
      sockets: f.rows[0].sockets, restWorld: { hipsY: .8, quaternions: Array.from({ length: 24 }, () => [0, 0, 0, 1]) },
      tint: { top: '#eeeeee', bottom: '#222222', skin: '#997755' }, sourceSha256: bodies.bodies.find(r => r.id === 'x_trial_f').rigSha256 };
    const writeManifest = () => fs.writeFile(dir + '/manifest.json', JSON.stringify(manifest));
    await fs.mkdir(dir + '/test_0'); for (const [path, bytes] of f.files) await fs.writeFile(dir + '/' + path, bytes); await writeManifest();
    const pinned = B.pin({ bodies, id: 'x_trial_f', body: dir, base: '/npcm/trial' });
    const row = pinned.bodies.find(r => r.id === 'x_trial_f'); assert.equal(row.status, 'ready'); assert.equal(B.check(pinned).ready, 1);
    assert.equal(row.files.l1.path, '/npcm/trial/test_0/l1'); assert.deepEqual(row.sockets, manifest.sockets); assert.equal(row.crown, 1.6);
    assert.equal(bodies.bodies.find(r => r.id === 'x_trial_f').files, null);
    for (const [path, bytes] of f.files) {
      const corrupt = Buffer.from(bytes); corrupt[0] ^= 1; await fs.writeFile(dir + '/' + path, corrupt);
      assert.throws(() => B.pin({ bodies, id: 'x_trial_f', body: dir, base: '' }), /NPCM_FILE_HASH/, 'rehash ' + path);
      await fs.writeFile(dir + '/' + path, Buffer.concat([bytes, Buffer.from('x')]));
      assert.throws(() => B.pin({ bodies, id: 'x_trial_f', body: dir, base: '' }), /NPCM_FILE_BYTES/, 'bytes ' + path);
      await fs.writeFile(dir + '/' + path, bytes);
    }
    assert.throws(() => B.pin({ bodies, id: 'guide', body: dir }), /NPCM_SOURCE_SHA/);
    assert.throws(() => B.pin({ bodies, id: 'guide', body: dir, sourceSha: 'b'.repeat(64) }), /NPCM_SOURCE_OVERRIDE/);
    const overridden = B.pin({ bodies, id: 'guide', body: dir, sourceSha: manifest.sourceSha256 });
    assert.equal(overridden.bodies[0].sourceOverride, manifest.sourceSha256);
    const originalPath = manifest.files.l1.path; manifest.files.l1.path = '../escape'; await writeManifest();
    assert.throws(() => B.pin({ bodies, id: 'x_trial_f', body: dir }), /NPCM_FILE_PATH/);
    manifest.files.l1.path = originalPath; await writeManifest();
    await fs.rename(dir + '/' + originalPath, dir + '/original');
    try {
      let linked = true;
      try { await fs.symlink('../original', dir + '/' + originalPath); }
      catch (e) { if (process.platform === 'win32' && e.code === 'EPERM') linked = false; else throw e; } // Windows thường không có quyền symlink
      if (linked) { assert.throws(() => B.pin({ bodies, id: 'x_trial_f', body: dir }), /NPCM_FILE_PATH/); await fs.unlink(dir + '/' + originalPath); }
    } finally { await fs.rename(dir + '/original', dir + '/' + originalPath); }
    await fs.writeFile(dir + '/bodies.json', JSON.stringify(bodies));
    const pinCli = spawnSync(process.execPath, ['tools/npcm/bodies.mjs', 'pin', '--bodies', dir + '/bodies.json', '--id', 'x_trial_f', '--body', dir,
      '--base', '/npcm/trial', '--out', dir + '/pinned.json'], { cwd: root, timeout: 20000, encoding: 'utf8' });
    assert.equal(pinCli.status, 0, pinCli.stderr); assert.deepEqual(JSON.parse(await fs.readFile(dir + '/pinned.json')), pinned);
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
