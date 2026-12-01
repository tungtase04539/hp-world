import {createShuttle} from '../game/shuttle2.js';
import {extend as extendB} from '../game/shuttle2_ext_b.js';
import {extend as extendC} from '../game/shuttle2_ext_c.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
export function register(app) {
 const limiter=createKeyedLimiter({rate:4,burst:12,max:20000});
 const svc=createShuttle({db:app.db,now:Date.now,sessions:()=>app.get('sessions'),anticheat:app.has('anticheat')?app.get('anticheat'):null,position:id=>{
  const s=app.get('sessions').byAccount.get(id);
  if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT)||app.nowMs()-s.lastAcceptT>2000)return null;
  return {...s.entity,epoch:s.corrEpoch,channel:s.channel,age:app.nowMs()-s.lastAcceptT};
 }});
 app.provide('shuttle',svc);extendB(svc,app);extendC(svc,app);
 app.timers.every(86400000,'shuttle_cleanup',()=>svc.pruneRuns());
 app.http.post('/v1/shuttle',async req=>{
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
  const ctx=await app.get('quest3Authority').context(claims.sub);if(ctx?.dailyLimitReached)throw httpError(403,'daily_limit');if(!ctx?.canPlay)throw httpError(403,'not_eligible');
  try{return await svc.command(claims.sub,req.json);}catch(e){throw httpError(e.status||503,e.status?e.code||e.message:'service_unavailable');}
 },{bodyLimit:16384});
}
