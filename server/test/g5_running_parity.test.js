import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createFleet,loadFleetTables} from '../src/game/fleet.js';
import {register as registerV2} from '../src/game/v2/registry.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet,applyInternal} from '../../js/v2/solo/wallet.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {applyUse,fuelCostPerKm,repairCost} from '../../js/shared/v2/jobs/transport/running.js';
import {createVehicleState} from '../../js/v2/vehicle_state.js';
const tables=loadFleetTables(),START=Date.UTC(2026,10,5,17),DAY=86400000;
test('G5e E1 real migrated online/solo grid: accepted G9 use prediction, partial/fill, paid/free, replay/conflict and ownership',async()=>{
 const db=await createDb({driver:'pglite',pgliteDir:'memory'}),stops=[];
 let at=START,seq=0,steps=0;
 try{
  const migration=await migrate(db);assert.ok(migration.current>=240);
  await registerV2({provide(){},onStop(fn){stops.push(fn);}},{enabled:true,send(){}});
  const account=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)",[account]);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'fixture_g5e','fixture',50000000,50000000,1)",[account]);
  const store=createLocalSoloStore({storage:null}),wallet=createSoloWallet({store,tables,now:()=>at});
  applyInternal(wallet,{kind:'solo_merge',key:'seed',balance:50000000,pendingCredit:0,inputs:{}});
  const online=createFleet({db,tables,now:()=>at,bus:{emit(){}}}),solo=createSoloFleet({store,wallet,tables,now:()=>at,transportLevel:()=>10});
  const req=(action,extra={})=>({action,requestId:`g5e_pair_${++seq}`,...extra});
  const state=()=>online.state(account);
  async function step(body,error){
   const before=await state();let a;
   try{a=await online.transact(account,body);}catch(e){a={ok:false,code:e.message,status:e.status};}
   const b=solo.transact(body);assert.deepEqual(a,b,JSON.stringify(body));
   if(error){assert.equal(a.code,error);assert.deepEqual(await state(),before);}else assert.equal(a.ok,true,JSON.stringify(a));
   const s=await state();assert.deepEqual(s,solo.state());assert.equal(s.balance,wallet.balance());assert.ok(s.balance>=0);
   for(const v of s.vehicles)assert.ok(v.fuel>=0&&v.condition>=0);
   steps++;return a;
  }
  await step(req('licence'));
  for(const kind of Object.keys(tables.running.tankKm))await step(req('buy',{kind}));
  for(const [i,kind] of Object.keys(tables.running.tankKm).entries()){
   const vehicleId=`vehicle.${i+1}`;
   for(const [km,bumps,ms] of [[0,0,0],[.001,0,1],[.5,1,60000],[1,0,60000],[1000,1000,0],[2,2,3600000]]){
    at+=ms;const before=await state(),v=before.vehicles[i],balance=before.balance;
    const body=req('report_use',{vehicleId,km,bumps}),a=await step(body);
    const predicted=applyUse(v,{km:a.use.km,bumps:a.use.bumps},{id:kind},{tables});
    for(const key of ['fuel','condition','wearCarry','odometerM'])assert.equal(predicted[key],a.state.vehicles[i][key],`${kind}:${key}`);
    assert.equal(a.amount,0);assert.equal(a.state.balance,balance);
    const replay=await step(body);assert.deepEqual(replay,a);
    await step({...body,bumps:bumps===1000?999:bumps+1},'idempotency_conflict');
   }
   const v=(await state()).vehicles[i];assert.ok(v.fuel<tables.running.tankKm[kind]);
   const partial=await step(req('fuel',{vehicleId,km:.25}));assert.equal(partial.fuel.amount,Math.ceil(.25*fuelCostPerKm(kind,tables)));
   await step(req('fuel',{vehicleId}));await step(req('fuel',{vehicleId}),'tank_full');
   at+=DAY;
   await step(req('report_use',{vehicleId,km:0,bumps:50}));
   const free=await step(req('repair',{vehicleId}));assert.equal(free.repair.free,true);
   await step(req('report_use',{vehicleId,km:0,bumps:1}));
   const damaged=(await state()).vehicles[i];const paid=await step(req('repair',{vehicleId}));assert.equal(paid.repair.free,false);
   assert.equal(paid.repair.amount,repairCost(damaged,{id:kind},{tables,at,fleetState:{freeRepairDay:new Date(at+7*3600000).toISOString().slice(0,10)}}));
  }
  await step(req('report_use',{vehicleId:'vehicle.999',km:1,bumps:0}),'vehicle_not_owned');
  for(const extra of [{km:-1,bumps:0},{km:1001,bumps:0},{km:1,bumps:1.1},{km:NaN,bumps:0}])await step(req('report_use',{vehicleId:'vehicle.1',...extra}),'bad_request');
  await step(req('assign',{vehicleId:'vehicle.1',slot:1}));await step(req('driver_hire',{vehicleId:'vehicle.1'}));
  await step(req('report_use',{vehicleId:'vehicle.1',km:1,bumps:0}),'driver_active');await step(req('driver_release',{vehicleId:'vehicle.1'}));
  at+=60000;await step(req('report_use',{vehicleId:'vehicle.1',km:1,bumps:0}));
  let lostFuelAck=true;const fuelCalls=[];
  const refiller=createVehicleState({tables,clock:{now:()=>at},state:await state(),requestId:()=>`real_fuel_${++seq}`,
   backend:{transact:body=>step(body),refill:async body=>{
    fuelCalls.push({...body});assert.equal(body.action,'fuel');const receipt=await step(body);
    if(lostFuelAck){lostFuelAck=false;throw Error('lost_fuel_ack');}return receipt;
   }}});
  refiller.select({id:'vehicle.1',type:'motorbike',accel:3.2,speed:11.11});
  const beforeFuel=refiller.snapshot().vehicle.fuel;
  assert.equal((await refiller.fuelTank.refill(.25)).ok,false);
  assert.equal(refiller.snapshot().vehicle.fuel,beforeFuel,'ambiguous fuel ACK never credits locally');
  const fuelAck=await refiller.fuelTank.refill(.25);assert.equal(fuelAck.ok,true);assert.deepEqual(fuelCalls[0],fuelCalls[1]);
  assert.equal(refiller.snapshot().vehicle.fuel,fuelAck.state.vehicles[0].fuel);
  const callsBefore=fuelCalls.length;assert.equal((await refiller.fuelTank.refill(.1)).ok,true);assert.equal(fuelCalls.length,callsBefore+1);
  refiller.dispose();
  const balance=(await state()).balance;
  const soloWalletState=store.get('v2.wallet');soloWalletState.balance=0;soloWalletState.pendingCredit=0;store.set('v2.wallet',soloWalletState);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) SELECT $1,'drain_g5e','fixture',-$2::bigint,0,COALESCE(max(balance_version),0)+1 FROM wallet_ledger WHERE account_id=$1",[account,balance]);
  await step(req('fuel',{vehicleId:'vehicle.1',km:1}),'insufficient_funds');
  // Real authority ACK delivered after a transport failure: G5e keeps the batch,
  // retries its receipt, drops the clamped excess and preserves the newer delta.
  let once=true;const calls=[];
  const overlay=createVehicleState({tables,defaults:{weakAccelMultiplier:.7,pushSpeedMs:1.2},clock:{now:()=>at},state:await state(),requestId:()=>`witness_${++seq}`,backend:async body=>{
   calls.push({...body});const reply=await online.transact(account,body);if(once){once=false;throw Error('lost_ack');}return reply;
  }});
  overlay.select({id:'vehicle.1',type:'motorbike',accel:3.2,speed:11.11});overlay.update({distanceM:20000,dtS:1,driving:true});
  assert.equal((await overlay.flush()).ok,false);assert.equal(overlay.snapshot().pending.km,20);
  overlay.update({distanceM:500,dtS:1,driving:true});const ack=await overlay.flush();assert.equal(ack.ok,true);
  assert.deepEqual(calls[0],calls[1]);assert.equal(overlay.snapshot().pending.km,.5);assert.ok(ack.use.clampedKm);
  overlay.dispose();assert.ok(steps>100);
  const other=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)",[other]);
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,'other_g5e','fixture',2000000,2000000,1)",[other]);
  const otherStore=createLocalSoloStore({storage:null}),otherWallet=createSoloWallet({store:otherStore,tables,now:()=>at});
  applyInternal(otherWallet,{kind:'solo_merge',key:'other_seed',balance:2000000,pendingCredit:0,inputs:{}});
  const otherSolo=createSoloFleet({store:otherStore,wallet:otherWallet,tables,now:()=>at,transportLevel:()=>10});
  const license=req('licence');assert.deepEqual(await online.transact(other,license),otherSolo.transact(license));
  const protectedState=await state();
  for(const action of ['report_use','fuel','repair']){
   const body=req(action,{vehicleId:'vehicle.1',...(action==='report_use'?{km:1,bumps:0}:{})});
   await assert.rejects(online.transact(other,body),{message:'vehicle_not_owned',status:403});
   assert.equal(otherSolo.transact(body).code,'vehicle_not_owned');assert.deepEqual(await state(),protectedState);
  }
 }finally{for(const stop of stops)stop();await db.close();}
});
