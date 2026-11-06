import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createBus, createServices } from '../src/app.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { register, loadWorldTables } from '../src/api/world_v2.js';
import { quote } from '../../js/shared/v2/world/objects.js';
import { busStateAt, ferryStateAt } from '../../js/shared/v2/world/schedule.js';
import { V2_CLOCK_EPOCH_MS as EPOCH, GAME_DAY_S } from '../../js/shared/v2/clock.js';
import { MODE } from '../../js/shared/constants.js';

async function fixture(t, options={}) {
  const dbConfig={driver:'pglite',pgliteDir:options.pgliteDir};
  let db=await createDb(dbConfig);t.after(()=>db.close());await migrate(db);
  const tables=loadWorldTables(),sessions=new Map(),contexts=new Map(),effects=[],delivered=new Set(),needs={calls:0};
  let at=EPOCH+1000000,app,world,stops=[];
  async function mount(extra={}) {
    if(world)await world.stop();
    stops=[];const services=createServices(),routes=new Map(),timers=new Map(),bus=createV2Bus();
    bus.on('v2.legacy.life.drink',payload=>{effects.push(payload);if(!delivered.has(payload.accountId+':'+payload.requestId)){delivered.add(payload.accountId+':'+payload.requestId);needs.calls++;}});
    services.provide('sessions',{byAccount:sessions});services.provide('v2bus',bus);
    services.provide('auth',{verifyAccess:async token=>sessions.has(token)?{sub:token}:null});
    services.provide('quest3Authority',{context:async id=>{
      // Exercise a real DB read outside the command transaction; the authority
      // may read playtime on a cold day, including for adults.
      await db.one('SELECT 1');
      return contexts.has(id)?contexts.get(id):sessions.get(id)?.state==='active'?{canPlay:true,dailyLimitReached:false}:null;
    }});
    app={...services,config:{v2:{enabled:true}},db,bus:createBus({error(){}}),nowMs:()=>at,log:{warn(){}},onStop:fn=>stops.push(fn),
      timers:{every:(ms,name,fn)=>{timers.set(name,{ms,fn});return()=>timers.delete(name);}},
      http:{get:(path,fn)=>routes.set('GET '+path,fn),post:(path,fn)=>routes.set('POST '+path,fn)}};
    world=await register(app,{tables,...options,...extra});return {app,world,routes,timers};
  }
  await mount();t.after(async()=>{await world.stop();});
  async function account(balance=100000,band='18+') {
    const id=(await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id',[band])).id;
    await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,$3,1)",[id,'fixture:'+id,balance]);
    sessions.set(id,{accountId:id,conn:{},state:'active',v:{pending:false},entity:{x:0,z:0,state:0,mode:0},lastAcceptT:at});return id;
  }
  function put(id,kind,objectId=null,state=0) {
    const object=tables.objects.positions.find(o=>objectId?o.id===objectId:o.kind===({tea:'tea_stall',vending:'vending',tap:'public_tap',fuel:'fuel'}[kind]));
    const socket=tables.transit_geo.objects.find(o=>o.id===object.id).interaction;
    Object.assign(sessions.get(id),{state:'active',lastAcceptT:at});Object.assign(sessions.get(id).entity,{x:socket.x,z:socket.z,state,mode:state&7});return object.id;
  }
  const rows=async()=> (await db.query("SELECT * FROM wallet_ledger WHERE idempotency_key LIKE 'w15:%' ORDER BY id")).rows;
  async function restartDb() {
    await world.stop();await db.close();db=await createDb(dbConfig);await mount();
  }
  return {get db(){return db;},tables,sessions,contexts,effects,needs,account,put,rows,mount,restartDb,now:()=>at,setNow:value=>at=value,
    get app(){return app;},get world(){return world;},buy:(id,body)=>world.buy(id,body)};
}
const request=(kind,objectId,reqId,fields={})=>({kind,objectId,reqId,...fields});
const refuses=(promise,code,status=409)=>assert.rejects(promise,error=>error.message===code&&error.status===status);

for(const kind of ['tea','vending'])test(`G15b ${kind}: first/concurrent/restart/late replay is one committed debit, exact source, immutable amount`,async t=>{
  const f=await fixture(t),id=await f.account(),objectId=f.put(id,kind),body=request(kind,objectId,kind+'_request1',kind==='vending'?{itemId:'water'}:{});
  const price=quote(f.tables,kind,{objectId,itemId:body.itemId}),results=await Promise.all(Array.from({length:4},()=>f.buy(id,body)));
  assert.equal(results.filter(r=>r.replay===false).length,1);assert.equal(results.filter(r=>r.replay===true).length,3);
  assert.ok(results.every(r=>r.balance===100000-price.price));
  const [row]=await f.rows();assert.equal((await f.rows()).length,1);assert.equal(row.idempotency_key,`w15:${kind}:${objectId}:${body.reqId}`);
  assert.equal(row.source,price.source);assert.equal(row.amount,-price.price);
  assert.deepEqual(f.effects,[{accountId:id,pointId:objectId,itemId:price.itemId,amount:price.price,requestId:body.reqId}]);
  // A later debit does not change the balance stored in the original receipt.
  await f.buy(id,{...body,reqId:kind+'_request2'});
  const effectCount=f.effects.length;await f.mount();f.setNow(f.now()+GAME_DAY_S*1000*2);
  f.sessions.get(id).entity.x=1500;f.sessions.get(id).entity.z=1500;f.sessions.get(id).lastAcceptT=-1;
  f.contexts.set(id,{canPlay:false,dailyLimitReached:true});
  assert.deepEqual(await f.buy(id,body),{ok:true,balance:100000-price.price,replay:true});
  assert.equal(f.effects.length,effectCount);assert.equal((await f.rows()).length,2);
  if(kind==='vending')await refuses(f.buy(id,{...body,itemId:'juice'}),'idempotency_conflict');
  f.tables[kind==='tea'?'objects':'world_v2'][kind==='tea'?'rows':'vending'].find(r=>r.id===(kind==='tea'?'tea_stall':'water')).price++;
  await refuses(f.buy(id,body),'idempotency_conflict');
});

test('G15b durable paid replay: close/reopen file-backed PGlite and remount API after proximity/time/eligibility ended',async t=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'g15b-paid-'));
  const f=await fixture(t,{pgliteDir:dir});t.after(()=>fs.rm(dir,{recursive:true,force:true}));
  const id=await f.account(),receipts=[];
  for(const kind of ['tea','vending']){
    const objectId=f.put(id,kind),body=request(kind,objectId,'disk_'+kind+'_01',kind==='vending'?{itemId:'juice'}:{});
    receipts.push({body,result:await f.buy(id,body)});
  }
  const before=await f.rows(),effectCount=f.effects.length;
  await f.restartDb();f.sessions.clear();f.contexts.set(id,{canPlay:false,dailyLimitReached:true});
  f.setNow(f.now()+7*GAME_DAY_S*1000);
  for(const {body,result}of receipts)assert.deepEqual(await f.buy(id,body),{...result,replay:true});
  assert.deepEqual(await f.rows(),before);assert.equal(f.effects.length,effectCount);
  console.log('G15b durable receipts: file-backed DB closed/reopened, sessions absent, two exact stored balances, zero repeated effects');
});

test('G15b paid refusals: empty wallet writes no row; competing debits serialize; same key across accounts/source conflicts',async t=>{
  const f=await fixture(t),empty=await f.account(0),a=await f.account(3000),b=await f.account(100000),objectId=f.put(empty,'tea');
  f.put(a,'tea',objectId);f.put(b,'tea',objectId);
  await refuses(f.buy(empty,request('tea',objectId,'insufficient1')),'insufficient_funds');assert.equal((await f.rows()).length,0);assert.equal(f.effects.length,0);
  const competing=await Promise.allSettled(['compete_a','compete_b'].map(reqId=>f.buy(a,request('tea',objectId,reqId))));
  assert.equal(competing.filter(r=>r.status==='fulfilled').length,1);assert.equal(competing.find(r=>r.status==='rejected').reason.message,'insufficient_funds');
  const same=request('tea',objectId,'cross_account');
  const collision=await Promise.allSettled([f.buy(b,same),f.buy(empty,same)]);
  assert.equal(collision.filter(r=>r.status==='fulfilled').length,1);assert.equal(collision.find(r=>r.status==='rejected').reason.message,'idempotency_conflict');
  const wrong=request('tea',objectId,'wrong_source'),key=`w15:tea:${objectId}:wrong_source`;
  await f.db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'other_source',-3000,80000,50)",[b,key]);
  await refuses(f.buy(b,wrong),'idempotency_conflict');
  const before=f.effects.length,body=request('tea',objectId,'rollback_req');
  const tx=f.db.tx;f.db.tx=fn=>tx(async q=>{await fn(q);throw Error('rollback_after_ledger');});
  await refuses(f.buy(b,body),'service_unavailable',503);f.db.tx=tx;
  assert.equal(f.effects.length,before);assert.equal((await f.rows()).some(row=>row.idempotency_key.endsWith(':rollback_req')),false);
  assert.equal((await f.buy(b,body)).replay,false);assert.equal(f.effects.length,before+1);
});

test('G15b ledger.already is authoritative even when replay pre-read missed a stored row',async t=>{
  const f=await fixture(t),id=await f.account(),objectId=f.put(id,'tea'),body=request('tea',objectId,'already_authority');
  await f.buy(id,body);const tx=f.db.tx;let reads=0,already=0;
  f.db.tx=fn=>tx(q=>fn({...q,one:async(sql,args)=>{
    const row=await q.one(sql,args);
    if(sql.startsWith('SELECT account_id,source,amount,balance,balance_version FROM wallet_ledger')&&reads++===0)return null;
    if(sql.startsWith('WITH prior AS MATERIALIZED')){assert.equal(row.already,true);already++;}
    return row;
  }}));
  assert.equal((await f.buy(id,body)).replay,true);f.db.tx=tx;
  assert.equal(already,1);assert.equal((await f.rows()).length,1);assert.equal(f.effects.length,1);
});

test('G15b fares: movement blocker prevents new charges; authenticated old receipts replay after dock/time/restart without boarding',async t=>{
  const f=await fixture(t),id=await f.account();
  for(const kind of ['bus','ferry']){
    let body;
    if(kind==='bus'){
      f.setNow(EPOCH-10000);const bus=busStateAt(f.tables,'01',0,f.now()),stop=f.tables.transit_geo.stops.find(s=>s.id===bus.stopId);
      Object.assign(f.sessions.get(id),{lastAcceptT:f.now()});Object.assign(f.sessions.get(id).entity,{x:stop.stopZone.c[0],z:stop.stopZone.c[1]});
      body=request(kind,bus.stopId,'fare_bus1',{routeId:'01',busIndex:0});
    }else{
      f.setNow(Math.ceil(EPOCH+5*GAME_DAY_S/24*1000+97000));const boat=ferryStateAt(f.tables,0,f.now()),box=f.tables.transit_geo.ferry[boat.pier].pontoon;
      Object.assign(f.sessions.get(id),{lastAcceptT:f.now()});Object.assign(f.sessions.get(id).entity,{x:box.c[0],z:box.c[1]});
      body=request(kind,f.tables.objects.positions.find(o=>o.kind==='ferry').id,'fare_ferry1',{pier:boat.pier});
    }
    await refuses(f.buy(id,body),'boarding_unavailable');assert.equal((await f.rows()).length,kind==='bus'?0:1);
    const price=quote(f.tables,kind,{objectId:body.objectId});
    // Existing ledger fixtures are receipts, not evidence of a G15 fare debit.
    await f.db.query('INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,$3,$4,77777,80)',[id,`w15:${kind}:${body.objectId}:${body.reqId}`,price.source,-price.price]);
    await f.mount();f.setNow(EPOCH+GAME_DAY_S*1000*10);f.sessions.get(id).lastAcceptT=-1;f.contexts.set(id,null);
    assert.deepEqual(await f.buy(id,body),{ok:true,balance:77777,replay:true});
    if(kind==='bus') assert.deepEqual(await f.buy(id,{...body,busIndex:1}),{ok:true,balance:77777,replay:true});
    else assert.deepEqual(await f.buy(id,{...body,pier:body.pier==='north'?'south':'north'}),{ok:true,balance:77777,replay:true});
    f.contexts.delete(id);
  }
  assert.equal(f.effects.length,0);
});

test('G15b HTTP/schema/age/limiter and trusted accepted geometry; full request key syntax, finite numbers and unknown IDs',async t=>{
  const f=await fixture(t),id=await f.account(),objectId=f.put(id,'tea'),body=request('tea',objectId,'syntax_0001');
  const reg=await f.mount();
  const route=reg.routes.get('POST /v1/world/buy');
  await refuses(route({headers:{},json:body}),'unauthorized',401);
  await refuses(route({headers:{authorization:'Bearer invalid'},json:body}),'unauthorized',401);
  for(const patch of [{price:0},{position:{x:0,z:0}},{nowMs:f.now()},{routeId:'01'},{vehicleClass:'car'},{reqId:'UPPERCASE'},{reqId:'short'},{reqId:'abcdefgh\n'},{reqId:'x'.repeat(81)},{objectId:'missing'},{itemId:'coffee'}]) await assert.rejects(f.buy(id,{...body,...patch}),e=>e.status===400);
  for(const badId of ['invalid\n', 'a'.repeat(150)]){
    // Exercise the complete server key even with malformed injected content;
    // validating only reqId would allow an invalid ledger key through.
    const object=f.tables.objects.positions.find(o=>o.id===objectId);
    f.tables.objects.positions.push({...object,id:badId});
    await refuses(f.buy(id,{...body,objectId:badId}),'invalid_request_key',400);
    f.tables.objects.positions.pop();
  }
  assert.equal((await f.buy(id,{...body,reqId:'x'.repeat(80)})).ok,true);assert.ok((await f.rows())[0].idempotency_key.length<=128);
  const socket=f.tables.transit_geo.objects.find(o=>o.id===objectId).interaction,s=f.sessions.get(id);
  s.entity.x=socket.x+3.01;await refuses(f.buy(id,{...body,reqId:'too_far_1'}),'too_far');s.entity.x=socket.x;
  const vendingId=f.put(id,'vending'),front=f.tables.transit_geo.objects.find(o=>o.id===vendingId).interaction;
  s.entity.x=front.x+front.radiusM+.01;
  await refuses(f.buy(id,request('vending',vendingId,'vending_far1',{itemId:'water'})),'too_far');
  f.put(id,'tea',objectId);
  s.lastAcceptT=f.now()-2001;await refuses(f.buy(id,{...body,reqId:'stale_0001'}),'stale_session');s.lastAcceptT=f.now();
  s.v.pending=true;await refuses(f.buy(id,{...body,reqId:'pending_001'}),'stale_session');s.v.pending=false;
  await f.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1",[id]);await refuses(f.buy(id,body),'not_eligible',403);
  await f.db.query("UPDATE accounts SET age_band='18+' WHERE id=$1",[id]);f.contexts.set(id,{canPlay:true,dailyLimitReached:true});await refuses(f.buy(id,body),'not_eligible',403);f.contexts.delete(id);
  const tapId=f.put(id,'tap');
  const req={headers:{authorization:'Bearer '+id},json:request('tap',tapId,'rate_limit1')};
  for(let k=0;k<12;k++)assert.equal((await route(req)).ok,true);
  await refuses(route(req),'rate_limited',429);
  assert.equal((await f.rows()).length,1);
});

test('G15b tap: free exact socket, concurrent/repeated dedupe, conflict and stable downstream requestId across restart',async t=>{
  const f=await fixture(t),id=await f.account(0),objectId=f.put(id,'tap'),body=request('tap',objectId,'free_tap_01');
  const results=await Promise.all([f.buy(id,body),f.buy(id,body),f.buy(id,body)]);
  assert.equal(results.filter(r=>!r.replay).length,1);assert.equal(f.effects.length,1);assert.equal(f.effects[0].amount,0);assert.equal(f.effects[0].itemId,'water');
  assert.equal((await f.rows()).length,0);assert.equal(f.needs.calls,1);
  const other=f.tables.objects.positions.find(o=>o.kind==='public_tap'&&o.id!==objectId);
  await refuses(f.buy(id,{...body,objectId:other.id}),'idempotency_conflict');
  f.sessions.get(id).entity.x+=3;assert.equal((await f.buy(id,body)).replay,true);
  await refuses(f.buy(id,{...body,reqId:'outside_tap'}),'too_far');
  f.put(id,'tap',objectId);await f.mount();await f.buy(id,body);
  assert.equal(f.effects.length,2,'RAM tap dedupe resets; G10 owns durable effect receipts');assert.equal(f.needs.calls,1);
  assert.ok(f.effects.every(e=>e.requestId===body.reqId));
});

test('G15b tap: dedupe entries expire after the TTL, so the capacity never locks every account out',async t=>{
  const f=await fixture(t,{tapCap:4}),id=await f.account(0),objectId=f.put(id,'tap');
  const body=n=>request('tap',objectId,'cap_tap_'+n);
  for(let n=0;n<4;n++)await f.buy(id,body(n));
  await refuses(f.buy(id,body(4)),'tap_capacity');
  assert.equal((await f.buy(id,body(0))).replay,true,'a duplicate inside the TTL still dedupes at capacity');
  f.setNow(f.now()+11*60*1000);f.put(id,'tap',objectId);
  for(let n=4;n<12;n++)assert.equal((await f.buy(id,body(n))).replay,false);
});

test('G15b fuel port: exact class/km/requestId through retries, one downstream purchase, no G15 ledger, refusals and unavailable409',async t=>{
  const calls=[],receipts=new Map();let purchases=0,ambiguous=true;
  const port=async(id,body)=>{calls.push({id,...body});const key=id+':'+body.requestId,prior=receipts.get(key);
    if(prior){assert.deepEqual(prior.body,body);return {...prior.result,replay:true};}
    const result={ok:true,balance:88888,replay:false};receipts.set(key,{body,result});purchases++;
    if(ambiguous){ambiguous=false;throw Error('lost_reply_after_downstream_commit');}return result;};
  const f=await fixture(t,{fuel:port}),id=await f.account(),objectId=f.put(id,'fuel',null,MODE.MOTO),body=request('fuel',objectId,'fuel_retry1',{vehicleClass:'motorbike',km:12.34567});
  await refuses(f.buy(id,body),'service_unavailable',503);assert.equal((await f.buy(id,body)).replay,true);assert.equal(purchases,1);assert.equal(calls.length,2);
  assert.deepEqual(calls[0],calls[1]);assert.deepEqual(calls[1],{id,vehicleClass:'motorbike',km:12.34567,requestId:'fuel_retry1'});
  assert.equal((await f.rows()).length,0);assert.equal(f.effects.length,0);
  const s=f.sessions.get(id),centre=f.tables.objects.positions.find(o=>o.id===objectId);
  s.entity.x=centre.x+8.001;await refuses(f.buy(id,{...body,reqId:'fuel_far01'}),'too_far');f.put(id,'fuel',objectId,MODE.MOTO);
  await refuses(f.buy(id,{...body,reqId:'fuel_wrong1',vehicleClass:'car'}),'vehicle_class_mismatch');
  await refuses(f.buy(id,{...body,reqId:'fuel_container',vehicleClass:'container_tractor'}),'fuel_exempt');
  for(const km of [0,-1,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,'10'])await refuses(f.buy(id,{...body,reqId:'fuel_badkm',km}),'invalid_km',400);
  assert.equal(calls.length,2);
  await f.mount({fuel:null});await refuses(f.buy(id,{...body,reqId:'fuel_noport'}),'fuel_unavailable');
  assert.equal((await f.rows()).length,0);
});
