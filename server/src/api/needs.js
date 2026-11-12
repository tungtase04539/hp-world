import fs from 'node:fs';
import { createNeeds, subscribeNeedsDrinks } from '../game/needs.js';
import { createDailyCosts } from '../game/v2/daily_costs.js';
import { parseBool } from '../game/v2/registry.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import { isUuid } from '../chat/util.js';
import { httpError } from '../http/router.js';
import { NEEDS_POLICY } from '../../../js/shared/v2/needs/daily_costs.js';
import { needsWeatherFlags } from '../../../js/shared/v2/needs.js';
import { gameHourFloat } from '../../../js/shared/v2/clock.js';
import { createI1JobWeather } from '../game/v2/integration/weather.js';

// Match gateway quest3Authority's accepted-job snapshot lifetime. This is RAM
// activity plumbing, not a needs balance value (G0 does not export it yet).
const JOB_ACTIVITY_WINDOW_MS = 5000;

export function loadNeedsTables() {
  return Object.fromEntries(['needs', 'foods', 'houses', 'shops', 'fleet', 'economy'].map(name =>
    [name, JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`, import.meta.url), 'utf8'))]));
}

// This snapshot reads RAM only. quest3Authority.context() includes playtime IO,
// so it belongs ONLY in the HTTP eligibility boundary, never the observer.
export function needsSessionSnapshot(app, id) {
  const s = app.get('sessions').byAccount.get(id);
  if (!s || s.state !== 'active' || !s.entity || !s.conn) return null;
  const t = app.nowMs();
  return { online: true, bench: !!s.bench, vehicle: s.entity.mode,
    speed: Number.isFinite(s.lastAcceptT) && t - s.lastAcceptT <= NEEDS_POLICY.observeEveryMs ? s.entity.spd : 0,
    lastActiveMs: s.lastActiveMs,
    jobIdleMs: t - (s.questJobActionAt ?? -Infinity) < JOB_ACTIVITY_WINDOW_MS ? s.questJobIdleMs : t - s.lastActiveMs };
}

/** I1 calls this AFTER G0 register(app). Disabled: no app calls, IO or imports
 * with side effects. No food/sleep/task/value/rate/duration HTTP authority.
 */
export function register(app, opts = {}) {
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  const now = opts.now ?? (() => app.nowMs()), tables = opts.tables ?? loadNeedsTables();
  let weather = opts.weather;
  if (!weather) void createI1JobWeather().then(bound => { weather = bound; }).catch(() => {});
  function sessionContext(id, at = now()) {
    const ctx = needsSessionSnapshot(app, id);
    if (!ctx) return ctx;
    let snapshot;
    try { snapshot = typeof weather?.snapshot === 'function' ? weather.snapshot(at) : weather?.sample?.(at); } catch {}
    return { ...ctx, ...needsWeatherFlags(tables.needs, snapshot?.weather ?? snapshot, gameHourFloat(at)) };
  }
  const limiter = createKeyedLimiter({ rate: 4, burst: 12, max: 20000 }); // Match /v1/life.
  const costs = createDailyCosts({ db: app.db, tables, now, playtime: { usedTodayS: id => app.get('playtime').usedTodayS(id) },
    ...(opts.ledgerKind ? { ledgerKind: opts.ledgerKind } : {}) });
  const needs = createNeeds({ db: app.db, tables, now, context: id => sessionContext(id),
    dailyCosts: costs, pushStats: opts.pushStats });
  const drinks = subscribeNeedsDrinks({ bus: app.get('v2bus'), needs, db: app.db,
    onError: () => app.log?.warn?.('needs drink effect failed') });
  app.provide('needs', needs); app.provide('dailyCosts', costs);
  const tracked = new Set();
  const cancel = app.timers.every(NEEDS_POLICY.observeEveryMs, 'v2_needs_observe', () => {
    const sessions = app.get('sessions').byAccount;
    for (const id of sessions.keys()) tracked.add(id);
    for (const id of tracked) {
      const at = now(), snapshot = sessionContext(id, at);
      needs.observe(id, snapshot, at);
      if (!snapshot) tracked.delete(id);
    }
  });
  app.onStop(async () => { cancel(); drinks.stop(); await drinks.drain(); needs.stop(); tracked.clear(); });
  app.http.post('/v1/v2/needs', async req => {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
    const claims = token && await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    if (!limiter.take(claims.sub, now())) throw httpError(429, 'rate_limited');
    const ctx = await app.get('quest3Authority').context(claims.sub);
    if (!ctx?.canPlay || ctx.dailyLimitReached || !['16-17', '18+'].includes(ctx.age)) throw httpError(403, 'not_eligible');
    const b = req.json;
    if (!b || Array.isArray(b) || Object.keys(b).join(',') !== 'action' || !['state', 'bench_rest'].includes(b.action)) throw httpError(400, 'bad_request');
    if (b.action === 'bench_rest') {
      const session = app.get('sessions').byAccount.get(claims.sub);
      if (!app.get('benches').seatOf(session)) throw httpError(409, 'sit_first');
    }
    try { return { ...await needs.state(claims.sub), serverNow: now() }; }
    catch (error) { throw httpError(error.status || 503, error.status ? error.message : 'service_unavailable'); }
  }, { bodyLimit: 1024 });
  return Object.freeze({ needs, costs, drinks });
}
