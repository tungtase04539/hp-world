import {definePlugin} from '../../jobs_api.js';
import {clampQuality,freezeData,ruleError,ruleFunction} from '../../econ.js';
import {checkFoodEvents,foodGrade,foodRandom} from './common.js';
import {foodPairTools} from './phu_bep.js';

const ranks=foodPairTools.ranks,roles=['cook'];
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const slug=v=>typeof v==='string'&&/^[a-z][a-z0-9_.:-]{0,47}$/.test(v)&&!['constructor','prototype','__proto__'].includes(v);
const bilingual=v=>exact(v,['vi','en'])&&Object.values(v).every(t=>typeof t==='string'&&t.trim().length>0&&t===t.normalize('NFC')&&[...t].length<=80);
function validTalk(talk){
 if(!exact(talk,['version','lines'])||talk.version!==1||!Array.isArray(talk.lines)||!talk.lines.length||talk.lines.length>24)return false;
 const seen=new Set();
 for(const line of talk.lines){
  if(!exact(line,['id','text','replies'])||!slug(line.id)||seen.has(line.id)||!bilingual(line.text)||!Array.isArray(line.replies)||line.replies.length!==3)return false;
  seen.add(line.id);
  for(const r of line.replies){if(!exact(r,['id','text','fit','newsTag'])||!slug(r.id)||seen.has(r.id)||!bilingual(r.text)||!['fitting','neutral','mismatch'].includes(r.fit)||!slug(r.newsTag))return false;seen.add(r.id);}
 }
 return true;
}
function teaInput(options){
 const {tables,catalog,tuning}=options||{},j=tuning?.jobs?.tra_da;
 if(!j||!tuning.defaults||!catalog?.byFood?.tra_da||!tables?.economy?.quality||!tables.jobs?.rows?.some(r=>r.id==='tra_da')||!foodPairTools.same(j.roles,roles)||!validTalk(tuning.talk)||!j.parameters?.customers||!j.parameters.replyCount||!j.beats?.find(b=>b.id==='pour')||!j.beats.find(b=>b.id==='ice')||!j.beats.find(b=>b.id==='reply'))return ruleError('invalid_tra_da_tuning');
 return freezeData(structuredClone({tables,catalog,tuning}));
}
function makeTeaTask(input,seed,rank,ctx){
 const {tables,catalog,tuning}=input,j=tuning.jobs.tra_da,r=ranks.indexOf(rank),random=foodRandom(seed);
 if(r<0||typeof random!=='function')return ruleError('invalid_seed_or_rank');
 const context=foodPairTools.context(ctx,roles,rank);if(context.ok===false)return context;
 const ids=foodPairTools.foods(catalog,'tra_da',ctx.foodIds);if(ids.ok===false)return ids;
 const row=tables.jobs.rows.find(j=>j.id==='tra_da'),lesson=context.mode==='lesson',full=lesson||rank!=='hoc_viec',durationS=lesson?j.lesson.durationS:Math.round(60*(row.shiftMinutes[0]+(row.shiftMinutes[1]-row.shiftMinutes[0])*r/(ranks.length-1)));
 const leadMs=Math.max(j.cueLeadMs,tuning.defaults.cueLeadMs),minDurationS=durationS-tuning.defaults.minDurationSlackS;
 if(!Number.isFinite(leadMs)||leadMs<600||!Number.isFinite(durationS)||minDurationS<=0)return ruleError('invalid_duration');
 const maxTickets=j.ranks.tho_ca.customers,count=lesson?1:r>=2?maxTickets:Math.min(maxTickets,j.parameters.customers[0]+r+(context.weather==='heat'?1:0));
 const pourTol=j.beats.find(b=>b.id==='pour').tol,iceTol=j.beats.find(b=>b.id==='ice').tol,replyTol=j.beats.find(b=>b.id==='reply').tol;
 const pourFullMs=leadMs*j.parameters.replyCount,iceCount=iceTol.perfect.min;
 const params={api:'g4c-1',durationS,minDurationS,leadMs,reactionFloorMs:tables.jobs.validation.minReactionMs,maxBurstActions:j.parameters.replyCount+2,maxTickets,
  pourFullMs,fillTarget:j.parameters.fillTarget,spillAbove:j.parameters.spillAbove,iceTarget:[iceTol.perfect.min,iceTol.perfect.max],maxIce:iceTol.perfect.max+1,
  qualityBounds:structuredClone(tables.economy.quality),eventLimits:structuredClone(j.eventLimits),lesson:structuredClone(j.lesson),conditions:context,
  ui:{gauges:structuredClone(j.gauges),controls:structuredClone(j.controls),stations:structuredClone(j.stationIds),name:structuredClone(row.name)},eventSchemas:{}};
 const task={v:1,jobId:'tra_da',seed,rank,mode:context.mode,role:context.role,foodIds:['tra_da'],durationS,orders:[],cues:[],params},plan=[];
 const recipe=catalog.byFood.tra_da.recipe,period=(minDurationS*1000+leadMs)/count;
 let serial=0;
 for(let i=0;i<count;i++){
  const line=tuning.talk.lines[Math.floor(random()*tuning.talk.lines.length)],o={id:'o'+(i+1),foodId:'tra_da',stationIds:['rot_tra'],steps:structuredClone(recipe.steps),fullRecipe:full&&context.role===null,seat:i+1};task.orders.push(o);
  const specs=[];
  if(full)specs.push({op:'brew',spanMs:period/(recipe.steps.length+j.parameters.replyCount),ingredients:recipe.ingredients.slice(0,2),recipeStepId:recipe.steps[0].id,tol:{perfect:leadMs,good:leadMs*2}});
  specs.push({op:'pour',spanMs:pourFullMs*j.parameters.fillTarget,tol:structuredClone(pourTol),recipeStepId:recipe.steps[1].id},
   {op:'ice',spanMs:leadMs*(iceCount+1)/2,count:iceCount,tol:structuredClone(iceTol),recipeStepId:recipe.steps[1].id});
  if(full)specs.push({op:'serve',spanMs:0,value:o.seat,tol:{perfect:leadMs/2,good:leadMs},recipeStepId:recipe.steps[2].id},
   {op:'reply',spanMs:0,lineId:line.id,text:structuredClone(line.text),replies:structuredClone(line.replies),value:line.replies.find(r=>r.fit==='fitting')?.id||line.replies[0].id,tol:structuredClone(replyTol)},
   {op:'collect',spanMs:0,tol:{perfect:leadMs/2,good:leadMs}});
  else specs.push({op:'prep_done',spanMs:0,tol:{perfect:leadMs/2,good:leadMs}});
  const cost=specs.reduce((v,s)=>v+s.spanMs,0),gap=(period-cost-leadMs)/specs.length;
  if(gap<leadMs)return ruleError('tea_scene_does_not_fit');
  let cursor=i*period+leadMs;
  for(const [n,s] of specs.entries()){
   // Jitter is an instruction cadence, never a replacement reaction claim.
   const wobble=n===specs.length-1?0:Math.round((random()-.5)*tables.jobs.validation.minReactionMs);
   const startAtMs=cursor+gap+wobble,targetAtMs=startAtMs+s.spanMs;
   plan.push({cueId:'c'+(++serial),orderId:o.id,stationId:'rot_tra',startAtMs,targetAtMs,visibleAtMs:startAtMs-leadMs,deadlineMs:Math.min(durationS*1000,targetAtMs+leadMs*2),...s});
   cursor=targetAtMs;
  }
  const last=plan.at(-1),adjust=(i+1)*period-last.targetAtMs;last.startAtMs+=adjust;last.targetAtMs+=adjust;last.visibleAtMs+=adjust;last.deadlineMs=Math.min(durationS*1000,last.targetAtMs+leadMs*2);
 }
 const schema=foodPairTools.schema,replies=plan.filter(s=>s.op==='reply').flatMap(s=>s.replies.map(r=>r.id));
 params.eventSchemas={hold:schema(['pour','brew']),release:schema(['pour','brew']),cancel:schema(['pour','brew']),retry:schema(['pour']),ice:schema(['ice']),ice_done:schema(['ice']),
  serve:schema(['serve'],{type:'number',min:1,max:count,integer:true}),reply:schema(['reply'],{type:'enum',values:replies.length?[...new Set(replies)]:tuning.talk.lines[0].replies.map(r=>r.id)}),collect:schema(['collect']),prep_done:schema(['prep_done'])};
 return foodPairTools.finishTask(task,plan);
}
function replayTea(events,task){
 const checked=foodPairTools.checkTask(events,task,'tra_da');if(!checked.ok)return checked;
 const p=task.params,states={},grades={},steps=new Map(task.orders.map(o=>[o.id,p.plan.filter(s=>s.orderId===o.id)])),cues=new Map(p.plan.map(s=>[s.cueId,s]));
 for(const o of task.orders)states[o.id]={index:0,holdAtMs:null,attemptStartMs:null,readyAtMs:0,delayMs:0,fill:0,ice:0,brewed:false,spilled:false,served:false,delivered:false,finishedAtMs:null,lastReply:null,lastAtMs:null};
 const weight={perfect:3,good:2,ok:1,miss:0};
 for(const e of events){
  const s=cues.get(e.payload.cueId),st=states[s.orderId],expected=steps.get(s.orderId)[st.index];
  if(expected?.cueId!==s.cueId||e.atMs>s.deadlineMs+st.delayMs||e.atMs<st.readyAtMs)return ruleError('wrong_tea_sequence');
  if(st.lastAtMs!==null&&e.atMs-st.lastAtMs<p.reactionFloorMs)return ruleError('food_action_rate');
  st.lastAtMs=e.atMs;
  const grade=g=>{if(!grades[s.cueId]||weight[g]<weight[grades[s.cueId]])grades[s.cueId]=g;};
  const done=g=>{grade(g);st.index++;};
  if(s.op==='pour'||s.op==='brew'){
   if(e.kind==='hold'){
    if(st.holdAtMs!==null||st.spilled||Object.values(states).some(x=>x!==st&&x.holdAtMs!==null))return ruleError('overlapping_tea_hold');
    st.holdAtMs=e.atMs;st.attemptStartMs=e.atMs;
   }else if(e.kind==='release'||e.kind==='cancel'){
    if(st.holdAtMs===null)return ruleError('release_without_hold');
    const elapsed=e.atMs-st.holdAtMs;st.holdAtMs=null;
    if(e.kind==='cancel'){grade('miss');st.readyAtMs=e.atMs+p.leadMs;continue;}
    if(s.op==='brew'){st.brewed=true;done(foodGrade(elapsed-s.spanMs,s.tol));}
    else{
     st.fill=elapsed/p.pourFullMs;
     if(st.fill>p.spillAbove){st.spilled=true;grade('miss');st.readyAtMs=e.atMs+p.leadMs;}
     else done(foodGrade(st.fill,s.tol));
    }
   }else if(e.kind==='retry'&&s.op==='pour'){
    if(!st.spilled)return ruleError('retry_without_spill');st.delayMs+=e.atMs-st.attemptStartMs+p.leadMs;st.spilled=false;st.fill=0;st.ice=0;st.readyAtMs=e.atMs+p.leadMs;
   }else return ruleError('impossible_tea_hold');
  }else if(s.op==='ice'){
   if(e.kind==='ice'){if(st.ice>=p.maxIce)return ruleError('too_much_ice');st.ice++;}
   else if(e.kind==='ice_done')done(foodGrade(st.ice,s.tol));
   else return ruleError('impossible_ice');
  }else if(s.op==='serve'){
   if(e.kind!=='serve'||e.payload.value!==task.orders.find(o=>o.id===s.orderId).seat||st.delivered)return ruleError('repeated_or_wrong_serve');
   st.delivered=true;st.deliveredAtMs=e.atMs;done(foodGrade(e.atMs-s.targetAtMs,s.tol));
  }else if(s.op==='reply'){
   if(e.kind!=='reply'||!st.delivered)return ruleError('reply_before_serve');
   const reply=s.replies.find(r=>r.id===e.payload.value);if(!reply)return ruleError('unknown_reply');
   st.lastReply={id:reply.id,fit:reply.fit,newsTag:reply.newsTag,atMs:e.atMs};done(foodGrade(reply.fit,s.tol));
  }else if(s.op==='collect'||s.op==='prep_done'){
   if(e.kind!==s.op||st.served||s.op==='collect'&&(!st.delivered||!st.lastReply))return ruleError('impossible_collect');
   st.served=true;st.finishedAtMs=e.atMs;done(foodGrade(e.atMs-s.targetAtMs,s.tol));
  }else return ruleError('unknown_tea_step');
 }
 const result=foodPairTools.quality(task,grades,states);
 return freezeData({valid:true,quality:result.quality,flags:[],orders:result.orders,beats:result.beats,runtime:{orders:states}});
}
export const replayTraDa=ruleFunction(replayTea);
export const createTraDaPlugin=ruleFunction(options=>{
 const input=teaInput(options);if(input.ok===false)return input;
 return definePlugin({id:'tra_da',group:'food',roles,
  makeTask:ruleFunction((seed,rank,ctx={})=>makeTeaTask(input,seed,rank,ctx)),
  minDurationS:ruleFunction(task=>task?.jobId==='tra_da'&&Number.isFinite(task.params?.minDurationS)?task.params.minDurationS:0),
  score:ruleFunction((events,task)=>{const r=replayTraDa(events,task);return r.valid===true?freezeData({valid:r.valid,quality:r.quality,flags:r.flags,orders:r.orders}):foodPairTools.invalid(input.tables.economy,r.code||'invalid_tea_log');})});
});
