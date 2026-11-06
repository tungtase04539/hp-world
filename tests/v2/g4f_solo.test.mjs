import test from 'node:test';
import assert from 'node:assert/strict';
import {createMemorySoloStore,seededRandom} from './harness.mjs';
import {createSoloFood} from '../../js/v2/solo/food.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createJobHost,settle} from '../../js/shared/v2/jobs/host.js';
import {canSellFood} from '../../js/shared/v2/jobs/food/recipes.js';
import {importSeen} from '../../js/shared/v2/so.js';
import {realMsUntilGameHour} from '../../js/shared/v2/clock.js';
import {setup,solution} from './g4f_fixtures.test.mjs';

function fixture(){
  const env=setup(),store=createMemorySoloStore(),keys=[],original=store.set;
  store.set=(key,value)=>{keys.push(key);return original(key,value);};let at=1000,fail=false,thenable=false;
  const so={read:q=>q.get('test.sole.so')??{entries:{}},write:(q,state)=>{q.set('test.sole.so',state);if(fail)throw Object.assign(Error('so_write_failed'),{code:'so_write_failed'});if(thenable)return Promise.resolve(null);},proofs:{
    find:(q,id,{foodId})=>({npcId:env.catalog.byFood[foodId].seller??env.catalog.byFood[foodId].teacher,atMs:at,verified:true}),
    taste:(q,id,{foodId})=>({npcId:env.catalog.byFood[foodId].seller??env.catalog.byFood[foodId].teacher,atMs:at,verified:true}),teacherNear:()=>true}};
  const options={...env,store,so,rng:seededRandom(19),now:()=>at};
  return {...env,store,so,options,food:createSoloFood(options),keys,advance:ms=>at+=ms,fail:x=>fail=x,thenable:x=>thenable=x};
}
const request=stage=>({requestId:stage,stage,foodId:'banh_mi_que',evidenceId:'trusted-'+stage});
test('G4f actual solo adapter is synchronous and atomically persists receipts without a So snapshot or wallet',()=>{
  const f=fixture();for(const stage of ['find','taste']){const r=f.food.confirm(request(stage));assert.equal(r.ok,true);assert.equal(typeof r.then,'undefined');assert.deepEqual(r.emits,[]);}
  const lesson=f.food.startLesson({requestId:'start',foodId:'banh_mi_que'});assert.equal(lesson.ok,true);f.advance(lesson.task.durationS*1000);
  const result=f.food.finishLesson({requestId:'finish',lessonId:lesson.lessonId,events:solution(lesson.task)});assert.equal(result.ok,true);assert.equal(result.emits.length,1);
  assert.equal(canSellFood(f.catalog,f.so.read(f.store),'banh_mi_que'),true);assert.deepEqual([...new Set(f.keys)].sort(),['test.sole.so','v2.food.solo']);
  assert.doesNotMatch(JSON.stringify(f.store.get('v2.food.solo')),/"state"\s*:|"entries"\s*:|wallet|jobXp/);
  const reload=createSoloFood(f.options);assert.deepEqual(reload.confirm(request('find')).state,result.state);assert.deepEqual(reload.confirm(request('find')).emits,[]);
});
test('G4f solo throw and thenable roll back both So stamps and receipts, including a late receipt failure',async()=>{
  for(const mode of ['throw','thenable','proof','receipt']){
    const f=fixture();if(mode==='throw')f.fail(true);if(mode==='thenable')f.thenable(true);
    let food=f.food;
    if(mode==='proof')food=createSoloFood({...f.options,so:{...f.so,proofs:{...f.so.proofs,find:()=>Promise.resolve({verified:true})}}});
    if(mode==='receipt'){const set=f.store.set;f.store.set=(key,value)=>{if(key==='v2.food.solo')throw Object.assign(Error('receipt_write_failed'),{code:'receipt_write_failed'});return set(key,value);};}
    const result=food.confirm(request('find'));assert.equal(result.ok,false,mode);assert.equal(typeof result.then,'undefined');
    await Promise.resolve();assert.equal(f.store.get('v2.food.solo'),undefined,mode);assert.equal(f.store.get('test.sole.so'),undefined,mode);
  }
});
test('G4f solo missing synchronous proof/storage ports is unavailable without fabricated evidence or writes',()=>{
  const f=fixture();for(const so of [undefined,{}, {read:f.so.read,write:f.so.write},{...f.so,proofs:{...f.so.proofs,teacherNear:undefined}}]){
    const result=createSoloFood({...f.options,so});assert.equal(result.code,'unavailable');
  }
  assert.deepEqual(f.keys,[]);assert.equal(createSoloFood({...f.options,store:{}}).code,'invalid_solo_store');
});
test('G4f Q7 seen-only So import cannot unlock menu, sale or a lesson',()=>{
  const f=fixture(),food=f.catalog.byFood.banh_mi_que;
  f.store.set('test.sole.so',importSeen({entries:{}},[food.soId],1000));
  assert.equal(canSellFood(f.catalog,f.so.read(f.store),food.id),false);
  assert.equal(f.food.startLesson({requestId:'start',foodId:food.id}).code,'recipe_stage_required');assert.equal(f.store.get('v2.food.solo'),undefined);
});
test('G4f paid solo uses real G2 for all six plugins and equals imported host settle',()=>{
  const env=setup();for(const plugin of env.plugins){
    let at=Date.parse('2026-11-06T00:00:00Z');at=Math.ceil(at+realMsUntilGameHour(at,8));
    const store=createMemorySoloStore(),jobs=createSoloJobs4({...env,store,now:()=>at,rng:seededRandom(71)});
    const ctx={canPlay:true,age:'18+',accountCreatedAt:at-96*3600000},offer=jobs.offers('solo',ctx).find(o=>o.jobId===plugin.id);
    assert.equal(offer.available,true,JSON.stringify(offer));jobs.accept('solo',{taskId:offer.taskId,reqId:1},ctx);at+=offer.task.durationS*1000;
    const events=solution(offer.task),result=jobs.finish('solo',{taskId:offer.taskId,reqId:2,events},ctx),host=createJobHost(env);
    const evaluation=host.evaluate({jobId:plugin.id,task:offer.task,events,elapsedS:offer.task.durationS,afkMs:0});
    const expected=settle(env.tables,{evaluation,rank:offer.rank,jobId:plugin.id,modifiers:offer.modifiers,accountAgeMs:at-ctx.accountCreatedAt});
    assert.equal(result.valid,true,plugin.id+JSON.stringify(result));assert.equal(result.money,expected.money);assert.equal(result.jobXp,expected.jobXp);
    assert.equal(jobs.finish('solo',{taskId:offer.taskId,reqId:3,events},ctx).replay,true);assert.equal(store.get('v2.food.solo'),undefined);
  }
});
test('G4f solo proof and So read/write ports receive the exact same transaction as receipt writes',()=>{
  const f=fixture(),seen=[];
  const so={...f.so,read:q=>{seen.push(q);return f.so.read(q);},write:(q,s)=>{seen.push(q);return f.so.write(q,s);},proofs:{...f.so.proofs,find:(q,...args)=>{seen.push(q);return f.so.proofs.find(q,...args);}}};
  const food=createSoloFood({...f.options,so});assert.equal(food.confirm(request('find')).ok,true);
  assert.ok(seen.length>=3);assert.ok(seen.every(q=>q===f.store));assert.ok(f.store.get('v2.food.solo'));
});
