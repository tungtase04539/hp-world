
const frozen=v=>{if(v&&typeof v==='object'){for(const c of Object.values(v))frozen(c);Object.freeze(v);}return v;};
const finite=Number.isFinite;
const cssLeases=new WeakMap();
function leaseCss(doc,jobId){
  if(!doc?.createElement||!doc.head)return ()=>{};
  let jobs=cssLeases.get(doc);if(!jobs){jobs=new Map();cssLeases.set(doc,jobs);}
  let entry=jobs.get(jobId);if(!entry){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/food_'+jobId+'.css',import.meta.url).href;doc.head.append(link);entry={link,refs:0};jobs.set(jobId,entry);}
  entry.refs++;let dead=false;return ()=>{if(dead)return;dead=true;if(--entry.refs===0){entry.link.remove();jobs.delete(jobId);if(!jobs.size)cssLeases.delete(doc);}};
}
const matches=(v,s)=>{
  if(!s)return v===undefined;
  if(s.type==='number'||s.type==='range')return finite(v)&&v>=s.min&&v<=s.max&&(!s.integer||Number.isInteger(v));
  if(s.type==='enum')return s.values.includes(v);
  if(s.type==='boolean')return typeof v==='boolean';
  if(s.type==='object')return v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===Object.keys(s.fields).length&&Object.keys(v).every(k=>Object.hasOwn(s.fields,k)&&matches(v[k],s.fields[k]));
  return false;
};
const exact=v=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>['kind','cueId','orderId','stationId','value'].includes(k));

// One pair-local implementation keeps keyboard and the revision-2 pointer
// bridge on the same measured action path. The injected host owns the clock.
export const mountFoodRecipe=Object.freeze((input,jobId)=>{
  const {root,task,catalog,presentation,clock,emit,onExit}=input||{};
  if(!root?.addEventListener||task?.jobId!==jobId||!catalog?.byFood||!presentation?.setState||typeof clock?.now!=='function'||typeof emit!=='function'||!Array.isArray(task.params?.operations)||!task.params.limits||!task.params.eventSchemas||!task.params.orderMeta||!task.params.economy?.quality||!Array.isArray(task.orders)||!Array.isArray(task.cues))return Object.freeze({ok:false,code:'food_mount_ports_required'});
  const doc=root.ownerDocument,win=doc?.defaultView,ops=task.params.operations,cues=new Map(task.cues.map(c=>[c.id,c])),byId=new Map(ops.map(o=>[o.cueId,o])),limits=task.params.limits;
  const lang=(doc?.documentElement?.lang||'vi').startsWith('en')?'en':'vi';
  const releaseCss=leaseCss(doc,jobId);
  const oldTab=root.tabIndex,oldFocus=doc?.activeElement,listeners=[],events=[],handles=new Set(),downKeys=new Map(),pendingCancels=new Map();
  let dead=false,disposing=false,painting=false,now=-Infinity,station=null,phin=0,selected=null,pointer=null,heldKeys=null,handle=null,servingOrder=null,lastOrderId=null,feedback=null,feedbackId=0,lastReplay={quality:task.params.economy.quality.min,orders:[],beats:[]};
  const stateByOrder=new Map(task.orders.map(o=>[o.id,{index:0,held:null,flipped:false}]));
  const a11y=()=>({leftHanded:root.dataset?.foodLeftHanded==='true',tapToHold:root.dataset?.foodTapToHold==='true',reducedMotion:root.dataset?.foodReducedMotion==='true'||win?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true});
  const listen=(el,type,fn)=>{if(!el?.addEventListener)return;el.addEventListener(type,fn);listeners.push(()=>el.removeEventListener(type,fn));};
  const grades=new Map(),completed=new Map();
  const gradeRank={miss:0,ok:1,good:2,perfect:3};
  const lower=(a,b)=>gradeRank[a]<gradeRank[b]?a:b;
  const inTol=(v,t)=>typeof t==='number'?Math.abs(v)<=t:t?.type==='range'?v>=t.min&&v<=t.max:false;
  function estimate(){
    const floor=task.params.economy.quality.min,ceiling=task.params.economy.quality.max;
    const B=ops.reduce((n,o)=>n+limits.gradeValues[grades.get(o.cueId)??'miss'],0)/ops.length;
    const orders=task.orders.map(o=>{const s=stateByOrder.get(o.id),served=s.index===o.steps.length,last=cues.get(o.steps.at(-1));return {orderId:o.id,served,onTime:served&&completed.get(last.id)<=last.targetAtMs+limits.timingTol.good};});
    const O=floor+(ceiling-floor)*orders.filter(o=>o.onTime).length/orders.length;
    lastReplay={quality:Math.max(floor,Math.min(ceiling,limits.qualityWeights.beats*B+limits.qualityWeights.orders*O)),orders,beats:[...grades].map(([cueId,grade])=>({cueId,grade}))};
  }
  function measure(op,e,s){
    const accuracy=e.atMs-cues.get(op.cueId).targetAtMs,error=Math.abs(accuracy),window=op.timingWindow;
    const timingGrade=window?(accuracy>=window.perfect[0]&&accuracy<=window.perfect[1]?'perfect':accuracy>=window.good[0]&&accuracy<=window.good[1]?'good':'miss'):error<=limits.timingTol.perfect?'perfect':error<=limits.timingTol.good?'good':'miss';
    let grade='perfect';
    let deviation;
    if(op.metric==='ratio')deviation=Number((e.payload.value-op.target).toFixed(12));
    if(op.metric==='duration'&&op.kind!=='high')deviation=(e.atMs-s.startedAt-op.durationMs)/op.durationMs;
    if(deviation!==undefined)grade=inTol(deviation,op.measureTol.perfect)?'perfect':inTol(deviation,op.measureTol.good)?'good':'miss';
    if(op.metric==='enum'||op.metric==='count')grade=lower(grade,e.payload.value===op.target?'perfect':'miss');
    if(op.metric==='gesture'){
      const {dx,dy}=e.payload.value,d=op.target,right=d==='up'?dy<0&&Math.abs(dy)>Math.abs(dx):d==='left'?dx<0&&Math.abs(dx)>Math.abs(dy):dx>0&&Math.abs(dx)>Math.abs(dy);
      grade=lower(grade,!right?'miss':Math.hypot(dx,dy)>=limits.minSwipePx?'perfect':'good');
    }
    if(op.kind==='high'){
      const progress=(e.atMs-s.startedAt)/op.fullHeatMs;
      grade=progress>=limits.fryTarget[0]&&progress<=limits.fryTarget[1]?'perfect':progress>=limits.fryGood[0]&&progress<=limits.fryGood[1]?'good':'miss';
    }
    if(op.kind==='second'){
      const elapsed=s.startedAt-completed.get(op.bloomCueId);
      grade=lower(grade,inTol(elapsed,op.bloomTol.perfect)?'perfect':inTol(elapsed,op.bloomTol.good)?'good':'miss');
    }
    if(op.kind==='drip')grade=e.payload.value>=limits.dripIntervalMs[0]&&e.payload.value<=limits.dripIntervalMs[1]?'perfect':'miss';
    if(op.kind==='foam'&&grade!=='perfect')grade='miss';
    return lower(grade,timingGrade);
  }
  function available(){return task.orders.flatMap(o=>{const s=stateByOrder.get(o.id),op=byId.get(o.steps[s.index]);return op?[op]:[];});}
  function expectedAt(op){const s=stateByOrder.get(op?.orderId);if(!s)return task.durationS*1000;if(s.held&&op.kind==='high'&&!s.flipped)return op.flipAtMs;return s.held?op.targetAtMs:op.startAtMs??op.targetAtMs;}
  function choose(){
    const all=available(),holds=pointer||heldKeys;
    if(holds&&byId.has(holds.cueId))return byId.get(holds.cueId);
    const candidates=all.filter(o=>(!station||o.stationId===station)&&(jobId!=='ca_phe'||task.params.orderMeta[o.orderId].phin===phin));
    return (candidates.length?candidates:all).sort((a,b)=>expectedAt(a)-expectedAt(b)||a.cueId.localeCompare(b.cueId))[0]??null;
  }
  function canonical(op,kind,value){
    if(dead||!op)return false;const atMs=clock.now(),cue=cues.get(op.cueId);
    if(!finite(atMs)||atMs<now||events.length&&atMs-events.at(-1).atMs<limits.minActionGapMs||atMs<cue.visibleAtMs+limits.minReactionMs||atMs>task.durationS*1000)return false;
    const e={atMs,reactionMs:atMs-cue.visibleAtMs,kind,payload:{cueId:cue.id,orderId:cue.orderId,stationId:cue.stationId,...(value===undefined?{}:{value})}};
    const schema=task.params.eventSchemas[kind];
    if(!schema?.cueKinds.includes(op.kind)||!matches(value,schema.value))return false;
    const sizes=task.params.eventLimits;
    if(events.length>=sizes.maxEvents||new TextEncoder().encode(JSON.stringify(e)).length>sizes.maxEventBytes||new TextEncoder().encode(JSON.stringify({taskId:'\u0000'.repeat(160),reqId:'\u0000'.repeat(160),events:[...events,e]})).length>sizes.bodyLimit)return false;
    const s=stateByOrder.get(op.orderId),order=task.orders.find(o=>o.id===op.orderId);
    if(order.steps[s.index]!==op.cueId&&kind!=='paper_replace')return false;
    if(op.kind==='fold'&&s.broken)return false;
    let beat=null;
    if(kind===op.kind+'_start'){
      if(!['hold','fire'].includes(op.mode)||s.held)return false;
      if(op.mode==='fire'&&task.orders.some(o=>{
        const other=stateByOrder.get(o.id),held=byId.get(other.held);
        return task.params.orderMeta[o.id].pan===task.params.orderMeta[op.orderId].pan&&held?.mode==='fire'&&held.kind!==op.kind;
      }))return false;
      s.held=op.cueId;s.startedAt=atMs;s.flipped=false;
    }else if(kind===op.kind+'_cancel'){
      if(op.mode!=='hold'||s.held!==op.cueId)return false;s.held=null;beat='miss';
    }else if(kind===op.kind+'_flip'){
      if(op.kind!=='high'||s.held!==op.cueId||s.flipped)return false;s.flipped=true;
    }else if(kind==='paper_replace'){
      if(op.kind!=='paper'||!s.broken||s.held||atMs-s.lastAt<limits.cueLeadMs)return false;s.broken=false;beat='miss';
    }else{
      if(op.mode==='hold'||op.mode==='fire'){
        if(kind!==op.kind+'_end'||s.held!==op.cueId||atMs-s.startedAt<limits.minReactionMs||op.kind==='high'&&!s.flipped)return false;
      }else if(kind!==op.kind)return false;
      if(op.kind==='rest'&&atMs-completed.get(op.afterCueId)<limits.restMs)return false;
      if(op.kind==='collect'&&atMs-completed.get(op.afterCueId)+limits.minActionGapMs<op.dropCount*(s.drip??limits.dripTargetMs))return false;
      if(op.valueSchema?.type==='number'&&(!finite(value)||value<op.valueSchema.min||value>op.valueSchema.max))return false;
      if(op.metric==='gesture'&&(!value||!finite(value.dx)||!finite(value.dy)))return false;
      beat=measure(op,e,s);s.held=null;
      let advance=true;
      if(op.metric==='gesture'){
        const {dx,dy}=value,d=op.target;advance=d==='up'?dy<0&&Math.abs(dy)>Math.abs(dx):d==='left'?dx<0&&Math.abs(dx)>Math.abs(dy):dx>0&&Math.abs(dx)>Math.abs(dy);s.broken=!advance;
      }
      if(op.kind==='paper')s.broken=value!=='damp';
      if(op.kind==='drip')s.drip=value;
      if(advance){s.index++;completed.set(op.cueId,atMs);}
    }
    if(beat)grades.set(op.cueId,grades.has(op.cueId)?lower(grades.get(op.cueId),beat):beat);
    s.lastAt=atMs;lastOrderId=op.orderId;events.push(frozen(e));estimate();feedback=beat;feedbackId++;
    // Presentation feedback is optional: it must not interrupt canonical logs.
    try{emit(e);}catch{ /* host callback cannot corrupt the mount's state */ }
    return true;
  }
  function cancelHold(hold){
    if(!hold)return true;const op=byId.get(hold.cueId),s=stateByOrder.get(op?.orderId);
    if(op?.mode!=='hold'||s?.held!==hold.cueId){pendingCancels.delete(hold.cueId);return true;}
    const accepted=canonical(op,op.kind+'_cancel');
    // A switch may follow a start inside the minimum event gap. Keep its
    // cancellation until a real input/update can record it, after UI refs clear.
    if(accepted)pendingCancels.delete(hold.cueId);else pendingCancels.set(hold.cueId,hold);
    return accepted;
  }
  function retryCancels(){for(const hold of [...pendingCancels.values()])cancelHold(hold);}
  function cancel(){const a=pointer,b=heldKeys;pointer=null;heldKeys=null;downKeys.clear();cancelHold(a);if(b?.cueId!==a?.cueId)cancelHold(b);paint(clock.now());}
  const valueAt=(op,x)=>{
    if(op.metric==='ratio')return Math.max(0,Math.min(1,x));
    if(op.kind==='crab')return Math.min(2,Math.floor(x*3));
    if(op.kind==='paper')return x<1/3?'dry':x>2/3?'soaked':'damp';
    if(op.kind==='cut')return Math.max(0,Math.min(limits.cutsPerRoll,Math.round(x*limits.cutsPerRoll)));
    if(op.kind==='drip')return limits.dripIntervalMs[0]/2+x*(limits.dripIntervalMs[1]*2-limits.dripIntervalMs[0]/2);
    return op.target;
  };
  function step(op,value){
    if(!op)return;const s=stateByOrder.get(op.orderId);
    if(op.mode==='fire'){
      if(!s.held)canonical(op,op.kind+'_start');else if(op.kind==='high'&&!s.flipped)canonical(op,op.kind+'_flip');else canonical(op,op.kind+'_end');
    }else if(op.mode==='tap')canonical(op,op.kind,value===undefined?op.target:value);
  }
  function repair(op){const paper=ops.find(o=>o.orderId===op.orderId&&o.kind==='paper');if(paper)canonical(paper,'paper_replace');}
  function touch(op,v){
    if(!v||!['start','move','end','cancel'].includes(v.phase)||!finite(v.x)||!finite(v.y)||v.x<0||v.x>1||v.y<0||v.y>1)return;
    const left=a11y().leftHanded,x=left?1-v.x:v.x;
    if(v.phase==='start'){
      if(pointer){cancelHold(pointer);pointer=null;}
      pointer={cueId:op.cueId,x:v.x,y:v.y,lastX:x,at:clock.now()};
      if(op.mode==='hold'&&!stateByOrder.get(op.orderId).broken&&!canonical(op,op.kind+'_start'))pointer=null;
    }else if(v.phase==='move'){if(pointer?.cueId===op.cueId)pointer.lastX=x;}
    else{
      const h=pointer;pointer=null;if(!h||h.cueId!==op.cueId)return;
      if(v.phase==='cancel'){cancelHold(h);return;}
      if(stateByOrder.get(op.orderId).broken&&op.kind==='fold'){repair(op);return;}
      if(op.mode==='hold'){
        let value;
        if(op.metric==='gesture'){
          const rect=presentation.layout?.work??root.getBoundingClientRect?.()??{w:366,h:410};
          const w=rect.w??rect.width,hgt=rect.h??rect.height;
          value={dx:Math.round((v.x-h.x)*w*(left?-1:1)),dy:Math.round((v.y-h.y)*hgt)};
        }
        if(!canonical(op,op.kind+'_end',value)&&!cancelHold(h))pointer=h;
      }else step(op,valueAt(op,x));
    }
  }
  function intent(e){
    if(dead||disposing)return;retryCancels();const v=e.detail;if(!exact(v)||typeof v.kind!=='string')return;
    if(v.kind==='leave'){cancel();onExit?.();return;}
    if(v.kind==='tabs'){
      cancel();feedback=null;if(jobId==='ca_phe'&&Number.isInteger(v.value)&&v.value>=0&&v.value<limits.phins)phin=v.value;
      else if(jobId==='nem_cua_be'&&task.orders.some(o=>o.stationIds.includes(v.value)))station=v.value;
      paint(clock.now());return;
    }
    const op=byId.get(v.cueId);if(!op||op.orderId!==v.orderId||op.stationId!==v.stationId)return;
    if(v.kind==='work')touch(op,v.value);
    else if(v.kind==='btn'){
      if(v.value==='R1'&&stateByOrder.get(op.orderId).broken){repair(op);paint(clock.now());return;}
      if(jobId==='ca_phe'&&v.value==='R1'&&op.kind!=='serve'){cancel();phin=(phin+1)%limits.phins;}
      else if(jobId==='nem_cua_be'&&(v.value==='R2'&&op.kind!=='high'||v.value==='R3'&&op.kind!=='low'))return;
      else if(v.value==='R1'&&jobId==='nem_cua_be'&&op.kind!=='serve'&&op.kind!=='handoff')return;
      else if(op.mode==='hold')return;
      else step(op);
    }else canonical(op,v.kind,v.value);
    paint(clock.now());
  }
  function keyboard(e,up=false){
    if(dead||e.isComposing||e.ctrlKey||e.altKey||e.metaKey||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
    retryCancels();
    const key=e.code||e.key;
    if(up){const hold=downKeys.get(key);downKeys.delete(key);if(!hold)return;
      if(a11y().tapToHold)return;
      if(heldKeys?.cueId===hold.cueId)heldKeys=null;
      const op=byId.get(hold.cueId);if(!canonical(op,op.kind+'_end',hold.value)&&!cancelHold(hold))heldKeys=hold;paint(clock.now());return;
    }
    if(e.repeat)return;
    const recognized=['Escape','Space','Enter','KeyQ','KeyE','KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Digit1','Digit2','Digit3','BracketLeft','BracketRight'];
    if(!recognized.includes(key))return;e.preventDefault?.();
    if(key==='Escape'){cancel();onExit?.();return;}
    if(jobId==='ca_phe'&&(key==='KeyQ'||key==='KeyE')&&(key==='KeyQ'||selected?.kind!=='serve')){
      cancel();feedback=null;phin=(phin+(key==='KeyQ'?-1:1)+limits.phins)%limits.phins;paint(clock.now());return;
    }
    if(jobId==='nem_cua_be'&&key.startsWith('Digit')){cancel();feedback=null;const ids=[...new Set(ops.map(o=>o.stationId))];station=ids[Number(key.slice(-1))-1]??station;paint(clock.now());return;}
    const op=selected;if(!op)return;
    if(key==='Space'&&stateByOrder.get(op.orderId).broken){repair(op);paint(clock.now());return;}
    if(key==='BracketLeft'||key==='BracketRight'){
      if(op.metric==='ratio'||op.kind==='drip'||op.kind==='crab'||op.kind==='cut'){
        const current=op.kind==='drip'?op.target:0,delta=op.kind==='drip'?limits.dripTargetMs/10:op.kind==='crab'||op.kind==='cut'?1:.01;
        inputs.set(op.cueId,Math.max(op.valueSchema.min,Math.min(op.valueSchema.max,(inputs.get(op.cueId)??current)+(key==='BracketLeft'?-delta:delta))));paint(clock.now());
      }return;
    }
    if(jobId==='nem_cua_be'&&key==='KeyQ'&&op.kind!=='low'||jobId==='nem_cua_be'&&key==='KeyE'&&op.kind!=='high')return;
    if(op.mode==='hold'){
      if(a11y().tapToHold&&heldKeys?.cueId===op.cueId){const h=heldKeys;heldKeys=null;downKeys.delete(key);if(!canonical(op,op.kind+'_end',h.value)&&!cancelHold(h))heldKeys=h;paint(clock.now());return;}
      let value;
      if(op.metric==='gesture'){
        const dirs={KeyW:'up',ArrowUp:'up',KeyA:'left',ArrowLeft:'left',KeyS:'down',ArrowDown:'down',KeyD:'right',ArrowRight:'right'},d=dirs[key];
        if(!d&&key!=='Space')return;const direction=d??'up',px=limits.minSwipePx;
        value={dx:direction==='left'?-px:direction==='right'?px:0,dy:direction==='up'?-px:direction==='down'?px:0};
      }
      if(canonical(op,op.kind+'_start')){heldKeys={cueId:op.cueId,value};downKeys.set(key,heldKeys);}
    }else if(key==='Space'||key==='Enter'||jobId==='ca_phe'&&key==='KeyE'||jobId==='nem_cua_be'&&(key==='KeyQ'||key==='KeyE'))step(op,inputs.get(op.cueId)??(op.metric==='ratio'||op.kind==='crab'?0:undefined));
    paint(clock.now());
  }
  const inputs=new Map();
  function paint(at){
    if(dead||painting||!finite(at))return;painting=true;
    try{
      retryCancels();
      selected=choose();const op=selected,c=op?cues.get(op.cueId):null,meta=op?task.params.orderMeta[op.orderId]:null,s=stateByOrder.get(op?.orderId??lastOrderId);
      const waitReady=op?.kind==='rest'?at-completed.get(op.afterCueId)>=limits.restMs:op?.kind==='collect'?at-completed.get(op.afterCueId)+limits.minActionGapMs>=op.dropCount*(s.drip??limits.dripTargetMs):true;
      const active=!!op&&at>=c.visibleAtMs+limits.minReactionMs&&at<=task.durationS*1000&&waitReady,held=!!s?.held,accessibility=a11y();
      const stage=op?limits.loop.find(r=>r.id===op.stageId):null,progress=op?.durationMs&&held?Math.max(0,(at-events.findLast(e=>e.kind===op.kind+'_start'&&e.payload.cueId===op.cueId).atMs)/op.durationMs):0;
      let stageId=op?.stageId??null;
      if(jobId==='ca_phe'){
        stageId=!op?'xong':op.kind==='grounds'||op.kind==='tamp'?'kho':op.kind==='bloom'?'u':op.kind==='second'?(at<op.startAtMs?'no':'che'):op.kind==='drip'||op.kind==='collect'?'giot':'xong';
      }
      const elapsed=op&&held?Math.max(0,at-(s.startedAt??at)):0;
      const fryProgress=op?.kind==='high'?elapsed/op.fullHeatMs:op?.kind==='low'?elapsed/op.durationMs*limits.lowColourTarget:progress;
      const operationWord=s?.broken?'Giấy rách · Space / Ra đĩa để thay':stage?.[lang]??stage?.vi??'Xong ca';
      const measurement=op?.kind==='crab'?`Cua khỏe: ${op.target+1}`:op?.kind==='paper'?'Khô · Ẩm · Ướt':op?.metric==='ratio'?`${Math.round((inputs.get(op.cueId)??0)*100)}% / ${Math.round(op.target*100)}%`:op?.metric==='gesture'?({up:'Vuốt lên',down:'Vuốt xuống',left:'Vuốt trái',right:'Vuốt phải'}[op.target]??'Vuốt'):`${Math.max(0,Math.round((expectedAt(op??{})-at)/1000)||0)} s`;
      const foldWord=op?.metric==='gesture'?({up:'Gấp lên',down:'Gấp xuống',left:'Gấp trái',right:'Gấp phải'}[op.target]??'Gấp')+` · ${limits.minSwipePx} px`:'Nếp gấp';
      const workLabel=operationWord+' · '+measurement;
      const controls=Object.entries(limits.controls.touch.elements).map(([id,d])=>({id,kind:d.kind,label:id==='work'?workLabel:id==='R1'&&s?.broken?'Thay giấy':id==='R1'&&jobId==='ca_phe'&&op?.kind!=='serve'?`Phin ${(phin+1)%limits.phins+1}`:d.action||limits.controls.touch.map[id],enabled:id==='tabs'||id==='R1'&&jobId==='ca_phe'&&op?.kind!=='serve'||active}));
      const dripOp=ops.find(o=>o.kind==='drip'),dripMs=op?.kind==='drip'?(inputs.get(op.cueId)??s?.drip??limits.dripTargetMs):s?.drip??limits.dripTargetMs;
      const dripWord=jobId==='ca_phe'?(dripMs<limits.dripIntervalMs[0]?'Nhanh':dripMs>limits.dripIntervalMs[1]?'Chậm':'Đều'):'';
      const gauges=limits.gauges.map(g=>({id:g.id,kind:g.kind,value:g.id==='ratio'||g.id==='layers'?(inputs.get(op?.cueId)??0):g.id==='drip'?dripMs:g.id==='fry'?fryProgress:g.id==='foam'?progress:s?.index??0,min:g.id==='drip'?dripOp.valueSchema.min:0,max:g.id==='drip'?dripOp.valueSchema.max:g.id==='square'||g.id==='swipe'||g.id==='phin'?Math.max(1,task.orders.find(o=>o.id===op?.orderId)?.steps.length??1):Math.max(1,progress,fryProgress),
        target:g.id==='drip'?limits.dripTargetMs:(g.id==='ratio'||g.id==='layers')&&typeof op?.target==='number'?op.target:undefined,word:g.id==='drip'?`Giọt: ${dripWord} · ${Math.round(dripMs)} ms`:g.id==='phin'?`Phin ${phin+1}/${limits.phins}`:g.id==='fry'?`Lửa ${op?.kind==='high'?'to':'nhỏ'} · ${Math.round(fryProgress*100)}%`:g.id==='foam'?`Kem ${Math.round(progress*100)}%`:g.id==='swipe'?foldWord:g.id==='square'?'Cuộn vuông':g.id==='ratio'||g.id==='layers'?op?.metric==='ratio'?measurement:jobId==='ca_phe'?'Tỉ lệ lớp':'Tỉ lệ nhân':operationWord}));
      const cleanGauges=gauges.map(g=>{const row={...g};if(!finite(row.value))row.value=0;if(!finite(row.target))delete row.target;return row;});
      const detailStation=op?.stationId??task.orders[0]?.stationIds[0];
      const model={jobId,stationId:detailStation,orderId:op?.orderId??null,cueId:op?.cueId??null,stageId,quality:lastReplay.quality,remainingMs:Math.max(0,task.durationS*1000-at),gauges:cleanGauges,controls,accessibility,feedback:feedback?{kind:feedback,id:'f'+feedbackId}:null,
        detail:{[detailStation]:{activePhin:phin,phins:limits.phins??0,pan:meta?.pan??0,seat:meta?.seat??null,state:op?.kind==='serve'?'plated':op?.kind==='high'||op?.kind==='low'?'cooking':'prepped',ramp:jobId==='nem_cua_be'?'FRY':null,progress:fryProgress,stage:op?.stageId??null,next:operationWord}}};
      // Replacement snapshots may cancel the presentation's pointer hold. Avoid
      // switching cues while the user is holding; the shared lifecycle releases it.
      try{presentation.setState(model);}catch{ /* unavailable feedback must not change evidence */ }
      if(detailStation&&presentation.state?.stationId!==detailStation||detailStation!==currentStation){presentation.setStation?.(detailStation,{x:0,y:0,z:0,yaw:0});currentStation=detailStation;}
      const frame=root.querySelector?.('.food-frame'),hint=root.querySelector?.('.food-hint');
      frame?.classList?.add(jobId==='ca_phe'?'food-ca-phe':'food-nem-cua-be');
      if(hint){hint.dataset.foodInstruction=workLabel;hint.style?.setProperty('--food-cue-progress',String(c?Math.max(0,Math.min(1,(at-c.visibleAtMs)/Math.max(1,expectedAt(op)-c.visibleAtMs))):1));hint.setAttribute('aria-label',workLabel);}
      presentation.setOrders?.(task.orders.map(o=>({id:o.id,foodId:o.foodId,seat:jobId==='ca_phe'?'P'+(task.params.orderMeta[o.id].phin+1):task.params.orderMeta[o.id].seat==='cuon_a'?'A':'B',wait:lastReplay.orders.find(r=>r.orderId===o.id)?.served?0:Math.max(0,1-at/(task.durationS*1000))})));
      if(op?.orderId!==servingOrder){if(handle){presentation.removeServing?.(handle);handles.delete(handle);handle=null;}servingOrder=op?.orderId??null;if(meta){const h=presentation.addServing?.(task.orders.find(o=>o.id===op.orderId).foodId,'on');if(h&&!h.code){handle=h;handles.add(h);}}}
    }finally{painting=false;}
  }
  let currentStation=null;
  listen(root,'food-action',intent);listen(root,'keydown',e=>keyboard(e));listen(root,'keyup',e=>keyboard(e,true));listen(win,'blur',cancel);
  listen(doc,'visibilitychange',()=>{if(doc.hidden)cancel();});
  root.tabIndex=oldTab>=0?oldTab:0;root.focus?.();paint(clock.now());
  return Object.freeze({ok:true,update(atMs){if(dead||!finite(atMs)||atMs<now)return;now=atMs;paint(atMs);try{presentation.update?.(atMs);}catch{ /* visual failure is independent of evidence */ }},
    dispose(){if(dead||disposing)return;disposing=true;cancel();for(const off of listeners)off();for(const h of handles)presentation.removeServing?.(h);handles.clear();pointer=null;heldKeys=null;downKeys.clear();pendingCancels.clear();dead=true;presentation.dispose?.();releaseCss();root.tabIndex=oldTab;if(oldFocus?.focus&&(!doc?.activeElement||doc.activeElement===root||root.contains?.(doc.activeElement)))oldFocus.focus();}
  });
});
export const mountNemCuaBe=Object.freeze(input=>mountFoodRecipe(input,'nem_cua_be'));
