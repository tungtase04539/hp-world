import { STEPS, BY_ID } from './catalog.js';
export const SAVE_KEY='hp3d.resident.v1';
const statuses=new Set(['done','skipped','online-later','migrated','practiced']);
export function normalize(value={}) {
  const done={};for(const [id,status] of Object.entries(value?.done||{}))if(BY_ID.has(id)&&statuses.has(status))done[id]=status;
  return {version:1,done,paused:value?.paused===true,migrated:value?.migrated===true};
}
export function migrateLegacy(legacy, returning=false) {
  const state=normalize();if(!legacy&&!returning)return state;
  state.migrated=true;
  // Completed/skipped old tutorials never force a new course. Replay is optional.
  const index=typeof legacy?.step==='number'?legacy.step:Number(String(legacy?.step||'T0').slice(1));
  for(const s of STEPS)if(legacy?.finished||legacy?.skipped===true||returning&&!legacy||s.legacy&&Number(s.legacy.slice(1))<index)state.done[s.id]='migrated';
  return state;
}
export function nextStep(state,{online=false}={}) { return STEPS.find(s=>s.connected&&(!state.done[s.id]||online&&state.done[s.id]==='online-later')&&(!s.online||online))||null; }
export function transition(state,action) {
  const next=normalize(state),s=BY_ID.get(action?.id);
  if(action?.type==='pause')return {...next,paused:action.value===true};
  if(action?.type==='replay'&&s){delete next.done[s.id];next.paused=false;return next;}
  if(action?.type==='skipChapter'&&Number.isInteger(action.chapter)){for(const item of STEPS)if(item.chapter===action.chapter&&!next.done[item.id])next.done[item.id]='skipped';return next;}
  if(!s||next.done[s.id]&&!['online-later','practiced'].includes(next.done[s.id]))return next;
  if(action.type==='event'&&s.connected&&action.event===s.event)next.done[s.id]=action.npc===true?'practiced':'done';
  if(action.type==='skip')next.done[s.id]='skipped';
  if(action.type==='onlineLater'&&s.online)next.done[s.id]='online-later';
  return next;
}
// Merge is monotone. Replays are a local practice cursor, never a reward reset.
export function mergeProgress(local,remote){const a=normalize(local),b=normalize(remote),done={...b.done},rank={'online-later':0,skipped:1,practiced:2,migrated:2,done:3};for(const [id,status] of Object.entries(a.done))if(done[id]===undefined||rank[status]>rank[done[id]])done[id]=status;return {...a,done,migrated:a.migrated||b.migrated};}
export function readLegacyProgress(storage){
  try{const raw=storage.getItem('hp3d.quest3.v1');if(raw){const box=JSON.parse(raw),state=typeof box.payload==='string'?JSON.parse(box.payload):box;if(state?.onboarding)return state.onboarding;}const direct=storage.getItem('hp3d.onboarding3.v1');return direct?JSON.parse(direct):undefined;}catch{return undefined;}
}
export function createProgress({storage=globalThis.localStorage,key=SAVE_KEY,legacy,returning=false,onError=()=>{}}={}) {
  if(legacy===undefined&&(key===SAVE_KEY||key.endsWith('.solo')))legacy=readLegacyProgress(storage);
  let state;try{const raw=storage.getItem(key);state=raw?normalize(JSON.parse(raw)):migrateLegacy(legacy,returning);}catch{state=migrateLegacy(legacy,returning);onError('read');}
  const write=()=>{try{storage.setItem(key,JSON.stringify(state));return true;}catch{onError('write');return false;}};
  return {get state(){return state;},act(action){state=transition(state,action);write();return state;},merge(remote){state=mergeProgress(state,remote);write();return state;},save:write};
}
