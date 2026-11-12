import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fixture,front,fakeCounter} from '../../tests/v2/fixtures/g8_server.mjs';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {basePrice,customersPerGameHour} from '../../js/shared/v2/shop_sim.js';
import {loadTables,createMemorySoloStore} from '../../tests/v2/harness.mjs';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloShop4} from '../../js/v2/solo/shop4.js';
const demandUrl=new URL('../../js/shared/v2/world/shop_demand.js',import.meta.url);
const mod=await import(demandUrl.href).catch(error=>{
 if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===demandUrl.href)return {};
 throw error;
});
const HOUR=GAME_DAY_S*1000/24,atHour=hour=>Math.ceil(V2_CLOCK_EPOCH_MS+hour*HOUR);
const T1=Math.floor(V2_CLOCK_EPOCH_MS+7.5*GAME_DAY_S*1000/24);
const tables=loadTables(undefined,['economy','ranks','jobs','houses','shops','fleet','needs','places','events','world_v2','transit_geo']);
async function prepare(t,options={},at=atHour(7)){
 const f=await fixture(t,options);f.setNow(at);const id=await f.account();
 for(let i=0;i<3;i++)await f.cmd(id,'upgrade');
 await f.cmd(id,'claim',{lotId:front,hold:'rent'});
 await f.cmd(id,'menu',{lotId:front,shopType:'banh_mi',price:basePrice(f.tables,'banh_mi')});
 await f.cmd(id,'restock',{lotId:front,quantity:100});await f.cmd(id,'open',{lotId:front});
 return {...f,id,view:async()=>(await f.shop.state(id)).places.find(l=>l.id===front)};
}
function solo(tables,demand){
 const store=createMemorySoloStore();let now=atHour(7),serial=0;
 const wallet=createSoloWallet({store,tables,now:()=>now});
 for(let i=0;i<30;i++)assert.equal(wallet.credit('sevd_solo_fund_'+i,1500000).ok,true);
 const shop=createSoloShop4({tables,store,wallet,now:()=>now,demand});
 const command=(kind,args={})=>{const result=shop.command({kind,requestId:'sevd_request_'+(++serial),...args});assert.equal(result.ok,true,result.code);};
 for(let i=0;i<3;i++)command('upgrade');
 command('claim',{lotId:front,hold:'rent'});command('menu',{lotId:front,shopType:'banh_mi',price:basePrice(tables,'banh_mi')});
 command('restock',{lotId:front,quantity:100});command('open',{lotId:front});
 return {shop,setNow:value=>now=value};
}

test('SEVd authority accrual credits more through demand and matches solo',async t=>{
 let ordinary,event,serverCredit,soloEvent,soloEarned,eventCap;
 const calls=[];
 await t.test('ordinary accrual',async t=>{
  const plain=await prepare(t);plain.setNow(atHour(9));ordinary=await plain.view();
 });
 await t.test('event demand accrual',async t=>{
  const busy=await prepare(t,{demand:(lot,time)=>{calls.push({lot:structuredClone(lot),time});return 1.2;}});
  busy.setNow(atHour(9));event=await busy.view();eventCap=(await busy.shop.state(busy.id)).cap;
  const local=structuredClone(tables);local.shops.lots=busy.tables.shops.lots;
  const single=solo(local,()=>1.2);single.setNow(atHour(9));soloEvent=single.shop.state().places.find(l=>l.id===front);
  soloEarned=single.shop.passive.load().earned;
  serverCredit=Number((await busy.db.one('SELECT sum(amount) AS amount FROM v2_shop4_passive_days WHERE lot_id=$1',[front])).amount);
 });
 assert.ok(event.till>ordinary.till,'SEVd authority demand not applied: '+event.till+' <= '+ordinary.till);
 assert.ok(event.stock[0].quantity<ordinary.stock[0].quantity);
 assert.deepEqual(calls.map(c=>c.time),[atHour(7),atHour(8)]);assert.ok(calls[1].lot.stock[0].quantity<calls[0].lot.stock[0].quantity);
 assert.ok(event.till<=eventCap);
 for(const key of ['till','stock','reputation','customerRemainder'])assert.deepEqual(soloEvent[key],event[key],key);
 assert.equal(serverCredit,event.till);assert.equal(soloEarned,serverCredit);
 t.diagnostic('SEVD_HOST_PARITY '+JSON.stringify({plainTill:ordinary.till,eventTill:event.till,serverCredit,soloTill:soloEvent.till,steps:calls.length}));
});

test('SEVd authority counter receives demand at command time',async t=>{
 let observed;const calls=[];
 const adapter={...fakeCounter,makeCounterTask:input=>{observed=input;return fakeCounter.makeCounterTask(input);}};
 const f=await prepare(t,{adapter,demand:(lot,time)=>{calls.push([lot.id,time]);return 1.2;}},T1);
 f.positions.set(f.id,{at:T1,room:'shop4:'+front});const result=await f.cmd(f.id,'counter_start',{lotId:front});
 assert.equal(result.ok,true);assert.equal(observed.customers,customersPerGameHour(f.tables,{placeKind:'front',shopType:'banh_mi',gameHour:7.5})*1.2);
 assert.deepEqual(calls,[[front,T1]]);
});

test('SEVd authority consumes real scheduled demand and ordinary events stay neutral',async t=>{
 assert.equal(typeof mod.createLotDemand,'function','SEVd provider missing');
 const errors=[],demand=mod.createLotDemand(tables,{onError:code=>errors.push(code)});
 const f=await prepare(t,{demand});f.setNow(atHour(9));const event=await f.view();assert.ok(event.till>0);
 const local=structuredClone(tables);local.shops.lots=f.tables.shops.lots;
 const single=solo(local,demand);single.setNow(atHour(9));const soloEvent=single.shop.state().places.find(l=>l.id===front);
 assert.equal(event.till,soloEvent.till);assert.deepEqual(event.stock,soloEvent.stock);assert.deepEqual(errors,[]);
 assert.equal(demand({id:front,kind:'front',zone:'k1'},atHour(9)),1);
});

test('SEVd V2 gate retains the existing feature boundary and host composition hooks',async()=>{
 const {register}=await import('../src/game/v2/features/shop4.js');
 await register(new Proxy({},{get(){throw Error('off gate accessed app');}}),{enabled:false});
 const feature=fs.readFileSync(new URL('../src/game/v2/features/shop4.js',import.meta.url),'utf8');
 assert.match(feature,/demand:createLotDemand\(/,'SEVd feature demand provider missing');
 assert.match(feature,/loadWorldTables\(/);assert.match(feature,/shop4WorldTables/);
 const integration=fs.readFileSync(new URL('../../js/v2/integration/solo.js',import.meta.url),'utf8');
 assert.match(integration,/demand:createLotDemand\(tables\)/,'SEVd solo composition provider missing');
});
