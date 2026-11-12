// Feature module; D3-10 registers it in main, D3-9 supplies quest3Authority from the validated gateway.
import { createQuest3Engine, loadQuest3Content } from '../game/quest3_engine.js';
import { createQuest3Store } from '../game/quest3_store.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { createKeyedLimiter } from '../game/ratelimit.js';

export async function register(app) {
  const quest3ReadLimiter = createKeyedLimiter({ rate: 8, burst: 40 }); // LIMITS.platformRead
  const quest3RideLimiter = createKeyedLimiter({ rate: 2, burst: 12 }); // LIMITS.platformWrite
  const engine = createQuest3Engine({ store: createQuest3Store(app.db), db: app.db,
    content: app.has('quest3Content') ? app.get('quest3Content') : await loadQuest3Content(),
    config: app.config.quest3, staging: app.has('quest3Staging') && app.get('quest3Staging') === true,
    now: () => app.nowMs?.() ?? Date.now(),
    resolveTarget: (target, ctx) => app.has('quest3Authority') ? app.get('quest3Authority').resolveTarget(target, ctx) : null });
  app.provide('quest3', engine);
  app.onStop?.(() => engine.close());

  async function identity(req) {
    if (app.config.quest3?.enabled !== true) throw httpError(404, 'unsupported');
    const h = req.headers.authorization ?? '', token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!token || token.length > 4096 || !app.has('auth')) throw httpError(401, 'unauthorized');
    const claims = await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    const row = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active') throw httpError(401, 'unauthorized');
    if (row.age_band === 'u12') throw httpError(403, 'not_eligible');
    if (!app.has('quest3Authority')) throw httpError(503, 'service_unavailable');
    const ctx = await app.get('quest3Authority').context(claims.sub);
    if (!ctx) throw httpError(503, 'service_unavailable');
    // The authority service enforces the existing session's play-time/age matrix.
    return { account: claims.sub, ctx };
  }
  async function safely(fn) {
    try { return await fn(); }
    catch (e) {
      if (e.status) throw e;
      if (e.message === 'stale_revision') throw httpError(409, 'stale_revision');
      if (['account_unavailable', 'not_eligible'].includes(e.message)) throw httpError(403, 'not_eligible');
      // Never echo SQL, account identifiers or player data.
      throw httpError(503, 'service_unavailable');
    }
  }
  app.http.get('/v1/quest3/state', req => safely(async () => {
    const { account, ctx } = await identity(req);
    if (!quest3ReadLimiter.take(account)) throw httpError(429, 'rate_limited');
    return engine.state(account, ctx);
  }));
  app.http.get('/v1/quest3/catalog', (req, res) => safely(async () => {
    const { account, ctx } = await identity(req);
    if (!quest3ReadLimiter.take(account)) throw httpError(429, 'rate_limited');
    const result = await engine.catalog(account, ctx, req.queryObj.version);
    if (req.headers['if-none-match'] === result.etag) return res.send(304, { etag: result.etag, 'cache-control': 'private, no-cache' }, '');
    return res.json(result, 200, { etag: result.etag, 'cache-control': 'private, no-cache' });
  }));
  app.http.post('/v1/quest3/intent', req => safely(async () => {
    const { account, ctx } = await identity(req);
    try { return await engine.command(account, req.json, ctx); }
    catch (e) {
      if (e.message === 'stale_revision') throw httpError(409, 'stale_revision', { revision: (await engine.state(account, ctx)).revision });
      throw e;
    }
  }), { bodyLimit: 2048 });
  app.http.post('/v1/quest3/ride', req => safely(async () => {
    const { account, ctx } = await identity(req);
    if (!quest3RideLimiter.take(account)) throw httpError(429, 'rate_limited');
    if (!ctx.canPlay) throw httpError(403, 'not_eligible');
    if (!app.has('tutorial3Ride')) throw httpError(503, 'service_unavailable');
    return app.get('tutorial3Ride').request(account, req.json, ctx);
  }), { bodyLimit: 512 });
}
