// G2 owns ordinary work and the wallet. G3f owns ca_tau replay and progression.
import { assertSoloStore } from '../../shared/v2/index.js';
import { gameTime, vnDay } from '../../shared/v2/clock.js';
import { freezeData } from '../../shared/v2/econ.js';
import { isMinor } from '../../shared/safety.js';
import { jobRankState, shiftWindowOpen, shiftModifiers } from '../../shared/v2/jobs/rank.js';
import { createSoloJobs4 } from './jobs4.js';
import { portPlugins, portJobContext } from '../../shared/v2/jobs/port/index.js';
import { makeShipShift, applyShipShiftAction, publicShipState } from '../../shared/v2/jobs/port/ship_shift.js';
import { planShipSettlement, SHIP_ROLE_JOBS } from '../../shared/v2/jobs/port/ship_settle.js';

const clone = value => structuredClone(value);
const canonical = value => JSON.stringify(value, (_k, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
const fail = (code, status = 400) => { throw Object.assign(Error(code), { status }); };
const exact = (body, keys) => body && typeof body === 'object' && !Array.isArray(body) && Object.keys(body).sort().join(',') === [...keys].sort().join(',');
const id = s => typeof s === 'string' && s.length > 0 && s.length <= 160 && !/[\u0000-\u001f\u007f]/.test(s);
const key = account => {
  if (typeof account !== 'string' || !/^[A-Za-z0-9_:-]{1,128}$/.test(account)) fail('bad_request');
  return 'v2.jobs4.account.' + account;
};
const portKey = account => { key(account); return 'v2.jobs4.port.' + account; };
const accountState = (q, account) => q.get(key(account)) ?? { tasks: [], xp: {}, serial: 0 };
const publicReply = (shift, account, replay = false, read = false) => freezeData({ state: publicShipState(shift.state, account), ...(read ? {} : { replay }) });
const wireFailure = code => {
  if (['stale_revision', 'idempotency_conflict'].includes(code)) fail(code, 409);
  if (code === 'not_found') fail(code, 404);
  if (code === 'payload_too_large') fail(code, 413);
  if (['forbidden', 'ineligible_role', 'role_taken_over'].includes(code)) fail('forbidden', 403);
  fail('bad_request');
};

export function createSoloPortJobs4({ store, tables, now, rng, onEvent, flags = {}, plugins = portPlugins } = {}) {
  if (assertSoloStore(store) !== true || typeof now !== 'function' || typeof rng !== 'function') throw TypeError('port_solo_dependencies');
  const ordinary = createSoloJobs4({ store, tables, plugins, now, rng, onEvent, flags });
  return createSoloPortMixed({engine: ordinary, store, tables, now, rng, onEvent});
}

/** Standalone G3 mixed controller over the caller's EXISTING G2 engine/store.
 * The legacy family factory above retains its API; mixed logic has one owner. */
export function createSoloPortMixed({engine: ordinary, store, tables, now, rng, onEvent} = {}) {
  if (assertSoloStore(store) !== true || ordinary?.store !== store ||
      !['offers','accept','finish','state'].every(name => typeof ordinary[name] === 'function') ||
      typeof now !== 'function' || typeof rng !== 'function') throw TypeError('port_solo_engine_required');
  const time = () => {
    const value = now(); if (!Number.isFinite(value) || value < 0) fail('service_unavailable', 503);
    return Math.floor(value);
  };
  const load = (q, account) => q.get(portKey(account)) ?? { serial: 0, shifts: [], creates: [] };
  const eligible = ctx => ctx.canPlay === true && ctx.dailyLimitReached !== true && ctx.age !== 'u12' &&
    (!isMinor(ctx.age) || Number.isFinite(ctx.playedMinutesToday) && ctx.playedMinutesToday >= 0 && ctx.playedMinutesToday < tables.economy.u18.dailyLimitMinutes);
  const hour = at => { const t = gameTime(at); return t.hour + t.minute / 60; };
  const rank = (data, role, ctx) => jobRankState(tables, { jobId: SHIP_ROLE_JOBS[role], xp: data.xp[SHIP_ROLE_JOBS[role]] ?? 0,
    hasVenue: ctx.venues?.includes(SHIP_ROLE_JOBS[role]) === true }).rank;
  const open = (data, role, ctx, at) => shiftWindowOpen(tables, { jobId: SHIP_ROLE_JOBS[role], rank: rank(data, role, ctx), gameHour: hour(at) }) &&
    (ctx.weather?.kind ?? ctx.weather?.state ?? ctx.weather) !== 'thunderstorm';
  const checkBusy = (data, at, ctx) => {
    if (ctx.legacyJobAccepted === true || data.tasks.some(t => t.status === 'accepted' && t.expiresAt > at)) fail('not_eligible', 403);
  };
  function reserve(data, shift, account, ctx, at) {
    const state = shift.state, member = state.members.find(m => m.accountId === account);
    checkBusy(data, at, ctx);
    const jobId = SHIP_ROLE_JOBS[member.role], task = state.task.rounds[state.round - 1].roleTasks[member.role];
    const taskId = `j4:port:${shift.serial}:${state.round}`;
    // Use G2's actual accepted-task slot. Its raw finish cannot complete this
    // reservation (unreachable minimum); only the mixed planner closes it.
    data.tasks.push({ taskId, jobId, rank: rank(data, member.role, ctx), task: clone(task),
      role: member.role, portShiftId: state.shiftId, portRound: state.round, status: 'accepted', revision: 1,
      acceptedAt: state.roundStartedAtMs, expiresAt: Number.MAX_SAFE_INTEGER, minDurationS: Number.MAX_VALUE,
      modifiers: shiftModifiers(tables, { jobId, gameHour: hour(at), weather: ctx.weather }),
      playedMinutesAtStart: ctx.playedMinutesToday ?? 0, groupId: null });
  }
  const history = (data, jobId, at) => {
    const done = data.tasks.filter(t => t.status === 'done' && vnDay(t.finishedAt) === vnDay(at));
    return { earnedToday: done.reduce((sum, t) => sum + (t.result?.money ?? 0), 0),
      minutesWorkedToday: done.filter(t => t.jobId === jobId).reduce((sum, t) => sum + (t.result?.verifiedMinutes ?? 0), 0) };
  };
  function settleRounds(q, data, shift, account, ctx, at, notices) {
    const member = shift.state.members.find(m => m.accountId === account), jobId = SHIP_ROLE_JOBS[member.role];
    for (const round of shift.state.roundResults) {
      if (shift.settled.includes(round.round)) continue;
      const reservation = data.tasks.find(t => t.portShiftId === shift.state.shiftId && t.portRound === round.round);
      if (!reservation || reservation.status !== 'accepted') fail('service_unavailable', 503);
      const proof = round.result.roles[member.role], canPay = eligible(ctx);
      const evaluation = canPay ? proof : { ...proof, valid: false, flags: [...proof.flags, 'not_eligible'] };
      const createdAt = new Date(ctx.accountCreatedAt ?? at).getTime();
      const plan = planShipSettlement({ tables, members: [{ accountId: account, role: member.role, verified: true, evaluation,
        xp: data.xp[jobId] ?? 0, hasVenue: ctx.venues?.includes(jobId) === true, deviceId: 'solo', afkMs: ctx.jobIdleMs ?? 0,
        ...history(data, jobId, at), accountAgeMs: Number.isFinite(createdAt) ? Math.max(0, at - createdAt) : 0,
        playedMinutesToday: reservation.playedMinutesAtStart, isMinor: isMinor(ctx.age), modifiers: reservation.modifiers }] });
      if (plan.ok === false) fail('service_unavailable', 503);
      const paid = plan.members[0], pending = q.get('v2.jobs4.pendingWallet') ?? 0;
      if (!Number.isSafeInteger(pending) || pending < 0 || pending + paid.money > tables.economy.walletCap) fail('wallet_full', 409);
      q.set('v2.jobs4.pendingWallet', pending + paid.money);
      data.xp[jobId] = (data.xp[jobId] ?? 0) + paid.jobXp;
      reservation.status = 'done'; reservation.finishedAt = at; reservation.revision++;
      reservation.result = { ...paid, flags: [...new Set([...evaluation.flags, ...paid.flags])], taskId: reservation.taskId,
        finished: true, replay: false, groupId: null, revision: reservation.revision,
        level: jobRankState(tables, { jobId, xp: data.xp[jobId] }).level };
      shift.settled.push(round.round); shift.plans.push({ round: round.round, plan: clone(plan) });
      if (paid.valid) notices.push({ accountId: account, shiftId: reservation.taskId, jobId, quality: paid.quality, valid: true, amount: paid.money });
    }
  }
  function reconcile(q, data, shift, account, ctx, at, notices) {
    settleRounds(q, data, shift, account, ctx, at, notices);
    const member = shift.state.members.find(m => m.accountId === account);
    const blocked = !eligible(ctx) || !open(data, member.role, ctx, at) || member.withdrawn || member.takenOver;
    const currentReservation = data.tasks.find(t => t.portShiftId === shift.state.shiftId && t.portRound === shift.state.round && t.status === 'accepted');
    // Complete the previous round before testing the next round's window/age.
    if (shift.state.status === 'running' && !currentReservation && blocked) {
      const result = applyShipShiftAction(shift.state, { op: 'cancel', shiftId: shift.state.shiftId, revision: shift.state.revision,
        reqId: `solo-stop-${shift.state.round}` }, { accountId: account, nowMs: at });
      if (result.ok === false) wireFailure(result.code);
      shift.state = result.state;
    }
    if (shift.state.status === 'running' && !currentReservation) reserve(data, shift, account, ctx, at);
    if (shift.state.status !== 'running' || member.withdrawn) for (const task of data.tasks) {
      if (task.portShiftId === shift.state.shiftId && task.status === 'accepted') { task.status = 'cancelled'; task.revision++; }
    }
  }
  function transaction(account, work) {
    const notices = [];
    const reply = store.tx(q => work(q, notices));
    for (const notice of notices) try { onEvent?.('v2.shift.done', freezeData(notice)); } catch {}
    return reply;
  }
  function create(account = 'solo', body, ctx = {}) {
    if (!exact(body, ['role', 'reqId']) || !Object.hasOwn(SHIP_ROLE_JOBS, body.role) || !id(body.reqId)) fail('bad_request');
    const at = time();
    return transaction(account, q => {
      const port = load(q, account), receipt = port.creates.find(r => r.reqId === body.reqId);
      if (receipt) {
        if (receipt.body !== canonical(body)) fail('idempotency_conflict', 409);
        return publicReply(port.shifts.find(s => s.state.shiftId === receipt.shiftId), account, true);
      }
      if (!eligible(ctx)) fail('not_eligible', 403);
      const data = accountState(q, account); checkBusy(data, at, ctx);
      if (port.shifts.some(s => ['open', 'running'].includes(s.state.status) && !s.state.members[0].withdrawn)) fail('not_eligible', 403);
      if (!open(data, body.role, ctx, at)) fail('not_eligible', 403);
      const random = rng(); if (!Number.isFinite(random) || random < 0 || random >= 1) fail('service_unavailable', 503);
      const seed = Math.floor(random * 2 ** 32), serial = ++port.serial;
      const state = makeShipShift(seed, { tables, shiftId: `solo-ship-${serial}-${seed}`, nowMs: at, leaderId: account,
        members: [{ accountId: account, role: body.role, rank: rank(data, body.role, ctx) }],
        weather: ctx.weather, gameHour: hour(at), anchor: ctx.anchor });
      if (state.ok === false) wireFailure(state.code);
      const shift = { serial, state, settled: [], plans: [] };
      port.shifts.push(shift); port.creates.push({ reqId: body.reqId, body: canonical(body), shiftId: state.shiftId });
      q.set(portKey(account), port); return publicReply(shift, account);
    });
  }
  function command(account, op, body, ctx = {}) {
    const fields = ['state', 'finalize'].includes(op) ? ['shiftId'] : op === 'join' ? ['shiftId', 'role', 'revision', 'reqId'] :
      ['action', 'submit'].includes(op) ? ['shiftId', 'round', 'revision', 'reqId', op === 'action' ? 'action' : 'events'] : ['shiftId', 'revision', 'reqId'];
    if (!exact(body, fields) || !id(body.shiftId)) fail('bad_request');
    const at = time();
    return transaction(account, (q, notices) => {
      const port = load(q, account), shift = port.shifts.find(s => s.state.kind === 'ca_tau' && s.state.shiftId === body.shiftId);
      if (!shift) fail('not_found', 404);
      const data = accountState(q, account);
      const receipt = shift.state.receipts.some(r => r.accountId === account && r.op === op && r.round === (body.round ?? 0) && r.reqId === body.reqId);
      if (!receipt && ['start', 'action', 'submit'].includes(op) && !eligible(ctx)) fail('not_eligible', 403);
      if (!receipt && op === 'start') {
        checkBusy(data, at, ctx);
        if (!open(data, shift.state.members[0].role, ctx, at)) fail('not_eligible', 403);
      }
      // One real account only. G3f enforces own role, membership, receipts and
      // revisions before applying actions; no other member can be polled here.
      const result = applyShipShiftAction(shift.state, { op, ...clone(body) }, { accountId: account, nowMs: at,
        partyMember: false, authority: op === 'finalize', member: { rank: rank(data, body.role ?? shift.state.members[0].role, ctx) } });
      if (result.ok === false) wireFailure(result.code);
      shift.state = result.state;
      reconcile(q, data, shift, account, ctx, at, notices);
      q.set(key(account), data); q.set(portKey(account), port);
      return publicReply(shift, account, result.replay, op === 'state' || op === 'finalize');
    });
  }
  const shipShift = Object.freeze({ create, ...Object.fromEntries(['state', 'join', 'leave', 'start', 'action', 'submit', 'cancel', 'finalize']
    .map(op => [op, (account, body, ctx) => command(account, op, body, ctx)])) });
  const context = ctx => portJobContext(tables, ctx);
  const jobs = Object.freeze({ store, offers: (account = 'solo', ctx = {}) => ordinary.offers(account, context(ctx)),
    state: (account = 'solo', ctx = {}) => ordinary.state(account, context(ctx)),
    accept(account, body, ctx = {}) {
      if (accountState(store, account).tasks.find(t => t.taskId === body?.taskId)?.portShiftId) fail('not_eligible', 403);
      return ordinary.accept(account, body, context(ctx));
    },
    finish(account, body, ctx = {}) {
      if (accountState(store, account).tasks.find(t => t.taskId === body?.taskId)?.portShiftId) fail('not_eligible', 403);
      return ordinary.finish(account, body, context(ctx));
    },
  });
  return Object.freeze({ ...jobs, jobs, shipShift, ship: shipShift });
}

// No auth or persistence here: I1 binds the current local account/context.
export function createSoloPortTransport(adapter, { accountId = 'solo', context = () => ({ canPlay: true, age: '18+' }) } = {}) {
  return Object.freeze(Object.fromEntries(['create', 'state', 'join', 'leave', 'start', 'action', 'submit', 'cancel'].map(op => [op, async body => {
    try { return adapter.shipShift[op](accountId, body, context()); }
    catch (error) { if (error.status) return { error: error.message }; throw error; }
  }])));
}
