import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createServices} from '../src/app.js';
import {createSo} from '../src/game/so.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {createServiceJobs4} from '../src/game/jobs4/service.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createI1JobComposition} from '../src/game/v2/integration/jobs.js';
import {jobShifts} from '../src/game/club_cups.js';
import {createRepBoards} from '../src/game/rep_boards.js';
import {solution} from '../../tests/v2/g4f_fixtures.test.mjs';
import {atHour,serviceContext,serviceLog} from '../../tests/v2/g6f_contract.test.mjs';

let db;
before(async()=>{db=await createDb({driver:'pglite',pgliteDir:'memory'});await migrate(db);});
after(async()=>db?.close());
async function fixture(){
 let at=atHour(10),rollback=false,inTx=false;const events=[],stops=[];
 const account=(await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at-100*86400000)])).id;
 const bus=createV2Bus();bus.on('v2.so.confirmed',e=>{assert.equal(inTx,false,'G16 push before commit');events.push(e);});
 const app={...createServices(),nowMs:()=>at,onStop:fn=>stops.push(fn),db:{...db,tx:async work=>{
   try{return await db.tx(async q=>{inTx=true;const result=await work(q);if(rollback)throw Error('forced_outer_rollback');return result;});}finally{inTx=false;}
 }}};
 const so=createSo({db,now:()=>at,bus});app.provide('so',so);
 app.provide('talentV2',{params:async()=>({})});
 const c=await createI1JobComposition(app);
 app.provide('foodProofs',{
   find:(_tx,_id,input)=>({npcId:c.catalog.byFood[input.foodId].seller,atMs:at,verified:true}),
   taste:(_tx,_id,input)=>({npcId:c.catalog.byFood[input.foodId].seller,atMs:at,verified:true}),teacherNear:()=>true,
 });
 const service=createServiceJobs4({db:app.db,now:()=>at,onCatches:c.collection.onCatches,soProvider:c.collection.soProvider});
 app.provide('jobs4Service',service);
 return {app,c,account,so,service,events,bus,now:()=>at,setTime:t=>at=t,advance:ms=>at+=ms,rollback:value=>rollback=value,stop:()=>stops.reverse().forEach(fn=>fn())};
}
test('I1b real G4 authority -> G16 stamps: 8-way replay, lesson, commit-only push and forced rollback',async()=>{
 const f=await fixture(),food=f.c.catalog.byFood.banh_mi_que;
 try{
  const body={requestId:'find',foodId:food.id,stage:'find',evidenceId:'fixture_npc_witness'};
  f.rollback(true);assert.equal((await f.c.foodAuthority.confirm(f.account,body)).ok,false);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=$1',[f.account])).n,0);assert.equal(f.events.length,0);
  f.rollback(false);
  const responses=await Promise.all(Array.from({length:8},()=>f.c.foodAuthority.confirm(f.account,body)));
  assert.ok(responses.every(r=>r.ok),JSON.stringify(responses));assert.equal(responses.filter(r=>!r.replayed).length,1);assert.equal(f.events.length,1);
  assert.ok(responses.every(r=>!Object.hasOwn(r,'emits')));
  assert.equal((await f.c.foodAuthority.confirm(f.account,{...body,evidenceId:'changed'})).code,'conflict');
  f.advance(1);assert.equal((await f.c.foodAuthority.confirm(f.account,{...body,requestId:'taste',stage:'taste'})).ok,true);assert.equal(f.events.length,2);
  const lesson=await f.c.foodAuthority.startLesson(f.account,{requestId:'lesson',foodId:food.id});assert.equal(lesson.ok,true,JSON.stringify(lesson));
  f.advance(lesson.task.durationS*1000);const finish={requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)};
  f.rollback(true);assert.equal((await f.c.foodAuthority.finishLesson(f.account,finish)).ok,false);assert.equal(f.events.length,2);
  f.rollback(false);const result=await f.c.foodAuthority.finishLesson(f.account,finish);assert.equal(result.ok,true,JSON.stringify(result));assert.equal(f.events.length,3);
  assert.equal((await f.c.foodAuthority.finishLesson(f.account,finish)).replayed,true);assert.equal(f.events.length,3);
  const entry=(await db.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[f.account,food.soId])).entry;
  assert.deepEqual(Object.keys(entry.stamps).sort(),['hoc','nem','tim']);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_jobs4_task WHERE account_id=$1',[f.account])).n,0);
  assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1',[f.account])).n,0);
 }finally{f.stop();}
});
test('I1b real G2 fish -> G6 catch -> G16 same-q: rollback, 8 repairs, committed cup source and board dedupe',async()=>{
 const f=await fixture();
 try{
  const ctx=serviceContext(),jobs=createJobs4({db:f.app.db,tables:f.c.tables,plugins:f.c.plugins,policies:f.c.policies,now:f.now,playtime:{usedTodayS:()=>0}});
  const offer=(await jobs.offers(f.account,ctx)).find(o=>o.jobId==='ngu_dan_song');assert.equal(offer.available,true,offer.reason);
  await jobs.accept(f.account,{taskId:offer.taskId,reqId:1},ctx);const events=serviceLog(offer.task);f.advance(Math.max(offer.minDurationS*1000,events.at(-1).atMs));
  const result=await jobs.finish(f.account,{taskId:offer.taskId,reqId:2,events},ctx);assert.equal(result.valid,true,JSON.stringify(result));assert.ok(result.money>0);
  const event={accountId:f.account,shiftId:offer.taskId,jobId:'ngu_dan_song',quality:result.quality,valid:true,amount:result.money};
  f.rollback(true);await assert.rejects(f.service.recordCatches(event),/forced_outer_rollback/);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_fish_catch WHERE account_id=$1',[f.account])).n,0);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_so_entry WHERE account_id=$1',[f.account])).n,0);assert.equal(f.events.length,0);
  f.rollback(false);const results=await Promise.all(Array.from({length:8},()=>f.service.recordCatches(event)));
  assert.equal(results.filter(r=>r.inserted>0).length,1);const inserted=results.reduce((sum,r)=>sum+r.inserted,0);assert.ok(inserted>0);
  const pushes=f.events.length;assert.ok(pushes>0);await f.service.syncCatches(f.account);await f.service.recordCatches(event);assert.equal(f.events.length,pushes);
  await jobs.finish(f.account,{taskId:offer.taskId,reqId:3,events},ctx);
  const args={accountIds:[f.account],jobId:'ngu_dan_song',fromMs:atHour(10),toMs:f.now()+1};
  const sources=await db.tx(async q=>({fish:await f.c.collection.cupSources.fishCatches(q,args),jobs:await jobShifts(q,args)}));
  assert.equal(sources.fish.length,inserted);assert.equal(sources.jobs.length,1);
  const rep=createRepBoards({db,tables:f.c.tables,now:f.now,sources:f.c.collection.repSources});await rep.refresh();
  const board=await rep.board(f.account,{board:'job_skill',job:'ngu_dan_song'});assert.equal(board.me.have,1);
  const unlocked=await db.tx(q=>f.service.serviceCtx(q,f.account));assert.deepEqual(unlocked.soUnlocked,[]);
  const callbacks=await db.tx(async q=>{
    const a=await f.so.confirm(f.account,'so.cong_trinh.ct01',{kind:'proximity'},q);
    const b=await f.so.confirm(f.account,'so.stories.cc01',{kind:'story'},q);return [a.afterCommit,b.afterCommit];
  });callbacks.forEach(fn=>fn());
  assert.deepEqual((await db.tx(q=>f.service.serviceCtx(q,f.account))).soUnlocked,['so.cong_trinh.ct01','so.stories.cc01']);
 }finally{f.stop();}
});
