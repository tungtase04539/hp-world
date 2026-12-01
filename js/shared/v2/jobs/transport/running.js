// Transport adapters only: G9 owns every wear, fuel and repair formula.
import {applyVehicleUse, repairQuote, vehicleRunning} from '../../fleet.js';

function tablesOf(kindRow, defaults) {
 const tables=defaults?.tables ?? (defaults?.running&&defaults?.economy?defaults:null) ?? kindRow?.tables;
 if(tables?.running&&tables?.economy)return tables;
 const running=defaults?.running??kindRow?.running,economy=defaults?.economy??kindRow?.economy;
 if(running&&economy)return {running,economy};
 throw new TypeError('running_tables_required');
}
const kindOf = (state,row) => state.kind ?? row?.kind ?? row?.id ?? row?.fleetRow;
const exempt = value => value?.jobProvided===true||value?.rental===true||(typeof value==='string'?value:value?.kind??value?.id)==='container_tractor';
export const applyUse = Object.freeze((state,use,kindRow,defaults) => {
 if(!state||!use||!Number.isFinite(use.km)||use.km<0||!Number.isInteger(use.bumps)||use.bumps<0)throw new TypeError('invalid_use');
 if(exempt(state)||exempt(kindRow))return Object.freeze({...state});
 const v={...state,kind:kindOf(state,kindRow)};
 if(!Number.isFinite(v.fuel)||v.fuel<0||!Number.isFinite(v.condition)||v.condition<0||v.condition>100||
    v.wearCarry!==undefined&&(!Number.isFinite(v.wearCarry)||v.wearCarry<0||v.wearCarry>=1)||
    v.odometerM!==undefined&&(!Number.isSafeInteger(v.odometerM)||v.odometerM<0))throw new TypeError('invalid_vehicle');
 return applyVehicleUse(v,use,tablesOf(kindRow,defaults)).vehicle;
});
export const fuelCostPerKm = Object.freeze((kind,tables) => {
 if(exempt(kind))return 0;
 const id=typeof kind==='string'?kind:kind?.kind??kind?.id;
 const rate=tables?.economy?.living?.fuelPerKm?.[tables?.running?.fuelRateKind?.[id]];
 if(!Number.isFinite(rate)||rate<0)throw new TypeError('invalid_fuel_kind');
 return rate;
});
// `defaults.at` is injected UTC milliseconds; fleetState carries G9's daily flag.
export const repairCost = Object.freeze((state,kindRow,defaults,at) => {
 if(exempt(state)||exempt(kindRow))return 0;
 const tables=defaults?.running&&defaults?.economy?defaults:tablesOf(kindRow,defaults);
 const when=Number.isFinite(at)?at:defaults?.at;
 if(!Number.isFinite(when))throw new TypeError('repair_clock_required');
 const fleetState=defaults?.fleetState??(kindRow?.freeRepairDay===undefined?{}:kindRow);
 return repairQuote({...state,kind:kindOf(state,kindRow)},fleetState,tables,when).amount;
});
export const runningEffects = Object.freeze((state,defaults) => {
 const range=vehicleRunning(state,tablesOf(null,defaults));
 return Object.freeze({accelMul:range.weak?(defaults.weakAccelMultiplier??.7):1,stalled:range.stalled,pushSpeedMs:defaults.pushSpeedMs??1.2});
});
