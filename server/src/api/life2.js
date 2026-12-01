import {createLife2} from '../game/life2.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {createWeatherSchedule} from '../../../js/weather.js';
import * as gameClock from '../../../js/shared/v2/clock.js';
export function register(app){
 const limiter=createKeyedLimiter({rate:3,burst:12,max:20000});
 const weather=createWeatherSchedule({dayEpoch:app.config.dayEpoch,dayLength:app.config.dayLength});
 let phoSchedule;
 const phoActive=()=>app.has('v2bus');
 const life2=createLife2({db:app.db,shuttleProgress:(q,id)=>app.get('shuttle').progress(q,id),position:id=>{
  const s=app.has('sessions')?app.get('sessions').byAccount.get(id):null,t=app.nowMs();
  if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT))return null;
  return {x:s.entity.x,z:s.entity.z,mode:s.entity.mode,age:t-s.lastAcceptT};
 },now:()=>Date.now(),hour:()=>phoActive()?app.get('worldclock').gameHour(app.nowMs()):app.has('worldclock')?app.get('worldclock').dayT(app.nowMs())*24:9,
 weather:()=>phoActive()?(phoSchedule??=createWeatherSchedule({timeMode:'pho',gameClock})).sample(app.nowMs()):weather.sample(app.nowMs())});
 app.provide('life2',life2);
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
 const safe=fn=>async req=>{try{return await fn(req);}catch(e){throw httpError(e.status||503,e.status?e.message:'service_unavailable');}};
 app.http.get('/v1/life2',safe(async req=>life2.state(await account(req))));
 app.http.post('/v1/life2',safe(async req=>life2.command(await account(req),req.json)),{bodyLimit:512});
}
