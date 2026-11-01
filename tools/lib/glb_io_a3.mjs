// A3: replace embedded images without decoding or rewriting geometry/animation.
import assert from 'node:assert/strict';

const align4 = n => Math.ceil(n / 4) * 4;

export function readGLB(bytes) {
  const data = Buffer.from(bytes);
  assert.ok(data.length >= 28, 'Truncated GLB');
  assert.equal(data.readUInt32LE(0), 0x46546c67, 'GLB magic');
  assert.equal(data.readUInt32LE(4), 2, 'GLB version');
  assert.equal(data.readUInt32LE(8), data.length, 'GLB length');
  const size = data.readUInt32LE(12), end = 20 + size;
  assert.equal(size % 4, 0, 'JSON alignment');
  assert.equal(data.readUInt32LE(16), 0x4e4f534a, 'JSON chunk');
  assert.ok(end + 8 <= data.length, 'Missing BIN');
  assert.equal(data.readUInt32LE(end + 4), 0x004e4942, 'BIN chunk');
  const binSize = data.readUInt32LE(end);
  assert.equal(end + 8 + binSize, data.length, 'Unexpected GLB chunks');
  const json = JSON.parse(data.subarray(20, end).toString('utf8'));
  assert.equal(json.buffers?.length, 1, 'A3 requires one embedded buffer');
  assert.ok(!json.buffers[0].uri, 'External buffer unsupported');
  assert.ok(json.buffers[0].byteLength <= binSize && binSize - json.buffers[0].byteLength < 4, 'BIN length');
  const bin = data.subarray(end + 8, end + 8 + json.buffers[0].byteLength);
  for (const view of json.bufferViews ?? []) {
    assert.equal(view.buffer, 0, 'External bufferView');
    assert.ok(Number.isInteger(view.byteLength) && view.byteLength > 0, 'bufferView length');
    assert.ok((view.byteOffset ?? 0) >= 0 && (view.byteOffset ?? 0) + view.byteLength <= bin.length, 'bufferView bounds');
  }
  return { json, bin };
}

export function writeGLB(json, bin) {
  const encoded = Buffer.from(JSON.stringify(json));
  const jsonSize = align4(encoded.length), binSize = align4(bin.length);
  const out = Buffer.alloc(28 + jsonSize + binSize);
  out.writeUInt32LE(0x46546c67, 0); out.writeUInt32LE(2, 4); out.writeUInt32LE(out.length, 8);
  out.writeUInt32LE(jsonSize, 12); out.writeUInt32LE(0x4e4f534a, 16);
  out.fill(0x20, 20, 20 + jsonSize); encoded.copy(out, 20);
  out.writeUInt32LE(binSize, 20 + jsonSize); out.writeUInt32LE(0x004e4942, 24 + jsonSize);
  bin.copy(out, 28 + jsonSize);
  return out;
}

export function viewBytes(glb, index) {
  const view = glb.json.bufferViews[index], start = view.byteOffset ?? 0;
  return glb.bin.subarray(start, start + view.byteLength);
}

export function imageBytes(glb, index) {
  const image = glb.json.images[index];
  assert.ok(image && Number.isInteger(image.bufferView) && !image.uri, 'Embedded image required');
  return viewBytes(glb, image.bufferView);
}

// Splice only image ranges. This also preserves bytes not referenced by a view.
// EXT_meshopt_compression offsets are relocated; its encoded bytes stay intact.
export function replaceImages(glb, replacements) {
  const json = structuredClone(glb.json), ranges = [], seen = new Set();
  for (const [index, replacement] of replacements) {
    const im = json.images[index];
    assert.ok(im && Number.isInteger(im.bufferView) && !im.uri, 'Embedded image required');
    assert.ok(!seen.has(im.bufferView), 'Images must not share a replacement view');
    seen.add(im.bufferView);
    const view = json.bufferViews[im.bufferView], start = view.byteOffset ?? 0;
    assert.equal(start % 4, 0, 'Image alignment');
    assert.ok(!view.extensions, 'Encoded image bufferView unsupported');
    const data = Buffer.from(replacement.data);
    assert.ok(data.length, 'Empty image');
    ranges.push({ start, end: start + view.byteLength, data, index, view: im.bufferView });
    im.mimeType = replacement.mimeType;
  }
  ranges.sort((a, b) => a.start - b.start);
  const chunks = []; let cursor = 0, shift = 0;
  for (const r of ranges) {
    assert.ok(r.start >= cursor, 'Overlapping image ranges');
    chunks.push(glb.bin.subarray(cursor, r.start), r.data);
    // Preserve the original following padding; the inserted delta is 4-aligned.
    const padding = (r.end - r.start - r.data.length) % 4;
    const pad = (padding + 4) % 4;
    chunks.push(Buffer.alloc(pad));
    r.newStart = r.start + shift;
    r.delta = r.data.length + pad - (r.end - r.start);
    shift += r.delta; cursor = r.end;
  }
  chunks.push(glb.bin.subarray(cursor));
  const translate = (start, length) => {
    for (const r of ranges) assert.ok(start + length <= r.start || start >= r.end, 'Non-image data overlaps a replaced image');
    return start + ranges.filter(r => r.end <= start).reduce((sum, r) => sum + r.delta, 0);
  };
  for (let i = 0; i < json.bufferViews.length; i++) {
    const view = json.bufferViews[i], r = ranges.find(r => r.view === i);
    if (r) { view.byteOffset = r.newStart; view.byteLength = r.data.length; }
    else view.byteOffset = translate(view.byteOffset ?? 0, view.byteLength);
    const compressed = view.extensions?.EXT_meshopt_compression;
    if (compressed) {
      assert.equal(compressed.buffer, 0, 'External meshopt buffer unsupported');
      compressed.byteOffset = translate(compressed.byteOffset ?? 0, compressed.byteLength);
    }
  }
  const bin = Buffer.concat(chunks);
  json.buffers[0].byteLength = bin.length;
  return writeGLB(json, bin);
}
