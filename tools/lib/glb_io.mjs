// Minimal GLB 2.0 I/O. No geometry codec, texture codec or filesystem dependency.
const JSON_CHUNK = 0x4e4f534a, BIN_CHUNK = 0x004e4942;
export const align4 = n => Math.ceil(n / 4) * 4;

export function readGlb(bytes) {
  const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (b.length < 20 || b.readUInt32LE(0) !== 0x46546c67 || b.readUInt32LE(4) !== 2 || b.readUInt32LE(8) !== b.length)
    throw new Error('Invalid GLB 2.0 header/length');
  let json, bin = Buffer.alloc(0), seenBin = false;
  for (let p = 12; p < b.length;) {
    if (p + 8 > b.length) throw new Error('Truncated GLB chunk');
    const length = b.readUInt32LE(p), type = b.readUInt32LE(p + 4); p += 8;
    if (length % 4 || p + length > b.length) throw new Error('Invalid GLB chunk bounds/alignment');
    if (type === JSON_CHUNK) {
      if (json || p !== 20) throw new Error('GLB JSON must be first and unique');
      json = JSON.parse(b.toString('utf8', p, p + length));
    } else if (type === BIN_CHUNK) {
      if (!json || seenBin) throw new Error('Invalid GLB BIN ordering');
      bin = b.subarray(p, p + length); seenBin = true;
    } else throw new Error('Unsupported GLB chunk; refusing to discard it');
    p += length;
  }
  if (!json || (json.buffers?.[0]?.byteLength ?? 0) > bin.length) throw new Error('Missing JSON or truncated BIN');
  return { json, bin: bin.subarray(0, json.buffers?.[0]?.byteLength ?? bin.length) };
}

export function writeGlb({ json, bin }) {
  const j = Buffer.from(JSON.stringify(json)), jp = Buffer.alloc(align4(j.length), 0x20);
  j.copy(jp);
  const bp = Buffer.alloc(align4(bin.length)); Buffer.from(bin).copy(bp);
  const out = Buffer.alloc(12 + 8 + jp.length + 8 + bp.length);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jp.length, 12); out.writeUInt32LE(JSON_CHUNK, 16); jp.copy(out, 20);
  const p = 20 + jp.length; out.writeUInt32LE(bp.length, p); out.writeUInt32LE(BIN_CHUNK, p + 4); bp.copy(out, p + 8);
  return out;
}

export function viewBytes(glb, index) {
  const v = glb.json.bufferViews?.[index];
  if (!v || v.buffer !== 0 || (v.byteOffset ?? 0) + v.byteLength > glb.bin.length) throw new Error(`Invalid local bufferView ${index}`);
  return glb.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
}

export function imageBytes(glb, index) {
  const im = glb.json.images?.[index];
  if (!im || im.uri || im.bufferView == null) throw new Error(`Image ${index} must be embedded`);
  return viewBytes(glb, im.bufferView);
}

// Replacements: Map<image index, {bytes, mimeType}>. Every non-image span,
// including animation and compressed meshopt payloads, is copied verbatim.
export function replaceImages(glb, replacements) {
  const json = structuredClone(glb.json), swaps = [];
  for (const [index, replacement] of replacements) {
    const image = json.images[index];
    if (!image || image.uri || image.bufferView == null) throw new Error(`Image ${index} must be embedded`);
    const vi = image.bufferView, view = json.bufferViews[vi];
    if (view.buffer !== 0 || view.extensions || view.byteStride) throw new Error('Unsupported image bufferView');
    if (json.images.some((im, i) => i !== index && im.bufferView === vi)) throw new Error('Shared image bufferView');
    swaps.push({ vi, start: view.byteOffset ?? 0, end: (view.byteOffset ?? 0) + align4(view.byteLength), bytes: Buffer.from(replacement.bytes) });
    image.mimeType = replacement.mimeType;
  }
  swaps.sort((a, b) => a.start - b.start);
  const chunks = []; let cursor = 0, offset = 0;
  for (const s of swaps) {
    if (s.start < cursor || s.end > align4(glb.bin.length) || s.start % 4) throw new Error('Overlapping/unaligned image ranges');
    chunks.push(glb.bin.subarray(cursor, s.start)); offset += s.start - cursor;
    s.newStart = offset;
    const bytes = Buffer.alloc(align4(s.bytes.length)); s.bytes.copy(bytes); chunks.push(bytes); offset += bytes.length;
    cursor = s.end;
  }
  chunks.push(glb.bin.subarray(cursor));
  const bin = Buffer.concat(chunks);
  function relocated(start, length) {
    let delta = 0;
    for (const s of swaps) {
      if (start < s.end && start + length > s.start) throw new Error('Image range aliases non-image data');
      if (start >= s.end) delta += align4(s.bytes.length) - (s.end - s.start);
    }
    return start + delta;
  }
  for (const [i, v] of json.bufferViews.entries()) {
    const s = swaps.find(s => s.vi === i);
    if (s) { v.byteOffset = s.newStart; v.byteLength = s.bytes.length; }
    else if (v.buffer === 0) v.byteOffset = relocated(v.byteOffset ?? 0, v.byteLength);
    const ext = v.extensions?.EXT_meshopt_compression;
    if (ext?.buffer === 0) ext.byteOffset = relocated(ext.byteOffset ?? 0, ext.byteLength);
  }
  for (const a of json.accessors ?? []) if (swaps.some(s => s.vi === a.bufferView || s.vi === a.sparse?.indices?.bufferView || s.vi === a.sparse?.values?.bufferView))
    throw new Error('Image bufferView used by an accessor');
  json.buffers[0].byteLength = bin.length;
  return { json, bin };
}
