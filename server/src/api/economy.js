import { createEconomy } from '../game/economy.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import {committedVehicleTier} from '../social/appearance.js';
export function register(app) {
  const economy = createEconomy({ db: app.db, now: () => app.nowMs?.() ?? Date.now(),
    demoStart: Date.parse(app.config.economy?.demoStart ?? '') || 0, demoEnd: Date.parse(app.config.economy?.demoEnd ?? '') || 0 });
  app.provide('economy', economy);
  async function identity(req) {
    const h = req.headers.authorization ?? '';
    const token = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    const claims = token && token.length <= 4096 && app.has('auth') ? await app.get('auth').verifyAccess(token).catch(() => null) : null;
    if (!isUuid(claims?.sub)) throw httpError(401,'unauthorized');
    const a = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1', [claims.sub]);
    if (a?.status !== 'active' || !['16-17','18+'].includes(a.age_band)) throw httpError(403,'not_eligible');
    if (!app.has('quest3Authority')) throw httpError(503,'service_unavailable');
    const ctx = await app.get('quest3Authority').context(claims.sub);
    if (ctx?.canPlay !== true || ctx.dailyLimitReached) throw httpError(403,'not_eligible');
    return claims.sub;
  }
  const safe = fn => async (req,res) => {
    try { return await fn(req,res); } catch(e) { throw httpError(e.status ?? 503,e.status ? e.message : 'service_unavailable'); }
  };
  app.http.get('/v1/economy', safe(async (req,res) => res.json(await economy.state(await identity(req)),200,{'cache-control':'private, no-store'})));
  app.http.post('/v1/economy/vehicle', safe(async req => {
    const account=await identity(req);
    if(!req.json || Object.keys(req.json).join(',')!=='item') throw httpError(400,'bad_request');
    const result = await economy.vehicle(account,req.json.item);
    if (app.has('social')) {
      const social = app.get('social'), session = social.sessionOf(account);
      if (committedVehicleTier(app, social, session, result.tier)) session.economyVehicleId = result.id;
    }
    return result;
  }), {bodyLimit:256});
  app.http.post('/v1/economy', safe(async req => {
    const account = await identity(req);
    const result = await economy.transact(account,req.json);
    // Publish only committed appearance, including replay after an ambiguous HTTP failure.
    if (result.action === 'equip' && app.has('social') && app.has('emote')) {
      const s = app.get('social').sessionOf(account);
      const current = await app.db.one('SELECT rp_outfit,rp_revision FROM characters WHERE account_id=$1', [account]);
      if (s && current) app.get('emote').committedOutfit(s, current.rp_outfit, current.rp_revision);
    }
    if (result.action === 'upgrade' && app.has('social')) {
      const social = app.get('social'), session = social.sessionOf(account);
      if (session?.economyVehicleId === result.item) {
        const current = await economy.vehicle(account, result.item);
        committedVehicleTier(app, social, session, current.tier);
      }
    }
    return result;
  }), { bodyLimit: 1024 });
  // Actual admission during the configured demo interval grants a permanent title.
  if (app.has('social')) app.get('social').onAdmit(s => economy.grantDemoTitle(s.accountId));
}
