import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {FEATURES} from '../src/main.js';
import {bootTestServer,testConfig} from './helpers/client.mjs';
import {guest,connectPlayer,post} from './core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {guidePlugin} from '../../js/shared/v2/jobs/service/guide.js';
import {tourSim} from '../../js/shared/v2/jobs/service/tour_sim.js';

// Owned fixtures: no attachment or test-module imports are needed on merge.
function guideLog(task,{low=false}={}){
 const events=[],add=(kind,payload,atMs,scheduled)=>events.push({atMs,reactionMs:atMs-scheduled,kind,payload});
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
function leaderAt(task,events,elapsed){
 let point=task.origin;
 for(const e of events){
  if(e.atMs>elapsed)break;
  const stop=task.stops[e.payload.stop];
  if(e.kind==='walk_start'){
   const d=Math.hypot(stop.x-stop.from.x,stop.z-stop.from.z),f=d?Math.min(1,(elapsed-e.atMs)/1000*task.tuning.paceMps[e.payload.pace]/d):1;
   point={x:stop.from.x+(stop.x-stop.from.x)*f,z:stop.from.z+(stop.z-stop.from.z)*f};
  }else if(e.kind==='walk_end')point=stop;
 }
 return {x:point.x,z:point.z};
}

test('NX95 normal V2 discovery: real buyer follows a free guide, one proof and one G11 wage',async t=>{
 let at=Math.ceil(V2_CLOCK_EPOCH_MS+10/24*GAME_DAY_S*1000),observe;
 const inspect={register(app){
  app.nowMs=()=>at;
  const every=app.timers.every;
  app.timers.every=(ms,name,fn)=>{if(name==='svc_tour_observe')observe=fn;return every(ms,name,fn);};
 }};
 const config={...testConfig({INVITE_REQUIRED:'false',QUEST3_ENABLED:'true',TRANSPORT:'ws'}),v2:{enabled:true}};
 const run=await bootTestServer({}, {config,features:[['nx95_clock',inspect],...FEATURES]});
 const clients=[];
 try{
  const seller=await guest(run,'HuongDan'),buyer=await guest(run,'KhachTour');
  for(const auth of [seller,buyer]){const p=await connectPlayer(run,'Khach',{auth});clients.push(p.c);await p.c.op(S2C.SNAPSHOT);}
  const sessions=[seller,buyer].map(a=>run.app.get('sessions').byAccount.get(a.account.id));
  const place=point=>{for(const s of sessions){Object.assign(s.entity,point);s.lastAcceptT=at;s.lastActiveMs=at;s.questJobActionAt=at;s.questJobIdleMs=0;}};
  place({x:0,z:0});
  const http=(path,body,auth)=>post(run,path,body,{authorization:'Bearer '+auth.accessToken});
  const prepare=await http('/v1/services/tour/work',{action:'prepare',buyerId:buyer.account.id,target:{}},seller);
  if(prepare.status===200)place(prepare.body.task.origin);
  // On the unmodified production base work is 404 and this quote is precisely
  // service_unavailable/503. Keep the failing assertion at the G11 boundary.
  const target={task_id:prepare.status===200?prepare.body.taskId:'j4:'+randomUUID()};
  const quote=await http('/v1/services',{action:'quote',kind:'tour',sellerId:seller.account.id,target},buyer);
  t.diagnostic('NX95_HTTP_QUOTE '+JSON.stringify({prepareStatus:prepare.status,...quote}));
  assert.equal(quote.status,200,JSON.stringify(quote.body));
  assert.equal(prepare.status,200,JSON.stringify(prepare.body));
  assert.deepEqual({price:quote.body.price,pairLeft:quote.body.pairLeft,blocked:quote.body.blocked},{price:0,pairLeft:2,blocked:null});
  const p=prepare.body,events=guideLog(p.task);
  assert.equal(guidePlugin.score(events,p.task).valid,true);
  const started=await http('/v1/services',{action:'start',kind:'tour',sellerId:seller.account.id,target,requestId:randomUUID()},buyer);
  assert.equal(started.status,200,JSON.stringify(started.body));assert.equal(started.body.price,0);assert.equal(started.body.jobId,'huong_dan');
  assert.equal(typeof observe,'function');
  const balance=async id=>Number((await run.app.db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1',[id]))?.balance??0);
  const before=await balance(buyer.account.id);
  const times=new Set([0,...events.map(e=>e.atMs)]);
  for(let elapsed=1000;elapsed<events.at(-1).atMs;elapsed+=1000)times.add(elapsed);
  for(const elapsed of [...times].sort((a,b)=>a-b)){at=p.acceptedAt+elapsed;place(leaderAt(p.task,events,elapsed));await observe();}
  const sim=tourSim(p.task,events,events.at(-1).atMs);assert.deepEqual(sim.leader,{...leaderAt(p.task,events,events.at(-1).atMs),y:0});
  const submitted=await http('/v1/services/tour/work',{action:'submit',taskId:p.taskId,events},seller);
  assert.equal(submitted.status,200,JSON.stringify(submitted.body));assert.equal(submitted.body.valid,true);
  const completion={action:'complete',orderId:started.body.id,requestId:randomUUID()};
  const done=await http('/v1/services',completion,buyer);assert.equal(done.status,200,JSON.stringify(done.body));
  assert.equal(done.body.buyerPays,0);assert.equal(done.body.counted,true);assert.ok(done.body.sellerGets>0);
  assert.equal(await balance(buyer.account.id),before);
  assert.equal((await http('/v1/services',completion,buyer)).body.replay,true);
  const rows=(await run.app.db.query("SELECT source,amount FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) AND source IN ('svc_buy','svc_wage','job4_wage','quest')",[[seller.account.id,buyer.account.id]])).rows;
  assert.deepEqual(rows,[{source:'svc_wage',amount:done.body.sellerGets}]);
  assert.deepEqual(await run.app.db.one("SELECT job_id,total_amount FROM economy_daily WHERE source='svc_wage'"),{job_id:'huong_dan',total_amount:done.body.sellerGets});
  const consumed=await run.app.db.one('SELECT job_id,status,wage,xp,job_xp,active_seconds FROM v2_jobs4_task WHERE task_id=$1',[p.taskId]);
  assert.deepEqual(consumed,{job_id:'svc_tour',status:'done',wage:0,xp:0,job_xp:0,active_seconds:0});
  assert.equal((await run.app.db.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=ANY($1::uuid[])',[[seller.account.id,buyer.account.id]])).n,0);
  t.diagnostic('NX95_FINANCE '+JSON.stringify({buyerDebit:0,svcBuyRows:0,ledger:rows,receipt:done.body,consumed}));
 }finally{
  await Promise.all(clients.map(c=>c.terminate()));
  await run.app.stop('nx95-http');assert.equal(run.app.timers.count,0);
 }
});
