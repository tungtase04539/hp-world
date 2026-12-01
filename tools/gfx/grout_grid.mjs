// Image-only structural gate. Coordinates/tolerances are in a 1024px tile;
// source, processed and decoded albedo must all be checked independently.
export const GROUT_MAX_PX = 2;
export const GROUT_REFERENCE_SIZE = 1024;
const wrap = (x, n) => (x % n + n) % n;
const distance = (a, b, n) => Math.min(Math.abs(a - b), n - Math.abs(a - b));
// Centroid of the connected half-height peak avoids one-pixel toggles on a
// wide/flat grout trough. Grain cannot choose an arbitrary side of that trough.
function peakCenter(values, peak, radius, circular = true) {
  const at = i => circular ? values[wrap(i, values.length)] : (values[i] ?? -Infinity);
  const threshold = at(peak) / 2;
  let sum = 0, weight = 0;
  const add = i => { const w = at(i) - threshold; sum += (i - peak) * w; weight += w; };
  add(peak);
  for (const sign of [-1, 1]) for (let d = 1; d <= radius && at(peak + sign * d) > threshold; d++) add(peak + sign * d);
  return weight > 0 ? peak + sum / weight : peak;
}
function box(values, radius) {
  const n = values.length, out = new Float64Array(n);
  let sum = 0;
  for (let j = -radius; j <= radius; j++) sum += values[wrap(j, n)];
  for (let i = 0; i < n; i++) {
    out[i] = sum / (radius * 2 + 1);
    sum += values[wrap(i + radius + 1, n)] - values[wrap(i - radius, n)];
  }
  return out;
}
function longestCircularRun(missing) {
  let run = 0, longest = 0;
  for (let i = 0; i < 2 * missing.length; i++) {
    run = missing[i % missing.length] ? run + 1 : 0;
    longest = Math.max(longest, Math.min(run, missing.length));
  }
  return longest;
}
function axisProfile(luma, w, h, axis) {
  const n = axis ? h : w, lines = axis ? w : h, scale = n / GROUT_REFERENCE_SIZE;
  const pixel = (u, v) => axis ? u * w + v : v * w + u;
  const radius = Math.max(1, Math.round(scale)), flank = Math.max(3, Math.round(12 * scale));
  const profile = new Float64Array(n);
  for (let u = 0; u < n; u++) for (let v = 0; v < lines; v++) profile[u] += luma[pixel(u, v)] / lines;
  const smoothed = box(profile, radius);
  const contrast = Array.from(smoothed, (value, u) => (smoothed[wrap(u - flank, n)] + smoothed[wrap(u + flank, n)]) / 2 - value);
  const peaks = [];
  // 12 luma8 levels of full-line contrast rejects broad tile-colour changes
  // and aggregate noise. A required stone grid cannot opt out when absent.
  for (let u = 0; u < n; u++) if (contrast[u] >= 12 && contrast[u] >= contrast[wrap(u - 1, n)] && contrast[u] > contrast[wrap(u + 1, n)]) peaks.push(u);
  const positions = [];
  for (const u of peaks.sort((a, b) => contrast[b] - contrast[a] || a - b)) if (positions.every(v => distance(u, v, n) > flank * 2)) positions.push(wrap(peakCenter(contrast, u, Math.ceil(6 * scale)), n));
  positions.sort((a, b) => a - b);
  const gaps = positions.map((u, i) => (wrap(positions[(i + 1) % positions.length] - u, n) || n) / scale);
  const pitch = positions.length ? GROUT_REFERENCE_SIZE / positions.length : null;
  return { axis, n, lines, scale, radius, flank, pixel, positions, contrast, profile: Array.from(profile), gaps, pitch };
}

/** Detect straight, dark, axis-aligned grout; diagonal/segmented patterns are
 * explicitly N/A only when required=false. No stored pass flag is trusted.
 * Every circular pitch (including the wrap) is checked, never its average.
 * Each detected joint is then traced at EVERY scanline, including tile edges
 * and arbitrary internal quilt cuts. Perpendicular joint intersections are
 * masked by 12 reference pixels, where both flank samples are themselves grout.
 */
export function groutGridMetrics(image, { required = true } = {}) {
  const { w, h, data } = image;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 32 || h < 32 || data?.length !== w * h * 4) throw Error('Expected RGBA image >=32x32');
  const luma = Float32Array.from({ length: w * h }, (_, p) => .2126 * data[p * 4] + .7152 * data[p * 4 + 1] + .0722 * data[p * 4 + 2]);
  const projections = [0, 1].map(axis => axisProfile(luma, w, h, axis));
  const axes = projections.map((p, axis) => {
    const other = projections[1 - axis], traceRadius = Math.max(1, Math.round(8 * other.scale));
    const search = Math.max(1, Math.ceil(6 * p.scale));
    const joints = p.positions.map(center => {
      const traces = [], centerIndex = Math.round(center);
      for (let offset = -search; offset <= search; offset++) {
        const u = wrap(centerIndex + offset, p.n), values = new Float64Array(p.lines);
        for (let v = 0; v < p.lines; v++) {
          let mid = 0, sides = 0;
          for (let d = -p.radius; d <= p.radius; d++) {
            mid += luma[p.pixel(wrap(u + d, p.n), v)];
            sides += (luma[p.pixel(wrap(u + d - p.flank, p.n), v)] + luma[p.pixel(wrap(u + d + p.flank, p.n), v)]) / 2;
          }
          values[v] = (sides - mid) / (2 * p.radius + 1);
        }
        traces.push(box(values, traceRadius));
      }
      const missing = new Uint8Array(p.lines), centers = new Array(p.lines).fill(null);
      let maxDeviation = 0, minContrast = Infinity, checked = 0;
      for (let v = 0; v < p.lines; v++) {
        if (other.positions.some(u => distance(v, u, p.lines) <= 12 * other.scale)) continue;
        let best = search;
        for (let i = 0; i < traces.length; i++) if (traces[i][v] > traces[best][v] + 1e-7 || Math.abs(traces[i][v] - traces[best][v]) <= 1e-7 && Math.abs(i - search) < Math.abs(best - search)) best = i;
        const strength = traces[best][v];
        checked++; minContrast = Math.min(minContrast, strength);
        if (strength < 6) missing[v] = 1;
        else { centers[v] = centerIndex + peakCenter(traces.map(t => t[v]), best, search, false) - search; maxDeviation = Math.max(maxDeviation, Math.abs(centers[v] - center) / p.scale); }
      }
      const maxMissingRun = longestCircularRun(missing) / other.scale;
      const edgeDeviation = centers[0] == null || centers.at(-1) == null ? null : Math.abs(centers[0] - centers.at(-1)) / p.scale;
      return { center: center / p.scale, checked, minContrast: checked ? minContrast : null, maxDeviation, maxMissingRun, edgeDeviation,
        pass: checked > 0 && maxMissingRun <= GROUT_MAX_PX && maxDeviation <= GROUT_MAX_PX && (edgeDeviation == null || edgeDeviation <= GROUT_MAX_PX) };
    });
    const maxPitchError = p.gaps.length ? Math.max(...p.gaps.map(g => Math.abs(g - p.pitch))) : null;
    return { axis: axis ? 'v' : 'u', positions: p.positions.map(u => u / p.scale), gaps: p.gaps, pitch: p.pitch,
      maxPitchError, projection: p.profile, joints,
      periodic: p.positions.length >= 2 && maxPitchError <= GROUT_MAX_PX,
      continuous: joints.length >= 2 && joints.every(j => j.pass) };
  });
  const patch = (x, y) => {
    let sum = 0, count = 0;
    for (let dy = -projections[1].radius; dy <= projections[1].radius; dy++) for (let dx = -projections[0].radius; dx <= projections[0].radius; dx++) {
      sum += luma[wrap(Math.round(y) + dy, h) * w + wrap(Math.round(x) + dx, w)]; count++;
    }
    return sum / count;
  };
  // At intersections the flank trace is masked. Check the junction itself
  // against the four slab interiors, including corners of the repeated tile.
  const intersections = projections[0].positions.flatMap(x => projections[1].positions.map(y => {
    let outside = 0;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) outside += patch(x + sx * projections[0].flank, y + sy * projections[1].flank) / 4;
    const contrast = outside - patch(x, y);
    return { x: x / projections[0].scale, y: y / projections[1].scale, contrast, pass: contrast >= 6 };
  }));
  const detected = axes.every(a => a.positions.length >= 2), applicable = required || detected;
  return { method: 'circular luma projection + every-scanline joint trace/1', referenceSize: GROUT_REFERENCE_SIZE, maxPx: GROUT_MAX_PX,
    required, applicable, detected, reason: applicable ? null : 'no straight axis-aligned grout grid (diagonal or segmented motif)', axes, intersections,
    pass: applicable ? detected && axes.every(a => a.periodic && a.continuous) && intersections.every(j => j.pass) : null };
}

// Retain numeric evidence while keeping projections out of runtime metadata.
export function groutGridSummary(metrics) {
  return { ...metrics, axes: metrics.axes.map(({ projection, ...axis }) => axis) };
}

export function groutGridPass(metrics, { required = true } = {}) {
  if (!metrics || metrics.referenceSize !== GROUT_REFERENCE_SIZE || metrics.maxPx !== GROUT_MAX_PX) return false;
  if (!required && metrics.applicable === false && metrics.detected === false && metrics.pass === null && metrics.axes?.length === 2 && metrics.axes.some(a => a.positions.length < 2)) return true;
  return metrics.applicable === true && metrics.detected === true && metrics.pass === true && metrics.axes?.length === 2 &&
    metrics.intersections?.length === metrics.axes[0].positions.length * metrics.axes[1].positions.length && metrics.intersections.every(j => Number.isFinite(j.contrast) && j.contrast >= 6) && metrics.axes.every(a =>
    a.positions.length >= 2 && a.gaps.length === a.positions.length && Math.abs(a.pitch - GROUT_REFERENCE_SIZE / a.positions.length) < 1e-9 &&
    a.gaps.every(g => Number.isFinite(g) && Math.abs(g - a.pitch) <= GROUT_MAX_PX) &&
    a.joints.length === a.positions.length && a.joints.every(j => j.checked > 0 && Number.isFinite(j.maxDeviation) && j.maxDeviation >= 0 && j.maxDeviation <= GROUT_MAX_PX &&
      Number.isFinite(j.maxMissingRun) && j.maxMissingRun >= 0 && j.maxMissingRun <= GROUT_MAX_PX && (j.edgeDeviation === null || Number.isFinite(j.edgeDeviation) && j.edgeDeviation >= 0 && j.edgeDeviation <= GROUT_MAX_PX)));
}
