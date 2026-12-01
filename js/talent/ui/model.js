import {unlocked} from '../../shared/talent/core.js';
import {validateAllocation} from '../../shared/talent/core.js';
import {readSoloTalentSnapshot,validateCatalog as checkCatalog,validateSnapshot as checkSnapshot,newSolo as freshSolo,soloTrialEligible,durableMilestones} from './solo_snapshot.js';
export {soloTrialEligible};
export const BRANCHES = ['trade','drive','craft','social','river','heritage','sport','arts'];
export const SOLO_KEY = 'hp3d.talents.solo.v1';
export function validateCatalog(catalog) {
 return checkCatalog(catalog);
}
export function validateSnapshot(s) {
 return checkSnapshot(s);
}
export const spent=(ids,catalog)=>ids.reduce((sum,id)=>sum+(catalog.find(n=>n.id===id)?.cost||0),0);
export function eligibility(node,snapshot,catalog,nodes=snapshot.nodes) {
 if(nodes.includes(node.id))return 'learned';
 if(!snapshot.unlockedBranches.includes(node.branchId))return 'locked';
 if(snapshot.level<node.minLevel||(node.tier>1&&node.milestone&&!snapshot.milestones.includes(node.milestone))||node.requires.some(id=>!nodes.includes(id))||snapshot.earnedPoints-spent(nodes,catalog)<node.cost)return 'gated';
 return 'available';
}
export function commandBody(snapshot,kind,payload={},reqId=globalThis.crypto.randomUUID()) {
 return {apiVersion:1,reqId,expectedRevision:snapshot.revision,kind,...payload};
}
export function newSolo() {
 return freshSolo();
}
// The host supplies the local practice authority. This module never grants online progress.
export function createSoloAdapter(storage,catalog,initial=newSolo(),options={}) {
 if(options?.enabled===true)return normalizedSoloAdapter(storage,catalog,initial,options);
 let snapshot=structuredClone(initial);
 try {const raw=storage?.getItem(SOLO_KEY);if(raw){const v=JSON.parse(raw);validateSnapshot(v);if(v.nodes.every(id=>catalog.nodes.some(n=>n.id===id)))snapshot=v;}}catch{}
 const syncStory=()=>{try{const box=JSON.parse(storage?.getItem('hp3d.quest3.v1')||'null'),saved=box?.payload?JSON.parse(box.payload):box;const milestones=Object.values(saved?.quests??{}).filter(p=>p.status==='claimed'&&/^story\.[1-6]\.3$/.test(p.questId)).map(p=>p.questId+'.claimed');snapshot.milestones=[...new Set([...snapshot.milestones,...milestones])];snapshot.unlockedBranches=[...new Set([...snapshot.unlockedBranches,...unlocked(snapshot.milestones)])];}catch{}};
 return {practice:async()=>{const next={...newSolo(),level:20,earnedPoints:20,xp:17200,xpTotal:17200,nextXp:null,unlockedBranches:[...BRANCHES],milestones:[2,3,4,6].map(n=>`story.${n}.3.claimed`)};try{if(!storage)throw Error();storage.setItem(SOLO_KEY,JSON.stringify(next));}catch{throw Error('storage');}snapshot=next;return structuredClone(snapshot);},catalog:async()=>catalog,state:async()=>{syncStory();return structuredClone(snapshot);},command:async body=>{
  if(body.expectedRevision!==snapshot.revision)return {ok:false,code:'revision_conflict'};
  const next=structuredClone(snapshot);
  if(body.kind==='choose_branch'){if(!BRANCHES.includes(body.branchId)||next.milestones.includes('talent.trial.chosen')||!next.milestones.includes('story.1.3.claimed'))return {ok:false,code:'not_eligible'};next.milestones.push('talent.trial.chosen');if(!next.unlockedBranches.includes(body.branchId))next.unlockedBranches.push(body.branchId);}
  else if(body.kind==='learn') {const n=catalog.nodes.find(n=>n.id===body.nodeId);if(!n||eligibility(n,next,catalog.nodes)!=='available')return {ok:false,code:'not_eligible'};next.nodes.push(n.id);next.spentPoints=spent(next.nodes,catalog.nodes);}
  else if(body.kind==='set_primary') {if(body.branchId!==null&&!next.nodes.includes(body.branchId+'.t5'))return {ok:false,code:'not_eligible'};next.primaryRole=body.branchId;}
  else if(body.kind==='set_icon')next.showRoleIcon=body.visible===true;
  else return {ok:false,code:'service_unavailable'};
  next.revision++;
  try {if(!storage)throw Error();storage.setItem(SOLO_KEY,JSON.stringify(next));}catch{return {ok:false,code:'storage'};}
  snapshot=next;return {ok:true,reqId:body.reqId,snapshot:structuredClone(snapshot),events:[]};
 }};
}

function normalizedSoloAdapter(storage,catalog,initial,options) {
 initial=structuredClone(initial);
 let loading,seenSave=false,queue=Promise.resolve();
 const prepare=()=>loading??=(import('../../v2/story_content.js').then(({loadV2Story})=>
  loadV2Story({content:options.content,fetchJson:options.fetchJson})).catch(error=>{loading=null;throw error;}));
 const unavailable=reason=>({ok:false,code:'service_unavailable',reason});
 const ready=async()=>{try{return (await prepare()).chapters;}catch{return null;}};
 // Capture and commit without an await between them, including when two phone
 // mounts have separate adapters over the same synchronous browser storage.
 function read(chapters){
  const captured=new Map(),start=seenSave?newSolo():initial;
  const result=readSoloTalentSnapshot({catalog,chapters,initial:start,storage:{getItem(key){
   const raw=storage.getItem(key);captured.set(key,raw);return raw;
  }}},{system:'talent.roles'});
  const raw=captured.get(SOLO_KEY);if(raw!=null)seenSave=true;
  return {result,chapters,storyRaw:captured.get('hp3d.quest3.v1'),durable:result.valid?(raw==null?structuredClone(start):JSON.parse(raw)):null};
 }
 function normalizeSave(saved,context){
  const raw=JSON.stringify(saved);
  const result=readSoloTalentSnapshot({catalog,chapters:context.chapters,storage:{
   getItem:key=>key===SOLO_KEY?raw:context.storyRaw,
  }},{system:'talent.roles'});
  return {raw,result};
 }
 const serial=fn=>{const next=queue.then(fn);queue=next.catch(()=>{});return next;};
 async function command(body){
  const chapters=await ready();if(!chapters)return unavailable('chapters_unavailable');
  const context=read(chapters),{result,durable}=context;
  if(!result.valid)return unavailable(result.code);
  const next=structuredClone(result.snapshot);
  if(body.expectedRevision!==next.revision)return {ok:false,code:'revision_conflict'};
  if(body.kind==='choose_branch'){
   if(!BRANCHES.includes(body.branchId)||!soloTrialEligible(next))return {ok:false,code:'not_eligible'};
   next.milestones.push('talent.trial.chosen','talent.trial.chosen:'+body.branchId);
   if(!next.unlockedBranches.includes(body.branchId))next.unlockedBranches.push(body.branchId);
  }else if(body.kind==='learn'){
   try{next.spentPoints=validateAllocation(catalog.nodes,[...next.nodes,body.nodeId],next);}catch{return {ok:false,code:'not_eligible'};}
   next.nodes.push(body.nodeId);
  }else if(body.kind==='set_primary'){
   if(body.branchId!==null&&!next.nodes.includes(body.branchId+'.t5'))return {ok:false,code:'not_eligible'};
   next.primaryRole=body.branchId;
  }else if(body.kind==='set_icon')next.showRoleIcon=body.visible===true;
  else return {ok:false,code:'service_unavailable'};
  if(!Number.isSafeInteger(next.revision+1))return unavailable('revision_exhausted');
  next.revision++;
  // Claims belong to the quest save. Persist the allocation and the actual
  // choice marker, without turning a derived claim into a permanent unlock.
  const saved={...next,milestones:durableMilestones(durable.milestones)};
  if(body.kind==='choose_branch')saved.milestones.push('talent.trial.chosen','talent.trial.chosen:'+body.branchId);
  const committed=normalizeSave(saved,context);
  if(!committed.result.valid)return unavailable(committed.result.code);
  try{storage.setItem(SOLO_KEY,committed.raw);}catch{return {ok:false,code:'storage'};}
  seenSave=true;
  return {ok:true,reqId:body.reqId,snapshot:structuredClone(committed.result.snapshot),events:[]};
 }
 return {catalog:async()=>catalog,state:async()=>{
   const chapters=await ready();if(!chapters)return unavailable('chapters_unavailable');
   const {result}=read(chapters);return result.valid?structuredClone(result.snapshot):unavailable(result.code);
  },
  command:body=>serial(()=>command(body)),practice:()=>serial(async()=>{
   const chapters=await ready();if(!chapters)throw Error('storage');
   const context=read(chapters);
   if(!context.chapters||['storage_unavailable','story_corrupt'].includes(context.result.code))throw Error('storage');
   const next={...newSolo(),level:20,earnedPoints:20,xp:17200,xpTotal:17200,nextXp:null,
    unlockedBranches:[...BRANCHES],milestones:[2,3,4,6].map(n=>`story.${n}.3.claimed`)};
   const committed=normalizeSave(next,context);
   if(!committed.result.valid)throw Error('storage');
   try{storage.setItem(SOLO_KEY,committed.raw);}catch{throw Error('storage');}
   seenSave=true;return structuredClone(committed.result.snapshot);
  })};
}
