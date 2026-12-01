import {createClubCups} from '../game/club_cups.js';
import {clubLedgerEntry} from '../game/clubs.js';
import {createClubTournaments} from '../game/club_tournaments.js';
import {parseBool} from '../game/v2/registry.js';
import {v2bus} from '../game/v2/bus.js';
import {httpError} from '../http/router.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {isUuid} from '../chat/util.js';

/** G17b. I1 must register this adapter through the G0 feature loader. Imports are inert. */
export async function register(app, opts = {}) {
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  const limiter = createKeyedLimiter({rate:2,burst:20,max:20000});
  const now = opts.now ?? Date.now; // UTC wall clock; app.nowMs is process uptime.
  const identityKey = async(q,id)=>app.has('clubIdentity') ? app.get('clubIdentity').key(q,id) :
    (await q.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[id]))?.subject;
  const rankSnapshot = async(q,id,discipline)=>{
    if (!app.has('talents')) throw Object.assign(Error('service_unavailable'),{status:503});
    const talent = app.get('talents'), s = await talent.stateInTransaction(q,id);
    return {catalogVersion:s.catalogVersion,nodes:s.nodes,earnedPoints:s.earnedPoints,modifiers:talent.rankModifiers(s,discipline),floor:s.rank[discipline]?.floor || 'rookie'};
  };
  const cups = createClubCups({db:app.db,now,tables:opts.tables,identityKey,rankSnapshot,entry:clubLedgerEntry,
    tournaments:createClubTournaments({now,rankSnapshot,linked:identityKey,entry:clubLedgerEntry}),sources:opts.sources,bus:opts.bus ?? v2bus});
  app.provide('clubCups',cups);
  const stop = app.timers.every(60000,'weekly_cups',()=>cups.tick());app.onStop(stop);
  async function account(req) {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
    const claims = token && await app.get('auth').verifyAccess(token).catch(()=>null);
    if (!isUuid(claims?.sub)) throw httpError(401,'unauthorized');
    if (!limiter.take(claims.sub)) throw httpError(429,'rate_limited');
    const a = await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if (a?.status !== 'active' || !['16-17','18+'].includes(a.age_band)) throw httpError(403,'not_eligible');
    if (app.has('quest3Authority')) {
      const ctx = await app.get('quest3Authority').context(claims.sub);
      if (!ctx?.canPlay || ctx.dailyLimitReached) throw httpError(403,'not_eligible');
    }
    return claims.sub;
  }
  async function safe(fn) {
    try { return await fn(); }
    catch (e) {
      if (e.status) throw httpError(e.status,e.code || e.message);
      if (e.code === '23505') throw httpError(409,'conflict');
      app.log?.warn('cup request failed',{code:e.code || 'internal'});throw httpError(503,'service_unavailable');
    }
  }
  const exact = (body,keys)=>{
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length !== keys.length ||
      keys.some(k=>!Object.hasOwn(body,k)) || Object.keys(body).some(k=>!keys.includes(k)) || !isUuid(body.reqId) ||
      Object.hasOwn(body,'teamId') && !isUuid(body.teamId)) throw httpError(400,'bad_request');
  };
  app.http.get('/v1/cups',req=>safe(async()=>cups.state(await account(req))));
  app.http.post('/v1/cups/register',req=>safe(async()=>{
    const id = await account(req);exact(req.json,['kind','reqId']);return cups.register(id,req.json);
  }),{bodyLimit:2048});
  for (const action of ['create','join','start']) app.http.post('/v1/cups/relay/'+action,req=>safe(async()=>{
    const id = await account(req);exact(req.json,action === 'create' ? ['reqId'] : ['teamId','reqId']);return cups.relay[action](id,req.json);
  }),{bodyLimit:2048});
}
