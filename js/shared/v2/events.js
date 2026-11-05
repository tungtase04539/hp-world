import { freezeData, ruleError, ruleFunction } from './econ.js';
import { gameTime, gameHourFloat } from './clock.js';
import { validId } from './ids.js';

/** Street event type: id, localized title, zoneWeights, durationGameHours:[1,3],
 * jobModifiers:[{jobId,add}], effects:{relationship:boolean,reputation:boolean,...flags}.
 * Scheduled occurrence: id,type,zone,gameDay,startHour,endHour,durationGameHours.
 */
export const validateStreetEvent = ruleFunction(row => {
  if(!row||!/^[a-z][a-z0-9_]*$/.test(row.id)||!row.title?.vi?.trim()||!row.title?.en?.trim()||!row.zoneWeights||Object.keys(row.zoneWeights).length!==8||!Array.from({length:8},(_,i)=>`K${i+1}`).every(z=>Number.isFinite(row.zoneWeights[z])&&row.zoneWeights[z]>=0)||!Object.values(row.zoneWeights).some(n=>n>0))return ruleError('invalid_street_event');
  if(row.durationGameHours?.[0]!==1||row.durationGameHours?.[1]!==3||!Array.isArray(row.jobModifiers)||row.jobModifiers.some(m=>!validId('job',m.jobId)||!Number.isFinite(m.add)||m.add<0||m.add>.35)||!row.effects||Object.values(row.effects).some(v=>typeof v!=='boolean'))return ruleError('invalid_event_effect');
  return true;
});
function randomFor(seed,zone,day){
  let n=2166136261;for(const c of `${seed}:${zone}:${day}`)n=Math.imul(n^c.charCodeAt(0),16777619)>>>0;
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
export const zoneEventsForDay = ruleFunction((table,zone,gameDay,seed) => {
  if(!/^K[1-8]$/.test(zone)||!Number.isSafeInteger(gameDay)||!['string','number'].includes(typeof seed)||(typeof seed==='number'&&!Number.isFinite(seed))||!Array.isArray(table?.rows)||!table.rows.length||table.rows.some(r=>validateStreetEvent(r)!==true)||new Set(table.rows.map(r=>r.id)).size!==table.rows.length)return ruleError('invalid_event_schedule');
  const rng=randomFor(seed,zone,gameDay),pool=table.rows.filter(r=>r.zoneWeights[zone]>0),sum=pool.reduce((s,r)=>s+r.zoneWeights[zone],0);
  if(!sum||!Number.isFinite(sum))return ruleError('empty_event_affinity');
  const count=1+Math.floor(rng()*2),span=24/count,result=[];
  for(let i=0;i<count;i++){
    let pick=rng()*sum;const type=pool.find(r=>(pick-=r.zoneWeights[zone])<0)||pool.at(-1);
    const duration=1+Math.floor(rng()*3),start=i*span+Math.floor(rng()*(span-duration+1));
    result.push({id:`${zone.toLowerCase()}.${gameDay}.${i}`,type:type.id,zone,gameDay,startHour:start,endHour:start+duration,durationGameHours:duration});
  }
  return freezeData(result);
});
export const activeEvents = ruleFunction((table,zone,nowMs,seed) => {
  if(!Number.isSafeInteger(nowMs)||nowMs<0)return ruleError('invalid_event_time');
  const time=gameTime(nowMs),events=zoneEventsForDay(table,zone,time.day,seed),hour=gameHourFloat(nowMs);
  return Array.isArray(events)?freezeData(events.filter(e=>e.startHour<=hour&&hour<e.endHour)):events;
});
/** Numeric additive modifiers, consumed unchanged by shiftPay's existing +35% cap. */
export const eventModifiers = ruleFunction((table,events,jobId) => {
  if(!Array.isArray(table?.rows)||!Array.isArray(events)||!validId('job',jobId))return ruleError('invalid_event_modifiers');
  const result=[],seen=new Set();
  for(const event of events){
    if(!event||typeof event.id!=='string'||seen.has(event.id))continue;seen.add(event.id);
    const row=table.rows.find(r=>r.id===event.type);if(validateStreetEvent(row)!==true)return ruleError('unknown_event_type');
    for(const modifier of row.jobModifiers)if(modifier.jobId===jobId)result.push(modifier.add);
  }
  return freezeData(result);
});
