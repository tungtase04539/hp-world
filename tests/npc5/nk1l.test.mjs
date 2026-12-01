import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import * as THREE from '../../lib/three.module.js';
import '../net/register.mjs';

const root = new URL('../../', import.meta.url);
const recipe = JSON.parse(await fs.readFile(new URL('./fixtures/nk1l/recipe.json', import.meta.url)));
const contract = JSON.parse(await fs.readFile(new URL('content/v2/npc5/source_contract.json', root)));
const kit = JSON.parse(await fs.readFile(new URL('content/v2/look_kit.json', root)));
const sha = b => createHash('sha256').update(b).digest('hex');
const clone = o => structuredClone(o);
const descriptor = (path, b) => ({ path, bytes: b.length, sha256: sha(b) });
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const tick = () => new Promise(resolve => setImmediate(resolve));

// Public fixture helpers are also replayed by the evidence-only clean exporter.
export function makeKTX({ width = 2, height = 2, rgba = recipe.mask, scheme = 3, corrupt = null } = {}) {
  const mips = [], raw = [], packed = [];
  do {
    const data = Buffer.alloc(width * height * 4); for (let i = 0; i < data.length; i += 4) data.set(rgba, i);
    mips.push({ width, height, bytes: data.length }); raw.push(data); packed.push(scheme ? deflateSync(data, { level: 9 }) : data);
    if (width === 1 && height === 1) break; width = Math.max(1, width >> 1); height = Math.max(1, height >> 1);
  } while (true);
  const n = mips.length, dfd = Buffer.alloc(92), offset = 80 + n * 24 + dfd.length;
  dfd.writeUInt32LE(92, 0); dfd.writeUInt16LE(2, 8); dfd.writeUInt16LE(88, 10); dfd[12] = 1; dfd[13] = 1; dfd[14] = 1; dfd[20] = 4;
  for (let i = 0; i < 4; i++) { dfd.writeUInt16LE(i * 8, 28 + i * 16); dfd[30 + i * 16] = 7; dfd[31 + i * 16] = i === 3 ? 15 : i; dfd.writeUInt32LE(255, 40 + i * 16); }
  const b = Buffer.alloc(offset + packed.reduce((s, d) => s + d.length, 0));
  b.set([171, 75, 84, 88, 32, 50, 48, 187, 13, 10, 26, 10]);
  b.writeUInt32LE(37, 12); b.writeUInt32LE(1, 16); b.writeUInt32LE(mips[0].width, 20); b.writeUInt32LE(mips[0].height, 24);
  b.writeUInt32LE(1, 36); b.writeUInt32LE(n, 40); b.writeUInt32LE(scheme, 44); b.writeUInt32LE(80 + n * 24, 48); b.writeUInt32LE(dfd.length, 52); b.set(dfd, 80 + n * 24);
  let at = offset;
  packed.forEach((p, i) => { b.writeBigUInt64LE(BigInt(at), 80 + i * 24); b.writeBigUInt64LE(BigInt(p.length), 88 + i * 24); b.writeBigUInt64LE(BigInt(raw[i].length), 96 + i * 24); b.set(p, at); at += p.length; });
  if (corrupt === 'level') b.writeBigUInt64LE(0n, 80);
  if (corrupt === 'inflate') b[b.length - 1] ^= 255;
  return { bytes: b, mips, raw: Buffer.concat(raw) };
}
export function packGLB(json, bin) {
  const j = Buffer.from(JSON.stringify(json)), n = (j.length + 3) & ~3, m = (bin.length + 3) & ~3;
  const b = Buffer.alloc(28 + n + m); b.writeUInt32LE(0x46546c67); b.writeUInt32LE(2, 4); b.writeUInt32LE(b.length, 8);
  b.writeUInt32LE(n, 12); b.writeUInt32LE(0x4e4f534a, 16); b.fill(32, 20, 20 + n); b.set(j, 20);
  b.writeUInt32LE(m, 20 + n); b.writeUInt32LE(0x004e4942, 24 + n); b.set(bin, 28 + n); return b;
}
export function makeGLB({ head = false, proxy = false, atlas = null, reversed = false, rigid = false, grip = false, morph = true } = {}) {
  const json = { asset: { version: '2.0', generator: 'NK1l synthetic fixture seed17' }, scenes: [{ nodes: [24] }], scene: 0,
    nodes: recipe.jointNames.map((name, i) => ({ name, translation: recipe.positionsCm[i], children: [] })),
    accessors: [], bufferViews: [], meshes: [], buffers: [{ byteLength: 0 }] };
  recipe.parents.forEach((p, i) => { if (p >= 0) json.nodes[p].children.push(i); });
  json.nodes.push({ name: 'Normalization', scale: [.01, .01, .01], children: [0] });
  const bones = recipe.jointNames.map((n, i) => { const b = new THREE.Bone(); b.name = n; b.position.fromArray(recipe.positionsCm[i]); return b; });
  const norm = new THREE.Group(); norm.scale.setScalar(.01); norm.add(bones[0]); recipe.parents.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); }); norm.updateMatrixWorld(true);
  const chunks = [];
  function view(array) { const b = Buffer.from(array.buffer, array.byteOffset, array.byteLength), at = chunks.reduce((n, b) => n + b.length, 0); json.bufferViews.push({ buffer: 0, byteOffset: at, byteLength: b.length }); chunks.push(b, Buffer.alloc((-b.length) & 3)); return json.bufferViews.length - 1; }
  function attr(array, type, size, componentType = 5126) { const bufferView = view(array), id = json.accessors.length; json.accessors.push({ bufferView, componentType, count: array.length / size, type }); return id; }
  let positions = [...recipe.quad.position]; if (head) positions = positions.map((v, i) => i % 3 === 0 ? v * .6 : i % 3 === 1 ? 1.35 + v * .25 : .01);
  if (proxy) positions = [...recipe.quad.position, ...recipe.quad.position.map((v, i) => i % 3 === 0 ? v * .6 : i % 3 === 1 ? 1.35 + v * .25 : .01)];
  const count = positions.length / 3, uv = proxy ? [...recipe.quad.uv, ...recipe.quad.uv] : recipe.quad.uv;
  const normal = Array.from({ length: count }, () => [0, 0, 1]).flat();
  const p = { attributes: { POSITION: attr(Float32Array.from(positions), 'VEC3', 3), NORMAL: attr(Float32Array.from(normal), 'VEC3', 3), TEXCOORD_0: attr(Float32Array.from(uv), 'VEC2', 2) },
    indices: attr(Uint16Array.from(proxy ? [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7] : recipe.quad.indices), 'SCALAR', 1, 5123) };
  const order = reversed ? [...recipe.jointNames.keys()].reverse() : [...recipe.jointNames.keys()];
  if (!rigid) {
    p.attributes.JOINTS_0 = attr(Uint16Array.from(Array.from({ length: count }, () => [order.indexOf(head ? 17 : 0), 0, 0, 0]).flat()), 'VEC4', 4, 5123);
    p.attributes.WEIGHTS_0 = attr(Float32Array.from(Array.from({ length: count }, () => [1, 0, 0, 0]).flat()), 'VEC4', 4);
    json.skins = [{ joints: order, inverseBindMatrices: attr(Float32Array.from(order.flatMap(i => bones[i].matrixWorld.clone().invert().elements)), 'MAT4', 16) }];
  }
  if (morph && !rigid) {
    p.targets = [{ POSITION: attr(Float32Array.from(positions.map((v, i) => i % 3 === 0 ? .01 : 0)), 'VEC3', 3) }];
    json.accessors[p.targets[0].POSITION].min = [.01, 0, 0]; json.accessors[p.targets[0].POSITION].max = [.01, 0, 0];
  }
  const a = json.accessors[p.attributes.POSITION]; a.min = [Math.min(...positions.filter((_, i) => i % 3 === 0)), Math.min(...positions.filter((_, i) => i % 3 === 1)), 0]; a.max = [.4, 1.7, .02];
  json.meshes.push({ primitives: [p], extras: morph ? { targetNames: ['build_slim'] } : {} });
  json.nodes.push({ name: 'FixturePart', mesh: 0, ...(!rigid && { skin: 0 }), ...(grip && { children: [26] }) }); json.scenes[0].nodes.push(25);
  if (grip) json.nodes.push({ name: 'grip_L', translation: [-.12, .02, 0] });
  const times = attr(Float32Array.of(0, 1), 'SCALAR', 1), rotations = attr(Float32Array.from([0, 0, 0, 1, 0, Math.sin(.1), 0, Math.cos(.1)]), 'VEC4', 4);
  json.animations = [{ name: 'Walk', samplers: [{ input: times, output: rotations, interpolation: 'LINEAR' }], channels: [{ sampler: 0, target: { node: 0, path: 'rotation' } }] }];
  let atlasView;
  if (atlas) { atlasView = view(atlas); json.images = [{ mimeType: 'image/ktx2', bufferView: atlasView }]; }
  json.buffers[0].byteLength = chunks.reduce((n, b) => n + b.length, 0);
  return { bytes: packGLB(json, Buffer.concat(chunks)), json, bin: Buffer.concat(chunks), atlasView };
}
export function makePNG(rgba = recipe.mask) {
  function chunk(name, data) { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(name, 4); b.set(data, 8); b.writeUInt32BE(crc32(b.subarray(4, -4)), b.length - 4); return b; }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from([0, ...rgba]))), chunk('IEND', Buffer.alloc(0))]);
}
export function makeFixture({ lookId = 'guide', alternate = false, l0 = true } = {}) {
  const manifest = { schema: 'npc5-bundle/1', sourceContractSha256: sha(Buffer.from(JSON.stringify(contract))), sourceContract: clone(contract), kit: clone(kit),
    parts: [], textures: [], atlases: [], propIds: [], looks: [], profiles: [] };
  const files = new Map(), ktx = makeKTX({ rgba: alternate ? [0, 255, 0, 128] : recipe.mask });
  const envelope = makeGLB({ atlas: ktx.bytes }), head = makeGLB({ head: true }), proxy = makeGLB({ proxy: true });
  files.set('fixture/envelope.glb', envelope.bytes); files.set('fixture/head.glb', head.bytes); files.set('fixture/proxy.glb', proxy.bytes);
  const tex = { id: 'C', allocationId: 'C', page: 'C', role: 'tint', width: 2, height: 2, format: 'rgba8', layers: 1, faces: 1, encoding: 'ktx2',
    mips: ktx.mips, contentSha256: sha(ktx.bytes), decodedSha256: sha(ktx.raw), file: descriptor('fixture/envelope.glb', envelope.bytes), bufferView: envelope.atlasView, encodedSha256: sha(ktx.bytes), samplerMaxLevel: 0 };
  manifest.textures.push(tex);
  const state = { key: 'WORK', parts: { full: { l0: [], l1: [], hero: [], proxy: [] }, lite: { l0: [], l1: [], hero: [], proxy: [] } } };
  for (const variant of ['full', 'lite']) for (const lod of ['l0', 'l1', 'hero', 'proxy']) {
    if (!l0 && lod === 'l0') continue;
    const count = lod === 'l0' || lod === 'hero' || lod === 'proxy' ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const id = variant + '-' + lod + '-' + i, file = i ? 'fixture/head.glb' : 'fixture/envelope.glb';
      const p = { id, kind: i ? 'face' : 'body', designId: i ? 'FF01' : 'G05', sex: 'F', lod, variant, triangles: 2,
        file: descriptor(file, files.get(file)), textureIds: ['C'], page: i ? 'B' : 'A', slots: i ? [6, 4, 11, 3] : [0, 1, 2, 3], surface: [.85, 0, 0, 0], tint: { format: 'PartTint', mask: 'C' },
        morphNames: ['build_slim'], skin: { jointNames: recipe.jointNames } };
      manifest.parts.push(p); state.parts[variant][lod].push(id);
    }
  }
  const look = { ...clone(recipe.baseLook), id: lookId, states: [state] }; manifest.looks.push(look);
  const requests = [];
  const fetcher = async (url, { signal } = {}) => { requests.push({ url: String(url), aborted: signal?.aborted }); const b = files.get(String(url)); return new Response(b ?? '', { status: b ? 200 : 404 }); };
  return { manifest, files, look, requests, fetch: fetcher, resolveURL: p => p, tex, ktx, envelope, head, proxy };
}
let modules;
async function capability() {
  const path = new URL('js/npc5/renderer.js', root);
  assert.ok(await fs.stat(path).then(() => true, () => false), 'FEATURE NK1l: renderer must resolve a D4 look and produce PackedTint colours');
  return modules ??= Promise.all(['renderer', 'assets', 'packed_tint', 'lod', 'rig'].map(n => import(new URL('js/npc5/' + n + '.js', root))));
}
const sceneFor = () => new THREE.Scene();
function setup(M, options = {}, assetOptions = {}) {
  const f = makeFixture(options), assets = M[1].createNpc5Assets({ ...f, ...assetOptions }), scene = sceneFor();
  const renderer = M[0].createNpc5Renderer({ assets, scene, tier: options.tier ?? 0 }); return { ...f, assets, scene, renderer };
}

test('FEATURE NK1l: dormant D4 renderer and PackedTint behavior', async t => {
  const M = await capability(), [R, A, P, L, G] = M;
  await t.test('published D4 lookup expands all sixteen linear palette slots and prop2 independently', async () => {
    const f = setup(M); assert.equal(f.assets.resolveLook('guide').id, 'guide');
    const palette = P.npc5Palette(f.look, { contract, kit }); assert.equal(palette.length, 16);
    for (let i = 0; i < 16; i++) assert.deepEqual(palette[i], P.linearColour(contract.palette.looks[0].hex[i]));
    const actual = P.samplePackedTint({ format: 'GarmentTint', mask: [0, 0, 0, 0], luma: .5, palette }); assert.deepEqual(actual, palette[3]);
    assert.deepEqual(P.samplePackedTint({ mask: [0, 0, 0, .5], palette, slots: [10, 4, 11, 3] }), palette[3]);
    const trumpet = P.npc5Palette({ ...f.look, n: 47, prop: 'trumpet' }, { contract, kit });
    assert.deepEqual(trumpet[13], P.linearColour('#B8923A')); assert.equal(P.NPC5_MATERIALS.trumpet[0], .25);
    for (let i = 0; i < 4; i++) assert.deepEqual(P.samplePackedTint({ format: 'GarmentTint', mask: Array.from({ length: 4 }, (_, j) => +(i === j)), luma: .5, palette }), palette[[0, 1, 2, 8][i]]);
    assert.deepEqual(P.samplePackedTint({ format: 'GarmentTint', mask: [1, 0, 0, 0], luma: .5, palette, pattern: 1 }), palette[12]);
    f.renderer.dispose(); f.assets.dispose();
  });
  await t.test('inert import does not fetch, touch browser storage, install prototypes or create a renderer', () => {
    const child = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', '--input-type=module', '-e', `
      import * as THREE from './lib/three.module.js';
      const before=Object.getOwnPropertyDescriptors(THREE.MeshStandardMaterial.prototype);
      globalThis.fetch=()=>{throw Error('unexpected IO')};
      for(const k of ['localStorage','sessionStorage']) Object.defineProperty(globalThis,k,{get(){throw Error('browser global')}});
      for(const n of ['renderer','assets','packed_tint','rig','lod']) await import('./js/npc5/'+n+'.js');
      const after=Object.getOwnPropertyDescriptors(THREE.MeshStandardMaterial.prototype);
      if(Reflect.ownKeys(before).some(k=>before[k].value!==after[k].value||before[k].get!==after[k].get))throw Error('prototype changed');
    `], { cwd: root, encoding: 'utf8', timeout: 20000 }); assert.equal(child.status, 0, child.stderr);
  });
  await t.test('raw GLB envelope inflates exact RGBA8 mips and rejects corrupt hashes/headers/levels', async () => {
    const f = makeFixture(), env = A.readNpc5GLB(f.envelope.bytes); assert.deepEqual(Buffer.from(env.view(f.envelope.atlasView)), f.ktx.bytes);
    const tex = await A.decodeNpc5KTX2(env.view(f.envelope.atlasView), f.tex); assert.equal(tex.colorSpace, THREE.LinearSRGBColorSpace);
    assert.deepEqual(Buffer.from(tex.image.data), f.ktx.raw.subarray(0, 16)); assert.equal(tex.mipmaps.length, 2); tex.dispose();
    for (const corrupt of ['level', 'inflate']) { const k = makeKTX({ corrupt }); await assert.rejects(A.decodeNpc5KTX2(k.bytes, { ...f.tex, contentSha256: undefined }), /NPC5|incorrect|invalid|decompression failed/); }
    await assert.rejects(A.decodeNpc5KTX2(f.ktx.bytes, { ...f.tex, contentSha256: '0'.repeat(64) }), /CONTENT_HASH/);
    assert.throws(() => A.readNpc5GLB(f.envelope.bytes.subarray(0, -4)), /GLB_HEADER/);
    const bad = clone(f.envelope.json); bad.buffers = []; assert.throws(() => A.readNpc5GLB(packGLB(bad, f.envelope.bin)), /GLB_BUFFER/);
  });
  await t.test('actual tiny skinned GLB parts merge without welding, preserve UVs/morphs and share refs', async () => {
    const f = setup(M, { tier: 3 }); const a = f.renderer.bind('a', f.look), b = f.renderer.bind('b', f.look); await Promise.all([a.ready, b.ready]);
    assert.equal(a.info.error, null); assert.equal(a.info.lod, 'l1');
    const meshes = []; f.scene.traverse(m => { if (m.isSkinnedMesh) meshes.push(m); }); assert.equal(meshes.length, 2);
    assert.equal(meshes[0].geometry, meshes[1].geometry); assert.notEqual(meshes[0].skeleton, meshes[1].skeleton);
    assert.equal(meshes[0].geometry.attributes.position.count, 4); assert.equal(meshes[0].geometry.morphAttributes.position.length, 14);
    assert.equal(meshes[0].geometry.morphAttributes.position[11].array[0], Math.fround(.01));
    assert.equal(meshes[0].morphTargetInfluences[11], .7); assert.equal(meshes[0].skeleton.bones.length, 24);
    assert.deepEqual(Array.from(meshes[0].geometry.attributes.uv.array), recipe.quad.uv);
    f.renderer.release('a'); assert.equal(f.assets.info().merged[0].refs, 1);
    f.renderer.release('b'); assert.equal(f.assets.info().geometryBytes, 0); assert.equal(f.assets.info().residentBytes, 0);
    f.renderer.dispose(); f.assets.dispose();
  });
  await t.test('L0 has two groups, L1 one draw, proxy four triangles, root and sampled pose survive LOD swaps', async () => {
    const f = setup(M, { tier: 3 }), a = f.renderer.bind('a', f.look); await a.ready; const root = a.root;
    await f.renderer.update({ dt: .2, actors: { a: { distance: 12, clip: 'Walk' } } });
    assert.equal(a.info.lod, 'l0'); assert.equal(a.info.calls, 2); assert.equal(a.info.triangles, 4);
    let mesh; root.traverse(m => { if (m.isSkinnedMesh) mesh = m; }); const hips = mesh.skeleton.bones[0], q = hips.quaternion.clone();
    root.position.set(4, 5, 6); await f.renderer.update({ actors: { a: { distance: 40 } } });
    assert.equal(a.root, root); assert.equal(a.info.lod, 'l1'); assert.equal(a.info.calls, 1);
    assert.deepEqual(root.position.toArray(), [4, 5, 6]); assert.ok(hips.quaternion.angleTo(q) < 1e-7);
    await f.renderer.update({ actors: { a: { distance: 90 } } }); assert.equal(a.info.lod, 'proxy'); assert.equal(a.info.triangles, 4);
    f.renderer.dispose(); f.assets.dispose();
  });
  await t.test('a pending LOD retains the live visual resource refs until the replacement attaches', async () => {
    const f = makeFixture(), gate = deferred();
    const assets = A.createNpc5Assets({ ...f, fetch: async (url, options) => { if (url === 'fixture/head.glb') await gate.promise; return f.fetch(url, options); } });
    const scene = sceneFor(), renderer = R.createNpc5Renderer({ assets, scene, tier: 3 });
    const actor = renderer.bind('a', f.look); await actor.ready;
    const key = assets.info().merged[0].key; let sourceDisposed = 0;
    // Source geometry is needed by the live L1 lease while L0 is streaming.
    const live = await assets.acquire(assets.plan(f.look, { lod: 'l1', tier: 3 }));
    live.parts[0].gltf.scene.traverse(m => { if (m.isMesh) m.geometry.addEventListener('dispose', () => sourceDisposed++); }); live.release();
    const pending = renderer.update({ actors: { a: { distance: 12 } } }); await tick();
    assert.equal(actor.info.lod, 'l1'); assert.equal(actor.info.pending, true); assert.equal(sourceDisposed, 0);
    assert.equal(assets.info().merged.find(row => row.key === key).refs, 1);
    gate.resolve(); await pending; assert.equal(actor.info.lod, 'l0'); assert.equal(actor.info.error, null);
    renderer.dispose(); assets.dispose(); assert.equal(sourceDisposed, 1);
  });
  await t.test('chooseNpc5LOD preserves every NPC4 boundary and the four metre hysteresis, with tier/hero caps', async () => {
    const { chooseLOD } = await import('../../js/npc4_policy.js');
    for (let tier = 0; tier < 4; tier++) for (const prev of [undefined, 'near', 'mid', 'far', 'hidden']) for (let d = 0; d <= 146; d += .5) {
      const c = L.chooseNpc5LOD(d, prev, tier); assert.equal(c.policy, chooseLOD(d, prev, tier));
      if (tier <= 1 && c.policy === 'near') assert.equal(c.lod, 'l1');
    }
    for (let tier = 0; tier < 4; tier++) for (let rank = 0; rank < 6; rank++) {
      const c = L.chooseNpc5LOD(7, 'near', tier, { heroRank: rank }); assert.equal(c.hero, rank < [0, 1, 2, 4][tier]);
    }
    assert.equal(L.chooseNpc5LOD(7.001, 'near', 3, { heroRank: 0 }).hero, false);
    assert.equal(L.chooseNpc5LOD(90, 'far', 1, { heroRank: 0, dialogue: true }).hero, true);
    for (let tier = 0; tier < 4; tier++) {
      const f = setup(M, { tier }); const handles = Array.from({ length: 5 }, (_, i) => f.renderer.bind(String(i), f.look)); await Promise.all(handles.map(h => h.ready));
      await f.renderer.update({ actors: Object.fromEntries(handles.map((_, i) => [String(i), { distance: 2 + i }])) });
      assert.equal(f.renderer.info().heroCount, [0, 1, 2, 4][tier]);
      await f.renderer.update({ actors: Object.fromEntries(handles.map((_, i) => [String(i), { distance: i === 4 ? 1 : 9 }])) });
      assert.equal(f.renderer.info().heroCount, tier ? 1 : 0);
      f.renderer.dispose(); f.assets.dispose();
    }
  });
  await t.test('small tier first request graph cannot load A/B or full Hero', async () => {
    for (const tier of [0, 1]) {
      const f = setup(M, { tier }); const h = f.renderer.bind('a', f.look); await h.ready;
      assert.equal(h.info.lod, tier ? 'l1' : 'proxy'); assert.ok(f.requests.every(r => /envelope|head/.test(r.url)));
      assert.ok(f.assets.info().firstPayload.bytes <= 2097152);
      assert.throws(() => f.assets.plan(f.look, { lod: 'l0', tier }), /SMALL_TIER_L0/);
      await f.renderer.update({ actors: { a: { distance: 2 } } });
      assert.equal(h.info.lod, tier ? 'hero' : 'l1'); assert.ok(f.assets.info().cache.every(c => !/g:full/.test(c.key)));
      f.renderer.dispose(); f.assets.dispose();
    }
  });
  await t.test('reversed asynchronous A/B loads and release/reacquire never reattach a stale generation', async () => {
    const f = makeFixture(), gate = deferred(), calls = [], first = f.files.get('fixture/envelope.glb'); let blocked = true;
    // A and B deliberately have independent allocations and files, so reversed
    // completion is meaningful rather than waiting on the same shared atlas.
    const proxy = makeGLB({ proxy: true }); f.files.set('fixture/second.glb', first); f.files.set('fixture/proxy-second.glb', proxy.bytes);
    f.manifest.textures.push({ ...clone(f.tex), id: 'second', allocationId: 'second', file: descriptor('fixture/second.glb', first) });
    for (const p of f.manifest.parts.filter(p => p.lod === 'proxy')) { p.textureIds = ['second']; p.tint.mask = 'second'; }
    for (const variant of ['full', 'lite']) { const ids = f.look.states[0].parts[variant].proxy; ids.splice(1); const p=f.manifest.parts.find(p=>p.id===ids[0]);p.file=descriptor('fixture/proxy-second.glb',proxy.bytes);p.triangles=4; }
    const assets = A.createNpc5Assets({ ...f, fetch: async (url, opts) => { calls.push(String(url)); if (String(url).includes('envelope') && blocked) { blocked = false; await gate.promise; return new Response(first); } return f.fetch(url, opts); } });
    const scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene }); const a = r.bind('x', f.look);
    await tick(); const b = r.bind('x', { ...f.look, id: 'second', distance: 90 }); await b.ready;
    assert.equal(b.info.lod, 'proxy'); gate.resolve(); await a.ready; assert.equal(b.info.lod, 'proxy'); assert.equal(scene.children.length, 1);
    r.release('x'); const c = r.bind('x', f.look); await c.ready; assert.notEqual(c.root, a.root); assert.equal(a.root.parent, null);
    for (let i = 0; i < 8; i++) { r.bind('rapid', { ...f.look, id: 'a' + i }); r.release('rapid'); }
    await tick(); assert.equal(scene.children.length, 1); r.dispose(); assets.dispose(); await tick();
    assert.equal(assets.info().residentBytes, 0); assert.equal(assets.info().cache.length, 0);
  });
  await t.test('404 and budget failure remain neutral, never retry automatically, and release all reservations', async () => {
    for (const failure of ['404', 'budget']) {
      let calls = 0, recovered = false;
      const source = makeFixture();
      const f = setup(M, { tier: 3 }, failure === '404' ? { fetch: async (url, opts) => { calls++; return recovered ? source.fetch(url, opts) : new Response('', { status: 404 }); } } : { residentLimit: 19 });
      const h = f.renderer.bind('a', f.look); await h.ready; assert.equal(h.info.lod, 'neutral'); assert.match(h.info.error, failure === '404' ? /HTTP_404/ : /TEXTURE_BUDGET/);
      const before = f.assets.info().rawPayloadBytes, attempts = calls; await f.renderer.update({}); assert.equal(f.assets.info().rawPayloadBytes, before); assert.equal(calls, attempts);
      for (const distance of [12, 2, 200, 40]) await f.renderer.update({ actors: { a: { distance } } });
      assert.equal(calls, attempts); assert.equal(h.info.lod, 'neutral');
      assert.equal(f.assets.info().residentBytes, 0); assert.equal(f.assets.info().cache.length, 0);
      if (failure === '404') { recovered = true; await f.renderer.update({ retry: true }); assert.equal(h.info.lod, 'l1'); assert.ok(calls > attempts); }
      f.renderer.dispose(); f.assets.dispose();
    }
  });
  await t.test('exact resident/payload boundaries reject one byte over and permit equality; live transitions count their union', async () => {
    const f = makeFixture(), bytes = A.npc5TextureBytes(f.tex); assert.equal(bytes, 20);
    for (const offset of [-1, 0]) {
      const assets = A.createNpc5Assets({ ...f, residentLimit: bytes + offset }); const p = assets.plan(f.look, { lod: 'l1', tier: 3 });
      if (offset < 0) await assert.rejects(assets.acquire(p), /TEXTURE_BUDGET/); else { const lease = await assets.acquire(p); assert.equal(assets.info().residentBytes, bytes); lease.release(); }
      assets.dispose();
    }
    const payload = f.envelope.bytes.length;
    for (const offset of [-1, 0]) {
      const assets = A.createNpc5Assets({ ...f, payloadLimit: payload + offset }); const p = assets.plan(f.look, { lod: 'l1', tier: 3 });
      if (offset < 0) await assert.rejects(assets.acquire(p), /FIRST_PAYLOAD_BUDGET/); else (await assets.acquire(p)).release(); assets.dispose();
    }
    const conflict = clone(f.manifest); conflict.textures.push({ ...clone(f.tex), id: 'conflict', width: 1 });
    assert.throws(() => A.createNpc5Assets({ ...f, manifest: conflict }), /MIP_DESCRIPTOR|ALLOCATION_CONFLICT/);
    const broken = clone(f.tex); broken.mips[1].bytes++; assert.throws(() => A.npc5TextureBytes(broken), /MIP_DESCRIPTOR/);
    const transition = makeFixture(); transition.files.set('fixture/new.glb', f.envelope.bytes);
    transition.manifest.textures.push({ ...clone(f.tex), id: 'new', allocationId: 'new', file: descriptor('fixture/new.glb', f.envelope.bytes) });
    const nextLook = clone(transition.look); nextLook.id = 'new'; const np = clone(transition.manifest.parts.find(p => p.id === 'full-l1-0'));
    np.id = 'new'; np.textureIds = ['new']; np.tint.mask = 'new'; transition.manifest.parts.push(np); nextLook.states[0].parts.full.l1 = ['new']; transition.manifest.looks.push(nextLook);
    const ta = A.createNpc5Assets({ ...transition, residentLimit: 39 }); const live = await ta.acquire(ta.plan(transition.look, { lod: 'l1', tier: 3 }));
    await assert.rejects(ta.acquire(ta.plan(nextLook, { lod: 'l1', tier: 3 })), /TEXTURE_BUDGET/); assert.equal(ta.info().residentBytes, 20);
    live.release(); (await ta.acquire(ta.plan(nextLook, { lod: 'l1', tier: 3 }))).release(); ta.dispose();
  });
  await t.test('a later cold look cannot bypass the payload limit after the first look succeeded', async () => {
    const f = makeFixture(), model = clone(f.envelope.json); model.extras = { padding: 'x'.repeat(64) };
    const bytes = packGLB(model, f.envelope.bin), path = 'fixture/large.glb'; f.files.set(path, bytes);
    const part = { ...clone(f.manifest.parts.find(p => p.id === 'full-l1-0')), id: 'large', file: descriptor(path, bytes) };
    f.manifest.parts.push(part); const look = clone(f.look); look.id = 'large'; look.states[0].parts.full.l1 = ['large']; f.manifest.looks.push(look);
    const assets = A.createNpc5Assets({ ...f, payloadLimit: f.envelope.bytes.length });
    const first = await assets.acquire(assets.plan(f.look, { lod: 'l1', tier: 3 }));
    const before = assets.info(); await assert.rejects(assets.acquire(assets.plan(look, { lod: 'l1', tier: 3 })), /FIRST_PAYLOAD_BUDGET/);
    assert.equal(assets.info().residentBytes, before.residentBytes); assert.equal(assets.info().rawPayloadBytes, before.rawPayloadBytes);
    assert.ok(!f.requests.some(r => r.url === path)); assert.deepEqual(assets.info().firstPayload, before.firstPayload);
    first.release(); assets.dispose();
  });
  await t.test('Hero accepts ordinary PNG image bufferViews; malformed PNG and deflate bombs fail closed', async () => {
    const png = makePNG(), td = { ...clone(makeFixture().tex), width: 1, height: 1, mips: [{ width: 1, height: 1, bytes: 4 }], encoding: 'png', contentSha256: sha(png), decodedSha256: sha(Buffer.from(recipe.mask)) };
    const texture = await A.decodeNpc5PNG(png, td); assert.deepEqual(Array.from(texture.image.data), recipe.mask); texture.dispose();
    await assert.rejects(A.decodeNpc5PNG(png, { ...td, decodedSha256: '0'.repeat(64) }), /TEXTURE_DECODED_HASH/);
    const corrupt = Buffer.from(png); corrupt[corrupt.length - 6] ^= 1; await assert.rejects(A.decodeNpc5PNG(corrupt, td), /PNG_CRC/);
    const bomb = makeKTX({ width: 4, height: 4 }); const small = clone(makeFixture().tex);
    const corruptKTX = Buffer.from(bomb.bytes); corruptKTX.writeUInt32LE(2, 20); corruptKTX.writeUInt32LE(2, 24); corruptKTX.writeUInt32LE(2, 40); corruptKTX.writeBigUInt64LE(16n, 96); corruptKTX.writeBigUInt64LE(4n, 120);
    await assert.rejects(A.decodeNpc5KTX2(corruptKTX, { ...small, contentSha256: undefined, decodedSha256: undefined }), /DEFLATE_CORRUPT|INFLATE|KTX_LEVEL/);
  });
  await t.test('joint order remaps by original names and rejects inconsistent inverse binds and weights', async () => {
    const f = makeFixture(), reversed = makeGLB({ reversed: true }), p = f.manifest.parts.find(p => p.id === 'full-l1-0');
    f.files.set('fixture/reversed.glb', reversed.bytes); p.file = descriptor('fixture/reversed.glb', reversed.bytes);
    const assets = A.createNpc5Assets(f), scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene }); const h = r.bind('a', f.look); await h.ready;
    assert.equal(h.info.error, null); let mesh; scene.traverse(m => { if (m.isSkinnedMesh) mesh = m; }); assert.equal(mesh.geometry.attributes.skinIndex.getX(0), 0);
    r.dispose(); assets.dispose();
    const bad = makeFixture(), model = makeGLB(), w = model.json.accessors[model.json.meshes[0].primitives[0].attributes.WEIGHTS_0], view = model.json.bufferViews[w.bufferView];
    model.bin.writeFloatLE(.5, view.byteOffset); const corrupt = packGLB(model.json, model.bin);
    bad.files.set('fixture/weight.glb', corrupt); bad.manifest.parts.find(p => p.id === 'full-l1-0').file = descriptor('fixture/weight.glb', corrupt);
    const ba = A.createNpc5Assets(bad), br = R.createNpc5Renderer({ assets: ba, tier: 3, scene: sceneFor() }); const bh = br.bind('a', bad.look); await bh.ready;
    assert.match(bh.info.error, /WEIGHT_SUM/); assert.equal(bh.info.lod, 'neutral'); br.dispose(); ba.dispose();
  });
  await t.test('double dispose, abort during fetch, pending ceiling and file corruption are contained', async () => {
    const f = makeFixture(), gate = deferred(), controller = new AbortController();
    const assets = A.createNpc5Assets({ ...f, signal: controller.signal, fetch: async () => { await gate.promise; return new Response(f.envelope.bytes); } });
    const pending = assets.acquire(assets.plan(f.look, { lod: 'l1', tier: 0 })); await tick(); controller.abort(); gate.resolve();
    await assert.rejects(pending, /Abort|CANCELLED/); assets.dispose(); assets.dispose(); await tick(); assert.equal(assets.info().residentBytes, 0);
    const small = A.createNpc5Assets({ ...f, maxPendingBytes: 1 }); await assert.rejects(small.acquire(small.plan(f.look, { lod: 'l1', tier: 0 })), /PENDING_BUDGET/); small.dispose();
    const bad = A.createNpc5Assets({ ...f, fetch: async () => new Response(Buffer.alloc(f.envelope.bytes.length)) }); await assert.rejects(bad.acquire(bad.plan(f.look, { lod: 'l1', tier: 0 })), /FILE_HASH/); bad.dispose();
    const r = setup(M); const h = r.renderer.bind(0, r.look); r.renderer.dispose(); r.renderer.dispose(); await h.ready; assert.equal(r.scene.children.length, 0); r.assets.dispose();
  });
  await t.test('rig uses the actual before/apply hold contract after clip and age, with all twelve sockets', async () => {
    const f = makeFixture(), assets = A.createNpc5Assets(f), lease = await assets.acquire(assets.plan(f.look, { lod: 'l1', tier: 3 }));
    const calls = [], root = new THREE.Group(), look = { ...f.look, band: 'E', age: 82 };
    const rig = G.createNpc5Rig({ source: lease.parts[0].gltf, root, look, kit, holdFactory: () => ({ before() { calls.push('before'); }, apply(k) { calls.push(k ? 'apply:hold' : 'apply:null'); } }) });
    rig.update({ dt: .1, clip: 'Walk', hold: { right: [.3, 1.1, .2] } });
    assert.deepEqual(calls, ['before', 'apply:hold']); assert.equal(rig.info().sockets, 12); assert.equal(rig.info().gait, .75);
    assert.ok(Math.abs(rig.byName.get('Spine').rotation.x - 4 * Math.PI / 180) < 1e-6);
    const socket = rig.sockets.get('S_HEAD_TOP'), bone = rig.byName.get('Head');
    const local = socket.position.clone().applyMatrix3(new THREE.Matrix3().setFromMatrix4(root.matrixWorld.clone().invert().multiply(bone.matrixWorld)));
    assert.ok(local.distanceTo(new THREE.Vector3(0, .115, .005)) < .03);
    rig.update({ dt: 0, clip: 'Walk' }); assert.ok(Math.abs(rig.byName.get('Spine').rotation.x - 4 * Math.PI / 180) < 1e-6);
    rig.dispose(); lease.release(); assets.dispose();
  });
  await t.test('all published D4 identities resolve by canonical binding, independent of display name', async () => {
    const f = makeFixture(), d4Looks = JSON.parse(await fs.readFile(new URL('content/v2/npc_looks.json', root)));
    f.manifest.d4Looks = d4Looks;
    f.manifest.looks = contract.bindings.map(b => ({ id: b.canonicalId, d4Id: b.d4Id, states: clone(f.look.states) }));
    const assets = A.createNpc5Assets(f);
    for (const b of contract.bindings) {
      const look = assets.resolveLook(b.canonicalId); assert.equal(look.n, b.row); assert.equal(look.id, b.canonicalId);
      const palette = P.npc5Palette(look, { contract, kit }); assert.equal(palette.length, 16);
      assert.deepEqual(palette, contract.palette.looks.find(p => p.row === b.row).hex.map(P.linearColour));
    }
    assert.equal(assets.info().rawPayloadBytes, 0); assets.dispose();
  });
  await t.test('Hero LRU evicts idle allocations, never referenced ones, and cannot raise tier ceilings', async () => {
    const f = makeFixture();
    for (let i = 0; i < 3; i++) {
      const t = { ...clone(f.tex), id: 'hero' + i, allocationId: 'hero' + i, page: 'hero' }; f.manifest.textures.push(t);
      const p = { ...clone(f.manifest.parts.find(p => p.id === 'full-hero-0')), id: 'hero' + i, textureIds: [t.id], tint: { format: 'PartTint', mask: t.id } }; f.manifest.parts.push(p);
      const l = { ...clone(f.look), id: 'hero' + i }; l.states[0].parts.full.hero = [p.id]; f.manifest.looks.push(l);
    }
    const assets = A.createNpc5Assets({ ...f, heroLimit: 20 });
    const l0 = await assets.acquire(assets.plan('hero0', { lod: 'hero', tier: 3 }));
    await assert.rejects(assets.acquire(assets.plan('hero1', { lod: 'hero', tier: 3 })), /TEXTURE_BUDGET/);
    l0.release(); assert.equal(assets.info().heroBytes, 20); assert.equal(assets.info().cache.find(e => e.kind === 'texture').refs, 0);
    const l1 = await assets.acquire(assets.plan('hero1', { lod: 'hero', tier: 3 })); assert.ok(!assets.info().cache.some(e => e.key === 't:hero0')); l1.release(); assets.dispose();
    for (let tier = 0; tier < 4; tier++) {
      const pool = A.createNpc5Assets({ ...f, residentLimit: Infinity, heroLimit: Infinity });
      const bytes = L.NPC5_LIMITS.resident[tier], reservation = pool.reserveAuxTexture('ceiling', bytes, { tier });
      assert.equal(pool.info().residentBytes, bytes); assert.throws(() => pool.reserveAuxTexture('over', 1, { tier }), /TEXTURE_BUDGET/);
      reservation.release(); pool.dispose();
    }
  });
  await t.test('dispose assets before live actors, shared bone allocations and pending transfer cleanup stay nonnegative', async () => {
    const f = makeFixture(), assets = A.createNpc5Assets(f), scene = sceneFor();
    const r1 = R.createNpc5Renderer({ assets, scene, tier: 3 }), r2 = R.createNpc5Renderer({ assets, scene, tier: 3 });
    await Promise.all([r1.bind('a', f.look).ready, r2.bind('b', f.look).ready]);
    assert.equal(assets.info().cache.filter(e => e.kind === 'bone-rgba32f').length, 2);
    assets.dispose(); r1.dispose(); r2.dispose(); assets.dispose();
    assert.equal(assets.info().residentBytes, 0); assert.equal(assets.info().geometryBytes, 0); assert.equal(scene.children.length, 0);
  });
  await t.test('nonstandard source morphs survive merging with their names and independent attributes', async () => {
    const f = makeFixture(), glb = makeGLB(); glb.json.meshes[0].extras.targetNames = ['grip23mm'];
    glb.json.meshes[0].primitives[0].targets[0].NORMAL = glb.json.meshes[0].primitives[0].targets[0].POSITION;
    const bytes = packGLB(glb.json, glb.bin); f.files.set('fixture/morph.glb', bytes);
    f.manifest.parts.find(p => p.id === 'full-l1-0').file = descriptor('fixture/morph.glb', bytes);
    const assets = A.createNpc5Assets(f), scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene }); const h = r.bind('a', f.look); await h.ready;
    assert.equal(h.info.error, null); let m; scene.traverse(o => { if (o.isSkinnedMesh) m = o; });
    assert.ok('grip23mm' in m.morphTargetDictionary); const i = m.morphTargetDictionary.grip23mm; assert.equal(m.geometry.morphAttributes.position[i].array[0], Math.fround(.01));
    assert.equal(m.geometry.morphAttributes.normal[i].array[0], Math.fround(.01));
    await r.update({ actors: { a: { morphs: { grip23mm: 1 } } } });
    assert.equal(m.morphTargetInfluences[i], 1); await r.update({}); assert.equal(m.morphTargetInfluences[i], 1);
    r.dispose(); assets.dispose();
  });
  await t.test('BH second grip uses the published empty and second prop has its own palette/surface', async () => {
    const f = makeFixture(), glb = makeGLB({ head: true, grip: true }), bytes = glb.bytes;
    f.look.prop2 = 'trumpet'; f.files.set('fixture/trumpet.glb', bytes);
    const d = f.manifest.parts.find(p => p.id === 'full-hero-1'); Object.assign(d, { kind: 'prop', designId: 'trumpet', twoHanded: true, file: descriptor('fixture/trumpet.glb', bytes), slots: [13, 14, 15, 9] }); delete d.surface;
    const contacts = [], assets = A.createNpc5Assets(f), scene = sceneFor();
    const r = R.createNpc5Renderer({ assets, tier: 3, scene, holdFactory: () => ({ before() {}, apply(k) { if (k?.left) contacts.push([...k.left]); } }) });
    const h = r.bind('a', f.look); await h.ready; await r.update({ actors: { a: { distance: 2 } } }); assert.equal(h.info.error, null); assert.ok(contacts.length);
    let prop; scene.traverse(m => { if (m.userData.npc5Part?.designId === 'trumpet') prop = m; });
    assert.equal(prop.geometry.attributes.aPropIndex.getX(0), 1); assert.equal(prop.geometry.attributes.aSurface.getX(0), .25); assert.ok(Math.abs(prop.geometry.attributes.aSurface.getY(0) - .8) < 1e-6);
    const u = prop.material.userData.npc5Tint.uniforms; assert.deepEqual(u.uPropPal.value[3].toArray(), P.linearColour('#B8923A'));
    r.dispose(); assets.dispose();
  });
  await t.test('BH measures the left grip after the driving right hold has moved its socket', async () => {
    const f = makeFixture(), prop = makeGLB({ rigid: true, grip: true }); f.files.set('fixture/driven.glb', prop.bytes);
    Object.assign(f.manifest.parts.find(p => p.id === 'full-hero-1'), { kind: 'prop', designId: 'trumpet', socket: 'S_RH', twoHanded: true,
      file: descriptor('fixture/driven.glb', prop.bytes) });
    let left;
    const assets = A.createNpc5Assets(f), scene = sceneFor(), renderer = R.createNpc5Renderer({ assets, scene, tier: 3,
      holdFactory(root, chains) {
        const wrist = chains[1].wrist, original = wrist.position.clone();
        return { before() { wrist.position.copy(original); }, apply(kin) {
          wrist.position.copy(original); if (kin?.right) wrist.position.x += 10;
          if (kin?.left) left = [...kin.left]; root.updateMatrixWorld(true);
        } };
      } });
    const actor = renderer.bind('a', f.look); await actor.ready;
    await renderer.update({ actors: { a: { distance: 2, hold: { right: [.4, 1, 0] } } } });
    assert.equal(actor.info.error, null); assert.ok(left);
    const grip = actor.root.getObjectByName('grip_L'), actual = actor.root.worldToLocal(grip.getWorldPosition(new THREE.Vector3()));
    assert.ok(actual.distanceTo(new THREE.Vector3(...left)) < 1e-6, `${actual.toArray()} vs ${left}`);
    renderer.dispose(); assets.dispose();
  });
  await t.test('failed actor attachment frees its rig and all auxiliary texture reservations', async () => {
    const f = setup(M, { tier: 3 }, { residentLimit: 2324 });
    const h = f.renderer.bind('a', f.look); await h.ready;
    assert.equal(h.info.lod, 'neutral'); assert.match(h.info.error, /TEXTURE_BUDGET/);
    assert.equal(f.assets.info().residentBytes, 0); assert.equal(f.assets.info().geometryBytes, 0);
    assert.equal(h.info.rig, null); assert.equal(f.assets.info().cache.length, 0);
    f.renderer.dispose(); f.assets.dispose();
  });
  await t.test('a throwing or malformed hold adapter leaves only the neutral visual and no rig allocation', async () => {
    for (const holdFactory of [() => { throw Error('fixture hold failed'); }, () => ({ before() {} })]) {
      const f = makeFixture(), assets = A.createNpc5Assets(f), scene = sceneFor();
      const renderer = R.createNpc5Renderer({ assets, scene, tier: 3, holdFactory });
      const actor = renderer.bind('a', f.look); await actor.ready;
      assert.match(actor.info.error, /fixture hold failed|NPC5_HOLD_CONTRACT/);
      assert.equal(actor.info.lod, 'neutral'); assert.equal(actor.info.rig, null);
      assert.deepEqual(actor.root.children.map(child => child.name), ['npc5-neutral']);
      assert.equal(assets.info().residentBytes, 0); assert.equal(assets.info().geometryBytes, 0);
      assert.equal(assets.info().cache.length, 0); renderer.dispose(); assets.dispose();
    }
  });
  await t.test('hiding a Hero removes detached socket meshes and a failed re-entry remains visibly neutral', async () => {
    const f = makeFixture(), prop = makeGLB({ rigid: true, grip: true }); f.files.set('fixture/rigid.glb', prop.bytes);
    const d = f.manifest.parts.find(p => p.id === 'full-hero-1');
    Object.assign(d, { kind: 'prop', designId: 'phone', socket: 'S_RH', file: descriptor('fixture/rigid.glb', prop.bytes), slots: [13, 14, 15, 9] });
    let fail = false; const assets = A.createNpc5Assets({ ...f, fetch: (url, opts) => fail ? new Response('', { status: 404 }) : f.fetch(url, opts) });
    const scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene }); const h = r.bind('a', f.look); await h.ready;
    await r.update({ actors: { a: { distance: 2 } } }); assert.equal(h.info.lod, 'hero');
    let detached; h.root.traverse(o => { if (o.name === 'npc5-full-hero-1') detached = o; }); assert.ok(detached?.parent);
    await r.update({ actors: { a: { distance: 200 } } }); assert.equal(detached.parent, null);
    assert.equal(h.root.visible, false); fail = true; await r.update({ actors: { a: { distance: 40 } } });
    assert.equal(h.info.lod, 'neutral'); assert.equal(h.root.visible, true); assert.equal(h.root.getObjectByName('npc5-neutral').visible, true);
    r.dispose(); assets.dispose();
  });
  await t.test('helmet helper geometry is adapted, shared and released on Hero loss; hair compression is reversible', async () => {
    const f = makeFixture();
    const d = f.manifest.parts.find(p => p.id === 'full-hero-1'); Object.assign(d, { kind: 'hair', designId: 'HF02' });
    const source = new THREE.BoxGeometry(2, 1, 2), before = Object.keys(source.attributes); let builds = 0;
    const assets = A.createNpc5Assets(f), scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene, helmetGeometry: () => { builds++; return source; } });
    const h = r.bind('a', f.look); await h.ready;
    await r.update({ actors: { a: { distance: 2, riding: true } } }); assert.equal(h.info.error, null);
    const helmet = h.root.getObjectByName('npc5-helmet'); assert.ok(helmet?.visible); assert.notEqual(helmet.geometry, source);
    assert.equal(helmet.geometry.attributes.aSlot.getX(0), 7); assert.equal(h.info.calls, 3); assert.equal(builds, 1);
    assert.deepEqual(Object.keys(source.attributes), before); assert.ok(assets.info().merged.some(g => g.key === 'npc5-helmet:3'));
    let hair; h.root.traverse(m => { if (m.userData.npc5Part?.kind === 'hair') hair = m; });
    assert.ok(hair.geometry.attributes.aRideDelta.array.some(n => n !== 0));
    const positions = [...hair.geometry.attributes.position.array];
    await r.update({ actors: { a: { distance: 2, riding: false } } }); assert.equal(helmet.visible, false);
    assert.equal(hair.material.userData.npc5Tint.uniforms.uRiding.value, 0); assert.deepEqual([...hair.geometry.attributes.position.array], positions);
    await r.update({ actors: { a: { distance: 40 } } }); assert.equal(helmet.parent, null);
    assert.ok(!assets.info().merged.some(g => g.key === 'npc5-helmet:3')); r.dispose(); assets.dispose(); source.dispose();
  });
  await t.test('a valid GLB with changed vertex bytes still fails its declared content hash', async () => {
    const f = makeFixture(), changed = Buffer.from(f.envelope.bytes);
    const view = f.envelope.json.bufferViews[f.envelope.json.accessors[f.envelope.json.meshes[0].primitives[0].attributes.POSITION].bufferView];
    changed[28 + changed.readUInt32LE(12) + view.byteOffset] ^= 1;
    assert.doesNotThrow(() => A.readNpc5GLB(changed));
    const assets = A.createNpc5Assets({ ...f, fetch: (url, opts) => String(url).endsWith('envelope.glb') ? new Response(changed) : f.fetch(url, opts) });
    await assert.rejects(assets.acquire(assets.plan(f.look, { lod: 'l1', tier: 3 })), /FILE_HASH/);
    assert.equal(assets.info().residentBytes, 0); assets.dispose();
  });
  await t.test('payload counters distinguish measured transfer bytes from the decoded response estimate', async () => {
    for (const measured of [false, true]) {
      const f = makeFixture(), assets = A.createNpc5Assets({ ...f, fetch: url => new Response(f.files.get(String(url)), { headers: measured ? { 'x-npc5-transfer-bytes': '123' } : {} }) });
      const lease = await assets.acquire(assets.plan(f.look, { lod: 'l1', tier: 3 }));
      const info = assets.info(); assert.equal(info.rawPayloadBytes, f.envelope.bytes.length);
      assert.equal(info.transferPayloadBytes, measured ? 123 : f.envelope.bytes.length); assert.equal(info.transferPayloadEstimated, !measured);
      lease.release(); assets.dispose();
    }
  });
  await t.test('published rigid sockets merge into the original joint palette at L0 and keep the two group budget', async () => {
    const f = makeFixture(), prop = makeGLB({ rigid: true, grip: true }); f.files.set('fixture/rigid.glb', prop.bytes); f.look.prop2 = 'trumpet';
    const d = f.manifest.parts.find(p => p.id === 'full-l0-1');
    Object.assign(d, { kind: 'prop', designId: 'trumpet', sockets: ['S_RH', 'S_LH'], file: descriptor('fixture/rigid.glb', prop.bytes) }); delete d.slots;
    const contacts = [], assets = A.createNpc5Assets(f), scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene,
      holdFactory: () => ({ before() {}, apply(k) { if (k?.left) contacts.push(k.left); } }) });
    const h = r.bind('a', f.look); await h.ready; await r.update({ actors: { a: { distance: 12 } } });
    assert.equal(h.info.error, null); assert.equal(h.info.calls, 2); assert.equal(h.info.triangles, 4); assert.ok(contacts.length);
    let merged; h.root.traverse(m => { if (m.isSkinnedMesh) merged = m; });
    assert.equal(merged.geometry.attributes.position.count, 8); assert.equal(merged.geometry.attributes.skinIndex.getX(4), 23);
    assert.equal(merged.geometry.attributes.aPropIndex.getX(4), 1);
    h.root.updateMatrixWorld(true);
    const actual = merged.applyBoneTransform(4, new THREE.Vector3().fromBufferAttribute(merged.geometry.attributes.position, 4));
    const expected = new THREE.Vector3().fromArray(recipe.quad.position).applyMatrix4(h.root.getObjectByName('S_RH').matrixWorld);
    assert.ok(actual.distanceTo(expected) < 1e-5, `${actual.toArray()} vs ${expected.toArray()}`);
    r.dispose(); assets.dispose();
  });
  await t.test('Hero accepts the contract grip_L empty at GLB scene scope and shares rigid geometry', async () => {
    const f = makeFixture(), prop = makeGLB({ rigid: true, grip: true });
    prop.json.nodes[25].translation = [.2, .1, 0];
    delete prop.json.nodes[25].children; prop.json.scenes[0].nodes.push(26); const bytes = packGLB(prop.json, prop.bin); f.files.set('fixture/rigid.glb', bytes);
    const d = f.manifest.parts.find(p => p.id === 'full-hero-1');
    Object.assign(d, { kind: 'prop', designId: 'trumpet', sockets: ['S_RH', 'S_LH'], file: descriptor('fixture/rigid.glb', bytes) });
    const assets = A.createNpc5Assets(f), scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 3, scene });
    const a = r.bind('a', f.look), b = r.bind('b', f.look); await Promise.all([a.ready, b.ready]);
    await r.update({ actors: { a: { distance: 2 }, b: { distance: 3 } } });
    assert.equal(a.info.error, null); assert.equal(b.info.error, null);
    const props = []; scene.traverse(m => { if (m.name === 'npc5-full-hero-1') props.push(m); });
    assert.equal(props.length, 2); assert.equal(props[0].geometry, props[1].geometry); assert.ok(props[0].getObjectByName('grip_L'));
    assert.ok(Math.abs(props[0].geometry.attributes.position.getX(0) - (recipe.quad.position[0] + .2)) < 1e-6);
    assert.ok(Math.abs(props[0].getObjectByName('grip_L').position.x + .12) < 1e-6);
    r.release('a'); assert.equal(props[0].parent, null); assert.ok(props[1].parent); r.dispose(); assets.dispose();
  });
  await t.test('a pending Hero loses its cap and releases reservations before the replacement Hero acquires', async () => {
    for (const pendingIndex of [0, 1]) {
    const f = makeFixture(), gate = deferred();
    for (let i = 0; i < 2; i++) {
      const path = `fixture/hero${i}.glb`; f.files.set(path, f.envelope.bytes);
      const texture = { ...clone(f.tex), id: 'hero' + i, allocationId: 'hero' + i, page: 'hero', file: descriptor(path, f.envelope.bytes) };
      f.manifest.textures.push(texture);
      const look = clone(f.look); look.id = 'hero' + i; look.states[0].parts.lite.hero = look.states[0].parts.lite.hero.map((id, j) => {
        const p = { ...clone(f.manifest.parts.find(p => p.id === id)), id: `hero${i}-part${j}`, textureIds: [texture.id], tint: { format: 'PartTint', mask: texture.id } };
        f.manifest.parts.push(p); return p.id;
      }); f.manifest.looks.push(look);
    }
    const assets = A.createNpc5Assets({ ...f, heroLimit: 1812, fetch: async (url, opts) => { if (url === `fixture/hero${pendingIndex}.glb`) await gate.promise; return f.fetch(url, opts); } });
    const scene = sceneFor(), r = R.createNpc5Renderer({ assets, tier: 1, scene });
    const a = r.bind('a', 'hero0'), b = r.bind('b', 'hero1'); await Promise.all([a.ready, b.ready]);
    const pending = r.update({ actors: { a: { distance: pendingIndex ? 40 : 2 }, b: { distance: pendingIndex ? 2 : 40 } } }); await tick();
    await r.update({ actors: { a: { distance: pendingIndex ? 2 : 40 }, b: { distance: pendingIndex ? 40 : 2 } } });
    const winner = pendingIndex ? a : b, loser = pendingIndex ? b : a;
    assert.equal(winner.info.error, null); assert.equal(winner.info.lod, 'hero'); assert.equal(r.info().heroCount, 1);
    gate.resolve(); await pending; assert.equal(loser.info.lod, 'l1'); assert.equal(winner.info.lod, 'hero');
    r.dispose(); assets.dispose();
    }
  });
  await t.test('D4 material constants reach per-part surfaces and the garment roughness uniforms', async () => {
    const expected = { cotton: [.85, 0], linen: [.9, 0], denim: [.9, 0], knit: [.95, 0], polyester: [.55, 0], windbreaker: [.55, 0],
      silk: [.5, 0], leather: [.6, 0], rubber: [.4, 0], PVC: [.4, 0], oilskin: [.4, 0], hivis: [.7, 0], reflective: [.35, 0],
      plastic: [.35, 0], metal: [.4, .8], skin: [.6, 0], hair: [.55, 0], trumpet: [.25, .8] };
    for (const [material, constants] of Object.entries(expected)) assert.deepEqual(P.npc5Surface({ material }, kit).slice(0, 2), constants);
    const f = setup(M, { tier: 3 }); f.look.garment = 'G13'; const h = f.renderer.bind('a', f.look); await h.ready;
    let mesh; h.root.traverse(m => { if (m.isSkinnedMesh) mesh = m; });
    assert.deepEqual(mesh.material.userData.npc5Tint.uniforms.uRough.value.toArray(), [.5, .5, .5, .6]);
    assert.equal(mesh.material.userData.npc5Tint.uniforms.uSheen.value, .3);
    assert.deepEqual(P.npc5Surface({ kind: 'classB', designId: 'G13' }, kit), [.5, 0, 0, 0]);
    f.renderer.dispose(); f.assets.dispose();
  });
});
