import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {register} from '../src/api/clubs.js';
import {ledger} from '../src/game/quest3_store.js';
import {quest3PublicPoints} from '../src/game/quest3_world.js';

test('D10 HTTP boundary: authentication, 16+, closed mic, moderation, no persisted chat body',async()=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
 const routes=new Map(),services=new Map(),sessions={byAccount:new Map()};
 services.set('auth',{verifyAccess:async token=>({sub:token})});services.set('sessions',sessions);
 services.set('chat',{isMuted:()=>false,blocks:()=>null});
 const app={db,has:n=>services.has(n),get:n=>services.get(n),provide:(n,v)=>services.set(n,v),nowMs:()=>1000,
  log:{warn(){}},timers:{every(){}},bus:{on(){}},http:{get:(p,fn)=>routes.set('GET '+p,fn),post:(p,fn)=>routes.set('POST '+p,fn)}};
 register(app);
 const adult=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
 const child=(await db.one("INSERT INTO accounts(age_band) VALUES('14-15') RETURNING id")).id;
 const call=(id,kind,data={})=>routes.get('POST /v1/clubs/command')({headers:{authorization:'Bearer '+id},json:{reqId:randomUUID(),kind,...data}});
 try{
  await assert.rejects(routes.get('GET /v1/clubs')({headers:{}}),e=>e.status===401);
  await assert.rejects(call(child,'create',{name:'Ban Pho',badge:{part:'wave',color:'#168b88'}}),e=>e.status===403);
  const r=await call(adult,'create',{name:'Ban Pho',badge:{part:'wave',color:'#168b88'}});assert.ok(r.created);
  await assert.rejects(call(adult,'donate',{amount:1000,position:{x:0,z:0}}),e=>e.status===400);
  await assert.rejects(call(adult,'mic'),e=>e.status===503);
  await assert.rejects(call(adult,'chat',{text:'Chao ca hoi'}),e=>e.status===403);
  sessions.byAccount.set(adult,{chatMode:'free',netId:1});
  await call(adult,'chat',{text:'Chao ca hoi'});
  const state=await routes.get('GET /v1/clubs')({headers:{authorization:'Bearer '+adult}});
  assert.equal(state.messages[0].text,'Chao ca hoi');
  const saved=await db.one("SELECT result FROM game.club_receipts WHERE result ? 'delivery'");assert.equal(JSON.stringify(saved).includes('Chao ca hoi'),false);
  const peer=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await call(adult,'invite',{target:peer});await call(peer,'accept',{clubId:r.created});
  services.get('chat').sanctionOf=()=>({shadow:null});await call(adult,'chat',{text:'Chao ban'});
  const other=await routes.get('GET /v1/clubs')({headers:{authorization:'Bearer '+peer}});
  assert.equal(other.messages.some(m=>m.text==='Chao ban'),false);
  const self=await routes.get('GET /v1/clubs')({headers:{authorization:'Bearer '+adult}});
  assert.equal(self.messages.some(m=>m.text==='Chao ban'),true);assert.equal(self.messages.some(m=>Object.hasOwn(m,'shadow')),false);
  let walletCalls=0,joined;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'job_wage',1000,1000,1)",[adult,randomUUID()]);
  services.set('clubWallet',{entry:async(...args)=>{walletCalls++;return ledger(...args);},contributionBudget:async()=>1000});
  await call(adult,'donate',{amount:500});assert.equal(walletCalls,1);assert.equal((await db.one('SELECT fund FROM game.clubs WHERE id=$1',[r.created])).fund,500);
  services.set('clubIdentity',{key:async()=>`verified:${adult}`});services.set('clubVoice',{join:async data=>{joined=data;return {ok:true,room:data.room};}});
  await call(adult,'mic');assert.equal(joined.room,`club:${r.created}`);assert.equal(joined.sfuOnly,true);assert.equal(joined.hideIp,true);
  const station=quest3PublicPoints().find(p=>p.id==='station');Object.assign(sessions.byAccount.get(adult),{state:'active',lastAcceptT:1000,corrEpoch:1,entity:{x:station.x,z:station.z,mode:13}});
  services.set('clubPhoto',{ownsInGame:async()=>true,preview:async({photoId})=>`https://photos.invalid/${photoId}.webp`});
  const event=(await call(adult,'schedule',{activity:'contest',startsAt:new Date(Date.now()+1000).toISOString(),ranked:false})).eventId;
  await db.query('UPDATE game.club_events SET starts_at=$2 WHERE id=$1',[event,new Date(Date.now()-1000)]);
  await call(adult,'enter',{eventId:event});await call(adult,'submit',{eventId:event,photoId:'photo-entry'});
  const gallery=await routes.get('GET /v1/clubs/gallery/:eventId')({headers:{authorization:'Bearer '+peer},params:{eventId:event}});assert.equal(gallery.gallery[0].accountId,adult);assert.equal(gallery.gallery[0].url,'https://photos.invalid/photo-entry.webp');
  services.get('clubPhoto').preview=async()=> 'javascript:alert(1)';assert.equal((await routes.get('GET /v1/clubs/gallery/:eventId')({headers:{authorization:'Bearer '+peer},params:{eventId:event}})).gallery.length,0);
  await db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[adult]);await assert.rejects(call(adult,'weekly'),e=>e.status===403);
 }finally{await db.close();}
});
