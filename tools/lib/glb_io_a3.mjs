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

// N1's uncompressed, interleaved/normalised attributes. Never rewrites them.
export function readAccessor(glb, index) {
  const a = glb.json.accessors[index], v = glb.json.bufferViews[a.bufferView];
  assert.ok(!a.sparse && !v.extensions?.EXT_meshopt_compression, 'UV bake requires plain N1 attributes');
  const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
  const [bytes, read, max] = { 5126: [4, 'readFloatLE', 1], 5123: [2, 'readUInt16LE', 65535],
    5121: [1, 'readUInt8', 255], 5125: [4, 'readUInt32LE', 4294967295] }[a.componentType];
  return Array.from({ length: a.count }, (_, i) => Array.from({ length: n }, (_, c) =>
    glb.bin[read]((v.byteOffset ?? 0) + (a.byteOffset ?? 0) + i * (v.byteStride ?? n * bytes) + c * bytes) / (a.normalized ? max : 1)));
}

// Pixel-centre coverage of EVERY triangle whose mean Foot/Toe weight > .5.
// This is independent of the design alpha: a hole in that alpha cannot hide a heel.
export function footUV(glb, width, height, { bake = false } = {}) {
  const p = glb.json.meshes[0].primitives[0], uv = readAccessor(glb, p.attributes.TEXCOORD_0);
  const jo = readAccessor(glb, p.attributes.JOINTS_0), we = readAccessor(glb, p.attributes.WEIGHTS_0);
  const indices = readAccessor(glb, p.indices).flat();
  const feet = new Set(glb.json.skins[0].joints.flatMap((id, i) => /Foot|Toe/.test(glb.json.nodes[id].name) ? [i] : []));
  const weights = jo.map((j, i) => j.reduce((s, k, c) => s + (feet.has(k) ? we[i][c] : 0), 0));
  const covered = new Uint8Array(width * height), other = new Uint8Array(width * height);
  const position = bake ? new Float32Array(width * height * 3) : null;
  const normal = bake ? new Float32Array(width * height * 3) : null;
  const gradient = bake ? new Float32Array(width * height * 6) : null;
  const surface = bake ? new Uint8Array(width * height) : null;
  const positions = bake ? readAccessor(glb, p.attributes.POSITION) : null;
  const normals = bake ? readAccessor(glb, p.attributes.NORMAL) : null;
  const vertices = new Set();
  for (let i = 0; i < indices.length; i += 3) {
    const ids = indices.slice(i, i + 3), foot = ids.reduce((s, k) => s + weights[k], 0) / 3 > .5;
    const [[ax, ay], [bx, by], [cx, cy]] = ids.map(k => [uv[k][0] * width, uv[k][1] * height]);
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < 1e-9) continue;
    const target = foot ? covered : other;
    if (foot) ids.forEach(k => vertices.add(k));
    // Collars can cross Foot/Leg weight .5. Bake their neighbouring triangles
    // too, without silently expanding the independent Foot/Toe test coverage.
    const nearFoot = bake && ids.some(k => positions[k][1] < .19);
    const dx = [(by - cy) / den, (cy - ay) / den], dy = [(cx - bx) / den, (ax - cx) / den];
    const grad = nearFoot ? [dx, dy].flatMap(d => [0, 1, 2].map(c => d[0] * (positions[ids[0]][c] - positions[ids[2]][c]) + d[1] * (positions[ids[1]][c] - positions[ids[2]][c]))) : null;
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)));
    const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const a = ((by - cy) * (x + .5 - cx) + (cx - bx) * (y + .5 - cy)) / den;
      const b = ((cy - ay) * (x + .5 - cx) + (ax - cx) * (y + .5 - cy)) / den;
      if (a < -.001 || b < -.001 || 1 - a - b < -.001) continue;
      const at = y * width + x; target[at] = 1;
      if (nearFoot) {
        surface[at] = 1;
        for (let c = 0; c < 3; c++) {
          position[at * 3 + c] = a * positions[ids[0]][c] + b * positions[ids[1]][c] + (1 - a - b) * positions[ids[2]][c];
          normal[at * 3 + c] = a * normals[ids[0]][c] + b * normals[ids[1]][c] + (1 - a - b) * normals[ids[2]][c];
        }
        gradient.set(grad, at * 6);
      }
    }
  }
  return { covered, other, surface, position, normal, gradient, vertices: bake ? [...vertices].map(k => positions[k]) : undefined };
}

export function rgbLab(rgb) {
  const [r, g, b] = rgb.map(c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const [x, y, z] = [(.4124564*r+.3575761*g+.1804375*b)/.95047, .2126729*r+.7151522*g+.072175*b, (.0193339*r+.119192*g+.9503041*b)/1.08883]
    .map(t => t > 216/24389 ? Math.cbrt(t) : t*841/108 + 4/29);
  return [116*y-16, 500*(x-y), 200*(y-z)];
}

// Recorded audit screenshot samples (238,67), (260,54), (248,31), CIE76/D65.
export const oldStripeLab = [[15,16,26], [98,54,50], [143,46,38]].map(rgbLab);
export function stripeDistance(rgb) {
  const p = rgbLab(rgb);
  return Math.min(...oldStripeLab.map(q => Math.hypot(...p.map((v, c) => v - q[c]))));
}
export function stripeEvidence(rgb, covered, patch = null) {
  let texels = 0, residual = 0, outsidePatch = 0, minDelta = Infinity;
  for (let i = 0; i < covered.length; i++) if (covered[i]) {
    texels++;
    const d = stripeDistance([...rgb.subarray(i * 3, i * 3 + 3)]);
    minDelta = Math.min(minDelta, d);
    if (d < 10) { residual++; if (patch && !patch[i * 4 + 3]) outsidePatch++; }
  }
  return { texels, residual, outsidePatch, minDelta };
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
