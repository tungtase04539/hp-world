// Dormant server entry. I1 injects authority, world weather, devices and lifecycle.
import fs from 'node:fs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { makeShipShift, applyShipShiftAction, publicShipState, scoreShipShift, SHIP_ROLES } from '../../../../js/shared/v2/jobs/port/ship_shift.js';
import { planShipSettlement, SHIP_ROLE_JOBS } from '../../../../js/shared/v2/jobs/port/ship_settle.js';
import { PORT_DESIGN } from '../../../../js/shared/v2/jobs/port/design.js';
import { jobRankState, shiftModifiers, shiftWindowOpen } from '../../../../js/shared/v2/jobs/rank.js';
import { normalizeLog, idleGapMs, eventsHash } from '../../../../js/shared/v2/jobs/score_util.js';
import { gameTime, vnDay } from '../../../../js/shared/v2/clock.js';
import { clampQuality } from '../../../../js/shared/v2/econ.js';
import { validateBusEvent } from '../../../../js/shared/v2/bus_events.js';
import { isMinor } from '../../../../js/shared/safety.js';
import { seedLegacyXpSql } from './index.js';
import { history } from './pay.js';
import { ledger } from '../quest3_store.js';
import { parseBool } from '../v2/registry.js';
import { v2bus } from '../v2/bus.js';
import { httpError } from '../../http/router.js';
import { createKeyedLimiter } from '../ratelimit.js';

const KIND = 'ca_tau', VERSION = 1, ROUNDS = PORT_DESIGN.ownerDefaults.caTauRounds;
const T = PORT_DESIGN.tuning.shipShift, MAX_BYTES = PORT_DESIGN.tuning.recorder.maxSubmitBytes;
const MAX_RECEIPTS = 50000, OPEN_MS = 10 * 60000; // Bounded engineering limits; no pay rules.
const uuid = s => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const opaque = s => typeof s === 'string' && s.length > 0 && s.length <= 160 && !/[\u0000-\u001f\u007f]/.test(s);
const exact = (o, keys) => !!o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const copy = x => structuredClone(x);
const fail = (code, status = 400) => { throw Object.assign(new Error(code), { status }); };
const retry = () => { throw Object.assign(new Error('membership_changed'), { retryPort: true }); };
function canonical(value, depth = 0) {
  if (depth > 32) fail('bad_request');
  if (value === null || ['string','boolean'].includes(typeof value)) return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + Array.from(value, v => canonical(v, depth + 1)).join(',') + ']';
  if (!value || typeof value !== 'object' || ![Object.prototype,null].includes(Object.getPrototypeOf(value))) fail('bad_request');
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k], depth + 1)).join(',') + '}';
}
const hash = value => createHash('sha256').update(canonical(value)).digest('hex');
const keysFor = op => op === 'create' ? ['role','reqId'] : op === 'state' ? ['shiftId'] :
  ['shiftId','revision','reqId', ...(op === 'join' ? ['role'] : op === 'action' ? ['round','action'] : op === 'submit' ? ['round','events'] : [])];
function validate(op, body) {
  if (!exact(body, keysFor(op))) fail('bad_request');
  // Size the COMPLETE body, before normalization, hashing or replay lookup.
  const encoded = canonical(body);
  if (Buffer.byteLength(JSON.stringify(body), 'utf8') > (['submit','action'].includes(op) ? MAX_BYTES : 2048) || Buffer.byteLength(encoded) > MAX_BYTES) fail('payload_too_large', 413);
  if (op !== 'create' && !uuid(body.shiftId) || op !== 'state' && !opaque(body.reqId) ||
      !['state','create'].includes(op) && (!Number.isSafeInteger(body.revision) || body.revision < 0) ||
      ['action','submit'].includes(op) && (!Number.isSafeInteger(body.round) || body.round < 1 || body.round > ROUNDS) ||
      ['create','join'].includes(op) && !SHIP_ROLES.includes(body.role)) fail('bad_request');
  if (op === 'submit') {
    if (!Array.isArray(body.events) || body.events.some((e, i) => !Number.isFinite(e?.atMs) || e.atMs < 0 || i && e.atMs <= body.events[i - 1].atMs)) fail('bad_request');
    const normalized = normalizeLog(body.events);
    if (!Array.isArray(normalized) || canonical(normalized) !== canonical(body.events)) fail('bad_request');
  }
}
function reducerError(result) {
  const code = result?.code;
  if (['forbidden','ineligible_role','role_taken_over'].includes(code)) fail('forbidden', 403);
  if (code === 'not_found') fail(code, 404);
  if (['stale_revision','idempotency_conflict'].includes(code)) fail(code, 409);
  if (code === 'payload_too_large') fail(code, 413);
  fail('bad_request');
}
const receiptKey = (accountId, op, body) => ({ accountId, op, round: body.round ?? 0, reqId: body.reqId });
function findReceipt(state, accountId, op, body) {
  if (op === 'state') return null;
  const key = receiptKey(accountId, op, body);
  const found = state.port.requests.find(r => Object.keys(key).every(k => r[k] === key[k]));
  if (found && found.hash !== hash({ kind: KIND, accountId, op, body })) fail('idempotency_conflict', 409);
  return found;
}
function addReceipt(state, accountId, op, body) {
  if (op === 'state') return;
  if (state.port.requests.length >= MAX_RECEIPTS) fail('bad_request');
  state.port.requests.push({ version: VERSION, ...receiptKey(accountId, op, body), hash: hash({ kind: KIND, accountId, op, body }) });
}
const membersOf = async (q, id) => (await q.query(`SELECT m.* FROM v2_jobs4_mixed_member m
  JOIN v2_jobs4_mixed_shift s ON s.id=m.shift_id WHERE s.kind='ca_tau' AND s.id=$1 ORDER BY m.account_id`, [id])).rows;
const shiftOf = (q, id, lock = false) => q.one(`SELECT * FROM v2_jobs4_mixed_shift WHERE kind='ca_tau' AND id=$1${lock ? ' FOR UPDATE' : ''}`, [id]);
const rosterKey = rows => rows.map(m => [m.account_id,m.role,m.round,m.task_id]);
const liveParty = (q, account, partyId) => q.one('SELECT 1 FROM game.party_member WHERE account_id=$1 AND party_id=$2', [account, partyId]);
const leaderOf = (q, partyId) => q.one('SELECT leader_id FROM game.party WHERE id=$1', [partyId]);

export function createPortShips(options = {}) {
  if (options.enabled === false) {
    const disabled = async () => fail('service_unavailable', 503);
    return Object.freeze(Object.fromEntries(['create','join','leave','start','action','state','submit','cancel','finalizeDue'].map(k => [k, disabled])));
  }
  const { db, tables, authority = {}, playtime = {}, bus, now = Date.now, weatherOf, eventModifiers = () => [], onEmissionError,
    seedOf = () => randomBytes(24).toString('hex'), standardMinutes } = options;
  if (!db?.tx || !db?.one || !db?.query || !tables?.economy || !tables?.jobs?.rows || !tables?.ranks?.rows || typeof now !== 'function') throw TypeError('port_dependencies');
  const clock = () => { const at = Math.floor(now()); if (!Number.isSafeInteger(at) || at < 0) fail('service_unavailable', 503); return at; };
  const present = (leader, id) => {
    const a = authority.sessionOf?.(leader), b = authority.sessionOf?.(id);
    return !!a?.entity && !!b?.entity && a.channel === b.channel && a.channel != null &&
      [a.entity.x,a.entity.z,b.entity.x,b.entity.z].every(Number.isFinite) && Math.hypot(a.entity.x - b.entity.x, a.entity.z - b.entity.z) <= 40;
  };
  const deviceOf = async id => {
    const value = await authority.deviceIdOf?.(id);
    return typeof value === 'string' && value.length > 0 && value.length <= 256 ? createHash('sha256').update(value).digest('hex') : null;
  };
  // Preload providers before checkout. Transactional adapters may use the passed q;
  // production gateway/playtime normally recheck their already-loaded live records.
  async function warm(ids) {
    if (typeof authority.context !== 'function') fail('service_unavailable', 503);
    for (const id of ids) { await authority.context(id); await playtime.usedTodayS?.(id); }
  }
  async function accountLocks(q, ids) {
    const rows = new Map();
    for (const id of [...new Set(ids)].sort()) rows.set(id, await q.one('SELECT id,status,age_band,created_at FROM accounts WHERE id=$1 FOR UPDATE', [id]));
    return rows;
  }
  async function context(q, id, accounts, at) {
    const row = accounts.get(id), ctx = await (authority.contextInTx ? authority.contextInTx(q, id) : authority.context(id, { q, now: at }));
    const seconds = await (playtime.usedTodaySInTx ? playtime.usedTodaySInTx(q, id) : playtime.usedTodayS?.(id, { q, now: at }));
    const persisted = await q.one('SELECT seconds FROM playtime_daily WHERE account_id=$1 AND day=$2', [id, vnDay(at)]);
    const played = Math.max(Number.isFinite(seconds) && seconds >= 0 ? seconds : 0, Number(persisted?.seconds ?? 0));
    const age = row?.age_band, knownPlaytime = Number.isFinite(seconds) && seconds >= 0;
    const eligible = row?.status === 'active' && row.age_band !== 'u12' && ctx?.banned !== true && ctx?.canPlay === true && ctx.dailyLimitReached !== true &&
      (!isMinor(age) || knownPlaytime && played < tables.economy.u18.dailyLimitMinutes * 60);
    return { ...(ctx ?? {}), eligible, age, playedMinutesToday: played / 60,
      accountAgeMs: row ? Math.max(0, at - new Date(row.created_at).getTime()) : 0 };
  }
  function requireEligible(ctx) { if (ctx.eligible !== true) fail('not_eligible', 403); }
  async function workSlot(q, id, at, shiftId = null) {
    if (await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted' AND expires_at>$2", [id, new Date(at)]) ||
        await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>$2", [id, new Date(at)])) fail('not_eligible', 403);
    if (await q.one(`SELECT 1 FROM v2_jobs4_mixed_member m JOIN v2_jobs4_mixed_shift s ON s.id=m.shift_id
      WHERE s.kind='ca_tau' AND m.account_id=$1 AND s.status IN ('open','running') AND s.expires_at>$2
      AND ($3::uuid IS NULL OR s.id<>$3) AND NOT EXISTS
        (SELECT 1 FROM jsonb_array_elements(s.state->'members') x WHERE x->>'accountId'=$1::text AND x->>'withdrawn'='true')`, [id,new Date(at),shiftId])) fail('not_eligible', 403);
  }
  async function rankFor(q, id, role, ctx, at) {
    const jobId = SHIP_ROLE_JOBS[role];
    // REAL G2 signature: (q, accountId, jobId, tables, nowMs), not a SQL string.
    const old = await seedLegacyXpSql(q, id, jobId, tables, at);
    const xp = Number(old.xp), hasVenue = ctx.venues?.includes(jobId) === true;
    const rank = jobRankState(tables, { jobId, xp, hasVenue }).rank;
    const minimum = role === 'lai_cau' ? 'tho' : role === 'xe_tai' ? 'tho_ca' : PORT_DESIGN.ownerDefaults.stevedoreRoleMinimumRank;
    const order = tables.ranks.rows.map(r => r.id);
    if (!order.includes(rank) || order.indexOf(rank) < order.indexOf(minimum)) fail('not_eligible', 403);
    return { xp, rank, hasVenue };
  }
  function requireWindow(role, rank, at) {
    const time = gameTime(at);
    if (!shiftWindowOpen(tables,{jobId:SHIP_ROLE_JOBS[role],rank,gameHour:time.hour+time.minute/60})) fail('not_eligible',403);
  }
  async function weather(at, ctx) {
    const w = await (weatherOf ? weatherOf(at) : authority.weatherOf ? authority.weatherOf(at) : ctx.weather);
    if (!w || typeof w !== 'string' && typeof w !== 'object') fail('service_unavailable', 503);
    return typeof w === 'string' ? { kind: w } : copy(w);
  }
  const weatherKind = w => typeof w === 'string' ? w : w.kind ?? w.type ?? w.state;
  const storm = w => ['storm','thunderstorm'].includes(weatherKind(w)) || w?.storm === true;
  async function save(q, row, state, at) {
    state.revision = Number(row.revision) + 1;
    state.port.lastNowMs=at;
    state.port.taskJson = JSON.stringify(state.task);
    const expires = state.status === 'running' ? state.deadlineMs : state.port.openUntilMs ?? at;
    await q.query(`UPDATE v2_jobs4_mixed_shift SET status=$2,round=$3,state=$4,revision=$5,expires_at=$6,scenario=$7
      WHERE kind='ca_tau' AND id=$1`, [row.id,state.status,state.round,JSON.stringify(state),state.revision,new Date(expires),JSON.stringify(state.port.scenario ?? row.scenario)]);
  }
  function hydrate(input) {
    const state = copy(input), task = JSON.parse(state.port.taskJson);
    // jsonb has unordered object keys; G3b's V1 canonical scorer requires the
    // producer's insertion order. Preserve that serialization, verify its DATA
    // against jsonb, then feed the unchanged task to the real G3f replay.
    if (canonical(task) !== canonical(state.task)) fail('service_unavailable',503);
    state.task = task; return state;
  }
  function reduce(state, command, ctx) {
    const input = copy(state), count = input.task.roundCount;
    // G3f owns lazy NPCs, inputs and replay. Stop its automatic next round until
    // this host has paid the terminal receipt and passed EVERY next-round gate.
    if (input.status === 'running') input.task.roundCount = input.round;
    input.receipts = [];
    const result = applyShipShiftAction(input, command, ctx);
    if (!result.state) reducerError(result);
    const next = copy(result.state); next.task.roundCount = count; next.receipts = [];
    return next;
  }
  async function begin(q, row, state, members, accounts, at, number) {
    const party = await leaderOf(q, row.party_id);
    if (party?.leader_id !== row.leader) fail('forbidden', 403);
    const active = members.filter(m => {
      const old = state.members.find(x => x.accountId === m.account_id);
      return old && !old.withdrawn && at - old.lastSeenMs <= T.disconnectNpcMs && present(row.leader, m.account_id);
    });
    if (active.length < 2 || active.length > 4 || !active.some(m => m.account_id === row.leader)) fail('not_eligible', 403);
    const leaderCtx = await context(q, row.leader, accounts, at), w = await weather(at, leaderCtx);
    if (storm(w)) fail('not_eligible', 403);
    const time = gameTime(at), hour = time.hour + time.minute / 60, prepared = [];
    for (const m of active) {
      if (!await liveParty(q, m.account_id, row.party_id)) fail('not_eligible', 403);
      const ctx = await context(q, m.account_id, accounts, at); requireEligible(ctx);
      await workSlot(q, m.account_id, at, row.id);
      const rank = await rankFor(q, m.account_id, m.role, ctx, at), jobId = SHIP_ROLE_JOBS[m.role];
      if (!shiftWindowOpen(tables, { jobId, rank: rank.rank, gameHour: hour })) fail('not_eligible', 403);
      const modifiers = [...shiftModifiers(tables, { jobId, gameHour: hour, weather: weatherKind(w) }), ...await eventModifiers({ accountId: m.account_id, jobId, now: at, q })];
      if (!modifiers.every(x => Number.isFinite(x) && x >= 0)) fail('service_unavailable', 503);
      prepared.push({ accountId: m.account_id, role: m.role, ...rank, deviceKey: await deviceOf(m.account_id), playedMinutesStart: ctx.playedMinutesToday, modifiers });
    }
    const fresh = makeShipShift(row.seed, { tables, shiftId: row.id, leaderId: row.leader, nowMs: at, members: prepared, weather: w, gameHour: hour, standardMinutes });
    if (fresh.ok === false) fail('service_unavailable', 503);
    const next = copy(fresh), roundTasks = [...state.task.rounds.slice(0, number - 1), ...next.task.rounds.slice(number - 1)];
    next.task.rounds = [roundTasks[number - 1]]; next.task.roundCount = 1;
    const start = applyShipShiftAction(next, { op: 'start', shiftId: row.id, revision: next.revision, reqId: 'server:round:' + number }, { accountId: row.leader, nowMs: at });
    if (!start.state) reducerError(start);
    const running = copy(start.state);
    running.task = { ...copy(fresh.task), rounds: roundTasks }; running.round = number;
    running.createdAtMs = state.createdAtMs; running.roundResults = copy(state.roundResults); running.receipts = [];
    running.port = copy(state.port); delete running.port.nextRound;
    running.port.scenario = { version: VERSION, gameHour: hour, weather: w };
    for (const old of state.members) if (!prepared.some(p => p.accountId === old.accountId)) running.members.push({ ...copy(old), takenOver: true });
    const maximumMinutes = Math.max(...prepared.map(m => tables.jobs.rows.find(j => j.id === SHIP_ROLE_JOBS[m.role]).shiftMinutes[1]));
    running.deadlineMs = at + (maximumMinutes + T.deadlineExtraMinutes) * 60000;
    running.port.active = { version: VERSION, round: number, fromMs: at, deadlineMs: running.deadlineMs, members: [] };
    for (const m of prepared) {
      // Account locks precede shift, then task locks. G2 expires at the exact
      // minimum: ordinary finish can NEVER complete this reservation early.
      await q.query("UPDATE v2_jobs4_task SET status='expired',revision=revision+1 WHERE account_id=$1 AND status IN ('offered','accepted') AND expires_at<=$2", [m.accountId,new Date(at)]);
      const taskId = 'j4:' + randomUUID(), expires = running.deadlineMs + T.placeholderExtraSeconds * 1000;
      await q.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,role,seed,task,status,accepted_at,expires_at,min_duration_s,played_minutes_start,modifiers)
        VALUES($1,$2,'ca_tau',$3,$4,$5,$6,'accepted',$7,$8,$9,$10,$11)`,
      [m.accountId,taskId,m.rank,m.role,row.seed,JSON.stringify({ kind:'ca_tau_round',shiftId:row.id,round:number }),new Date(at),new Date(expires),(expires - at) / 1000,m.playedMinutesStart,JSON.stringify(m.modifiers)]);
      await q.query(`UPDATE v2_jobs4_mixed_member m SET device_key=$3,round=$4,task_id=$5,log='[]',submitted_at=NULL,result=NULL
        WHERE m.shift_id=$1 AND m.account_id=$2 AND EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=m.shift_id AND s.kind='ca_tau')`, [row.id,m.accountId,m.deviceKey,number,taskId]);
      running.port.active.members.push({ ...m, taskId });
    }
    return running;
  }
  function finishTerminal(state, at, cancelled = false) {
    if (!state.port.active || state.roundResults.some(r => r.round === state.port.active.round)) return;
    const active = state.port.active, everyoneTerminal = active.members.every(p => {
      const m = state.members.find(m => m.accountId === p.accountId);
      return !m || m.withdrawn || m.takenOver || state.submitted.includes(m.role);
    });
    if (!cancelled && !everyoneTerminal && at < state.deadlineMs) return;
    const task = state.task.rounds[active.round - 1];
    const result = scoreShipShift({ task: { ...task, actions: state.actions }, logsByRole: state.logsByRole,
      members: state.members.map(m => cancelled ? { ...m, withdrawn: true } : m) });
    state.roundResults.push({ round: active.round, finishedAtMs: at, result });
    if (!cancelled) state.status = 'done';
  }
  async function payRounds(q, row, state, accounts, at) {
    const completed = [];
    // Re-read the PERSISTED receipt under the account + shift locks. A task's
    // status/result is NEVER proof that this round was (or was not) paid.
    if (state.roundResults.some(r => !state.port.rounds.some(p => p.round === r.round))) {
      // A terminal evaluation is the sole recovery source. Persist it before
      // reading it back for payment; this staging write and all recipients still
      // share ONE transaction, so any failure rolls the entire round back.
      for (const terminal of state.roundResults) if (!state.port.rounds.some(p => p.round === terminal.round)) terminal.version=VERSION;
      state.port.taskJson=JSON.stringify(state.task);
      await q.query("UPDATE v2_jobs4_mixed_shift SET state=$2 WHERE kind='ca_tau' AND id=$1",[row.id,JSON.stringify(state)]);
    }
    const persisted = await shiftOf(q, row.id);
    const paidRounds = new Set((persisted.state.port?.rounds ?? []).map(r => r.round));
    for (const terminal of persisted.state.roundResults) {
      if (paidRounds.has(terminal.round) || state.port.rounds.some(r => r.round === terminal.round)) continue;
      const active = state.port.active;
      if (!active || active.round !== terminal.round) fail('service_unavailable', 503);
      const rows = await membersOf(q, row.id), inputs = [], proofs = new Map(), tasks = new Map();
      for (const m of [...active.members].sort((a,b) => a.accountId.localeCompare(b.accountId))) {
        const task = await q.one(`SELECT t.* FROM v2_jobs4_task t WHERE t.account_id=$1 AND t.task_id=$2
          AND EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=$3 AND s.kind='ca_tau') FOR UPDATE`, [m.accountId,m.taskId,row.id]);
        if (!task) fail('service_unavailable', 503); tasks.set(m.accountId, task);
      }
      for (const m of active.members) {
        const stored = rows.find(r => r.account_id === m.accountId && r.round === terminal.round && r.task_id === m.taskId);
        if (!stored) fail('service_unavailable', 503);
        const actor = state.members.find(r => r.accountId === m.accountId), ctx = await context(q, m.accountId, accounts, at);
        const events = stored.log, toMs = Math.min(at, stored.submitted_at ? new Date(stored.submitted_at).getTime() : at);
        const elapsedS = Math.max(0, (toMs - active.fromMs) / 1000), proof = terminal.result.roles?.[m.role];
        const afkMs = Math.max(Number.isFinite(ctx.jobIdleMs) && ctx.jobIdleMs >= 0 ? ctx.jobIdleMs : 0, idleGapMs(events, elapsedS));
        // Match G2's evaluation boundary: averaging valid .8 grades can round
        // just below the G0 minimum and must not invalidate a real replay.
        const evaluation = { valid: ctx.eligible && proof?.valid === true && state.status !== 'cancelled', quality: clampQuality(tables.economy, proof?.quality ?? .8),
          verifiedMinutes: Math.min(proof?.verifiedMinutes ?? 0, elapsedS / 60), flags: [...(proof?.flags ?? ['invalid_evaluation']), ...(!ctx.eligible ? ['not_eligible'] : [])] };
        const h = await history(q, m.accountId, SHIP_ROLE_JOBS[m.role], at);
        // Re-seed/re-read real G2 rank, never take it from a request or another member.
        const old = await seedLegacyXpSql(q, m.accountId, SHIP_ROLE_JOBS[m.role], tables, at);
        inputs.push({ accountId:m.accountId,role:m.role,npc:actor?.takenOver === true,withdrawn:actor?.withdrawn === true,verified:ctx.eligible,evaluation,
          xp:Number(old.xp),hasVenue:m.hasVenue,deviceId:m.deviceKey,afkMs,...h,accountAgeMs:ctx.accountAgeMs,
          playedMinutesToday:vnDay(active.fromMs) === vnDay(at) ? m.playedMinutesStart : ctx.playedMinutesToday,isMinor:isMinor(ctx.age),modifiers:m.modifiers });
        proofs.set(m.accountId, { evaluation, afkMs, fromMs:active.fromMs,toMs,eventsHash:eventsHash(events),oldXp:Number(old.xp) });
      }
      const plan = planShipSettlement({ tables, members: inputs });
      if (plan.ok === false || !Number.isFinite(plan.quality)) fail('service_unavailable', 503);
      const results = [];
      for (const reward of plan.members) {
        const m = active.members.find(m => m.accountId === reward.accountId), proof = proofs.get(m.accountId), task = tasks.get(m.accountId);
        const quality = reward.valid ? reward.quality : 0, flags = [...new Set([...proof.evaluation.flags,...reward.flags])];
        if (reward.money > 0) await ledger(q, m.accountId, 'job4:' + m.taskId, 'job4_wage', reward.money, reward.jobId, 'income');
        const xp = proof.oldXp + reward.jobXp, rank = jobRankState(tables, { jobId:reward.jobId,xp,hasVenue:m.hasVenue });
        await q.query('UPDATE v2_job_xp SET xp=$3,level=$4,updated_at=$5 WHERE account_id=$1 AND job_id=$2', [m.accountId,reward.jobId,xp,rank.level,new Date(at)]);
        const result = { version:VERSION,round:terminal.round,accountId:m.accountId,taskId:m.taskId,jobId:reward.jobId,finished:true,valid:reward.valid,
          quality,flags,money:reward.money,jobXp:reward.jobXp,verifiedMinutes:reward.verifiedMinutes,groupRealPlayers:reward.groupRealPlayers,
          groupBonus:reward.groupBonus,level:rank.level,talentXpMul:reward.talentXpMul,u18Active:reward.u18Active,revision:Number(task.revision)+1,
          fromMs:proof.fromMs,toMs:proof.toMs,afkMs:proof.afkMs,eventsHash:proof.eventsHash,replay:false };
        await q.query(`UPDATE v2_jobs4_task t SET job_id=$3,status='done',quality=$4,valid=$5,flags=$6,wage=$7,xp=$8,finished_at=$9,
          revision=revision+1,result=$10,events_hash=$11,from_ms=$12,to_ms=$13,active_seconds=$14,job_xp=$8,talent_xp_mul=$15,u18_active=$16,
          submitted_at=$17,evaluation=$18 WHERE account_id=$1 AND task_id=$2 AND EXISTS
          (SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=$19 AND s.kind='ca_tau')`,
        [m.accountId,m.taskId,reward.jobId,quality,reward.valid,JSON.stringify(flags),reward.money,reward.jobXp,new Date(at),JSON.stringify(result),
          proof.eventsHash,proof.fromMs,proof.toMs,reward.verifiedMinutes*60,reward.talentXpMul,reward.u18Active,
          rows.find(r => r.account_id === m.accountId).submitted_at,JSON.stringify(proof.evaluation),row.id]);
        await q.query(`UPDATE v2_jobs4_mixed_member m SET result=$3 WHERE shift_id=$1 AND account_id=$2 AND EXISTS
          (SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=m.shift_id AND s.kind='ca_tau')`, [row.id,m.accountId,JSON.stringify(result)]);
        results.push(result); completed.push(result);
      }
      state.port.rounds.push({ version:VERSION,round:terminal.round,finishedAtMs:terminal.finishedAtMs,quality:plan.quality,
        evaluation:copy(terminal.result),replay:{version:VERSION,taskHash:hash(state.task.rounds[terminal.round-1]),actionsHash:hash(state.actions),logsHash:hash(state.logsByRole)},results });
    }
    return completed;
  }
  async function emit(completed) {
    for (const r of completed) {
      // Match G2 pay.js: INVALID evaluations emit nothing (their quality is 0).
      if (!r.valid) continue;
      const payload = { accountId:r.accountId,shiftId:r.taskId,jobId:r.jobId,quality:r.quality,valid:true,amount:r.money };
      try {
        if (validateBusEvent('v2.shift.done', payload) !== true) throw Error('port_bus_contract');
        await bus?.emit('v2.shift.done', payload);
      } catch (error) { try { onEmissionError?.(error); } catch {} }
    }
  }
  async function create(accountId, body) {
    validate('create', body); if (!uuid(accountId)) fail('unauthorized', 401);
    await warm([accountId]); const at = clock();
    const response = await db.tx(async q => {
      const accounts = await accountLocks(q, [accountId]);
      const party = await q.one('SELECT p.id FROM game.party p JOIN game.party_member m ON p.id=m.party_id WHERE p.leader_id=$1 AND m.account_id=$1', [accountId]);
      if (!party) fail('forbidden', 403);
      const old = await q.one("SELECT * FROM v2_jobs4_mixed_shift WHERE kind='ca_tau' AND leader=$1 AND state#>>'{port,create,reqId}'=$2", [accountId,body.reqId]);
      if (old) {
        if (old.party_id !== party.id || !await liveParty(q,accountId,old.party_id)) fail('not_found',404);
        if (old.state.port.create.hash !== hash({ kind:KIND,accountId,op:'create',body })) fail('idempotency_conflict', 409);
        return { existingShiftId:old.id };
      }
      const ctx = await context(q,accountId,accounts,at); requireEligible(ctx);
      if (!present(accountId,accountId)) fail('not_eligible', 403);
      await workSlot(q,accountId,at);
      const rank = await rankFor(q,accountId,body.role,ctx,at); requireWindow(body.role,rank.rank,at);
      const id = randomUUID(), seed = String(await seedOf());
      const time = gameTime(at), w = await weather(at,ctx), scenario = { version:VERSION,gameHour:time.hour+time.minute/60,weather:w };
      const state = copy(makeShipShift(seed,{tables,shiftId:id,leaderId:accountId,nowMs:at,members:[{accountId,role:body.role,rank:rank.rank}],weather:w,gameHour:scenario.gameHour,standardMinutes}));
      if (state.ok === false) fail('service_unavailable',503);
      state.port = { version:VERSION,create:{ version:VERSION,reqId:body.reqId,hash:hash({kind:KIND,accountId,op:'create',body}) },
        requests:[],rounds:[],membershipRevision:0,openUntilMs:at+OPEN_MS,lastNowMs:at,scenario,taskJson:JSON.stringify(state.task) };
      await q.query(`INSERT INTO v2_jobs4_mixed_shift(id,kind,leader,party_id,seed,state,scenario,expires_at)
        VALUES($1,'ca_tau',$2,$3,$4,$5,$6,$7)`, [id,accountId,party.id,seed,JSON.stringify(state),JSON.stringify(scenario),new Date(at+OPEN_MS)]);
      await q.query('INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role,device_key) VALUES($1,$2,$3,$4)', [id,accountId,body.role,await deviceOf(accountId)]);
      return { state:publicShipState(state,accountId),replay:false };
    });
    if (response.existingShiftId) return { ...await transition(accountId,'state',{shiftId:response.existingShiftId}),replay:true };
    return response;
  }
  async function transition(accountId, op, body, explicitAt) {
    if (op !== 'finalize') { validate(op,body); if (!uuid(accountId)) fail('unauthorized',401); }
    for (let attempt = 0; attempt < 4; attempt++) {
      const before = await shiftOf(db,body.shiftId); if (!before) fail('not_found',404);
      const snapshot = await membersOf(db,before.id), caller = snapshot.find(m => m.account_id === accountId);
      if (op !== 'finalize' && ((!caller && op !== 'join') || !await liveParty(db,accountId,before.party_id))) fail('not_found',404);
      const ids = [...new Set([before.leader,...snapshot.map(m=>m.account_id),...(accountId?[accountId]:[])])].sort();
      await warm(ids); const at = explicitAt ?? clock();
      try {
        const outcome = await db.tx(async q => {
          const accounts = await accountLocks(q,ids), row = await shiftOf(q,before.id,true);
          if (!row) fail('not_found',404);
          const members = await membersOf(q,row.id);
          if (canonical(rosterKey(members)) !== canonical(rosterKey(snapshot)) || row.state.port.membershipRevision !== before.state.port.membershipRevision) retry();
          if (op !== 'finalize' && ((!members.some(m=>m.account_id===accountId) && op!=='join') || !await liveParty(q,accountId,row.party_id))) fail('not_found',404);
          if (op !== 'finalize' && accounts.get(accountId)?.status !== 'active') fail('unauthorized',401);
          let state = hydrate(row.state), replay = op !== 'finalize' && !!findReceipt(state,accountId,op,body);
          if(at < state.port.lastNowMs) fail('service_unavailable',503);
          if (!replay && !['state','finalize'].includes(op) && body.revision !== Number(row.revision)) fail('stale_revision',409);
          if (['start','cancel'].includes(op) && (accountId !== row.leader || (await leaderOf(q,row.party_id))?.leader_id !== accountId)) fail('forbidden',403);
          const ctx = accountId ? await context(q,accountId,accounts,at) : null;
          if (!replay && op === 'submit') requireEligible(ctx);
          let command = { op, ...body };
          if (replay) command = { op:'state',shiftId:row.id };
          if (!replay && op === 'start') {
            if (state.status !== 'open' || at >= state.port.openUntilMs) fail('bad_request');
            state = await begin(q,row,state,members,accounts,at,state.port.nextRound ?? 1);
          } else if (!replay && op === 'join') {
            requireEligible(ctx);
            if (state.status !== 'open' || state.round !== 0 || at >= state.port.openUntilMs) fail('bad_request');
            if (!present(row.leader,accountId)) fail('not_eligible',403);
            await workSlot(q,accountId,at,row.id);
            const rank = await rankFor(q,accountId,body.role,ctx,at), prior = members.find(m=>m.account_id===accountId);
            requireWindow(body.role,rank.rank,at);
            const oldMember = state.members.find(m=>m.accountId===accountId);
            if (prior && prior.role === body.role && oldMember?.withdrawn) {
              oldMember.withdrawn=false; oldMember.takenOver=false; oldMember.lastSeenMs=at;
            } else {
              state = reduce(state,command,{accountId,nowMs:at,partyMember:true,member:rank});
              await q.query('INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role,device_key) VALUES($1,$2,$3,$4)', [row.id,accountId,body.role,await deviceOf(accountId)]);
            }
            state.port.membershipRevision++;
          } else {
            state = reduce(state,command,{accountId,nowMs:at,authority:op==='finalize'});
            if (!replay && op === 'leave') state.port.membershipRevision++;
            if (!replay && op === 'submit') await q.query(`UPDATE v2_jobs4_mixed_member m SET log=$3,submitted_at=$4 WHERE shift_id=$1 AND account_id=$2 AND round=$5
              AND EXISTS(SELECT 1 FROM v2_jobs4_mixed_shift s WHERE s.id=m.shift_id AND s.kind='ca_tau')`, [row.id,accountId,JSON.stringify(body.events),new Date(at),body.round]);
          }
          if (state.status === 'open' && at >= state.port.openUntilMs) state.status='cancelled';
          if (state.status === 'running' || state.status === 'cancelled') finishTerminal(state,at,state.status==='cancelled');
          const completed = await payRounds(q,row,state,accounts,at);
          if (state.status === 'done' && state.round < ROUNDS) {
            state.status='open'; state.port.nextRound=state.round+1; state.port.openUntilMs=at+OPEN_MS;
          }
          if (state.status === 'open' && state.port.nextRound && op !== 'cancel') {
            await q.query('SAVEPOINT port_next_round');
            try { state = await begin(q,row,state,members,accounts,at,state.port.nextRound); await q.query('RELEASE SAVEPOINT port_next_round'); }
            catch (e) {
              if (![403,503].includes(e.status)) throw e;
              await q.query('ROLLBACK TO SAVEPOINT port_next_round'); await q.query('RELEASE SAVEPOINT port_next_round');
            }
          }
          if (!replay && !['state','finalize'].includes(op)) addReceipt(state,accountId,op,body);
          await save(q,row,state,at);
          return { response:op==='finalize' ? {shiftId:row.id,finalized:completed.length} : {state:publicShipState(state,accountId),...(op==='state'?{}:{replay})},completed };
        });
        await emit(outcome.completed); return outcome.response;
      } catch (error) { if (error.retryPort && attempt < 3) continue; if (error.retryPort) fail('stale_revision',409); throw error; }
    }
  }
  async function due(at = clock()) {
    if (!Number.isSafeInteger(at) || at < 0) fail('bad_request');
    const rows = (await db.query("SELECT id FROM v2_jobs4_mixed_shift WHERE kind='ca_tau' AND status IN ('open','running') AND expires_at<=$1 ORDER BY expires_at,id LIMIT 100", [new Date(at)])).rows;
    const results = [];
    for (const row of rows) {
      try { results.push(await transition(null,'finalize',{shiftId:row.id},at)); }
      catch (e) { if (e.status !== 404) throw e; }
    }
    return results;
  }
  return Object.freeze({ create, ...Object.fromEntries(['join','leave','start','action','state','submit','cancel'].map(op => [op,(accountId,body)=>transition(accountId,op,body)])),finalizeDue:due });
}

// I1 binds finalizeDue(port, nowMs), or passes port.finalizeDue directly. No singleton.
export async function finalizeDue(port, nowMs) {
  if (typeof port?.finalizeDue !== 'function') throw TypeError('port_service_required');
  return port.finalizeDue(nowMs);
}

export async function register(app, opts = {}) {
  if (opts.enabled === false) return;
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  const portReadLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead
  const portWriteLimiter = createKeyedLimiter({ rate: 2, burst: 12 }); // LIMITS.platformWrite
  const service = name => app.has(name) ? app.get(name) : null;
  const tables = opts.tables ?? Object.fromEntries(['economy','ranks','jobs'].map(name => [name,JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
  const port = createPortShips({ ...opts,db:opts.db ?? app.db,tables,bus:opts.bus ?? v2bus,now:opts.now ?? (()=>app.nowMs?.() ?? Date.now()),
    authority:opts.authority ?? {context:(id,options)=>service('quest3Authority')?.context(id,options),sessionOf:id=>service('social')?.sessionOf(id),deviceIdOf:id=>opts.deviceIdOf?.(id)},
    playtime:opts.playtime ?? {usedTodayS:id=>service('playtime')?.usedTodayS(id)} });
  app.provide('portShips',port);
  async function identity(req) {
    const header = req.headers?.authorization ?? '', token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || token.length > 4096 || !service('auth')) throw httpError(401,'unauthorized');
    const claims = await service('auth').verifyAccess(token).catch(()=>null);
    if (!uuid(claims?.sub)) throw httpError(401,'unauthorized');
    const row = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if (row?.status !== 'active') throw httpError(401,'unauthorized');
    if (row.age_band === 'u12') throw httpError(403,'not_eligible');
    const ctx = await (opts.authority ?? service('quest3Authority'))?.context(claims.sub);
    if (!ctx) throw httpError(503,'service_unavailable');
    if (ctx.banned === true || ctx.canPlay !== true || ctx.dailyLimitReached === true) throw httpError(403,'not_eligible');
    const seconds = await (opts.playtime ?? service('playtime'))?.usedTodayS(claims.sub);
    if (isMinor(row.age_band) && (!Number.isFinite(seconds) || seconds < 0 || seconds / 60 >= tables.economy.u18.dailyLimitMinutes)) throw httpError(403,'not_eligible');
    return claims.sub;
  }
  async function safe(work) {
    try { return await work(); } catch (e) { throw httpError(e.status ?? 503,e.status ? e.message : 'service_unavailable'); }
  }
  app.http.get('/v1/jobs4/port/state',req=>safe(async()=>{
    const account = await identity(req), query = req.queryObj ?? {};
    if (!portReadLimiter.take(account)) throw httpError(429,'rate_limited');
    if (req.query != null && [...new URLSearchParams(req.query).keys()].length !== Object.keys(query).length) fail('bad_request');
    return port.state(account,query);
  }));
  for (const op of ['create','join','leave','start','action','submit','cancel']) app.http.post('/v1/jobs4/port/'+op,req=>safe(async()=>{
    const account = await identity(req);
    if (Object.keys(req.queryObj ?? {}).length) fail('bad_request');
    // Preserve wire-shape errors without spending a valid command's bucket.
    validate(op, req.json);
    if (!portWriteLimiter.take(account)) throw httpError(429,'rate_limited');
    return port[op](account,req.json);
  }),{bodyLimit:['submit','action'].includes(op)?MAX_BYTES:2048});
  return port;
}
