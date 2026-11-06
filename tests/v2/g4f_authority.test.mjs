import test from 'node:test';
import assert from 'node:assert/strict';
import {createFoodAuthority} from '../../js/shared/v2/jobs/food/authority.js';
import {canSellFood} from '../../js/shared/v2/jobs/food/recipes.js';
import {seededRandom} from './harness.mjs';
import {setup,solution} from './g4f_fixtures.test.mjs';

export function memory({asynchronous=false,qPort=false}={}){
  const env=setup();let at=1000,near=true,forged=false,wrongNpc=false,future=false,rollback=false,commitFail=false,inTransaction=false,tail=Promise.resolve();
  let states=new Map(),receipts=new Map(),writes=0,afterCommit=0,proofCalls=0;
  const state=id=>structuredClone(states.get(id)??{entries:{}});
  const transaction=(account,fn)=>{
    const run=()=>{
      const before=structuredClone({states,receipts,writes});inTransaction=true;
      const tx={readSo:()=>state(account),writeSo:s=>{
        states.set(account,structuredClone(s));writes++;
        if(qPort){let done=false;return {state:s,changed:true,afterCommit:()=>{assert.equal(inTransaction,false,'callback before outer commit');if(!done){done=true;afterCommit++;}}};}
      },readReceipt:id=>structuredClone(receipts.get(id)),writeReceipt:(id,rec)=>{
        if(rollback)throw Object.assign(Error('receipt_write_failed'),{code:'receipt_write_failed'});
        receipts.set(id,structuredClone(rec));
      }};
      const undo=error=>{({states,receipts,writes}=before);inTransaction=false;throw error;};
      const commit=value=>{if(commitFail)throw Object.assign(Error('outer_commit_failed'),{code:'outer_commit_failed'});inTransaction=false;return value;};
      try{const result=fn(tx);if(result?.then)return result.then(commit).catch(undo);return commit(result);}catch(e){return undo(e);}
    };
    if(!asynchronous)return run();
    const result=tail.then(run);tail=result.catch(()=>{});return result;
  };
  const proof=(tx,account,{foodId,evidenceId})=>{
    assert.equal(inTransaction,true);assert.equal(typeof tx.readSo,'function');assert.ok(account);
    proofCalls++;const f=env.catalog.byFood[foodId];
    const result=evidenceId==='missing'?null:{npcId:wrongNpc?'npc_intruder':f.seller??f.teacher,atMs:future?at+1:at,verified:!forged};
    return asynchronous?Promise.resolve(result):result;
  };
  const ports={...env,transaction,rng:seededRandom(47),now:()=>at,proofs:{find:proof,taste:proof,teacherNear:(tx,account,npc)=>{
    assert.equal(inTransaction,true);assert.ok(Object.values(env.catalog.byFood).some(f=>f.teacher===npc));return asynchronous?Promise.resolve(near):near;
  }}};
  return {...env,ports,authority:createFoodAuthority(ports),state,receipts:()=>structuredClone([...receipts]),advance:ms=>at+=ms,
    near:value=>near=value,forged:value=>forged=value,wrongNpc:value=>wrongNpc=value,future:value=>future=value,rollback:value=>rollback=value,commitFail:value=>commitFail=value,
    counts:()=>({writes,afterCommit,proofCalls}),tamper:change=>{for(const [id,r]of receipts)if(r.task){const next=structuredClone(r);change(next);receipts.set(id,next);}}};
}
const confirm=(f,stage,extra={})=>f.authority.confirm('a',{requestId:stage,foodId:'banh_mi_que',stage,evidenceId:'trusted-'+stage,...extra});
const prepare=async f=>{assert.equal((await confirm(f,'find')).ok,true);f.advance(1);assert.equal((await confirm(f,'taste')).ok,true);};

const authorityTest=process.argv[1]?.endsWith('/g4f_authority.test.mjs')?test:()=>{};
authorityTest('G4f authority find/taste require trusted proof, authored seller, time and exact intent',()=>{
  const f=memory();
  assert.equal(confirm(f,'taste').code,'recipe_stage_required');
  assert.equal(confirm(f,'find',{evidenceId:'missing'}).code,'invalid_proof');
  f.forged(true);assert.equal(confirm(f,'find').code,'invalid_proof');f.forged(false);
  f.future(true);assert.equal(confirm(f,'find').code,'invalid_proof');f.future(false);
  f.wrongNpc(true);assert.equal(confirm(f,'find').code,'recipe_npc_mismatch');f.wrongNpc(false);
  assert.equal(confirm(f,'find',{verified:true}).code,'invalid_request');assert.deepEqual(f.state('a'),{entries:{}});
  assert.equal(confirm(f,'find').ok,true);assert.equal(confirm(f,'taste').ok,true);assert.equal(f.counts().writes,2);
});
authorityTest('G4f authority request receipts bind exact bodies, account, current So and replay without a second stamp',()=>{
  const f=memory(),first=confirm(f,'find');assert.equal(first.ok,true);assert.deepEqual(first.emits,[]);
  const replay=confirm(f,'find');assert.equal(replay.replayed,true);assert.deepEqual(replay.emits,[]);assert.equal(f.counts().writes,1);
  assert.equal(confirm(f,'find',{evidenceId:'other'}).code,'conflict');
  confirm(f,'taste');assert.deepEqual(confirm(f,'find').state,f.state('a'));assert.ok(confirm(f,'find').state.entries[f.catalog.byFood.banh_mi_que.soId].stamps.nem>=0);
});
authorityTest('G4f authority eight parallel confirms serialize proof/stamp/receipt and retain q afterCommit exactly once',async()=>{
  const f=memory({asynchronous:true,qPort:true});
  const results=await Promise.all(Array.from({length:8},()=>confirm(f,'find')));
  assert.ok(results.every(r=>r.ok));assert.equal(results.filter(r=>!r.replayed).length,1);
  assert.equal(f.counts().writes,1);assert.equal(f.counts().afterCommit,1);assert.equal(f.counts().proofCalls,1);
  assert.ok(results.every(r=>r.emits.length===0));assert.equal(f.receipts().length,1);
});
authorityTest('G4f authority distinct concurrent request IDs still create only one stamp',async()=>{
  const f=memory({asynchronous:true,qPort:true});
  const results=await Promise.all(Array.from({length:8},(_,i)=>confirm(f,'find',{requestId:'request-'+i})));
  assert.ok(results.every(r=>r.ok));assert.equal(f.counts().writes,1);assert.equal(f.counts().afterCommit,1);assert.equal(f.receipts().length,8);
});
authorityTest('G4f authority failed outer commit rolls back So plus receipt and never invokes q callback',async()=>{
  for(const asynchronous of [false,true]){
    const f=memory({asynchronous,qPort:true});f.rollback(true);
    assert.equal((await confirm(f,'find')).code,'receipt_write_failed');assert.deepEqual(f.state('a'),{entries:{}});
    assert.equal(f.receipts().length,0);assert.equal(f.counts().writes,0);assert.equal(f.counts().afterCommit,0);
    f.rollback(false);assert.equal((await confirm(f,'find')).ok,true);assert.equal(f.counts().afterCommit,1);
  }
});
authorityTest('G4f authority lesson requires tim+nem and nearby authored teacher, independent of paid task storage',async()=>{
  const f=memory();const start=()=>f.authority.startLesson('a',{requestId:'lesson-start',foodId:'banh_mi_que'});
  assert.equal(start().code,'recipe_stage_required');await prepare(f);f.near(false);assert.equal(start().code,'teacher_absent');f.near(true);
  const lesson=start();assert.equal(lesson.ok,true);assert.ok(lesson.lessonId);assert.equal(lesson.task.mode,'lesson');assert.equal(lesson.task.role,null);
  assert.equal(lesson.task.orders.length,1);assert.equal(lesson.task.foodIds[0],'banh_mi_que');assert.deepEqual(lesson.emits,[]);
  assert.deepEqual(start().task,lesson.task);assert.equal(start().lessonId,lesson.lessonId);
  assert.equal(f.authority.startLesson('a',{requestId:'lesson-start',foodId:'ca_phe'}).code,'conflict');
  const finish={requestId:'lesson-finish',lessonId:lesson.lessonId,events:solution(lesson.task)};
  assert.equal(f.authority.finishLesson('b',finish).code,'conflict');assert.equal(f.authority.finishLesson('a',finish).code,'invalid_lesson_log');
  f.advance(lesson.task.durationS*1000);f.near(false);assert.equal(f.authority.finishLesson('a',finish).code,'teacher_absent');f.near(true);
  for(const mutate of [e=>e.reverse(),e=>{e[0].quality=1;},e=>{e.at(-1).atMs=lesson.task.durationS*1000+1;},e=>e.splice(e.findIndex(x=>x.kind==='serve'),1)]){
    const events=structuredClone(finish.events);mutate(events);assert.equal(f.authority.finishLesson('a',{...finish,events}).ok,false);
  }
  const result=f.authority.finishLesson('a',finish);assert.equal(result.ok,true);assert.equal(canSellFood(f.catalog,result.state,'banh_mi_que'),true);
  assert.deepEqual(result.emits,[{kind:'v2.so.confirmed',payload:{accountId:'a',entryId:f.catalog.byFood.banh_mi_que.soId}}]);
  assert.deepEqual(f.authority.finishLesson('a',finish).emits,[]);assert.equal(f.authority.finishLesson('a',finish).replayed,true);
  assert.equal(f.authority.finishLesson('a',{...finish,events:finish.events.slice(1)}).code,'conflict');
  const receipts=JSON.stringify(f.receipts());assert.doesNotMatch(receipts,/"state"\s*:|wallet|jobXp|v2_jobs4_task/);
});
authorityTest('G4f authority finishes full recipes for all six plugins; partial-role evidence cannot grant hoc',async()=>{
  for(const plugin of setup().plugins){
    const f=memory(),food=f.catalog.foods.find(x=>x.jobId===plugin.id);
    for(const stage of ['find','taste'])assert.equal(f.authority.confirm('a',{requestId:stage,foodId:food.id,stage,evidenceId:stage}).ok,true);
    const lesson=f.authority.startLesson('a',{requestId:'start',foodId:food.id});assert.equal(lesson.ok,true,JSON.stringify(lesson));
    f.advance(lesson.task.durationS*1000);const result=f.authority.finishLesson('a',{requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)});
    assert.equal(result.ok,true,plugin.id+JSON.stringify(result));assert.equal(result.emits.length,1);assert.equal(canSellFood(f.catalog,result.state,food.id),true);
  }
  const f=memory();await prepare(f);const lesson=f.authority.startLesson('a',{requestId:'start',foodId:'banh_mi_que'});
  f.tamper(r=>{r.task={...r.task,role:'cook'};});f.advance(120000);
  assert.equal(f.authority.finishLesson('a',{requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)}).ok,false);
});
authorityTest('G4f authority catches rejected proof ports without committing receipts or stamps',async()=>{
  const f=memory({asynchronous:true}),authority=createFoodAuthority({...f.ports,proofs:{...f.ports.proofs,find:()=>Promise.reject(Object.assign(Error('proof_unavailable'),{code:'unavailable'}))}});
  const result=await authority.confirm('a',{requestId:'reject',foodId:'banh_mi_que',stage:'find',evidenceId:'proof'});
  assert.equal(result.code,'unavailable');assert.equal(f.receipts().length,0);assert.deepEqual(f.state('a'),{entries:{}});
});
authorityTest('G4f authority third-stamp rollback discards completion and q callbacks; successful replay emits neither twice',async()=>{
  const f=memory({qPort:true});await prepare(f);
  assert.equal(f.counts().afterCommit,2);assert.equal(canSellFood(f.catalog,f.state('a'),'banh_mi_que'),false);
  const lesson=f.authority.startLesson('a',{requestId:'start',foodId:'banh_mi_que'}),body={requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)};
  const count=f.receipts().length;f.advance(120000);f.rollback(true);
  assert.equal(f.authority.finishLesson('a',body).ok,false);assert.equal(f.counts().afterCommit,2);assert.equal(f.receipts().length,count);
  assert.equal(canSellFood(f.catalog,f.state('a'),'banh_mi_que'),false);f.rollback(false);
  const result=f.authority.finishLesson('a',body);assert.equal(result.ok,true);assert.equal(result.emits.length,1);assert.equal(f.counts().afterCommit,3);
  assert.deepEqual(f.authority.finishLesson('a',body).emits,[]);assert.equal(f.counts().afterCommit,3);
});
authorityTest('G4f authority rejects a changed stored teacher or valid log with events beyond server elapsed',async()=>{
  for(const mode of ['teacher','elapsed']){
    const f=memory();await prepare(f);const lesson=f.authority.startLesson('a',{requestId:'start',foodId:'banh_mi_que'});
    if(mode==='teacher'){f.tamper(r=>{r.teacherId='npc_intruder';});f.advance(120000);}
    else f.advance(f.plugins.find(p=>p.id==='banh_mi_que').minDurationS(lesson.task)*1000);
    assert.equal(f.authority.finishLesson('a',{requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)}).ok,false,mode);
    assert.equal(canSellFood(f.catalog,f.state('a'),'banh_mi_que'),false);
  }
});

authorityTest('G4f authority waits for the outer commit; commit rejection discards all q callbacks and receipts',async()=>{
  for(const asynchronous of [false,true]){
    const f=memory({asynchronous,qPort:true});f.commitFail(true);
    assert.equal((await confirm(f,'find')).code,'outer_commit_failed');assert.equal(f.counts().afterCommit,0);
    assert.equal(f.counts().writes,0);assert.deepEqual(f.state('a'),{entries:{}});assert.equal(f.receipts().length,0);
    f.commitFail(false);assert.equal((await confirm(f,'find')).ok,true);assert.equal(f.counts().afterCommit,1);
    assert.equal((await confirm(f,'find')).replayed,true);assert.equal(f.counts().afterCommit,1);
  }
});
authorityTest('G4f authority snapshots a request before an asynchronous proof can mutate its caller body',async()=>{
  const f=memory({asynchronous:true}),body={requestId:'snapshot',foodId:'banh_mi_que',stage:'find',evidenceId:'trusted'},pending=f.authority.confirm('a',body);
  body.foodId='ca_phe';body.evidenceId='changed';
  assert.equal((await pending).ok,true);assert.ok(f.state('a').entries[f.catalog.byFood.banh_mi_que.soId]);
  assert.equal(f.state('a').entries[f.catalog.byFood.ca_phe.soId],undefined);
  assert.equal((await f.authority.confirm('a',{...body,foodId:'banh_mi_que',evidenceId:'trusted'})).replayed,true);
  assert.equal((await f.authority.confirm('a',body)).code,'conflict');
});
