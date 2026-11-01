// Small, deliberately strict GLB 2 reader/writer for the A8 static-mesh pipeline.
// Uses the repository's decoder; no encoder, downloaded package or vendored code.
import fs from 'node:fs/promises';
import { MeshoptDecoder } from '../../lib/jsm/libs/meshopt_decoder.module.js';

const components = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const types = { 5120: [1, 'getInt8', 127], 5121: [1, 'getUint8', 255], 5122: [2, 'getInt16', 32767],
  5123: [2, 'getUint16', 65535], 5125: [4, 'getUint32', 4294967295], 5126: [4, 'getFloat32', 1] };

export async function readGLB(input) {
  const bytes = typeof input === 'string' || input instanceof URL ? await fs.readFile(input) : Buffer.from(input);
  if (bytes.length < 28 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) throw Error('Invalid GLB header/length');
  let json, bin;
  for (let p = 12; p < bytes.length;) {
    const n = bytes.readUInt32LE(p), type = bytes.readUInt32LE(p + 4); p += 8;
    if (n % 4 || p + n > bytes.length) throw Error('Invalid GLB chunk');
    if (type === 0x4e4f534a) json = JSON.parse(bytes.subarray(p, p + n).toString());
    if (type === 0x004e4942) bin = bytes.subarray(p, p + n);
    p += n;
  }
  if (!json || !bin) throw Error('GLB needs JSON and BIN');
  await MeshoptDecoder.ready;
  const views = json.bufferViews.map((v) => {
    const ext = v.extensions?.EXT_meshopt_compression;
    if (ext) {
      if (ext.buffer !== 0 || ext.byteOffset + ext.byteLength > bin.length) throw Error('Invalid compressed view');
      const out = new Uint8Array(ext.count * ext.byteStride);
      MeshoptDecoder.decodeGltfBuffer(out, ext.count, ext.byteStride, bin.subarray(ext.byteOffset, ext.byteOffset + ext.byteLength), ext.mode, ext.filter);
      return out;
    }
    if (v.buffer !== 0 || (v.byteOffset || 0) + v.byteLength > bin.length) throw Error('External/out-of-range buffer');
    return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
  });
  const accessor = (id) => {
    const a = json.accessors[id];
    if (!a || a.sparse || !types[a.componentType] || !components[a.type]) throw Error('Unsupported accessor');
    const [size, method, scale] = types[a.componentType], width = components[a.type], v = views[a.bufferView];
    const stride = json.bufferViews[a.bufferView].byteStride || size * width, offset = a.byteOffset || 0;
    if (offset + (a.count - 1) * stride + size * width > v.byteLength) throw Error('Accessor outside view');
    const dv = new DataView(v.buffer, v.byteOffset, v.byteLength), out = new Float64Array(a.count * width);
    for (let i = 0; i < a.count; i++) for (let c = 0; c < width; c++) {
      let x = dv[method](offset + i * stride + c * size, true);
      if (a.normalized) x = Math.max(-1, x / scale);
      out[i * width + c] = x;
    }
    return out;
  };
  const meshes = json.meshes.map((m) => m.primitives.map((p) => {
    if ((p.mode ?? 4) !== 4 || p.targets || p.attributes.JOINTS_0 != null) throw Error('A8 supports static triangles only');
    if (Object.keys(p.attributes).some(k => !['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(k))) throw Error('Unsupported vertex attribute; refusing to discard it');
    return { position: accessor(p.attributes.POSITION), normal: p.attributes.NORMAL == null ? null : accessor(p.attributes.NORMAL),
      uv: p.attributes.TEXCOORD_0 == null ? null : accessor(p.attributes.TEXCOORD_0),
      indices: p.indices == null ? Uint32Array.from({ length: json.accessors[p.attributes.POSITION].count }, (_, i) => i) : Uint32Array.from(accessor(p.indices)), material: p.material };
  }));
  return { json, bytes, meshes, images: json.images.map((im) => ({ mimeType: im.mimeType, bytes: Buffer.from(views[im.bufferView]) })) };
}

export function bounds(position) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) { const c = i % 3; min[c] = Math.min(min[c], position[i]); max[c] = Math.max(max[c], position[i]); }
  return { min, max };
}

export function writeGLB(source, meshes, images) {
  const j = structuredClone(source.json);
  if (j.skins?.length || j.animations?.length) throw Error('Refusing to discard a skeleton or animation');
  j.asset.generator = 'Hai Phong A8 deterministic QEM / lechan_lod.mjs';
  j.accessors = []; j.bufferViews = []; j.buffers = []; const chunks = []; let length = 0;
  const addView = (data, target) => {
    const pad = (4 - length % 4) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); length += pad; }
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const id = j.bufferViews.length; j.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, ...(target ? { target } : {}) });
    chunks.push(bytes); length += bytes.length; return id;
  };
  const addAccessor = (data, type, isIndex = false) => {
    const a = { bufferView: addView(data, isIndex ? 34963 : 34962), componentType: isIndex ? (data instanceof Uint16Array ? 5123 : 5125) : 5126,
      count: data.length / components[type], type };
    if (type === 'VEC3' && !isIndex) Object.assign(a, bounds(data));
    j.accessors.push(a); return j.accessors.length - 1;
  };
  j.meshes.forEach((m, mi) => m.primitives.forEach((p, pi) => {
    const data = meshes[mi][pi], Index = data.position.length / 3 <= 65535 ? Uint16Array : Uint32Array;
    p.attributes = { POSITION: addAccessor(Float32Array.from(data.position), 'VEC3') };
    if (data.normal) p.attributes.NORMAL = addAccessor(Float32Array.from(data.normal), 'VEC3');
    if (data.uv) p.attributes.TEXCOORD_0 = addAccessor(Float32Array.from(data.uv), 'VEC2');
    p.indices = addAccessor(Index.from(data.indices), 'SCALAR', true); p.mode = 4; delete p.extensions;
  }));
  j.images = images.map((im) => ({ bufferView: addView(im.bytes), mimeType: im.mimeType }));
  for (const key of ['extensionsUsed', 'extensionsRequired']) {
    j[key] = (j[key] || []).filter((x) => !['EXT_meshopt_compression', 'KHR_mesh_quantization'].includes(x));
    if (!j[key].length) delete j[key];
  }
  j.buffers = [{ byteLength: length }];
  let json = Buffer.from(JSON.stringify(j)); json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const bin = Buffer.concat([...chunks, Buffer.alloc((4 - length % 4) % 4)]), header = Buffer.alloc(20), bh = Buffer.alloc(8);
  header.writeUInt32LE(0x46546c67, 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(28 + json.length + bin.length, 8);
  header.writeUInt32LE(json.length, 12); header.writeUInt32LE(0x4e4f534a, 16); bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([header, json, bh, bin]);
}
