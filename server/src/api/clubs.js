import { createClubs,clubContributionBudget } from '../game/clubs.js';
import {ledger} from '../game/quest3_store.js';
import { quest3PublicPoints } from '../game/quest3_world.js';
import { httpError } from '../http/router.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import { isUuid } from '../chat/util.js';
import { clubFronts } from '../game/club_fronts.js';
import { clubPhotos } from '../game/club_photos.js';

export function register(app) {
 if(!app.has('clubPhoto'))app.provide('clubPhoto',clubPhotos(app.db));
 const limiter=createKeyedLimiter({rate:2,burst:20,max:20000});
 const messages=new Map(), delivered=new Set();
 const now=()=>Date.now(); // Persisted schedules use UTC wall time, not process uptime.
 const identityKey=async(q,id)=>app.has('clubIdentity')?app.get('clubIdentity').key(q,id):(await q.one("SELECT subject FROM identities WHERE account_id=$1 AND provider='google'",[id]))?.subject;
 const points=quest3PublicPoints();
 const clubs=createClubs({db:app.db,now,points,fronts:clubFronts(points),
  rankSnapshot:async(q,id,discipline)=>{if(!app.has('talents'))throw Object.assign(Error('service_unavailable'),{status:503});const talent=app.get('talents'),s=await talent.stateInTransaction(q,id);return {catalogVersion:s.catalogVersion,nodes:s.nodes,earnedPoints:s.earnedPoints,modifiers:talent.rankModifiers(s,discipline),floor:s.rank[discipline]?.floor||'rookie'};},
  identity:identityKey,wallet:{entry:(...args)=>app.has('clubWallet')?app.get('clubWallet').entry(...args):ledger(...args),contributionBudget:(q,id)=>app.has('clubWallet')&&app.get('clubWallet').contributionBudget?app.get('clubWallet').contributionBudget(q,id):clubContributionBudget(q,id)},
  position:async id=>{
   const s=app.has('sessions')?app.get('sessions').byAccount.get(id):null;
   const t=app.nowMs();
   if(!s?.entity||s.state!=='active'||s.v?.pending||!Number.isFinite(s.lastAcceptT)||t-s.lastAcceptT>2000)return null;
   return {x:s.entity.x,z:s.entity.z,at:now()-(t-s.lastAcceptT),epoch:s.corrEpoch,mode:s.entity.mode};
  },
  chat:true,
  // Resolved lazily: parallel branches may register adapters after this module.
  voice:{},photo:{ownsInGame:(...args)=>app.has('clubPhoto')?app.get('clubPhoto').ownsInGame(...args):false},
 });
 app.provide('clubs',clubs);
 app.timers.every(60000,'club_seasons',async()=>{await clubs.settleExpired();await clubs.rewardSeasons();});
 async function account(req) {
  const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
  const claims=token&&await app.get('auth').verifyAccess(token).catch(()=>null);
  if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
  if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
  const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
  if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
  if(app.has('quest3Authority')) {
   const ctx=await app.get('quest3Authority').context(claims.sub);
   if(!ctx?.canPlay||ctx.dailyLimitReached)throw httpError(403,'not_eligible');
  }
  return claims.sub;
 }
 async function safe(fn) {try{return await fn();}catch(e){
  if(e.status)throw httpError(e.status,e.code||e.message);
  if(e.code==='23505')throw httpError(409,'conflict');
  if(e.message==='insufficient_funds')throw httpError(409,'insufficient_funds');
  app.log?.warn('club request failed',{code:e.code||'internal'});throw httpError(503,'service_unavailable');
 }}
 app.http.get('/v1/clubs/gallery/:eventId',req=>safe(async()=>{
  const id=await account(req),eventId=req.params.eventId;if(!isUuid(eventId))throw httpError(400,'bad_request');
  if(!app.has('clubPhoto')||!app.get('clubPhoto').preview)throw httpError(503,'photo_unavailable');
  const m=await app.db.one('SELECT club_id FROM game.club_members WHERE account_id=$1',[id]),e=await app.db.one('SELECT * FROM game.club_events WHERE id=$1',[eventId]);
  if(!m||e?.kind!=='contest'||!(e.ranked||e.club_id===m.club_id||e.opponent===m.club_id))throw httpError(403,'event_private');
  const entries=(await app.db.query("SELECT en.account_id,en.score,en.progress->>'photoId' AS photo_id,ch.display_name FROM game.club_entries en LEFT JOIN characters ch ON ch.account_id=en.account_id WHERE en.event_id=$1 AND en.finished=true ORDER BY en.score DESC,en.account_id LIMIT 100",[eventId])).rows,gallery=[];
  // Bounded parallel signed-preview lookups; never fetch arbitrary image URLs.
  for(let offset=0;offset<entries.length;offset+=4){const batch=await Promise.allSettled(entries.slice(offset,offset+4).map(async p=>{
   const url=await app.get('clubPhoto').preview({viewerId:id,accountId:p.account_id,photoId:p.photo_id,eventId});
   if(typeof url!=='string'||url.length>4096)return null;
   const parsed=new URL(url,'http://localhost');if(parsed.username||parsed.password||!(url.startsWith('/')&&!url.startsWith('//')&&!url.includes('\\')||parsed.protocol==='https:'||parsed.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(parsed.hostname)))return null;
   return {accountId:p.account_id,name:p.display_name,score:p.score,url,...(url==='/v1/platform/photo/'+p.photo_id&&isUuid(p.photo_id)?{asset:'photo/'+p.photo_id}:{})};
  }));for(const p of batch)if(p.status==='fulfilled'&&p.value)gallery.push(p.value);}
  return {gallery};
 }));
 app.http.get('/v1/clubs',req=>safe(async()=>{
  const id=await account(req),s=await clubs.state(id);
  const sessions=app.has('sessions')?app.get('sessions').byAccount:null;
  s.members=s.members.map(m=>({...m,online:sessions?.has(m.account_id)||false}));
  const onlineIds=sessions?[...sessions.keys()].slice(0,1000):[];
  s.uniforms=[];
  if(onlineIds.length){const looks=(await app.db.query("SELECT l.account_id,i.badge FROM game.club_loadout l JOIN game.club_items i USING(account_id,item_id) WHERE l.slot='uniform' AND l.account_id=ANY($1::uuid[])",[onlineIds])).rows;
   s.uniforms=looks.map(l=>({netId:sessions.get(l.account_id)?.netId,badge:l.badge})).filter(l=>Number.isInteger(l.netId));}
  s.messages=s.member?(messages.get(s.member.club_id)||[]).filter(m=>(!m.shadow||m.accountId===id)&&(!app.has('chat')||!app.get('chat').blocks(id)?.has(m.accountId)&&!app.get('chat').blocks(m.accountId)?.has(id))).map(({shadow,...m})=>m):[];
  return s;
 }));
 app.http.post('/v1/clubs/command',req=>safe(async()=>{
  const id=await account(req),b=req.json;
  if(b?.kind==='chat'&&app.has('chat')&&(app.get('chat').isMuted(id)||app.get('chat').isBanned?.(id)))throw httpError(403,'muted');
  if(b?.kind==='chat') {
   const s=app.has('sessions')?app.get('sessions').byAccount.get(id):null;
   if(!s||s.chatMode!=='free')throw httpError(403,'free_chat_required');
  }
  if(b?.kind==='mic'&&!app.has('clubVoice'))throw httpError(503,'voice_unavailable');
  const r=await clubs.command(id,b);
  if(r.delivery||r.voiceRoom) {
   const current=await app.db.one('SELECT club_id FROM game.club_members WHERE account_id=$1',[id]);
   if(!current||r.delivery&&current.club_id!==r.delivery.clubId||r.voiceRoom&&r.voiceRoom!==`club:${current.club_id}`)throw httpError(403,'membership_required');
  }
  const deliveryKey=`${id}:${b.reqId}`;
  if(r.delivery&&!delivered.has(deliveryKey)) {
   const list=messages.get(r.delivery.clubId)||[];
   const shadow=app.has('chat')?app.get('chat').sanctionOf?.(id)?.shadow:0;
   list.push({accountId:id,text:b.text,at:now(),ref:b.reqId,shadow:shadow===null||Number.isFinite(shadow)&&shadow>0});
   messages.set(r.delivery.clubId,list.slice(-50));delivered.add(deliveryKey);
   if(delivered.size>2000)delivered.delete(delivered.values().next().value);
  }
  if(r.voiceRoom){
   if(!await identityKey(app.db,id))throw httpError(403,'link_required');
   return app.get('clubVoice').join({accountId:id,room:r.voiceRoom,sfuOnly:true,hideIp:true});
  }
  return { ...r,delivery:undefined };
 }),{bodyLimit:4096});
 app.timers.every(60000,'club_chat_expiry',()=>{for(const [id,list]of messages){const live=list.filter(m=>now()-m.at<10*60000);if(live.length)messages.set(id,live);else messages.delete(id);}});
 app.bus.on('account:deleted',({accountId})=>{for(const [id,list]of messages)messages.set(id,list.filter(m=>m.accountId!==accountId));});
}
