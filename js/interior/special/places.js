// G23: lightweight, shared place and schedule rules. Coordinates are metres.
import {LM} from '../../mapdata.js';
import {LM_POLY, LM_CENTROID} from '../../landmark_polys.js';
import {zoneEventsForDay, activeEvents} from '../../shared/v2/events.js';
import {gameTime, gameHourFloat} from '../../shared/v2/clock.js';

export const SPECIAL_IDS = Object.freeze(['cho_sat_hall','nha_hat_lobby','nha_hat_stage']);
// G23 proposal until G15 publishes the common schedule seed.
export const DEFAULT_EVENT_SEED = 'v2-street-events';
const freeze = v => {if(v && typeof v==='object'){for(const x of Object.values(v))freeze(x);Object.freeze(v);}return v;};
let places;
function doors() {
  const poly=LM_POLY.market, sign={x:LM.market[0]+85,z:LM.market[1]};
  let nearest, distance=Infinity;
  for(let i=0;i<poly.length;i++) {
    const a=poly[i], b=poly[(i+1)%poly.length], dx=b[0]-a[0], dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((sign.x-a[0])*dx+(sign.z-a[1])*dz)/(dx*dx+dz*dz)));
    const x=a[0]+t*dx,z=a[1]+t*dz,d=Math.hypot(sign.x-x,sign.z-z);
    if(d<distance){distance=d;nearest={x,z};}
  }
  const nx=(sign.x-nearest.x)/distance,nz=(sign.z-nearest.z)/distance;
  const market={x:nearest.x+nx*1.5,z:nearest.z+nz*1.5,yaw:Math.atan2(-nx,-nz)};
  // js/lm/nhahat.js frame: centroid+(0.1,15.5), theta .0023;
  // front steps begin at 9.7, six treads .38, then two metres clear.
  const theta=.0023, front=9.7+6*.38+2;
  const opera={x:LM_CENTROID.opera[0]+.1+Math.sin(theta)*front,z:LM_CENTROID.opera[1]+15.5+Math.cos(theta)*front,yaw:Math.PI+theta};
  return {market,opera};
}
export const specialPlaces = Object.freeze(() => {
  if(!places){const d=doors();places=freeze([
    {id:SPECIAL_IDS[0],kind:'special',module:'chosat',zone:'K3',label:{vi:'Chợ Sắt',en:'Chợ Sắt market'},door:d.market,cell:'chosat_1A'},
    {id:SPECIAL_IDS[1],kind:'special',module:'nhahat',zone:'K1',label:{vi:'Sảnh Nhà hát',en:'Theatre lobby'},door:d.opera,cell:'nhahat_sanh'},
    {id:SPECIAL_IDS[2],kind:'special',module:'nhahat',zone:'K1',label:{vi:'Sân khấu Nhà hát',en:'Theatre stage'},door:d.opera,cell:'nhahat_khan_phong'}
  ]);}return places;
});
export const specialPlaceById = Object.freeze(id => typeof id==='string' ? specialPlaces().find(p=>p.id===id)??null : null);
export const marketHoursState = Object.freeze(hour => {
  if(!Number.isFinite(hour)||hour<0||hour>=24)throw TypeError('invalid_game_hour');
  const state=hour>=6&&hour<22?'open':hour>=4&&hour<6?'early':'closed';
  return freeze({state,open:state!=='closed',bulbs:state==='early',tubeFraction:state==='closed'?1/3:1,npcClosed:state==='closed'});
});
export const npcFill = Object.freeze(slotId => {
  if(typeof slotId!=='string'||!/^cs-[12][ABC]-(0[1-9]|1\d|2[0-5])$/.test(slotId))throw TypeError('invalid_stall_id');
  let h=2166136261;for(let i=0;i<slotId.length;i++)h=Math.imul(h^slotId.charCodeAt(i),16777619)>>>0;
  return h%10<6;
});
const idle=freeze({state:'idle',eventId:null,startHour:null,endHour:null});
export const showStateAt = Object.freeze((table,nowMs,seed=DEFAULT_EVENT_SEED) => {
  if(!Number.isSafeInteger(nowMs)||nowMs<0)throw TypeError('invalid_event_time');
  const time=gameTime(nowMs), hour=gameHourFloat(nowMs), absolute=time.day*24+hour;
  const current=activeEvents(table,'K1',nowMs,seed);
  if(!Array.isArray(current))return idle;
  const events=[];
  for(const day of [time.day-1,time.day,time.day+1]){
    const rows=zoneEventsForDay(table,'K1',day,seed);
    if(Array.isArray(rows))for(const e of rows)if(e.type==='dem_nhac')events.push(e);
  }
  // Active shows/intervals take precedence over the next occurrence's preshow.
  const on=events.find(e=>absolute>=e.gameDay*24+e.startHour&&absolute<e.gameDay*24+e.endHour);
  if(on){const middle=on.gameDay*24+(on.startHour+on.endHour)/2;
    const state=on.endHour-on.startHour>=2&&absolute>=middle&&absolute<middle+1/6?'interval':'show';
    return freeze({state,eventId:on.id,startHour:on.startHour,endHour:on.endHour});
  }
  const pre=events.find(e=>absolute>=e.gameDay*24+e.startHour-1/6&&absolute<e.gameDay*24+e.startHour);
  return pre?freeze({state:'preshow',eventId:pre.id,startHour:pre.startHour,endHour:pre.endHour}):idle;
});
