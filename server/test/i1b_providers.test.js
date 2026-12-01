import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as serviceRegistry} from '../src/app.js';
import {createServices} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {createNeeds} from '../src/game/needs.js';
import {createSo} from '../src/game/so.js';
import {createRide} from '../src/social/ride.js';
import {ledger} from '../src/game/quest3_store.js';
import {createShop4,loadShop4Tables} from '../src/game/shop4.js';
import {createI1Providers,createI1FoodPorts} from '../src/game/v2/integration/providers.js';
import {fixture as transportFixture} from '../../tests/v2/helpers/g5g_fixture.mjs';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {loadTables} from '../../tests/v2/harness.mjs';
import {shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {CAPS,ACTION_RESULT} from '../../js/shared/protocol.js';

async function fixture(t){
 const db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);t.after(()=>db.close());
 let at=Date.parse('2026-11-07T08:00:00Z');const now=()=>at,ids=[];
 for(let i=0;i<2;i++){
  const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-96*3600000)])).id;ids.push(id);
  await db.tx(q=>ledger(q,id,'seed:'+id,'fixture',1000000));await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'i1b:'+id]);
 }
 const [buyer,seller]=ids,byAccount=new Map(),timers=new Map();let cancelled=0;
 const make=(id,netId,state)=>({accountId:id,state:'active',conn:{},ageBand:'18+',caps:CAPS.RIDE,entity:{netId,x:0,z:0,state,mode:state&7,channel:1},lastAcceptT:at,channel:1});
 const passenger=make(buyer,1,0),driver=make(seller,2,68);byAccount.set(buyer,passenger);byAccount.set(seller,driver);
 const sessions={byAccount,byNetId:id=>[...byAccount.values()].find(s=>s.entity.netId===id)},social={sessions:()=>sessions,blocked:()=>false,send(){}},friends={isFriend:()=>true};
 const ride=createRide({social,friends,now}),tables=loadTables(undefined,['economy','jobs','ranks','shops','fleet','needs','foods']),passive=createPassive({tables,now});
 const events=[],svc=createServices({db,tables,now,passive,ledger,sessions,social,friends,trust:{level:()=>1},authority:{context:()=>({canPlay:true})},bus:{emit:(k,p)=>events.push([k,p])}});
 const app={...serviceRegistry(),db,nowMs:now,timers:{every:(ms,name,fn)=>{assert.ok(ms>=1000);timers.set(name,fn);return()=>{timers.delete(name);cancelled++;};}}};
 for(const [name,value]of Object.entries({sessions,ride,needs:createNeeds({db,tables,now}),so:createSo({db,now}),v2services:svc}))app.provide(name,value);
 const food=createI1FoodPorts(app),providers=createI1Providers({app,food,transportTable:transportFixture().table});t.after(providers.dispose);
 svc.registerProvider('ride',providers.ride);svc.registerProvider('eat',providers.eat);
 const move=(z,ms)=>{at+=ms;for(const s of [driver,passenger]){s.entity.z=z;s.lastAcceptT=at;}};
 const balance=async id=>Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance);
 return {db,buyer,seller,app,tables,food,passive,providers,svc,events,driver,passenger,sessions,ride,timers,now,move,balance,advance:ms=>at+=ms,cancelled:()=>cancelled};
}

test('I1b actual ride.cars alight observer, real G11 premium/replay/rollback and session disposal',async t=>{
 const f=await fixture(t),input=()=>({kind:'ride',sellerId:f.seller,target:{anchor_id:'stop.fixture'},requestId:randomUUID()});
 const seat=async()=>{assert.equal(await f.ride.ask(f.passenger,{target:2}),ACTION_RESULT.OK);f.timers.get('i1_ride_alight')();};
 const o=await f.svc.start(f.buyer,input());await seat();f.move(2000,250000);
 assert.equal(f.ride.leave(f.passenger,{target:0}),ACTION_RESULT.OK);f.timers.get('i1_ride_alight')();
 // Force failure AFTER delivery, in the real ledger writer; no ledger mock.
 await f.db.exec("CREATE FUNCTION pg_temp.i1b_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.source='svc_buy' THEN RAISE EXCEPTION 'i1b_rollback'; END IF; RETURN NEW; END $$; CREATE TRIGGER i1b_refuse BEFORE INSERT ON wallet_ledger FOR EACH ROW EXECUTE FUNCTION pg_temp.i1b_refuse();");
 await assert.rejects(f.svc.complete(f.buyer,{orderId:o.id}),/i1b_rollback/);assert.equal(f.events.length,0);assert.equal(await f.balance(f.buyer),1000000);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[o.id])).n,0);
 await f.db.exec('DROP TRIGGER i1b_refuse ON wallet_ledger');
 const replies=await Promise.all(Array.from({length:8},()=>f.svc.complete(f.buyer,{orderId:o.id})));
 assert.equal(replies.filter(r=>!r.replay).length,1);const result=replies.find(r=>!r.replay);
 const npc=shiftPay(f.tables.economy,{rank:'hoc_viec',seconds:250,quality:1,minutesWorkedToday:0,earnedToday:0,dailyCap:dailyCap(f.tables.economy,96*3600000),modifiers:[],groupRealPlayers:1,afkMs:0});
 assert.equal(result.sellerGets,Math.floor(npc*1.1));assert.equal(await f.balance(f.seller),1000000+result.sellerGets);assert.equal(f.events.filter(([k])=>k==='v2.service.done').length,2);
 assert.equal((await f.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='svc_wage'")).n,1);
 f.move(0,1000);const next=await f.svc.start(f.buyer,input());await seat();f.move(2000,250000);f.ride.leave(f.passenger,{target:0});
 f.sessions.byAccount.set(f.buyer,{...f.passenger});f.timers.get('i1_ride_alight')();await assert.rejects(f.svc.complete(f.buyer,{orderId:next.id}),/ride_unverified/);
 f.providers.dispose();f.providers.dispose();assert.equal(f.cancelled(),1);assert.equal(f.timers.size,0);
});

test('I1b real learned G4/G8 food order is verified but an already paid counter cannot pay G11 again',async t=>{
 const f=await fixture(t),dish=f.food.catalog.byFood.tra_da;
 for(const [kind,stamp]of [['find','tim'],['taste','nem'],['cook','hoc']])await f.app.get('so').confirm(f.seller,dish.soId,{kind,stamp});
 await f.db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)",[f.seller]);
 const tables=loadShop4Tables(),lot='lot.k3.i1b';tables.shops.lots=[{id:lot,kind:'stall',zone:tables.shops.queue.stallZone}];
 const shop=createShop4({db:f.db,tables,now:f.now,passive:f.passive,adapter:f.food.counter,soState:f.food.read,position:async()=>({at:f.now(),room:'shop4:'+lot}),bus:{emit(){}}});
 const command=(kind,args={})=>shop.command(f.seller,{kind,requestId:randomUUID(),...args});
 await command('claim',{lotId:lot,hold:'rent'});await command('menu',{lotId:lot,shopType:'tra_da',price:3000});await command('open',{lotId:lot});
 const shift=await command('counter_start',{lotId:lot}),order=shift.task.orders[0];
 const target={lot_id:lot,shift_id:shift.shiftId,order_id:order.id,food_id:order.foodId};
 const o=await f.svc.start(f.buyer,{kind:'eat',sellerId:f.seller,target,requestId:randomUUID()});
 const events=solution(shift.task);for(let elapsed=0;elapsed<shift.task.durationS*1000;elapsed+=30000){f.advance(30000);await command('counter_heartbeat',{shiftId:shift.shiftId});}
 const result=await command('counter_submit',{shiftId:shift.shiftId,events});assert.equal(result.quality,1.25);assert.ok(result.pay>0);
 assert.deepEqual((await f.db.query("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2",[f.seller,'shop4_counter:'+shift.shiftId])).rows,[{amount:result.pay}]);
 const unchanged=async()=>({
  ledger:(await f.db.query('SELECT * FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) ORDER BY id',[[f.buyer,f.seller]])).rows,
  order:await f.db.one('SELECT * FROM v2_service_order WHERE id=$1',[o.id]),
  logs:(await f.db.query('SELECT * FROM v2_service_log WHERE order_id=$1',[o.id])).rows,
  needs:(await f.db.query('SELECT * FROM v2_needs_receipts WHERE account_id=$1',[f.buyer])).rows,
  nutrition:(await f.db.query('SELECT * FROM v2_needs WHERE account_id=$1',[f.buyer])).rows,
  passive:(await f.db.query('SELECT * FROM v2_passive_credit WHERE account_id=$1 ORDER BY key',[f.seller])).rows,
  days:(await f.db.query('SELECT * FROM v2_passive_day WHERE account_id=$1 ORDER BY vn_day',[f.seller])).rows,
  till:(await f.db.query('SELECT * FROM v2_till WHERE account_id=$1 ORDER BY bucket',[f.seller])).rows,
 });
 const snapshot=await unchanged();
 const before=await f.balance(f.seller);await assert.rejects(f.svc.complete(f.buyer,{orderId:o.id}),/food_shift_already_paid/);
 assert.equal(await f.balance(f.seller),before);assert.equal(await f.balance(f.buyer),1000000);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1',[f.buyer])).n,0);
 assert.equal((await f.db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[o.id])).n,0);
 assert.deepEqual(await unchanged(),snapshot,'the first refusal cannot debit, credit, deliver or settle');
 assert.equal(snapshot.order.status,'open');
 for(let replay=0;replay<3;replay++){
  await assert.rejects(f.svc.complete(f.buyer,{orderId:o.id}),e=>e.code==='food_shift_already_paid'&&e.message==='food_shift_already_paid'&&e.status===409);
  assert.deepEqual(await unchanged(),snapshot,'refused completion/replay cannot debit, credit, deliver or settle');
 }
 assert.equal(f.events.filter(([kind])=>kind==='v2.service.done').length,0);
});
