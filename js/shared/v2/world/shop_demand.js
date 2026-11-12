import {ruleFunction} from '../econ.js';
import {eventShopDemand} from '../shop_sim.js';
import {streetEventsAt} from './street.js';
import {zoneOf} from './objects.js';

export const lotEventZone = ruleFunction((tables,lot)=>{
 if(!lot||lot.id?.startsWith('lot.hq.'))return null;
 if(lot.kind==='front')return /^k[1-8]$/.test(lot.zone)?lot.zone.toUpperCase():null;
 if(lot.kind==='stall'){
  const stallZone=tables?.shops?.queue?.stallZone;
  const venues=typeof stallZone==='string'?tables?.places?.special?.filter(row=>row?.id?.startsWith(stallZone+'_')):null;
  return venues?.length===1&&/^K[1-8]$/.test(venues[0].zone)?venues[0].zone:null;
 }
 if(lot.kind==='cart'&&Number.isFinite(lot.position?.x)&&Number.isFinite(lot.position?.z)){
  const zone=zoneOf(tables,lot.position.x,lot.position.z);
  return typeof zone==='string'&&/^K[1-8]$/.test(zone)?zone:null;
 }
 return null;
});

export const lotShopDemand = ruleFunction((tables,lot,nowMs)=>{
 const zone=lotEventZone(tables,lot);
 if(zone?.ok===false)return zone;
 if(zone===null)return 1;
 const occurrences=streetEventsAt(tables,zone,nowMs);
 return occurrences?.ok===false?occurrences:eventShopDemand(tables?.events,occurrences);
});

export function createLotDemand(tables,{onError}={}){
 const reported=new Set();
 const fallback=code=>{
  if(!reported.has(code)){reported.add(code);try{onError?.(code);}catch{}}
  return 1;
 };
 return Object.freeze((lot,nowMs)=>{
  try{
   if(!tables?.events||!tables?.world_v2||!tables?.transit_geo||!tables?.places||!tables?.shops)return fallback('invalid_event_demand');
   const result=lotShopDemand(tables,lot,nowMs);
   return typeof result==='number'?result:fallback(result?.code??'invalid_event_demand');
  }catch{return fallback('invalid_input');}
 });
}
