import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {applyUse, fuelCostPerKm, repairCost, runningEffects} from '../../js/shared/v2/jobs/transport/running.js';
import {applyVehicleUse, repairQuote, vehicleRunning} from '../../js/shared/v2/fleet.js';
import {loadFleetTables} from '../../server/src/game/fleet.js';
const tables = loadFleetTables();
const defaults = {tables, weakAccelMultiplier: .7, pushSpeedMs: 1.2, at: Date.UTC(2026,10,6), fleetState: {freeRepairDay: null}};
const row = (kind='motorbike', extra={}) => ({id:'vehicle.1',kind,fuel:tables.running.tankKm[kind],condition:100,wearCarry:0,odometerM:0,...extra});
test('G5e pure Provides wrap G9 for every owned kind and accepted usage; no second formula', () => {
 for(const kind of Object.keys(tables.running.tankKm)) for(const km of [0,.001,.5,1,10,100]) for(const bumps of [0,1,50]) {
  const v=row(kind,{fuel:3,condition:30,wearCarry:.75});
  assert.deepEqual(applyUse(v,{km,bumps},{id:kind},defaults),applyVehicleUse(v,{km,bumps},tables).vehicle);
  assert.equal(v.fuel,3); assert.equal(v.condition,30);
 }
 assert.equal(fuelCostPerKm('ba_gac',tables),1000);
 assert.equal(fuelCostPerKm('container_tractor',tables),0);
 assert.equal(fuelCostPerKm({kind:'car',jobProvided:true},tables),0);
 for(const condition of [0,9,10,29,30,100]) {
  const v=row('motorbike',{condition});
  assert.equal(repairCost(v,{id:v.kind},defaults),repairQuote(v,defaults.fleetState,tables,defaults.at).amount);
  for(const fuel of [0,1]) {
   const s={...v,fuel}, range=vehicleRunning(s,tables);
   assert.deepEqual(runningEffects(s,defaults),{accelMul:range.weak?.7:1,stalled:range.stalled,pushSpeedMs:1.2});
  }
 }
 const source=fs.readFileSync(new URL('../../js/shared/v2/jobs/transport/running.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/wearPerKm|wearPerBump|repairPerPoint|Math\.(?:floor|ceil)|Date\.|fetch\(|localStorage/);
 assert.match(source,/applyVehicleUse\(/); assert.match(source,/repairQuote\(/); assert.match(source,/vehicleRunning\(/);
 assert.throws(()=>applyUse(row(),{km:-1,bumps:0},{id:'motorbike'},defaults));
});
