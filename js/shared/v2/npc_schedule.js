import {freezeData} from './econ.js';
import {GAME_DAY_S} from './clock.js';
const invalid=()=>freezeData({ok:false,code:'NPC_STATE_UNAVAILABLE'});
const finite=n=>typeof n==='number'&&Number.isFinite(n);
/** G12 time = {...gameTime(instant), hourFloat:gameHourFloat(instant)}. */
export const npcStateAt=Object.freeze((record,anchors,paths,time,options={})=>{
 try {
  if(!options||typeof options!=='object'||Array.isArray(options))return invalid();
  const {raining=false,shelter}=options;
  if(!record||!Array.isArray(record.schedule)||!Number.isSafeInteger(time?.day)||!finite(time.hourFloat)||time.hourFloat<0||time.hourFloat>=24||typeof raining!=='boolean')return invalid();
  let zones=[];
  if(shelter!==undefined){
   if(typeof shelter?.zonesAt!=='function')return invalid();
   const active=shelter.zonesAt(time),length=active?.length;
   if(!Array.isArray(active)||!Number.isInteger(length)||length<0||length>8)return invalid();
   zones=Array.from({length},(_,i)=>active[i]);
   if(new Set(zones).size!==length||!zones.every(zone=>typeof zone==='string'&&zone.length===2&&/^K[1-8]$/.test(zone)))return invalid();
  }
  const h=time.hourFloat,index=record.schedule.findIndex(b=>b.from<=h&&h<b.to),block=record.schedule[index];
  const wet=raining||zones.includes(block?.place?.zone),weather=wet?'wet':'dry';
  const config=anchors?.npcs?.[record.id],anchorId=config?.blocks?.[index]?.[weather],target=anchors?.points?.[anchorId];
  const route=paths?.routes?.[paths?.npcBlocks?.[record.id]?.[weather]?.[index]];
  if(!block||!target||!route||!Array.isArray(route.points)||route.points.length<1||!finite(route.length)||route.length<0)return invalid();
  const elapsed=(h-block.from)*GAME_DAY_S/24,duration=(block.to-block.from)*GAME_DAY_S/24;
  const ride=['xe_om','giao_hang','taxi','xe_tai'].includes(record.jobLink),speed=ride?paths.rideSpeed:paths.walkSpeed;
  if(!finite(speed)||speed<=0)return invalid();
  const movingDuration=block.activity==='commute'?duration:Math.min(duration,route.length/speed);
  const t=movingDuration>0?Math.min(1,Math.max(0,elapsed/movingDuration)):1,distance=route.length*t;
  let x=target.x,z=target.z,face=target.face;
  if(t<1&&route.points.length>1){
   let i=1;while(i<route.cum.length-1&&route.cum[i]<distance)i++;
   const a=route.points[i-1],b=route.points[i],span=route.cum[i]-route.cum[i-1];
   const f=span>0?(distance-route.cum[i-1])/span:0;
   x=a[0]+(b[0]-a[0])*f;z=a[1]+(b[1]-a[1])*f;face=Math.atan2(b[0]-a[0],b[1]-a[1]);
  }
  if(!finite(x)||!finite(z)||!finite(face))return invalid();
  const atWork=block.activity==='work';let first=null,next=null;
  for(const b of record.schedule)if(b.activity==='work'){if(first===null||b.from<first)first=b.from;if(b.from>h&&(next===null||b.from<next))next=b.from;}
  const nextOpenGameHour=atWork?null:next??first;
  return freezeData({blockIndex:index,activity:block.activity,anchorId,x,z,face,wet,moving:t<1&&route.length>0,talkable:block.activity!=='sleep',atWork,offHours:!atWork,nextOpenGameHour});
 }catch{return invalid();}
});
export const npcsNear=Object.freeze((records,anchors,paths,time,x,z,r,opts={})=>{
 if(!Array.isArray(records)||![x,z,r].every(finite)||r<0)return freezeData([]);
 const out=[];
 for(const record of records){const state=npcStateAt(record,anchors,paths,time,opts);if(state.ok===false)continue;const distance=Math.hypot(state.x-x,state.z-z);if(distance<=r)out.push({id:record.id,distance,state});}
 out.sort((a,b)=>a.distance-b.distance||(a.id<b.id?-1:1));return freezeData(out);
});
