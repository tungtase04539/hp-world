import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { sha256, jsonBytes } from '../nqocq2/bundle.mjs';
import { copyClothSurface } from '../nqocq2/texture.mjs';

const median = values => { const a = [...values].sort((x, y) => x - y); return a[Math.floor((a.length - 1) / 2)]; };

export function freezeThreshold({ area, healthy, defects, minimum = 1000 }) {
  if (!Number.isInteger(area) || area < minimum || !healthy?.length || !defects?.length ||
    [...healthy, ...defects].some(r => r.length !== 3 || r.some(v => !Number.isFinite(v) || v < 0 || v > 1)))
    throw Error('NQOCQ3 three BASE repeats and nonempty healthy/defect controls required');
  const cmax = Math.max(...healthy.flat()), variability = healthy.flatMap(r => r.map(v => Math.abs(v - median(r))));
  const mad = median(variability), threshold = Math.max(1 / area, cmax + 3 * mad);
  const healthyPass = healthy.every(r => r.every(v => v <= threshold));
  const defectsFail = defects.every(r => r.every(v => v > threshold));
  return { pass: threshold <= .005 && healthyPass && defectsFail, area, cmax, mad, threshold, healthyPass, defectsFail,
    healthy, defects, formula: 'max(1/A, Cmax + 3*MAD); BASE only; no averaging across affected crops' };
}

export function residualGate({ baseline, final, threshold, witnesses, healthyDelta, noise }) {
  const finite = [baseline, final, threshold, healthyDelta, noise].every(Number.isFinite);
  const residualReduction = finite && baseline > 0 ? 1 - final / baseline : null;
  return { pass: finite && baseline > threshold && final <= threshold && residualReduction >= .8 && witnesses === 0 &&
    healthyDelta <= noise, residualReduction, baseline, final, threshold, witnesses, healthyDelta, noise };
}

// Source rectangles are annotations on the owner JPEG, before any R1 or
// proposed texture is inspected. The accented glyphs also have separate ink IDs.
export const GLYPHS = Object.freeze([
  ...['T', 'R', 'Ư', 'Ờ', 'N', 'G', 'T', 'H', 'P', 'T'].map((text, i) => ({ text, line: 0,
    rect: [[152,164],[166,180],[183,199],[201,223],[226,243],[246,268],[277,289],[291,307],[311,324],[325,337]][i] })),
  ...['N', 'G', 'Ô', 'Q', 'U', 'Y', 'Ề', 'N'].map((text, i) => ({ text, line: 1,
    rect: [[155,175],[178,196],[199,217],[229,247],[250,268],[270,288],[290,309],[309,329]][i] })),
]);
export const glyphColour = id => [32 + (id % 4) * 64, 32 + (Math.floor(id / 4) % 4) * 64, 32 + Math.floor(id / 16) * 64];

export async function cleanMaster(bytes) {
  const sharp = getSharp(), { data, info } = await sharp(bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== 468 || info.height !== 337) throw Error('NQOCQ3 owner master dimensions/annotations mismatch');
  const { width, height } = info, rgba = Buffer.from(data), seen = new Uint8Array(width * height), queue = [];
  const white = i => Math.min(...data.subarray(i * 4, i * 4 + 3)) >= 235 &&
    Math.max(...data.subarray(i * 4, i * 4 + 3)) - Math.min(...data.subarray(i * 4, i * 4 + 3)) <= 20;
  const seed = i => { if (!seen[i] && white(i)) { seen[i] = 1; queue.push(i); } };
  for (let x = 0; x < width; x++) { seed(x); seed((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { seed(y * width); seed(y * width + width - 1); }
  for (let p = 0; p < queue.length; p++) {
    const i = queue[p], x = i % width, y = Math.floor(i / width); rgba[i * 4 + 3] = 0;
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) if (x + dx >= 0 && x + dx < width && y + dy >= 0 && y + dy < height) seed(i + dy * width + dx);
  }
  const glyphs = GLYPHS.map((g, i) => ({ ...g, id: i + 1, sourcePixels: 0 })), labels = Buffer.alloc(data.length);
  for (let i = 0; i < width * height; i++) {
    labels[i * 4 + 3] = 255;
    const x = i % width, y = Math.floor(i / width), [r,g,b] = data.subarray(i * 4, i * 4 + 3);
    if (!(r > 130 && r > g * 1.8 && r > b * 1.8)) continue;
    const row = glyphs.find(v => x >= v.rect[0] && x < v.rect[1] && (v.line === 0 ? y >= 146 && y < 188 : y >= 189 && y < 238));
    if (row) { labels.set(glyphColour(row.id), i * 4); row.sourcePixels++; }
  }
  if (glyphs.some(g => !g.sourcePixels)) throw Error('NQOCQ3 empty owner glyph annotation');
  const png = await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toBuffer();
  return { rgba, width, height, labels, png, glyphs, metrics: {
    ownerSha256: sha256(bytes), pngSha256: sha256(png), removedBorderPixels: queue.length, glyphs,
    meanDeltaE00: 0, aspectErrorPct: 0, method: 'independent border-connected alpha removal; every retained owner RGB unchanged; no redraw/retype/recolour',
  } };
}

// This is the BASE-only ideal projection, not a release repair. It uses the
// largest permitted uniform scale and the original R1 surface/skin/UV arrays.
export function projectIdeal(rgba, anatomy, master, charts, { scale = 1.15, t = .40, frozenRegion, frozenSkin } = {}) {
  const { width, height } = anatomy, n = width * height;
  if (rgba.length !== n * 4 || charts.length !== n || scale < 1 || scale > 1.15) throw Error('NQOCQ3 ideal dimensions/scale');
  const widthM = .105 * scale, heightM = .075 * scale, frame = anatomy.arms.right;
  const center = frame.start.map((v, k) => v + frame.down[k] * frame.length * t), clean = Buffer.from(rgba), out = Buffer.from(rgba);
  const labels = Buffer.alloc(rgba.length), support = Buffer.alloc(rgba.length), footprint = new Uint8Array(n), uvMaster = new Int32Array(n).fill(-1);
  const dot = (a, b) => a.reduce((s, v, k) => s + v * b[k], 0), aspect = master.width / master.height;
  // Uniform physical scale with a small vertical pad; owner aspect is exact.
  const artWidthM = Math.min(widthM, heightM * aspect), artHeightM = artWidthM / aspect;
  const topPadM = (heightM - artHeightM) / 2;
  for (let i = 0; i < n; i++) {
    labels[i * 4 + 3] = support[i * 4 + 3] = 255;
    if (!anatomy.island[i] || !frozenRegion?.[i] || frozenSkin?.[i]) continue;
    const d = [anatomy.x[i], anatomy.y[i], anatomy.z[i]].map((v,k) => v - center[k]);
    const u = dot(d, frame.front) / artWidthM + .5, v = (dot(d, frame.down) + heightM / 2 - topPadM) / artHeightM;
    if (u < -.30 || u > 1.30 || v < -.85 || v > 1.50 || dot(d, frame.lateral) < 0 ||
      dot([anatomy.nx[i], anatomy.ny[i], anatomy.nz[i]], frame.lateral) <= .5) continue;
    footprint[i] = 1;
    if (u >= 0 && u < 1 && v >= 0 && v < 1) uvMaster[i] = Math.floor(v * master.height) * master.width + Math.floor(u * master.width);
  }
  // Freeze original same-chart donor indices before compositing owner pixels.
  const changes = [], missingDonors = [];
  for (const region of new Set(frozenRegion)) {
    if (!region) continue;
    const destination = Uint8Array.from(footprint, (v,i) => Number(v && frozenRegion[i] === region));
    if (!destination.some(Boolean)) continue;
    const donor = Uint8Array.from(frozenRegion, (v,i) => Number(v === region && !footprint[i] && !frozenSkin[i]));
    const copied = copyClothSurface(rgba, anatomy, destination, donor);
    for (const [i,j] of copied.changes) { rgba.copy(clean, i*4, j*4, j*4+3); changes.push([i,j,charts[i]===charts[j]?'same-chart':'verified-frozen-cloth-region']); }
  }
  clean.copy(out);
  for (let i = 0; i < n; i++) if (uvMaster[i] >= 0) {
    const j = uvMaster[i] * 4, alpha = master.rgba[j + 3] / 255;
    for (let k = 0; k < 3; k++) {
      out[i * 4 + k] = Math.round(clean[i * 4 + k] * (1 - alpha) + master.rgba[j + k] * alpha);
      labels[i * 4 + k] = master.labels[j + k]; support[i * 4 + k] = master.rgba[j + 3];
    }
  }
  return { rgba: out, clean, labels, support, changes, metrics: {
    physicalM: [widthM, heightM], artPhysicalM: [artWidthM, artHeightM], scale, t, aspectErrorPct: 0, gapM: 0,
    missingDonors: missingDonors.length, donorLogSha256: sha256(jsonBytes(changes)),
    donorScope: 'BASE ideal only: original verified frozen cloth regions; cross-chart donors explicitly logged, not a release chart/mip proof',
    purpose: 'BASE ideal feasibility only; no candidate or publication bytes',
  } };
}

export function nativeGlyphMetrics({ rgba, width, height }, glyphs) {
  if (rgba.length !== width * height * 4 || width !== 1280 || height !== 720) throw Error('NQOCQ3 native 1280x720 glyph plate required');
  const masks = glyphs.map(() => []);
  for (let i = 0; i < width * height; i++) {
    const rgb = rgba.subarray(i * 4, i * 4 + 3);
    const g = glyphs.find(g => glyphColour(g.id).every((v,k) => Math.abs(v - rgb[k]) <= 1));
    if (g) masks[g.id - 1].push(i);
  }
  const rows = glyphs.map((g, k) => {
    const ids = masks[k], set = new Set(ids);
    if (!ids.length) return { ...g, supportPixels: 0, bbox: null, lineHeightPx: 0, strokePx: 0 };
    const xs = ids.map(i => i % width), ys = ids.map(i => Math.floor(i / width)), strokes = [];
    for (const i of ids) {
      let horizontal = 1, vertical = 1;
      for (const step of [-1, 1]) for (let n = 1; n <= 32 && Math.floor((i + step * n) / width) === Math.floor(i / width) && set.has(i + step * n); n++) horizontal++;
      for (const step of [-width, width]) for (let n = 1; n <= 32 && set.has(i + step * n); n++) vertical++;
      strokes.push(Math.min(horizontal, vertical));
    }
    return { ...g, supportPixels: ids.length, bbox: [Math.min(...xs), Math.min(...ys), Math.max(...xs) + 1, Math.max(...ys) + 1],
      lineHeightPx: Math.max(...ys) - Math.min(...ys) + 1, strokePx: median(strokes) };
  });
  return { pass: rows.every(r => r.supportPixels > 0 && r.lineHeightPx >= 2 && r.strokePx >= 1), glyphs: rows,
    missing: rows.filter(g => !g.supportPixels).map(g => g.line + ':' + g.text + ':' + g.id),
    method: 'native glyph-ID plate on same R1 surface and 1m camera; row/column run thickness; no upscaled measurement',
    readable: null, note: 'Nonempty glyph support is necessary; this measurement alone cannot approve native readability.' };
}
