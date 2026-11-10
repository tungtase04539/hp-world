// Offline X0eS3 candidates. These operations do not grant publication approval.
import { gaussian, toLinear, toSRGB } from './texproc.mjs';
import { quiltSeams, rigidDrainSeams, minimumErrorCut, halfOffset } from './make_seamless.mjs';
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
export function repairStone(source, { band = 256, radius = 12, coreRadius = 2,
  mortar = [109, 100, 87], shoulderRGB = [175, 161, 143] } = {}) {
  const { w, h } = source, scale = Math.min(w, h) / 2048;
  const grid = groutGridMetrics(source);
  if (!grid.detected) throw Error('Stone needs a measured grout grid');
  const rgb = a => Array.isArray(a) && a.length === 3 && a.every(v => Number.isFinite(v) && v >= 0 && v <= 255);
  if (!Number.isInteger(radius) || radius < 2 || radius > 24 || !Number.isFinite(coreRadius) || coreRadius < 0 || coreRadius >= radius || !rgb(mortar) || !rgb(shoulderRGB)) throw Error('Invalid mortar repair');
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
          // Warm brown hue and a broad trough, measured from the approved
          // source. The old neutral triangle made the joint look thin/grey.
          const t = Math.max(0, (distance - coreRadius * scale) / (width - coreRadius * scale));
          for (let c = 0; c < 3; c++) data[p * 4 + c] = clampByte(mortar[c] * (1 - t) + shoulderRGB[c] * t);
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
    operations: { method: 'quilt-repoint', band, stone: true, radius, coreRadius, mortar, shoulderRGB, wholeImageFilter: false, seamFeather: 1 } };
}

// Restore concrete at the vacated source strip using two independent DP cuts.
// Score one complete translated donor, never select unrelated pixels by colour.
// The new drain remains the original, rigid 120px strip at ORIGINAL x=355.5.
export function repairMarket(source, { band = 256, concreteOffset = -960, feather = 16 } = {}) {
  const { w, h } = source;
  if (w !== 2048 || h !== 2048) throw Error('Market recipe requires the approved 2048px source');
  if (!Number.isInteger(feather) || feather < 1 || feather > 32) throw Error('Invalid donor feather');
  if (!Number.isInteger(concreteOffset) || concreteOffset < -1270 + feather || concreteOffset > w - 1515 - feather || Math.abs(concreteOffset) < 245 + feather) throw Error('Concrete donor overlaps the drain or image boundary');
  const repair = rigidDrainSeams(source, { band, sourceX: 1333, stripWidth: 120, offsetX: -1037 });
  const paths = [];
  for (const [start, width] of [[1270, 63], [1453, 62]]) {
    const cost = new Float64Array(width * h);
    for (let y = 0; y < h; y++) for (let u = 0; u < width; u++) {
      const p = (y * w + start + u) * 4, q = p + concreteOffset * 4;
      for (let c = 0; c < 3; c++) cost[y * width + u] += (source.data[p + c] - source.data[q + c]) ** 2;
    }
    paths.push(Int32Array.from(minimumErrorCut(cost, width, h).cut, u => u + start));
  }
  const data = repair.image.data;
  for (let y = 0; y < h; y++) for (let x = 1270 - feather; x < 1515 + feather; x++) {
    // The entire old drain is donor-only. Fade OUTSIDE it, around the cut,
    // so softened rectangular edges cannot leave translucent slot ghosts.
    const left = Math.min(paths[0][y], 1333 - feather), right = Math.max(paths[1][y], 1452 + feather);
    const distance = Math.min(x - left, right - x);
    const t = Math.max(0, Math.min(1, (distance + feather) / (2 * feather))), blend = t * t * (3 - 2 * t);
    const p = (y * w + x) * 4, q = p + concreteOffset * 4;
    for (let c = 0; c < 3; c++) data[p + c] = clampByte(source.data[p + c] * (1 - blend) + source.data[q + c] * blend);
  }
  return { image: closeWrap(repair.image), cuts: [...repair.cuts, { axis: 0, donor: { dx: concreteOffset, dy: 0 },
    left: Array.from(paths[0]), right: Array.from(paths[1]), feather, mandatoryRemoval: [1333, 1453] }], strip: repair.strip,
    operations: { method: 'rigid-drain', band, sourceX: 1333, stripWidth: 120, offsetX: -1037,
      originalCenter: 355.5, drainWidth: 76, concreteOffset, donorFeather: feather, seamFeather: 1 } };
}

// Re-detect the rail troughs on THIS image (including processed/decoded pixels).
// Clamp can erase the old signed-edge response. Locate the two full-height
// troughs, then trace their paired curvature over the original wide search.
// No path smoothing, forced center, source mask or excluded scanlines.
export function redetectDrainRails(image, { center, width, search = 48, radius = 32 } = {}) {
  const { w, h, data } = image, scale = w / 2048;
  const step = Math.max(1, Math.round(2 * scale)), calibration = Math.max(2, Math.round(5 * scale));
  if (!Number.isInteger(w) || !Number.isInteger(h) || data?.length !== w * h * 4 ||
    ![center, width].every(Number.isFinite) || width < 4 || !Number.isInteger(search) || search < 3 ||
    !Number.isInteger(radius) || radius < 0 || radius * 2 >= h ||
    center - width / 2 - search - calibration - step < 0 || center + width / 2 + search + calibration + step >= w) throw Error('Invalid drain redetection');
  const a = halfOffset(image), left = Math.round(center - width / 2), right = Math.round(center + width / 2);
  const x0 = left - search - calibration, x1 = right + search + calibration, curves = [], projection = [];
  for (let x = x0; x <= x1; x++) {
    const raw = Float64Array.from({ length: h }, (_, y) => luma(a.data, y * w + x - step) + luma(a.data, y * w + x + step) - 2 * luma(a.data, y * w + x));
    const values = new Float64Array(h); let sum = 0;
    for (let dy = -radius; dy <= radius; dy++) sum += raw[wrap(dy, h)];
    for (let y = 0; y < h; y++) { values[y] = sum / (2 * radius + 1); sum += raw[wrap(y + radius + 1, h)] - raw[wrap(y - radius, h)]; }
    curves.push(values); projection.push(values.reduce((a, b) => a + b, 0) / h);
  }
  const rails = [left, right].map(nominal => {
    let best = nominal;
    for (let x = nominal - calibration; x <= nominal + calibration; x++) if (projection[x - x0] > projection[best - x0]) best = x;
    return best;
  });
  let maxDeviation = 0, minStrength = Infinity;
  const centers = [];
  for (let y = 0; y < h; y++) {
    const score = dx => curves[rails[0] + dx - x0]?.[y] + curves[rails[1] + dx - x0]?.[y];
    let best = 0;
    for (let dx = -search; dx <= search; dx++) if (score(dx) > score(best)) best = dx;
    const peak = score(best), l = score(best - 1), r = score(best + 1), denominator = l - 2 * peak + r;
    const fraction = Number.isFinite(denominator) && denominator < 0 ? .5 * (l - r) / denominator : 0;
    const position = (rails[0] + rails[1]) / 2 + best + fraction;
    centers.push(position); minStrength = Math.min(minStrength, peak); maxDeviation = Math.max(maxDeviation, Math.abs(position - center));
  }
  const detected = minStrength > 1, max = 2 * scale;
  return { center, width, measuredRails: rails, measuredWidth: rails[1] - rails[0], search, radius,
    frame: 'half-offset', method: 're-detected paired rail troughs; periodic vertical box; parabolic peak',
    centers, minStrength, detected, maxDeviation, max, pass: detected && maxDeviation <= max };
}
