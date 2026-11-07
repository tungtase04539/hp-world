import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as registry} from '../src/app.js';
import {createServices} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {createNeeds,createNeedsStorage} from '../src/game/needs.js';
import {loadNeedsTables} from '../src/api/needs.js';
import {createShop4,loadShop4Tables} from '../src/game/shop4.js';
import {createSo} from '../src/game/so.js';
import {createRide} from '../src/social/ride.js';
import {ledger} from '../src/game/quest3_store.js';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {createI1Providers} from '../src/game/v2/integration/providers.js';
import {shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {ACTION,ACTION_RESULT,CAPS} from '../../js/shared/protocol.js';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {fixture as transportFixture} from '../../tests/v2/helpers/g5g_fixture.mjs';
let db;
const epoch=Date.parse('2026-11-07T08:00:00Z');
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
async function fixture(){
 let at=epoch,failDelivery=false;const stops=[],ids=[];
 for(let i=0;i<2;i++){
  const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-96*3600000)])).id;ids.push(id);
  await db.tx(q=>ledger(q,id,'seed:'+id,'fixture',1000000));await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'device:'+id]);
 }
 const [buyer,seller]=ids,session=(id,netId)=>({accountId:id,state:'active',conn:{},caps:CAPS.RIDE,channel:1,lastAcceptT:at,entity:{netId,x:0,z:0,y:0,spd:0,yaw:0,state:0,mode:0}});
 const passenger=session(buyer,1),driver=session(seller,2),sessions={byAccount:new Map([[buyer,passenger],[seller,driver]])},handlers=new Map();
 const social={blocked:()=>false,send(){},sessions:()=>({byNetId:id=>[passenger,driver].find(s=>s.entity.netId===id)}),handlerFor:type=>handlers.get(type),onAction:(type,fn)=>handlers.set(type,fn),sessionOf:id=>sessions.byAccount.get(id),
   target:(_session,id)=>[passenger,driver].find(s=>s.entity.netId===id)};
 const app={...registry(),db,nowMs:()=>at,onStop:fn=>stops.push(fn)};
 app.provide('sessions',sessions);app.provide('social',social);
 const ride=createRide({social,friends:{isFriend:async()=>true},now:()=>at});app.provide('ride',ride);social.onAction(ACTION.RIDE_LEAVE,ride.leave);
 const c=await createI1JobComposition(app,{transportTable:transportFixture().table}),tables={...c.tables,...loadNeedsTables()};
 const passive=createPassive({tables,now:()=>at}),storage=createNeedsStorage(),save=storage.save;
 storage.save=async(...args)=>{await save(...args);if(failDelivery)throw Error('forced_delivery_rollback');};
 const needs=createNeeds({db,tables,now:()=>at,storage});app.provide('needs',needs);
 app.provide('so',createSo({db,now:()=>at,bus:{emit(){}}}));
 const svc=createServices({db,tables,now:()=>at,passive,ledger,sessions,social,friends:{isFriend:()=>true},trust:{level:()=>1},authority:{context:()=>({canPlay:true})}});
 app.provide('v2services',svc);const providers=createI1Providers(app,c);providers.link();
 const advance=ms=>{at+=ms;for(const s of [passenger,driver])s.lastAcceptT=at;};
 return {app,c,tables,svc,providers,passive,needs,buyer,seller,driver,passenger,social,ride,advance,now:()=>at,failDelivery:v=>failDelivery=v,
  stop:()=>{providers.dispose();needs.stop();stops.reverse().forEach(fn=>fn());}};
}
const balance=async id=>(await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance;
test('I1b real G8/G4/G16 meal and G11 at quality 1.25: +20% once, delivery rollback and replay',async()=>{
 const f=await fixture();
 try{
  const shopTables=loadShop4Tables();shopTables.shops.lots=[];
  const shop=createShop4({db,tables:shopTables,passive:f.passive,adapter:f.c.counter,soState:f.c.collection.read,now:f.now,
   position:async()=>({x:0,z:0,at:f.now(),sidewalk:true}),hotspots:()=>[{x:0,z:0,radius:90}]});
  let request=0;const command=(kind,extra={})=>shop.command(f.seller,{kind,requestId:'i1b_shop_'+request++,...extra});
  const lotId=(await command('buy_cart')).lotId;
  for(const [kind,extra]of [['menu',{lotId,shopType:'tra_da',price:3000}],['restock',{lotId,quantity:100}],['open',{lotId}]])await command(kind,extra);
  const food=f.c.catalog.foods.find(food=>food.jobId==='tra_da');
  await db.tx(async q=>{for(const [stamp,kind]of [['tim','find'],['nem','taste'],['hoc','cook']])await f.app.get('so').confirm(f.seller,food.soId,{kind,stamp},q);});
  const order=await f.svc.start(f.buyer,{kind:'eat',sellerId:f.seller,target:{shop_id:lotId,food_id:food.id},requestId:randomUUID()});
  const task=await f.providers.meals.task(f.seller,order.id),events=solution(task);f.advance(task.durationS*1000);
  await f.providers.meals.submit(f.seller,order.id,events);assert.equal((await f.providers.meals.submit(f.seller,order.id,events)).replay,true);
  const row=await db.one('SELECT * FROM v2_service_order WHERE id=$1',[order.id]);assert.equal((await db.tx(q=>f.providers.eat.verify(q,row))).quality,1.25);
  const before=await balance(f.seller),buyerBefore=await balance(f.buyer);f.failDelivery(true);
  await assert.rejects(f.svc.complete(f.buyer,{orderId:order.id}),/forced_delivery_rollback/);
  assert.equal(await balance(f.seller),before);assert.equal(await balance(f.buyer),buyerBefore);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1',[f.buyer])).n,0);
  f.failDelivery(false);const result=await f.svc.complete(f.buyer,{orderId:order.id});assert.equal(result.counted,true);
  const npc=shiftPay(f.tables.economy,{rank:'hoc_viec',seconds:result.seconds,quality:1.25,minutesWorkedToday:0,earnedToday:0,dailyCap:dailyCap(f.tables.economy,96*3600000),modifiers:[],groupRealPlayers:1,afkMs:0});
  assert.equal(result.sellerGets,Math.floor(npc*1.2));assert.equal((await f.svc.complete(f.seller,{orderId:order.id})).replay,true);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[order.id])).n,1);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1',[f.buyer])).n,1);
 }finally{f.stop();}
});
test('I1b real ride.cars/alight observer preserves session identity, pays G11 +10% once and disposes',async()=>{
 const f=await fixture();
 try{
  f.driver.entity.state=68;f.driver.entity.mode=12;
  const old=f.ride.leave;assert.notEqual(f.social.handlerFor(ACTION.RIDE_LEAVE),old);
  // The real legacy ride handler owns both the seat map and passenger marker.
  assert.equal(await f.ride.ask(f.passenger,{target:f.driver.entity.netId}),ACTION_RESULT.OK);
  assert.ok(f.ride.cars.get(f.driver).seats.includes(f.passenger));
  const order=await f.svc.start(f.buyer,{kind:'ride',sellerId:f.seller,target:{anchorId:'stop.fixture'},requestId:randomUUID()});
  f.advance(250000);for(const s of [f.driver,f.passenger])s.entity.z=2000;
  assert.equal(f.social.handlerFor(ACTION.RIDE_LEAVE)(f.passenger,{target:0}),ACTION_RESULT.OK);
  assert.ok(!f.ride.cars.get(f.driver)?.seats.includes(f.passenger));
  const sessions=f.app.get('sessions').byAccount,before=await balance(f.seller),buyerBefore=await balance(f.buyer);
  sessions.set(f.buyer,{...f.passenger,entity:{...f.passenger.entity}});
  await assert.rejects(f.svc.complete(f.buyer,{orderId:order.id}),/ride_unverified/);
  assert.equal(await balance(f.seller),before);assert.equal(await balance(f.buyer),buyerBefore);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[order.id])).n,0);
  sessions.set(f.buyer,f.passenger);
  const result=await f.svc.complete(f.buyer,{orderId:order.id});assert.equal(result.counted,true);
  const npc=shiftPay(f.tables.economy,{rank:'hoc_viec',seconds:result.seconds,quality:1,minutesWorkedToday:0,earnedToday:0,dailyCap:dailyCap(f.tables.economy,96*3600000),modifiers:[],groupRealPlayers:1,afkMs:0});
  assert.equal(result.sellerGets,Math.floor(npc*1.1));assert.equal((await f.svc.complete(f.buyer,{orderId:order.id})).replay,true);
  f.providers.dispose();f.providers.dispose();assert.equal(f.social.handlerFor(ACTION.RIDE_LEAVE),old);
  await assert.rejects(db.tx(q=>f.providers.ride.quote(q,{buyerId:f.buyer,sellerId:f.seller,target:{anchorId:'stop.fixture'},now:f.now()})),/service_unavailable/);
 }finally{f.stop();}
});
