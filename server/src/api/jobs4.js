import fs from 'node:fs';
import { createJobs4 } from '../game/jobs4/index.js';
import { parseBool } from '../game/v2/registry.js';
import { v2bus } from '../game/v2/bus.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { validateIntent } from '../game/jobs4/task.js';
import { createKeyedLimiter } from '../game/ratelimit.js';

export async function register(app, opts = {}) {
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  const jobs4ReadLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead
  const jobs4WriteLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead; replay flow sends 14 requests.
  const jobs4GroupWriteLimiter = createKeyedLimiter({ rate: 2, burst: 12 }); // LIMITS.platformWrite
  const service = name => app.has(name) ? app.get(name) : null;
  const tables = opts.tables ?? Object.fromEntries(['economy','ranks','jobs','events'].map(name =>
    [name, JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`, import.meta.url), 'utf8'))]));
  async function enrich(id, ctx) {
    if (!ctx || ctx.canPlay !== true || ctx.dailyLimitReached === true || !opts.context) return ctx;
    const extra = await opts.context(id, ctx);
    if (!extra || typeof extra !== 'object' || Array.isArray(extra) ||
        Object.keys(extra).some(key => !['weather','streetEvents'].includes(key))) throw httpError(503, 'service_unavailable');
    return {...ctx, ...extra};
  }
  const jobs = createJobs4({db: app.db, tables, plugins: opts.plugins ?? [], policies: opts.policies ?? {}, bus: opts.bus ?? v2bus,
    flags: opts.flags ?? {}, now: () => app.nowMs?.() ?? Date.now(),
    authority: {context: async id => enrich(id, await service('quest3Authority')?.context(id)), sessionOf: id => service('social')?.sessionOf(id)},
    playtime: {usedTodayS: id => service('playtime')?.usedTodayS(id)}});
  app.provide('jobs4', jobs);
  async function identity(req) {
    const header = req.headers.authorization ?? '', token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || token.length > 4096 || !service('auth')) throw httpError(401, 'unauthorized');
    const claims = await service('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    const row = await app.db.one('SELECT status,age_band,created_at FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active') throw httpError(401, 'unauthorized');
    if (row.age_band === 'u12') throw httpError(403, 'not_eligible');
    const ctx = await service('quest3Authority')?.context(claims.sub);
    if (!ctx) throw httpError(503, 'service_unavailable');
    if (ctx.canPlay !== true || ctx.dailyLimitReached === true) throw httpError(403, 'not_eligible');
    return {account: claims.sub, ctx: {...await enrich(claims.sub, ctx), age: row.age_band, accountCreatedAt: row.created_at}};
  }
  async function safe(fn) {
    try { return await (opts.context?.run ? opts.context.run(fn) : fn()); }
    catch (error) {
      if (error.status) throw httpError(error.status, error.message);
      throw httpError(503, 'service_unavailable');
    }
  }
  app.http.get('/v1/jobs4', req => safe(async () => {
    const {account, ctx} = await identity(req);
    if (!jobs4ReadLimiter.take(account)) throw httpError(429, 'rate_limited');
    const offers = await jobs.offers(account, ctx), state = await jobs.state(account, ctx);
    return {...state, ranks: state.jobs, jobs: offers};
  }));
  for (const action of ['accept','finish']) app.http.post('/v1/jobs4/' + action, req => safe(async () => {
    const {account, ctx} = await identity(req);
    if (!jobs4WriteLimiter.take(account)) throw httpError(429, 'rate_limited');
    validateIntent(req.json, action === 'accept' ? ['taskId','reqId'] : ['taskId','reqId','events']);
    return jobs[action](account, req.json, ctx);
  }), {bodyLimit: action === 'finish' ? 256 * 1024 : 2048});
  const groupKeys = {create: ['jobId','role','reqId'], join: ['groupId','role','reqId'], leave: ['groupId','reqId'], start: ['groupId','reqId']};
  for (const action of Object.keys(groupKeys)) app.http.post('/v1/jobs4/group/' + action, req => safe(async () => {
    const {account, ctx} = await identity(req);
    if (!jobs4GroupWriteLimiter.take(account)) throw httpError(429, 'rate_limited');
    validateIntent(req.json, groupKeys[action]);
    if (!jobs.group?.[action]) throw httpError(503, 'service_unavailable');
    return jobs.group[action](account, req.json, ctx);
  }), {bodyLimit: 2048});
}
