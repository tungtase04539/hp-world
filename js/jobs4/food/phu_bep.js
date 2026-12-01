import {replayPhuBep} from '../../shared/v2/jobs/food/phu_bep.js';

const leases=new WeakMap();
const labels={
 scrub:{vi:'Giữ và chà sạch',en:'Hold and scrub'},prepare:{vi:'Giữ và sơ chế',en:'Hold and prepare'},leaf:{vi:'Nhặt từng lá',en:'Sort each leaf'},ingredient:{vi:'Chọn nguyên liệu',en:'Add ingredient'},cut:{vi:'Thái theo vạch',en:'Cut on the mark'},cook:{vi:'Canh lửa, đảo món',en:'Watch heat and turn'},plate:{vi:'Bày vào ô',en:'Plate into a slot'},bell:{vi:'Bấm chuông',en:'Ring the bell'},tray:{vi:'Cầm khay',en:'Pick up tray'},table:{vi:'Chọn bàn',en:'Choose table'},serve:{vi:'Ra món',en:'Serve'},prep_done:{vi:'Giao phần sơ chế',en:'Finish preparation'},
 brew:{vi:'Ủ trà trong đồ sạch',en:'Steep in clean equipment'},pour:{vi:'Giữ để rót trà',en:'Hold to pour'},ice:{vi:'Thêm đá, chốt khi đủ',en:'Add ice, then finish'},reply:{vi:'Chọn lời đáp',en:'Choose a reply'},collect:{vi:'Thu khay tiền',en:'Collect the tray'}
};
const secondary={
 scrub:{vi:'Rửa',en:'Wash'},prepare:{vi:'Sơ chế',en:'Prepare'},leaf:{vi:'Nhặt',en:'Sort'},ingredient:{vi:'Thêm',en:'Add'},cut:{vi:'Thái',en:'Cut'},plate:{vi:'Bày',en:'Plate'},bell:{vi:'Chuông',en:'Bell'},tray:{vi:'Khay',en:'Tray'},table:{vi:'Bàn ',en:'Table '},serve:{vi:'Đưa',en:'Serve'},prep_done:{vi:'Xong',en:'Done'},
 brew:{vi:'Ủ trà',en:'Steep'},pour:{vi:'Rót',en:'Pour'},ice:{vi:'Chốt đá',en:'Finish ice'},collect:{vi:'Thu',en:'Collect'},reply:{vi:'Đáp',en:'Reply'}
};
const copy={
 finished:{vi:'Xong',en:'Finished'},retry:{vi:'Làm lại',en:'Retry'},lift:{vi:'Nhấc bếp',en:'Lift pan'},recut:{vi:'Thái lại',en:'Cut again'},stations:{vi:'Trạm bếp',en:'Kitchen stations'},helper:{vi:'Phụ ',en:'Helper '},payment:{vi:'Thu tiền',en:'Collect payment'},hob:{vi:'Bếp ',en:'Hob '},slot:{vi:'Ô ',en:'Slot '},slotHint:{vi:' · ô ',en:' · slot '},ice:{vi:'Đá ',en:'Ice '},
 cutRetry:{vi:'Thái lại sau nhát lệch',en:'Cut again after a missed cut'},swipe:{vi:' · vuốt lên / xuống',en:' · swipe up / down'},spill:{vi:'Tràn · làm lại',en:'Spill · retry'},teaLevel:{vi:'Mức trà',en:'Tea level'},spillRetry:{vi:'Tràn trà · bấm để làm lại',en:'Tea spilled · press to retry'}
};
const heatWords=[{vi:'Nhỏ',en:'Low'},{vi:'Vừa',en:'Medium'},{vi:'To',en:'High'}];
const heatLabels=[{vi:'Lửa nhỏ',en:'Low heat'},{vi:'Lửa vừa',en:'Medium heat'},{vi:'Lửa to',en:'High heat'}];
const donenessWords={burnt:{vi:'Khét',en:'Burnt'},over:{vi:'Quá lửa',en:'Overcooked'},done:{vi:'Vừa chín',en:'Just cooked'},almost:{vi:'Gần chín',en:'Almost done'},raw:{vi:'Sống',en:'Raw'}};
const leafWords={green:{vi:'Lá xanh',en:'Green leaf'},yellow:{vi:'Lá vàng',en:'Yellow leaf'},torn:{vi:'Lá rách',en:'Torn leaf'}};
const error=code=>Object.freeze({ok:false,code});
function cssLease(doc,jobId){
 let cache=leases.get(doc);if(!cache){cache=new Map();leases.set(doc,cache);}
 let entry=cache.get(jobId);
 if(!entry){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/food_'+jobId+'.css',import.meta.url).href;link.dataset.foodPairCss=jobId;doc.head.append(link);entry={link,count:0};cache.set(jobId,entry);}
 entry.count++;let released=false;
 return ()=>{if(released)return;released=true;if(--entry.count===0){entry.link.remove();cache.delete(jobId);if(!cache.size)leases.delete(doc);}};
}
const safe=(object,method,...args)=>{try{return object?.[method]?.(...args);}catch{return undefined;}};

// Shared lifecycle for this pair only. Presentation owns pointers and capture;
// this bridge owns canonical event timestamps, keys and the runner's emit port.
export function mountFoodControls({root,task,catalog,presentation,clock,emit,onExit},replay,jobId){
 const doc=root?.ownerDocument,win=doc?.defaultView;
 if(!doc?.createElement||!doc.head||!win?.addEventListener||!root.addEventListener||!catalog?.byFood||typeof clock?.now!=='function'||typeof emit!=='function'||!['setState','setStation','setOrders','addServing','removeServing','update','dispose'].every(k=>typeof presentation?.[k]==='function')||task?.jobId!==jobId)return error('food_mount_ports_required');
 let state=replay([],task);if(!state.valid)return error(state.code||'invalid_food_task');
 const events=[],p=task.params,steps=new Map(task.orders.map(o=>[o.id,p.plan.filter(s=>s.orderId===o.id)])),byCue=new Map(p.plan.map(s=>[s.cueId,s])),byOrder=new Map(task.orders.map(o=>[o.id,o]));
 const inherited=presentation.state?.accessibility||{},prefs={leftHanded:inherited.leftHanded===true,tapToHold:inherited.tapToHold===true,reducedMotion:inherited.reducedMotion===true};
 const lang=(root.lang||doc.documentElement?.lang||'vi').startsWith('en')?'en':'vi',word=value=>typeof value==='string'?value:value?.[lang]??value?.vi??'';
 const offs=[],keys=new Set(),handles=[];let dead=false,disposing=false,exited=false,now=-1,lastEvent=-1,selected=task.orders[0].id,station=null,lastStation=null,servingIds='',feedback=null,gesture=null,virtualSlot=1,hintText='';
 const oldTab=root.getAttribute?.('tabindex'),oldFocus=doc.activeElement;
 root.setAttribute?.('tabindex','0');const releaseCss=cssLease(doc,jobId);
 const listen=(el,type,fn)=>{el.addEventListener(type,fn);offs.push(()=>el.removeEventListener(type,fn));};
 const next=id=>steps.get(id)?.[state.runtime.orders[id]?.index]||null;
 const current=()=>next(selected);
 const reduced=()=>prefs.reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
 const activeHold=id=>state.runtime.orders[id]?.holdAtMs!==null;
 function advanceSelection(){if(!current()){const options=task.orders.filter(o=>next(o.id));if(options.length)selected=options.sort((a,b)=>next(a.id).targetAtMs-next(b.id).targetAtMs)[0].id;}if(!station)station=current()?.stationId||byOrder.get(selected).stationIds.at(-1);}
 function select(id){if(!byOrder.has(id)||!next(id))return;selected=id;station=current().stationId;gesture=null;virtualSlot=1;render();root.focus?.({preventScroll:true});}
 function send(s,kind,value){
  if(dead||!s||typeof clock.now!=='function')return false;
  const atMs=clock.now();if(!Number.isFinite(atMs)||atMs<now||atMs<=lastEvent||atMs-s.visibleAtMs<p.reactionFloorMs||atMs>task.durationS*1000)return false;
  const e={atMs,reactionMs:atMs-s.visibleAtMs,kind,payload:{cueId:s.cueId,orderId:s.orderId,stationId:s.stationId,...(value===undefined?{}:{value:structuredClone(value)})}};
  const result=replay([...events,e],task);if(!result.valid)return false;
  const old=next(s.orderId)?.cueId;events.push(Object.freeze({...e,payload:Object.freeze(e.payload)}));lastEvent=atMs;now=atMs;state=result;selected=s.orderId;
  const observed=state.beats.find(b=>b.cueId===s.cueId);feedback=observed&&observed.grade!=='miss'?observed.grade:kind==='release'||kind==='lift'||kind==='recut'?'miss':null;
  if(old!==next(s.orderId)?.cueId){station=next(s.orderId)?.stationId||station;gesture=null;virtualSlot=1;}
  advanceSelection();
  try{emit(events.at(-1));}catch{}
  if(!disposing)render();return true;
 }
 function cancelAll(){
  gesture=null;keys.clear();for(const o of task.orders){const s=next(o.id),st=state.runtime.orders[o.id];if(s&&(st.holdAtMs!==null||st.heatAtMs!==undefined&&st.heatAtMs!==null))send(s,'cancel');}
 }
 function leave(){if(exited||dead)return;exited=true;dispose();try{onExit?.();}catch{}}
 function primary(s=current(),action='primary'){
  if(!s)return;
  const st=state.runtime.orders[s.orderId];
  if(s.op==='pour'&&st.spilled){send(s,'retry');return;}
  if(['scrub','prepare','pour','brew'].includes(s.op)){send(s,activeHold(s.orderId)?'release':'hold');return;}
  if(s.op==='cook'){
   if(st.burnt)send(s,'restart');else if(action==='lift')send(s,'lift');else if(st.heatAtMs===null)send(s,'heat',p.heatLevels[Math.floor(p.heatLevels.length/2)]);else send(s,s.turn);return;
  }
  if(s.op==='ice'){send(s,action==='finish'?'ice_done':'ice');return;}
  if(s.op==='cut'){send(s,st.cutAtMs===null?'cut':'recut');return;}
  if(s.op==='plate'){send(s,'plate',{ingredientId:s.value.ingredientId,slot:virtualSlot});return;}
  if(s.op==='leaf'){send(s,'leaf',action==='discard'?'discard':'keep');return;}
  if(s.op==='reply')return;
  send(s,s.op,s.value);
 }
 function button(id){
  const s=current();if(!s)return;
  const st=state.runtime.orders[s.orderId];
  if(jobId==='tra_da'&&id==='R1'&&s.op==='reply'){root.querySelector?.('[data-food-reply]')?.focus?.();return;}
  if(id==='R1'){primary(s,s.op==='cook'?'lift':s.op==='ice'?'finish':'primary');return;}
  if(jobId==='phu_bep'){
   if(p.npcHelpers&&st.index===0&&(s.op==='scrub'||s.op==='prepare'))send(s,'assign',id==='R2'?1:2);
   else if(s.op==='cook'){
    const current=p.heatLevels.indexOf(st.heat||p.heatLevels[Math.floor(p.heatLevels.length/2)]),index=Math.max(0,Math.min(p.heatLevels.length-1,current+(id==='R2'?1:-1)));send(s,'heat',p.heatLevels[index]);
   }
  }else if(id==='R2'&&s.op==='collect')primary(s);
 }
 function onIntent(event){
  if(dead)return;const intent=event.detail;if(!intent||typeof intent.kind!=='string'||Object.keys(intent).some(k=>!['kind','cueId','orderId','stationId','value'].includes(k)))return;
  if(intent.kind==='leave'){leave();return;}
  const s=byCue.get(intent.cueId);
  if(!s||intent.orderId!==s.orderId||intent.stationId!==s.stationId||next(s.orderId)?.cueId!==s.cueId)return;
  selected=s.orderId;
  if(intent.kind==='tabs'){
   if(typeof intent.value==='string'&&byOrder.get(selected).stationIds.includes(intent.value)){station=intent.value;gesture=null;render();}return;
  }
  if(intent.kind==='btn'){button(intent.value);return;}
  if(intent.kind!=='work'){send(s,intent.kind,intent.value);return;}
  if(station!==s.stationId)return;
  const v=intent.value;if(!v||!['start','move','end','cancel'].includes(v.phase)||!Number.isFinite(v.x)||!Number.isFinite(v.y)||v.x<0||v.x>1||v.y<0||v.y>1)return;
  const x=prefs.leftHanded?1-v.x:v.x;
  if(v.phase==='cancel'){gesture=null;if(activeHold(s.orderId))send(s,'cancel');return;}
  if(['scrub','prepare','pour','brew'].includes(s.op)){
   if(v.phase==='start'){if(s.op==='pour'&&state.runtime.orders[s.orderId].spilled)send(s,'retry');else send(s,'hold');}
   else if(v.phase==='end')send(s,'release');
   else if((s.op==='scrub'||s.op==='prepare')&&activeHold(s.orderId)){
    const zone=Math.min(p.zones-1,Math.floor(v.y*2)*2+Math.floor(x*2)),st=state.runtime.orders[s.orderId];if(!st.zones.includes(zone))send(s,'stroke',zone);
   }
   return;
  }
  if(s.op==='leaf'||s.op==='plate'){
   if(v.phase==='start')gesture={cueId:s.cueId,x,y:v.y};
   if(v.phase==='end'&&gesture?.cueId===s.cueId){const start=gesture;gesture=null;if(s.op==='leaf'){if(v.y!==start.y)send(s,'leaf',v.y<start.y?'keep':'discard');}else send(s,'plate',{ingredientId:s.value.ingredientId,slot:Math.min(p.slotCount,Math.floor(x*p.slotCount)+1)});}return;
  }
  if(v.phase==='start')primary(s);
 }
 function onKeyDown(e){
  if(dead||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
  const code=e.code||e.key,target=e.target;
  if(['INPUT','TEXTAREA','SELECT'].includes(target?.tagName))return;
  if(code==='Escape'){e.preventDefault();leave();return;}
  const nativeButton=target?.closest?.('button');
  if(nativeButton&&nativeButton.dataset.foodControl!=='work')return;
  const ticket=target?.closest?.('[data-order-id]');if(ticket&&code==='Enter'){e.preventDefault();select(ticket.dataset.orderId);return;}
  if(target?.closest?.('[data-food-reply]'))return;
  const s=current();if(!s)return;
  if(jobId==='tra_da'&&s.op==='reply'&&/^Digit[123]$/.test(code)){e.preventDefault();send(s,'reply',s.replies[Number(code.at(-1))-1].id);return;}
  if(jobId==='phu_bep'&&/^Digit[1-5]$/.test(code)){e.preventDefault();const id=p.ui.stations[Number(code.at(-1))-1];if(byOrder.get(selected).stationIds.includes(id)){station=id;render();}return;}
  if(jobId==='phu_bep'&&(code==='KeyA'||code==='KeyD')){e.preventDefault();const options=byOrder.get(selected).stationIds,sign=(code==='KeyD'?1:-1)*(prefs.leftHanded?-1:1);station=options[(options.indexOf(station)+options.length+sign)%options.length];render();return;}
  if(station!==s.stationId)return;
  if(code==='KeyQ'||code==='KeyE'){if(jobId==='phu_bep'&&s.op==='cook'){e.preventDefault();button(code==='KeyE'?'R2':'R3');}else if(jobId==='tra_da'&&code==='KeyE'){e.preventDefault();primary(s,'finish');}return;}
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code)){
   e.preventDefault();if(s.op==='leaf'){primary(s,code==='ArrowDown'?'discard':'keep');}
   else if((s.op==='scrub'||s.op==='prepare')&&activeHold(s.orderId)){const zone=['ArrowUp','ArrowRight','ArrowDown','ArrowLeft'].indexOf(code);if(!state.runtime.orders[s.orderId].zones.includes(zone))send(s,'stroke',zone);}
   else if(s.op==='plate'){virtualSlot=(virtualSlot-1+p.slotCount+(code==='ArrowLeft'?-1:1)*(prefs.leftHanded?-1:1))%p.slotCount+1;render();}return;
  }
  if(code==='Space'){
   e.preventDefault();if(keys.has(code))return;keys.add(code);primary(s);return;
  }
  if(code==='Enter'){e.preventDefault();primary(s,s.op==='cook'?'lift':s.op==='ice'?'finish':'primary');}
 }
 function onKeyUp(e){
  if(dead||(e.code||e.key)!=='Space'||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;
  const nativeButton=e.target?.closest?.('button');if(nativeButton&&nativeButton.dataset.foodControl!=='work')return;
  e.preventDefault();if(!keys.delete('Space')||prefs.tapToHold)return;
  const s=current();if(s&&['scrub','prepare','pour','brew'].includes(s.op)&&activeHold(s.orderId))send(s,'release');
 }
 function liveCook(orderId,time){
  const st=state.runtime.orders[orderId],s=steps.get(orderId).find(s=>s.op==='cook');if(!s)return null;
  const middle=p.heatLevels[Math.floor(p.heatLevels.length/2)],value=st.dose+(st.heatAtMs===null?0:Math.max(0,time-st.heatAtMs)*st.heat/middle/s.cookMs*s.targetDose);
  const [lo,hi]=s.targetBand,doneness=word(value>s.burnDose?donenessWords.burnt:value>hi?donenessWords.over:value>=lo?donenessWords.done:value>=lo-p.leadMs/s.cookMs?donenessWords.almost:donenessWords.raw);
  return {orderId,hob:byOrder.get(orderId).hob,value,word:doneness,max:s.burnDose,target:s.targetDose,active:st.heatAtMs!==null};
 }
 function render(){
  if(dead)return;const time=clock.now();if(!Number.isFinite(time)||time<now)return;now=time;advanceSelection();
  const replyFocus=root.contains?.(doc.activeElement)?doc.activeElement?.dataset?.foodReply:null;
  const s=current(),o=byOrder.get(selected),st=state.runtime.orders[selected];station=station||s?.stationId||o.stationIds.at(-1);
  const enabled=!!s&&station===s.stationId&&time>=s.visibleAtMs+p.reactionFloorMs&&time>=st.readyAtMs&&time<=s.deadlineMs+st.delayMs;
  const title=s?word(labels[s.op])||s.op:word(copy.finished);
  let actionLabel=word(secondary[s?.op])||title;
  if(s?.op==='cook')actionLabel=word(st.burnt?copy.retry:copy.lift);
  else if(s?.op==='cut'&&st.cutAtMs!==null)actionLabel=word(copy.recut);
  else if(s?.op==='pour'&&st.spilled)actionLabel=word(copy.retry);
  else if(s?.op==='table')actionLabel+=o.seat;
  const controls=[{id:'work',kind:'work',label:title,enabled:enabled&&s?.op!=='reply'},{id:'R1',kind:'btn',label:actionLabel,enabled}];
  if(jobId==='phu_bep'){
   controls.push({id:'tabs',kind:'tabs',label:word(copy.stations),enabled:true});
   if(p.npcHelpers&&st.index===0){controls.push({id:'R2',kind:'btn',label:word(copy.helper)+'1',enabled:enabled&&!(state.runtime.helpers?.[1]>time)},{id:'R3',kind:'btn',label:word(copy.helper)+'2',enabled:enabled&&!(state.runtime.helpers?.[2]>time)});}
   else if(s?.op==='cook')controls.push({id:'R2',kind:'btn',label:word(heatLabels[2]),enabled},{id:'R3',kind:'btn',label:word(heatLabels[0]),enabled});
  }else if(s?.op==='collect')controls.push({id:'R2',kind:'btn',label:word(copy.payment),enabled});
  const gauges=[],detail={};
  const gauge=(id,value,min,max,target,word)=>{const d=p.ui.gauges.find(g=>g.id===id);if(d&&max>min)gauges.push({id,kind:d.kind,value,min,max,target,word});};
  let hint=title;
  if(jobId==='phu_bep'){
   const cooks=task.orders.map(o=>liveCook(o.id,time)).filter(Boolean),cook=cooks.find(c=>c.orderId===selected);
   if(station==='bep_nau'&&cook){gauge('heat',st.heat||p.heatLevels[1],p.heatLevels[0],p.heatLevels.at(-1),p.heatLevels[1],word(heatWords[Math.max(0,p.heatLevels.indexOf(st.heat||p.heatLevels[1]))]));gauge('doneness',cook.value,0,cook.max,cook.target,cook.word);}
   else if(s?.op==='scrub'||s?.op==='prepare')gauge('plate',new Set(st.zones).size,0,p.zones,p.zones,title);
   else if(s?.op==='cut'){gauge('cutlane',time-s.targetAtMs,-p.leadMs,p.leadMs,0,word(st.cutAtMs===null?labels.cut:copy.recut));hint=st.cutAtMs===null?title:word(copy.cutRetry);}
   else if(s?.op==='leaf'){const leaf=word(leafWords[s.leafState]);gauge('cutlane',0,0,1,1,leaf);hint=leaf+word(copy.swipe);}
   else if(s?.op==='plate'){const plateSteps=steps.get(selected).filter(s=>s.op==='plate'),completed=plateSteps.filter(c=>state.beats.find(b=>b.cueId===c.cueId)?.grade!=='miss'&&steps.get(selected).indexOf(c)<st.index).length;gauge('plate',completed,0,Math.max(1,plateSteps.length),plateSteps.length,word(copy.slot)+virtualSlot+' / '+p.slotCount);const name=word(p.ui.ingredients.find(i=>i.id===s.value.ingredientId)?.name);hint=name+word(copy.slotHint)+s.value.slot;}
   detail.bep_nau={hobs:cooks,state:st.served?'served':s?.op==='cook'?'cooking':'prepped',ramp:s?.op==='cook'?s.method:null,progress:cook?.value??0};
   detail[station]={...detail[station],state:st.served?'served':s?.op==='cook'?'cooking':s?.op==='plate'?'plated':'prepped'};
  }else{
   const fill=st.holdAtMs!==null&&s?.op==='pour'?(time-st.holdAtMs)/p.pourFullMs:st.fill;
   if(s?.op==='pour'||s?.op==='brew')gauge('fill',s.op==='brew'&&st.holdAtMs!==null?(time-st.holdAtMs)/s.spanMs:fill,0,1,s.op==='brew'?1:p.fillTarget,word(s.op==='brew'?secondary.brew:fill>p.spillAbove?copy.spill:copy.teaLevel));
   if(s?.op==='ice'||s?.op==='pour')gauge('ice',st.ice,0,p.maxIce,p.iceTarget[0],word(copy.ice)+st.ice+' / '+p.iceTarget.join('–'));
   if(st.spilled)hint=word(copy.spillRetry);
   if(s?.op==='reply')hint=word(s.text);
   detail.rot_tra={state:st.delivered?'served':st.fill>0?'plated':'prepped',fill,ice:st.ice,spill:st.spilled};
   detail.dua={progress:st.deliveredAtMs===undefined?0:reduced()?1:Math.min(1,Math.max(0,time-st.deliveredAtMs)/p.leadMs)};
   detail.chuyen={flash:st.lastReply};detail.thu={progress:st.finishedAtMs===null?0:reduced()?1:Math.min(1,Math.max(0,time-st.finishedAtMs)/p.leadMs)};
  }
  const model={jobId,stationId:station,orderId:s?selected:null,cueId:s?.cueId??null,stageId:s?.op??null,quality:state.quality,remainingMs:Math.max(0,task.durationS*1000-time),gauges,controls,accessibility:{...prefs,reducedMotion:reduced()},feedback:feedback?{kind:feedback,id:s?.cueId||'done'}:null,detail};
  safe(presentation,'setState',model);
  if(station!==lastStation){safe(presentation,'setStation',station);lastStation=station;}
  safe(presentation,'setOrders',task.orders.filter(o=>!state.runtime.orders[o.id].served).map(o=>({id:o.id,foodId:o.foodId,seat:'B'+o.seat,wait:Math.max(0,Math.min(1,(o.dueAtMs-time)/Math.max(1,o.dueAtMs-o.issuedAtMs)))})));
  const wanted=[selected,...task.orders.filter(o=>state.runtime.orders[o.id].heatAtMs!=null&&o.id!==selected).map(o=>o.id)].slice(0,presentation.maxLiveServings||1),signature=wanted.map(id=>byOrder.get(id).foodId).join(':');
  if(signature!==servingIds){for(const handle of handles)safe(presentation,'removeServing',handle);handles.length=0;for(const id of wanted){const h=safe(presentation,'addServing',byOrder.get(id).foodId,'on');if(h&&h.ok!==false)handles.push(h);}servingIds=signature;}
  const frame=root.querySelector?.('.food-frame');if(frame){frame.dataset.foodJob=jobId;frame.dataset.foodPhase=s?.op||'done';frame.style.setProperty('--food-service-progress',String(detail.dua?.progress||detail.thu?.progress||0));frame.dataset.foodDelivered=String(st.delivered===true);frame.dataset.foodCollected=String(st.finishedAtMs!==null);frame.style.setProperty('--food-collect-progress',String(detail.thu?.progress||0));}
  hintText=hint;paintHint();
  for(const ticket of root.querySelectorAll?.('[data-order-id]')||[]){ticket.setAttribute('tabindex','0');ticket.setAttribute('role','button');ticket.setAttribute('aria-label',word(secondary.table)+byOrder.get(ticket.dataset.orderId)?.seat);}
  if(jobId==='tra_da'&&s?.op==='reply'){
   const box=root.querySelector?.('.food-gauges');if(box){box.classList.add('food-tea-replies');box.replaceChildren();for(const [index,r]of s.replies.entries()){const b=doc.createElement('button');b.type='button';b.className='food-reply';b.dataset.foodReply=r.id;b.textContent=(index+1)+'. '+word(r.text);b.disabled=!enabled;b.setAttribute('aria-label',word(r.text));box.append(b);if(r.id===replyFocus&&!b.disabled)b.focus?.();}}
  }else root.querySelector?.('.food-gauges')?.classList.remove('food-tea-replies');
  if(jobId==='phu_bep'&&station==='bep_nau'){
   const icons=root.querySelector?.('.food-gauge-icons');if(icons){const label=doc.createElement('span');label.className='food-heat-label';label.textContent=word(heatLabels[Math.max(0,p.heatLevels.indexOf(st.heat||p.heatLevels[1]))]);icons.append(label);}
   const order=['R3','R2','R1'].map(id=>root.querySelector?.('[data-food-control="'+id+'"]')),current=[...root.querySelectorAll?.('.food-control')||[]];
   if(order.every(Boolean)&&order.some((node,i)=>node!==current[i])){const focus=doc.activeElement;for(const node of order)node.parentNode.append(node);if(order.includes(focus))focus.focus?.();}
  }
  if(jobId==='phu_bep'&&station==='bep_nau'&&p.burners>1){const group=root.querySelector?.('[data-gauge-id="doneness"]');if(group){const hobs=doc.createElement('span');hobs.className='food-hobs';for(const c of task.orders.map(o=>liveCook(o.id,time)).filter(c=>c?.active)){const row=doc.createElement('span');row.className='food-hob';row.textContent=word(copy.hob)+c.hob+' · '+c.word;hobs.append(row);}group.append(hobs);}}
 }
 function paintHint(){const hintNode=root.querySelector?.('.food-hint');if(hintNode){hintNode.textContent=hintText.slice(0,40);hintNode.setAttribute('aria-label',hintText);}}
 function update(time){if(dead||!Number.isFinite(time)||time<now)return;render();safe(presentation,'update',time);paintHint();}
 function dispose(){
  if(dead||disposing)return;const restoreFocus=root.contains?.(doc.activeElement);disposing=true;cancelAll();dead=true;for(const off of offs)off();offs.length=0;keys.clear();gesture=null;
  for(const h of handles)safe(presentation,'removeServing',h);handles.length=0;safe(presentation,'dispose');releaseCss();
  if(oldTab===null||oldTab===undefined)root.removeAttribute?.('tabindex');else root.setAttribute?.('tabindex',oldTab);
  if(restoreFocus&&oldFocus&&oldFocus!==root)oldFocus.focus?.({preventScroll:true});
 }
 listen(root,'food-action',onIntent);listen(root,'keydown',onKeyDown);listen(root,'keyup',onKeyUp);listen(win,'blur',cancelAll);
 listen(root,'click',e=>{if(dead)return;const reply=e.target?.closest?.('[data-food-reply]');if(reply){const s=current();if(s?.op==='reply'&&send(s,'reply',reply.dataset.foodReply))root.focus?.({preventScroll:true});return;}const ticket=e.target?.closest?.('[data-order-id]');if(ticket)select(ticket.dataset.orderId);});
 advanceSelection();render();root.focus?.({preventScroll:true});return Object.freeze({update,dispose});
}
Object.freeze(mountFoodControls);
export const mountPhuBep=Object.freeze(options=>mountFoodControls(options,replayPhuBep,'phu_bep'));
