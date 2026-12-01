import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {guest,connectPlayer,post,sleep} from './core_util.mjs';
import {whenI1Ready,i1Server} from '../src/game/v2/integration/server.js';
import {loadShop4Tables} from '../src/game/shop4.js';
import {ledger} from '../src/game/quest3_store.js';
import {SHOP_GEOMETRY_DATA as D7,shopGeometryDataProblem} from '../../js/v2/shop_geometry_data.js';
import {createShopGeometry} from '../../js/v2/shop_geometry.js';
import {stallLotMap,stallSlots} from '../../js/interior/special/layout.js';
import {DATA as MARKET} from '../../js/interior/special/data_chosat.js';
import {specialPlaceById} from '../../js/interior/special/places.js';
import {validateRuleTable,validId} from '../../js/shared/v2/index.js';
import {cartPlacementOk} from '../../js/shared/v2/own.js';
import {shopFingerprint} from '../../js/shared/v2/shop_sim.js';
import {S2C} from '../../js/shared/protocol.js';
import {qPos,dqPos} from '../../js/shared/quant.js';
import {SIDEWALK_TOP} from '../../js/xsection.js';

const root=fileURLToPath(new URL('../../',import.meta.url));
const sha=value=>createHash('sha256').update(value).digest('hex');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const catalog=()=>JSON.parse(read('content/v2/shop_world.json'));
const sourceFiles=['content/v2/shop_world.json','content/v2/shops.json','js/shared/v2/world/shop_catalog.js',
  'server/src/game/v2/shop_world.js','server/src/game/v2/features/a_shop_world.js','server/src/game/v2/features/shop4.js',
  'server/src/main.js','server/src/api/shop4.js','server/src/api/interiors.js','server/src/game/v2/registry.js',
  'js/v2/shop_geometry.js','js/v2/shop_geometry_data.js','js/interior/special/layout.js','js/interior/special/places.js',
  'js/interior/special/data_chosat.js','js/world.js','server/package-lock.json','server/test/nx151_shop_world.test.js'];
const identities=()=>Object.fromEntries(sourceFiles.map(p=>[p,fs.existsSync(path.join(root,p))?sha(read(p)):null]));
const evidence={schema:'nx151-evidence/1',startedAt:new Date().toISOString(),sourceHashes:identities(),
  authoredSources:{fronts:D7.provenance.sources[0].sha256,cartHotspots:D7.provenance.sources[1].sha256,layouts:MARKET.sourceHashes['layouts.json']},
  routes:[],replays:[],checks:[]};
evidence.sourceSha256=sha(JSON.stringify(evidence.sourceHashes));
function save(){
  if(process.env.OUT){
    const bytes=JSON.stringify(evidence,null,2)+'\n';
    assert.ok(Buffer.byteLength(bytes)<262144,'bounded, credential-free route evidence');
    fs.writeFileSync(path.join(process.env.OUT,'nx151-evidence.json'),bytes);
  }
}
const moduleRequired=async p=>{
  assert.equal(fs.existsSync(path.join(root,p)),true,'NX151 must publish '+p);
  return import(new URL('../../'+p,import.meta.url));
};
const liveModule=()=>moduleRequired('server/src/game/v2/shop_world.js');
const catalogModule=()=>moduleRequired('js/shared/v2/world/shop_catalog.js');
const config=enabled=>({...testConfig({TRANSPORT:'uws',INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',RELOCATE_RADIUS_M:'0'}),v2:{enabled}});
async function until(predicate,label,ms=5000){
  const deadline=performance.now()+ms;
  while(performance.now()<deadline){if(await predicate())return;await sleep(20);}
  assert.fail(label+' timed out');
}
let serial=0;
const intent=(kind,args={})=>({kind,requestId:'nx151_'+String(++serial).padStart(8,'0'),...args});
const balance=async(db,id)=>Number((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance??0);
const receipts=async(db,id)=>Number((await db.one('SELECT count(*)::int n FROM v2_shop4_commands WHERE account_id=$1',[id])).n);
const moneyRows=async(db,id)=>(await db.query('SELECT id,idempotency_key,source,amount,balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id',[id])).rows;
function routeRecord(actor,url,body,reply){
  const result={actor,url,kind:body.kind??body.action,requestId:body.requestId??null,status:reply.status,
    responseSha256:sha(shopFingerprint(reply.body)),ok:reply.body.ok??null,lotId:reply.body.lotId??body.lotId??null,
    error:reply.body.error??reply.body.code??null};
  evidence.routes.push(result);return result;
}

// Deliberately first: this is a normal live boot on the unchanged base too.
// Its red assertion must be the real HTTP placement refusal with absent geometry,
// never a missing-module import or an alternate feature graph.
test('NX151 normal FEATURES + I1: real HTTP cart, stall/interior/counter, scheduled front offer and durable replays',
  {timeout:180000},async t=>{
  // Label the shop transaction's wall clock explicitly. The existing interior
  // position callback samples Date.now after its database awaits; a fixed test
  // epoch keeps that sample in the transaction's time window. WS validation,
  // network transport and the registered queue timer keep their real clocks.
  const shopEpoch=Date.now();
  t.mock.timers.enable({apis:['Date'],now:shopEpoch});
  evidence.fixtureClock={source:'node:test MockTimers Date only',shopEpoch,httpStepMs:1000,
    wsClock:'performance.timeOrigin + performance.now',schedulerClock:'real setInterval',
    purpose:'stable shop transaction/interior sample epoch; no production clock changes'};
  const s=await bootTestServer({}, {config:config(true)}),clients=[];
  let heartbeat;
  t.after(async()=>{
    clearInterval(heartbeat);
    for(const who of clients)await who.c.terminate();
    await s.app.stop('nx151_routes');
    evidence.stoppedTimers=s.app.timers.count;save();
  });
  await whenI1Ready(s.app);
  const geometry=s.app.has('shop4Geometry')?s.app.get('shop4Geometry'):null;
  const health=await (await fetch(s.game+'/healthz')).json();
  assert.equal(health.transport,'uws');
  evidence.boot={transport:health.transport,
    linked:i1Server(s.app).linked,hasTables:s.app.has('shop4WorldTables'),hasGeometry:!!geometry,
    registeredGeometry:geometry?.diagnostics??null};
  const rules=loadShop4Tables(),hall=specialPlaceById('cho_sat_hall').door;
  const actors=[await guest(s,'NxCart'),await guest(s,'NxStall'),await guest(s,'NxCustomer')];
  assert.equal(new Set(actors.map(a=>a.account.id)).size,3);
  // Bounded prerequisites, completed BEFORE capture. Real ledger writes obey
  // its ordinary 1.5m credit ceiling. No holders, queues, offers, command
  // receipts or geometry/provider results are inserted by this fixture.
  const funding=[rules.shops.places.find(p=>p.id==='front').buy+rules.shops.places.find(p=>p.id==='cart').buy+100000,100000,0];
  for(const [i,auth]of actors.entries()){
    let remaining=funding[i],n=0;
    while(remaining){const amount=Math.min(1500000,remaining);await s.app.db.tx(q=>ledger(q,auth.account.id,`nx151_fixture:${i}:${++n}`,'fixture',amount));remaining-=amount;}
    if(i<2)await s.app.db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0) ON CONFLICT(account_id,job_id) DO UPDATE SET level=7,xp=0",[auth.account.id]);
    const p=i===0?{x:-6,z:57.5}:hall;
    await s.app.db.query('UPDATE characters SET pos_x=$1,pos_z=$2,yaw=0 WHERE account_id=$3',[p.x,p.z,auth.account.id]);
  }
  // One prerequisite recipe is confirmed by the existing G16 authority,
  // before capture; no replacement menu/task/food provider is installed.
  const dish=JSON.parse(read('content/v2/foods.json')).rows.find(f=>f.id==='tra_da');
  for(const [kind,stamp]of [['find','tim'],['taste','nem'],['cook','hoc']]){
    const r=await s.app.get('so').confirm(actors[1].account.id,dish.soId,{kind,stamp});assert.equal(r.changed,true);
  }
  for(const [i,auth]of actors.entries()){
    const who=await connectPlayer(s,'NxActor'+i,{auth});clients.push(who);
    await who.c.op(S2C.SNAPSHOT);
    who.session=s.app.get('sessions').byAccount.get(auth.account.id);
    who.send=()=>who.c.state({x:who.welcome.spawn.x,z:who.welcome.spawn.z,clientMs:Math.floor(s.app.nowMs())&65535});
    const expected=i===0?{x:-6,z:57.5}:hall;
    assert.deepEqual([who.welcome.spawn.x,who.welcome.spawn.z],[dqPos(qPos(expected.x)),dqPos(qPos(expected.z))],'trusted saved spawn retained at protocol precision');
    who.send();await until(()=>who.session.lastAcceptT>=who.session.connectedAt,'real Validator accepts STATE');
    assert.equal(who.session.v.pending,false);assert.equal(who.session.v.extraFlags,0);
  }
  heartbeat=setInterval(()=>{for(const who of clients)who.send();},300);
  evidence.prerequisites={beforeCapture:true,funding,creditChunkMax:1500000,rank:{legacyJob:'quancoc',level:7,actors:[0,1]},
    recipe:{actor:1,soId:dish.soId,writer:'existing so.confirm',stamps:['tim','nem','hoc']},
    positions:clients.map((w,i)=>({actor:i,source:'saved character spawn + real WS STATE/Validator',x:w.session.entity.x,z:w.session.entity.z,
      connectedAt:w.session.connectedAt,lastAcceptT:w.session.lastAcceptT,extraFlags:w.session.v.extraFlags})),completedAt:new Date().toISOString()};
  evidence.captureStartedAt=new Date().toISOString();
  if(geometry){
    assert.equal(geometry.diagnostics.netBuilds,0);assert.equal(geometry.diagnostics.delegateBuilds,0);
    const door=geometry.lotDoor(rules.shops.lots[0].id);assert.equal(door.x,hall.x);assert.equal(door.z,hall.z);
    assert.equal(geometry.diagnostics.netBuilds,0);assert.equal(geometry.diagnostics.delegateBuilds,0);
  }
  let httpTick=0;
  async function call(actor,body,url='/v1/shop4/command'){
    // Advance between requests so the real HTTP limiter can refill. Date stays
    // fixed throughout each transaction and its awaited interior lookup.
    t.mock.timers.setTime(shopEpoch+(++httpTick)*1000);
    clients[actor].send();
    const {status,body:result}=await post(s,url,body,{authorization:'Bearer '+actors[actor].accessToken});
    const reply={status,body:result};
    routeRecord(actor,url,body,reply);return reply;
  }
  async function success(actor,body){
    const r=await call(actor,body);assert.equal(r.status,200,JSON.stringify({kind:body.kind,status:r.status,body:r.body}));return r;
  }
  async function replay(actor,body,first){
    const before={balance:await balance(s.app.db,actors[actor].account.id),receipts:await receipts(s.app.db,actors[actor].account.id),rows:await moneyRows(s.app.db,actors[actor].account.id)};
    for(let i=0;i<2;i++)assert.deepEqual(await call(actor,body),first);
    assert.equal(await balance(s.app.db,actors[actor].account.id),before.balance);
    assert.equal(await receipts(s.app.db,actors[actor].account.id),before.receipts);
    assert.deepEqual(await moneyRows(s.app.db,actors[actor].account.id),before.rows);
    evidence.replays.push({actor,kind:body.kind,requestId:body.requestId,attempts:2,responseSha256:sha(shopFingerprint(first.body)),
      balance:before.balance,commandReceipts:before.receipts,noDuplicateDebit:true,noDuplicateReceipt:true});
  }
  const purchase=intent('buy_cart'),bought=await success(0,purchase);await replay(0,purchase,bought);
  const cart=bought.body.lotId;
  const place=intent('place_cart',{lotId:cart}),placed=await call(0,place);
  assert.equal(placed.status,200,'normal live boot must place a cart on the measured current sidewalk; '+JSON.stringify({hasGeometry:!!geometry,status:placed.status,body:placed.body}));
  await replay(0,place,placed);
  assert.ok(placed.body.state.places.find(p=>p.id===cart).open);
  const openCart=intent('open',{lotId:cart}),opened=await success(0,openCart);await replay(0,openCart,opened);
  assert.equal(geometry.version,'shop-world/1');assert.equal(geometry.diagnostics.netBuilds,1);assert.equal(geometry.diagnostics.delegateBuilds,1);
  assert.equal(s.app.has('v2SpecialPlaces'),false);
  const worldTables=s.app.get('shop4WorldTables');
  assert.deepEqual(s.app.get('shop4').tables,worldTables);
  assert.equal(worldTables.shops.lots.length,270);
  assert.equal(new Set(worldTables.shops.lots.map(l=>l.id)).size,270);
  assert.equal(worldTables.shops.lots.filter(l=>l.kind==='stall').length,150);
  assert.equal(worldTables.shops.lots.filter(l=>l.kind==='front').length,120);
  const stall=rules.shops.lots[0].id;
  for(const body of [intent('claim',{lotId:stall,hold:'rent'}),intent('menu',{lotId:stall,shopType:'tra_da',price:rules.economy.living.tea}),intent('open',{lotId:stall})]){
    const r=await success(1,body);await replay(1,body,r);
  }
  const entry=await call(1,{action:'join',location:'shop4:'+stall},'/v1/interiors');
  assert.equal(entry.status,200,JSON.stringify(entry.body));assert.equal(entry.body.location,'shop4:'+stall);
  const customerEntry=await call(2,{action:'join',location:'shop4:'+stall},'/v1/interiors');
  assert.equal(customerEntry.status,200,JSON.stringify(customerEntry.body));assert.equal(customerEntry.body.roomId,entry.body.roomId);
  const counter=intent('counter_start',{lotId:stall}),started=await success(1,counter);await replay(1,counter,started);
  assert.equal(started.body.task.mode,'counter');assert.equal(started.body.task.jobId,'tra_da');assert.ok(started.body.task.orders.length>0);
  assert.equal((await s.app.db.one('SELECT count(*)::int n FROM v2_shop4_shifts WHERE account_id=$1',[actors[1].account.id])).n,1);
  const joined=intent('queue_join',{zone:'k1'}),inQueue=await success(0,joined);await replay(0,joined,inQueue);
  assert.equal(inQueue.body.state.queues.k1,1);assert.equal(Object.hasOwn(inQueue.body.state.queues,'K1'),false);
  const schedulerStart=performance.now(),wallStart=Date.now();
  // Observe the actual registered 60s scheduler. No queue.run shortcut, clock
  // replacement, fabricated offer, or feature/port replacement participates.
  let offer;
  await until(async()=>{offer=await s.app.db.one('SELECT * FROM v2_shop4_offers WHERE account_id=$1',[actors[0].account.id]);return !!offer;},'real queue scheduler offer',75000);
  evidence.scheduler={source:'server/src/game/v2/features/shop4.js app.timers.every(60000)',clock:'real interval and monotonic elapsed; labelled Date fixture for offer epoch',
    periodMs:60000,wallStart,wallEnd:Date.now(),elapsedMs:performance.now()-schedulerStart,
    offer:{lotId:offer.lot_id,zone:offer.zone,offeredAt:offer.offered_at,expiresAt:offer.expires_at}};
  assert.ok(D7.fronts.some(f=>f.id===offer.lot_id&&f.zone==='k1'));
  const wrong=intent('offer_accept',{lotId:offer.lot_id,hold:'buy'}),wrongBalance=await balance(s.app.db,actors[2].account.id),wrongReceipts=await receipts(s.app.db,actors[2].account.id);
  for(let i=0;i<2;i++){const r=await call(2,wrong);assert.equal(r.status,409);assert.match(JSON.stringify(r.body),/no_offer/);}
  assert.equal(await balance(s.app.db,actors[2].account.id),wrongBalance);assert.equal(await receipts(s.app.db,actors[2].account.id),wrongReceipts);
  const beforeFront=await balance(s.app.db,actors[0].account.id),accept=intent('offer_accept',{lotId:offer.lot_id,hold:'buy'}),accepted=await success(0,accept);
  assert.equal(await balance(s.app.db,actors[0].account.id),beforeFront-rules.shops.places.find(p=>p.id==='front').buy);
  await replay(0,accept,accepted);
  const debits=(await moneyRows(s.app.db,actors[0].account.id)).filter(r=>['cart_buy','front_buy'].includes(r.source));
  assert.deepEqual(debits.map(r=>r.amount),[-rules.shops.places.find(p=>p.id==='cart').buy,-rules.shops.places.find(p=>p.id==='front').buy]);
  const conflict=await call(0,{...accept,hold:'rent'});assert.equal(conflict.status,409);assert.match(JSON.stringify(conflict.body),/idempotency_conflict/);
  const unknown={action:'join',location:'shop4:lot.k3.unknown'};
  for(let i=0;i<2;i++){const r=await call(2,unknown,'/v1/interiors');assert.equal(r.status,400);assert.match(JSON.stringify(r.body),/unknown_location/);}
  const disposed=intent('place_cart',{lotId:cart}),beforeDispose={balance:await balance(s.app.db,actors[0].account.id),receipts:await receipts(s.app.db,actors[0].account.id)};
  geometry.dispose();
  for(let i=0;i<2;i++){const r=await call(0,disposed);assert.equal(r.status,409);assert.match(JSON.stringify(r.body),/place_invalid/);}
  assert.equal(await balance(s.app.db,actors[0].account.id),beforeDispose.balance);assert.equal(await receipts(s.app.db,actors[0].account.id),beforeDispose.receipts);
  evidence.boot.finalGeometry=geometry.diagnostics;evidence.checks.push('normal HTTP path and successful/failed replays');
});

test('NX151 normal FEATURES refuses missing/malformed catalog before readiness',async t=>{
  const original=fs.readFileSync;
  for(const mode of ['missing','malformed']){
    const fault=t.mock.method(fs,'readFileSync',function(file,...args){
      if(String(file)===new URL('../../content/v2/shop_world.json',import.meta.url).href||
        String(file)===path.join(root,'content/v2/shop_world.json')){
        if(mode==='missing')throw Object.assign(Error('nx151_missing_catalog'),{code:'ENOENT'});
        return '{';
      }
      return original.call(this,file,...args);
    });
    try{
      await assert.rejects(async()=>{
        const run=await bootTestServer({}, {config:config(true)});
        await run.app.stop('nx151_unexpected_ready');
      },e=>e.message==='v2_feature_failed:a_shop_world'&&
        (mode==='missing'?e.cause?.code==='ENOENT':e.cause instanceof SyntaxError));
    }finally{fault.mock.restore();}
  }
  evidence.checks.push('normal FEATURES rejects missing and malformed catalog before readiness');save();
});

test('NX151 catalog: exact D7/G23 identities, 150+120 rows, pure deterministic idempotent composition and admitted ring retention',async()=>{
  const {SHOP_WORLD_SCHEMA,composeShopWorldTables}=await catalogModule(),world=catalog(),tables=loadShop4Tables();
  assert.equal(SHOP_WORLD_SCHEMA,'shop-world/1');assert.equal(world.schema,SHOP_WORLD_SCHEMA);
  assert.deepEqual(Object.keys(world).sort(),['frontLots','schema','sources','stallDoorMap']);
  assert.deepEqual(world.sources,evidence.authoredSources);
  assert.deepEqual(world.frontLots,D7.fronts.map(f=>({id:f.id,kind:'front',zone:f.zone})));
  const before=structuredClone(tables),worldBefore=structuredClone(world),out=composeShopWorldTables(tables,world);
  assert.deepEqual(tables,before);assert.deepEqual(world,worldBefore);assert.notEqual(out,tables);assert.notEqual(out.shops,tables.shops);
  assert.equal(validateRuleTable('shops',out.shops),true);assert.equal(out.shops.lots.length,270);
  assert.deepEqual(out.shops.lots.slice(0,150),tables.shops.lots);
  for(let i=0;i<150;i++)assert.equal(out.shops.lots[i],tables.shops.lots[i],'existing stall object retained');
  assert.deepEqual(composeShopWorldTables(tables,world),out);assert.deepEqual(composeShopWorldTables(out,world),out);
  assert.equal(new Set(out.shops.lots.map(l=>l.id)).size,270);
  for(const [zone,count]of Object.entries(out.shops.counts.frontsByZone)){
    assert.equal(count,15);assert.equal(out.shops.lots.filter(l=>l.kind==='front'&&l.zone===zone).length,15);assert.match(zone,/^k[1-8]$/);
  }
  const ring={id:'lot.ring_a.nx151_existing',kind:'front',zone:'ring_a'};
  const admitted={...tables,shops:{...tables.shops,lots:[...tables.shops.lots,ring]}};
  const extended=composeShopWorldTables(admitted,world);
  assert.equal(extended.shops.lots.length,271);assert.equal(extended.shops.lots.find(l=>l.id===ring.id),ring);
  assert.deepEqual(extended.shops.counts,tables.shops.counts);assert.deepEqual(composeShopWorldTables(extended,world),extended);
  const map=stallLotMap(out.shops),slots=stallSlots();
  assert.equal(map.byLot.size,150);assert.equal(map.bySlot.size,150);assert.equal(map.unmapped.length,0);
  assert.equal(new Set(world.stallDoorMap.map(r=>r.doorRef)).size,150);
  for(const row of world.stallDoorMap){
    const slotId=map.byLot.get(row.lotId);assert.ok(slots.some(s=>s.slotId===slotId));assert.equal(row.doorRef,'cho_sat_hall/'+slotId);
  }
  evidence.catalog={sha256:sha(read('content/v2/shop_world.json')),fronts:120,stalls:150,zones:out.shops.counts.frontsByZone,
    stallMappingSha256:sha(JSON.stringify(world.stallDoorMap)),pure:true,idempotent:true,ringPreserved:true};save();
});

test('NX151 invalid catalog, rule schema, source identity and geometry prevent publication',async()=>{
  const {composeShopWorldTables}=await catalogModule(),{loadLiveShopWorld,createShopWorldGeometry}=await liveModule();
  const world=catalog(),tables=loadShop4Tables();
  const rejectWorld=change=>{const bad=structuredClone(world);change(bad);assert.throws(()=>composeShopWorldTables(tables,bad),/shop_world/);assert.throws(()=>loadLiveShopWorld({catalog:bad}),/shop_world/);};
  for(const change of [w=>w.frontLots.push(w.frontLots[0]),w=>w.frontLots[0].zone='K1',w=>w.frontLots[0].zone='k2',
    w=>w.frontLots.pop(),w=>w.frontLots[0].id='lot.k1.f99',w=>w.frontLots[0].price=1,
    w=>w.sources.fronts='0'.repeat(64),w=>w.sources.cartHotspots='1'.repeat(64),w=>w.sources.layouts='2'.repeat(64),
    w=>w.stallDoorMap.pop(),w=>w.stallDoorMap[0].doorRef='cho_sat_hall/cs-1A-99',
    w=>w.stallDoorMap[0].doorRef=w.stallDoorMap[1].doorRef,w=>w.stallDoorMap[0].lotId=w.stallDoorMap[1].lotId,
    w=>w.stallDoorMap[0].doorRef+=':owner',w=>w.schema='shop-world/0'])rejectWorld(change);
  const rejectTables=change=>{const bad=structuredClone(tables);change(bad);assert.throws(()=>composeShopWorldTables(bad,world),/shop_world/);};
  for(const change of [t=>t.shops.lots.push({...world.frontLots[0],kind:'stall'}),t=>t.shops.lots.push({...world.frontLots[0],zone:'k2'}),
    t=>t.shops.lots.push(t.shops.lots[0]),t=>t.shops.lots.pop(),t=>t.shops.counts.frontsByZone.k1=14,
    t=>t.shops.counts.stalls=149,t=>t.shops.queue.stallZone='K3',t=>t.shops.priceBand=[2,1],
    t=>t.shops.lots[0].price=1])rejectTables(change);
  for(const data of [null,{}, {...D7,hotspots:[]}]){
    assert.throws(()=>loadLiveShopWorld({data}),/shop_world/);assert.throws(()=>createShopWorldGeometry({data}),/shop_world/);
  }
  const malformed=structuredClone(D7);malformed.fronts[0].door.x=NaN;
  assert.ok(shopGeometryDataProblem(malformed));assert.throws(()=>loadLiveShopWorld({data:malformed}),/shop_world/);
  assert.throws(()=>loadLiveShopWorld({catalog:null}),/shop_world/);
  evidence.checks.push('duplicate/conflicting IDs, zone/count/schema/source/map/reference/geometry negatives');save();
});

const normalize=s=>s.replace(/\/\/[^\n]*/g,'').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\bexport\s+/g,'').replace(/\s+/g,'');
test('NX151 geometry: no registration/stall builds, one stable lazy existing delegate, realRoads construction and all exclusions',async()=>{
  const {SHOP_WORLD_VERSION,loadLiveShopWorld,createShopWorldGeometry}=await liveModule();
  // The standalone server test has no browser import map or tests/net loader.
  // Load the real oracle with only bridges' shipped-library aliases; keep its
  // world/terrain dependencies real and remove the hook before any assertions.
  const bridge=new URL('../../js/bridges.js',import.meta.url).href;
  const utils=new URL('../../lib/jsm/utils/BufferGeometryUtils.js',import.meta.url).href;
  const hook=registerHooks({resolve(specifier,context,next){
    if(context.parentURL===bridge||context.parentURL===utils){
      if(specifier==='three')return {url:new URL('../../lib/three.module.js',import.meta.url).href,shortCircuit:true};
      if(specifier==='three/addons/utils/BufferGeometryUtils.js')return {url:utils,shortCircuit:true};
    }
    return next(specifier,context);
  }});
  let oracleModule;
  try{oracleModule=await import('../../tests/v2/fixtures/nx27/real_roads.mjs');}
  finally{hook.deregister();}
  const {realRoads,rawBands}=oracleModule;
  assert.equal(SHOP_WORLD_VERSION,'shop-world/1');
  const {tables,geometry:g}=loadLiveShopWorld();
  assert.equal(tables.shops.lots.length,270);assert.equal(g.version,SHOP_WORLD_VERSION);
  assert.deepEqual([g.diagnostics.netBuilds,g.diagnostics.delegateBuilds],[0,0]);
  const map=stallLotMap(tables.shops),hall=specialPlaceById('cho_sat_hall').door,slots=stallSlots();
  for(const row of catalog().stallDoorMap){
    const slot=slots.find(s=>s.slotId===map.byLot.get(row.lotId)),door=g.lotDoor(row.lotId);
    assert.deepEqual([door.x,door.z,door.yaw],[hall.x,hall.z,hall.yaw]);
    assert.equal(door.slotId,slot.slotId);assert.equal(door.cell,slot.cell);assert.equal(door.doorRef,row.doorRef);
    assert.deepEqual(g.lotDoor(row.doorRef),door);assert.notDeepEqual([door.x,door.z],[slot.owner.x,slot.owner.z]);
  }
  for(const f of D7.fronts){const door=g.lotDoor(f.id);assert.deepEqual([door.x,door.z,door.yaw],[f.door.x,f.door.z,f.yaw]);}
  for(const id of [null,undefined,1,{},'__proto__','lot.k1.unknown','cho_sat_hall/cs-1A-01:owner','lot.ring_a.unknown'])assert.equal(g.lotDoor(id),null);
  assert.deepEqual([g.diagnostics.netBuilds,g.diagnostics.delegateBuilds],[0,0]);
  const never=createShopWorldGeometry();never.dispose();never.dispose();
  assert.equal(never.sidewalk(-6,57.5),false);never.frontDoors();never.hotspots();
  assert.deepEqual([never.diagnostics.netBuilds,never.diagnostics.delegateBuilds],[0,0]);
  const source=read('server/src/game/v2/shop_world.js'),world=read('js/world.js');
  const construction=s=>s.match(/const DECK_RI = new Set\([\s\S]*?(?:export )?const trafficRoads = [^\n]+/)[0];
  const options=s=>s.match(/buildRoadNet\(ROADS_NET, (\{[\s\S]*?\n\s*\})\);/)[1];
  assert.equal(normalize(construction(source)),normalize(construction(world)),'trimmed roads, deck gaps and traffic dependencies mirror world');
  assert.equal(normalize(options(source)),normalize(options(world)),'all real road construction options/dependencies mirror world');
  assert.doesNotMatch(source,/from\s*['"][^'"]*(?:world\.js|test[s]?\/)/);
  const oracle=realRoads(),expected=createShopGeometry({world:{roadNet:oracle.net}});
  assert.equal(oracle.deps.R,1600);assert.equal(oracle.deps.LAND_H,2);
  assert.equal(g.sidewalk(-6,57.5),true);
  assert.deepEqual([g.diagnostics.netBuilds,g.diagnostics.delegateBuilds],[1,1]);
  const diagnostics=g.diagnostics.delegate,doors=g.frontDoors(),hotspots=g.hotspots();
  assert.equal(doors.length,586);assert.equal(hotspots.length,40);assert.deepEqual(doors,expected.frontDoors());assert.deepEqual(hotspots,expected.hotspots());
  const witnesses=JSON.parse(read('tests/v2/fixtures/nx27/witnesses.json'));
  const samples=[...Object.values(witnesses),...D7.fronts.map(f=>({x:f.door.x+f.n[0],z:f.door.z+f.n[1]})),...D7.hotspots];
  for(let x=-1500;x<=1500;x+=125)for(let z=-1500;z<=1500;z+=125)samples.push({x,z});
  for(const p of samples){
    assert.deepEqual(g.inspect(p.x,p.z),expected.inspect(p.x,p.z));
    assert.equal(g.sidewalk(p.x,p.z),expected.sidewalk(p.x,p.z));
    if(Math.hypot(p.x,p.z)<=1600)assert.equal(g.inspect(p.x,p.z).offset,oracle.net.surfaceAt(p.x,p.z));
  }
  for(const [name,p]of Object.entries(witnesses))assert.equal(g.sidewalk(p.x,p.z),name==='sidewalk',name);
  for(const name of ['roundedJunction','gap']){
    const p=witnesses[name];assert.ok(rawBands(p.x,p.z).some(s=>s.sw>0&&s.distance>s.hw));assert.notEqual(oracle.net.surfaceAt(p.x,p.z),SIDEWALK_TOP);
  }
  const deck={x:-1284.5,z:-480.5};assert.notEqual(oracle.terrain.groundHeight(deck.x,deck.z),oracle.terrain.groundHeightNoDeck(deck.x,deck.z));assert.equal(g.sidewalk(deck.x,deck.z),false);
  for(const p of [[NaN,0],[Infinity,0],[0,undefined],['-6',57.5],[{},0],[1601,0]]){assert.equal(g.sidewalk(...p),false);assert.equal(g.inspect(...p).ok,false);}
  for(const r of doors)assert.equal(cartPlacementOk([],{x:(r.minX+r.maxX)/2,z:(r.minZ+r.maxZ)/2,sidewalk:true},doors,hotspots),false);
  assert.equal(g.frontDoors(),doors);assert.equal(g.hotspots(),hotspots);assert.equal(g.diagnostics.delegate,diagnostics);
  assert.equal(diagnostics.fronts.length,120);assert.equal(diagnostics.hotspots.length,40);assert.equal(diagnostics.validData,true);
  assert.deepEqual([g.diagnostics.netBuilds,g.diagnostics.delegateBuilds],[1,1]);
  g.dispose();g.dispose();assert.equal(g.lotDoor(D7.fronts[0].id),null);assert.equal(g.lotDoor(tables.shops.lots[0].id),null);
  assert.equal(g.sidewalk(-6,57.5),false);assert.equal(g.inspect(-6,57.5).ok,false);assert.equal(g.hotspots().length,0);
  assert.equal(cartPlacementOk([],{x:-6,z:57.5,sidewalk:true},g.frontDoors(),g.hotspots()),false);
  assert.deepEqual([g.diagnostics.netBuilds,g.diagnostics.delegateBuilds],[1,1]);expected.dispose();
  evidence.geometry={constructionSha256:oracle.constructionSha256,samples:samples.length,exclusions:Object.keys(witnesses),
    registrationBuilds:0,stallLookupBuilds:0,netBuilds:1,delegateBuilds:1,stableDelegate:true,disposed:true};save();
});

test('NX151 normal discovery order, disabled boot, stop without lazy construction and every Provides contract',async()=>{
  const feature=await moduleRequired('server/src/game/v2/features/a_shop_world.js');
  await feature.register(new Proxy({},{get(){throw Error('disabled feature touched app');}}),{enabled:false});
  const off=await bootTestServer({}, {config:config(false)});
  try{
    assert.equal(off.app.has('shop4WorldTables'),false);assert.equal(off.app.has('shop4Geometry'),false);assert.equal(off.app.has('shop4'),false);
    assert.equal((await fetch(off.game+'/v1/shop4')).status,404);
  }finally{await off.app.stop('nx151_disabled');}
  const run=await bootTestServer({}, {config:config(true)});let geometry;
  try{
    await whenI1Ready(run.app);geometry=run.app.get('shop4Geometry');
    const inventory=i1Server(run.app).inventory.map(r=>r.name);
    assert.ok(inventory.includes('a_shop_world'));
    const names=fs.readdirSync(path.join(root,'server/src/game/v2/features')).filter(n=>/^[a-z][a-z0-9_]*\.js$/.test(n)).sort();
    assert.ok(names.indexOf('a_shop_world.js')<names.indexOf('abuse.js'));
    assert.deepEqual([geometry.diagnostics.netBuilds,geometry.diagnostics.delegateBuilds],[0,0]);
  }finally{await run.app.stop('nx151_unbuilt_stop');}
  assert.equal(geometry.diagnostics.disposed,true);assert.deepEqual([geometry.diagnostics.netBuilds,geometry.diagnostics.delegateBuilds],[0,0]);
  const provides=[['js/shared/v2/world/shop_catalog.js',/export const SHOP_WORLD_SCHEMA\s*=\s*['"]shop-world\/1['"]/],
    ['js/shared/v2/world/shop_catalog.js',/export function composeShopWorldTables\b/],['content/v2/shop_world.json',/"schema"\s*:\s*"shop-world\/1"/],
    ['server/src/game/v2/shop_world.js',/export const SHOP_WORLD_VERSION\s*=\s*['"]shop-world\/1['"]/],
    ['server/src/game/v2/shop_world.js',/export function loadLiveShopWorld\b/],['server/src/game/v2/shop_world.js',/export function createShopWorldGeometry\b/],
    ['server/src/game/v2/features/a_shop_world.js',/export (async )?function register\b/],
    ['server/src/game/v2/features/a_shop_world.js',/app\.provide\(['"]shop4WorldTables['"]/],['server/src/game/v2/features/a_shop_world.js',/app\.provide\(['"]shop4Geometry['"]/]];
  for(const [p,re]of provides)assert.match(read(p),re,p);
  const {loadLiveShopWorld,createShopWorldGeometry}=await liveModule();assert.equal(typeof loadLiveShopWorld,'function');assert.equal(typeof createShopWorldGeometry,'function');
  for(const lot of loadLiveShopWorld().tables.shops.lots)assert.equal(validId('lot',lot.id),true);
  evidence.checks.push('disabled boot, discovery, unbuilt stop, all nine Provides expressions and behavior');save();
});
