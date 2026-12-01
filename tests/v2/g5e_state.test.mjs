import test from 'node:test';
import assert from 'node:assert/strict';
import {createVehicleState} from '../../js/v2/vehicle_state.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet,applyInternal} from '../../js/v2/solo/wallet.js';
import {loadFleetTables} from '../../server/src/game/fleet.js';
const tables=loadFleetTables(), START=Date.UTC(2026,10,6), defaults={weakAccelMultiplier:.7,pushSpeedMs:1.2};
function fixture(backendPort) {
 let at=START,seq=0;
 const store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now:()=>at});
 applyInternal(wallet,{kind:'solo_merge',key:'seed',balance:50000000,pendingCredit:0,inputs:{}});
 const solo=createSoloFleet({store,wallet,tables,now:()=>at,transportLevel:()=>10});
 const act=(action,extra={})=>solo.transact({action,requestId:`fixture_${++seq}`,...extra});
 assert.equal(act('licence').ok,true); assert.equal(act('buy',{kind:'motorbike'}).ok,true);assert.equal(act('buy',{kind:'car'}).ok,true);
 const calls=[], backend=body=>{calls.push(structuredClone(body));return backendPort?backendPort(body,solo):solo.transact(body);};
 const api=createVehicleState({backend,clock:{now:()=>at},tables,defaults,kindRows:tables.fleet.rows,state:solo.state(),requestId:()=>`overlay_${++seq}`});
 const v={id:'vehicle.1',type:'motorbike',accel:3.2,speed:11.11};
 api.select(v);
 return {api,v,act,solo,calls,wallet,store,setAt:n=>at=n,advance:n=>at+=n};
}
test('G5e real solo base-red witness: retry same ID retains use, reconciles accepted clamp, refill delegates once',async()=>{
 let first=true;
 const f=fixture((body,solo)=>{
  if(body.action==='report_use'&&first){first=false;const receipt=solo.transact(body);assert.equal(receipt.ok,true);throw Error('disconnected_after_commit');}
  return solo.transact(body);
 });
 f.api.update({distanceM:20000,dtS:59,driving:true});
 assert.equal(f.calls.length,0);
 const failed=await f.api.flush();assert.equal(failed.ok,false);assert.equal(f.api.snapshot().pending.km,20);
 f.api.update({distanceM:500,dtS:1,driving:true});
 const result=await f.api.flush();assert.equal(result.ok,true);
 assert.equal(f.calls[0].requestId,f.calls[1].requestId);assert.deepEqual(f.calls[0],f.calls[1]);
 assert.ok(result.use.km<20);assert.equal(f.api.snapshot().pending.km,.5);
 assert.equal(f.api.snapshot().vehicle.fuel,result.state.vehicles[0].fuel-.5);
 f.advance(60000);await f.api.flush();
 const before=f.calls.filter(x=>x.action==='fuel').length;
 const tank=f.api.fuelTank;assert.deepEqual(Object.keys(tank).sort(),['missingKm','refill','vehicleClass']);
 const missing=tank.missingKm();assert.ok(missing>0);assert.equal(tank.vehicleClass(),'motorbike');
 const refill=await tank.refill(.25);assert.equal(refill.ok,true);
 assert.equal(f.calls.filter(x=>x.action==='fuel').length,before+1);
 assert.equal(f.api.snapshot().authoritative.fuel,refill.state.vehicles[0].fuel);
 assert.equal(tank.missingKm(),missing-.25);
 assert.ok(f.wallet.balance()>=0);
});
test('G5e cadence ignores idle, flushes at 60 driving seconds and dismount; hook and effect restoration',async()=>{
 const f=fixture();let old=0;f.api.dismount();f.v.v2onBump=function(){old++;assert.equal(this,f.v);};f.api.select(f.v);
 f.api.update({distanceM:0,dtS:120,driving:false});assert.equal(f.calls.length,0);
 f.api.update({distanceM:100,dtS:59,driving:true});assert.equal(f.calls.length,0);
 f.v.v2onBump(tables.running.bumpMinSpeedMs);f.v.v2onBump(tables.running.bumpMinSpeedMs+.01);assert.equal(old,2);
 f.advance(60000);await f.api.update({distanceM:1,dtS:1,driving:true});
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].km,.101);assert.equal(f.calls[0].bumps,1);
 f.api.update({distanceM:1,dtS:1,driving:true});f.advance(1000);await f.api.dismount();assert.equal(f.calls.length,2);
 assert.equal(f.v.accel,3.2);assert.equal(f.v.speed,11.11);f.v.v2onBump(5);assert.equal(old,3);
 f.api.select(f.v);const wrapped=f.v.v2onBump;let other=0;
 const consumer=function(...args){other++;wrapped.apply(this,args);};f.v.v2onBump=consumer;
 await f.api.dismount();assert.equal(f.v.v2onBump,consumer);
 f.api.select(f.v);f.v.v2onBump(5);
 assert.equal(other,1);assert.equal(old,4);assert.equal(f.api.snapshot().pending.bumps,1,'remount must not reactivate a stale wrapped G5e hook');
 await f.api.dismount();assert.equal(f.v.v2onBump,consumer);
 for(const condition of [9,10,29,30]){
  const state=structuredClone(f.solo.state());state.revision+=100+condition;state.vehicles[0].condition=condition;
  f.api.reconcile(state);f.api.select(f.v);
  for(let i=0;i<5;i++)f.api.update({dtS:0,distanceM:0});
  assert.equal(f.v.accel,3.2*(condition<30?.7:1));assert.equal(f.v.speed,condition<10?1.2:11.11);
  await f.api.dismount();assert.equal(f.v.accel,3.2);assert.equal(f.v.speed,11.11);
 }
 const state=structuredClone(f.solo.state());state.revision=999;state.vehicles[0].fuel=0;f.api.reconcile(state);f.api.select(f.v);
 assert.equal(f.v.speed,1.2);f.api.dispose();assert.equal(f.v.speed,11.11);assert.equal(f.v.accel,3.2);
});
test('G5e switch and out-of-order selection ACK never alter the new vehicle; one in-flight and unreported deltas survive',async()=>{
 let release;
 const f=fixture((body,solo)=>body.action==='report_use'?new Promise(resolve=>{release=()=>resolve(solo.transact(body));}):solo.transact(body));
 f.api.update({distanceM:1000,dtS:1,driving:true});const p=f.api.flush();await Promise.resolve();
 for(let i=0;i<5;i++)f.api.flush();assert.equal(f.calls.length,1);
 const b={id:'vehicle.2',type:'car',accel:2.6,speed:13.89};f.api.select(b);f.api.update({distanceM:200,dtS:1,driving:true});
 assert.equal(f.v.accel,3.2);release();await p;
 assert.equal(f.api.snapshot().vehicle.id,'vehicle.2');assert.equal(f.api.snapshot().pending.km,.2);assert.equal(b.speed,13.89);
 assert.equal(f.api.snapshot('vehicle.1').pending.km,0);
 f.api.dispose();
});
test('G5e G15 consumer: invalid/short-wallet/full-tank results never credit locally; rentals never report',async()=>{
 const f=fixture();const consumer={registerFuelTank(p){this.p=p;}};consumer.registerFuelTank(f.api.fuelTank);
 for(const km of [0,-1,NaN,Infinity,1001,'1'])assert.equal((await consumer.p.refill(km)).ok,false);
 assert.equal(f.calls.length,0);
 assert.equal((await consumer.p.refill(1)).ok,true);assert.equal(f.api.snapshot().vehicle.fuel,120);
 f.api.update({distanceM:1000,dtS:1,driving:true});await f.api.flush();
 const walletState=f.store.get('v2.wallet');walletState.balance=0;walletState.pendingCredit=0;f.store.set('v2.wallet',walletState);const before=f.api.snapshot().vehicle.fuel;
 const fail=await consumer.p.refill(1);assert.equal(fail.code,'insufficient_funds');assert.equal(f.api.snapshot().vehicle.fuel,before);
 await f.api.dismount();f.api.select({id:'rental',type:'container_tractor',jobProvided:true,accel:.9,speed:13.89});
 const n=f.calls.length;f.api.update({distanceM:1000,dtS:60,driving:true});await f.api.dismount();assert.equal(f.calls.length,n);
});
test('G5e fake clock observations, loaded base values, invalid input and latest snapshot survive delayed use ACK',async()=>{
 let release;
 const f=fixture((body,solo)=>new Promise(resolve=>{release=()=>resolve(solo.transact(body));}));
 await f.api.dismount();
 const loaded={id:'vehicle.1',type:'motorbike',accel:3.2*.8,speed:11.11*.8};f.api.select(loaded);
 f.api.update({position:{x:0,z:0},driving:true});f.advance(59000);f.api.update({position:{x:590,z:0},driving:true});assert.equal(f.calls.length,0);
 const pendingBefore=f.api.snapshot().pending;
 for(const observation of [{distanceM:NaN},{distanceM:-1},{dtS:Infinity},{dtS:-1},{position:{x:NaN,z:0}},{driving:'yes'}])assert.equal(f.api.update(observation).ok,false);
 assert.deepEqual(f.api.snapshot().pending,pendingBefore);
 f.advance(1000);const pending=f.api.update({position:{x:600,z:0},driving:true});await Promise.resolve();assert.equal(f.calls.length,1);assert.equal(f.calls[0].km,.6);
 f.api.update({distanceM:200,dtS:1,driving:true});
 release();await pending;
 assert.equal(f.api.snapshot().pending.km,.2);assert.equal(f.api.snapshot().authoritative.odometerM,600);
 assert.equal(loaded.accel,3.2*.8);assert.equal(loaded.speed,11.11*.8);
 const current=f.solo.state(),newer=structuredClone(current);newer.revision+=5;newer.vehicles[0].condition=9;newer.vehicles[0].fuel=0;
 f.api.reconcile(newer);assert.equal(loaded.speed,1.2);f.api.reconcile(current);assert.equal(loaded.speed,1.2,'stale state ignored');
 const laterHook=()=>{};loaded.v2onBump=laterHook;f.api.dispose();assert.equal(loaded.v2onBump,laterHook);assert.equal(loaded.speed,11.11*.8);
 assert.equal(f.api.update({distanceM:1}).code,'disposed');assert.equal((await f.api.fuelTank.refill(1)).code,'disposed');
});
test('G5e mutation gate shares in-flight fuel retry, rejects changed intent, and keeps new usage pending',async()=>{
 let first=true,release;const calls=[];
 const f=fixture();f.api.update({distanceM:1000,dtS:1,driving:true});await f.api.flush();f.api.dispose();
 const api=createVehicleState({tables,clock:{now:()=>START+60000},state:f.solo.state(),requestId:(()=>{let n=0;return()=>`fuel_retry_${++n}`;})(),backend:{
  transact:b=>f.solo.transact(b),refill:body=>{calls.push({...body});return new Promise(resolve=>{release=()=>{const result=f.solo.transact(body);if(first){first=false;resolve({ok:false,code:'network_error',status:503});}else resolve(result);};});}
 }});
 api.select(f.v);const before=api.snapshot().vehicle.fuel;
 const p=api.fuelTank.refill(.25);await Promise.resolve();const p2=api.fuelTank.refill(.25);assert.equal(calls.length,1);
 api.update({distanceM:100,dtS:1,driving:true});assert.equal((await api.fuelTank.refill(.5)).code,'pending_action');
 release();assert.equal((await p).ok,false);assert.equal((await p2).ok,false);assert.equal(api.snapshot().authoritative.fuel,before);
 const retry=api.fuelTank.refill(.25);await Promise.resolve();release();const ack=await retry;assert.equal(ack.ok,true);assert.deepEqual(calls[0],calls[1]);
 assert.equal(api.snapshot().pending.km,.1);assert.equal(api.snapshot().vehicle.fuel,ack.state.vehicles[0].fuel-.1);api.dispose();
});
