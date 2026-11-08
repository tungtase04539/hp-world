// Offline source repair. No runtime imports, encoder changes or gate overrides.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { readImage, gaussian, toLinear, toSRGB, sharp } from './texproc.mjs';
import { rgbLab, deltaE2000 } from '../qa/gfx/diet_compare.mjs';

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
  if (!get('--in') || !get('--out')) throw Error('Usage: --in source.png --out fixed.png [--band 128] [--gain 1] [--pattern] [--channel] [--prefilter-sigma N --prefilter-mix N] [--audit file.json]');
  if (path.resolve(get('--in')) === path.resolve(get('--out'))) throw Error('Keep the approved source unchanged; choose another output path');
  const bytes = await fs.readFile(get('--in')), before = await readImage(bytes), band = Number(get('--band') ?? 128), gain = Number(get('--gain') ?? 1);
  let prepared = before, periods, channel;
  let prefilter;
  if (get('--prefilter-sigma') != null || get('--prefilter-mix') != null) { prefilter = { sigma: Number(get('--prefilter-sigma')), mix: Number(get('--prefilter-mix')), mode: get('--prefilter-mode') ?? 'rgb' }; prepared = prefilterLinear(prepared, prefilter); }
  if (args.includes('--pattern')) { periods = [0, 1].map(axis => estimatePeriod(before, axis, { min: Math.floor(before.w / 8), max: Math.floor(before.w / 3) })); prepared = snapPattern(before, periods); }
  if (args.includes('--channel')) { channel = alignChannel(prepared, band); prepared = channel.image; delete channel.image; }
  const after = featherSeams(prepared, { band, gain }), appearance = appearanceMetrics(before, after, band);
  if (!appearance.pass) throw Error('Appearance gate failed: ' + JSON.stringify(appearance));
  const output = path.resolve(get('--out')); if (!output.endsWith('.png')) throw Error('Output must be PNG');
  await fs.mkdir(path.dirname(output), { recursive: true }); await writeChecks(after, output.slice(0, -4));
  const report = { source: path.resolve(get('--in')), sourceSha256: digest(bytes), output, outputSha256: digest(await fs.readFile(output)), band, gain, periods, channel, prefilter, appearance };
  if (get('--audit')) await fs.writeFile(get('--audit'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
