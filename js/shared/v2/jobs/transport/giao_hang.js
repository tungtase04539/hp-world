import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleFunction, ruleError } from '../../econ.js';
import { SPEED } from '../../../constants.js';
import { PORT_DESIGN } from '../port/design.js';
import { transportRandom, routeEta, qualityFromScore, telemetryMetrics } from './common.js';
import { planRoute, routeRules } from './route.js';

const finite = Number.isFinite, distance = routeRules.distance, failure = routeRules.failure;
const roles = ['tai_xe', 'chang_1', 'chang_2'];
const grade = n => n === 0 ? 1.25 : n === 1 ? 1 : .8;
const normalized = g => (g - .8) / .45;
const encodeRack = layout => 'rack.' + layout.map(p => `${p.row}${p.col}${p.rotated ? 1 : 0}`).join('.');
function rack(stops, table) {
  const pieces = stops.map((s, i) => ({ id: s.id, rows: s.parcel?.bulky && i === 0 ? 2 : 1, cols: s.parcel?.bulky && i === 0 ? 2 : 1,
    dims: [...(s.parcel?.dims ?? table.transportDetails.giao_hang.props.parcel_s.dims)] }));
  const solution = [], occupied = new Set();
  for (const p of pieces) {
    let placed = false;
    for (let row = 0; row + p.rows <= 3 && !placed; row++) for (let col = 0; col + p.cols <= 3 && !placed; col++) {
      const cells = []; for (let r = row; r < row + p.rows; r++) for (let c = col; c < col + p.cols; c++) cells.push(r * 3 + c);
      if (cells.every(x => !occupied.has(x))) { cells.forEach(x => occupied.add(x)); solution.push({ id: p.id, row, col, rotated: false }); placed = true; }
    }
    if (!placed) return { ok: false, code: 'cargo_fit' };
  }
  return { ok: true, rows: 3, cols: 3, pieces, solution, solutionId: encodeRack(solution) };
}
function validateRack(value, layout) {
  if (!Array.isArray(layout) || layout.length !== value.pieces.length || new Set(layout.map(p => p.id)).size !== value.pieces.length) return { ok: false, code: 'cargo_fit' };
  const used = new Set();
  for (const item of layout) {
    const piece = value.pieces.find(p => p.id === item.id);
    if (!piece || !Number.isInteger(item.row) || !Number.isInteger(item.col) || typeof item.rotated !== 'boolean') return { ok: false, code: 'cargo_fit' };
    const rows = item.rotated ? piece.cols : piece.rows, cols = item.rotated ? piece.rows : piece.cols;
    if (item.row < 0 || item.col < 0 || item.row + rows > 3 || item.col + cols > 3) return { ok: false, code: 'cargo_fit' };
    for (let r = item.row; r < item.row + rows; r++) for (let c = item.col; c < item.col + cols; c++) {
      const key = r * 3 + c; if (used.has(key)) return { ok: false, code: 'cargo_fit' }; used.add(key);
    }
  }
  return { ok: true, strapId: encodeRack(layout) };
}
// Dimensions are width/depth/height (D5); the caller supplies the actual
// carrier's usable envelope in the same axes. Missing D7 motorbike rack data
// must stay unknown, rather than certifying it from an unrelated truck bed.
function physicalRackFit(value, layout, cargoM) {
  if (!Array.isArray(cargoM) || cargoM.length !== 3 || !cargoM.every(n => finite(n) && n > 0)) return freezeData({ ok: false, code: 'cargo_dimensions_required' });
  if (!validateRack(value, layout).ok) return freezeData({ ok: false, code: 'cargo_fit' });
  const cellM = [cargoM[0] / 3, cargoM[1] / 3, cargoM[2]], parcels = [];
  for (const item of layout) {
    const p = value.pieces.find(p => p.id === item.id), dims = p.dims;
    if (!Array.isArray(dims) || dims.length !== 3 || !dims.every(n => finite(n) && n > 0)) return freezeData({ ok: false, code: 'parcel_dimensions_required' });
    const [width, depth, height] = item.rotated ? [dims[1], dims[0], dims[2]] : dims;
    const rows = Math.ceil(depth / cellM[1] - 1e-9), cols = Math.ceil(width / cellM[0] - 1e-9);
    const allocated = { rows: item.rotated ? p.cols : p.rows, cols: item.rotated ? p.rows : p.cols };
    const availableM = [allocated.cols * cellM[0], allocated.rows * cellM[1], cellM[2]];
    // A parcel must fit its own puzzle cells, even if adjacent cells are empty.
    const fits = rows <= allocated.rows && cols <= allocated.cols &&
      [width, depth, height].every((n, i) => n <= availableM[i] + 1e-9);
    parcels.push({ id: p.id, sizeM: [width, depth, height], required: { rows, cols }, allocated, availableM, fits });
  }
  return freezeData({ ok: parcels.every(p => p.fits), cellM, cargoM: [...cargoM], parcels });
}
function decodeRack(id, task) {
  if (typeof id !== 'string' || !/^rack(?:\.[0-2][0-2][01]){3,6}$/.test(id)) return null;
  return id.split('.').slice(1).map((s, i) => ({ id: task.rack.pieces[i]?.id, row: +s[0], col: +s[1], rotated: s[2] === '1' }));
}
const hotWord = (seconds, table) => seconds <= table.defaults.hotSeconds[0] ? 'Nóng' : seconds <= table.defaults.hotSeconds[1] ? 'Ấm' : 'Nguội';
const windowGrade = (seconds, bounds) => seconds >= bounds[0] && seconds <= bounds[1] ? 1.25 : .8;
const cracks = (m, table) => Math.min(3, (m.maxDecelMps2 > table.transportDetails.xe_om.tolerances.hardBrakeMps2 ? Math.max(1, m.hardBrakes ?? 1) : 0) + m.potholeHits.length + m.bumpCount);
const efficiencyGrade = (ratio, table) => ratio <= table.defaults.routeEfficiencyFullRatio ? 1.25 : Math.max(.8, 1.25 - (ratio - table.defaults.routeEfficiencyFullRatio));
function score(events, task, table) {
  if (task?.jobId !== 'giao_hang' || !roles.includes(task.role) || !['hoc_viec', 'tho', 'tho_ca'].includes(task.rank) || !Array.isArray(task.stops) || task.stops.length < 3 || task.stops.length > 6) return failure('invalid_task');
  const evidence = telemetryMetrics(events, task, table); if (!evidence.ok) return failure(evidence.code);
  let committed, count = 0, tied = !task.bulky; const seen = new Set(), parts = [], receipts = [];
  for (const b of evidence.metrics.beats) {
    if (b.kind === 'bump' || b.kind === 'viol') continue;
    if (b.kind === 'tie' && task.bulky && !tied && !count) {
      const layout = decodeRack(b.payload.strapId, task);
      if (b.payload.action !== 'tighten' || !layout || !validateRack(task.rack, layout).ok || !routeRules.permutation(b.payload.order, task.stops)) return failure('cargo_fit');
      committed = [...b.payload.order]; tied = true; continue;
    }
    if (b.kind !== 'drop' || !tied) return failure('invalid_transition');
    if (!committed) {
      if (!routeRules.permutation(b.payload.order, task.stops)) return failure('order_required');
      committed = [...b.payload.order];
    }
    if (count === 0) {
      const planned = planRoute(table, { start: task.start, stops: task.stops, order: committed, vehicleKind: task.vehicleKind });
      if (!planned.ok) return failure(planned.code);
    }
    const stop = task.stops.find(s => s.id === b.payload.stopId);
    if (!stop || stop.role !== task.role || committed[count] !== stop.id || seen.has(stop.id)) return failure('wrong_stop');
    if (stop.frontId !== b.payload.frontId) return failure('wrong_door');
    const pose = routeRules.observationAt(events, task, b.atMs);
    if (!pose || distance(pose, stop.door) > table.defaults.doorRadiusM) return failure('out_of_range');
    if (pose.speed > table.defaults.telemetry.parkSpeedMps) return failure('moving_drop');
    const partial = telemetryMetrics(events.filter(e => e.atMs < b.atMs), task, table);
    if (!partial.ok) return failure(partial.code);
    const cracked = stop.parcel.kind === 'fragile' ? cracks(partial.metrics, table) : 0;
    const heat = hotWord(b.atMs / 1000 - stop.pickupS, table);
    const intact = stop.parcel.kind === 'hot' ? heat === 'Nóng' ? 1.25 : heat === 'Ấm' ? 1 : .8 : grade(cracked);
    parts.push({ time: windowGrade(b.atMs / 1000, stop.windowS), intact });
    receipts.push({ stopId: stop.id, frontId: stop.frontId, number: stop.address.number, atMs: b.atMs, cracks: cracked, hot: heat });
    seen.add(stop.id); count++;
  }
  if (count !== task.stops.length || !tied) return failure('incomplete');
  const final = events.findLast(e => e.kind === 'tel'), drop = evidence.metrics.beats.findLast(b => b.kind === 'drop');
  if (final.atMs <= drop.atMs) return failure('drop_unobserved');
  const mean = key => parts.reduce((n, p) => n + p[key], 0) / parts.length;
  const components = { time: mean('time'), intact: Math.min(mean('intact'), grade(evidence.metrics.bumpCount)), efficiency: efficiencyGrade(evidence.metrics.distanceM / task.plannedLengthM, table) };
  const weights = table.defaults.qualityWeights.giao_hang;
  return freezeData({ valid: true, flags: [], quality: qualityFromScore(Object.values(components).reduce((n, g, i) => n + weights[i] * normalized(g), 0)), components, receipts, committedOrder: committed });
}

export const makeGiaoHangPlugin = ruleFunction(supplied => {
  const table = freezeData(structuredClone(supplied)), row = table?.transportDetails?.giao_hang;
  if (table?.owner !== 'G5' || !row || !table.anchors?.fronts || !table.defaults?.qualityWeights?.giao_hang) return ruleError('invalid_table');
  return definePlugin({ id: 'giao_hang', group: 'transport', roles,
    makeTask: ruleFunction((seed, rank, ctx = {}) => {
      if (rank === 'chu') return ruleError('management_g9');
      const cfg = row.ranks[rank], role = ctx.role ?? 'tai_xe', kind = ctx.vehicle?.kind;
      if (!Number.isInteger(seed) || !cfg?.stopCount || !roles.includes(role) || !cfg.vehicleKinds.includes(kind)) return ruleError('invalid_rank_role_vehicle');
      const initial = ctx.initialObservation, access = ctx.startAccess;
      if (!initial || initial.atMs !== 0 || !['x', 'z', 'v', 'h'].every(k => finite(initial[k])) || !access || distance(initial, access) > table.defaults.doorRadiusM || typeof ctx.weather?.rain !== 'boolean') return ruleError('initial_context_required');
      const job = ctx.jobs?.rows?.find(r => r.id === 'giao_hang'); if (!job?.shiftMinutes) return ruleError('jobs_row_required');
      const shiftSeconds = job.shiftMinutes.map(n => n * 60), random = transportRandom(seed), vmax = kind === 'motorbike' ? SPEED.moto : SPEED[kind];
      const count = cfg.stopCount[0] + Math.floor(random() * (cfg.stopCount[1] - cfg.stopCount[0] + 1));
      const fronts = table.anchors.fronts.filter(f => f.selectable && f.address?.fictional && f.door && f.access).slice().sort((a, b) => distance(initial, a.access) - distance(initial, b.access) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const ranked = fronts.map(front => ({ front, path: planRoute(table, { start: { access }, stops: [{ id: front.id, access: front.access }], vehicleKind: kind }) }))
        .filter(value => value.path.ok).sort((a, b) => a.path.distanceM - b.path.distanceM || (a.front.id < b.front.id ? -1 : a.front.id > b.front.id ? 1 : 0)).map(value => value.front);
      for (let start = 0; start + count <= ranked.length; start++) for (let end = start + count - 1; end < ranked.length; end++) {
        const selected = [...ranked.slice(start, start + count - 1), ranked[end]].map((f, i) => ({ id: `d${i}.${role}`, frontId: f.id, role, door: { ...f.door }, access: { ...f.access }, address: structuredClone(f.address) }));
        const route = planRoute(table, { start: { access }, stops: selected, suggest: true, vehicleKind: kind }); if (!route.ok) continue;
        const stops = route.order.map(id => selected.find(s => s.id === id));
        let straight = 0, previous = initial; const cumulative = [];
        for (const s of stops) { straight += distance(previous, s.access); cumulative.push(routeEta(straight, vmax, table.defaults)); previous = s.access; }
        const etaS = cumulative.at(-1), minimum = route.distanceM / (table.defaults.minimumDurationSpeedFactor * vmax);
        if (etaS < shiftSeconds[0] || etaS > shiftSeconds[1] || minimum > etaS) continue;
        const bulky = rank === 'tho_ca';
        stops.forEach((s, i) => {
          const kind = i === 0 && cumulative[i] <= table.defaults.hotSeconds[0] ? 'hot' : i % 2 ? 'fragile' : 'heavy';
          const prop = bulky && i === 0 ? row.props.parcel_l : kind === 'hot' ? row.props.thermal_bag : kind === 'heavy' ? PORT_DESIGN.props.props.sack_25 : row.props.parcel_s;
          s.pickupS = 0; s.etaS = cumulative[i]; s.windowS = table.defaults.deliveryWindowSeconds.map(n => cumulative[i] + n);
          s.parcel = { kind, bulky: bulky && i === 0, dims: [...prop.dims], ...(prop.kg ? { kg: prop.kg } : {}) };
        });
        const puzzle = rack(stops, table); if (!puzzle.ok) continue;
        return freezeData({ jobId: 'giao_hang', seed, rank, role, vehicleKind: kind, vmax, loaded: false,
          initialObservation: { ...initial }, start: { access: { ...access } }, weather: { rain: ctx.weather.rain }, stops, route,
          plannedLengthM: route.distanceM, etaS, minDurationS: minimum, shiftSeconds, potholes: structuredClone(ctx.potholes ?? []),
          bulky, rack: puzzle, relay: { radiusM: row.tolerances.relayRadiusM, role, hudOnly: true }, defaultsSource: 'G5a defaults / APPROACH_G5 §5' });
      }
      return ruleError('no_route_in_shift');
    }),
    score: (events, task) => score(events, task, table),
    minDurationS: task => task?.jobId === 'giao_hang' && finite(task.vmax) && task.vmax > 0 ? task.route.distanceM / (table.defaults.minimumDurationSpeedFactor * task.vmax) : 0,
  });
});

export const deliveryRules = Object.freeze({ hotWord: Object.freeze(hotWord), windowGrade: Object.freeze(windowGrade),
  cracks: Object.freeze(cracks), efficiencyGrade: Object.freeze(efficiencyGrade),
  physicalRackFit: Object.freeze(physicalRackFit),
  rack: Object.freeze((stops, table) => freezeData(rack(stops, table))), validateRack: Object.freeze((value, layout) => freezeData(validateRack(value, layout))) });
