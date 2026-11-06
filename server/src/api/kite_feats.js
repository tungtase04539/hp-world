// Owner KF1b. G0c supplies the only flag/bus. Authentication stays at the host.
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createKiteFeats} from '../game/kite_feats.js';
import {loadSoCatalog} from '../game/so.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createWeatherSchedule} from '../../../js/weather.js';
import {MODE} from '../../../js/shared/constants.js';
import * as gameClock from '../../../js/shared/v2/clock.js';

export function register(app,ctx={}){
  if(ctx.enabled!==true)return;
  const policy=JSON.parse(fs.readFileSync(new URL('../../../content/v2/collectibles/kite_policy.json',import.meta.url),'utf8'));
  const catalog=loadSoCatalog(),rate=catalog.pages.layout.rules.api;
  const limiter=createKeyedLimiter({rate:rate.ratePerSecond,burst:rate.rateBurst,max:20000});
  const schedule=createWeatherSchedule({timeMode:'pho',gameClock}),keys=new WeakMap(),bootId=randomUUID(),pending=new Set(),liveKeys=new Map(),presence=new Map();
  let stopped=false;
  const now=()=>Math.floor(app.nowMs());
  const sessionKey=s=>{if(!keys.has(s))keys.set(s,bootId+':'+s.id+':'+randomUUID());return keys.get(s);};
  // Flying is stationary: movement/AFK activity is not accepted-STATE history.
  // Observe only sessions already used by this feature. Each accepted pose is
  // valid for the existing2500ms freshness window; gaps stay disconnected.
  // Closed sessions keep a bounded10min tail so a peer stop/disconnect cannot
  // erase time already flown together. The durable flight lifetime clamps it.
  function observe(s,at=now()){
    if(!s?.entity||s.state!=='active'||s.v?.pending||![MODE.WALK,MODE.SIT].includes(s.entity.mode)||!Number.isSafeInteger(s.lastAcceptT)||s.lastAcceptT>at||at-s.lastAcceptT>2500)return;
    const key=sessionKey(s);let row=presence.get(key);
    if(!row){row={accountId:s.accountId,spans:[],touched:at};presence.set(key,row);}
    row.touched=at;
    const fromMs=s.lastAcceptT,toMs=fromMs+2500,last=row.spans.at(-1);
    if(last&&fromMs<=last.toMs)last.toMs=Math.max(last.toMs,toMs);
    else row.spans.push({fromMs,toMs});
    while(row.spans.length&&row.spans[0].toMs<at-policy.replay.maxDurationMs)row.spans.shift();
  }
  const presenceTimer=setInterval(()=>{
    const at=now(),sessions=app.has('sessions')?app.get('sessions'):null;
    for(const [key,id]of liveKeys){const s=sessions?.byAccount.get(id);if(s&&sessionKey(s)===key)observe(s,at);}
    for(const [key,row]of presence)if(!liveKeys.has(key)&&row.touched<at-policy.replay.maxDurationMs)presence.delete(key);
  },1000);presenceTimer.unref?.();
  const position=accountId=>{
    const s=app.has('sessions')?app.get('sessions').byAccount.get(accountId):null;
    if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT))return null;
    const sessionId=sessionKey(s);liveKeys.set(sessionId,accountId);observe(s);
    return {x:s.entity.x,y:s.entity.y,z:s.entity.z,mode:s.entity.mode,age:app.nowMs()-s.lastAcceptT,sessionId};
  };
  const service=createKiteFeats({db:app.db,policy,catalog,now,bus:ctx.bus,position,
    environment:t=>({hour:gameClock.gameHourFloat(t),weather:schedule.sample(t)}),
    so:()=>app.has('so')?app.get('so'):null,
    activityIntervals:(accountId,from,to,key)=>{
      const sessions=app.has('sessions')?app.get('sessions'):null,s=sessions?.byAccount.get(accountId);
      if(s&&sessionKey(s)===key)observe(s);
      const row=presence.get(key);if(row?.accountId!==accountId)return [];
      return row.spans.map(span=>({fromMs:Math.max(from,span.fromMs),toMs:Math.min(to,span.toMs)})).filter(span=>span.toMs>span.fromMs);
    },
  });
  app.provide('kiteFeats',service);
  async function account(req){
    if(stopped)throw httpError(503,'unavailable');
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub,now()))throw httpError(429,'rate_limited');
    const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
    if(app.has('quest3Authority')){const c=await app.get('quest3Authority').context(claims.sub);if(!c?.canPlay||c.dailyLimitReached)throw httpError(403,'not_eligible');}
    return claims.sub;
  }
  const track=promise=>{pending.add(promise);promise.finally(()=>pending.delete(promise)).catch(()=>{});return promise;};
  const safe=fn=>(req,res)=>track((async()=>{try{return await fn(req,res);}catch(e){throw httpError(e.status||503,e.status?(e.code||e.message):'unavailable');}})());
  app.http.post('/v1/kite_feats/begin',safe(async req=>(await service.begin(await account(req),req.json)).data),{bodyLimit:policy.replay.maxBodyBytes});
  app.http.post('/v1/kite_feats/end',safe(async req=>(await service.end(await account(req),req.json)).data),{bodyLimit:policy.replay.maxBodyBytes});
  app.http.get('/v1/kite_feats',safe(async req=>(await service.state(await account(req))).data));
  const abort=({session,conn}={})=>{
    const s=session??conn?.data?.session;if(stopped||!s||!keys.has(s))return;
    observe(s);const key=keys.get(s);liveKeys.delete(key);
    track(service.abortSession(s.accountId,key)).catch(()=>{});
  };
  const offClose=app.bus.on('conn:close',abort),offLeave=app.bus.on('player:leave',abort);
  app.onStop(async()=>{
    stopped=true;clearInterval(presenceTimer);offClose();offLeave();await Promise.allSettled([...pending]);
    await Promise.allSettled([...liveKeys].map(([key,id])=>service.abortSession(id,key)));liveKeys.clear();presence.clear();
  });
}
