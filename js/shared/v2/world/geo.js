import { freezeData, ruleError, ruleFunction } from '../econ.js';

/** Shared metre-space helpers. Inputs are borrowed, returned data is owned/frozen. */
export const validNow = Object.freeze(ms => Number.isSafeInteger(ms) && ms >= 0 && ms < 8e15);
export const mod = ruleFunction((n, d) => Number.isFinite(n) && Number.isFinite(d) && d > 0 ? ((n % d) + d) % d : ruleError('invalid_modulus'));
export const frozenCopy = Object.freeze(value => {
  if (Array.isArray(value)) return freezeData(value.map(frozenCopy));
  if (value && typeof value === 'object') return freezeData(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, frozenCopy(v)])));
  return value;
});
const point = p => Array.isArray(p) && p.length >= 2 && p.slice(0, 2).every(Number.isFinite);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export const pathMeasure = ruleFunction(path => {
  if (!Array.isArray(path) || path.length < 2 || !path.every(point)) return ruleError('invalid_path');
  const points = path.map(p => [p[0], p[1]]), cumM = [0];
  for (let i = 1; i < points.length; i++) {
    const d = distance(points[i - 1], points[i]);
    if (!Number.isFinite(d) || d <= 1e-9 || !Number.isFinite(cumM.at(-1) + d)) return ruleError('degenerate_path_segment');
    cumM.push(cumM.at(-1) + d);
  }
  return freezeData({ path: points, cumM, lengthM: cumM.at(-1) });
});

/** Open paths clamp; closed paths wrap (including negative arcs). */
export const pathPoint = ruleFunction((measure, arcM, closed = true) => {
  if (!measure?.path || !Number.isFinite(arcM) || !(measure.lengthM > 0)) return ruleError('invalid_path_point');
  const { path, cumM, lengthM } = measure;
  const arc = closed ? mod(arcM, lengthM) : Math.max(0, Math.min(lengthM, arcM));
  let lo = 0, hi = path.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cumM[mid] <= arc) lo = mid; else hi = mid; }
  const a = path[lo], b = path[lo + 1], d = cumM[lo + 1] - cumM[lo], t = (arc - cumM[lo]) / d;
  const tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d;
  return freezeData({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, yaw: Math.atan2(tx, tz) });
});

export const projectPath = ruleFunction((measure, x, z) => {
  if (!measure?.path || !Number.isFinite(x) || !Number.isFinite(z)) return ruleError('invalid_projection');
  let best = null;
  for (let i = 0; i < measure.path.length - 1; i++) {
    const a = measure.path[i], b = measure.path[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], d2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / d2));
    const px = a[0] + dx * t, pz = a[1] + dz * t, distanceM = Math.hypot(px - x, pz - z);
    if (!best || distanceM < best.distanceM) best = { x: px, z: pz, distanceM, arcM: measure.cumM[i] + Math.sqrt(d2) * t, segmentIndex: i };
  }
  return freezeData(best);
});

/** Width per directed segment, right=(-tz,tx). Oversize miters become bevels;
 * each join extends at most miterLimitM from either unjoined offset endpoint.
 */
export const offsetDrivePath = ruleFunction((path, halfWidths, miterLimitM = 2) => {
  const pm = pathMeasure(path);
  if (pm.ok === false || distance(path[0], path.at(-1)) > 1e-6 || !Array.isArray(halfWidths) || halfWidths.length !== path.length - 1 || halfWidths.some(w => !Number.isFinite(w) || w <= 0) || !Number.isFinite(miterLimitM) || miterLimitM <= 0) return ruleError('invalid_lane_geometry');
  const segments = halfWidths.map((w, i) => {
    const a = path[i], b = path[i + 1], d = distance(a, b), t = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], offsetM = Math.max(1.4, w - 1.6);
    const shift = p => [p[0] - t[1] * offsetM, p[1] + t[0] * offsetM];
    return { a: shift(a), b: shift(b), t };
  });
  const out = [], push = p => { if (!out.length || distance(p, out.at(-1)) > 1e-8) out.push(p); };
  for (let i = 0; i < segments.length; i++) {
    const a = segments[mod(i - 1, segments.length)], b = segments[i];
    const den = a.t[0] * b.t[1] - a.t[1] * b.t[0];
    if (Math.abs(den) < 1e-9) { push(a.b); push(b.a); continue; }
    const dx = b.a[0] - a.b[0], dz = b.a[1] - a.b[1];
    const u = (dx * b.t[1] - dz * b.t[0]) / den;
    const p = [a.b[0] + a.t[0] * u, a.b[1] + a.t[1] * u];
    if (distance(p, a.b) <= miterLimitM && distance(p, b.a) <= miterLimitM) push(p);
    else { push(a.b); push(b.a); }
  }
  if (distance(out[0], out.at(-1)) > 1e-8) out.push([...out[0]]);
  return freezeData(out);
});

/** Split the polyline at the first halt, retaining source halts separately. */
export const normalizeDrivePath = ruleFunction((drivePath, stops) => {
  const pm = pathMeasure(drivePath);
  if (pm.ok === false || !Array.isArray(stops) || !stops.length) return ruleError('invalid_route_halts');
  const projections = stops.map(s => projectPath(pm, s.halt?.x, s.halt?.z));
  if (projections.some(p => p.ok === false || p.distanceM > 1)) return ruleError('halt_off_drive_path');
  const start = projections[0], points = [[start.x, start.z]];
  const push = p => { if (distance(points.at(-1), p) > 1e-8) points.push([...p]); };
  for (let i = start.segmentIndex + 1; i < drivePath.length; i++) push(drivePath[i]);
  for (let i = 1; i <= start.segmentIndex; i++) push(drivePath[i]);
  push([start.x, start.z]);
  const rotated = pathMeasure(points);
  const halts = stops.map((s, i) => ({ stopId: s.stopId || s.id, haltArcM: i ? mod(projections[i].arcM - start.arcM, pm.lengthM) : 0, haltDistanceM: projections[i].distanceM }));
  if (halts.some((h, i) => i && h.haltArcM <= halts[i - 1].haltArcM)) return ruleError('unordered_route_halts');
  return freezeData({ drivePath: points, driveLengthM: rotated.lengthM, halts });
});

export const insideBox = Object.freeze((box, x, z) => {
  if (!box || !point(box.c) || !point(box.u) || !Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(box.hu) || !Number.isFinite(box.hn) || box.hu < 0 || box.hn < 0) return false;
  const d = Math.hypot(...box.u); if (d < 1e-9) return false;
  const ux = box.u[0] / d, uz = box.u[1] / d, dx = x - box.c[0], dz = z - box.c[1];
  return Math.abs(dx * ux + dz * uz) <= box.hu && Math.abs(-dx * uz + dz * ux) <= box.hn;
});

export const localPoint = ruleFunction((pose, dx, dz) => {
  if (![pose?.x, pose?.z, pose?.yaw, dx, dz].every(Number.isFinite)) return ruleError('invalid_pose');
  const c = Math.cos(pose.yaw), s = Math.sin(pose.yaw);
  return freezeData({ x: pose.x + dx * c + dz * s, z: pose.z - dx * s + dz * c });
});
