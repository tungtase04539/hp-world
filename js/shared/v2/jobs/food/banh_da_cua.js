import {definePlugin} from '../../jobs_api.js';
import {freezeData,ruleError,ruleFunction} from '../../econ.js';
import {foodRandom,makeCue,checkFoodEvents,foodQuality,foodGrade,FOOD_EVENT_LIMITS} from './common.js';

const ranks=Object.freeze(['hoc_viec','tho','tho_ca','chu']);
const copy=x=>structuredClone(x);
const number=(min,max,integer=false)=>({type:'number',min,max,...(integer?{integer:true}:{})});
const gesture=()=>({type:'object',fields:{phase:{type:'enum',values:['start','sample','end','cancel']},x:number(0,1),y:number(0,1)}});
function orderedData(value){
  if(Array.isArray(value))return value.map(orderedData);
  if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(key=>[key,orderedData(value[key])]));
  return value;
}
function checksum(task,canonical=true){
  const data={...task,params:{...task.params}};delete data.params.signature;
  let h=2166136261;for(const b of new TextEncoder().encode(JSON.stringify(canonical?orderedData(data):data)))h=Math.imul(h^b,16777619)>>>0;
  return (canonical?'c1:':'')+h.toString(16);
}
function prepare(id,opts){
  const {tables,catalog,tuning}=opts||{},j=tuning?.jobs?.[id],d=tuning?.defaults,row=tables?.jobs?.rows?.find(r=>r.id===id),food=catalog?.byFood?.[id];
  if(!j||!d||!row||!food?.recipe?.steps?.length||!j.beats?.length||!j.ranks||!j.controls?.touch?.elements||!j.gauges||!j.loop||!j.parameters||!j.eventLimits||!Number.isFinite(tables?.economy?.quality?.min)||!Number.isFinite(tables?.economy?.quality?.max)||!Number.isFinite(tables?.jobs?.validation?.minReactionMs)||!Array.isArray(row.shiftMinutes)||row.shiftMinutes.length!==2||!Number.isFinite(d.minDurationSlackS)||d.minDurationSlackS<0||!Number.isFinite(d.cueLeadMs)||d.cueLeadMs<600||!Number.isFinite(j.cueLeadMs)||j.cueLeadMs<600)return ruleError('invalid_food_tuning');
  if(!['maxEvents','maxEventBytes','bodyLimit'].every(k=>Object.hasOwn(j.eventLimits,k))||Object.keys(j.eventLimits).some(k=>!['maxEvents','maxEventBytes','bodyLimit'].includes(k))||Object.values(j.eventLimits).some(n=>!Number.isSafeInteger(n)||n<=0))return ruleError('invalid_food_limits');
  const roles=id==='banh_da_cua'?['gia','nau']:['cook'];
  if(!Array.isArray(j.roles)||JSON.stringify(j.roles)!==JSON.stringify(roles))return ruleError('invalid_food_roles');
  return freezeData(copy({id,job:j,defaults:d,food,row,economy:{quality:tables.economy.quality},validation:tables.jobs.validation}));
}
function begin(config,seed,rank,ctx={}){
  if(!config?.id||!ranks.includes(rank)||!ctx||typeof ctx!=='object'||Array.isArray(ctx))return ruleError('invalid_food_context');
  const random=foodRandom(seed);if(typeof random!=='function')return random;
  const {id,job:j,defaults:d}=config,mode=ctx.mode??'shift',role=ctx.role??null,foods=ctx.foodIds??[id];
  if(!['shift','counter','lesson'].includes(mode)||role!==null&&!j.roles.includes(role)||mode==='counter'&&(rank!=='chu'||role!==null)||mode!=='lesson'&&id==='banh_da_cua'&&rank==='hoc_viec'&&role==='nau'||!Array.isArray(foods)||foods.length!==1||foods[0]!==id)return ruleError('unsupported_food_combination');
  if(ctx.gameHour!==undefined&&(!Number.isFinite(ctx.gameHour)||ctx.gameHour<0||ctx.gameHour>=24)||ctx.weather!==undefined&&(typeof ctx.weather!=='string'||ctx.weather.length>64))return ruleError('invalid_food_context');
  const durationS=mode==='lesson'?j.lesson.durationS:Math.round(60*(config.row.shiftMinutes[0]+(config.row.shiftMinutes[1]-config.row.shiftMinutes[0])*ranks.indexOf(rank)/3));
  if(!Number.isFinite(durationS)||durationS<=d.minDurationSlackS)return ruleError('invalid_food_duration');
  const eventLimits=Object.fromEntries(['maxEvents','maxEventBytes','bodyLimit'].map(k=>[k,Math.min(j.eventLimits[k],FOOD_EVENT_LIMITS[k])]));
  return {random,task:{v:1,jobId:id,seed,rank,mode,role:mode==='lesson'?null:role,foodIds:[id],durationS,orders:[],cues:[],params:{
    minDurationS:durationS-d.minDurationSlackS,leadMs:Math.max(j.cueLeadMs,d.cueLeadMs),minReactionMs:config.validation.minReactionMs,
    eventLimits,eventSchemas:{},actions:{},economy:copy(config.economy),recipe:copy(config.food.recipe),
    ui:copy({stationIds:j.stationIds,controls:j.controls,gauges:j.gauges,loop:j.loop}),rankConfig:copy(j.ranks[rank]),
    lesson:copy(j.lesson),environment:{gameHour:ctx.gameHour??null,weather:ctx.weather??null},qualityWeights:copy(d.qualityWeights)
  }}};
}
function order(task,id,stations){const o={id,foodId:task.jobId,stationIds:[...stations],steps:copy(task.params.recipe.steps)};task.orders.push(o);return o;}
function cue(task,o,kind,stationId,targetAtMs,action={},tol={perfect:task.params.leadMs/8,good:task.params.leadMs/4},visibleAtMs){
  const a={kind,input:'tap',...action},lead=task.params.leadMs;
  const before=a.input==='hold'?a.holdMs+lead:a.gestureMs?a.gestureMs+lead:lead;
  const c=makeCue({id:'c'+task.cues.length,orderId:o.id,stationId,kind,visibleAtMs:Math.max(0,Math.round(visibleAtMs??targetAtMs-before)),targetAtMs:Math.round(targetAtMs),tol});
  if(c.ok===false)throw Error('invalid_cue');task.cues.push(c);task.params.actions[c.id]=a;return c;
}
function seal(task){task.cues.sort((a,b)=>a.targetAtMs-b.targetAtMs);task.params.signature=checksum(task);return freezeData(task);}
// Stored JSON objects may return in another key order. c1 hashes semantic JSON
// with sorted object keys; the legacy branch preserves already issued tasks.
function guard(task,id){return task?.v===1&&task.jobId===id&&typeof task.params?.signature==='string'&&checksum(task,task.params.signature.startsWith('c1:'))===task.params.signature&&task.params.minDurationS>=0&&task.params.minDurationS<task.durationS&&checkFoodEvents([],task).ok===true;}
function grade(at,cue){return foodGrade(at-cue.targetAtMs,cue.tol);}
const gradeRank=Object.freeze({miss:0,ok:1,good:2,perfect:3});
function mark(beats,id,value){if(!beats.has(id)||gradeRank[value]<gradeRank[beats.get(id)])beats.set(id,value);}
function result(task,state,beats,flags,served){
  const counted=task.cues.map(c=>({cueId:c.id,grade:beats.get(c.id)||'miss'}));
  const outcomes=task.orders.map(o=>{
    const s=served.get(o.id)||{served:false,onTime:false,completeRecipe:false};
    return {orderId:o.id,foodId:o.foodId,served:s.served,quality:foodQuality({beats:counted.filter(b=>task.cues.find(c=>c.id===b.cueId).orderId===o.id).map(b=>({grade:b.grade,weight:1})),orders:[{served:s.served,onTime:s.onTime}]},task.params.economy),completeRecipe:s.completeRecipe};
  });
  return freezeData({valid:flags.length===0,quality:foodQuality({beats:counted.map(b=>({grade:b.grade,weight:1})),orders:task.orders.map(o=>{const s=served.get(o.id);return {served:s?.served??false,onTime:s?.onTime??false};})},task.params.economy),flags:[...new Set(flags)],orders:outcomes,beats:counted,state});
}
function invalid(task,code){
  const orders=Array.isArray(task?.orders)?task.orders.map(o=>({orderId:o.id,foodId:o.foodId,served:false,quality:.8,completeRecipe:false})):[];
  return freezeData({valid:false,quality:.8,flags:[code],orders,beats:[],state:null});
}

// Shared pair utilities contain no scheduler, authority or economy policy.
export const foodPairTools=freezeData({prepare:ruleFunction(prepare),begin:ruleFunction(begin),order:Object.freeze(order),cue:Object.freeze(cue),seal:Object.freeze(seal),guard:Object.freeze(guard),grade:Object.freeze(grade),mark:Object.freeze(mark),result:Object.freeze(result),invalid:Object.freeze(invalid),number:Object.freeze(number),gesture:Object.freeze(gesture)});

function plan(config,seed,rank,ctx){
  const initial=begin(config,seed,rank,ctx);if(initial.ok===false)return initial;
  const {task:t,random}=initial,j=config.job,p=t.params,L=p.leadMs;
  const scope=t.mode==='lesson'?'full':rank==='hoc_viec'?'apprentice':t.role==='gia'?'prep':t.role==='nau'?'cook':'full';
  p.scope=scope;p.fullRecipe=scope==='full';p.initialFiltered=scope==='cook';p.serveFreshMs=L*j.stationIds.length*p.recipe.steps.length;
  const windowMs=j.ranks[rank].rieuWindowMs??j.ranks.tho.rieuWindowMs??config.defaults.rieuWindowS.tho*1000;
  if(!Number.isFinite(windowMs)||windowMs<L*2)return ruleError('invalid_rieu_window');
  p.rieu={windowMs,stageMs:windowMs,stages:copy(j.rieu.stages),goodBrokenMs:j.beats.find(b=>b.id==='raft').tol.good.fields.elapsedMs.max};
  p.blanch=copy(j.beats.find(b=>b.id==='blanch').tol);p.pour=copy(j.beats.find(b=>b.id==='pour').tol);p.pourHoldMs=L*2;
  p.toppings=p.recipe.ingredients.filter(id=>/^ingredient_/.test(id)&&!['ingredient_nuoc_cua','ingredient_banh_da_do','ingredient_rieu'].includes(id));
  p.eventSchemas={};
  for(const k of ['pound','carry','tip','handoff','heat_high','heat_low','raft_lift','basket_down','basket_up','pour_start','pour_release','pour_cancel','serve'])p.eventSchemas[k]={cueKinds:[k==='pour_start'||k==='pour_cancel'?'pour_release':k]};
  p.eventSchemas.filter={cueKinds:['filter'],value:gesture()};p.eventSchemas.topping={cueKinds:['topping'],value:number(0,p.toppings.length-1,true)};
  const count=t.mode==='lesson'?1:scope==='full'||scope==='cook'?j.ranks[rank].bowlsPerBatch??(rank==='chu'?j.ranks.tho_ca.bowlsPerBatch:j.parameters.poundStrokes[0]):j.parameters.poundStrokes[0];
  const orders=Array.from({length:count},(_,i)=>order(t,'o'+i,j.stationIds));
  function prep(o,start,apprentice){
    let at=start;
    if(apprentice){cue(t,o,'carry','gia_cua',at);at+=L;}
    else{
      const n=j.parameters.poundStrokes[0]+Math.floor(random()*(j.parameters.poundStrokes[1]-j.parameters.poundStrokes[0]+1));
      for(let i=0;i<n;i++){cue(t,o,'pound','gia_cua',at,{},copy(j.beats.find(b=>b.id==='pound').tol));at+=L+Math.round(random()*j.beats[0].tol.perfect);}
    }
    at+=L*2;cue(t,o,'filter','gia_cua',at,{input:'circle',gestureMs:L*2});at+=L;cue(t,o,'tip','gia_cua',at);return at;
  }
  if(scope==='prep'||scope==='apprentice'){
    const end=p.minDurationS*1000+L*2,block=L*(j.parameters.poundStrokes[1]+6),stride=(end-block-L*2)/Math.max(1,count-1);
    for(const [i,o]of orders.entries()){
      const start=count===1?L*2:L*2+i*stride;
      const before=t.cues.length;let at=prep(o,start,scope==='apprentice')+L;
      if(i===count-1){const shift=end-at;for(const c of t.cues.slice(before)){const shifted=makeCue({...c,visibleAtMs:c.visibleAtMs+shift,targetAtMs:c.targetAtMs+shift});t.cues[t.cues.indexOf(c)]=shifted;}at=end;}
      cue(t,o,'handoff','gia_cua',at);
    }
  }else{
    const first=orders[0];let at=L*2;
    if(scope==='full')at=prep(first,at,false)+L;
    const blanch=(p.blanch.perfect.min+p.blanch.perfect.max)/2;
    const work=blanch+(p.toppings.length+1)*L+p.pourHoldMs+L;
    const finish=p.minDurationS*1000+L*2;
    // Resolve simmer time from the genuine recipe workload. The last bowl
    // finishes the minimum shift with continuous heat and basket work.
    p.rieu.stageMs=(finish-at-windowMs/2-L*2-count*work-(count-1)*config.validation.minReactionMs)/3;
    if(p.rieu.stageMs<L)return ruleError('food_scene_too_dense');
    const high=at;cue(t,first,'heat_high','noi_rieu',at);at+=p.rieu.stageMs*3+windowMs/2;
    cue(t,first,'heat_low','noi_rieu',at,{},copy(j.beats.find(b=>b.id==='raft').tol),high+2*p.rieu.stageMs);at+=L;cue(t,first,'raft_lift','noi_rieu',at);at+=L;
    const firstDip=at;
    const gap=count===1?0:(finish-work-firstDip)/(count-1);
    if(count>1&&gap<work+config.validation.minReactionMs)return ruleError('food_scene_too_dense');
    for(const [i,o]of orders.entries()){
      let a=firstDip+i*gap;
      cue(t,o,'basket_down','chan_bat',a);const down=a;a+=blanch;cue(t,o,'basket_up','chan_bat',a,{},copy(p.blanch),down);
      for(let n=0;n<p.toppings.length;n++){a+=L;cue(t,o,'topping','chan_bat',a,{value:n});}
      a+=L+p.pourHoldMs;cue(t,o,'pour_release','chan_bat',a,{input:'hold',holdMs:p.pourHoldMs},copy(p.pour));a+=L;cue(t,o,'serve','chan_bat',a);
    }
  }
  return seal(t);
}
function rieuAt(r,p,now){
  if(r.highAt===null)return {stageId:'duc',broken:false,elapsedMs:0,lowered:false};
  const elapsed=Math.max(0,(r.lowAt??now)-r.highAt),n=elapsed<p.stageMs?0:elapsed<2*p.stageMs?1:elapsed<3*p.stageMs?2:elapsed<3*p.stageMs+p.windowMs?3:4;
  return {stageId:p.stages[n].id,broken:n===4,elapsedMs:elapsed,lowered:r.lowAt!==null};
}
function replay(events,t,nowMs){
  if(!guard(t,'banh_da_cua'))return invalid(t,'invalid_food_task');
  const checked=checkFoodEvents(events,t);if(!checked.ok)return invalid(t,checked.code);
  const p=t.params,beats=new Map(),served=new Map(),flags=[],cues=new Map(t.cues.map(c=>[c.id,c])),done=new Set();
  const prepStates=new Map(t.orders.map(o=>[o.id,{pounds:0,filter:null,filtered:false,tipped:false,carried:false,handed:false,tipAt:null}]));
  const bowls=new Map(t.orders.map(o=>[o.id,{basketAt:null,lifted:false,toppings:[],pourAt:null,poured:false,pourFinishedAt:null,pourAttempts:0,fill:0,served:false}]));
  const pot={highAt:null,lowAt:null,lifted:false};let activeBasket=null,last=-Infinity;
  function fail(code){flags.push(code);}
  for(const e of events){
    const c=cues.get(e.payload.cueId),a=p.actions[c.id],o=e.payload.orderId,s=prepStates.get(o),b=bowls.get(o),v=e.payload.value;
    if(e.reactionMs<p.minReactionMs||e.atMs-last<p.minReactionMs/4){fail('food_action_rate');break;}last=e.atMs;
    if(e.kind!==a.kind&&!(['pour_start','pour_cancel'].includes(e.kind)&&a.kind==='pour_release')){fail('food_action_mismatch');break;}
    if(done.has(c.id)&&!['filter','pour_start','pour_release','pour_cancel'].includes(e.kind)){fail('repeated_food_action');break;}
    if(['pound','carry','filter','tip','handoff'].includes(e.kind)&&!['full','prep','apprentice'].includes(p.scope)){fail('wrong_food_role');break;}
    switch(e.kind){
      case 'pound':
        if(s.filter||s.tipped){fail('pound_after_filter');break;}s.pounds++;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);break;
      case 'carry':s.carried=true;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);break;
      case 'filter':{
        if(s.tipped||p.scope==='apprentice'&&!s.carried){fail('filter_sequence');break;}
        if(v.phase==='start'){
          if(s.filter?.active){fail('filter_already_held');break;}
          const attempts=(s.filter?.attempts??0)+1;if(attempts>p.recipe.steps.length){fail('filter_attempts');break;}
          s.filter={active:true,attempts,points:[[v.x,v.y]],started:e.atMs};
        }else if(!s.filter?.active){fail('filter_without_hold');break;}
        else if(v.phase==='cancel'){s.filter.active=false;mark(beats,c.id,'miss');}
        else{
          s.filter.points.push([v.x,v.y]);if(s.filter.points.length>p.ui.stationIds.length*2+2){fail('filter_samples');break;}
          if(v.phase==='end'){
            let travel=0;const pts=s.filter.points;
            for(let i=1;i<pts.length;i++)travel+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
            const quadrants=new Set(pts.filter(([x,y])=>Math.hypot(x-.5,y-.5)>=.3).map(([x,y])=>x>=.5?(y>=.5?0:3):(y>=.5?1:2)));
            const g=quadrants.size===4&&travel>=2&&e.atMs-s.filter.started>=p.leadMs?'perfect':quadrants.size>=3&&travel>=1?'good':'miss';
            mark(beats,c.id,g);s.filter.active=false;s.filtered=true;done.add(c.id);
          }
        }break;
      }
      case 'tip':
        if(!s.filtered||s.filter?.active||s.tipped){fail('tip_without_filter');break;}s.tipped=true;s.tipAt=e.atMs;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);break;
      case 'handoff':
        if(!s.tipped||s.handed||!['prep','apprentice'].includes(p.scope)||e.atMs-s.tipAt>(p.serveFreshMs??p.leadMs*p.ui.stationIds.length*p.recipe.steps.length)){fail('handoff_sequence');break;}
        s.handed=true;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);served.set(o,{served:true,onTime:Math.abs(e.atMs-c.targetAtMs)<=p.leadMs,completeRecipe:false});break;
      case 'heat_high':
        if(pot.highAt!==null||!p.initialFiltered&&!prepStates.get(t.orders[0].id).tipped){fail('heat_without_filtered_broth');break;}pot.highAt=e.atMs;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);break;
      case 'heat_low':{
        if(pot.highAt===null||pot.lowAt!==null){fail('heat_sequence');break;}pot.lowAt=e.atMs;const r=rieuAt(pot,p.rieu,e.atMs);
        const elapsed=r.elapsedMs-3*p.rieu.stageMs;mark(beats,c.id,r.stageId==='noi_tang'?'perfect':r.stageId==='vo_tang'&&elapsed-p.rieu.windowMs<=p.rieu.goodBrokenMs?'good':'miss');done.add(c.id);break;
      }
      case 'raft_lift':
        if(pot.lowAt===null||pot.lifted){fail('raft_sequence');break;}pot.lifted=true;mark(beats,c.id,rieuAt(pot,p.rieu,e.atMs).broken?'miss':grade(e.atMs,c));done.add(c.id);break;
      case 'basket_down':
        if(!pot.lifted||activeBasket!==null||b.basketAt!==null||b.lifted){fail('basket_sequence');break;}activeBasket=o;b.basketAt=e.atMs;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);break;
      case 'basket_up':
        if(activeBasket!==o||b.basketAt===null||b.lifted){fail('basket_without_dip');break;}mark(beats,c.id,foodGrade(e.atMs-b.basketAt,p.blanch));b.lifted=true;activeBasket=null;done.add(c.id);break;
      case 'topping':
        if(!b.lifted||b.pourAt!==null||b.poured||b.toppings.includes(v)||v!==a.value){fail('topping_sequence');break;}b.toppings.push(v);mark(beats,c.id,grade(e.atMs,c));done.add(c.id);break;
      case 'pour_start':
        if(!b.lifted||b.toppings.length!==p.toppings.length||b.pourAt!==null||b.poured){fail('pour_sequence');break;}
        b.pourAt=e.atMs;b.pourAttempts++;if(b.pourAttempts>p.recipe.steps.length)fail('pour_attempts');break;
      case 'pour_cancel':
        if(b.pourAt===null){fail('release_without_hold');break;}b.pourAt=null;mark(beats,c.id,'miss');break;
      case 'pour_release':{
        if(b.pourAt===null||b.poured){fail('release_without_hold');break;}
        b.fill=(e.atMs-b.pourAt)/p.pourHoldMs;b.pourAt=null;b.poured=true;b.pourFinishedAt=e.atMs;
        const r=rieuAt(pot,p.rieu,e.atMs);const g=foodGrade(Math.round((b.fill-1)*1e12)/1e12,p.pour);mark(beats,c.id,r.broken?'miss':g);done.add(c.id);break;
      }
      case 'serve':{
        if(!b.poured||b.served||b.pourAt!==null||e.atMs-b.pourFinishedAt>(p.serveFreshMs??p.leadMs*p.ui.stationIds.length*p.recipe.steps.length)){fail('serve_sequence');break;}b.served=true;mark(beats,c.id,grade(e.atMs,c));done.add(c.id);
        const pre=prepStates.get(t.orders[0].id),allPounds=t.cues.filter(q=>q.kind==='pound'&&q.orderId===t.orders[0].id).every(q=>done.has(q.id));
        served.set(o,{served:true,onTime:Math.abs(e.atMs-c.targetAtMs)<=p.leadMs,completeRecipe:p.fullRecipe&&pre.tipped&&allPounds&&pot.lifted&&b.lifted&&b.toppings.length===p.toppings.length&&b.poured});break;
      }
      default:fail('unknown_food_action');
    }
    if(flags.length)break;
  }
  const now=Number.isFinite(nowMs)?Math.max(nowMs,events.at(-1)?.atMs??0):events.at(-1)?.atMs??0;
  const state={rieu:rieuAt(pot,p.rieu,now),prep:[...prepStates].map(([orderId,s])=>({orderId,...s})),bowls:[...bowls].map(([orderId,b])=>({orderId,...b,fill:b.pourAt===null?b.fill:(now-b.pourAt)/p.pourHoldMs})),done:[...done],activeBasket};
  return result(t,state,beats,flags,served);
}
export const replayBanhDaCua=ruleFunction(replay);
export const createBanhDaCuaPlugin=ruleFunction(opts=>{
  const config=prepare('banh_da_cua',opts);if(config.ok===false)return config;
  return definePlugin({id:'banh_da_cua',group:'food',roles:config.job.roles,
    makeTask:ruleFunction((seed,rank,ctx)=>plan(config,seed,rank,ctx)),
    minDurationS:ruleFunction(task=>guard(task,'banh_da_cua')?task.params.minDurationS:0),score:ruleFunction((events,task)=>replay(events,task))});
});
