import {replayBanhDaCua} from '../../shared/v2/jobs/food/banh_da_cua.js';

const freeze=value=>{if(value&&typeof value==='object'){for(const v of Object.values(value))freeze(v);Object.freeze(value);}return value;};
const cleanPoint=v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&v.x>=0&&v.x<=1&&v.y>=0&&v.y<=1?{x:v.x,y:v.y}:null;
const truth=v=>v===true||v==='true'||v==='1';
const labels=Object.freeze({pound:'Giã theo nhịp',carry:'Bưng bát',filter:'Lọc vòng tròn',tip:'Nghiêng qua rây',handoff:'Chuyển nước cua',heat_high:'Đun nồi riêu',heat_low:'Hạ lửa',raft_lift:'Vớt nhẹ riêu',basket_down:'Nhúng rổ',basket_up:'Nhấc rổ',topping:'Xếp rau, chả, hành',pour_release:'Giữ để chan · thả khi vừa',serve:'Đưa khách',place:'Xếp que lên than',move:'Dời vùng nóng',fan:'Quạt than',flip:'Lật / nhấc que',slit:'Rạch dọc que',pate:'Quét pa-tê một nét',sauce:'Thêm tương ớt',wrap:'Gói giấy'});

// The paired mounts share this scoped input adapter; the injected pure replay
// is also the scorer. No independent heat, quality or timing rules live here.
export const mountFoodPair=Object.freeze((ports,jobId,replay)=>{
  const {root,task,catalog,presentation,clock,emit,onExit}=ports||{},win=root?.ownerDocument?.defaultView;
  if(!root?.addEventListener||!win?.addEventListener||task?.jobId!==jobId||!catalog?.byFood?.[jobId]||!presentation?.setState||!presentation?.setOrders||!presentation?.setStation||!presentation?.update||typeof clock?.now!=='function'||typeof emit!=='function'||replay([],task).valid!==true)return Object.freeze({ok:false,code:'food_mount_ports_required'});
  const doc=root.ownerDocument,lang=(doc?.documentElement?.lang||'vi').startsWith('en')?'en':'vi';
  const p=task.params,cues=new Map(task.cues.map(c=>[c.id,c])),events=[],listeners=[],handles=new Map(),initialTabIndex=root.tabIndex;
  let dead=false,painting=false,pendingPaint=false,held=null,lastEvent=-Infinity,lastNow=-Infinity,station=null,chosenStation=null,feedback=null,exited=false;
  let model=null,verdict=replay([],task,0),point={x:.85,y:.85},pendingCancel=null;
  const settings=()=>({leftHanded:truth(root.dataset?.leftHanded??presentation.state?.accessibility?.leftHanded),tapToHold:truth(root.dataset?.tapToHold??presentation.state?.accessibility?.tapToHold),reducedMotion:truth(root.dataset?.reducedMotion??presentation.state?.accessibility?.reducedMotion)||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true});
  const listen=(target,type,fn)=>{target.addEventListener(type,fn);listeners.push(()=>target.removeEventListener(type,fn));};
  const safely=fn=>{try{return fn();}catch{return undefined;}};
  function nextCue(now){
    if(held)return cues.get(held.cueId);
    const finished=new Set(verdict.state?.done||[]),discarded=new Set((verdict.state?.sticks||[]).filter(s=>s.discarded).map(s=>s.orderId));
    const pending=task.cues.filter(c=>discarded.has(c.orderId)?c.kind==='place':!finished.has(c.id));
    const selectable=pending.filter(c=>c.kind!=='pound'||now<=c.targetAtMs+c.tol.good||!pending.some(q=>q.targetAtMs>c.targetAtMs&&now>=q.visibleAtMs));
    // A charred stick gets a deliberate discard action before its retry. This
    // keeps the ordinary work surface usable after heat has run ahead of the
    // planned rhythm while preserving every missed cue in the replay.
    if(jobId==='banh_mi_que'){
      const burned=new Set((verdict.state?.sticks||[]).filter(s=>s.burned&&!s.removed).map(s=>s.orderId));
      const discard=pending.find(c=>burned.has(c.orderId)&&c.kind==='flip'&&p.actions[c.id]?.value===1);
      if(discard)return discard;
    }
    return selectable.find(c=>chosenStation&&c.stationId===chosenStation&&now>=c.visibleAtMs)??selectable.find(c=>now>=c.visibleAtMs)??selectable[0]??null;
  }
  function perJobGauges(c,now){
    if(jobId==='banh_da_cua'){
      const bowl=verdict.state?.bowls.find(b=>b.orderId===c?.orderId),prep=verdict.state?.prep.find(b=>b.orderId===c?.orderId),stage=verdict.state?.rieu;
      return p.ui.gauges.filter(g=>g.id===(c?.stationId==='gia_cua'?'pestle':c?.stationId==='noi_rieu'?'rieu':bowl?.pourAt!==null&&bowl?.pourAt!==undefined||bowl?.poured?'pour':'blanch')).map(g=>{
        if(g.id==='rieu'){const row=p.rieu.stages.find(s=>s.id===stage?.stageId);return {id:g.id,kind:g.kind,value:p.rieu.stages.findIndex(s=>s.id===stage?.stageId),min:0,max:p.rieu.stages.length-1,target:p.rieu.stages.findIndex(s=>s.target),word:row?.[lang]??row?.vi??'Đục'};}
        if(g.id==='pestle'){const required=task.cues.filter(q=>q.orderId===c?.orderId&&q.kind==='pound').length;return {id:g.id,kind:g.kind,value:prep?.pounds??0,min:0,max:Math.max(1,required),target:required,word:prep?.filtered?'Đã lọc':`${prep?.pounds??0}/${required} · ${Math.max(0,Math.round((c?.targetAtMs??now)-now))} ms${typeof c?.tol?.perfect==='number'?' ±'+c.tol.perfect:''}`};}
        if(g.id==='blanch')return {id:g.id,kind:g.kind,value:bowl?.basketAt===null||bowl?.basketAt===undefined?0:Math.max(0,(now-bowl.basketAt)/1000),min:0,max:p.blanch.good.max/1000,target:(p.blanch.perfect.min+p.blanch.perfect.max)/2000,word:`Trụng ${p.blanch.perfect.min/1000}–${p.blanch.perfect.max/1000} giây`};
        return {id:g.id,kind:g.kind,value:bowl?.fill??0,min:0,max:1+p.pour.perfect.max,target:1,word:(bowl?.fill??0)<1+p.pour.perfect.min?'Ít':(bowl?.fill??0)>1+p.pour.perfect.max?'Đầy':'Vừa'};
      });
    }
    const stick=verdict.state?.sticks.find(s=>s.orderId===c?.orderId),sides=stick?.sides??[0,0];
    return p.ui.gauges.map(g=>g.id==='pips'?{id:g.id,kind:g.kind,value:sides[stick?.side??0],min:0,max:p.grill.burnAbove,target:(p.grill.target[0]+p.grill.target[1])/2,word:`${c?.orderId??''} · Hai mặt ${sides.map(v=>Math.round(v*100)+'%').join(' / ')}`}:
      g.id==='zones'?{id:g.id,kind:g.kind,value:stick?.zone??0,min:p.grill.zones[0],max:p.grill.zones[1],target:p.actions[c?.id]?.value,word:p.grill.wind?'Gió đổi vùng nóng':'Vùng than cố định'}:
      {id:g.id,kind:g.kind,value:stick?.coverage??0,min:0,max:1,target:p.grill.coverage.perfect.fields.coverage.min,word:`Phủ đều ${Math.round((stick?.coverage??0)*100)}%`});
  }
  function updateServings(){
    const visible=(jobId==='banh_da_cua'?verdict.state?.bowls??[]:verdict.state?.sticks??[]).filter(s=>jobId==='banh_da_cua'?s.lifted&&!s.served:s.placed&&!s.discarded&&!s.served);
    const wanted=new Set(visible.map(s=>s.orderId));
    for(const [id,h]of handles)if(!wanted.has(id)){safely(()=>presentation.removeServing(h));handles.delete(id);}
    const cap=Number.isFinite(presentation.maxLiveServings)?presentation.maxLiveServings:1;
    for(const s of visible)if(handles.size<cap&&!handles.has(s.orderId)){
      const h=safely(()=>presentation.addServing?.(jobId,'on'));if(h&&h.ok!==false)handles.set(s.orderId,h);
    }
  }
  function paint(now){
    if(dead||!Number.isFinite(now)||now<0||now<lastNow)return;
    if(painting){pendingPaint=true;return;}
    painting=true;lastNow=now;
    try{
      verdict=replay(events,task,now);const c=nextCue(now),a=c?p.actions[c.id]:null,accessibility=settings();
      const enabled=!!c&&now>=c.visibleAtMs+p.minReactionMs;
      const controls=Object.entries(p.ui.controls.touch.elements).map(([id,s])=>({id,kind:s.kind,label:id==='work'?(labels[a?.kind]??s.action):id==='R1'?(labels[a?.kind]??s.action):s.action,enabled:id==='tabs'||enabled}));
      const detail={};
      if(c){
        if(jobId==='banh_mi_que'){
          const s=verdict.state?.sticks.find(s=>s.orderId===c.orderId);
          detail[c.stationId]={state:s?.served?'served':s?.wrapped?'plated':s?.slit?'prepped':s?.placed?'cooking':'raw',ramp:'GRILL',sides:s?.sides??[0,0],sticks:(verdict.state?.sticks??[]).map(s=>({id:s.orderId,sides:s.sides,zone:s.zone})),progress:Math.max(...(s?.sides??[0,0]))};
        }else detail[c.stationId]={state:verdict.state?.bowls.find(b=>b.orderId===c.orderId)?.poured?'plated':'cooking',ramp:'BLANCH',progress:0};
      }
      model=freeze({jobId,stationId:c?.stationId??station,orderId:c?.orderId??null,cueId:c?.id??null,stageId:c?.stationId==='noi_rieu'?verdict.state?.rieu.stageId:null,quality:verdict.quality,
        remainingMs:Math.max(0,task.durationS*1000-now),gauges:perJobGauges(c,now),controls,accessibility,feedback,detail});
      safely(()=>presentation.setState(model));
      if(c?.stationId&&station!==c.stationId){station=c.stationId;safely(()=>presentation.setStation(station));}
      safely(()=>presentation.setOrders(task.orders.map(o=>({id:o.id,foodId:o.foodId,seat:o.id,wait:Math.max(0,(task.cues.findLast(q=>q.orderId===o.id)?.targetAtMs-now)/(task.durationS*1000))}))));
      updateServings();safely(()=>presentation.update(now));
    }finally{painting=false;if(pendingPaint){pendingPaint=false;paint(now);}}
  }
  function send(c,kind,value){
    if(dead||!c)return false;const now=safely(()=>clock.now());
    if(!Number.isFinite(now)||now<0||now<=lastEvent||now-c.visibleAtMs<p.minReactionMs)return false;
    const candidate=freeze({atMs:now,reactionMs:now-c.visibleAtMs,kind,payload:{cueId:c.id,orderId:c.orderId,stationId:c.stationId,...(value===undefined?{}:{value:structuredClone(value)})}});
    const next=replay([...events,candidate],task,now);if(!next.valid)return false;
    events.push(candidate);lastEvent=now;verdict=next;
    if(kind==='pour_start'||['filter','pate'].includes(kind)&&value?.phase==='start')held={cueId:c.id,kind,point:value?{x:value.x,y:value.y}:point,samples:1};
    if(held&&['grillGesture','moveGesture'].includes(held.kind)&&['flip','move'].includes(kind))held=null;
    if(['pour_release','pour_cancel'].includes(kind)||['filter','pate'].includes(kind)&&['end','cancel'].includes(value?.phase))held=null;
    const finished=next.state?.done?.includes(c.id)||kind==='pour_cancel'||value?.phase==='cancel';
    const g=finished?next.beats.find(b=>b.cueId===c.id)?.grade:null;feedback=g?{kind:g,id:c.id}:null;
    safely(()=>emit(candidate));paint(now);return true;
  }
  function cancel(){
    if(!held)return;if(['grillGesture','moveGesture'].includes(held.kind)){held=null;return;}const h=held,c=cues.get(h.cueId),kind=h.kind==='pour_start'?'pour_cancel':h.kind;
    const value=h.kind==='pour_start'?undefined:{phase:'cancel',...h.point};
    if(!send(c,kind,value)){pendingCancel={c,kind,value};held=null;}
  }
  function work(value){
    const now=safely(()=>clock.now()),c=held?cues.get(held.cueId):nextCue(now),a=c?p.actions[c.id]:null;
    if(!c||!a||!value||!['start','move','sample','end','cancel'].includes(value.phase))return;
    const supplied=cleanPoint(value),xy=supplied??point;
    if(jobId==='banh_mi_que'&&['move','flip'].includes(a.kind)){
      if(value.phase==='start'&&!held)held={cueId:c.id,kind:a.kind==='move'?'moveGesture':'grillGesture',point:xy,samples:0};
      else if(value.phase==='cancel')held=null;
      else if(value.phase==='end'&&held){
        const old=held.point,physicalX=settings().leftHanded?1-xy.x:xy.x,zone=p.grill.zones[0]+Math.min(p.grill.zones[1]-p.grill.zones[0],Math.floor(physicalX*(p.grill.zones[1]-p.grill.zones[0]+1)));
        if(a.kind==='move'||Math.abs(xy.x-old.x)>1/(p.grill.zones[1]-p.grill.zones[0]+1))send(c,'move',zone);
        else if(verdict.state?.sticks.find(s=>s.orderId===c.orderId)?.burned&&a.value===1)send(c,'discard');
        else send(c,'flip',a.value);
        held=null;paint(clock.now());
      }return;
    }
    if(a.input==='hold'){
      if(value.phase==='start'&&!held)send(c,'pour_start');else if(['end','cancel'].includes(value.phase)&&held)send(c,value.phase==='cancel'?'pour_cancel':'pour_release');return;
    }
    if(a.input==='circle'||a.input==='stroke'){
      const phase=value.phase==='move'?'sample':value.phase;
      if(phase==='sample'&&(!held||held.samples>=(a.input==='circle'?p.ui.stationIds.length*2:p.grill.maxStrokeSamples-1)))return;
      if(send(c,a.kind,{phase,...xy})&&held){held.point=xy;held.samples++;}point=xy;return;
    }
    if(value.phase==='start')send(c,a.kind,jobId==='banh_mi_que'&&a.kind==='place'?Math.min(p.grill.zones[1],Math.floor((settings().leftHanded?1-xy.x:xy.x)*(p.grill.zones[1]+1))):a.value);
  }
  function intent(event){
    if(dead)return;const i=event?.detail;if(!i||typeof i!=='object')return;
    if(i.kind==='leave'){cancel();if(!exited){exited=true;safely(()=>onExit?.());}return;}
    if(i.kind==='tabs'){if(p.ui.stationIds.includes(i.value)){chosenStation=i.value;paint(clock.now());}return;}
    if(i.kind==='work'){work(i.value);return;}
    if(i.kind==='btn'){
      const c=nextCue(clock.now());if(!c)return;
      if(i.value==='R2'&&jobId==='banh_da_cua'&&c.kind!=='heat_high'||i.value==='R3'&&c.kind!=='heat_low')return;
      if(p.actions[c.id].input==='hold'){work({phase:held?'end':'start'});return;}
      if(i.value==='R2'&&jobId==='banh_mi_que'){const s=verdict.state?.sticks.find(s=>s.orderId===c.orderId);if(p.grill.wind&&s?.placed&&!s.removed&&['flip','fan'].includes(c.kind))send(c,'fan',s.zone);return;}
      if(p.actions[c.id].input==='tap')send(c,p.actions[c.id].kind,p.actions[c.id].value);return;
    }
    const c=cues.get(i.cueId);
    if(c&&i.orderId===c.orderId&&i.stationId===c.stationId)send(c,i.kind,i.value);
  }
  function keydown(e){
    if(dead||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    const tag=e.target?.tagName;if(['INPUT','SELECT','TEXTAREA'].includes(tag)||e.target?.isContentEditable)return;
    const code=e.code??e.key;
    if(code==='Escape'){e.preventDefault?.();intent({detail:{kind:'leave'}});return;}
    if(/^Digit[1-3]$/.test(code)){const id=p.ui.stationIds[Number(code.at(-1))-1];if(id){e.preventDefault?.();chosenStation=id;paint(clock.now());}return;}
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(code)&&held&&['filter','pate'].includes(held.kind)){
      e.preventDefault?.();
      if(code==='Home')point={x:.02,y:.5};else if(code==='End')point={x:.98,y:.5};
      else if(held.kind==='filter'){
        const ring=[[.85,.85],[.15,.85],[.15,.15],[.85,.15],[.85,.85]],index=held.samples-1;point=ring[Math.min(ring.length-1,index)];
      }else point={x:code==='ArrowLeft'?.02:code==='ArrowRight'?.98:point.x,y:code==='ArrowUp'?.15:code==='ArrowDown'?.85:point.y};
      work({phase:'sample',...point});return;
    }
    if(['Space','Enter'].includes(code)){
      e.preventDefault?.();const c=nextCue(clock.now()),a=c?p.actions[c.id]:null;
      if(!a)return;
      if(code==='Space'&&jobId==='banh_mi_que'&&p.grill.wind&&c.kind==='flip'){const s=verdict.state?.sticks.find(s=>s.orderId===c.orderId);if(s?.placed&&!s.removed)send(c,'fan',s.zone);return;}
      point=a.input==='stroke'?{x:.02,y:.5}:jobId==='banh_mi_que'&&['place','move'].includes(a.kind)?{x:settings().leftHanded?1-(a.value+.5)/(p.grill.zones[1]+1):(a.value+.5)/(p.grill.zones[1]+1),y:.5}:{x:.85,y:.85};
      if(settings().tapToHold&&held)work({phase:'end',...held.point});else work({phase:'start',...point});return;
    }
    const c=nextCue(clock.now());
    if(c&&jobId==='banh_mi_que'&&c.kind==='flip'&&['KeyF','ArrowLeft','ArrowRight'].includes(code)){
      const s=verdict.state?.sticks.find(s=>s.orderId===c.orderId);if(!s?.placed||s.removed)return;
      if(code==='KeyF'){if(p.grill.wind)send(c,'fan',s.zone);}else send(c,'move',(s.zone+(code==='ArrowLeft'?p.grill.zones[1]:1))%(p.grill.zones[1]+1));e.preventDefault?.();return;
    }
    if(c&&((code==='KeyQ'&&c.kind==='heat_low')||(code==='KeyE'&&['heat_high','serve'].includes(c.kind))||(code==='KeyF'&&c.kind==='fan')||(code==='KeyM'&&c.kind==='move'))){e.preventDefault?.();send(c,p.actions[c.id].kind,p.actions[c.id].value);}
  }
  listen(root,'food-action',intent);listen(root,'keydown',keydown);
  listen(root,'keyup',e=>{if(['Space','Enter'].includes(e.code??e.key)&&held&&!settings().tapToHold){e.preventDefault?.();work({phase:'end',...held.point});}});
  listen(root,'pointercancel',cancel);listen(root,'focusout',e=>{if(!root.contains?.(e.relatedTarget))cancel();});listen(win,'blur',cancel);
  if(root.tabIndex<0)root.tabIndex=0;
  safely(()=>root.focus());paint(Math.max(0,safely(()=>clock.now())??0));
  return Object.freeze({
    update(now){if(dead)return;if(pendingCancel){const {c,kind,value}=pendingCancel;if(send(c,kind,value))pendingCancel=null;}paint(now);},
    dispose(){if(dead)return;cancel();dead=true;pendingCancel=null;held=null;for(const off of listeners)off();listeners.length=0;for(const h of handles.values())safely(()=>presentation.removeServing(h));handles.clear();safely(()=>presentation.dispose?.());if(root.tabIndex===0)root.tabIndex=initialTabIndex;}
  });
});
export const mountBanhDaCua=Object.freeze(ports=>mountFoodPair(ports,'banh_da_cua',replayBanhDaCua));
