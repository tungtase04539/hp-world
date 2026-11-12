import {ruleError,ruleFunction} from '../../econ.js';
import {createFoodRecipePlugin} from './nem_cua_be.js';

const number=(min,max)=>({type:'number',min,max});
const midpoint=a=>(a[0]+a[1])/2;
function buildCoffee(h){
  const {task,job,ctx,random}=h,l=task.params.limits;
  if(ctx.coOrder!==undefined&&ctx.coOrder!==false)return ruleError('invalid_co_order');
  const allowed=task.mode==='lesson'||h.rankIndex>=2?['ca_phe','bac_xiu','ca_phe_muoi']:h.rankIndex===1?['ca_phe','bac_xiu']:['ca_phe'];
  const selected=ctx.foodIds??allowed;
  if(selected.some(id=>!allowed.includes(id))||task.mode==='lesson'&&selected.length!==1&&ctx.foodIds!==undefined)return ruleError('invalid_food_selection');
  const phinBand=job.ranks[task.rank]?.phins??job.ranks.tho_ca.phins;
  const phins=task.mode==='lesson'?1:phinBand[0]+Math.floor(random()*(phinBand[1]-phinBand[0]+1));
  const waves=task.mode==='lesson'?1:Math.max(2,Math.round(task.durationS/job.lesson.durationS));
  const bloomTol=job.beats.find(b=>b.id==='bloom').tol,interval=job.parameters.dripIntervalMs;
  Object.assign(l,{phins,phinStages:job.phin.stages,layerIds:job.parameters.layerIds,dripIntervalMs:interval,dripTargetMs:midpoint(interval),bloomTol,
    tampDurationMs:l.cueLeadMs*2,pourDurationMs:l.cueLeadMs,secondDurationMs:l.cueLeadMs*2,foamDurationMs:l.cueLeadMs*3});
  const waveLength=(l.minDurationS*1000+l.cueLeadMs)/waves;
  const prepLength=l.tampDurationMs+l.pourDurationMs+l.cueLeadMs;
  const finishingLength=l.cueLeadMs*3+l.foamDurationMs;
  const desiredDrip=Math.max(interval[1]*l.phinStages.length,waveLength-(phins*prepLength+midpoint([bloomTol.perfect.min,bloomTol.perfect.max])+l.secondDurationMs+phins*finishingLength));
  const dropCount=Math.ceil(desiredDrip/l.dripTargetMs);l.dripDurationMs=dropCount*l.dripTargetMs;
  for(let wave=0;wave<waves;wave++)for(let phin=0;phin<phins;phin++){
    const foodId=selected[(wave*phins+phin)%selected.length];
    const variant=foodId==='ca_phe'?(random()<.5?'den_da':'nau'):foodId;
    const included=variant==='den_da'?[0]:foodId==='bac_xiu'?[0,1,2]:foodId==='ca_phe_muoi'?[0,1,3]:[0,1];
    const weights=job.parameters.layerIds.map((_,i)=>included.includes(i)?1+random():0),sum=weights.reduce((a,b)=>a+b,0),targets=weights.map(v=>Math.round(v/sum*10000)/10000);
    const order=h.addOrder({foodId,phin,wave,fullRecipe:true,variant,layerTargets:targets,recipeId:'recipe_'+foodId});
    let now=wave*waveLength+l.cueLeadMs+phin*prepLength;
    const add=(stageId,kind,mode,metric,extra={})=>{
      now+=h.gap();const op=h.add(order,{stageId,kind,mode,metric,stationId:'pha_phin',...extra});
      if(mode==='hold'){op.startAtMs=now;now+=op.durationMs;}op.targetAtMs=now;return op;
    };
    add('bot','grounds','tap','ratio',{target:1,measureTol:l.ratioTol,valueSchema:number(0,1)});
    add('bot','tamp','hold','duration',{durationMs:l.tampDurationMs,measureTol:l.ratioTol});
    const bloom=add('u','bloom','hold','duration',{durationMs:l.pourDurationMs,measureTol:l.ratioTol});
    now+=midpoint([bloomTol.perfect.min,bloomTol.perfect.max]);
    const bloomMiddle=midpoint([bloomTol.perfect.min,bloomTol.perfect.max]);
    const second=add('che','second','hold','duration',{durationMs:l.secondDurationMs,measureTol:l.ratioTol,bloomCueId:bloom.cueId,bloomTol,cueTol:bloomTol,visibleAtMs:bloom.targetAtMs+bloomTol.good.min-l.cueLeadMs,timingWindow:{perfect:[bloomTol.perfect.min-bloomMiddle,bloomTol.perfect.max-bloomMiddle],good:[bloomTol.good.min-bloomMiddle,bloomTol.good.max-bloomMiddle]}});
    const overshoot=second.startAtMs-(bloom.targetAtMs+bloomMiddle);second.startAtMs-=overshoot;second.targetAtMs-=overshoot;now-=overshoot;
    add('giot','drip','tap','drip',{target:l.dripTargetMs,valueSchema:number(interval[0]/2,interval[1]*2)});
    now=second.targetAtMs+l.dripDurationMs;
    add('giot','collect','tap','none',{afterCueId:second.cueId,dropCount});
    for(let i=0;i<targets.length;i++)add('pha','ratio','tap','ratio',{target:targets[i],componentId:l.layerIds[i],measureTol:l.ratioTol,cueTol:l.ratioTol,valueSchema:number(0,1)});
    if(foodId==='ca_phe_muoi')add('pha','foam','hold','duration',{durationMs:l.foamDurationMs,measureTol:l.ratioTol,cueTol:job.beats.find(b=>b.id==='foam').tol});
    add('dua','ice','tap','enum',{target:true,valueSchema:{type:'boolean'}});
    add('dua','serve','tap','none');
  }

  // Reserve one input lane for every tap and entire hold. Only an order's own
  // successors inherit its delay: bloom and extraction remain passive, so
  // another phin can use the lane while they run.
  const queues=task.orders.map(order=>({index:0,delay:0,ops:task.params.operations.filter(op=>op.orderId===order.id)}));
  const ready=q=>(q.ops[q.index].startAtMs??q.ops[q.index].targetAtMs)+q.delay;
  let freeAt=-Infinity;
  while(queues.some(q=>q.index<q.ops.length)){
    const pending=queues.filter(q=>q.index<q.ops.length).sort((a,b)=>ready(a)-ready(b));
    const q=pending[0],op=q.ops[q.index];
    // Finish one cup through serve before selecting another. On touch, R1
    // cycles to phins 5/6 except while it serves a ready cup; interleaving the
    // finishing taps could otherwise strand a cup behind that contextual key.
    const block=op.kind==='collect'?q.ops.slice(q.index):[op];
    const delay=Math.max(ready(q),freeAt+l.minActionGapMs)-(op.startAtMs??op.targetAtMs);
    for(const row of block){
      row.targetAtMs+=delay;if(row.startAtMs!==undefined)row.startAtMs+=delay;
      // The second pour becomes visible relative to actual bloom completion.
      if(row.visibleAtMs!==undefined)row.visibleAtMs+=q.delay;
    }
    q.delay=delay;q.index+=block.length;freeAt=block.at(-1).targetAtMs;
  }
  // Reach the duration floor with actual extraction on the last cup. Extending
  // only its final block keeps earlier waves playable and cannot overlap a
  // later action. There is no idle/end event or extra active hold.
  const extraDrops=Math.max(0,Math.ceil((l.minDurationS*1000+l.cueLeadMs-freeAt)/l.dripTargetMs));
  if(extraDrops){
    const last=task.params.operations.reduce((a,b)=>a.targetAtMs>b.targetAtMs?a:b);
    const finish=task.params.operations.filter(o=>o.orderId===last.orderId),from=finish.findIndex(o=>o.kind==='collect');
    finish[from].dropCount+=extraDrops;
    l.dripDurationMs=Math.max(l.dripDurationMs,finish[from].dropCount*l.dripTargetMs);
    for(const op of finish.slice(from)){op.targetAtMs+=extraDrops*l.dripTargetMs;if(op.startAtMs!==undefined)op.startAtMs+=extraDrops*l.dripTargetMs;}
  }
}
export const createCaPhePlugin=ruleFunction(input=>createFoodRecipePlugin('ca_phe',input,buildCoffee));
