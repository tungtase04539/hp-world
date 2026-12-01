import {BRANCHES,validateCatalog as validateCoreCatalog,validateAllocation,unlocked,v2ChapterMilestone} from '../../shared/talent/core.js';
import {talentParams} from '../../shared/talent/v2.js';
import {chapterClaims} from '../../shared/v2/story/side_arcs.js';
import {createTutorialSolo,SOLO_SAVE_KEY} from '../../quest3_solo_tutorial.js';

export const SOLO_TALENT_SNAPSHOT_VERSION=1;
export const SOLO_KEY='hp3d.talents.solo.v1';
export function validateCatalog(catalog) {
 if(catalog?.apiVersion!==1||catalog.catalogVersion!=='talent-1'||catalog.nodes?.length!==40)throw Error('service_unavailable');
 const ids=new Set();
 for(const n of catalog.nodes){
  if(!BRANCHES.includes(n.branchId)||n.id!==`${n.branchId}.t${n.tier}`||![1,2,3,4,5].includes(n.tier)||ids.has(n.id)||!Array.isArray(n.requires)||!Array.isArray(n.effects)||!n.name?.vi||!n.name?.en||!n.description?.vi||!n.description?.en)throw Error('service_unavailable');
  ids.add(n.id);
 }
 return catalog;
}
export function validateSnapshot(s) {
 if(s?.apiVersion!==1||s.catalogVersion!=='talent-1'||!Number.isSafeInteger(s.revision)||s.revision<0||!Number.isInteger(s.level)||s.level<0||s.level>20||s.earnedPoints!==s.level||!Number.isInteger(s.spentPoints)||s.spentPoints<0||s.spentPoints>s.earnedPoints||!Number.isFinite(s.serverNow)||!Array.isArray(s.nodes)||!Array.isArray(s.milestones)||!Array.isArray(s.unlockedBranches))throw Error('service_unavailable');
 return s;
}
export function newSolo() {
 return {apiVersion:1,catalogVersion:'talent-1',revision:0,serverNow:0,level:0,xp:0,xpTotal:0,mastery:0,masteryRewards:[],nextXp:100,earnedPoints:0,spentPoints:0,unlockedBranches:[],nodes:[],milestones:[],primaryRole:null,showRoleIcon:true,daily:{vnDay:'',xp:0,eligibleSeconds:0},respec:null,rank:{}};
}
export const soloTrialEligible=s=>!!s&&!s.milestones.includes('talent.trial.chosen')&&
 (s.milestones.includes('story.1.3.claimed')||s.milestones.includes(v2ChapterMilestone(0)));
const freeze=(value,seen=new WeakSet())=>{
 if(value&&typeof value==='object'&&!seen.has(value)){seen.add(value);Object.values(value).forEach(v=>freeze(v,seen));Object.freeze(value);}
 return value;
};
// Derived v2 claims are always read from the quest envelope, never the talent save.
export const durableMilestones=milestones=>milestones.filter(m=>!m.startsWith('v2.')&&!m.startsWith('v2story.'));
const failure=code=>freeze({version:SOLO_TALENT_SNAPSHOT_VERSION,valid:false,code,revision:null,claimIdentity:null,snapshot:null,params:{}});

/**
 * Synchronous, detached read. `chapters` must be the authored chapters prepared by
 * G18 loadV2Story. `initial` is used only when the talent key is absent. No fetch,
 * provider, save, clock sample or browser-global storage fallback occurs here.
 * revision identifies the allocation; claimIdentity identifies the sorted set of
 * verified final claims. Consumers caching params need both, and must check valid.
 */
export function readSoloTalentSnapshot(options,target) {
 let catalog,chapters,initial,storage;
 try{({storage}=options??{});catalog=structuredClone(options?.catalog);chapters=structuredClone(options?.chapters);initial=structuredClone(options?.initial??newSolo());}
 catch{return failure('inputs_unavailable');}
 try{validateCatalog(catalog);validateCoreCatalog(catalog.nodes);}catch{return failure('catalog_unavailable');}
 let claims;
 try{
  if(!Array.isArray(chapters)||!chapters.length||new Set(chapters.map(c=>c.id)).size!==chapters.length||chapters.some(c=>
   typeof c.id!=='string'||!Number.isInteger(c.chapter)||c.chapter<0||c.chapter>6||!Array.isArray(c.scenes)||!c.scenes.length||
   !Array.isArray(c.unlocks?.talentBranch)))throw Error();
  claims=chapterClaims(chapters);
 }catch{return failure('chapters_unavailable');}
 try{if(!target||typeof target!=='object'||Array.isArray(target)||Object.keys(target).length!==1||
  !['jobId','system'].some(k=>Object.hasOwn(target,k)&&typeof target[k]==='string'&&target[k].length))return failure('invalid_target');}
 catch{return failure('invalid_target');}
 let talentRaw,storyRaw;
 try{
  if(typeof storage?.getItem!=='function')throw Error();
  talentRaw=storage.getItem(SOLO_KEY);storyRaw=storage.getItem(SOLO_SAVE_KEY);
 }catch{return failure('storage_unavailable');}
 let snapshot;
 try{
  if(talentRaw!=null&&typeof talentRaw!=='string')throw Error();
  snapshot=talentRaw==null?initial:JSON.parse(talentRaw);
  validateSnapshot(snapshot);
  if(!snapshot.milestones.every(m=>typeof m==='string')||!snapshot.unlockedBranches.every(b=>BRANCHES.includes(b)))throw Error();
 }catch{return failure('talent_corrupt');}
 let story,corrupt=false;
 try{
  if(storyRaw!=null&&typeof storyRaw!=='string'||storyRaw==='')throw Error();
  story=createTutorialSolo({storage:{getItem:key=>key===SOLO_SAVE_KEY?storyRaw:null},
   onQuota:event=>{if(event.reason==='corrupt')corrupt=true;}}).state;
  if(corrupt)throw Error();
 }catch{return failure('story_corrupt');}
 const claimed=new Set(Object.values(story.quests).filter(p=>p?.status==='claimed'&&typeof p.questId==='string').map(p=>p.questId));
 const verified=[];
 const milestones=durableMilestones(snapshot.milestones),hasSavedV2=milestones.length!==snapshot.milestones.length;
 for(let n=1;n<=6;n++)if(claimed.has(`story.${n}.3`)){
  const milestone=`story.${n}.3.claimed`;milestones.push(milestone);verified.push(milestone);
 }
 for(const claim of claims)if(claimed.has(claim.lastQuestId)){
  const chapter=chapters.find(c=>c.id===claim.chapter);
  milestones.push(v2ChapterMilestone(chapter.chapter));
  if(claim.legacyMilestone)milestones.push(claim.legacyMilestone);
  verified.push(claim.milestone);
 }
 snapshot.milestones=[...new Set(milestones)];
 // Old solo choices did not store the branch-specific marker. Retain their
 // durable choice branches, but never infer a choice from a saved v2 claim.
 const legacyChoice=!hasSavedV2&&snapshot.milestones.includes('talent.trial.chosen')&&
  !snapshot.milestones.some(m=>m.startsWith('talent.trial.chosen:'));
 // Preserve the existing explicit 20-point practice save, including saves made
 // before this reader existed. Its all-branch unlock is already durable input.
 const practice=!hasSavedV2&&snapshot.level===20&&snapshot.xp===17200&&snapshot.xpTotal===17200&&snapshot.nextXp===null&&
  [2,3,4,6].every(n=>snapshot.milestones.includes(`story.${n}.3.claimed`))&&BRANCHES.every(b=>snapshot.unlockedBranches.includes(b));
 const branches=unlocked(snapshot.milestones);
 snapshot.unlockedBranches=practice?[...BRANCHES]:
  BRANCHES.filter(b=>branches.includes(b)||(legacyChoice&&snapshot.unlockedBranches.includes(b)));
 try{if(validateAllocation(catalog.nodes,snapshot.nodes,snapshot)!==snapshot.spentPoints)throw Error();}
 catch{return failure('allocation_invalid');}
 return freeze({version:SOLO_TALENT_SNAPSHOT_VERSION,valid:true,code:talentRaw==null?'fresh':'ok',
  revision:snapshot.revision,claimIdentity:JSON.stringify([...new Set(verified)].sort()),snapshot,
  params:structuredClone(talentParams(snapshot.nodes,target))});
}
