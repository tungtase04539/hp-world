// Owner: NX169. G0c discovers this adapter; the shop dependency is scoped to app.db.
import {createPlayerRep, bindPlayerRep} from '../player_rep.js';
import {resolveV2Enabled} from '../registry.js';
import {isUuid} from '../../../chat/util.js';
import {httpError} from '../../../http/router.js';

export function register(app, ctx = {}) {
  if (!resolveV2Enabled(app, ctx)) return;
  const rep = createPlayerRep({db: app.db, bus: ctx.bus});
  const release = bindPlayerRep(app.db, rep);
  const service = name => app.has(name) ? app.get(name) : null;
  try {
    app.onStop(release);
    app.provide('playerRep', rep);
    app.http.get('/v1/rep/player', async (req, res) => {
      try {
        const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
        const claims = token && await service('auth')?.verifyAccess(token).catch(() => null);
        if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
        // Existing named account bucket, shared with the platform read APIs.
        if (service('ratelimit').checkHttp('platformRead', claims.sub)) throw httpError(429, 'rate_limited');
        const account = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
        if (account?.status !== 'active' || !['16-17', '18+'].includes(account.age_band)) throw httpError(403, 'not_eligible');
        const authority = await service('quest3Authority')?.context(claims.sub);
        if (!authority?.canPlay || authority.dailyLimitReached) throw httpError(403, 'not_eligible');
        if ([...new URLSearchParams(req.query ?? '').keys()].length || Object.keys(req.queryObj ?? {}).length) throw httpError(400, 'bad_request');
        return res.json(await rep.read(app.db, claims.sub), 200, {'cache-control': 'private, no-store'});
      } catch (error) {
        if (error.status) throw httpError(error.status, error.code || error.message);
        app.log?.warn('player reputation read failed', {code: error.code || 'internal'});
        throw httpError(503, 'service_unavailable');
      }
    });
  } catch (error) { release(); throw error; }
}
