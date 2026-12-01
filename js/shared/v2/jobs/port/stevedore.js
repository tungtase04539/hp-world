// G3b: task-local metres; pointer offsets are fractional centimetres. No economy authority.
import { definePlugin } from '../../jobs_api.js';
import { freezeData } from '../../econ.js';
import { PORT_DESIGN } from './design.js';
import { portRandom, fixedStep, gradeBeat, qualityFromBeats, validatePortEvents } from './common.js';

const D = PORT_DESIGN, T = D.tuning.stevedore, P = D.props.props;
const frozen = freezeData, copy = x => structuredClone(x), finite = Number.isFinite;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fail = code => frozen({ ok: false, code });
const badScore = (...flags) => frozen({ quality: .8, valid: false, flags });
const roles = D.tuning.tasks.roles.boc_xep;
const ranks = Object.keys(D.jobs.boc_xep.ranks);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = n => ((n + 180) % 360 + 360) % 360 - 180;
const radians = n => n * Math.PI / 180;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function jsonCopy(value) {
  const check = x => x === null || ['string', 'boolean'].includes(typeof x) || (typeof x === 'number' && finite(x)) ||
    (x && typeof x === 'object' && Object.values(x).every(check));
  if (!check(value)) throw Error('invalid_context');
  return copy(value);
}
function designCheck(design = D) { if (design !== D && !same(design, D)) throw Error('design_version'); }
function helperRoster(input) {
  const defaults = [{ slot: 'A', id: 'npc_a', kind: 'npc' }, { slot: 'B', id: 'npc_b', kind: 'npc' }];
  if (input === undefined) return defaults;
  // G2 owns human membership. This adapter deliberately supports the NPC option only;
  // a client-supplied identity or purported human completion cannot become assistance.
  if (!Array.isArray(input) || input.length !== defaults.length || input.some((h, i) =>
    !h || Object.keys(h).length !== 3 || h.slot !== defaults[i].slot || h.id !== defaults[i].id || h.kind !== 'npc')) throw Error('invalid_helper');
  return copy(input);
}
function ordinaryBasis(seed, rank, role, ctx) {
  portRandom(seed); designCheck(ctx.design);
  if (!ranks.includes(rank)) throw Error('invalid_rank');
  if (!roles.includes(role)) throw Error('invalid_role');
  const rows = Array.isArray(ctx.jobsTable) ? ctx.jobsTable : ctx.jobsTable?.rows;
  const row = rows?.find(r => r.id === 'boc_xep');
  if (!row || !Array.isArray(row.shiftMinutes) || row.shiftMinutes.length !== 2 || !row.shiftMinutes.every(finite)) throw Error('jobs_table');
  const standardMinutes = ctx.standardMinutes ?? row.shiftMinutes[1];
  if (!finite(standardMinutes) || standardMinutes < row.shiftMinutes[0] || standardMinutes > row.shiftMinutes[1]) throw Error('invalid_duration');
  const gameHour = ctx.gameHour ?? 12;
  if (!finite(gameHour)) throw Error('invalid_hour');
  return jsonCopy({ seed, rank, role, standardMinutes, gameHour, weather: ctx.weather ?? {},
    scenario: ctx.scenario ?? {}, anchor: ctx.anchor ?? {}, helpers: helperRoster(ctx.helpers) });
}
function ordinaryTask(basis, compact = false) {
  const { seed, rank, role, standardMinutes, weather, gameHour, scenario, anchor } = basis;
  const random = portRandom(seed), nonce = Math.floor(random() * 2 ** 32).toString(36);
  const id = `sx_${role}_${rank}_${nonce}`, forklift = rank !== 'hoc_viec';
  const drawnDistance = D.tuning.tasks.approachDistanceM[0] + random() * (D.tuning.tasks.approachDistanceM[1] - D.tuning.tasks.approachDistanceM[0]);
  const distanceM = compact ? D.tuning.tasks.approachDistanceM[0] : drawnDistance;
  const pallet = P.pallet_1210.dims, carton = P.carton_s.dims, sack = P.sack_25.dims;
  const topCols = Math.floor(sack[0] / carton[0]), topRows = Math.floor(pallet[1] / carton[1]);
  const bottomCount = Math.floor(pallet[1] / sack[1]);
  const maximum = forklift ? T.pieces[1] : Math.min(T.pieces[1], bottomCount + topCols * topRows);
  const drawnCount = T.pieces[0] + Math.floor(random() * (maximum - T.pieces[0] + 1));
  const n = compact ? T.pieces[0] : drawnCount;
  const beams = P.pallet_rack.dims.beamsAt;
  const pieces = [], requiredOperations = [];
  for (let i = 0; i < n; i++) {
    const prop = forklift ? ['crate_wood', 'bale_cloth', 'sack_50'][i % beams.length] : i < bottomCount ? 'sack_25' : 'carton_s';
    const d = P[prop].dims, layer = forklift ? 1 : i < bottomCount ? 1 : T.layers;
    const pid = `${role}_p${i + 1}`;
    const bay = Math.floor(i / (beams.length * 2));
    const slot = forklift
      ? { x: distanceM / 2 + bay * P.pallet_rack.dims.bayW + (i % 2 ? 1 : -1) * P.pallet_rack.dims.bayW / 4,
        y: beams[Math.floor(i / 2) % beams.length], z: 0 }
      : { x: distanceM / 2 + (layer === 1 ? 0 : ((i - bottomCount) % topCols - (topCols - 1) / 2) * carton[0]),
        y: pallet[2] + (layer === 1 ? 0 : sack[2]),
        z: layer === 1 ? (i - (bottomCount - 1) / 2) * sack[1] : (Math.floor((i - bottomCount) / topCols) - (topRows - 1) / 2) * carton[1] };
    const foreman = role === 'to_truong' && ['tho_ca', 'chu'].includes(rank);
    const owner = foreman && i >= n - basis.helpers.length ? basis.helpers[i - (n - basis.helpers.length)].slot : 'self';
    const p = { id: pid, prop, kg: P[prop].kg, layer, bay, owner,
      dims: [d[0], d[2] + (forklift ? pallet[2] : 0), d[1]],
      from: { x: -distanceM / 2, y: 0, z: i * pallet[1] }, slot, yawDeg: 0,
      glowPhaseMs: Math.floor(random() * T.chockGlowWidthMs), npcMs: D.tuning.shipShift.npcOperationMs + Math.floor(random() * D.tuning.shipShift.npcJitterMs) };
    pieces.push(p);
    if (owner === 'self') requiredOperations.push(`${pid}_lift`, `${pid}_place`, `${pid}_chock`, ...(forklift ? [`${pid}_strap`] : []));
  }
  const assignments = basis.helpers.filter(h => pieces.some(p => p.owner === h.slot)).map(h => ({ ...h,
    id: `${h.slot}_${h.id}`, pieceIds: pieces.filter(p => p.owner === h.slot).map(p => p.id) }));
  for (const a of assignments) requiredOperations.push(`assign_${a.slot}`, `helper_${a.slot}`);
  let position = pieces.find(p => p.owner === 'self').from, derivedS = 0;
  for (const p of pieces.filter(p => p.owner === 'self')) {
    derivedS += distance(position, p.from) / T.moveSpeedMs + distance(p.from, p.slot) / T.carrySpeedMs +
      T.liftHoldMs[1] / 1000 + T.chockGlowPeriodMs / 1000 + (forklift ? p.slot.y * 2 / T.carrySpeedMs + T.liftHoldMs[1] / 1000 : 0);
    position = p.slot;
  }
  const durationMs = standardMinutes * 60000;
  const minimumS = Math.max(derivedS, durationMs / 1000 * D.tuning.scoring.minimumStandardTimeFraction);
  if (minimumS > durationMs / 1000) {
    if (!compact) return ordinaryTask(basis, true);
    throw Error('unreachable_duration');
  }
  const rain = weather === 'rain' || weather?.rain > 0 || ['drizzle', 'showers', 'thunderstorm'].includes(weather?.kind);
  return frozen({ version: 1, kind: 'port_task', jobId: 'boc_xep', id, seed, rank, role,
    mechanicsRank: rank === 'chu' ? 'tho_ca' : rank, forklift, capacityKg: forklift ? 1.5 * 1000 : P.sack_25.kg,
    durationMs, minimumS, route: rain || forklift ? 'warehouse' : 'yard', weather, gameHour, scenario, anchor,
    pieces, gaps: pieces.map(p => ({ id: `${p.id}_gap`, pieceId: p.id })),
    straps: forklift ? pieces.map(p => ({ id: `${p.id}_strap`, pieceId: p.id })) : [], assignments,
    start: { ...pieces.find(p => p.owner === 'self').from, yawDeg: forklift ? 90 : 0 },
    pallet: { x: distanceM / 2, y: pallet[2], z: 0, width: pallet[0], depth: pallet[1] },
    bounds: [-distanceM - pallet[0], -distanceM, distanceM + Math.ceil(n / (beams.length * 2)) * P.pallet_rack.dims.bayW, n * pallet[1] + distanceM],
    controls: { keys: ['lift'], axes: ['move_x', 'move_z', 'balance', 'fork', 'turn'],
      pointer: { c: 'aim', hold: 'lift', bounds: [-pallet[0] * 50, -pallet[1] * 50, pallet[0] * 50, pallet[1] * 50] },
      taps: { rotate: ['left', 'right'], chock: pieces.filter(p => p.owner === 'self').map(p => `${p.id}_gap`),
        strap: forklift ? pieces.filter(p => p.owner === 'self').map(p => `${p.id}_strap`) : [],
        assign: assignments.map(a => a.id), tilt: forklift ? ['back', 'straight'] : [], cancel: ['load'], finish: [id], camera: ['toggle'] } },
    cues: [{ atMs: 0, c: 'lift' }], requiredOperations, basis });
}

export const makeRoleTask = Object.freeze((seed, role, ctx = {}) => {
  try { return ordinaryTask(ordinaryBasis(seed, ctx.rank ?? 'hoc_viec', role, ctx)); }
  catch (e) { return fail(e.message); }
});
function canonicalTask(task) {
  try { return task?.kind === 'port_task' && same(task, ordinaryTask(task.basis)); } catch { return false; }
}
const addFlag = (s, flag) => s.flags.includes(flag) ? s : { ...s, flags: [...s.flags, flag] };
function beat(s, id, type, metrics, job = 'boc_xep') {
  if (s.beats.some(b => b.id === id)) return addFlag(s, 'duplicate_operation');
  return { ...s, beats: [...s.beats, { id, ...gradeBeat(job, type, metrics) }] };
}
const nextPiece = s => s.pieces.find(p => p.owner === 'self' && p.status !== 'done');
const replacePiece = (s, p) => ({ ...s, pieces: s.pieces.map(old => old.id === p.id ? p : old) });
function initialState(task) {
  return { actor: { x: task.start.x, z: task.start.z, yawDeg: task.start.yawDeg },
    axes: { move_x: 0, move_z: 0, balance: 0, fork: 0, turn: 0 }, aim: { x: 0, z: 0 },
    liftDown: false, liftStartMs: null, carrying: null, forkY: 0, mastTiltDeg: 0, loadYawDeg: 0,
    phiDeg: 0, omegaDegS: 0, overAngleS: 0, drops: 0, cancelLoad: false,
    pieces: task.pieces.map(p => ({ ...p, status: 'waiting', position: p.from, placedAtMs: null, strapTaps: 0 })),
    helpers: task.assignments.map(a => ({ ...a, assignedAtMs: null, completed: false })),
    assistance: [], beats: [], flags: [], readyAtMs: 0, finished: false, aborted: false, atMs: 0 };
}
function footprint(p, at = p.position, yaw = p.placedYawDeg ?? 0) {
  const a = radians(yaw), c = Math.cos(a), s = Math.sin(a), w = p.dims[0] / 2, h = p.dims[2] / 2;
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, z]) => [at.x + x * c - z * s, at.z + x * s + z * c]);
}
function area(poly) { return Math.abs(poly.reduce((sum, p, i) => { const q = poly[(i + 1) % poly.length]; return sum + p[0] * q[1] - p[1] * q[0]; }, 0)) / 2; }
function intersection(subject, clip) {
  let out = subject;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], cross = p => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const input = out; out = [];
    for (let j = 0; j < input.length; j++) {
      const p = input[j], q = input[(j + 1) % input.length], cp = cross(p), cq = cross(q);
      if (cp >= -Number.EPSILON * 100) out.push(p);
      if ((cp >= 0) !== (cq >= 0)) { const t = cp / (cp - cq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
    }
  }
  return out.length ? area(out) : 0;
}
export const stevedorePlacement = Object.freeze((state, task, piece, position, yawDeg) => {
  if (!piece || ![position?.x, position?.y, position?.z, yawDeg].every(finite)) return frozen({ ok: false, code: 'invalid_placement' });
  const shape = footprint(piece, position, yawDeg), baseY = piece.slot.y;
  const others = state.pieces.filter(p => p.id !== piece.id && ['placed', 'done'].includes(p.status));
  const epsilon = Number.EPSILON * 1000;
  if (Math.abs(position.y - baseY) > epsilon) return frozen({ ok: false, code: 'floating_stack' });
  for (const p of others) {
    if (position.y < p.position.y + p.dims[1] - epsilon && position.y + piece.dims[1] > p.position.y + epsilon &&
      intersection(shape, footprint(p)) > epsilon) return frozen({ ok: false, code: 'interpenetration' });
  }
  let supports;
  if (task.forklift) supports = [{ dims: [P.pallet_rack.dims.bayW, 0, P.pallet_rack.dims.depth],
    position: { x: task.pallet.x + piece.bay * P.pallet_rack.dims.bayW, y: baseY, z: 0 } }];
  else if (piece.layer === 1) supports = [{ dims: [task.pallet.width, 0, task.pallet.depth], position: task.pallet }];
  else supports = others.filter(p => Math.abs(p.position.y + p.dims[1] - baseY) <= epsilon && p.status === 'done');
  const supported = supports.reduce((sum, p) => sum + intersection(shape, footprint(p)), 0) / area(shape);
  if (supported + epsilon < .6) return frozen({ ok: false, code: 'unsupported_stack', coverage: supported });
  const totalKg = task.forklift ? piece.kg : state.pieces.filter(p => ['placed', 'done'].includes(p.status)).reduce((kg, p) => kg + p.kg, piece.kg);
  const maxKg = task.forklift ? task.capacityKg : task.pieces.reduce((kg, p) => kg + p.kg, 0);
  if (piece.kg > task.capacityKg || totalKg > maxKg) return frozen({ ok: false, code: 'overweight' });
  return frozen({ ok: true, coverage: Math.min(1, supported), offsetCm: Number((Math.hypot(position.x - piece.slot.x, position.z - piece.slot.z) * 100).toPrecision(14)),
    yawDeg: Math.abs(wrap(yawDeg - piece.yawDeg)), stackKg: totalKg });
});
function drop(s, atMs, graded = true) {
  const p = s.pieces.find(p => p.id === s.carrying);
  if (!p) return { ...s, liftDown: false, liftStartMs: null, cancelLoad: false };
  s = replacePiece(s, { ...p, status: 'waiting', position: { x: s.actor.x, y: 0, z: s.actor.z }, from: { x: s.actor.x, y: 0, z: s.actor.z } });
  if (graded) s = beat(s, `drop_${s.drops + 1}`, 'drop', {});
  return { ...s, carrying: null, liftDown: false, liftStartMs: null, cancelLoad: false,
    phiDeg: 0, omegaDegS: 0, overAngleS: 0, drops: s.drops + (graded ? 1 : 0), readyAtMs: atMs };
}
function isComplete(s, task) { return task.requiredOperations.every(id => s.beats.some(b => b.id === id && b.complete)); }
function releaseLoad(s, event, task) {
  if (!s.carrying) return { ...s, liftDown: false, liftStartMs: null, cancelLoad: false };
  if (s.cancelLoad) return drop(s, event.atMs);
  const p = s.pieces.find(p => p.id === s.carrying);
  const heightError = task.forklift ? Math.abs(s.forkY - p.slot.y) : 0;
  const position = { x: s.actor.x + s.aim.x / 100, y: p.slot.y, z: s.actor.z + s.aim.z / 100 };
  const check = stevedorePlacement(s, task, p, position, s.loadYawDeg);
  if (!check.ok || (task.forklift && s.mastTiltDeg !== 0) || heightError * 100 > D.tuning.beats.boc_xep.place.bands.good.max.offsetCm) return drop(s, event.atMs);
  const metrics = { offsetCm: Math.hypot(check.offsetCm, heightError * 100), yawDeg: check.yawDeg };
  s = beat(s, `${p.id}_place`, 'place', metrics);
  s = replacePiece(s, { ...p, status: 'placed', position, placedYawDeg: s.loadYawDeg, placedAtMs: event.atMs,
    coverage: check.coverage, stackKg: check.stackKg });
  return { ...s, liftDown: false, liftStartMs: null, carrying: null, phiDeg: 0, omegaDegS: 0, overAngleS: 0 };
}
function applyOrdinary(s, e, task) {
  if (s.aborted || s.finished) return addFlag(s, 'after_finish');
  if (e.atMs > task.durationMs) return addFlag(s, 'event_after_deadline');
  const { c, id, v } = e.payload;
  if (e.kind === 'ax') return { ...s, axes: { ...s.axes, [c]: v } };
  if (e.kind === 'pt') return { ...s, aim: { x: e.payload.x, z: e.payload.y } };
  if (e.kind === 'kd') {
    const p = nextPiece(s);
    if (!p || p.status !== 'waiting' || distance(s.actor, p.from) > Math.max(...P.pallet_1210.dims) / 2 ||
      (task.forklift && s.forkY > D.tuning.beats.boc_xep.place.bands.good.max.offsetCm / 100)) return addFlag(s, 'unreachable_lift');
    return { ...s, liftDown: true, liftStartMs: e.atMs, loadYawDeg: p.yawDeg };
  }
  if (e.kind === 'ku') return releaseLoad(s, e, task);
  if (e.kind !== 'tap') return addFlag(s, 'invalid_kind');
  if (c === 'camera') return s;
  if (c === 'tilt') return task.forklift ? { ...s, mastTiltDeg: id === 'back' ? -T.balanceSafeDeg : 0 } : addFlag(s, 'invalid_control');
  if (c === 'cancel') return { ...s, cancelLoad: true };
  if (c === 'finish') {
    if (!isComplete(s, task)) return addFlag(s, 'incomplete');
    if (e.atMs / 1000 < task.minimumS) return addFlag(s, 'early_finish');
    if (s.liftDown || Object.values(s.axes).some(v => v !== 0)) return addFlag(s, 'held_on_finish');
    return { ...s, finished: true };
  }
  if (c === 'rotate') return s.carrying ? { ...s, loadYawDeg: wrap(s.loadYawDeg + (id === 'left' ? -90 : 90)) } : addFlag(s, 'wrong_order');
  if (c === 'assign') {
    const h = s.helpers.find(h => h.id === id);
    if (!h || h.assignedAtMs !== null) return addFlag(s, h ? 'duplicate_operation' : 'invalid_helper');
    s = beat(s, `assign_${h.slot}`, 'assign', {});
    return { ...s, helpers: s.helpers.map(old => old.id === id ? { ...old, assignedAtMs: e.atMs } : old) };
  }
  const p = nextPiece(s);
  if (!p || p.status !== 'placed') return addFlag(s, 'wrong_order');
  if (distance(s.actor, p.position) > Math.max(...P.pallet_1210.dims)) return addFlag(s, 'unreachable_action');
  if (c === 'chock') {
    if (id !== `${p.id}_gap` || p.chocked) return addFlag(s, 'wrong_order');
    const onset = p.placedAtMs + p.glowPhaseMs, phase = ((e.atMs - onset) % T.chockGlowPeriodMs + T.chockGlowPeriodMs) % T.chockGlowPeriodMs;
    s = beat(s, `${p.id}_chock`, 'chock', { errorMs: Math.abs(phase - T.chockGlowWidthMs / 2), glowing: e.atMs >= onset && phase <= T.chockGlowWidthMs });
    s = replacePiece(s, { ...p, chocked: true, status: task.forklift ? 'placed' : 'done' });
    return { ...s, readyAtMs: e.atMs };
  }
  if (c === 'strap') {
    if (!p.chocked || id !== `${p.id}_strap` || !task.forklift || p.strapTaps >= 2) return addFlag(s, 'wrong_order');
    const taps = p.strapTaps + 1;
    if (taps === 2) s = beat(s, `${p.id}_strap`, 'strap', {});
    s = replacePiece(s, { ...p, strapTaps: taps, status: taps === 2 ? 'done' : 'placed' });
    return { ...s, readyAtMs: e.atMs };
  }
  return addFlag(s, 'invalid_control');
}
function stepOrdinary(s, dt, tick, task) {
  const atMs = (tick + 1) * D.tuning.simulation.stepSeconds * 1000;
  if (s.aborted || s.finished) return s.atMs === atMs ? s : { ...s, atMs };
  let next = { ...s, atMs };
  const axes = s.axes, speed = s.carrying ? T.carrySpeedMs : T.moveSpeedMs;
  let yaw = s.actor.yawDeg, vx, vz;
  if (task.forklift) {
    yaw = wrap(yaw - axes.move_x * 90 * speed / P.forklift_15.dims.wheelbase * dt);
    vx = Math.sin(radians(yaw)) * axes.move_z * speed; vz = Math.cos(radians(yaw)) * axes.move_z * speed;
  } else {
    const norm = Math.max(1, Math.hypot(axes.move_x, axes.move_z));
    vx = axes.move_x / norm * speed; vz = axes.move_z / norm * speed;
    if (vx || vz) yaw = Math.atan2(vx, vz) * 180 / Math.PI;
  }
  next.actor = { x: clamp(s.actor.x + vx * dt, task.bounds[0], task.bounds[2]),
    z: clamp(s.actor.z + vz * dt, task.bounds[1], task.bounds[3]), yawDeg: yaw };
  next.forkY = task.forklift ? clamp(s.forkY + axes.fork * T.carrySpeedMs * dt, 0, P.forklift_15.dims.liftMax) : 0;
  next.loadYawDeg = wrap(s.loadYawDeg + axes.turn * 90 * dt);
  if (s.liftDown && !s.carrying) {
    const p = nextPiece(s);
    if (p?.status === 'waiting') {
      const hold = T.liftHoldMs[0] + (T.liftHoldMs[1] - T.liftHoldMs[0]) * p.kg / task.capacityKg;
      if (atMs - s.liftStartMs >= hold) {
        if (distance(next.actor, p.from) > Math.max(...P.pallet_1210.dims) / 2) next = addFlag(next, 'unreachable_lift');
        else {
          next = replacePiece(next, { ...p, status: 'held' }); next.carrying = p.id;
          // A dropped piece's second pickup is necessary, but never duplicate credit.
          if (!next.beats.some(b => b.id === `${p.id}_lift`)) next = beat(next, `${p.id}_lift`, 'lift', {});
        }
      }
    }
  }
  if (next.carrying) {
    const p = next.pieces.find(p => p.id === next.carrying);
    const target = p.kg * T.weightBiasDegPerKg + axes.balance * T.balanceDisplayDeg * T.layers + s.mastTiltDeg;
    const acceleration = T.balanceSpringPerS2 * (target - s.phiDeg) - T.balanceDampingPerS * s.omegaDegS + T.turnBias * wrap(yaw - s.actor.yawDeg) / dt;
    next.omegaDegS = s.omegaDegS + acceleration * dt; next.phiDeg = s.phiDeg + next.omegaDegS * dt;
    next.overAngleS = Math.abs(next.phiDeg) > T.balanceDisplayDeg ? s.overAngleS + dt : 0;
    if (next.overAngleS >= T.dropOverAngleSeconds) next = drop(next, atMs);
  }
  for (const h of next.helpers) if (h.assignedAtMs !== null && !h.completed) {
    const pieces = next.pieces.filter(p => h.pieceIds.includes(p.id));
    if (atMs >= h.assignedAtMs + pieces.reduce((sum, p) => sum + p.npcMs, 0)) {
      // Scripted stand-in state, never a wire event or evidence for a human/G2 member.
      for (const p of pieces) next = replacePiece(next, { ...p, status: 'done', position: p.slot, placedYawDeg: p.yawDeg, coverage: 1 });
      next = beat(next, `helper_${h.slot}`, 'assign', {});
      next.helpers = next.helpers.map(old => old.slot === h.slot ? { ...old, completed: true } : old);
      next.assistance = [...next.assistance, { slot: h.slot, actorId: h.id, source: 'npc', pieceIds: h.pieceIds, completedAtMs: atMs }];
    }
  }
  return next;
}
export const createStevedoreReplay = Object.freeze(task => {
  if (!canonicalTask(task)) throw Error('task_substitution');
  return fixedStep({ initialState: initialState(task), step: (s, dt, tick) => stepOrdinary(s, dt, tick, task),
    applyInput: (s, e) => applyOrdinary(s, e, task) });
});
function drain(engine, atMs) {
  let snap = engine.drainTo(atMs);
  while (!snap.caughtUp) snap = engine.advance(0);
  return snap;
}
export const createStevedoreCueProvider = Object.freeze(task => {
  const sim = createStevedoreReplay(task); let count = 0;
  return Object.freeze(({ events, atMs, segmentStartMs, control, payload }) => {
    if (events.length < count) throw Error('cue_stream_rewind');
    sim.enqueue(events.slice(count)); count = events.length;
    // Keep the candidate's tick outside the cached prior-input simulation. Apart
    // from preserving half-open causality, this avoids rounding a boundary event
    // behind G3a's strictly monotonic enqueue cursor (e.g. 32700ms at 120Hz).
    const state = drain(sim, Math.max(sim.snapshot().targetMs, atMs - D.tuning.simulation.stepSeconds * 1000)).state;
    const cues = [{ atMs: 0, c: control }];
    if (control === 'lift' || control === 'aim') cues.push({ atMs: state.readyAtMs, c: control });
    if (control === 'chock') {
      const p = state.pieces.find(p => `${p.id}_gap` === payload.id && p.placedAtMs !== null);
      if (p) {
        const first = p.placedAtMs + p.glowPhaseMs, periods = Math.floor((segmentStartMs - first) / T.chockGlowPeriodMs);
        if (periods >= 0) cues.push({ atMs: first + periods * T.chockGlowPeriodMs, c: control, id: payload.id });
      }
    }
    if (control === 'strap') {
      const p = state.pieces.find(p => `${p.id}_strap` === payload.id);
      if (p?.chocked) cues.push({ atMs: state.readyAtMs, c: control, id: payload.id });
    }
    return frozen(cues);
  });
});
export const replayStevedore = Object.freeze((events, task, { fps = 30 } = {}) => {
  if (!canonicalTask(task)) return frozen({ state: null, beats: [], valid: false, flags: ['task_substitution'] });
  const evidence = validatePortEvents(events, task, { cueProvider: createStevedoreCueProvider(task) });
  if (!evidence.valid) return frozen({ state: null, beats: [], valid: false, flags: evidence.flags });
  const sim = createStevedoreReplay(task); sim.enqueue(events);
  const hMs = D.tuning.simulation.stepSeconds * 1000;
  const last = events.at(-1)?.atMs ?? 0, end = (Math.floor(last / hMs) + 1) * hMs;
  const frameMs = 1000 / (finite(fps) && fps > 0 ? fps : 30);
  let at = 0, snap = sim.snapshot();
  while (at < end) { at = Math.min(end, at + frameMs); snap = drain(sim, at); }
  const flags = [...snap.state.flags];
  if (!isComplete(snap.state, task) || !snap.state.finished) flags.push('incomplete');
  return frozen({ state: snap.state, beats: snap.state.beats, valid: flags.length === 0, flags: [...new Set(flags)], atMs: snap.atMs });
});
function scoreOrdinary(events, task) {
  if (task?.kind === 'ca_tau_round') return badScore('group_round_task');
  if (!canonicalTask(task)) return badScore('task_substitution');
  // Explicit branches keep ordinary roles distinct from ca_tau and from each other.
  switch (task.role) { case 'to_truong': case 'phu_a': case 'phu_b': break; default: return badScore('invalid_role'); }
  const replay = replayStevedore(events, task);
  const result = qualityFromBeats(replay.beats, { jobId: 'boc_xep', required: task.requiredOperations });
  return frozen({ quality: result.quality, valid: result.valid && replay.valid, flags: [...new Set([...replay.flags, ...result.flags])] });
}
export const stevedorePlugin = definePlugin({ id: 'boc_xep', group: 'port', roles,
  makeTask: (seed, rank, ctx = {}) => makeRoleTask(seed, ctx.role ?? 'to_truong', { ...ctx, rank }),
  makeRoleTask, score: scoreOrdinary, minDurationS: task => canonicalTask(task) ? task.minimumS : 0 });

function roleBasis(seed, role, ctx) {
  portRandom(seed); designCheck(ctx.design);
  if (!['ra_hieu', 'chang_buoc'].includes(role)) throw Error('invalid_role');
  const rank = ctx.rank ?? D.ownerDefaults.stevedoreRoleMinimumRank;
  if (!ranks.includes(rank)) throw Error('invalid_rank');
  if (typeof ctx.shiftId !== 'string' || !ctx.shiftId.length || !Number.isSafeInteger(ctx.round) || ctx.round < 1 ||
    !Array.isArray(ctx.containerIds) || ctx.containerIds.length !== D.ownerDefaults.containersPerRound ||
    ctx.containerIds.some(id => typeof id !== 'string' || !/^[a-zA-Z0-9_]{1,24}$/.test(id)) || new Set(ctx.containerIds).size !== ctx.containerIds.length) throw Error('invalid_round');
  const craneTrack = ctx.craneTrack;
  if (!craneTrack || !Array.isArray(craneTrack.track) || !Array.isArray(craneTrack.milestones)) throw Error('invalid_crane_track');
  if (craneTrack.track.length < 2) throw Error('invalid_crane_track');
  if (craneTrack.track.some((p, i) => ![p.atMs, p.x, p.y, p.z].every(finite) || p.atMs < 0 || (i && p.atMs <= craneTrack.track[i - 1].atMs))) throw Error('invalid_crane_track');
  for (let i = 1; i < craneTrack.track.length; i++) {
    const a = craneTrack.track[i - 1], b = craneTrack.track[i], seconds = (b.atMs - a.atMs) / 1000, v = D.tuning.crane.design;
    if (Math.abs(b.x - a.x) > v.trolleySpeedMs * seconds + Number.EPSILON * 1000 ||
      Math.abs(b.y - a.y) > v.hoistEmptyMs * seconds + Number.EPSILON * 1000 ||
      Math.abs(b.z - a.z) > v.gantrySpeedMs * seconds + Number.EPSILON * 1000) throw Error('unreachable_crane_track');
  }
  if (craneTrack.milestones.some(m => !ctx.containerIds.includes(m.containerId) || !finite(m.atMs) || m.atMs < 0 || !['pickup', 'placed'].includes(m.kind))) throw Error('invalid_milestone');
  for (const id of ctx.containerIds) if (!craneTrack.milestones.some(m => m.containerId === id && m.kind === 'pickup') ||
    !craneTrack.milestones.some(m => m.containerId === id && m.kind === 'placed')) throw Error('invalid_milestone');
  if (craneTrack.milestones.length !== ctx.containerIds.length * 2 || new Set(craneTrack.milestones.map(m => m.containerId + ':' + m.kind)).size !== craneTrack.milestones.length) throw Error('invalid_milestone');
  return jsonCopy({ seed, role, rank, shiftId: ctx.shiftId, round: ctx.round, containerIds: ctx.containerIds, craneTrack });
}
function mixedRoleTask(basis) {
  const { seed, role, rank, shiftId, round, containerIds, craneTrack } = basis;
  const random = portRandom(seed), id = `sx_${role}_${round}_${Math.floor(random() * 2 ** 32).toString(36)}`;
  const signals = [], corners = [], cues = [];
  for (const containerId of containerIds) {
    const pickup = craneTrack.milestones.find(m => m.containerId === containerId && m.kind === 'pickup');
    const placed = craneTrack.milestones.find(m => m.containerId === containerId && m.kind === 'placed');
    if (pickup.atMs >= placed.atMs) throw Error('invalid_milestone');
    const track = craneTrack.track.filter(p => p.atMs >= pickup.atMs && p.atMs <= placed.atMs);
    for (let i = 1; i < track.length; i++) {
      const a = track[i - 1], b = track[i], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
      if (dz && !dx && !dy) continue;
      const kind = Math.abs(dy) > Math.abs(dx) ? dy > 0 ? 'nang' : 'ha' : dx > 0 ? 'sang_phai' : dx < 0 ? 'sang_trai' : 'dung';
      const previous = signals.at(-1);
      if (previous?.containerId === containerId && previous.kind === kind) { previous.endAtMs = b.atMs; continue; }
      const sequence = signals.filter(s => s.containerId === containerId).length + 1;
      const sid = `${containerId}_${sequence}_${kind}`;
      const cueAtMs = Math.max(0, a.atMs - D.tuning.shipShift.signalLookbackMs);
      signals.push({ id: sid, kind, containerId, sequence, cueAtMs, movementAtMs: a.atMs, endAtMs: b.atMs });
      cues.push({ atMs: cueAtMs, c: kind, id: sid });
    }
    for (let index = 1; index <= 4; index++) {
      const cid = `${containerId}_pin_${index}`;
      corners.push({ id: cid, containerId, index, cueAtMs: placed.atMs });
      cues.push({ atMs: placed.atMs, c: 'corner', id: cid }, { atMs: placed.atMs, c: 'check', id: cid });
    }
  }
  if (role === 'ra_hieu' && !signals.length) throw Error('missing_signal_track');
  const end = Math.max(...craneTrack.track.map(p => p.atMs), ...craneTrack.milestones.map(m => m.atMs));
  const durationMs = end + D.tuning.shipShift.placeholderExtraSeconds * 1000;
  const requiredOperations = (role === 'ra_hieu' ? signals : corners).map(op => op.id);
  const minimumS = Math.max(...(role === 'ra_hieu' ? signals : corners).map(op => op.cueAtMs)) / 1000;
  return frozen({ version: 1, kind: 'ca_tau_round', jobId: 'boc_xep', id, seed, rank, role, shiftId, round, containerIds,
    craneTrack, signals, corners, durationMs, minimumS, requiredOperations, basis,
    controls: { keys: [], axes: [], taps: role === 'ra_hieu'
      ? Object.fromEntries(D.groupTasks.ca_tau.signals.set.map(k => [k, signals.map(s => s.id)]))
      : { corner: corners.map(c => c.id), check: corners.map(c => c.id), cancel: corners.map(c => c.id) } },
    cues: [...cues, ...corners.map(c => ({ atMs: c.cueAtMs, c: 'cancel', id: c.id }))] });
}
export const makeStevedoreRoleTask = Object.freeze((seed, role, ctx = {}) => {
  try { return mixedRoleTask(roleBasis(seed, role, ctx)); } catch (e) { return fail(e.message); }
});
export const scoreStevedoreRole = Object.freeze((events, task) => {
  try {
    if (!same(task, mixedRoleTask(task.basis))) return badScore('task_substitution');
    const evidence = validatePortEvents(events, task);
    if (!evidence.valid) return badScore(...evidence.flags);
    const flags = new Set(), beats = [], milestones = [], checked = new Set(); let cursor = 0, attempts = 0;
    const operations = task.role === 'ra_hieu' ? task.signals : task.corners;
    for (const e of events) {
      const { id, c } = e.payload, op = operations[cursor];
      if (e.atMs > task.durationMs) flags.add('event_after_deadline');
      if (!op || id !== op.id) { flags.add('wrong_order'); continue; }
      if (task.role === 'chang_buoc' && c === 'cancel') {
        // A real cancelled seating attempt is a performed miss, not a completed
        // pin. The four unique completion IDs must still arrive in strict order.
        if (e.atMs < op.cueAtMs) { flags.add('wrong_order'); continue; }
        checked.add(id); attempts++;
        beats.push({ id: `${id}_retry_${attempts}`, ...gradeBeat('chang_buoc', 'corner', { correct: false, firstTry: false }) });
        continue;
      }
      if (task.role === 'chang_buoc' && c === 'check') {
        if (e.atMs < op.cueAtMs || checked.has(id)) flags.add('wrong_order'); else checked.add(id);
        continue;
      }
      const metrics = task.role === 'ra_hieu'
        ? { correct: c === op.kind, inLookback: e.atMs >= op.cueAtMs && e.atMs <= op.movementAtMs,
          followed: op.movementAtMs >= e.atMs && op.movementAtMs - e.atMs <= D.tuning.shipShift.signalFollowMs }
        : { correct: c === 'corner' && e.atMs >= op.cueAtMs, firstTry: !checked.has(id) };
      if (task.role === 'chang_buoc' && !metrics.correct) { flags.add('wrong_order'); continue; }
      beats.push({ id, ...gradeBeat(task.role, task.role === 'ra_hieu' ? 'signal' : 'corner', metrics) });
      milestones.push({ kind: task.role === 'ra_hieu' ? 'signal' : 'corner', containerId: op.containerId, id, sequence: op.sequence ?? op.index, atMs: e.atMs }); cursor++;
    }
    if ((events.at(-1)?.atMs ?? 0) / 1000 < task.minimumS) flags.add('early_finish');
    const scored = qualityFromBeats(beats, { jobId: task.role, required: task.requiredOperations });
    return frozen({ quality: scored.quality, valid: scored.valid && !flags.size, flags: [...new Set([...flags, ...scored.flags])], milestones });
  } catch { return badScore('invalid_task'); }
});
