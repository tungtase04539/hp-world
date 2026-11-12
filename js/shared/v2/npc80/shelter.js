import {freezeData} from '../econ.js';
import {streetScheduleForDay} from '../world/street.js';

const zones=Object.freeze(Array.from({length:8},(_,i)=>`K${i+1}`));
const invalid=()=>new TypeError('STREET_SHELTER_UNAVAILABLE');

/** One immutable street source, with at most four cached game days. */
export function createStreetShelter(tables){
 let source;
 try{source=freezeData(structuredClone({events:tables?.events,world_v2:tables?.world_v2}));}
 catch{throw invalid();}
 const cache=new Map();
 function daySchedule(day){
  if(cache.has(day))return cache.get(day);
  const schedules=zones.map(zone=>{
   const occurrences=streetScheduleForDay(source,zone,day);
   if(!Array.isArray(occurrences))throw invalid();
   return occurrences.filter(occurrence=>source.events.rows.some(row=>row.id===occurrence.type&&row.effects.shelter===true));
  });
  cache.set(day,schedules);
  if(cache.size>4)cache.delete(cache.keys().next().value);
  return schedules;
 }
 // Validate every zone and the street seed before publishing a usable source.
 daySchedule(0);
 return Object.freeze({zonesAt(time){
  try{
   if(!time||typeof time!=='object'||Array.isArray(time))throw invalid();
   const {day,hourFloat}=time;
   if(!Number.isSafeInteger(day)||!Number.isFinite(hourFloat)||hourFloat<0||hourFloat>=24)throw invalid();
   const schedules=daySchedule(day);
   return Object.freeze(zones.filter((zone,i)=>schedules[i].some(row=>row.startHour<=hourFloat&&hourFloat<row.endHour)));
  }catch{throw invalid();}
 }});
}
