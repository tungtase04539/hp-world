import fs from 'node:fs';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {createHistoryAuthority} from '../game/history7.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../../../content/tour/stamps.json',import.meta.url),'utf8'));
const ids=new Set(catalog.stamps.map(s=>s.id));
export function register(app){
 const history=createHistoryAuthority({db:app.db,position:id=>{
  const s=app.has('sessions')?app.get('sessions').byAccount.get(id):null,t=app.nowMs();
  if(!s?.entity||s.state!=='active'||!s.conn||s.v?.pending||!Number.isFinite(s.lastAcceptT)||t<s.lastAcceptT||t-s.lastAcceptT>2000)return null;
  return {x:s.entity.x,z:s.entity.z,mode:s.entity.mode,at:Date.now()-(t-s.lastAcceptT),epoch:s.corrEpoch,session:s.id};
 },canPlay:async id=>{const ctx=app.has('quest3Authority')?await app.get('quest3Authority').context(id):null;return ctx?.canPlay===true&&!ctx.dailyLimitReached;}});
 app.timers.every(200,'history7_presence',()=>history.sample());app.onStop?.(()=>history.close());
 const limiter=createKeyedLimiter({rate:2,burst:12,max:20000});
 async function identity(req){
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
  const row=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
  if(row?.status!=='active'||row.age_band==='u12')throw httpError(403,'not_eligible');
  return claims.sub;
 }
 const read=async id=>({stamps:(await app.db.query('SELECT stamp_id FROM tour_stamps WHERE account_id=$1 ORDER BY stamp_id',[id])).rows.map(r=>r.stamp_id)});
 app.http.get('/v1/tour/stamps',async req=>read(await identity(req)));
 app.http.get('/v1/tour/history',async req=>history.read(await identity(req)));
 app.http.post('/v1/tour/history',async req=>{
  const account=await identity(req);
  try{return await history.command(account,req.json);}catch(e){
   const codes={bad_request:400,not_eligible:403,tier_locked:409,come_closer:409,visit_expired:409,hold_longer:409,service_unavailable:503};
   throw httpError(codes[e.code]??503,codes[e.code]?e.code:'service_unavailable');
  }
 },{bodyLimit:256});
 app.http.post('/v1/tour/stamps',async req=>{
  const account=await identity(req),body=req.json;
  if(!body||Object.keys(body).length!==1||!ids.has(body.id))throw httpError(400,'bad_request');
  await app.db.query('INSERT INTO tour_stamps(account_id,stamp_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[account,body.id]);
  return read(account);
 },{bodyLimit:256});
}
