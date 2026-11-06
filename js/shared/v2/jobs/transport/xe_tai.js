import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleFunction, ruleError } from '../../econ.js';
import { transportRandom, routeEta, qualityFromScore, telemetryMetrics } from './common.js';
import { planRoute, routeRules } from './route.js';
import { stepTractorTrailer, stepTrailer, trailerPoseError } from './trailer.js';
import { PORT_DESIGN } from '../port/design.js';

const finite = Number.isFinite, distance = routeRules.distance, failure = routeRules.failure;
const fields = ['container', 'seal', 'plate', 'size', 'bay'];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const grade = n => n === 0 ? 1.25 : n === 1 ? 1 : .8;
function accessAt(table, p) {
  let best;
  for (const r of table.roads.segments) if (r.roadClass !== 'w') for (let i = 1; i < r.points.length; i++) {
    const a = r.points[i - 1], b = r.points[i], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const x = a[0] + dx * t, z = a[1] + dz * t, d = Math.hypot(p.x - x, p.z - z);
    if (!best || d < best.distanceM) best = { roadId: r.id, segmentIndex: i - 1, t, x, z, distanceM: d, componentId: r.componentIds?.[i - 1] ?? null };
  }
  return best;
}
// Exact source-edge placements, not a new port or road kit. The six bays and
// two docks are task poses; the host displays overlays on existing geometry.
function portAnchors(table, durationS) {
  // The Hoàng Diệu access corridor joins the main network at [745,-894].
  // The former internal road 885773483 belonged to the isolated c18 component.
  const road = table.roads.segments.find(r => r.id === 174626770);
  if (!road || !finite(durationS) || durationS <= 0) return null;
  const on = (id, segmentIndex, t, width) => {
    const a = road.points[segmentIndex], b = road.points[segmentIndex + 1], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
    return { id, x, z, h: Math.atan2(b[0] - a[0], b[1] - a[1]), width,
      access: { roadId: road.id, segmentIndex, t, x, z, componentId: road.componentIds[segmentIndex], distanceM: 0 } };
  };
  return { gate: on('gate', 2, .1, 6), bays: Array.from({ length: 6 }, (_, i) => on('bay' + (i + 1), 2, .25 + i * .12, 3.2)),
    docks: [on('dock1', 5, .25, 2.6), on('dock2', 5, .75, 2.6)], loading: { ...on('loading', 8, .5, 3.5), durationS },
    placementSource: 'G5a road 174626770 / main; Hoang Dieu access corridor; task anchors only; owner review required' };
}
function replayTrailer(observations, task) {
  const initial = observations[0], hitch = PORT_DESIGN.vehicles.vehicles.container_tractor.hitch.fifthWheel;
  let state = { tractor: { x: initial.x, z: initial.z, heading: initial.h },
    trailer: { x: initial.x + hitch[2] * Math.sin(initial.h), z: initial.z + hitch[2] * Math.cos(initial.h), heading: initial.h - (initial.a ?? 0) } };
  const samples = [{ x: initial.x, z: initial.z, h: initial.h, a: initial.a ?? 0 }];
  for (let i = 1; i < observations.length; i++) {
    const a = observations[i - 1], b = observations[i], seconds = (b.atMs - a.atMs) / 1000;
    if (!finite(seconds) || seconds <= 0) return { ok: false, code: 'replay_time' };
    const count = Math.ceil(seconds / .25), dt = seconds / count, yawRate = wrap(b.h - a.h) / seconds;
    const speed = Math.hypot(b.x - a.x, b.z - a.z) / seconds * ((a.v + b.v) < 0 ? -1 : 1);
    for (let n = 0; n < count; n++) {
      const step = stepTractorTrailer(state, { speed, yawRate }, dt);
      if (!step.ok || step.guard || step.fraction < 1) return { ok: false, code: 'trailer_guard' };
      const t = (n + 1) / count, end = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: a.h + wrap(b.h - a.h) * t };
      const observed = stepTrailer(state.trailer, { tractorStart: state.tractor, tractorEnd: end, speed }, dt);
      if (!observed.ok || observed.guard || observed.fraction < 1) return { ok: false, code: 'trailer_guard' };
      state = observed;
    }
    samples.push({ x: state.tractor.x, z: state.tractor.z, h: state.tractor.heading, a: state.theta ?? wrap(state.tractor.heading - state.trailer.heading) });
  }
  return { ok: true, samples, parkingPose: { x: state.trailer.x, z: state.trailer.z, h: state.trailer.heading, a: wrap(state.tractor.heading - state.trailer.heading) } };
}
function gateState(events, task, table, partial = false) {
  if (!task.slip) return { ok: true, validStamp: false, corrections: 0, grade: null };
  const answers = new Map(); let corrections = 0, validStamp = false, stampedAtMs;
  for (const e of events) {
    if (e.kind !== 'slip' && e.kind !== 'stamp') continue;
    const observed = routeRules.observationAt(events, task, e.atMs);
    if ((!observed && !partial) || observed && (distance(observed, task.port.gate) > table.transportDetails.xe_tai.tolerances.craneStopM || observed.speed > table.defaults.telemetry.parkSpeedMps)) return { ok: false, code: 'remote_gate' };
    if (e.kind === 'slip') {
      if (validStamp || !fields.includes(e.payload.field) || typeof e.payload.match !== 'boolean') return { ok: false, code: 'invalid_slip' };
      if (answers.has(e.payload.field)) corrections++;
      answers.set(e.payload.field, e.payload.match);
    } else {
      if (fields.some(f => !answers.has(f) || answers.get(f) !== (task.slip.truth[f] === task.slip.shown[f]))) return { ok: false, code: 'wrong_gate_answer' };
      validStamp = true; stampedAtMs = e.atMs;
    }
  }
  return { ok: true, validStamp, stampedAtMs, corrections, grade: grade(corrections) };
}
function loadingEvidence(events, task, afterMs, table) {
  if (!task.loading) return { complete: true };
  let start, last, finishedAtMs;
  for (const e of events) if (e.kind === 'tel' && e.atMs > afterMs) {
    const p = e.payload;
    if (distance(p, task.loading) <= table.transportDetails.xe_tai.tolerances.craneStopM && Math.abs(p.v) <= table.defaults.telemetry.parkSpeedMps) {
      start ??= e.atMs;
      if (last && distance(last.payload, p) / ((e.atMs - last.atMs) / 1000) > table.defaults.telemetry.parkSpeedMps) start = e.atMs;
      if (e.atMs - start >= task.loading.durationS * 1000) { finishedAtMs = e.atMs; break; }
    } else start = undefined;
    last = e;
  }
  return { complete: finishedAtMs !== undefined, finishedAtMs, startMs: start };
}
function score(events, task, table) {
  if (task?.jobId !== 'xe_tai' || task.role !== 'tai_xe' || !['hoc_viec', 'tho', 'tho_ca'].includes(task.rank) || !task.parking || !task.components) return failure('invalid_task');
  const evidence = telemetryMetrics(events, task, table); if (!evidence.ok) return failure(evidence.code);
  const allowed = new Set(['tel', 'bump', 'viol', ...(task.slip ? ['slip', 'stamp', 'hitch'] : []), ...(task.straps.length ? ['tie'] : [])]);
  if (events.some(e => !allowed.has(e.kind))) return failure('invalid_transition');
  const gate = gateState(events, task, table); if (!gate.ok) return failure(gate.code);
  if (task.slip && !gate.validStamp) return failure('gate_required');
  const straps = new Set(); let hitchAt;
  for (const e of events) {
    if (e.kind === 'tie') {
      const pose = routeRules.observationAt(events, task, e.atMs);
      if (!task.straps.includes(e.payload.strapId) || e.payload.action !== 'tighten' || !pose || pose.speed > table.defaults.telemetry.parkSpeedMps || distance(pose, task.initialObservation) > table.transportDetails.xe_tai.tolerances.craneStopM) return failure('tie_required');
      straps.add(e.payload.strapId);
    }
    if (e.kind === 'hitch') {
      const pose = routeRules.observationAt(events, task, e.atMs);
      if (!gate.validStamp || e.atMs <= gate.stampedAtMs || e.payload.action !== 'attach' || !pose || pose.speed > table.defaults.telemetry.parkSpeedMps || distance(pose, task.port.gate) > table.transportDetails.xe_tai.tolerances.craneStopM) return failure('hitch_required');
      hitchAt = e.atMs;
    }
  }
  if (task.straps.some(s => !straps.has(s))) return failure('tie_required');
  if (task.trailer && !hitchAt) return failure('hitch_required');
  const loading = loadingEvidence(events, task, hitchAt ?? 0, table); if (!loading.complete) return failure('loading_required');
  let park = evidence.metrics.park;
  if (task.trailer) {
    const observations = [{ ...task.initialObservation }, ...events.filter(e => e.kind === 'tel').map(e => ({ atMs: e.atMs, ...e.payload }))];
    const replay = replayTrailer(observations, task); if (!replay.ok) return failure(replay.code);
    const cfg = table.defaults.telemetry;
    if (replay.samples.some((s, i) => distance(s, observations[i]) > cfg.replayPositionToleranceM || Math.abs(wrap(s.h - observations[i].h)) * 180 / Math.PI > cfg.replayHeadingToleranceDeg || observations[i].a !== undefined && Math.abs(wrap(s.a - observations[i].a)) * 180 / Math.PI > cfg.replayArticulationToleranceDeg)) return failure('replay_mismatch');
    const error = trailerPoseError({ x: replay.parkingPose.x, z: replay.parkingPose.z, heading: replay.parkingPose.h }, { x: task.parking.x, z: task.parking.z, heading: task.parking.h, width: task.parking.width });
    if (!error.ok) return failure('parking_evidence');
    park = { offsetM: error.offsetM, headingDeg: error.angleDeg, speedMps: evidence.metrics.park.speedMps };
  }
  if (!park || !events.some(e => e.kind === 'tel' && e.payload.v < 0) && task.requireReverse) return failure('park_required');
  const p = table.transportDetails.xe_tai.tolerances, still = park.speedMps <= table.defaults.telemetry.parkSpeedMps;
  const parking = still && park.offsetM <= p.parkPerfectM + Number.EPSILON && park.headingDeg <= p.parkPerfectDeg + Number.EPSILON * 180 ? 1.25 :
    still && park.offsetM <= p.parkGoodM + Number.EPSILON && park.headingDeg <= p.parkGoodDeg + Number.EPSILON * 180 ? 1 : .8;
  const components = { slip: task.components.slip ? gate.grade : null, park: parking, noBump: grade(evidence.metrics.bumpCount + evidence.metrics.reportedViolationCount) };
  const weights = table.defaults.qualityWeights.xe_tai;
  const total = Object.values(components).reduce((s, g, i) => s + (g === null ? 0 : weights[i]), 0);
  const s = Object.values(components).reduce((s, g, i) => s + (g === null ? 0 : weights[i] * (g - .8) / .45), 0) / total;
  return freezeData({ valid: true, flags: [], quality: qualityFromScore(s), components, applicability: { ...task.components }, gate, loading, parking: park });
}

export const makeXeTaiPlugin = ruleFunction(supplied => {
  const table = freezeData(structuredClone(supplied)), row = table?.transportDetails?.xe_tai;
  if (table?.owner !== 'G5' || !row || !table.defaults?.qualityWeights?.xe_tai) return ruleError('invalid_table');
  return definePlugin({ id: 'xe_tai', group: 'transport', roles: ['tai_xe'],
    makeTask: ruleFunction((seed, rank, ctx = {}) => {
      if (rank === 'chu') return ruleError('management_g9');
      const kind = row.ranks[rank]?.vehicleKinds[0], initial = ctx.initialObservation;
      if (!Number.isInteger(seed) || !kind || ctx.vehicle?.kind !== kind || (ctx.role ?? 'tai_xe') !== 'tai_xe' || !initial || initial.atMs !== 0 || !['x', 'z', 'v', 'h'].every(k => finite(initial[k])) || typeof ctx.weather?.rain !== 'boolean') return ruleError('invalid_context');
      const job = ctx.jobs?.rows?.find(r => r.id === 'xe_tai'); if (!job?.shiftMinutes) return ruleError('jobs_row_required');
      const port = structuredClone(ctx.port ?? portAnchors(table, ctx.loadingDurationS));
      if (!port || port.bays?.length !== 6 || port.docks?.length !== 2 || !port.gate || rank === 'tho_ca' && (!finite(port.loading?.durationS) || port.loading.durationS <= 0)) return ruleError('port_task_data_required');
      const random = transportRandom(seed), parking = rank === 'tho' ? port.docks[Math.floor(random() * 2)] : port.bays[Math.floor(random() * 6)];
      const targets = rank === 'tho_ca' ? [port.gate, port.loading, parking] : [parking];
      const stops = targets.map((p, i) => ({ id: 't' + i, access: p.access ?? accessAt(table, p) }));
      const start = { access: ctx.startAccess ?? accessAt(table, initial) }, route = planRoute(table, { start, stops, vehicleKind: kind });
      if (!route.ok) return route;
      const loaded = true, vmax = Math.min(table.defaults.vehicles[kind].vmax, table.defaults.vehicles[kind].maxSpeedMs) * table.defaults.vehicles[kind].loadedSpeedMul;
      const shiftSeconds = job.shiftMinutes.map(n => n * 60), travelEtaS = routeEta(route.distanceM, vmax, table.defaults), workS = rank === 'tho_ca' ? port.loading.durationS : 0;
      const etaS = Math.max(shiftSeconds[0], travelEtaS + workS), minDurationS = route.distanceM / (table.defaults.minimumDurationSpeedFactor * vmax);
      if (etaS > shiftSeconds[1] || minDurationS > shiftSeconds[1]) return ruleError('no_route_in_shift');
      let slip;
      if (rank === 'tho_ca') {
        const serial = Math.floor(random() * 1000000).toString().padStart(6, '0');
        const truth = { container: 'GAME-' + serial, seal: 'SEAL-' + serial, plate: 'TASK-' + serial, size: random() < .5 ? '20ft' : '40ft', bay: parking.id };
        const shown = { ...truth }, n = Math.floor(random() * 3), pool = [...fields];
        for (let i = 0; i < n; i++) { const at = Math.floor(random() * pool.length), f = pool.splice(at, 1)[0]; shown[f] = f === 'size' ? truth[f] === '20ft' ? '40ft' : '20ft' : truth[f] + '-X'; }
        slip = { truth, shown };
      }
      return freezeData({ jobId: 'xe_tai', seed, rank, role: 'tai_xe', vehicleKind: kind, loaded, vmax, initialObservation: { ...initial },
        weather: { rain: ctx.weather.rain }, port, parking: { ...parking }, route, start, stops, potholes: structuredClone(ctx.potholes ?? []),
        shiftSeconds, etaS, travelEtaS, minDurationS, components: { slip: !!slip, park: true, noBump: true },
        straps: rank === 'hoc_viec' ? ['load.left', 'load.right'] : [], ...(slip ? { slip, trailer: { solver: 'G5b' }, loading: { ...port.loading } } : {}),
        requireReverse: rank !== 'hoc_viec' });
    }), score: (events, task) => score(events, task, table),
    minDurationS: task => task?.jobId === 'xe_tai' && task.vmax > 0 ? task.route.distanceM / (table.defaults.minimumDurationSpeedFactor * task.vmax) : 0,
  });
});
export const truckRules = Object.freeze({ replayTrailer: Object.freeze(replayTrailer), gateState: Object.freeze(gateState),
  loadingEvidence: Object.freeze(loadingEvidence), portAnchors: Object.freeze((table, durationS) => freezeData(portAnchors(table, durationS))) });
