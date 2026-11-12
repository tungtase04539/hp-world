import { createJobs3 } from '../game/jobs3.js';
import { loadQuest3Content } from '../game/quest3_engine.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { createKeyedLimiter } from '../game/ratelimit.js';

// Completion from an earlier lesson cannot be replayed as T10 work.
export async function tutorialJobEligible(db, account, offerId) {
  return !!await db.one(`SELECT 1 FROM onboarding o JOIN job_contracts c ON c.account_id=o.account_id
    WHERE o.account_id=$1 AND c.offer_id=$2 AND o.step=10 AND o.finished=false AND c.status='done'
      AND c.job_id='shipper' AND EXISTS (
        SELECT 1 FROM jsonb_array_elements(o.history) h
        WHERE (h->>'step')::int=10 AND (h->>'at')::timestamptz<=c.accepted_at
      )`, [account, offerId]);
}

export async function register(app) {
  const jobs3ReadLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead
  const jobs3WriteLimiter = createKeyedLimiter({ rate: 2, burst: 12 }); // LIMITS.platformWrite
  const content = app.has('quest3Content') ? app.get('quest3Content') : await loadQuest3Content();
  // Feature registration order is fixed by main; resolve authority only when a request arrives.
  const authority = {
    beginJob: (...args) => app.has('quest3World') ? app.get('quest3World').beginJob?.(...args) : null,
    planJob: (...args) => app.has('quest3Authority') ? app.get('quest3Authority').planJob?.(...args) : null,
    performJob: (...args) => app.has('quest3World') ? app.get('quest3World').performJob?.(...args) : null,
    verifyJob: (...args) => app.has('quest3Authority') ? app.get('quest3Authority').verifyJob?.(...args) : null,
  };
  const jobs = createJobs3({ db: app.db, config: app.config.quest3, balance: content.balance,
    authority,
    async onFinished(account, paid) {
      if (paid.jobId !== 'shipper' || paid.wage < 30000 || !app.has('quest3') || !app.has('quest3Authority')) return;
      if (!await tutorialJobEligible(app.db, account, paid.offerId)) return;
      const ctx = await app.get('quest3Authority').context(account);
      if (!ctx?.canPlay || ctx.dailyLimitReached) return;
      await app.get('quest3').observe(account, { eventId: `tutorial:${paid.offerId}`, accountId: account,
        kind: 'job_done', serverAt: Math.floor(app.nowMs?.() ?? Date.now()), verified: true,
        tutorialStep: 'T10', tutorialVerified: true }, ctx);
    }, now: () => app.nowMs?.() ?? Date.now() });
  app.provide('jobs3', jobs);
  async function identity(req) {
    if (app.config.quest3?.enabled !== true) throw httpError(404, 'unsupported');
    const h = req.headers.authorization ?? '', token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!token || token.length > 4096 || !app.has('auth')) throw httpError(401, 'unauthorized');
    const claims = await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    const row = await app.db.one('SELECT status,age_band,created_at FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active') throw httpError(401, 'unauthorized');
    if (row.age_band === 'u12') throw httpError(403, 'not_eligible');
    if (!app.has('quest3Authority')) throw httpError(503, 'service_unavailable');
    const ctx = await app.get('quest3Authority').context(claims.sub);
    if (!ctx) throw httpError(503, 'service_unavailable');
    if (ctx.canPlay !== true || ctx.dailyLimitReached === true) throw httpError(403, 'not_eligible');
    return { account: claims.sub, ctx: { ...ctx, accountCreatedAt: row.created_at } };
  }
  async function safe(fn) {
    try { return await fn(); } catch (e) {
      if (e.status) throw httpError(e.status, e.message);
      const status = e.message === 'stale_revision' ? 409 : e.message === 'offer_unavailable' ? 403 : 503;
      throw httpError(status, status === 409 ? 'stale_revision' : status === 403 ? 'not_eligible' : 'service_unavailable');
    }
  }
  app.http.get('/v1/jobs3', req => safe(async () => {
    const { account, ctx } = await identity(req);
    if (!jobs3ReadLimiter.take(account)) throw httpError(429, 'rate_limited');
    return { jobs: await jobs.offers(account, ctx) };
  }));
  app.http.post('/v1/jobs3/accept', req => safe(async () => {
    const { account, ctx } = await identity(req), b = req.json;
    if (!jobs3WriteLimiter.take(account)) throw httpError(429, 'rate_limited');
    if (!b || Object.keys(b).sort().join(',') !== 'offerId,reqId') throw httpError(400, 'bad_request');
    return jobs.accept(account, b.offerId, b.reqId, ctx);
  }), { bodyLimit: 2048 });
  app.http.post('/v1/jobs3/work', req => safe(async () => {
    const { account, ctx } = await identity(req);
    if (!jobs3WriteLimiter.take(account)) throw httpError(429, 'rate_limited');
    return jobs.work(account, req.json, ctx);
  }), { bodyLimit: 2048 });
  app.http.post('/v1/jobs3/finish', req => safe(async () => {
    const { account, ctx } = await identity(req), b = req.json;
    if (!jobs3WriteLimiter.take(account)) throw httpError(429, 'rate_limited');
    if (!b || Object.keys(b).sort().join(',') !== 'jobId,reqId') throw httpError(400, 'bad_request');
    return jobs.finish(account, b.jobId, b.reqId, ctx);
  }), { bodyLimit: 2048 });
}
