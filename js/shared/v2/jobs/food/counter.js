import {clampQuality,freezeData,ruleError,ruleFunction} from '../../econ.js';
import {scoreLog} from '../../jobs_api.js';
import {createJobHost} from '../host.js';
import {eventsHash} from '../score_util.js';
import {checkFoodEvents} from './common.js';
import {canSellFood} from './recipes.js';

const reject=code=>{throw Object.assign(new Error(code),{code});};
const invalid=flag=>freezeData({valid:false,quality:0,flags:[flag],verifiedMinutes:0,orders:[]});
function canonical(value){
  if(Array.isArray(value))return value.map(canonical);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));
  return value;
}

export const createFoodCounterAdapter=ruleFunction(({tables,catalog,plugins}={})=>{
  if(!catalog?.byFood||!tables?.jobs_food?.shopJobs)return ruleError('unavailable');
  const host=createJobHost({tables,plugins}),shopJobs=freezeData(structuredClone(tables.jobs_food.shopJobs));
  let last=null;
  const allowed=(shopType,jobId)=>Object.hasOwn(shopJobs,shopType)&&shopJobs[shopType].includes(jobId)&&host.plugin(jobId)?.group==='food';
  const foodsFor=(jobId,foodIds)=>Array.isArray(foodIds)&&foodIds.length>0&&new Set(foodIds).size===foodIds.length&&
    foodIds.every(id=>Object.hasOwn(catalog.byFood,id)&&catalog.byFood[id].jobId===jobId);
  const menuFor=ruleFunction(({shopType,jobId,soState}={})=>Object.freeze(allowed(shopType,jobId)
    ?catalog.foods.filter(f=>f.jobId===jobId&&canSellFood(catalog,soState,f.id)).map(f=>f.id):[]));
  const makeCounterTask=ruleFunction(({seed,shopType,jobId,foodIds,customers}={})=>{
    if(!allowed(shopType,jobId)||!foodsFor(jobId,foodIds)||!Number.isFinite(customers)||customers<0)return ruleError('invalid_counter_request');
    // Customer flow is not a banquet coOrder and never changes this recipe's
    // grade or wage. The trusted shop host supplies its learned menu here.
    return host.plugin(jobId).makeTask(seed,'chu',{mode:'counter',role:null,foodIds:[...foodIds]});
  });
  const evaluateShift=ruleFunction(({task,events,elapsedS,afkMs=0}={})=>{
    const plugin=host.plugin(task?.jobId),row=tables.jobs.rows.find(r=>r.id===task?.jobId);
    if(!plugin||plugin.group!=='food'||task?.v!==1||task.mode!=='counter'||task.rank!=='chu'||task.role!==null||
      !foodsFor(task.jobId,task.foodIds)||!row||task.durationS!==Math.round(row.shiftMinutes[1]*60)||
      !Array.isArray(task.orders)||task.orders.some(o=>!task.foodIds.includes(o.foodId)))return invalid('invalid_task');
    // Inspect the exact player bytes before G2's diagnostic normalizer can
    // sort or project them. G0/plugin scoring also sees this same raw array.
    const checked=checkFoodEvents(events,task);
    if(checked.ok!==true)return invalid(checked.code??'invalid_log');
    const evaluation=host.evaluate({jobId:task.jobId,task,events,elapsedS,afkMs});
    if(evaluation.valid!==true)return freezeData({...evaluation,orders:[]});
    const generic=scoreLog(tables.jobs,plugin,events,task);
    if(generic.valid!==true)return invalid(generic.flags?.[0]??generic.code??'invalid_log');
    const taskBytes=JSON.stringify(canonical(task)),eventBytes=JSON.stringify(events),hash=eventsHash(events);
    let details;
    if(last?.taskBytes===taskBytes&&last.hash===hash&&last.eventBytes===eventBytes)details=last.details;
    else{
      details=plugin.score(events,task);
      if(details?.valid!==true||!Array.isArray(details.orders))return invalid('invalid_log');
      last={taskBytes,hash,eventBytes,details:freezeData(structuredClone(details))};details=last.details;
    }
    return freezeData({...evaluation,orders:structuredClone(details.orders)});
  });
  // This boundary deliberately throws the four documented order error codes.
  // Wrapping it in ruleFunction would turn rejection into a successful value.
  const serveCustomer=Object.freeze(order=>{
    try{
      const {orderId,foodId,jobId,task,events,elapsedS,afkMs,soState}=order??{};
      const held=task?.orders?.find(o=>o.id===orderId);
      if(!held||held.foodId!==foodId||task.jobId!==jobId||!Object.hasOwn(catalog.byFood,foodId)||catalog.byFood[foodId].jobId!==jobId)reject('unknown_order');
      if(!canSellFood(catalog,soState,foodId))reject('not_learned');
      const scored=evaluateShift({task,events,elapsedS,afkMs});
      if(scored.valid!==true)reject('invalid_log');
      const detail=scored.orders.find(o=>o.orderId===orderId&&o.foodId===foodId);
      if(!detail?.served||detail.completeRecipe!==true)reject('not_served');
      if(!Number.isFinite(detail.quality))reject('invalid_log');
      return clampQuality(tables.economy,detail.quality);
    }catch(error){
      if(['unknown_order','not_learned','not_served','invalid_log'].includes(error?.code))throw error;
      return reject('invalid_log');
    }
  });
  return Object.freeze({menuFor,makeCounterTask,evaluateShift,serveCustomer});
});
