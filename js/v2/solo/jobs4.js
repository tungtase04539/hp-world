import { assertSoloStore } from '../../shared/v2/index.js';
import { createJobHost, settle, trustedContext } from '../../shared/v2/jobs/host.js';
import { jobRankState, jobOfferable, shiftWindowOpen, shiftModifiers } from '../../shared/v2/jobs/rank.js';
import { normalizeLog, logLimits, eventsHash, idleGapMs } from '../../shared/v2/jobs/score_util.js';
import { gameTime, vnDay } from '../../shared/v2/clock.js';
import { dailyCap, freezeData } from '../../shared/v2/econ.js';
import { isMinor } from '../../shared/safety.js';
import { jobEarnedToday } from '../../shared/v2/shop_sim.js';

const fail = (message, status = 403) => { throw Object.assign(new Error(message), {status}); };
const request = (body, keys) => {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).sort().join(',') !== keys.sort().join(',') ||
      !Number.isSafeInteger(body.reqId) || body.reqId < 0 || body.reqId > 65535 || typeof body.taskId !== 'string') fail('bad_request', 400);
};
const ageMs = (ctx, at) => { const created = new Date(ctx.accountCreatedAt ?? at).getTime(); return Number.isFinite(created) ? Math.max(0, at - created) : 0; };

/** G20 receipts plus G2's pending wages, shared by jobs/counter/mixed settle.
 * Pending/bridge receipts are not wages; jobEarnedToday owns source/day rules. */
export function soloJobHistory({store, wallet, account = 'solo', at, jobId, tasks} = {}) {
  tasks ??= store.get('v2.jobs4.account.' + account)?.tasks ?? [];
  const done = tasks.filter(t => t.status === 'done' && vnDay(t.finishedAt) === vnDay(at));
  const receipts = wallet?.history?.(Number.MAX_SAFE_INTEGER) ?? Object.values(store.get('v2.wallet')?.receipts ?? {});
  const doneKeys = new Set(done.map(t => t.taskId));
  const rows = receipts.filter(r => r.kind !== 'job4_wage' || !doneKeys.has(r.key)).map(r => ({
    account_id: account, source: r.kind, idempotency_key: r.key,
    amount: r.direction === 'credit' ? r.amount : -r.amount, created_at: r.at,
  }));
  rows.push(...done.map(t => ({account_id: account, source: 'job4_wage', idempotency_key: t.taskId,
    amount: t.result.money, created_at: t.finishedAt})));
  return {earnedToday: jobEarnedToday(rows, account, at),
    minutesWorkedToday: done.filter(t => t.jobId === jobId).reduce((n, t) => n + t.result.verifiedMinutes, 0)};
}

export const createSoloJobs4 = Object.freeze(({store, wallet, tables, plugins = [], policies = {}, now, rng, onEvent, flags = {}} = {}) => {
  if (assertSoloStore(store) !== true || typeof now !== 'function' || typeof rng !== 'function') throw TypeError('jobs4_solo_dependencies');
  const host = createJobHost({tables, plugins});
  const plain = value => value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value));
  if (!plain(policies)) throw TypeError('jobs4_policy_unknown');
  const copy = Object.create(null);
  for (const id of Reflect.ownKeys(policies)) {
    const policy = policies[id];
    if (!host.jobIds.includes(id) || !plain(policy) || Reflect.ownKeys(policy).some(key => !['offerContext','accept'].includes(key))) throw TypeError('jobs4_policy_unknown');
    const hooks = Object.fromEntries(Reflect.ownKeys(policy).map(key => [key, policy[key]]));
    if (Object.values(hooks).some(hook => typeof hook !== 'function')) throw TypeError('jobs4_policy_invalid');
    copy[id] = Object.freeze(hooks);
  }
  for (const id of host.jobIds) if (host.requiresAcceptPolicy(id) && !copy[id]?.accept) throw TypeError('jobs4_policy_missing');
  policies = Object.freeze(copy);
  const synchronous = result => {
    if (typeof result?.then === 'function') { Promise.resolve(result).catch(() => {}); fail('policy_async', 500); }
    return result;
  };
  const clock = () => Math.floor(now());
  const key = account => {
    if (typeof account !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(account)) fail('bad_request', 400);
    return 'v2.jobs4.account.' + account;
  };
  const load = (q, account) => q.get(key(account)) ?? {tasks: [], xp: {}, serial: 0};
  const save = (q, account, state) => q.set(key(account), state);
  const eligible = ctx => {
    if (ctx.canPlay !== true || ctx.dailyLimitReached === true || ctx.age === 'u12') fail('not_eligible');
    if (isMinor(ctx.age) && (!Number.isFinite(ctx.playedMinutesToday) || ctx.playedMinutesToday < 0 || ctx.playedMinutesToday >= tables.economy.u18.dailyLimitMinutes)) fail('not_eligible');
  };
  const expire = (state, at) => { for (const task of state.tasks) if (['offered','accepted'].includes(task.status) && task.expiresAt <= at) { task.status = 'expired'; task.revision++; } };
  const open = (jobId, rank, at) => {
    const time = gameTime(at);
    return jobOfferable(tables, {jobId, flags}) && shiftWindowOpen(tables, {jobId, rank, gameHour: time.hour + time.minute / 60});
  };
  function offers(account = 'solo', ctx = {}) {
    const at = clock();
    return store.tx(q => {
      const state = load(q, account); expire(state, at);
      const result = [];
      for (const job of tables.jobs.rows) {
        const rank = jobRankState(tables, {jobId: job.id, xp: state.xp[job.id] ?? 0, hasVenue: ctx.venues?.includes(job.id) === true});
        let existing = state.tasks.find(t => t.jobId === job.id && ['offered','accepted'].includes(t.status));
        if (existing?.status === 'offered' && existing.rank !== rank.rank) {
          existing.status = 'expired'; existing.revision++;
          existing = undefined;
        }
        const reason = !jobOfferable(tables, {jobId: job.id, flags}) ? 'sea_closed' : !open(job.id, rank.rank, at) ? 'shift_closed' : !host.plugin(job.id) ? 'plugin_unavailable' : null;
        if (reason && existing?.status !== 'accepted') { result.push({jobId: job.id, name: job.name, ...rank, available: false, reason}); continue; }
        if (!existing) {
          const random = rng(); if (!Number.isFinite(random) || random < 0 || random >= 1) fail('invalid_rng', 503);
          const time = gameTime(at), seed = Math.floor(random * 0x100000000);
          const hook = policies[job.id]?.offerContext;
          let extra = {};
          if (hook) {
            try {
              extra = hook(q, freezeData({account, jobId: job.id, rank: rank.rank, role: null, groupId: null, at, ctx: trustedContext(ctx)}));
            } catch (error) {
              if (typeof error?.status !== 'number') throw error;
              result.push({jobId: job.id, name: job.name, ...rank, available: false,
                reason: typeof error.message === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(error.message) ? error.message : 'offer_context_unavailable'});
              continue;
            }
            synchronous(extra);
            try {
              if (!plain(extra)) throw Error('offer_context_invalid');
              if (new TextEncoder().encode(JSON.stringify(extra)).length > 8192) throw Error('offer_context_invalid');
              extra = structuredClone(extra);
            } catch { result.push({jobId: job.id, name: job.name, ...rank, available: false, reason: 'offer_context_invalid'}); continue; }
          }
          const {gameHour: ignoredHour, role: ignoredRole, groupId: ignoredGroup, ...rest} = extra;
          const offer = host.makeOffer({jobId: job.id, seed, rank: rank.rank, ctx: {...ctx, ...rest, gameHour: time.hour + time.minute / 60}});
          if (offer.ok === false) { result.push({jobId: job.id, name: job.name, ...rank, available: false, reason: offer.code}); continue; }
          const serial = (++state.serial).toString(16).padStart(12, '0'), prefix = seed.toString(16).padStart(8, '0');
          existing = {...offer, taskId: `j4:${prefix}-0000-4000-8000-${serial}`, status: 'offered', revision: 0,
            expiresAt: at + 10 * 60000, acceptedAt: null, groupId: null,
            modifiers: shiftModifiers(tables, {jobId: job.id, gameHour: time.hour + time.minute / 60, weather: ctx.weather, streetEvents: ctx.streetEvents}),
            npcRoles: offer.roles.slice(1).map(role => ({role, npc: true}))};
          state.tasks.push(existing);
        }
        result.push({...rank, ...existing, name: job.name, available: true});
      }
      save(q, account, state); return freezeData(structuredClone(result));
    });
  }
  function accept(account, body, ctx = {}) {
    request(body, ['taskId','reqId']); eligible(ctx); const at = clock();
    return store.tx(q => {
      const state = load(q, account); expire(state, at);
      const task = state.tasks.find(t => t.taskId === body.taskId);
      if (!task || !open(task.jobId, task.rank, at) || task.expiresAt <= at) fail('not_eligible');
      if (task.status === 'accepted') return freezeData({taskId: task.taskId, accepted: true, revision: task.revision, acceptedAt: task.acceptedAt});
      if (task.status !== 'offered' || state.tasks.some(t => t.status === 'accepted') || ctx.legacyJobAccepted === true) fail('not_eligible');
      const hook = policies[task.jobId]?.accept;
      if (hook) synchronous(hook(q, freezeData(structuredClone({account, taskId: task.taskId, jobId: task.jobId, rank: task.rank,
        role: host.plugin(task.jobId).roles[0], groupId: null, reqId: body.reqId ?? null, acceptedAt: at, expiresAt: at + 20 * 60000,
        task: task.task, ctx: trustedContext(ctx)}))));
      task.status = 'accepted'; task.acceptedAt = at; task.expiresAt = at + 20 * 60000; task.revision++;
      task.playedMinutesAtStart = ctx.playedMinutesToday ?? 0;
      const time = gameTime(at);
      task.modifiers = shiftModifiers(tables, {jobId: task.jobId, gameHour: time.hour + time.minute / 60, weather: ctx.weather, streetEvents: ctx.streetEvents});
      save(q, account, state);
      return freezeData({taskId: task.taskId, accepted: true, revision: task.revision, acceptedAt: at});
    });
  }
  const history = (q, account, state, jobId, at) => {
    // G2 only writes pendingWallet; G20 migrate.js:182-188 transfers it as
    // solo_pending, not job4_wage. Project completed tasks as wage rows, never
    // the pending aggregate or bridge-import receipt (which can cross midnight).
    return soloJobHistory({store: q, wallet, account, at, jobId, tasks: state.tasks});
  };
  function finish(account, body, ctx = {}) {
    request(body, ['taskId','reqId','events']); eligible(ctx); const at = clock();
    const result = store.tx(q => {
      const state = load(q, account); expire(state, at);
      const task = state.tasks.find(t => t.taskId === body.taskId);
      if (task?.status === 'done') return freezeData({...task.result, replay: true});
      if (task?.status !== 'accepted') fail('not_eligible');
      const elapsedS = (at - task.acceptedAt) / 1000;
      if (elapsedS < task.minDurationS) fail('not_eligible');
      const normalized = normalizeLog(body.events, logLimits(tables.jobs));
      if (!Array.isArray(normalized)) fail('bad_request', 400);
      const afkMs = Math.max(Number.isFinite(ctx.jobIdleMs) && ctx.jobIdleMs >= 0 ? ctx.jobIdleMs : 0, idleGapMs(normalized, elapsedS));
      const evaluation = host.evaluate({jobId: task.jobId, task: task.task, events: body.events, elapsedS, afkMs, ctx});
      const h = history(q, account, state, task.jobId, at), accountAgeMs = ageMs(ctx, at);
      const paid = settle(tables, {evaluation, rank: task.rank, jobId: task.jobId, modifiers: task.modifiers, ...h,
        accountAgeMs, afkMs, playedMinutesToday: task.playedMinutesAtStart, fromMs: task.acceptedAt, toMs: at,
        isMinor: isMinor(ctx.age), groupRealPlayers: 1});
      const xp = (state.xp[task.jobId] ?? 0) + paid.jobXp;
      const pending = q.get('v2.jobs4.pendingWallet') ?? 0;
      if (!Number.isSafeInteger(pending) || pending < 0 || pending + paid.money > tables.economy.walletCap) fail('wallet_full', 409);
      q.set('v2.jobs4.pendingWallet', pending + paid.money); state.xp[task.jobId] = xp;
      task.status = 'done'; task.finishedAt = at; task.revision++; task.eventsHash = eventsHash(body.events);
      task.fromMs = task.acceptedAt; task.toMs = at; task.activeSeconds = evaluation.verifiedMinutes * 60;
      task.result = {taskId: task.taskId, jobId: task.jobId, finished: true, revision: task.revision, ...evaluation, ...paid,
        level: jobRankState(tables, {jobId: task.jobId, xp}).level, groupId: null, dailyCap: dailyCap(tables.economy, accountAgeMs), replay: false};
      save(q, account, state); return freezeData(structuredClone(task.result));
    });
    if (result.valid && !result.replay) try { onEvent?.('v2.shift.done', {accountId: account, shiftId: result.taskId, jobId: result.jobId, quality: result.quality, valid: true, amount: result.money}); } catch {}
    return result;
  }
  function state(account = 'solo', ctx = {}) {
    const data = load(store, account), at = clock();
    return freezeData({jobs: tables.jobs.rows.map(r => ({jobId: r.id, ...jobRankState(tables, {jobId: r.id, xp: data.xp[r.id] ?? 0})})),
      tasks: data.tasks, earnedToday: history(store, account, data, null, at).earnedToday, dailyCap: dailyCap(tables.economy, ageMs(ctx, at)),
      pendingWallet: store.get('v2.jobs4.pendingWallet') ?? 0});
  }
  return Object.freeze({store, offers, accept, finish, state});
});
