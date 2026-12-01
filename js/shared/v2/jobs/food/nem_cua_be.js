import {definePlugin} from '../../jobs_api.js';
import {clampQuality,freezeData,ruleError,ruleFunction} from '../../econ.js';
import {FOOD_EVENT_LIMITS,checkFoodEvents,foodRandom,foodGrade,foodTaskQuality,makeCue} from './common.js';

const ranks=Object.freeze(['hoc_viec','tho','tho_ca','chu']);
const own=(v,k)=>Object.hasOwn(v,k);
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const clone=v=>structuredClone(v);
const mean=a=>(a[0]+a[1])/2;
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
const hash=v=>{let h=2166136261;for(const b of new TextEncoder().encode(JSON.stringify(canonical(v))))h=Math.imul(h^b,16777619)>>>0;return h.toString(16);};
const seal=t=>{const p={...t.params};delete p.integrity;return hash({...t,params:p});};
const gradeIndex=Object.freeze({miss:0,ok:1,good:2,perfect:3});
const worse=(a,b)=>gradeIndex[a]<gradeIndex[b]?a:b;
const timing=(at,c,l,op)=>{const error=at-c.targetAtMs,w=op.timingWindow;return w?(error>=w.perfect[0]&&error<=w.perfect[1]?'perfect':error>=w.good[0]&&error<=w.good[1]?'good':'miss'):Math.abs(error)<=l.timingTol.perfect?'perfect':Math.abs(error)<=l.timingTol.good?'good':'miss';};
const number=(min,max,integer=false)=>({type:'number',min,max,...(integer?{integer:true}:{})});
const enumeration=values=>({type:'enum',values});
const relative=(v,target)=>target===0?v:(v-target)/target;

// The two paired factories share the envelope/replay implementation here, not
// a second set of economy rules. Task integrity detects accidental task drift;
// the authority must still supply the original server-held task (not a client task).
export const foodRecipeReplay=ruleFunction((events,task,expectedRuleKey)=>{
  const economy=task?.params?.economy;
  const invalid=code=>freezeData({valid:false,quality:clampQuality(economy,0)||.8,flags:[code],orders:[]});
  if(!plain(task)||!plain(task.params)||task.params.integrity!==seal(task)||expectedRuleKey!==undefined&&task.params.ruleKey!==expectedRuleKey)return invalid('altered_food_task');
  const checked=checkFoodEvents(events,task);if(!checked.ok)return invalid(checked.code);
  const {operations,limits,orderMeta}=task.params;
  if(!Array.isArray(operations)||!plain(limits)||!plain(orderMeta))return invalid('invalid_food_plan');
  const cues=new Map(task.cues.map(c=>[c.id,c])),ops=new Map(operations.map(o=>[o.cueId,o]));
  if(ops.size!==operations.length||cues.size!==ops.size)return invalid('invalid_food_plan');
  const states=new Map(task.orders.map(o=>[o.id,{index:0,last:-Infinity,done:new Map(),held:null,paper:null,broken:false,drip:null}]));
  const beats=new Map(),panStates=new Map();let last=-Infinity;
  const mark=(id,g)=>beats.set(id,beats.has(id)?worse(beats.get(id),g):g);
  const measure=(op,e,held,s)=>{
    let g='perfect';
    if(op.metric==='ratio')g=foodGrade(Number((e.payload.value-op.target).toFixed(12)),op.measureTol);
    if(op.metric==='enum'||op.metric==='count')g=e.payload.value===op.target?'perfect':'miss';
    if(op.metric==='gesture'){
      const {dx,dy}=e.payload.value,vertical=op.target==='up'||op.target==='down';
      const direction=vertical?Math.abs(dy)>Math.abs(dx)&&(op.target==='up'?dy<0:dy>0):Math.abs(dx)>Math.abs(dy)&&(op.target==='left'?dx<0:dx>0);
      g=foodGrade({rightDirection:direction,longEnough:Math.hypot(dx,dy)>=limits.minSwipePx},op.measureTol);
    }
    if(op.metric==='duration')g=foodGrade(relative(e.atMs-held.at,op.durationMs),op.measureTol);
    if(op.kind==='high'){
      const progress=(e.atMs-held.at)/op.fullHeatMs;
      g=progress>=limits.fryTarget[0]&&progress<=limits.fryTarget[1]?'perfect':progress>=limits.fryGood[0]&&progress<=limits.fryGood[1]?'good':'miss';
    }
    if(op.kind==='second'){
      const elapsed=held.at-s.done.get(op.bloomCueId);
      g=worse(g,foodGrade(elapsed,op.bloomTol));
    }
    if(op.kind==='drip')g=e.payload.value>=limits.dripIntervalMs[0]&&e.payload.value<=limits.dripIntervalMs[1]?'perfect':'miss';
    if(op.kind==='foam'&&g!=='perfect')g='miss';
    return worse(g,timing(e.atMs,cues.get(op.cueId),limits,op));
  };
  for(const e of events){
    if(e.atMs-last<limits.minActionGapMs)return invalid('food_action_rate');last=e.atMs;
    const op=ops.get(e.payload.cueId),s=states.get(e.payload.orderId),order=task.orders.find(o=>o.id===e.payload.orderId);
    if(!op||!s||!order)return invalid('unknown_food_operation');
    if(e.kind==='paper_replace'){
      if(op.kind!=='paper'||!s.broken||e.atMs-s.last<limits.cueLeadMs||s.held)return invalid('impossible_paper_replace');
      s.broken=false;s.paper='damp';s.last=e.atMs;mark(op.cueId,'miss');continue;
    }
    if(order.steps[s.index]!==op.cueId)return invalid('food_step_order');
    if(op.kind==='fold'&&s.broken)return invalid('broken_food_paper');
    const pan=orderMeta[order.id].pan;
    if(e.kind===op.kind+'_cancel'){
      if(op.mode!=='hold'||!s.held||s.held.cueId!==op.cueId)return invalid('food_cancel_without_hold');
      s.held=null;s.last=e.atMs;mark(op.cueId,'miss');continue;
    }
    if(e.kind===op.kind+'_start'){
      if(!['hold','fire'].includes(op.mode)||s.held)return invalid('food_duplicate_hold');
      if(op.mode==='fire'){
        const current=panStates.get(pan);if(current&&current.kind!==op.kind&&current.orders.size)return invalid('food_pan_heat_conflict');
        const state=current?.kind===op.kind?current:{kind:op.kind,orders:new Set()};state.orders.add(order.id);panStates.set(pan,state);
      }
      s.held={cueId:op.cueId,at:e.atMs,flipped:false};s.last=e.atMs;continue;
    }
    if(e.kind===op.kind+'_flip'){
      if(op.kind!=='high'||!s.held||s.held.flipped||e.atMs-s.held.at<limits.minActionGapMs)return invalid('food_impossible_flip');
      s.held.flipped=true;s.last=e.atMs;continue;
    }
    const ending=e.kind===op.kind+'_end';
    if(op.mode==='hold'||op.mode==='fire'){
      if(!ending||!s.held||s.held.cueId!==op.cueId||e.atMs-s.held.at<limits.minReactionMs)return invalid('food_release_without_hold');
      if(op.kind==='high'&&!s.held.flipped)return invalid('food_missing_flip');
    }else if(e.kind!==op.kind)return invalid('food_operation_kind');
    if(op.kind==='rest'&&e.atMs-s.done.get(op.afterCueId)<limits.restMs)return invalid('food_missing_rest');
    if(op.kind==='collect'){
      const extracted=e.atMs-s.done.get(op.afterCueId),required=op.dropCount*(s.drip??limits.dripTargetMs);
      if(extracted+limits.minActionGapMs<required)return invalid('food_drip_incomplete');
    }
    const g=measure(op,e,s.held,s);mark(op.cueId,g);
    if(op.kind==='paper'){s.paper=e.payload.value;s.broken=s.paper!=='damp';}
    if(op.kind==='fold'&&g==='miss'){
      const {dx,dy}=e.payload.value,d=op.target;
      const right=(d==='up'&&dy<0&&Math.abs(dy)>Math.abs(dx))||(d==='left'&&dx<0&&Math.abs(dx)>Math.abs(dy))||(d==='right'&&dx>0&&Math.abs(dx)>Math.abs(dy));
      if(!right){s.broken=true;s.held=null;s.last=e.atMs;continue;}
    }
    if(op.kind==='drip')s.drip=e.payload.value;
    if(op.mode==='fire')panStates.get(pan)?.orders.delete(order.id);
    s.held=null;s.done.set(op.cueId,e.atMs);s.index++;s.last=e.atMs;
  }
  const counted=task.orders.map(order=>{
    const s=states.get(order.id),lastOp=ops.get(order.steps.at(-1)),served=s.index===order.steps.length;
    const onTime=served&&s.done.get(lastOp.cueId)<=cues.get(lastOp.cueId).targetAtMs+limits.timingTol.good;
    return {orderId:order.id,served,onTime};
  });
  const beatRows=[...beats].map(([cueId,grade])=>({cueId,grade}));
  const total=foodTaskQuality({task,beats:beatRows,orders:counted},economy);if(!Number.isFinite(total.quality))return invalid('invalid_food_quality');
  const orders=task.orders.map(order=>{
    const expected=new Set(order.steps),row=counted.find(o=>o.orderId===order.id),sub={cues:task.cues.filter(c=>expected.has(c.id)),orders:[order],params:{cueWeights:{}}};
    const q=foodTaskQuality({task:sub,beats:beatRows.filter(b=>expected.has(b.cueId)),orders:[row]},economy);
    return {orderId:order.id,foodId:order.foodId,served:row.served,quality:q.quality,completeRecipe:row.served&&orderMeta[order.id].fullRecipe};
  });
  return freezeData({valid:true,quality:total.quality,flags:[],orders,beats:total.beats});
});

export const createFoodRecipePlugin=ruleFunction((id,input,build)=>{
  const {tables,catalog,tuning}=input||{},job=tuning?.jobs?.[id],base=tables?.jobs?.rows?.find(r=>r.id===id),defaults=tuning?.defaults;
  if(!job||!defaults||!base||!catalog?.byFood||!tables?.economy?.quality||typeof build!=='function')return ruleError('food_plugin_inputs_required');
  const data=clone({job,base,defaults,economy:tables.economy,policy:tables.jobs.validation});
  if(!Array.isArray(job.roles)||!job.roles.length||!Number.isFinite(job.cueLeadMs)||job.cueLeadMs<600||!Number.isFinite(defaults.minDurationSlackS)||!Number.isFinite(data.policy?.minReactionMs))return ruleError('invalid_food_tuning');
  const eventLimits=Object.fromEntries(['maxEvents','maxEventBytes','bodyLimit'].map(k=>[k,Math.min(FOOD_EVENT_LIMITS[k],data.job.eventLimits?.[k]??FOOD_EVENT_LIMITS[k])]));
  if(Object.values(eventLimits).some(n=>!Number.isSafeInteger(n)||n<1))return ruleError('invalid_food_limits');
  const ruleKey=hash(data),foods=Object.keys(job.parameters?.foods||{});
  if(!foods.length||foods.some(f=>{const r=catalog.byFood[f]?.recipe;return !r||r.id!=='recipe_'+f||!Array.isArray(r.ingredients)||!r.ingredients.length||!Array.isArray(r.steps)||!r.steps.length;}))return ruleError('food_recipe_required');
  const recipes=clone(Object.fromEntries(foods.map(f=>[f,catalog.byFood[f].recipe])));
  const makeTask=ruleFunction((seed,rank,ctx={})=>{
    const random=foodRandom(seed);if(typeof random!=='function')return ruleError('invalid_seed');
    if(!ranks.includes(rank)||!plain(ctx))return ruleError('invalid_food_context');
    const mode=ctx.mode??'shift',requestedRole=ctx.role??null;
    if(!['shift','counter','lesson'].includes(mode)||requestedRole!==null&&!data.job.roles.includes(requestedRole)||mode==='counter'&&(rank!=='chu'||requestedRole!==null))return ruleError('invalid_food_combination');
    if(ctx.gameHour!==undefined&&(!Number.isFinite(ctx.gameHour)||ctx.gameHour<0||ctx.gameHour>=24)||ctx.weather!==undefined&&(typeof ctx.weather!=='string'||ctx.weather.length>40))return ruleError('invalid_food_context');
    if(ctx.foodIds!==undefined&&(!Array.isArray(ctx.foodIds)||!ctx.foodIds.length||new Set(ctx.foodIds).size!==ctx.foodIds.length||ctx.foodIds.some(f=>!foods.includes(f))))return ruleError('invalid_food_selection');
    const role=mode==='lesson'?null:requestedRole,r=ranks.indexOf(rank),durationS=mode==='lesson'?data.job.lesson.durationS:Math.round(60*(data.base.shiftMinutes[0]+(data.base.shiftMinutes[1]-data.base.shiftMinutes[0])*r/3));
    const minimum=mode==='lesson'?data.job.lesson.minDurationS:durationS-data.defaults.minDurationSlackS;
    const limits={cueLeadMs:data.job.cueLeadMs,minDurationS:minimum,minReactionMs:data.policy.minReactionMs,minActionGapMs:data.policy.minIntervalStddevMs+1,
      timingTol:{perfect:data.job.cueLeadMs/4,good:data.job.cueLeadMs},ratioTol:data.job.beats.find(b=>b.id==='ratio').tol,
      controls:data.job.controls,gauges:data.job.gauges,loop:data.job.loop,gradeValues:data.defaults.gradeValues,qualityWeights:data.defaults.qualityWeights};
    const task={v:1,jobId:id,seed,rank,mode,role,foodIds:[],durationS,orders:[],cues:[],params:{ruleKey,economy:{quality:data.economy.quality},limits,eventLimits:clone(eventLimits),eventSchemas:{},operations:[],orderMeta:{},recipes,
      context:{gameHour:ctx.gameHour??null,weather:ctx.weather??null},lesson:{money:data.defaults.lessonMoney,xp:data.defaults.lessonXp,durationS:data.job.lesson.durationS,minDurationS:data.job.lesson.minDurationS},cueWeights:{}}};
    let gapIndex=0;
    const helper={task,random,job:data.job,ctx,rankIndex:r,recipes,
      addOrder(meta){const order={id:'o'+(meta.rollIndex??task.orders.length+1),foodId:meta.foodId,stationIds:[],steps:[]};task.orders.push(order);task.params.orderMeta[order.id]={orderId:order.id,...meta};return order;},
      add(order,definition){const cueId='c'+(task.params.operations.length+1),op={cueId,orderId:order.id,...definition};task.params.operations.push(op);order.steps.push(cueId);if(!order.stationIds.includes(op.stationId))order.stationIds.push(op.stationId);return op;},
      gap:()=>Math.round(data.job.cueLeadMs/4+(gapIndex++%2)*data.policy.minIntervalStddevMs*4+random()*data.policy.minIntervalStddevMs)};
    const error=build(helper);if(error?.ok===false)return error;
    task.foodIds=[...new Set(task.orders.map(o=>o.foodId))];
    for(const op of task.params.operations){
      const targetAtMs=Math.round(op.targetAtMs),start=op.startAtMs===undefined?targetAtMs:Math.round(op.startAtMs);op.targetAtMs=targetAtMs;if(op.startAtMs!==undefined)op.startAtMs=start;if(op.flipAtMs!==undefined)op.flipAtMs=Math.round(op.flipAtMs);
      const cue=makeCue({id:op.cueId,orderId:op.orderId,stationId:op.stationId,kind:op.kind,visibleAtMs:Math.max(0,op.visibleAtMs??start-limits.cueLeadMs),targetAtMs,tol:clone(op.cueTol??limits.timingTol)});
      if(!cue.id||cue.targetAtMs>durationS*1000)return ruleError('food_task_budget');task.cues.push(cue);
      const schema=(kind,value)=>{const old=task.params.eventSchemas[kind];if(old){if(!old.cueKinds.includes(op.kind))old.cueKinds.push(op.kind);return;}task.params.eventSchemas[kind]={cueKinds:[op.kind],...(value?{value}:{} )};};
      if(op.mode==='hold'||op.mode==='fire'){
        schema(op.kind+'_start');schema(op.kind+'_end',op.metric==='gesture'?{type:'object',fields:{dx:number(-2048,2048),dy:number(-2048,2048)}}:null);
        if(op.mode==='hold')schema(op.kind+'_cancel');if(op.flipAtMs!==undefined)schema(op.kind+'_flip');
      }else schema(op.kind,op.valueSchema);
      if(op.kind==='paper')schema('paper_replace');
    }
    if(task.cues.length===0||task.cues.length>task.params.eventLimits.maxEvents)return ruleError('food_task_budget');
    task.params.integrity=seal(task);return freezeData(task);
  });
  return definePlugin({id,group:'food',roles:clone(data.job.roles),makeTask,score:ruleFunction((events,task)=>foodRecipeReplay(events,task,ruleKey)),minDurationS:ruleFunction(task=>task?.jobId===id&&task.params?.ruleKey===ruleKey&&task.params.integrity===seal(task)?task.params.limits.minDurationS:ruleError('altered_food_task'))});
});

function buildNem(h){
  const {task,job,ctx,random}=h,l=task.params.limits,p=job.parameters;
  const full=task.mode==='lesson'||task.rank!=='hoc_viec'&&task.role===null;
  if(task.mode!=='lesson'&&task.rank==='hoc_viec'&&task.role!==null&&!task.role.startsWith('cuon'))return ruleError('invalid_food_role');
  let count=task.mode==='lesson'?1:Math.ceil(task.durationS/(job.lesson.durationS/2));
  if(ctx.coOrder!==undefined&&ctx.coOrder!==false){
    if(task.rank!=='tho_ca'||task.mode==='lesson')return ruleError('invalid_co_order');
    const band=job.ranks.tho_ca.rolls;
    count=ctx.coOrder===true?band[0]+Math.floor(random()*(band[1]-band[0]+1)):ctx.coOrder;
    if(!Number.isInteger(count)||count<band[0]||count>band[1])return ruleError('invalid_co_order');
  }
  Object.assign(l,{restMs:p.restMs,pans:task.rank==='tho_ca'?job.ranks.tho_ca.pans:1,minSwipePx:job.beats.find(b=>b.id==='fold').minSwipePx,foldDirections:p.foldDirections,cutsPerRoll:p.cutsPerRoll,
    lowColourTarget:job.ramps.FRY.keys[1][0],fryTarget:job.beats.find(b=>b.id==='fry2').targetRange,fryGood:[job.ramps.FRY.keys[1][0],job.ramps.FRY.keys[3][0]],mixComponentIds:p.mixComponentIds});
  const prep=[],lows=[],rests=[],highs=[],finish=[];
  for(let n=0;n<count;n++){
    const seat=n%2===0?'cuon_a':'cuon_b';if(task.role?.startsWith('cuon')&&task.role!==seat)continue;
    const weights=p.mixComponentIds.map(()=>1+random()),sum=weights.reduce((a,b)=>a+b,0),ratios=weights.map(v=>Math.round(v/sum*10000)/10000);
    const order=h.addOrder({foodId:'nem_cua_be',rollIndex:n+1,seat,pan:n%l.pans,fullRecipe:full,preFilled:!full,ratioTargets:ratios,recipeId:'recipe_nem_cua_be'});
    const add=(stageId,kind,mode,metric,stationId,extra={})=>h.add(order,{stageId,kind,mode,metric,stationId,gapMs:h.gap(),...extra});
    if(full||task.role==='tron'){
      if(task.rank==='tho_ca'||task.mode==='lesson')prep.push(add('chon','crab','tap','enum','chon_hai_san',{target:Math.floor(random()*3),valueSchema:number(0,2,true)}));
      for(let i=0;i<ratios.length;i++)prep.push(add('tron','ratio','tap','ratio','cuon_nem',{target:ratios[i],componentId:p.mixComponentIds[i],measureTol:l.ratioTol,cueTol:l.ratioTol,valueSchema:number(0,1)}));
    }
    if(full||task.role?.startsWith('cuon')||task.role===null&&task.rank==='hoc_viec'){
      prep.push(add('trai','paper','tap','enum','cuon_nem',{target:'damp',valueSchema:enumeration(['damp','dry','soaked'])}));
      for(const direction of p.foldDirections)prep.push(add('cuon','fold','hold','gesture','cuon_nem',{target:direction,durationMs:l.cueLeadMs,measureTol:job.beats.find(b=>b.id==='fold').tol,cueTol:job.beats.find(b=>b.id==='fold').tol}));
    }
    if(full||task.role==='ran'){
      const low=add('ran1','low','fire','duration','ran_nem',{durationMs:p.restMs,measureTol:l.ratioTol});lows.push(low);
      const rest=add('nghi','rest','tap','none','ran_nem',{afterCueId:low.cueId});rests.push(rest);
      const high=add('ran2','high','fire','duration','ran_nem',{fullHeatMs:p.restMs/2,durationMs:p.restMs/2*mean(l.fryTarget)});highs.push(high);
      finish.push(add('bay','cut','tap','count','ran_nem',{target:p.cutsPerRoll,valueSchema:number(0,p.cutsPerRoll,true)}));
      finish.push(add('bay','serve','tap','none','ran_nem'));
    }else prep.push(add('bay','handoff','tap','none','cuon_nem'));
  }
  const schedule=(slack=0)=>{
    let now=l.cueLeadMs;
    for(const op of prep){now+=op.gapMs+slack;if(op.mode==='hold'){op.startAtMs=now;now+=op.durationMs;}op.targetAtMs=now;}
    const fryStart=now+l.cueLeadMs;
    for(const [i,op]of lows.entries()){op.startAtMs=fryStart+i*(l.cueLeadMs/4+l.minActionGapMs);op.targetAtMs=op.startAtMs+op.durationMs;}
    for(const [i,op]of rests.entries())op.targetAtMs=lows[i].targetAtMs+p.restMs;
    const highStart=Math.max(now,...rests.map(o=>o.targetAtMs))+l.cueLeadMs;
    for(const [i,op]of highs.entries()){op.startAtMs=highStart+i*(l.cueLeadMs/4+l.minActionGapMs);op.flipAtMs=op.startAtMs+op.durationMs/2;op.targetAtMs=op.startAtMs+op.durationMs;op.timingWindow={perfect:l.fryTarget.map(v=>op.fullHeatMs*v-op.durationMs),good:l.fryGood.map(v=>op.fullHeatMs*v-op.durationMs)};}
    now=Math.max(now,...highs.map(o=>o.targetAtMs));for(const op of finish){now+=op.gapMs;op.targetAtMs=now;}
    return now;
  };
  const end=schedule(),slack=Math.max(0,(l.minDurationS*1000+l.cueLeadMs-end)/Math.max(1,prep.length));
  if(!prep.length&&end<l.minDurationS*1000){const extra=l.minDurationS*1000+l.cueLeadMs-end;for(const op of [...lows,...rests,...highs,...finish]){op.targetAtMs+=extra;if(op.startAtMs!==undefined)op.startAtMs+=extra;if(op.flipAtMs!==undefined)op.flipAtMs+=extra;}}
  else schedule(slack);
}

export const createNemCuaBePlugin=ruleFunction(input=>createFoodRecipePlugin('nem_cua_be',input,buildNem));
