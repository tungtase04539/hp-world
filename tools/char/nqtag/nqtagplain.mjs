// NQTAGPLAIN: lossless, image-only edit of the two pinned, shipped P2 files.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readGlb, imageBytes} from '../../lib/glb_io.mjs';
import {getSharp} from '../../npc4_lite_rebuild.mjs';
import {texelAnatomy} from '../nqo/anatomy.mjs';
import {poseDecalAnatomy, projectNameTag} from '../nqo/decal_geometry.mjs';

export const ASSET_PARENT = '9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e';
export const SOURCE_HASHES = Object.freeze({
  'assets/n2/nq_hs_female.glb': '15d0c407efc803b43ef76003329eb279545100a702232a1d6b1bf77664d7a935',
  'assets_lite/n2/nq_hs_female.glb': '8af766c0d6c1da7fd0c825c7efe4d450f368c3d1367fc6ee7b5a4f8f2d871698',
});
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const count = mask => mask.reduce((sum, v) => sum + Number(!!v), 0);
const rgbDistance = (rgba, i, rgb) => Math.max(...rgb.map((v, k) => Math.abs(rgba[i * 4 + k] - v)));

export async function albedo(bytes) {
  const glb = readGlb(bytes), g = glb.json;
  const material = g.materials[g.meshes[0].primitives[0].material];
  const index = g.textures[material.pbrMetallicRoughness.baseColorTexture.index].source;
  assert.equal(g.images[index].mimeType, 'image/png', 'shipped albedo must remain lossless PNG');
  const raw = await getSharp()(imageBytes(glb, index)).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  return {glb, index, rgba: raw.data, width: raw.info.width, height: raw.info.height};
}

// Same eight-connected, row-order nearest-island ownership as dilateIslands.
// All occupied charts seed the flood; a patch never paints another chart.
export function patchGutters(island, core, width, height, radius = 8) {
  assert.equal(island.length, width * height);
  assert.equal(core.length, island.length);
  const distance = new Uint16Array(island.length).fill(65535);
  const queue = new Int32Array(island.length), mask = Uint8Array.from(core);
  let head = 0, tail = 0;
  for (let i = 0; i < island.length; i++) if (island[i]) { distance[i] = 0; queue[tail++] = i; }
  while (head < tail) {
    const i = queue[head++], d = distance[i];
    if (d >= radius) continue;
    const x = i % width, y = Math.floor(i / width);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((!dx && !dy) || x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) continue;
      const n = i + dy * width + dx;
      if (distance[n] !== 65535) continue;
      distance[n] = d + 1; queue[tail++] = n; mask[n] = mask[i];
    }
  }
  return mask;
}

export async function locatePatch(bytes) {
  const source = await albedo(bytes), {glb, rgba, width, height} = source;
  const a = texelAnatomy(glb, width, height);
  // The source builder chooses the left navy region in this bind-space band.
  // Labels belonged to pre-export inputs. Recover the exact shipped rectangle
  // from its flat navy border, then use the original posed projection itself.
  const posed = await poseDecalAnatomy(glb, a, {centre: [.085, a.heightM * .71, .08]});
  const roi = i => a.island[i] && a.x[i] > .01 && a.x[i] < .20 &&
    a.y[i] > .64 * a.heightM && a.y[i] < .80 * a.heightM && a.z[i] > .025 && a.chest[i] > .4;
  const navySeeds = [];
  for (let i = 0; i < a.island.length; i++) if (roi(i) && rgbDistance(rgba, i, [31, 42, 85]) === 0) navySeeds.push(i);
  assert(navySeeds.length >= 100, 'missing shipped flat navy tag border');
  const range = key => {
    let lo = Infinity, hi = -Infinity;
    for (const i of navySeeds) { lo = Math.min(lo, posed.anatomy[key][i]); hi = Math.max(hi, posed.anatomy[key][i]); }
    return [lo, hi];
  };
  let xr = range('x'), yr = range('y');
  const approximate = [(xr[0] + xr[1]) / 2, (yr[0] + yr[1]) / 2];
  const eligible = i => a.island[i] && a.chest[i] > .3 && a.skin[i] < .1 && a.z[i] > .02 && a.nz[i] > .1;
  navySeeds.length = 0;
  for (let i = 0; i < a.island.length; i++) if (eligible(i) &&
    Math.abs(posed.anatomy.x[i] - approximate[0]) < .070 && Math.abs(posed.anatomy.y[i] - approximate[1]) < .055 &&
    rgbDistance(rgba, i, [31, 42, 85]) === 0) navySeeds.push(i);
  xr = range('x'); yr = range('y');
  const centreIntervals = {x: [xr[1] - .060, xr[0] + .060], y: [yr[1] - .045, yr[0] + .045]};
  assert(centreIntervals.x[0] <= centreIntervals.x[1] && centreIntervals.y[0] <= centreIntervals.y[1], 'navy seeds exceed original projection');
  const artworkColour = i => {
    const f = (rgba[i * 4] - 31) / 213;
    return f >= 0 && f <= 1 && Math.abs(rgba[i * 4 + 1] - (42 + f * 203)) <= 2 &&
      Math.abs(rgba[i * 4 + 2] - (85 + f * 157)) <= 2;
  };
  const forbidden = [];
  for (let i = 0; i < a.island.length; i++) if (eligible(i) && !artworkColour(i) &&
    posed.anatomy.x[i] >= centreIntervals.x[0] - .060 && posed.anatomy.x[i] <= centreIntervals.x[1] + .060 &&
    posed.anatomy.y[i] >= centreIntervals.y[0] - .045 && posed.anatomy.y[i] <= centreIntervals.y[1] + .045) forbidden.push(i);
  // A finite interval of centres has exactly the same sampled UV footprint.
  // Partition at neighbouring cloth texels; choose the widest valid cell.
  const cells = (key, half) => {
    const [lo, hi] = centreIntervals[key], cuts = [lo, hi];
    for (const i of forbidden) for (const v of [posed.anatomy[key][i] - half, posed.anatomy[key][i] + half])
      if (v > lo && v < hi) cuts.push(v);
    const sorted = [...new Set(cuts)].sort((x, y) => x - y);
    return sorted.slice(1).map((v, i) => ({mid: (v + sorted[i]) / 2, width: v - sorted[i]}));
  };
  const choices = cells('x', .060).flatMap(x => cells('y', .045).map(y => ({x, y})))
    .sort((a, b) => b.x.width * b.y.width - a.x.width * a.y.width);
  const choice = choices.find(c => forbidden.every(i => Math.abs(posed.anatomy.x[i] - c.x.mid) > .060 ||
    Math.abs(posed.anatomy.y[i] - c.y.mid) > .045));
  assert(choice, 'cannot reconstruct original projected rectangle without painting neighbouring cloth');
  const centre = [choice.x.mid, choice.y.mid, 0];
  const projection = projectNameTag(posed.anatomy, {rgba: Buffer.from([31, 42, 85, 255]), width: 1, height: 1},
    {centre, widthM: .120, heightM: .090});
  const core = projection.footprint;
  assert(navySeeds.every(i => core[i]), 'projection omits shipped navy tag texels');
  const border = new Uint8Array(core.length), hist = [0, 1, 2].map(() => new Uint32Array(256));
  for (let i = 0; i < core.length; i++) if (core[i]) {
    const u = Math.abs(posed.anatomy.x[i] - centre[0]) / .120;
    const v = Math.abs(posed.anatomy.y[i] - centre[1]) / .090;
    if ((u > .44 || v > .44) && rgbDistance(rgba, i, [31, 42, 85]) === 0) {
      border[i] = 1; for (let k = 0; k < 3; k++) hist[k][rgba[i * 4 + k]]++;
    }
  }
  const borderPixels = count(border);
  assert(borderPixels >= 30, 'not enough unlettered border samples');
  const navy = hist.map(h => { let n = 0; for (let v = 0; v < 256; v++) { n += h[v]; if (n >= (borderPixels + 1) / 2) return v; } });
  const mask = patchGutters(a.island, core, width, height, 8);
  const lettering = Uint8Array.from(core, (v, i) => Number(v && rgbDistance(rgba, i, navy) > 0));
  // Cross-check all projected texels against the original white-on-navy art.
  // This shipped projection is flat; no invented smoothing or shade exception.
  for (let i = 0; i < lettering.length; i++) if (lettering[i]) {
    assert(artworkColour(i), 'unexpected cloth colour in reconstructed tag: ' + i);
  }
  let bindMinX = Infinity, bindMaxX = -Infinity, bindSumX = 0, leftPixels = 0;
  for (let i = 0; i < core.length; i++) if (core[i]) {
    bindMinX = Math.min(bindMinX, a.x[i]); bindMaxX = Math.max(bindMaxX, a.x[i]); bindSumX += a.x[i];
    if (a.x[i] > a.bones.Spine01[0]) leftPixels++;
  }
  const metadata = {width, height, centre, centreIntervals, physicalM: [.120, .090], navy, borderPixels,
    corePixels: count(core), gutterPixels: count(mask) - count(core), dilationPx: 8,
    letteringPixels: count(lettering), coreSha256: sha256(core), maskSha256: sha256(mask),
    borderSha256: sha256(border), letteringSha256: sha256(lettering),
    projection: 'poseDecalAnatomy Idle@0 + projectNameTag, 0.120 x 0.090 m',
    sourceBorder: 'flat shipped navy texels, outer 12% of the projected rectangle; component median',
    sourceShading: 'flat original decal; all antialiased lettering coverage is removed',
    leftArmBindX: a.bones.LeftArm[0], rightArmBindX: a.bones.RightArm[0],
    placement: {bindMinX, bindMaxX, bindMeanX: bindSumX / count(core), torsoMidlineX: a.bones.Spine01[0],
      fractionOnWearersLeft: leftPixels / count(core), relocated: false}};
  return {...source, core, mask, border, lettering, metadata, anatomy:a, posed:posed.anatomy};
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const b of bytes) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0); }
  return (crc ^ 0xffffffff) >>> 0;
}

// A valid private ancillary PNG chunk preserves the original image allocation.
// JSON, byte offsets, all other bufferViews and every outside BIN byte stay exact.
export function fitPng(png, length) {
  const spare = length - png.length;
  if (!spare) return png;
  assert(spare >= 12, 'replacement PNG does not fit original bufferView');
  assert.equal(png.toString('ascii', png.length - 8, png.length - 4), 'IEND');
  const pad = Buffer.alloc(spare); pad.writeUInt32BE(spare - 12, 0); pad.write('npAd', 4, 4, 'ascii');
  pad.writeUInt32BE(crc32(pad.subarray(4, -4)), pad.length - 4);
  return Buffer.concat([png.subarray(0, -12), pad, png.subarray(-12)]);
}

export function replaceAlbedoExact(bytes, png) {
  const glb = readGlb(bytes), g = glb.json;
  const material = g.materials[g.meshes[0].primitives[0].material];
  const index = g.textures[material.pbrMetallicRoughness.baseColorTexture.index].source;
  const v = g.bufferViews[g.images[index].bufferView];
  const start = 20 + bytes.readUInt32LE(12) + 8 + (v.byteOffset ?? 0), out = Buffer.from(bytes);
  fitPng(png, v.byteLength).copy(out, start);
  return out;
}

export async function makePlain(bytes, patch) {
  patch ??= await locatePatch(bytes);
  const rgba = Buffer.from(patch.rgba), navy = patch.metadata.navy;
  for (let i = 0; i < patch.core.length; i++) if (patch.lettering[i] || (patch.mask[i] && !patch.core[i]))
    for (let k = 0; k < 3; k++) rgba[i * 4 + k] = navy[k];
  const png = await getSharp()(rgba, {raw: {width: patch.width, height: patch.height, channels: 4}})
    .png({compressionLevel: 6, adaptiveFiltering: false, palette: false}).toBuffer();
  return replaceAlbedoExact(bytes, png);
}

export async function auditPlain(before, candidate, patch) {
  patch ??= await locatePatch(before);
  const after = await albedo(candidate), g = patch.glb.json, v = g.bufferViews[g.images[patch.index].bufferView];
  assert.equal(candidate.length, before.length, 'GLB allocation changed');
  const start = 20 + before.readUInt32LE(12) + 8 + (v.byteOffset ?? 0), end = start + v.byteLength;
  assert(before.subarray(0, start).equals(candidate.subarray(0, start)) && before.subarray(end).equals(candidate.subarray(end)),
    'non-albedo GLB bytes changed');
  assert.deepEqual(after.glb.json, g, 'GLB JSON key changed');
  assert.equal(after.width, patch.width); assert.equal(after.height, patch.height);
  const originalPng = imageBytes(patch.glb, patch.index), afterPng = imageBytes(after.glb, after.index);
  assert(originalPng.subarray(0, 33).equals(afterPng.subarray(0, 33)), 'PNG IHDR/bit depth/colour type changed');
  const idatHeader = bytes => {
    for (let i = 8; i < bytes.length; i += 12 + bytes.readUInt32BE(i))
      if (bytes.toString('ascii', i + 4, i + 8) === 'IDAT') return bytes.subarray(i + 8, i + 10).toString('hex');
    throw Error('missing PNG IDAT');
  };
  const zlibHeader = idatHeader(originalPng);
  assert.equal(idatHeader(afterPng), zlibHeader, 'PNG zlib compression class changed');
  const diff = new Uint8Array(patch.mask.length);
  let changedPixels = 0, outsideMask = 0, remainingLettering = 0, changedAlpha = 0, changedBorder = 0;
  let maxPatchRgbDelta = 0, paddingDeviations = 0;
  for (let i = 0; i < diff.length; i++) {
    if ([0, 1, 2, 3].some(k => patch.rgba[i * 4 + k] !== after.rgba[i * 4 + k])) {
      diff[i] = 1; changedPixels++; if (!patch.mask[i]) outsideMask++;
      if (patch.border[i]) changedBorder++;
    }
    if (patch.rgba[i * 4 + 3] !== after.rgba[i * 4 + 3]) changedAlpha++;
    if (patch.mask[i]) {
      const delta = rgbDistance(after.rgba, i, patch.metadata.navy);
      maxPatchRgbDelta = Math.max(maxPatchRgbDelta, delta);
      if (delta > 6) {if (patch.core[i]) remainingLettering++; else paddingDeviations++;}
    }
  }
  assert.equal(outsideMask, 0, 'pixel diff extends outside patch mask');
  assert.equal(changedAlpha, 0, 'alpha changed');
  assert.equal(changedBorder, 0, 'unlettered border changed');
  assert.equal(remainingLettering, 0, 'lettering remains in candidate GLB');
  assert.equal(paddingDeviations, 0, '8 px patch gutter is not navy');
  const views = g.bufferViews.map((view, i) => {
    if (i === g.images[patch.index].bufferView) return {index: i, role: 'only changed albedo'};
    const compressed = view.extensions?.EXT_meshopt_compression;
    const span = compressed ?? view;
    const original = patch.glb.bin.subarray(span.byteOffset ?? 0, (span.byteOffset ?? 0) + span.byteLength);
    const current = after.glb.bin.subarray(span.byteOffset ?? 0, (span.byteOffset ?? 0) + span.byteLength);
    assert(original.equals(current), 'bufferView changed: ' + i);
    return {index: i, bytes: span.byteLength, sha256: sha256(original), identical: true};
  });
  return {diff, report: {changedPixels, outsideMask, remainingLettering, changedAlpha, changedBorder, maxPatchRgbDelta, paddingDeviations,
    jsonBytesIdentical: true, jsonKeysIdentical: Object.keys(g), allOtherBinBytesIdentical: true,
    extensionsUsed: g.extensionsUsed, extensionsRequired: g.extensionsRequired, bufferViews: views,
    compression: {albedo: 'lossless PNG RGBA8', ihdrBytesIdentical: true, zlibHeader,
      exactImageAllocation: v.byteLength, padding: 'valid private ancillary npAd chunk; all GLB offsets unchanged'},
    beforeSha256: sha256(before), afterSha256: sha256(candidate), ...patch.metadata}};
}
