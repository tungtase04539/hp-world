import {freezeData,ruleError,ruleFunction} from '../../econ.js';
import {confirmEntry,FOOD_STAMPS,validateSoEntry} from '../../so.js';
import {canonicalFoodId} from './catalog.js';

const time=n=>Number.isSafeInteger(n)&&n>=0;
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const npc=s=>typeof s==='string'&&/^[a-z][a-z0-9_]*$/.test(s);
const stages=freezeData(['find','taste','learn']);
const kinds=freezeData(['find','taste','cook']);
function entryValid(e){
  if(validateSoEntry(e)!==true)return false;
  const stamps=e.stamps??{};
  if(e.state==='seen_unconfirmed'&&Object.keys(stamps).length)return false;
  let previous=0,missing=false;
  for(const key of FOOD_STAMPS){
    if(stamps[key]===undefined){missing=true;continue;}
    if(missing||!time(stamps[key])||stamps[key]<previous)return false;
    previous=stamps[key];
  }
  return true;
}
function stateValid(state){
  return object(state)&&object(state.entries)&&Object.entries(state.entries).every(([id,e])=>id===e?.id&&validateSoEntry(e)===true&&(e.page!=='am_thuc'||entryValid(e)));
}
function foodFor(catalog,id){
  const canonical=canonicalFoodId(id,catalog?.idMap);
  const f=canonical&&catalog?.byFood?.[canonical];
  return f&&f.id===canonical&&f.recipe?.learnEntry===f.soId&&npc(f.teacher)&&(f.seller===null||npc(f.seller))?f:null;
}
export const canSellFood=Object.freeze((catalog,state,id)=>{
  try{
    const f=foodFor(catalog,id),e=f&&state?.entries?.[f.soId];
    return !!(f&&e?.id===f.soId&&e.state==='confirmed'&&entryValid(e)&&FOOD_STAMPS.every(k=>time(e.stamps?.[k])));
  }catch{return false;}
});

// This reducer consumes trusted proof; its verified flag is not authentication.
export const advanceRecipeLearning=ruleFunction((catalog,state,ev)=>{
  if(!object(ev)||Reflect.ownKeys(ev).length!==5||!['foodId','stage','npcId','atMs','verified'].every(k=>Object.hasOwn(ev,k)))return ruleError('invalid_recipe_proof');
  const index=stages.indexOf(ev.stage),f=foodFor(catalog,ev.foodId);
  if(!f)return ruleError('unknown_food');
  if(index<0||ev.verified!==true||!time(ev.atMs)||!npc(ev.npcId))return ruleError('invalid_recipe_proof');
  if(ev.stage==='learn'?ev.npcId!==f.teacher:f.seller!==null&&ev.npcId!==f.seller)return ruleError('recipe_npc_mismatch');
  if(!stateValid(state))return ruleError('invalid_recipe_state');
  const e=state.entries[f.soId];
  if(e&&e.id!==f.soId)return ruleError('invalid_recipe_state');
  const stamp=FOOD_STAMPS[index];
  if(time(e?.stamps?.[stamp]))return freezeData({ok:true,state:structuredClone(state),replayed:true});
  if(index>0&&(e?.state!=='confirmed'||FOOD_STAMPS.slice(0,index).some(k=>!time(e?.stamps?.[k]))))return ruleError('recipe_stage_required');
  const previous=index?e.stamps[FOOD_STAMPS[index-1]]:0;
  if(ev.atMs<previous)return ruleError('recipe_time_backwards');
  const confirmed=confirmEntry(state,f.soId,{kind:kinds[index],stamp,atMs:ev.atMs,serverConfirmed:true});
  if(confirmed?.ok===false)return confirmed;
  const next=structuredClone(state);
  next.entries[f.soId]={...next.entries[f.soId],...confirmed.entries[f.soId]};
  return freezeData({ok:true,state:next,replayed:false});
});
