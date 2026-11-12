// Owner: NX172. G0c discovers this adapter only when v2 is enabled.
import {readGoals, readCornerOwner} from '../goals.js';
import {httpError} from '../../../http/router.js';
import {isUuid} from '../../../chat/util.js';

export function register(app, ctx) {
  if (ctx?.enabled === false) return;
  const deps = ctx?.resolveHomeZone ? {resolveHomeZone: ctx.resolveHomeZone} : {};
  const goals = Object.freeze({async read(accountId) {
    const soState = await app.get('so').state(accountId);
    return app.db.tx(q => readGoals(q, accountId, {...deps, soState}));
  }});
  app.provide('goals', goals);
  app.http.get('/v1/goals', async req => {
    try {
      const bearer = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
      const claims = bearer && await app.get('auth').verifyAccess(bearer).catch(() => null);
      if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
      // Reuse the host's existing named account-read bucket; no new policy.
      const limited = app.get('ratelimit').checkHttp('platformRead', claims.sub);
      if (limited) throw httpError(429, 'rate_limited', limited);
      const account = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
      if (account?.status !== 'active' || !['16-17', '18+'].includes(account.age_band)) throw httpError(403, 'not_eligible');
      const context = await app.get('quest3Authority').context(claims.sub);
      if (!context?.canPlay || context.dailyLimitReached) throw httpError(403, 'not_eligible');
      if ([...new URLSearchParams(req.query || '').keys()].length) throw httpError(400, 'bad_request');
      return await goals.read(claims.sub);
    } catch (error) {
      if (error.status) throw error;
      throw httpError(503, 'service_unavailable');
    }
  });
  app.http.get('/v1/goals/corner/:lotId', async req => {
    try {
      if ([...new URLSearchParams(req.query || '').keys()].length) throw httpError(400, 'bad_request');
      return await app.db.tx(q => readCornerOwner(q, req.params.lotId, deps));
    } catch (error) {
      if (error.status) throw error;
      throw httpError(503, 'service_unavailable');
    }
  }, {rateLimit: req => app.get('ratelimit').checkHttp('platformIp', req.ip, {ip: true})});
}
