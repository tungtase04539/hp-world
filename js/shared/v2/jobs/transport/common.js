import { freezeData, ruleFunction } from '../../econ.js';
import { SPEED, VALIDATE } from '../../../constants.js';

const finite = Number.isFinite;
const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const nonnegative = x => finite(x) && x >= 0;
const positive = x => finite(x) && x > 0;
const id = x => typeof x === 'string' && x.trim().length > 0;
const orderValid = x => Array.isArray(x) && x.length >= 1 && x.length <= 6 &&
  Array.from(x).every(id) && new Set(x).size === x.length;
const radians = degrees => degrees * Math.PI / 180;
const degrees = angle => angle * 180 / Math.PI;
const angleDelta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const error = (code, index) => freezeData({ ok: false, code, ...(index === undefined ? {} : { index }) });
const exact = (value, required, optional = []) => record(value) && required.every(k => Object.hasOwn(value, k)) &&
  Object.keys(value).every(k => required.includes(k) || optional.includes(k));
const encoder = new TextEncoder();
const bytes = value => encoder.encode(JSON.stringify(value)).length;
const canonical = value => Array.isArray(value) ? value.map(canonical) : record(value)
  ? Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])])) : value;

export const transportRandom = Object.freeze((seed = 1) => {
  let state = finite(seed) && Number.isInteger(seed) ? seed >>> 0 : 0;
  return Object.freeze(() => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; });
});

export const routeEta = Object.freeze((distanceM, vmax, defaults) => {
  if (!nonnegative(distanceM) || !positive(vmax) || !positive(defaults?.routeDistanceFactor) || !positive(defaults?.etaSpeedFactor)) return 0;
  const eta = distanceM * defaults.routeDistanceFactor / (defaults.etaSpeedFactor * vmax);
  return nonnegative(eta) ? eta : 0;
});

export const qualityFromScore = Object.freeze(score => finite(score) ? .8 + .45 * Math.max(0, Math.min(1, score)) : .8);

function configFor(table) {
  const cfg = table?.defaults?.telemetry;
  const comfort = table?.transportDetails?.xe_om?.tolerances, parking = table?.transportDetails?.xe_tai?.tolerances;
  if (table?.owner !== 'G5' || table.version !== 1 || !record(cfg) || !Array.isArray(table?.roads?.segments) ||
      !record(comfort) || !record(parking) || !positive(table.defaults.rainBrakeMultiplier) || !positive(table.defaults.taxiOverspeedKmh)) return null;
  const keys = ['minIntervalMs', 'minReactionMs', 'reactionToleranceMs', 'minBeatReactionMs', 'maxEvents', 'maxEventBytes', 'maxRequestBytes',
    'finishRadiusM', 'speedToleranceMps', 'headingToleranceDeg', 'stationaryDistanceM', 'stationaryHeadingToleranceDeg',
    'wrongWayRoadRadiusM', 'parkSpeedMps', 'gravityMps2', 'replayPositionToleranceM', 'replayHeadingToleranceDeg', 'replayArticulationToleranceDeg'];
  if (!keys.every(k => positive(cfg[k])) || !['hardBrakeMps2', 'cornerLeanDeg', 'potholeSpeedKmh'].every(k => positive(comfort[k])) ||
      !['parkPerfectM', 'parkPerfectDeg', 'parkGoodM', 'parkGoodDeg'].every(k => positive(parking[k]))) return null;
  return { cfg, comfort, parking };
}

function vehicleSpeed(task, table) {
  const legacy = { walk: SPEED.walk, bike: SPEED.bike, motorbike: SPEED.moto, car: SPEED.car };
  if (Object.hasOwn(legacy, task.vehicleKind)) return legacy[task.vehicleKind];
  if (!['ba_gac', 'small_truck', 'container_tractor'].includes(task.vehicleKind)) return 0;
  const row = table.defaults.vehicles?.[task.vehicleKind];
  if (!row || !positive(row.vmax) || !positive(row.maxSpeedMs) || !positive(row.loadedSpeedMul) || row.loadedSpeedMul > 1) return 0;
  const wireMax = task.vehicleKind === 'ba_gac' ? SPEED.moto : SPEED.car;
  return Math.min(row.vmax, row.maxSpeedMs, wireMax) * (task.loaded ? row.loadedSpeedMul : 1);
}

const poseValid = p => record(p) && ['x', 'z', 'h'].every(k => finite(p[k])) && (p.a === undefined || finite(p.a));
function taskValid(task, table) {
  if (!record(task) || !['xe_om', 'giao_hang', 'taxi', 'xe_tai'].includes(task.jobId) ||
      task.loaded !== undefined && typeof task.loaded !== 'boolean' || !poseValid(task.initialObservation) ||
      !nonnegative(task.initialObservation.atMs) || !finite(task.initialObservation.v) ||
      !record(task.route) || !nonnegative(task.route.distanceM) || !Array.isArray(task.route.points) || task.route.points.length < 2 ||
      !task.route.points.every(p => Array.isArray(p) && p.length === 2 && p.every(finite)) || !Array.isArray(task.route.roadIds) ||
      !Array.isArray(task.potholes) || !task.potholes.every(p => record(p) && id(p.id) && finite(p.x) && finite(p.z) && positive(p.radiusM)) ||
      new Set(task.potholes.map(p => p.id)).size !== task.potholes.length ||
      task.parking !== undefined && !poseValid(task.parking) || task.trailer !== undefined && !record(task.trailer) ||
      task.weather !== undefined && (!record(task.weather) || typeof task.weather.rain !== 'boolean')) return false;
  return task.route.roadIds.every(id => table.roads.segments.some(r => r.id === id && [-1, 0, 1].includes(r.oneway) &&
    Array.isArray(r.points) && r.points.length >= 2 && r.points.every(p => Array.isArray(p) && p.length === 2 && p.every(finite))));
}

function payloadValid(kind, p) {
  switch (kind) {
    case 'tel': return exact(p, ['x', 'z', 'v', 'h'], ['a']) && ['x', 'z', 'v', 'h'].every(k => finite(p[k])) && (p.a === undefined || finite(p.a));
    case 'hand': return exact(p, ['targetId', 'item', 'action']) && id(p.targetId) &&
      (['helmet', 'poncho'].includes(p.item) ? p.action === 'give' : p.item === 'passenger' && ['board', 'alight'].includes(p.action));
    case 'drop': return exact(p, ['stopId', 'frontId'], ['order']) && id(p.stopId) && id(p.frontId) &&
      (!Object.hasOwn(p, 'order') || orderValid(p.order));
    case 'slip': return exact(p, ['field', 'match']) && ['container', 'seal', 'plate', 'size', 'bay'].includes(p.field) && typeof p.match === 'boolean';
    case 'stamp': return exact(p, []);
    case 'hitch': return exact(p, ['action']) && ['attach', 'detach'].includes(p.action);
    case 'tie': return exact(p, ['strapId', 'action'], ['order']) && id(p.strapId) && ['tighten', 'release'].includes(p.action) &&
      (!Object.hasOwn(p, 'order') || orderValid(p.order));
    case 'meter': return exact(p, ['on']) && typeof p.on === 'boolean';
    case 'viol': return exact(p, ['rule']) && ['wrong_way', 'overspeed', 'red_light'].includes(p.rule);
    case 'bump': return exact(p, ['impactMps']) && nonnegative(p.impactMps);
    default: return false;
  }
}

function transitions() {
  const once = new Set(), states = new Map();
  return (kind, p) => {
    let unique, stateKey, on;
    if (kind === 'drop') unique = `drop:${p.stopId}`;
    if (kind === 'stamp') unique = 'stamp';
    if (kind === 'hand' && p.item !== 'passenger') unique = `${p.item}:${p.targetId}`;
    if (unique) { if (once.has(unique)) return 'duplicate_transition'; once.add(unique); }
    if (kind === 'hand' && p.item === 'passenger') { stateKey = `passenger:${p.targetId}`; on = p.action === 'board'; }
    if (kind === 'hitch') { stateKey = 'hitch'; on = p.action === 'attach'; }
    if (kind === 'tie') { stateKey = `strap:${p.strapId}`; on = p.action === 'tighten'; }
    if (kind === 'meter') { stateKey = 'meter'; on = p.on; }
    if (stateKey) {
      if (!on && !states.has(stateKey)) return 'invalid_transition';
      if ((states.get(stateKey) || false) === on) return 'duplicate_transition';
      states.set(stateKey, on);
    }
    return null;
  };
}

// Earliest swept circle contact; a sample need not land inside the pothole.
function contactFraction(a, b, hole) {
  const dx = b.x - a.x, dz = b.z - a.z, px = a.x - hole.x, pz = a.z - hole.z;
  const c = px * px + pz * pz - hole.radiusM ** 2;
  if (c <= 0) return 0;
  const aa = dx * dx + dz * dz; if (!aa) return null;
  const bb = 2 * (px * dx + pz * dz), discriminant = bb * bb - 4 * aa * c;
  if (discriminant < 0) return null;
  const t = (-bb - Math.sqrt(discriminant)) / (2 * aa);
  return t >= 0 && t <= 1 ? t : null;
}

function wrongWay(a, b, roads, radius) {
  const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
  let best;
  for (const r of roads) for (let i = 1; i < r.points.length; i++) {
    const [ax, az] = r.points[i - 1], [bx, bz] = r.points[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const distance = Math.hypot(x - ax - t * dx, z - az - t * dz);
    if (!best || distance < best.distance || distance === best.distance && (r.id < best.id || r.id === best.id && i < best.index)) {
      best = { distance, id: r.id, index: i, oneway: r.oneway, dx, dz };
    }
  }
  return best && best.distance <= radius && best.oneway && ((b.x - a.x) * best.dx + (b.z - a.z) * best.dz) * best.oneway < 0;
}

function parkingMetrics(pose, target, speedMps, policy, verified) {
  if (!target) return null;
  const offsetM = Math.hypot(pose.x - target.x, pose.z - target.z), headingDeg = Math.abs(degrees(angleDelta(pose.h, target.h)));
  const articulationDeg = Math.abs(degrees(pose.a || 0));
  const p = policy.parking, still = speedMps <= policy.cfg.parkSpeedMps;
  const grade = verified && still && offsetM <= p.parkPerfectM && headingDeg <= p.parkPerfectDeg ? 'perfect' :
    verified && still && offsetM <= p.parkGoodM && headingDeg <= p.parkGoodDeg ? 'good' : 'miss';
  return { offsetM, headingDeg, articulationDeg, speedMps, grade, verified };
}

function positionAt(atMs, observations) {
  for (let i = 1; i < observations.length; i++) {
    const b = observations[i], a = observations[i - 1];
    if (atMs <= b.atMs) {
      const t = Math.max(0, Math.min(1, (atMs - a.atMs) / (b.atMs - a.atMs)));
      return { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) };
    }
  }
  const last = observations.at(-1); return { x: last.x, z: last.z };
}

function analyze(events, task, table) {
  const policy = configFor(table); if (!policy) return error('invalid_config');
  if (!taskValid(task, table)) return error('invalid_task');
  const vmax = vehicleSpeed(task, table); if (!positive(vmax)) return error('invalid_vehicle');
  if (!Array.isArray(events)) return error('invalid_log');
  if (!events.length) return error('empty_log');
  const { cfg, comfort } = policy;
  if (events.length > cfg.maxEvents) return error('event_limit');
  try { if (bytes({ events }) > cfg.maxRequestBytes) return error('request_bytes'); } catch { return error('invalid_log'); }
  // Envelope order is checked before deriving any interval. A reversed log has
  // an order error even if its first sample also implies an inconsistent delay.
  let previousAt = task.initialObservation.atMs;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (!exact(e, ['atMs', 'reactionMs', 'kind', 'payload']) || !nonnegative(e.atMs) || !nonnegative(e.reactionMs)) return error('invalid_event', i);
    if (e.atMs <= previousAt) return error('event_order', i);
    previousAt = e.atMs;
  }
  const observations = [{ ...task.initialObservation }], beats = [], transition = transitions();
  const intervals = [], hits = new Set(), routeRoads = table.roads.segments.filter(r => task.route.roadIds.includes(r.id));
  const metrics = { telCount: 0, durationS: 0, distanceM: 0, maxSpeedMps: 0, maxDecelMps2: 0, maxLeanDeg: 0,
    hardBrakes: 0, hardCorners: 0, potholeHits: [], wrongWayS: 0, overspeedS: 0, bumpCount: 0, reportedViolationCount: 0 };
  let lastSpeed = Math.abs(task.initialObservation.v), lastBearing, committedOrder;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    try { if (bytes(e) > cfg.maxEventBytes) return error('event_bytes', i); } catch { return error('invalid_event', i); }
    if (!payloadValid(e.kind, e.payload)) return error('invalid_payload', i);
    if (Object.hasOwn(e.payload, 'order')) {
      const order = e.payload.order;
      if (!Array.isArray(task.stops) || task.stops.length !== order.length ||
          !order.every(stopId => task.stops.some(stop => record(stop) && stop.id === stopId))) return error('order_not_permutation', i);
      if (committedOrder && !order.every((stopId, index) => stopId === committedOrder[index])) return error('order_inconsistent', i);
      if (!committedOrder) committedOrder = [...order];
    }
    if (e.kind !== 'tel') {
      if (e.reactionMs < cfg.minBeatReactionMs || e.reactionMs > e.atMs) return error('reaction', i);
      const failure = transition(e.kind, e.payload); if (failure) return error(failure, i);
      if (e.kind === 'bump') metrics.bumpCount++;
      if (e.kind === 'viol' && e.payload.rule !== 'red_light') metrics.reportedViolationCount++;
      beats.push({ kind: e.kind, atMs: e.atMs, payload: { ...e.payload,
        ...(Object.hasOwn(e.payload, 'order') ? { order: [...e.payload.order] } : {}) } }); continue;
    }
    const a = observations.at(-1), b = { atMs: e.atMs, ...e.payload }, elapsed = b.atMs - a.atMs, dt = elapsed / 1000;
    if (elapsed < cfg.minIntervalMs) return error('telemetry_rate', i);
    if (e.reactionMs < cfg.minReactionMs || Math.abs(e.reactionMs - elapsed) > cfg.reactionToleranceMs) return error('telemetry_reaction', i);
    const dx = b.x - a.x, dz = b.z - a.z, distance = Math.hypot(dx, dz), speed = distance / dt;
    const maximumDistance = vmax * VALIDATE.SLACK_MUL * dt + VALIDATE.SLACK_ADD_M;
    if (!finite(distance) || distance > maximumDistance) return error('teleport', i);
    // Check the existing one-second movement allowance too. Subdividing a forged
    // journey into many samples must not grant one extra metre per sample.
    intervals.push({ start: a.atMs, end: b.atMs, speed });
    const start = Math.max(task.initialObservation.atMs, b.atMs - VALIDATE.WINDOW_S * 1000);
    let travelled = 0;
    for (let j = intervals.length - 1; j >= 0 && intervals[j].end > start; j--)
      travelled += intervals[j].speed * (intervals[j].end - Math.max(start, intervals[j].start)) / 1000;
    if (travelled > vmax * VALIDATE.SLACK_MUL * (b.atMs - start) / 1000 + VALIDATE.SLACK_ADD_M) return error('teleport', i);
    const meanReported = Math.abs((a.v + b.v) / 2), signedSpeed = (a.v + b.v) / 2;
    if (Math.max(Math.abs(a.v), Math.abs(b.v)) > maximumDistance / dt || Math.abs(speed - meanReported) > cfg.speedToleranceMps) return error('speed_mismatch', i);
    const turn = angleDelta(b.h, a.h), bearing = distance > cfg.stationaryDistanceM ? Math.atan2(dx, dz) : null;
    if (bearing !== null) {
      const expected = a.h + turn / 2 + (signedSpeed < 0 ? Math.PI : 0);
      if (Math.abs(angleDelta(bearing, expected)) > radians(cfg.headingToleranceDeg)) return error('heading_mismatch', i);
    } else if (Math.abs(turn) > radians(cfg.stationaryHeadingToleranceDeg)) return error('heading_mismatch', i);
    const decel = Math.max(0, (lastSpeed - speed) / dt, (Math.abs(a.v) - Math.abs(b.v)) / dt);
    const bearingTurn = bearing !== null && lastBearing !== undefined ? Math.abs(angleDelta(bearing, lastBearing)) : 0;
    const yawRate = Math.max(Math.abs(turn), bearingTurn) / dt;
    const evidenceSpeed = Math.max(speed, Math.abs(a.v), Math.abs(b.v));
    const lean = degrees(Math.atan(evidenceSpeed * yawRate / cfg.gravityMps2));
    metrics.telCount++; metrics.distanceM += distance;
    metrics.maxSpeedMps = Math.max(metrics.maxSpeedMps, evidenceSpeed);
    metrics.maxDecelMps2 = Math.max(metrics.maxDecelMps2, decel); metrics.maxLeanDeg = Math.max(metrics.maxLeanDeg, lean);
    if (decel > comfort.hardBrakeMps2 * (task.weather?.rain ? table.defaults.rainBrakeMultiplier : 1)) metrics.hardBrakes++;
    if (lean > comfort.cornerLeanDeg) metrics.hardCorners++;
    if (evidenceSpeed > table.defaults.taxiOverspeedKmh / 3.6) metrics.overspeedS += dt;
    if (wrongWay(a, b, routeRoads, cfg.wrongWayRoadRadiusM)) metrics.wrongWayS += dt;
    for (const hole of task.potholes) {
      if (hits.has(hole.id)) continue;
      const t = contactFraction(a, b, hole); if (t === null) continue;
      // Endpoint braking profile, corrected by the measured interval mean.
      // Slowing before contact is respected; a forged low mean cannot erase it.
      const contactSpeed = Math.max(0, speed + Math.abs(a.v + t * (b.v - a.v)) - meanReported);
      if (contactSpeed > comfort.potholeSpeedKmh / 3.6) {
        metrics.potholeHits.push({ id: hole.id, atMs: a.atMs + t * elapsed, speedMps: contactSpeed }); hits.add(hole.id);
      }
    }
    observations.push(b); lastSpeed = speed; if (bearing !== null) lastBearing = bearing;
  }
  if (!metrics.telCount) return error('telemetry_missing');
  const last = observations.at(-1);
  metrics.durationS = events.at(-1).atMs / 1000;
  metrics.finalPosition = { x: last.x, z: last.z };
  metrics.beats = beats.map(b => ({ ...b, position: positionAt(b.atMs, observations) }));
  metrics.park = parkingMetrics(last, task.parking, Math.max(lastSpeed, Math.abs(last.v)), policy, !task.trailer);
  return { ok: true, metrics, observations, policy };
}

export const telemetryMetrics = ruleFunction((events, task, table) => {
  const result = analyze(events, task, table);
  return result.ok ? freezeData({ ok: true, metrics: result.metrics }) : result;
});

export const validateTransportEvents = ruleFunction((events, task, context) => {
  const result = analyze(events, task, context?.table); if (!result.ok) return result;
  const { metrics, observations, policy } = result, { cfg } = policy;
  if (!finite(context?.position?.x) || !finite(context?.position?.z)) return error('trusted_position_missing');
  if (Math.hypot(metrics.finalPosition.x - context.position.x, metrics.finalPosition.z - context.position.z) > cfg.finishRadiusM) return error('pos_mismatch');
  if (context.finishRequest !== undefined) {
    try {
      if (bytes(context.finishRequest) > cfg.maxRequestBytes) return error('request_bytes');
      if (!record(context.finishRequest) || JSON.stringify(canonical(context.finishRequest.events)) !== JSON.stringify(canonical(events))) return error('request_log_mismatch');
    } catch { return error('invalid_request'); }
  }
  if (task.trailer) {
    if (typeof context.replayTrailer !== 'function') return error('trailer_replay_required');
    let replay;
    try { replay = context.replayTrailer(freezeData(structuredClone(observations)), freezeData(structuredClone(task))); }
    catch { return error('trailer_replay_failed'); }
    if (typeof replay?.then === 'function') {
      // An accidental asynchronous adapter is invalid; consume a rejection so
      // this rejected finish cannot also cause an unhandled exception later.
      Promise.resolve(replay).catch(() => {}); return error('trailer_replay_failed');
    }
    if (!replay?.ok || !Array.isArray(replay.samples) || replay.samples.length !== observations.length) return error('trailer_replay_failed');
    for (let i = 0; i < observations.length; i++) {
      const o = observations[i], s = replay.samples[i];
      if (!poseValid(s) || !finite(s.a) || Math.hypot(o.x - s.x, o.z - s.z) > cfg.replayPositionToleranceM ||
          Math.abs(angleDelta(o.h, s.h)) > radians(cfg.replayHeadingToleranceDeg) ||
          o.a !== undefined && Math.abs(o.a - s.a) > radians(cfg.replayArticulationToleranceDeg)) return error('replay_mismatch', i);
    }
    if (replay.parkingPose !== undefined) {
      if (!poseValid(replay.parkingPose) || !finite(replay.parkingPose.a)) return error('replay_mismatch');
      const last = observations.at(-1), before = observations.at(-2), speed = Math.hypot(last.x - before.x, last.z - before.z) / ((last.atMs - before.atMs) / 1000);
      metrics.park = parkingMetrics(replay.parkingPose, task.parking, Math.max(speed, Math.abs(last.v)), policy, true);
    }
  }
  return freezeData({ ok: true, metrics });
});
