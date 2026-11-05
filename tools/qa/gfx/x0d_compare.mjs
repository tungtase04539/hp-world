/** Lossless raster comparison. CIEDE2000 is evaluated per pixel, never on AI references. */
import fs from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(new URL('../../../server/package.json', import.meta.url));
const sharp = require('sharp');
const rad = Math.PI / 180;
export function lab(r, g, b) {
  const linear = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  r = linear(r); g = linear(g); b = linear(b);
  const f = v => v > 216 / 24389 ? Math.cbrt(v) : v * 841 / 108 + 4 / 29;
  const x = f((.4124564 * r + .3575761 * g + .1804375 * b) / .95047), y = f(.2126729 * r + .7151522 * g + .072175 * b), z = f((.0193339 * r + .119192 * g + .9503041 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export function deltaE2000(a, b) {
  const c1 = Math.hypot(a[1], a[2]), c2 = Math.hypot(b[1], b[2]), cm = (c1 + c2) / 2;
  const g = .5 * (1 - Math.sqrt(cm ** 7 / (cm ** 7 + 25 ** 7)));
  const x1 = a[1] * (1 + g), x2 = b[1] * (1 + g), p1 = Math.hypot(x1, a[2]), p2 = Math.hypot(x2, b[2]);
  const hue = (y, x) => (Math.atan2(y, x) / rad + 360) % 360;
  const h1 = p1 ? hue(a[2], x1) : 0, h2 = p2 ? hue(b[2], x2) : 0;
  let dh = h2 - h1; if (!p1 || !p2) dh = 0; else if (dh > 180) dh -= 360; else if (dh < -180) dh += 360;
  const dl = b[0] - a[0], dc = p2 - p1, dH = 2 * Math.sqrt(p1 * p2) * Math.sin(dh * rad / 2), lm = (a[0] + b[0]) / 2, pm = (p1 + p2) / 2;
  let hm = h1 + h2;
  if (p1 && p2) hm = Math.abs(h1 - h2) <= 180 ? hm / 2 : (hm + (hm < 360 ? 360 : -360)) / 2;
  const t = 1 - .17 * Math.cos((hm - 30) * rad) + .24 * Math.cos(2 * hm * rad) + .32 * Math.cos((3 * hm + 6) * rad) - .20 * Math.cos((4 * hm - 63) * rad);
  const sl = 1 + .015 * (lm - 50) ** 2 / Math.sqrt(20 + (lm - 50) ** 2), sc = 1 + .045 * pm, sh = 1 + .015 * pm * t;
  const rt = -2 * Math.sqrt(pm ** 7 / (pm ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((hm - 275) / 25) ** 2)) * rad);
  return Math.sqrt((dl / sl) ** 2 + (dc / sc) ** 2 + (dH / sh) ** 2 + rt * dc / sc * dH / sh);
}
// Byte-exact horizontal residuals keep the complete capture matrix below the
// evidence limit. This is raw RGBA with a small header, not a lossy image format.
export function packRGBA(data, width, height) {
  const out = Buffer.alloc(data.length + 12); out.write('X0D1'); out.writeUInt32LE(width, 4); out.writeUInt32LE(height, 8);
  for (let i = 0; i < data.length; i++) out[i + 12] = (data[i] - (i % (width * 4) < 4 ? 0 : data[i - 4])) & 255;
  return out;
}
export function unpackRGBA(bytes) {
  if (bytes.subarray(0, 4).toString() !== 'X0D1') return { data: bytes };
  const width = bytes.readUInt32LE(4), height = bytes.readUInt32LE(8), data = Buffer.alloc(bytes.length - 12);
  for (let i = 0; i < data.length; i++) data[i] = (bytes[i + 12] + (i % (width * 4) < 4 ? 0 : data[i - 4])) & 255;
  return { data, info: { width, height, channels: 4 } };
}
export async function readRaster(file, width, height) {
  if (file.endsWith('.rgba.gz')) return { info: { width, height, channels: 4 }, ...unpackRGBA(gunzipSync(fs.readFileSync(file))) };
  return sharp(fs.readFileSync(file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}
export function compareRGBA(a, b) {
  if (a.length !== b.length) throw new Error('Different raster dimensions');
  const n = a.length / 4, values = new Float64Array(n); let total = 0, rgbTotal = 0, maxChannel = 0, changedPixels = 0, max = 0;
  for (let i = 0; i < n; i++) {
    const k = i * 4; let changed = false;
    for (let c = 0; c < 3; c++) { const d = Math.abs(a[k + c] - b[k + c]); rgbTotal += d; maxChannel = Math.max(maxChannel, d); changed ||= d !== 0; }
    if (changed) { changedPixels++; const de = deltaE2000(lab(a[k], a[k + 1], a[k + 2]), lab(b[k], b[k + 1], b[k + 2])); values[i] = de; total += de; max = Math.max(max, de); }
  }
  values.sort(); return { mean: total / n, p95: values[Math.ceil(n * .95) - 1], max, changedPixels, pixels: n, maxChannel, meanChannel: rgbTotal / (n * 3), identical: changedPixels === 0 };
}
export async function compareFiles(a, b, width, height) { const [left, right] = await Promise.all([readRaster(a, width, height), readRaster(b, width, height)]); return compareRGBA(left.data, right.data); }
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), runs = args[0] === '--runs'; if (runs) args.shift();
  const [a, b, out, mean, p95] = args; if (!a || !b) throw new Error('Usage: x0d_compare.mjs [--runs] a b [out.json] [mean p95]');
  const result = runs ? await compareRuns(a, b, { limitMean: mean == null ? undefined : +mean, limitP95: p95 == null ? undefined : +p95 }) : await compareFiles(a, b); if (out) fs.writeFileSync(out, JSON.stringify(result, null, 2)); console.log(JSON.stringify(result));
}

export async function compareRuns(baseFile, finalFile, { limitMean, limitP95 } = {}) {
  const base = JSON.parse(fs.readFileSync(baseFile)), candidate = JSON.parse(fs.readFileSync(finalFile));
  const views = JSON.parse(fs.readFileSync(new URL('../views_std.json', import.meta.url)));
  const expected = [...views.map(v => 'day-' + v.id), ...(limitMean == null ? views.slice(0, 6).map(v => 'night-' + v.id) : [])];
  const missing = Object.fromEntries([['base', base], ['final', candidate]].map(([name, run]) => {
    const present = new Set(run.captures.map(c => c.id));
    return [name, expected.filter(id => !present.has(id))];
  }));
  const folder = file => new URL('.', pathToFileURL(file)).pathname;
  const left = folder(baseFile), right = folder(finalFile);
  const byId = new Map(candidate.captures.map(c => [c.id, c]));
  async function floor(run, dir) {
    const aa = run.captures.find(c => c.id.startsWith('aa-')); if (!aa) return null;
    const first = run.captures.find(c => c.id === aa.id.replace('aa-', 'day-'));
    return compareFiles(dir + first.file, dir + aa.file, aa.width, aa.height);
  }
  const noise = { base: await floor(base, left), final: await floor(candidate, right) };
  const rows = [];
  for (const a of base.captures) {
    const b = byId.get(a.id); if (!b || !/^(day|night)-/.test(a.id)) continue;
    const metrics = await compareFiles(left + a.file, right + b.file, a.width, a.height);
    const withinNoise = metrics.identical || ['meanChannel', 'changedPixels', 'maxChannel'].every(key => metrics[key] <= Math.max(noise.base?.[key] || 0, noise.final?.[key] || 0) + 1e-9);
    rows.push({ id: a.id, ...metrics, withinNoise, pass: limitMean == null ? withinNoise : metrics.mean <= limitMean && metrics.p95 <= limitP95 });
  }
  const aPrograms = new Map(base.programs.map(p => [p.keySha, p])), bPrograms = new Map(candidate.programs.map(p => [p.keySha, p]));
  const absent = [...aPrograms].filter(([key]) => !bPrograms.has(key)).map(([, p]) => ({ name: p.name, keySha: p.keySha, sourceSha: p.sourceSha }));
  const added = [...bPrograms].filter(([key]) => !aPrograms.has(key)).map(([, p]) => ({ name: p.name, keySha: p.keySha, sourceSha: p.sourceSha }));
  const changed = [...aPrograms].filter(([key, p]) => bPrograms.has(key) && bPrograms.get(key).sourceSha !== p.sourceSha).map(([key, p]) => ({ name: p.name, keySha: key, base: p.sourceSha, final: bPrograms.get(key).sourceSha }));
  const complete = !missing.base.length && !missing.final.length;
  return { base: base.name, final: candidate.name, noise, limits: { limitMean, limitP95 }, complete, missing, rows,
    worst: [...rows].sort((a, b) => b.mean - a.mean).slice(0, 3), imagePass: complete && rows.every(r => r.pass),
    programs: { base: aPrograms.size, final: bPrograms.size, identical: !absent.length && !added.length && !changed.length, absent, added, changed },
    late: { base: base.late?.length, final: candidate.late?.length, finalOwned: candidate.lateOwned?.length ?? null } };
}
