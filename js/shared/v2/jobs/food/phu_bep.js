import {definePlugin} from '../../jobs_api.js';
import {clampQuality,freezeData,ruleError,ruleFunction} from '../../econ.js';
import {canonicalFoodId} from './catalog.js';
import {FOOD_EVENT_LIMITS,checkFoodEvents,foodGrade,foodRandom,foodTaskQuality,makeCue} from './common.js';

const ranks=['hoc_viec','tho','tho_ca','chu'];
const roles=['phu_bep','dau_bep','bung'];
const prepOps=['scrub','prepare','leaf','cut','ingredient'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const timing=(at,s)=>foodGrade(at-s.targetAtMs,s.tol);
const num=(min,max,integer=false)=>({type:'number',min,max,...(integer?{integer:true}:{})});
const enumeration=values=>({type:'enum',values:[...new Set(values)]});
const bad=(economy,code)=>freezeData({valid:false,quality:clampQuality(economy,0),flags:[code],orders:[]});

// These helpers also serve the paired tea plugin. They operate on saved tasks;
// none of the replay paths calls a factory or re-samples its seed.
export const foodPairTools=freezeData({
 ranks:[...ranks],same:Object.freeze(same),
 context: Object.freeze((ctx,jobRoles,rank)=>{
  if(!record(ctx))return ruleError('invalid_context');
  const mode=ctx.mode??'shift',asked=ctx.role??null;
  if(!['shift','counter','lesson'].includes(mode)||asked!==null&&!jobRoles.includes(asked)||mode==='counter'&&(rank!=='chu'||asked!==null)||ctx.coOrder!==undefined&&typeof ctx.coOrder!=='boolean'||ctx.gameHour!==undefined&&(!Number.isFinite(ctx.gameHour)||ctx.gameHour<0||ctx.gameHour>=24)||ctx.weather!==undefined&&(typeof ctx.weather!=='string'||! /^[a-z_]{1,32}$/.test(ctx.weather)))return ruleError('invalid_context');
  return {mode,role:mode==='lesson'?null:asked,coOrder:ctx.coOrder??false,gameHour:ctx.gameHour??null,weather:ctx.weather??'clear'};
 }),
 foods:Object.freeze((catalog,jobId,ids)=>{
  if(ids===undefined)return catalog.foods.filter(f=>f.jobId===jobId).map(f=>f.id);
  if(!Array.isArray(ids)||!ids.length)return ruleError('invalid_foods');
  const canonical=ids.map(id=>canonicalFoodId(id,catalog.idMap));
  return new Set(canonical).size!==canonical.length||canonical.some(id=>!id||catalog.byFood[id]?.jobId!==jobId)?ruleError('invalid_foods'):canonical;
 }),
 schema:Object.freeze((kinds,value)=>({cueKinds:kinds,...(value===undefined?{}:{value})})),
 checkTask:Object.freeze((events,task,jobId)=>{
  const raw=checkFoodEvents(events,task);if(!raw.ok)return raw;
  if(task.v!==1||task.jobId!==jobId||!ranks.includes(task.rank)||!['shift','lesson','counter'].includes(task.mode)||!Array.isArray(task.foodIds)||!task.foodIds.length||!record(task.params)||task.params.api!=='g4c-1'||!Array.isArray(task.params.plan)||task.params.plan.length!==task.cues.length||task.params.durationS!==task.durationS||!Number.isFinite(task.params.minDurationS)||task.params.minDurationS<0||task.params.minDurationS>=task.durationS||task.mode==='lesson'&&(task.role!==null||task.orders.length!==1)||!Number.isFinite(task.params.leadMs)||task.params.leadMs<600)return ruleError('invalid_food_plan');
  const cues=new Map(task.cues.map(c=>[c.id,c])),orderIds=new Set(task.orders.map(o=>o.id)),seen=new Set();
  for(const s of task.params.plan){const c=cues.get(s.cueId);
   if(!c||seen.has(s.cueId)||!orderIds.has(s.orderId)||c.orderId!==s.orderId||c.stationId!==s.stationId||c.kind!==s.op||c.visibleAtMs!==s.visibleAtMs||c.targetAtMs!==s.targetAtMs||!same(c.tol,s.tol)||!Number.isFinite(s.startAtMs)||s.startAtMs<s.visibleAtMs+task.params.reactionFloorMs||s.targetAtMs<s.startAtMs||s.targetAtMs-s.visibleAtMs<task.params.leadMs||!Number.isFinite(s.deadlineMs)||s.deadlineMs<s.targetAtMs||!task.foodIds.includes(task.orders.find(o=>o.id===s.orderId).foodId))return ruleError('invalid_food_plan');
   seen.add(s.cueId);
  }
  let left=0;for(let right=0;right<events.length;right++){while(events[right].atMs-events[left].atMs>=task.params.leadMs)left++;if(right-left+1>task.params.maxBurstActions)return ruleError('food_action_rate');}
  return {ok:true};
 }),
 quality:Object.freeze((task,grades,states)=>{
  const observations=task.orders.map(o=>({orderId:o.id,served:states[o.id].served,onTime:states[o.id].served&&states[o.id].finishedAtMs<=o.dueAtMs}));
  const beats=Object.entries(grades).map(([cueId,grade])=>({cueId,grade}));
  const economy={quality:task.params.qualityBounds};
  const total=foodTaskQuality({task,beats,orders:observations},economy);
  const orders=task.orders.map(o=>{
   const subset={...task,orders:[o],cues:task.cues.filter(c=>c.orderId===o.id)};
   const q=foodTaskQuality({task:subset,beats:beats.filter(b=>subset.cues.some(c=>c.id===b.cueId)),orders:observations.filter(s=>s.orderId===o.id)},economy);
   return {orderId:o.id,foodId:o.foodId,served:states[o.id].served,quality:q.quality,completeRecipe:states[o.id].served&&o.fullRecipe&&!states[o.id].npcAssigned};
  });
  return {quality:total.quality,orders,beats:total.beats};
 }),
 finishTask:Object.freeze((task,plan)=>{
  for(const s of plan){s.startAtMs=Math.round(s.startAtMs);s.targetAtMs=Math.round(s.targetAtMs);s.visibleAtMs=s.startAtMs-task.params.leadMs;s.deadlineMs=Math.round(s.deadlineMs);}
  task.params.plan=plan;
  task.cues=plan.map(s=>makeCue({id:s.cueId,orderId:s.orderId,stationId:s.stationId,kind:s.op,visibleAtMs:s.visibleAtMs,targetAtMs:s.targetAtMs,tol:s.tol}));
  task.orders.forEach(o=>{const own=plan.filter(s=>s.orderId===o.id);o.stationIds=[...new Set(own.map(s=>s.stationId))];o.issuedAtMs=0;o.dueAtMs=own.at(-1).targetAtMs;});
  return freezeData(task);
 }),
 invalid: Object.freeze(bad)
});

function kitchenInput({tables,catalog,tuning}={}){
 const j=tuning?.jobs?.phu_bep,defaults=tuning?.defaults,row=tables?.jobs?.rows?.find(r=>r.id==='phu_bep');
 if(!j||!defaults||!row||!catalog?.foods?.length||!same(j.roles,roles)||!j.parameters?.heatLevels?.length||!j.parameters?.platingSlots||!j.parameters?.cutPitchMm||!j.ranks?.tho?.burners||!j.ranks?.tho_ca?.npcHelpers||!j.ranks?.tho_ca?.burners||!j.beats?.find(b=>b.id==='cut')||!j.beats.find(b=>b.id==='cook')||!j.beats.find(b=>b.id==='plate')||!tables.economy?.quality)return ruleError('invalid_phu_bep_tuning');
 const copy=structuredClone({tables,catalog,tuning});freezeData(copy);return copy;
}
function makeKitchenTask(input,seed,rank,ctx){
 const {tables,catalog,tuning}=input,j=tuning.jobs.phu_bep,random=foodRandom(seed),r=ranks.indexOf(rank);
 if(typeof random!=='function'||r<0)return ruleError('invalid_seed_or_rank');
 const context=foodPairTools.context(ctx,roles,rank);if(context.ok===false)return context;
 if(rank==='hoc_viec'&&context.mode!=='lesson'&&context.role!==null&&context.role!=='phu_bep')return ruleError('unsupported_role_rank');
 const choices=foodPairTools.foods(catalog,'phu_bep',ctx.foodIds);if(choices.ok===false)return choices;
 if(context.mode==='lesson'&&ctx.foodIds!==undefined&&choices.length!==1)return ruleError('one_lesson_food_required');
 const row=tables.jobs.rows.find(j=>j.id==='phu_bep'),durationS=context.mode==='lesson'?j.lesson.durationS:Math.round(60*(row.shiftMinutes[0]+(row.shiftMinutes[1]-row.shiftMinutes[0])*r/(ranks.length-1)));
 const leadMs=Math.max(tuning.defaults.cueLeadMs,j.cueLeadMs),minDurationS=durationS-tuning.defaults.minDurationSlackS;
 if(!Number.isFinite(leadMs)||leadMs<600||!Number.isFinite(durationS)||minDurationS<=0)return ruleError('invalid_duration');
 const isLesson=context.mode==='lesson',role=context.role,prepOnly=!isLesson&&(role==='phu_bep'||rank==='hoc_viec'),runnerOnly=!isLesson&&role==='bung';
 const full=isLesson||context.mode==='counter'||role===null&&r>=2;
 const burners=prepOnly||runnerOnly?0:r>=2?j.ranks.tho_ca.burners:j.ranks.tho.burners;
 const peak=context.gameHour!==null&&row.peakHours.some(([a,b])=>context.gameHour>=a&&context.gameHour<b);
 const count=isLesson?1:peak?j.parameters.ticketCount[1]:Math.min(j.parameters.ticketCount[1],j.parameters.ticketCount[0]+r+1);
 const cutTol=structuredClone(j.beats.find(b=>b.id==='cut').tol),cookTol=j.beats.find(b=>b.id==='cook').tol,plateTol=j.beats.find(b=>b.id==='plate').tol;
 const selected=ctx.foodIds===undefined?choices[Math.floor(random()*choices.length)]:choices[0];
 const params={api:'g4c-1',durationS,minDurationS,leadMs,reactionFloorMs:tables.jobs.validation.minReactionMs,eventLimits:structuredClone(j.eventLimits||FOOD_EVENT_LIMITS),qualityBounds:structuredClone(tables.economy.quality),
  heatLevels:[...j.parameters.heatLevels],zones:j.parameters.platingSlots[1],maxBurstActions:j.parameters.platingSlots[1]+2,slotCount:j.parameters.platingSlots[1],cutPitchMm:structuredClone(j.parameters.cutPitchMm),guideScale:j.parameters.guideScale,
  burners,npcHelpers:!isLesson&&context.mode!=='counter'&&rank==='tho_ca'&&role===null?j.ranks.tho_ca.npcHelpers:0,lesson:structuredClone(j.lesson),conditions:context,
  ui:{gauges:structuredClone(j.gauges),controls:structuredClone(j.controls),stations:structuredClone(j.stationIds),ingredients:structuredClone(tuning.ingredients),name:structuredClone(row.name)},eventSchemas:{}};
 const task={v:1,jobId:'phu_bep',seed,rank,mode:context.mode,role,foodIds:[],durationS,orders:[],cues:[],params};
 const rows=[],plan=[];let serial=0;
 const step=(o,op,stationId,extra={})=>({cueId:'c'+(++serial),orderId:o.id,stationId,op,spanMs:0,tol:structuredClone(cutTol),...extra});
 for(let i=0;i<count;i++){
  const f=catalog.byFood[ctx.foodIds===undefined?(i===0?selected:choices[Math.floor(random()*choices.length)]):choices[i%choices.length]],recipe=f.recipe;
  const o={id:'o'+(i+1),foodId:f.id,stationIds:[],steps:structuredClone(recipe.steps),fullRecipe:full,seat:i+1,hob:burners?i%burners+1:null};task.orders.push(o);
  const prepared=new Set(f.plating.parts.flatMap(p=>p.ingredientIds)),raw=recipe.ingredients.filter(id=>!prepared.has(id));
  const pre=[],post=[];let cook=null;
  if(!runnerOnly&&(prepOnly||full)){
   pre.push(step(o,'scrub','rua',{spanMs:leadMs*2,itemId:raw[0]||f.plating.vessel}));
   for(const ingredientId of raw.filter(id=>/(?:rau|hanh|la_)/.test(id))){const leafState=['green','yellow','torn'][Math.floor(random()*j.parameters.heatLevels.length)];pre.push(step(o,'leaf','nhat_rau',{ingredientId,leafState,value:leafState==='green'?'keep':'discard'}));}
   for(const ingredientId of raw){
    const stationId=prepOnly||f.stationIds.includes('so_che')?'so_che':f.stationIds[0];
    pre.push(step(o,'ingredient',stationId,{value:ingredientId}));
    if(/(?:^|_)(?:hanh|rau|ca|thit|ga|gia|gung|ot)(?:_|$)/.test(ingredientId))pre.push(step(o,'cut','so_che',{ingredientId,pitchMm:/hanh/.test(ingredientId)?j.parameters.cutPitchMm.scallions:j.parameters.cutPitchMm.vegetables}));
   }
  }
  if(full&&f.stationIds.includes('so_che')&&!pre.some(s=>s.stationId==='so_che'))pre.push(step(o,'prepare','so_che',{spanMs:leadMs*2,recipeStepId:recipe.steps.find(s=>s.stationId==='so_che').id}));
  if(prepOnly)post.push(step(o,'prep_done',pre.at(-1)?.stationId||'so_che'));
  else if(runnerOnly){post.push(step(o,'tray','bay_mon'),step(o,'table','bay_mon',{value:o.seat}),step(o,'serve','bay_mon'));}
  else{
   if(f.stationIds.includes('bep_nau')){
    const food=j.parameters.foods[f.id],method=food.cook,band=food.durationWindowMs;
    // Missing physical rates are not prices or owner rules: the task assigns
    // the named cooking state a choreographed time from its own step count.
    const cookMs=band?(band[0]+band[1])/2:leadMs*(recipe.ingredients.length+j.parameters.heatLevels.length);
    const ramp=j.ramps[method],target=ramp?.target;
    cook=step(o,'cook','bep_nau',{spanMs:cookMs,cookMs,method,turn:method==='FRY'||method==='GRILL'?'flip':method==='STEAM'?'check':'stir',tol:structuredClone(cookTol),
     targetBand:Array.isArray(target)?[...target]:band?band.map(v=>v/cookMs):[1-leadMs/cookMs,1+leadMs/cookMs],targetDose:Array.isArray(target)?(target[0]+target[1])/2:1,burnDose:ramp?.keys?.at(-1)?.[0]??(band?band[1]/cookMs:1)+leadMs*j.parameters.platingSlots[1]/cookMs});
   }
   for(const ingredientId of recipe.ingredients.filter(id=>prepared.has(id))){const part=Math.max(0,f.plating.parts.findIndex(p=>p.ingredientIds.includes(ingredientId)));post.push(step(o,'plate','bay_mon',{value:{ingredientId,slot:part%params.slotCount+1},tol:structuredClone(plateTol)}));}
   post.push(step(o,'bell','bay_mon'),step(o,'tray','bay_mon'),step(o,'table','bay_mon',{value:o.seat}),step(o,'serve','bay_mon'));
  }
  rows.push({o,pre,cook,post});
 }
 // One pair of hands prepares and plates; only the passive hobs overlap.
 // Stretch all working gaps together, rather than adding an end heartbeat.
 const gap=leadMs+tables.jobs.validation.minReactionMs;let cursor=leadMs;
 function place(s,start=cursor){s.startAtMs=start;s.targetAtMs=start+s.spanMs;s.visibleAtMs=start-leadMs;s.deadlineMs=s.targetAtMs+leadMs*2;plan.push(s);cursor=s.targetAtMs+gap;}
 for(const row of rows)for(const s of row.pre)place(s);
 for(let i=0;i<rows.length;i+=Math.max(1,burners)){
  const batch=rows.slice(i,i+Math.max(1,burners)),cooking=batch.filter(r=>r.cook);const base=cursor;let end=cursor;
  for(const [lane,row] of cooking.entries()){place(row.cook,base+lane*tables.jobs.validation.minReactionMs);end=Math.max(end,cursor);}
  cursor=end;for(const row of batch)for(const s of row.post)place(s);
 }
 const end=plan.at(-1).targetAtMs,desired=minDurationS*1000+leadMs;
 if(end>desired)return ruleError('recipe_does_not_fit');
 const slack=(desired-end)/plan.length;let n=0;
 // Every stationary cue gets a share of the slack. Paired hobs retain their
 // relative start offset and their measured cooking duration.
 const offsets=new Map(),originalTimes=new Map(plan.map(s=>[s.cueId,{start:s.startAtMs,target:s.targetAtMs}]));
 for(const s of plan){if(s.op==='cook')continue;offsets.set(s.cueId,++n*slack);}
 for(const s of plan){
  let offset=offsets.get(s.cueId);
  if(s.op==='cook'){const previous=plan.filter(p=>p.op!=='cook'&&originalTimes.get(p.cueId).target<originalTimes.get(s.cueId).start).at(-1);offset=previous?offsets.get(previous.cueId):0;}
  s.startAtMs+=offset;s.targetAtMs+=offset;s.visibleAtMs+=offset;s.deadlineMs=Math.min(durationS*1000,s.deadlineMs+offset);
 }
 // Cook cues share a gap, so distribute any unassigned slack over the final
 // work phase as well, preserving the original physical durations.
 const remaining=desired-plan.at(-1).targetAtMs;
 if(remaining>0){const posts=plan.filter(s=>!prepOps.includes(s.op)&&s.op!=='cook');const group=posts.length?posts:plan;for(const [i,s] of group.entries()){const d=remaining*(i+1)/group.length;s.startAtMs+=d;s.targetAtMs+=d;s.visibleAtMs+=d;s.deadlineMs=Math.min(durationS*1000,s.deadlineMs+d);}}
 for(const [i,s] of plan.entries())if(s.op!=='cook'&&i!==plan.length-1){const d=(i%2?1:-1)*tables.jobs.validation.minReactionMs/2;s.startAtMs+=d;s.targetAtMs+=d;s.visibleAtMs+=d;s.deadlineMs+=d;}
 task.foodIds=[...new Set(task.orders.map(o=>o.foodId))];
 const schema=foodPairTools.schema,allIngredients=[...new Set(task.orders.flatMap(o=>catalog.byFood[o.foodId].recipe.ingredients))];
 params.eventSchemas={hold:schema(['scrub','prepare']),stroke:schema(['scrub','prepare'],num(0,params.zones-1,true)),release:schema(['scrub','prepare']),cancel:schema(['scrub','prepare','cook']),
  leaf:schema(['leaf'],enumeration(['keep','discard'])),ingredient:schema(['ingredient'],enumeration(allIngredients)),cut:schema(['cut']),recut:schema(['cut']),
  heat:schema(['cook'],enumeration(params.heatLevels)),stir:schema(['cook']),flip:schema(['cook']),check:schema(['cook']),lift:schema(['cook']),restart:schema(['cook']),assign:schema(['scrub','prepare'],num(1,Math.max(1,params.npcHelpers),true)),
  plate:schema(['plate'],{type:'object',fields:{ingredientId:enumeration(allIngredients),slot:num(1,params.slotCount,true)}}),
  bell:schema(['bell']),tray:schema(['tray']),table:schema(['table'],num(1,count,true)),serve:schema(['serve']),prep_done:schema(['prep_done'])};
 return foodPairTools.finishTask(task,plan);
}

function replayKitchen(events,task){
 const checked=foodPairTools.checkTask(events,task,'phu_bep');if(!checked.ok)return checked;
 const p=task.params,byCue=new Map(p.plan.map(s=>[s.cueId,s])),states={},grades={},helpers={};
 const orderSteps=new Map(task.orders.map(o=>[o.id,p.plan.filter(s=>s.orderId===o.id)]));
 for(const o of task.orders)states[o.id]={index:0,holdAtMs:null,zones:[],cutAtMs:null,readyAtMs:0,delayMs:0,served:false,finishedAtMs:null,npcAssigned:false,carrying:false,atTable:false,heat:0,heatAtMs:null,dose:0,turned:false,burnt:false,lastAtMs:null};
 const grade=(s,g)=>{const weight={perfect:3,good:2,ok:1,miss:0};if(!grades[s.cueId]||weight[g]<weight[grades[s.cueId]])grades[s.cueId]=g;};
 const fail=code=>ruleError(code);
 for(const e of events){
  const s=byCue.get(e.payload.cueId),st=states[s.orderId],steps=orderSteps.get(s.orderId),expected=steps[st.index],value=e.payload.value;
  if(expected?.cueId!==s.cueId||e.atMs>s.deadlineMs+st.delayMs||e.atMs<st.readyAtMs)return fail('wrong_food_sequence');
  if(st.lastAtMs!==null&&e.atMs-st.lastAtMs<p.reactionFloorMs)return ruleError('food_action_rate');
  st.lastAtMs=e.atMs;
  const done=g=>{grade(s,g);st.index++;};
  if(e.kind==='assign'){
   if(!p.npcHelpers||task.mode==='lesson'||st.index!==0||st.npcAssigned||helpers[value]>e.atMs)return fail('invalid_helper_assignment');
   const skipped=steps.filter(s=>prepOps.includes(s.op));if(!skipped.length)return fail('invalid_helper_assignment');
   st.npcAssigned=true;st.index=skipped.length;st.readyAtMs=skipped.at(-1).targetAtMs;helpers[value]=st.readyAtMs;continue;
  }
  if(s.op==='scrub'||s.op==='prepare'){
   if(e.kind==='hold'){if(st.holdAtMs!==null||Object.values(states).some(x=>x!==st&&x.holdAtMs!==null))return fail('overlapping_hold');st.holdAtMs=e.atMs;st.zones=[];}
   else if(e.kind==='stroke'){if(st.holdAtMs===null||st.zones.length>=p.zones*2)return fail('stroke_without_hold');st.zones.push(value);}
   else if(e.kind==='release'||e.kind==='cancel'){
    if(st.holdAtMs===null)return fail('release_without_hold');
    const clean=new Set(st.zones).size===p.zones&&e.atMs-st.holdAtMs>=s.spanMs;st.holdAtMs=null;st.zones=[];
    if(e.kind==='cancel'){grade(s,'miss');}else done(clean?'perfect':'miss');
   }else return fail('impossible_scrub');
  }else if(s.op==='leaf'){
   if(e.kind!=='leaf')return fail('impossible_leaf');done(value===s.value?'perfect':'miss');
  }else if(s.op==='ingredient'){
   if(e.kind!=='ingredient'||value!==s.value)return fail('wrong_ingredient_order');done(timing(e.atMs,s));
  }else if(s.op==='cut'){
   if(e.kind==='cut'&&st.cutAtMs===null){const g=timing(e.atMs,s);if(g==='miss'){grade(s,g);st.cutAtMs=e.atMs;st.readyAtMs=e.atMs+p.leadMs;}else done(g);}
   else if(e.kind==='recut'&&st.cutAtMs!==null){if(e.atMs-st.cutAtMs<p.leadMs)return fail('recut_too_fast');st.delayMs+=e.atMs-st.cutAtMs;st.cutAtMs=null;st.readyAtMs=0;done('miss');}
   else return fail('impossible_cut');
  }else if(s.op==='cook'){
   const order=task.orders.find(o=>o.id===s.orderId),middle=p.heatLevels[Math.floor(p.heatLevels.length/2)];
   if(st.heatAtMs!==null){st.dose+=(e.atMs-st.heatAtMs)*st.heat/middle/s.cookMs*s.targetDose;st.heatAtMs=e.atMs;}
   if(e.kind==='heat'){
    if(st.burnt)return fail('burn_requires_restart');
    if(st.heatAtMs===null){if(Object.entries(states).some(([id,x])=>id!==s.orderId&&x.heatAtMs!==null&&task.orders.find(o=>o.id===id).hob===order.hob))return fail('hob_occupied');st.heatAtMs=e.atMs;st.dose=0;st.turned=false;st.attemptStartMs=e.atMs;}
    st.heat=value;
   }else if(e.kind===s.turn){if(st.heatAtMs===null||st.turned)return fail('turn_without_heat');st.turned=true;}
   else if(e.kind==='lift'){
    if(st.heatAtMs===null)return fail('lift_without_heat');st.heatAtMs=null;st.heat=0;
    if(st.dose>s.burnDose){st.burnt=true;grade(s,'miss');st.readyAtMs=e.atMs+p.leadMs;}
    else {const [lo,hi]=s.targetBand,near=p.leadMs/s.cookMs;const state=st.dose>=lo&&st.dose<=hi?'done':st.dose>=lo-near&&st.dose<=hi+near?st.dose<lo?'almost':'early_over':'raw';done(st.turned?foodGrade(state,s.tol):'miss');}
   }else if(e.kind==='restart'){
    if(!st.burnt||st.heatAtMs!==null)return fail('restart_without_burn');st.delayMs+=e.atMs-st.attemptStartMs+p.leadMs;st.burnt=false;st.dose=0;st.turned=false;st.readyAtMs=e.atMs+p.leadMs;
   }else if(e.kind==='cancel'){
    if(st.heatAtMs===null)return fail('cancel_without_heat');st.heatAtMs=null;st.heat=0;st.dose=0;st.turned=false;st.readyAtMs=e.atMs+p.leadMs;grade(s,'miss');
   }else return fail('impossible_cook');
  }else if(s.op==='plate'){
   if(e.kind!=='plate'||value.ingredientId!==s.value.ingredientId)return fail('wrong_ingredient_order');done(foodGrade({rightOrder:true,insideSlot:value.slot===s.value.slot},s.tol));
  }else{
   if(e.kind!==s.op)return fail('impossible_food_action');
   if(s.op==='tray'){if(st.carrying)return fail('repeated_tray');st.carrying=true;}
   if(s.op==='table'){if(!st.carrying||value!==task.orders.find(o=>o.id===s.orderId).seat)return fail('wrong_table');st.atTable=true;}
   if(s.op==='serve'&&(!st.carrying||!st.atTable))return fail('serve_without_tray');
   if(s.op==='serve'||s.op==='prep_done'){if(st.served)return fail('repeated_serve');st.served=true;st.finishedAtMs=e.atMs;st.carrying=false;}
   done(timing(e.atMs,s));
  }
 }
 const result=foodPairTools.quality(task,grades,states);
 return freezeData({valid:true,quality:result.quality,flags:[],orders:result.orders,beats:result.beats,runtime:{orders:states,helpers}});
}

export const replayPhuBep=ruleFunction(replayKitchen);
export const createPhuBepPlugin=ruleFunction(options=>{
 const input=kitchenInput(options);if(input.ok===false)return input;
 return definePlugin({id:'phu_bep',group:'food',roles,
  makeTask:ruleFunction((seed,rank,ctx={})=>makeKitchenTask(input,seed,rank,ctx)),
  minDurationS:ruleFunction(task=>task?.jobId==='phu_bep'&&Number.isFinite(task.params?.minDurationS)?task.params.minDurationS:0),
  score:ruleFunction((events,task)=>{const r=replayPhuBep(events,task);return r.valid===true?freezeData({valid:r.valid,quality:r.quality,flags:r.flags,orders:r.orders}):bad(input.tables.economy,r.code||'invalid_food_log');})});
});
