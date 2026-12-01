import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createV2Registry} from '../../js/v2/registry.js';
import {createI1Solo, I1_SOLO_FEATURES} from '../../js/v2/integration/solo.js';
import {createI1Content,createI1ClientPorts} from '../../js/v2/integration/ports.js';
import {createVehicleState} from '../../js/v2/vehicle_state.js';
import {startSo} from '../../js/v2/so_boot.js';
import {basePrice} from '../../js/shared/v2/shop_sim.js';
import {applyInternal} from '../../js/v2/solo/wallet.js';
import {initialFleet} from '../../js/shared/v2/fleet.js';
import {vnDay} from '../../js/shared/v2/clock.js';
import {MODE,MODE_VMAX} from '../../js/shared/constants.js';

const START=Date.UTC(2026,10,6,0), DAY=86400000;
const read=async url=>{
  const file=new URL(url);return new Response(await fs.readFile(file),{status:200});
};
const content=await createI1Content({fetch:read}).preflight();
function storage(){const data=new Map();return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};}
async function fixture(extra={}){
  let at=START;
  const registry=createV2Registry(),game={pState:{pos:{x:0,z:0}},net:null};
  registry.init({v2:{buildFlag:true}});
  const solo=await createI1Solo({game,registry,tables:content.tables,storage:null,now:()=>at,transportLevel:()=>10,...extra});
  return {solo,registry,game,setAt:t=>at=t};
}
function seedFleet(solo,at=START){
  solo.store.set('fleet.state',{...initialFleet(at),licensedAt:at,vehicles:[{id:'vehicle.1',kind:'motorbike',slot:1,tier:0,
    condition:100,fuel:0,driverUntil:at+10*DAY}]});
}
test('I1c one retained G20 memory store, registered facade identities and real home cost source',async()=>{
  const f=await fixture(),{solo,registry}=f;
  assert.equal(await createI1Solo({game:f.game,registry,tables:content.tables,storage:null}),solo);
  assert.ok(Object.isFrozen(I1_SOLO_FEATURES));assert.ok(!I1_SOLO_FEATURES.includes('jobs4'));
  for(const name of I1_SOLO_FEATURES){assert.equal(solo.adapters[name],registry.solo(name),name);assert.equal(solo.adapters[name].store,solo.store,name);}
  assert.equal(solo.adapters.shop4.passive,solo.adapters.passive);
  assert.equal(solo.adapters.fleet.passive,solo.adapters.passive);
  assert.equal(solo.adapters.wallet.wallet,solo.wallet);
  assert.equal(solo.adapters.home.act({action:'rent',houseId:'room',requestId:'00000000-0000-4000-8000-000000000001'}).ok,true);
  // Exhaust authored free days, then play the real ten-minute qualification.
  const days=Object.fromEntries(Array.from({length:10},(_,i)=>['2026-10-'+String(i+1).padStart(2,'0'),{charge:[],short:[]}]));
  solo.store.set('v2needs:solo:days',days);
  f.setAt(START+600001);solo.adapters.needs.state();
  const receipt=solo.store.get('v2needs:solo:days')[vnDay(START)];
  assert.ok(receipt.charge.some(row=>row.kind==='home'));
  assert.ok(solo.wallet.history().some(row=>row.direction==='debit'));solo.dispose();
});
test('I1c needs uses the real pState.sit bench observation to recover energy',async()=>{
  const f=await fixture(),needs=f.solo.adapters.needs;
  try{
    needs.heavyTask(true,'bench_warm_0001');
    f.setAt(START+60000);const spent=needs.state().suc;
    assert.ok(spent<content.tables.needs.max);
    needs.heavyTask(false,'bench_warm_0002');
    f.game.pState.sit=true;needs.state();
    f.setAt(START+120000);assert.ok(needs.state().suc>spent,'the existing sit flag must enter the authored bench recovery mode');
  }finally{f.solo.dispose();}
});
test('I1c needs observes running from the mutable position and spends authored energy',async()=>{
  const f=await fixture(),needs=f.solo.adapters.needs,p=f.game.pState.pos;
  try{
    const metresPerSecond=MODE_VMAX[MODE.WALK]+1;
    for(let second=1;second<=61;second++){
      f.setAt(START+second*1000);p.x=second*metresPerSecond;needs.state();
    }
    const running=needs.state();
    assert.ok(Math.abs(running.suc-(content.tables.needs.max+content.tables.needs.energyPerMinute.running))<1e-8);
    assert.equal(f.solo.store.get('v2needs:solo:state').mode,'running');
    f.setAt(START+62000);needs.state(); // one observation switches to active
    const stopped=needs.state().suc;
    f.setAt(START+63000);assert.equal(needs.state().suc,stopped);
    f.game.pState.mounted={type:'bike'};p.x+=metresPerSecond*10;
    f.setAt(START+64000);needs.state();assert.equal(needs.state().suc,stopped);
  }finally{f.solo.dispose();}
});
test('I1c stationary needs enter idle, input wakes them, and dispose removes input listeners',async()=>{
  const events=new EventTarget(),added=new Set();
  const add=events.addEventListener.bind(events),remove=events.removeEventListener.bind(events);
  events.addEventListener=(type,fn,opts)=>{added.add(type);add(type,fn,opts);};
  events.removeEventListener=(type,fn)=>{added.delete(type);remove(type,fn);};
  const f=await fixture({eventTarget:events}),needs=f.solo.adapters.needs;
  try{
    f.setAt(START+60000);const start=needs.state().bungNo;
    assert.equal(f.solo.store.get('v2needs:solo:state').mode,'idle');
    f.setAt(START+120000);const idleLoss=start-needs.state().bungNo;
    events.dispatchEvent(new Event('keydown'));needs.state();
    assert.equal(f.solo.store.get('v2needs:solo:state').mode,'active');
    f.setAt(START+180000);const activeLoss=(start-idleLoss)-needs.state().bungNo;
    assert.ok(Math.abs(idleLoss-activeLoss*content.tables.needs.idleHungerMul)<1e-8);
  }finally{f.solo.dispose();}
  assert.equal(added.size,0);
});
test('I1c shop and fleet share passive cap/collect, reload receipts, midnight and no legacy till fold',async()=>{
  const saved=storage(),f=await fixture({storage:saved}),{solo}=f;
  seedFleet(solo);f.setAt(START+3600000);
  const fleet=solo.adapters.fleet,passive=solo.adapters.passive;
  const first=fleet.state();assert.ok(first.till>0);
  assert.equal(solo.store.get('fleet.state').till,0);
  passive.credit({bucket:'shop',source:'shop4_passive',amount:content.tables.shops.passiveTotal,key:'shop:fixture'});
  const before=passive.load();assert.ok(before.till.total<=before.cap);assert.ok(before.earned<=before.cap);
  const body={action:'collect',requestId:'collect_0001'},paid=fleet.transact(body);
  assert.equal(paid.ok,true);assert.equal(paid.amount,first.till);
  assert.equal(solo.wallet.receipt('till:solo:collect_0001').kind,'till_collect');
  assert.equal(passive.load().till.fleet,0);assert.equal(passive.load().earned,before.earned);
  assert.deepEqual(fleet.transact(body),paid);
  solo.dispose();
  const second=await fixture({storage:{...saved}});assert.notEqual(second.solo.store,solo.store);
  assert.deepEqual(second.solo.adapters.fleet.transact(body),paid);
  second.setAt(START+2*DAY);assert.ok(second.solo.adapters.fleet.state().till>=0);
  second.solo.dispose();
  const incompatible=await fixture();seedFleet(incompatible.solo);
  incompatible.solo.store.set('fleet.state',{...incompatible.solo.store.get('fleet.state'),till:7});
  assert.equal(incompatible.solo.adapters.fleet.state().code,'fleet_legacy_till_reset_required');incompatible.solo.dispose();
});
test('I1c actual shop and fleet accruals enter the same passive state and collect independently',async()=>{
  const f=await fixture(),{solo}=f;seedFleet(solo);
  applyInternal(solo.wallet,{key:'merge:shop_fund',kind:'solo_merge',balance:50000000,pendingCredit:0,inputs:{}});
  const shop=solo.adapters.shop4,lotId=content.tables.shops.lots.find(row=>row.kind==='stall').id;
  const command=(kind,extra={})=>shop.command({kind,requestId:crypto.randomUUID(),...extra});
  for(let i=0;i<2;i++)assert.equal(command('upgrade').ok,true);
  for(const [kind,args]of [['claim',{lotId,hold:'rent'}],['menu',{lotId,shopType:'tra_da',price:basePrice(content.tables,'tra_da')}],
    ['restock',{lotId,quantity:100}],['open',{lotId}]])assert.equal(command(kind,args).ok,true);
  f.setAt(START+600000);
  const fleet=solo.adapters.fleet.state(),shopState=shop.state(),budget=solo.adapters.passive.load();
  assert.ok(fleet.till>0);assert.ok(shopState.places[0].till>0);
  assert.equal(budget.till.total,fleet.till+shopState.places[0].till);assert.ok(budget.earned<=budget.cap);
  assert.equal(command('collect',{lotId}).ok,true);
  assert.equal(solo.adapters.passive.load().till.shop,0);assert.equal(solo.adapters.passive.load().till.fleet,fleet.till);
  assert.equal(solo.adapters.fleet.transact({action:'collect',requestId:'collect_actual'}).ok,true);
  assert.equal(solo.adapters.passive.load().till.total,0);assert.equal(solo.adapters.passive.load().earned,budget.earned);solo.dispose();
});
test('I1c Sổ uses the retained G20 store and food stamps survive a fresh storage wrapper',async()=>{
  const saved=storage(),first=await fixture({storage:saved});
  function boot(f,storage){
    f.game.v2={getV2Enabled:()=>true};
    f.game.soOptions={registry:f.registry,store:f.solo.store,storage,content:content.soContent,now:()=>START,eventTarget:new EventTarget()};
    return startSo(f.game);
  }
  const so=boot(first,saved);await so.ready;
  assert.ok(first.registry.solo('so'));
  const id='so.am_thuc.mon01';
  for(const [i,kind]of ['find','taste','cook'].entries()){
    assert.equal((await so.api.confirm(id,{kind,serverConfirmed:true,atMs:START+i})).ok,true);
  }
  const one=(await so.api.state()).data.entries[id];assert.equal(one.state,'confirmed');
  so.dispose();first.solo.dispose();
  const fresh={...saved},second=await fixture({storage:fresh}),reloaded=boot(second,fresh);await reloaded.ready;
  assert.notEqual(second.solo.store,first.solo.store);
  assert.deepEqual((await reloaded.api.state()).data.entries[id].stamps,one.stamps);
  reloaded.dispose();second.solo.dispose();
});
test('I1c full wallet and refused G20 credit roll back the synchronous passive transaction',async()=>{
  const {solo}=await fixture();seedFleet(solo);
  const passive=solo.adapters.passive;
  passive.credit({bucket:'fleet',source:'fleet_passive',amount:17,key:'fleet:fixture'});
  applyInternal(solo.wallet,{key:'merge:full',kind:'solo_merge',balance:content.tables.economy.walletCap,pendingCredit:0,inputs:{}});
  const before=solo.store.get('v2.passive');
  assert.throws(()=>passive.collect({bucket:'fleet',requestId:'full_0001'}),/wallet_full/);
  assert.deepEqual(solo.store.get('v2.passive'),before);
  // A valid G11 collection may exceed the wallet's default per-credit limit.
  // Shrink only the fixture's ledger limit; the real G20 wallet refuses it.
  solo.dispose();
  const tables=structuredClone(content.tables);tables.economy.ledger.defaultCredit=1;
  const f=await fixture({tables});seedFleet(f.solo);
  f.solo.adapters.passive.credit({bucket:'fleet',source:'fleet_passive',amount:17,key:'fleet:fixture'});
  const saved=f.solo.store.get('v2.passive');
  assert.throws(()=>f.solo.adapters.passive.collect({bucket:'fleet',requestId:'refuse_01'}),/over_limit/);
  assert.deepEqual(f.solo.store.get('v2.passive'),saved);f.solo.dispose();
});
test('I1c real solo world fuel uses the same G9 fleet transaction and durable request id',async()=>{
  const f=await fixture(),{solo,game}=f;seedFleet(solo);
  const state=solo.store.get('fleet.state');state.vehicles[0].driverUntil=null;solo.store.set('fleet.state',state);
  const station=content.tables.objects.positions.find(p=>p.kind==='fuel');
  game.pState.pos={x:station.x,z:station.z};game.pState.mounted={type:'motorbike',vehicleId:'vehicle.1'};
  const body={objectId:station.id,vehicleClass:'motorbike',km:3,reqId:'refill_0001'};
  const before=solo.wallet.balance(),one=await solo.adapters.world.buy('fuel',body);
  assert.equal(one.ok,true);assert.equal(one.fuel.km,3);assert.equal(one.state.vehicles[0].fuel,3);
  assert.deepEqual(await solo.adapters.world.buy('fuel',body),one);
  assert.equal(solo.wallet.balance(),before-one.fuel.amount);
  assert.equal(solo.wallet.history().filter(r=>r.key==='fleet:refill_0001'&&r.direction==='debit').length,1);solo.dispose();
});
test('I1c isolated online bridge preserves the real G9 fuel reply and retries one committed debit',async()=>{
  const f=await fixture(),{solo,game}=f;seedFleet(solo);
  const state=solo.store.get('fleet.state');state.vehicles[0].driverUntil=null;solo.store.set('fleet.state',state);
  const station=content.tables.objects.positions.find(p=>p.kind==='fuel');
  const mounted={type:'motorbike',vehicleId:'vehicle.1',accel:3,speed:10};
  game.pState.pos={x:station.x,z:station.z};game.pState.mounted=mounted;
  const requests=[];let loseReply=true;
  const port=createI1ClientPorts({net:{online:true,economyAccountId:()=> 'bridge_account'}},{
    config:{http:'http://127.0.0.1:1'},session:{account:{id:'bridge_account'},accessToken:async()=>({ok:true,token:'fixture'})},
    fetch:async(url,init)=>{
      const body=JSON.parse(init.body);requests.push({path:new URL(url).pathname,body});
      const {kind,...intent}=body,result=await solo.adapters.world.buy(kind,intent);
      if(loseReply){loseReply=false;throw Error('fixture_response_lost_after_commit');}
      return new Response(JSON.stringify(result));
    },
  });
  const vehicle=createVehicleState({tables:content.tables,state:solo.adapters.fleet.state(),clock:()=>START,
    backend:{transact:port.fleet,refill:body=>port.worldBuy('fuel',{objectId:station.id,vehicleClass:'motorbike',km:body.km,reqId:body.requestId})}});
  vehicle.select(mounted);
  const before=vehicle.snapshot().authoritative.fuel,balance=solo.wallet.balance();
  assert.equal((await vehicle.fuelTank.refill(3)).ok,false);
  assert.equal(vehicle.snapshot().authoritative.fuel,before,'a lost reply cannot optimistically fill the client tank');
  const retry=await vehicle.fuelTank.refill(3);assert.equal(retry.ok,true);
  assert.deepEqual(requests[0],requests[1]);assert.equal(requests[0].path,'/v1/world/buy');
  assert.equal(vehicle.snapshot().authoritative.fuel,retry.state.vehicles[0].fuel);
  assert.equal(solo.wallet.balance(),balance-retry.fuel.amount);
  assert.equal(solo.wallet.history().filter(row=>row.key==='fleet:'+requests[0].body.reqId&&row.direction==='debit').length,1);
  vehicle.dispose();port.dispose();solo.dispose();
});
