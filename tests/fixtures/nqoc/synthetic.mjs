// Original synthetic fixture; all bitmap and geometry bytes are made in memory.
import { deflateSync } from 'node:zlib';
import { skinnedBox } from '../a2g/skinned_box.mjs';
import { JOINTS } from '../../../tools/npcm/feasibility/glb.mjs';
const crc = bytes => {
  let c = 0xffffffff;
  for (const byte of bytes) { c ^= byte; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ ((c & 1) ? 0xedb88320 : 0); }
  return (c ^ 0xffffffff) >>> 0;
};
export function solidPng(size) {
  const chunk = (name, bytes) => {
    const b = Buffer.alloc(bytes.length + 12); b.writeUInt32BE(bytes.length); b.write(name, 4); bytes.copy(b, 8);
    b.writeUInt32BE(crc(b.subarray(4, 8 + bytes.length)), 8 + bytes.length); return b;
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(size); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  const rows = Buffer.alloc(size * (size * 4 + 1), 255);
  for (let y = 0; y < size; y++) rows[y * (size * 4 + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]);
}
export function bundleModel(size = 2048) {
  const b = skinnedBox(), g = b.json, chunks = [b.bin]; let length = b.bin.length;
  const append = bytes => { const id = g.bufferViews.length; g.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length }); const padded = Buffer.alloc(Math.ceil(bytes.length / 4) * 4); bytes.copy(padded); chunks.push(padded); length += padded.length; return id; };
  g.nodes = [{ name: 'Body', mesh: 0, skin: 0 }, ...JOINTS.map((name, i) => ({ name, ...(i === 0 ? { children: JOINTS.slice(1).map((_, j) => j + 2) } : {}) }))];
  const ja=g.accessors[g.meshes[0].primitives[0].attributes.JOINTS_0],jv=g.bufferViews[ja.bufferView];
  for(let i=0;i<ja.count;i++)b.bin.writeUInt16LE(JOINTS.indexOf('Head'),jv.byteOffset+i*8+2);
  g.skins[0].joints = JOINTS.map((_, i) => i + 1); g.skins[0].skeleton = 1;
  const ibm = Buffer.alloc(24 * 64);
  for (let i = 0; i < 24; i++) for (let k = 0; k < 4; k++) ibm.writeFloatLE(1, i * 64 + k * 20);
  g.accessors[g.skins[0].inverseBindMatrices] = { bufferView: append(ibm), type: 'MAT4', componentType: 5126, count: 24 };
  g.animations = ['Idle','Walk','Run','Wave','Phone','SitDown','Sit','Stand'].map(name => ({ ...structuredClone(g.animations[0]), name }));
  g.images = [0, 1, 2].map(i => ({ name: ['base','normal','MR'][i], bufferView: append(solidPng(size)), mimeType: 'image/png' }));
  g.textures = [0, 1, 2].map(source => ({ source, sampler: 0 }));
  g.materials[0].pbrMetallicRoughness.metallicRoughnessTexture = { index: 2 }; g.materials[0].normalTexture = { index: 1 };
  g.buffers[0].byteLength = length;
  return { json: g, bin: Buffer.concat(chunks) };
}
