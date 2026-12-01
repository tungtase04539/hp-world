// Owner: NX202. G0c discovers this adapter; title work is lazy on read.
import {readTriKy} from '../tri_ky.js';
import {resolveV2Enabled} from '../registry.js';
import {httpError} from '../../../http/router.js';
import {isUuid} from '../../../chat/util.js';

export function register(app, ctx = {}) {
  if (!resolveV2Enabled(app, ctx)) return;
  let stopped = false;
  const triKy = Object.freeze({async read(accountId) {
    if (stopped) throw httpError(503, 'SERVICE_STOPPED');
    return app.db.tx(q => readTriKy(q, accountId));
  }});
  const stop = () => {stopped = true;};
  app.onStop(stop);
  app.provide('triKy', triKy);
  app.http.get('/v1/npc/tri-ky', async req => {
    try {
      const bearer = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
      const claims = bearer && await app.get('auth').verifyAccess(bearer).catch(() => null);
      if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
      const limited = app.get('ratelimit').checkHttp('platformRead', claims.sub);
      if (limited) throw httpError(429, 'rate_limited', limited);
      const account = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
      if (account?.status !== 'active' || !['16-17', '18+'].includes(account.age_band)) throw httpError(403, 'not_eligible');
      const context = await app.get('quest3Authority').context(claims.sub);
      if (!context?.canPlay || context.dailyLimitReached) throw httpError(403, 'not_eligible');
      if ([...new URLSearchParams(req.query || '').keys()].length) throw httpError(400, 'bad_request');
      return await triKy.read(claims.sub);
    } catch (error) {
      if (error.status) throw error;
      throw httpError(503, 'service_unavailable');
    }
  });
  return Object.freeze({stop});
}
