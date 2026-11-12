import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleFunction, ruleError } from '../../econ.js';
import { SPEED } from '../../../constants.js';
import { transportRandom, routeEta, qualityFromScore, telemetryMetrics } from './common.js';
import { congestionValid, congestionTable } from './congestion.js';

const finite = Number.isFinite;
const positive = n => finite(n) && n > 0;
const point = p => p && finite(p.x) && finite(p.z);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const failure = code => freezeData({ quality: .8, valid: false, flags: [code] });
const grade = (n, table) => n <= table.transportDetails.taxi.tolerances.perfectViolations ? 1.25 :
  n <= table.transportDetails.taxi.tolerances.goodViolations ? 1 : .8;
const vmax = kind => kind === 'motorbike' ? SPEED.moto : kind === 'car' ? SPEED.car : 0;

// This verifies an injected route; it does not plan another road network.
// The numerical bound scales with the number of source operations, in metres.
function geometry(table) {
  const roads = table.roads.segments, operations = roads.length + roads.reduce((n, r) => n + r.points.length, 0);
  const near = (a, b) => Math.abs(a - b) <= Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b)) * operations;
  const equal = (a, b) => near(a[0], b[0]) && near(a[1], b[1]);
  const selectable = r => r.selectable === true && r.roadClass !== 'w' && r.componentIds?.includes(table.roads.selectionComponent);
  const junction = (a, b, p) => a.id === b.id || a.points.some(x => equal(x, p)) && b.points.some(x => equal(x, p));
  const roadById = new Map(roads.map(r => [r.id, r]));
  function access(a) {
    const r = roadById.get(a?.roadId);
    if (!r || !selectable(r) || !Number.isInteger(a.segmentIndex) || a.segmentIndex < 0 || a.segmentIndex >= r.points.length - 1 ||
        !finite(a.t) || a.t < 0 || a.t > 1 || !point(a) || a.componentId !== table.roads.selectionComponent) return false;
    const p = r.points[a.segmentIndex], q = r.points[a.segmentIndex + 1];
    return equal([a.x, a.z], [p[0] + a.t * (q[0] - p[0]), p[1] + a.t * (q[1] - p[1])]);
  }
  function onEdge(p, a, b) {
    const dx = b[0] - a[0], dz = b[1] - a[1], length2 = dx * dx + dz * dz;
    if (!length2) return equal(p, a);
    const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / length2;
    return (t >= 0 || near(t, 0)) && (t <= 1 || near(t, 1)) && equal(p, [a[0] + t * dx, a[1] + t * dz]);
  }
  function route(value, from, to) {
    if (value?.then) { Promise.resolve(value).catch(() => {}); return null; }
    if (value?.ok !== true || !Array.isArray(value.points) || value.points.length < 2 ||
        !value.points.every(p => Array.isArray(p) && p.length === 2 && p.every(finite)) ||
        !Array.isArray(value.roadIds) || !finite(value.distanceM) || value.distanceM < 0 ||
        !equal(value.points[0], [from.x, from.z]) || !equal(value.points.at(-1), [to.x, to.z])) return null;
    const selected = [...new Set(value.roadIds)].map(id => roadById.get(id));
    if (selected.some(r => !r || !selectable(r))) return null;
    let previous = [roadById.get(from.roadId)], measured = 0;
    for (let i = 1; i < value.points.length; i++) {
      const a = value.points[i - 1], b = value.points[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      measured += d; if (!d) continue;
      const candidates = selected.filter(r => r.points.slice(1).some((q, j) => {
        const p = r.points[j], dot = (b[0] - a[0]) * (q[0] - p[0]) + (b[1] - a[1]) * (q[1] - p[1]);
        return onEdge(a, p, q) && onEdge(b, p, q) && (!r.oneway || dot * r.oneway > 0);
      })).filter(r => previous.some(p => junction(p, r, a)));
      if (!candidates.length) return null;
      previous = candidates;
    }
    if (!near(measured, value.distanceM) || !previous.some(r => junction(r, roadById.get(to.roadId), value.points.at(-1)))) return null;
    return { points: value.points.map(p => [...p]), roadIds: [...new Set(value.roadIds)], distanceM: measured };
  }
  return { access, route };
}
function shuffled(rows, random) {
  const copy = [...rows].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}
function anchor(a) {
  return { id: a.id, x: a.access.x, z: a.access.z, name: structuredClone(a.name || a.id), zone: a.zone };
}
function combine(a, b) {
  const points = [...a.points.map(p => [...p]), ...b.points.slice(1).map(p => [...p])];
  return { points, roadIds: [...new Set([...a.roadIds, ...b.roadIds])], distanceM: a.distanceM + b.distanceM };
}
function holes(route, random, table, radiusM) {
  const [low, high] = table.transportDetails.xe_om.tolerances.potholesPer100m, out = [];
  for (let start = 0; start < route.distanceM; start += 100) {
    const count = low + Math.floor(random() * (high - low + 1));
    for (let i = 0; i < count; i++) {
      const atM = start + random() * Math.min(100, route.distanceM - start);
      let remaining = atM;
      for (let j = 1; j < route.points.length; j++) {
        const a = route.points[j - 1], b = route.points[j], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (remaining <= length && length) {
          out.push({ id: 'pothole.' + out.length, atM, x: a[0] + (b[0] - a[0]) * remaining / length,
            z: a[1] + (b[1] - a[1]) * remaining / length, radiusM }); break;
        }
        remaining -= length;
      }
    }
  }
  return out;
}
function taskShape(task, id) {
  return task?.jobId === id && typeof task.weather?.rain === 'boolean' && ['hoc_viec', 'tho', 'tho_ca'].includes(task.rank) && typeof task.passengerId === 'string' &&
    task.passengerId.length > 0 && point(task.pickup) && point(task.destination) && positive(task.etaS) &&
    Array.isArray(task.shiftSeconds) && task.shiftSeconds.length === 2 && task.shiftSeconds.every(positive) &&
    task.shiftSeconds[0] <= task.shiftSeconds[1] && task.etaS >= task.shiftSeconds[0] && task.etaS <= task.shiftSeconds[1] &&
    task.vehicleKind === (id === 'taxi' ? 'car' : 'motorbike') &&
    (id !== 'taxi' || ['fast', 'smooth'].includes(task.want)) &&
    (!Object.hasOwn(task, 'congestion') || id === 'taxi' && congestionValid(task.congestion) && Number.isFinite(task.congestion.etaMul)) &&
    (!task.booking || finite(task.booking.atMs) && positive(task.booking.toleranceS));
}
function actions(task) {
  const hand = (item, action, where) => ({ kind: 'hand', payload: { targetId: task.passengerId, item, action }, where, key: item + '.' + action });
  if (task.jobId === 'taxi') return [hand('passenger', 'board', 'pickup'),
    { kind: 'meter', payload: { on: true }, where: 'pickup', key: 'meter.on' },
    { kind: 'meter', payload: { on: false }, where: 'destination', key: 'meter.off' }, hand('passenger', 'alight', 'destination')];
  return [hand('helmet', 'give', 'pickup'), ...(task.weather.rain ? [hand('poncho', 'give', 'pickup')] : []),
    hand('passenger', 'board', 'pickup'), hand('passenger', 'alight', 'destination')];
}
function nextAction(events, task) {
  const count = events.filter(e => e.kind === 'hand' || e.kind === 'meter').length;
  return actions(task)[count] || null;
}
function observationAt(events, task, atMs) {
  let a = task.initialObservation;
  for (const e of events) if (e.kind === 'tel') {
    const b = { atMs: e.atMs, ...e.payload };
    if (atMs < b.atMs) {
      const t = Math.max(0, (atMs - a.atMs) / (b.atMs - a.atMs));
      const average = Math.hypot(b.x - a.x, b.z - a.z) / ((b.atMs - a.atMs) / 1000);
      const reported = Math.abs(a.v + (b.v - a.v) * t);
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t,
        speed: Math.max(reported, average + reported - Math.abs((a.v + b.v) / 2)) };
    }
    a = b;
  }
  return null;
}
function indexRoads(table) {
  return table.roads.segments.map(r => ({ id: r.id, minX: Math.min(...r.points.map(p => p[0])), maxX: Math.max(...r.points.map(p => p[0])),
    minZ: Math.min(...r.points.map(p => p[1])), maxZ: Math.max(...r.points.map(p => p[1])) }));
}
function trafficInterval(a, e, task, table, index) {
  const x = (a.x + e.payload.x) / 2, z = (a.z + e.payload.z) / 2, radius = table.defaults.telemetry.wrongWayRoadRadiusM;
  const ids = index.filter(r => x >= r.minX - radius && x <= r.maxX + radius && z >= r.minZ - radius && z <= r.maxZ + radius).map(r => r.id);
  return telemetryMetrics([e], { ...task, initialObservation: { ...a }, potholes: [], route: { ...task.route, roadIds: ids } }, congestionTable(table, task));
}
function trafficEpisodes(events, task, table, index) {
  let a = task.initialObservation, wrong = false, fast = false, count = 0;
  for (const e of events) if (e.kind === 'tel') {
    const r = trafficInterval(a, e, task, table, index); if (!r.ok) return null;
    const w = r.metrics.wrongWayS > 0, f = r.metrics.overspeedS > 0;
    if (w && !wrong) count++; if (f && !fast) count++;
    wrong = w; fast = f; a = { atMs: e.atMs, ...e.payload };
  }
  return count;
}
function scorePassenger(events, task, table, id, index) {
  if (!taskShape(task, id)) return failure('invalid_task');
  const result = telemetryMetrics(events, task, table); if (!result.ok) return failure(result.code);
  const metrics = result.metrics, expected = actions(task), seen = [];
  const cfg = table.defaults.telemetry, radius = table.transportDetails.xe_om.tolerances.pickupRadiusM;
  for (const beat of metrics.beats) {
    if (beat.kind === 'bump' || id === 'taxi' && beat.kind === 'viol') continue;
    const wanted = expected[seen.length];
    if (!wanted || beat.kind !== wanted.kind) return failure('invalid_transition');
    if (beat.kind === 'hand' && (beat.payload.targetId !== task.passengerId || beat.payload.item !== wanted.payload.item || beat.payload.action !== wanted.payload.action) ||
        beat.kind === 'meter' && beat.payload.on !== wanted.payload.on) return failure('wrong_handover');
    const pose = observationAt(events, task, beat.atMs);
    if (!pose) return failure('handover_unobserved');
    if (distance(pose, task[wanted.where]) > radius) return failure('remote_handover');
    if (pose.speed > cfg.parkSpeedMps) return failure('moving_handover');
    seen.push(beat);
  }
  if (seen.length !== expected.length) return failure('incomplete');
  const last = events.findLast(e => e.kind === 'tel'), before = [...events].reverse().find(e => e.kind === 'tel' && e !== last);
  const initial = before ? { ...before.payload, atMs: before.atMs } : task.initialObservation;
  const finalSpeed = Math.max(Math.abs(last.payload.v), distance(last.payload, initial) / ((last.atMs - initial.atMs) / 1000));
  if (last.atMs <= seen.at(-1).atMs || distance(last.payload, task.destination) > radius || finalSpeed > cfg.parkSpeedMps) return failure('unfinished_destination');
  if (id === 'taxi') {
    for (const [from, to, target] of [[seen[0].atMs, seen[1].atMs, task.pickup], [seen[2].atMs, seen[3].atMs, task.destination]]) {
      let previous = task.initialObservation;
      for (const e of events) if (e.kind === 'tel') {
        if (e.atMs > from && e.atMs < to && (distance(e.payload, target) > radius || Math.abs(e.payload.v) > cfg.parkSpeedMps ||
            distance(e.payload, previous) / ((e.atMs - previous.atMs) / 1000) > cfg.parkSpeedMps)) return failure('meter_off_motion');
        previous = { atMs: e.atMs, ...e.payload };
      }
    }
  }
  const comfort = grade(metrics.hardBrakes + metrics.hardCorners + metrics.potholeHits.length + metrics.bumpCount, table);
  let time = seen.at(-1).atMs <= task.etaS * 1000 ? 1.25 : seen.at(-1).atMs <= task.shiftSeconds[1] * 1000 ? 1 : .8;
  const boarding = seen.find(e => e.kind === 'hand' && e.payload.action === 'board');
  if (task.booking && Math.abs(boarding.atMs - task.booking.atMs) > task.booking.toleranceS * 1000) time = .8;
  let components;
  if (id === 'xe_om') components = { comfort, time, handovers: Math.min(comfort, time) };
  else {
    const episodes = trafficEpisodes(events, task, table, index); if (episodes === null) return failure('traffic_evidence');
    components = { want: task.want === 'smooth' ? comfort : time, violations: grade(episodes + metrics.reportedViolationCount, table), time };
  }
  const values = Object.values(components), weights = table.defaults.qualityWeights[id];
  return freezeData({ valid: true, flags: [], quality: qualityFromScore(values.reduce((s, g, i) => s + (g - .8) / .45 * weights[i], 0)), components });
}

// Shared passenger-job internals keep the taxi adapter and UI on the same rules.
// Each helper returns fresh data; none freezes caller-owned configuration.
export const passengerTransport = Object.freeze({
  grade: Object.freeze(grade), actions: Object.freeze(task => freezeData(actions(task))),
  nextAction: Object.freeze((events, task) => freezeData(nextAction(events, task))),
  indexRoads: Object.freeze(table => freezeData(indexRoads(table))), trafficInterval: Object.freeze(trafficInterval),
  taskShape: Object.freeze(taskShape),
});

export const createPassengerPlugin = ruleFunction((supplied, id, roles) => {
  const table = freezeData(structuredClone(supplied)), row = table?.transportDetails?.[id];
  if (table?.owner !== 'G5' || table.version !== 1 || !row || !Array.isArray(table.roads?.segments) || !table.anchors?.pickups || !table.anchors?.stops ||
      !table.transportDetails?.xe_om?.tolerances || !table.transportDetails?.taxi?.tolerances ||
      !Array.isArray(table.defaults?.qualityWeights?.[id]) || table.defaults.qualityWeights[id].length !== 3 ||
      table.defaults.qualityWeights[id].some(n => !finite(n) || n < 0) ||
      Math.abs(table.defaults.qualityWeights[id].reduce((a, b) => a + b, 0) - 1) > Number.EPSILON) return ruleError('invalid_table');
  const geo = geometry(table), index = indexRoads(table), kind = id === 'taxi' ? 'car' : 'motorbike';
  function makeTask(seed, rank, ctx = {}) {
    if (rank === 'chu') return ruleError('management_g9');
    if (!Number.isInteger(seed) || !finite(seed) || !['hoc_viec', 'tho', 'tho_ca'].includes(rank)) return ruleError('invalid_rank_seed');
    const role = ctx.role ?? 'tai_xe', size = ctx.group?.size ?? 1, max = table.transportDetails.xe_om.tolerances.maxConvoyVehicles;
    if (!roles.includes(role) || !Number.isInteger(size) || size < 1 || size > (id === 'xe_om' && rank === 'tho_ca' ? max : 1) ||
        role !== 'tai_xe' && (id !== 'xe_om' || rank !== 'tho_ca')) return ruleError('invalid_role_group');
    if (ctx.vehicle?.kind !== kind || rank !== 'hoc_viec' && ctx.vehicle.owned !== true) return ruleError('vehicle_required');
    const initial = ctx.initialObservation;
    if (!point(initial) || initial.atMs !== 0 || !finite(initial.v) || !finite(initial.h) ||
        initial.a !== undefined && !finite(initial.a) || !geo.access(ctx.startAccess) ||
        distance(initial, ctx.startAccess) > table.transportDetails.xe_om.tolerances.pickupRadiusM) return ruleError('initial_observation_required');
    if (typeof ctx.weather?.rain !== 'boolean') return ruleError('weather_required');
    let congestion;
    if (id === 'taxi' && ctx.congestion != null) {
      if (!congestionValid(ctx.congestion) || ctx.congestion.overspeedKmh >= table.defaults.taxiOverspeedKmh) return ruleError('invalid_congestion');
      congestion = { ...ctx.congestion, etaMul: table.defaults.taxiOverspeedKmh / ctx.congestion.overspeedKmh };
      if (!congestionValid(congestion)) return ruleError('invalid_congestion');
    }
    if (!positive(ctx.potholeRadiusM)) return ruleError('pothole_geometry_required');
    if (typeof ctx.planRoute !== 'function') return ruleError('routing_port_required');
    const job = ctx.jobs?.rows?.find(r => r.id === id);
    if (!Array.isArray(job?.shiftMinutes) || job.shiftMinutes.length !== 2 || !job.shiftMinutes.every(positive)) return ruleError('jobs_row_required');
    const shiftSeconds = job.shiftMinutes.map(n => n * 60), random = transportRandom(seed);
    const pickups = shuffled(table.anchors.pickups.filter(a => a.selectable && geo.access(a.access)), random);
    const destinations = shuffled(table.anchors.stops.filter(a => a.selectable && geo.access(a.access)), random);
    for (const p of pickups) for (const d of destinations) {
      if (distance(p.access, d.access) <= table.transportDetails.xe_om.tolerances.pickupRadiusM) continue;
      const approachDistance = distance(initial, p.access), straight = approachDistance + distance(p.access, d.access);
      const etaS = routeEta(straight, vmax(kind), table.defaults) * (congestion?.etaMul ?? 1);
      const bookingAt = ctx.bookingAtMs ?? routeEta(approachDistance, vmax(kind), table.defaults) * 1000 * (congestion?.etaMul ?? 1);
      if (etaS < shiftSeconds[0] || etaS > shiftSeconds[1]) continue;
      const approach = geo.route(ctx.planRoute(ctx.startAccess, p.access, { vehicleKind: kind }), ctx.startAccess, p.access);
      const rideRoute = geo.route(ctx.planRoute(p.access, d.access, { vehicleKind: kind }), p.access, d.access);
      if (!approach || !rideRoute) continue;
      const route = combine(approach, rideRoute);
      if (route.distanceM / (vmax(kind) * table.defaults.minimumDurationSpeedFactor) > etaS) continue;
      const potholes = holes(route, random, table, ctx.potholeRadiusM);
      const want = id === 'taxi' ? row.tolerances.wants[Math.floor(random() * row.tolerances.wants.length)] : null;
      if (!finite(bookingAt)) return ruleError('invalid_booking');
      return freezeData({ jobId: id, rank, role, vehicleKind: kind, rental: rank === 'hoc_viec',
        regularCustomer: id === 'xe_om' && rank !== 'hoc_viec', passengerId: id + '.passenger.' + (seed >>> 0) + '.' + role,
        initialObservation: { atMs: initial.atMs, x: initial.x, z: initial.z, v: initial.v, h: initial.h, ...(initial.a === undefined ? {} : { a: initial.a }) },
        weather: { rain: ctx.weather.rain }, pickup: anchor(p), destination: anchor(d), route, rideRoute, potholes, etaS, shiftSeconds,
        ...(congestion ? { congestion: { ...congestion, label: { ...congestion.label } } } : {}),
        ...(id === 'taxi' ? { want, ...(rank === 'tho_ca' ? { booking: { atMs: bookingAt, toleranceS: row.tolerances.bookingToleranceS } } : {}) } :
          { convoy: { size, role, gapM: [...table.transportDetails.xe_om.tolerances.convoyGapM] } }) });
    }
    return ruleError('no_route_in_shift');
  }
  return definePlugin({ id, group: 'transport', roles,
    makeTask: ruleFunction(makeTask),
    score: (events, task) => scorePassenger(events, task, table, id, index),
    minDurationS: task => taskShape(task, id) && positive(task.route?.distanceM)
      ? task.route.distanceM / (vmax(kind) * table.defaults.minimumDurationSpeedFactor) : 0,
  });
});

export const makeXeOmPlugin = ruleFunction(table => createPassengerPlugin(table, 'xe_om', ['tai_xe', 'truong_doan', 'thanh_vien']));
