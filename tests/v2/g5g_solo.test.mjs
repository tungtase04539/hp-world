import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoloTransportJobs4,createSoloTransportPolicies} from '../../js/v2/solo/transport.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {GAME_DAY_S,V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {fixture,tables,fleetTables,recording} from './helpers/g5g_fixture.mjs';
const start=Math.ceil(V2_CLOCK_EPOCH_MS+GAME_DAY_S*1000/3);
function setup(weatherOf, onWeatherFallback) {
  let at=start; const f=fixture(),store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now:()=>at});
  wallet.credit('fixture',100000,'fixture');
  const api=createSoloTransportJobs4({store,wallet,tables,fleetTables,transportTable:f.table,...f.ports,now:()=>at,rng:()=>42/2**32,weatherOf,onWeatherFallback});
  const ctx={...f.ctx,canPlay:true,age:'18+',accountCreatedAt:start-96*3600000,playedMinutesToday:0};
  return {api,store,wallet,ctx,at:n=>{at=n;},now:()=>at,offer:id=>api.offers('solo',ctx).find(o=>o.jobId===id)};
}
for(const [name,sampler,reason] of [
  ['unbound',undefined,'unbound'],['throws',()=>{throw Error('offline');},'error'],
  ['invalid',()=>({rain:true}),'invalid'],['thenable',()=>Promise.reject(Error('async')),'error'],
]) test(`G5gcFU A5 solo ${name}: dry available offer and explicit fallback`,()=>{
  const reasons=[],f=setup(sampler,r=>reasons.push(r)),o=f.offer('taxi');
  assert.equal(o.available,true,JSON.stringify(o));assert.equal(o.task.weather.rain,false);assert.ok(reasons.includes(reason));
  const input={account:'solo',jobId:'taxi',rank:'hoc_viec',at:start,ctx:f.ctx};
  const output=f.api.policies.taxi.offerContext(f.store,input);
  assert.deepEqual(output.weather,jobWeather(null));assert.ok(Buffer.byteLength(JSON.stringify(output))<=8192);
});
test('G5gcFU A5(ii) solo ONE W binds authority ctx and sampler; REAL task and modifiers are rainy',()=>{
  const W=jobWeather({kind:'showers'}),f=setup(()=>W);f.ctx.weather=W;
  for(const id of ['xe_om','giao_hang','taxi','xe_tai']) {
    const o=f.offer(id);assert.equal(o.available,true,JSON.stringify(o));assert.equal(o.task.weather.rain,true);
    assert.ok(o.modifiers.includes(tables.jobs.rows.find(r=>r.id===id).weatherModifiers.rain));
  }
});
test('G5gcFU G2 solo rental debit/accept/replay and exact lease boundary persist through G20',()=>{
  const f=setup(),initial=f.wallet.balance(),o=f.offer('taxi');
  assert.throws(()=>createSoloJobs4({store:f.store,tables,plugins:f.api.plugins,now:f.now,rng:()=>.5}),/jobs4_policy_missing/);
  const a=f.api.accept('solo',{taskId:o.taskId,reqId:1},f.ctx);
  assert.deepEqual(f.api.accept('solo',{taskId:o.taskId,reqId:1},f.ctx),a);
  assert.equal(f.wallet.balance(),initial-30000);assert.equal(f.store.get('v2.transport.lease.solo').taskId,o.taskId);
  for(const [elapsed,charge] of [[20*60000,0],[60*60000,30000]]) {
    f.at(start+elapsed);const next=f.offer('taxi');f.api.accept('solo',{taskId:next.taskId,reqId:2},f.ctx);
    assert.equal(f.wallet.balance(),initial-30000-charge);
  }
});
test('G5gcFU G2 solo short wallet and failure after debit rollback wallet, lease and task together',()=>{
  const f=setup(),o=f.offer('taxi');f.wallet.debit('empty',f.wallet.balance()-1000,'fixture');
  assert.throws(()=>f.api.accept('solo',{taskId:o.taskId,reqId:1},f.ctx),{message:'insufficient_funds',status:409});
  assert.equal(f.wallet.balance(),1000);assert.equal(f.store.get('v2.transport.lease.solo'),undefined);
  assert.equal(f.api.state('solo',f.ctx).tasks.find(t=>t.taskId===o.taskId).status,'offered');
  f.wallet.credit('restore',100000,'fixture');const before=f.wallet.balance();
  const policies={...f.api.policies,taxi:{...f.api.policies.taxi,accept(q,input){f.api.policies.taxi.accept(q,input);throw Error('rollback');}}};
  const jobs=createSoloJobs4({store:f.store,tables,plugins:f.api.plugins,policies,now:f.now,rng:()=>.5});
  assert.throws(()=>jobs.accept('solo',{taskId:o.taskId,reqId:2},f.ctx),/rollback/);
  assert.equal(f.wallet.balance(),before);assert.equal(f.store.get('v2.transport.lease.solo'),undefined);
});
for(const id of ['xe_om','giao_hang','taxi','xe_tai']) test(`G5gcFU G1 solo ${id} completes through REAL G2, stores XP and replays once`,()=>{
  const f=setup(),o=f.offer(id);assert.equal(o.available,true,JSON.stringify(o));
  f.api.accept('solo',{taskId:o.taskId,reqId:1},f.ctx);const events=recording(o.task);
  f.at(start+Math.ceil(events.at(-1).atMs)+1);f.ctx.position=events.findLast(e=>e.kind==='tel').payload;
  const body={taskId:o.taskId,reqId:2,events},r=f.api.finish('solo',body,f.ctx);
  assert.equal(r.valid,true,JSON.stringify(r));assert.ok(r.money>0);assert.ok(r.jobXp>0);
  assert.equal(f.api.finish('solo',body,f.ctx).replay,true);assert.equal(f.store.get('v2.jobs4.pendingWallet'),r.money);
});

test('G5gcFU G2 solo xe om apprentice remains free; real G9 backend owns fuel and repair receipts',()=>{
  let at=start;const f=fixture(),store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now:()=>at});
  wallet.credit('fixture',1500000,'fixture');
  const api=createSoloTransportJobs4({store,wallet,tables,fleetTables,transportTable:f.table,...f.ports,now:()=>at,rng:()=>.5,transportLevel:()=>10});
  const ctx={...f.ctx,canPlay:true,age:'18+',accountCreatedAt:start-96*3600000};
  const o=api.offers('solo',ctx).find(o=>o.jobId==='xe_om'),before=wallet.balance();api.accept('solo',{taskId:o.taskId,reqId:1},ctx);
  assert.equal(wallet.balance(),before);assert.equal(wallet.history().filter(r=>r.kind==='job4_rental').length,0);
  assert.equal(api.fleet.transact({action:'licence',requestId:'g5g_licence'}).ok,true);
  assert.equal(api.fleet.transact({action:'buy',kind:'motorbike',requestId:'g5g_buy_1'}).ok,true);
  const v=api.fleet.state().vehicles[0];at+=60000;
  const used=api.fleet.transact({action:'report_use',requestId:'g5g_use_1',vehicleId:v.id,km:.5,bumps:1});
  assert.equal(used.ok,true);assert.equal(used.use.km,.5);assert.equal(used.state.vehicles[0].fuel,v.fuel-.5);
  const body={action:'fuel',requestId:'g5g_fuel',vehicleId:v.id,km:.25},fuel=api.fleet.transact(body);
  assert.equal(fuel.ok,true);assert.equal(fuel.fuel.amount,250);assert.deepEqual(api.fleet.transact(body),fuel);
  const repaired=api.fleet.transact({action:'repair',requestId:'g5g_repair',vehicleId:v.id});
  assert.equal(repaired.ok,true);assert.equal(repaired.repair.free,false);assert.ok(repaired.repair.amount>0);
});
test('G5gcFU createSoloTransportPolicies is pure and composes into ONE host createSoloJobs4 (I1f path)',()=>{
  let at=start; const f=fixture(),store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now:()=>at});
  wallet.credit('fixture',100000,'fixture');
  const before=JSON.stringify(store.get('fleet.state')??null);
  const policies=createSoloTransportPolicies({wallet,tables,fleetTables,transportTable:f.table,plugins:f.plugins,weatherOf:()=>jobWeather({kind:'showers'})});
  assert.equal(JSON.stringify(store.get('fleet.state')??null),before);assert.ok(Object.isFrozen(policies));
  assert.deepEqual(Object.keys(policies).sort(),['giao_hang','taxi','xe_om','xe_tai']);
  const jobs=createSoloJobs4({store,tables,plugins:f.plugins,policies,now:()=>at,rng:()=>42/2**32});
  const ctx={...f.ctx,canPlay:true,age:'18+',accountCreatedAt:start-96*3600000,playedMinutesToday:0};
  const o=jobs.offers('solo',ctx).find(x=>x.jobId==='taxi');assert.equal(o.available,true,JSON.stringify(o));assert.equal(o.task.weather.rain,true);
  const initial=wallet.balance();jobs.accept('solo',{taskId:o.taskId,reqId:1},ctx);assert.equal(wallet.balance(),initial-30000);
});
test('G5gcFU solo offer fails closed (unavailable) when the host ctx carries no initialObservation',()=>{
  const f=setup(),ctx={...f.ctx};delete ctx.initialObservation;
  const o=f.api.offers('solo',ctx).find(x=>x.jobId==='taxi');
  assert.equal(o.available,false,JSON.stringify(o));assert.match(JSON.stringify(o),/initial_observation_required/);
});
