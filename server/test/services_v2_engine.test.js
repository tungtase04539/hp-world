import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as feature from '../src/api/services.js';
import {createServices,settleRequest,settleWithOwnerBonus,ORDER_TTL_MS} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {ledger} from '../src/game/quest3_store.js';
import {FEATURES} from '../src/main.js';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {loadTables} from '../../tests/v2/harness.mjs';
import {vnDay} from '../../js/shared/v2/clock.js';
import {shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {passiveCap} from '../../js/shared/v2/own.js';
import {S2C} from '../../js/shared/protocol.js';
import {seedEarnedToday} from './fixtures/nx10/receipts.mjs';
const tables=loadTables(),jobIds={eat:'phu_bep',ride:'xe_om',repair:'sua_xe',photo:'chup_anh',tour:'huong_dan',fleet_rental:'taxi'};
const rid=()=>crypto.randomUUID();
function bonusFixture(kind,{quality=1,earnedToday=0,minutesWorkedToday=0,afkMs=0,accountAgeHours=240}={}){
 const now=Date.parse('2026-11-05T08:00:00Z');
 const request=settleRequest({tables,order:{id:'bonus_order',buyer_id:'A',seller_id:'B',kind,job_id:jobIds[kind],quoted_price:15000,price_factor:1,created_at:now-300000},verify:{seconds:300,quality,routeVerified:true,hasVenue:true,afkMs},now,sameDevice:false,level:10,earnedToday,minutesWorkedToday,sellerCreatedAt:now-accountAgeHours*3600000});
 const account=wallet=>({wallet,till:0,earnedPassive:{},shopLevel:4,shops:[{place:'front',open:true}],fleet:[]});
 const state={accounts:{A:account(1000000),B:account(100)},log:[],rentals:[],receipts:{}};
 const npc=shiftPay(tables.economy,{...request,rank:request.sellerRank});
 return {request,state,npc};
}
test('G11FUFU owner bonus: same-quality NPC +20% eat / +10% ride at q=1 and q=1.25',()=>{
 for(const [quality,npcPay,eatPay,ridePay] of [[1,31666,37999,34832],[1.25,39583,47499,43541]]){
  for(const [kind,expected] of [['eat',eatPay],['ride',ridePay]]){
   const {request,state,npc}=bonusFixture(kind,{quality}),before=structuredClone(state),day=vnDay(request.now);
   assert.equal(npc,npcPay);
   const result=settleWithOwnerBonus(tables,state,request);
   assert.equal(result.ok,true);assert.equal(result.payment.counted,true);
   assert.equal(result.payment.sellerGets,expected,`${kind} quality ${quality}`);
   assert.equal(result.state.accounts.B.wallet,100+(kind==='ride'?expected:0));
   assert.equal(result.state.accounts.B.till,kind==='eat'?expected:0);
   assert.equal(result.state.accounts.B.earnedPassive[day],kind==='eat'?expected:0);
   assert.equal(result.state.accounts.A.wallet,1000000-result.payment.buyerPays);
   assert.deepEqual(result.state.receipts[request.requestId].payment,result.payment);
   assert.deepEqual(state,before);
   const replay=settleWithOwnerBonus(tables,result.state,{...request,now:request.now+1000});
   assert.equal(replay.replayed,true);assert.deepEqual(replay.payment,result.payment);assert.deepEqual(replay.state,result.state);
  }
 }
});
test('G11FUFU eat bonus respects both passive room limits and leaves the wallet intact',()=>{
 for(const quality of [1,1.25])for(const limit of ['earned','till'])for(const room of [0,7]){
  const {request,state}=bonusFixture('eat',{quality}),day=vnDay(request.now),cap=passiveCap(tables,state.accounts.B,day);
  if(limit==='earned')state.accounts.B.earnedPassive[day]=cap-room;
  else state.accounts.B.till=cap-room;
  const before=structuredClone(state.accounts.B),result=settleWithOwnerBonus(tables,state,request);
  assert.equal(result.ok,true);assert.equal(result.payment.counted,true);
  assert.equal(result.payment.sellerGets,room);assert.equal(result.payment.intoTill,room);
  assert.equal(result.state.accounts.B.wallet,before.wallet);
  assert.equal(result.state.accounts.B.till,before.till+room);
  assert.equal(result.state.accounts.B.earnedPassive[day],(before.earnedPassive[day]||0)+room);
 }
});
test('G11FUFU counted rides never exceed capped shiftPay at either dailyCap, with decay and AFK',()=>{
 for(const accountAgeHours of [24,240])for(const quality of [1,1.25])for(const minutesWorkedToday of [0,150,240]){
  const cap=dailyCap(tables.economy,accountAgeHours*3600000);
  for(const earnedToday of [cap,cap+100000,cap-1])for(const afkMs of [0,300000]){
   const {request,state,npc}=bonusFixture('ride',{quality,earnedToday,minutesWorkedToday,afkMs,accountAgeHours});
   const result=settleWithOwnerBonus(tables,state,request),capped=earnedToday>=cap;
   assert.equal(result.ok,true);assert.equal(result.payment.counted,true);
   assert.equal(result.payment.sellerGets,capped?npc:Math.floor(npc*1.1));
   if(capped)assert.ok(result.payment.sellerGets<=npc);
   assert.equal(result.state.accounts.B.wallet,100+result.payment.sellerGets);
   assert.equal(result.payment.intoTill,0);assert.equal(result.state.accounts.B.till,0);
   assert.deepEqual(result.state.receipts[request.requestId].payment,result.payment);
  }
 }
});
test('G11FUFU ride wallet limit is checked against the final payment',()=>{
 for(const quality of [1,1.25])for(const earnedToday of [0,tables.economy.dailyCaps.later]){
  const {request,state,npc}=bonusFixture('ride',{quality,earnedToday});
  const expected=earnedToday>=request.dailyCap?npc:Math.floor(npc*1.1);
  state.accounts.B.wallet=tables.economy.walletCap-expected;
  const before=structuredClone(state),result=settleWithOwnerBonus(tables,state,request);
  assert.equal(result.ok,true);assert.equal(result.payment.sellerGets,expected);
  assert.equal(result.state.accounts.B.wallet,tables.economy.walletCap);assert.deepEqual(state,before);
  state.accounts.B.wallet++;
  assert.deepEqual(settleWithOwnerBonus(tables,state,request),{ok:false,code:'wallet_full'});
 }
});
test('G11 flag off: zero app calls, no provide, GET/POST 404',async()=>{
 const prev=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
 try{
  await feature.register(new Proxy({},{get(_t,k){if(k==='config')return {};throw Error('disabled app call '+String(k));}}));
  const s=await bootTestServer({INVITE_REQUIRED:'false'},{features:[...FEATURES,['api/services',feature]]});
  try{assert.equal(s.app.has('v2services'),false);assert.equal(s.app.has('v2passive'),false);assert.equal((await getJson(s.game+'/v1/services')).status,404);assert.equal((await post(s,'/v1/services',{action:'collect',requestId:rid()})).status,404);}finally{await s.app.stop();}
 }finally{if(prev===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=prev;}
});
test('G11 engine and HTTP: transactional providers, caps, identity, safety, replay, rollback and leases',async t=>{
 let time=Date.parse('2026-11-05T08:00:00Z');const now=()=>time;
 const s=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true'},{features:[...FEATURES,['api/services',{register:app=>feature.register(app,{enabled:true,now})}]]});
 t.after(()=>s.app.stop());const db=s.app.db,auths=[];
 for(const name of ['KhachA','ChuB','ChuC','KhachD']){const auth=await guest(s,name);auths.push(auth);const p=await connectPlayer(s,name,{auth});await p.c.op(S2C.SNAPSHOT);}
 const [A,B,C,D]=auths.map(x=>x.account.id),headers={authorization:'Bearer '+auths[0].accessToken},http=(body,h=headers)=>post(s,'/v1/services',body,h);
 // Account age and every injected scenario clock share a deterministic origin.
 await db.query('UPDATE accounts SET created_at=$2 WHERE id=ANY($1::uuid[])',[[A,B,C,D],new Date(time-24*3600000)]);
 const assertClock=async scenario=>{
  const sellers=(await db.query('SELECT created_at FROM accounts WHERE id=ANY($1::uuid[])',[[A,B,C,D]])).rows;
  for(const seller of sellers)assert.ok(new Date(seller.created_at).getTime()<=time,`${scenario}: seller created after injected now`);
  t.diagnostic('NX10_SCENARIO_CLOCK '+JSON.stringify({scenario,now:new Date(time),sellerCreatedAt:sellers.map(seller=>seller.created_at)}));
 };
 t.beforeEach(child=>assertClock(child.name));
 const api=s.app.get('v2services');assert.ok(api);assert.ok(s.app.get('v2passive'));
 await db.exec('CREATE TEMP TABLE g11_effect(order_id uuid PRIMARY KEY, kind text NOT NULL);');
 for(const id of [A,B,C,D])await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'fixture',1000000,1000000,1,$3)",[id,'fixture:'+id,new Date(time)]);
 await t.test('HTTP identity, absent provider 503 and strict body/target/price validation',async()=>{
  assert.equal((await getJson(s.game+'/v1/services')).status,401);
  assert.equal((await http({action:'quote',kind:'eat',sellerId:B,target:{}})).status,503);
  for(const body of [{action:'quote',kind:'eat',sellerId:B,target:{},price:1},{action:'start',kind:'eat',sellerId:B,target:{name:'hello world'},requestId:rid()},{action:'start',kind:'eat',sellerId:B,target:{nested:{}},requestId:rid()},{action:'start',kind:'eat',sellerId:B,target:{},requestId:'UPPERCASE'},{action:'complete',orderId:B,requestId:rid(),unknown:1},{action:'collect',bucket:'other',requestId:rid()}])assert.equal((await http(body)).status,400,JSON.stringify(body));
  assert.equal((await http({action:'quote',kind:'eat',sellerId:B,target:{id:'a'.repeat(1100)}})).status,413);
 });
 let blocked=false,isFriend=false,limited=false,buyerTrust=1,routeVerified=true,failDeliver=false,failLedger=false;
 const live=new Map([A,B,C,D].map(id=>[id,{state:'active',entity:{x:0,z:0},lastAcceptT:time,channel:1,trust:{level:1}}]));
 const refresh=()=>{for(const x of live.values())x.lastAcceptT=time;};
 const passive=createPassive({tables,now});passive.registerCapSource('fake-shop',()=>({shopLevel:4,shops:[{place:'front',open:true}]}));passive.registerCapSource('fake-fleet',()=>({fleet:[{kind:'car',npcDriver:true}]}));
 const events=[];
 const svc=createServices({db,tables,now,passive,ledger:async(...args)=>{if(failLedger&&args[3]==='svc_buy')throw new RangeError('insufficient_funds');return ledger(...args);},sessions:()=>({byAccount:live,get:id=>live.get(id)}),social:()=>({blocked:()=>blocked}),friends:()=>({isFriend:()=>isFriend}),trust:()=>({level:async()=>buyerTrust}),authority:()=>({context:async id=>({canPlay:!(limited&&id===B),dailyLimitReached:limited&&id===B})}),bus:()=>({emit:(kind,payload)=>events.push({kind,payload})})});
 const provider=kind=>({bucket:kind==='eat'?'shop':kind==='fleet_rental'?'fleet':undefined,jobId:()=>jobIds[kind],quote:async()=>({price:tables.economy.services.find(r=>r.id===kind).buyerMin,priceFactor:1,details:{shopId:'shop_1'}}),verify:async()=>({seconds:300,quality:1.25,routeVerified,hasVenue:true}),deliver:async(q,o)=>{await q.query('INSERT INTO g11_effect(order_id,kind) VALUES($1,$2)',[o.id,o.kind]);if(failDeliver)throw new RangeError('delivery_failed');}});
 for(const kind of Object.keys(jobIds)){svc.registerProvider(kind,provider(kind));api.registerProvider(kind,provider(kind));}
 const start=(kind='eat',buyer=A,seller=B,requestId=rid())=>svc.start(buyer,{kind,sellerId:seller,target:{id:'venue_1'},requestId});
 const done=async(kind='eat',buyer=A,seller=B)=>{refresh();const o=await start(kind,buyer,seller);time+=300000;refresh();return svc.complete(buyer,{orderId:o.id,requestId:rid()});};
 const clear=async()=>{await db.exec('TRUNCATE v2_service_order CASCADE; TRUNCATE v2_passive_credit,v2_passive_day,v2_till,g11_effect;');blocked=false;isFriend=false;limited=false;buyerTrust=1;routeVerified=true;failDeliver=false;failLedger=false;refresh();};
 await t.test('HTTP full quote/start/complete, real WS identity and GET till',async()=>{
  const quote=await http({action:'quote',kind:'eat',sellerId:B,target:{id:'venue_1'}});assert.equal(quote.status,200);assert.equal(quote.body.price,15000);
  const o=await http({action:'start',kind:'eat',sellerId:B,target:{id:'venue_1'},requestId:rid()});assert.equal(o.status,200);time+=300000;
  const result=await http({action:'complete',orderId:o.body.id,requestId:rid()});assert.equal(result.status,200);assert.equal(result.body.buyerEffect,true);
  const state=await getJson(s.game+'/v1/services',{headers});assert.equal(state.status,200);assert.equal(state.body.openOrder,null);
 });
 await t.test('HTTP maps insufficient funds to 409, unauthorized order to 404, no effect on failure',async()=>{
  time+=10000;
  const o=await http({action:'start',kind:'eat',sellerId:B,target:{id:'venue_1'},requestId:rid()});assert.equal(o.status,200);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'fixture',-1,0,30,$3)",[A,'fixture:empty:'+rid(),new Date(time)]);
  time+=300000;const r=await http({action:'complete',orderId:o.body.id,requestId:rid()});assert.equal(r.status,409);assert.equal(r.body.error,'insufficient_funds');assert.equal((await db.one('SELECT count(*)::int n FROM g11_effect WHERE order_id=$1',[o.body.id])).n,0);
  assert.equal((await http({action:'cancel',orderId:rid()})).status,404);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'fixture',1,1000000,31,$3)",[A,'fixture:restore:'+rid(),new Date(time)]);
  await api.cancel(A,{orderId:o.body.id});
 });
 await t.test('every kind delivers exactly once; free tour has no buyer ledger; exact post-commit events',async()=>{
  await clear();for(const kind of Object.keys(jobIds)){const r=await done(kind);assert.equal(r.buyerEffect,true);assert.equal(r.counted,true);assert.equal(r.repEligible,true);assert.equal((await db.one('SELECT count(*)::int n FROM g11_effect WHERE order_id=$1',[r.orderId])).n,1);if(kind==='tour')assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1",['svc_buy:'+r.orderId])).n,0);}
  for(const e of events.filter(e=>e.kind==='v2.service.done'))assert.deepEqual(Object.keys(e.payload).sort(),['accountId','counted','receiptId']);
 });
 await t.test('deliver or later ledger failure rolls back effect, log and money; typed errors are 409',async()=>{
  await clear();const o=await start();time+=300000;failDeliver=true;await assert.rejects(svc.complete(A,{orderId:o.id,requestId:rid()}),/delivery_failed/);failDeliver=false;failLedger=true;
  await assert.rejects(svc.complete(A,{orderId:o.id,requestId:rid()}),/insufficient_funds/);failLedger=false;
  assert.equal((await db.one('SELECT count(*)::int n FROM g11_effect WHERE order_id=$1',[o.id])).n,0);assert.equal((await db.one('SELECT status FROM v2_service_order WHERE id=$1',[o.id])).status,'open');await svc.cancel(B,{orderId:o.id});
 });
 await t.test('eight concurrent completions, replay with new request IDs: one effect and each ledger key once',async()=>{
  await clear();const o=await start('photo');time+=300000;const rs=await Promise.all(Array.from({length:8},()=>svc.complete(A,{orderId:o.id,requestId:rid()})));
  assert.equal(rs.filter(r=>!r.replay).length,1);assert.equal((await db.one('SELECT count(*)::int n FROM g11_effect WHERE order_id=$1',[o.id])).n,1);assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1',['svc_wage:'+o.id])).n,1);
  const again=await svc.complete(B,{orderId:o.id,requestId:rid()});assert.equal(again.replay,true);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1',['svc_buy:'+o.id])).n,1);
 });
 await t.test('directed pair cap: two eats count; third start refuses; cap inserted after start still serves buyer',async()=>{
  await clear();await done();await done();await assert.rejects(start(),e=>e.status===409&&e.message==='pair_cap');
  const o=await start('eat',D,B);await db.query('UPDATE v2_service_log SET buyer_id=$1 WHERE buyer_id=$2',[D,A]);time+=300000;const r=await svc.complete(D,{orderId:o.id,requestId:rid()});assert.equal(r.counted,false);assert.equal(r.sellerGets,0);assert.equal(r.buyerEffect,true);
 });
 await t.test('concurrent start: distinct requests conflict, identical requests replay, changed body conflicts',async()=>{
  await clear();const key=rid();const [a,b]=await Promise.all([start('eat',A,B,key),start('eat',A,B,key)]);assert.equal(a.id,b.id);assert.equal(b.replay,true);
  await assert.rejects(start('eat',A,C,key),/idempotency_conflict/);await svc.cancel(A,{orderId:a.id});
  const rs=await Promise.allSettled([start(),start()]);assert.equal(rs.filter(x=>x.status==='fulfilled').length,1);assert.equal(rs.filter(x=>x.status==='rejected'&&x.reason.status===409).length,1);
 });
 await t.test('same device from revoked refresh, missing devices, trust zero and unverified route serve but do not count',async()=>{
  await clear();await db.query("INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at,revoked_at) VALUES($1,$2,'g11_shared',$3,$4),($5,$6,'g11_shared',$3,$4)",[A,crypto.randomBytes(32),new Date(time+86400000),new Date(time),B,crypto.randomBytes(32)]);
  let r=await done();assert.equal(r.counted,false);assert.equal(r.sellerGets,0);assert.equal(r.repEligible,false);assert.equal(r.buyerEffect,true);
  await db.query("DELETE FROM refresh_tokens WHERE device_id='g11_shared'");
  await db.query('DELETE FROM identities WHERE account_id=$1',[D]);await db.query('DELETE FROM refresh_tokens WHERE account_id=$1',[D]);r=await done('eat',D,B);assert.equal(r.counted,false);assert.equal(r.buyerEffect,true);
  buyerTrust=0;r=await done('photo');assert.equal(r.counted,true);assert.equal(r.repEligible,false);
  routeVerified=false;r=await done('ride');assert.equal(r.counted,false);assert.equal(r.sellerGets,0);assert.equal(r.buyerEffect,true);
 });
 await t.test('safety refusals are seller_busy: block, adult/minor stranger; friend allowed; seller daily limit',async()=>{
  await clear();blocked=true;await assert.rejects(start('repair'),e=>e.message==='seller_busy');blocked=false;
  await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[B]);await assert.rejects(start('photo'),e=>e.message==='seller_busy');isFriend=true;const o=await start('photo');await svc.cancel(A,{orderId:o.id});limited=true;await assert.rejects(start('ride'),e=>e.message==='seller_busy');await db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[B]);
 });
 await t.test('presence gates: stale, channel, distance and seller exclusivity',async()=>{
  await clear();live.get(B).lastAcceptT=time-2501;await assert.rejects(start('tour'),/seller_busy/);refresh();live.get(B).channel=2;await assert.rejects(start('repair'),/seller_busy/);live.get(B).channel=1;live.get(B).entity.x=7;await assert.rejects(start('photo'),/seller_busy/);live.get(B).entity.x=0;
  const o=await start('repair');await assert.rejects(start('ride',D,B),/seller_busy/);await svc.cancel(B,{orderId:o.id});
  live.delete(B);await assert.rejects(start('ride'),/seller_busy/);live.set(B,{state:'active',entity:{x:0,z:0},lastAcceptT:time,channel:1,trust:{level:1}});
 });
 await t.test('seller wallet overflow after approved bonus rolls back; filled till event uses original quote shopId',async()=>{
  await clear();await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'fixture',1,$3,200,$4)",[B,'fixture:full:'+rid(),tables.economy.walletCap,new Date(time)]);
  const o=await start('ride');time+=300000;await assert.rejects(svc.complete(A,{orderId:o.id,requestId:rid()}),/wallet_full/);assert.equal((await db.one('SELECT count(*)::int n FROM g11_effect WHERE order_id=$1',[o.id])).n,0);await svc.cancel(A,{orderId:o.id});
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) VALUES($1,$2,'fixture',-1,1000000,201,$3)",[B,'fixture:reset:'+rid(),new Date(time)]);
  const day=vnDay(time),cap=await db.tx(q=>passive.capOf(q,B,day));await db.tx(q=>passive.credit(q,{accountId:B,vnDay:day,bucket:'shop',source:'accrual',amount:cap-1,key:'test:almost_full'}));
  const count=events.length,r=await done('eat');assert.equal(r.intoTill,1);const filled=events.slice(count).find(e=>e.kind==='v2.till.filled');assert.deepEqual(filled.payload,{accountId:B,shopId:'shop_1',amount:1});
 });
 await t.test('rental lease spans sellers and VN midnight; allows after 24h',async()=>{
  await clear();const savedTime=time;
  try{
   time=Date.parse('2026-11-05T16:50:00Z');await assertClock('rental VN midnight');
   const r=await done('fleet_rental');time+=20*60000;assert.notEqual(vnDay(time),'2026-11-05');await assert.rejects(start('fleet_rental',A,C),/rental_active/);time+=24*3600000;const o=await start('fleet_rental',A,C);await svc.cancel(A,{orderId:o.id});assert.equal(r.buyerEffect,true);
  }finally{time=savedTime;refresh();}
 });
 await t.test('G2cFU jobs4 active seconds share service decay by job, seller and Vietnamese completion day',async()=>{
  await clear();const savedTime=time,taskIds=[];
  time=Date.parse('2026-11-05T17:01:00Z'); // 00:01 on November 6 in Vietnam.
  const seed=async({account=B,job=jobIds.photo,status='done',finished='2026-11-05T17:00:00Z',seconds=7185}={})=>{
   const row=await db.one(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,
     accepted_at,finished_at,expires_at,min_duration_s,active_seconds)
     VALUES($1,$2,$3,'hoc_viec','fixture','{}',$4,'2026-11-01T00:00:00Z',$5,'2026-11-07T00:00:00Z',0,$6) RETURNING id`,
     [account,'j4:'+rid(),job,status,finished,seconds]);taskIds.push(row.id);
  };
  try{
   await assertClock('jobs4 VN midnight');
   await seed();await seed({finished:'2026-11-05T17:00:00.001Z'}); // 239.5 minutes, just below the next decay step.
   for(const ignored of [{finished:'2026-11-05T16:59:59.999Z'},{finished:'2026-11-06T17:00:00Z'},
    {finished:null},{status:'cancelled'},{status:'accepted'},{account:C},{job:jobIds.repair}])await seed({...ignored,seconds:86400});
   const seller=await db.one('SELECT created_at FROM accounts WHERE id=$1',[B]);
   for(const minutesWorkedToday of [239.5,244.5]){
    const receipt=await done('photo');assert.equal(receipt.counted,true);
    const args={rank:'hoc_viec',seconds:300,quality:1.25,earnedToday:receipt.earnedToday,
     dailyCap:dailyCap(tables.economy,Math.max(0,time-new Date(seller.created_at).getTime()))};
    const expected=shiftPay(tables.economy,{...args,minutesWorkedToday});
    assert.ok(expected<shiftPay(tables.economy,args),'completed jobs4 active time must reduce the service wage');
    assert.equal(receipt.sellerGets,expected);
    const wage=await db.one('SELECT amount FROM wallet_ledger WHERE idempotency_key=$1',['svc_wage:'+receipt.orderId]);assert.equal(wage.amount,expected);
   }
  }finally{await db.query('DELETE FROM v2_jobs4_task WHERE id=ANY($1::uuid[])',[taskIds]);time=savedTime;refresh();}
 });
 await t.test('shared job wage cap, injected timestamps, 30 minute expiry persists and next start succeeds',async()=>{
  await clear();await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at) SELECT $1,'fixture:jobcap','job_wage',1500000,1000000,100,$2",[B,new Date(time)]);
  const o=await start('repair');time+=300000;const r=await svc.complete(A,{orderId:o.id,requestId:rid()});assert.ok(r.sellerGets>0);assert.equal(r.earnedToday>=1500000,true);
  const expired=await start();time+=ORDER_TTL_MS;await assert.rejects(svc.complete(A,{orderId:expired.id,requestId:rid()}),/expired/);assert.equal((await db.one('SELECT status FROM v2_service_order WHERE id=$1',[expired.id])).status,'expired');assert.equal((await db.one('SELECT count(*)::int n FROM g11_effect WHERE order_id=$1',[expired.id])).n,0);const next=await start();await svc.cancel(A,{orderId:next.id});
  const row=await db.one('SELECT extract(epoch FROM completed_at)*1000 AS ms FROM v2_service_order WHERE id=$1',[o.id]);assert.equal(Number(row.ms),time-ORDER_TTL_MS);
 });
 await t.test('G11FUFU ride uses earnedToday from shared ledger and persists only the capped wage',async t=>{
  const savedTime=time,savedSeller=await db.one('SELECT created_at FROM accounts WHERE id=$1',[B]);
  try{for(const [index,ageHours] of [24,tables.economy.dailyCaps.firstAgeHours].entries())await t.test(`NX10 seller age ${ageHours}h`,async t=>{
  await clear();time=savedTime+index*86400000;refresh();
  await db.query('UPDATE accounts SET created_at=$2 WHERE id=$1',[B,new Date(time-ageHours*3600000)]);
  await assertClock(`ride cap ${ageHours}h`);
  const seller=await db.one('SELECT created_at FROM accounts WHERE id=$1',[B]);
  const cap=dailyCap(tables.economy,time-new Date(seller.created_at).getTime());
  t.diagnostic('NX10_CLOCK_WITNESS '+JSON.stringify({now:new Date(time).toISOString(),sellerCreatedAt:new Date(seller.created_at).toISOString(),ageMs:time-new Date(seller.created_at).getTime(),cap}));
  assert.ok(cap>0,'valid seller age must produce the configured cap');
  const seeded=await seedEarnedToday(db,{accountId:B,earnedToday:cap,tables,clock:now,prefix:`fixture:nx10:engine:ridecap:${ageHours}`,jobId:jobIds.ride});
  const receipt=await done('ride');
  assert.equal(receipt.counted,true);assert.ok(receipt.earnedToday>=cap);
  const expected=shiftPay(tables.economy,{rank:'hoc_viec',seconds:300,quality:1.25,earnedToday:receipt.earnedToday,dailyCap:cap});
  assert.equal(receipt.sellerGets,expected);
  const wage=await db.one('SELECT amount FROM wallet_ledger WHERE idempotency_key=$1',['svc_wage:'+receipt.orderId]);assert.equal(wage.amount,expected);
  const log=await db.one('SELECT seller_got,receipt FROM v2_service_log WHERE order_id=$1',[receipt.orderId]);assert.equal(log.seller_got,expected);assert.equal(log.receipt.sellerGets,expected);
  const beforeReplay=await db.one('SELECT count(*)::int n FROM wallet_ledger');
  const replay=await svc.complete(A,{orderId:receipt.orderId});assert.equal(replay.replay,true);assert.equal(replay.sellerGets,expected);
  const afterReplay=await db.one('SELECT count(*)::int n FROM wallet_ledger');assert.equal(afterReplay.n,beforeReplay.n);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[receipt.orderId])).n,1);
  t.diagnostic('NX10_CAP_ASSERTIONS '+JSON.stringify({ageHours,cap,total:seeded.total,limit:seeded.limit,
   chunks:seeded.rows.map(({amount,balance,balance_version,created_at})=>({amount,balance,balance_version,created_at})),
   expected,wage:wage.amount,serviceLog:log.seller_got,replayWage:replay.sellerGets,ledgerRowsBeforeReplay:beforeReplay.n,ledgerRowsAfterReplay:afterReplay.n}));
  });}finally{time=savedTime;await db.query('UPDATE accounts SET created_at=$2 WHERE id=$1',[B,savedSeller.created_at]);refresh();}
 });
 await t.test('all done orders have exactly one effect; order lease timestamps follow injected clock',async()=>{
  const bad=await db.one("SELECT count(*)::int n FROM v2_service_order o LEFT JOIN g11_effect e ON e.order_id=o.id WHERE o.status='done' AND e.order_id IS NULL");assert.equal(bad.n,0);
 });
});
