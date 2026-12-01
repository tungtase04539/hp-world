export * from './clock.js';
export * from './econ.js';
export * from './own.js';
export * from './services.js';
export * from './needs.js';
export * from './ids.js';
export * from './jobs_api.js';
/** @typedef {{get: (key: string) => unknown, set: (key: string, value: unknown) => unknown, tx: (fn: Function) => unknown}} SoloStore */
export const assertSoloStore = Object.freeze(obj => obj && ['get','set','tx'].every(k=>typeof obj[k]==='function')
  ? true : Object.freeze({ok:false,code:'invalid_solo_store'}));

import { freezeData, ruleFunction, ruleError } from './econ.js';
// Full nested S1 validation is additive: old exports keep their documented fallback behaviour.
const num=(min=0,max=Number.MAX_SAFE_INTEGER,integer=false)=>({type:'number',min,max,integer});
const text={type:'string',minLength:1};
const bool={type:'boolean'};
const choice=(...values)=>({enum:values});
const nullable=s=>({anyOf:[s,{enum:[null]}]});
const array=(items,min=0,max=10000)=>({type:'array',items,min,max});
const record=values=>({type:'object',values});
const object=(properties,optional=[])=>({type:'object',properties,required:Object.keys(properties).filter(k=>!optional.includes(k))});
const int=(min=0,max=Number.MAX_SAFE_INTEGER)=>num(min,max,true);
const localized=object({vi:text,en:text});
const rank=choice('hoc_viec','tho','tho_ca','chu');
const group=choice('port','food','transport','service');
const rankValues=object({hoc_viec:int(),tho:int(),tho_ca:int(),chu:int()});
const pair=array(num(),2,2);
const envelope=(properties,optional=[])=>object({version:choice(1),owner:choice('G0'),schema:record(text),rowOwners:record(text),...properties},optional);
export const RULE_TABLE_SCHEMAS=freezeData({
  economy:envelope({startMoney:int(),walletCap:int(),rates:rankValues,livingPerHour:rankValues,
    quality:object({min:num(0,1.25),max:num(.8,1.25)}),modifierCap:num(0,.35),peakBonus:num(0,.35),nightBonus:num(0,.35),
    groupMoney:array(num(0,.2),5,5),xpPerMinute:num(0),u18:object({firstMinutes:num(0,60),xpBonus:num(0,1),dailyLimitMinutes:num(0,60)}),
    origin:object({firstPlayedHours:num(),xpBonus:num(0,1)}),dailyCaps:object({first:int(1),later:int(1),firstAgeHours:num()}),
    decay:array(object({minutes:num(),factor:num(0,1)}),2,2),softCapFactor:num(0,1),afkMs:num(),
    ledger:object({defaultCredit:int(),defaultDebit:int(),kinds:record(object({direction:choice('credit','debit'),limit:int(),recordedPurchaseOnly:bool,once:bool}))}),
    living:object({meal:pair,tea:int(),coffee:pair,fuelPerKm:object({motorbike:int(),car:int(),small_truck:int()}),busFare:int(),repair:pair,freeMeal:int(),publicWater:int()}),
    services:array(object({id:choice('eat','ride','repair','photo','tour','fleet_rental'),pairCap:int(1),buyerMin:int(),buyerMax:int(),realBonus:num(0,1),intoTill:bool,tillPayment:int(),rentalHours:num(1)},['tillPayment','rentalHours']),6,6),
    origins:array(object({id:choice('sinh_vien','dan_chai','van_phong','tho_cang','bep_que','tai_xe'),name:localized,groups:array(group,1,4),startMoney:int()}),6,6)}),
  ranks:envelope({rows:array(object({id:rank,name:localized,minLevel:int(1,10),maxLevel:int(1,10),requiresVenue:bool}),4,4)}),
  jobs:envelope({validation:object({minReactionMs:num(),minIntervalStddevMs:num(),minIntervalsForJitter:int(1)}),
    rows:array(object({id:text,name:localized,group,legacyId:nullable(text),venueKind:text,rankCap:rank,shiftMinutes:pair,
      shiftWindows:array(object({start:num(0,23.999999),end:num(0,24),minRank:rank}),1),peakHours:array(array(num(0,24),2,2)),
      peakBonus:num(0,.35),weatherModifiers:record(num(0,.35)),seaGated:bool},['seaGated']),21,21)}),
  houses:envelope({homesExclusive:bool,oldApartmentBoughtFree:bool,rows:array(object({id:choice('ward_bed','room','apartment','townhouse'),name:localized,
    buy:nullable(int()),rentPerPlayedDay:nullable(int()),utilities:int(),freePlayedDays:int(),slots:int(),guests:int(),photos:int(),cabinet:int()}),4,4)}),
  shops:envelope({places:array(object({id:choice('cart','stall','front'),buy:nullable(int()),rentPerOpenDay:nullable(int()),boughtFeePerOpenDay:nullable(int()),customersPerGameHour:int(),maxLevel:int(1,4)}),3,3),
    types:array(object({id:text,name:localized}),10,10),upgrades:array(object({level:int(2,4),price:int()}),3,3),helperWage:int(),helperLimits:array(int(),4,4),
    priceBand:pair,ingredientsFraction:num(0,1),passiveByLevel:array(int(),4,4),passiveTotal:int(),limits:object({front:int(),stall:int(),cart:int()}),
    queue:object({maxZones:int(1,8),offerDays:num(1),stallZone:text,stallRequiresRank:bool}),
    inactivity:object({closeDays:int(1),reclaimDays:int(1),mailDays:array(int(1),2,2),N3_requireOpenDay:bool}),
    cart:object({spacingM:num(),hotspotLimit:int(1),hotspotCount:int()}),counts:object({frontsByZone:object(Object.fromEntries(Array.from({length:8},(_,i)=>['k'+(i+1),int()]))),stalls:int()}),
    lots:array(object({id:text,kind:text,zone:text})),simulation:object({fleetExpansion:int(),furnitureUnits:int(),furnitureUnitPrice:int(),queuePlayers:int(1),queueDays:int(1),
      profileMix:array(num(0,1),3,3),acceptance:num(0,1),absenceProbability14Days:object({it:num(0,1),vua:num(0,1),cham:num(0,1)})})}),
  fleet:envelope({licencePrice:int(),licenceRank:rank,licenceGroup:group,slots:array(int(1),2,2),driverWage:int(),taxiApprenticeRental:int(),
    rows:array(object({id:choice('motorbike','car','ba_gac','small_truck'),name:localized,price:int(),passivePerDay:int(),legacyVehicleId:text},['legacyVehicleId']),4,4)}),
  needs:envelope({min:choice(0),max:choice(100),lowThreshold:num(0,100),moveMul:num(0,1),heavyTaskMul:num(0,1),hungerGameDays:num(Number.MIN_VALUE),idleHungerMul:num(0,1),
    energyPerMinute:object({heavy:num(-100,0),running:num(-100,0),bench:num(0,100)}),teaEnergy:num(0,100),sleepFullSeconds:num(Number.MIN_VALUE),buff:object({qualityMul:num(1,1.25),gameHours:num(Number.MIN_VALUE)}),
    weather:object({rainBenchEnergyMul:num(0,1),sunnyTeaEnergyMul:num(1,3),sunnyKinds:array(choice('clear','cloudy','overcast','drizzle','showers','thunderstorm','fog','cold','humid')),
      sunnyHours:array(int(0,24),2,2),status:text})},['weather'])
});
const matches=(s,v)=>{
  if(s.anyOf)return s.anyOf.some(x=>matches(x,v));
  if(s.enum)return s.enum.includes(v);
  if(s.type==='number')return Number.isFinite(v)&&v>=s.min&&v<=s.max&&(!s.integer||Number.isSafeInteger(v));
  if(s.type==='string')return typeof v==='string'&&v.trim().length>=s.minLength;
  if(s.type==='boolean')return typeof v==='boolean';
  if(s.type==='array')return Array.isArray(v)&&v.length>=s.min&&v.length<=s.max&&v.every(x=>matches(s.items,x));
  if(!v||typeof v!=='object'||Array.isArray(v))return false;
  if(s.values)return Object.values(v).every(x=>matches(s.values,x));
  return s.required.every(k=>Object.hasOwn(v,k))&&Object.entries(v).every(([k,x])=>Object.hasOwn(s.properties,k)&&matches(s.properties[k],x));
};
export const validateRuleTable=ruleFunction((name,table)=>{
  if(!Object.hasOwn(RULE_TABLE_SCHEMAS,name)||!matches(RULE_TABLE_SCHEMAS[name],table))return ruleError('invalid_table');
  for(const rows of [table.rows,table.services,table.origins,table.places,table.types])if(rows&&new Set(rows.map(r=>r.id)).size!==rows.length)return ruleError('duplicate_id');
  if(name==='economy'&&(table.quality.min>table.quality.max||table.startMoney>table.walletCap||table.services.some(r=>r.buyerMin>r.buyerMax||r.id==='fleet_rental'&&(!Number.isFinite(r.rentalHours)||!Number.isSafeInteger(r.tillPayment)))))return ruleError('invalid_range');
  if(name==='ranks'&&table.rows.some(r=>r.minLevel>r.maxLevel))return ruleError('invalid_range');
  if(name==='needs'&&table.weather&&table.weather.sunnyHours[0]>=table.weather.sunnyHours[1])return ruleError('invalid_range');
  if(name==='shops'&&(table.priceBand[0]>table.priceBand[1]||table.inactivity.closeDays>=table.inactivity.reclaimDays||Math.abs(table.simulation.profileMix.reduce((a,b)=>a+b,0)-1)>1e-9))return ruleError('invalid_range');
  return true;
});
export * from './npc.js';
export * from './so.js';
export * from './events.js';
export * from './rep.js';
export * from './bus_events.js';
