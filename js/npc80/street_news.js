import {gameTime,gameHourFloat} from '../shared/v2/clock.js';
import {streetScheduleForDay} from '../shared/v2/world/street.js';
import {validNow} from '../shared/v2/world/geo.js';
import {unlocks} from '../shared/v2/npc80/rel.js';

/** The next authored title in this NPC's zone, on today's or tomorrow's
 * shared schedule. Active-event leads describe remaining time, so do not use
 * them for future news. No local clock, mode, authority or presentation state.
 */
export function nextStreetNews(input={}){
 const {tables,record,level,nowMs}=input??{};
 if(unlocks(level)?.tinPho!==true||!validNow(nowMs)||typeof record?.zone!=='string'||!/^K[1-8]$/.test(record.zone))return null;
 const time=gameTime(nowMs),hour=gameHourFloat(nowMs);
 if(time.ok===false||!Number.isFinite(hour))return null;
 let best=null,bestHour=Infinity;
 for(let offset=0;offset<=1;offset++){
  const day=time.day+offset,occurrences=streetScheduleForDay(tables,record.zone,day);
  if(!Array.isArray(occurrences))return null;
  for(const occurrence of occurrences){
   if(!occurrence||typeof occurrence.id!=='string'||!occurrence.id||typeof occurrence.type!=='string'||occurrence.zone!==record.zone||occurrence.gameDay!==day||!Number.isFinite(occurrence.startHour)||!Number.isFinite(occurrence.endHour)||occurrence.startHour<0||occurrence.startHour>=24||occurrence.endHour<=occurrence.startHour||occurrence.endHour>24)return null;
   // Tomorrow's raw hour may be smaller than today's clock hour.
   const start=occurrence.startHour+24*offset;
   if(start>hour&&(start<bestHour||start===bestHour&&occurrence.id<best.id)){best=occurrence;bestHour=start;}
  }
 }
 if(!best||!Array.isArray(tables?.events?.rows))return null;
 const title=tables.events.rows.find(row=>row?.id===best.type)?.title;
 if(typeof title?.vi!=='string'||!title.vi.trim()||typeof title?.en!=='string'||!title.en.trim())return null;
 return Object.freeze({id:best.id,type:best.type,zone:record.zone,day:time.day,gameDay:best.gameDay,startHour:best.startHour,
  title:Object.freeze({vi:title.vi,en:title.en})});
}
