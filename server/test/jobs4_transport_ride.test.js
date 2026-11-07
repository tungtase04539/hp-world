import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createRideProvider} from '../src/game/jobs4/transport.js';
import {createServices} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {ledger} from '../src/game/quest3_store.js';
import {shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {fixture,tables} from '../../tests/v2/helpers/g5g_fixture.mjs';
const start=Date.parse('2026-11-07T08:00:00Z');let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
async function setup({sameDevice=false}={}) {
  let at=start,alight=null;const ids=[];
  for(let i=0;i<2;i++){
    const id=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(start-96*3600000)])).id;ids.push(id);
    await db.tx(q=>ledger(q,id,'seed:'+id,'fixture',1000000));
    await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'device:'+id]);
    if(sameDevice)await db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at) VALUES($1,$2,$3,$4)',[id,randomBytes(32),'shared:'+ids[0],new Date(start+86400000)]);
  }
  const [buyer,seller]=ids,passenger={accountId:buyer,state:'active',entity:{x:0,z:0,state:7},lastAcceptT:at,channel:1},
    driver={accountId:seller,state:'active',entity:{x:0,z:0,state:68},lastAcceptT:at,channel:1};
  const sessions=new Map([[buyer,passenger],[seller,driver]]),cars=new Map([[driver,{vm:12,seats:[passenger,null,null]}]]),f=fixture();
  const ports={transportTable:f.table,sessions,ride:{cars},now:()=>at,alightOf:()=>alight};
  const provider=createRideProvider(ports),passive=createPassive({tables,now:()=>at});
  const svc=createServices({db,tables,now:()=>at,passive,ledger,sessions,social:{blocked:()=>false},friends:{isFriend:()=>true},
    trust:{level:()=>1},authority:{context:()=>({canPlay:true})}});
  svc.registerProvider('ride',provider);
  const move=(z,elapsed=250000)=>{at+=elapsed;for(const s of [driver,passenger]){s.entity.z=z;s.lastAcceptT=at;}};
  const input=()=>({kind:'ride',sellerId:seller,target:{anchorId:'stop.fixture'},requestId:randomUUID()});
  return {buyer,seller,driver,passenger,sessions,cars,provider,ports,svc,input,move,now:()=>at,setAlight:o=>alight=o};
}
const cash=async id=>(await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id])).balance;
test('G5gcFU G3 real G11 seated ride: server quote, buyer debit, NPC wage +10%, replay and pair cap three',async()=>{
  const f=await setup();let sellerCash=1000000;
  for(let i=0;i<3;i++) {
    f.move(0,1);const quote=await f.svc.quote(f.buyer,f.input());assert.equal(quote.price,19000);assert.equal(quote.blocked,null);
    const o=await f.svc.start(f.buyer,f.input());assert.equal(o.jobId,'taxi');f.move(2000);
    const r=await f.svc.complete(f.buyer,{orderId:o.id});assert.equal(r.counted,true);assert.equal(r.buyerPays,19000);
    const npc=shiftPay(tables.economy,{rank:'hoc_viec',seconds:r.seconds,quality:1,minutesWorkedToday:i*250/60,earnedToday:sellerCash-1000000,dailyCap:dailyCap(tables.economy,96*3600000),modifiers:[],groupRealPlayers:1,afkMs:0});
    assert.equal(r.sellerGets,Math.floor(npc*1.1));sellerCash+=r.sellerGets;
    assert.equal(await cash(f.buyer),1000000-(i+1)*19000);assert.equal(await cash(f.seller),sellerCash);
    const again=await f.svc.complete(f.seller,{orderId:o.id});assert.equal(again.replay,true);assert.equal(await cash(f.seller),sellerCash);
  }
  f.move(0,1);assert.equal((await f.svc.quote(f.buyer,f.input())).blocked,'pair_cap');
  await assert.rejects(f.svc.start(f.buyer,f.input()),/pair_cap/);
});
for(const mode of ['short','unseated','too_fast','destination','reconnect','restart','stale','alight_expired','alight_wrong_driver','channel','vehicle_changed'])test(`G5gcFU G3 ${mode}: real G11 awards no seller money`,async()=>{
  const f=await setup(),o=await f.svc.start(f.buyer,f.input());
  f.move(mode==='short'?100:mode==='destination'?1800:2000,mode==='too_fast'?1000:250000);
  if(['unseated','alight_expired','alight_wrong_driver','channel','vehicle_changed'].includes(mode))f.cars.get(f.driver).seats=[null,null,null];
  if(mode.startsWith('alight_'))f.setAlight({driver:mode==='alight_wrong_driver'?{}:f.driver,passenger:f.passenger,at:f.now()-(mode==='alight_expired'?10001:0),position:{x:0,z:2000}});
  if(mode==='reconnect')f.sessions.set(f.buyer,{...f.passenger});
  if(mode==='channel')f.passenger.channel=2;
  if(mode==='vehicle_changed'){f.driver.entity.state=4;f.cars.get(f.driver).vm=4;}
  if(mode==='stale')f.passenger.lastAcceptT-=2501;
  if(mode==='restart'){
    const row=await db.one('SELECT * FROM v2_service_order WHERE id=$1',[o.id]);
    await assert.rejects(db.tx(q=>createRideProvider(f.ports).verify(q,row)),/ride_unverified/);
  }else await assert.rejects(f.svc.complete(f.buyer,{orderId:o.id}),/ride_unverified/);
  assert.equal(await cash(f.seller),1000000);assert.equal(await cash(f.buyer),1000000);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[o.id])).n,0);
});
test('G5gcFU G3 trusted alight at ten-second boundary works, missing observer fails closed',async()=>{
  const f=await setup(),o=await f.svc.start(f.buyer,f.input());f.move(2000);f.cars.get(f.driver).seats=[null,null,null];
  f.setAlight({driver:f.driver,passenger:f.passenger,at:f.now()-10000,position:{x:0,z:2000}});
  const r=await f.svc.complete(f.buyer,{orderId:o.id});assert.equal(r.counted,true);assert.equal(r.seconds,240);
});
test('G5gcFU G3 same device is owned by real G11 and never earns seller wage',async()=>{
  const f=await setup({sameDevice:true}),o=await f.svc.start(f.buyer,f.input());f.move(2000);
  const r=await f.svc.complete(f.buyer,{orderId:o.id});assert.equal(r.counted,false);assert.equal(r.sellerGets,0);assert.equal(await cash(f.seller),1000000);
});
test('G5gcFU G3 accepted jobs block a real service order; unknown destination cannot supply a price',async()=>{
  const f=await setup();
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s)
    VALUES($1,$2,'taxi','hoc_viec','1','{}','accepted',$3,1)`,[f.seller,'j4:'+randomUUID(),new Date(f.now()+60000)]);
  assert.equal((await f.svc.quote(f.buyer,f.input())).blocked,'seller_busy');
  await assert.rejects(f.svc.start(f.buyer,f.input()),/seller_busy/);
  await assert.rejects(f.svc.quote(f.buyer,{...f.input(),target:{anchorId:'invented',price:1}}),/ride_destination/);
});
