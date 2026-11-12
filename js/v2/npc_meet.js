import {GAME_DAY_S,gameTime,gameHourFloat,realMsUntilGameHour} from '../shared/v2/clock.js';
import {npcStateAt} from '../shared/v2/npc_schedule.js';
import {freezeData} from '../shared/v2/econ.js';
import {meetingFor} from '../npc80/contacts.js';

const unavailable=(code='MEETING_UNAVAILABLE')=>Object.freeze({ok:false,code});
const scheduleTime=at=>({...gameTime(at),hourFloat:gameHourFloat(at)});

/** Read the next public schedule window; neither the schedule nor G12 moves. */
export function planMeeting(record,anchors,paths,instantMs,options={}){
 const time=gameTime(instantMs);
 if(time.ok===false||!record?.id||!Array.isArray(record.schedule)||!options||
  typeof options!=='object'||Array.isArray(options))return unavailable();
 const {raining=false,shelter}=options;
 if(typeof raining!=='boolean')return unavailable();
 const hour=gameHourFloat(instantMs);let first=null;
 for(const [blockIndex,block]of record.schedule.entries()){
  if(!block||['sleep','commute'].includes(block.activity)||!Number.isFinite(block.from)||
   !Number.isFinite(block.to)||block.from<0||block.to>24||block.from>=block.to)continue;
  const now=block.from<=hour&&hour<block.to;
  const startsInMs=now?0:realMsUntilGameHour(instantMs,block.from);
  const plannedDay=time.day+(!now&&block.from<hour?1:0);
  const state=npcStateAt(record,anchors,paths,{...time,day:plannedDay,hourFloat:now?hour:block.from},{raining,shelter});
  const anchorId=state.anchorId,anchor=anchors?.points?.[anchorId];
  if(!anchor||anchor.kind==='home'||!Number.isFinite(anchor.x)||!Number.isFinite(anchor.z)||
   typeof anchor.label?.vi!=='string'||typeof anchor.label?.en!=='string')continue;
  // Each candidate uses its actual planned day, block and wet anchor.
  if(state.ok===false||state.blockIndex!==blockIndex||state.anchorId!==anchorId)continue;
  let endsInMs=realMsUntilGameHour(instantMs,block.to%24);
  if(endsInMs<=startsInMs)endsInMs+=GAME_DAY_S*1000;
  if(first&&first.startsInMs<=startsInMs)continue;
  first={npcId:record.id,blockIndex,anchorId,label:{vi:anchor.label.vi,en:anchor.label.en},
   x:anchor.x,z:anchor.z,fromHour:block.from,toHour:block.to,startsInMs,endsInMs,now};
 }
 return first?freezeData(first):unavailable();
}

/** Authored Thân copy only; the UTC game day is shared by every client. */
export function meetGreeting(profile,instantMs){
 const time=gameTime(instantMs),lines=profile?.relLines?.than;
 if(time.ok===false||!Array.isArray(lines)||!lines.length)return null;
 const line=lines[((time.day%lines.length)+lines.length)%lines.length];
 if(typeof line?.id!=='string'||typeof line.vi!=='string'||typeof line.en!=='string')return null;
 return Object.freeze({id:line.id,vi:line.vi,en:line.en});
}

/** One local reminder. Ports provide presentation only, never relationship I/O. */
export function createNpcMeet({fetch=globalThis.fetch,now=Date.now,notify,setDestination,raining=()=>false,shelter,lang='vi'}={}){
 const abort=new AbortController();let loading,pending=null,generation=0,disposed=false;
 const language=()=>((typeof lang==='function'?lang():lang)==='en'?'en':'vi');
 const label=value=>value?.[language()]??value?.vi??'';
 const rain=()=>typeof raining==='function'?raining()===true:raining===true;
 const streetShelter=()=>typeof shelter==='function'?shelter():shelter;
 async function load(){
  if(disposed)throw Error('MEETING_DISPOSED');
  if(!loading){
   const read=async file=>{
    const response=await fetch(new URL('../../'+file,import.meta.url),{signal:abort.signal});
    if(!response.ok)throw Error('MEETING_UNAVAILABLE');return response.json();
   };
   // The same content URLs used by npc80/index.js; no snapshot private fields.
   loading=Promise.all([read('content/v2/npc80/anchors.json'),read('content/v2/npc80/paths.json')])
    .then(([anchors,paths])=>({anchors,paths})).catch(error=>{loading=null;throw error;});
  }
  return loading;
 }
 async function plan(record){
  if(disposed||!Array.isArray(record?.schedule))return unavailable();
  try{
   const {anchors,paths}=await load();
   return disposed?unavailable():planMeeting(record,anchors,paths,now(),{raining:rain(),shelter:streetShelter()});
  }catch{return unavailable();}
 }
 async function arm(contact,record,profile){
  if(disposed)return unavailable('MEETING_DISPOSED');
  if(!meetingFor(contact)||contact.id!==record?.id)return unavailable('MEETINGS_LOCKED');
  const token=++generation;pending=null;
  try{
   const data=await load();
   if(disposed||token!==generation)return unavailable('MEETING_REPLACED');
   const at=now(),meeting=planMeeting(record,data.anchors,data.paths,at,{raining:rain(),shelter:streetShelter()});
   if(meeting.ok===false)return meeting;
   const waypoint={id:'meet_'+record.id,kind:'npc_meet',label:label(meeting.label),x:meeting.x,z:meeting.z};
   if(typeof setDestination!=='function'||await setDestination(waypoint)===false)return unavailable();
   if(disposed||token!==generation)return unavailable('MEETING_REPLACED');
   pending={contact,record,profile,data,meeting,waypoint,startsAt:at+meeting.startsInMs,endsAt:at+meeting.endsInMs,opened:false};
   return meeting;
  }catch{return unavailable();}
 }
 function send(notice){
  try{notify?.(notice)?.catch?.(()=>{});}catch{}
 }
 /** Returns whether a reminder remains, so the host can release its frame hook. */
 function tick(playerPos){
  if(disposed||!pending)return false;
  const at=now(),p=pending;
  if(gameTime(at).ok===false)return true;
  if(at>=p.endsAt){pending=null;return false;}
  if(at<p.startsAt)return true;
  if(!p.opened){
   p.opened=true;
   send({app:'npc-contacts',npcId:p.record.id,title:label({vi:'Đến giờ hẹn gặp',en:'Meeting time'}),
    body:label(p.contact.name)+' · '+label(p.meeting.label),action:()=>setDestination(p.waypoint)});
  }
  const actual=npcStateAt(p.record,p.data.anchors,p.data.paths,scheduleTime(at),{raining:rain(),shelter:streetShelter()});
  // Existing interaction radius: home.js:248, interior/index.js:237,
  // discover.js:82. Use the NPC's actual G12 position, including its access leg.
  if(actual.ok===false||actual.blockIndex!==p.meeting.blockIndex||!Number.isFinite(playerPos?.x)||
   !Number.isFinite(playerPos?.z)||Math.hypot(actual.x-playerPos.x,actual.z-playerPos.z)>4)return true;
  pending=null;
  const line=meetGreeting(p.profile,at);
  if(line)send({app:'npc-contacts',npcId:p.record.id,title:label(p.contact.name),body:label(line),line});
  return false;
 }
 function dispose(){if(disposed)return;disposed=true;generation++;pending=null;abort.abort();}
 return Object.freeze({plan,arm,tick,dispose});
}
