#!/usr/bin/env node
// Offline, CPU-only GLB inspection. No browser, image service or native decoder.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { Matrix4, Vector3 } from '../../lib/three.module.js';
import { MeshoptDecoder } from '../../lib/jsm/libs/meshopt_decoder.module.js';
import { JOINTS, readGlb, extractRest, sorted } from './feasibility/glb.mjs';
import { compose, identity, matmul } from './feasibility/math.mjs';

await MeshoptDecoder.ready;
export { JOINTS };
export const SOCKET_DEFAULTS = Object.freeze([
  ['S_HEAD_TOP', 'Head', [0, .115, .005]], ['S_FACE', 'headfront', [0, .035, .010]],
  ['S_NECK', 'neck', [0, .040, .060]], ['S_CHEST', 'Spine02', [0, .060, .140]],
  ['S_BACK', 'Spine02', [0, .050, -.150]], ['S_SH_R', 'RightShoulder', [.060, .050, 0]],
  ['S_SH_L', 'LeftShoulder', [-.060, .050, 0]], ['S_RH', 'RightHand', [0, 0, 0]],
  ['S_LH', 'LeftHand', [0, 0, 0]], ['S_HIP_L', 'Hips', [-.180, 0, .020]],
  ['S_HIP_R', 'Hips', [.180, 0, .020]], ['S_FOREARM_L', 'LeftForeArm', [0, .120, .040]],
]);
const MiB = 1048576;
export const CAPS = Object.freeze({
  hero_t3: { tris: 12000, bytes: Math.floor(1.2 * MiB), base: 1024, normal: 256, heroes: 4, tier: 3, gpu: 24 * MiB },
  hero_t2: { tris: 12000, bytes: Math.floor(.8 * MiB), base: 512, normal: 512, heroes: 2, tier: 2, gpu: 8 * MiB },
  hero_lite: { tris: 6000, bytes: .5 * MiB, base: 512, normal: 0, heroes: 1, tier: 1, gpu: 4 * MiB },
  l0: { tris: 6000, bytes: 160000, base: 0, normal: 0 },
  l1: { tris: 1500, bytes: 24000, base: 0, normal: 0 },
});
const width = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const components = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255],
  5122: [2, 'getInt16', 32767], 5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 4294967295], 5126: [4, 'getFloat32', 1] };
export const sha256 = b => createHash('sha256').update(b).digest('hex');
const equal = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
const finite = a => Array.isArray(a) && a.every(Number.isFinite);
const inverse = m => new Matrix4().fromArray(m).invert().toArray();
const point = (m, p) => new Vector3().fromArray(p).applyMatrix4(new Matrix4().fromArray(m)).toArray();

/** Repack JSON without dropping gltfpack's meshopt fallback buffer descriptor. */
export function encodeGLB(json, bin) {
  json = structuredClone(json);
  json.buffers ??= [{ byteLength: bin.length }]; json.buffers[0].byteLength = bin.length;
  const raw = Buffer.from(JSON.stringify(sorted(json))), j = Buffer.concat([raw, Buffer.alloc((-raw.length) & 3, 32)]);
  const b = Buffer.concat([Buffer.from(bin), Buffer.alloc((-bin.length) & 3)]), header = Buffer.alloc(20), bh = Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + j.length + b.length, 8);
  header.writeUInt32LE(j.length, 12); header.writeUInt32LE(0x4e4f534a, 16);
  bh.writeUInt32LE(b.length); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, j, bh, b]);
}

/** Synchronous meshopt/accessor reader, also usable with in-memory red controls. */
export function inspectGLB(input) {
  const bytes = Buffer.isBuffer(input) ? input : fs.readFileSync(input);
  const model = readGlb(bytes), g = model.json, viewCache = new Map(), accessors = new Map();
  function view(index) {
    if (viewCache.has(index)) return viewCache.get(index);
    const v = g.bufferViews?.[index]; if (!v) throw Error('missing bufferView');
    const e = v.extensions?.EXT_meshopt_compression ?? v.extensions?.KHR_meshopt_compression;
    let result;
    if (e) {
      if (e.buffer !== 0 || !Number.isSafeInteger(e.count) || e.count <= 0 || e.count * e.byteStride > 64 * MiB
        || (e.byteOffset ?? 0) < 0 || (e.byteOffset ?? 0) + e.byteLength > model.bin.length) throw Error('meshopt bounds');
      result = new Uint8Array(e.count * e.byteStride);
      MeshoptDecoder.decodeGltfBuffer(result, e.count, e.byteStride,
        model.bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter ?? 'NONE');
    } else {
      if (v.buffer !== 0 || (v.byteOffset ?? 0) < 0 || (v.byteOffset ?? 0) + v.byteLength > model.bin.length) throw Error('bufferView bounds');
      result = model.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
    }
    viewCache.set(index, result); return result;
  }
  function accessor(index) {
    if (accessors.has(index)) return accessors.get(index);
    const a = g.accessors?.[index]; if (!a || !components[a.componentType] || !width[a.type] || a.sparse) throw Error('unsupported accessor');
    const [size, method, scale] = components[a.componentType], n = width[a.type], v = g.bufferViews[a.bufferView], data = view(a.bufferView);
    const stride = v.byteStride ?? size * n, offset = a.byteOffset ?? 0;
    if (!Number.isSafeInteger(a.count) || a.count <= 0 || a.count * n > 16 * MiB || stride < size * n || offset < 0
      || offset + (a.count - 1) * stride + size * n > data.length) throw Error('accessor bounds');
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength), values = new Float64Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) {
      let x = dv[method](offset + i * stride + c * size, true);
      if (a.normalized) x = Math.max(-1, x / scale);
      if (!Number.isFinite(x)) throw Error('nonfinite accessor'); values[i * n + c] = x;
    }
    accessors.set(index, values); return values;
  }
  const parents = new Map(), worlds = new Map(), active = new Set();
  for (const [i, n] of (g.nodes ?? []).entries()) for (const c of n.children ?? []) {
    if (parents.has(c)) throw Error('multiple node parents'); parents.set(c, i);
  }
  function world(i) {
    if (worlds.has(i)) return worlds.get(i);
    if (active.has(i) || !g.nodes?.[i]) throw Error('invalid node hierarchy'); active.add(i);
    const n = g.nodes[i], m = n.matrix ?? compose(n.translation ?? [0, 0, 0], n.rotation ?? [0, 0, 0, 1], n.scale ?? [1, 1, 1]);
    const result = matmul(parents.has(i) ? world(parents.get(i)) : identity(), m);
    active.delete(i); worlds.set(i, result); return result;
  }
  return { ...model, bytes, view, accessor, world, parents };
}

export function textureGPUBytes(w, h) {
  let bytes = 0;
  do { bytes += w * h * 4; if (w === 1 && h === 1) return bytes; w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); } while (true);
}
export function imageInfo(bytes, mime) {
  let w, h, encoding;
  if (bytes.length >= 33 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    w = bytes.readUInt32BE(16); h = bytes.readUInt32BE(20); encoding = 'png';
    if (mime && mime !== 'image/png') throw Error('image MIME mismatch');
  } else if (bytes[0] === 255 && bytes[1] === 216) {
    encoding = 'jpeg';
    for (let p = 2; p + 3 < bytes.length;) {
      if (bytes[p++] !== 255) throw Error('JPEG marker'); while (bytes[p] === 255) p++;
      const kind = bytes[p++]; if (kind === 0xd9 || kind === 0xda) break;
      if (kind === 0x01 || kind >= 0xd0 && kind <= 0xd8) continue;
      const n = bytes.readUInt16BE(p); if (n < 2 || p + n > bytes.length) throw Error('JPEG segment');
      if ([0xc0, 0xc1, 0xc2].includes(kind)) { h = bytes.readUInt16BE(p + 3); w = bytes.readUInt16BE(p + 5); break; } p += n;
    }
    if (mime && mime !== 'image/jpeg') throw Error('image MIME mismatch');
  } else throw Error('unsupported image encoding');
  if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0 || w > 4096 || h > 4096) throw Error('image dimensions');
  return { w, h, format: 'rgba8', encoding, gpuBytes: textureGPUBytes(w, h) };
}

export function glbTextures(model) {
  const g = model.json, roles = new Map();
  for (const m of g.materials ?? []) {
    if (m.pbrMetallicRoughness?.baseColorTexture) roles.set(m.pbrMetallicRoughness.baseColorTexture.index, 'base');
    if (m.normalTexture) roles.set(m.normalTexture.index, 'normal');
  }
  return (g.textures ?? []).map((t, i) => {
    const image = g.images?.[t.source]; if (!image || image.uri || image.bufferView === undefined) throw Error('embedded image required');
    return { ...imageInfo(Buffer.from(model.view(image.bufferView)), image.mimeType), role: roles.get(i) ?? 'other' };
  });
}

/** Joint-space offsets include the source ancestor scale (often .01). */
export function bindReceipt(model) {
  const g = model.json, node = g.nodes.findIndex(n => n.skin !== undefined), skin = g.skins[g.nodes[node].skin];
  const names = skin.joints.map(i => g.nodes[i].name), ibm = model.accessor(skin.inverseBindMatrices);
  // A skinned mesh's effective bind-shape transform need not equal its node
  // transform (the trial inputs have a .01 ancestor on metre-space positions).
  const bindShape = matmul(model.world(skin.joints[0]), Array.from(ibm.slice(0, 16))), invMesh = inverse(bindShape);
  return {
    inverseWorld: JOINTS.map(name => { const i = names.indexOf(name); if (i < 0) throw Error('source joint missing'); return matmul(Array.from(ibm.slice(i * 16, i * 16 + 16)), invMesh); }),
    parents: JOINTS.map(name => { const i = skin.joints[names.indexOf(name)], p = model.parents.get(i); return JOINTS.includes(g.nodes[p]?.name) ? g.nodes[p].name : null; }),
  };
}

/** Validate a body directory, or {manifest, files: Map<relativePath, Buffer>}.
 * strict requires the complete five-LOD/two-tile build; lods selects fixture checks.
 * Height replicates rig.js:56-58 exactly. The regression also calls createNpc5Rig.
 */
export function validateBody(input, { strict = true, lods = Object.keys(CAPS) } = {}) {
  const errors = [], metrics = {}, issue = (file, code, value, cap) => errors.push({ file, code, value: value ?? null, cap: cap ?? null });
  let manifest, get;
  try {
    if (typeof input === 'string') {
      const dir = path.resolve(input); manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
      get = p => { if (typeof p !== 'string' || path.isAbsolute(p) || p.split(/[\\/]/).includes('..')) throw Error('unsafe file path');
        const file = path.resolve(dir, p), actual = fs.realpathSync(file);
        if (!actual.startsWith(dir + path.sep)) throw Error('file outside body'); return fs.readFileSync(actual); };
    } else { manifest = input.manifest; get = p => { const b = input.files instanceof Map ? input.files.get(p) : input.files?.[p]; if (!b) throw Error('missing file ' + p); return Buffer.from(b); }; }
  } catch (e) { issue('manifest.json', 'MANIFEST', e.message, 'readable npcm-body/1'); return { ok: false, errors, metrics }; }
  const m = manifest ?? {};
  if (m?.schema !== 'npcm-body/1') issue('manifest.json', 'SCHEMA', m?.schema, 'npcm-body/1');
  if (!equal(m?.joints, JOINTS)) issue('manifest.json', 'JOINTS', m?.joints, JOINTS);
  if (!['M', 'F'].includes(m?.sex) || !Number.isFinite(m?.heightM) || m.heightM <= 0 || !Number.isFinite(m?.crown) || m.crown <= 0)
    issue('manifest.json', 'HEIGHT_DESCRIPTOR', [m?.sex, m?.heightM, m?.crown], 'sex M|F, positive heights');
  for (const key of ['top', 'bottom', 'skin']) if (!/^#[0-9a-f]{6}$/i.test(m?.tint?.[key] ?? '')) issue('manifest.json', 'TINT', m?.tint?.[key], '#rrggbb');
  if (!Array.isArray(m?.restWorld?.quaternions) || m.restWorld.quaternions.length !== 24 || !m.restWorld.quaternions.every(q => finite(q) && q.length === 4 && Math.abs(Math.hypot(...q) - 1) < 1e-3)
    || !Number.isFinite(m?.restWorld?.hipsY)) issue('manifest.json', 'REST_WORLD', m?.restWorld, '24 world XYZW quaternions and hipsY metres');
  const sockets = m?.sockets;
  const validSockets = Array.isArray(sockets) ? sockets.filter(s => Array.isArray(s) && s.length === 4
    && typeof s[0] === 'string' && typeof s[1] === 'string' && finite(s[2]) && s[2].length === 3 && typeof s[3] === 'boolean') : [];
  if (!Array.isArray(sockets) || sockets.length !== 12 || validSockets.length !== 12 || new Set(sockets.map(s => s?.[0])).size !== 12
    || SOCKET_DEFAULTS.some(([id, joint]) => !sockets.some(s => s?.[0] === id && s[1] === joint && finite(s[2]) && s[2].length === 3 && typeof s[3] === 'boolean')))
    issue('manifest.json', 'SOCKETS', sockets, '12 canonical joint-space sockets');
  const measured = new Set(['S_HEAD_TOP', 'S_FACE', 'S_RH', 'S_LH', 'S_BACK', 'S_FOREARM_L', 'S_SH_L']);
  if (strict) for (const s of validSockets) if (s[3] !== measured.has(s[0])) issue('manifest.json', 'SOCKET_MEASURED', s, measured.has(s[0]));
  if (strict) for (const key of Object.keys(m.files ?? {})) if (!Object.hasOwn(CAPS, key) && !['tile256', 'tile128'].includes(key)) issue('manifest.json', 'FILE_KEY', key, 'five LODs and two tiles; T0 has no hero');
  const validBind = Array.isArray(m?.bind?.inverseWorld) && m.bind.inverseWorld.length === 24 && m.bind.inverseWorld.every(a => finite(a) && a.length === 16)
    && Array.isArray(m.bind.parents) && m.bind.parents.length === 24;
  if (strict && !validBind) issue('manifest.json', 'BIND_RECEIPT', m?.bind, '24 finite source inverse-world matrices and parents');
  const selected = strict ? [...Object.keys(CAPS), 'tile256', 'tile128'] : lods;
  for (const key of selected) {
    const d = m?.files?.[key], cap = CAPS[key]; let bytes;
    try { if (!d) throw Error('descriptor missing'); bytes = get(d.path); }
    catch (e) { issue(key, 'FILE_MISSING', e.message, 'manifest descriptor and file'); continue; }
    if (d.bytes !== bytes.length) issue(key, 'BYTES', bytes.length, d.bytes);
    if (d.sha256 !== sha256(bytes)) issue(key, 'SHA256', sha256(bytes), d.sha256);
    if (!cap) {
      try { const t = imageInfo(bytes); const size = key === 'tile256' ? 256 : 128;
        if (t.w !== size || t.h !== size || t.encoding !== 'jpeg') issue(key, 'TILE_TEXTURE', t, { size, encoding: 'jpeg' });
        if (!equal(d.textures, [t])) issue(key, 'TEXTURE_DESCRIPTOR', d.textures, [t]); metrics[key] = { bytes: bytes.length, textures: [t], gpuBytes: t.gpuBytes };
      } catch (e) { issue(key, 'IMAGE', e.message, 'JPEG tile'); } continue;
    }
    if (bytes.length > cap.bytes) issue(key, 'BYTE_CAP', bytes.length, cap.bytes);
    try {
      const model = inspectGLB(bytes), g = model.json, skins = g.skins ?? [], meshNodes = g.nodes.map((n, i) => ({ ...n, index: i })).filter(n => n.mesh !== undefined);
      if (!skins.length || !meshNodes.length || meshNodes.some(n => n.skin === undefined)) issue(key, 'SKIN_MISSING', skins.length, 'all geometry skinned');
      for (const s of skins) { const names = s.joints.map(i => g.nodes[i]?.name); if (!equal(names, JOINTS)) issue(key, 'JOINTS', names, JOINTS); }
      const aabb = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      let tris = 0, maxWeightError = 0, maxInfluences = 0, badWeight = false, crowns = [], geometryBytes = 0;
      const seenViews = new Set();
      for (const n of meshNodes) {
        const skin = skins[n.skin]; if (!skin) continue;
        const ibm = model.accessor(skin.inverseBindMatrices), transforms = skin.joints.map((joint, i) => matmul(model.world(joint), Array.from(ibm.slice(i * 16, i * 16 + 16))));
        if (ibm.length !== skin.joints.length * 16) issue(key, 'INVERSE_BINDS', ibm.length, skin.joints.length * 16);
        for (const p of g.meshes[n.mesh].primitives) {
          if ((p.mode ?? 4) !== 4) issue(key, 'PRIMITIVE_MODE', p.mode, 4);
          const pos = model.accessor(p.attributes.POSITION), count = pos.length / 3;
          const indices = p.indices === undefined ? Float64Array.from({ length: count }, (_, i) => i) : model.accessor(p.indices);
          if (indices.length % 3 || indices.some(i => !Number.isInteger(i) || i < 0 || i >= count)) issue(key, 'INDICES', indices.length, 'valid triangles');
          tris += indices.length / 3;
          for (const i of [...Object.values(p.attributes), p.indices].filter(i => i !== undefined)) {
            const v = g.accessors[i].bufferView; if (!seenViews.has(v)) { geometryBytes += g.bufferViews[v].byteLength; seenViews.add(v); }
          }
          const sets = Object.keys(p.attributes).filter(k => /^WEIGHTS_\d+$/.test(k)).sort().map(k => {
            const j = k.replace('WEIGHTS_', 'JOINTS_');
            if (g.accessors[p.attributes[k]].type !== 'VEC4' || !Object.hasOwn(p.attributes, j)) throw Error('skin attribute layout');
            const weights = model.accessor(p.attributes[k]), joints = model.accessor(p.attributes[j]);
            if (weights.length !== count * 4 || joints.length !== count * 4) throw Error('skin attribute count'); return { weights, joints };
          });
          if (!sets.length) throw Error('weights missing');
          const referenced = new Set(indices);
          for (let i = 0; i < count; i++) {
            let sum = 0, influences = 0; const v = [0, 0, 0];
            for (const s of sets) for (let c = 0; c < 4; c++) {
              const w = s.weights[i * 4 + c], j = s.joints[i * 4 + c]; sum += w; if (w > 0) influences++;
              if (w < 0 || !Number.isInteger(j) || j < 0 || j >= skin.joints.length) { badWeight = true; continue; }
              if (w > 0) { const q = point(transforms[j], pos.subarray(i * 3, i * 3 + 3)); for (let c = 0; c < 3; c++) v[c] += w * q[c]; }
            }
            maxWeightError = Math.max(maxWeightError, Math.abs(sum - 1)); maxInfluences = Math.max(maxInfluences, influences);
            if (referenced.has(i)) for (let c = 0; c < 3; c++) { aabb.min[c] = Math.min(aabb.min[c], v[c]); aabb.max[c] = Math.max(aabb.max[c], v[c]); }
          }
          const crown = p.extras?.npc5Crown; crowns.push(crown);
          if (!Number.isFinite(crown) || crown <= 0) issue(key, 'CROWN_MISSING', crown, 'primitive.extras.npc5Crown > 0');
          const material = g.materials?.[p.material], pbr = material?.pbrMetallicRoughness;
          if (!pbr || pbr.roughnessFactor !== .8 || pbr.metallicFactor !== 0 || pbr.metallicRoughnessTexture || material.occlusionTexture)
            issue(key, 'MATERIAL', pbr, 'roughness .8, metalness 0, no ORM map');
        }
      }
      if (tris > cap.tris) issue(key, 'TRI_CAP', tris, cap.tris);
      if (d.tris !== tris) issue(key, 'TRIS_DESCRIPTOR', tris, d.tris);
      if (maxWeightError > 1e-3) issue(key, 'WEIGHT_SUM', 1 - maxWeightError, '1 +/- 0.001');
      if (maxInfluences > 4) issue(key, 'INFLUENCES', maxInfluences, 4);
      if (badWeight) issue(key, 'WEIGHT_VALUE', true, 'nonnegative weights and valid joint indices');
      for (const crown of crowns) {
        if (crown && Math.abs(crown - aabb.max[1]) > .01) issue(key, 'CROWN_MEASUREMENT', crown, aabb.max[1]);
        // Exact rig.js fallback and clamp, including the female default precision.
        const runtimeCrown = crown || (m.sex === 'F' ? 1.630000114440918 : 1.75);
        const actualHeight = aabb.max[1] * Math.max(.9, Math.min(1.06, (m.heightM ?? runtimeCrown) / runtimeCrown));
        if (Math.abs(actualHeight - m.heightM) > .01) issue(key, 'HEIGHT', actualHeight, m.heightM);
      }
      if (Math.abs(m.crown - aabb.max[1]) > .01) issue(key, 'MANIFEST_CROWN', m.crown, aabb.max[1]);
      for (const [id, joint, offset] of validSockets) {
        const index = g.nodes.findIndex(n => n.name === joint); if (index < 0 || !finite(offset)) continue;
        const p = point(model.world(index), offset);
        if (p.some((v, i) => v < aabb.min[i] - .05 || v > aabb.max[i] + .05)) issue(key, 'SOCKET_BOUNDS', { id, world: p }, { aabb, margin: .05 });
      }
      const rest = extractRest(model), quats = JOINTS.map(j => rest.joints[j].worldQuaternion);
      if (Array.isArray(m.restWorld?.quaternions) && m.restWorld.quaternions.length === 24) {
        const error = Math.max(...quats.map((q, i) => Math.min(Math.hypot(...q.map((v, c) => v - m.restWorld.quaternions[i][c])), Math.hypot(...q.map((v, c) => v + m.restWorld.quaternions[i][c])))));
        if (error > 1e-4 || Math.abs(rest.joints.Hips.worldPosition[1] - m.restWorld.hipsY) > 1e-4) issue(key, 'REST_PRESERVED', error, 1e-4);
      }
      let bindError = null;
      if (validBind) {
        const receipt = bindReceipt(model);
        bindError = Math.max(...receipt.inverseWorld.flatMap((v, i) => v.map((x, c) => Math.abs(x - m.bind.inverseWorld[i][c]))));
        if (bindError > .001 || !equal(receipt.parents, m.bind.parents)) issue(key, 'BIND_PRESERVED', bindError, .001);
      }
      const textures = glbTextures(model), gpuBytes = textures.reduce((s, t) => s + t.gpuBytes, 0);
      if (!equal(d.textures ?? [], textures)) issue(key, 'TEXTURE_DESCRIPTOR', d.textures, textures);
      const expected = cap.base ? [{ role: 'base', size: cap.base, encoding: 'jpeg' }, ...(cap.normal ? [{ role: 'normal', size: cap.normal, encoding: 'png' }] : [])] : [];
      if ((g.images?.length ?? 0) !== expected.length || textures.length !== expected.length || expected.some(t => !textures.some(x => x.role === t.role && x.w === t.size && x.h === t.size && x.encoding === t.encoding)))
        issue(key, 'TEXTURE_CAP', textures, expected);
      if (cap.heroes && cap.heroes * gpuBytes > cap.gpu) issue(key, 'TIER_GPU', cap.heroes * gpuBytes, cap.gpu);
      if (strict && !(g.bufferViews ?? []).some(v => v.extensions?.EXT_meshopt_compression || v.extensions?.KHR_meshopt_compression)) issue(key, 'MESHOPT', false, true);
      metrics[key] = { tris, bytes: bytes.length, textures, gpuBytes, geometryBytes, tierGPUBytes: cap.heroes ? cap.heroes * gpuBytes : 0,
        tierGPUCap: cap.gpu ?? 0, aabb, crown: crowns[0] ?? null, heightM: aabb.max[1] * Math.max(.9, Math.min(1.06, m.heightM / (crowns[0] || (m.sex === 'F' ? 1.630000114440918 : 1.75)))),
        maxWeightError, maxInfluences, bindError };
    } catch (e) { issue(key, 'GLB', e.message, 'valid GLB with decodable skin'); }
  }
  return { ok: errors.length === 0, errors, metrics };
}

function main() {
  const args = process.argv.slice(2), index = args.indexOf('--build');
  if (index < 0 || !args[index + 1]) throw Error('usage: validate.mjs --build <body-or-build-directory> --strict');
  const dir = path.resolve(args[index + 1]), bodies = fs.existsSync(path.join(dir, 'manifest.json')) ? [dir]
    : fs.readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory() && fs.existsSync(path.join(dir, d.name, 'manifest.json'))).map(d => path.join(dir, d.name)).sort();
  if (!bodies.length) throw Error('no body manifests');
  const results = Object.fromEntries(bodies.map(d => [path.basename(d), validateBody(d, { strict: args.includes('--strict') })]));
  console.log(JSON.stringify({ ok: Object.values(results).every(r => r.ok), bodies: results }, null, 2));
  if (Object.values(results).some(r => !r.ok)) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { main(); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
