import {createQuan} from '../game/quan.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
export function register(app){
 const limiter=createKeyedLimiter({rate:2,burst:15,max:20000});
 const quan=createQuan({db:app.db,position:async (id,q=app.db)=>{
  if(app.has('interiors')){const p=await app.get('interiors').presence(q,id).catch(()=>null);if(p){const place=await app.get('interiors').resolve(q,p.location);if(place)return {x:place.x,z:place.z,at:Date.now(),room:p.location,cell:p.cell};}}
  const s=app.has('sessions')?app.get('sessions').byAccount.get(id):null,t=app.nowMs();
  if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT)||t-s.lastAcceptT>2500)return null;
  return {x:s.entity.x,z:s.entity.z,at:Date.now()-(t-s.lastAcceptT)};
 }});app.provide('quan',quan);
 async function account(req){
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
  const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
  if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
  if(app.has('quest3Authority')){const ctx=await app.get('quest3Authority').context(claims.sub);if(!ctx?.canPlay||ctx.dailyLimitReached)throw httpError(403,'not_eligible');}
  return claims.sub;
 }
 const safe=fn=>async req=>{try{return await fn(req);}catch(e){if(e.status)throw httpError(e.status,e.message);app.log?.warn('quan request failed',{code:e.code||'internal'});throw httpError(503,'service_unavailable');}};
 app.http.get('/v1/quan',safe(async req=>quan.state(await account(req))));
 app.http.post('/v1/quan/command',safe(async req=>quan.command(await account(req),req.json)),{bodyLimit:1024});
}
