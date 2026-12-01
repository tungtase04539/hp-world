// Offline review of persisted GPU/RGBA32 readbacks. No browser or image dependency.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const psnr = (sum, n) => sum === 0 ? Infinity : 10 * Math.log10(255 ** 2 / (sum / n));
export function comparePixels(actual, reference, w, h) {
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1 || actual.length !== w * h * 4 || reference.length !== actual.length) throw Error('Readback size mismatch');
  let rgb = 0, alpha = 0, maxDelta = 0, maxAlphaDelta = 0, coverage = 0;
  for (let i = 0; i < actual.length; i++) {
    const delta = actual[i] - reference[i];
    maxDelta = Math.max(maxDelta, Math.abs(delta));
    if (i % 4 === 3) {
      alpha += delta ** 2;
      maxAlphaDelta = Math.max(maxAlphaDelta, Math.abs(delta));
      if ((actual[i] >= 128) !== (reference[i] >= 128)) coverage++;
    } else rgb += delta ** 2;
  }
  const n = w * h;
  return { rgbPsnr: psnr(rgb, n * 3), alphaPsnr: psnr(alpha, n), rgbaPsnr: psnr(rgb + alpha, n * 4), maxDelta, maxAlphaDelta, coverageMismatch: coverage / n, w, h };
}

// ETC1S -> BC7_M5 uses one subset, separate 2-bit RGB/alpha indices and no rotation.
// Decode alpha only to distinguish target interpolation from FBO readback errors.
// Fail on other modes/rotation instead of guessing a reference for them.
export function bc7Mode5Alpha(blocks, w, h) {
  if (blocks.length !== Math.ceil(w / 4) * Math.ceil(h / 4) * 16) throw Error('BC7 block size mismatch');
  const alpha = new Uint8Array(w * h), weights = [0, 21, 43, 64];
  let offset = 0;
  for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
    let bit = 0;
    const read = n => { let v = 0; for (let i = 0; i < n; i++, bit++) v |= ((blocks[offset + (bit >> 3)] >> (bit & 7)) & 1) << i; return v; };
    if (read(6) !== 32 || read(2) !== 0) throw Error('Expected unrotated BC7 mode 5');
    bit += 42; // Six 7-bit RGB endpoints.
    const a0 = read(8), a1 = read(8);
    bit += 31; // RGB indices, including the one-bit anchor at pixel zero.
    for (let p = 0; p < 16; p++) {
      const weight = weights[read(p === 0 ? 1 : 2)], x = bx + p % 4, y = by + (p >> 2);
      if (x < w && y < h) alpha[y * w + x] = ((64 - weight) * a0 + weight * a1 + 32) >> 6;
    }
    offset += 16;
  }
  return alpha;
}

export function analyseAlpha(actual, reference, w, h, blocks) {
  const expectedAlpha = blocks ? bc7Mode5Alpha(blocks, w, h) : null;
  let softPixels = 0, softSquaredError = 0, hardSquaredError = 0, bc7MaxDelta = 0, bc7Mismatches = 0, premultipliedRgb = 0;
  for (let p = 0; p < w * h; p++) {
    const i = p * 4, a = reference[i + 3], delta = actual[i + 3] - a;
    if (a > 0 && a < 255) { softPixels++; softSquaredError += delta ** 2; } else hardSquaredError += delta ** 2;
    if (expectedAlpha) {
      const d = Math.abs(actual[i + 3] - expectedAlpha[p]);
      bc7MaxDelta = Math.max(bc7MaxDelta, d); if (d) bc7Mismatches++;
    }
    // Diagnostic hypothesis only. The FBO uses NoBlending; alpha association
    // cannot change the alpha channel, regardless of RGB transfer function.
    for (let c = 0; c < 3; c++) premultipliedRgb += (actual[i + c] - Math.round(reference[i + c] * a / 255)) ** 2;
  }
  let edgeBlocks = 0, edgeBlockSquaredError = 0;
  for (let by = 0; by < h; by += 4) for (let bx = 0; bx < w; bx += 4) {
    let min = 255, max = 0, squaredError = 0;
    for (let y = by; y < Math.min(by + 4, h); y++) for (let x = bx; x < Math.min(bx + 4, w); x++) {
      const i = (y * w + x) * 4 + 3, a = reference[i];
      min = Math.min(min, a); max = Math.max(max, a); squaredError += (actual[i] - a) ** 2;
    }
    // Include a soft constant block, or one crossing hard 0/255 coverage.
    if (min !== max || (min > 0 && min < 255)) { edgeBlocks++; edgeBlockSquaredError += squaredError; }
  }
  const total = softSquaredError + hardSquaredError;
  return { softPixels, softFraction: softPixels / (w * h), softSquaredError, hardSquaredError, softErrorFraction: total ? softSquaredError / total : 0,
    edgeBlocks, edgeBlockSquaredError, edgeBlockErrorFraction: total ? edgeBlockSquaredError / total : 0,
    premultipliedRgbPsnr: psnr(premultipliedRgb, w * h * 3),
    bc7Alpha: expectedAlpha ? { maxDelta: bc7MaxDelta, mismatches: bc7Mismatches, pixels: w * h } : null };
}

// X0eFFU measurements, keyed to the exact encoded input and mip, not a class waiver.
// These diagnostic bounds NEVER change scoredPsnr, pass or the RGBA >=45 dB gate.
const grilleFull = 'def456a2103e0d97c47536f9fe2260adba11c04d320c5074e5f813b9e7b74094';
const grilleLite = '0bad3d6cc60648b8999d22e63ba4a91f9d12f167250fd32fa561560abda5088e';
const trimLite = 'cd6b3cdc277f4a9a81b88fb6e7b1ad6dbf6c1734fff0c4296a33da3e1202c88f';
const measuredAlphaCases = new Map([
  ['XD5/door_grille_folding_a/full/0', [grilleFull, 38.75, .00318]],
  ['XD5/door_grille_folding_a/lite/0', [grilleLite, 39.49, .00131]],
  ['XD5/door_grille_folding_a/lite/1', [grilleLite, 39.52, .00058]],
  ['XD5/trim_civic/lite/1', [trimLite, 38.34, .00169]],
  ['XD5/trim_civic/lite/2', [trimLite, 36.64, .00120]],
]);
export function alphaTolerance(row, measured, alpha) {
  const known = measuredAlphaCases.get(`${row.uid}/${row.variant}/${row.level}`);
  if (!known || row.map !== 'albedo' || row.target !== 'BC7' || row.alphaMeaning !== 'cutout' || row.sourceKtx2Sha256 !== known[0]) return null;
  const limits = { alphaPsnrMin: known[1], maxAlphaDelta: 39, coverageMismatchMax: known[2], rgbPsnrMin: 45, gpuBc7AlphaMaxDelta: 0 };
  const withinBounds = measured.alphaPsnr >= limits.alphaPsnrMin && measured.maxAlphaDelta <= limits.maxAlphaDelta && measured.coverageMismatch <= limits.coverageMismatchMax && measured.rgbPsnr >= limits.rgbPsnrMin && alpha.bc7Alpha?.maxDelta === 0;
  return { diagnosticOnly: true, waivesRgbaGate: false, limits, withinBounds,
    reason: 'Measured ETC1S-to-BC7 mode-5 alpha palette approximation versus direct RGBA32; requires byte-exact GPU/BC7 alpha. Soft edges and neighbouring hard alpha texels share a block palette. The RGBA 45 dB verdict remains independent.' };
}

export async function reviewProbe(probeFile) {
  const probe = JSON.parse(await fs.readFile(probeFile, 'utf8')), base = path.dirname(path.resolve(probeFile)), cases = [];
  if (!Array.isArray(probe.nodeComparisons) || !probe.nodeComparisons.length) throw Error('No stored comparisons to review');
  for (const row of probe.nodeComparisons) {
    if (!row.readback) throw Error(`No stored readback: ${row.uid}/${row.variant}/L${row.level}; aggregate PSNR cannot establish the cause`);
    const read = async key => {
      const record = row.readback[key]; if (!record) return undefined;
      const file = path.resolve(base, record.path);
      if (!file.startsWith(base + path.sep)) throw Error('Unsafe readback path');
      const bytes = gunzipSync(await fs.readFile(file));
      if (createHash('sha256').update(bytes).digest('hex') !== record.sha256) throw Error(`Readback hash mismatch: ${record.path}`);
      return bytes;
    };
    const actual = await read('gpu'), reference = await read('rgba32'), blocks = await read('bc7');
    const measured = comparePixels(actual, reference, row.w, row.h);
    const pass = measured.rgbaPsnr >= 45 && (!['cutout', 'coverage'].includes(row.alphaMeaning) || measured.coverageMismatch <= .01);
    // A replay must reproduce the saved verdict as well as all primary metrics.
    for (const k of ['rgbPsnr', 'alphaPsnr', 'rgbaPsnr', 'maxDelta', 'coverageMismatch']) if (measured[k] !== Number(row[k])) throw Error(`Stored metric mismatch: ${row.uid}/${k}`);
    if (pass !== row.pass) throw Error(`Stored verdict mismatch: ${row.uid}`);
    const alpha = analyseAlpha(actual, reference, row.w, row.h, blocks);
    cases.push({ uid: row.uid, map: row.map, profile: row.profile, variant: row.variant, level: row.level, target: row.target, ...measured, pass, alpha, alphaTolerance: alphaTolerance(row, measured, alpha) });
  }
  return { source: path.resolve(probeFile), gate: { rgbaPsnr: 45, coverageMismatch: .01 }, cases, passed: cases.filter(c => c.pass).length, failed: cases.filter(c => !c.pass).length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), get = key => args[args.indexOf(key) + 1];
  if (!args.includes('--probe') || !args.includes('--out')) throw Error('Usage: --probe probe.json --out review.json [--annotated-probe probe.annotated.json]');
  const review = await reviewProbe(get('--probe'));
  const json = value => JSON.stringify(value, (_k, v) => v === Infinity ? 'Infinity' : v, 2) + '\n';
  await fs.writeFile(get('--out'), json(review));
  if (args.includes('--annotated-probe')) {
    const probe = JSON.parse(await fs.readFile(get('--probe'), 'utf8'));
    probe.nodeComparisons.forEach((row, i) => { row.alphaDiagnostic = review.cases[i].alpha; row.alphaTolerance = review.cases[i].alphaTolerance; });
    await fs.writeFile(get('--annotated-probe'), json(probe));
  }
  for (const c of review.cases) console.log(`${c.pass ? 'PASS' : 'FAIL'} ${c.profile ?? 'array'} ${c.uid} ${c.map} ${c.variant}/L${c.level} RGBA=${c.rgbaPsnr.toFixed(3)} alpha=${c.alphaPsnr.toFixed(3)} BC7-alpha-max=${c.alpha.bc7Alpha?.maxDelta ?? 'n/a'}`);
  if (review.failed) process.exitCode = 1;
}
