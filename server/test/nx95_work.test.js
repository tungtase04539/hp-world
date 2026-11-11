import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {AsyncLocalStorage} from 'node:async_hooks';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices as serviceMap,createBus} from '../src/app.js';
import {nullLogger} from '../src/log.js';
import {createServices,settleRequest} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {ledger} from '../src/game/quest3_store.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createServiceWork,registerServiceProvider} from '../src/game/v2/service_work.js';
import {createTourServiceProvider} from '../src/game/v2/service_tour_g11.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {guidePlugin} from '../../js/shared/v2/jobs/service/guide.js';
import {tourSim} from '../../js/shared/v2/jobs/service/tour_sim.js';
import {tourEvaluations,createSoloTourPhoto} from '../../js/v2/solo/service_tour.js';
import {loadTables,createMemorySoloStore} from '../../tests/v2/harness.mjs';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {shiftPay} from '../../js/shared/v2/econ.js';

const tables=loadTables(),host=createJobHost({tables,plugins:[guidePlugin]});
const START=Math.ceil(V2_CLOCK_EPOCH_MS+10/24*GAME_DAY_S*1000);
let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
const denied=(promise,code)=>assert.rejects(promise,e=>e.message===code);

// These reusable cases are inline and survive merge without box attachments.
function logFor(task,{low=false}={}){
 const events=[],add=(kind,payload,atMs,cue)=>events.push({atMs,reactionMs:atMs-cue,kind,payload});
 for(const s of task.stops){
  const p={stop:s.i,role:task.role};
  add('walk_start',{...p,stimulusId:s.walk.id,pace:'normal'},s.walk.startAtMs,s.walk.scheduledMs);
  add('walk_end',{...p,stimulusId:s.walk.id},s.walk.endAtMs,s.walk.startAtMs);
  if(!low)add('gather',{...p,stimulusId:s.gather.id},s.gather.targetAtMs,s.gather.scheduledMs);
  if(s.story&&!low)add('story',{...p,stimulusId:s.story.id,id:(s.story.cards.find(c=>c.taggedStop)??s.story.cards[0]).id},s.story.targetAtMs,s.story.scheduledMs);
  if(s.question&&!low)add('answer',{...p,stimulusId:s.question.id,id:s.question.correctId},s.question.targetAtMs,s.question.scheduledMs);
  if(s.tasting&&!low)add('taste',{...p,stimulusId:s.tasting.id,id:s.tasting.cards[0].id},s.tasting.targetAtMs,s.tasting.scheduledMs);
  add('stop_done',{...p,stimulusId:s.done.id},s.done.targetAtMs,s.done.scheduledMs);
 }
 return events;
}
function positionAt(task,events,elapsed){
 let result=task.origin;
 for(const e of events){
  if(e.atMs>elapsed)break;const stop=task.stops[e.payload.stop];
  if(e.kind==='walk_start'){
   const d=Math.hypot(stop.x-stop.from.x,stop.z-stop.from.z),f=d?Math.min(1,(elapsed-e.atMs)/1000*task.tuning.paceMps[e.payload.pace]/d):1;
   result={x:stop.from.x+(stop.x-stop.from.x)*f,z:stop.from.z+(stop.z-stop.from.z)*f};
  }else if(e.kind==='walk_end')result=stop;
 }
 return {x:result.x,z:result.z};
}
async function fixture(t){
 let at=START,rollback=false,activeProvider;const scope=new AsyncLocalStorage(),ids=[],sessions=new Map(),contexts=new Map(),emitted=[];
 for(let i=0;i<4;i++){
  const {id}=await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-7*86400000)]);ids.push(id);
  await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)",[id,'nx95:'+id]);
  sessions.set(id,{id:randomUUID(),state:'active',channel:2,lastAcceptT:at,lastActiveMs:at,entity:{x:0,z:0},v:{}});
  contexts.set(id,{canPlay:true,dailyLimitReached:false,age:'18+',playedMinutesToday:0,jobIdleMs:0,weather:{state:'clear'}});
 }
 const [sellerId,buyerId,otherId,otherBuyer]=ids;
 const appDb={
  one(...a){assert.notEqual(scope.getStore(),true,'global db.one under G11 q');return db.one(...a);},
  query(...a){assert.notEqual(scope.getStore(),true,'global db.query under G11 q');return db.query(...a);},
  tx(fn){assert.notEqual(scope.getStore(),true,'nested transaction');return db.tx(q=>scope.run(true,()=>fn(q)));},
 };
 const app={...serviceMap(),db:appDb,config:{v2:{enabled:true}},bus:createBus(nullLogger),nowMs:()=>at};
 app.provide('sessions',{byAccount:sessions,get:id=>sessions.get(id)});
 app.provide('social',{sessionOf:id=>sessions.get(id),blocked:async()=>false});
 app.provide('friends',{isFriend:async()=>true});
 app.provide('quest3Authority',{
  async context(id){await appDb.one('SELECT 1');return {...contexts.get(id),sessionId:sessions.get(id)?.id};},
  async contextInTx(q,id){await q.one('SELECT 1');return {...contexts.get(id),sessionId:sessions.get(id)?.id};},
 });
 app.provide('playtime',{usedTodayS:async()=>0,usedTodaySInTx:()=>0});
 app.provide('jobs4Service',{async serviceCtx(q){await q.one('SELECT 1');return {soUnlocked:[]};}});
 const work=createServiceWork({app,kind:'tour',jobId:'huong_dan',reservedJobId:'svc_tour',host,tables});
 const services=createServices({db:appDb,tables,now:()=>at,passive:createPassive({tables,now:()=>at}),
  async ledger(...args){await ledger(...args);if(rollback&&args[3]==='svc_wage')throw Error('nx95_ledger_rollback');},
  sessions:()=>app.get('sessions'),social:()=>app.get('social'),friends:()=>app.get('friends'),
  trust:()=>({level:async()=>1}),authority:()=>app.get('quest3Authority'),bus:()=>({emit:(...args)=>emitted.push(args)})});
 app.provide('v2services',services);
 activeProvider=createTourServiceProvider({app,work,tables});registerServiceProvider(app,'tour',activeProvider);
 t.after(async()=>{await activeProvider.dispose();for(const id of ids)await db.query('DELETE FROM accounts WHERE id=$1',[id]);});
 const refresh=()=>{for(const s of sessions.values()){s.lastAcceptT=at;s.lastActiveMs=at;}};
 const time=next=>{at=next;refresh();};
 const place=(point,buyer=point)=>{Object.assign(sessions.get(sellerId).entity,point);Object.assign(sessions.get(buyerId).entity,buyer);refresh();};
 const prep=()=>work.prepare(sellerId,{buyerId,target:{}});
 const target=p=>({...p.target,task_id:p.taskId});
 const quote=(p,buyer=buyerId)=>services.quote(buyer,{kind:'tour',sellerId,target:target(p)});
 const order=p=>services.start(buyerId,{kind:'tour',sellerId,target:target(p),requestId:randomUUID()});
 const begin=async({delay=0,offset=0}={})=>{const p=await prep();time(at+delay);place(p.task.origin,{x:p.task.origin.x+offset,z:p.task.origin.z});return {p,o:await order(p)};};
 const drive=async(p,{events=logFor(p.task),mode='follow',fault}={})=>{
  const start=at-p.acceptedAt,end=events.at(-1).atMs,times=new Set([start,end,...events.filter(e=>e.atMs>=start).map(e=>e.atMs)]);
  for(let e=Math.ceil((start+1)/1000)*1000;e<end;e+=1000)times.add(e);
  let injected=false;
  for(const elapsed of [...times].sort((a,b)=>a-b)){
   time(p.acceptedAt+elapsed);const point=positionAt(p.task,events,elapsed);
   const offset=Math.min(p.task.parameters.ring.radiusM+1,elapsed*(p.task.tuning.maxSpeedMps-p.task.tuning.paceMps.normal)/2000,(end-elapsed)*(p.task.tuning.maxSpeedMps-p.task.tuning.paceMps.normal)/2000);
   const buyer=mode==='seller_only'?p.task.origin:mode==='ring_miss'?{x:point.x+offset,z:point.z}:mode==='lagged'?positionAt(p.task,events,Math.max(0,elapsed-20000/p.task.tuning.paceMps.normal)):mode==='static'?p.task.origin:point;
   place(mode==='static'?p.task.origin:point,buyer);
   let restore;
   if(fault&&!injected&&elapsed>=end/2){injected=true;restore=fault({elapsed,point,p});}
   await activeProvider.observe();restore?.();
  }
  return events;
 };
 const submit=(p,events=logFor(p.task))=>work.submit(sellerId,{taskId:p.taskId,events});
 const complete=o=>services.complete(buyerId,{orderId:o.id,requestId:randomUUID()});
 const row=p=>db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2',[sellerId,p.taskId]);
 const money=()=>db.query("SELECT source,amount FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) ORDER BY id",[ids]);
 const noPay=async()=>{assert.deepEqual((await money()).rows,[]);assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE seller_id=$1',[sellerId])).n,0);};
 const f={app,appDb,services,work,ids,sellerId,buyerId,otherId,otherBuyer,sessions,contexts,emitted,prep,target,quote,order,begin,drive,submit,complete,row,money,noPay,time,place,
  get now(){return at;},get provider(){return activeProvider;},setRollback:v=>rollback=v,
  async restart(){await activeProvider.dispose();activeProvider=createTourServiceProvider({app,work,tables});},
 };
 return f;
}

test('NX95 low valid quality, clipped seconds and immutable work proof match shared and solo guide twins',async t=>{
 for(const low of [false,true])await t.test(low?'low valid quality':'full valid quality',async t=>{
  const f=await fixture(t),{p,o}=await f.begin({delay:250}),events=logFor(p.task,{low});
  assert.equal(p.rank,'hoc_viec');assert.equal(p.task.seed,p.seed);
  await f.drive(p,{events});
  const submitted=await f.submit(p,events),saved=await f.row(p);
  assert.equal(submitted.quality,low?.8:1.25);assert.equal(submitted.valid,true);
  assert.equal(saved.settlement_context.eventsJson,JSON.stringify(events));
  assert.equal(saved.settlement_context.eventsSha256,createHash('sha256').update(JSON.stringify(events)).digest('hex'));
  const twin=tourEvaluations(tables,{guide:p.task,guideNpc:false},{fromMs:p.acceptedAt,members:[{accountId:f.sellerId,role:'huong_dan'}]},
   [{accountId:f.sellerId,role:'huong_dan',log:events,submittedAt:f.now}],f.now).huong_dan;
  assert.equal(twin.valid,true);assert.equal(twin.quality,submitted.quality);assert.equal(twin.verifiedMinutes,submitted.verifiedMinutes);
  assert.deepEqual(tourSim(p.task,events,events.at(-1).atMs).leader,{...positionAt(p.task,events,events.at(-1).atMs),y:0});
  let soloAt=p.acceptedAt;const solo=createSoloTourPhoto({store:createMemorySoloStore(),tables,now:()=>soloAt,rng:()=>p.seed/0x100000000});
  const ctx={...f.contexts.get(f.sellerId),accountCreatedAt:p.acceptedAt-7*86400000};
  let s=solo.create('solo',{role:'huong_dan',reqId:'create'},ctx).state;
  s=solo.start('solo',{shiftId:s.shiftId,revision:s.revision,reqId:'start'},ctx).state;
  assert.deepEqual(s.task,p.task);soloAt=f.now;
  const sr=solo.submit('solo',{shiftId:s.shiftId,revision:s.revision,taskId:s.taskId,events,reqId:'submit'},ctx).state.result;
  assert.equal(sr.valid,true);assert.equal(sr.quality,submitted.quality);assert.equal(sr.verifiedMinutes,submitted.verifiedMinutes);
  // Holding an open order after submission does not turn idle time into wages.
  for(let i=0;i<5;i++){f.time(f.now+1000);await f.provider.observe();}
  const result=await f.complete(o),proof=await db.one('SELECT * FROM v2_service_order WHERE id=$1',[o.id]);
  const seconds=Math.floor(Math.min(submitted.verifiedMinutes*60,(submitted.submittedAt-o.createdAt)/1000));
  assert.equal(result.seconds,seconds);assert.equal(result.buyerPays,0);assert.equal(result.counted,true);
  const request=settleRequest({tables,order:proof,verify:{seconds,quality:submitted.quality,modifiers:saved.modifiers},now:f.now,sameDevice:false,sellerCreatedAt:new Date(p.acceptedAt-7*86400000)});
  assert.equal(result.sellerGets,shiftPay(tables.economy,{...request,rank:'hoc_viec'}));
  assert.deepEqual((await f.money()).rows,[{source:'svc_wage',amount:result.sellerGets}]);
  const consumed=await f.row(p);assert.deepEqual(consumed.evaluation,saved.evaluation);assert.deepEqual(consumed.result,saved.result);
  assert.equal(consumed.status,'done');for(const k of ['wage','xp','job_xp','active_seconds'])assert.equal(consumed[k],0);
  assert.equal((await db.one('SELECT xp FROM v2_job_xp WHERE account_id=$1 AND job_id=\'huong_dan\'',[f.sellerId])).xp,0);
  assert.equal(f.emitted.some(([name])=>name==='v2.shift.done'),false);
  t.diagnostic('NX95_TWIN '+JSON.stringify({low,quality:submitted.quality,verifiedMinutes:submitted.verifiedMinutes,soloQuality:sr.quality,soloMinutes:sr.verifiedMinutes,seconds,wage:result.sellerGets}));
 });
});

test('NX95 two counted free tours, then third pair_cap with no extra job or tourist reward',async t=>{
 const f=await fixture(t);let wages=0,seconds=0;
 for(let i=0;i<2;i++){
  const {p,o}=await f.begin();const events=await f.drive(p);await f.submit(p,events);
  const r=await f.complete(o);assert.equal(r.counted,true);assert.equal(r.earnedToday,wages);wages+=r.sellerGets;seconds+=r.seconds;
 }
 const p=await f.prep();f.place(p.task.origin);
 assert.deepEqual(await f.quote(p),{price:0,pairLeft:0,blocked:'pair_cap',details:{}});
 await denied(f.order(p),'pair_cap');await f.work.cancel(f.sellerId,{taskId:p.taskId});
 assert.deepEqual(await db.one('SELECT count(*)::int n,sum(seconds)::int seconds,sum(buyer_paid)::int paid FROM v2_service_log WHERE seller_id=$1',[f.sellerId]),{n:2,seconds,paid:0});
 assert.deepEqual((await f.money()).rows.map(r=>r.source),['svc_wage','svc_wage']);
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=ANY($1::uuid[])',[f.ids])).n,0);
 t.diagnostic('NX95_PAIR_CAP '+JSON.stringify({counted:2,third:'pair_cap',wages,seconds,svcBuyRows:0}));
});

test('NX95 unknown and shared device identities, including revoked tokens, give seller_busy without exposing devices',async t=>{
 for(const kind of ['unknown_buyer','unknown_seller','unknown_both','shared_identity_token','revoked_tokens'])await t.test(kind,async t=>{
  const f=await fixture(t),p=await f.prep();f.place(p.task.origin);
  if(kind.startsWith('unknown')){
   const ids=kind==='unknown_buyer'?[f.buyerId]:kind==='unknown_seller'?[f.sellerId]:[f.buyerId,f.sellerId];
   await db.query('DELETE FROM identities WHERE account_id=ANY($1::uuid[])',[ids]);
  }else{
   const shared='nx95:'+f.sellerId;
   await db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at,revoked_at) VALUES($1,$2,$3,$4,$5)',
    [f.buyerId,randomBytes(32),shared,new Date(f.now+86400000),new Date(f.now)]);
   if(kind==='revoked_tokens')await db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at,revoked_at) VALUES($1,$2,$3,$4,$5)',
    [f.sellerId,randomBytes(32),shared,new Date(f.now+86400000),new Date(f.now)]);
  }
  const quote=await f.quote(p);assert.deepEqual(quote,{price:0,pairLeft:2,blocked:'seller_busy',details:{}});
  await denied(f.order(p),'seller_busy');await f.noPay();
 });
});

test('NX95 linking a device or losing device identity after start refuses before consumption and payment',async t=>{
 for(const change of ['link','unknown'])await t.test(change,async t=>{
  const f=await fixture(t),{p,o}=await f.begin();const events=await f.drive(p);await f.submit(p,events);
  if(change==='unknown')await db.query('DELETE FROM identities WHERE account_id=$1',[f.buyerId]);
  else await db.query('INSERT INTO refresh_tokens(account_id,token_hash,device_id,expires_at,revoked_at) VALUES($1,$2,$3,$4,$5)',
   [f.buyerId,randomBytes(32),'nx95:'+f.sellerId,new Date(f.now+86400000),new Date(f.now)]);
  await denied(f.complete(o),'seller_busy');assert.equal((await f.row(p)).status,'accepted');await f.noPay();
 });
});

test('NX95 available resolves the reserved buyer; an actual G11 buyer cannot substitute another account',async t=>{
 const f=await fixture(t),p=await f.prep();f.place(p.task.origin);
 Object.assign(f.sessions.get(f.otherBuyer).entity,p.task.origin);
 await db.query('DELETE FROM identities WHERE account_id=$1',[f.buyerId]);
 assert.equal(await db.tx(q=>f.provider.available(q,{sellerId:f.sellerId,target:f.target(p),now:f.now})),false);
 await denied(f.quote(p,f.otherBuyer),'work_mismatch');
 await denied(f.services.start(f.otherBuyer,{kind:'tour',sellerId:f.sellerId,target:f.target(p),requestId:randomUUID()}),'work_mismatch');
 await f.noPay();assert.equal((await f.row(p)).task.buyerId,f.buyerId);
});

for(const mode of ['seller_only','static','ring_miss'])test('NX95 valid guide logs cannot replace the buyer following: '+mode,async t=>{
 const f=await fixture(t),{p,o}=await f.begin(),events=await f.drive(p,{mode});
 assert.equal(guidePlugin.score(events,p.task).valid,true);
 if(mode==='seller_only'){
  await denied(f.submit(p,events),'seller_busy');await f.noPay();return;
 }
 const r=await f.submit(p,events);assert.equal(r.valid,true);
 await denied(f.complete(o),'tour_not_followed');await f.noPay();assert.equal((await f.row(p)).status,'accepted');
});

test('NX95 a transient invalid accepted observation cannot heal by returning to the route',async t=>{
 for(const kind of ['channel','stale','pending','disconnect','replaced','session_id','teleport','departure'])await t.test(kind,async t=>{
  const f=await fixture(t),{p,o}=await f.begin();
  const events=await f.drive(p,{fault:({point})=>{
   const s=f.sessions.get(f.buyerId),copy={...s,entity:{...s.entity},v:{...s.v}};
   if(kind==='channel')s.channel=3;
   if(kind==='stale')s.lastAcceptT=f.now-2501;
   if(kind==='pending')s.v.pending=true;
   if(kind==='disconnect')f.sessions.delete(f.buyerId);
   if(kind==='replaced')f.sessions.set(f.buyerId,copy);
   if(kind==='session_id')s.id=randomUUID();
   if(kind==='teleport')for(const id of [f.sellerId,f.buyerId])f.sessions.get(id).entity.x+=500;
   if(kind==='departure')s.entity.x=point.x+41;
   return ()=>{Object.assign(s,copy);s.entity={...point};f.sessions.set(f.buyerId,s);Object.assign(f.sessions.get(f.sellerId).entity,point);};
  }});
  await f.submit(p,events);await denied(f.complete(o),'tour_not_followed');await f.noPay();
 });
});

test('NX95 reconnect, freshness, channel and departure at completion refuse even with a valid stored proof',async t=>{
 for(const kind of ['reconnect','stale','channel','departure','disconnect'])await t.test(kind,async t=>{
  const f=await fixture(t),{p,o}=await f.begin(),events=await f.drive(p);await f.submit(p,events);
  const s=f.sessions.get(f.buyerId);
  if(kind==='reconnect')f.sessions.set(f.buyerId,{...s,id:randomUUID(),entity:{...s.entity}});
  if(kind==='stale')s.lastAcceptT=f.now-2501;
  if(kind==='channel')s.channel=3;
  if(kind==='departure')s.entity.x+=41;
  if(kind==='disconnect')f.sessions.delete(f.buyerId);
  await assert.rejects(f.complete(o),e=>['tour_not_followed','seller_busy','not_eligible'].includes(e.message));
  await f.noPay();assert.equal((await f.row(p)).status,'accepted');
 });
});

test('NX95 missing observations, observer gaps and restart never synthesize route success',async t=>{
 for(const kind of ['no_observer','late_observer','gap','restart'])await t.test(kind,async t=>{
  const f=await fixture(t),{p,o}=await f.begin(),events=logFor(p.task);
  if(kind==='no_observer'){
   f.time(p.acceptedAt+events.at(-1).atMs);f.place(positionAt(p.task,events,events.at(-1).atMs));
  }else if(kind==='late_observer'){
   f.time(p.acceptedAt+2501);f.place(positionAt(p.task,events,2501));await f.drive(p);
  }else if(kind==='gap'){
   await f.provider.observe();f.time(f.now+5000);f.place(positionAt(p.task,events,5000));await f.drive(p);
  }else{await f.drive(p);await f.restart();await f.provider.observe();}
  await f.submit(p,events);
  const order=await db.one('SELECT * FROM v2_service_order WHERE id=$1',[o.id]);
  // A restarted observer still reads the durable proof but has no authority
  // to infer that a buyer was present during the old process's route.
  if(kind==='restart')await denied(db.tx(q=>f.provider.verify(q,order)),'tour_not_followed');
  else await denied(f.complete(o),'tour_not_followed');
  await f.noPay();
 });
});

test('NX95 replay, concurrent completion and rollback after consume produce one proof and one wage',async t=>{
 const f=await fixture(t),{p,o}=await f.begin(),events=await f.drive(p),submitted=await f.submit(p,events),saved=await f.row(p);
 assert.deepEqual(await f.submit(p,events),{...submitted,replay:true});
 const changed=structuredClone(events);changed[0].reactionMs++;
 await denied(f.submit(p,changed),'idempotency_conflict');
 f.setRollback(true);await denied(f.complete(o),'nx95_ledger_rollback');
 assert.equal((await f.row(p)).status,'accepted');await f.noPay();
 assert.deepEqual((await f.row(p)).evaluation,saved.evaluation);
 f.setRollback(false);
 const results=await Promise.all([f.complete(o),f.complete(o),f.complete(o)]);
 assert.equal(results.filter(r=>!r.replay).length,1);assert.equal(results.filter(r=>r.replay).length,2);
 assert.equal((await f.complete(o)).replay,true);
 assert.deepEqual((await f.money()).rows,[{source:'svc_wage',amount:results[0].sellerGets}]);
 assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1',[o.id])).n,1);
 await denied(db.tx(q=>f.work.consume(q,{order:{id:o.id}})),'work_consumed');
 const jobs=createJobs4({db:f.appDb,tables,plugins:[guidePlugin],now:()=>f.now,bus:{emit(){assert.fail('G2 must not emit a reward');}}});
 const replay=await jobs.finish(f.sellerId,{taskId:p.taskId,reqId:9,events},f.contexts.get(f.sellerId));
 assert.deepEqual(replay,{...submitted,replay:true});assert.ok(Array.isArray(await jobs.offers(f.sellerId,f.contexts.get(f.sellerId))));
 assert.deepEqual((await f.money()).rows.map(r=>r.source),['svc_wage']);
 t.diagnostic('NX95_ATOMIC '+JSON.stringify({rollbackChanges:0,concurrent:results.map(r=>r.replay),proofs:1,wages:1,svcBuyRows:0}));
});

test('NX95 missing, foreign, ordinary, mixed, paid, reused and unbound reservations are refused',async t=>{
 const f=await fixture(t),p=await f.prep();f.place(p.task.origin);
 for(const id of [f.otherId,f.otherBuyer])Object.assign(f.sessions.get(id).entity,p.task.origin);
 await denied(f.quote({...p,taskId:'j4:'+randomUUID()}),'work_missing');
 await denied(f.services.quote(f.buyerId,{kind:'tour',sellerId:f.otherId,target:f.target(p)}),'work_missing');
 await denied(f.submit(p),'order_missing');
 const o=await f.order(p);await denied(f.complete(o),'order_unbound');
 const jobs=createJobs4({db:f.appDb,tables,plugins:[guidePlugin],now:()=>f.now});
 const offers=await jobs.offers(f.sellerId,f.contexts.get(f.sellerId));
 assert.equal((await f.row(p)).job_id,'svc_tour');
 await denied(jobs.finish(f.sellerId,{taskId:p.taskId,reqId:1,events:logFor(p.task)},f.contexts.get(f.sellerId)),'not_eligible');
 assert.ok(offers.some(r=>r.jobId==='huong_dan'));
 await f.drive(p);await f.submit(p);await f.complete(o);
 await denied(f.quote(p),'not_eligible');
 await denied(f.submit(p),'not_eligible');
 for(const [jobId,status,task]of [['huong_dan','offered',{}],['tour_photo','accepted',{kind:'tour_photo',innerTask:p.task}],['svc_tour','done',{kind:'tour',version:'g11.service-work.v1',buyerId:f.buyerId,innerTask:p.task,boundOrderId:null}]]){
  const id='j4:'+randomUUID();await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,min_duration_s,expires_at) VALUES($1,$2,$3,'hoc_viec','1',$4,$5,0,$6)",[f.otherId,id,jobId,JSON.stringify(task),status,new Date(f.now+60000)]);
  await assert.rejects(f.services.quote(f.otherBuyer,{kind:'tour',sellerId:f.otherId,target:{task_id:id}}));
 }
 assert.deepEqual((await f.money()).rows.map(r=>r.source),['svc_wage']);
});

test('NX95 G2, G3, G6g and talent work slots exclude a second reservation',async t=>{
 for(const blocker of ['g2','g3','g6g_task','g6g_member','talent','legacy'])await t.test(blocker,async t=>{
  const f=await fixture(t);
  if(blocker==='legacy')await db.query("INSERT INTO job_contracts(account_id,offer_id,job_id,status,expires_at) VALUES($1,'nx95','guide','accepted',$2)",[f.sellerId,new Date(f.now+60000)]);
  else if(blocker==='g6g_member'){
   const {id}=await db.one("INSERT INTO v2_jobs4_mixed_shift(kind,leader,party_id,seed,expires_at) VALUES('tour_photo',$1,$2,'1',$3) RETURNING id",[f.sellerId,randomUUID(),new Date(f.now+60000)]);
   await db.query("INSERT INTO v2_jobs4_mixed_member(shift_id,account_id,role) VALUES($1,$2,'huong_dan')",[id,f.sellerId]);
  }else if(blocker==='talent')await db.query("INSERT INTO game.talent_work_slots(account_id,instance_id,from_ms,to_ms) VALUES($1,'nx95',$2,$3)",[f.sellerId,f.now,f.now+60000]);
  else{
   const job=blocker==='g2'?'huong_dan':blocker==='g3'?'ca_tau':'tour_photo';
   await db.query("INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,min_duration_s,expires_at) VALUES($1,$2,$3,'hoc_viec','1',$4,'accepted',0,$5)",
    [f.sellerId,'j4:'+randomUUID(),job,JSON.stringify({kind:job==='ca_tau'?'ca_tau_round':job}),new Date(f.now+(blocker==='g3'?-1:60000))]);
  }
  await assert.rejects(f.prep(),e=>['not_eligible','work_slot_conflict'].includes(e.message));await f.noPay();
 });
});

test('NX95 forged completion, missing stops, short, future and AFK logs cannot store a proof',async t=>{
 const f=await fixture(t),{p,o}=await f.begin(),events=logFor(p.task);
 await denied(f.submit(p,events),'not_eligible');
 await f.drive(p);
 for(const edit of [a=>a.splice(a.findIndex(e=>e.kind==='stop_done'),1),a=>a[0].payload.stimulusId='forged',a=>a.at(-1).atMs+=1,a=>a[0].reactionMs=1]){
  const bad=structuredClone(events);edit(bad);await denied(f.submit(p,bad),'invalid_evidence');
  assert.equal((await f.row(p)).submitted_at,null);
 }
 for(const field of ['quality','seconds','rank','seed','orderId'])await denied(f.work.submit(f.sellerId,{taskId:p.taskId,events,[field]:1}),'bad_request');
 for(const field of ['quality','seconds','rank','seed','buyer_id'])await denied(f.work.prepare(f.sellerId,{buyerId:f.buyerId,target:{[field]:1}}),'bad_request');
 const seller=f.sessions.get(f.sellerId);seller.questJobActionAt=f.now;seller.questJobIdleMs=tables.economy.afkMs;
 await denied(f.submit(p,events),'invalid_evidence');
 await f.noPay();await denied(f.complete(o),'order_unbound');
 t.diagnostic('NX95_INVALID '+JSON.stringify({short:'not_eligible',missingStop:'invalid_evidence',future:'invalid_evidence',afk:'invalid_evidence',proofs:0,wages:0}));
});

test('NX95 G6g radius permits a real following buyer beyond the initial G11 six metre request radius',async t=>{
 const f=await fixture(t),{p,o}=await f.begin(),events=await f.drive(p,{mode:'lagged'});
 const submitted=await f.submit(p,events),done=await f.complete(o);
 assert.equal(submitted.valid,true);assert.equal(done.counted,true);assert.ok(done.sellerGets>0);
 t.diagnostic('NX95_PRESENCE '+JSON.stringify({startAndEndDistance:0,walkingLagM:20,observationRadiusM:40,ringRadiusM:p.task.parameters.ring.radiusM}));
});

test('NX95 both actors leaving the final stop after submit cannot return and heal the proof',async t=>{
 const f=await fixture(t),{p,o}=await f.begin(),events=await f.drive(p);await f.submit(p,events);
 const stop=p.task.stops.at(-1);
 for(let i=1;i<=8;i++){f.time(f.now+1000);f.place({x:stop.x+i,z:stop.z});await f.provider.observe();}
 for(let i=7;i>=0;i--){f.time(f.now+1000);f.place({x:stop.x+i,z:stop.z});await f.provider.observe();}
 await denied(f.complete(o),'tour_not_followed');await f.noPay();
});

test('NX95 observations outside an open order cannot be used as customer evidence',async t=>{
 const f=await fixture(t),p=await f.prep();f.place(p.task.origin);const events=await f.drive(p);
 const o=await f.order(p);await f.provider.observe();await f.submit(p,events);
 await denied(f.complete(o),'tour_not_followed');await f.noPay();
});

test('NX95 shared guide and unchanged solo tour adapter agree on score and time refusal fixtures',()=>{
 const p=host.makeOffer({jobId:'huong_dan',seed:95,rank:'hoc_viec',ctx:{gameHour:10,nowMs:START,soUnlocked:[]}}),task=p.task,good=logFor(task),end=good.at(-1).atMs;
 const future=structuredClone(good);future.at(-1).atMs++;
 const beyond=structuredClone(good);beyond.at(-1).atMs=task.maxDurationMs+1;
 const cases=[
  {name:'full',events:good,elapsed:end,valid:true,quality:1.25},
  {name:'low',events:logFor(task,{low:true}),elapsed:end,valid:true,quality:.8},
  {name:'short',events:good,elapsed:p.minDurationS*1000-1,valid:false},
  {name:'future',events:future,elapsed:end,valid:false},
  {name:'missing_stop',events:good.filter(e=>e.kind!=='stop_done'||e.payload.stop!==0),elapsed:end,valid:false},
  {name:'past_source_duration',events:beyond,elapsed:task.maxDurationMs+1,valid:false},
 ];
 for(const c of cases){
  const direct=host.evaluate({jobId:'huong_dan',task,events:c.events,elapsedS:c.elapsed/1000});
  const twin=tourEvaluations(tables,{guide:task,guideNpc:false},{fromMs:START,members:[{accountId:'solo',role:'huong_dan'}]},
   [{accountId:'solo',role:'huong_dan',log:c.events,submittedAt:START+c.elapsed}],START+c.elapsed).huong_dan;
  assert.equal(direct.valid,c.valid,c.name);assert.equal(twin.valid,c.valid,c.name);assert.equal(twin.quality,direct.quality,c.name);assert.equal(twin.verifiedMinutes,direct.verifiedMinutes,c.name);
  if(c.quality!==undefined)assert.equal(twin.quality,c.quality,c.name);
  let soloAt=START;const solo=createSoloTourPhoto({store:createMemorySoloStore(),tables,now:()=>soloAt,rng:()=>95/0x100000000});
  const ctx={canPlay:true,age:'18+',playedMinutesToday:0,accountCreatedAt:START-7*86400000};
  let s=solo.create('solo',{role:'huong_dan',reqId:'create'},ctx).state;s=solo.start('solo',{shiftId:s.shiftId,revision:s.revision,reqId:'start'},ctx).state;
  assert.deepEqual(s.task,task);soloAt+=c.elapsed;
  const submit=()=>solo.submit('solo',{shiftId:s.shiftId,revision:s.revision,taskId:s.taskId,events:c.events,reqId:'submit'},ctx);
  if(c.name==='short')assert.throws(submit,e=>e.message==='not_eligible');
  else{const result=submit().state.result;assert.equal(result.valid,c.valid,c.name);assert.equal(result.quality,direct.quality,c.name);}
 }
});
