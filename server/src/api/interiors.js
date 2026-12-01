import {parseBool} from '../game/v2/registry.js';
import {createInteriors} from '../game/interiors.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {httpError} from '../http/router.js';
import {isUuid} from '../chat/util.js';
import {CHANNEL} from '../../../js/shared/protocol.js';
import {presetId} from '../../../js/shared/quickchat.js';
import {clubFronts} from '../game/club_fronts.js';
import {quest3PublicPoints} from '../game/quest3_world.js';
export function register(app){
 const session=id=>app.has('social')?app.get('social').sessionOf(id):null;
 const rate=createKeyedLimiter({rate:4,burst:15,max:20000});
 const fronts=new Map(clubFronts(quest3PublicPoints()).map(f=>[f.id,f]));
 const rooms=createInteriors({db:app.db,v2Enabled:(app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))===true,lotDoor:id=>app.has('shop4')?app.get('shop4').lotDoor(id):null,specialPlace:(q,id)=>app.has('v2SpecialPlaces')?app.get('v2SpecialPlaces').resolve(q,id):null,clubPlace:id=>fronts.get(id)||null,blocked:async(q,a,b)=>!!(b&&app.has('social')&&app.get('social').blocked(a,b)),position:async id=>{const s=session(id),t=app.nowMs();if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT))return null;return {x:s.entity.x,z:s.entity.z,at:Date.now()-(t-s.lastAcceptT)};}});app.provide('interiors',rooms);
 async function identity(req){const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1],c=token&&await app.get('auth').verifyAccess(token).catch(()=>null);if(!isUuid(c?.sub))throw httpError(401,'unauthorized');if(!rate.take(c.sub))throw httpError(429,'rate_limited');const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[c.sub]);if(['buy','play','use','hq_layout','hq_invite','hq_revoke'].includes(req.json?.action)&&!['16-17','18+'].includes(a?.age_band))throw httpError(403,'not_eligible');if(a?.status!=='active'||!['12-13','14-15','16-17','18+'].includes(a.age_band)||!session(c.sub))throw httpError(403,'not_eligible');if(app.has('quest3Authority')){const p=await app.get('quest3Authority').context(c.sub);if(!p?.canPlay||p.dailyLimitReached)throw httpError(403,'not_eligible');}return c.sub;}
 const safe=fn=>async(req,res)=>{try{return res.json(await fn(req),200,{'cache-control':'private, no-store'});}catch(e){throw httpError(e.status||503,e.status?e.message:'service_unavailable');}};
 const active=id=>{const s=session(id);if(s)s.lastActiveMs=app.nowMs();};
 const blocked=(a,b)=>app.get('social').blocked(a,b);
 app.http.post('/v1/interiors',safe(async req=>{
  const id=await identity(req),r=await rooms.command(id,req.json),s=session(id);
  if(req.json?.action==='poll')req.anticheat={passive:true};
  if(s?.entity&&(r.roomId||r.left)){s.entity.homeOwner=r.roomId||s.entity.homeOwner;s.entity.homeUntil=r.left?0:Date.now()+15000;}
  if(r.people){const me=r.people.find(p=>p.account_id===id);r.people=r.people.filter(p=>!blocked(id,p.account_id));const rows=await app.db.query('SELECT payload FROM game.interior_messages WHERE room_id=$1 AND expires_at>now() ORDER BY id DESC LIMIT 30',[r.roomId]);r.messages=rows.rows.map(m=>m.payload).reverse().filter(m=>m.recipients.includes(id)&&m.cell===me.cell&&Math.hypot(m.x-me.x,m.z-me.z)<=6&&(m.from===id||presetId(m.text)>0||s?.trust?.caps?.readFree)&&!blocked(id,m.from));}
  if(['join','leave','move','buy','play','use','hq_layout','hq_invite','hq_revoke'].includes(req.json?.action))active(id);
  return r;
 }),{bodyLimit:4096});
 app.http.post('/v1/interiors/chat',safe(async req=>{
  const id=await identity(req),s=session(id),text=req.json?.text;if(typeof text!=='string'||text.length>240||Object.keys(req.json).join(',')!=='text')throw httpError(400,'bad_request');
  const r=await rooms.snapshot(app.db,id),me=r.people.find(p=>p.account_id===id),recipients=r.people.filter(p=>p.cell===me.cell&&Math.hypot(p.x-me.x,p.z-me.z)<=6&&!blocked(id,p.account_id)&&(p.account_id===id||presetId(text)>0||session(p.account_id)?.trust?.caps?.readFree)).map(p=>p.account_id);
  const result=await app.get('chat').handle(s,CHANNEL.SAY,text,{home:{owner:r.roomId,recipients}});if(!result.ok)throw httpError(403,result.reason||'chat_rejected');
  await app.db.tx(async q=>{if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))throw httpError(403,'not_eligible');const current=await rooms.presence(q,id);if(current.room_id!==r.roomId||current.cell!==me.cell)throw httpError(409,'room_changed');const payload={from:id,name:s.displayName,text:result.deliverText,ref:result.ref,recipients:result.shadow?[id]:recipients,x:me.x,z:me.z,cell:me.cell};await q.query("INSERT INTO game.interior_messages(room_id,sender,payload,expires_at) VALUES($1,$2,$3,now()+interval '60 seconds')",[r.roomId,id,payload]);});active(id);return {ok:true};
 }),{bodyLimit:1024});
 app.timers.every(15000,'interior_cleanup',async()=>{rate.sweep();await app.db.query('DELETE FROM game.interior_presence WHERE expires_at<now()');await app.db.query('DELETE FROM game.interior_messages WHERE expires_at<now()');await app.db.query('DELETE FROM game.interior_rooms r WHERE NOT EXISTS(SELECT 1 FROM game.interior_presence p WHERE p.room_id=r.id) AND NOT EXISTS(SELECT 1 FROM game.interior_messages m WHERE m.room_id=r.id)');});
}
