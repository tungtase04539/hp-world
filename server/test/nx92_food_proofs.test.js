import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as registry} from '../src/app.js';
import {createServices,ORDER_TTL_MS} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {createNeeds} from '../src/game/needs.js';
import {createSo} from '../src/game/so.js';
import {ledger} from '../src/game/quest3_store.js';
import {createShop4,loadShop4Tables} from '../src/game/shop4.js';
import {createI1EatProvider,createI1FoodPorts} from '../src/game/v2/integration/providers.js';
import {FEATURES} from '../src/main.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {setup,solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {content} from '../../tests/v2/fixtures/g12_content.mjs';
import {basePrice} from '../../js/shared/v2/shop_sim.js';
import {gameTime,gameHourFloat,V2_CLOCK_EPOCH_MS,GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {npcStateAt} from '../../js/shared/v2/npc_schedule.js';
import {advanceRecipeLearning,canSellFood} from '../../js/shared/v2/jobs/food/recipes.js';
import {createSoloFoodProofs} from '../../js/v2/solo/food_proofs.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloNeeds} from '../../js/v2/solo/needs.js';
import {register as v2Registry} from '../src/game/v2/registry.js';
import {i1Server} from '../src/game/v2/integration/server.js';
import fs from 'node:fs';

// Inline nxw.parity.v1 contracts: no attachment is needed after merge.
const CASES=Object.freeze({proofKeys:['atMs','npcId','verified'],radius:4,receiptAge:[0,ORDER_TTL_MS],
 effectCount:1,paymentCount:1,rollbackChanges:0,soloTastePresence:true,onlineTastePresence:false});
const atHour=hour=>Math.round(V2_CLOCK_EPOCH_MS+(10+hour/24)*GAME_DAY_S*1000);
const success=value=>{assert.equal(value?.ok,true,JSON.stringify(value));return value;};

async function fixture(t,{discovery=false,foodId='banh_mi_que',shopType='banh_mi'}={}){
 let at=atHour(16),app,db,game,failDelivery=false;
 const now=()=>at,events=[];
 if(discovery){
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},
   features:[['nx92_clock',{register(host){host.nowMs=now;}}],...FEATURES]});
  app=run.app;db=app.db;game=run.game;t.after(()=>app.stop('nx92-test'));
  // A trusted eligibility fixture; food proof production and every economic
  // method still come from normal shipped directory discovery.
  app.replace('quest3Authority',{context:()=>({canPlay:true,dailyLimitReached:false})});
  const safety={blocked:()=>false};
  if(app.has('social'))app.replace('social',{...app.get('social'),...safety});else app.provide('social',safety);
 }else{
  db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);t.after(()=>db.close());
  const tables={...loadShop4Tables(),...setup().tables,needs:setupNeeds()},passive=createPassive({tables,now});
  app={...registry(),db,nowMs:now};
  app.provide('so',createSo({db,now,bus:{emit:(...e)=>events.push(e)}}));
  app.provide('needs',createNeeds({db,tables,now}));app.provide('v2passive',passive);
  app.provide('v2services',createServices({db,tables,now,ledger,social:{blocked:()=>false},trust:{level:()=>1},
   authority:{context:()=>({canPlay:true})},bus:{emit:(...e)=>events.push(e)},
   passive:{...passive,async applySettled(...args){const result=await passive.applySettled(...args);if(failDelivery)throw Error('nx92_delivery_rollback');return result;}}}));
 }
 const sessions=new Map();
 if(app.has('sessions'))app.replace('sessions',{byAccount:sessions});else app.provide('sessions',{byAccount:sessions});
 if(!app.has('worldclock'))app.provide('worldclock',{weather:()=>({intensity:0})});
 async function account(){
  const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-96*3600000)])).id;
  await db.tx(q=>ledger(q,id,'nx92:seed:'+id,'fixture',1000000));
  await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'nx92:'+id]);return id;
 }
 const buyer=await account(),seller=await account(),food=createI1FoodPorts(app),dish=food.catalog.byFood[foodId];
 if(!app.has('shop4Learning'))app.provide('shop4Learning',food);
 if(!discovery)app.get('v2services').registerProvider('eat',createI1EatProvider({app,food}));
 // Only the seller starts learned. Buyer stamps in the path test come from
 // the unchanged G4 authority; no successful eat receipt is fabricated.
 for(const [kind,stamp]of [['find','tim'],['taste','nem'],['cook','hoc']])await app.get('so').confirm(seller,dish.soId,{kind,stamp});
 await db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)",[seller]);
 const legacy=food.tables.jobs.rows.find(j=>j.id===dish.jobId).legacyId;
 if(legacy&&legacy!=='quancoc')await db.query('INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,$2,7,0)',[seller,legacy]);
 const tables=loadShop4Tables(),lot='lot.k3.nx92';tables.shops.lots=[{id:lot,kind:'stall',zone:tables.shops.queue.stallZone}];
 const shop=createShop4({db,tables,now,passive:discovery?undefined:app.get('v2passive'),adapter:food.counter,soState:food.read,
  position:async()=>({at:now(),room:'shop4:'+lot}),bus:{emit:(...e)=>events.push(e)}});
 const command=(kind,args={})=>shop.command(seller,{kind,requestId:randomUUID(),...args});
 await command('claim',{lotId:lot,hold:'rent'});await command('menu',{lotId:lot,shopType,price:basePrice(tables,shopType)});await command('open',{lotId:lot});
 const shift=await command('counter_start',{lotId:lot}),svc=app.get('v2services');
 const target={food_id:shift.task.orders[0].foodId,lot_id:lot,order_id:shift.task.orders[0].id,shift_id:shift.shiftId,seam:'g8u1'};
 const start=()=>svc.start(buyer,{kind:'eat',sellerId:seller,target,requestId:randomUUID()});
 const accept=(id=buyer,position={x:0,z:0})=>{
  const session={id:randomUUID(),accountId:id,state:'active',conn:{closed:false},v:{pending:false},lastAcceptT:at,connectedAt:at,
   entity:{...position,y:0,spd:0,mode:0},ageBand:'18+',lastActiveMs:at};sessions.set(id,session);return session;
 };
 const setNow=value=>{at=value;for(const s of sessions.values()){s.lastAcceptT=at;s.lastActiveMs=at;}};
 async function submit(){
  const end=Number((await db.one('SELECT started_at FROM v2_shop4_shifts WHERE shift_id=$1',[shift.shiftId])).started_at)+shift.task.durationS*1000;
  while(at<end){setNow(Math.min(end,at+30000));await command('counter_heartbeat',{shiftId:shift.shiftId});}
  return command('counter_submit',{shiftId:shift.shiftId,events:solution(shift.task)});
 }
 await app.get('needs').state(buyer);await db.query('UPDATE v2_needs SET hunger=10 WHERE account_id=$1',[buyer]);
 return {app,db,game,buyer,seller,food,dish,svc,shop,shift,target,events,sessions,now,setNow,accept,account,start,submit,
  failDelivery:value=>failDelivery=value,advance:ms=>setNow(at+ms),npcContent:content()};
}

test('NX92 discovery: a real NXWa opt-in eat confirms taste once through the existing G4 authority',{timeout:120000},async t=>{
 const f=await fixture(t,{discovery:true});
 await f.app.get('so').confirm(f.buyer,f.dish.soId,{kind:'find',stamp:'tim'});
 const order=await f.start();assert.equal(order.target.seam,'g8u1');await f.submit();
 const meal=await f.svc.complete(f.buyer,{orderId:order.id});
 const stored=await f.db.one('SELECT status,completed_at FROM v2_service_order WHERE id=$1',[order.id]);
 const consumed=await f.db.one('SELECT intent,result FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[f.buyer,'i1:eat:'+order.id]);
 assert.equal(stored.status,'done');assert.equal(consumed.intent.id,f.dish.id);assert.equal(consumed.intent.action,'consume');assert.ok(consumed.result.bungNo>10);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[order.id])).n,CASES.paymentCount);
 f.accept();
 const input={requestId:'nx92-real-taste',foodId:f.dish.id,stage:'taste',evidenceId:order.id};
 const result=await f.food.authority.confirm(f.buyer,input);
 t.diagnostic('NX92_DISCOVERY_TRACE '+JSON.stringify({orderId:order.id,meal,consumed,provider:f.app.has('foodProofs'),verdict:result}));
 // On admitted BASE the preceding real delivery succeeds, then this is
 // food_proof_unavailable. The final assertion must turn green, never skip.
 success(result);assert.equal(f.app.has('foodProofs'),true);assert.equal(result.replayed,false);
 assert.equal((await f.food.authority.confirm(f.buyer,input)).replayed,true);
 const state=await f.db.tx(q=>f.food.read(q,f.buyer));assert.ok(Number.isSafeInteger(state.entries[f.dish.soId].stamps.nem));
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[f.buyer,'i1:eat:'+order.id])).n,CASES.effectCount);
 // The existing public endpoints cannot turn submitted proof bodies into
 // authority. This uses a local fake authentication input, never a host token.
 f.app.replace('auth',{verifyAccess:async input=>input==='nx92-test'?{sub:f.buyer}:null});
 for(const body of [{action:'confirm',entryId:f.dish.soId,proof:{kind:'taste',stamp:'nem',verified:true}},
  {action:'food_confirm',foodId:f.dish.id,stage:'taste',evidenceId:order.id,npcId:f.dish.seller,atMs:f.now(),quality:1.25}]){
  const response=await fetch(f.game+'/v1/so',{method:'POST',headers:{authorization:'Bearer nx92-test','content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal(response.status,400,await response.text());
 }
});

async function install(f,ports){
 if(ports){
  const {createFoodProofs}=await import('../src/game/v2/food_proofs.js');
  const provider=createFoodProofs({app:f.app,...ports});
  if(f.app.has('foodProofs'))f.app.replace('foodProofs',provider);else f.app.provide('foodProofs',provider);
 }else{
  const {register}=await import('../src/game/v2/features/food_proofs.js');await register(f.app,{enabled:true});
 }
 return f.app.get('foodProofs');
}
function stateAt(f,npcId,at=f.now(),wet=false){
 const c=f.npcContent,record=c.records.find(r=>r.id==='npc.'+npcId);
 return npcStateAt(record,c.anchors,c.paths,{...gameTime(at),hourFloat:gameHourFloat(at)},{raining:wet});
}
function place(f,npcId=f.dish.seller??f.dish.teacher,{hour=16,wet=false,distance=0}={}){
 f.setNow(atHour(hour));const state=stateAt(f,npcId,f.now(),wet);
 assert.notEqual(state.ok,false,JSON.stringify(state));f.accept(f.buyer,{x:state.x+distance,z:state.z});return state;
}
const readProof=(f,proofs,stage,evidenceId,foodId=f.dish.id,account=f.buyer)=>
 f.db.tx(q=>proofs[stage]({q},account,{foodId,evidenceId}));
const confirm=(f,stage,evidenceId,requestId=randomUUID(),foodId=f.dish.id)=>
 f.food.authority.confirm(f.buyer,{requestId,foodId,stage,evidenceId});
async function eat(f){const order=await f.start();await f.submit();const receipt=await f.svc.complete(f.buyer,{orderId:order.id});return {order,receipt};}
async function protectedState(f){
 const result={};
 for(const table of ['v2_so_entry','v2_so_receipt','wallet_ledger','v2_service_order','v2_service_log','v2_needs','v2_needs_receipts','v2_passive_day','v2_passive_credit','v2_till'])
  result[table]=(await f.db.query(`SELECT * FROM ${table} ORDER BY to_jsonb(${table})::text`)).rows;
 return JSON.stringify(result);
}
function soloFixture(f,{position,raining=()=>false}={}){
 const data=new Map(),store=createLocalSoloStore({storage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}});
 const catalog=f.food?.catalog??f.catalog;
 const proofs=createSoloFoodProofs({store,catalog,npcs:f.npcContent.records,anchors:f.npcContent.anchors,paths:f.npcContent.paths,
  now:f.now,position:position??(()=>{const e=f.sessions.get(f.buyer).entity;return {x:e.x,z:e.z};}),raining});
 const needs=createSoloNeeds({store,tables:{...(f.food?.tables??f.tables),needs:setupNeeds()},now:f.now});
 return {store,proofs,needs};
}

test('NX92 full find, real eat, taste and scored lesson use G4/G16 once and add no learning money',async t=>{
 const f=await fixture(t),proofs=await install(f);place(f);const twin=soloFixture(f);let twinState={entries:{}};
 const twinFind=success(twin.proofs.captureFind({requestId:'twin-find',foodId:f.dish.id}));
 twinState=success(advanceRecipeLearning(f.food.catalog,twinState,{foodId:f.dish.id,stage:'find',
  ...twin.proofs.find(twin.store,'solo',{foodId:f.dish.id,evidenceId:twinFind.evidenceId})})).state;
 success(await confirm(f,'find','nx92-find'));
 const {order,receipt}=await eat(f),seller=stateAt(f,f.dish.seller??f.dish.teacher);f.accept(f.buyer,{x:seller.x,z:seller.z});
 const proof=await readProof(f,proofs,'taste',order.id);
 assert.deepEqual(Object.keys(proof).sort(),CASES.proofKeys);assert.equal(proof.npcId,f.dish.seller??f.dish.teacher);
 assert.notEqual(proof.npcId,f.seller,'player seller UUID is never an NPC proof');
 twin.needs.consume({kind:'food',id:f.dish.id,key:'nx92-twin-meal'});
 const twinTaste=success(twin.proofs.captureTaste({requestId:'twin-taste',foodId:f.dish.id,consumptionId:'nx92-twin-meal'}));
 const twinProof=twin.proofs.taste(twin.store,'solo',{foodId:f.dish.id,evidenceId:twinTaste.evidenceId});assert.deepEqual(twinProof,proof);
 twinState=success(advanceRecipeLearning(f.food.catalog,twinState,{foodId:f.dish.id,stage:'taste',...twinProof})).state;
 success(await confirm(f,'taste',order.id,'nx92-taste'));
 const beforeMoney=(await f.db.query('SELECT * FROM wallet_ledger ORDER BY id')).rows;
 const teacher=stateAt(f,f.dish.teacher);f.accept(f.buyer,{x:teacher.x,z:teacher.z});
 const lesson=success(await f.food.authority.startLesson(f.buyer,{requestId:'nx92-lesson-start',foodId:f.dish.id}));
 f.advance(lesson.task.durationS*1000);
 const input={requestId:'nx92-lesson-finish',lessonId:lesson.lessonId,events:solution(lesson.task)};
 const finished=success(await f.food.authority.finishLesson(f.buyer,input));
 const persisted=await f.db.tx(q=>f.food.read(q,f.buyer));assert.equal(canSellFood(f.food.catalog,persisted,f.dish.id),true);
 assert.equal(twin.proofs.teacherNear(twin.store,'solo',f.dish.teacher),true);
 twinState=success(advanceRecipeLearning(f.food.catalog,twinState,{foodId:f.dish.id,stage:'learn',npcId:f.dish.teacher,atMs:f.now(),verified:true})).state;
 assert.deepEqual(persisted.entries[f.dish.soId].stamps,twinState.entries[f.dish.soId].stamps);
 assert.equal(canSellFood(f.food.catalog,twinState,f.dish.id),true);
 const committed=await protectedState(f),emits=JSON.stringify(f.events);
 assert.equal((await f.food.authority.finishLesson(f.buyer,input)).replayed,true);
 assert.equal((await confirm(f,'taste',order.id,'nx92-taste')).replayed,true);
 assert.equal(await protectedState(f),committed);assert.equal(JSON.stringify(f.events),emits);
 assert.deepEqual((await f.db.query('SELECT * FROM wallet_ledger ORDER BY id')).rows,beforeMoney);
 assert.deepEqual(f.events.filter(([kind,p])=>kind==='v2.so.confirmed'&&p.accountId===f.buyer).map(([,p])=>p.entryId),[f.dish.soId,f.dish.soId,f.dish.soId]);
 assert.equal(f.events.filter(([kind])=>kind==='v2.service.done').length,2);
 t.diagnostic('NX92_PATH_TRACE '+JSON.stringify({receipt,proof,stamps:persisted.entries[f.dish.soId].stamps,lessonId:finished.lessonId,
  buyerLedger:(await f.db.query("SELECT source,amount FROM wallet_ledger WHERE idempotency_key=$1",['svc_buy:'+order.id])).rows,
  sellerTill:(await f.db.query('SELECT bucket,amount FROM v2_till WHERE account_id=$1',[f.seller])).rows,learningMoneyChanges:0}));
});

async function presenceFixture(ports={}){
 const {catalog,tables}=setup(),npcContent=content(),buyer=randomUUID(),sessions=new Map();let at=atHour(16);
 const app={...registry(),nowMs:()=>at};
 app.provide('sessions',{byAccount:sessions});app.provide('worldclock',{weather:()=>({intensity:0})});app.provide('shop4Learning',{catalog});
 const f={app,buyer,sessions,npcContent,catalog,tables,dish:catalog.byFood.banh_mi_que,now:()=>at,setNow:value=>{at=value;},
  accept(id=buyer,p={x:0,z:0}){const s={id:1,accountId:id,state:'active',conn:{closed:false},v:{pending:false},connectedAt:at,lastAcceptT:at,entity:{...p}};sessions.set(id,s);return s;}};
 f.proofs=await install(f,{npcs:npcContent.records,anchors:npcContent.anchors,paths:npcContent.paths,...ports});
 f.tx={q:{one(){assert.fail('presence must not query a database');},query(){assert.fail('presence must not query a database');}}};return f;
}
const finding=f=>f.proofs.find(f.tx,f.buyer,{foodId:f.dish.id,evidenceId:'nx92-find'});

test('NX92 find and teacher use real NPC80 serving hours, dry/wet anchors, exact 4m and outside',async()=>{
 const f=await presenceFixture();
 // These are shared fixture inputs for the online and solo proof producers.
 const common=[{hour:16,wet:false,distance:0,valid:true},{hour:16,wet:false,distance:4,valid:true},
  {hour:16,wet:false,distance:4.000001,valid:false},{hour:10,wet:false,distance:0,valid:false},
  {hour:14.5,wet:false,distance:0,valid:false},{hour:16,wet:true,distance:0,valid:true},
  {hour:23.5,wet:false,distance:0,valid:false},{hour:3,wet:false,distance:0,valid:false}];
 for(const c of common){
  const state=place(f,undefined,c);f.app.replace('worldclock',{weather:()=>({intensity:c.wet?1:0})});
  const proof=await finding(f);assert.equal(proof!==null,c.valid,JSON.stringify(c));
  assert.equal(await f.proofs.teacherNear(f.tx,f.buyer,f.dish.teacher),c.valid,JSON.stringify(c));
  const {store,proofs:solo}=soloFixture(f,{position:()=>({x:state.x+c.distance,z:state.z}),raining:()=>c.wet});
  const captured=solo.captureFind({requestId:'nx92-twin',foodId:f.dish.id});assert.equal(captured.ok,c.valid,JSON.stringify(c));
  assert.equal(solo.teacherNear(store,'solo',f.dish.teacher),c.valid);
  if(c.valid){
   const twin=solo.find(store,'solo',{foodId:f.dish.id,evidenceId:captured.evidenceId});assert.deepEqual(twin,proof);
   const input={foodId:f.dish.id,stage:'find',...proof};
   assert.deepEqual(advanceRecipeLearning(f.catalog,{entries:{}},input),advanceRecipeLearning(f.catalog,{entries:{}},{...input,...twin}));
  }
 }
});

test('NX92 real dish aliases and null-seller teacher fallback never accept invented NPC aliases',async()=>{
 const f=await presenceFixture();f.dish=f.catalog.byFood.banh_ran;assert.equal(f.dish.seller,null);place(f,undefined,{hour:10});
 const canonical=await finding(f),alias=await f.proofs.find(f.tx,f.buyer,{foodId:'dish_slot_26',evidenceId:'alias-find'});
 assert.deepEqual(alias,canonical);assert.equal(canonical.npcId,f.dish.teacher);
 for(const npc of [f.buyer,'npc.'+f.dish.teacher,'n00_fake','n01_bac_hai'])assert.equal(await f.proofs.teacherNear(f.tx,f.buyer,npc),false);
 for(const foodId of ['Bánh rán','dish_slot_999','__proto__','constructor'])assert.equal(await f.proofs.find(f.tx,f.buyer,{foodId,evidenceId:'unknown'}),null);
});

test('NX92 the native fractional server clock yields an integer G4 proof timestamp',async()=>{
 const f=await presenceFixture();place(f);f.app.nowMs=()=>f.now()+.75;
 const proof=await finding(f);assert.notEqual(proof,null);assert.equal(proof.atMs,f.now());
 f.sessions.get(f.buyer).lastAcceptT=f.now()+.5;
 assert.notEqual(await finding(f),null,'accepted fractional time precedes the native clock');
 assert.equal(await f.proofs.teacherNear(f.tx,f.buyer,f.dish.teacher),true);
});

test('NX92 find and teacher fail closed on stale, pending, disconnected, foreign and incomplete accepted sessions',async()=>{
 const f=await presenceFixture();
 const changes=[s=>s.lastAcceptT-=2501,s=>s.lastAcceptT++,s=>s.conn=null,s=>s.conn.closed=true,s=>s.state='limbo',
  s=>s.v.pending=true,s=>s.v=null,s=>s.entity.x=NaN,s=>s.accountId=randomUUID(),s=>s.connectedAt++,s=>delete s.id];
 for(const change of changes){place(f);change(f.sessions.get(f.buyer));assert.equal(await finding(f),null);assert.equal(await f.proofs.teacherNear(f.tx,f.buyer,f.dish.teacher),false);}
 place(f);f.sessions.get(f.buyer).lastAcceptT-=2500;f.sessions.get(f.buyer).connectedAt-=2500;assert.notEqual(await finding(f),null);
 f.sessions.clear();assert.equal(await finding(f),null);assert.equal(await f.proofs.teacherNear(f.tx,f.buyer,f.dish.teacher),false);
});

test('NX92 missing weather, schedule, routes, anchors, sessions and transaction data fail closed',async()=>{
 const f=await presenceFixture();place(f);
 for(const weather of [null,{}, {intensity:NaN},{intensity:-1},{intensity:2}]){
  f.app.replace('worldclock',{weather:()=>weather});assert.equal(await finding(f),null);assert.equal(await f.proofs.teacherNear(f.tx,f.buyer,f.dish.teacher),false);
 }
 for(const ports of [{npcs:[]},{anchors:{}},{paths:{}},{raining:()=>undefined},{raining:()=>{throw Error('unknown_weather');}}, {now:()=>NaN}]){
  const p=await install(f,{npcs:f.npcContent.records,anchors:f.npcContent.anchors,paths:f.npcContent.paths,...ports});
  assert.equal(await p.find(f.tx,f.buyer,{foodId:f.dish.id,evidenceId:'closed'}),null);assert.equal(await p.teacherNear(f.tx,f.buyer,f.dish.teacher),false);
 }
 const g=await presenceFixture();place(g);assert.equal(await g.proofs.find({},g.buyer,{foodId:g.dish.id,evidenceId:'missing-q'}),null);
});

test('NX92 presence rechecks session object, ID, connection, validator and accepted position after awaited trusted ports',async()=>{
 const f=await presenceFixture();
 for(const change of [s=>f.sessions.set(f.buyer,{...s}),s=>s.id++,s=>s.conn={closed:false},s=>s.conn.closed=true,
  s=>s.entity.x+=10,s=>s.v.pending=true,s=>f.setNow(f.now()+2501)]){
  for(const kind of ['find','teacherNear']){
   place(f);const p=await install(f,{npcs:f.npcContent.records,anchors:f.npcContent.anchors,paths:f.npcContent.paths,
    raining:async()=>{change(f.sessions.get(f.buyer));return false;}});
   const result=kind==='find'?await p.find(f.tx,f.buyer,{foodId:f.dish.id,evidenceId:'awaited'}):await p.teacherNear(f.tx,f.buyer,f.dish.teacher);
   assert.equal(result,kind==='find'?null:false);
  }
 }
});

test('NX92 taste age accepts zero and ORDER_TTL_MS inclusively, refusing +1 and future completion',async t=>{
 const f=await fixture(t),p=await install(f),{order}=await eat(f),completed=f.now();
 for(const age of [0,ORDER_TTL_MS,ORDER_TTL_MS+1,-1]){
  f.setNow(completed+age);f.accept();const proof=await readProof(f,p,'taste',order.id);
  assert.equal(proof!==null,age>=0&&age<=ORDER_TTL_MS,'age='+age);
  if(proof){assert.equal(proof.atMs,completed);assert.equal(proof.npcId,f.dish.seller);}
 }
 t.diagnostic('NX92_FRESHNESS_TRACE '+JSON.stringify({completed,accepted:CASES.receiptAge,refused:[ORDER_TTL_MS+1,-1]}));
});

test('NX92 pending, unserved and rolled-back delivery cannot prove taste; committed delivery replays once',async t=>{
 const f=await fixture(t),p=await install(f),order=await f.start();f.accept();
 assert.equal(await readProof(f,p,'taste',order.id),null);await f.submit();
 assert.equal(await readProof(f,p,'taste',order.id),null);f.failDelivery(true);
 const before=await protectedState(f),events=JSON.stringify(f.events);
 await assert.rejects(f.svc.complete(f.buyer,{orderId:order.id}),/nx92_delivery_rollback/);
 assert.equal(await protectedState(f),before);assert.equal(JSON.stringify(f.events),events);
 assert.equal(await readProof(f,p,'taste',order.id),null);f.failDelivery(false);
 const receipt=await f.svc.complete(f.buyer,{orderId:order.id});f.accept();assert.notEqual(await readProof(f,p,'taste',order.id),null);
 assert.equal((await f.svc.complete(f.buyer,{orderId:order.id})).replay,true);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1',[f.buyer])).n,1);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[order.id])).n,1);
 t.diagnostic('NX92_ROLLBACK_TRACE '+JSON.stringify({committedChanges:CASES.rollbackChanges,receipt}));
});

test('NX92 genuine done writes inside an uncommitted G11 transaction are not taste evidence yet',async t=>{
 const f=await fixture(t),p=await install(f),order=await f.start();await f.submit();f.accept();
 const tx=f.db.tx;let observed=false;
 f.db.tx=(work,...args)=>tx(async q=>{
  const outcome=await work(q);
  if(outcome?.receipt?.orderId===order.id){
   assert.equal((await q.one('SELECT status FROM v2_service_order WHERE id=$1',[order.id])).status,'done');
   assert.equal(await p.taste({q},f.buyer,{foodId:f.dish.id,evidenceId:order.id}),null);observed=true;
  }
  return outcome;
 },...args);
 try{await f.svc.complete(f.buyer,{orderId:order.id});}finally{f.db.tx=tx;}
 assert.equal(observed,true);assert.notEqual(await readProof(f,p,'taste',order.id),null);
});

test('NX92 real eat consumption keeps the producer food kind for a catalogue drink',async t=>{
 const f=await fixture(t,{foodId:'tra_da',shopType:'tra_da'}),p=await install(f),{order}=await eat(f);f.accept();
 const receipt=await f.db.one('SELECT intent FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[f.buyer,'i1:eat:'+order.id]);
 assert.equal(receipt.intent.kind,'food');assert.equal(receipt.intent.id,'tra_da');assert.notEqual(await readProof(f,p,'taste',order.id),null);
});

test('NX92 taste rejects foreign, wrong-dish, unrelated receipt keys and ID-only command forgeries',async t=>{
 const f=await fixture(t),p=await install(f),{order}=await eat(f);f.accept();
 const foreign=await f.account();f.accept(foreign);
 assert.equal(await readProof(f,p,'taste',order.id,f.dish.id,foreign),null);
 assert.equal(await readProof(f,p,'taste',order.id,'banh_da_cua'),null);
 for(const evidence of ['i1:eat:'+order.id,randomUUID(),'nx92-meal',null])assert.equal(await readProof(f,p,'taste',evidence),null);
 const before=await protectedState(f);
 const input={requestId:'strict',foodId:f.dish.id,stage:'taste',evidenceId:order.id};
 for(const extra of [{npcId:f.dish.teacher},{atMs:f.now()},{quality:1.25},{position:{x:0,z:0}},{proof:{verified:true}},{receipt:{orderId:order.id}}]){
  assert.equal((await f.food.authority.confirm(f.buyer,{...input,...extra})).code,'invalid_request');
  assert.equal(await p.taste({q:f.db},f.buyer,{foodId:f.dish.id,evidenceId:order.id,...extra}),null);
 }
 assert.equal(await protectedState(f),before);
});

test('NX92 taste checks committed order/log/consumption identities, result shape and completion timestamps',async t=>{
 const f=await fixture(t),p=await install(f),{order}=await eat(f);f.accept();const foreign=await f.account();
 const original={order:await f.db.one('SELECT * FROM v2_service_order WHERE id=$1',[order.id]),
  log:await f.db.one('SELECT * FROM v2_service_log WHERE order_id=$1',[order.id]),
  needs:await f.db.one('SELECT * FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[f.buyer,'i1:eat:'+order.id])};
 const cases=[
  ['v2_service_order','status','cancelled','order','id'],['v2_service_order','kind','ride','order','id'],
  ['v2_service_order','buyer_id',foreign,'order','id'],['v2_service_order','job_id','phu_bep','order','id'],
  ['v2_service_order','target',{...original.order.target,food_id:'banh_da_cua'},'order','id'],
  ['v2_service_order','completed_at',new Date(f.now()+1),'order','id'],
  ['v2_service_log','buyer_id',foreign,'log','order_id'],['v2_service_log','seller_id',foreign,'log','order_id'],
  ['v2_service_log','kind','ride','log','order_id'],['v2_service_log','created_at',new Date(f.now()-1),'log','order_id'],
  ...[{orderId:randomUUID()},{kind:'ride'},{buyerEffect:false},{buyerPays:0},{seconds:0},{replay:true}]
   .map(change=>['v2_service_log','receipt',{...original.log.receipt,...change},'log','order_id']),
  ...[{action:'sleep'},{kind:'drink'},{id:'banh_da_cua'},{tasty:'yes'},{extra:true}]
   .map(change=>['v2_needs_receipts','intent',{...original.needs.intent,...change},'needs','key']),
  ...[{bungNo:101},{suc:-1},{buffUntil:-1},{effects:{...original.needs.result.effects,moveMul:.5}},{extra:true}]
   .map(change=>['v2_needs_receipts','result',{...original.needs.result,...change},'needs','key']),
 ];
 const baseline=await protectedState(f);
 for(const [table,field,value,source,key]of cases){
  const keyValue=source==='needs'?'i1:eat:'+order.id:order.id;
  await assert.rejects(f.db.tx(async q=>{
   await q.query(`UPDATE ${table} SET ${field}=$2 WHERE ${key}=$1`,[keyValue,value]);
   const before=await protectedState({...f,db:q});
   assert.equal(await p.taste({q},f.buyer,{foodId:f.dish.id,evidenceId:order.id}),null,table+'.'+field+'='+JSON.stringify(value));
   assert.equal(await protectedState({...f,db:q}),before,'proof lookup is read-only');throw Error('nx92_case_rollback');
  }),/nx92_case_rollback/);
  assert.equal(await protectedState(f),baseline);
  assert.notEqual(await readProof(f,p,'taste',order.id),null,'restored real receipt remains valid');
 }
 // Commit a plausible change that still passes shape/effect checks. The
 // producer must reject the new tuple version, not merely malformed JSON.
 await f.db.query('UPDATE v2_needs_receipts SET result=$2 WHERE account_id=$1',[f.buyer,{...original.needs.result,bungNo:41}]);
 assert.equal(await readProof(f,p,'taste',order.id),null);
 await f.db.query('UPDATE v2_needs_receipts SET key=$2 WHERE account_id=$1',[f.buyer,'legacy:meal']);
 assert.equal(await readProof(f,p,'taste',order.id),null);
});

test('NX92 proof reads and Sổ writes use G4 q; rollback publishes no stamp and retry commits once',async t=>{
 const f=await fixture(t),p=await install(f);place(f);success(await confirm(f,'find','q-find'));
 const {order}=await eat(f);f.accept();const before=await protectedState(f),emits=JSON.stringify(f.events),tx=f.db.tx,one=f.db.one,query=f.db.query;
 let fail=true;const trace=[];
 f.db.one=()=>assert.fail('food proof used global db.one');f.db.query=()=>assert.fail('food proof used global db.query');
 f.db.tx=(work,...args)=>tx(q=>work({...q,async one(sql,params){trace.push(sql);return q.one(sql,params);},async query(sql,params){
  trace.push(sql);const result=await q.query(sql,params);if(fail&&sql.includes('INSERT INTO v2_so_receipt'))throw Error('nx92_so_rollback');return result;
 }}),...args);
 let refused,committed;
 try{
  refused=await confirm(f,'taste',order.id,'q-taste');assert.equal(refused.ok,false);
  assert.equal(await protectedState({...f,db:{query}}),before);assert.equal(JSON.stringify(f.events),emits);
  fail=false;committed=success(await confirm(f,'taste',order.id,'q-taste'));
 }finally{f.db.tx=tx;f.db.one=one;f.db.query=query;}
 assert.ok(trace.some(sql=>sql.includes('v2_service_order')&&sql.includes('v2_needs_receipts')));
 assert.ok(trace.some(sql=>sql.includes('v2_so_entry')));assert.equal(committed.replayed,false);
 assert.equal(f.events.filter(([kind,payload])=>kind==='v2.so.confirmed'&&payload.accountId===f.buyer).length,2);
 const after=await protectedState(f);assert.notEqual(after,before);assert.notEqual(JSON.stringify(f.events),emits);
 assert.equal((await confirm(f,'taste',order.id,'q-taste')).replayed,true);
 // A previously committed G4 request replays before freshness or session
 // revalidation, retaining G4's idempotency ownership.
 f.advance(ORDER_TTL_MS+1);f.sessions.clear();assert.equal((await confirm(f,'taste',order.id,'q-taste')).replayed,true);
 assert.equal((await confirm(f,'taste',order.id,'new-stale-taste')).code,'invalid_proof');
});

test('NX92 taste rechecks session replacement/disconnection while the joined SQL read is awaited',async t=>{
 const f=await fixture(t),p=await install(f),{order}=await eat(f);
 for(const change of [s=>f.sessions.set(f.buyer,{...s}),s=>s.id=randomUUID(),s=>s.conn=null,s=>s.v.pending=true,s=>s.lastAcceptT-=2501]){
  f.accept();
  const proof=await f.db.tx(q=>p.taste({q:{...q,async one(sql,args){const row=await q.one(sql,args);change(f.sessions.get(f.buyer));return row;}}},f.buyer,{foodId:f.dish.id,evidenceId:order.id}));
  assert.equal(proof,null);
 }
});

test('NX92 online receipt taste and solo taste explicitly differ when the NPC is absent',async t=>{
 const f=await fixture(t),p=await install(f),{order}=await eat(f);f.accept(f.buyer,{x:50000,z:50000});
 assert.notEqual(await readProof(f,p,'taste',order.id),null,'online is receipt-based with no NPC proximity rule');
 const {proofs:solo,needs}=soloFixture(f,{position:()=>({x:50000,z:50000})});
 needs.consume({kind:'food',id:f.dish.id,key:'nx92-solo-meal'});
 assert.equal(solo.captureTaste({requestId:'nx92-gap',foodId:f.dish.id,consumptionId:'nx92-solo-meal'}).code,'npc_absent');
 t.diagnostic('NX92_PARITY_GAP '+JSON.stringify({soloTasteRequiresNpc:CASES.soloTastePresence,onlineTasteRequiresNpc:CASES.onlineTastePresence,ownerQuestion:true}));
});
function setupNeeds(){return JSON.parse(fs.readFileSync(new URL('../../content/v2/needs.json',import.meta.url),'utf8'));}

test('NX92 feature registration is host-inert when disabled and resolves downstream services only per call',async()=>{
 const {register}=await import('../src/game/v2/features/food_proofs.js');
 const accesses=[],disabled=new Proxy({},{get(_target,key){accesses.push(key);throw Error('disabled host access');}});
 await register(disabled,{enabled:false});assert.deepEqual(accesses,[]);
 const disabledRegistry=new Proxy({config:{v2:{enabled:false}}},{get(target,key){if(key==='config')return target.config;accesses.push(key);throw Error('disabled registry host access');}});
 await v2Registry(disabledRegistry,{enabled:false});assert.deepEqual(accesses,[]);
 let provided;const enabled=new Proxy({provide(name,value){assert.equal(name,'foodProofs');provided=value;}},{get(target,key){
  if(key==='provide')return target.provide;throw Error('eager host access: '+String(key));
 }});
 await register(enabled,{enabled:true});assert.deepEqual(Object.keys(provided).sort(),['find','taste','teacherNear']);
 const f=await presenceFixture();place(f);f.app.replace('shop4Learning',null);assert.equal(await finding(f),null);
 f.app.replace('shop4Learning',{catalog:f.catalog});assert.notEqual(await finding(f),null);
 f.app.replace('sessions',{byAccount:new Map()});assert.equal(await finding(f),null);
});

test('NX92 food_proofs can precede or follow jobs4, services and so without waiting for I1 readiness',{timeout:120000},async()=>{
 const dir=new URL('../src/game/v2/features/',import.meta.url);
 const rows=await Promise.all(fs.readdirSync(dir).filter(name=>/^[a-z][a-z0-9_]*\.js$/.test(name)).sort().map(async name=>[name.slice(0,-3),await import(new URL(name,dir))]));
 assert.ok(rows.some(([name])=>name==='food_proofs'));
 for(const order of [[...rows].reverse(),[rows.find(([n])=>n==='food_proofs'),...rows.filter(([n])=>n!=='food_proofs')]]){
  let registered=false;
  const features=FEATURES.map(([name,mod])=>name==='game/v2'?[name,{async register(app){
   await v2Registry(app,{features:order});registered=true;
  }}]:[name,mod]);
  const run=await bootTestServer({}, {config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}},features});
  try{assert.equal(registered,true);assert.equal(run.app.has('foodProofs'),true);assert.equal(i1Server(run.app).linked,true);}
  finally{await run.app.stop('nx92-order');}assert.equal(run.app.timers.count,0);
 }
});
