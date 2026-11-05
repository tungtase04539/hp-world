import { createLife } from '../game/life.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import { BENCHES } from '../../../js/shared/benches.js';
import { vnHour } from '../../../js/game_time.js';
export function register(app) {
  const limiter=createKeyedLimiter({rate:4,burst:12,max:20000});
  const life=createLife({db:app.db,now:Date.now,hour:()=>app.has('v2bus')?app.get('worldclock').gameHour(app.nowMs()):vnHour(Date.now()),tournaments:()=>app.has('clubs')?app.get('clubs').tournaments:null,seated:(id,point)=>{
    const s=app.get('sessions').byAccount.get(id),seat=app.get('benches').seatOf(s);return seat&&BENCHES[seat.i]?.id===point;
  },position:id=>{
    const s=app.get('sessions').byAccount.get(id);
    if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT)||app.nowMs()-s.lastAcceptT>2000)return null;
    return {...s.entity,epoch:s.corrEpoch,channel:s.channel};
  }});
  app.provide('life',life);
  // Samples accepted session state only; this timer never reads/writes a database.
  app.timers.every(500,'life_walk_observe',()=>life.observe());
  app.http.post('/v1/life',async req=>{
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
    const ctx=await app.get('quest3Authority').context(claims.sub);
    if(!ctx?.canPlay||ctx.dailyLimitReached)throw httpError(403,'not_eligible');
    if(req.json?.action==='drink'){
      const a=await app.db.one('SELECT age_band FROM accounts WHERE id=$1',[claims.sub]);
      if(!['16-17','18+'].includes(a?.age_band))throw httpError(403,'not_eligible');
    }
    try{return {...await life.command(claims.sub,req.json),serverNow:Date.now()};}catch(e){
      if(e.message==='insufficient_funds')throw httpError(409,'insufficient_funds');
      throw httpError(e.status||503,e.status?e.message:'service_unavailable');
    }
  },{bodyLimit:1024});
  app.timers.every(3600000,'life_cleanup',async()=>{
    await app.db.query("DELETE FROM life_receipts WHERE created_at < now()-interval '7 days'");
    await app.db.query("DELETE FROM life_rooms WHERE updated_at < now()-interval '1 day'");
  });
}
