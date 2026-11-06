import {createSo,loadSoCatalog,soHttp} from '../game/so.js';
import {parseBool} from '../game/v2/registry.js';
import {v2bus} from '../game/v2/bus.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {createWeatherSchedule} from '../../../js/weather.js';
import * as gameClock from '../../../js/shared/v2/clock.js';

export function register(app,opts={}){
 const enabled=opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED);
 if(enabled!==true)return;
 const catalog=opts.catalog??loadSoCatalog(),policy=catalog.pages.layout.rules.api;
 const now=()=>Math.floor(app.nowMs());
 const limiter=createKeyedLimiter({rate:policy.ratePerSecond,burst:policy.rateBurst,max:20000});
 const uploads=createKeyedLimiter({rate:policy.albumPostsPerMinute/60,burst:policy.albumPostsPerMinute,max:20000});
 let legacyWeather,phoWeather;
 const bus=opts.bus??(app.has('v2bus')?app.get('v2bus'):v2bus);
 const service=createSo({db:app.db,catalog,now,bus,
  position:accountId=>{
   const s=app.has('sessions')?app.get('sessions').byAccount.get(accountId):null;
   if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT))return null;
   return {x:s.entity.x,y:s.entity.y,z:s.entity.z,mode:s.entity.mode,age:app.nowMs()-s.lastAcceptT};
  },
  hour:()=>gameClock.gameHourFloat(app.nowMs()),
  // Same G1 source decision as dispatch api/life2.js, including its legacy
  // fallback when an explicit service override is used without the G0 registry.
  weather:()=>app.has('v2bus')?
   (phoWeather??=createWeatherSchedule({timeMode:'pho',gameClock})).sample(app.nowMs()):
   (legacyWeather??=createWeatherSchedule({dayEpoch:app.config.dayEpoch,dayLength:app.config.dayLength})).sample(app.nowMs()),
 });
 const ports=soHttp(service);app.provide('so',service);
 async function account(req,upload=false){
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub,now())||upload&&!uploads.take(claims.sub,now()))throw httpError(429,'rate_limited');
  const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
  if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
  if(app.has('quest3Authority')){const ctx=await app.get('quest3Authority').context(claims.sub);if(!ctx?.canPlay||ctx.dailyLimitReached)throw httpError(403,'not_eligible');}
  return claims.sub;
 }
 const safe=fn=>async(req,res)=>{try{return await fn(req,res);}catch(e){throw httpError(e.status||503,e.status?(e.code||e.message):'unavailable');}};
 app.http.get('/v1/so',safe(async req=>ports.state(await account(req))));
 app.http.post('/v1/so',safe(async req=>ports.command(await account(req),req.json)),{bodyLimit:policy.metadataMaxBytes});
 app.http.get('/v1/so/album',safe(async req=>ports.albumList(await account(req))));
 app.http.post('/v1/so/album',safe(async req=>ports.albumPost(await account(req,true),req.json)),{bodyLimit:policy.bodyMaxBytes});
 app.http.get('/v1/so/album/:id',safe(async(req,res)=>{
  const accountId=await account(req),query=new URLSearchParams(req.query||'');
  if([...query.keys()].some(k=>k!=='size')||query.getAll('size').length>1)throw httpError(400,'invalid_request');
  const size=query.get('size')??'image';if(!['tile','image'].includes(size))throw httpError(400,'invalid_request');
  await ports.ownedAlbum(accountId,req.params.id);
  const bytes=await service.albumImage(req.params.id,size);
  await ports.ownedAlbum(accountId,req.params.id);
  res.send(200,{'content-type':'image/jpeg','cache-control':'private, no-store'},bytes);
 }));
 app.http.delete('/v1/so/album/:id',safe(async req=>ports.albumDelete(await account(req),req.params.id,req.json)),{bodyLimit:policy.metadataMaxBytes});
 const inflight=new Set();let stopped=false;
 const off=bus.on('v2.legacy.life2.checkin',fact=>{
  if(stopped)return;
  const work=ports.checkin(fact.accountId,fact.pointId).catch(()=>{try{app.log?.warn?.('so checkin reconciliation failed',{code:'unavailable'});}catch{}});
  inflight.add(work);void work.finally(()=>inflight.delete(work));
 });
 app.onStop(async()=>{stopped=true;off();await Promise.allSettled([...inflight]);});
}
