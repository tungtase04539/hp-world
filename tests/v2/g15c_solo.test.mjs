import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { purchaseEligibility, quote } from '../../js/shared/v2/world/objects.js';
import { validateBusEvent } from '../../js/shared/v2/bus_events.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as E } from '../../js/shared/v2/clock.js';
const read = name => JSON.parse(fs.readFileSync(new URL(`../../content/v2/${name}.json`, import.meta.url)));
const load = () => import('../../js/v2/solo/world.js');
function fixture() {
  // The exact G15a b/c vector geometry, with real G0 prices/rules/wallet.
  const positions = [{ id:'stop.k1.test',kind:'bus_stop',x:0,z:0,yaw:0 },{ id:'ferry.ben_binh.south',kind:'ferry',x:0,z:0,yaw:0 },...['tea_stall','vending','public_tap','fuel'].map((kind,i)=>({id:`obj.${kind}.k1.01`,kind,x:100+i*30,z:10,yaw:0}))];
  return { economy:read('economy'), needs:read('needs'), events:read('events'), objects:{...read('objects'),positions}, transit:{...read('transit'),routes:[{id:'01',stops:['stop.k1.test','stop.k1.other'],fare:7000,headwayGameMinutes:30}],positions:[{id:'stop.k1.test',kind:'bus_stop',routes:['01']}],ferry:{fare:5000,route:[[0,0],[0,-40],[-12,-113],[0,-186],[0,-226]]}},transit_geo:{playRadiusM:1588,zones:[{id:'K1',seeds:[[0,0]]},{id:'K2',seeds:[[20,0]]}],routes:[{id:'01',drivePath:[[0,0],[1250,0],[1250,1250],[0,1250],[0,0]],halts:[{stopId:'stop.k1.test',haltArcM:0},{stopId:'stop.k1.other',haltArcM:2500}]}],stops:[{id:'stop.k1.test',stopZone:{c:[0,0],u:[1,0],hu:3,hn:1.25}}],ferry:{south:{pontoon:{c:[0,0],u:[1,0],hu:8,hn:2.5}},north:{pontoon:{c:[0,-226],u:[1,0],hu:8,hn:2.5}}},objects:positions.filter(p=>!['bus_stop','ferry'].includes(p.kind)).map(p=>({...p,interaction:{x:p.x,z:p.z+(p.kind==='vending'?1.2:0),radiusM:{vending:1.2,public_tap:1,tea_stall:1.5,fuel:8}[p.kind]}}))},world_v2:{busesPerRoute:{'01':5},streetSeed:'v2-street-events',bus:{dwellS:20,rampS:4,run24Hours:true},vending:[{id:'water',price:8000},{id:'tea',price:10000},{id:'juice',price:12000}],fuel:{classMap:{motorbike:'motorbike',car:'car',small_truck:'small_truck',ba_gac:'motorbike',container_tractor:null}},ferryService:{boats:2,cruiseMs:2.6,dockS:45,crossingS:87,openGameHour:5,closeGameHour:22}} };
}
function memory() { const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}; }
async function setup({tables=fixture(),storage=memory(),walletWrap=w=>w,fuel,emit}={}) {
  const {createSoloWorld}=await load();const store=createLocalSoloStore({storage}),wallet=createSoloWallet({store,tables,now:()=>E});let pos={x:100,z:10},vehicle='car',time=E;
  const world=createSoloWorld({tables,store,wallet:walletWrap(wallet),nowMs:()=>time,player:{pos:()=>pos,vehicleClass:()=>vehicle},fuel,emit});
  return {world,store,wallet,tables,storage,move:p=>pos=p,time:t=>time=t,vehicle:v=>vehicle=v};
}
const req=(kind,objectId,extra={})=>({kind,objectId,reqId:'request_123',...extra});
// Independent fake of the online first-attempt HTTP contract: G15a eligibility,
// authoritative actor/time, then quote; fuel delegates, no invented needs values.
function onlineContractFake(tables,request,actor,now) {
  const r=purchaseEligibility(tables,request,actor,now);if(!r.ok)return r;
  return request.kind==='fuel'?{ok:true,delegated:true}:quote(tables,request.kind,{objectId:request.objectId,itemId:request.itemId});
}
test('G15c solo world matches G15a online action vectors and exact HTTP keys',async()=>{
  const open=E+GAME_DAY_S*5/24*1000;
  const vectors=[
    ['bus dwell boundary',req('bus','stop.k1.test',{routeId:'01',busIndex:0}),{x:3,z:1.25},E-1,true],
    ['bus outside stop',req('bus','stop.k1.test',{routeId:'01',busIndex:0}),{x:3.000001,z:0},E-1,false],
    ['bus just departed',req('bus','stop.k1.test',{routeId:'01',busIndex:0}),{x:0,z:0},E,false],
    ['bus index range',req('bus','stop.k1.test',{routeId:'01',busIndex:5}),{x:0,z:0},E-1,false],
    ['bus wrong route',req('bus','stop.k1.test',{routeId:'02',busIndex:0}),{x:0,z:0},E-1,false],
    ['north deck allowed',req('ferry','ferry.ben_binh.south',{pier:'north'}),{x:8,z:-223.5},Math.ceil(open+87000),true],
    ['deck outside',req('ferry','ferry.ben_binh.south',{pier:'north'}),{x:8.000001,z:-226},Math.ceil(open+87000),false],
    ['crossing',req('ferry','ferry.ben_binh.south',{pier:'north'}),{x:0,z:-226},Math.ceil(open+86000),false],
    ['ferry closed',req('ferry','ferry.ben_binh.south',{pier:'south'}),{x:0,z:0},E,false],
    ['tea',req('tea','obj.tea_stall.k1.01',{itemId:'tea'}),{x:101.5,z:10},E,true],
    ['tea too far',req('tea','obj.tea_stall.k1.01'),{x:101.500001,z:10},E,false],
    ['vending front',req('vending','obj.vending.k1.01',{itemId:'water'}),{x:130,z:11.2},E,true],
    ['tap boundary',req('tap','obj.public_tap.k1.01'),{x:161,z:10},E,true],
    ['tap too far',req('tap','obj.public_tap.k1.01'),{x:161.000001,z:10},E,false],
    ['fuel boundary',req('fuel','obj.fuel.k1.01',{vehicleClass:'ba_gac',km:1.25}),{x:198,z:10,vehicleClass:'ba_gac'},E,true],
    ['fuel mismatch',req('fuel','obj.fuel.k1.01',{vehicleClass:'car',km:1}),{x:190,z:10,vehicleClass:'ba_gac'},E,false],
    ['fuel exempt',req('fuel','obj.fuel.k1.01',{vehicleClass:'container_tractor',km:1}),{x:190,z:10,vehicleClass:'container_tractor'},E,false],
  ];
  for(const [label,request,actor,now,ok]of vectors){const s=await setup({fuel:async()=>({ok:true})});s.move(actor);s.vehicle(actor.vehicleClass);s.time(now);const online=onlineContractFake(s.tables,request,actor,now),solo=await s.world.buy(request.kind,request);assert.equal(online.ok,ok,label+' online');assert.equal(solo.ok,ok,label+' solo');if(!ok)assert.equal(solo.code,online.code,label);}
  const s=await setup();s.move({x:160,z:10});const valid=req('tap','obj.public_tap.k1.01');
  for(const bad of [null,[],{...valid,reqId:'short'},{...valid,reqId:'A'.repeat(80)},{...valid,reqId:'a'.repeat(81)},{...valid,amount:0},{...valid,routeId:'01'},{...valid,objectId:'not_an_id'},{...valid,kind:'tea'},{...valid,itemId:'tea'}])assert.equal((await s.world.buy('tap',bad)).ok,false,JSON.stringify(bad));
  for(const km of [0,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'1']){const f=await setup({fuel:async()=>({ok:true})});f.move({x:190,z:10});assert.equal((await f.world.buy('fuel',req('fuel','obj.fuel.k1.01',{vehicleClass:'car',km}))).ok,false);}
});

test('G15c durable receipts survive reload, 1001 G20 operations, changed funds/location/price and late replay',async()=>{
  const emits=[],s=await setup({emit:(...a)=>emits.push(a)}),body={objectId:'obj.tea_stall.k1.01',reqId:'durable_123'};
  const before=s.wallet.balance(),first=await s.world.buy('tea',body);assert.equal(first.ok,true);assert.equal(s.wallet.balance(),before-3000);assert.equal(emits.length,1);assert.equal(validateBusEvent(...emits[0]),true);
  assert.equal((await s.world.buy('tea',body)).replay,true);assert.equal(emits.length,1);
  for(let i=0;i<1001;i++)assert.equal(s.wallet.debit('other:'+i,1,'solo_debit').ok,true);
  assert.equal(s.wallet.receipt('w15:tea:'+body.objectId+':'+body.reqId),null,'G20 FIFO really evicted the original debit');
  const after=s.wallet.balance(),reload=await setup({storage:s.storage,emit:(...a)=>emits.push(a)});reload.move({x:1500,z:0});reload.time(E+GAME_DAY_S*3*1000);reload.tables.objects.rows.find(r=>r.id==='tea_stall').price=99999;
  const replay=await reload.world.buy('tea',body);assert.equal(replay.replay,true);assert.equal(replay.balance,first.balance);assert.equal(reload.wallet.balance(),after);assert.equal(emits.length,1);
  assert.equal((await reload.world.buy('tea',{...body,itemId:'water'})).code,'request_conflict');assert.equal(reload.wallet.balance(),after);
});

test('G15c bus receipt pins first departure and rejects changed route/index before late replay',async()=>{
  const s=await setup();s.move({x:0,z:0});s.time(E-1);const body={objectId:'stop.k1.test',reqId:'boarding_123',routeId:'01',busIndex:0};
  assert.equal((await s.world.buy('bus',body)).ok,true);const record=Object.values(s.store.get('v2.world.receipts'))[0];assert.equal(record.d,E);assert.match(record.i,/"busIndex":0/);assert.match(record.i,/"routeId":"01"/);
  s.move({x:1500,z:0});s.time(E+GAME_DAY_S*10*1000);assert.equal((await s.world.buy('bus',body)).replay,true);
  for(const change of [{busIndex:1},{routeId:'02'}])assert.equal((await s.world.buy('bus',{...body,...change})).code,'request_conflict');
});

test('G15c tap is free, drink sink emits once, unavailable fuel fails closed and G9 runs outside tx',async()=>{
  let debits=0,events=0;const s=await setup({walletWrap:w=>({...w,debit(...a){debits++;return w.debit(...a);}}),emit:()=>events++});s.move({x:160,z:10});const tap={objectId:'obj.public_tap.k1.01',reqId:'free_tap_123'};
  assert.equal((await s.world.buy('tap',tap)).ok,true);assert.equal((await s.world.buy('tap',tap)).replay,true);assert.equal(debits,0);assert.equal(events,1);
  s.move({x:190,z:10});assert.equal((await s.world.buy('fuel',{objectId:'obj.fuel.k1.01',reqId:'fuel_1234',vehicleClass:'car',km:3})).code,'fuel_unavailable');
  const {createSoloWorld}=await load(),tables=fixture(),baseStore=createLocalSoloStore({storage:memory()});let depth=0,called=0;
  const store={get:baseStore.get,set:baseStore.set,tx(fn){depth++;try{return baseStore.tx(fn);}finally{depth--;}}},wallet=createSoloWallet({tables,store});
  const w=createSoloWorld({tables,store,wallet,nowMs:()=>E,player:{pos:()=>({x:190,z:10}),vehicleClass:()=> 'car'},fuel:async body=>{assert.equal(depth,0);assert.deepEqual(body,{vehicleClass:'car',km:3.75,requestId:'fuel_1234'});called++;return {ok:true,replay:called>1};}});
  const balance=wallet.balance(),body={objectId:'obj.fuel.k1.01',reqId:'fuel_1234',vehicleClass:'car',km:3.75};assert.equal((await w.buy('fuel',body)).ok,true);assert.equal((await w.buy('fuel',body)).replay,true);assert.equal(wallet.balance(),balance);assert.equal(store.get('v2.world.receipts'),undefined);
});

test('G15c thrown refusals roll back reentrant debit and receipt writes; failures emit nothing',async()=>{
  let emissions=0;const s=await setup({walletWrap:w=>({...w,debit(...a){const r=w.debit(...a);assert.equal(r.ok,true);return {ok:false,code:'forced_refusal'};}}),emit:()=>emissions++});const before=s.wallet.balance();
  const r=await s.world.buy('tea',{objectId:'obj.tea_stall.k1.01',reqId:'rollback_123'});assert.equal(r.code,'forced_refusal');assert.equal(s.wallet.balance(),before);assert.equal(s.store.get('v2.world.receipts'),undefined);assert.equal(s.wallet.history().length,0);assert.equal(emissions,0);
  const {createSoloWorld}=await load(),base=createLocalSoloStore({storage:memory()}),tables=fixture();
  const store={get:base.get,tx:base.tx,set(k,v){if(k==='v2.world.receipts')throw Error('receipt_write_failed');return base.set(k,v);}},wallet=createSoloWallet({store,tables});const start=wallet.balance();
  const w=createSoloWorld({tables,store,wallet,nowMs:()=>E,player:{pos:()=>({x:100,z:10})},emit:()=>emissions++});assert.equal((await w.buy('tea',{objectId:'obj.tea_stall.k1.01',reqId:'rollback_456'})).code,'world_transaction_failed');assert.equal(wallet.balance(),start);assert.equal(wallet.history().length,0);assert.equal(emissions,0);
});

test('G15c solo insufficient funds and missing shared wallet/store are unavailable without secondary state',async()=>{
  const {createSoloWorld}=await load();assert.equal((await createSoloWorld({tables:fixture()}).buy('tea',{})).code,'solo_unavailable');const s=await setup({walletWrap:w=>({...w,debit:()=>({ok:false,code:'insufficient_funds'})})});assert.equal((await s.world.buy('tea',{objectId:'obj.tea_stall.k1.01',reqId:'poor_1234'})).code,'insufficient_funds');assert.equal(s.store.get('v2.world.receipts'),undefined);
});
