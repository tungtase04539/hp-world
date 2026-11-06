import {register as registerFleet, fleetEnabled} from '../game/fleet.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';

// I1 adds this module to FEATURES. No registration API is assumed here.
export function register(app, opts = {}) {
  if ((opts.enabled ?? fleetEnabled(app)) !== true) return;
  registerFleet(app, opts);
  async function identity(req) {
    const h = req.headers?.authorization ?? '';
    const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    const claims = token && token.length <= 4096 && app.has('auth')
      ? await app.get('auth').verifyAccess(token).catch(() => null) : null;
    if (!isUuid(claims?.sub)) throw httpError(401, 'unauthorized');
    const row = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
    if (row?.status !== 'active' || !['16-17', '18+'].includes(row.age_band)) throw httpError(403, 'not_eligible');
    if (!app.has('quest3Authority')) throw httpError(503, 'service_unavailable');
    const ctx = await app.get('quest3Authority').context(claims.sub);
    if (ctx?.canPlay !== true || ctx.dailyLimitReached) throw httpError(403, 'not_eligible');
    return claims.sub;
  }
  const safe = fn => async (req, res) => {
    try { return await fn(req, res); }
    catch (error) { throw httpError(error.status ?? 503, error.status ? error.message : 'service_unavailable'); }
  };
  app.http.get('/v1/fleet', safe(async (req, res) => res.json(
    await app.get('fleet').state(await identity(req)), 200, {'cache-control': 'private, no-store'})));
  app.http.post('/v1/fleet', safe(async req => app.get('fleet').transact(await identity(req), req.json)), {bodyLimit: 1024});
}
