import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID,createHash} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as serviceMap,createBus} from '../src/app.js';
import {nullLogger} from '../src/log.js';
import {createServices,ORDER_TTL_MS,settleRequest} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {ledger} from '../src/game/quest3_store.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {servicePlugins} from '../../js/shared/v2/jobs/service/index.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createMemorySoloStore,replayLog} from '../../tests/v2/harness.mjs';
import {tables,atHour,serviceContext,serviceLog} from '../../tests/v2/g6f_contract.test.mjs';
import {eventsHash} from '../../js/shared/v2/jobs/score_util.js';
import {vnDay} from '../../js/shared/v2/clock.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {FEATURES} from '../src/main.js';
import {register as registry,loadV2Features} from '../src/game/v2/registry.js';
import {i1Server} from '../src/game/v2/integration/server.js';
import {createPlaytime} from '../src/game/playtime.js';
import {encodeShot} from '../../js/shared/v2/jobs/service/photo_geom.js';
import {SERVICE_PAIR_CAPS} from '../../js/shared/v2/services.js';

const url=new URL('../src/game/v2/service_work.js',import.meta.url);
const kernel=fs.existsSync(url)?await import(url):null;
const jobsByKind={repair:'sua_xe',photo:'chup_anh',tour:'huong_dan'};
const host=createJobHost({tables,plugins:servicePlugins});
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);
 await db.exec('CREATE TABLE nxwg_effect(order_id uuid PRIMARY KEY,target jsonb NOT NULL)');});
after(async()=>db?.close());
const denied=(p,code)=>assert.rejects(p,e=>e.message===code);

async function fixture(kind='repair'){
 // Isolated app: this fixture does not discover production providers.
 assert.ok(kernel,'shared kernel must exist; base order regression is in nxwg_boot');
 let at=atHour(10),failDelivery=false;const scope=new AsyncLocalStorage();
 const ids=[];
 for(let i=0;i<4;i++)ids.push((await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-7*86400000)])).id);
 const [sellerId,buyerId,otherId,otherBuyer]=ids,sessions=new Map(),contexts=new Map();
 for(const id of ids)await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'nxwg:'+id]);
 for(const id of ids){sessions.set(id,{id:randomUUID(),state:'active',channel:1,lastAcceptT:at,entity:{x:0,z:0},v:{}});contexts.set(id,serviceContext());}
 // Fail immediately if a collaborator calls the global DB from a caller tx.
 const appDb={one(...a){assert.notEqual(scope.getStore(),true,'nested global db.one');return db.one(...a);},
  query(...a){assert.notEqual(scope.getStore(),true,'nested global db.query');return db.query(...a);},
  async tx(fn){assert.notEqual(scope.getStore(),true,'nested db.tx');return db.tx(q=>scope.run(true,()=>fn(q)));}};
 const app={...serviceMap(),db:appDb,config:{v2:{enabled:true}},bus:createBus(nullLogger),nowMs:()=>at,onStop(){}};
 app.provide('sessions',{get:id=>sessions.get(id),byAccount:sessions});
 app.provide('social',{sessionOf:id=>sessions.get(id),blocked:async()=>false});
 app.provide('friends',{isFriend:async()=>true});
 app.provide('quest3Authority',{async context(id){await appDb.one('SELECT 1');return {...contexts.get(id),sessionId:sessions.get(id)?.id};}});
 app.provide('playtime',{usedTodayS:async()=>0});
 app.provide('jobs4Service',{async serviceCtx(q){await q.one('SELECT 1');return {soUnlocked:[]};}});
 const work=kernel.createServiceWork({app,kind,jobId:jobsByKind[kind],reservedJobId:'svc_'+kind,host,tables,extraIds:kind==='photo'?['photoId']:[]});
 const services=createServices({db:appDb,tables,now:()=>at,passive:createPassive({tables,now:()=>at}),ledger,
  sessions:()=>app.get('sessions'),social:()=>app.get('social'),friends:()=>app.get('friends'),
  trust:()=>({level:async()=>1}),authority:()=>app.get('quest3Authority'),bus:()=>({emit(){}})});
 app.provide('v2services',services);
 const provider={jobId:()=>jobsByKind[kind],async quote(q,input){await work.readForQuote(q,input);return {price:kind==='tour'?0:kind==='photo'?20000:6000};},
  verify:(q,order)=>work.readVerified(q,{order}),async deliver(q,order){await work.consume(q,{order});
   await q.query('INSERT INTO nxwg_effect(order_id,target) VALUES($1,$2)',[order.id,JSON.stringify(order.target)]);
   if(failDelivery)throw Object.assign(Error('effect_failure'),{status:409});}};
 kernel.registerServiceProvider(app,kind,provider);
 await db.tx(q=>ledger(q,buyerId,'nxwg_seed:'+buyerId,'fixture',500000));
 const advance=ms=>{at+=ms;for(const s of sessions.values())s.lastAcceptT=at;};
 const prep=(extra={})=>work.prepare(sellerId,{buyerId,target:{vehicle_id:'test_vehicle'},...extra});
 const order=(prepared,extra={})=>services.start(buyerId,{kind,sellerId,target:{...prepared.target,task_id:prepared.taskId},requestId:randomUUID(),...extra});
 const row=taskId=>db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[sellerId,taskId]);
 const submit=(p,events=serviceLog(p.task),extra={})=>work.submit(sellerId,{taskId:p.taskId,events,...(kind==='photo'?{photoId:'fixture_photo'}:{}),...extra});
 return {app,appDb,work,services,ids,sellerId,buyerId,otherId,otherBuyer,sessions,contexts,advance,prep,order,row,submit,
  get now(){return at;},setFail:v=>failDelivery=v};
}

for(const kind of Object.keys(jobsByKind))test('NXWG '+kind+' reservation uses real G6/solo scores and cannot pay through G2/listOffers',async t=>{
 const f=await fixture(kind),p=await f.prep(),r=await f.row(p.taskId),events=serviceLog(p.task),jobId=jobsByKind[kind];
 assert.equal(r.job_id,'svc_'+kind);assert.equal(r.status,'accepted');assert.equal(r.group_id,null);
 assert.deepEqual(Object.keys(r.task).sort(),['boundOrderId','buyerId','innerTask','kind','version']);
 assert.equal(r.task.version,kernel.SERVICE_WORK_V1);assert.equal(r.task.boundOrderId,null);
 assert.equal(r.min_duration_s,(+new Date(r.expires_at)-+new Date(r.accepted_at))/1000);
 assert.ok(+new Date(r.expires_at)<=+new Date(r.accepted_at)+ORDER_TTL_MS);
 const jobs=createJobs4({db:f.appDb,tables,plugins:servicePlugins,now:()=>f.now,
  policies:Object.fromEntries(servicePlugins.map(plugin=>[plugin.id,{offerContext:()=>({now:f.now,soUnlocked:[]})}]))});
 const offers=await jobs.offers(f.sellerId,serviceContext());
 assert.equal(offers.find(o=>o.jobId===jobId).jobId,jobId);assert.equal((await f.row(p.taskId)).job_id,'svc_'+kind);
 await denied(jobs.accept(f.sellerId,{taskId:offers.find(o=>o.jobId===jobId).taskId,reqId:1},serviceContext()),'not_eligible');
 f.advance(events.at(-1).atMs);
 await denied(jobs.finish(f.sellerId,{taskId:p.taskId,reqId:2,events},serviceContext()),'not_eligible');
 const o=await f.order(p),submitted=await f.submit(p,events),saved=await f.row(p.taskId);
 const twin=replayLog(tables,host.plugin(jobId),p.task,events);
 assert.equal(submitted.valid,true);assert.equal(submitted.quality,twin.quality);
 let soloAt=+new Date(r.accepted_at);
 const store=createMemorySoloStore(),seed=Number(r.seed),solo=createSoloJobs4({store,tables,plugins:servicePlugins,now:()=>soloAt,
  rng:()=>seed/0x100000000,policies:Object.fromEntries(servicePlugins.map(plugin=>[plugin.id,{offerContext:()=>({now:+new Date(r.accepted_at),soUnlocked:[]})}]))});
 // The same stored seed/rank/context task is consumed by the existing solo host;
 // no service or service wage is implemented in solo.
 const soloOffers=solo.offers('solo',serviceContext());const so=soloOffers.find(x=>x.jobId===jobId);
 assert.deepEqual(so.task,p.task);solo.accept('solo',{taskId:so.taskId,reqId:1},serviceContext());
 soloAt+=events.at(-1).atMs;const soloResult=solo.finish('solo',{taskId:so.taskId,reqId:2,events},serviceContext());
 assert.equal(soloResult.quality,submitted.quality);assert.equal(soloResult.verifiedMinutes,submitted.verifiedMinutes);
 assert.equal(saved.events_hash,eventsHash(events));assert.equal(saved.settlement_context.eventsJson,JSON.stringify(events));
 assert.equal(saved.settlement_context.eventsSha256,createHash('sha256').update(JSON.stringify(events)).digest('hex'));
 assert.deepEqual((await f.submit(p,events)),{...submitted,replay:true});
 const changed=structuredClone(events);changed[0].reactionMs+=1;
 await denied(f.submit(p,changed),'idempotency_conflict');assert.deepEqual((await f.row(p.taskId)).evaluation,saved.evaluation);
 const verified=await db.tx(q=>f.work.readVerified(q,{order:o}));assert.equal(verified.seconds,0,'order started after work ended');
 f.advance(5000);assert.equal((await db.tx(q=>f.work.readVerified(q,{order:o}))).seconds,0);
 // Ordinary finish at exact reservation expiry closes the slot without scoring.
 f.advance(p.expiresAt-f.now);await denied(jobs.finish(f.sellerId,{taskId:p.taskId,reqId:3,events},serviceContext()),'not_eligible');
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[f.sellerId])).n,0);
 assert.equal((await f.row(p.taskId)).wage,null);
 t.diagnostic('NXWG_RESERVATION '+JSON.stringify({kind,jobId:r.job_id,minimum:r.min_duration_s,innerMinimum:saved.settlement_context.innerMin,quality:submitted.quality,ordinaryPaid:0,expiry:p.expiresAt}));
});

test('NXWG G11 completion consumes once, rolls back failure after consume and counts only submitted work seconds',async t=>{
 const f=await fixture(),p=await f.prep();f.advance(10000);const o=await f.order(p),events=serviceLog(p.task);
 f.advance(events.at(-1).atMs-10000);const submitted=await f.submit(p,events),r=await f.row(p.taskId);
 const verified=await db.tx(q=>f.work.readVerified(q,{order:o}));
 assert.equal(verified.seconds,Math.min(r.evaluation.verifiedMinutes*60,(submitted.submittedAt-o.createdAt)/1000));
 f.advance(15000);assert.equal((await db.tx(q=>f.work.readVerified(q,{order:o}))).seconds,verified.seconds);
 const orderRow=await db.one('SELECT * FROM v2_service_order WHERE id=$1',[o.id]);
 assert.equal(settleRequest({tables,order:orderRow,verify:verified,now:f.now,sameDevice:false}).seconds,Math.floor(verified.seconds));
 f.setFail(true);await denied(f.services.complete(f.buyerId,{orderId:o.id,requestId:randomUUID()}),'effect_failure');
 assert.equal((await f.row(p.taskId)).status,'accepted');assert.equal((await db.one('SELECT count(*)::int n FROM nxwg_effect WHERE order_id=$1',[o.id])).n,0);
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source IN ('svc_buy','svc_wage') AND account_id=ANY($1::uuid[])",[f.ids])).n,0);
 f.setFail(false);const receipts=await Promise.all([1,2].map(()=>f.services.complete(f.buyerId,{orderId:o.id,requestId:randomUUID()})));
 assert.equal(receipts.filter(x=>!x.replay).length,1);const done=await f.row(p.taskId);
 assert.equal(done.status,'done');assert.equal(done.wage,0);assert.equal(done.xp,0);assert.equal(done.job_xp,0);assert.equal(done.active_seconds,0);assert.ok(done.finished_at);
 assert.deepEqual(done.evaluation,r.evaluation);assert.deepEqual(done.result,r.result);assert.equal(+done.submitted_at,+r.submitted_at);
 await denied(db.tx(q=>f.work.consume(q,{order:o})),'work_consumed');
 const ledgerRows=(await db.query("SELECT source,amount FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) AND source<>'fixture' ORDER BY id",[f.ids])).rows;
 assert.deepEqual(ledgerRows.map(x=>x.source),['svc_buy','svc_wage']);assert.ok(ledgerRows[1].amount>0);
 assert.equal((await db.one('SELECT count(*)::int n FROM nxwg_effect WHERE order_id=$1',[o.id])).n,1);
 assert.equal((await db.one('SELECT COALESCE(sum(active_seconds),0)::float seconds FROM v2_jobs4_task WHERE account_id=$1 AND status=\'done\'',[f.sellerId])).seconds,0);
 t.diagnostic('NXWG_FINANCE '+JSON.stringify({seconds:receipts[0].seconds,ledger:ledgerRows,effects:1,reservationWage:done.wage,reservationXp:done.xp,activeSeconds:done.active_seconds}));
});

test('NXWG rejects unbound, foreign, forged, AFK, future and short evidence without storing a submission',async()=>{
 const f=await fixture(),p=await f.prep(),events=serviceLog(p.task);
 await denied(f.submit(p,events),'order_missing');
 await denied(f.work.submit(f.otherId,{taskId:p.taskId,events}),'work_missing');
 await f.order(p);await denied(f.submit(p,events),'not_eligible');
 f.advance(events.at(-1).atMs);
 for(const edit of [log=>log[0].payload.partId='forged',log=>log.at(-1).atMs+=600000,log=>log[0].reactionMs=1]){
  const bad=structuredClone(events);edit(bad);await denied(f.submit(p,bad),'invalid_evidence');
 }
 const foreign=host.makeOffer({jobId:'chup_anh',rank:'hoc_viec',seed:123,ctx:serviceContext()});
 await denied(f.submit(p,serviceLog(foreign.task)),'invalid_evidence');
 await denied(f.submit(p,[]),'invalid_evidence');
 const oversized=structuredClone(events);oversized[0].payload.extra='x'.repeat(300);
 await denied(f.submit(p,oversized),'bad_request');
 f.contexts.get(f.sellerId).jobIdleMs=tables.economy.afkMs;await denied(f.submit(p,events),'invalid_evidence');
 assert.equal((await f.row(p.taskId)).submitted_at,null);
});

test('NXWG quality lower bound uses the real G6 photo scorer and matches the shared twin',async t=>{
 const f=await fixture('photo'),p=await f.prep(),o=await f.order(p),events=serviceLog(p.task);
 const view=structuredClone(p.task.view),{qy,qw}=view.camera;
 // Face away from this generated subject regardless of its random world bearing.
 Object.assign(view.camera,{qx:0,qy:qw,qz:0,qw:-qy});
 events.find(e=>e.kind==='shot').payload=encodeShot({width:1600,height:900,...view},1);
 f.advance(events.at(-1).atMs);const result=await f.submit(p,events);
 const twin=replayLog(tables,host.plugin('chup_anh'),p.task,events);assert.equal(twin.valid,true);assert.equal(result.quality,twin.quality);
 assert.equal(result.quality,.8);assert.equal((await db.tx(q=>f.work.readVerified(q,{order:o}))).quality,.8);
 let soloAt=p.acceptedAt;const solo=createSoloJobs4({store:createMemorySoloStore(),tables,plugins:servicePlugins,now:()=>soloAt,rng:()=>p.seed/0x100000000,
  policies:Object.fromEntries(servicePlugins.map(plugin=>[plugin.id,{offerContext:()=>({now:p.acceptedAt,soUnlocked:[]})}]))});
 const twinOffer=solo.offers('solo',serviceContext()).find(x=>x.jobId==='chup_anh');assert.deepEqual(twinOffer.task,p.task);
 solo.accept('solo',{taskId:twinOffer.taskId,reqId:1},serviceContext());soloAt+=events.at(-1).atMs;
 const soloResult=solo.finish('solo',{taskId:twinOffer.taskId,reqId:2,events},serviceContext());
 assert.equal(soloResult.quality,result.quality);assert.equal(soloResult.verifiedMinutes,result.verifiedMinutes);
 t.diagnostic('NXWG_QUALITY '+JSON.stringify({source:'G6 photo',quality:result.quality,soloTwin:twin.quality}));
});

test('NXWG real G11 pair caps remain repair3/photo2/tour2 and only G11 counts work history',async t=>{
 for(const [kind,cap]of [['repair',3],['photo',2],['tour',2]]){
  assert.equal(SERVICE_PAIR_CAPS[kind],cap);const f=await fixture(kind);let earned=0,seconds=0;
  for(let i=0;i<cap;i++){
   const p=await f.prep(),o=await f.order(p),events=serviceLog(p.task);f.advance(events.at(-1).atMs);await f.submit(p,events);
   const receipt=await f.services.complete(f.buyerId,{orderId:o.id});assert.equal(receipt.counted,true);
   assert.equal(receipt.earnedToday,earned);earned+=receipt.sellerGets;seconds+=receipt.seconds;
  }
  const p=await f.prep();await denied(f.order(p),'pair_cap');await f.work.cancel(f.sellerId,{taskId:p.taskId});
  const history=await db.one('SELECT count(*)::int n,COALESCE(sum(seconds),0)::int seconds FROM v2_service_log WHERE seller_id=$1',[f.sellerId]);
  assert.deepEqual(history,{n:cap,seconds});
  assert.equal((await db.one('SELECT COALESCE(sum(active_seconds),0)::float seconds FROM v2_jobs4_task WHERE account_id=$1',[f.sellerId])).seconds,0);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[f.sellerId])).n,0);
  t.diagnostic('NXWG_PAIR_CAP '+JSON.stringify({kind,cap,orders:history.n,seconds,earned}));
 }
});

test('NXWG quote is read only; bindings reject buyer, target, competing orders and rebinding',async()=>{
 const f=await fixture(),p=await f.prep(),target={...p.target,task_id:p.taskId},before=await f.row(p.taskId);
 const view=await db.tx(q=>f.work.readForQuote(q,{sellerId:f.sellerId,buyerId:f.buyerId,target}));assert.equal(view.taskId,p.taskId);
 assert.deepEqual(await f.row(p.taskId),before);
 for(const input of [{sellerId:f.otherId,buyerId:f.buyerId,target},{sellerId:f.sellerId,buyerId:f.otherId,target},
  {sellerId:f.sellerId,buyerId:f.buyerId,target:{...target,vehicle_id:'other'}}])await assert.rejects(db.tx(q=>f.work.readForQuote(q,input)));
 const o=await f.order(p);
 // The reserved buyer check runs before the seller-presence gate. A separate
 // valid reservation exercises G11's one-open-buyer invariant as well.
 await denied(f.services.start(f.otherBuyer,{kind:'repair',sellerId:f.sellerId,target,requestId:randomUUID()}),'work_mismatch');
 await denied(f.order(p),'order_open');
 const other=await f.work.prepare(f.otherId,{buyerId:f.buyerId,target:p.target});
 await denied(f.services.start(f.buyerId,{kind:'repair',sellerId:f.otherId,target:{...other.target,task_id:other.taskId},requestId:randomUUID()}),'order_open');
 const bound=await db.tx(q=>f.work.bindOpenOrder(q,{sellerId:f.sellerId,taskId:p.taskId}));assert.equal(bound.orderId,o.id);
 await f.services.cancel(f.buyerId,{orderId:o.id});
 await denied(f.order(p),'order_bound');
 const next=await db.one(`INSERT INTO v2_service_order(buyer_id,seller_id,kind,job_id,quoted_price,price_factor,target,start_request,created_at,expires_at)
  VALUES($1,$2,'repair','sua_xe',6000,1,$3,$4,$5,$6) RETURNING *`,[f.buyerId,f.sellerId,JSON.stringify(target),randomUUID(),new Date(f.now),new Date(f.now+ORDER_TTL_MS)]);
 assert.notEqual(next.id,o.id);
 await denied(db.tx(q=>f.work.bindOpenOrder(q,{sellerId:f.sellerId,taskId:p.taskId})),'order_bound');
});

test('NXWG bind refuses competing open rows and a foreign seller instead of selecting one order',async()=>{
 const f=await fixture(),p=await f.prep(),o=await f.order(p),target={...p.target,task_id:p.taskId};
 const competing=await db.one(`INSERT INTO v2_service_order(buyer_id,seller_id,kind,job_id,quoted_price,price_factor,target,start_request,created_at,expires_at)
  VALUES($1,$2,'repair','sua_xe',6000,1,$3,$4,$5,$6) RETURNING id`,[f.otherBuyer,f.sellerId,JSON.stringify(target),randomUUID(),new Date(f.now),new Date(f.now+ORDER_TTL_MS)]);
 await denied(db.tx(q=>f.work.bindOpenOrder(q,{sellerId:f.sellerId,taskId:p.taskId})),'order_conflict');
 assert.equal((await f.row(p.taskId)).task.boundOrderId,null);
 await db.query('DELETE FROM v2_service_order WHERE id=$1',[competing.id]);
 await db.query('UPDATE v2_service_order SET seller_id=$2 WHERE id=$1',[o.id,f.otherId]);
 await denied(db.tx(q=>f.work.bindOpenOrder(q,{sellerId:f.sellerId,taskId:p.taskId})),'order_mismatch');
 assert.equal((await f.row(p.taskId)).task.boundOrderId,null);
});

test('NXWG concurrent prepare/consume, cancellation and exact expiry release the accepted slot',async()=>{
 const f=await fixture();const attempts=await Promise.allSettled([f.prep(),f.prep()]);
 assert.equal(attempts.filter(r=>r.status==='fulfilled').length,1);
 const p=attempts.find(r=>r.status==='fulfilled').value;assert.equal((await f.work.cancel(f.sellerId,{taskId:p.taskId})).status,'cancelled');
 await denied(f.submit(p),'not_eligible');
 const next=await f.prep();f.advance(next.expiresAt-f.now-1);await assert.rejects(f.prep());
 f.advance(1);const released=await f.prep();assert.equal((await f.row(next.taskId)).status,'expired');
 await denied(f.submit(next),'not_eligible');
 const o=await f.order(released),events=serviceLog(released.task);f.advance(events.at(-1).atMs);await f.submit(released,events);
 const consumes=await Promise.allSettled([1,2].map(()=>db.tx(q=>f.work.consume(q,{order:o}))));
 assert.equal(consumes.filter(r=>r.status==='fulfilled').length,1);assert.equal(consumes.filter(r=>r.status==='rejected').length,1);
});

test('NXWG seller can release its reservation after buyer disconnects or is deleted',async()=>{
 for(const gone of ['disconnected','deleted']){
  const f=await fixture(),p=await f.prep();
  if(gone==='disconnected')f.sessions.delete(f.buyerId);
  else await db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[f.buyerId]);
  assert.deepEqual(await f.work.cancel(f.sellerId,{taskId:p.taskId}),{taskId:p.taskId,status:'cancelled'});
  assert.equal((await f.row(p.taskId)).status,'cancelled');
 }
});

test('NXWG G6 rank and context are server derived; pre-existing ordinary offers do not collide',async()=>{
 const f=await fixture(),jobs=createJobs4({db:f.appDb,tables,plugins:servicePlugins,now:()=>f.now});
 await db.query("INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,'sua_xe',800,4)",[f.sellerId]);
 const offered=(await jobs.offers(f.sellerId,serviceContext())).find(o=>o.jobId==='sua_xe');
 assert.equal(offered.rank,'tho');const p=await f.prep(),r=await f.row(p.taskId);
 assert.equal(p.rank,'tho');assert.equal(p.task.rank,'tho');assert.equal(p.task.seed,p.seed);
 assert.equal(r.seed,String(p.seed));assert.notEqual(offered.taskId,p.taskId);
 const accepted=(await db.query("SELECT job_id,status FROM v2_jobs4_task WHERE account_id=$1 AND job_id IN ('sua_xe','svc_repair') ORDER BY job_id",[f.sellerId])).rows;
 assert.deepEqual(accepted,[{job_id:'sua_xe',status:'offered'},{job_id:'svc_repair',status:'accepted'}]);
 await denied(f.work.prepare(f.sellerId,{buyerId:f.buyerId,target:{},rank:'chu'}),'bad_request');
});

for(const kind of Object.keys(jobsByKind))test('NXWG '+kind+' consuming proof blocks ordinary finish payment and events permanently',async()=>{
 const f=await fixture(kind),p=await f.prep(),o=await f.order(p),events=serviceLog(p.task);f.advance(events.at(-1).atMs);
 const submitted=await f.submit(p,events),emitted=[];
 assert.equal((await db.tx(q=>f.work.readVerified(q,{order:o}))).extraIds.photoId,kind==='photo'?'fixture_photo':undefined);
 await db.tx(q=>f.work.consume(q,{order:o}));
 const jobs=createJobs4({db:f.appDb,tables,plugins:servicePlugins,now:()=>f.now,bus:{emit:(...a)=>emitted.push(a)}});
 const result=await jobs.finish(f.sellerId,{taskId:p.taskId,reqId:3,events},serviceContext());
 assert.deepEqual(result,{...submitted,replay:true});assert.equal(emitted.length,0);
 assert.ok(Array.isArray(await jobs.offers(f.sellerId,serviceContext())));
 assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_wage'",[f.sellerId])).n,0);
 const after=await f.row(p.taskId);assert.equal(after.wage,0);assert.equal(after.xp,0);assert.equal(after.active_seconds,0);
 await denied(f.submit(p,events),'not_eligible');
 await denied(db.tx(q=>f.work.readForQuote(q,{sellerId:f.sellerId,buyerId:f.buyerId,target:{...p.target,task_id:p.taskId}})),'not_eligible');
});

test('NXWG original serialized evidence and allowed photo ID are immutable across submit replay',async()=>{
 const f=await fixture('photo'),p=await f.prep(),o=await f.order(p);
 // Deliberately reorder object keys: normalization would change these bytes.
 const events=serviceLog(p.task).map(({atMs,reactionMs,kind,payload})=>({payload,kind,reactionMs,atMs}));
 f.advance(events.at(-1).atMs);const first=await f.submit(p,events),before=await f.row(p.taskId);
 assert.equal(before.settlement_context.eventsJson,JSON.stringify(events));
 await denied(f.submit(p,events,{photoId:'changed_photo'}),'idempotency_conflict');
 const reserialized=events.map(({atMs,reactionMs,kind,payload})=>({atMs,reactionMs,kind,payload}));
 await denied(f.submit(p,reserialized),'idempotency_conflict');
 assert.deepEqual(await f.row(p.taskId),before);
 assert.deepEqual(await f.submit(p,events),{...first,replay:true});
 assert.equal((await db.tx(q=>f.work.readVerified(q,{order:o}))).extraIds.photoId,'fixture_photo');
});

test('NXWG expiry at submit commits expiration, releases the slot and never stores late proof',async()=>{
 const f=await fixture(),p=await f.prep();await f.order(p);f.advance(p.expiresAt-f.now);
 await denied(f.submit(p),'not_eligible');assert.equal((await f.row(p.taskId)).status,'expired');
 assert.equal((await f.row(p.taskId)).submitted_at,null);assert.ok(await f.prep());
});

test('NXWG bound foreign buyer, order, target and task proof all fail without changing stored verification',async()=>{
 const f=await fixture(),p=await f.prep(),o=await f.order(p),events=serviceLog(p.task);f.advance(events.at(-1).atMs);await f.submit(p,events);
 const before=await f.row(p.taskId);
 for(const order of [{...o,buyerId:f.otherBuyer},{...o,sellerId:f.otherId},{...o,kind:'photo'},
  {...o,target:{...o.target,vehicle_id:'foreign'}},{...o,id:randomUUID()}])await assert.rejects(db.tx(q=>f.work.readVerified(q,{order})));
 await db.query('UPDATE v2_service_order SET buyer_id=$2 WHERE id=$1',[o.id,f.otherBuyer]);
 await denied(db.tx(q=>f.work.readVerified(q,{order:{id:o.id}})),'work_mismatch');
 assert.deepEqual(await f.row(p.taskId),before);
});

test('NXWG cancelled and expired G11 orders cannot authorize submitted proof',async()=>{
 for(const status of ['cancelled','expired']){
  const f=await fixture(),p=await f.prep(),o=await f.order(p),events=serviceLog(p.task);
  f.advance(events.at(-1).atMs);await f.submit(p,events);
  if(status==='cancelled')await f.services.cancel(f.buyerId,{orderId:o.id});
  else await db.query('UPDATE v2_service_order SET expires_at=$2 WHERE id=$1',[o.id,new Date(f.now)]);
  await assert.rejects(db.tx(q=>f.work.readVerified(q,{order:o})));
  await assert.rejects(db.tx(q=>f.work.consume(q,{order:o})));
  assert.equal((await f.row(p.taskId)).status,'accepted');
 }
});

test('NXWG ordinary/mixed/paid tasks and jobs3/ca_tau/mixed/talent reservations cannot be reused',async()=>{
 for(const blocker of ['jobs3','jobs4','ca_tau','mixed','talent']){
  const f=await fixture();
  if(blocker==='jobs3')await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,expires_at) VALUES($1,'nxwg','guide','accepted',$2)",[f.sellerId,new Date(f.now+60000)]);
  else if(blocker==='mixed'){
   const shift=(await db.one("INSERT INTO v2_jobs4_mixed_shift(kind,leader,party_id,seed,expires_at) VALUES('tour_photo',$1,$2,'1',$3) RETURNING id",[f.sellerId,randomUUID(),new Date(f.now+60000)])).id;
   await db.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,'huong_dan')",[shift,f.sellerId]);
  }else if(blocker==='talent')await db.query("INSERT INTO game.talent_work_slots(account_id,instance_id,from_ms,to_ms) VALUES($1,'nxwg',$2,$3)",[f.sellerId,f.now,f.now+60000]);
  else await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,min_duration_s,expires_at) VALUES($1,$2,$3,'hoc_viec','1',$4,'accepted',0,$5)",
   [f.sellerId,'j4:'+randomUUID(),blocker==='ca_tau'?'ca_tau':'sua_xe',JSON.stringify({kind:blocker==='ca_tau'?'ca_tau_round':'service_task'}),new Date(f.now+(blocker==='ca_tau'?-1:60000))]);
  await assert.rejects(f.prep());
 }
 const f=await fixture();
 for(const [jobId,status,task] of [['sua_xe','offered',{}],['tour_photo','accepted',{kind:'tour_photo',innerTask:{}}],['svc_repair','done',{kind:'repair',version:'g11.service-work.v1',buyerId:f.buyerId}]]){
  const taskId='j4:'+randomUUID();await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,min_duration_s,expires_at) VALUES($1,$2,$3,'hoc_viec','1',$4,$5,0,$6)",[f.sellerId,taskId,jobId,JSON.stringify(task),status,new Date(f.now+60000)]);
  await assert.rejects(db.tx(q=>f.work.readForQuote(q,{sellerId:f.sellerId,buyerId:f.buyerId,target:{task_id:taskId}})));
 }
});

test('NXWG rechecks active account, playtime and live session inside the transaction',async()=>{
 const f=await fixture();
 const original=f.app.get('quest3Authority');
 f.app.replace('quest3Authority',{async context(id){const ctx=await original.context(id);if(id===f.buyerId)f.sessions.set(f.sellerId,{...f.sessions.get(f.sellerId),id:randomUUID()});return ctx;}});
 await denied(f.prep(),'not_eligible');
 f.app.replace('quest3Authority',original);
 await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.sellerId]);
 await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,3600)',[f.sellerId,vnDay(f.now)]);
 await denied(f.prep(),'not_eligible');
});

test('NXWG q-aware authority and playtime rechecks cannot reuse a warm authorization',async()=>{
 const f=await fixture(),original=f.app.get('quest3Authority');
 f.app.replace('quest3Authority',{context:id=>original.context(id),async contextInTx(q,id){await q.one('SELECT 1');return {...f.contexts.get(id),canPlay:false};}});
 await denied(f.prep(),'not_eligible');
 f.app.replace('quest3Authority',original);await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.sellerId]);
 f.app.replace('playtime',{usedTodayS:async()=>0,usedTodaySInTx:async(q)=>{await q.one('SELECT 1');return 3600;}});
 await denied(f.prep(),'not_eligible');
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=$1',[f.sellerId])).n,0);
});

test('NXWG q-only quote, binding, verification and consume honor transactional eligibility without global DB calls',async()=>{
 const f=await fixture(),p=await f.prep(),o=await f.order(p),events=serviceLog(p.task);
 f.advance(events.at(-1).atMs);await f.submit(p,events);
 const original=f.app.get('quest3Authority');
 f.app.replace('quest3Authority',{context:id=>original.context(id),async contextInTx(q,id){await q.one('SELECT 1');return {...f.contexts.get(id),canPlay:false};}});
 await denied(f.appDb.tx(q=>f.work.bindOpenOrder(q,{sellerId:f.sellerId,taskId:p.taskId})),'not_eligible');
 await denied(f.appDb.tx(q=>f.work.readVerified(q,{order:o})),'not_eligible');
 await denied(f.appDb.tx(q=>f.work.consume(q,{order:o})),'not_eligible');
 f.app.replace('quest3Authority',original);
 const quote=await fixture(),open=await quote.prep(),authority=quote.app.get('quest3Authority');
 quote.app.replace('quest3Authority',{context:id=>authority.context(id),async contextInTx(q,id){await q.one('SELECT 1');return {...quote.contexts.get(id),canPlay:false};}});
 await denied(quote.appDb.tx(q=>quote.work.readForQuote(q,{sellerId:quote.sellerId,buyerId:quote.buyerId,target:{...open.target,task_id:open.taskId}})),'not_eligible');
 f.app.replace('playtime',{usedTodayS:async()=>0,usedTodaySInTx:async q=>{await q.one('SELECT 1');return 3600;}});
 await db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.sellerId]);
 await denied(f.appDb.tx(q=>f.work.readVerified(q,{order:o})),'not_eligible');
 assert.equal((await f.row(p.taskId)).status,'accepted');
 assert.deepEqual((await f.row(p.taskId)).task.boundOrderId,o.id);
});

// Kinds a real svc_* feature already provides: the fixture must not shadow them (NXWc/NXWd/NXWe collide here).
const realKinds=new Set(await Promise.all(fs.readdirSync(new URL('../src/game/v2/features/',import.meta.url)).filter(n=>/^svc_[a-z0-9_]+\.js$/.test(n))
 .map(async n=>(await import(new URL('../src/game/v2/features/'+n,import.meta.url))).SERVICE_KIND)));
test('NXWG production HTTP auth, exact routes, strict bodies, G2 finish and flag-off cleanup',async t=>{
 assert.ok(kernel,'shared kernel required');
 for(const enabled of [false,true]){
  let made=0,clock=atHour(10);const works={};
  const mod={SERVICE_KIND:'repair',async register(app,ctx){
   if(ctx?.enabled===false)return;
   const composition=await i1Server(app).jobs();made++;
   for(const kind of Object.keys(jobsByKind)){
    if(realKinds.has(kind))continue;
    const work=kernel.createServiceWork({app,kind,jobId:jobsByKind[kind],reservedJobId:'svc_'+kind,
     host:createJobHost({tables:composition.tables,plugins:composition.plugins}),tables:composition.tables,extraIds:kind==='photo'?['photoId']:[],
     makeInnerTask:async input=>{assert.ok(app.get('tourPhoto'));return input.host.makeOffer({jobId:input.jobId,seed:input.seed,rank:input.rank,ctx:input.ctx});}});
    works[kind]=work;kernel.registerServiceProvider(app,kind,{jobId:()=>jobsByKind[kind],quote:async(q,input)=>{await work.readForQuote(q,input);return {price:kind==='tour'?0:20000};},
     verify:(q,order)=>work.readVerified(q,{order}),deliver:(q,order)=>work.consume(q,{order})});
    kernel.registerServiceWorkRoutes(app,work);
   }
  }};
  const features=FEATURES.map(([n,m])=>n==='game/v2'?[n,{register:async app=>{
   app.nowMs=()=>clock;await registry(app);if(enabled)await loadV2Features(app,{features:[['svc_fixture',mod]]});else await mod.register(app,{enabled:false});
  }}]:[n,m]);
  const run=await bootTestServer({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'},
   {features,config:{...testConfig({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'}),v2:{enabled}}});
  try{
   const http=(body,auth,path='/v1/services/repair/work')=>post(run,path,body,auth?{authorization:'Bearer '+auth.accessToken}:{});
   const missing=await http({action:'cancel',taskId:'j4:'+randomUUID()});assert.equal(missing.status,enabled?401:404);
   if(!enabled){assert.equal(made,0);assert.equal(run.app.has('v2services'),false);continue;}
   assert.equal(made,1);assert.deepEqual(run.app.http.routes.filter(x=>/^POST \/v1\/services\/[^/]+\/work$/.test(x)).sort(),
    Object.keys(jobsByKind).map(kind=>'POST /v1/services/'+kind+'/work').sort());
   assert.equal((await post(run,'/v1/services/repair/work',{}, {authorization:'Bearer '+ 'x'.repeat(4097)})).status,401);
   assert.equal((await post(run,'/v1/services/repair/work',{}, {authorization:'Bearer invalid'})).status,401);
   const seller=await guest(run,'ThoSua'),buyer=await guest(run,'NguoiDat'),limited=await guest(run,'NguoiTre',{ageBand:'16-17'}),deleted=await guest(run,'NguoiCu');
   for(const auth of [seller,buyer,limited]){const p=await connectPlayer(run,auth===seller?'ThoSua':auth===buyer?'NguoiDat':'NguoiTre',{auth});await p.c.op(S2C.SNAPSHOT);}
   const refresh=()=>{for(const auth of [seller,buyer,limited]){const s=run.app.get('sessions').byAccount.get(auth.account.id);s.entity.x=0;s.entity.z=0;s.lastAcceptT=clock;}};
   refresh();await run.app.db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[deleted.account.id]);
   run.app.get('auth').revoke(deleted.account.id);
   const erased=await http({action:'cancel',taskId:'j4:'+randomUUID()},deleted);
   assert.deepEqual([erased.status,erased.body.error],[401,'unauthorized']);
   await run.app.db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,3600) ON CONFLICT(account_id,day) DO UPDATE SET seconds=3600',[limited.account.id,vnDay(clock)]);
   // Recreate the real playtime service to load the fixture's durable daily limit.
   run.app.replace('playtime',createPlaytime({db:run.app.db,now:()=>clock,config:run.app.config}));
   assert.equal((await http({action:'cancel',taskId:'j4:'+randomUUID()},limited)).status,403);
   const statuses=[];for(let i=0;i<16;i++)statuses.push((await http({action:'cancel',taskId:'j4:'+randomUUID()},seller)).status);
   assert.equal(statuses[15],429);assert.ok(statuses.slice(0,15).every(s=>s===404));
   assert.equal((await http({action:'cancel',taskId:'j4:'+randomUUID()},seller,'/v1/services/photo/work')).status,429);
   clock+=10000;refresh();
   const body={action:'prepare',buyerId:buyer.account.id,target:{vehicle_id:'test_vehicle'}};
   for(const field of ['sellerId','quality','score','seconds','rank','payment','acceptedAt','orderId']){
    clock+=1000;refresh();assert.equal((await http({...body,[field]:1},seller)).status,400,field);
   }
   assert.equal((await http({...body,target:{vehicle_id:'x'.repeat(65)}},seller)).status,400);
   assert.equal((await http({...body,buyerId:'invalid'},seller)).status,400);
   clock+=1000;refresh();
   for(const field of ['score','time','rank','payment']){
    clock+=1000;refresh();assert.equal((await http({...body,target:{[field]:1}},seller)).status,400,field);
   }
   assert.equal((await http({...body,extra:'x'.repeat(256*1024)},seller)).status,413);
   assert.equal((await http(body,seller,'/v1/services/repair/work/extra')).status,404);
   assert.equal((await http({...body,action:'score'},seller)).status,400);
   for(const kind of Object.keys(jobsByKind)){
    clock+=10000;refresh();const path='/v1/services/'+kind+'/work',r=await http(body,seller,path);assert.equal(r.status,200,JSON.stringify(r.body));
    const p=r.body,events=serviceLog(p.task);clock+=events.at(-1).atMs;refresh();
    const offers=await fetch(run.game+'/v1/jobs4',{headers:{authorization:'Bearer '+seller.accessToken}});assert.equal(offers.status,200,await offers.text());
    const finish=await post(run,'/v1/jobs4/finish',{taskId:p.taskId,reqId:1,events},{authorization:'Bearer '+seller.accessToken});assert.equal(finish.status,403,JSON.stringify(finish.body));
    assert.equal((await http({action:'submit',taskId:p.taskId,events,quality:1.25},seller,path)).status,400);
    assert.equal((await http({action:'cancel',taskId:p.taskId},seller,path)).status,200);
   }
   assert.equal((await run.app.db.one("SELECT count(*)::int n FROM wallet_ledger WHERE source='job4_wage' AND account_id=$1",[seller.account.id])).n,0);
   t.diagnostic('NXWG_HTTP '+JSON.stringify({missing:401,burst:statuses[15],deleted:401,u18:403,ordinaryFinish:403,listOffers:200}));
  }finally{await run.app.stop('nxwg-http');assert.equal(run.app.timers.count,0);}
 }
});
