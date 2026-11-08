// Offline, deterministic corrections of approved art; never changes the ingest rules.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {sharp, readImage, toLinear, toSRGB, gaussian, seamMetric} from './texproc.mjs';
import {rgbLab} from '../qa/gfx/diet_compare.mjs';

export const REDRAWS = Object.freeze([
  'gfx_xd2_mkt_concrete_floor_stained', 'gfx_xd2_civ_cement_tile_pattern',
  'gfx_xd2_civ_brick_red_paver_yard', 'gfx_xd2_civ_washed_stone_beige',
]);
const hash = b => createHash('sha256').update(b).digest('hex');
const clamp = v => Math.max(0, Math.min(1, v));

export function halfOffset({data, w, h}) {
  const result = new Uint8Array(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const from = (((y + Math.floor(h / 2)) % h) * w + (x + Math.floor(w / 2)) % w) * 4;
    result.set(data.subarray(from, from + 4), (y * w + x) * 4);
  }
  return {data: result, w, h};
}

// Equal-and-opposite changes preserve each channel's linear mean. There is no
// tangent shift: authored grid lines keep their positions across the boundary.
export function blendCross(rgb, w, h, band = 256) {
  const result = rgb.slice();
  for (const axis of [0, 1]) {
    const n = axis ? h : w, lines = axis ? w : h, width = Math.min(band, Math.floor(n / 2));
    for (let d = 0; d < width; d++) {
      const weight = .5 * (1 + Math.cos(Math.PI * d / width));
      for (let line = 0; line < lines; line++) {
        const a = axis ? d * w + line : line * w + d;
        const b = axis ? (h - 1 - d) * w + line : line * w + w - 1 - d;
        for (let c = 0; c < 3; c++) {
          const mean = (result[a * 3 + c] + result[b * 3 + c]) / 2;
          result[a * 3 + c] += weight * (mean - result[a * 3 + c]);
          result[b * 3 + c] += weight * (mean - result[b * 3 + c]);
        }
      }
    }
  }
  return result;
}

function linearImage(image) {
  const rgb = new Float32Array(image.w * image.h * 3);
  for (let i = 0; i < image.w * image.h; i++) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = toLinear(image.data[i * 4 + c] / 255);
  return rgb;
}
function rgba(rgb, w, h) {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(clamp(toSRGB(rgb[i * 3 + c])) * 255);
    data[i * 4 + 3] = 255;
  }
  return {data, w, h};
}
function meanLab(image) {
  const sum = [0, 0, 0], count = image.w * image.h;
  for (let i = 0; i < count; i++) {
    const lab = rgbLab(...image.data.subarray(i * 4, i * 4 + 3));
    for (let c = 0; c < 3; c++) sum[c] += lab[c] / count;
  }
  return sum;
}
function labRgb([l, a, b]) {
  const fy = (l + 16) / 116, f = t => t > 6 / 29 ? t ** 3 : 3 * (6 / 29) ** 2 * (t - 4 / 29);
  const x = .95047 * f(fy + a / 500), y = f(fy), z = 1.08883 * f(fy - b / 200);
  return [3.2404542 * x - 1.5371385 * y - .4985314 * z, -.969266 * x + 1.8760108 * y + .041556 * z, .0556434 * x - .2040259 * y + 1.0572252 * z].map(clamp);
}
export async function deriveRedraw({id, source, reference, out, sigma = 1.6, band = 256}) {
  if (!REDRAWS.includes(id)) throw Error('Unknown redraw: ' + id);
  const bytes = await fs.readFile(source), original = await readImage(bytes), {w, h} = original;
  if (w !== 2048 || h !== 2048 || original.hasAlpha) throw Error('Expected approved 2048 RGB source');
  let rgb = linearImage(original);
  const operations = [];
  let colourMatch;
  if (id.includes('brick_red')) {
    if (!reference) throw Error('Brick needs the original material profile image');
    const referenceBytes = await fs.readFile(reference), target = meanLab(await readImage(referenceBytes)), before = meanLab(original);
    const delta = target.map((v, c) => c === 0 ? Math.min(0, v - before[c]) : v - before[c]);
    for (let i = 0; i < w * h; i++) rgb.set(labRgb(rgbLab(...original.data.subarray(i * 4, i * 4 + 3)).map((v, c) => v + delta[c])), i * 3);
    colourMatch = {reference, referenceSha256: hash(referenceBytes), sourceMeanLab: before, referenceMeanLab: target, appliedLabOffset: delta, lightnessIncreaseAllowed: false};
    operations.push('Mean Lab chroma match to original profile; positive L shift forbidden');
  }
  if (id.includes('washed_stone')) {
    for (let c = 0; c < 3; c++) {
      const plane = new Float32Array(w * h);
      for (let i = 0; i < plane.length; i++) plane[i] = rgb[i * 3 + c];
      const blurred = gaussian(plane, w, h, sigma, true);
      for (let i = 0; i < plane.length; i++) rgb[i * 3 + c] = blurred[i];
    }
    operations.push('Periodic linear-light Gaussian low-pass, sigma=' + sigma + ' source pixels');
  }
  rgb = blendCross(rgb, w, h, band);
  operations.push('Half-offset cross seam: mirrored cosine cross-fade, band=' + band + ' source pixels, no grid shift');
  const derived = rgba(rgb, w, h), file = path.join(out, 'derived', id + '.derived.png');
  const encode = image => sharp(image.data, {raw: {width: w, height: h, channels: 4}}).removeAlpha().png({compressionLevel: 9, adaptiveFiltering: false}).toBuffer();
  const result = await encode(derived), offset = await encode(halfOffset(derived));
  await fs.mkdir(path.dirname(file), {recursive: true});
  await fs.writeFile(file, result);
  await fs.writeFile(path.join(out, 'derived', id + '.halfoffset.png'), offset);
  const panel = image => sharp(image.data, {raw: {width: w, height: h, channels: 4}}).resize(512, 512).png().toBuffer();
  const contact = path.join(out, id + '.source-derived.png');
  await sharp({create: {width: 1536, height: 512, channels: 3, background: '#202020'}}).composite([
    {input: await panel(original), left: 0, top: 0}, {input: await panel(derived), left: 512, top: 0},
    {input: await panel(halfOffset(derived)), left: 1024, top: 0},
  ]).png().toFile(contact);
  return {id, source, sourceSha256: hash(bytes), file, sha256: hash(result), bytes: result.length, w, h,
    operations, colourMatch, derivedMeanLab: meanLab(derived), seam: seamMetric(linearImage(derived), w, h, true),
    contact, contactSha256: hash(await fs.readFile(contact)), halfOffsetSha256: hash(offset)};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = name => {const i = process.argv.indexOf('--' + name); return i < 0 ? undefined : process.argv[i + 1];};
  const source = arg('source'), out = arg('out');
  if (!source || !out) throw Error('Usage: --source <xd2-f789> --out <evidence> [--sigma 1.6] [--band 256]');
  const rows = [];
  for (const id of REDRAWS) {
    const row = await deriveRedraw({id, source: path.join(source, 'img_redraw', id + '.png'), reference: path.join(source, 'img', id + '.png'), out,
      sigma: Number(arg('sigma') ?? 1.6), band: Number(arg('band') ?? 256)});
    rows.push(row); console.log(JSON.stringify({id, sha256: row.sha256, seam: row.seam.ratio}));
  }
  await fs.writeFile(path.join(out, 'derivation.json'), JSON.stringify({toolSha256: hash(await fs.readFile(fileURLToPath(import.meta.url))), sharpVersions: sharp.versions, rows}, null, 2) + '\n');
}
