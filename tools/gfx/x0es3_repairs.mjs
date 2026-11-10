// Offline X0eS3 candidates. These operations do not grant publication approval.
import { gaussian, toLinear, toSRGB } from './texproc.mjs';
import { quiltSeams, rigidDrainSeams, minimumErrorCut } from './make_seamless.mjs';
import { groutGridMetrics } from './grout_grid.mjs';

const wrap = (x, n) => (x % n + n) % n;
const clampByte = v => Math.max(0, Math.min(255, Math.round(v)));
const luma = (data, p) => .2126 * data[p * 4] + .7152 * data[p * 4 + 1] + .0722 * data[p * 4 + 2];
function closeWrap(image) {
  const { w, h, data } = image;
  for (let y = 0; y < h; y++) data.copyWithin(y * w * 4, (y * w + w - 1) * 4, (y * w + w) * 4);
  data.copyWithin(0, (h - 1) * w * 4, h * w * 4);
  return image;
}

// Keep slab interiors in their original coordinates: a global resample changes
// every pebble. Only the joint centers are snapped to an integer pitch count.
// Phase-constrained DP cuts select continuous whole-pitch donors at the wrap.
// Repoint the narrow mortar trough and match its shoulders to neighbouring slab
// tone. The shoulder correction scales RGB; it does not blur gravel detail.
export function repairStone(source, { band = 256, radius = 11, mortar = 85 } = {}) {
  const { w, h } = source, scale = Math.min(w, h) / 2048;
  const grid = groutGridMetrics(source);
  if (!grid.detected) throw Error('Stone needs a measured grout grid');
  if (!Number.isInteger(radius) || radius < 2 || radius > 24 || !Number.isFinite(mortar) || mortar < 0 || mortar > 255) throw Error('Invalid mortar repair');
  const periods = grid.axes.map((axis, i) => ({ repeats: axis.positions.length, snapped: (i ? h : w) / axis.positions.length }));
  const quilt = quiltSeams(source, { band, groutPeriods: periods, mortarWeight: 0 });
  const data = new Uint8Array(quilt.image.data), joints = [];
  for (let axis = 0; axis < 2; axis++) {
    const n = axis ? h : w, lines = axis ? w : h, pitch = periods[axis].snapped;
    const old = grid.axes[axis].positions.map(p => p * n / 1024);
    const phase = old.reduce((sum, p, i) => sum + p - i * pitch, 0) / old.length;
    const pixel = (u, v) => axis ? wrap(u, h) * w + v : v * w + wrap(u, w);
    const lum = Float32Array.from({ length: w * h }, (_, p) => luma(data, p));
    const low = gaussian(lum, w, h, 12 * scale, true), before = new Uint8Array(data);
    const outer = Math.max(1, Math.round(36 * scale)), shoulder = 26 * scale, width = radius * scale;
    for (let j = 0; j < old.length; j++) {
      const center = Math.round(phase + j * pitch);
      joints.push({ axis, center: wrap(center, n), pitch, radius: width });
      for (let v = 0; v < lines; v++) for (let u = -outer; u <= outer; u++) {
        const p = pixel(center + u, v), distance = Math.abs(u);
        if (distance < width) {
          const target = mortar + (160 - mortar) * distance / width;
          for (let c = 0; c < 3; c++) data[p * 4 + c] = clampByte(target + 3 - c * 3);
        } else {
          const fade = distance < shoulder ? 1 : (outer - distance) / (outer - shoulder);
          const target = lum[p] + (low[pixel(center + outer, v)] + low[pixel(center - outer, v)] - 2 * low[p]) * .5 * fade;
          const gain = toLinear(Math.max(0, target) / 255) / Math.max(1e-9, toLinear(lum[p] / 255));
          for (let c = 0; c < 3; c++) data[p * 4 + c] = clampByte(255 * toSRGB(toLinear(before[p * 4 + c] / 255) * gain));
        }
      }
    }
  }
  return { image: closeWrap({ ...source, data }), cuts: quilt.cuts, periods, joints,
    operations: { method: 'quilt-repoint', band, stone: true, radius, mortar, wholeImageFilter: false, seamFeather: 1 } };
}

// Restore concrete at the vacated source strip using two independent DP cuts.
// Score one complete translated donor, never select unrelated pixels by colour.
// The new drain remains the original, rigid 120px strip at ORIGINAL x=355.5.
export function repairMarket(source, { band = 256, concreteOffset = 432 } = {}) {
  const { w, h } = source;
  if (w !== 2048 || h !== 2048) throw Error('Market recipe requires the approved 2048px source');
  if (!Number.isInteger(concreteOffset) || concreteOffset < -1270 || concreteOffset > w - 1515 || Math.abs(concreteOffset) < 245) throw Error('Concrete donor overlaps the drain or image boundary');
  const repair = rigidDrainSeams(source, { band, sourceX: 1333, stripWidth: 120, offsetX: -1037 });
  const paths = [];
  for (const start of [1270, 1435]) {
    const cost = new Float64Array(80 * h);
    for (let y = 0; y < h; y++) for (let u = 0; u < 80; u++) {
      const p = (y * w + start + u) * 4, q = p + concreteOffset * 4;
      for (let c = 0; c < 3; c++) cost[y * 80 + u] += (source.data[p + c] - source.data[q + c]) ** 2;
    }
    paths.push(Int32Array.from(minimumErrorCut(cost, 80, h).cut, u => u + start));
  }
  const data = repair.image.data;
  for (let y = 0; y < h; y++) for (let x = 1270; x < 1515; x++) {
    const selected = x >= Math.min(paths[0][y], 1333) && x <= Math.max(paths[1][y], 1452);
    const p = (y * w + x) * 4, q = ((y === 0 ? h - 1 : y) * w + x + (selected ? concreteOffset : 0)) * 4;
    data.set(source.data.subarray(q, q + 4), p);
  }
  return { image: closeWrap(repair.image), cuts: [...repair.cuts, { axis: 0, donor: { dx: concreteOffset, dy: 0 },
    left: Array.from(paths[0]), right: Array.from(paths[1]), mandatoryRemoval: [1333, 1453] }], strip: repair.strip,
    operations: { method: 'rigid-drain', band, sourceX: 1333, stripWidth: 120, offsetX: -1037,
      originalCenter: 355.5, drainWidth: 76, concreteOffset, seamFeather: 1 } };
}
