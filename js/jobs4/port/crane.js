import { Vector3 } from 'three';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { createRecorder, qualityFromBeats } from '../../shared/v2/jobs/port/common.js';
import { cranePlugin } from '../../shared/v2/jobs/port/crane.js';
import { createCraneReplay, createCraneCueProvider, craneCastingOffsets, stepCrane, pauseCrane } from '../../shared/v2/jobs/port/crane_physics.js';
import { createPortFrame } from './frame.js';
import { createCraneProps } from './crane_props.js';

const cssByDocument=new WeakMap(),noop=Object.freeze(()=>{}),finite=Number.isFinite;
const labels={command:'Nhận lệnh cẩu',lower:'Hạ khung chụp',locked:'Nâng container',travel:'Di chuyển tới ô đích',landed:'Mở chốt',clear:'Nâng khung trống 1 m',complete:'Đã xong lệnh cẩu'};
const signals={nang:'Nâng',ha:'Hạ',dung:'Dừng',sang_trai:'Sang trái',sang_phai:'Sang phải'};
function css(doc){let item=cssByDocument.get(doc);if(!item){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/port/crane.css',import.meta.url).href;link.dataset.portCss='crane';doc.head.append(link);item={link,count:0};cssByDocument.set(doc,item);}item.count++;return ()=>{if(--item.count===0){item.link.remove();cssByDocument.delete(doc);}};}

export const mountCrane = Object.freeze((options={})=>{
  if(!options.enabled||options.signal?.aborted)return Object.freeze({root:null,update:noop,resize:noop,dispose:noop,setWeather:noop,showSignal:noop,setResult:noop,snapshot:()=>null});
  const {task,host={},root:mountRoot,kit,scene,camera,input,clock,profile='T1',design=PORT_DESIGN,needsEffects={},signal,materialFactory,canvasFactory}=options;
  if(task?.jobId!=='lai_cau'||typeof clock?.nowMs!=='function')throw TypeError('invalid_crane_mount');
  let driver=createCraneReplay(task),frame=options.frame,props,disposed=false,cancelled=false,weatherPaused=false,pausedState=null,
    dropCss,finishing=false,resultSent=false,signalUntil=0,lastBeat=0,view='cab',cameraChosen=false,lastNow=0,authoritativeResult=null;
  const disposers=[],pressed=new Set(),touches=new Map();
  const state=()=>pausedState??driver.snapshot().state;
  const doc=frame?.root?.ownerDocument??mountRoot?.ownerDocument,win=doc?.defaultView;
  if(!doc)throw TypeError('crane_root_required');
  const recorder=host.recorder??createRecorder({task,submit:host.submit??{},cueProvider:createCraneCueProvider(task),
    isCaughtUp:()=>!weatherPaused&&driver.snapshot().caughtUp&&driver.snapshot().queued===0});
  if(!['record','releaseAll','snapshot','body'].every(k=>typeof recorder[k]==='function'))throw TypeError('invalid_crane_recorder');
  const now=()=>{const n=clock.nowMs();if(finite(n))lastNow=Math.max(lastNow,n);return lastNow;};
  const accepted=events=>{
    if(!events.length)return;
    try{driver.enqueue(events);}catch(error){
      // A boundary may differ by an IEEE rounding ulp in fixedStep's strict late guard.
      // Rebuild from the unchanged recorded stream; never retime/drop an input.
      if(events[0].atMs<driver.snapshot().atMs&&driver.snapshot().atMs-events[0].atMs<1e-7){const target=driver.snapshot().targetMs;driver=createCraneReplay(task);driver.enqueue(recorder.snapshot().events);let s=driver.drainTo(target);while(!s.caughtUp)s=driver.advance(0);}
      else throw error;
    }
    for(const e of events)host.onEvent?.(e);
  };
  const release=(reason,atMs=now())=>{pressed.clear();touches.clear();const result=recorder.releaseAll(atMs);accepted(result.events);host.actor?.releaseHolds?.(reason);return result;};
  const dispose=()=>{
    if(disposed)return;disposed=true;
    try{release('dispose');}finally{
      for(const f of disposers.splice(0).reverse())f();
      try{props?.dispose();}finally{try{frame?.dispose();}finally{dropCss?.();}}
    }
  };
  const cancel=(reason,warehouse=false)=>{
    if(cancelled||disposed)return;cancelled=true;let acknowledgement;
    try{release(reason);acknowledgement=host.cancel?.(reason);}catch(error){dispose();host.onError?.(error);return;}
    dispose();
    if(warehouse&&typeof host.cancel==='function'){
      const offer=ack=>{if(ack===false||ack?.ok===false)return;host.offerWarehouse?.({jobId:'boc_xep',reason:'thunderstorm'});};
      if(acknowledgement?.then)acknowledgement.then(offer,error=>host.onError?.(error));else offer(acknowledgement);
    }
  };
  try{
    if(!frame)frame=createPortFrame({enabled:true,root:mountRoot,kit,profile,scene,camera,input,clock,design,needsEffects,signal,
      onEvent:n=>{if(n.type==='release_holds')release(n.reason,n.atMs);},onCancel:r=>cancel(r)});
    if(!frame.root)throw TypeError('enabled_frame_required');
    dropCss=css(doc);frame.root.dataset.job='lai_cau';frame.root.dataset.camera='cab';
    const slot=name=>frame.root.querySelector(`[data-port-slot="${name}"]`),stage=slot('stage'),gauges=slot('gauges'),controls=slot('controls');
    if(!stage||!gauges||!controls)throw TypeError('port_frame_slots_required');
    const make=(tag,id,text,parent)=>{const el=doc.createElement(tag);el.dataset.crane=id;el.className='pc-crane-'+id;if(text!==undefined)el.textContent=text;parent?.append(el);return el;};
    const listen=(target,type,fn)=>{target?.addEventListener(type,fn);disposers.push(()=>target?.removeEventListener(type,fn));};
    const button=(id,text,parent=controls)=>{const b=make('button',id,text,parent);b.setAttribute('type','button');return b;};
    const panel=make('div','readouts',undefined,gauges),sway=make('div','sway','Êm · 0,0°',panel),arc=make('div','arc',undefined,panel),needle=make('span','needle','│',arc),
      height=make('div','height','Cao 1,0 m',panel),speed=make('div','speed','Hạ 0,0 m/s',panel),touchdown=make('div','touchdown','Đặt êm',panel),wind=make('div','wind','Không gió',panel);
    const overlay=make('div','overlay',undefined,stage),brackets=make('div','brackets',undefined,overlay),drop=make('div','dropline','│',overlay),
      prediction=make('div','predictor','Dự đoán 0,8 s',overlay),signalChip=make('div','signal','',overlay),status=make('div','status','',overlay);
    overlay.setAttribute('aria-label','Dẫn hướng cẩu');signalChip.setAttribute('role','status');status.setAttribute('aria-live','polite');signalChip.hidden=true;
    const cornerNodes=Array.from({length:4},(_,i)=>{const n=make('span','corner','',brackets);n.dataset.index=String(i+1);return n;});
    const command=button('command','Nhận lệnh'),lock=button('lock','Khoá chốt'),fine=button('fine','Giữ: Tinh ×0,35'),cameraButton=button('camera','Góc nhìn'),guideButton=button('guides','Đường thả'),finish=button('finish','Hoàn tất');
    const stick=button('stick','Xe con / ray'),slider=make('input','hoist',undefined,controls);
    stick.setAttribute('aria-label','Cần xe con và chạy ray');slider.setAttribute('type','range');slider.setAttribute('min','-1');slider.setAttribute('max','1');slider.setAttribute('step','0.25');slider.setAttribute('value','0');slider.setAttribute('aria-label','Nâng / hạ · thả để dừng');slider.setAttribute('orient','vertical');
    const storm=make('div','storm',undefined,stage);storm.setAttribute('role','alert');make('h3','storm-title','Tạm dừng vì dông',storm);make('p','storm-text','Dừng cẩu an toàn. Kết thúc việc này trước khi sang việc kho.',storm);const warehouse=button('warehouse','Sang việc kho',storm);storm.hidden=true;
    const record=raw=>{
      if(disposed||weatherPaused)return {ok:false,code:'paused'};
      const result=recorder.record(raw);
      if(result.ok){accepted([result.event]);if(result.event.kind==='tap'&&result.event.payload.c==='camera')toggleCamera();}
      else if(result.code==='overflow'){status.textContent='Nhật ký đầy · ca chưa hoàn tất';cancel('overflow');}
      return result;
    };
    const send=(kind,payload)=>record({atMs:now(),kind,payload});
    const heldAxis=c=>recorder.snapshot().held.some(h=>h.kind==='ax'&&h.payload.c===c);
    const axis=(c,v)=>{if(v===0&&!heldAxis(c))return;send('ax',{c,v});};
    const fineOn=()=>{if(!recorder.snapshot().held.some(h=>h.kind==='ku'&&h.payload.c==='fine'))send('kd',{c:'fine'});};
    const fineOff=()=>{if(recorder.snapshot().held.some(h=>h.kind==='ku'&&h.payload.c==='fine'))send('ku',{c:'fine'});};
    function toggleCamera(){view=view==='cab'?'outside':'cab';cameraChosen=true;frame.root.dataset.camera=view;}
    function showSignal(message){
      if(disposed||!signals[message?.kind]||!finite(message.atMs))return false;
      signalChip.textContent='Ra hiệu · '+signals[message.kind];signalChip.dataset.kind=message.kind;signalChip.hidden=false;signalUntil=message.atMs+design.tuning.shipShift.signalFollowMs;
      host.actor?.signal?.(message);return true;
    }
    function setResult(result){
      if(disposed)return false;
      if(!finite(result?.quality)||result.quality<.8||result.quality>1.25||typeof result.valid!=='boolean')throw TypeError('invalid_crane_result');
      authoritativeResult=Object.freeze({quality:result.quality,valid:result.valid});
      frame.setEstimate(result.quality,{authoritative:true});return true;
    }
    function setWeather(weather){
      if(disposed||(weather?.kind??weather?.state)!=='thunderstorm'||weatherPaused)return;
      weatherPaused=true;release('thunderstorm');pausedState=pauseCrane(driver.snapshot().state);storm.hidden=false;
      warehouse.disabled=typeof host.cancel!=='function'||typeof host.offerWarehouse!=='function';
      host.audio?.stop?.('sfx-crane-motor-loop');host.audio?.stop?.('sfx-crane-trolley-loop');
    }
    const keyAxes=()=>{axis('trolley',(pressed.has('KeyW')?1:0)-(pressed.has('KeyS')?1:0));axis('gantry',(pressed.has('KeyD')?1:0)-(pressed.has('KeyA')?1:0));axis('hoist',(pressed.has('KeyF')||pressed.has('ArrowDown')?1:0)-(pressed.has('KeyR')||pressed.has('ArrowUp')?1:0));};
    const keys=['KeyW','KeyS','KeyA','KeyD','KeyR','KeyF','ArrowUp','ArrowDown','ShiftLeft','ShiftRight','Space','Tab'];
    listen(win,'keydown',e=>{
      if(e.key==='Escape'){cancel('escape');return;}if(!keys.includes(e.code)||e.repeat||disposed||weatherPaused)return;
      if(['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName?.toUpperCase())&&e.target!==slider)return;
      e.preventDefault();pressed.add(e.code);
      if(e.code.startsWith('Shift'))fineOn();else if(e.code==='Space')send('tap',{c:'lock',id:task.orders[state().orderIndex]?.id??task.orders.at(-1).id});
      else if(e.code==='Tab')send('tap',{c:'camera',id:'toggle'});else keyAxes();
    });
    listen(win,'keyup',e=>{if(!keys.includes(e.code))return;pressed.delete(e.code);if(e.code.startsWith('Shift')){if(!pressed.has('ShiftLeft')&&!pressed.has('ShiftRight'))fineOff();}else if(e.code!=='Space'&&e.code!=='Tab')keyAxes();});
    const stopFocus=why=>{if(disposed)return;release(why);slider.value='0';};
    listen(win,'blur',()=>stopFocus('blur'));listen(doc,'visibilitychange',()=>{if(doc.hidden)stopFocus('hidden');});
    listen(frame.root,'pointercancel',()=>stopFocus('pointercancel'));listen(signal,'abort',()=>cancel('abort'));
    listen(frame.root,'crane-disconnect',()=>cancel('disconnect'));
    listen(command,'click',()=>send('tap',{c:'command',id:task.orders[state().orderIndex]?.id??task.orders.at(-1).id}));
    listen(lock,'click',()=>send('tap',{c:'lock',id:task.orders[state().orderIndex]?.id??task.orders.at(-1).id}));
    listen(cameraButton,'click',()=>send('tap',{c:'camera',id:'toggle'}));listen(guideButton,'click',()=>{if(task.rank!=='hoc_viec')drop.hidden=!drop.hidden;});
    listen(fine,'pointerdown',e=>{fine.setPointerCapture?.(e.pointerId);fineOn();});listen(fine,'pointerup',fineOff);listen(fine,'lostpointercapture',()=>stopFocus('pointer_focus'));
    const moveStick=e=>{if(!touches.has(e.pointerId))return;const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width/2),y=(e.clientY-b.top-b.height/2)/(b.height/2);axis('gantry',Math.max(-1,Math.min(1,x)));axis('trolley',Math.max(-1,Math.min(1,-y)));};
    listen(stick,'pointerdown',e=>{touches.set(e.pointerId,'stick');stick.setPointerCapture?.(e.pointerId);moveStick(e);});listen(stick,'pointermove',moveStick);
    const endStick=e=>{touches.delete(e.pointerId);axis('gantry',0);axis('trolley',0);};listen(stick,'pointerup',endStick);listen(stick,'lostpointercapture',()=>stopFocus('pointer_focus'));
    listen(slider,'input',()=>axis('hoist',Number(slider.value)));const endHoist=()=>{slider.value='0';axis('hoist',0);};
    listen(slider,'pointerup',endHoist);listen(slider,'change',endHoist);listen(slider,'lostpointercapture',()=>stopFocus('pointer_focus'));listen(slider,'blur',endHoist);
    listen(warehouse,'click',()=>cancel('thunderstorm',true));
    listen(finish,'click',()=>{if(!driver.snapshot().caughtUp||driver.snapshot().queued||state().phase!=='complete'||now()<task.minimumDurationS*1000)return;const r=send('tap',{c:'finish',id:'shift'});if(r.ok)finishing=true;});
    props=createCraneProps({task,profile,design,materialFactory,canvasFactory});scene?.add?.(props.root);
    const resize=(bounds={})=>{if(disposed)return;frame.resize(bounds);if(!cameraChosen){view=frame.root.dataset.layout==='port'?'outside':'cab';frame.root.dataset.camera=view;}};
    const update=(arg={})=>{
      if(disposed)return;
      const at=finite(arg.nowMs)?Math.max(lastNow,arg.nowMs):now();lastNow=at;
      if(!weatherPaused){const current=driver.snapshot();if(at>=current.targetMs)driver.drainTo(at);else driver.advance(0);}
      const s=state(),snap=driver.snapshot(),o=task.orders[s.orderIndex]??task.orders.at(-1),estimate=qualityFromBeats(s.beats,{jobId:'lai_cau'});
      if(s.beats.length>lastBeat){frame.showFeedback(s.beats.at(-1).grade,{atMs:at});lastBeat=s.beats.length;}
      frame.update({title:task.crane.kind==='rtg_trainer'?'Lái cẩu · Bãi tập RTG':'Lái cẩu · Cầu tàu STS',remainingS:Math.max(0,(task.durationMs-at)/1000),
        ...(authoritativeResult?{quality:authoritativeResult.quality,authoritative:true}:s.beats.length?{quality:estimate.quality}:{}),gameHour:task.gameHour,reducedMotion:arg.reducedMotion,step:(s.orderIndex+1)+'/'+task.orders.length+' · '+labels[s.phase],nowMs:at});
      command.disabled=s.phase!=='command'||weatherPaused;lock.textContent=s.locked?'Mở chốt':'Khoá chốt';lock.disabled=!['lower','locked','travel','landed'].includes(s.phase)||weatherPaused;
      finish.disabled=s.phase!=='complete'||at<task.minimumDurationS*1000||!snap.caughtUp||snap.queued>0||weatherPaused;
      const swayDeg=Math.hypot(s.thetaX,s.thetaZ)*180/Math.PI;
      sway.textContent=(swayDeg<=1.5?'Êm':swayDeg<=4?'Hơi lắc':'Lắc')+' · '+swayDeg.toFixed(1).replace('.',',')+'°';needle.style.setProperty('--pc-crane-angle',Math.max(-12,Math.min(12,s.thetaZ*180/Math.PI))+'deg');
      const h=s.y-(s.locked?task.rules.iso[o.size].H:0)-(s.locked?o.to[1]:o.from[1]+task.rules.iso[o.size].H);
      height.textContent='Cao '+Math.max(0,h).toFixed(2).replace('.',',')+' m';speed.textContent=(s.vy<=0?'Hạ ':'Nâng ')+Math.abs(s.vy).toFixed(2).replace('.',',')+' m/s';
      touchdown.textContent=Math.abs(s.vy)<=.25?'Đặt êm':Math.abs(s.vy)<=.5?'Hơi mạnh':'Chạm mạnh';touchdown.dataset.grade=Math.abs(s.vy)<=.25?'perfect':Math.abs(s.vy)<=.5?'good':'miss';touchdown.hidden=h>1.5;
      const offsets=craneCastingOffsets(s,task,s.locked),band=s.locked?task.rules.beats.place:task.rules.beats.lock;
      cornerNodes.forEach((n,i)=>{const cm=offsets.corners[i]??0;n.textContent=(i+1)+' · '+cm.toFixed(1)+' cm';n.dataset.grade=cm<=band.bands.perfect.max.offsetCm?'perfect':cm<=band.bands.good.max.offsetCm?'good':'miss';});
      const gust=task.windTrack.find(w=>s.atMs>=w.atMs&&s.atMs<w.atMs+w.durationMs);wind.textContent=gust?'Gió giật · '+(Math.hypot(gust.x,gust.z)*15/design.tuning.crane.maxWindAccelerationMs2).toFixed(1)+' m/s':'Không gió';
      prediction.hidden=!task.predictorSeconds||weatherPaused;
      let future=s;
      if(task.predictorSeconds){for(let i=0;i<Math.round(task.predictorSeconds/task.rules.simulation.stepSeconds);i++)future=stepCrane(future,future.input,task.rules.simulation.stepSeconds,task);prediction.textContent='Dự đoán 0,8 s · '+future.x.toFixed(2)+', '+future.z.toFixed(2)+' m';}
      if(signalUntil&&at>=signalUntil)signalChip.hidden=true;
      if(!snap.caughtUp||snap.queued)status.textContent='Đang dựng lại chuyển động · chờ trước khi gửi';else if(!weatherPaused)status.textContent=s.rejections.at(-1)?.code==='lock_misaligned'?'Căn đủ bốn góc rồi khoá':s.phase==='complete'&&at<task.minimumDurationS*1000?'Đã xong lệnh · chờ hết thời gian tối thiểu':'';
      props.update(s);
      // Camera lease is owned by createPortFrame; this hook only supplies its job pose.
      const external=design.frame.cameras['cam.crane_ext'],cab=design.frame.cameras['cam.crane_cab'];
      const cabHeight=task.crane.kind==='rtg_trainer'?2:design.props.props.sts_crane.dims.cab[1];
      camera?.setView?.({mode:view,position:view==='outside'?[s.x+external.distM*.6,s.y+external.heightM,s.z+external.distM*.8]:[s.trolleyX+cab.eye[0],task.crane.pivotY-cabHeight/2+cab.eye[1],s.gantryZ+cab.eye[2]],target:[s.x,s.y,s.z],pitchDeg:view==='outside'?external.pitchDeg:cab.pitchDeg,yawDeg:cab.yawDeg,fov:view==='outside'?external.fovV:cab.fovV,reducedMotion:frame.root.dataset.motion==='reduced'});
      const project=position=>{
        if(typeof camera?.project==='function')return camera.project(position);
        const c=camera?.isCamera?camera:camera?.camera;
        if(!c?.isCamera)return null;const v=new Vector3(...position).project(c);return {x:(v.x+1)/2,y:(1-v.y)/2,visible:v.z>=-1&&v.z<=1};
      };
      const targetFloor=s.locked?o.to:o.from,targetYaw=s.locked?o.targetYaw:o.yaw,sockets=props.castingSockets(o.size,{floor:targetFloor}),points=s.locked?sockets.bottom:sockets.top;
      cornerNodes.forEach((n,i)=>{const p=points[i],dx=p[0]-targetFloor[0],dz=p[2]-targetFloor[2],q=project([targetFloor[0]+dx*Math.cos(targetYaw)+dz*Math.sin(targetYaw),p[1],targetFloor[2]-dx*Math.sin(targetYaw)+dz*Math.cos(targetYaw)]);
        if(q){brackets.dataset.projected='true';n.style.setProperty('left',q.x*100+'%');n.style.setProperty('top',q.y*100+'%');n.style.setProperty('right','auto');n.style.setProperty('bottom','auto');n.hidden=q.visible===false;}
      });
      const top=project([s.x,s.y,s.z]),bottom=project([s.x,task.groundY,s.z]),bounds=stage.getBoundingClientRect();
      if(top&&bottom){const dx=(bottom.x-top.x)*bounds.width,dy=(bottom.y-top.y)*bounds.height;drop.style.setProperty('left',top.x*100+'%');drop.style.setProperty('top',top.y*100+'%');drop.style.setProperty('height',Math.hypot(dx,dy)+'px');drop.style.setProperty('transform','rotate('+(-Math.atan2(dx,dy))+'rad)');drop.style.setProperty('transform-origin','50% 0');}
      if(task.predictorSeconds){const p=project([future.x,o.to[1],future.z]);if(p){prediction.style.setProperty('left',p.x*100+'%');prediction.style.setProperty('top',p.y*100+'%');}}
      host.actor?.update?.({jobId:'lai_cau',phase:s.phase,heavyTaskMul:needsEffects.heavyTaskMul??1});
      if(finishing&&!resultSent&&snap.caughtUp&&snap.queued===0){const body=recorder.body();if(body.ok){resultSent=true;const score=cranePlugin.score(body.body.events,task);host.result?.({...score,body:body.body,task});}}
    };
    resize();if(task.weather.kind==='thunderstorm')setWeather(task.weather);update();
    return Object.freeze({root:frame.root,update:Object.freeze(update),resize:Object.freeze(resize),dispose:Object.freeze(dispose),
      record:Object.freeze(record),setWeather:Object.freeze(setWeather),showSignal:Object.freeze(showSignal),setResult:Object.freeze(setResult),
      snapshot:Object.freeze(()=>Object.freeze({state:state(),recorder:recorder.snapshot(),replay:driver.snapshot(),props:props.stats(),disposed,view,authoritativeResult}))});
  }catch(error){dispose();throw error;}
});
