import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleFunction, ruleError } from '../../econ.js';
import { SPEED } from '../../../constants.js';
import { PORT_DESIGN } from '../port/design.js';
import { transportRandom, routeEta, qualityFromScore, telemetryMetrics } from './common.js';
import { planRoute, routeRules, routeDistances } from './route.js';

const finite = Number.isFinite, distance = routeRules.distance, failure = routeRules.failure;
const closeDistance = (a, b) => finite(a) && finite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const roles = ['tai_xe', 'chang_1', 'chang_2'];
const grade = n => n === 0 ? 1.25 : n === 1 ? 1 : .8;
const normalized = g => (g - .8) / .45;
const encodeRack = layout => 'rack.' + layout.map(p => `${p.row}${p.col}${p.rotated ? 1 : 0}`).join('.');
const dimensions = value => Array.isArray(value) && value.length === 3 && [0, 1, 2].every(i => finite(value[i]) && value[i] > 0);
const sameDimensions = (a, b) => dimensions(a) && dimensions(b) && a.every((n, i) => n === b[i]);
// Authored D5 measurement projection, checked against jobs_transport.json by NX118.
// Provisional ENGINEERING policy only: D7 still has no measured motorbike rack.
// Keep this independent of plugin creation; a supplied table cannot enlarge it.
const policyProps = freezeData({
  parcel_s: [.25, .18, .10], thermal_bag: [.38, .30, .30],
  parcel_m: [.40, .30, .25], parcel_l: [.60, .45, .40],
});
const carrierRanks = freezeData({ walk: ['hoc_viec'], bike: ['hoc_viec'], motorbike: ['tho', 'tho_ca'] });
const carrierPolicies = freezeData(Object.fromEntries(Object.entries(carrierRanks).map(([kind, ranks]) => {
  // P includes the fallback and excludes sack_25; only tho_ca draws parcel_l (2x2).
  const props = ['parcel_s', 'thermal_bag', 'parcel_m', ...(ranks.includes('tho_ca') ? ['parcel_l'] : [])];
  const cell = Math.max(...props.map(id => Math.max(policyProps[id][0], policyProps[id][1]) / (id === 'parcel_l' ? 2 : 1)));
  return [kind, [3 * cell, 3 * cell, Math.max(...props.map(id => policyProps[id][2]))]];
})));
function carrierRackM(kind) {
  return typeof kind === 'string' && Object.hasOwn(carrierPolicies, kind) ? carrierPolicies[kind] : null;
}
const originalProp = (row, kind, bulky) => bulky ? row.props.parcel_l : kind === 'hot' ? row.props.thermal_bag : kind === 'heavy' ? PORT_DESIGN.props.props.sack_25 : row.props.parcel_s;
const parcelData = (kind, bulky, prop) => ({ kind, bulky, dims: Array.isArray(prop?.dims) ? [...prop.dims] : [], ...(prop?.kg ? { kg: prop.kg } : {}) });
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
  const pieces = value?.pieces;
  if (!Array.isArray(pieces) || !pieces.length || pieces.length > 9 ||
      !Array.from(pieces).every(p => p && typeof p.id === 'string' && p.id.length &&
        Number.isInteger(p.rows) && p.rows >= 1 && p.rows <= 3 && Number.isInteger(p.cols) && p.cols >= 1 && p.cols <= 3) ||
      new Set(pieces.map(p => p.id)).size !== pieces.length ||
      !Array.isArray(layout) || layout.length !== pieces.length || !Array.from(layout).every(p => p && typeof p.id === 'string') ||
      new Set(layout.map(p => p.id)).size !== pieces.length) return { ok: false, code: 'cargo_fit' };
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
  return { ok: true, strapId: encodeRack(pieces.map(p => layout.find(item => item.id === p.id))) };
}
// Dimensions are width/depth/height (D5). An explicit diagnostic envelope is
// independent of the provisional delivery policy, and is not D7 certification.
function physicalRackFit(value, layout, cargoM) {
  if (!dimensions(cargoM)) return freezeData({ ok: false, code: 'cargo_dimensions_required' });
  if (!validateRack(value, layout).ok) return freezeData({ ok: false, code: 'cargo_fit' });
  const cellM = [cargoM[0] / 3, cargoM[1] / 3, cargoM[2]], parcels = [];
  for (const item of layout) {
    const p = value.pieces.find(p => p.id === item.id), dims = p.dims;
    if (!dimensions(dims)) return freezeData({ ok: false, code: 'parcel_dimensions_required' });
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
function pieceFits(piece, cargoM) {
  return physicalRackFit({ pieces: [piece] }, [{ id: piece.id, row: 0, col: 0, rotated: false }], cargoM).ok;
}
function taskCargoFits(task, table) {
  const row = table.transportDetails.giao_hang;
  const cargoM = carrierRackM(task.vehicleKind), cfg = row.ranks[task.rank], value = task.rack;
  if (!cargoM || !carrierRanks[task.vehicleKind].includes(task.rank) || !cfg?.vehicleKinds.includes(task.vehicleKind) ||
      task.vmax !== (task.vehicleKind === 'motorbike' ? SPEED.moto : SPEED[task.vehicleKind]) ||
      task.stops.length < cfg.stopCount[0] || task.stops.length > cfg.stopCount[1] ||
      task.bulky !== (task.rank === 'tho_ca') || value?.rows !== 3 || value.cols !== 3 ||
      !Array.isArray(value.pieces) || value.pieces.length !== task.stops.length ||
      !Array.from(task.stops).every(s => s && typeof s.id === 'string' && s.id.length) ||
      new Set(task.stops.map(s => s.id)).size !== task.stops.length) return false;
  const canonical = validateRack(value, value.solution);
  if (!canonical.ok || value.solutionId !== canonical.strapId || !physicalRackFit(value, value.solution, cargoM).ok) return false;
  for (const [i, stop] of task.stops.entries()) {
    const parcel = stop.parcel, piece = value.pieces.find(p => p.id === stop.id), bulky = task.bulky && i === 0;
    const kind = i === 0 && stop.etaS <= table.defaults.hotSeconds[0] ? 'hot' : i % 2 ? 'fragile' : 'heavy';
    if (!piece || !parcel || parcel.kind !== kind || parcel.bulky !== bulky ||
        piece.rows !== (bulky ? 2 : 1) || piece.cols !== (bulky ? 2 : 1) || !sameDimensions(piece.dims, parcel.dims)) return false;
    const authored = originalProp(row, parcel.kind, bulky);
    const prop = pieceFits({ ...piece, dims: authored?.dims }, cargoM) ? authored : row.props.parcel_m;
    if (!sameDimensions(parcel.dims, prop?.dims) || parcel.kg !== prop.kg) return false;
  }
  return true;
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
  if (!taskCargoFits(task, table)) return failure('cargo_fit');
  const evidence = telemetryMetrics(events, task, table); if (!evidence.ok) return failure(evidence.code);
  let committed, count = 0, tied = !task.bulky; const seen = new Set(), parts = [], receipts = [];
  for (const b of evidence.metrics.beats) {
    if (b.kind === 'bump' || b.kind === 'viol') continue;
    if (b.kind === 'tie' && task.bulky && !tied && !count) {
      const layout = decodeRack(b.payload.strapId, task);
      if (b.payload.action !== 'tighten' || !layout || !physicalRackFit(task.rack, layout, carrierRackM(task.vehicleKind)).ok || !routeRules.permutation(b.payload.order, task.stops)) return failure('cargo_fit');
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
      if (!Number.isInteger(seed) || !cfg?.stopCount || !roles.includes(role) || !cfg.vehicleKinds.includes(kind) || !carrierRackM(kind) || !carrierRanks[kind].includes(rank)) return ruleError('invalid_rank_role_vehicle');
      const initial = ctx.initialObservation, access = ctx.startAccess;
      if (!initial || initial.atMs !== 0 || !['x', 'z', 'v', 'h'].every(k => finite(initial[k])) || !access || distance(initial, access) > table.defaults.doorRadiusM || typeof ctx.weather?.rain !== 'boolean') return ruleError('initial_context_required');
      const job = ctx.jobs?.rows?.find(r => r.id === 'giao_hang'); if (!job?.shiftMinutes) return ruleError('jobs_row_required');
      const shiftSeconds = job.shiftMinutes.map(n => n * 60), random = transportRandom(seed), vmax = kind === 'motorbike' ? SPEED.moto : SPEED[kind];
      const count = cfg.stopCount[0] + Math.floor(random() * (cfg.stopCount[1] - cfg.stopCount[0] + 1));
      const fronts = table.anchors.fronts.filter(f => f.selectable && f.address?.fictional && f.door && f.access).slice().sort((a, b) => distance(initial, a.access) - distance(initial, b.access) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const distances = routeDistances(table, { access }, fronts, kind);
      const original = value => value.path ??= planRoute(table, { start: { access }, stops: [{ id: value.front.id, access: value.front.access }], vehicleKind: kind });
      const ranked = fronts.map((front, i) => {
        const value = { front, index: i + 1 };
        if (!distances || !distances.valid(0, 2) || !distances.valid(i + 1, 2)) {
          const path = original(value); value.distanceM = path.ok ? path.distanceM : Infinity;
        } else value.distanceM = distances.distance(0, i + 1);
        return value;
      }).filter(value => finite(value.distanceM)).sort((a, b) => {
        const delta = closeDistance(a.distanceM, b.distanceM) ? original(a).distanceM - original(b).distanceM : a.distanceM - b.distanceM;
        return delta || (a.front.id < b.front.id ? -1 : a.front.id > b.front.id ? 1 : 0);
      });
      // routeEta is a nondecreasing linear map for these positive defaults.
      // Otherwise retain the original route path, including its invalid verdicts.
      const monotoneEta = finite(table.defaults.routeDistanceFactor) && table.defaults.routeDistanceFactor > 0 &&
        finite(table.defaults.etaSpeedFactor) && table.defaults.etaSpeedFactor > 0 && finite(vmax) && vmax > 0;
      for (let start = 0; start + count <= ranked.length; start++) for (let end = start + count - 1; end < ranked.length; end++) {
        const candidates = [...ranked.slice(start, start + count - 1), ranked[end]];
        let exact = !distances || !distances.valid(0, count + 1) || candidates.some(s => !distances.valid(s.index, count + 1));
        if (!exact && monotoneEta) {
          const radial = candidates.map(s => distance(initial, s.front.access));
          const lower = routeEta(Math.max(...radial), vmax, table.defaults), upper = routeEta(2 * radial.reduce((n, d) => n + d, 0), vmax, table.defaults);
          if (closeDistance(lower, shiftSeconds[1]) || closeDistance(upper, shiftSeconds[0])) exact = true;
          else if (lower > shiftSeconds[1] || upper < shiftSeconds[0]) continue;
        }
        if (!exact) {
          const todo = candidates.map(value => ({ ...value }));
          let from = 0, length = 0, straight = 0, previous = initial, reachable = true;
          while (todo.length) {
            let best, bestDistance = Infinity;
            for (const s of todo) {
              const d = distances.distance(from, s.index);
              if (closeDistance(d, bestDistance)) { exact = true; break; }
              if (d < bestDistance) { best = s; bestDistance = d; }
            }
            if (exact) break;
            if (!best) { reachable = false; break; }
            length += bestDistance; straight += distance(previous, best.front.access); previous = best.front.access;
            from = best.index; todo.splice(todo.indexOf(best), 1);
          }
          if (!exact) {
            if (!reachable) continue;
            const eta = routeEta(straight, vmax, table.defaults), minimum = length / (table.defaults.minimumDurationSpeedFactor * vmax);
            exact = closeDistance(eta, shiftSeconds[0]) || closeDistance(eta, shiftSeconds[1]) || closeDistance(minimum, eta);
            if (!exact && (eta < shiftSeconds[0] || eta > shiftSeconds[1] || minimum > eta)) continue;
          }
        }
        const selected = candidates.map(({ front: f }, i) => ({ id: `d${i}.${role}`, frontId: f.id, role, door: { ...f.door }, access: { ...f.access }, address: structuredClone(f.address) }));
        const route = planRoute(table, { start: { access }, stops: selected, suggest: true, vehicleKind: kind }); if (!route.ok) continue;
        const stops = route.order.map(id => selected.find(s => s.id === id));
        let straight = 0, previous = initial; const cumulative = [];
        for (const s of stops) { straight += distance(previous, s.access); cumulative.push(routeEta(straight, vmax, table.defaults)); previous = s.access; }
        const etaS = cumulative.at(-1), minimum = route.distanceM / (table.defaults.minimumDurationSpeedFactor * vmax);
        if (etaS < shiftSeconds[0] || etaS > shiftSeconds[1] || minimum > etaS) continue;
        const bulky = rank === 'tho_ca';
        stops.forEach((s, i) => {
          const kind = i === 0 && cumulative[i] <= table.defaults.hotSeconds[0] ? 'hot' : i % 2 ? 'fragile' : 'heavy';
          const prop = originalProp(row, kind, bulky && i === 0);
          s.pickupS = 0; s.etaS = cumulative[i]; s.windowS = table.defaults.deliveryWindowSeconds.map(n => cumulative[i] + n);
          s.parcel = parcelData(kind, bulky && i === 0, prop);
        });
        const puzzle = rack(stops, table); if (!puzzle.ok) continue;
        const cargoM = carrierRackM(kind);
        for (const [i, stop] of stops.entries()) if (!pieceFits(puzzle.pieces[i], cargoM)) {
          stop.parcel = parcelData(stop.parcel.kind, stop.parcel.bulky, row.props.parcel_m);
          puzzle.pieces[i].dims = [...stop.parcel.dims];
          if (!pieceFits(puzzle.pieces[i], cargoM)) return ruleError('parcel_fit');
        }
        if (!physicalRackFit(puzzle, puzzle.solution, cargoM).ok) return ruleError('parcel_fit');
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
  carrierRackM: Object.freeze(carrierRackM),
  rack: Object.freeze((stops, table) => freezeData(rack(stops, table))), validateRack: Object.freeze((value, layout) => freezeData(validateRack(value, layout))) });
