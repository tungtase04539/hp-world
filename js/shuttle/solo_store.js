import {soloLifeWalletRef} from '../life_solo.js';
import {SHUTTLE_LEVELS,SHUTTLE_STAGES,totalStars,levelGate,stageOpen,unlockedKinds} from '../shared/shuttle_levels.js';
import {replay} from '../shared/shuttle_sim.js';
import {starsOf,unionBits} from '../shared/shuttle_score.js';
import {achievementsFor,STAR_DONG} from '../shared/shuttle_rewards.js';
export const SHUTTLE_SOLO_KEY='hp3d.shuttle.v2';
const copy=v=>JSON.parse(JSON.stringify(v));
const fail=code=>{throw Object.assign(Error(code),{code,status:409});};
export function createSoloShuttle({storage,now=()=>performance.now(),wallet=soloLifeWalletRef,seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]}={}) {
 let state;
 try{storage??=globalThis.localStorage;}catch{}
 try{state=JSON.parse(storage.getItem(SHUTTLE_SOLO_KEY));}catch{}
 if(!state||state.version!==2||typeof state.levels!=='object'||!state.levels||Array.isArray(state.levels))state={version:2,levels:{},free:{best:0,bestStreak:0},paidBits:{},runs:{}};
 state.paidBits||={};state.runs||={};state.free||={best:0,bestStreak:0};
 const save=()=>{try{storage.setItem(SHUTTLE_SOLO_KEY,JSON.stringify(state));return true;}catch{return false;}};
 const rows=()=>SHUTTLE_LEVELS.map(l=>{const p=state.levels[l.id]||{},bits=(Number(p.bits)||0)&7;return {level:l.id,bits,stars:starsOf(bits),cleared:!!(bits&1),best:p.best||{},...levelGate(l.id,state.levels)};});
 function getProgress() {const levels=rows();return {ok:true,levels,totalStars:totalStars(levels),unlockedStages:SHUTTLE_STAGES.filter(s=>stageOpen(s,levels)).map(s=>s.id),free:{...state.free},windowPct:0,repeatableToday:0,unlockedKinds:unlockedKinds(levels),achievements:achievementsFor(levels,totalStars(levels)).map(achievement=>({achievement,value:1})),walletAttached:!!wallet()};}
 function start(b) {
  const key=String(b.level);if(!(key==='free'||SHUTTLE_LEVELS.some(l=>String(l.id)===key)))fail('bad_level');if(Number(key)>=9)fail('not_available');
  const old=Object.values(state.runs).find(r=>r.requestId===b.requestId);
  if(old){if(old.level!==key||old.assist!==(b.assist===true)||old.offsetMs!==(b.offsetMs||0))fail('idempotency_conflict');return {...old.start};}
  if(!levelGate(key,state.levels).open)fail('locked');
  if(b.offsetMs!==undefined&&(!Number.isSafeInteger(b.offsetMs)||b.offsetMs<-80||b.offsetMs>80))fail('bad_request');
  for(const r of Object.values(state.runs))if(!r.result)r.abandoned=true;
  const runId=crypto.randomUUID(),p=getProgress(),start={ok:true,runId,seed:seed()>>>0,level:key,windowPct:0,assist:b.assist===true,offsetMs:b.offsetMs||0,startedAt:now()};
  state.runs[runId]={...start,start,requestId:b.requestId,unlockedKinds:p.unlockedKinds};save();return {...start};
 }
 function finish(b) {
  const r=state.runs[b.runId];if(!r||r.abandoned)fail('run_missing');if(r.result)return copy(r.result);
  const before=getProgress(),result=replay(r.level,{seed:r.seed,windowPct:r.windowPct,assist:r.assist,offsetMs:r.offsetMs,unlockedKinds:r.unlockedKinds},b.inputs);
  let money=0,newBits=0;
  if(r.level==='free')state.free={best:Math.max(state.free.best,result.points),bestStreak:Math.max(state.free.bestStreak,result.bestStreak)};
  else{
   const old=state.levels[r.level]||{bits:0,best:{}},bits=unionBits(old.bits,result.bits);newBits=result.bits&~old.bits;
   state.levels[r.level]={bits,best:{points:Math.max(old.best.points||0,result.points),touches:Math.max(old.best.touches||0,result.touches),perfect:Math.max(old.best.perfect||0,result.perfect),streak:Math.max(old.best.streak||0,result.bestStreak)}};
   const w=wallet();
   if(w)for(let bit=0;bit<3;bit++)if((bits&(1<<bit))&&!((state.paidBits[r.level]||0)&(1<<bit))){
    // The wallet prunes solo_life receipts. Persist our own marker BEFORE credit.
    const previous=state.paidBits[r.level]||0;state.paidBits[r.level]=previous|(1<<bit);
    if(!save()){state.paidBits[r.level]=previous;continue;}
    try{const paid=w.credit('shuttle:star:'+r.level+':'+bit,STAR_DONG,'solo_life');if(paid?.ok===true)money+=STAR_DONG;else{state.paidBits[r.level]=previous;save();}}catch{/* An ambiguous credit is never retried. */}
   }
  }
  const after=getProgress();r.result={...result,ok:true,newBits,newStars:starsOf(newBits),money,walletAttached:!!wallet(),bonusXp:0,playXp:0,starsBefore:before.totalStars,starsAfter:after.totalStars,stagesCleared:SHUTTLE_STAGES.filter(s=>s.levels.every(l=>after.levels[l-1].cleared)&&!s.levels.every(l=>before.levels[l-1].cleared)).map(s=>s.id),unlockedStages:after.unlockedStages.filter(s=>!before.unlockedStages.includes(s)),newAchievements:after.achievements.filter(a=>!before.achievements.some(b=>b.achievement===a.achievement)).map(a=>a.achievement),newRecord:r.level==='free'&&result.points>before.free.best,chips:[]};
  // Receipt storage is bounded; paidBits is permanent and independent of this cache.
  const ids=Object.keys(state.runs);for(const id of ids.slice(0,Math.max(0,ids.length-20)))delete state.runs[id];save();return copy(r.result);
 }
 async function command(b) {try{if(b.action==='state')return getProgress();if(b.action==='start')return start(b);if(b.action==='finish')return finish(b);if(b.action==='abandon'){const r=state.runs[b.runId];if(r&&!r.result)r.abandoned=true;save();return {ok:true};}fail('bad_action');}catch(e){return {ok:false,error:e.code||e.message,code:e.code||e.message,status:e.status||400};}}
 return {command,getProgress};
}
