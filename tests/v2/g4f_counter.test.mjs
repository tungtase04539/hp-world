import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createFoodCounterAdapter} from '../../js/shared/v2/jobs/food/counter.js';
import {counterShiftPay,dailyCap} from '../../js/shared/v2/econ.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {importSeen} from '../../js/shared/v2/so.js';
import {setup,learned,solution} from './g4f_fixtures.test.mjs';

const env=setup(),{tables,catalog,plugins}=env,adapter=createFoodCounterAdapter(env);
const typeFor=id=>Object.entries(tables.jobs_food.shopJobs).find(([,jobs])=>jobs.includes(id))[0];
function orderFor(id='banh_mi_que'){
  const foodIds=[catalog.foods.find(f=>f.jobId===id).id],soState=learned(catalog,foodIds);
  const task=adapter.makeCounterTask({seed:'counter:held',shopType:typeFor(id),jobId:id,foodIds,customers:4});
  assert.equal(task.jobId,id,JSON.stringify(task));
  return {orderId:task.orders[0].id,foodId:task.orders[0].foodId,jobId:id,task,events:solution(task),elapsedS:task.durationS,afkMs:0,soState};
}
const throws=(call,code)=>assert.throws(call,e=>e.code===code);
test('G4f counter editable shopJobs menu contains only confirmed three-stamp canonical recipes',()=>{
  const all=learned(catalog,catalog.foods.map(f=>f.id));
  for(const [shopType,jobs]of Object.entries(tables.jobs_food.shopJobs))for(const jobId of plugins.map(p=>p.id)){
    const expected=jobs.includes(jobId)?catalog.foods.filter(f=>f.jobId===jobId).map(f=>f.id):[];
    assert.deepEqual(adapter.menuFor({shopType,jobId,soState:all}),expected);
    assert.deepEqual(adapter.menuFor({shopType,jobId,soState:{entries:{}}}),[]);
  }
  const food=catalog.byFood.banh_mi_que,seen=importSeen({entries:{}},[food.soId],1000);
  assert.deepEqual(adapter.menuFor({shopType:'banh_mi',jobId:food.jobId,soState:seen}),[]);
  assert.equal(adapter.makeCounterTask({seed:1,shopType:'ca_phe',jobId:'banh_mi_que',foodIds:[food.id],customers:4}).ok,false);
});
test('G4f counter all six real chu plugins share authored stations and host evaluation',()=>{
  const host=createJobHost({tables,plugins});
  for(const p of plugins){const o=orderFor(p.id),scored=adapter.evaluateShift(o),real=host.evaluate({jobId:p.id,...o});
    assert.equal(scored.valid,true,JSON.stringify(scored));assert.equal(scored.quality,real.quality);assert.equal(scored.verifiedMinutes,real.verifiedMinutes);
    assert.equal(o.task.mode,'counter');assert.equal(o.task.rank,'chu');assert.equal(o.task.role,null);
    for(const station of o.task.orders[0].stationIds)assert.ok(tables.jobs_food.jobs[p.id].stationIds.includes(station));
    assert.equal(adapter.serveCustomer(o),p.score(o.events,o.task).orders[0].quality);
  }
});
test('G4f counter 0/4/8/16/32/160 customer metadata cannot scale per-order quality or G0 counter pay',()=>{
  const o=orderFor(),values=[],pay=[],verified=adapter.evaluateShift(o);assert.equal(verified.valid,true);
  for(const customers of [0,4,8,16,32,160]){
    const task=adapter.makeCounterTask({seed:'count-neutral',shopType:'banh_mi',jobId:o.jobId,foodIds:[o.foodId],customers});
    const events=customers===0?[]:solution(task),score=adapter.evaluateShift({task,events,elapsedS:task.durationS,afkMs:0});
    if(customers===0)assert.equal(score.orders?.filter(x=>x.served).length??0,0);
    else values.push(adapter.serveCustomer({...o,task,events,orderId:task.orders[0].id,customers,realCustomer:customers%2===0,customerId:'metadata-only'}));
    pay.push(counterShiftPay(tables.economy,{customers,seconds:verified.verifiedMinutes*60,quality:verified.quality,modifiers:[],dailyCap:dailyCap(tables.economy,0)}));
  }
  assert.equal(new Set(values).size,1);assert.ok(pay.every(value=>value>0));assert.equal(new Set(pay).size,1);
});
test('G4f counter throws documented codes for unknown, unlearned, unserved and incomplete orders',()=>{
  const o=orderFor();throws(()=>adapter.serveCustomer({...o,orderId:'unknown'}),'unknown_order');
  throws(()=>adapter.serveCustomer({...o,foodId:'unknown'}),'unknown_order');
  throws(()=>adapter.serveCustomer({...o,soState:{entries:{}}}),'not_learned');
  const omitted=o.events.filter(e=>e.payload.orderId!==o.orderId);throws(()=>adapter.serveCustomer({...o,events:omitted}),'not_served');
  const p=plugins.find(p=>p.id==='phu_bep'),task=p.makeTask('partial','hoc_viec',{role:'phu_bep'});
  throws(()=>adapter.serveCustomer({...o,jobId:p.id,task,events:solution(task),orderId:task.orders[0].id,foodId:task.orders[0].foodId,soState:learned(catalog,task.foodIds)}),'invalid_log');
  const incomplete={...plugins.find(p=>p.id===o.jobId),score:(events,task)=>{const r=plugins.find(p=>p.id===o.jobId).score(events,task);return {...r,orders:r.orders.map(x=>({...x,completeRecipe:false}))};}};
  const a=createFoodCounterAdapter({...env,plugins:plugins.map(p=>p.id===o.jobId?incomplete:p)});throws(()=>a.serveCustomer(o),'not_served');
});
test('G4f counter rejects raw reordered/extra-key/future evidence before normalization',()=>{
  const o=orderFor();for(const mutate of [e=>e.reverse(),e=>{e[0].score=1;},e=>{e[0].payload.extra=1;},e=>{e.at(-1).atMs=o.task.durationS*1000+1;}]){
    const events=structuredClone(o.events);mutate(events);throws(()=>adapter.serveCustomer({...o,events}),'invalid_log');
  }
  assert.equal(adapter.evaluateShift({...o,elapsedS:o.events.at(-1).atMs/1000-.001}).valid,false);
});
test('G4f counter last replay cannot authorize changed task, current So, elapsed or AFK',()=>{
  const o=orderFor();assert.ok(adapter.serveCustomer(o)>0);
  throws(()=>adapter.serveCustomer({...o,soState:{entries:{}}}),'not_learned');
  for(const update of [{elapsedS:1},{elapsedS:o.elapsedS+tables.economy.afkMs/1000+1},{afkMs:tables.economy.afkMs},{task:{...o.task,durationS:o.task.durationS+1}},{task:{...o.task,foodIds:['ca_phe']}}])throws(()=>adapter.serveCustomer({...o,...update}),'invalid_log');
  assert.equal(adapter.serveCustomer(structuredClone(o)),adapter.serveCustomer(o));
});
test('G4f counter mixed tea orders keep their own grades under changing customer metadata',()=>{
  const o=orderFor('tra_da'),reply=o.events.find(e=>e.kind==='reply'),plan=o.task.params.plan.find(p=>p.cueId===reply.payload.cueId);
  reply.payload.value=plan.replies.find(r=>r.fit==='mismatch').id;
  const scored=plugins.find(p=>p.id===o.jobId).score(o.events,o.task);assert.equal(scored.valid,true);assert.ok(new Set(scored.orders.map(x=>x.quality)).size>1);
  for(const row of scored.orders)assert.equal(adapter.serveCustomer({...o,orderId:row.orderId,foodId:row.foodId,customerId:row.orderId}),row.quality);
});
test('G4f counter exact event bytes defeat a forced G2 diagnostic-hash collision',()=>{
  const code=`import {registerHooks} from 'node:module';
  registerHooks({load(url,ctx,next){if(url.endsWith('/jobs/score_util.js'))return {format:'module',shortCircuit:true,source:"export * from './score_util.js?original'; export const eventsHash=Object.freeze(()=> 'forced');"};return next(url,ctx);}});
  const {setup,solution,learned}=await import('./tests/v2/g4f_fixtures.test.mjs');
  const {createFoodCounterAdapter}=await import('./js/shared/v2/jobs/food/counter.js');
  const e=setup(),a=createFoodCounterAdapter(e),task=a.makeCounterTask({seed:'collision',shopType:'tra_da',jobId:'tra_da',foodIds:['tra_da'],customers:4});
  const events=solution(task),order={jobId:'tra_da',orderId:task.orders[0].id,foodId:'tra_da',task,events,elapsedS:task.durationS,afkMs:0,soState:learned(e.catalog,['tra_da'])};
  const original=a.serveCustomer(order),reply=events.find(x=>x.kind==='reply'&&x.payload.orderId===order.orderId),plan=task.params.plan.find(x=>x.cueId===reply.payload.cueId);
  reply.payload.value=plan.replies.find(x=>x.fit==='mismatch').id;
  if(!(a.serveCustomer(order)<original))throw Error('collision reused a different log');console.log('PASS forced collision');`;
  const r=spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('../../',import.meta.url),encoding:'utf8'});assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/PASS forced collision/);
});
