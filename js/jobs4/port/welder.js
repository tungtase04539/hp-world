import {PORT_DESIGN}from '../../shared/v2/jobs/port/design.js';
import {createRecorder,gradeBeat}from '../../shared/v2/jobs/port/common.js';
import {createWeldReplay,weldPoint}from '../../shared/v2/jobs/port/weld_physics.js';
import {welderPlugin,weldCues}from '../../shared/v2/jobs/port/welder.js';
import {createPortFrame}from './frame.js';
import {createWelderProps}from './welder_props.js';
const styles=new WeakMap(),noop=Object.freeze(()=>{});
const flagWords=Object.freeze({incomplete:'chưa làm đủ',operation_order:'sai thứ tự thao tác',strike_missed:'mồi lệch điểm đầu',
 teleported_path:'rê mỏ quá xa',path_gap:'đường rê bị ngắt',too_short:'chưa đủ thời gian',duplicate_operation:'lặp thao tác',invalid_id:'sai nhịp giữ tấm',after_finish:'ca đã kết thúc'});
function css(doc){let v=styles.get(doc);if(!v){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/port/welder.css',import.meta.url).href;link.dataset.portCss='welder';
 const layout=doc.createElement('style');
 // Reserve a portrait HUD above the canvas, alongside G14's leave button.
 // Scope the rules to this mount; G14 still owns its widgets and host API.
 layout.textContent=`.pc-port.pc-welder[data-layout=port] .pc-port-body{top:184px}
 .pc-port.pc-welder[data-layout=port] .pc-port-gauges{top:-128px;right:68px}
 .pc-port.pc-welder[data-layout=port] .pc-weld-heat{padding:8px 10px}
 .pc-port.pc-welder[data-layout=port] .pc-port-step{top:-30px}`;
 doc.head.append(link,layout);v={link,layout,n:0};styles.set(doc,v);}v.n++;return()=>{if(!--v.n){v.link.remove();v.layout.remove();styles.delete(doc);}};}
export const mountWelder=Object.freeze((options={})=>{
 if(!options.enabled||options.signal?.aborted)return Object.freeze({root:null,update:noop,resize:noop,dispose:noop});
 const {task,host={},profile='T1',design=PORT_DESIGN,clock,scene,input,camera,kit,signal}=options;
 if(task?.jobId!=='tho_han'||typeof clock?.nowMs!=='function')throw TypeError('invalid_welder_mount');
 const started=clock.nowMs(),at=()=>Math.max(0,clock.nowMs()-started);
 let disposed=false,cancelled=false,frame=options.frame,ownFrame=!frame,props,dropCss,pointerId=null,heldPointer=false,lastCameraMode=null,viewAspect=0,reported=false,lastGameHour=task.source.gameHour;
 const driver=createWeldReplay(task),removers=[];
 const recorder=host.recorder??createRecorder({task,submit:host.submit??{},cueProvider:weldCues,
  isCaughtUp:()=>{const s=driver.snapshot();return s.caughtUp&&s.queued===0;}});
 const listen=(el,type,fn)=>{el?.addEventListener(type,fn);removers.push(()=>el?.removeEventListener(type,fn));};
 function feed(event){driver.enqueue([event]);host.event?.(event);}
 function record(kind,payload,time=at()){
  if(disposed)return {ok:false,code:'disposed'};
  const r=recorder.record({atMs:time,kind,payload});
  if(r.ok)feed(r.event);else if(r.code==='overflow'){release('overflow');host.incomplete?.('overflow');}
  return r;
 }
 function release(reason){heldPointer=false;pointerId=null;const r=recorder.releaseAll(at());for(const e of r.events)feed(e);host.actor?.({action:'stop',reason});for(const id of ['sfx-weld-arc-loop','sfx-grinder-loop','sfx-wire-brush'])host.audio?.({id,playing:false});if(root)root.dataset.arc='off';props?.update(driver.snapshot().state,{arc:false,gameHour:lastGameHour});}
 function cancel(reason){if(cancelled||disposed)return;cancelled=true;try{release(reason);host.cancel?.(reason);}finally{dispose();}}
 let doc,win,root,work,gauge,readout,speedGauge,status,segmentsEl,beadEl,cursor,finger,connector,action,steady,overview=false,toggleMode=!!options.holdToggle;
 const uiState=()=>{let phase=task.role==='tho_phu'?'helper':'grind',index=0,slag=0,coolAt=0;
  for(const e of recorder.snapshot().events){const p=e.payload;if(e.kind==='kd'&&p.c==='arc'&&phase==='ready')phase='travel';if(e.kind!=='tap')continue;
   if(p.c==='finish'){phase='done';continue;}if(p.c!=='action')continue;
   if(p.id==='grind_done')phase='brush';else if(p.id==='brush_done')phase=task.rank==='hoc_viec'?'inspect':'ready';
   else if(p.id==='cool'){phase='cool';coolAt=e.atMs;}else if(p.id==='slag'){slag++;phase=slag>=task.seams[index]?.slagTaps?'inspect':'slag';}
   else if(p.id==='inspect'){index++;slag=0;phase=index===task.seams.length?'done':'grind';}
  }
  if(phase==='cool'&&at()-coolAt>=6000)phase='slag';return {phase,index};
 };
 const part=()=>uiState().phase;
 function setCamera(arc,cut,force=false){
  const index=Math.min(uiState().index,task.seams.length-1),seam=task.seams[index],close=arc&&!overview;
  let override;
  if(seam){
   const s=driver.snapshot().state,torch=recorder.snapshot().events.findLast(e=>e.kind==='pt')?.payload??s.torch;
   const p=weldPoint(task,index,close?torch.x:seam.lengthCm/2,close?torch.y:0,s.rotationRad);
   // Pull the portrait overview back and lower its aim to bring the
   // crossbar above the controls. The mask still follows the recorded torch.
   const aspect=viewAspect>0?viewAspect:win?.innerWidth>0&&win?.innerHeight>0?win.innerWidth/win.innerHeight:1.6,
    portrait=seam.kind==='overhead'&&!close&&aspect<1,
    target=seam.kind==='pipe'&&!close?[.1,1.05,.9]:[p.x,portrait?1.825:p.y,p.z],
    // Back off with 1/aspect so the coupon keeps its edges in a narrow frame.
    k=seam.kind==='overhead'&&!close?Math.min(2.4,Math.max(1,.53/aspect)):1;
   const position=seam.kind==='overhead'?[target[0]+(close?.12:.2*k),target[1]-(close?.45:portrait?.725:.75),target[2]+(close?.28:(portrait?1.1:1.05)*k)]:
    [target[0]+(close?.2:.55),Math.min(2.08,target[1]+(close?.28:.75)),target[2]+(close?.45:1.2)];
   const dx=position[0]-target[0],dy=position[1]-target[1],dz=position[2]-target[2];
   override={...(seam.kind==='overhead'?design.jobs.tho_han.camera.overhead.override:{}),position,target,
    distM:Math.hypot(dx,dy,dz),pitchDeg:-Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI};
  }
  const mode=JSON.stringify([close,index,override?.target,cut,override?.position]);
  if(!force&&mode===lastCameraMode)return;lastCameraMode=mode;
  host.camera?.({preset:close?'cam.weld_mask':'cam.weld_overview',workMode:seam?.kind,override,cut});
 }
 function toggleOverview(){overview=!overview;setCamera(root.dataset.arc==='on',root.dataset.motion==='reduced',true);}
 const phaseWord={grind:'Mài sạch',brush:'Chải gỉ',ready:'Mồi tại chấm đầu',travel:'Kéo mỏ · giữ đều tay',cool:'Chờ nguội · 6 giây',slag:'Gõ xỉ',inspect:'Soi đường hàn',helper:'Giữ tấm theo nhịp',done:'Xong ca'};
 const phaseShort={grind:'Mài',brush:'Chải',ready:'Mồi',travel:'Kéo mỏ',cool:'Chờ nguội',slag:'Gõ xỉ',inspect:'Soi mối',helper:'Giữ nhịp',done:'Xong ca'};
 function point(e){const b=work.getBoundingClientRect(),touch=e.pointerType==='touch',tipY=e.clientY-(touch?56:0);
  const L=task.seams[Math.min(uiState().index,task.seams.length-1)]?.lengthCm??150;
  const x=Math.max(0,Math.min(L,(e.clientX-b.left-20)/Math.max(1,b.width-40)*L));
  const y=Math.max(-50,Math.min(50,(tipY-b.top-b.height/2)/Math.max(1,b.width-40)*L));
  cursor.style.left=(e.clientX-b.left)+'px';cursor.style.top=(tipY-b.top)+'px';cursor.hidden=false;
  finger.hidden=connector.hidden=!touch;finger.style.left=(e.clientX-b.left)+'px';finger.style.top=(e.clientY-b.top)+'px';
  connector.style.left=(e.clientX-b.left)+'px';connector.style.top=(tipY-b.top)+'px';
  return {x,y};
 }
 function down(e){
  if(e.button!==undefined&&e.button!==0)return;e.preventDefault();work.focus?.();
  if(toggleMode&&heldPointer){release('toggle');return;}
  const phase=part();if(!['grind','brush','ready','travel'].includes(phase))return;
  const p=point(e),r=record('pt',p);if(!r.ok&&r.code!=='unchanged')return;
  const c=['grind','brush'].includes(phase)?phase:'arc';const pressed=record('kd',{c});if(!pressed.ok)return;
  heldPointer=true;pointerId=e.pointerId;work.setPointerCapture?.(e.pointerId);host.actor?.({action:c,heavyTaskMul:options.needsEffects?.heavyTaskMul??1});
  host.audio?.({id:c==='arc'?'sfx-weld-arc-loop':c==='grind'?'sfx-grinder-loop':'sfx-wire-brush',playing:true});
 }
 function up(e){if(e.pointerId!==pointerId)return;if(!toggleMode)release('pointerup');work.releasePointerCapture?.(e.pointerId);}
 function move(e){point(e);if(heldPointer&&(pointerId===null||e.pointerId===pointerId))record('pt',point(e));}
 function act(){const phase=part();if(phase==='inspect'&&uiState().index===task.seams.length-1&&at()<task.minimumMs)return;
  if(phase==='helper'){const t=at(),used=new Set(recorder.snapshot().events.filter(e=>e.kind==='tap'&&e.payload.c==='steady').map(e=>e.payload.id)),cue=task.rhythm.find(b=>!used.has(b.id));if(cue)record('tap',{c:'steady',id:cue.id});else if(t>=task.minimumMs)record('tap',{c:'finish',id:'inspect'});}
  else if(phase==='done')finish();
  else if(['grind','brush','travel','slag','inspect'].includes(phase)){release('action');record('tap',{c:'action',id:phase==='travel'?'cool':['grind','brush'].includes(phase)?phase+'_done':phase});}
 }
 function finish(){const end=at()+design.tuning.simulation.stepSeconds*1000;release('finish');let s=driver.advanceTo(end);while(!s.caughtUp)s=driver.advanceTo(end);
  const body=recorder.body();if(!body.ok){host.incomplete?.(body.code);return body;}
  const result=welderPlugin.score(body.body.events,task);if(!reported){reported=true;host.result?.({...result,events:body.body.events});}return result;
 }
 function update({nowMs=clock.nowMs(),reducedMotion,gameHour=task.source.gameHour,result}={}){
  if(disposed)return;lastGameHour=gameHour;const t=Math.max(0,nowMs-started),target=Math.max(driver.snapshot().targetMs,t-design.tuning.recorder.throttledMinMs);
  // One live frame pumps at most G3a's 30 substeps. Backlogged time remains in
  // the replay driver; finish separately drains it before admitting a body.
  const snap=driver.advanceTo(target);
  const s=snap.state,held=recorder.snapshot().held,arc=held.some(e=>e.payload.c==='arc');
  root.dataset.phase=s.phase;root.dataset.arc=arc?'on':'off';root.dataset.overview=overview?'on':'off';
  root.dataset.steady=s.steady?'yes':'no';
  frame.update({title:'Thợ hàn tàu',remainingS:Math.max(0,(task.durationMs-t)/1000),step:phaseWord[s.phase],gameHour,reducedMotion,nowMs});
  if(result&&Number.isFinite(result.quality))frame.setEstimate(result.quality,{authoritative:true});
  const enough=design.tuning.weld.heatEnough,H=s.heat;
  const heatWord=H>design.tuning.weld.overheatAbove?'× Quá nhiệt':H>enough[1]?'△ Nóng':H>=enough[0]?'○ Đủ':'— Nguội';
  gauge.textContent=heatWord+' · '+Math.round(H*100)+'%';gauge.style.setProperty('--weld-heat',Math.max(0,Math.min(100,H/design.tuning.weld.heatMax*100))+'%');
  gauge.dataset.heat=H>design.tuning.weld.overheatAbove?'over':'normal';
  const r=s.seams[Math.min(s.seamIndex,s.seams.length-1)];
  const speed=s.speedMs/design.tuning.weld.targetSpeedMs;speedGauge.textContent='Tốc độ · '+(speed<.8?'← Chậm':speed>1.2?'→ Nhanh':'○ Vừa');
  const ui=uiState(),seam=task.seams[Math.min(ui.index,task.seams.length-1)],bounds=work.getBoundingClientRect();
  setCamera(arc,reducedMotion??root.dataset.motion==='reduced');
  work.style.setProperty('--weld-band-px',((task.rank==='hoc_viec'?design.tuning.weld.design.apprenticeBandMm:design.tuning.weld.design.bandMm)/10/(seam?.lengthCm??150)*Math.max(1,bounds.width-40))+'px');
  const cleanPart=s.phase==='grind'?'grind':s.phase==='brush'?'brush':null;
  const clean=cleanPart&&seam?r[cleanPart].reduce((n,[a,b])=>n+b-a,0)/seam.lengthCm:1;
  work.style.setProperty('--weld-clean',(Math.max(0,Math.min(1,clean))*100)+'%');
  status.textContent=phaseShort[s.phase]+' · '+(s.steady?'Tấm vững':'Tấm chưa vững');
  if(cleanPart)status.textContent+=' · '+Math.round(clean*100)+'% sạch';
  if(task.role==='tho_phu'){
   const used=new Set(recorder.snapshot().events.filter(e=>e.kind==='tap'&&e.payload.c==='steady').map(e=>e.payload.id));
   const cue=task.rhythm.find(b=>!used.has(b.id));
   steady.textContent=cue?'Vạch nhịp · '+((cue.targetMs-t)/1000).toFixed(1)+' s':'Đã giữ đủ nhịp';
   steady.style.setProperty('--weld-rhythm',cue?Math.max(0,Math.min(100,50+(t-cue.targetMs)/task.rhythmPeriodMs*100))+'%':'100%');
   action.textContent=cue?'Giữ tấm · Space':'Kết thúc';
  }else{
   const names={grind:'Xong mài',brush:'Xong chải',ready:'Giữ và rê trên tấm',travel:'Xong hàn · chờ nguội',cool:'Đang nguội',slag:'Gõ xỉ · Space',inspect:'Soi đường hàn',done:'Gửi kết quả'};
   // Controls follow already recorded operations and the explicit cooling clock;
   // the bead preview intentionally stays one sample behind for interpolation.
   const ui=uiState();action.textContent=names[ui.phase];action.disabled=['ready','cool'].includes(ui.phase)||(ui.phase==='inspect'&&ui.index===task.seams.length-1&&t<task.minimumMs);
   // Paint only recorded coverage, so pauses and gaps never become a solid bead.
   const length=task.seams[Math.min(s.seamIndex,task.seams.length-1)].lengthCm;
   [...segmentsEl.children].forEach((el,i)=>{
    const v=r?.segments[i],part=beadEl.children[i];el.hidden=part.hidden=!v;if(!v)return;
    const grade=v.burned?'burn':!v.ranges.length?'pending':gradeBeat('tho_han','travel',v,{design}).grade==='perfect'?'good':'warn';
    const word=v.burned?'× Cháy':!v.ranges.length?'— Chưa hàn':v.offsetMm>4?'↗ Lệch':!v.heatEnough?'⋅ Rỗ':v.speedErrorFraction>.2?'△ Tốc độ':'✓ Đều';
    el.textContent=word;el.dataset.grade=part.dataset.grade=grade;
    el.setAttribute('aria-label','Đoạn '+(i+1)+': '+word);part.dataset.covered=v.ranges.length?'yes':'no';
    const start=i*10,width=Math.min(10,length-start),stops=['transparent 0%'];
    for(const [a,b]of v.ranges){const lo=(a-start)/width*100,hi=(b-start)/width*100;stops.push('transparent '+lo+'%','var(--weld-bead-color) '+lo+'% '+hi+'%','transparent '+hi+'%');}
    stops.push('transparent 100%');part.style.left=(start/length*100)+'%';part.style.width=(width/length*100)+'%';
    part.style.setProperty('--weld-deposit','linear-gradient(to right,'+stops.join(',')+')');
   });
  }
  props?.update(s,{arc,reduced:reducedMotion??root.dataset.motion==='reduced',gameHour});
  if(s.flags.length){status.textContent+=' · Cần làm lại: '+(flagWords[s.flags[0]]??'thao tác chưa hợp lệ');host.incomplete?.(s.flags[0]);}
 }
 function resize(size){if(disposed)return;if(size?.width>0&&size?.height>0)viewAspect=size.width/size.height;frame.resize(size);if(work){work.dataset.calibrated='yes';setCamera(root.dataset.arc==='on',root.dataset.motion==='reduced');}}
 function dispose(){if(disposed)return;try{release('dispose');}finally{disposed=true;for(const f of removers.splice(0).reverse())f();props?.dispose();work?.remove();gauge?.remove();readout?.remove();action?.parentNode?.remove();dropCss?.();root?.classList.remove('pc-welder');if(root)for(const key of ['role','phase','arc','overview','steady','holdToggle','hand','pipe'])delete root.dataset[key];if(ownFrame)frame?.dispose();}}
 try{
  if(!frame)frame=createPortFrame({...options,root:options.root,kit,scene,camera,input,clock,profile,design,onEvent:e=>{if(e.type==='release_holds')release(e.reason);},onCancel:cancel});
  root=frame.root;if(!root?.ownerDocument)throw TypeError('frame_root_required');doc=root.ownerDocument;win=doc.defaultView;
  root.classList.add('pc-welder');root.dataset.role=task.role;root.dataset.hand=options.leftHanded?'left':'right';root.dataset.pipe=task.seams.some(s=>s.kind==='pipe')?'yes':'no';dropCss=css(doc);
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
  const stage=root.querySelector('[data-port-slot="stage"]'),gauges=root.querySelector('[data-port-slot="gauges"]'),controls=root.querySelector('[data-port-slot="controls"]');
  work=el('div','pc-weld-work');work.tabIndex=0;work.setAttribute('role','application');work.setAttribute('aria-label','Tấm hàn: giữ và rê dọc đường nối');
  work.append(el('div','pc-weld-clean'),el('div','pc-weld-band'),el('div','pc-weld-seam'),el('span','pc-weld-start','○ Bắt đầu'));
  const mask=el('div','pc-weld-mask');cursor=el('span','pc-weld-tip');cursor.setAttribute('aria-hidden','true');finger=el('span','pc-weld-finger');connector=el('span','pc-weld-connector');
  cursor.hidden=finger.hidden=connector.hidden=true;work.append(mask,connector,finger,cursor);
  segmentsEl=el('div','pc-weld-segments');segmentsEl.tabIndex=0;segmentsEl.setAttribute('role','group');segmentsEl.setAttribute('aria-label','Chất lượng từng đoạn hàn');
  listen(segmentsEl,'pointerdown',e=>e.stopPropagation());listen(segmentsEl,'pointermove',e=>e.stopPropagation());
  beadEl=el('div','pc-weld-bead');beadEl.setAttribute('aria-hidden','true');
  for(let i=0;i<Math.max(0,...task.seams.map(s=>Math.ceil(s.lengthCm/10)));i++){segmentsEl.append(el('span','pc-weld-segment'));beadEl.append(el('span','pc-weld-bead-part'));}
  steady=el('div','pc-weld-rhythm');steady.hidden=task.role!=='tho_phu';work.append(beadEl,steady,segmentsEl);stage.append(work);
  gauge=el('div','pc-weld-heat');gauge.setAttribute('role','status');speedGauge=el('div','pc-weld-speed');status=el('p','pc-weld-status');
  readout=el('div','pc-weld-readout');readout.append(speedGauge,status);gauges.append(gauge,readout);
  const row=el('div','pc-weld-buttons');action=el('button','pc-weld-action');action.type='button';row.append(action);
  const button=(label,fn)=>{const b=el('button','',label);b.type='button';listen(b,'click',fn);row.append(b);return b;};
  const left=button('Xoay trái · Q',noop),right=button('Xoay phải · E',noop);
  for(const [b,c]of[[left,'rotate_l'],[right,'rotate_r']]){
   listen(b,'pointerdown',e=>{e.preventDefault();record('kd',{c});b.setPointerCapture?.(e.pointerId);});
   listen(b,'pointerup',()=>release('rotate_up'));listen(b,'pointercancel',()=>release('pointercancel'));
  }
  if(!task.seams.some(s=>s.kind==='pipe'))left.hidden=right.hidden=true;
  button('Toàn tấm · Tab',toggleOverview);
  button('Chạm để giữ',()=>{release('toggle_setting');toggleMode=!toggleMode;root.dataset.holdToggle=String(toggleMode);});controls.append(row);
  listen(action,'click',act);listen(work,'pointerdown',down);listen(work,'pointermove',move);listen(work,'pointerup',up);
  for(const target of[work,root])listen(target,'pointercancel',()=>release('pointercancel'));
  listen(win,'blur',()=>release('blur'));listen(win,'disconnect',()=>cancel('disconnect'));listen(signal,'abort',()=>cancel('abort'));
  listen(win,'keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();cancel('escape');}
   else if(e.key==='Tab'){e.preventDefault();toggleOverview();}
   else if(!e.repeat&&e.code==='Space'){e.preventDefault();act();}
   else if(!e.repeat&&['q','e'].includes(e.key.toLowerCase())&&task.seams[driver.snapshot().state.seamIndex]?.kind==='pipe')record('kd',{c:e.key.toLowerCase()==='q'?'rotate_l':'rotate_r'});
  });
  listen(win,'keyup',e=>{if(['q','e'].includes(e.key.toLowerCase()))release('keyup');});
  listen(win,'resize',()=>resize());
  if(scene){props=createWelderProps({profile,design,task,materialFactory:options.materialFactory,reducedMotion:options.reducedMotion});scene.add(props.root);}
  resize();update();
 }catch(e){dispose();throw e;}
 return Object.freeze({root,update:Object.freeze(update),resize:Object.freeze(resize),dispose:Object.freeze(dispose),
  snapshot:Object.freeze(()=>({simulation:driver.snapshot(),recorder:recorder.snapshot(),scene:props?.stats()??null,disposed})),
  finish:Object.freeze(finish)});
});
