await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {performance}=await import('node:perf_hooks');
const {loadTables,seededRandom,createMemorySoloStore}=await import('./harness.mjs');
const sim=await import('../../js/shared/v2/shop_sim.js');
const {createOwnershipState,passiveCap}=await import('../../js/shared/v2/own.js');
const {GAME_DAY_S,V2_CLOCK_EPOCH_MS,vnDay}=await import('../../js/shared/v2/clock.js');
const {streetEventsAt,streetScheduleForDay}=await import('../../js/shared/v2/world/street.js');
const {zoneOf}=await import('../../js/shared/v2/world/objects.js');
const {createSoloWallet}=await import('../../js/v2/solo/wallet.js');
const {createSoloShop4}=await import('../../js/v2/solo/shop4.js');
const demandUrl=new URL('../../js/shared/v2/world/shop_demand.js',import.meta.url);
const mod=await import(demandUrl.href).catch(error=>{
 if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===demandUrl.href)return {};
 throw error;
});
const tables=loadTables(undefined,['economy','ranks','jobs','houses','shops','fleet','needs','places','events','world_v2','transit_geo']);
const HOUR=GAME_DAY_S*1000/24,atHour=(hour,day=0)=>Math.ceil(V2_CLOCK_EPOCH_MS+(day*24+hour)*HOUR);
const T1=Math.floor(V2_CLOCK_EPOCH_MS+7.5*GAME_DAY_S*1000/24);
const lot={id:'lot.k1.f01',kind:'front',zone:'k1'};
const args={placeKind:'front',shopType:'banh_mi',gameHour:7.5,weather:'clear'};
const body=(kind,args={})=>({kind,requestId:crypto.randomUUID(),...args});
function ruleState(at=T1){
 let state=createOwnershipState(tables,{solo:true,lots:[lot],accounts:{solo:{wallet:100000000,shopLevel:4,rank:'chu',deviceId:'solo'}}});
 for(const [kind,args]of [['claim',{lotId:lot.id,hold:'rent'}],['menu',{lotId:lot.id,shopType:'banh_mi',price:sim.basePrice(tables,'banh_mi')}],['restock',{lotId:lot.id,quantity:100}],['open',{lotId:lot.id}]]){
  const result=sim.applyShopIntent(tables,state,'solo',body(kind,args),{now:at});assert.equal(result.ok,true,result.code);state=result.state;
 }
 return state;
}
function soloFixture({demand,at=atHour(7),adapter}={}){
 const local=structuredClone(tables);local.shops.lots=[lot];
 const store=createMemorySoloStore();let now=at;
 const wallet=createSoloWallet({store,tables:local,now:()=>now});
 for(let i=0;i<12;i++)assert.equal(wallet.credit('sevd_fund_'+i,1500000).ok,true);
 const shop=createSoloShop4({store,wallet,tables:local,now:()=>now,demand,adapter,
  soState:()=>({learned:true}),position:()=>({at:now,room:'shop4:'+lot.id})});
 const cmd=(kind,args={})=>{const result=shop.command(body(kind,args));assert.equal(result.ok,true,result.code);return result;};
 cmd('claim',{lotId:lot.id,hold:'rent'});cmd('menu',{lotId:lot.id,shopType:'banh_mi',price:sim.basePrice(local,'banh_mi')});
 cmd('restock',{lotId:lot.id,quantity:100});cmd('open',{lotId:lot.id});
 return {store,shop,cmd,setNow:value=>now=value,view:()=>shop.state().places[0]};
}

test('SEVd street event raises shop customers in its zone',()=>{
 const d=mod.lotShopDemand?.(tables,lot,T1)??1;
 const c0=sim.customersPerGameHour(tables,args),c1=sim.customersPerGameHour(tables,{...args,demand:d});
 assert.ok(c1>c0,'SEVd demand not applied: '+c1+' <= '+c0);
 assert.equal(d,1.2);assert.equal(c0,12);assert.equal(c1,c0*1.2);
 assert.ok(streetEventsAt(tables,'K1',T1).some(e=>e.type==='mua_rao'));
});

test('SEVd event flags use the maximum demand and reject malformed or unknown occurrences',()=>{
 assert.equal(typeof sim.eventShopDemand,'function','SEVd event demand rule missing');
 const eventTable={rows:[{id:'busy',effects:{shopDemand:true}},{id:'ordinary',effects:{shopDemand:false}},{id:'truthy',effects:{shopDemand:1}}]};
 assert.equal(sim.eventShopDemand(eventTable,[]),1);
 for(const value of [null,undefined,{},'busy'])assert.equal(sim.eventShopDemand(eventTable,value).code,'invalid_event_demand');
 assert.equal(sim.eventShopDemand({},[]).code,'invalid_event_demand');
 assert.equal(sim.eventShopDemand(eventTable,[{type:'ordinary'},{type:'truthy'}]),1);
 assert.equal(sim.eventShopDemand(eventTable,[{type:'busy'},{type:'busy'},{type:'ordinary'}]),1.2);
 for(const occurrence of [{type:'missing'},null,{}])assert.equal(sim.eventShopDemand(eventTable,[{type:'busy'},occurrence]).code,'unknown_event_type');
 assert.equal(sim.PROPOSALS.streetEventDemand,1.2);assert.ok(sim.PROPOSALS.streetEventDemand-1<tables.economy.modifierCap);
});

test('SEVd demand validation and capacity apply to every shop type',()=>{
 for(const demand of [NaN,Infinity,-Infinity,0,.99,1.200001,null,'1.2',{}])
  assert.equal(sim.customersPerGameHour(tables,{...args,demand}),0,String(demand));
 for(const placeKind of ['cart','stall','front'])for(const shopType of Object.keys(sim.SHOP_TYPE_META)){
  const input={...args,placeKind,shopType},base=sim.customersPerGameHour(tables,input);
  assert.equal(sim.customersPerGameHour(tables,{...input,demand:1.2}),base*1.2);
  assert.equal(sim.customersPerGameHour(tables,{...input,demand:1.2,decor:100,reputation:100,priceFactor:.8}),tables.shops.places.find(p=>p.id===placeKind).customersPerGameHour);
 }
});

test('SEVd sales and till rise during the event; invalid demand leaves state untouched',()=>{
 const state=ruleState(),snapshot=JSON.stringify(state),flow={from:T1,until:sim.shopIntervalEnd(T1,atHour(8)),aggregateTill:0,earnedPassive:0,shopEarned:0};
 const plain=sim.shopIncomeStep(tables,state,'solo',lot.id,flow);
 const busy=sim.shopIncomeStep(tables,state,'solo',lot.id,{...flow,demand:mod.lotShopDemand?.(tables,lot,T1)??1});
 assert.equal(plain.ok,true,plain.code);assert.equal(busy.ok,true,busy.code);
 assert.ok(busy.sold>plain.sold,'SEVd event must sell more stock');assert.ok(busy.amount>plain.amount,'SEVd event must credit more till');
 for(const demand of [NaN,Infinity,0,.99,1.200001,null,'1.2']){
  assert.equal(sim.shopIncomeStep(tables,state,'solo',lot.id,{...flow,demand}).code,'invalid_demand');
  assert.equal(sim.shopIncomeStep(tables,null,'solo',lot.id,{demand}).code,'invalid_demand');
 }
 assert.equal(JSON.stringify(state),snapshot);
 assert.equal(JSON.stringify(sim.shopIncomeStep(tables,state,'solo',lot.id,{...flow,demand:1})),JSON.stringify(plain));
});

test('SEVd a non-demand event and the event end keep ordinary traffic',()=>{
 assert.equal(typeof mod.lotShopDemand,'function','SEVd lot demand rule missing');
 const control=streetScheduleForDay(tables,'K1',4).find(e=>e.type==='xe_chet_may');assert.ok(control);
 const at=atHour((control.startHour+control.endHour)/2,4);
 assert.ok(streetEventsAt(tables,'K1',at).some(e=>e.type==='xe_chet_may'));
 for(const time of [at,atHour(6.99),atHour(9),atHour(9.01)]){
  const demand=mod.lotShopDemand(tables,lot,time);assert.equal(demand,1);
  assert.equal(sim.customersPerGameHour(tables,{...args,demand}),sim.customersPerGameHour(tables,args));
 }
 const state=ruleState(at),flow={from:at,until:sim.shopIntervalEnd(at,at+HOUR),aggregateTill:0,earnedPassive:0,shopEarned:0};
 assert.deepEqual(sim.shopIncomeStep(tables,state,'solo',lot.id,{...flow,demand:mod.lotShopDemand(tables,lot,at)}),sim.shopIncomeStep(tables,state,'solo',lot.id,flow));
 assert.equal(mod.lotShopDemand(tables,lot,atHour(7)),1.2);
 assert.equal(mod.lotShopDemand(tables,lot,atHour(8.99)),1.2);
});

test('SEVd zones follow fronts, the unique stall venue and actual cart position',()=>{
 assert.equal(typeof mod.lotEventZone,'function','SEVd lot zone rule missing');
 for(let z=1;z<=8;z++)assert.equal(mod.lotEventZone(tables,{kind:'front',zone:'k'+z}),'K'+z);
 assert.equal(mod.lotEventZone(tables,{kind:'stall',zone:'cho_sat'}),'K3');
 for(const zone of tables.transit_geo.zones){
  const [x,z]=zone.seeds[0],cart={id:'lot.k1.cart_solo_1',kind:'cart',zone:'k1',position:{x,z}};
  assert.equal(mod.lotEventZone(tables,cart),zoneOf(tables,x,z));
 }
 for(const value of [null,{}, {kind:'front',zone:'K1'},{kind:'front',zone:'k9'},{kind:'hq',zone:'k1'},{id:'lot.hq.f01',kind:'front',zone:'k1'},
  {kind:'cart',zone:'k1'},{kind:'cart',position:{x:tables.transit_geo.playRadiusM+1,z:0}}])assert.equal(mod.lotEventZone(tables,value),null);
 const missing=structuredClone(tables);missing.places.special=[];
 assert.equal(mod.lotEventZone(missing,{kind:'stall',zone:'cho_sat'}),null);
 missing.places.special=[{id:'cho_sat_a',zone:'K3'},{id:'cho_sat_b',zone:'K4'}];
 assert.equal(mod.lotEventZone(missing,{kind:'stall',zone:'cho_sat'}),null);
 assert.equal(mod.lotShopDemand(tables,{kind:'hq'},T1),1);
});

test('SEVd provider is frozen, synchronous and reports each fallback code once without throwing',()=>{
 assert.equal(typeof mod.createLotDemand,'function','SEVd provider missing');
 const seen=[],provider=mod.createLotDemand(tables,{onError:code=>seen.push(code)});
 assert.ok(Object.isFrozen(provider));assert.equal(provider(lot,T1),1.2);
 for(let i=0;i<3;i++)assert.equal(provider(lot,NaN),1);
 assert.deepEqual(seen,['invalid_event_time']);
 for(const missing of [undefined,null,{}, {events:tables.events},{world_v2:tables.world_v2}]){
  const errors=[],fallback=mod.createLotDemand(missing,{onError:code=>errors.push(code)});
  for(let i=0;i<3;i++)assert.equal(fallback(lot,T1),1);
  assert.equal(errors.length,1);
 }
 const throwing=mod.createLotDemand(tables,{onError:()=>{throw Error('observer failed');}});
 assert.equal(throwing(lot,NaN),1);
 const malformed=mod.createLotDemand({...tables,get events(){throw Error('unavailable');}},{onError:()=>{throw Error('observer failed');}});
 assert.equal(malformed(lot,T1),1);
 const other=mod.createLotDemand({...tables,world_v2:{streetSeed:'wrong'}},{onError:()=>{}});assert.equal(other(lot,T1),1);
});

test('SEVd solo accrual samples each hour and counter traffic uses command time',()=>{
 const samples=[],plain=soloFixture(),busy=soloFixture({demand:(value,time)=>{samples.push({lot:structuredClone(value),time});return 1.2;}});
 plain.setNow(atHour(9));busy.setNow(atHour(9));
 const ordinary=plain.view(),event=busy.view();assert.ok(event.till>ordinary.till,'SEVd solo provider must increase till');
 assert.ok(event.stock[0].quantity<ordinary.stock[0].quantity);
 assert.deepEqual(samples.map(s=>s.time),[atHour(7),atHour(8)]);assert.ok(samples[1].lot.stock[0].quantity<samples[0].lot.stock[0].quantity);
 let observed;
 const adapter={menuFor:()=>['test_food'],makeCounterTask:input=>{observed=input;return {jobId:input.jobId,mode:'counter',rank:'chu',durationS:240,orders:[]};}};
 const counter=soloFixture({at:T1,adapter,demand:(value,time)=>{assert.equal(value.id,lot.id);assert.equal(time,T1);return 1.2;}});
 counter.cmd('counter_start',{lotId:lot.id});assert.equal(observed.customers,12*1.2);
 const actual=soloFixture({demand:mod.createLotDemand?.(tables)});actual.setNow(atHour(9));assert.equal(actual.view().till,event.till);
});

test('SEVd 30-day schedule parity across server and solo table shapes',t=>{
 assert.equal(typeof mod.createLotDemand,'function','SEVd provider missing');
 const errors=[],serverTables=Object.fromEntries(['economy','shops','fleet','jobs','places','events','world_v2','transit_geo'].map(key=>[key,tables[key]]));
 const server=mod.createLotDemand(serverTables,{onError:code=>errors.push(code)}),solo=mod.createLotDemand(tables,{onError:code=>errors.push(code)});
 let calls=0,boosted=0;
 for(let day=0;day<30;day++)for(let hour=0;hour<24;hour++)for(let z=1;z<=8;z++){
  const time=atHour(hour+.5,day),value={kind:'front',zone:'k'+z};
  const expected=streetScheduleForDay(tables,'K'+z,day).some(e=>e.startHour<=hour+.5&&hour+.5<e.endHour&&tables.events.rows.find(r=>r.id===e.type).effects.shopDemand===true)?1.2:1;
  assert.equal(server(value,time),expected);assert.equal(solo(value,time),expected);calls++;if(expected===1.2)boosted++;
 }
 assert.deepEqual(errors,[]);assert.ok(boosted>0);t.diagnostic('SEVD_PARITY '+JSON.stringify({days:30,zones:8,hours:24,calls,boosted,onError:0}));
});

test('SEVd 200 seeded states preserve capacity, till and daily passive bounds',t=>{
 const random=seededRandom(217),base=ruleState(),day=vnDay(T1),cap=passiveCap(tables,sim.shopAccount(base,'solo'),day);
 for(let i=0;i<200;i++){
  const state=structuredClone(base),till=Math.floor(random()*(cap+1)),earned=Math.floor(random()*(cap+1));state.lots[lot.id].till=till;
  const result=sim.shopIncomeStep(tables,state,'solo',lot.id,{from:T1,until:sim.shopIntervalEnd(T1,atHour(8)),demand:1.2,aggregateTill:till,earnedPassive:earned,shopEarned:earned});
  assert.equal(result.ok,true,result.code);assert.ok(result.state.lots[lot.id].till<=cap);assert.ok(earned+result.amount<=cap);
  const customers=sim.customersPerGameHour(tables,{...args,demand:1.2,decor:random()*3,reputation:random()*3,priceFactor:.8+random()*.4});
  assert.ok(customers<=tables.shops.places.find(p=>p.id==='front').customersPerGameHour);
 }
 let state=structuredClone(base),earned=0;state.lots[lot.id].stock=[{id:'banh_mi',quantity:10000}];
 const until=T1+86400000;
 for(let from=T1;from<until;){
  const end=sim.shopIntervalEnd(from,until),step=sim.shopIncomeStep(tables,state,'solo',lot.id,{from,until:end,demand:1.2,aggregateTill:state.lots[lot.id].till,earnedPassive:earned,shopEarned:earned});
  assert.equal(step.ok,true,step.code);earned+=step.amount;state=structuredClone(step.state);assert.ok(earned<=cap);assert.ok(state.lots[lot.id].till<=cap);from=end;
  if(vnDay(from)!==day)break;
 }
 t.diagnostic('SEVD_BOUNDS '+JSON.stringify({states:200,cap,earned,till:state.lots[lot.id].till}));
});

test('SEVd ten thousand lot demand calls stay within the CPU budget',t=>{
 assert.equal(typeof mod.lotShopDemand,'function','SEVd lot demand rule missing');
 const start=performance.now();let total=0;for(let i=0;i<10000;i++)total+=mod.lotShopDemand(tables,lot,T1);
 const elapsedMs=performance.now()-start;assert.ok(Math.abs(total-12000)<1e-6);assert.ok(elapsedMs<1500,'SEVd 10000 calls took '+elapsedMs+' ms');
 t.diagnostic('SEVD_PERF '+JSON.stringify({calls:10000,elapsedMs}));
});
