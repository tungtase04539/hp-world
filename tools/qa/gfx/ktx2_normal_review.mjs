// Read stored nrao channels; never regenerate height, Sobel, strength or rules.
// Preview columns: reconstructed normal, flat, grazing +X, grazing +Y (80 deg).
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { readImage, readRules, classTokens, sharp, toSRGB } from '../../gfx/texproc.mjs';
import { decodeKtx2 } from '../../gfx/ktx2_verify.mjs';

const args = process.argv.slice(2), get = key => args[args.indexOf(key) + 1];
if (!args.includes('--rows') || !args.includes('--out') || !args.includes('--evidence')) throw Error('Needs --rows, --out and --evidence');
const out = path.resolve(get('--out')), evidence = path.resolve(get('--evidence'));
const rows = JSON.parse(await fs.readFile(get('--rows'), 'utf8'));
const manifest = JSON.parse(await fs.readFile(path.join(out, 'textures_manifest.json'), 'utf8')), rules = await readRules();
const hash = data => createHash('sha256').update(data).digest('hex');
const report = { std: 'population; normalized XY = byte / 127.5 - 1; XY rms = sqrt((stdX^2+stdY^2)/2)',
  grazing: 'Neutral Lambert, 80 degrees from normal, no AO/roughness/albedo, no normal gain. CPU diagnostic, not game/GPU acceptance.', samples: [] };

function stats(image, albedo) {
  const sum = [0, 0, 0, 0], sq = [0, 0, 0, 0], min = [255, 255, 255, 255], max = [0, 0, 0, 0];
  let n = 0, flat = 0;
  const grazing = [0, 0], cosine = Math.cos(80 * Math.PI / 180), sine = Math.sin(80 * Math.PI / 180);
  for (let i = 0; i < image.data.length; i += 4) {
    if (albedo && albedo.data[i + 3] < 128) continue;
    n++; if (Math.abs(image.data[i] - 128) <= 1 && Math.abs(image.data[i + 1] - 128) <= 1) flat++;
    for (let c = 0; c < 4; c++) { const v = image.data[i + c]; sum[c] += v; sq[c] += v * v; min[c] = Math.min(min[c], v); max[c] = Math.max(max[c], v); }
    const x = image.data[i] / 127.5 - 1, y = image.data[i + 1] / 127.5 - 1, z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    for (let c = 0; c < 2; c++) grazing[c] += ((Math.max(0, sine * [x, y][c] + cosine * z) - cosine) / cosine) ** 2;
  }
  if (!n) throw Error('No measured normal pixels');
  const mean = sum.map(v => v / n), stdBytes = sq.map((v, c) => Math.sqrt(Math.max(0, v / n - mean[c] ** 2)));
  return { pixels: n, min, max, mean, stdBytes, stdNormalizedXY: stdBytes.slice(0, 2).map(v => v / 127.5),
    stdNormalizedXYRms: Math.hypot(stdBytes[0], stdBytes[1]) / Math.SQRT2 / 127.5,
    nearFlatFraction: flat / n, grazingRelativeDiffuseRms: grazing.map(v => Math.sqrt(v / n)) };
}

const panels = [], nativePanels = [], size = 192, crop = 256;
for (const [rowIndex, row] of rows.entries()) {
  const file = path.join(out, 'processed', row.pkg, row.id + '.nrao.png'), bytes = await fs.readFile(file), png = await readImage(bytes);
  const albedo = await readImage(path.join(out, 'processed', row.pkg, row.id + '.albedo.png'));
  if (png.w !== albedo.w || png.h !== albedo.h) throw Error('Normal/albedo size mismatch');
  const cutout = manifest.rows.find(r => r.uid === row.uid)?.alphaMeaning === 'cutout';
  const sample = { uid: row.uid, class: row.class, tokens: classTokens(row, rules), storedPng: { path: file, sha256: hash(bytes), w: png.w, h: png.h,
    all: stats(png), visible: cutout ? stats(png, albedo) : null }, decoded: [] };
  const entry = manifest.rows.find(r => r.uid === row.uid)?.maps.nrao;
  if (entry) for (const variant of ['full', 'lite']) {
    const ktxFile = path.join(out, entry[variant]), ktxBytes = await fs.readFile(ktxFile);
    for (const image of await decodeKtx2(ktxBytes, variant === 'full' ? [0] : [0, 1, 2])) {
      sample.decoded.push({ variant, level: image.level, w: image.w, h: image.h, path: ktxFile, sha256: hash(ktxBytes), ...stats(image) });
    }
  }
  report.samples.push(sample);
  // Render full stored resolution first, then downsample the diagnostic swatch.
  for (let column = 0; column < 4; column++) {
    const data = new Uint8Array(png.data.length), cosine = Math.cos(80 * Math.PI / 180), sine = Math.sin(80 * Math.PI / 180);
    for (let i = 0; i < data.length; i += 4) {
      const x = png.data[i] / 127.5 - 1, y = png.data[i + 1] / 127.5 - 1, z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      if (column === 0) data.set([png.data[i], png.data[i + 1], Math.round(z * 255), 255], i);
      else {
        const ndotl = column === 1 ? cosine : Math.max(0, cosine * z + sine * (column === 2 ? x : y));
        const v = cutout && albedo.data[i + 3] < 128 ? 32 : Math.round(toSRGB(.03 + .65 * ndotl) * 255);
        data.set([v, v, v, 255], i);
      }
    }
    const raster = sharp(data, { raw: { width: png.w, height: png.h, channels: 4 } });
    panels.push({ input: await raster.clone().resize(size, size).png().toBuffer(), left: column * size, top: rowIndex * size });
    if (column > 0) nativePanels.push({ input: await raster.clone().extract({ left: Math.floor((png.w - crop) / 2), top: Math.floor((png.h - crop) / 2), width: crop, height: crop }).png().toBuffer(), left: (column - 1) * crop, top: rowIndex * crop });
  }
  await fs.mkdir(evidence, { recursive: true });
  await fs.writeFile(path.join(evidence, 'normal-review.json'), JSON.stringify(report, null, 2) + '\n');
}
await sharp({ create: { width: size * 4, height: size * rows.length, channels: 4, background: '#202020' } }).composite(panels).png().toFile(path.join(evidence, 'normal-grazing.png'));
await sharp({ create: { width: crop * 3, height: crop * rows.length, channels: 4, background: '#202020' } }).composite(nativePanels).png().toFile(path.join(evidence, 'normal-grazing-native.png'));
console.log(JSON.stringify(report.samples.map(s => ({ uid: s.uid, stdBytes: s.storedPng.all.stdBytes.slice(0, 2), visibleStdBytes: s.storedPng.visible?.stdBytes.slice(0, 2) }))));
