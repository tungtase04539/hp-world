// Giải nén GLB meshopt → positions (float, đã áp transform node), uv, indices (+ ảnh texture) ra thư mục.
// node glbdump.mjs <glb> <outdir>
import fs from 'fs';
import path from 'path';
import { MeshoptDecoder } from '../../lib/jsm/libs/meshopt_decoder.module.js';

const [, , src, out] = process.argv;
fs.mkdirSync(out, { recursive: true });
const b = fs.readFileSync(src);
const jl = b.readUInt32LE(12);
const j = JSON.parse(b.slice(20, 20 + jl).toString());
const binStart = 20 + jl + 8;
const bin = b.slice(binStart, binStart + b.readUInt32LE(20 + jl));
await MeshoptDecoder.ready;

function bv(i) {
  const v = j.bufferViews[i];
  const ext = v.extensions && v.extensions.EXT_meshopt_compression;
  if (ext) {
    const srcb = bin.subarray((ext.byteOffset || 0), (ext.byteOffset || 0) + ext.byteLength);
    const target = new Uint8Array(ext.count * ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(target, ext.count, ext.byteStride, srcb, ext.mode, ext.filter);
    return { data: target, stride: ext.byteStride };
  }
  return { data: new Uint8Array(bin.buffer, bin.byteOffset + (v.byteOffset || 0), v.byteLength), stride: v.byteStride };
}
const CT = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
function acc(i) {
  const a = j.accessors[i];
  const { data, stride } = bv(a.bufferView);
  const [T, sz] = CT[a.componentType];
  const nc = NC[a.type];
  const st = stride || sz * nc;
  const outA = new Float32Array(a.count * nc);
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const off = a.byteOffset || 0;
  for (let k = 0; k < a.count; k++) {
    for (let c = 0; c < nc; c++) {
      const p = off + k * st + c * sz;
      let v;
      switch (a.componentType) {
        case 5120: v = dv.getInt8(p); if (a.normalized) v = Math.max(v / 127, -1); break;
        case 5121: v = dv.getUint8(p); if (a.normalized) v /= 255; break;
        case 5122: v = dv.getInt16(p, true); if (a.normalized) v = Math.max(v / 32767, -1); break;
        case 5123: v = dv.getUint16(p, true); if (a.normalized) v /= 65535; break;
        case 5125: v = dv.getUint32(p, true); break;
        case 5126: v = dv.getFloat32(p, true); break;
      }
      outA[k * nc + c] = v;
    }
  }
  return outA;
}
const prim = j.meshes[0].primitives[0];
const node = j.nodes[0];
const s = node.scale || [1, 1, 1], t = node.translation || [0, 0, 0];
const P = acc(prim.attributes.POSITION);
for (let k = 0; k < P.length; k += 3) for (let c = 0; c < 3; c++) P[k + c] = P[k + c] * s[c] + t[c];
const N = acc(prim.attributes.NORMAL);
const UV = acc(prim.attributes.TEXCOORD_0);
const I = acc(prim.indices);
fs.writeFileSync(path.join(out, 'pos.f32'), Buffer.from(P.buffer));
fs.writeFileSync(path.join(out, 'nrm.f32'), Buffer.from(N.buffer));
fs.writeFileSync(path.join(out, 'uv.f32'), Buffer.from(UV.buffer));
fs.writeFileSync(path.join(out, 'idx.u32'), Buffer.from(new Uint32Array(I).buffer));
j.images.forEach((im, k) => {
  const { data } = bv(im.bufferView);
  fs.writeFileSync(path.join(out, `img${k}.${im.mimeType.split('/')[1]}`), Buffer.from(data));
});
console.log('verts', P.length / 3, 'tris', I.length / 3, 'textures', JSON.stringify(j.textures), 'mat', JSON.stringify(j.materials[0]));
