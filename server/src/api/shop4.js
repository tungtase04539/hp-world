import {createShop4} from '../game/shop4.js';
import {parseBool} from '../game/v2/registry.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
export async function register(app,opts={}){
 if((opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))!==true)return;
 const limiter=createKeyedLimiter({rate:2,burst:15,max:20000});
 const port=name=>app.has(name)?app.get(name):null;
 // I1 can provide the G4 adapter before discovery; no fallback scorer is installed.
 const shop=createShop4({db:app.db,...opts,adapter:opts.adapter??port('shop4CounterAdapter')??undefined,
 soState:opts.soState??(async(q,id)=>port('shop4Learning')?.read?.(q,id)??null),
 passive:opts.passive??port('v2passive')??undefined,position:opts.position??(async(id,q=app.db)=>{
  const interiors=port('interiors');
  if(interiors){const p=await interiors.presence(q,id).catch(()=>null);if(p){const place=await interiors.resolve(q,p.location);if(place)return {x:place.x,z:place.z,at:Date.now(),room:p.location};}}
  const sessions=port('sessions'),s=sessions?.byAccount?.get(id),time=app.nowMs();
  if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT)||time-s.lastAcceptT>2500)return null;
  // Sidewalk classification must be supplied by the world authority; absent geometry fails closed.
  return {x:s.entity.x,z:s.entity.z,at:Date.now()-(time-s.lastAcceptT),sidewalk:port('shop4Geometry')?.sidewalk?.(s.entity.x,s.entity.z)===true};
 }),lotDoor:opts.lotDoor??(id=>port('shop4Geometry')?.lotDoor?.(id)??null),
 frontDoors:opts.frontDoors??(()=>port('shop4Geometry')?.frontDoors?.()??[]),
 hotspots:opts.hotspots??(()=>port('shop4Geometry')?.hotspots?.()??[])});
 app.provide('shop4',shop);
 async function account(req){
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await port('auth')?.verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
  const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
  if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
  const authority=port('quest3Authority');if(authority){const ctx=await authority.context(claims.sub);if(!ctx?.canPlay||ctx.dailyLimitReached)throw httpError(403,'not_eligible');}
  return claims.sub;
 }
 const safe=fn=>async(req,res)=>{try{return res.json(await fn(req),200,{'cache-control':'private, no-store'});}catch(e){if(e.status)throw httpError(e.status,e.message);app.log?.warn('shop4 request failed',{code:e.code??'internal'});throw httpError(503,'service_unavailable');}};
 app.http.get('/v1/shop4',safe(async req=>{req.anticheat={passive:true};return shop.state(await account(req));}));
 app.http.post('/v1/shop4/command',safe(async req=>{if(req.json?.kind==='counter_heartbeat')req.anticheat={passive:true};return shop.command(await account(req),req.json);}),{bodyLimit:262144});
}
