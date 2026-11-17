import fs from 'fs';
import { MeshoptDecoder } from '../../../lib/jsm/libs/meshopt_decoder.module.js';
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export const imageSource = texture => texture.source ?? texture.extensions?.EXT_texture_webp?.source;
export async function loadGLB(file) {
  await MeshoptDecoder.ready;
  const b = fs.readFileSync(file); let off = 12, json, bin;
  while (off < b.length) { const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4); const c = b.subarray(off + 8, off + 8 + len);
    if (type === 0x4E4F534A) json = JSON.parse(c.toString('utf8')); else bin = c; off += 8 + len; }
  const views = json.bufferViews.map(bv => {
    const ext = bv.extensions?.EXT_meshopt_compression;
    if (ext) { const out = new Uint8Array(ext.count * ext.byteStride); const src = new Uint8Array(bin.buffer, bin.byteOffset + (ext.byteOffset || 0), ext.byteLength);
      MeshoptDecoder.decodeGltfBuffer(out, ext.count, ext.byteStride, src, ext.mode, ext.filter); return { data: out, stride: ext.byteStride }; }
    if (bv.buffer === 0 && json.buffers[0].uri === undefined) return { data: new Uint8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength), stride: bv.byteStride };
    return null; });
  function accessor(i) {
    const a = json.accessors[i], v = views[a.bufferView], C = COMP[a.componentType], n = NUM[a.type];
    const es = C.BYTES_PER_ELEMENT, stride = v.stride || n * es, out = new Float32Array(a.count * n);
    const dv = new DataView(v.data.buffer, v.data.byteOffset, v.data.byteLength);
    for (let k = 0; k < a.count; k++) for (let j = 0; j < n; j++) {
      const p = (a.byteOffset || 0) + k * stride + j * es; let x;
      switch (a.componentType) { case 5126: x = dv.getFloat32(p, true); break; case 5125: x = dv.getUint32(p, true); break;
        case 5123: x = dv.getUint16(p, true); if (a.normalized) x /= 65535; break; case 5122: x = dv.getInt16(p, true); if (a.normalized) x = Math.max(x / 32767, -1); break;
        case 5121: x = dv.getUint8(p); if (a.normalized) x /= 255; break; case 5120: x = dv.getInt8(p); if (a.normalized) x = Math.max(x / 127, -1); break; }
      out[k * n + j] = x; }
    return out;
  }
  const image = i => { const bv = json.bufferViews[json.images[i].bufferView]; return Buffer.from(bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength)); };
  return { json, accessor, image };
}
