import fs from 'node:fs';
import {parseBool} from '../game/v2/registry.js';
import {createPassive} from '../game/passive.js';
import {createServices} from '../game/services.js';
import {ledger} from '../game/quest3_store.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {trustFor} from '../../../js/shared/trust.js';
import {SERVICE_PAIR_CAPS} from '../../../js/shared/v2/services.js';

const plain=v=>v&&typeof v==='object'&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
const keys={quote:['action','kind','sellerId','target'],start:['action','kind','sellerId','target','requestId'],complete:['action','orderId','requestId'],cancel:['action','orderId'],collect:['action','requestId']};
function validate(body){
  if(!plain(body)||typeof body.action!=='string'||!Object.hasOwn(keys,body.action))throw httpError(400,'bad_request');
  const allowed=[...keys[body.action],...(body.action==='collect'?['bucket']:[])];
  if(Object.keys(body).some(k=>!allowed.includes(k))||keys[body.action].some(k=>!Object.hasOwn(body,k)))throw httpError(400,'bad_request');
  if(Object.hasOwn(body,'requestId')&&(typeof body.requestId!=='string'||!/^[a-z0-9_-]{8,64}$/.test(body.requestId)))throw httpError(400,'bad_request');
  if(Object.hasOwn(body,'orderId')&&(typeof body.orderId!=='string'||!isUuid(body.orderId))||Object.hasOwn(body,'sellerId')&&(typeof body.sellerId!=='string'||!isUuid(body.sellerId))||Object.hasOwn(body,'kind')&&(typeof body.kind!=='string'||!Object.hasOwn(SERVICE_PAIR_CAPS,body.kind)))throw httpError(400,'bad_request');
  if(Object.hasOwn(body,'bucket')&&!['shop','fleet'].includes(body.bucket))throw httpError(400,'bad_request');
  if(Object.hasOwn(body,'target')){
    const target=body.target;
    if(!plain(target)||Object.keys(target).length>8||Buffer.byteLength(JSON.stringify(target))>256||Object.entries(target).some(([key,v])=>!/^[a-z][a-z0-9_]{0,31}$/.test(key)||['__proto__','prototype','constructor'].includes(key)||!(typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&/^[a-z0-9_.:-]{1,64}$/.test(v))))throw httpError(400,'bad_request');
  }
  const {action,...input}=body;if(input.sellerId)input.sellerId=input.sellerId.toLowerCase();if(input.orderId)input.orderId=input.orderId.toLowerCase();return {action,input};
}
/** Fallback (b): no feature registry API exists yet. I1 appends this feature
 * after game/v2. Disabled registration returns before every app/DB/route call.
 */
export async function register(app,opts={}){
  const enabled=opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED);
  if(enabled!==true)return;
  const now=()=>opts.now?.()??app.nowMs?.()??Date.now();
  const tables=Object.fromEntries(['economy','shops','fleet','jobs'].map(name=>[name,JSON.parse(fs.readFileSync(new URL(`../../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
  const passive=opts.passive??createPassive({tables,now}),get=name=>app.has(name)?app.get(name):null;
  async function trustLevel(id){
    const live=get('sessions')?.get?.(id)?.trust;
    if(live&&Number.isFinite(Number(live.level))&&live.say)return Number(live.level);
    const trust=get('trust');if(!trust)return 0;
    try{
      const inp=await trust.inputs(id);if(!inp)return 0;
      let freeTextEnabled=app.config.safety?.chatFreeText===true;
      const sw=get('safetySwitch');if(typeof sw?.chatFreeText==='function')freeTextEnabled=sw.chatFreeText()===true;
      return trustFor({band:inp.band,accountCreatedMs:inp.accountCreatedMs,trustSinceMs:inp.trustSinceMs,playSeconds:inp.playSeconds,lastSanctionMs:inp.lastSanctionMs,actionedReports:inp.actionedReports,trustCap:inp.trustCap,l2ReachedMs:inp.l2ReachedMs,freeReachedMs:inp.freeReachedMs,freeTextEnabled,backlog:trust.backlog().over===true},now(),app.config.trust).level;
    }catch{return 0;}
  }
  const svc=createServices({db:app.db,tables,now,passive,ledger,sessions:()=>get('sessions'),social:()=>get('social'),friends:()=>get('friends'),trust:()=>({level:trustLevel}),authority:()=>get('quest3Authority'),bus:()=>get('v2bus')});
  app.provide('v2passive',passive);app.provide('v2services',svc);
  const limiter=createKeyedLimiter({rate:2,burst:15,max:20000});
  async function identity(req){
    const h=req.headers.authorization??'',token=h.startsWith('Bearer ')?h.slice(7).trim():'';
    const claims=token&&token.length<=4096&&app.has('auth')?await app.get('auth').verifyAccess(token).catch(()=>null):null;
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub,now()))throw httpError(429,'rate_limited');
    const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
    if(!app.has('quest3Authority'))throw httpError(503,'service_unavailable');
    const ctx=await app.get('quest3Authority').context(claims.sub);
    if(ctx?.canPlay!==true||ctx.dailyLimitReached)throw httpError(403,'not_eligible');return claims.sub;
  }
  const safe=fn=>async(req,res)=>{try{return await fn(req,res);}catch(e){
    if(e.status)throw httpError(e.status,e.message);
    if(e instanceof RangeError&&/^[a-z][a-z0-9_]*$/.test(e.message))throw httpError(409,e.message);
    if(e.code==='23505')throw httpError(409,'idempotency_conflict');
    throw httpError(503,'service_unavailable');
  }};
  app.http.get('/v1/services',safe(async(req,res)=>res.json(await svc.state(await identity(req)),200,{'cache-control':'private, no-store'})));
  app.http.post('/v1/services',safe(async req=>{
    const actor=await identity(req),{action,input}=validate(req.json);return svc[action](actor,input);
  }),{bodyLimit:1024});
}
