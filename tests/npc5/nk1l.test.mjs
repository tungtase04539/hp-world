import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
// Nested test_select runs this file directly; install the same project loader
// before resolving browser imports. The explicit --import command also works.
import '../net/register.mjs';
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');

let npc5;
try {
  const [packed, lod, assets, rig, renderer] = await Promise.all([
    import('../../js/npc5/packed_tint.js'), import('../../js/npc5/lod.js'),
    import('../../js/npc5/assets.js'), import('../../js/npc5/rig.js'), import('../../js/npc5/renderer.js'),
  ]);
  npc5 = { ...packed, ...lod, ...assets, ...rig, ...renderer };
} catch (error) { npc5 = { error }; }
const ready = t => { if (npc5.error) { t.skip(`NPC5 capability unavailable: ${npc5.error.message}`); return false; } return true; };
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const align4 = n => (n + 3) & ~3;
const bytes = value => new Uint8Array(value.buffer, value.byteOffset, value.byteLength);

function makeKtx(rawMips, compressed = true) {
  const levels = rawMips.length, headerEnd = 80 + levels * 24, dfdAt = align4(headerEnd), dfdSize = 92;
  const payloads = rawMips.map(m => compressed ? deflateSync(m) : m), payloadAt = align4(dfdAt + dfdSize);
  const offsets = []; let at = payloadAt;
  for (const p of payloads) { offsets.push(at); at = align4(at + p.length); }
  const out = new Uint8Array(at); const v = new DataView(out.buffer);
  out.set(Uint8Array.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]));
  v.setUint32(12, 37, true); v.setUint32(16, 1, true); v.setUint32(20, 2, true); v.setUint32(24, 2, true); v.setUint32(28, 0, true); v.setUint32(32, 0, true); v.setUint32(36, 1, true); v.setUint32(40, levels, true); v.setUint32(44, compressed ? 3 : 0, true); v.setUint32(48, dfdAt, true); v.setUint32(52, dfdSize, true);
  for (let i = 0; i < levels; i++) { const p = payloads[i], o = 80 + i * 24; v.setBigUint64(o, BigInt(offsets[i]), true); v.setBigUint64(o + 8, BigInt(p.length), true); v.setBigUint64(o + 16, BigInt(rawMips[i].length), true); out.set(p, offsets[i]); }
  const d = dfdAt; v.setUint32(d, 92, true); v.setUint16(d + 4, 0, true); v.setUint16(d + 6, 0, true); v.setUint16(d + 8, 2, true); v.setUint16(d + 10, 88, true); out[d + 12] = 1; out[d + 13] = 1; out[d + 14] = 1; out[d + 15] = 0; out[d + 20] = 4;
  for (let i = 0; i < 4; i++) { const o = d + 28 + i * 16; v.setUint16(o, i * 8, true); out[o + 2] = 7; out[o + 3] = [0, 1, 2, 15][i]; v.setUint32(o + 12, 255, true); }
  return out;
}
function push4(chunks, value) { const at = align4(chunks.length); while (chunks.length < at) chunks.push(0); const a = bytes(value); chunks.push(...a); while (chunks.length % 4) chunks.push(0); return { offset: at, length: a.length }; }
function makeGlb(ktx, { triangles = 1, skinned = true, reverseJoints = false } = {}) {
  const bin = [], views = [], accessors = [];
  const add = (value, target, componentType, type, count, normalized = false) => { const b = push4(bin, value); const index = views.length; views.push({ buffer: 0, byteOffset: b.offset, byteLength: b.length, ...(target ? { target } : {}) }); accessors.push({ bufferView: index, componentType, count, type, normalized }); return accessors.length - 1; };
  const vec3 = new Float32Array([0, 0, 0, .2, 0, 0, 0, .8, 0]), norm = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), uv = new Float32Array([0, 0, 1, 0, 0, 1]), joints = new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]), weights = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), indices = new Uint16Array([0, 1, 2]), inverse = new Float32Array(24 * 16); for (let i = 0; i < 24; i++) for (const d of [0, 5, 10, 15]) inverse[i * 16 + d] = 1;
  if (reverseJoints) for (const i of [0, 4, 8]) joints[i] = 23;
  const aPos = add(vec3, 34962, 5126, 'VEC3', 3), aNorm = add(norm, 34962, 5126, 'VEC3', 3), aUv = add(uv, 34962, 5126, 'VEC2', 3), aJ = add(joints, 34962, 5123, 'VEC4', 3), aW = add(weights, 34962, 5126, 'VEC4', 3), aI = add(Uint16Array.from({ length: triangles * 3 }, (_, i) => indices[i % 3]), 34963, 5123, 'SCALAR', triangles * 3), aInv = add(inverse, null, 5126, 'MAT4', 24), aMorph = add(vec3, 34962, 5126, 'VEC3', 3), ktxView = push4(bin, ktx); views.push({ buffer: 0, byteOffset: ktxView.offset, byteLength: ktxView.length });
  const jointsNames = ['Hips', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase', 'Spine02', 'Spine01', 'Spine', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'neck', 'Head', 'head_end', 'headfront', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand'];
  const nodes = [{ name: 'root', children: [...Array(24)].map((_, i) => i + 1).concat(25) }, ...jointsNames.map(name => ({ name })), { name: 'body', mesh: 0, skin: 0 }];
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], buffers: [{ byteLength: bin.length }], bufferViews: views, accessors, nodes, skins: [{ joints: [...Array(24)].map((_, i) => i + 1), inverseBindMatrices: aInv, skeleton: 1 }], meshes: [{ primitives: [{ attributes: { POSITION: aPos, NORMAL: aNorm, TEXCOORD_0: aUv, JOINTS_0: aJ, WEIGHTS_0: aW }, indices: aI, targets: [{ POSITION: aMorph }] }] }], animations: [{ name: 'Idle', channels: [], samplers: [] }] };
  json.accessors[aPos].min = [0, 0, 0]; json.accessors[aPos].max = [.2, .8, 0];
  json.accessors[aMorph].min = [0, 0, 0]; json.accessors[aMorph].max = [.2, .8, 0];
  json.meshes[0].extras = { targetNames: ['build_slim'] };
  if (reverseJoints) json.skins[0].joints.reverse();
  if (!skinned) { delete json.nodes.at(-1).skin; delete json.skins; delete json.meshes[0].primitives[0].attributes.JOINTS_0; delete json.meshes[0].primitives[0].attributes.WEIGHTS_0; delete json.meshes[0].primitives[0].targets; }
  const text = new TextEncoder().encode(JSON.stringify(json)), jt = align4(text.length), bt = align4(bin.length), total = 12 + 8 + jt + 8 + bt, out = new Uint8Array(total), v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, total, true); v.setUint32(12, jt, true); v.setUint32(16, 0x4e4f534a, true); out.fill(32, 20, 20 + jt); out.set(text, 20); const bo = 20 + jt; v.setUint32(bo, bt, true); v.setUint32(bo + 4, 0x004e4942, true); out.set(bin, bo + 8); return { bytes: out, textureView: views.length - 1, textureOffset: 0, json };
}
async function parseGlb(glb) { return new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), ''); }
function descriptor(path, payload) { return { path, bytes: payload.length, sha256: hash(payload) }; }
export function pngFixture(channels = 4) {
  const crc32 = data => {
    let crc = 0xffffffff;
    for (const b of data) { crc ^= b; for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (name, data) => { const type = Buffer.from(name), out = Buffer.alloc(data.length + 12); out.writeUInt32BE(data.length); type.copy(out, 4); Buffer.from(data).copy(out, 8); out.writeUInt32BE(crc32(Buffer.concat([type, data])), data.length + 8); return out; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2); ihdr.writeUInt32BE(2, 4); ihdr[8] = 8; ihdr[9] = channels === 1 ? 0 : 6;
  const rows = Buffer.alloc(2 * (2 * channels + 1), 128); rows[0] = rows[2 * channels + 1] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}

await test('NK1l feature capability and required exports', async () => {
  assert.equal(npc5.error, undefined, 'FEATURE: NPC5 must resolve D4 looks and produce PackedTint colours; ' + (npc5.error?.message ?? ''));
  for (const name of ['createNpc5Renderer', 'createNpc5Assets', 'makePackedTint', 'chooseNpc5LOD', 'decodeNpc5Ktx2', 'mergeNpc5Parts']) assert.equal(typeof npc5[name], 'function', name);
});

test('PackedTint formats, linear palette, constants and preserved hook/key', t => {
  if (!ready(t)) return;
  const palette = Array.from({ length: 16 }, (_, i) => `#${(0x101010 + i * 0x070707).toString(16).padStart(6, '0')}`);
  const linear = npc5.linearPalette(palette); assert.equal(linear.length, 16); assert.ok(linear[0].r < .01); assert.ok(linear[15].r > linear[0].r);
  const part = npc5.samplePackedTint({ format: 'part', mask: [.5, .25, 0, .62], palette: linear, slots: [13, 14, 15, 9] }); assert.equal(part.length, 3); assert.ok(part.every(Number.isFinite));
  const garment = npc5.samplePackedTint({ format: 'garment', mask: [.5, .25, .1, .05], palette: linear, luma: .5, pattern: 1, patternWeight: .4 }); assert.ok(garment[0] > 0);
  assert.equal(npc5.materialConstants('trumpet').roughness, .25); assert.equal(npc5.materialConstants('trumpet').metalness, .8);
  for (const [name, roughness] of Object.entries({ cotton: .85, linen: .9, denim: .9, knit: .95, polyester: .55, windbreaker: .55, silk: .5, leather: .6, rubber: .4, PVC: .4, oilskin: .4, hivis: .7, reflective: .35, hardhat: .35, metal: .4, skin: .6, hair: .55 })) assert.equal(npc5.materialConstants(name).roughness, roughness, name);
  assert.equal(npc5.materialConstants('silk').sheen, .3);
  const fixed = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  assert.deepEqual(npc5.samplePackedTint({ format: 'part', mask: [1, 0, 0, .5], palette: linear, slots: [13, 14, 15, 9], fixed }), fixed[0]);
  const material = new THREE.MeshLambertMaterial(); let called = 0; material.onBeforeCompile = () => { called++; }; material.customProgramCacheKey = () => 'host-key';
  const packed = npc5.makePackedTint({ material, tier: 1, format: 'part', palette });
  const shader = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <map_fragment>\n#include <emissivemap_fragment>\n#include <opaque_fragment>', uniforms: {} };
  packed.material.onBeforeCompile(shader, {}); assert.equal(called, 1); assert.match(packed.material.customProgramCacheKey(), /host-key\|d4-tint-part-lambert/); assert.match(shader.fragmentShader, /npc5:packed-tint/);
});

test('LOD wraps NPC4 hysteresis and tier caps', t => {
  if (!ready(t)) return;
  assert.equal(npc5.chooseNpc5LOD(20, null, 2).lod, 'l0'); assert.equal(npc5.chooseNpc5LOD(30, null, 2).lod, 'l1'); assert.equal(npc5.chooseNpc5LOD(60, null, 2).lod, 'proxy');
  assert.equal(npc5.chooseNpc5LOD(27, { band: 'near' }, 2).band, 'near'); assert.equal(npc5.chooseNpc5LOD(33, { band: 'near' }, 2).band, 'mid');
  assert.equal(npc5.chooseNpc5LOD(3, null, 1, { heroAllowed: true }).lod, 'hero'); assert.equal(npc5.chooseNpc5LOD(3, null, 0, { heroAllowed: true }).lod, 'l1');
  assert.equal(npc5.NPC5_LIMITS.heroes[0], 0); assert.equal(npc5.NPC5_LIMITS.heroes[3], 4); assert.equal(npc5.NPC5_LIMITS.resident[2], 64 * 1048576);
  const actors = [0, 1, 2, 3, 4].map((slot, order) => ({ slot, order, distance: 3 + order, dialogue: false })); assert.deepEqual([...npc5.selectNpc5Heroes(actors, 2)], [0, 1]);
});

test('KTX2 raw buffer views, zlib mips and malformed bounds fail closed', async t => {
  if (!ready(t)) return;
  const mips = [Uint8Array.from({ length: 16 }, (_, i) => i * 7), Uint8Array.from([31, 32, 33, 34])], ktx = makeKtx(mips, true);
  const descriptor = { width: 2, height: 2, format: 'rgba8', mips: [{ width: 2, height: 2, bytes: 16 }, { width: 1, height: 1, bytes: 4 }], samplerMaxLevel: 1, contentSha256: hash(ktx), mipContentSha256: hash(Buffer.concat(mips.map(bytes))) };
  const decoded = await npc5.decodeNpc5Ktx2(ktx, descriptor); assert.deepEqual([...decoded[0].data], [...mips[0]]); assert.deepEqual([...decoded[1].data], [...mips[1]]);
  const bad = ktx.slice(); new DataView(bad.buffer).setBigUint64(80 + 8, 0xffffn, true); await assert.rejects(() => npc5.decodeNpc5Ktx2(bad, { ...descriptor, contentSha256: hash(bad) }), /NPC5_RANGE:ktx/);
  const corrupt = ktx.slice(); corrupt[corrupt.length - 4] ^= 1; await assert.rejects(() => npc5.decodeNpc5Ktx2(corrupt, descriptor), /NPC5_TEXTURE_CONTENT_HASH/);
  const wrongPrimaries = ktx.slice(); wrongPrimaries[new DataView(wrongPrimaries.buffer).getUint32(48, true) + 13] = 2;
  await assert.rejects(() => npc5.decodeNpc5Ktx2(wrongPrimaries, { ...descriptor, contentSha256: hash(wrongPrimaries) }), /NPC5_KTX_DFD/);
  const overlap = ktx.slice(); new DataView(overlap.buffer).setBigUint64(80, 0n, true); await assert.rejects(() => npc5.decodeNpc5Ktx2(overlap, { ...descriptor, contentSha256: hash(overlap) }), /NPC5_KTX_OVERLAP/);
  const missing = makeGlb(ktx), marker = new TextEncoder().encode('"buffers"'), at = missing.bytes.findIndex((_, i) => marker.every((v, j) => missing.bytes[i + j] === v));
  assert.ok(at > 0); missing.bytes[at + marker.length - 2] = 'z'.charCodeAt(0);
  assert.throws(() => npc5.readGlbEnvelope(missing.bytes), /NPC5_GLB_BUFFER/);
});

test('real tiny skinned GLB parts merge on the original 24-joint palette and retain morphs', async t => {
  if (!ready(t)) return;
  const mips = [new Uint8Array(16), new Uint8Array(4)], ktx = makeKtx(mips, false), glb = makeGlb(ktx), parsed = await parseGlb(glb.bytes);
  const a = { id: 'a', kind: 'garment', designId: 'G01', sex: 'M', lod: 'l0', variant: 'full', triangles: 1, textureIds: ['mask'], file: descriptor('body.glb', glb.bytes), runtime: { format: 'garment', group: 0, maskId: 'mask', lumaId: 'mask' } };
  const b = { ...a, id: 'b', kind: 'prop', designId: 'ladle', triangles: 1, runtime: { format: 'part', group: 1, maskId: 'mask', slots: [13, 14, 15, 9] } };
  const merged = npc5.mergeNpc5Parts({ parts: [a, b], gltfs: new Map([['body.glb', parsed]]), lod: 'l0' });
  assert.equal(merged.jointOrder.length, 24); assert.equal(merged.draws.length, 2); assert.equal(merged.triangles, 2); assert.deepEqual(merged.morphNames, ['build_slim']); assert.equal(merged.geometry.attributes.skinIndex.count, 6); assert.equal(merged.geometry.morphAttributes.position.length, 1);
  const bad = { ...b, triangles: 2 }; assert.throws(() => npc5.mergeNpc5Parts({ parts: [a, bad], gltfs: new Map([['body.glb', parsed]]), lod: 'l0' }), /NPC5_TRIANGLE_DESCRIPTOR/);
  const proxyGlb = makeGlb(ktx, { triangles: 4, skinned: false }), proxyParsed = await parseGlb(proxyGlb.bytes);
  const proxyPart = { ...b, id: 'proxy', lod: 'proxy', triangles: 4, file: descriptor('proxy.glb', proxyGlb.bytes), runtime: { format: 'part', maskId: 'mask', slots: [13, 14, 15, 9] } };
  const proxy = npc5.mergeNpc5Parts({ parts: [proxyPart], gltfs: new Map([['proxy.glb', proxyParsed]]), lod: 'proxy' });
  assert.equal(proxy.skinned, false); assert.equal(proxy.triangles, 4); assert.equal(proxy.draws.length, 1); proxy.geometry.dispose(); merged.geometry.dispose();
  const reversed = makeGlb(ktx, { reverseJoints: true }), parsedReverse = await parseGlb(reversed.bytes);
  const remapped = npc5.mergeNpc5Parts({ parts: [a, b], gltfs: new Map([['body.glb', parsedReverse]]), lod: 'l0' });
  assert.equal(remapped.geometry.attributes.skinIndex.getX(0), 0);
  assert.equal(remapped.geometry.attributes.aSlot.getX(3), 13);
  assert.equal(remapped.geometry.attributes.position.count, 6, 'coincident vertices with different tint/UV/skin remain separate');
  remapped.geometry.dispose();
});

test('runtime reservations, payload ceilings and deliberate stale cancellation are bounded', async t => {
  if (!ready(t)) return;
  const empty = npc5.createNpc5Assets({ manifest: { schema: 'npc5-bundle/1', parts: [], textures: [], atlases: [], propIds: [], looks: [] }, tier: 0, resolveURL: p => p, fetch: async () => new Response(new Uint8Array()) });
  const free = empty.reserveRuntime('bone', 16 * 1048576); assert.equal(empty.info().residentBytes, 16 * 1048576);
  assert.throws(() => empty.reserveRuntime('morph', 1), /NPC5_RESIDENT_BUDGET/); free(); assert.equal(empty.info().residentBytes, 0); empty.dispose();
  const huge = 2 * 1048576 + 1, hugeFile = { path: 'huge.glb', bytes: huge, sha256: '0'.repeat(64) };
  const hugeTexture = { id: 'mask', allocationId: 'huge-mask', role: 'mask', width: 1, height: 1, format: 'rgba8', mips: [{ width: 1, height: 1, bytes: 4 }], samplerMaxLevel: 0, encoding: 'ktx2', contentSha256: '0'.repeat(64), file: hugeFile, bufferView: 0 };
  const hugePart = { id: 'p', kind: 'garment', designId: 'G01', sex: 'M', lod: 'l1', variant: 'lite', triangles: 1, textureIds: ['mask'], file: hugeFile, runtime: { format: 'garment', maskId: 'mask', lumaId: 'mask' } };
  const hugeManifest = { schema: 'npc5-bundle/1', parts: [hugePart], textures: [hugeTexture], atlases: [], propIds: [], looks: [{ id: 'huge', states: [{ key: 'WORK', parts: { full: { l1: ['p'] }, lite: { l1: ['p'] } } }] }] };
  const bounded = npc5.createNpc5Assets({ manifest: hugeManifest, tier: 0, resolveURL: p => p, fetch: async () => { throw Error('should not fetch'); } });
  await assert.rejects(() => bounded.acquire({ look: 'huge', lod: 'l1' }), /NPC5_PAYLOAD_BUDGET/); assert.equal(bounded.info().pendingBytes, 0); bounded.dispose();
  const mips = [new Uint8Array(16), new Uint8Array(4)], ktx = makeKtx(mips, false), glb = makeGlb(ktx), file = descriptor('body.glb', glb.bytes);
  const texture = { id: 'mask', allocationId: 'mask-cancel', role: 'mask', width: 2, height: 2, format: 'rgba8', mips: [{ width: 2, height: 2, bytes: 16 }, { width: 1, height: 1, bytes: 4 }], samplerMaxLevel: 1, encoding: 'ktx2', contentSha256: hash(ktx), file, bufferView: 8 };
  const part = { id: 'p', kind: 'garment', designId: 'G01', sex: 'M', lod: 'l1', variant: 'full', triangles: 1, textureIds: ['mask'], file, runtime: { format: 'garment', maskId: 'mask', lumaId: 'mask' } };
  const manifest = { schema: 'npc5-bundle/1', parts: [part], textures: [texture], atlases: [], propIds: [], looks: [{ id: 'look', states: [{ key: 'WORK', parts: { full: { l1: ['p'] }, lite: { l1: ['p'] } } }] }] };
  let open, calls = 0; const gate = new Promise(resolve => { open = resolve; });
  const assets = npc5.createNpc5Assets({ manifest, tier: 2, resolveURL: p => p, fetch: async () => calls++ === 0 ? gate : new Response(glb.bytes) });
  const scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root); const render = npc5.createNpc5Renderer({ assets, tier: 2, scene });
  const stalePromise = render.bind(root, { id: 'look', distance: 40, paletteHex: Array(16).fill('#EDE7DA') });
  await new Promise(resolve => setImmediate(resolve)); render.release(root); open(new Response(glb.bytes)); const stale = await stalePromise;
  assert.equal(stale.ok, false); assert.equal(render.info().pendingLoads, 0); assert.equal(assets.info().pendingBytes, 0);
  const reacquired = await render.bind(root, { id: 'look', distance: 40, paletteHex: Array(16).fill('#EDE7DA') }); assert.equal(reacquired.ok, true); render.release(root); render.dispose(); assets.dispose();
});

test('injected assets stream, deduplicate, release and reject stale/missing hashes', async t => {
  if (!ready(t)) return;
  const mips = [new Uint8Array(16), new Uint8Array(4)], ktx = makeKtx(mips, false), glb = makeGlb(ktx), file = descriptor('body.glb', glb.bytes);
  const texture = { id: 'mask', allocationId: 'mask-a', role: 'mask', width: 2, height: 2, format: 'rgba8', mips: [{ width: 2, height: 2, bytes: 16 }, { width: 1, height: 1, bytes: 4 }], samplerMaxLevel: 1, encoding: 'ktx2', contentSha256: hash(ktx), mipContentSha256: hash(Buffer.concat(mips.map(bytes))), file, bufferView: 8 };
  const part = { id: 'p', kind: 'garment', designId: 'G01', sex: 'M', lod: 'l1', variant: 'full', triangles: 1, textureIds: ['mask'], file, runtime: { format: 'garment', maskId: 'mask', lumaId: 'mask' } };
  const manifest = { schema: 'npc5-bundle/1', parts: [part], textures: [texture], atlases: [], propIds: [], looks: [{ id: 'look', d4Id: 'D4-1', states: [{ key: 'WORK', parts: { full: { l1: ['p'] }, lite: { l1: ['p'] } } }] }] };
  let calls = 0; const assets = npc5.createNpc5Assets({ manifest, tier: 2, resolveURL: p => `mem://${p}`, fetch: async () => { calls++; return new Response(glb.bytes, { status: 200 }); } });
  const lease = await assets.acquire({ look: 'look', lod: 'l1' }); assert.equal(calls, 1); assert.equal(lease.textureMap.get('mask').image.width, 2); assert.equal(assets.info().allocations[0].refs, 1); const second = await assets.acquire({ look: 'look', lod: 'l1' }); assert.equal(calls, 1); second.release(); lease.release(); assets.trim(); assert.equal(assets.info().residentBytes, 0); assets.dispose(); assets.dispose(); assert.equal(assets.info().disposed, true);
  const renderAssets = npc5.createNpc5Assets({ manifest, tier: 2, resolveURL: p => `mem://${p}`, fetch: async () => new Response(glb.bytes, { status: 200 }) });
  const root = new THREE.Group(), renderScene = new THREE.Scene(); renderScene.add(root); const npcRenderer = npc5.createNpc5Renderer({ assets: renderAssets, tier: 2, scene: renderScene });
  const rendered = await npcRenderer.bind(root, { id: 'look', distance: 40, paletteHex: Array(16).fill('#EDE7DA') }); assert.equal(rendered.ok, true, JSON.stringify(rendered)); assert.equal(npcRenderer.info().activeLooks, 1); assert.equal(npcRenderer.info().actors[0].lod, 'l1'); npcRenderer.update({ distance: 40, dt: 0.016, time: 1 }); npcRenderer.release(root); npcRenderer.dispose();
  const badManifest = structuredClone(manifest); badManifest.parts[0].file.sha256 = '0'.repeat(64); const badAssets = npc5.createNpc5Assets({ manifest: badManifest, tier: 2, resolveURL: p => p, fetch: async () => new Response(glb.bytes) }); await assert.rejects(() => badAssets.acquire({ look: 'look', lod: 'l1' }), /NPC5_HASH/); badAssets.dispose();
});

test('renderer retains neutral root across failed async load and dispose is idempotent', async t => {
  if (!ready(t)) return;
  const calls = []; const fake = { tier: 1, resolveLook: id => ({ id, distance: 40, states: [] }), acquire: async () => { await new Promise(r => setTimeout(r, 10)); throw Error('NPC5_HTTP:404'); }, info: () => ({ residentBytes: 0, pendingBytes: 0 }), reserveRuntime: () => () => {}, dispose() { calls.push('assets-dispose'); } };
  const scene = new THREE.Scene(), renderer = npc5.createNpc5Renderer({ assets: fake, tier: 1, scene, disposeAssets: true }); const root = new THREE.Group(); scene.add(root); const actor = await renderer.bind(root, { id: 'x', distance: 40, states: [] }); assert.equal(actor.root, root); assert.equal(actor.ok, false); assert.ok(root.children.some(c => c.name === 'npc5-neutral')); const before = renderer.info(); assert.equal(before.activeLooks, 0); renderer.release(root); renderer.dispose(); renderer.dispose(); assert.deepEqual(calls, ['assets-dispose']);
});

// Procedural triangles intentionally test runtime contracts, not NPC artwork.
function tinyBundle() {
  const mips = [Uint8Array.from([255, 0, 0, 128, 0, 255, 0, 128, 0, 0, 255, 128, 0, 0, 0, 128]), Uint8Array.from([64, 64, 64, 128])];
  const ktx = makeKtx(mips), payloads = new Map(), parts = [], textures = [], streams = { full: {}, lite: {} };
  for (const variant of ['full', 'lite']) for (const lod of ['hero', 'l0', 'l1', 'proxy']) {
    const id = variant + '-' + lod, glb = makeGlb(ktx, { triangles: lod === 'proxy' ? 4 : 1, skinned: lod !== 'proxy' }), file = descriptor(id + '.glb', glb.bytes);
    payloads.set(file.path, glb.bytes);
    textures.push({ id, allocationId: id, page: lod === 'l0' ? 'A' : lod === 'l1' ? 'C' : lod, hero: lod === 'hero', variant,
      role: 'mask', width: 2, height: 2, format: 'rgba8', mips: [{ width: 2, height: 2, bytes: 16 }, { width: 1, height: 1, bytes: 4 }],
      samplerMaxLevel: 1, encoding: 'ktx2-zlib', contentSha256: hash(ktx), mipContentSha256: hash(Buffer.concat(mips)), file: descriptor(id + '.ktx2', ktx), runtime: { envelope: { file, bufferView: glb.textureView } } });
    const row = { id, kind: 'body', designId: 'N1_body_male', sex: 'M', lod, variant, triangles: lod === 'proxy' ? 4 : 1,
      textureIds: [id], file, runtime: { sourceCrownHeightM: 1.7, format: 'part', group: 0, maskId: id, slots: [0, 1, 5, 3] } };
    if (lod !== 'proxy') {
      const envelope = npc5.readGlbEnvelope(glb.bytes);
      row.skin = { jointNames: [...npc5.NPC5_JOINTS], inverseBindSha256: hash(envelope.accessor(glb.json.skins[0].inverseBindMatrices).bytes) };
    }
    parts.push(row); streams[variant][lod] = [id];
    if (lod === 'l0') { const other = { ...row, id: id + '-other', runtime: { ...row.runtime, group: 1 } }; parts.push(other); streams[variant][lod].push(other.id); }
  }
  const paletteHex = Array(16).fill('#EDE7DA'); paletteHex[0] = '#B8261A';
  const looks = ['A', 'B', 'C', 'D', 'E'].map(id => ({ id, sex: 'M', heightM: 1.7, band: 'Y', build: 'S', paletteHex,
    runtime: { rigId: 'male', sourceCrownHeightM: 1.7 }, states: [{ key: 'WORK', parts: streams }] }));
  const manifest = { schema: 'npc5-bundle/1', parts, textures, atlases: [], propIds: [], looks };
  const requests = [], fetch = async (url, options) => { requests.push({ url, signal: options.signal }); return new Response(payloads.get(url), { status: payloads.has(url) ? 200 : 404 }); };
  return { manifest, payloads, requests, fetch, pool: tier => npc5.createNpc5Assets({ manifest, tier, resolveURL: p => p, fetch }) };
}
// Evidence writers may emit these self-made buffers outside the repository.
// Ordinary CI only constructs them in memory and performs no host IO.
export function createNk1lFixtures() {
  const bundle = tinyBundle();
  const payload = bundle.payloads.get('full-l1.glb');
  const envelope = npc5.readGlbEnvelope(payload);
  const texture = envelope.bufferView(bundle.manifest.textures.find(t => t.id === 'full-l1').runtime.envelope.bufferView).slice();
  return { manifest: bundle.manifest, files: new Map([...bundle.payloads, ['atlas.ktx2', texture]]) };
}
const meshIn = root => { let result; root.traverse(o => { if (o.name.startsWith('npc5-') && o.isMesh && o.name !== 'npc5-neutral') result = o; }); return result; };

test('published D4 palette resolves by canonical and authored identity with numeric linear colour samples', async t => {
  if (!ready(t)) return;
  const contract = JSON.parse(readFileSync(new URL('../../content/v2/npc5/source_contract.json', import.meta.url)));
  const looks = JSON.parse(readFileSync(new URL('../../content/v2/npc_looks.json', import.meta.url)));
  const kit = JSON.parse(readFileSync(new URL('../../content/v2/look_kit.json', import.meta.url)));
  const { residentBytes } = await import('../../tools/npc5/check_kit.mjs');
  const f = tinyBundle(), binding = contract.bindings[0];
  f.manifest.sourceContractSha256 = hash(JSON.stringify(contract));
  f.manifest.looks = [{ id: binding.canonicalId, d4Id: binding.d4Id, states: f.manifest.looks[0].states }];
  const pool = npc5.createNpc5Assets({ manifest: f.manifest, contract, looks, kit, tier: 2, resolveURL: p => p, fetch: f.fetch });
  const resolved = pool.resolveLook(binding.d4Id), authored = looks.npcs.find(l => l.id === binding.d4Id);
  assert.equal(resolved.id, binding.canonicalId); assert.equal(resolved.heightM, authored.heightM);
  const expected = contract.palette.looks.find(p => p.row === authored.n).hex;
  assert.deepEqual(resolved.paletteHex, expected); assert.deepEqual(pool.resolveLook(binding.canonicalId), resolved);
  const pal = npc5.linearPalette(expected), lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  for (let i = 0; i < 16; i++) for (const [j, ch] of ['r', 'g', 'b'].entries()) assert.ok(Math.abs(pal[i][ch] - lin(parseInt(expected[i].slice(j * 2 + 1, j * 2 + 3), 16) / 255)) < 1e-7);
  const sample = npc5.samplePackedTint({ format: 'garment', mask: [.25, .25, .125, .125], luma: .5, palette: pal });
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(sample[i] - [.25, .25, .125, .125, .25].reduce((n, w, j) => n + w * pal[[0, 1, 2, 8, 3][j]].toArray()[i], 0)) < 1e-8);
  assert.equal(npc5.patternInk(expected[0]).getHexString().toUpperCase(), expected[12].slice(1));
  assert.deepEqual(npc5.samplePackedTint({ format: 'part', mask: [0, 0, 0, .5], palette: pal, slots: [13, 14, 15, 3] }), pal[3].toArray());
  assert.equal(residentBytes([f.manifest.textures[0]]), npc5.textureBytes(f.manifest.textures[0])); pool.dispose();
});

test('XB4 prototype accessors preserve tint and host hook/key while XB7 stays unregistered', async t => {
  if (!ready(t)) return;
  const { installMaterialPatches } = await import('../../js/gfx/xb4_install.js');
  const { isActorMaterial, actorLook, setActorLookOverride, registerActorPatch } = await import('../../js/gfx/actors/look.js');
  setActorLookOverride({ actors: true });
  const counts = new Map(), patches = ['xb4a-sky', 'xb4c-light', 'xb4d-weather'].map(id => ({ id, cacheKey: id, appliesTo: () => true,
    transform(shader) { counts.set(id, (counts.get(id) ?? 0) + 1); shader.fragmentShader += '\n// ' + id; } }));
  const install = installMaterialPatches(THREE, patches, { isActorMaterial, registerActorPatch });
  try {
    const actor = actorLook().applySkinned(new THREE.MeshStandardMaterial());
    const shader = family => ({ uniforms: {}, vertexShader: THREE.ShaderLib[family].vertexShader, fragmentShader: THREE.ShaderLib[family].fragmentShader });
    actor.onBeforeCompile(shader('standard'), {}); // XB7 is now compiled: a late registration would throw.
    for (const family of ['lambert', 'standard']) for (const format of ['garment', 'part', 'mixed']) {
      const m = family === 'lambert' ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial();
      let own = 0; m.onBeforeCompile = function(s) { assert.equal(this, m); own++; s.uniforms.host = { value: 7 }; }; m.customProgramCacheKey = () => 'host';
      const packed = npc5.makePackedTint({ material: m, format, tier: family === 'lambert' ? 1 : 2 });
      const before = new Map(counts), s = shader(family); m.onBeforeCompile(s, {});
      assert.equal(own, 1); assert.equal(isActorMaterial(m), false); assert.equal(s.uniforms.host.value, 7);
      assert.equal(s.fragmentShader.split('// npc5:packed-tint').length - 1, 1); assert.doesNotMatch(s.fragmentShader, /const int xb7_actorClass/);
      for (const p of patches) { assert.equal(counts.get(p.id) - before.get(p.id), 1); assert.equal(m.customProgramCacheKey().split(p.cacheKey).length - 1, 1); }
      const key = m.customProgramCacheKey(); packed.setPalette(Array(16).fill('#B8261A')); packed.update({ night: 1, wet: 1 }); assert.equal(m.customProgramCacheKey(), key);
      packed.dispose();
    }
    actor.dispose();
  } finally { install.dispose(); setActorLookOverride(null); }
});

test('real sky, light and weather patches compose once around PackedTint after the actor program compiled', async t => {
  if (!ready(t)) return;
  const { installMaterialPatches } = await import('../../js/gfx/xb4_install.js');
  const { isActorMaterial, actorLook, setActorLookOverride, registerActorPatch } = await import('../../js/gfx/actors/look.js');
  const { createCloudShadow } = await import('../../js/gfx/sky/cloud_shadow.js');
  const { SKY_DATA } = await import('../../js/gfx/sky/sky_data.js');
  const { createLightGrid } = await import('../../js/gfx/light/lightgrid.js');
  const { createFog2Pass } = await import('../../js/gfx/weather/fog2.js');
  const grid = createLightGrid({ profile: 'T1' }), fog = createFog2Pass({ profile: 'T1', lightGrid: grid });
  const clouds = { uniforms: {}, state: () => ({ a: 'clear', b: 'clear', t: 1, cloud: SKY_DATA.weather.clear.cloud }) };
  const sky = createCloudShadow({ clouds, profile: 'T1' });
  setActorLookOverride({ actors: true });
  const counts = new Map(), patches = [sky.patch, grid.patch, fog.riverFogVertexPatch].map(p => ({ ...p, transform(...args) { counts.set(p.id, (counts.get(p.id) ?? 0) + 1); p.transform(...args); } }));
  const install = installMaterialPatches(THREE, patches, { isActorMaterial, registerActorPatch });
  const shader = family => ({ uniforms: {}, vertexShader: THREE.ShaderLib[family].vertexShader, fragmentShader: THREE.ShaderLib[family].fragmentShader });
  try {
    const actor = actorLook().applySkinned(new THREE.MeshStandardMaterial()); actor.onBeforeCompile(shader('standard'), {}); actor.dispose();
    for (const family of ['lambert', 'standard']) {
      const material = family === 'lambert' ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial();
      const packed = npc5.makePackedTint({ material }), before = new Map(counts), s = shader(family); material.onBeforeCompile(s, {});
      assert.equal(isActorMaterial(material), false); assert.ok(s.fragmentShader.includes('// npc5:packed-tint'));
      assert.doesNotMatch(s.fragmentShader, /const int xb7_actorClass/);
      for (const patch of patches) { assert.equal(counts.get(patch.id) - before.get(patch.id), 1); assert.equal(material.customProgramCacheKey().split(patch.cacheKey).length - 1, 1); }
      assert.ok(s.uniforms.uPal); assert.equal(s.uniforms.gfx4c_static, grid.uniforms.gfx4c_static);
      assert.equal(s.uniforms.gfx4d_fogAmount, fog.uniforms.gfx4d_fogAmount); packed.dispose();
    }
  } finally { install.dispose(); grid.dispose(); fog.dispose(); setActorLookOverride(null); }
});

test('LOD swap retains live skeleton and root; groups share one actor material and geometry refs', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), assets = f.pool(2), scene = new THREE.Scene(), a = new THREE.Group(), b = new THREE.Group(); scene.add(a, b);
  const render = npc5.createNpc5Renderer({ assets, tier: 2, scene });
  assert.equal((await render.bind(a, { id: 'A', distance: 40 })).ok, true);
  assert.equal((await render.bind(b, { id: 'B', distance: 40 })).ok, true);
  const first = meshIn(a), bone = first.skeleton.bones[0], rig = first.parent; bone.position.x = .125;
  assert.equal(first.geometry, meshIn(b).geometry); assert.equal(render.info().merged[0].refs, 2);
  await render.update({ distance: 20 }); const next = meshIn(a);
  assert.equal(next.name, 'npc5-l0'); assert.equal(next.skeleton.bones[0], bone); assert.equal(bone.position.x, .125); assert.equal(next.parent, rig);
  assert.equal(next.material[0], next.material[1]); assert.equal(next.geometry.groups.length, 2); assert.equal(render.info().actors[0].calls, 2);
  await render.update({ distance: 60 }); assert.equal(meshIn(a).name, 'npc5-proxy'); assert.equal(render.info().actors[0].triangles, 4); assert.equal(a.children[0], rig);
  await render.update({ distance: 40 }); assert.equal(meshIn(a).skeleton.bones[0], bone); assert.equal(bone.position.x, .125);
  render.release(a); assert.equal(render.info().merged[0].refs, 1); render.release(b); assert.equal(assets.info().residentBytes, 0);
  render.dispose(); assets.dispose();
});

test('return to the displayed LOD cancels a pending replacement before it can attach', { timeout: 5000 }, async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), pool = f.pool(2), root = new THREE.Group();
  let finish, waiting, arrived, released = 0;
  const arrival = new Promise(resolve => { arrived = resolve; });
  const assets = { ...pool, acquire: async (request, opts) => {
    const lease = await pool.acquire(request, opts);
    if (request.lod !== 'l0') return lease;
    const original = lease.release; lease.release = () => { released++; original(); };
    waiting = lease;
    return new Promise(resolve => { finish = () => resolve(lease); arrived(true); });
  } };
  const render = npc5.createNpc5Renderer({ assets, tier: 2 });
  await render.bind(root, { id: 'A', distance: 40 }); const shown = meshIn(root);
  const oldLoad = render.update({ distance: 20 });
  await Promise.race([arrival, oldLoad]);
  assert.ok(waiting, 'replacement reached the delayed completion');
  await render.update({ distance: 40 }); finish();
  assert.equal((await oldLoad)[0].cancelled, true);
  assert.equal(meshIn(root), shown); assert.equal(render.info().actors[0].lod, 'l1'); assert.equal(released, 1);
  render.dispose(); pool.dispose();
  const g = tinyBundle(); let pendingFetch;
  const broken = npc5.createNpc5Assets({ manifest: g.manifest, tier: 2, resolveURL: p => p, fetch: async (url, opts) => {
    if (url === 'full-l0.glb') return new Response('', { status: 404 });
    if (url === 'full-l1.glb') return new Promise(resolve => { pendingFetch = () => resolve(new Response(g.payloads.get(url))); });
    return g.fetch(url, opts);
  } });
  const second = npc5.createNpc5Renderer({ assets: broken, tier: 2 }), slot = new THREE.Group();
  assert.equal((await second.bind(slot, { id: 'A', distance: 20 })).ok, false);
  const newer = second.update({ distance: 40 });
  await second.update({ distance: 20 }); // this decision failed before, but must revoke the mid request
  pendingFetch(); await newer;
  assert.equal(second.info().actors[0].lod, 'neutral'); assert.equal(broken.info().pendingBytes, 0);
  second.dispose(); broken.dispose();
});

test('texture content hash cannot be bypassed by an envelope hash; body cancellation stops pending reads', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), texture = f.manifest.textures.find(x => x.id === 'lite-l1');
  texture.runtime.envelope.bufferViewSha256 = texture.contentSha256; texture.contentSha256 = '0'.repeat(64);
  const broken = f.pool(0);
  await assert.rejects(() => broken.acquire({ look: 'A', lod: 'l1' }), /NPC5_TEXTURE_CONTENT_HASH/);
  assert.equal(broken.info().pendingBytes, 0); assert.equal(broken.info().files.length, 0); broken.dispose();
  const g = tinyBundle(); let cancelled = 0, started;
  const readyRead = new Promise(resolve => { started = resolve; });
  const pool = npc5.createNpc5Assets({ manifest: g.manifest, tier: 0, resolveURL: p => p, fetch: async () => new Response(new ReadableStream({
    start() { started(); }, cancel() { cancelled++; },
  })) });
  const controller = new AbortController(), pending = pool.acquire({ look: 'A', lod: 'l1' }, { signal: controller.signal });
  await readyRead; await new Promise(resolve => setImmediate(resolve)); controller.abort();
  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(cancelled, 1); assert.equal(pool.info().pendingBytes, 0); assert.equal(pool.info().pendingFileBytes, 0); pool.dispose();
});

test('Hero accepts embedded grayscale PNG, verifies skin metadata and charges the actual RGBA upload', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), png = pngFixture(1), glb = makeGlb(png), file = descriptor('lite-hero.glb', glb.bytes);
  const texture = f.manifest.textures.find(t => t.id === 'lite-hero');
  Object.assign(texture, { file: descriptor('lite-hero.png', png), format: 'r8', mips: [{ width: 2, height: 2, bytes: 4 }, { width: 1, height: 1, bytes: 1 }], encoding: 'png', mipGeneration: 'complete-gpu-chain', contentSha256: hash(png), runtime: { envelope: { file, bufferView: glb.textureView } } });
  const part = f.manifest.parts.find(p => p.id === 'lite-hero'); part.file = file; f.payloads.set(file.path, glb.bytes);
  let decoded = 0, closed = 0;
  const pool = npc5.createNpc5Assets({ manifest: f.manifest, tier: 1, resolveURL: p => p, fetch: f.fetch,
    decodeImage: async blob => { assert.equal(hash(blob), hash(png)); decoded++; return { width: 2, height: 2, close() { closed++; } }; } });
  const lease = await pool.acquire({ look: 'A', lod: 'hero' });
  assert.equal(decoded, 1); assert.equal(pool.info().residentBytes, 20); assert.equal(lease.textureMap.get('lite-hero').colorSpace, THREE.LinearSRGBColorSpace);
  lease.release(); assert.equal(pool.info().heroIdleBytes, 20); pool.trim(); assert.equal(closed, 1); pool.dispose();
  const g = tinyBundle(); g.manifest.parts.find(p => p.id === 'lite-l1').skin.inverseBindSha256 = '0'.repeat(64);
  const wrong = g.pool(0); await assert.rejects(() => wrong.acquire({ look: 'A', lod: 'l1' }), /NPC5_SKIN_BIND_HASH/);
  assert.equal(wrong.info().chargedBytes, 0); wrong.dispose();
  const h = tinyBundle(); h.manifest.parts.find(p => p.id === 'lite-l1').skin.jointNames.reverse();
  const order = h.pool(0); await assert.rejects(() => order.acquire({ look: 'A', lod: 'l1' }), /NPC5_SKIN_DESCRIPTOR/); order.dispose();
});

test('atlas descriptors enforce complete padded disjoint sampled mips', t => {
  if (!ready(t)) return;
  const f = tinyBundle(), texture = f.manifest.textures.find(t => t.id === 'lite-l1');
  Object.assign(texture, { width: 8, height: 8, samplerMaxLevel: 0, mips: [8, 4, 2, 1].map(n => ({ width: n, height: n, bytes: n * n * 4 })) });
  const tile = { id: 'one', mips: [{ x: 1, y: 1, width: 2, height: 2, gutter: 1 }] };
  f.manifest.atlases.push({ id: 'C', textureId: texture.id, maxMip: 0, tiles: [tile] });
  f.pool(0).dispose();
  f.manifest.atlases[0].tiles.push({ ...tile, id: 'two' }); assert.throws(() => f.pool(0), /NPC5_ATLAS_OVERLAP/);
  f.manifest.atlases[0].tiles.pop(); tile.mips[0].x = 0; assert.throws(() => f.pool(0), /NPC5_ATLAS_BOUNDS/);
  tile.mips[0].x = 1; f.manifest.atlases[0].maxMip = 1; assert.throws(() => f.pool(0), /NPC5_ATLAS_LAYOUT/);
});

test('helmet changes real hair geometry reversibly, keeps shared originals and charges extra morph storage', async t => {
  if (!ready(t)) return;
  const f = tinyBundle();
  for (const part of f.manifest.parts) if (part.lod === 'l1') part.kind = 'hair';
  const pool = f.pool(2), render = npc5.createNpc5Renderer({ assets: pool, tier: 2 }), a = new THREE.Group(), b = new THREE.Group();
  await render.bind(a, { id: 'A', distance: 40 }); await render.bind(b, { id: 'B', distance: 40 });
  const body = meshIn(a), original = body.geometry, other = meshIn(b), before = pool.info().residentBytes;
  const updates = new Map([[a, { distance: 40, helmet: { geometry: new THREE.BoxGeometry(), hairMode: 'compress' } }], [b, { distance: 40 }]]);
  await render.update({ actors: updates });
  const status = render.info().actors[0].rig;
  assert.equal(status.helmet, true); assert.equal(render.info().actors[0].calls, 1); assert.equal(body.material.length, 1); assert.equal(other.geometry, original);
  assert.notEqual(body.geometry, original); assert.ok(status.hair.compressedVertices > 0);
  assert.ok(pool.info().residentBytes > before); assert.equal(status.hair.morphTextureBytes, 27 * 16);
  assert.equal(body.geometry.attributes.aFormat.getX(3), 2); assert.equal(body.geometry.groups.length, 1);
  updates.get(a).helmet.hairMode = 'hide'; await render.update({ actors: updates });
  assert.equal(render.info().actors[0].rig.hair.hiddenVertices, 3); assert.ok(body.geometry.index.array.slice(0, 3).every(i => i === 0));
  assert.ok(body.geometry.index.array.slice(3).some(i => i > 0), 'helmet remains visible after the hair is hidden');
  updates.get(a).helmet = false; await render.update({ actors: updates });
  assert.equal(body.geometry, original); assert.equal(pool.info().residentBytes, before); assert.equal(render.info().actors[0].rig.helmet, false);
  // Use the real lazy helmetGeometry path on a fresh actor (the private clone
  // above intentionally used a tiny injected shape to prove hair behaviour).
  const c = new THREE.Group(); await render.bind(c, { id: 'C', distance: 40, helmet: true });
  assert.equal(render.info().actors.find(r => r.slot === c.uuid).rig.helmetTriangles, 572);
  assert.equal(meshIn(c).geometry.groups.length, 1); render.release(c);
  const late = render.bind(a, { id: 'A', distance: 40, helmet: { geometry: new THREE.BoxGeometry() } }); render.release(a); await late;
  assert.equal(a.children.length, 0); render.dispose(); pool.dispose();
});

test('published signatures cannot silently disappear in a dropped part and proxy metadata keeps the cue', t => {
  if (!ready(t)) return;
  const f = tinyBundle();
  f.manifest.looks[0].runtime.recognition = { silhouette: { designId: 'W01' } };
  const missing = f.pool(0); assert.throws(() => missing.plan('A', 'proxy'), /NPC5_SIGNATURE:W01/); missing.dispose();
  f.manifest.parts.find(p => p.id === 'lite-proxy').runtime.signatureIds = ['W01'];
  const kept = f.pool(0); assert.deepEqual(kept.plan('A', 'proxy').parts[0].runtime.signatureIds, ['W01']); kept.dispose();
});

test('helmet swaps the conical hat to the back while keeping its tint and live rig', async t => {
  if (!ready(t)) return;
  const f = tinyBundle();
  const part = f.manifest.parts.find(p => p.id === 'full-l1'); part.kind = 'headwear'; part.designId = 'W01'; part.runtime.socket = 'S_HEAD_TOP';
  const pool = f.pool(2), render = npc5.createNpc5Renderer({ assets: pool, tier: 2 }), root = new THREE.Group();
  await render.bind(root, { id: 'A', distance: 40 }); const mesh = meshIn(root), skeleton = mesh.skeleton, source = mesh.geometry;
  const helmet = new THREE.BoxGeometry(); await render.update({ distance: 40, actors: new Map([[root, { helmet: { geometry: helmet } }]]) });
  assert.equal(mesh.skeleton, skeleton); assert.equal(mesh.geometry.attributes.skinIndex.getX(0), npc5.NPC5_JOINTS.indexOf('Spine02'));
  assert.ok(mesh.geometry.attributes.position.getZ(0) < source.attributes.position.getZ(0) - .1);
  assert.equal(mesh.geometry.attributes.aSlot.getX(0), source.attributes.aSlot.getX(0));
  await render.update({ distance: 40, actors: new Map([[root, { helmet: false }]]) }); assert.equal(mesh.geometry, source);
  render.dispose(); pool.dispose(); helmet.dispose();
});

test('two-hand prop grip survives merging and all twelve offsets stay in metres under source scale', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), pool = f.pool(2), lease = await pool.acquire({ look: 'A', lod: 'l1' });
  const source = lease.gltfs.get('full-l1.glb'), rigid = new THREE.Mesh(new THREE.BoxGeometry(.1, .2, .3)); rigid.name = 'prop';
  const grip = new THREE.Group(); grip.name = 'grip_L'; grip.position.set(.03, .04, .05); rigid.add(grip);
  const propScene = new THREE.Group(); propScene.add(rigid); propScene.updateMatrixWorld(true);
  lease.gltfs.set('prop.glb', { scene: propScene, animations: [] });
  const row = { id: 'tray', kind: 'prop', designId: 'phin_tray', lod: 'l1', variant: 'full', file: { path: 'prop.glb' }, triangles: 12,
    sockets: ['S_RH', 'S_LH'], textureIds: ['full-l1'], runtime: { format: 'part', maskId: 'full-l1', slots: [13, 14, 15, 9] } };
  lease.parts.push(row); const merged = npc5.mergeNpc5Parts(lease);
  assert.equal(merged.grips.length, 1); assert.equal(merged.grips[0].bone, npc5.NPC5_JOINTS.indexOf('RightHand'));
  const events = [], rig = npc5.createNpc5Rig(merged, lease.look, { holdFactory: () => ({ before() {}, apply: kin => events.push(kin) }) });
  const mesh = new THREE.SkinnedMesh(merged.geometry, new THREE.MeshLambertMaterial()); rig.setVisual({ mesh, merged });
  rig.update({ hold: { propId: 'tray', right: [0, 0, 0] } });
  const contact = events.at(-1).left; assert.ok(contact.every((v, i) => Math.abs(v - [.03, .105, .05][i]) < 1e-6));
  for (const spec of npc5.NPC5_SOCKETS) {
    const delta = rig.sockets.get(spec.id).getWorldPosition(new THREE.Vector3()).sub(rig.boneMap.get(spec.bone).getWorldPosition(new THREE.Vector3()));
    assert.ok(Math.abs(delta.length() - Math.hypot(...spec.offset)) < 1e-7);
  }
  rigid.remove(grip); assert.throws(() => npc5.mergeNpc5Parts(lease), /NPC5_BH_GRIP_L/);
  rig.dispose(); merged.geometry.dispose(); mesh.material.dispose(); rigid.geometry.dispose(); rigid.material.dispose(); lease.release(); pool.dispose();
});

test('Hero caps release the losing actor and T0/T1 never request A/B pages', async t => {
  if (!ready(t)) return;
  for (const tier of [0, 1, 2, 3]) {
    const f = tinyBundle(), assets = f.pool(tier), render = npc5.createNpc5Renderer({ assets, tier }), roots = [];
    for (const [i, id] of ['A', 'B', 'C', 'D', 'E'].entries()) { const root = new THREE.Group(); roots.push(root); assert.equal((await render.bind(root, { id, distance: i + 1 })).ok, true); }
    assert.equal(render.info().heroCount, [0, 1, 2, 4][tier]); assert.equal(render.info().heroPending, 0);
    t.diagnostic(JSON.stringify({ fixture: 'tiny procedural', tier, heroCount: render.info().heroCount, calls: render.info().calls, triangles: render.info().triangles, residentBytes: assets.info().residentBytes, chargedBytes: assets.info().chargedBytes, rawPayload: assets.info().rawPayload, transferPayload: assets.info().transferPayload }));
    if (tier < 2) assert.ok(f.requests.every(r => !r.url.includes('l0') && r.url.startsWith('lite-')));
    const frame = new Map(roots.map((root, i) => [root, { distance: i + 1, dialogue: i === 4 }]));
    await render.update({ actors: frame });
    assert.equal(render.info().heroCount, [0, 1, 2, 4][tier]); if (tier) assert.equal(meshIn(roots[4]).name, 'npc5-hero');
    if (tier === 0) { await render.update({ distance: 30 }); assert.ok(render.info().actors.every(a => a.lod === 'proxy' && a.triangles === 4)); }
    assert.ok(assets.info().chargedBytes <= [16, 32, 64, 96][tier] * 1048576);
    render.dispose(); assets.trim(); assert.equal(assets.info().residentBytes, 0); assets.dispose();
  }
});

test('reversed loads, A/B/release/reacquire and dispose cannot attach a stale visual', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), leases = [], waiting = [];
  // Every request still returns a real parsed GLB lease; only completion order
  // is controlled and AbortSignal is intentionally ignored by this adapter.
  const acquire = async request => {
    const payload = f.payloads.get('full-l1.glb'), gltf = await parseGlb(payload);
    const part = f.manifest.parts.find(p => p.id === 'full-l1');
    let releaseCount = 0;
    const lease = { lod: request.lod, parts: [part], gltfs: new Map([[part.file.path, gltf]]), textureMap: new Map(), release() { releaseCount++; }, count: () => releaseCount };
    leases.push(lease);
    return new Promise(resolve => waiting.push(() => resolve(lease)));
  };
  const fake = { tier: 2, resolveLook: input => ({ ...f.manifest.looks.find(l => l.id === input.id) }), acquire, reserveRuntime: () => () => {}, info: () => ({}) };
  const render = npc5.createNpc5Renderer({ assets: fake, tier: 2 }), root = new THREE.Group();
  const spin = async count => { for (let i = 0; waiting.length < count && i < 50; i++) await new Promise(resolve => setImmediate(resolve)); assert.equal(waiting.length, count); };
  const a = render.bind(root, { id: 'A', distance: 40 }); await spin(1);
  const b = render.bind(root, { id: 'B', distance: 40 }); await spin(2);
  waiting[1](); assert.equal((await b).ok, true); const bMesh = meshIn(root);
  waiting[0](); assert.equal((await a).cancelled, true); assert.equal(meshIn(root), bMesh); assert.equal(render.info().actors[0].look, 'B'); assert.equal(leases[0].count(), 1);
  const c = render.bind(root, { id: 'A', distance: 40 }); await spin(3); render.release(root);
  const d = render.bind(root, { id: 'B', distance: 40 }); await spin(4); waiting[3](); assert.equal((await d).ok, true); const dMesh = meshIn(root);
  waiting[2](); assert.equal((await c).cancelled, true); assert.equal(meshIn(root), dMesh);
  const e = render.bind(root, { id: 'A', distance: 40 }); await spin(5); render.dispose(); render.dispose(); waiting[4](); assert.equal((await e).cancelled, true);
  assert.equal(root.children.length, 0); assert.ok(leases.every(l => l.count() === 1)); assert.equal(render.info().disposed, true);
});

test('rig keeps normalized ancestors, applies clip then age/build, and uses before/apply plus BH grip_L', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), assets = f.pool(2), lease = await assets.acquire({ look: 'A', lod: 'l1' }), gltf = lease.gltfs.get('full-l1.glb');
  const source = gltf.scene.getObjectByName('root'); source.scale.setScalar(.01); source.children.filter(o => o.isBone).forEach(b => b.position.y = 100);
  gltf.scene.updateMatrixWorld(true);
  const clip = new THREE.AnimationClip('Idle', 1, [new THREE.NumberKeyframeTrack('Spine.rotation[x]', [0, 1], [.1, .1])]); gltf.animations = [clip];
  const merged = npc5.mergeNpc5Parts(lease), events = [];
  const rig = npc5.createNpc5Rig(merged, { id: 'A', band: 'E', age: 80, build: 'S', heightM: 1.7, runtime: { sourceCrownHeightM: 1.7 } }, { holdFactory: (_root, chains) => {
    assert.equal(chains.length, 2); return { before: () => events.push('before'), apply: kin => events.push(kin) };
  } });
  const mesh = new THREE.SkinnedMesh(merged.geometry, new THREE.MeshLambertMaterial()); rig.setVisual({ mesh, merged });
  rig.update({ dt: .1, clip: 'Idle' });
  assert.equal(rig.sockets.size, 12); assert.equal(rig.skeleton.bones.length, 24); assert.equal(rig.root.getObjectByName('root').scale.x, .01);
  assert.ok(Math.abs(rig.boneMap.get('Spine').rotation.x - (.1 + 4 * Math.PI / 180)) < 1e-6); assert.equal(mesh.morphTargetInfluences[0], .7);
  assert.ok(Math.abs(rig.clips.get('Idle').duration - 1) < 1e-10); assert.ok(Math.abs(rig.mixer.time - .075) < 1e-9);
  const before = rig.boneMap.get('Spine').quaternion.clone(); rig.update({ dt: 0 }); assert.ok(before.angleTo(rig.boneMap.get('Spine').quaternion) < 1e-7);
  for (const spec of npc5.NPC5_SOCKETS) {
    const delta = rig.sockets.get(spec.id).getWorldPosition(new THREE.Vector3()).sub(rig.boneMap.get(spec.bone).getWorldPosition(new THREE.Vector3()));
    assert.ok(Math.abs(delta.length() - Math.hypot(...spec.offset)) < 1e-7, spec.id + ' preserves metres through a .01 source ancestor');
  }
  const prop = new THREE.Group(), grip = new THREE.Group(); grip.name = 'grip_L'; grip.position.set(.1, .2, .3); prop.add(grip); rig.root.add(prop);
  events.length = 0; rig.update({ hold: { twoHandProp: prop, right: [.1, .2, .3] }, time: 1 });
  assert.deepEqual(events.map(e => typeof e === 'string' ? e : e?.left === null ? 'right' : e?.left ? 'both' : 'none'), ['before', 'right', 'before', 'both']);
  assert.deepEqual(events[3].left, [.1, .2, .3]);
  assert.throws(() => rig.update({ hold: { twoHandProp: new THREE.Group() } }), /NPC5_BH_GRIP_L/);
  const helmet = new THREE.BoxGeometry(), helmetMat = new THREE.MeshLambertMaterial(), hair = []; rig.setHelmetController((on, mode) => hair.push([on, mode]));
  assert.equal(await rig.setHelmet(true, { geometry: helmet, material: helmetMat }), true); assert.equal(rig.info().helmet, true); assert.deepEqual(hair.at(-1), [true, 'compress']);
  await rig.setHelmet(false); assert.equal(rig.info().helmet, false); rig.dispose(); rig.dispose(); assert.equal(await rig.setHelmet(true), false);
  merged.geometry.dispose(); mesh.material.dispose(); helmet.dispose(); helmetMat.dispose(); lease.release(); assets.dispose();
});

test('pending/live union fits exactly and failures release all charges without automatic retry', async t => {
  if (!ready(t)) return;
  const f = tinyBundle(), assets = f.pool(0), actor = new THREE.Group();
  const cap = 16 * 1048576, reservation = assets.reserveRuntime('fill', cap - 20);
  const pending = assets.acquire({ look: 'A', lod: 'l1' });
  assert.equal(assets.info().pendingBytes, 20); assert.equal(assets.info().chargedBytes, cap);
  await assert.rejects(() => assets.acquire({ look: 'A', lod: 'proxy' }), /NPC5_RESIDENT_BUDGET/);
  const live = await pending; assert.equal(assets.info().residentBytes, cap); assert.equal(assets.info().pendingBytes, 0);
  const shared = await assets.acquire({ look: 'B', lod: 'l1' }); assert.equal(shared.textureMap.get('lite-l1'), live.textureMap.get('lite-l1'));
  assert.equal(assets.info().allocations.find(a => a.id === 'lite-l1').refs, 2); shared.release(); live.release(); reservation();
  assert.equal(assets.info().residentBytes, 0); assert.equal(assets.info().files.length, 0);
  const failed = npc5.createNpc5Assets({ manifest: f.manifest, tier: 0, resolveURL: p => p, fetch: async () => new Response('', { status: 404 }) });
  const render = npc5.createNpc5Renderer({ assets: failed, tier: 0 });
  assert.equal((await render.bind(actor, { id: 'A', distance: 10 })).ok, false); const count = failed.info().requests;
  await render.update({ distance: 10 }); await render.update({ distance: 10 }); assert.equal(failed.info().requests, count);
  assert.equal(failed.info().pendingBytes, 0); assert.equal(failed.info().residentBytes, 0); assert.equal(failed.info().files.length, 0);
  await render.bind(actor, { id: 'A', distance: 10 }); assert.equal(failed.info().requests, count + 1);
  t.diagnostic(JSON.stringify({ fixture: 'tiny procedural', residentExactBytes: cap, rejectedAdditionalBytes: 20, textureBytes: 20, rawPayload: assets.info().rawPayload, transferPayload: assets.info().transferPayload }));
  render.dispose(); failed.dispose(); assets.dispose();
});

test('new import has no fetch, worker, DOM, renderer allocation or prototype edits', t => {
  if (!ready(t)) return;
  const program = `import assert from 'node:assert/strict'; import * as T from 'three';
    const before = Object.getOwnPropertyDescriptors(T.MeshStandardMaterial.prototype);
    for (const name of ['fetch','Worker','XMLHttpRequest']) Object.defineProperty(globalThis,name,{configurable:true,get(){throw Error('inert import read '+name);}});
    for (const name of ['window','document','location']) Object.defineProperty(globalThis,name,{configurable:true,get(){throw Error('inert import read '+name);}});
    await import('./js/npc5/renderer.js'); await import('./js/npc5/assets.js');
    assert.deepEqual(Object.getOwnPropertyDescriptors(T.MeshStandardMaterial.prototype),before);`;
  const run = spawnSync(process.execPath, ['--import', './tests/net/register.mjs', '--input-type=module', '-e', program], { cwd: new URL('../../', import.meta.url), encoding: 'utf8', timeout: 30000 });
  assert.equal(run.status, 0, run.stderr); assert.equal(run.signal, null);
});

test('host-only CPU browser/generator lane is explicit and separate from hermetic fixtures', async t => {
  if (process.env.NPC5_HOST !== '1') { t.skip('NPC5_HOST unset: host-only evidence'); return; }
  // The output audit must be supplied by the host evidence lane. A flag alone
  // cannot certify a browser launch or real asset build.
  assert.fail('NK1l host evidence is incomplete: shader pixels, same-session diag and two clean real-output builds are not certified by this hermetic test');
});
