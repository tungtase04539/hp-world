// Injected, bounded NPC5 streaming. Never import the game asset/preload module.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { NPC5_LIMITS, npc5Tier } from './lod.js';
import { NPC5_MATERIALS } from './packed_tint.js';

const fail = code => { throw Error(code); };
const integer = n => Number.isSafeInteger(n) && n >= 0;
const abortError = () => new DOMException('NPC5 cancelled', 'AbortError');
const textureSource = t => t.runtime?.envelope ?? { file: t.file, bufferView: t.bufferView, bufferViewSha256: t.bufferViewSha256 };
const bytesOf = value => value instanceof Uint8Array ? value : new Uint8Array(value);
export async function sha256(bytes) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytesOf(bytes));
  return [...new Uint8Array(digest)].map(v => v.toString(16).padStart(2, '0')).join('');
}
async function verify(bytes, descriptor, label) {
  if (!descriptor || !integer(descriptor.bytes) || descriptor.bytes !== bytes.byteLength) fail(`NPC5_BYTES:${label}`);
  if (!/^[a-f0-9]{64}$/.test(descriptor.sha256 ?? '') || await sha256(bytes) !== descriptor.sha256) fail(`NPC5_HASH:${label}`);
}
function range(bytes, offset, length, label) {
  if (!integer(offset) || !integer(length) || offset + length > bytes.byteLength) fail(`NPC5_RANGE:${label}`);
  return bytes.subarray(offset, offset + length);
}
export function readGlbEnvelope(buffer) {
  const bytes = bytesOf(buffer);
  if (bytes.byteLength < 20) fail('NPC5_GLB_HEADER');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2 || view.getUint32(8, true) !== bytes.length) fail('NPC5_GLB_HEADER');
  let json, bin, at = 12;
  while (at < bytes.length) {
    if (at + 8 > bytes.length) fail('NPC5_GLB_CHUNK');
    const length = view.getUint32(at, true), type = view.getUint32(at + 4, true);
    if (length % 4) fail('NPC5_GLB_ALIGNMENT');
    const data = range(bytes, at + 8, length, 'chunk');
    if (type === 0x4e4f534a) { if (json || at !== 12) fail('NPC5_GLB_JSON'); json = JSON.parse(new TextDecoder().decode(data)); }
    else if (type === 0x004e4942) { if (bin || !json) fail('NPC5_GLB_BIN'); bin = data; }
    else fail('NPC5_GLB_CHUNK_TYPE');
    at += 8 + length;
  }
  if (!json || json.asset?.version !== '2.0' || !bin || json.buffers?.length !== 1 || json.buffers[0].uri || !integer(json.buffers[0].byteLength) || json.buffers[0].byteLength > bin.length || bin.length - json.buffers[0].byteLength > 3) fail('NPC5_GLB_BUFFER');
  if (json.images?.some(i => i.uri) || json.extensionsRequired?.some(e => !['KHR_texture_basisu', 'KHR_materials_unlit'].includes(e))) fail('NPC5_GLB_EXTERNAL_OR_CODEC');
  const bufferView = index => {
    const v = json.bufferViews?.[index];
    if (!v || v.buffer !== 0 || !integer(v.byteLength)) fail('NPC5_GLB_BUFFER_VIEW');
    return range(bin.subarray(0, json.buffers[0].byteLength), v.byteOffset ?? 0, v.byteLength, 'bufferView');
  };
  for (let i = 0; i < (json.bufferViews?.length ?? 0); i++) bufferView(i);
  const componentSize = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const accessor = index => {
    const a = json.accessors?.[index], view = json.bufferViews?.[a?.bufferView], size = componentSize[a?.componentType], width = widths[a?.type];
    if (!a || !view || a.sparse || !size || !width || !integer(a.count) || !integer(a.byteOffset ?? 0)) fail('NPC5_ACCESSOR_LAYOUT');
    const stride = view.byteStride ?? size * width, start = a.byteOffset ?? 0, length = a.count ? (a.count - 1) * stride + size * width : 0;
    if (!integer(stride) || stride < size * width || stride % size || start % size) fail('NPC5_ACCESSOR_STRIDE');
    return { descriptor: a, bytes: range(bufferView(a.bufferView), start, length, 'accessor') };
  };
  for (let i = 0; i < (json.accessors?.length ?? 0); i++) accessor(i);
  for (const mesh of json.meshes ?? []) for (const p of mesh.primitives ?? []) if ((p.mode ?? 4) !== 4 || p.extensions) fail('NPC5_GEOMETRY_CODEC');
  return { json, bin, bufferView, accessor };
}

async function verifyPartSkin(part, envelope) {
  if (!part.skin) return;
  const { json } = envelope, selected = (json.nodes ?? []).filter(n => n.mesh !== undefined && n.skin !== undefined &&
    (!part.runtime?.node || n.name === part.runtime.node) && (part.runtime?.meshIndex === undefined || n.mesh === part.runtime.meshIndex));
  if (!selected.length) fail('NPC5_SKIN_DESCRIPTOR');
  for (const node of selected) {
    const skin = json.skins?.[node.skin];
    if (!skin) fail('NPC5_SKIN_DESCRIPTOR');
    const names = skin.joints.map(i => json.nodes?.[i]?.name), bind = envelope.accessor(skin.inverseBindMatrices);
    if (names.length !== 24 || JSON.stringify(names) !== JSON.stringify(part.skin.jointNames) || bind.descriptor.type !== 'MAT4' || bind.descriptor.componentType !== 5126 || bind.descriptor.count !== 24) fail('NPC5_SKIN_DESCRIPTOR');
    if (await sha256(bind.bytes) !== part.skin.inverseBindSha256) fail('NPC5_SKIN_BIND_HASH');
  }
}

export function textureBytes(t) {
  const sourceChannels = t?.encoding === 'png' ? { r8: 1, rg8: 2, rgb8: 3, rgba8: 4 }[t.format] : t?.format === 'rgba8' ? 4 : null;
  if (!t || !sourceChannels || !integer(t.width) || !integer(t.height) || !t.width || !t.height || t.width > 8192 || t.height > 8192 || (t.layers ?? 1) !== 1 || (t.faces ?? 1) !== 1) fail('NPC5_TEXTURE_LAYOUT');
  const levels = 1 + Math.floor(Math.log2(Math.max(t.width, t.height)));
  if (!Array.isArray(t.mips) || t.mips.length !== levels) fail('NPC5_MIP_CHAIN');
  let total = 0;
  t.mips.forEach((m, i) => {
    const width = Math.max(1, t.width >> i), height = Math.max(1, t.height >> i), count = width * height * 4;
    if (m.width !== width || m.height !== height || m.bytes !== width * height * sourceChannels) fail('NPC5_MIP_BYTES');
    // Browser image textures are uploaded RGBA8 even for a grayscale PNG.
    total += count;
  });
  if (!integer(t.samplerMaxLevel ?? levels - 1) || (t.samplerMaxLevel ?? levels - 1) >= levels) fail('NPC5_SAMPLER_LEVEL');
  return total;
}
async function inflateBounded(bytes, expected, signal) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
  const output = new Uint8Array(expected); let size = 0;
  try {
    for (;;) {
      if (signal?.aborted) throw abortError();
      const { value, done } = await reader.read(); if (done) break;
      if (size + value.length > expected) fail('NPC5_INFLATE_SIZE');
      output.set(value, size); size += value.length;
    }
    if (size !== expected) fail('NPC5_INFLATE_SIZE');
    return output;
  } finally { await reader.cancel().catch(() => {}); reader.releaseLock(); }
}

/** KTX2 RGBA8 UNORM, complete mip chain, none or zlib supercompression (3).
 * Basis, sRGB Vk formats, arrays/cubemaps and external codecs fail closed. */
export async function decodeNpc5Ktx2(buffer, descriptor, { signal, contentSha256 } = {}) {
  const bytes = bytesOf(buffer), total = textureBytes(descriptor);
  const contentHash = contentSha256 ?? descriptor.contentSha256;
  if (!/^[a-f0-9]{64}$/.test(contentHash ?? '') || await sha256(bytes) !== contentHash) fail('NPC5_TEXTURE_CONTENT_HASH');
  if (bytes.length < 80 || [...bytes.subarray(0, 12)].join(',') !== '171,75,84,88,32,50,48,187,13,10,26,10') fail('NPC5_KTX_HEADER');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), u = at => v.getUint32(at, true);
  const levels = u(40), compression = u(44), end = 80 + 24 * levels;
  if (u(12) !== 37 || u(16) !== 1 || u(20) !== descriptor.width || u(24) !== descriptor.height || u(28) !== 0 || u(32) !== 0 || u(36) !== 1 || levels !== descriptor.mips.length || ![0, 3].includes(compression) || bytes.length < end) fail('NPC5_KTX_LAYOUT');
  const dfdAt = u(48), dfdSize = u(52), dfd = range(bytes, dfdAt, dfdSize, 'dfd');
  if (dfdAt < end || dfdSize !== 92) fail('NPC5_KTX_DFD');
  const dv = new DataView(dfd.buffer, dfd.byteOffset, dfd.byteLength);
  if (dv.getUint32(0, true) !== 92 || dv.getUint32(4, true) !== 0 || dv.getUint16(8, true) !== 2 || dv.getUint16(10, true) !== 88 || dfd[12] !== 1 || dfd[13] !== 1 || dfd[14] !== 1 || dfd[15] !== 0 || dfd.slice(16, 20).some(Boolean) || dfd[20] !== 4 || dfd.slice(21, 28).some(Boolean)) fail('NPC5_KTX_DFD');
  for (let i = 0; i < 4; i++) {
    const o = 28 + 16 * i;
    if (dv.getUint16(o, true) !== i * 8 || dfd[o + 2] !== 7 || dfd[o + 3] !== [0, 1, 2, 15][i] || dfd.slice(o + 4, o + 8).some(Boolean) || dv.getUint32(o + 8, true) !== 0 || dv.getUint32(o + 12, true) !== 255) fail('NPC5_KTX_CHANNEL');
  }
  const spans = [[0, end], [dfdAt, dfdAt + dfdSize]];
  const occupy = (start, length) => {
    range(bytes, start, length, 'ktx');
    if (spans.some(([a, b]) => start < b && start + length > a)) fail('NPC5_KTX_OVERLAP');
    spans.push([start, start + length]);
  };
  if (u(60)) occupy(u(56), u(60));
  if (v.getBigUint64(64, true) !== 0n || v.getBigUint64(72, true) !== 0n) fail('NPC5_KTX_GLOBAL_DATA');
  const mips = []; let size = 0;
  for (let i = 0; i < levels; i++) {
    const offset = Number(v.getBigUint64(80 + 24 * i, true)), length = Number(v.getBigUint64(88 + 24 * i, true)), raw = Number(v.getBigUint64(96 + 24 * i, true));
    if (!integer(raw) || raw !== descriptor.mips[i].bytes || !length || (compression === 0 && (length !== raw || offset % 4)) || (compression === 3 && raw < 1)) fail('NPC5_KTX_LEVEL');
    occupy(offset, length);
    const input = range(bytes, offset, length, 'level');
    const data = compression === 3 ? await inflateBounded(input, raw, signal) : input.slice();
    if (signal?.aborted) throw abortError();
    mips.push({ data, width: descriptor.mips[i].width, height: descriptor.mips[i].height }); size += data.length;
  }
  if (size !== total) fail('NPC5_KTX_SIZE');
  const all = new Uint8Array(total); let offset = 0;
  for (const mip of mips) { all.set(mip.data, offset); offset += mip.data.length; }
  if (descriptor.mipContentSha256 && await sha256(all) !== descriptor.mipContentSha256) fail('NPC5_MIP_CONTENT_HASH');
  return mips;
}
function makeTexture(mips, descriptor) {
  const texture = new THREE.DataTexture(mips[0].data, descriptor.width, descriptor.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.mipmaps = mips; texture.generateMipmaps = false; texture.flipY = false;
  texture.colorSpace = THREE.LinearSRGBColorSpace; texture.unpackAlignment = 1;
  texture.minFilter = mips.length > 1 ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter; texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.userData.npc5MaxMip = descriptor.samplerMaxLevel ?? mips.length - 1;
  texture.userData.npc5Bytes = textureBytes(descriptor); texture.needsUpdate = true;
  return texture;
}
function geometrySize(scene) {
  const arrays = new Set();
  scene.traverse(o => {
    if (!o.geometry) return;
    for (const a of [o.geometry.index, ...Object.values(o.geometry.attributes), ...Object.values(o.geometry.morphAttributes).flat()]) if (a) arrays.add(a.isInterleavedBufferAttribute ? a.data.array : a.array);
  });
  return [...arrays].reduce((n, a) => n + a.byteLength, 0);
}
function disposeScene(scene) {
  const geometry = new Set(), materials = new Set(), skeletons = new Set();
  scene?.traverse(o => { if (o.geometry) geometry.add(o.geometry); if (o.material) for (const m of [o.material].flat()) materials.add(m); if (o.skeleton) skeletons.add(o.skeleton); });
  for (const g of geometry) g.dispose(); for (const m of materials) m.dispose(); for (const s of skeletons) s.dispose();
}
async function parseGeometry(envelope) {
  const json = structuredClone(envelope.json);
  // Textures are separately verified from their raw bufferViews. GLTFLoader
  // never sees KHR_texture_basisu and therefore cannot start a worker/download.
  delete json.images; delete json.textures; delete json.samplers; delete json.materials;
  delete json.extensionsRequired; delete json.extensionsUsed;
  for (const mesh of json.meshes ?? []) for (const p of mesh.primitives) { delete p.material; if (p.extensions) fail('NPC5_GEOMETRY_CODEC'); }
  const text = new TextEncoder().encode(JSON.stringify(json)), textSize = (text.length + 3) & ~3, binSize = (envelope.bin.length + 3) & ~3;
  const buffer = new ArrayBuffer(28 + textSize + binSize), out = new Uint8Array(buffer), v = new DataView(buffer);
  v.setUint32(0, 0x46546c67, true); v.setUint32(4, 2, true); v.setUint32(8, buffer.byteLength, true);
  v.setUint32(12, textSize, true); v.setUint32(16, 0x4e4f534a, true); out.fill(32, 20, 20 + textSize); out.set(text, 20);
  v.setUint32(20 + textSize, binSize, true); v.setUint32(24 + textSize, 0x004e4942, true); out.set(envelope.bin, 28 + textSize);
  return new GLTFLoader().parseAsync(buffer, '');
}
function mapRows(rows, name) {
  const map = new Map();
  for (const row of rows ?? []) { if (!row?.id || map.has(row.id)) fail(`NPC5_DUPLICATE:${name}`); map.set(row.id, row); }
  return map;
}
function cancelled(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(abortError()); signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/** manifest is npc5-bundle/1 + documented runtime descriptors; all IO and URL
 * policy are injected. A pool belongs to one tier and can serve many actors. */
export function createNpc5Assets({ manifest, resolveURL, fetch: fetcher, signal, tier = 2, decodeImage, contract, looks: authoredLooks, kit } = {}) {
  if (manifest?.schema !== 'npc5-bundle/1' || typeof resolveURL !== 'function' || typeof fetcher !== 'function') fail('NPC5_ASSETS_OPTIONS');
  npc5Tier(tier);
  const source = contract && structuredClone(contract), authored = structuredClone(authoredLooks?.npcs ?? []), catalogue = kit && structuredClone(kit);
  if (source && source.schema !== 'npc5-source/1') fail('NPC5_SOURCE_CONTRACT');
  const data = structuredClone(manifest), parts = mapRows(data.parts, 'part'), textures = mapRows(data.textures, 'texture'), looks = mapRows(data.looks, 'look');
  const sourceReady = source ? sha256(new TextEncoder().encode(JSON.stringify(source))).then(hash => {
    if (data.sourceContractSha256 !== hash) fail('NPC5_SOURCE_HASH');
  }) : Promise.resolve();
  sourceReady.catch(() => {});
  const files = new Map(), allocations = new Map(), fileDescriptors = new Map(), allocDescriptors = new Map(), leases = new Set();
  let disposed = false, clock = 0, rawPayload = 0, transferPayload = 0, requests = 0, failures = 0, initialBytes = null;
  for (const [row, isTexture] of [...parts.values()].map(row => [row, false]).concat([...textures.values()].map(row => [row, true]))) {
    if (row.representation === 'dropped' || row.integratedInto) continue;
    const f = isTexture ? textureSource(row).file : row.file;
    if (!f?.path || /^(?:[a-z]+:|\/)|(?:^|\/)\.\.(?:\/|$)/i.test(f.path) || !integer(f.bytes) || !/^[a-f0-9]{64}$/.test(f.sha256 ?? '')) fail('NPC5_FILE_DESCRIPTOR');
    const previous = fileDescriptors.get(f.path);
    if (previous && JSON.stringify(previous) !== JSON.stringify(f)) fail('NPC5_FILE_ALIAS');
    fileDescriptors.set(f.path, f);
  }
  for (const t of textures.values()) {
    textureBytes(t); if (!t.allocationId) fail('NPC5_ALLOCATION_ID');
    const previous = allocDescriptors.get(t.allocationId);
    const identity = r => JSON.stringify([r.width, r.height, r.mips, r.contentSha256, textureSource(r), r.encoding, r.page, r.hero, r.samplerMaxLevel]);
    if (previous && identity(previous) !== identity(t)) fail('NPC5_ALLOCATION_ALIAS');
    allocDescriptors.set(t.allocationId, t);
  }
  for (const atlas of data.atlases ?? []) {
    const texture = textures.get(atlas.textureId);
    if (!texture || !integer(atlas.maxMip) || atlas.maxMip >= texture.mips.length || texture.samplerMaxLevel !== atlas.maxMip || !Array.isArray(atlas.tiles)) fail('NPC5_ATLAS_LAYOUT');
    if (new Set(atlas.tiles.map(t => t.id)).size !== atlas.tiles.length) fail('NPC5_ATLAS_TILE');
    for (const tile of atlas.tiles) if (tile.mips?.length !== atlas.maxMip + 1) fail('NPC5_ATLAS_TILE');
    for (let level = 0; level <= atlas.maxMip; level++) {
      const rectangles = [], mip = texture.mips[level];
      for (const tile of atlas.tiles) {
        const r = tile.mips[level];
        if (!r || ![r.x, r.y, r.width, r.height, r.gutter].every(integer) || !r.width || !r.height || !r.gutter) fail('NPC5_ATLAS_TILE');
        const a = { x: r.x - r.gutter, y: r.y - r.gutter, w: r.width + 2 * r.gutter, h: r.height + 2 * r.gutter };
        if (a.x < 0 || a.y < 0 || a.x + a.w > mip.width || a.y + a.h > mip.height) fail('NPC5_ATLAS_BOUNDS');
        if (rectangles.some(b => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y)) fail('NPC5_ATLAS_OVERLAP');
        rectangles.push(a);
      }
    }
  }
  function totals() {
    let residentBytes = 0, pendingBytes = 0, heroBytes = 0, heroIdleBytes = 0;
    for (const a of allocations.values()) {
      // Bone textures and Three's generated morph textures are resident too.
      if (a.state === 'pending') pendingBytes += a.bytes; else residentBytes += a.bytes;
      if (a.hero) { heroBytes += a.bytes; if (!a.refs) heroIdleBytes += a.bytes; }
    }
    return { residentBytes, pendingBytes, heroBytes, heroIdleBytes, chargedBytes: residentBytes + pendingBytes + (disposed ? 0 : Math.max(0, NPC5_LIMITS.heroLru[tier] - heroBytes)) };
  }
  function dropFile(f) {
    if (files.get(f.path) !== f) return;
    files.delete(f.path); f.controller.abort(); disposeScene(f.gltf?.scene); f.gltf = null; f.bytes = null; f.envelope = null;
  }
  function releaseFile(f) { if (--f.refs === 0) dropFile(f); }
  function acquireFile(path) {
    let f = files.get(path);
    if (f) { f.refs++; return f; }
    const descriptor = fileDescriptors.get(path); if (!descriptor) fail('NPC5_FILE_MISSING');
    f = { path, refs: 1, descriptor, controller: new AbortController(), state: 'pending', bytes: null, gltf: null };
    files.set(path, f); requests++;
    f.promise = (async () => {
      const url = resolveURL(path, { tier, variant: tier <= 1 ? 'lite' : 'full' });
      const response = await fetcher(url, { signal: f.controller.signal });
      if (f.controller.signal.aborted) { await response?.body?.cancel?.(); throw abortError(); }
      if (!response?.ok) { await response?.body?.cancel?.(); fail(`NPC5_HTTP:${response?.status ?? 0}:${path}`); }
      const headerLength = response.headers?.get?.('content-length');
      if (headerLength != null && Number(headerLength) > descriptor.bytes) { await response.body?.cancel?.(); fail('NPC5_TRANSFER_SIZE'); }
      let bytes;
      if (response.body?.getReader) {
        const reader = response.body.getReader(); bytes = new Uint8Array(descriptor.bytes); let offset = 0;
        const onAbort = () => { void reader.cancel().catch(() => {}); };
        f.controller.signal.addEventListener('abort', onAbort, { once: true });
        try {
          for (;;) { const { value, done } = await reader.read(); if (f.controller.signal.aborted) throw abortError(); if (done) break; if (offset + value.length > bytes.length) fail('NPC5_TRANSFER_SIZE'); bytes.set(value, offset); offset += value.length; transferPayload += value.length; }
          if (offset !== bytes.length) fail('NPC5_TRANSFER_SIZE');
        } finally { f.controller.signal.removeEventListener('abort', onAbort); await reader.cancel().catch(() => {}); reader.releaseLock(); }
      } else { bytes = bytesOf(await response.arrayBuffer()); transferPayload += bytes.length; }
      if (f.controller.signal.aborted) throw abortError();
      await verify(bytes, descriptor, path);
      if (f.controller.signal.aborted) throw abortError();
      f.bytes = bytes; f.envelope = readGlbEnvelope(bytes); f.state = 'ready'; rawPayload += bytes.length; return f;
    })();
    f.promise.catch(() => {}); return f;
  }
  function dropAllocation(a) {
    if (allocations.get(a.id) !== a) return;
    allocations.delete(a.id); a.controller.abort(); if (a.texture && typeof a.texture.dispose === 'function') { a.texture.dispose(); a.texture.image?.close?.(); } a.texture = null;
    if (a.file) { releaseFile(a.file); a.file = null; }
  }
  function evictIdle() {
    // Only unreferenced completed Hero data is eligible for LRU retention.
    for (const a of [...allocations.values()].filter(a => !a.refs).sort((a, b) => a.used - b.used)) dropAllocation(a);
  }
  function acquireTexture(t, hero) {
    let a = allocations.get(t.allocationId);
    if (a) { a.refs++; a.used = ++clock; return a; }
    a = { id: t.allocationId, descriptor: t, bytes: textureBytes(t), refs: 1, hero, used: ++clock, state: 'pending', controller: new AbortController(), texture: null };
    allocations.set(a.id, a); a.file = acquireFile(textureSource(t).file.path);
    a.promise = (async () => {
      const f = await a.file.promise;
      const source = textureSource(t), blob = f.envelope.bufferView(source.bufferView);
      if (t.runtime?.envelope) await verify(blob, t.file, t.id);
      if (source.bufferViewSha256 && await sha256(blob) !== source.bufferViewSha256) fail('NPC5_BUFFER_VIEW_HASH');
      let texture;
      if (t.encoding === 'ktx2' || t.encoding === 'ktx2-zlib') texture = makeTexture(await decodeNpc5Ktx2(blob, t, { signal: a.controller.signal }), t);
      else if (t.encoding === 'png' && hero) {
        if (!/^[a-f0-9]{64}$/.test(t.contentSha256 ?? '') || await sha256(blob) !== t.contentSha256) fail('NPC5_TEXTURE_CONTENT_HASH');
        if (blob.length < 33 || [...blob.slice(0, 8)].join(',') !== '137,80,78,71,13,10,26,10') fail('NPC5_PNG_HEADER');
        const v = new DataView(blob.buffer, blob.byteOffset, blob.byteLength);
        if (v.getUint32(16) !== t.width || v.getUint32(20) !== t.height || blob[24] !== 8 || ({0: 'r8', 2: 'rgb8', 4: 'rg8', 6: 'rgba8'})[blob[25]] !== t.format || blob[28] !== 0 || t.mipGeneration !== 'complete-gpu-chain') fail('NPC5_PNG_LAYOUT');
        const decode = decodeImage ?? (async b => globalThis.createImageBitmap(new Blob([b], { type: 'image/png' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }));
        const bitmap = await decode(blob);
        if (bitmap.width !== t.width || bitmap.height !== t.height) { bitmap.close?.(); fail('NPC5_IMAGE_LAYOUT'); }
        texture = new THREE.Texture(bitmap); texture.flipY = false; texture.colorSpace = THREE.LinearSRGBColorSpace;
        texture.userData.npc5MaxMip = t.samplerMaxLevel ?? t.mips.length - 1; texture.userData.npc5Bytes = a.bytes; texture.needsUpdate = true;
      } else fail('NPC5_TEXTURE_ENCODING');
      if (a.controller.signal.aborted || disposed) { texture.dispose(); texture.image?.close?.(); throw abortError(); }
      a.texture = texture; a.state = 'ready'; return texture;
    })(); a.promise.catch(() => {}); return a;
  }
  function resolveLook(input) {
    const id = typeof input === 'string' ? input : input?.id;
    const row = looks.get(id) ?? [...looks.values()].find(l => l.d4Id === id);
    if (!row) fail(`NPC5_LOOK:${id}`);
    const d4 = authored.find(a => a.id === row.d4Id) ?? {};
    const palette = source?.palette?.looks?.find(p => p.row === d4.n);
    const face = catalogue?.faces?.find(f => f.id === d4.face);
    const hair = catalogue?.hair?.find(h => h.id === d4.hair);
    return structuredClone({ ...d4, ...row, paletteHex: row.paletteHex ?? palette?.hex,
      runtime: { faceMorphs: face?.morphs, hairHelmet: hair?.helmet, recognition: source?.recognition?.find(r => r.row === d4.n), ...row.runtime } });
  }
  function plan(input, lod, stateKey = 'WORK') {
    if (!['hero', 'l0', 'l1', 'proxy'].includes(lod)) fail('NPC5_LOD');
    const look = resolveLook(input), state = look.states.find(s => s.key === stateKey);
    if (!state) fail(`NPC5_STATE:${stateKey}`);
    const variant = tier <= 1 ? 'lite' : 'full';
    if (tier <= 1 && lod === 'l0' || tier === 0 && lod === 'hero') fail('NPC5_TIER_STREAM');
    const ids = state.parts?.[variant]?.[lod];
    if (!Array.isArray(ids) || !ids.length) fail(`NPC5_STREAM:${look.id}:${variant}:${lod}`);
    if (new Set(ids).size !== ids.length) fail('NPC5_DUPLICATE_PART');
    const rows = ids.map(id => {
      const part = parts.get(id) ?? fail(`NPC5_PART:${id}`);
      const prop = catalogue?.props?.find(p => p.id === part.designId);
      const binding = source?.propBindings?.find(p => p.id === part.designId);
      return prop ? { ...part, runtime: { fixedHex: prop.slots13to15, twoHanded: binding?.twoHanded,
        ...(NPC5_MATERIALS[prop.material] ? { material: prop.material } : {}), ...part.runtime } } : part;
    });
    for (const p of rows) if (p.variant !== variant || p.lod !== lod) fail('NPC5_PART_VARIANT');
    for (const p of rows) if (p.integratedInto && !ids.includes(p.integratedInto)) fail('NPC5_INTEGRATED_CARRIER');
    const live = rows.filter(p => p.representation !== 'dropped' && !p.integratedInto);
    const signature = look.runtime?.recognition?.silhouette?.designId;
    if (signature && !live.some(p => p.designId === signature || p.runtime?.signatureIds?.includes(signature))) fail(`NPC5_SIGNATURE:${signature}`);
    const textureIds = [...new Set(live.flatMap(p => p.textureIds ?? []))];
    const textureRows = textureIds.map(id => textures.get(id) ?? fail(`NPC5_TEXTURE:${id}`));
    for (const t of textureRows) {
      const page = t.page ?? t.runtime?.page ?? data.atlases?.find(a => a.textureId === t.id)?.id;
      if (tier <= 1 && ['A', 'B'].includes(page)) fail('NPC5_TIER_PAGE');
      if (tier === 1 && lod === 'hero' && (t.variant !== 'lite' || t.width > 512 || t.height > 512)) fail('NPC5_HERO_LITE');
      if (!!t.hero !== (lod === 'hero')) fail('NPC5_TEXTURE_STREAM');
    }
    const fileSet = new Set([...live.filter(p => p.file).map(p => p.file.path), ...textureRows.map(t => textureSource(t).file.path)]);
    const payloadBytes = [...fileSet].reduce((n, path) => n + fileDescriptors.get(path).bytes, 0);
    if (lod !== 'hero' && payloadBytes > NPC5_LIMITS.payload[tier]) fail('NPC5_PAYLOAD_BUDGET');
    return { look, state, lod, variant, parts: rows, textures: textureRows, textureIds, payloadBytes };
  }
  function acquire(request, { callerSignal, signal: requestSignal } = {}) {
    const ownerSignal = callerSignal ?? requestSignal;
    if (disposed || signal?.aborted || ownerSignal?.aborted) return Promise.reject(abortError());
    let selected;
    try { selected = plan(request.look, request.lod, request.state); } catch (e) { return Promise.reject(e); }
    const descriptors = [...new Map(selected.textures.map(t => [t.allocationId, t])).values()];
    const addedBytes = () => descriptors.filter(t => !allocations.has(t.allocationId)).reduce((n, t) => n + textureBytes(t), 0);
    const fits = () => { const n = addedBytes(), t = totals(), hero = selected.lod === 'hero'; return t.heroBytes + (hero ? n : 0) <= NPC5_LIMITS.heroLru[tier] && t.residentBytes + t.pendingBytes + n + Math.max(0, NPC5_LIMITS.heroLru[tier] - t.heroBytes - (hero ? n : 0)) <= NPC5_LIMITS.resident[tier]; };
    if (!fits()) evictIdle();
    if (!fits()) return Promise.reject(Error('NPC5_RESIDENT_BUDGET'));
    const heldTextures = [], heldFiles = []; let released = false, succeeded = false;
    const local = new AbortController();
    const release = () => {
      if (released) return; released = true; local.abort(); leases.delete(release);
      ownerSignal?.removeEventListener('abort', release);
      for (const a of heldTextures) { a.refs--; a.used = ++clock; if (!a.refs && (!succeeded || !a.hero || a.state !== 'ready' || disposed)) dropAllocation(a); }
      for (const f of heldFiles) releaseFile(f);
    };
    leases.add(release); ownerSignal?.addEventListener('abort', release, { once: true });
    try {
      for (const t of descriptors) heldTextures.push(acquireTexture(t, selected.lod === 'hero'));
      for (const path of new Set(selected.parts.filter(p => p.file && p.representation !== 'dropped' && !p.integratedInto).map(p => p.file.path))) heldFiles.push(acquireFile(path));
    } catch (e) { release(); return Promise.reject(e); }
    const work = (async () => {
      await sourceReady;
      await Promise.all([...heldTextures.map(a => a.promise), ...heldFiles.map(f => f.promise)]);
      for (const part of selected.parts) if (part.file && !part.integratedInto && part.representation !== 'dropped') {
        await verifyPartSkin(part, heldFiles.find(f => f.path === part.file.path).envelope);
      }
      const gltfs = new Map();
      for (const f of heldFiles) {
        f.parsePromise ??= parseGeometry(f.envelope).then(gltf => {
          if (f.controller.signal.aborted) { disposeScene(gltf.scene); throw abortError(); }
          f.gltf = gltf; f.geometryBytes = geometrySize(gltf.scene); return gltf;
        });
        gltfs.set(f.path, await f.parsePromise);
      }
      if (released || disposed) throw abortError();
      succeeded = true; if (initialBytes === null && selected.lod !== 'hero') initialBytes = selected.payloadBytes;
      const textureMap = new Map(selected.textures.map(t => [t.id, allocations.get(t.allocationId).texture]));
      return { ...selected, gltfs, textureMap, release };
    })();
    return cancelled(work, local.signal).catch(error => { failures++; release(); throw error; });
  }
  function dispose() { if (disposed) return; disposed = true; signal?.removeEventListener('abort', dispose); for (const release of [...leases]) release(); for (const a of [...allocations.values()]) dropAllocation(a); for (const f of [...files.values()]) dropFile(f); }
  signal?.addEventListener('abort', dispose, { once: true }); if (signal?.aborted) dispose();
  return {
    tier, get manifest() { return structuredClone(data); }, resolveLook, plan, acquire, trim: evictIdle, dispose,
    reserveRuntime(id, bytes) {
      if (disposed || !integer(bytes) || allocations.has(id)) fail('NPC5_RUNTIME_RESERVATION');
      if (totals().chargedBytes + bytes > NPC5_LIMITS.resident[tier]) evictIdle();
      if (totals().chargedBytes + bytes > NPC5_LIMITS.resident[tier]) fail('NPC5_RESIDENT_BUDGET');
      const a = { id, bytes, refs: 1, state: 'ready', hero: false, texture: false, controller: new AbortController(), used: ++clock };
      allocations.set(id, a); let released = false;
      return () => { if (released) return; released = true; dropAllocation(a); };
    },
    info: () => ({ tier, disposed, ...totals(), residentLimit: NPC5_LIMITS.resident[tier], heroLimit: NPC5_LIMITS.heroLru[tier],
      requests, failures, rawPayload, transferPayload, initialBytes,
      geometryBytes: [...files.values()].reduce((n, f) => n + (f.geometryBytes ?? 0), 0),
      rawBufferBytes: [...files.values()].reduce((n, f) => n + (f.bytes?.length ?? 0), 0),
      pendingFileBytes: [...files.values()].filter(f => f.state === 'pending').reduce((n, f) => n + f.descriptor.bytes, 0),
      allocations: [...allocations.values()].map(a => ({ id: a.id, bytes: a.bytes, refs: a.refs, state: a.state, hero: a.hero, texture: a.texture !== false })),
      resourceBytes: [...allocations.values()].filter(a => a.texture === false).reduce((n, a) => n + a.bytes, 0),
      files: [...files.values()].map(f => ({ path: f.path, refs: f.refs, bytes: f.descriptor.bytes, state: f.state })),
    }),
  };
}
