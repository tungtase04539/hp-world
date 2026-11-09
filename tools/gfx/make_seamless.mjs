// Offline source repair. No runtime imports, encoder changes or gate overrides.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readImage, gaussian, toLinear, toSRGB, sharp } from './texproc.mjs';
import { rgbLab, deltaE2000 } from '../qa/gfx/diet_compare.mjs';
import { groutGridMetrics } from './grout_grid.mjs';

const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
const wrap = (x, n) => ((x % n) + n) % n;
const digest = b => createHash('sha256').update(b).digest('hex');
export const PUBLICATION_SEAM_MAX = 0.0001278568003835704;
// A per-ingestion recipe, recorded in provenance; tex_rules.json stays unchanged.
// The ordinary 1.5 repair trigger leaves seams reopened by de-lighting unrepaired.
// Already feathered sources need no tangent patches (which can reopen the other axis).
export function ingestRulesForSeamless(rules, { stone = false, mipFilter = 0, seamFeather = rules.processing.seamFeather } = {}) {
  const result = structuredClone(rules);
  result.processing.patchOctaves = 0;
  result.processing.seamRejectRatio = Math.min(rules.processing.seamRejectRatio, PUBLICATION_SEAM_MAX);
  result.processing.seamFeather = seamFeather;
  if (stone) {
    result.encoder.etc1s.compression = 5;
    result.encoder.mipFilter = mipFilter;
  }
  return result;
}
// Use the pipeline's periodic linear-light Gaussian, mixed with the untouched
// detail. This is an explicit source antialiasing option, measured by the same
// appearance audit as every other operation (never an unreported quality waiver).
export function prefilterLinear(image, { sigma, mix, mode = 'rgb' } = {}) {
  validate(image);
  if (!Number.isFinite(sigma) || sigma < .5 || !Number.isFinite(mix) || mix < 0 || mix > 1 || !['rgb', 'luma'].includes(mode)) throw Error('Invalid prefilter sigma/mix/mode');
  const { w, h } = image, data = new Uint8Array(image.data);
  if (mode === 'luma') {
    const lum = Float32Array.from({ length: w * h }, (_, p) => .2126 * toLinear(image.data[p * 4] / 255) + .7152 * toLinear(image.data[p * 4 + 1] / 255) + .0722 * toLinear(image.data[p * 4 + 2] / 255)), low = gaussian(lum, w, h, sigma, true);
    for (let p = 0; p < w * h; p++) {
      const gain = lum[p] > 1e-7 ? (lum[p] * (1 - mix) + low[p] * mix) / lum[p] : 1;
      for (let c = 0; c < 3; c++) data[p * 4 + c] = Math.round(clamp(toSRGB(toLinear(image.data[p * 4 + c] / 255) * gain)) * 255);
    }
    return { ...image, data };
  }
  for (let c = 0; c < 3; c++) {
    const channel = Float32Array.from({ length: w * h }, (_, i) => toLinear(image.data[i * 4 + c] / 255)), low = gaussian(channel, w, h, sigma, true);
    for (let p = 0; p < w * h; p++) data[p * 4 + c] = Math.round(clamp(toSRGB(channel[p] * (1 - mix) + low[p] * mix)) * 255);
  }
  return { ...image, data };
}
function validate(image) {
  if (!Number.isInteger(image.w) || !Number.isInteger(image.h) || image.w < 2 || image.h < 2 || image.data.length !== image.w * image.h * 4) throw Error('Expected an RGBA image of at least 2x2');
}
export function halfOffset(image, dx = Math.floor(image.w / 2), dy = Math.floor(image.h / 2)) {
  validate(image);
  if (!Number.isInteger(dx) || !Number.isInteger(dy)) throw Error('Offsets must be integers');
  const { w, h } = image, data = new Uint8Array(image.data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, j = (wrap(y + dy, h) * w + wrap(x + dx, w)) * 4;
    data.set(image.data.subarray(j, j + 4), i);
  }
  return { ...image, data };
}
function bilinear(image, x, y, c) {
  const { w, h, data } = image, xx = Math.floor(x), yy = Math.floor(y), fx = x - xx, fy = y - yy;
  const sample = (a, b) => c === 3 ? data[(wrap(b, h) * w + wrap(a, w)) * 4 + c] / 255 : toLinear(data[(wrap(b, h) * w + wrap(a, w)) * 4 + c] / 255);
  return (sample(xx, yy) * (1 - fx) + sample(xx + 1, yy) * fx) * (1 - fy) + (sample(xx, yy + 1) * (1 - fx) + sample(xx + 1, yy + 1) * fx) * fy;
}
// RGB autocorrelation keeps alternating tile colours in the detected period.
export function estimatePeriod(image, axis, { min = 8, max = Math.floor((axis === 0 ? image.w : image.h) / 2) } = {}) {
  validate(image);
  if (axis !== 0 && axis !== 1) throw Error('Invalid period axis');
  const n = axis === 0 ? image.w : image.h, lines = axis === 0 ? image.h : image.w, profile = new Float64Array(n * 3);
  for (let p = 0; p < n; p++) for (let l = 0; l < lines; l += Math.max(1, Math.floor(lines / 128))) for (let c = 0; c < 3; c++) profile[p * 3 + c] += image.data[((axis === 0 ? l * image.w + p : p * image.w + l)) * 4 + c];
  min = Math.ceil(min); max = Math.min(Math.floor(max), Math.floor(n / 2));
  if (min < 2 || max <= min) throw Error('Invalid period search interval');
  const score = lag => {
    let sum = 0;
    for (let i = 0; i < n - lag; i++) for (let c = 0; c < 3; c++) sum += (profile[i * 3 + c] - profile[(i + lag) * 3 + c]) ** 2;
    return sum / (n - lag);
  };
  let best = min, error = Infinity;
  for (let lag = min; lag <= max; lag++) { const e = score(lag); if (e < error) { error = e; best = lag; } }
  const left = score(best - 1), right = score(best + 1), curvature = left + right - 2 * error;
  const period = best + (curvature > 0 ? clamp((left - right) / (2 * curvature), -.5, .5) : 0);
  const repeats = Math.max(1, Math.round(n / period));
  return { measured: period, repeats, snapped: n / repeats, error };
}
export function snapPattern(image, periods) {
  validate(image);
  const data = new Uint8Array(image.data.length), scale = periods.map((p, axis) => p.measured / p.snapped);
  for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) {
    const sx = (x + .5 - image.w / 2) * scale[0] + image.w / 2 - .5, sy = (y + .5 - image.h / 2) * scale[1] + image.h / 2 - .5;
    for (let c = 0; c < 4; c++) data[(y * image.w + x) * 4 + c] = Math.round(clamp(c === 3 ? bilinear(image, sx, sy, c) : toSRGB(bilinear(image, sx, sy, c))) * 255);
  }
  return { ...image, data };
}
// Stone has three slab pitches, slightly above the old n/3 search ceiling.
// Keep the cement motif search unchanged; snap stone before any quilting.
export function snapGroutPattern(image) {
  const periods = [0, 1].map(axis => estimatePeriod(image, axis, { min: Math.floor((axis ? image.h : image.w) / 8), max: Math.floor((axis ? image.h : image.w) * .45) }));
  return { image: snapPattern(image, periods), periods };
}
// Align a dark vertical channel at its V wrap, with all warping confined to the band.
export function alignChannel(image, band, { min = .5, max = .8 } = {}) {
  validate(image);
  const locate = y => {
    let best = -1, value = Infinity;
    for (let x = Math.ceil(image.w * min); x < image.w * max; x++) {
      let v = 0;
      for (let dy = 0; dy < 12; dy++) for (let dx = -3; dx <= 3; dx++) for (let c = 0; c < 3; c++) v += image.data[(wrap(y + dy, image.h) * image.w + wrap(x + dx, image.w)) * 4 + c];
      if (v < value) { value = v; best = x; }
    }
    return best;
  };
  const top = locate(0), bottom = locate(image.h - 12), target = (top + bottom) / 2, data = new Uint8Array(image.data);
  for (let y = 0; y < image.h; y++) {
    const d = Math.min(y, image.h - 1 - y); if (d >= band) continue;
    const shift = ((y < image.h / 2 ? top : bottom) - target) * .5 * (1 + Math.cos(Math.PI * d / band));
    for (let x = 0; x < image.w; x++) for (let c = 0; c < 4; c++) data[(y * image.w + x) * 4 + c] = Math.round(clamp(c === 3 ? bilinear(image, x + shift, y, c) : toSRGB(bilinear(image, x + shift, y, c))) * 255);
  }
  return { image: { ...image, data }, top, bottom, target };
}
export function featherSeams(image, { band = 128, gain = 1 } = {}) {
  validate(image);
  if (!Number.isInteger(band) || band < 1 || band > Math.floor(Math.min(image.w, image.h) / 4)) throw Error('Band must be between 1 and one quarter of the image');
  if (!Number.isFinite(gain) || gain <= 0) throw Error('Gain must be positive');
  const shifted = halfOffset(image), { w, h } = image, rgb = new Float32Array(w * h * 3);
  for (let p = 0; p < w * h; p++) for (let c = 0; c < 3; c++) rgb[p * 3 + c] = toLinear(shifted.data[p * 4 + c] / 255) * gain;
  for (let axis = 0; axis < 2; axis++) {
    const n = axis === 0 ? w : h, lines = axis === 0 ? h : w, mid = n - Math.floor(n / 2);
    for (let d = 0; d < band; d++) for (let l = 0; l < lines; l++) {
      const a = axis === 0 ? l * w + mid - 1 - d : (mid - 1 - d) * w + l, b = axis === 0 ? l * w + mid + d : (mid + d) * w + l, blend = .5 * (1 + Math.cos(Math.PI * d / band));
      for (let c = 0; c < 3; c++) { const av = rgb[a * 3 + c], bv = rgb[b * 3 + c], mean = (av + bv) / 2; rgb[a * 3 + c] = av + (mean - av) * blend; rgb[b * 3 + c] = bv + (mean - bv) * blend; }
    }
  }
  const data = new Uint8Array(shifted.data);
  for (let p = 0; p < w * h; p++) for (let c = 0; c < 3; c++) data[p * 4 + c] = Math.round(clamp(toSRGB(rgb[p * 3 + c])) * 255);
  return halfOffset({ ...image, data }, -Math.floor(w / 2), -Math.floor(h / 2));
}
// Minimum-error boundary through an overlap. Each step advances one scanline
// and moves at most one pixel sideways; ties always choose the lower index.
export function minimumErrorCut(cost, width, height) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || cost.length !== width * height || cost.some(v => !Number.isFinite(v) || v < 0)) throw Error('Invalid cut costs');
  const parent = new Int8Array(cost.length);
  let previous = Float64Array.from(cost.subarray ? cost.subarray(0, width) : cost.slice(0, width));
  for (let y = 1; y < height; y++) {
    const next = new Float64Array(width);
    for (let x = 0; x < width; x++) {
      let best = Math.max(0, x - 1);
      for (let p = best + 1; p <= Math.min(width - 1, x + 1); p++) if (previous[p] < previous[best]) best = p;
      next[x] = cost[y * width + x] + previous[best]; parent[y * width + x] = best - x;
    }
    previous = next;
  }
  let x = 0; for (let p = 1; p < width; p++) if (previous[p] < previous[x]) x = p;
  const total = previous[x], cut = new Int32Array(height);
  for (let y = height - 1; y >= 0; y--) { cut[y] = x; x += parent[y * width + x]; }
  return { cut, total };
}
const luma8 = (data, p) => .2126 * data[p * 4] + .7152 * data[p * 4 + 1] + .0722 * data[p * 4 + 2];
function offsetIndices(indices, w, h, dx, dy) {
  return Uint32Array.from({ length: w * h }, (_, p) => indices[wrap(Math.floor(p / w) + dy, h) * w + wrap(p % w + dx, w)]);
}
function gainImage(image, gain) {
  if (!Number.isFinite(gain) || gain <= 0) throw Error('Gain must be positive');
  const data = new Uint8Array(image.data);
  if (gain !== 1) for (let i = 0; i < data.length; i++) if (i % 4 !== 3) data[i] = Math.round(255 * clamp(toSRGB(toLinear(data[i] / 255) * gain)));
  return { ...image, data };
}
// Quilt a continuous donor across the wrap, with two independent DP cuts in
// the overlap. RGB is always selected from ONE crop, never averaged. Search
// only integer translations; no rotation, resampling or reflected glyphs.
export function quiltSeams(image, { band = 256, gain = 1, mortarWeight = .2, searchStep = 16, groutPeriods } = {}) {
  validate(image);
  if (!Number.isInteger(band) || band < 4 || band > Math.floor(Math.min(image.w, image.h) / 4) || !Number.isInteger(searchStep) || searchStep < 1 || !Number.isFinite(mortarWeight) || mortarWeight < 0) throw Error('Invalid quilting band/search/cost');
  const { w, h } = image, ox = Math.floor(w / 2), oy = Math.floor(h / 2);
  if (groutPeriods && (groutPeriods.length !== 2 || groutPeriods.some((p, axis) => !Number.isInteger(p.repeats) || p.repeats < 2 || Math.abs(p.snapped * p.repeats - (axis ? h : w)) > 1e-6))) throw Error('Grout periods must divide the tile into whole pitches');
  let current = halfOffset(image), indices = offsetIndices(Uint32Array.from({ length: w * h }, (_, p) => p), w, h, ox, oy);
  const grid = groutPeriods ? groutGridMetrics(current) : null;
  if (grid && !grid.detected) throw Error('Cannot constrain quilt cuts without a detected grout grid');
  const cuts = [];
  for (let axis = 0; axis < 2; axis++) {
    const n = axis ? h : w, lines = axis ? w : h, mid = n - Math.floor(n / 2), core = Math.max(2, Math.floor(band / 4)), overlap = band - core;
    const pixel = (u, v) => axis ? u * w + v : v * w + u;
    // The second pass translates only vertically, preserving the first pass's
    // continuous U wrap. The first can also align herringbone phase in V.
    const score = (normal, tangent) => {
      let sum = 0, count = 0;
      for (let v = 0; v < lines; v += 16) for (const side of [-1, 1]) for (let d = core; d < band; d += 24) {
        const u = mid + side * d, a = pixel(u, v), b = pixel(wrap(u + normal, n), wrap(v + tangent, lines));
        for (let c = 0; c < 3; c++) sum += (current.data[a * 4 + c] - current.data[b * 4 + c]) ** 2;
        count++;
      }
      return sum / count;
    };
    let best = { score: Infinity, normal: 0, tangent: 0 };
    // Stone donors must have the SAME joint phase in both axes. An unrestricted
    // RGB search can delete a whole joint or make a T-junction at either cut.
    const tangents = axis || groutPeriods ? [0] : Array.from({ length: Math.floor(band / searchStep) * 2 + 1 }, (_, i) => (i - Math.floor(band / searchStep)) * searchStep);
    const normals = groutPeriods ? Array.from({ length: groutPeriods[axis].repeats - 1 }, (_, i) => Math.round((i + 1) * groutPeriods[axis].snapped)).filter(v => v >= band * 2 && v <= n - band * 2) : Array.from({ length: Math.floor((n - band * 4) / searchStep) + 1 }, (_, i) => band * 2 + i * searchStep);
    if (!normals.length) throw Error('No phase-aligned grout donor fits the quilting band');
    for (const normal of normals) for (const tangent of tangents) {
      const value = score(normal, tangent); if (value < best.score) best = { score: value, normal, tangent };
    }
    const coarse = best;
    for (let normal = Math.max(band * 2, coarse.normal - (groutPeriods ? 0 : searchStep)); normal <= Math.min(n - band * 2, coarse.normal + (groutPeriods ? 0 : searchStep)); normal++) for (let tangent = axis || groutPeriods ? 0 : coarse.tangent - searchStep; tangent <= (axis || groutPeriods ? 0 : coarse.tangent + searchStep); tangent++) {
      const value = score(normal, tangent); if (value < best.score) best = { score: value, normal, tangent };
    }
    const dx = axis ? best.tangent : best.normal, dy = axis ? best.normal : best.tangent, donor = halfOffset(current, dx, dy), donorIndices = offsetIndices(indices, w, h, dx, dy), paths = [];
    for (const start of [mid - band, mid + core]) {
      const cost = new Float64Array(overlap * lines);
      const clearance = 12 * n / 1024;
      const joints = grid?.axes[axis].positions.map(p => p * n / 1024);
      const allowed = u => !joints || joints.every(j => {
        const d = Math.abs(u - j), donorD = Math.abs(wrap(u + best.normal, n) - j);
        return Math.min(d, n - d, donorD, n - donorD) > clearance;
      });
      for (let v = 0; v < lines; v++) for (let u = 0; u < overlap; u++) {
        const p = pixel(start + u, v); let error = 0;
        for (let c = 0; c < 3; c++) error += (current.data[p * 4 + c] - donor.data[p * 4 + c]) ** 2 / 3;
        // Mortar is darker than these pavers. Penalise cuts through either
        // brick face as well as disagreement between the overlapping crops.
        cost[v * overlap + u] = allowed(start + u) ? error + mortarWeight * Math.max(luma8(current.data, p), luma8(donor.data, p)) ** 2 : 1e12;
      }
      const result = minimumErrorCut(cost, overlap, lines);
      if (groutPeriods && result.cut.some(u => !allowed(start + u))) throw Error('No quilt cut stays inside the slabs');
      paths.push(Int32Array.from(result.cut, p => p + start));
    }
    const data = new Uint8Array(current.data), nextIndices = new Uint32Array(indices);
    for (let v = 0; v < lines; v++) for (let u = paths[0][v]; u <= paths[1][v]; u++) {
      const p = pixel(u, v); data.set(donor.data.subarray(p * 4, p * 4 + 4), p * 4); nextIndices[p] = donorIndices[p];
    }
    cuts.push({ axis, donor: { dx, dy }, score: best.score, left: Array.from(paths[0]), right: Array.from(paths[1]), feather: 0, ...(groutPeriods ? { constraint: 'same grout phase; parallel cuts inside slab interiors', clearance: 12 * n / 1024 } : {}) });
    current = { ...current, data }; indices = nextIndices;
  }
  // Duplicate just the wrap sample, not a wide band. This is a hard copy from
  // the continuous crop and makes the strict endpoint seam metric exactly 0.
  for (let y = 0; y < h; y++) { const p = y * w + w - ox; current.data.copyWithin(p * 4, (p - 1) * 4, p * 4); indices[p] = indices[p - 1]; }
  for (let x = 0; x < w; x++) { const p = (h - oy) * w + x; current.data.copyWithin(p * 4, (p - w) * 4, (p - w + 1) * 4); indices[p] = indices[p - w]; }
  return { image: gainImage(halfOffset(current, -ox, -oy), gain), sourceIndices: offsetIndices(indices, w, h, -ox, -oy), cuts };
}
// Mean squared Sobel magnitude, measured on the central cross in the
// half-offset image. Every texture/catalogue row gets its own verdict.
export function ghostingMetrics(image, band) {
  validate(image);
  if (!Number.isInteger(band) || band < 1 || 2 * band >= Math.min(image.w, image.h)) throw Error('Invalid ghosting band');
  const a = halfOffset(image), { w, h } = a, lum = Float32Array.from({ length: w * h }, (_, p) => luma8(a.data, p));
  let inside = 0, outside = 0, insidePixels = 0, outsidePixels = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const p = y * w + x, gx = lum[p - w + 1] + 2 * lum[p + 1] + lum[p + w + 1] - lum[p - w - 1] - 2 * lum[p - 1] - lum[p + w - 1], gy = lum[p + w - 1] + 2 * lum[p + w] + lum[p + w + 1] - lum[p - w - 1] - 2 * lum[p - w] - lum[p - w + 1], energy = (gx * gx + gy * gy) / 64;
    if (Math.abs(x - (w - Math.floor(w / 2)) + .5) < band || Math.abs(y - (h - Math.floor(h / 2)) + .5) < band) { inside += energy; insidePixels++; }
    else { outside += energy; outsidePixels++; }
  }
  inside /= insidePixels; outside /= outsidePixels;
  const ratio = outside === 0 ? (inside === 0 ? 1 : Infinity) : inside / outside;
  return { method: 'mean squared Sobel luma8 / 64, half-offset cross', band, inside, outside, insidePixels, outsidePixels, ratio, min: .85, pass: ratio >= .85 };
}
// Detect both rails, integrating along V to reject individual dark slots and
// stains. The search remains wide enough to catch the old S bend. Coordinates
// are supplied in the half-offset frame; every image row is measured.
export function drainStraightness(image, { center, width, search = 48, radius = 32 } = {}) {
  validate(image);
  if (![center, width].every(Number.isFinite) || width < 4 || !Number.isInteger(search) || search < 3 || !Number.isInteger(radius) || radius < 0 || radius * 2 >= image.h || center - width / 2 - search < 3 || center + width / 2 + search >= image.w - 3) throw Error('Invalid drain measurement');
  const a = halfOffset(image), { w, h } = a, left = Math.round(center - width / 2), right = Math.round(center + width / 2), shifts = search * 2 + 1, scores = new Float64Array(h * shifts);
  const rail = (x, y) => luma8(a.data, y * w + x + 2) - luma8(a.data, y * w + x - 2);
  for (let s = -search; s <= search; s++) {
    const raw = Float64Array.from({ length: h }, (_, y) => rail(right + s, y) - rail(left + s, y));
    let sum = 0; for (let dy = -radius; dy <= radius; dy++) sum += raw[wrap(dy, h)];
    for (let y = 0; y < h; y++) { scores[y * shifts + s + search] = sum / (radius * 2 + 1); sum += raw[wrap(y + radius + 1, h)] - raw[wrap(y - radius, h)]; }
  }
  const centers = [], strengths = [];
  for (let y = 0; y < h; y++) {
    let best = search;
    for (let s = 0; s < shifts; s++) if (scores[y * shifts + s] > scores[y * shifts + best]) best = s;
    centers.push((left + right) / 2 + best - search); strengths.push(scores[y * shifts + best]);
  }
  const maxDeviation = Math.max(...centers.map(x => Math.abs(x - center))), detected = strengths.every(x => x > 1);
  return { center, width, search, radius, frame: 'half-offset', method: 'paired signed rail gradients, periodic vertical box', centers, minStrength: Math.min(...strengths), detected, maxDeviation, max: 2, pass: detected && maxDeviation <= 2 };
}
// Keep one complete, rigid source strip. All its pixels have the same integer
// translation (except the single duplicated wrap row). Concrete is quilted
// separately so neither donor selection nor feathering can duplicate the grate.
export function rigidDrainSeams(image, { band = 256, sourceX, stripWidth, offsetX, concreteOffset = -160, gain = 1 } = {}) {
  validate(image);
  if (![sourceX, stripWidth, offsetX, concreteOffset].every(Number.isInteger) || stripWidth < 4 || sourceX < 0 || sourceX + stripWidth > image.w || sourceX + offsetX < band || sourceX + offsetX + stripWidth > image.w - band) throw Error('Invalid rigid drain strip');
  const { w, h } = image, concrete = { ...image, data: new Uint8Array(image.data) }, source = Uint32Array.from({ length: w * h }, (_, p) => p);
  const start = sourceX, end = sourceX + stripWidth;
  for (let y = 0; y < h; y++) for (let x = start; x < end; x++) {
    const p = y * w + x, q = y * w + wrap(x + concreteOffset, w);
    concrete.data.set(image.data.subarray(q * 4, q * 4 + 4), p * 4); source[p] = q;
  }
  const quilt = quiltSeams(concrete, { band, mortarWeight: 0 }), data = quilt.image.data, indices = Uint32Array.from(quilt.sourceIndices, p => source[p]);
  // Restore untouched concrete outside the translated strip, away from seams.
  const overlap = Math.abs(offsetX) < stripWidth;
  for (let y = band; y < h - band; y++) for (let x = start; x < end; x++) if (overlap && (x < sourceX + offsetX || x >= sourceX + offsetX + stripWidth)) {
    const p = y * w + x; data.set(image.data.subarray(p * 4, p * 4 + 4), p * 4); indices[p] = p;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < stripWidth; x++) {
    const p = y * w + sourceX + offsetX + x, q = (y === 0 ? h - 1 : y) * w + sourceX + x;
    data.set(image.data.subarray(q * 4, q * 4 + 4), p * 4); indices[p] = q;
  }
  return { image: gainImage(quilt.image, gain), sourceIndices: indices, cuts: quilt.cuts, strip: { sourceX, stripWidth, offsetX, offsetY: 0, mask: 'hard', duplicatedWrapRow: 0, warp: false, feather: 0 } };
}
// Remove only the selected high-frequency luminance band. Subtracting the
// low-frequency leakage of the high-pass preserves broad pebble shading.
export function prefilterLumaBand(image, { sigma = .8, cutoff = 8, mix = .55 } = {}) {
  validate(image);
  if (!Number.isFinite(sigma) || sigma < .5 || !Number.isFinite(cutoff) || cutoff <= sigma || !Number.isFinite(mix) || mix < 0 || mix > 1) throw Error('Invalid luminance band filter');
  const { w, h } = image, lum = Float32Array.from({ length: w * h }, (_, p) => .2126 * toLinear(image.data[p * 4] / 255) + .7152 * toLinear(image.data[p * 4 + 1] / 255) + .0722 * toLinear(image.data[p * 4 + 2] / 255)), low = gaussian(lum, w, h, sigma, true), high = Float32Array.from(lum, (v, p) => v - low[p]), leakage = gaussian(high, w, h, cutoff, true), data = new Uint8Array(image.data);
  for (let p = 0; p < w * h; p++) {
    const gain = lum[p] > 1e-7 ? Math.max(0, lum[p] - mix * (high[p] - leakage[p])) / lum[p] : 1;
    for (let c = 0; c < 3; c++) data[p * 4 + c] = Math.round(clamp(toSRGB(toLinear(image.data[p * 4 + c] / 255) * gain)) * 255);
  }
  return { ...image, data };
}
// Inside-band audit uses the actual donor crop coordinates, not a search for
// unrelated pixels of a convenient colour. Identity is also a candidate.
export function bandAppearanceMetrics(before, after, band, sourceIndices) {
  validate(before); validate(after);
  const crops = sourceIndices ? (Array.isArray(sourceIndices) ? sourceIndices : [sourceIndices]) : [];
  if (before.w !== after.w || before.h !== after.h || !Number.isInteger(band) || band < 1 || band * 2 >= Math.min(before.w, before.h) || crops.some(crop => crop.length !== before.w * before.h)) throw Error('Invalid band appearance comparison');
  const { w, h } = before, deltas = [];
  let sum = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < band || y < band || x >= w - band || y >= h - band) {
    const p = y * w + x, b = rgbLab(...after.data.subarray(p * 4, p * 4 + 3)), direct = rgbLab(...before.data.subarray(p * 4, p * 4 + 3));
    let d = deltaE2000(direct, b);
    for (const crop of crops) {
      const donor = crop[p]; if (!Number.isInteger(donor) || donor < 0 || donor >= w * h) throw Error('Invalid source crop index');
      d = Math.min(d, deltaE2000(rgbLab(...before.data.subarray(donor * 4, donor * 4 + 3)), b));
    }
    deltas.push(d); sum += d;
  }
  deltas.sort((a, b) => a - b);
  return { pixels: deltas.length, band, reference: crops.length ? 'nearest of original and selected source crops' : 'original source crop', sourceCrops: crops.length + 1, mean: sum / deltas.length, p95: deltas[Math.floor((deltas.length - 1) * .95)], reportOnly: true };
}
// The old cosine method draws from the identity and the three reflected
// quadrants. Keep these spatial correspondences for its before/after audit.
export function featherSourceCrops(image, band) {
  validate(image); const { w, h } = image;
  if (!Number.isInteger(band) || band < 1 || band * 2 >= Math.min(w, h)) throw Error('Invalid feather crop band');
  return [[true, false], [false, true], [true, true]].map(([u, v]) => Uint32Array.from({ length: w * h }, (_, p) => {
    let x = p % w, y = Math.floor(p / w);
    if (u && (x < band || x >= w - band)) x = w - 1 - x;
    if (v && (y < band || y >= h - band)) y = h - 1 - y;
    return y * w + x;
  }));
}
export function appearanceMetrics(before, after, band) {
  validate(before); validate(after);
  if (before.w !== after.w || before.h !== after.h || !Number.isInteger(band) || band < 0 || band * 2 >= Math.min(before.w, before.h)) throw Error('Invalid appearance comparison');
  const deltas = new Float32Array((before.w - 2 * band) * (before.h - 2 * band));
  let sum = 0, count = 0;
  for (let y = band; y < before.h - band; y++) for (let x = band; x < before.w - band; x++) {
    const i = (y * before.w + x) * 4, a = before.data.subarray(i, i + 3), b = after.data.subarray(i, i + 3);
    const d = a.every((v, c) => v === b[c]) ? 0 : deltaE2000(rgbLab(...a), rgbLab(...b));
    deltas[count++] = d; sum += d;
  }
  deltas.sort();
  return { pixels: count, band, mean: sum / count, p95: deltas[Math.floor((count - 1) * .95)], pass: sum / count <= 2 && deltas[Math.floor((count - 1) * .95)] <= 6 };
}
export async function writeChecks(image, stem) {
  const png = img => {
    const op = sharp(img.data, { raw: { width: img.w, height: img.h, channels: 4 } });
    return (img.hasAlpha ? op : op.removeAlpha()).png();
  };
  await png(image).toFile(stem + '.png');
  await png(halfOffset(image)).toFile(stem + '_halfoffset.png');
  const tile = await png(image).resize(Math.floor(image.w / 2), Math.floor(image.h / 2)).toBuffer();
  const w = Math.floor(image.w / 2), h = Math.floor(image.h / 2);
  await sharp({ create: { width: w * 2, height: h * 2, channels: 4, background: '#202020' } }).composite([0, 1, 2, 3].map(i => ({ input: tile, left: i % 2 * w, top: Math.floor(i / 2) * h }))).png().toFile(stem + '_tile2x2.png');
}
async function main() {
  const args = process.argv.slice(2), get = key => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1]; };
  if (!get('--in') || !get('--out')) throw Error('Usage: --in source.png --out fixed.png [--method feather|quilt|drain] [--band 128] [--gain 1] [--pattern] [--channel] [--source-x N --strip-width N --offset-x N --drain-center N --drain-width N] [--prefilter-sigma N --prefilter-mix N --prefilter-cutoff N] [--audit file.json]');
  if (path.resolve(get('--in')) === path.resolve(get('--out'))) throw Error('Keep the approved source unchanged; choose another output path');
  const method = get('--method') ?? 'feather';
  if (!['feather', 'quilt', 'drain'].includes(method)) throw Error('Unknown seam method');
  if (method === 'drain') {
    if (!['--drain-center', '--drain-width'].every(k => get(k) !== undefined && Number.isFinite(Number(get(k))))) throw Error('Rigid drain requires --drain-center and --drain-width for the straightness gate');
    if (['--pattern', '--grout', '--channel', '--prefilter-sigma', '--prefilter-mix', '--prefilter-cutoff'].some(k => args.includes(k))) throw Error('Rigid drain must use the unwarped, unfiltered source strip');
  }
  const bytes = await fs.readFile(get('--in')), before = await readImage(bytes), band = Number(get('--band') ?? 128), gain = Number(get('--gain') ?? 1);
  let prepared = before, periods, channel;
  if (args.includes('--grout')) { if (method !== 'quilt' || args.includes('--pattern')) throw Error('--grout requires quilt without --pattern'); const snapped = snapGroutPattern(before); prepared = snapped.image; periods = snapped.periods; }
  let prefilter;
  if (get('--prefilter-sigma') != null || get('--prefilter-mix') != null) {
    prefilter = { sigma: Number(get('--prefilter-sigma')), mix: Number(get('--prefilter-mix')), mode: get('--prefilter-mode') ?? 'rgb', ...(get('--prefilter-cutoff') ? { cutoff: Number(get('--prefilter-cutoff')) } : {}) };
    prepared = prefilter.cutoff ? prefilterLumaBand(prepared, prefilter) : prefilterLinear(prepared, prefilter);
  }
  if (args.includes('--pattern')) { periods = [0, 1].map(axis => estimatePeriod(before, axis, { min: Math.floor(before.w / 8), max: Math.floor(before.w / 3) })); prepared = snapPattern(before, periods); }
  if (args.includes('--channel')) { channel = alignChannel(prepared, band); prepared = channel.image; delete channel.image; }
  const repair = method === 'quilt' ? quiltSeams(prepared, { band, gain, ...(args.includes('--grout') ? { groutPeriods: periods } : {}) }) : method === 'drain' ? rigidDrainSeams(prepared, { band, gain, sourceX: Number(get('--source-x')), stripWidth: Number(get('--strip-width')), offsetX: Number(get('--offset-x')) }) : { image: featherSeams(prepared, { band, gain }) };
  const after = repair.image, appearance = appearanceMetrics(before, after, band), ghosting = ghostingMetrics(after, band), insideAppearance = bandAppearanceMetrics(before, after, band, repair.sourceIndices ?? featherSourceCrops(before, band));
  const straightness = get('--drain-center') ? drainStraightness(after, { center: Number(get('--drain-center')), width: Number(get('--drain-width')) }) : undefined;
  const output = path.resolve(get('--out')); if (!output.endsWith('.png')) throw Error('Output must be PNG');
  await fs.mkdir(path.dirname(output), { recursive: true }); await writeChecks(after, output.slice(0, -4));
  const grout = args.includes('--grout') ? groutGridMetrics(after) : undefined;
  const report = { source: path.resolve(get('--in')), sourceSha256: digest(bytes), output, outputSha256: digest(await fs.readFile(output)), method, band, gain, periods, channel, prefilter, cuts: repair.cuts, strip: repair.strip, appearance, insideAppearance, ghosting, straightness, grout, pass: appearance.pass && ghosting.pass && (straightness?.pass ?? true) && (grout?.pass ?? true) };
  if (get('--audit')) await fs.writeFile(get('--audit'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
  if (!report.pass) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
