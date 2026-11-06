// ca_tau authority-neutral state machine. No timers, I/O, economy row or public plugin.
import { freezeData } from '../../econ.js';
import { definePlugin, scoreLog } from '../../jobs_api.js';
import { idleGapMs } from '../score_util.js';
import { PORT_DESIGN as D } from './design.js';
import { portRandom, validatePortEvents } from './common.js';
import { cranePlugin, scoreCraneRole } from './crane.js';
import { replayCraneTrack, createCraneCueProvider } from './crane_physics.js';
import { makeStevedoreRoleTask, scoreStevedoreRole } from './stevedore.js';
import { replayPortTruck } from './truck_physics.js';
import { SHIP_ROLE_JOBS } from './ship_settle.js';

const T = D.tuning.shipShift, frozen = freezeData, copy = x => structuredClone(x), finite = Number.isFinite;
export const SHIP_ROLES = frozen(Object.keys(SHIP_ROLE_JOBS));
const minimumRank = frozen({ lai_cau: 'tho', ra_hieu: D.ownerDefaults.stevedoreRoleMinimumRank, chang_buoc: D.ownerDefaults.stevedoreRoleMinimumRank, xe_tai: 'tho_ca' });
const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const id = value => typeof value === 'string' && value.length > 0 && value.length <= 160 && !/[\u0000-\u001f\u007f]/.test(value);
const exact = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const fail = code => frozen({ ok: false, code });
const stable = value => JSON.stringify(value, (_key, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const rankAllowed = (role, rank) => ranks.includes(rank) && ranks.indexOf(rank) >= ranks.indexOf(minimumRank[role]);
const roleOf = kind => kind === 'corner' || kind === 'lash_released' ? 'chang_buoc' : kind === 'signal' ? 'ra_hieu' : kind.startsWith('truck_') ? 'xe_tai' : 'lai_cau';
const stages = ['waiting', 'truck_parked', 'lash_released', 'crane_locked', 'crane_lifted', 'crane_placed', 'truck_left'];
const gameRows = jobs => ({ ...copy(jobs), rows: jobs.rows.filter(row => Object.values(SHIP_ROLE_JOBS).includes(row.id)).map(copy) });
const member = (m, nowMs) => ({ accountId: m.accountId, role: m.role, rank: m.rank, npc: false, lastSeenMs: nowMs, withdrawn: false, takenOver: false });

// G3b's pin replay is tied to a workpiece resting on its support. For UNLOAD that
// support is the SOURCE, before pickup. Build a separate, canonical G3b grading
// reference from the source's stationary span. Its markers are never ship/crane
// milestones: the original task.craneTrack and every human event stay untouched.
function sourcePinTask(task) {
  const { craneTrack, containerIds } = task;
  const milestones = containerIds.flatMap(containerId => {
    const pickup = craneTrack.milestones.find(m => m.containerId === containerId && m.kind === 'pickup');
    const previous = craneTrack.milestones.filter(m => m.kind === 'placed' && m.atMs < pickup.atMs).at(-1)?.atMs ?? -1;
    const index = craneTrack.track.findIndex((a, i, points) => {
      const b = points[i + 1];
      return b && a.atMs > previous && b.atMs <= pickup.atMs && ['x', 'y', 'z'].every(k => a[k] === b[k]);
    });
    if (index < 0) throw Error('missing_source_support');
    return [{ kind: 'pickup', containerId, atMs: craneTrack.track[index].atMs },
      { kind: 'placed', containerId, atMs: craneTrack.track[index + 1].atMs }];
  });
  return makeStevedoreRoleTask(task.seed, task.role, { ...task.basis, craneTrack: { track: craneTrack.track, milestones } });
}
function unloadPinTask(native) {
  const reference = sourcePinTask(native);
  if (reference.ok === false) throw Error(reference.code);
  return frozen({ ...native, corners: reference.corners, cues: reference.cues, minimumS: reference.minimumS,
    unloadPins: { version: 1, support: 'source' } });
}
// G3g/G3h must use this same task projection for direct G3b pin replay. It adapts
// the grading precondition, not the recorded log or the physical crane evidence.
export const shipStevedoreReplayTask = Object.freeze(task => {
  if (task?.role !== 'chang_buoc' || !task.unloadPins) return task;
  try {
    const native = makeStevedoreRoleTask(task.seed, task.role, task.basis);
    if (native.ok === false || stable(task) !== stable(unloadPinTask(native))) return fail('task_substitution');
    return sourcePinTask(native);
  } catch { return fail('task_substitution'); }
});
const scoreShipStevedore = (events, task) => scoreStevedoreRole(events, shipStevedoreReplayTask(task));

function makeRound(basis) {
  const { seed, shiftId, round, standardMinutes, jobsTable, roleRanks, weather, gameHour, anchor, containersPerRound } = basis;
  const random = portRandom(seed), seeds = Object.fromEntries(SHIP_ROLES.map(role => [role, Math.floor(random() * 2 ** 32)]));
  const durationMs = standardMinutes * 60000, slot = D.vehicles.vehicles.skeletal_trailer_40.containerSlots.find(s => s.id === '40ft');
  const trailer = D.vehicles.vehicles.skeletal_trailer_40, tractor = D.vehicles.vehicles.container_tractor;
  const distance = D.tuning.tasks.approachDistanceM[0], span = trailer.dims.L + distance;
  const containers = Array.from({ length: containersPerRound }, (_, i) => ({ id: `r${round}_c${i + 1}`, size: 'c40',
    from: [-distance, 0, i * span + slot.centre[2]], to: [0, slot.centre[1], i * span + slot.centre[2]],
    bay: { x: 0, z: i * span, heading: 0, width: tractor.dims.W + D.tuning.beats.xe_tai.park.bands.good.max.offsetM * 2 }, exitZ: i * span + distance }));
  const roleTasks = {}, npcScript = [], track = [], milestones = [];
  for (let i = 0; i < containers.length; i++) {
    const c = containers[i], base = i * durationMs / containers.length;
    const delay = () => T.npcOperationMs + Math.floor(random() * T.npcJitterMs);
    let atMs = base;
    const add = (kind, extra = {}) => { atMs += delay(); const op = { kind, role: roleOf(kind), containerId: c.id, atMs, delayMs: atMs - (npcScript.at(-1)?.atMs ?? base), ...extra }; npcScript.push(op); return atMs; };
    const parked = add('truck_parked');
    for (let corner = 1; corner <= 4; corner++) add('corner', { corner });
    const locked = add('crane_locked'), lifted = add('crane_lifted');
    // A task-seeded NPC course; remote actors interpolate milestones, never simulate.
    const moved = atMs + delay(), placed = add('crane_placed');
    // Reserve a distinct travel interval as well as a lowering interval.
    npcScript.at(-1).atMs += T.npcOperationMs; atMs = npcScript.at(-1).atMs;
    const placedAt = atMs; add('truck_left');
    const H = D.props.iso[c.size].H, highY = H + slot.centre[1] + 1;
    const point = (t, p) => ({ atMs: t, x: p[0], y: p[1], z: p[2] });
    track.push(point(base, [c.from[0], H + 1, c.from[2]]), point(parked, [c.from[0], H + 1, c.from[2]]),
      point(locked, [c.from[0], H, c.from[2]]), point(lifted, [c.from[0], highY, c.from[2]]),
      point(moved, [c.to[0], highY, c.to[2]]), point(placedAt, [c.to[0], H + slot.centre[1], c.to[2]]));
    milestones.push({ kind: 'pickup', containerId: c.id, atMs: locked }, { kind: 'placed', containerId: c.id, atMs: placedAt });
  }
  // G3b requires a continuous reachable track, including between containers.
  // The gap between slots leaves ample time for the empty spreader to return.
  const craneTrack = { track, milestones };
  for (const role of ['ra_hieu', 'chang_buoc']) {
    roleTasks[role] = makeStevedoreRoleTask(seeds[role], role, { rank: roleRanks[role], shiftId, round,
      containerIds: containers.map(c => c.id), craneTrack });
    if (roleTasks[role].ok === false) throw Error(roleTasks[role].code);
    if (role === 'chang_buoc') roleTasks[role] = unloadPinTask(roleTasks[role]);
  }
  roleTasks.lai_cau = cranePlugin.makeTask(seeds.lai_cau, roleRanks.lai_cau, { jobsTable, kind: 'ca_tau_round', shiftMinutes: standardMinutes,
    weather, gameHour, anchor, scenario: { orders: containers.map(c => ({ id: c.id, size: c.size, from: c.from, to: c.to, loaded: true })) } });
  const truckId = `truck_${round}_${seeds.xe_tai.toString(36)}`;
  roleTasks.xe_tai = {
    version: 1, kind: 'ca_tau_round', jobId: 'xe_tai', id: truckId, role: 'xe_tai', rank: roleRanks.xe_tai, seed: seeds.xe_tai, shiftId, round,
    durationMs, minimumS: standardMinutes * 60 * D.tuning.scoring.minimumStandardTimeFraction,
    tractorTrailer: { tractor: { x: 0, z: -distance - tractor.hitch.fifthWheel[2], heading: 0 }, trailer: { x: 0, z: -distance, heading: 0 } },
    handling: copy(tractor.handling), containerSlots: containers.map(c => ({ id: c.id, bay: c.bay, exitZ: c.exitZ })),
    controls: { keys: [], axes: ['drive', 'steer'], taps: { park: containers.map(c => c.id), depart: containers.map(c => c.id), left: containers.map(c => c.id), finish: [truckId] } },
    cues: [], requiredOperations: containers.map(c => `${c.id}_park`)
  };
  for (const op of roleTasks.ra_hieu.signals) npcScript.push({ kind: 'signal', role: 'ra_hieu', containerId: op.containerId,
    atMs: op.cueAtMs + T.signalLookbackMs / 2, signal: op.kind, signalId: op.id, delayMs: 0 });
  npcScript.sort((a, b) => a.atMs - b.atMs);
  return frozen({ schemaVersion: 1, kind: 'ca_tau_round', shiftId, round, durationMs, containers, roleTasks, npcScript, craneTrack,
    validation: copy(jobsTable.validation), afkLimitMs: basis.afkLimitMs, basis: copy(basis) });
}

export const makeShipShift = Object.freeze((seed, ctx = {}) => {
  try {
    const random = portRandom(seed), nowMs = ctx.nowMs ?? 0, jobsTable = ctx.tables?.jobs ?? ctx.jobsTable;
    if (!finite(nowMs) || nowMs < 0 || !jobsTable?.validation || !Array.isArray(jobsTable.rows) || !finite(ctx.tables?.economy?.afkMs)) return fail('tables_required');
    const roundCount = ctx.roundCount ?? D.ownerDefaults.caTauRounds, containersPerRound = ctx.containersPerRound ?? D.ownerDefaults.containersPerRound;
    if (!Number.isSafeInteger(roundCount) || roundCount < 1 || roundCount > D.tuning.props.maxInstancesPerBatch || containersPerRound !== D.ownerDefaults.containersPerRound) return fail('unsupported_counts');
    const rows = [...new Set(Object.values(SHIP_ROLE_JOBS))].map(job => jobsTable.rows.find(row => row.id === job));
    if (rows.some(row => !row?.shiftMinutes)) return fail('jobs_table');
    const low = Math.max(...rows.map(row => row.shiftMinutes[0])), high = Math.min(...rows.map(row => row.shiftMinutes[1]));
    const standardMinutes = ctx.standardMinutes ?? (low + high) / 2;
    if (!finite(standardMinutes) || standardMinutes < low || standardMinutes > high) return fail('invalid_duration');
    const shiftId = ctx.shiftId ?? `ship_${Math.floor(random() * 2 ** 32).toString(36)}`;
    if (!id(shiftId) || !Array.isArray(ctx.members) || ctx.members.length < 1 || ctx.members.length > SHIP_ROLES.length) return fail('invalid_members');
    if (ctx.members.some(m => !id(m.accountId) || !SHIP_ROLES.includes(m.role) || !rankAllowed(m.role, m.rank)) ||
      new Set(ctx.members.map(m => m.accountId)).size !== ctx.members.length || new Set(ctx.members.map(m => m.role)).size !== ctx.members.length) return fail('ineligible_role');
    const leaderId = ctx.leaderId ?? ctx.members[0].accountId;
    if (!ctx.members.some(m => m.accountId === leaderId)) return fail('invalid_leader');
    const members = ctx.members.map(m => member(m, nowMs)), roleRanks = Object.fromEntries(SHIP_ROLES.map(role => [role, members.find(m => m.role === role)?.rank ?? minimumRank[role]]));
    const basis = { shiftId, standardMinutes, jobsTable: gameRows(jobsTable), roleRanks, weather: copy(ctx.weather ?? { kind: 'clear' }),
      gameHour: ctx.gameHour ?? 12, anchor: copy(ctx.anchor ?? {}), containersPerRound, afkLimitMs: ctx.tables.economy.afkMs };
    const rounds = Array.from({ length: roundCount }, (_, i) => makeRound({ ...basis, round: i + 1, seed: Math.floor(random() * 2 ** 32) }));
    return frozen({ schemaVersion: 1, kind: 'ca_tau', shiftId, revision: 0, status: 'open', round: 0, leaderId, createdAtMs: nowMs,
      task: { schemaVersion: 1, kind: 'ca_tau', shiftId, roundCount, containersPerRound, totalContainers: roundCount * containersPerRound, rounds },
      members, roundStartedAtMs: null, deadlineMs: null, playUntilMs: null, progress: [], actions: [], logsByRole: {}, submitted: [],
      roundResults: [], receipts: [], lastAtByRole: {}, signalCursor: 0 });
  } catch (error) { return fail(error.message); }
});

const activeTask = state => state.task.rounds[state.round - 1];
function startRound(state, nowMs) {
  const task = activeTask(state);
  state.roundStartedAtMs = nowMs; state.playUntilMs = nowMs + task.durationMs;
  state.deadlineMs = state.playUntilMs + T.deadlineExtraMinutes * 60000;
  state.progress = task.containers.map(c => ({ containerId: c.id, stage: 'waiting', corner: 0, atMs: 0 }));
  state.actions = []; state.logsByRole = {}; state.submitted = []; state.lastAtByRole = {}; state.signalCursor = 0;
  for (const m of state.members) m.takenOver = m.takenOver || m.withdrawn || nowMs - m.lastSeenMs > T.disconnectNpcMs;
}
function doAction(state, a, actor, npc = false, task = activeTask(state)) {
  const current = state.progress.find(p => p.stage !== 'truck_left');
  if (!current || current.containerId !== a.containerId) return 'wrong_container';
  const role = roleOf(a.kind);
  if (a.role !== role || actor.role !== role) return 'wrong_role';
  if (!finite(a.atMs) || a.atMs < 0 || a.atMs > task.durationMs || a.atMs <= (state.lastAtByRole[role] ?? -1)) return 'event_order';
  if (a.kind === 'signal') {
    const op = task.roleTasks.ra_hieu.signals[state.signalCursor];
    if (!op || a.signalId !== op.id || a.containerId !== op.containerId || !D.groupTasks.ca_tau.signals.set.includes(a.signal)) return 'illegal_signal';
    state.signalCursor++;
  } else if (a.kind === 'corner') {
    if (current.stage !== 'truck_parked' || a.corner !== current.corner + 1 || a.corner > 4 || a.atMs < current.atMs) return 'corner_order';
    current.corner++; current.atMs = a.atMs;
    if (current.corner === 4) current.stage = 'lash_released';
  } else {
    const next = stages.indexOf(a.kind);
    if (next < 1 || a.kind === 'lash_released' || stages.indexOf(current.stage) !== next - 1 || a.atMs < current.atMs) return 'milestone_order';
    current.stage = a.kind; current.atMs = a.atMs;
  }
  const event = { ...copy(a), accountId: npc ? null : actor.accountId, npc };
  state.actions.push(event); state.lastAtByRole[role] = a.atMs;
  return null;
}
function lazilyAdvance(state, nowMs, events) {
  if (state.status !== 'running') return false;
  let changed = false;
  for (const m of state.members) if (!m.takenOver && nowMs - m.lastSeenMs > T.disconnectNpcMs) {
    m.takenOver = true; changed = true; events.push({ kind: 'npc_takeover', role: m.role, accountId: m.accountId });
  }
  const task = activeTask(state), elapsed = Math.min(task.durationMs, nowMs - state.roundStartedAtMs);
  // Every pass advances at least one finite scripted operation; no wall-clock timer.
  for (let pass = 0; pass < task.npcScript.length; pass++) {
    let advanced = false;
    for (const script of task.npcScript) {
      const real = state.members.find(m => m.role === script.role && !m.withdrawn && !m.takenOver);
      if (real || state.actions.some(a => a.npc && a.kind === script.kind && a.containerId === script.containerId && (a.corner ?? a.signalId ?? null) === (script.corner ?? script.signalId ?? null))) continue;
      const current = state.progress.find(p => p.stage !== 'truck_left');
      if (!current || script.containerId !== current.containerId) continue;
      const atMs = Math.max(script.atMs, current.atMs + (script.kind === 'signal' ? 0 : Math.max(0, script.delayMs)), (state.lastAtByRole[script.role] ?? -1) + 1);
      if (atMs > elapsed) continue;
      const a = { kind: script.kind, role: script.role, containerId: script.containerId, atMs };
      if (script.corner) a.corner = script.corner;
      if (script.kind === 'signal') { a.signal = script.signal; a.signalId = script.signalId; }
      const error = doAction(state, a, { role: script.role }, true);
      if (!error) { events.push(state.actions.at(-1)); changed = advanced = true; }
    }
    if (!advanced) break;
  }
  return changed;
}
function commandKeys(op) {
  if (op === 'state') return ['op', 'shiftId'];
  if (op === 'join') return ['op', 'shiftId', 'role', 'revision', 'reqId'];
  if (['leave', 'start', 'cancel'].includes(op)) return ['op', 'shiftId', 'revision', 'reqId'];
  if (op === 'action') return ['op', 'shiftId', 'round', 'revision', 'reqId', 'action'];
  if (op === 'submit') return ['op', 'shiftId', 'round', 'revision', 'reqId', 'events'];
  if (op === 'finalize') return ['op', 'shiftId'];
  return [];
}

export const applyShipShiftAction = Object.freeze((input, command, ctx = {}) => {
  try {
    if (input?.schemaVersion !== 1 || input.kind !== 'ca_tau' || command?.shiftId !== input.shiftId) return fail('not_found');
    const keys = commandKeys(command.op), nowMs = ctx.nowMs;
    if (!keys.length || !exact(command, keys) || !finite(nowMs) || nowMs < input.createdAtMs) return fail('bad_request');
    const originalMember = input.members.find(m => m.accountId === ctx.accountId);
    if (command.op === 'finalize' ? ctx.authority !== true : !originalMember && !(command.op === 'join' && ctx.partyMember === true && id(ctx.accountId))) return fail('not_found');
    if (command.op === 'action' || command.op === 'submit') {
      if (!Number.isSafeInteger(command.round) || command.round < 1 || command.round > input.task.roundCount) return fail('bad_request');
      // Includes ALL real wire fields and JSON punctuation, but not the internal op tag.
      const { op, ...body } = command;
      if (new TextEncoder().encode(JSON.stringify(body)).length > D.tuning.recorder.maxSubmitBytes) return fail('payload_too_large');
    }
    const mutating = !['state', 'finalize'].includes(command.op);
    const receiptRound = command.round ?? 0;
    let receipt;
    if (mutating) {
      if (!id(command.reqId) || !Number.isSafeInteger(command.revision) || command.revision < 0) return fail('bad_request');
      receipt = input.receipts.find(r => r.accountId === ctx.accountId && r.op === command.op && r.round === receiptRound && r.reqId === command.reqId);
      if (receipt && receipt.body !== stable(command)) return fail('idempotency_conflict');
      if (!receipt && command.revision !== input.revision) return fail('stale_revision');
    }
    const state = copy(input), events = [];
    const caller = state.members.find(m => m.accountId === ctx.accountId);
    let changed = lazilyAdvance(state, nowMs, events);
    // Observe a gap before refreshing this caller. A poll cannot undo takeover.
    if (caller) caller.lastSeenMs = Math.max(caller.lastSeenMs, nowMs);
    if (receipt) {
      if (changed) state.revision++;
      return frozen({ state, events, replay: true });
    }
    const op = command.op;
    if (op === 'join') {
      if (state.status !== 'open' || !SHIP_ROLES.includes(command.role) || !rankAllowed(command.role, ctx.member?.rank)) return fail('ineligible_role');
      if (caller || state.members.some(m => !m.withdrawn && m.role === command.role)) return fail('role_occupied');
      state.members.push(member({ accountId: ctx.accountId, role: command.role, rank: ctx.member.rank }, nowMs));
      state.task.rounds = state.task.rounds.map(t => makeRound({ ...t.basis, roleRanks: { ...t.basis.roleRanks, [command.role]: ctx.member.rank } }));
      changed = true;
    } else if (op === 'start') {
      if (ctx.accountId !== state.leaderId) return fail('forbidden');
      if (caller.withdrawn) return fail('ineligible_role');
      if (state.status !== 'open') return fail('invalid_status');
      state.status = 'running'; state.round = 1; startRound(state, nowMs); changed = true;
      lazilyAdvance(state, nowMs, events);
    } else if (op === 'cancel') {
      if (ctx.accountId !== state.leaderId) return fail('forbidden');
      if (!['open', 'running'].includes(state.status)) return fail('invalid_status');
      state.status = 'cancelled'; changed = true;
      events.push({ kind: 'cancelled', round: state.round });
    } else if (op === 'leave') {
      if (!caller || caller.withdrawn || !['open', 'running'].includes(state.status)) return fail('invalid_status');
      caller.withdrawn = true; caller.takenOver = true; changed = true;
      lazilyAdvance(state, nowMs, events);
    } else if (op === 'action' || op === 'submit') {
      if (state.status !== 'running') return fail('invalid_status');
      if (command.round !== state.round) return fail('wrong_round');
      if (!caller || caller.withdrawn || caller.takenOver) return fail('role_taken_over');
      if (nowMs > state.deadlineMs) return fail('round_expired');
      if (state.submitted.includes(caller.role)) return fail('already_submitted');
      if (op === 'action') {
        const a = command.action;
        const extra = a?.kind === 'corner' ? ['corner'] : a?.kind === 'signal' ? ['signal', 'signalId'] : [];
        if (!exact(a, ['kind', 'role', 'containerId', 'atMs', ...extra]) || !['corner', 'signal', 'truck_parked', 'crane_locked', 'crane_lifted', 'crane_placed', 'truck_left'].includes(a.kind)) return fail('bad_request');
        if (a.role !== caller.role) return fail('wrong_role');
        if (state.actions.filter(a => a.role === caller.role && !a.npc).length >= D.tuning.recorder.maxEvents) return fail('event_limit');
        if (!finite(a.atMs) || a.atMs > nowMs - state.roundStartedAtMs + T.maxActionLeadMs) return fail('future_action');
        const error = doAction(state, a, caller);
        if (error) return fail(error);
        events.push(state.actions.at(-1));
      } else {
        const task = activeTask(state).roleTasks[caller.role];
        const { op: _op, events: _events, ...submit } = command;
        const check = validatePortEvents(command.events, task, { submit,
          ...(caller.role === 'lai_cau' ? { cueProvider: createCraneCueProvider(task) } : {}) });
        if (!check.valid) return fail(check.flags[0] ?? 'invalid_log');
        if (command.events.some(e => e.atMs > nowMs - state.roundStartedAtMs + T.maxActionLeadMs)) return fail('future_event');
        state.logsByRole[caller.role] = copy(command.events); state.submitted.push(caller.role);
      }
      changed = true; lazilyAdvance(state, nowMs, events);
    }
    if (state.status === 'running') {
      const active = state.members.filter(m => !m.withdrawn && !m.takenOver);
      const due = nowMs >= state.deadlineMs || nowMs >= state.playUntilMs && state.progress.every(p => p.stage === 'truck_left') && active.every(m => state.submitted.includes(m.role));
      if (due) {
        const task = activeTask(state), result = scoreShipShift({ task: { ...task, actions: state.actions }, logsByRole: state.logsByRole, members: state.members });
        state.roundResults.push({ round: state.round, finishedAtMs: nowMs, result });
        events.push({ kind: 'round_done', round: state.round, quality: result.quality, valid: result.valid });
        if (state.round === state.task.roundCount) state.status = 'done';
        else { state.round++; startRound(state, nowMs); }
        changed = true;
      }
    }
    if (mutating) { state.receipts.push({ accountId: ctx.accountId, op, round: receiptRound, reqId: command.reqId, body: stable(command) }); changed = true; }
    if (changed) state.revision = input.revision + 1;
    return frozen({ state, events, replay: false });
  } catch { return fail('bad_request'); }
});

export const publicShipState = Object.freeze((state, accountId) => {
  if (state?.kind !== 'ca_tau' || !state.members.some(m => m.accountId === accountId)) return fail('not_found');
  const local = state.members.find(m => m.accountId === accountId), task = activeTask(state);
  return frozen({ schemaVersion: 1, kind: 'ca_tau', shiftId: state.shiftId, revision: state.revision, status: state.status, round: state.round,
    roundCount: state.task.roundCount, totalContainers: state.task.totalContainers, containersPerRound: state.task.containersPerRound,
    gameHour: task?.basis.gameHour ?? state.task.rounds[0].basis.gameHour,
    containers: copy(state.progress), members: SHIP_ROLES.map(role => {
      const m = state.members.find(m => m.role === role && !m.withdrawn);
      return { role, accountId: m?.accountId ?? null, npc: !m || m.takenOver, withdrawn: state.members.some(m => m.role === role && m.withdrawn), submitted: state.submitted.includes(role) };
    }), deadlines: { roundStartedAtMs: state.roundStartedAtMs, playUntilMs: state.playUntilMs, deadlineMs: state.deadlineMs },
    roundResults: state.roundResults.map(r => ({ round: r.round, quality: r.result.quality, valid: r.result.valid, finishedAtMs: r.finishedAtMs })),
    scene: task ? { containers: copy(task.containers), crane: { kind: task.roleTasks.lai_cau.crane.kind, pivotY: task.roleTasks.lai_cau.crane.pivotY },
      truck: copy(task.roleTasks.xe_tai.tractorTrailer) } : null,
    milestones: state.actions.map(({ accountId: _id, ...a }) => copy(a)),
    qualityEstimate: state.roundResults.at(-1)?.result.quality ?? 1,
    task: task && state.status === 'running' && !local.withdrawn && !local.takenOver ? copy(task.roleTasks[local.role]) : null });
});

const motion = (a, b) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dy) > Math.abs(dx) ? dy > 0 ? 'nang' : 'ha' : dx > 0 ? 'sang_phai' : dx < 0 ? 'sang_trai' : 'dung';
};
function pointAt(track, atMs) {
  if (atMs <= track[0].atMs) return track[0];
  const i = track.findIndex(p => p.atMs >= atMs);
  if (i < 0) return track.at(-1);
  const a = track[Math.max(0, i - 1)], b = track[i], f = b.atMs === a.atMs ? 0 : (atMs - a.atMs) / (b.atMs - a.atMs);
  return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
}
export const gradeShipSignal = Object.freeze((track, signal) => {
  if (!Array.isArray(track) || track.length < 2 || !finite(signal?.atMs) || !D.groupTasks.ca_tau.signals.set.includes(signal.signal) ||
    track.some((p, i) => !['atMs', 'x', 'y', 'z'].every(k => finite(p[k])) || i && p.atMs <= track[i - 1].atMs)) return fail('invalid_signal_track');
  const t = signal.atMs, begin = Math.max(0, t - T.signalLookbackMs), end = t + T.signalFollowMs;
  const expected = motion(pointAt(track, begin), pointAt(track, t)), correct = expected === signal.signal;
  const future = [t, ...track.filter(p => p.atMs > t && p.atMs <= end).map(p => p.atMs), end];
  const followed = correct && (signal.signal === 'dung' ? future.slice(1).every(at => motion(pointAt(track, t), pointAt(track, at)) === 'dung')
    : future.slice(1).some((at, i) => motion(pointAt(track, future[i]), pointAt(track, at)) === signal.signal));
  return frozen({ correct, followed, expected, signaller: correct ? 1.25 : .8, crane: correct ? followed ? 1.25 : .8 : null });
});

export const shipRolePlugin = Object.freeze(role => definePlugin({ id: SHIP_ROLE_JOBS[role], group: role === 'xe_tai' ? 'transport' : 'port', roles: [role],
  makeTask: (_seed, _rank, ctx) => ctx.task,
  minDurationS: task => task.minimumS ?? task.minimumDurationS,
  score: (events, task) => role === 'lai_cau' ? scoreCraneRole(events, task) : role === 'xe_tai' ? replayPortTruck(events, task) : scoreShipStevedore(events, task)
}));
function npcCraneTrack(task, actions) {
  const track = [];
  for (const container of task.containers) {
    const H = D.props.iso[container.size].H;
    for (const kind of ['crane_locked', 'crane_lifted', 'crane_placed']) {
      const a = actions.find(a => a.containerId === container.id && a.kind === kind);
      if (!a) continue;
      const floor = kind === 'crane_placed' ? container.to : container.from;
      track.push({ atMs: a.atMs, x: floor[0], y: H + (kind === 'crane_lifted' ? container.to[1] + 1 : floor[1]), z: floor[2] });
    }
  }
  return track;
}
export const scoreShipShift = Object.freeze(({ task, logsByRole = {}, members = [] } = {}) => {
  const invalid = flags => frozen({ valid: false, quality: .8, roles: {}, flags });
  try {
    if (!task?.basis || stable(makeRound(task.basis)) !== stable(Object.fromEntries(Object.entries(task).filter(([k]) => k !== 'actions')))) return invalid(['task_substitution']);
    const actions = task.actions ?? [], byRole = {}, real = members.filter(m => m.npc !== true);
    if (!Array.isArray(members) || new Set(real.map(m => m.accountId)).size !== real.length || new Set(real.map(m => m.role)).size !== real.length || real.some(m => !id(m.accountId) || !SHIP_ROLES.includes(m.role))) return invalid(['invalid_members']);
    const chain = { progress: task.containers.map(c => ({ containerId: c.id, stage: 'waiting', corner: 0, atMs: 0 })), actions: [], lastAtByRole: {}, signalCursor: 0 };
    for (const a of actions) {
      const actor = a.npc ? { role: a.role } : real.find(m => m.role === a.role && m.accountId === a.accountId);
      if (!actor || doAction(chain, a, actor, a.npc, task)) return invalid(['invalid_action_chain']);
    }
    let craneReplay;
    for (const role of SHIP_ROLES) {
      const m = real.find(m => m.role === role), events = logsByRole[role] ?? [], roleTask = task.roleTasks[role], flags = [];
      if (!m) flags.push('npc');
      if (m?.withdrawn) flags.push('withdrawn');
      if (m?.takenOver) flags.push('npc_takeover');
      if (m?.afk || m && idleGapMs(events, task.durationMs / 1000) >= task.afkLimitMs) flags.push('afk');
      if (!events.length) flags.push('missing_log');
      let scored = { valid: false, quality: .8, flags: [], milestones: [] };
      if (!flags.length) {
        scored = scoreLog({ validation: task.validation }, shipRolePlugin(role), events, roleTask);
        const replay = role === 'lai_cau' ? replayCraneTrack(events, roleTask) : role === 'xe_tai' ? replayPortTruck(events, roleTask) : scoreShipStevedore(events, roleTask);
        if (role === 'lai_cau') craneReplay = replay;
        flags.push(...(scored.flags ?? ['invalid_log']));
        if (!scored.valid) flags.push('role_replay');
        if (role === 'xe_tai' && events.some(e => e.kind === 'tap' && e.payload.c === 'depart' &&
          e.atMs < (actions.find(a => a.kind === 'crane_placed' && a.containerId === e.payload.id)?.atMs ?? Infinity))) flags.push('premature_depart');
        const kinds = role === 'lai_cau' ? ['crane_locked', 'crane_lifted', 'crane_placed'] : role === 'xe_tai' ? ['truck_parked', 'truck_left'] : role === 'chang_buoc' ? ['corner'] : ['signal'];
        const expected = (replay.milestones ?? []).filter(a => kinds.includes(a.kind)), recorded = actions.filter(a => a.role === role && !a.npc);
        if (expected.length !== recorded.length || expected.some(a => !recorded.some(b => b.kind === a.kind && b.containerId === a.containerId &&
          (role === 'chang_buoc' ? b.corner === a.sequence : role === 'ra_hieu' ? b.signalId === a.id && events.some(e => e.atMs === a.atMs && e.payload.id === a.id && e.payload.c === b.signal) : true) && Math.abs(a.atMs - b.atMs) <= T.milestoneToleranceMs))) flags.push('milestone_mismatch');
      }
      byRole[role] = { valid: flags.length === 0 && scored.valid, quality: finite(scored.quality) ? scored.quality : .8, flags: [...new Set(flags)],
        verifiedMinutes: flags.length === 0 && scored.valid ? Math.min(task.durationMs, events.at(-1).atMs) / 60000 : 0 };
    }
    const track = craneReplay?.track?.length ? craneReplay.track : npcCraneTrack(task, actions);
    const pairs = actions.filter(a => a.kind === 'signal').map(a => gradeShipSignal(track, a)).filter(p => p.ok !== false);
    if (pairs.length) {
      for (const [role, key] of [['ra_hieu', 'signaller'], ['lai_cau', 'crane']]) {
        const grades = pairs.map(p => p[key]).filter(finite);
        // G3b validates signal controls/IDs/order; its predictive cue grade cannot
        // also grade a response to actual past motion. Use the observed pair once.
        if (byRole[role].valid && grades.length) {
          const observed = Math.round(grades.reduce((a, b) => a + b, 0) / grades.length * 1e9) / 1e9; // sai số float không được kéo điểm sàn 0,8 xuống dưới sàn
          byRole[role].quality = role === 'ra_hieu' ? observed : (byRole[role].quality + observed) / 2;
        }
      }
    }
    const eligible = SHIP_ROLES.map(role => byRole[role]).filter(r => r.valid);
    const quality = eligible.length ? eligible.reduce((sum, r) => sum + r.quality, 0) / eligible.length : .8;
    return frozen({ valid: eligible.length > 0, quality, roles: byRole, flags: eligible.length ? [] : ['no_eligible_roles'] });
  } catch { return invalid(['invalid_task']); }
});
