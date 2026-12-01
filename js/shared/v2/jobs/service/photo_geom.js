import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { shotGeometry } from '../../so16/missions.js';
import { sunDirection } from '../../../../skymodel.js';
import { tourSim } from './tour_sim.js';

// Transport precision only: centimetres, quaternion 1e-5 and centidegrees.
// These bounds never widen a brief's scoring bands.
export const SHOT_CODEC = freezeData({ coordinateScale: 100, coordinateMaxCm: 2147483647, quaternionScale: 100000, fovScale: 100, dimensionMax: 16384, maxOrdinal: 5 });
const keys = (o, list) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === list.length && list.every(k => Object.hasOwn(o, k));
const integer = (n, lo, hi) => Number.isSafeInteger(n) && n >= lo && n <= hi;
const xyz = o => o && [o.x, o.y, o.z].every(Number.isFinite);
const radians = Math.PI / 180;
const wrap = n => ((n % 360) + 360) % 360;

export const subjectBounds = ruleFunction(targets => {
  if (!Array.isArray(targets) || !targets.length || !targets.every(t => xyz(t) && Number.isFinite(t.subjectRadiusM) && t.subjectRadiusM > 0)) return ruleError('invalid_subjects');
  const center = targets.reduce((a, t) => ({ x: a.x + t.x / targets.length, y: a.y + t.y / targets.length, z: a.z + t.z / targets.length }), { x: 0, y: 0, z: 0 });
  return freezeData({ ...center, subjectRadiusM: Math.max(...targets.map(t => Math.hypot(t.x - center.x, t.y - center.y, t.z - center.z) + t.subjectRadiusM)) });
});

export const encodeShot = ruleFunction((shot, ordinal) => {
  const c = shot?.camera, p = shot?.position, k = SHOT_CODEC;
  if (!integer(ordinal, 1, k.maxOrdinal) || !xyz(c) || !xyz(p) || ![c.qx, c.qy, c.qz, c.qw, c.fov].every(Number.isFinite) || c.fov <= 0 || c.fov >= 180 || !integer(shot.width, 1, k.dimensionMax) || !integer(shot.height, 1, k.dimensionMax)) return ruleError('invalid_capture');
  const n = Math.hypot(c.qx, c.qy, c.qz, c.qw);
  if (!Number.isFinite(n) || n === 0) return ruleError('invalid_capture');
  const coord = o => [o.x, o.y, o.z].map(x => Math.round(x * k.coordinateScale));
  const cc = coord(c), pp = coord(p), fov = Math.round(c.fov * k.fovScale);
  if (![...cc, ...pp].every(x => integer(x, -k.coordinateMaxCm, k.coordinateMaxCm)) || !integer(fov, 1, 17999)) return ruleError('invalid_capture');
  return freezeData({ s: ordinal, c: [...cc, ...[c.qx, c.qy, c.qz, c.qw].map(q => Math.round(q / n * k.quaternionScale)), fov], p: pp, wh: [shot.width, shot.height] });
});

export const decodeShot = ruleFunction(payload => {
  const k = SHOT_CODEC;
  if (!keys(payload, ['s', 'c', 'p', 'wh']) || !integer(payload.s, 1, k.maxOrdinal) || !Array.isArray(payload.c) || payload.c.length !== 8 || !Array.isArray(payload.p) || payload.p.length !== 3 || !Array.isArray(payload.wh) || payload.wh.length !== 2 || ![...payload.c.slice(0, 3), ...payload.p].every(x => integer(x, -k.coordinateMaxCm, k.coordinateMaxCm)) || !payload.c.slice(3, 7).every(x => integer(x, -k.quaternionScale, k.quaternionScale)) || !integer(payload.c[7], 1, 17999) || !payload.wh.every(x => integer(x, 1, k.dimensionMax))) return ruleError('invalid_shot_codec');
  const [x, y, z, qx, qy, qz, qw, fov] = payload.c, n = Math.hypot(qx, qy, qz, qw);
  if (!Number.isFinite(n) || Math.abs(n - k.quaternionScale) > 2) return ruleError('invalid_shot_codec');
  return freezeData({ version: 1, ordinal: payload.s, camera: { x: x / k.coordinateScale, y: y / k.coordinateScale, z: z / k.coordinateScale, qx: qx / n, qy: qy / n, qz: qz / n, qw: qw / n, fov: fov / k.fovScale }, position: { x: payload.p[0] / k.coordinateScale, y: payload.p[1] / k.coordinateScale, z: payload.p[2] / k.coordinateScale }, width: payload.wh[0], height: payload.wh[1] });
});

export const sunAzimuthDeg = Object.freeze(hour => {
  if (!Number.isFinite(hour) || hour < 0 || hour >= 24) return null;
  const sun = sunDirection(hour);
  return wrap(Math.atan2(sun[0], sun[2]) / radians);
});

// Camera BACKWARD +Z points from the subject toward the photographer; forward
// -Z looks at the subject. Sun along +Z is front light (xuoi), not back light.
function backwardBearing(c) {
  const n = Math.hypot(c.qx, c.qy, c.qz, c.qw);
  if (!Number.isFinite(n) || n === 0) return null;
  const x = c.qx / n, y = c.qy / n, z = c.qz / n, w = c.qw / n;
  const east = 2 * (x * z + w * y), south = 1 - 2 * (x * x + y * y);
  return Math.hypot(east, south) < 1e-10 ? null : wrap(Math.atan2(east, south) / radians);
}

const emptyMetrics = () => ({ subjectRow: false, subjectFill: 0, horizonDeg: 180, inFrame: false, distance: 0, sizeRow: false, levelRow: false, zoomMm: 0, zoomRow: false, lightClass: 'unknown', lightAngleDeg: 0, lightRow: false, backgroundInFrame: false, poseRow: false, tripodRow: false, allBriefRows: false });

export const shotMetrics = ruleFunction((task, shot, state = {}) => {
  const m = emptyMetrics(), r = task?.geometry, c = shot?.camera;
  if (!r || !c || !Number.isFinite(shot.width) || !Number.isFinite(shot.height) || shot.width <= 0 || shot.height <= 0 || ![r.frameHalfFovFraction, r.sensorHeightMm, r.maxRollDeg, r.sizeMin, r.sizeMax, r.lightFrontDeg, r.lightBackDeg].every(Number.isFinite)) return freezeData(m);
  const aspect = shot.width / shot.height;
  const fillBand = task.tolerances?.perfect?.predicates?.find(p => p.metric === 'subjectFill'), levelBand = task.tolerances?.perfect?.predicates?.find(p => p.metric === 'horizonDeg');
  const sizeMin = fillBand?.min ?? r.sizeMin, sizeMax = fillBand?.max ?? r.sizeMax, maxRollDeg = levelBand?.value ?? r.maxRollDeg;
  // Only the G16 owner projects targets and computes fill, horizon and distance.
  const inFrame = target => {
    const g = shotGeometry(shot, target, { aspect });
    if (g?.ok === false || !g) return false;
    const halfV = c.fov / 2, halfH = Math.atan(Math.tan(halfV * radians) * aspect) / radians;
    return g.offAxisH <= halfH * r.frameHalfFovFraction && g.offAxisV <= halfV * r.frameHalfFovFraction;
  };
  let targets = task.subjects, subject = task.subject;
  if (task.tour) {
    const sim = tourSim(task.tour.task, task.tour.actions, shot.atMs);
    if (sim?.ok === false || !sim?.tourists?.length) return freezeData(m);
    targets = sim.tourists.map(t => ({ ...t.position, subjectRadiusM: task.tour.subjectRadiusM }));
    subject = subjectBounds(targets);
  }
  if (!Array.isArray(targets) || !targets.length) return freezeData(m);
  const g = shotGeometry(shot, subject, { aspect });
  if (g?.ok !== false && g) {
    m.subjectFill = g.fill; m.horizonDeg = g.rollDeg; m.distance = g.distance;
    m.inFrame = inFrame(subject) && targets.every(inFrame); m.subjectRow = m.inFrame;
    m.sizeRow = g.fill >= sizeMin && g.fill <= sizeMax; m.levelRow = g.rollDeg <= maxRollDeg;
  }
  m.zoomMm = r.sensorHeightMm / (2 * Math.tan(c.fov * radians / 2));
  if (!Number.isFinite(m.zoomMm)) m.zoomMm = 0;
  m.zoomRow = m.zoomMm >= task.zoom?.minMm && m.zoomMm <= task.zoom?.maxMm;
  const sun = sunAzimuthDeg(task.gameHour), yaw = backwardBearing(c);
  if (sun !== null && yaw !== null) {
    m.lightAngleDeg = Math.abs(((yaw - sun + 540) % 360) - 180);
    // Roundoff at an exact analytic angle is below 1e-10 degrees; transport
    // quantization is evaluated as-is and has no tolerance compensation.
    m.lightClass = m.lightAngleDeg < r.lightFrontDeg - 1e-10 ? 'xuoi' : m.lightAngleDeg <= r.lightBackDeg + 1e-10 ? 'nghieng' : 'nguoc';
  }
  m.lightRow = !task.brief?.light || m.lightClass === task.brief.light;
  m.backgroundInFrame = !!task.background && inFrame(task.background);
  m.poseRow = state.poseIndex === task.brief?.poseIndex;
  m.tripodRow = !task.brief?.tripod || state.tripod === true;
  m.allBriefRows = m.subjectRow && m.zoomRow && m.lightRow && m.poseRow && m.tripodRow && (!task.brief?.backgroundRequired || m.backgroundInFrame);
  return freezeData(m);
});
