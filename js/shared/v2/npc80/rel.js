import {freezeData} from '../econ.js';
import {relLevel as g0Level,relUnlocks,relGain,REL_LEVELS} from '../npc.js';
export const relLevel=Object.freeze(points=>g0Level(points));
export const discountPct=Object.freeze(level=>{const u=relUnlocks(level);return u?.ok===false?0:Math.round(u.discount*100);});
export const unlocks=Object.freeze(level=>{
 const u=relUnlocks(level);if(u?.ok===false)return u;
 return freezeData({usesName:REL_LEVELS.findIndex(r=>r.id===level)>=1,tinPho:u.streetNews,favours:u.favours,story:u.personalStory,phone:u.phoneMessages,title:u.title,helper:u.shopHelper,meetings:u.meetings,personalItemOrDish:u.personalItemOrDish});
});
const fail=(state,reason)=>Object.freeze({state,gained:0,reason});
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
/** Retain every day key and completion ID. Neutral +1 is a G12 proposal. */
export const applyRelEvent=Object.freeze((state,event,record)=>{
 try {
  if(!plain(state)||!plain(event)||event.npcId!==record?.id||!['talk','buy','favour','gift','event'].includes(event.kind))return fail(state,'INVALID_EVENT');
  if(state.completions!==undefined&&(!plain(state.completions)||Object.entries(state.completions).some(([k,v])=>!k||typeof v!=='string')))return fail(state,'INVALID_STATE');
  const completions={...(state.completions??{})},completionId=event.completionId;
  if(['favour','event'].includes(event.kind)&&(typeof completionId!=='string'||!completionId||completionId.length>240))return fail(state,'COMPLETION_REQUIRED');
  const identity=event.kind+':'+event.npcId;
  if(completionId!==undefined){
   if(typeof completionId!=='string'||!completionId||completionId.length>240)return fail(state,'INVALID_COMPLETION');
   if(Object.hasOwn(completions,completionId))return fail(state,completions[completionId]===identity?'REPLAY':'INTENT_CONFLICT');
  }
  const kind={buy:'purchase',event:'help'}[event.kind]??event.kind;
  let liked=false,neutral=false;
  if(kind==='gift'){
   if(typeof event.giftTag!=='string'||!event.giftTag||event.giftTag.length>80)return fail(state,'INVALID_GIFT');
   liked=record.likes?.some(g=>g.tag===event.giftTag)===true;
   neutral=!liked&&record.dislikes?.some(g=>g.tag===event.giftTag)!==true;
  }
  const result=relGain({npcs:state.npcs??{}},{kind,npcId:record.id,gameDay:event.gameDay,vnDay:event.vnDay,liked});
  if(result?.ok===false)return fail(state,result.code);
  const next=structuredClone(result.state);let gained=result.gained;
  if(kind==='gift'&&neutral&&!state.npcs?.[record.id]?.giftDays?.[event.vnDay]){gained=1;const row=next.npcs[record.id];if(!Number.isSafeInteger(row.points+1))return fail(state,'relationship_overflow');row.points++;}
  if(completionId!==undefined)Object.defineProperty(completions,completionId,{value:identity,enumerable:true,writable:true,configurable:true});
  return freezeData({state:{...next,completions},gained,reason:gained?'GAINED':kind==='gift'?'GIFT_SLOT_USED':'DAILY_CAP'});
 }catch{return fail(state,'INVALID_EVENT');}
});
