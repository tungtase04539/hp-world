import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as createServiceMap} from '../src/app.js';
import {createServices} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createServiceJobs4} from '../src/game/jobs4/service.js';
import {createServiceWork,registerServiceProvider} from '../src/game/v2/service_work.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {mechanicPlugin} from '../../js/shared/v2/jobs/service/mechanic.js';
import {repairQuote,initialFleet} from '../../js/shared/v2/fleet.js';
import {rankOf,shiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {eventsHash} from '../../js/shared/v2/jobs/score_util.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createMemorySoloStore} from '../../tests/v2/harness.mjs';
import {FEATURES} from '../src/main.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {register as registry} from '../src/game/v2/registry.js';
import {ledger} from '../src/game/quest3_store.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS,vnDay} from '../../js/shared/v2/clock.js';

const atHour=hour=>Math.ceil(V2_CLOCK_EPOCH_MS+hour/24*GAME_DAY_S*1000);
const tables=Object.fromEntries(['economy','ranks','jobs','shops','fleet','fleet_running'].map(name=>[
  name==='fleet_running'?'running':name,JSON.parse(fs.readFileSync(new URL('../../content/v2/'+name+'.json',import.meta.url),'utf8')),
]));

// Inline G6 mechanic inputs: every cue, part, reaction and torque angle comes
// from the server-generated task. No submitted quality or duration is trusted.
function mechanicLog(task,{torqueErrorDeg=0}={}){
  const events=[];
  let previous=-10000;
  for(const step of task.steps){
    const payload={stepId:step.id,partId:step.partId};
    const cue=Math.max(step.scheduledMs,previous+task.retryDelayMs);
    const atMs=Math.max(step.targetAtMs,cue+task.validation.minReactionMs+80);
    events.push({atMs,reactionMs:atMs-cue,kind:step.action==='torque'?'press':step.action,payload});
    previous=atMs;
    if(step.action==='torque'){
      previous=atMs+(step.arcCenterDeg+torqueErrorDeg)/task.torque.rotationDeg*task.torque.rotationMs;
      events.push({atMs:previous,reactionMs:previous-cue,kind:'release',payload});
    }
  }
  return events;
}

async function seedFleet(db,buyerId,at,{condition=70,freeDay=null}={}){
  await db.query(`INSERT INTO v2_fleet(account_id,licensed_at,level,next_vehicle_id,revision,free_repair_day)
    VALUES($1,$2,1,3,7,$3)`,[buyerId,new Date(at-86400000),freeDay]);
  await db.query(`INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind,slot,tier,condition,fuel,driver_until,odometer_m,wear_carry,used_at)
    VALUES($1,'vehicle.1','motorbike',1,2,$2,42.5,$3,12345,0.375,$4),
    ($1,'vehicle.2','car',NULL,1,81,123,NULL,6789,0.125,NULL)`,[buyerId,condition,new Date(at+86400000),new Date(at-10000)]);
  await db.query(`INSERT INTO v2_fleet_receipts(account_id,request_id,intent,result) VALUES
    ($1,'i1_accrual_cursor',$2,$3),($1,'nx93_prior',$4,$5)`,[buyerId,
    JSON.stringify({kind:'i1_accrual_cursor'}),JSON.stringify({accruedAt:at-4321,remainder:0.625,earnedDay:vnDay(at)}),
    JSON.stringify({action:'fuel',requestId:'nx93_prior'}),JSON.stringify({amount:-123,immutable:true})]);
  await db.query(`INSERT INTO v2_fleet_till(account_id,balance,earned_day,earned_passive,accrued_at,remainder)
    VALUES($1,0,$2,123,$3,654321)`,[buyerId,vnDay(at),new Date(at-3210)]);
  await db.query('INSERT INTO v2_passive_day(account_id,vn_day,earned) VALUES($1,$2,321)',[buyerId,vnDay(at)]);
  await db.query(`INSERT INTO v2_till(account_id,bucket,amount,updated_at) VALUES
    ($1,'fleet',4321,$2),($1,'shop',1234,$2)`,[buyerId,new Date(at-2100)]);
}

async function seedActors(app,at){
  const ids=[];
  for(let i=0;i<3;i++){
    const {id}=await app.db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-7*86400000)]);
    ids.push(id);
    await app.db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'nx93_fixture:'+id]);
  }
  const [sellerId,buyerId,otherId]=ids,sessions=new Map();
  for(const id of ids)sessions.set(id,{id:randomUUID(),state:'active',channel:1,lastAcceptT:at,lastActiveMs:at,
    entity:{x:0,z:0,spd:0,yaw:0},v:{},trust:{level:1,say:true}});
  const contexts=new Map(ids.map(id=>[id,{canPlay:true,age:'18+',accountCreatedAt:at-7*86400000,position:{x:0,z:0},
    dailyLimitReached:false,playedMinutesToday:0,jobIdleMs:0}]));
  const context=id=>({...contexts.get(id),sessionId:sessions.get(id)?.id});
  for(const [name,value]of Object.entries({sessions:{byAccount:sessions,get:id=>sessions.get(id)},
    social:{sessionOf:id=>sessions.get(id),blocked:async()=>false},friends:{isFriend:async()=>true},
    quest3Authority:{context:async id=>context(id)},playtime:{usedTodayS:async()=>0},
    // Synthetic local identity labels; no real access credentials are used.
    auth:{verifyAccess:async label=>({sub:({nx93_seller:sellerId,nx93_buyer:buyerId,nx93_other:otherId})[label]})},
  }))app.has(name)?app.replace(name,value):app.provide(name,value);
  await app.db.tx(q=>ledger(q,buyerId,'nx93_seed:'+buyerId,'fixture',500000));
  await seedFleet(app.db,buyerId,at);
  return {sellerId,buyerId,otherId,sessions,contexts,context};
}

test('NX93 normal V2 discovery: HTTP repair quote, scored work and G11 complete repair once',async t=>{
  let at=atHour(10);
  const features=FEATURES.map(([name,mod])=>name==='game/v2'?[name,{register:async app=>{
    app.nowMs=()=>at;
    await registry(app); // Normal directory discovery, including svc_repair.
  }}]:[name,mod]);
  const run=await bootTestServer({}, {features,config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:true}}});
  try{
    const {sellerId,buyerId,sessions}=await seedActors(run.app,at);
    const call=async(path,body,who='buyer')=>{
      const response=await fetch(run.game+path,{method:'POST',headers:{authorization:'Bearer nx93_'+who,'content-type':'application/json'},body:JSON.stringify(body)});
      return {status:response.status,body:await response.json()};
    };
    const prepared=await call('/v1/services/repair/work',{action:'prepare',buyerId,target:{vehicle_id:'vehicle.1'}},'seller');
    const target={vehicle_id:'vehicle.1',task_id:prepared.body.taskId??'j4:'+randomUUID()};
    const quoted=await call('/v1/services',{action:'quote',kind:'repair',sellerId,target});
    t.diagnostic('NX93_HTTP_QUOTE '+JSON.stringify({prepare:prepared.status,...quoted}));
    assert.equal(quoted.status,200,JSON.stringify(quoted)); // Base: service_unavailable/503.
    assert.equal(prepared.status,200,JSON.stringify(prepared));
    assert.equal(quoted.body.price,18000);
    assert.equal(quoted.body.pairLeft,3);
    assert.equal(quoted.body.blocked,null);
    const order=await call('/v1/services',{action:'start',kind:'repair',sellerId,target,requestId:randomUUID()});
    assert.equal(order.status,200,JSON.stringify(order));
    const events=mechanicLog(prepared.body.task);
    at+=Math.ceil(events.at(-1).atMs);
    for(const session of sessions.values()){session.lastAcceptT=at;session.lastActiveMs=at;}
    const submitted=await call('/v1/services/repair/work',{action:'submit',taskId:prepared.body.taskId,events},'seller');
    assert.equal(submitted.status,200,JSON.stringify(submitted));
    assert.equal(submitted.body.valid,true);
    const completed=await call('/v1/services',{action:'complete',orderId:order.body.id,requestId:randomUUID()});
    assert.equal(completed.status,200,JSON.stringify(completed));
    assert.equal(completed.body.counted,true);
    const vehicle=await run.app.db.one("SELECT condition,wear_carry FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id='vehicle.1'",[buyerId]);
    assert.equal(vehicle.condition,100);assert.equal(Number(vehicle.wear_carry),0);
    const wages=await run.app.db.query("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND source='svc_wage'",[sellerId]);
    assert.equal(wages.rows.length,1);assert.equal(wages.rows[0].amount,completed.body.sellerGets);
    assert.ok(completed.body.sellerGets>0);
    const replay=await call('/v1/services',{action:'complete',orderId:order.body.id,requestId:randomUUID()});
    assert.equal(replay.status,200);assert.deepEqual(replay.body,{...completed.body,replay:true});
    assert.equal((await run.app.db.one("SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='svc_wage'",[sellerId])).n,1);
    for(const [key,value]of [['owner',buyerId],['price',1],['quality',1.25]]){
      const forged=await call('/v1/services',{action:'quote',kind:'repair',sellerId,target,[key]:value});
      assert.equal(forged.status,400,key);
    }
    assert.equal((await call('/v1/services/repair/work',{action:'prepare',buyerId,target:{vehicle_id:'vehicle.1'},rank:'chu'},'seller')).status,400);
    const fees=await run.app.db.one("SELECT sum(amount)::int AS n FROM wallet_ledger WHERE account_id=$1 AND source='svc_buy'",[buyerId]);
    assert.equal(fees.n,-18000);
    t.diagnostic('NX93_HTTP_FINANCE '+JSON.stringify(completed.body));
  }finally{
    await run.app.stop('nx93-http');
    assert.equal(run.app.timers.count,0);
  }
});

const repairURL=new URL('../src/game/v2/service_repair.js',import.meta.url);
const repair=fs.existsSync(repairURL)?await import(repairURL):null;
const host=createJobHost({tables,plugins:[mechanicPlugin]});
let db;
after(async()=>db?.close());
const denied=(promise,code)=>assert.rejects(promise,error=>error.message===code);

async function fixture({condition=70,freeDay=null,xp=0,level=1,hasVenue=false,startAt=atHour(10)}={}){
  assert.ok(repair,'NX93 repair provider must be present after the HTTP base witness');
  if(!db){db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);}
  let at=startAt,failAfterWage=false,failureReached=false;
  const scope=new AsyncLocalStorage(),statements=[],emitted=[],ports=[];
  const outside=()=>assert.notEqual(scope.getStore(),true,'global DB/nested transaction inside caller q');
  const appDb={one(...args){outside();return db.one(...args);},query(...args){outside();return db.query(...args);},
    exec(...args){outside();return db.exec(...args);},tx(fn){outside();return db.tx(q=>scope.run(true,()=>fn(Object.fromEntries(
      ['one','query','exec'].map(method=>[method,(...args)=>{statements.push(args[0]);return q[method](...args);}])))));}};
  const bus={on:()=>()=>{},emit:(...args)=>{outside();emitted.push(args);}};
  const app={...createServiceMap(),db:appDb,config:{v2:{enabled:true}},nowMs:()=>at,bus,onStop(){}};
  const actors=await seedActors(app,at),{sellerId,buyerId,sessions,contexts,context}=actors;
  contexts.get(sellerId).venues=hasVenue?['sua_xe']:[];
  app.replace('quest3Authority',{async context(id){outside();await appDb.one('SELECT 1');return context(id);},
    async contextInTx(q,id){await q.one('SELECT 1');return context(id);}});
  app.provide('jobs4Service',createServiceJobs4({db:appDb,now:()=>at}));
  await db.query('UPDATE v2_fleet_vehicles SET condition=$2 WHERE account_id=$1 AND vehicle_id=\'vehicle.1\'',[buyerId,condition]);
  await db.query('UPDATE v2_fleet SET free_repair_day=$2 WHERE account_id=$1',[buyerId,freeDay]);
  if(xp||level!==1)await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'sua_xe',$2,$3)",[sellerId,xp,level]);
  const inner=createServiceWork({app,kind:'repair',jobId:'sua_xe',reservedJobId:'svc_repair',host,tables});
  const work=Object.fromEntries(Object.entries(inner).map(([key,value])=>[key,typeof value==='function'?
    (...args)=>{ports.push(key);return value(...args);}:value]));
  const provider=repair.createRepairServiceProvider({app,work,tables});
  const services=createServices({db:appDb,tables,now:()=>at,passive:createPassive({tables,now:()=>at}),
    ledger:async(...args)=>{const result=await ledger(...args);if(failAfterWage&&args[3]==='svc_wage'){
      failureReached=true;throw Object.assign(Error('nx93_post_delivery_rollback'),{status:409});}return result;},
    sessions:()=>app.get('sessions'),social:()=>app.get('social'),friends:()=>app.get('friends'),
    authority:()=>app.get('quest3Authority'),trust:()=>({level:async()=>1}),bus:()=>bus});
  app.provide('v2services',services);registerServiceProvider(app,'repair',provider);
  const advance=ms=>{assert.ok(ms>=0);at+=ms;for(const session of sessions.values()){session.lastAcceptT=at;session.lastActiveMs=at;}};
  const prep=(target={vehicle_id:'vehicle.1'})=>work.prepare(sellerId,{buyerId,target});
  const input=p=>({kind:'repair',sellerId,target:{...p.target,task_id:p.taskId}});
  const start=(p,extra={})=>services.start(buyerId,{...input(p),requestId:randomUUID(),...extra});
  const quote=p=>services.quote(buyerId,input(p));
  const submit=(p,events=mechanicLog(p.task))=>work.submit(sellerId,{taskId:p.taskId,events});
  const row=id=>db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[sellerId,id]);
  const complete=o=>services.complete(buyerId,{orderId:o.id});
  const ready=async({waitBeforeOrder=0,logOptions}={})=>{
    const p=await prep(),events=mechanicLog(p.task,logOptions);advance(waitBeforeOrder);
    const o=await start(p);advance(Math.ceil(events.at(-1).atMs)-waitBeforeOrder);
    const submitted=await submit(p,events);return {p,o,events,submitted};
  };
  return {app,appDb,...actors,work,provider,services,advance,prep,input,start,quote,submit,row,complete,ready,
    statements,emitted,ports,get now(){return at;},failAfterWage(value){failAfterWage=value;},get failureReached(){return failureReached;}};
}

async function fleetSnapshot(f){
  const ids=[f.buyerId,f.sellerId];
  return {
    main:await db.one('SELECT * FROM v2_fleet WHERE account_id=$1',[f.buyerId]),
    vehicles:(await db.query('SELECT * FROM v2_fleet_vehicles WHERE account_id=$1 ORDER BY vehicle_id',[f.buyerId])).rows,
    receipts:(await db.query('SELECT * FROM v2_fleet_receipts WHERE account_id=$1 ORDER BY request_id',[f.buyerId])).rows,
    legacyTill:await db.one('SELECT * FROM v2_fleet_till WHERE account_id=$1',[f.buyerId]),
    sharedTill:(await db.query('SELECT * FROM v2_till WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,bucket',[ids])).rows,
    earned:(await db.query('SELECT * FROM v2_passive_day WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,vn_day',[ids])).rows,
    credits:(await db.query('SELECT * FROM v2_passive_credit WHERE account_id=ANY($1::uuid[]) ORDER BY key',[ids])).rows,
    rentals:(await db.query("SELECT * FROM v2_service_log WHERE kind='fleet_rental' AND (buyer_id=$1 OR seller_id=$1) ORDER BY order_id",[f.buyerId])).rows,
  };
}
async function settlementSnapshot(f){
  return {fleet:await fleetSnapshot(f),
    wallet:(await db.query('SELECT * FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) ORDER BY id',[[f.buyerId,f.sellerId]])).rows,
    work:(await db.query('SELECT * FROM v2_jobs4_task WHERE account_id=$1 ORDER BY task_id',[f.sellerId])).rows,
    orders:(await db.query('SELECT * FROM v2_service_order WHERE buyer_id=$1 ORDER BY id',[f.buyerId])).rows,
    logs:(await db.query('SELECT * FROM v2_service_log WHERE buyer_id=$1 ORDER BY order_id',[f.buyerId])).rows,
    economy:(await db.query("SELECT * FROM economy_daily WHERE source IN ('svc_buy','svc_wage') ORDER BY day,job_id,flow,source")).rows};
}
function repairedSnapshot(before,free,at){
  const expected=structuredClone(before);
  expected.main.revision++;
  if(free)expected.main.free_repair_day=vnDay(at);
  expected.vehicles[0].condition=100;expected.vehicles[0].wear_carry='0';
  return expected;
}
function soloState(snapshot){
  const main=snapshot.main,cursor=snapshot.receipts.find(r=>r.request_id==='i1_accrual_cursor').result;
  return {...initialFleet(cursor.accruedAt),licensedAt:+main.licensed_at,level:main.level,nextVehicleId:main.next_vehicle_id,
    revision:main.revision,freeRepairDay:main.free_repair_day,accruedAt:cursor.accruedAt,remainder:cursor.remainder,earnedDay:cursor.earnedDay,
    vehicles:snapshot.vehicles.map(v=>({id:v.vehicle_id,kind:v.kind,slot:v.slot,tier:v.tier,condition:v.condition,fuel:Number(v.fuel),
      driverUntil:v.driver_until===null?null:+v.driver_until,odometerM:v.odometer_m,wearCarry:Number(v.wear_carry),usedAt:v.used_at===null?null:+v.used_at}))};
}

test('NX93 q-only provider binds G9 quote and consumes the real mechanic proof with only repair effects',async t=>{
  const f=await fixture(),before=await fleetSnapshot(f);
  for(const key of ['jobId','quote','verify','deliver'])assert.equal(typeof f.provider[key],'function');
  assert.equal(f.provider.jobId(),'sua_xe');
  const p=await f.prep(),quote=await f.quote(p),row=await f.row(p.taskId);
  assert.equal(row.job_id,'svc_repair');assert.equal(row.status,'accepted');
  assert.equal(row.settlement_context.innerMin,host.plugin('sua_xe').minDurationS(p.task));
  assert.equal(p.minDurationS,row.settlement_context.innerMin);
  assert.equal(p.rank,'hoc_viec');assert.equal(p.task.rank,p.rank);
  assert.equal(quote.price,repairQuote({condition:70},{freeRepairDay:null},tables,f.now).amount);
  assert.deepEqual(quote.details,{vehicleId:'vehicle.1',condition:70,free:false,taskId:p.taskId,buyerId:f.buyerId,sellerId:f.sellerId});
  assert.deepEqual(await fleetSnapshot(f),before,'preparation and quote cannot repair or accrue');
  const o=await f.start(p),order=await db.one('SELECT * FROM v2_service_order WHERE id=$1',[o.id]);
  assert.deepEqual(order.quote_details,quote.details);
  const events=mechanicLog(p.task);f.advance(Math.ceil(events.at(-1).atMs));
  const submitted=await f.submit(p,events),verified=await f.appDb.tx(q=>f.provider.verify(q,order));
  const twin=host.evaluate({jobId:'sua_xe',task:p.task,events,elapsedS:(f.now-p.acceptedAt)/1000});
  assert.equal(twin.valid,true);assert.equal(submitted.quality,twin.quality);assert.equal(submitted.verifiedMinutes,twin.verifiedMinutes);
  assert.equal((await f.row(p.taskId)).events_hash,eventsHash(events));
  assert.deepEqual((await f.row(p.taskId)).task.boundOrderId,o.id);
  f.statements.length=0;
  const receipt=await f.complete(o),after=await fleetSnapshot(f);
  assert.deepEqual(after,repairedSnapshot(before,false,f.now));
  assert.equal(receipt.seconds,Math.floor(verified.seconds));assert.equal(receipt.buyerPays,18000);
  assert.equal(receipt.intoTill,0);assert.equal(receipt.counted,true);
  const consumed=await f.row(p.taskId);
  for(const key of ['wage','xp','job_xp','active_seconds'])assert.equal(consumed[key],0,key);
  assert.equal(consumed.status,'done');assert.deepEqual(consumed.evaluation,twin);
  assert.ok(f.ports.includes('readForQuote'));assert.ok(f.ports.includes('readVerified'));assert.ok(f.ports.includes('consume'));
  const mutations=f.statements.filter(sql=>/^(UPDATE|INSERT|DELETE)/.test(sql));
  assert.ok(mutations.some(sql=>sql.startsWith('UPDATE v2_fleet_vehicles SET condition=100,wear_carry=0')));
  assert.equal(mutations.some(sql=>/^(UPDATE|INSERT|DELETE).*v2_fleet_(receipts|till)/.test(sql)),false);
  assert.ok(f.statements.some(sql=>sql.includes("status='active' FOR UPDATE")));
  assert.equal(f.emitted.length,2);assert.ok(f.emitted.every(([name])=>name==='v2.service.done'));
  const wage=await db.one("SELECT source,amount,idempotency_key FROM wallet_ledger WHERE idempotency_key=$1",['svc_wage:'+o.id]);
  const fee=await db.one("SELECT source,amount FROM wallet_ledger WHERE idempotency_key=$1",['svc_buy:'+o.id]);
  assert.deepEqual(wage,{source:'svc_wage',amount:receipt.sellerGets,idempotency_key:'svc_wage:'+o.id});
  assert.deepEqual(fee,{source:'svc_buy',amount:-18000});
  assert.ok(await db.one("SELECT 1 FROM economy_daily WHERE source='svc_wage' AND job_id='sua_xe' AND flow='income'"));
  assert.ok(await db.one("SELECT 1 FROM economy_daily WHERE source='svc_buy' AND job_id='none' AND flow='expense'"));
  t.diagnostic('NX93_EFFECTS '+JSON.stringify({buyerPays:receipt.buyerPays,sellerGets:receipt.sellerGets,seconds:receipt.seconds,
    quality:submitted.quality,revisionDelta:after.main.revision-before.main.revision,cursorPreserved:true,receiptRows:after.receipts.length}));
});

const repairCases=[
  {id:'paid_70',condition:70,freeDay:null,amount:18000,free:false},
  {id:'paid_one_point',condition:99,freeDay:null,amount:600,free:false},
  {id:'stall_boundary',condition:10,freeDay:null,amount:54000,free:false},
  {id:'emergency_unused',condition:9,freeDay:null,amount:0,free:true},
  {id:'emergency_previous_day',condition:9,freeDay:'2026-11-01',amount:0,free:true},
  {id:'emergency_used',condition:9,freeDay:'2026-11-02',amount:54600,free:false},
  {id:'zero_condition_free',condition:0,freeDay:null,amount:0,free:true},
  {id:'zero_condition_cap',condition:0,freeDay:'2026-11-02',amount:60000,free:false},
];
for(const c of repairCases)test('NX93 G9/solo twin '+c.id+' preserves the deliberate online passive cursor',async t=>{
  const f=await fixture(c),before=await fleetSnapshot(f),initial=soloState(before);
  const q=repairQuote(initial.vehicles[0],initial,tables,f.now);
  assert.equal(q.amount,c.amount);assert.equal(q.free,c.free);
  const {o,submitted}=await f.ready(),receipt=await f.complete(o);
  assert.equal(receipt.buyerPays,c.amount);assert.equal(receipt.counted,true);assert.equal(receipt.sellerGets,16250);
  assert.deepEqual(await fleetSnapshot(f),repairedSnapshot(before,c.free,f.now));
  const store=createMemorySoloStore();store.set('fleet.state',initial);
  store.set('v2.wallet',{v:1,balance:500000,pendingCredit:0,receipts:{},order:[]});
  const wallet=createSoloWallet({store,tables,now:()=>f.now});
  const solo=createSoloFleet({store,wallet,tables,now:()=>f.now,transportLevel:()=>10});
  const body={action:'repair',vehicleId:'vehicle.1',requestId:'nx93_solo_'+c.id};
  const result=solo.transact(body);
  assert.equal(result.ok,true,JSON.stringify(result));assert.deepEqual(result.repair,q);assert.equal(result.amount,-c.amount||0);
  assert.equal(result.state.revision,initial.revision+1);assert.equal(wallet.balance(),500000-c.amount);
  const after=soloState(await fleetSnapshot(f)),saved=store.get('fleet.state');
  assert.deepEqual(saved.vehicles,after.vehicles);assert.equal(saved.freeRepairDay,after.freeRepairDay);
  assert.equal(saved.remainder,0);assert.equal(after.remainder,initial.remainder);
  assert.equal(after.accruedAt,initial.accruedAt);assert.equal(saved.accruedAt,f.now);
  assert.deepEqual(solo.transact(body),result);assert.equal(wallet.balance(),500000-c.amount);
  assert.equal(submitted.quality,1.25);
  const money=(await db.query("SELECT source,amount FROM wallet_ledger WHERE idempotency_key=ANY($1::text[]) ORDER BY source",[['svc_buy:'+o.id,'svc_wage:'+o.id]])).rows;
  assert.equal(money.filter(row=>row.source==='svc_buy').length,c.amount?1:0);
  t.diagnostic('NX93_TWIN '+JSON.stringify({case:c.id,quote:q,buyerPays:receipt.buyerPays,sellerGets:receipt.sellerGets,
    soloRemainder:saved.remainder,onlineRemainder:after.remainder,onlineCursor:after.accruedAt}));
});

test('NX93 three counted repairs exhaust the pair cap and exact VN midnight restores it',async t=>{
  const f=await fixture(),receipts=[];
  for(let i=0;i<3;i++){
    if(i)await db.query("UPDATE v2_fleet_vehicles SET condition=70 WHERE account_id=$1 AND vehicle_id='vehicle.1'",[f.buyerId]);
    const p=await f.prep();assert.equal((await f.quote(p)).pairLeft,3-i);
    const o=await f.start(p),events=mechanicLog(p.task);f.advance(Math.ceil(events.at(-1).atMs));await f.submit(p,events);
    receipts.push(await f.complete(o));
  }
  await db.query("UPDATE v2_fleet_vehicles SET condition=70 WHERE account_id=$1 AND vehicle_id='vehicle.1'",[f.buyerId]);
  const p=await f.prep(),before=await settlementSnapshot(f),q=await f.quote(p);
  assert.equal(q.blocked,'pair_cap');assert.equal(q.pairLeft,0);await denied(f.start(p),'pair_cap');
  assert.deepEqual(await settlementSnapshot(f),before);
  await f.work.cancel(f.sellerId,{taskId:p.taskId});
  const oldDay=vnDay(f.now),next=Date.parse(oldDay+'T00:00:00+07:00')+86400000;
  f.advance(next-f.now);assert.notEqual(vnDay(f.now),oldDay);
  const nextP=await f.prep(),nextQ=await f.quote(nextP);assert.equal(nextQ.pairLeft,3);assert.equal(nextQ.blocked,null);
  const o=await f.start(nextP),events=mechanicLog(nextP.task);f.advance(Math.ceil(events.at(-1).atMs));await f.submit(nextP,events);
  assert.equal((await f.complete(o)).counted,true);
  const counts=(await db.query('SELECT vn_day::text AS day,count(*)::int AS n FROM v2_service_log WHERE buyer_id=$1 AND counted GROUP BY vn_day ORDER BY vn_day',[f.buyerId])).rows;
  assert.deepEqual(counts.map(row=>row.n),[3,1]);
  t.diagnostic('NX93_PAIR_CAP '+JSON.stringify({counts,buyerPays:receipts.map(row=>row.buyerPays),sellerGets:receipts.map(row=>row.sellerGets)}));
});

test('NX93 emergency free repair is account-wide once per VN day',async()=>{
  const f=await fixture({condition:9}),{o}=await f.ready();assert.equal((await f.complete(o)).buyerPays,0);
  await db.query("UPDATE v2_fleet_vehicles SET condition=9 WHERE account_id=$1 AND vehicle_id='vehicle.2'",[f.buyerId]);
  const p=await f.prep({vehicle_id:'vehicle.2'}),q=await f.quote(p);
  assert.equal(q.price,54600);assert.equal(q.details.free,false);
  await f.work.cancel(f.sellerId,{taskId:p.taskId});
  f.advance(Date.parse(vnDay(f.now)+'T00:00:00+07:00')+86400000-f.now);
  const next=await f.prep({vehicle_id:'vehicle.2'});assert.equal((await f.quote(next)).price,0);
});

for(const c of ['not_damaged','foreign_vehicle','unlicensed'])test('NX93 rejects '+c+' under caller q without effects',async()=>{
  const f=await fixture({condition:c==='not_damaged'?100:70});
  let target={vehicle_id:'vehicle.1'},code='not_damaged';
  if(c==='foreign_vehicle'){
    await seedFleet(db,f.otherId,f.now);
    await db.query("UPDATE v2_fleet_vehicles SET vehicle_id='vehicle.999' WHERE account_id=$1 AND vehicle_id='vehicle.1'",[f.otherId]);
    target={vehicle_id:'vehicle.999'};code='vehicle_not_owned';
  }
  if(c==='unlicensed'){await db.query('UPDATE v2_fleet SET licensed_at=NULL WHERE account_id=$1',[f.buyerId]);code='licence_required';}
  const p=await f.prep(target),before=await settlementSnapshot(f);
  await denied(f.quote(p),code);await denied(f.start(p),code);assert.deepEqual(await settlementSnapshot(f),before);
});

for(const change of ['condition','already_repaired','ownership','free_used','free_restored','free_rollover'])test('NX93 changed '+change+' quote state returns shop_changed atomically',async()=>{
  const emergency=change.startsWith('free_');
  const f=await fixture({condition:emergency?9:70,freeDay:change==='free_restored'||change==='free_rollover'?'2026-11-02':null,
    ...(change==='free_rollover'?{startAt:Date.parse('2026-11-02T23:55:00+07:00')}:{})});
  const {o}=await f.ready();
  if(change==='condition'||change==='already_repaired')await db.query("UPDATE v2_fleet_vehicles SET condition=$2 WHERE account_id=$1 AND vehicle_id='vehicle.1'",[f.buyerId,change==='condition'?69:100]);
  if(change==='ownership')await db.query("DELETE FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id='vehicle.1'",[f.buyerId]);
  if(change==='free_used'||change==='free_restored')await db.query('UPDATE v2_fleet SET free_repair_day=$2 WHERE account_id=$1',[f.buyerId,change==='free_used'?vnDay(f.now):null]);
  if(change==='free_rollover'){
    const midnight=Date.parse(vnDay(f.now)+'T00:00:00+07:00')+86400000;
    f.advance(midnight-f.now);
  }
  const before=await settlementSnapshot(f),events=f.emitted.length;
  await denied(f.complete(o),'shop_changed');assert.deepEqual(await settlementSnapshot(f),before);assert.equal(f.emitted.length,events);
});

for(const invalid of ['invalid','afk','future','too_short'])test('NX93 rejects '+invalid+' mechanic evidence and leaves proof unpaid',async()=>{
  const f=await fixture(),p=await f.prep(),o=await f.start(p),events=mechanicLog(p.task);
  f.advance(Math.ceil(events.at(-1).atMs)-(invalid==='too_short'?1:0));
  if(invalid==='invalid')events[0].payload.partId='not_a_task_part';
  if(invalid==='future'){events.at(-1).atMs+=1000;events.at(-1).reactionMs+=1000;}
  if(invalid==='afk'){const s=f.sessions.get(f.sellerId);s.questJobActionAt=f.now;s.questJobIdleMs=tables.economy.afkMs;}
  const before=await settlementSnapshot(f);
  await denied(f.submit(p,events),invalid==='too_short'?'not_eligible':'invalid_evidence');
  assert.deepEqual(await settlementSnapshot(f),before);
  await denied(f.complete(o),'order_unbound');assert.deepEqual(await settlementSnapshot(f),before);
});

test('NX93 unbound, ordinary-paid and consumed work cannot authorize another repair',async()=>{
  const f=await fixture(),p=await f.prep(),o=await f.start(p),before=await settlementSnapshot(f);
  await denied(f.complete(o),'order_unbound');assert.deepEqual(await settlementSnapshot(f),before);
  await db.query("UPDATE v2_jobs4_task SET job_id='sua_xe',status='done',wage=100,active_seconds=240 WHERE account_id=$1 AND task_id=$2",[f.sellerId,p.taskId]);
  const paid=await settlementSnapshot(f);await denied(f.complete(o),'work_missing');assert.deepEqual(await settlementSnapshot(f),paid);
  const g=await fixture(),ready=await g.ready();await g.complete(ready.o);
  await denied(g.appDb.tx(q=>g.work.readVerified(q,{order:{id:ready.o.id}})),'work_consumed');
  await denied(g.start(ready.p),'not_eligible');
  const jobs=createJobs4({db:g.appDb,tables,plugins:[mechanicPlugin],now:()=>g.now});
  const result=await jobs.finish(g.sellerId,{taskId:ready.p.taskId,reqId:3,events:ready.events},g.context(g.sellerId));
  assert.deepEqual(result,{...ready.submitted,replay:true});
  assert.ok(Array.isArray(await jobs.offers(g.sellerId,g.context(g.sellerId))));
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[g.sellerId])).n,0);
});

test('NX93 insufficient funds at start and complete preserve work, fleet and passive state',async()=>{
  const f=await fixture(),p=await f.prep();
  await db.tx(q=>ledger(q,f.buyerId,'nx93_drain:'+f.buyerId,'fixture',-500000));
  const before=await settlementSnapshot(f),quote=await f.quote(p);assert.equal(quote.blocked,'funds');
  await denied(f.start(p),'insufficient_funds');assert.deepEqual(await settlementSnapshot(f),before);
  const g=await fixture(),ready=await g.ready();
  await db.tx(q=>ledger(q,g.buyerId,'nx93_drain:'+g.buyerId,'fixture',-500000));
  const started=await settlementSnapshot(g);await denied(g.complete(ready.o),'insufficient_funds');
  assert.deepEqual(await settlementSnapshot(g),started);
});

test('NX93 seller wallet cap prevents settlement before consuming proof or repairing',async()=>{
  const f=await fixture(),{o}=await f.ready();
  // A historical wallet at the authored cap, with each fixture grant within
  // the existing ledger's per-row limit and exact cumulative balances.
  await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
    SELECT $1::uuid,'nx93_full:'||($1::uuid)::text||':'||n,'fixture',LEAST(1500000,$2::bigint-(n-1)*1500000::bigint),
    LEAST($2::bigint,n*1500000::bigint),n FROM generate_series(1,(($2::bigint+1499999)/1500000)::int) n`,[f.sellerId,tables.economy.walletCap]);
  const before=await settlementSnapshot(f);await denied(f.complete(o),'wallet_full');assert.deepEqual(await settlementSnapshot(f),before);
});

for(const condition of [9,70])test('NX93 post-delivery rollback and concurrent replay for condition '+condition,async t=>{
  const f=await fixture({condition}),{p,o}=await f.ready(),before=await settlementSnapshot(f);
  f.failAfterWage(true);await denied(f.complete(o),'nx93_post_delivery_rollback');
  assert.equal(f.failureReached,true);assert.deepEqual(await settlementSnapshot(f),before);assert.deepEqual(f.emitted,[]);
  f.failAfterWage(false);
  const receipts=await Promise.all([f.complete(o),f.complete(o)]);
  assert.deepEqual(receipts[1],{...receipts[0],replay:true});
  assert.deepEqual(await fleetSnapshot(f),repairedSnapshot(before.fleet,condition===9,f.now));
  assert.equal((await f.row(p.taskId)).status,'done');assert.equal(f.emitted.length,2);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[o.id])).n,1);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1",['svc_wage:'+o.id])).n,1);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1",['svc_buy:'+o.id])).n,condition===9?0:1);
  t.diagnostic('NX93_ROLLBACK '+JSON.stringify({condition,failureReached:true,committedOnFailure:0,concurrentCompletions:2,repairCount:1,wageCount:1}));
});

test('NX93 G11 wages use trusted rank, scored quality and submitted order seconds independently of buyer bill',async t=>{
  const results=[];
  for(const rank of [{xp:0,level:1,id:'hoc_viec'},{xp:800,level:4,id:'tho'},{xp:3500,level:7,id:'tho_ca'},{xp:10500,level:10,id:'chu',hasVenue:true}]){
    for(const lowQuality of [false,true])for(const condition of [9,99]){
      const f=await fixture({...rank,condition}),p=await f.prep();assert.equal(p.rank,rank.id);
      assert.equal(p.task.rank,rank.id);
      const events=mechanicLog(p.task,{torqueErrorDeg:lowQuality?p.task.torque.arcWidthDeg:0});
      f.advance(30000);const o=await f.start(p);f.advance(Math.ceil(events.at(-1).atMs)-30000);
      const submitted=await f.submit(p,events),stored=await f.row(p.taskId);
      f.advance(15000); // Idle after submit cannot add paid time.
      const receipt=await f.complete(o),seconds=Math.floor(Math.min(submitted.verifiedMinutes*60,(submitted.submittedAt-o.createdAt)/1000));
      const expected=shiftPay(tables.economy,{rank:rankOf(rank.level,{hasVenue:rank.hasVenue===true}),seconds,quality:submitted.quality,
        modifiers:stored.modifiers,groupRealPlayers:1,minutesWorkedToday:0,earnedToday:0,
        dailyCap:dailyCap(tables.economy,7*86400000+(f.now-atHour(10))),afkMs:stored.settlement_context.afkMs});
      assert.equal(receipt.seconds,seconds);assert.equal(receipt.sellerGets,expected);assert.equal(receipt.buyerPays,condition===9?0:600);
      assert.ok(receipt.seconds<(f.now-p.acceptedAt)/1000-40);
      assert.ok(submitted.quality>=.8&&submitted.quality<=1.25);
      if(lowQuality)assert.ok(submitted.quality<1.25);else assert.equal(submitted.quality,1.25);
      assert.equal(submitted.quality,host.evaluate({jobId:'sua_xe',task:p.task,events,elapsedS:submitted.verifiedMinutes*60}).quality);
      results.push({rank:rank.id,quality:submitted.quality,seconds,buyerPays:receipt.buyerPays,sellerGets:receipt.sellerGets});
    }
  }
  for(let i=0;i<results.length;i+=2)assert.equal(results[i].sellerGets,results[i+1].sellerGets);
  t.diagnostic('NX93_WAGE_MATRIX '+JSON.stringify(results));
});

test('NX93 target and reservation identity cannot select another buyer, seller or vehicle',async()=>{
  const f=await fixture(),p=await f.prep(),input={...f.input(p),buyerId:f.buyerId,now:f.now},before=await settlementSnapshot(f);
  for(const target of [{task_id:p.taskId},{...input.target,vehicle_id:'vehicle.0'},
    {...input.target,owner:f.buyerId},{...input.target,price:1},{...input.target,quality:1.25}]){
    await denied(f.appDb.tx(q=>f.provider.quote(q,{...input,target})),'bad_request');
  }
  await denied(f.appDb.tx(q=>f.provider.quote(q,{...input,buyerId:f.otherId})),'work_mismatch');
  await denied(f.appDb.tx(q=>f.provider.quote(q,{...input,sellerId:f.otherId})),'work_missing');
  await denied(f.appDb.tx(q=>f.provider.quote(q,{...input,target:{...input.target,vehicle_id:'vehicle.2'}})),'work_mismatch');
  assert.deepEqual(await settlementSnapshot(f),before);
});

for(const invalid of ['future','invalid','afk','unbound','paid','changed_events','wrong_order','quality_bounds']){
  test('NX93 persisted '+invalid+' proof cannot settle or change the repair',async()=>{
    const f=await fixture(),{p,o}=await f.ready(),row=await f.row(p.taskId);
    let code='work_unverified';
    if(invalid==='future')await db.query('UPDATE v2_jobs4_task SET submitted_at=$3 WHERE account_id=$1 AND task_id=$2',[f.sellerId,p.taskId,new Date(f.now+1)]);
    if(invalid==='invalid')await db.query('UPDATE v2_jobs4_task SET valid=false WHERE account_id=$1 AND task_id=$2',[f.sellerId,p.taskId]);
    if(invalid==='afk')await db.query('UPDATE v2_jobs4_task SET evaluation=$3 WHERE account_id=$1 AND task_id=$2',[f.sellerId,p.taskId,JSON.stringify({...row.evaluation,flags:['afk']})]);
    if(invalid==='unbound'){
      code='order_unbound';await db.query('UPDATE v2_jobs4_task SET task=$3 WHERE account_id=$1 AND task_id=$2',[f.sellerId,p.taskId,JSON.stringify({...row.task,boundOrderId:null})]);
    }
    if(invalid==='paid'){
      code='work_consumed';await db.query("UPDATE v2_jobs4_task SET status='done',wage=100 WHERE account_id=$1 AND task_id=$2",[f.sellerId,p.taskId]);
    }
    if(invalid==='changed_events')await db.query('UPDATE v2_jobs4_task SET settlement_context=$3 WHERE account_id=$1 AND task_id=$2',
      [f.sellerId,p.taskId,JSON.stringify({...row.settlement_context,eventsJson:'[]'})]);
    if(invalid==='wrong_order')await db.query('UPDATE v2_jobs4_task SET result=$3 WHERE account_id=$1 AND task_id=$2',
      [f.sellerId,p.taskId,JSON.stringify({...row.result,orderId:randomUUID()})]);
    if(invalid==='quality_bounds')await db.query('UPDATE v2_jobs4_task SET evaluation=$3 WHERE account_id=$1 AND task_id=$2',
      [f.sellerId,p.taskId,JSON.stringify({...row.evaluation,quality:1.251})]);
    const before=await settlementSnapshot(f);await denied(f.complete(o),code);assert.deepEqual(await settlementSnapshot(f),before);
  });
}

for(const gate of ['transactional_authority','daily_limit','stale_session'])test('NX93 caller-q eligibility rechecks '+gate,async()=>{
  const f=await fixture(),{o}=await f.ready();
  if(gate==='transactional_authority'){
    const authority=f.app.get('quest3Authority');
    f.app.replace('quest3Authority',{context:authority.context,async contextInTx(q,id){
      return {...await authority.contextInTx(q,id),canPlay:id!==f.buyerId};
    }});
  }
  if(gate==='daily_limit'){
    await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.buyerId]);
    await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,3600)',[f.buyerId,vnDay(f.now)]);
  }
  if(gate==='stale_session')f.sessions.get(f.buyerId).lastAcceptT=f.now-2501;
  const before=await settlementSnapshot(f);await denied(f.complete(o),'not_eligible');assert.deepEqual(await settlementSnapshot(f),before);
});

test('NX93 existing rental rows and every unrelated fleet field survive a repair',async()=>{
  const f=await fixture(),rental=await db.one(`INSERT INTO v2_service_order(buyer_id,seller_id,kind,job_id,status,quoted_price,price_factor,target,start_request,created_at,expires_at)
    VALUES($1,$2,'fleet_rental','taxi','done',25000,1,$3,$4,$5,$6) RETURNING id`,
    [f.otherId,f.buyerId,JSON.stringify({vehicle_id:'vehicle.2'}),randomUUID(),new Date(f.now-1000),new Date(f.now+86400000)]);
  await db.query(`INSERT INTO v2_service_log(order_id,buyer_id,seller_id,kind,vn_day,counted,buyer_paid,seller_got,into_till,seconds,lease_from,lease_until,receipt)
    VALUES($1,$2,$3,'fleet_rental',$4,true,25000,15000,15000,86400,$5,$6,$7)`,
    [rental.id,f.otherId,f.buyerId,vnDay(f.now),new Date(f.now-1000),new Date(f.now+86400000),JSON.stringify({priorRental:true})]);
  const before=await fleetSnapshot(f),{o}=await f.ready();await f.complete(o);
  assert.equal(before.rentals.length,1);assert.deepEqual(await fleetSnapshot(f),repairedSnapshot(before,false,f.now));
});

test('NX93 same-device buyer receives the repair without a counted wage or pair credit',async()=>{
  const f=await fixture();
  // Revoked synthetic history is sufficient for G11's device intersection;
  // the deliberately invalid hash cannot serve as an access credential.
  await db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at,revoked_at) VALUES($1,$2,$3,$4,$4)',
    [f.sellerId,Buffer.from('nx93_unusable_fixture:'+f.sellerId),'nx93_fixture:'+f.buyerId,new Date(f.now)]);
  const before=await fleetSnapshot(f),{o}=await f.ready(),receipt=await f.complete(o);
  assert.equal(receipt.counted,false);assert.equal(receipt.sellerGets,0);assert.equal(receipt.buyerPays,18000);
  assert.deepEqual(await fleetSnapshot(f),repairedSnapshot(before,false,f.now));
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='svc_wage'",[f.sellerId])).n,0);
});
