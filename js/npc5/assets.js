import * as THREE from 'three';
import { NPC5_LIMITS, npc5Tier } from './lod.js';

const fail = code => { throw Error(code); };
const integer = n => Number.isSafeInteger(n) && n >= 0;
const bytesOf = b => b instanceof Uint8Array ? b : new Uint8Array(b);
const check = (v, code) => { if (!v) fail(code); };
function immutable(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) { for (const v of Object.values(value)) immutable(v); Object.freeze(value); }
  return value;
}
export async function npc5Hash(bytes) {
  return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytesOf(bytes))), b => b.toString(16).padStart(2, '0')).join('');
}
const abortError = () => new DOMException('NPC5 cancelled', 'AbortError');
function aborted(signal) { if (signal?.aborted) throw abortError(); }
async function verify(bytes, descriptor) {
  check(descriptor && integer(descriptor.bytes) && /^[a-f0-9]{64}$/.test(descriptor.sha256), 'NPC5_FILE_DESCRIPTOR');
  check(bytes.byteLength === descriptor.bytes, 'NPC5_FILE_BYTES');
  check(await npc5Hash(bytes) === descriptor.sha256, 'NPC5_FILE_HASH');
}

/** Raw envelope reader: never passes atlas KTX images to GLTFLoader. */
export function readNpc5GLB(input) {
  const bytes = bytesOf(input), d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  check(bytes.length >= 28 && d.getUint32(0, true) === 0x46546c67 && d.getUint32(4, true) === 2 && d.getUint32(8, true) === bytes.length, 'NPC5_GLB_HEADER');
  let json, bin;
  for (let at = 12; at < bytes.length;) {
    check(at + 8 <= bytes.length, 'NPC5_GLB_CHUNK');
    const n = d.getUint32(at, true), type = d.getUint32(at + 4, true); at += 8;
    check(n % 4 === 0 && at + n <= bytes.length, 'NPC5_GLB_BOUNDS');
    if (type === 0x4e4f534a) { check(!json, 'NPC5_GLB_JSON'); json = JSON.parse(new TextDecoder().decode(bytes.subarray(at, at + n)).trim()); }
    else if (type === 0x004e4942) { check(!bin, 'NPC5_GLB_BIN'); bin = bytes.subarray(at, at + n); }
    else fail('NPC5_GLB_CHUNK_TYPE');
    at += n;
  }
  check(json?.asset?.version === '2.0' && bin && json.buffers?.length === 1 && !json.buffers[0].uri && integer(json.buffers[0].byteLength) && json.buffers[0].byteLength <= bin.length, 'NPC5_GLB_BUFFER');
  check(!(json.images ?? []).some(i => i.uri) && !(json.extensionsRequired ?? []).some(e => !['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(e)), 'NPC5_GLB_EXTERNAL_OR_EXTENSION');
  for (const v of json.bufferViews ?? []) check(v.buffer === 0 && integer(v.byteOffset ?? 0) && integer(v.byteLength) && (v.byteOffset ?? 0) + v.byteLength <= json.buffers[0].byteLength, 'NPC5_GLB_VIEW');
  const view = id => {
    const v = json.bufferViews?.[id]; check(v, 'NPC5_GLB_MISSING_VIEW');
    return bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
  };
  return { json, bin, view };
}

export function npc5TextureBytes(t) {
  const channels = { rgba8: 4, r8: 1 }[t?.format];
  check(channels && integer(t.width) && t.width > 0 && integer(t.height) && t.height > 0
    && t.width <= 4096 && t.height <= 4096 && (t.layers ?? 1) === 1 && (t.faces ?? 1) === 1, 'NPC5_TEXTURE_DESCRIPTOR');
  let w = t.width, h = t.height, total = 0, i = 0;
  do {
    const m = t.mips?.[i++]; check(m && m.width === w && m.height === h && m.bytes === w * h * channels, 'NPC5_MIP_DESCRIPTOR');
    total += m.bytes; if (w === 1 && h === 1) break;
    w = Math.max(1, w >> 1); h = Math.max(1, h >> 1);
  } while (true);
  check(i === t.mips.length && integer(t.samplerMaxLevel ?? i - 1) && (t.samplerMaxLevel ?? i - 1) < i, 'NPC5_MIP_CHAIN');
  return total;
}

async function inflateBounded(input, size, signal) {
  check(typeof DecompressionStream === 'function', 'NPC5_NATIVE_DEFLATE_REQUIRED');
  aborted(signal);
  const reader = new Blob([input]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const output = new Uint8Array(size); let at = 0;
  try {
    for (;;) {
      aborted(signal); const { done, value } = await reader.read(); if (done) break;
      check(at + value.length <= size, 'NPC5_INFLATE_CEILING'); output.set(value, at); at += value.length;
    }
    check(at === size, 'NPC5_INFLATE_SIZE'); return output;
  } catch (e) {
    if (signal?.aborted || e.name === 'AbortError') throw abortError();
    throw new Error('NPC5_DEFLATE_CORRUPT', { cause: e });
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

function dataTexture(mipmaps, descriptor) {
  const texture = new THREE.DataTexture(mipmaps[0].data, descriptor.width, descriptor.height,
    descriptor.format === 'r8' ? THREE.RedFormat : THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.mipmaps = mipmaps; texture.generateMipmaps = false; texture.flipY = false;
  texture.colorSpace = THREE.LinearSRGBColorSpace; texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.unpackAlignment = 1; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.userData.npc5 = { bytes: npc5TextureBytes(descriptor), samplerMaxLevel: descriptor.samplerMaxLevel ?? mipmaps.length - 1 };
  texture.needsUpdate = true; return texture;
}

function pngCRC(b) {
  let crc = -1;
  for (const n of b) { crc ^= n; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1)); }
  return (crc ^ -1) >>> 0;
}
/** Native deflate also handles ordinary lossless Hero PNG image bufferViews. */
export async function decodeNpc5PNG(input, descriptor, { signal } = {}) {
  npc5TextureBytes(descriptor);
  const b = bytesOf(input), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), chunks = [];
  check(b.length >= 45 && Array.from(b.subarray(0, 8)).join(',') === '137,80,78,71,13,10,26,10', 'NPC5_PNG_HEADER');
  let width, height, channels, ended = false;
  for (let at = 8; at < b.length;) {
    check(at + 12 <= b.length, 'NPC5_PNG_CHUNK'); const n = dv.getUint32(at), type = new TextDecoder().decode(b.subarray(at + 4, at + 8));
    check(at + n + 12 <= b.length && pngCRC(b.subarray(at + 4, at + n + 8)) === dv.getUint32(at + n + 8), 'NPC5_PNG_CRC');
    if (type === 'IHDR') {
      check(at === 8 && n === 13, 'NPC5_PNG_IHDR'); width = dv.getUint32(at + 8); height = dv.getUint32(at + 12); channels = { 0: 1, 6: 4 }[b[at + 17]];
      check(b[at + 16] === 8 && channels && !b[at + 18] && !b[at + 19] && !b[at + 20], 'NPC5_PNG_FORMAT');
    } else if (type === 'IDAT') chunks.push(b.subarray(at + 8, at + 8 + n));
    else if (type === 'IEND') { ended = at + n + 12 === b.length && n === 0; break; }
    at += n + 12;
  }
  check(ended && width === descriptor.width && height === descriptor.height && channels === (descriptor.format === 'r8' ? 1 : 4), 'NPC5_PNG_LAYOUT');
  if (descriptor.contentSha256) check(await npc5Hash(b) === descriptor.contentSha256, 'NPC5_TEXTURE_CONTENT_HASH');
  const packed = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); let at = 0;
  for (const c of chunks) { packed.set(c, at); at += c.length; }
  const stride = width * channels, inflated = await inflateBounded(packed, (stride + 1) * height, signal), pixels = new Uint8Array(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = inflated[y * (stride + 1)]; check(filter <= 4, 'NPC5_PNG_FILTER');
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? pixels[y * stride + x - channels] : 0, c = y && x >= channels ? pixels[(y - 1) * stride + x - channels] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0, p = a + up - c;
      const prediction = filter === 0 ? 0 : filter === 1 ? a : filter === 2 ? up : filter === 3 ? Math.floor((a + up) / 2)
        : Math.abs(p - a) <= Math.abs(p - up) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - up) <= Math.abs(p - c) ? up : c;
      pixels[y * stride + x] = (inflated[y * (stride + 1) + x + 1] + prediction) & 255;
    }
  }
  const mipmaps = [{ data: pixels, width, height }];
  while (width > 1 || height > 1) {
    const previous = mipmaps.at(-1), w = Math.max(1, width >> 1), h = Math.max(1, height >> 1), data = new Uint8Array(w * h * channels);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < channels; c++) {
      let sum = 0; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) sum += previous.data[(Math.min(height - 1, y * 2 + dy) * width + Math.min(width - 1, x * 2 + dx)) * channels + c];
      data[(y * w + x) * channels + c] = Math.round(sum / 4);
    }
    mipmaps.push({ data, width: w, height: h }); width = w; height = h;
  }
  if (descriptor.decodedSha256) {
    const all = new Uint8Array(npc5TextureBytes(descriptor)); let offset = 0;
    for (const mip of mipmaps) { all.set(mip.data, offset); offset += mip.data.length; }
    check(await npc5Hash(all) === descriptor.decodedSha256, 'NPC5_TEXTURE_DECODED_HASH');
  }
  aborted(signal); return dataTexture(mipmaps, descriptor);
}

/** RGBA8 KTX2, VK_FORMAT_R8G8B8A8_UNORM; raw or native zlib scheme 3. */
export async function decodeNpc5KTX2(input, descriptor, { signal } = {}) {
  const b = bytesOf(input), d = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const expected = npc5TextureBytes(descriptor);
  check(descriptor.format === 'rgba8', 'NPC5_KTX_RGBA8');
  check(b.length >= 80 && Array.from(b.subarray(0, 12)).join(',') === '171,75,84,88,32,50,48,187,13,10,26,10', 'NPC5_KTX_HEADER');
  check(d.getUint32(12, true) === 37 && d.getUint32(16, true) === 1 && d.getUint32(20, true) === descriptor.width
    && d.getUint32(24, true) === descriptor.height && d.getUint32(28, true) === 0 && d.getUint32(32, true) === 0
    && d.getUint32(36, true) === 1 && d.getUint32(40, true) === descriptor.mips.length, 'NPC5_KTX_LAYOUT');
  const scheme = d.getUint32(44, true), count = descriptor.mips.length;
  check((scheme === 0 || scheme === 3) && b.length >= 80 + 24 * count, 'NPC5_KTX_COMPRESSION');
  const dfdOffset = d.getUint32(48, true), dfdLength = d.getUint32(52, true);
  check(dfdLength >= 28 && dfdOffset + dfdLength <= b.length && dfdOffset >= 80 + 24 * count
    && d.getUint32(dfdOffset, true) === dfdLength && d.getUint16(dfdOffset + 8, true) === 2
    && b[dfdOffset + 12] === 1 && b[dfdOffset + 14] === 1 && b[dfdOffset + 20] === 4, 'NPC5_KTX_DFD');
  const ranges = [{ start: 0, end: 80 + 24 * count }];
  for (const [a, n] of [[d.getUint32(48, true), d.getUint32(52, true)], [d.getUint32(56, true), d.getUint32(60, true)],
    [Number(d.getBigUint64(64, true)), Number(d.getBigUint64(72, true))]]) {
    if (n) { check(integer(a) && integer(n) && a >= 80 + 24 * count && a + n <= b.length && !ranges.some(r => a < r.end && a + n > r.start), 'NPC5_KTX_METADATA'); ranges.push({ start: a, end: a + n }); }
  }
  const mipmaps = [];
  for (let i = 0; i < count; i++) {
    aborted(signal);
    const offset = Number(d.getBigUint64(80 + i * 24, true)), length = Number(d.getBigUint64(88 + i * 24, true));
    const size = Number(d.getBigUint64(96 + i * 24, true)), m = descriptor.mips[i];
    check(integer(offset) && integer(length) && length > 0 && offset + length <= b.length && size === m.bytes
      && !ranges.some(r => offset < r.end && offset + length > r.start), 'NPC5_KTX_LEVEL');
    check(scheme !== 0 || length === size, 'NPC5_KTX_LEVEL_BYTES'); ranges.push({ start: offset, end: offset + length });
    const compressed = b.subarray(offset, offset + length);
    const data = scheme === 3 ? await inflateBounded(compressed, size, signal) : compressed.slice();
    mipmaps.push({ data, width: m.width, height: m.height });
  }
  if (descriptor.contentSha256) check(await npc5Hash(b) === descriptor.contentSha256, 'NPC5_TEXTURE_CONTENT_HASH');
  if (descriptor.decodedSha256) {
    const all = new Uint8Array(expected); let at = 0;
    for (const m of mipmaps) { all.set(m.data, at); at += m.data.length; }
    check(await npc5Hash(all) === descriptor.decodedSha256, 'NPC5_TEXTURE_DECODED_HASH');
  }
  aborted(signal);
  return dataTexture(mipmaps, descriptor);
}

function packedGLB(json, bin) {
  const j = new TextEncoder().encode(JSON.stringify(json)), n = (j.length + 3) & ~3, m = (bin.length + 3) & ~3;
  const out = new Uint8Array(28 + n + m), v = new DataView(out.buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true);
  v.setUint32(12, n, true); v.setUint32(16, 0x4e4f534a, true); out.fill(32, 20, 20 + n); out.set(j, 20);
  v.setUint32(20 + n, m, true); v.setUint32(24 + n, 0x004e4942, true); out.set(bin, 28 + n); return out.buffer;
}
async function parseGeometry(bytes) {
  const envelope = readNpc5GLB(bytes), json = structuredClone(envelope.json);
  const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, types = {
    5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767],
    5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 4294967295], 5126: [4, 'getFloat32', 1] };
  let meshopt;
  if (json.bufferViews?.some(v => v.extensions?.EXT_meshopt_compression)) {
    meshopt = (await import('three/addons/libs/meshopt_decoder.module.js')).MeshoptDecoder; await meshopt.ready;
  }
  const viewCache = new Map(), accessorCache = new Map();
  const view = id => {
    if (viewCache.has(id)) return viewCache.get(id);
    const descriptor = json.bufferViews?.[id]; check(descriptor, 'NPC5_ACCESSOR_VIEW');
    const e = descriptor.extensions?.EXT_meshopt_compression; let data;
    if (e) {
      check(e.buffer === 0 && integer(e.byteOffset ?? 0) && integer(e.byteLength) && (e.byteOffset ?? 0) + e.byteLength <= envelope.bin.length
        && integer(e.count) && integer(e.byteStride) && e.count * e.byteStride <= 64 * 1048576, 'NPC5_MESHOPT_BOUNDS');
      data = new Uint8Array(e.count * e.byteStride);
      meshopt.decodeGltfBuffer(data, e.count, e.byteStride, envelope.bin.subarray(e.byteOffset ?? 0, (e.byteOffset ?? 0) + e.byteLength), e.mode, e.filter);
    } else data = envelope.view(id);
    viewCache.set(id, data); return data;
  };
  const accessor = id => {
    if (accessorCache.has(id)) return accessorCache.get(id);
    const a = json.accessors?.[id], type = types[a?.componentType], width = widths[a?.type];
    check(a && type && width && !a.sparse && integer(a.count) && a.count > 0 && integer(a.byteOffset ?? 0), 'NPC5_ACCESSOR');
    const b = view(a.bufferView), bv = json.bufferViews[a.bufferView], stride = bv.byteStride ?? bv.extensions?.EXT_meshopt_compression?.byteStride ?? type[0] * width;
    check(integer(stride) && stride >= type[0] * width && (a.byteOffset ?? 0) + (a.count - 1) * stride + type[0] * width <= b.length, 'NPC5_ACCESSOR_BOUNDS');
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength), output = new Float64Array(a.count * width);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < width; c++) {
      const n = d[type[1]]((a.byteOffset ?? 0) + i * stride + c * type[0], true);
      output[i * width + c] = a.normalized ? Math.max(-1, n / type[2]) : n; check(Number.isFinite(output[i * width + c]), 'NPC5_ACCESSOR_FINITE');
    }
    accessorCache.set(id, output); return output;
  };
  for (const node of json.nodes ?? []) if (node.skin !== undefined) {
    const skin = json.skins?.[node.skin]; check(skin?.joints?.length === 24 && new Set(skin.joints).size === 24, 'NPC5_SKIN_24');
    check(accessor(skin.inverseBindMatrices).length === 24 * 16, 'NPC5_INVERSE_BINDS');
    for (const p of json.meshes?.[node.mesh]?.primitives ?? []) {
      const positions = accessor(p.attributes.POSITION), joints = accessor(p.attributes.JOINTS_0), weights = accessor(p.attributes.WEIGHTS_0);
      check(positions.length / 3 * 4 === joints.length && joints.length === weights.length, 'NPC5_SKIN_COUNT');
      for (let i = 0; i < weights.length; i += 4) {
        let sum = 0; for (let c = 0; c < 4; c++) { check(integer(joints[i + c]) && joints[i + c] < 24 && weights[i + c] >= 0, 'NPC5_SKIN_WEIGHT'); sum += weights[i + c]; }
        check(Math.abs(sum - 1) <= .0001, 'NPC5_SKIN_WEIGHT_SUM');
      }
    }
  }
  for (const mesh of json.meshes ?? []) for (const p of mesh.primitives) {
    const positions = accessor(p.attributes.POSITION), count = positions.length / 3;
    check(Number.isInteger(count) && accessor(p.attributes.NORMAL).length === count * 3 && accessor(p.attributes.TEXCOORD_0).length === count * 2, 'NPC5_ATTRIBUTE_COUNT');
    const indices = p.indices === undefined ? null : accessor(p.indices);
    check(indices ? indices.length % 3 === 0 && indices.every(n => integer(n) && n < count) : count % 3 === 0, 'NPC5_TRIANGLE_INDICES');
    for (const target of p.targets ?? []) for (const key of Object.keys(target)) check(accessor(target[key]).length === count * 3, 'NPC5_MORPH_COUNT');
  }
  // Geometry/rig and ordinary Hero images remain independent allocations.
  // The runtime descriptors select raw atlas bufferViews before GLTF parsing.
  delete json.images; delete json.textures; delete json.samplers; delete json.materials;
  for (const mesh of json.meshes ?? []) for (const p of mesh.primitives) { delete p.material; check((p.mode ?? 4) === 4, 'NPC5_TRIANGLES'); }
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const loader = new GLTFLoader();
  if (meshopt) loader.setMeshoptDecoder(meshopt);
  return loader.parseAsync(packedGLB(json, envelope.bin), '');
}
function disposeGeometry(gltf) {
  const geometries = new Set(), materials = new Set();
  gltf.scene.traverse(m => { if (m.geometry) geometries.add(m.geometry); for (const mat of [m.material].flat()) if (mat) materials.add(mat); });
  for (const g of geometries) g.dispose(); for (const m of materials) m.dispose();
}
const geometryBytes = gltf => {
  const buffers = new Set(); gltf.scene.traverse(m => { if (!m.geometry) return;
    for (const a of [...Object.values(m.geometry.attributes), m.geometry.index, ...Object.values(m.geometry.morphAttributes).flat()].filter(Boolean)) buffers.add(a.array.buffer);
  }); return [...buffers].reduce((n, b) => n + b.byteLength, 0);
};

/** Inert factory: every URL and all IO are injected, including the abort lifetime. */
export function createNpc5Assets({ manifest, resolveURL, fetch: fetcher, signal,
  tier: defaultTier = 0, maxGeometryBytes = 64 * 1048576, maxPendingBytes = 32 * 1048576,
  residentLimit, heroLimit, payloadLimit } = {}) {
  check(manifest?.schema === 'npc5-bundle/1', 'NPC5_MANIFEST');
  check(typeof resolveURL === 'function' && typeof fetcher === 'function', 'NPC5_INJECT_IO');
  manifest = immutable(structuredClone(manifest));
  const parts = new Map((manifest.parts ?? []).map(p => [p.id, p]));
  const textures = new Map((manifest.textures ?? []).map(t => [t.id, t]));
  check(parts.size === manifest.parts?.length && textures.size === manifest.textures?.length, 'NPC5_DUPLICATE_ID');
  const allocations = new Map();
  for (const t of textures.values()) {
    npc5TextureBytes(t); check(typeof t.allocationId === 'string' && t.allocationId, 'NPC5_ALLOCATION_ID');
    check(/^[a-f0-9]{64}$/.test(t.contentSha256), 'NPC5_TEXTURE_HASH_DESCRIPTOR');
    const identity = JSON.stringify([t.width, t.height, t.format, t.mips, t.samplerMaxLevel, t.contentSha256, t.decodedSha256, t.file, t.bufferView]);
    check(!allocations.has(t.allocationId) || allocations.get(t.allocationId) === identity, 'NPC5_ALLOCATION_CONFLICT'); allocations.set(t.allocationId, identity);
  }
  const entries = new Map(), files = new Map(), merged = new Map(), plans = new WeakSet();
  let disposed = false, clock = 0, rawPayloadBytes = 0, transferPayloadBytes = 0, transferPayloadEstimated = false, pendingFileBytes = 0, peakPendingFileBytes = 0;
  let residentBytes = 0, heroBytes = 0, peakResidentBytes = 0, geometryLiveBytes = 0, firstPayload = null, tierLock, rendererLock;
  function limits(tier) {
    npc5Tier(tier); check(tierLock === undefined || tierLock === tier, 'NPC5_ASSETS_TIER_FIXED'); tierLock = tier;
    return { resident: Math.min(residentLimit ?? Infinity, NPC5_LIMITS.resident[tier]), hero: Math.min(heroLimit ?? Infinity, NPC5_LIMITS.heroBytes[tier]), payload: Math.min(payloadLimit ?? Infinity, NPC5_LIMITS.payload[tier]) };
  }
  function free(e) {
    if (e.freed) return; e.freed = true;
      if (entries.get(e.key) === e) entries.delete(e.key);
    if (e.accounted) { residentBytes -= e.bytes; if (e.hero) heroBytes -= e.bytes; e.accounted = false; }
    if (e.type === 'geometry') {
      if (e.geometryAccounted) { geometryLiveBytes -= e.actualBytes; e.geometryAccounted = false; }
      if (e.value) disposeGeometry(e.value);
    }
    else if (e.type === 'texture' && e.value) e.value.dispose();
    e.controller.abort();
  }
  function evict(required, lim) {
    const idle = [...entries.values()].filter(e => !e.refs && e.type === 'texture').sort((a, b) => a.used - b.used);
    for (const e of idle) { if (residentBytes + required.bytes <= lim.resident && heroBytes + required.hero <= lim.hero) break; free(e); }
    check(residentBytes + required.bytes <= lim.resident && heroBytes + required.hero <= lim.hero, 'NPC5_TEXTURE_BUDGET');
  }
  async function readFile(file, s) {
    aborted(s); check(!disposed, 'NPC5_DISPOSED');
    check(file && integer(file.bytes) && typeof file.path === 'string' && !file.path.includes('..') && !/^(?:[a-z]+:|\/)/i.test(file.path), 'NPC5_FILE_DESCRIPTOR');
    const key = file.path + ':' + file.sha256; let row = files.get(key);
    if (!row) {
      check(pendingFileBytes + file.bytes <= maxPendingBytes, 'NPC5_PENDING_BUDGET');
      const controller = new AbortController(); row = { refs: 0, controller, bytes: file.bytes };
      files.set(key, row); pendingFileBytes += file.bytes; peakPendingFileBytes = Math.max(peakPendingFileBytes, pendingFileBytes);
      row.promise = (async () => {
        const url = resolveURL(file.path, { tier: tierLock, variant: tierLock <= 1 ? 'lite' : 'full', manifest });
        check(typeof url === 'string' || url instanceof URL, 'NPC5_URL');
        const response = await fetcher(url, { signal: controller.signal });
        check(response?.ok, 'NPC5_HTTP_' + (response?.status ?? 'INVALID'));
        let b;
        if (response.body?.getReader) {
          const reader = response.body.getReader(), output = new Uint8Array(file.bytes); let received = 0;
          try {
            for (;;) {
              aborted(controller.signal); const { done, value } = await reader.read(); if (done) break;
              rawPayloadBytes += value.length;
              check(received + value.length <= file.bytes, 'NPC5_RESPONSE_CEILING'); output.set(value, received); received += value.length;
            }
            check(received === file.bytes, 'NPC5_FILE_BYTES'); b = output;
          } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
        } else { b = bytesOf(await response.arrayBuffer()); rawPayloadBytes += b.length; }
        await verify(b, file); aborted(controller.signal);
        const reportedTransfer = response.headers?.get?.('x-npc5-transfer-bytes');
        const transfer = Number(reportedTransfer ?? b.length); if (reportedTransfer == null) transferPayloadEstimated = true;
        check(integer(transfer), 'NPC5_TRANSFER_BYTES'); transferPayloadBytes += transfer;
        return b;
      })().finally(() => { pendingFileBytes -= file.bytes; });
      // A superseded generation may stop waiting before an injected fetch settles.
      row.promise.catch(() => {});
    }
    row.refs++;
    let cancelled;
    const cancellation = new Promise((_, reject) => { cancelled = () => reject(abortError()); s?.addEventListener('abort', cancelled, { once: true }); });
    try { return await Promise.race([row.promise, cancellation]); }
    finally { s?.removeEventListener('abort', cancelled); if (--row.refs === 0) { if (files.get(key) === row) files.delete(key); row.controller.abort(); } }
  }
  function resolveLook(value) {
    if (value && typeof value === 'object') return immutable(structuredClone(value));
    const binding = manifest.sourceContract?.bindings?.find(b => b.canonicalId === value || b.d4Id === value);
    const row = manifest.runtime?.looks?.find(l => l.id === value || l.d4Id === value || l.id === binding?.canonicalId)
      ?? manifest.looks?.find(l => l.id === value || l.d4Id === value || l.id === binding?.canonicalId);
    check(row, 'NPC5_LOOK_NOT_FOUND');
    return immutable({ ...(manifest.d4Looks?.npcs?.find(l => l.id === (row.d4Id ?? value)) ?? {}), ...row });
  }
  function plan(value, choice, stateKey = 'WORK') {
    const look = resolveLook(value), tier = npc5Tier(choice.tier ?? defaultTier), variant = tier <= 1 ? 'lite' : 'full';
    check(choice.lod !== 'l0' || tier >= 2, 'NPC5_SMALL_TIER_L0');
    check(choice.lod !== 'hero' || tier > 0, 'NPC5_T0_HERO');
    if (choice.lod === 'hidden') return { look, tier, lod: 'hidden', partIds: [], textureIds: [], key: 'hidden' };
    const state = look.states?.find(s => s.key === stateKey); check(state, 'NPC5_STATE_NOT_PUBLISHED');
    const ids = state?.parts?.[variant]?.[choice.lod];
    check(Array.isArray(ids) && ids.length, 'NPC5_LOD_NOT_PUBLISHED');
    const selected = ids.map(id => { const p = parts.get(id); check(p, 'NPC5_PART_NOT_FOUND');
      check(p.lod === choice.lod && p.variant === variant, 'NPC5_PART_PROFILE');
      check(p.triangles !== 0 || p.integratedInto || p.representation === 'dropped', 'NPC5_ZERO_PART'); return p;
    }).filter(p => p.triangles !== 0).map(p => {
      const propIndex = p.propIndex ?? +(p.kind === 'prop' && !!look.prop2 && p.designId === look.prop2);
      check(propIndex === 0 || propIndex === 1, 'NPC5_PROP_INDEX');
      const binding = manifest.sourceContract?.propBindings?.find(b => p.kind === 'prop' && b.id === p.designId);
      const texture = (p.textureIds ?? []).map(id => textures.get(id));
      const mask = texture.find(t => t?.role === 'mask') ?? texture[0];
      const format = p.tint?.format ?? (p.kind === 'garment' ? 'GarmentTint' : 'PartTint');
      const overlaySlot = (look.overlays ?? []).findIndex(o => o.id === p.designId) > 0 ? 6 : 5;
      const slots = p.slots ?? ({ hair: [4, 4, 4, 4], overlay: [overlaySlot, 6, 2, overlaySlot], headwear: [7, 2, 7, 7],
        prop: [13, 14, 15, 9], footwear: [8, 8, 8, 8] }[p.kind] ?? [10, 4, 11, 3]);
      return { ...p, propIndex, slots, socket: p.socket ?? p.sockets?.[0], twoHanded: p.twoHanded ?? binding?.twoHanded,
        page: p.page ?? mask?.page ?? mask?.id,
        tint: { format, mask: mask?.id, luma: texture.find(t => t?.role === 'luma')?.id, ...p.tint } };
    });
    check(selected.length, 'NPC5_EMPTY_LOOK');
    const tids = [...new Set(selected.flatMap(p => p.textureIds ?? []))];
    for (const id of tids) {
      const t = textures.get(id); check(t, 'NPC5_TEXTURE_NOT_FOUND');
      check(tier >= 2 || !['A', 'B'].includes(t.page ?? t.id), 'NPC5_SMALL_TIER_PAGE');
      check(choice.lod !== 'hero' || tier !== 1 || Math.max(t.width, t.height) <= 512, 'NPC5_HERO_LITE');
    }
    const result = immutable({ look, tier, lod: choice.lod, variant, parts: selected, partIds: [...ids], textureIds: tids,
      key: [look.sex, choice.lod, variant, ...selected.map(p => [p.id, p.propIndex, ...p.slots].join(':'))].join('|'), stateKey }); plans.add(result); return result;
  }
  async function acquire(request, { signal: callerSignal } = {}) {
    check(!disposed, 'NPC5_DISPOSED'); check(plans.has(request), 'NPC5_PLAN_REQUIRED'); aborted(signal); aborted(callerSignal);
    const lim = limits(request.tier), controller = new AbortController();
    const held = []; let released = false, delivered = false;
    const cancel = () => { controller.abort(); if (!delivered) release(); };
    const release = () => {
      if (released) return; released = true; controller.abort();
      signal?.removeEventListener('abort', cancel); callerSignal?.removeEventListener('abort', cancel);
      for (const e of held) if (--e.refs === 0) {
        e.used = ++clock;
        if (!e.value || !e.hero || e.type !== 'texture') free(e);
      }
    };
    signal?.addEventListener('abort', cancel, { once: true }); callerSignal?.addEventListener('abort', cancel, { once: true });
    try {
      const ts = request.textureIds.map(id => textures.get(id));
      const required = { bytes: 0, hero: 0 };
      for (const t of new Map(ts.map(t => [t.allocationId, t])).values()) if (!entries.has('t:' + t.allocationId)) {
        const n = npc5TextureBytes(t); required.bytes += n; if (request.lod === 'hero') required.hero += n;
      }
      evict(required, lim);
      const payload = new Map();
      for (const file of [...request.parts.map(p => p.file), ...ts.map(t => t.file)]) if (file) payload.set(file.path, file);
      const payloadBytes = [...payload.values()].reduce((n, f) => n + f.bytes, 0);
      if (request.lod !== 'hero') {
        check(payloadBytes <= lim.payload, 'NPC5_FIRST_PAYLOAD_BUDGET');
        if (firstPayload === null) firstPayload = { bytes: payloadBytes, files: [...payload.keys()], lod: request.lod, tier: request.tier };
      }
      // Atomic reservations before starting ANY fetch (including geometry).
      for (const t of new Map(ts.map(t => [t.allocationId, t])).values()) {
        const key = 't:' + t.allocationId; let e = entries.get(key);
        if (!e) {
          const n = npc5TextureBytes(t); e = { key, type: 'texture', bytes: n, refs: 0, hero: request.lod === 'hero', accounted: true, controller: new AbortController(), used: ++clock };
          entries.set(key, e); residentBytes += n; if (e.hero) heroBytes += n; peakResidentBytes = Math.max(peakResidentBytes, residentBytes);
          e.start = async () => {
            const b = await readFile(t.file, e.controller.signal);
            const raw = t.bufferView === undefined ? b : readNpc5GLB(b).view(t.bufferView);
            if (t.encodedSha256) check(await npc5Hash(raw) === t.encodedSha256, 'NPC5_KTX_HASH');
            const decoder = t.encoding === 'png' ? decodeNpc5PNG : t.encoding === 'ktx2' ? decodeNpc5KTX2 : null;
            check(decoder, 'NPC5_TEXTURE_ENCODING');
            const result = await decoder(raw, t, { signal: e.controller.signal });
            if (disposed || e.controller.signal.aborted) { result.dispose(); throw abortError(); } return result;
          };
        }
        e.refs++; held.push(e);
      }
      for (const p of request.parts) {
        const key = 'g:' + p.file.sha256; let e = entries.get(key);
        if (!e) {
          e = { key, type: 'geometry', bytes: 0, refs: 0, hero: false, controller: new AbortController(), used: ++clock };
          entries.set(key, e);
          e.start = async () => {
            const b = await readFile(p.file, e.controller.signal), result = await parseGeometry(b);
            const n = geometryBytes(result);
            if (disposed || e.controller.signal.aborted || geometryLiveBytes + n > maxGeometryBytes) { disposeGeometry(result); fail(e.controller.signal.aborted ? 'NPC5_CANCELLED' : 'NPC5_GEOMETRY_BUDGET'); }
            geometryLiveBytes += n; e.actualBytes = n; e.geometryAccounted = true; return result;
          };
        }
        e.refs++; held.push(e);
      }
      for (const e of held) if (!e.promise) {
        e.promise = e.start().then(value => {
          if (e.freed || disposed) {
            if (e.type === 'texture') value.dispose(); else {
              if (e.geometryAccounted) { geometryLiveBytes -= e.actualBytes; e.geometryAccounted = false; } disposeGeometry(value);
            }
            throw abortError();
          }
          e.value = value; return value;
        }); e.promise.catch(() => {});
      }
      let rejectAbort;
      const cancellation = new Promise((_, reject) => { rejectAbort = () => reject(abortError()); controller.signal.addEventListener('abort', rejectAbort, { once: true }); });
      try { await Promise.race([Promise.all(held.map(e => e.promise)), cancellation]); }
      finally { controller.signal.removeEventListener('abort', rejectAbort); }
      aborted(controller.signal); check(!disposed, 'NPC5_DISPOSED');
      const textureMap = new Map(ts.map(t => [t.id, entries.get('t:' + t.allocationId).value]));
      delivered = true;
      return { plan: request, textures: textureMap, descriptors: new Map(ts.map(t => [t.id, t])), parts: request.parts.map(p => ({ descriptor: p, gltf: entries.get('g:' + p.file.sha256).value })), release };
    } catch (e) { release(); throw e; }
  }
  /** Share immutable merged geometry. The actor skeleton is always separate. */
  function shareGeometry(key, build) {
    check(!disposed, 'NPC5_DISPOSED'); let row = merged.get(key);
    if (!row) { const value = build(); row = { value, refs: 0, bytes: value.reduce((n, g) => n + Object.values(g.attributes).reduce((s, a) => s + a.array.byteLength, g.index?.array.byteLength ?? 0) + Object.values(g.morphAttributes).flat().reduce((s, a) => s + a.array.byteLength, 0), 0) };
      if (geometryLiveBytes + row.bytes > maxGeometryBytes) { for (const g of value) g.dispose(); fail('NPC5_GEOMETRY_BUDGET'); }
      geometryLiveBytes += row.bytes; merged.set(key, row);
    }
    row.refs++; let done = false;
    return { value: row.value, release() { if (done) return; done = true; if (--row.refs === 0 && merged.get(key) === row) { merged.delete(key); geometryLiveBytes -= row.bytes; for (const g of row.value) g.dispose(); } } };
  }
  /** Vendor-owned bone/morph textures still consume the same resident ceiling. */
  function reserveAuxTexture(key, bytes, { tier, hero = false, kind = 'auxiliary' } = {}) {
    check(!disposed && integer(bytes), 'NPC5_AUX_DESCRIPTOR'); const lim = limits(tier), id = typeof key === 'symbol' ? key : 'aux:' + key; let e = entries.get(id);
    if (!e) {
      evict({ bytes, hero: hero ? bytes : 0 }, lim);
      e = { key: id, type: 'auxiliary', kind, bytes, hero, refs: 0, value: {}, pending: true, accounted: true, controller: new AbortController(), used: ++clock };
      entries.set(id, e); residentBytes += bytes; if (hero) heroBytes += bytes; peakResidentBytes = Math.max(peakResidentBytes, residentBytes);
    } else check(e.bytes === bytes && e.kind === kind, 'NPC5_AUX_CONFLICT');
    e.refs++; let done = false;
    return { markLive() { e.pending = false; }, release() { if (done) return; done = true; if (--e.refs === 0) free(e); } };
  }
  function info() {
    return { disposed, tier: tierLock ?? null, residentBytes, heroBytes, peakResidentBytes, geometryBytes: geometryLiveBytes,
      pendingBytes: [...entries.values()].filter(e => !e.value || e.pending).reduce((n, e) => n + e.bytes, 0), pendingFileBytes, peakPendingFileBytes,
      auxiliaryTextureBytes: [...entries.values()].filter(e => e.type === 'auxiliary').reduce((n, e) => n + e.bytes, 0),
      rawPayloadBytes, transferPayloadBytes, transferPayloadEstimated, firstPayload, cache: [...entries.values()].map(e => ({ key: String(e.key), refs: e.refs, bytes: e.bytes, pending: !e.value || !!e.pending, hero: e.hero, kind: e.kind ?? e.type })),
      merged: [...merged].map(([key, e]) => ({ key, refs: e.refs, bytes: e.bytes })) };
  }
  function dispose() {
    if (disposed) return; disposed = true;
    for (const e of entries.values()) free(e);
    for (const f of files.values()) f.controller.abort(); files.clear();
    for (const row of merged.values()) for (const g of row.value) g.dispose(); merged.clear(); geometryLiveBytes = 0;
    signal?.removeEventListener('abort', dispose);
  }
  if (signal?.aborted) dispose(); else signal?.addEventListener('abort', dispose, { once: true });
  return Object.freeze({ manifest, resolveLook, plan, acquire, shareGeometry, reserveAuxTexture, info, dispose,
    useRenderer(renderer) { if (!renderer) return; check(!rendererLock || rendererLock === renderer, 'NPC5_ASSETS_RENDERER_FIXED'); rendererLock = renderer; } });
}
