import {unlocked} from '../../shared/talent/core.js';
export const BRANCHES = ['trade','drive','craft','social','river','heritage','sport','arts'];
export const SOLO_KEY = 'hp3d.talents.solo.v1';
export function validateCatalog(catalog) {
 if(catalog?.apiVersion!==1 || catalog.catalogVersion!=='talent-1' || catalog.nodes?.length!==40) throw Error('service_unavailable');
 const ids=new Set();
 for(const n of catalog.nodes) {
  if(!BRANCHES.includes(n.branchId)||n.id!==`${n.branchId}.t${n.tier}`||![1,2,3,4,5].includes(n.tier)||ids.has(n.id)||!Array.isArray(n.requires)||!Array.isArray(n.effects)||!n.name?.vi||!n.name?.en||!n.description?.vi||!n.description?.en) throw Error('service_unavailable');
  ids.add(n.id);
 }
 return catalog;
}
export function validateSnapshot(s) {
 if(s?.apiVersion!==1||s.catalogVersion!=='talent-1'||!Number.isSafeInteger(s.revision)||s.revision<0||!Number.isInteger(s.level)||s.level<0||s.level>20||s.earnedPoints!==s.level||!Number.isInteger(s.spentPoints)||s.spentPoints<0||s.spentPoints>s.earnedPoints||!Number.isFinite(s.serverNow)||!Array.isArray(s.nodes)||!Array.isArray(s.milestones)||!Array.isArray(s.unlockedBranches))throw Error('service_unavailable');
 return s;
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
 return {apiVersion:1,catalogVersion:'talent-1',revision:0,serverNow:0,level:0,xp:0,xpTotal:0,mastery:0,masteryRewards:[],nextXp:100,earnedPoints:0,spentPoints:0,unlockedBranches:[],nodes:[],milestones:[],primaryRole:null,showRoleIcon:true,daily:{vnDay:'',xp:0,eligibleSeconds:0},respec:null,rank:{}};
}
// The host supplies the local practice authority. This module never grants online progress.
export function createSoloAdapter(storage,catalog,initial=newSolo()) {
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
