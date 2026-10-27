import fs from 'node:fs';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
const catalog=JSON.parse(fs.readFileSync(new URL('../../../content/tour/stamps.json',import.meta.url),'utf8'));
const ids=new Set(catalog.stamps.map(s=>s.id));
export function register(app){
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
 app.http.post('/v1/tour/stamps',async req=>{
  const account=await identity(req),body=req.json;
  if(!body||Object.keys(body).length!==1||!ids.has(body.id))throw httpError(400,'bad_request');
  await app.db.query('INSERT INTO tour_stamps(account_id,stamp_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[account,body.id]);
  req.anticheat={objectId:body.id};
  return read(account);
 },{bodyLimit:256});
}
