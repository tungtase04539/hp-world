import test from 'node:test';
import assert from 'node:assert/strict';
import * as clock from '../../js/shared/v2/clock.js';
import {createWeatherSchedule,weatherScheduleOptions} from '../../js/weather.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {streetEventsAt} from '../../js/shared/v2/world/street.js';
import {zoneOf} from '../../js/shared/v2/world/objects.js';
import {fixture} from './helpers/g5g_fixture.mjs';
import {integrated} from './i1f_engine.test.mjs';

test('I1f a single operation W supplies actual G5 rain task and real G2 wage modifier',async t=>{
  const g5=fixture();let samples=0;
  const f=await integrated({weatherOf:()=>{samples++;return {kind:samples===1?'showers':'clear'};},
    transportPorts:{...g5.ports,observe:()=>g5.ctx.initialObservation},
    tables:{...g5.ports, jobs_transport:g5.table},
    loadJson:async path=>path==='content/v2/jobs_transport.json'?g5.table:JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../../'+path,import.meta.url),'utf8'))});
  t.after(f.close);
  const response=await f.client.transport.offers();assert.equal(samples,1);
  for(const id of ['xe_om','giao_hang','taxi','xe_tai']){
    const offer=response.jobs.find(r=>r.jobId===id);assert.equal(offer.available,true,JSON.stringify(offer));
    assert.equal(offer.task.weather.rain,true);
    assert.ok(offer.modifiers.includes(f.client.tables.jobs.rows.find(r=>r.id===id).weatherModifiers.rain));
  }
  assert.equal(f.client.context().weather.kind,'clear');assert.equal(samples,2);
});

test('I1f solo trusted schedule follows actual display options across modes and ignores debug visual state',async t=>{
  const f=await integrated();t.after(f.close);
  f.game.weather={current:{state:'thunderstorm',wind:1},force:()=>{throw Error('visual touched');}};
  for(const mode of ['pho','vietnam','fast']){
    f.game.dayNight.mode=mode;
    const schedule=createWeatherSchedule(weatherScheduleOptions(false,mode,undefined,clock));
    for(const at of [f.now(),f.now()+60000,f.now()+86400000]){
      f.setAt(at);assert.deepEqual(f.client.context().weather,jobWeather({kind:schedule.sample(at).state}));
    }
  }
  const ctx=f.client.context(),zone=zoneOf(f.client.tables,ctx.position.x,ctx.position.z);
  assert.deepEqual(ctx.streetEvents,streetEventsAt(f.client.tables,zone,f.now()));
  assert.equal('wind' in ctx.weather,false);
});

test('I1f synchronous composed policies reject thenables and rollback every generated offer',async t=>{
  const f=await integrated({policies:{boc_xep:{offerContext:()=>Promise.resolve({})}}});t.after(f.close);
  await assert.rejects(f.client.transport.offers(),/policy_async/);
  assert.equal(f.solo.store.get('v2.jobs4.account.solo'),undefined);
});

test('I1f producer offer keys win and work-slot guard refuses before taxi rental',async t=>{
  const g5=fixture();let guarded=0;
  const f=await integrated({weatherOf:()=>({kind:'showers'}),transportPorts:{...g5.ports,observe:()=>g5.ctx.initialObservation},
    loadJson:async path=>path==='content/v2/jobs_transport.json'?g5.table:JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../../'+path,import.meta.url),'utf8')),
    policies:{taxi:{offerContext:()=>({weather:jobWeather({kind:'clear'})})}},
    workSlotPolicy:{accept(){guarded++;throw Object.assign(Error('talent_work_active'),{status:409});}}});t.after(f.close);
  f.game.pState.mounted={type:'car'};
  const taxi=(await f.client.transport.offers()).jobs.find(r=>r.jobId==='taxi');
  assert.equal(taxi.available,true,JSON.stringify(taxi));assert.equal(taxi.task.weather.rain,true);
  const before=f.solo.wallet.balance();
  await assert.rejects(f.client.transport.accept({taskId:taxi.taskId,reqId:1}),/talent_work_active/);
  assert.equal(guarded,1);assert.equal(f.solo.wallet.balance(),before);
  assert.equal(f.solo.store.get('v2.transport.lease.solo'),undefined);
  assert.equal(f.solo.store.get('v2.jobs4.account.solo').tasks.find(r=>r.taskId===taxi.taskId).status,'offered');
});

test('I1f real G5 taxi lease refuses short funds, rolls back and charges once on accept replay',async t=>{
  const g5=fixture();
  const f=await integrated({weatherOf:()=>({kind:'clear'}),transportPorts:{...g5.ports,observe:()=>g5.ctx.initialObservation},
    loadJson:async path=>path==='content/v2/jobs_transport.json'?g5.table:JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../../'+path,import.meta.url),'utf8'))});t.after(f.close);
  const cost=f.client.tables.fleet.taxiApprenticeRental,balance=f.solo.wallet.balance();assert.ok(cost>0);
  if(balance)assert.equal(f.solo.wallet.debit('fixture:remove',balance,'fixture').ok,true);
  const taxi=(await f.client.transport.offers()).jobs.find(r=>r.jobId==='taxi');assert.equal(taxi.available,true,JSON.stringify(taxi));
  const request={taskId:taxi.taskId,reqId:4};
  await assert.rejects(f.client.transport.accept(request));
  assert.equal(f.solo.wallet.balance(),0);assert.equal(f.solo.store.get('v2.transport.lease.solo'),undefined);
  assert.equal(f.solo.store.get('v2.jobs4.account.solo').tasks.find(r=>r.taskId===taxi.taskId).status,'offered');
  assert.equal(f.solo.wallet.credit('fixture:lease',cost,'fixture').ok,true);
  const accepted=await f.client.transport.accept(request);assert.equal(accepted.accepted,true);assert.equal(f.solo.wallet.balance(),0);
  const lease=f.solo.store.get('v2.transport.lease.solo');assert.equal(lease.taskId,taxi.taskId);
  const retry=await f.client.transport.accept(request);assert.deepEqual(retry,accepted);assert.equal(f.solo.wallet.balance(),0);
  assert.equal(f.solo.wallet.history(1000000).filter(r=>r.kind==='job4_rental').length,1);
});
