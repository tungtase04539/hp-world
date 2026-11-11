import { Vector3 } from 'three';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { createRecorder, gradeBeat, qualityFromBeats } from '../../shared/v2/jobs/port/common.js';
import { cranePlugin } from '../../shared/v2/jobs/port/crane.js';
import { createCraneReplay, createCraneCueProvider, craneCastingOffsets, stepCrane, pauseCrane } from '../../shared/v2/jobs/port/crane_physics.js';
import { createPortFrame } from './frame.js';
import { createCraneProps } from './crane_props.js';

const cssByDocument=new WeakMap(),noop=Object.freeze(()=>{}),finite=Number.isFinite;
const labels={command:'Nhận lệnh cẩu',lower:'Hạ khung chụp',locked:'Nâng container',travel:'Di chuyển tới ô đích',landed:'Mở chốt',clear:'Nâng khung trống 1 m',complete:'Đã xong lệnh cẩu'};
const signals={nang:'Nâng',ha:'Hạ',dung:'Dừng',sang_trai:'Sang trái',sang_phai:'Sang phải'};
const numberFormats=new Map();
export const formatCraneNumber=Object.freeze((value,digits=0)=>{
  if(!numberFormats.has(digits))numberFormats.set(digits,new Intl.NumberFormat('vi-VN',{minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:false}));
  return numberFormats.get(digits).format(value);
});
const intersects=(a,b,gap=6)=>a.left<b.right+gap&&a.right>b.left-gap&&a.top<b.bottom+gap&&a.bottom>b.top-gap;
// Prefer the projected point; move only far enough to clear HUD, other labels and
// the stage edge. Measurements include borders and wrapping, not guessed widths.
function placeGuide(node,anchor,area,occupied,soft=[]){
  const rect=node.getBoundingClientRect(),width=rect.width/(area.scaleX??1),height=rect.height/(area.scaleY??1),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  const xs=[anchor.x-width/2,area.left,area.right-width],ys=[anchor.y-height/2,area.top,area.bottom-height];
  for(const r of occupied){xs.push(r.left-width-8,r.right+8);ys.push(r.top-height-8,r.bottom+8);}
  // `soft` rects (the container) are avoided when a free spot exists, else ignored.
  const search=blocked=>{
    let best=null;
    for(const x of xs)for(const y of ys){
      const left=clamp(x,area.left,area.right-width),top=clamp(y,area.top,area.bottom-height),r={left,top,right:left+width,bottom:top+height};
      if(r.right>area.right||r.bottom>area.bottom||blocked.some(b=>intersects(r,b)))continue;
      const distance=(left+width/2-anchor.x)**2+(top+height/2-anchor.y)**2;
      if(!best||distance<best.distance)best={...r,distance};
    }
    return best;
  };
  const best=(soft.length&&search([...occupied,...soft]))||search(occupied);
  node.dataset.layoutBlocked=String(!best);
  const r=best??{left:area.left,top:area.top,right:area.left+width,bottom:area.top+height};
  node.style.setProperty('left',r.left+'px');node.style.setProperty('top',r.top+'px');
  occupied.push(r);return r;
}
function css(doc){let item=cssByDocument.get(doc);if(!item){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/port/crane.css',import.meta.url).href;link.dataset.portCss='crane';doc.head.append(link);item={link,count:0};cssByDocument.set(doc,item);}item.count++;return ()=>{if(--item.count===0){item.link.remove();cssByDocument.delete(doc);}};}

export const mountCrane = Object.freeze((options={})=>{
  if(!options.enabled||options.signal?.aborted)return Object.freeze({root:null,update:noop,resize:noop,dispose:noop,setWeather:noop,showSignal:noop,setResult:noop,snapshot:()=>null});
  const {task,host={},root:mountRoot,kit,scene,camera,input,clock,profile='T1',design=PORT_DESIGN,needsEffects={},signal,materialFactory,canvasFactory}=options;
  if(task?.jobId!=='lai_cau'||typeof clock?.nowMs!=='function')throw TypeError('invalid_crane_mount');
  let driver=createCraneReplay(task),frame=options.frame,props,disposed=false,cancelled=false,weatherPaused=false,pausedState=null,
    dropCss,finishing=false,resultSent=false,signalUntil=0,lastMilestone=0,lastLayoutAt=-Infinity,lastLayoutKey='',layoutBounds=null,view='cab',cameraChosen=false,lastNow=0,authoritativeResult=null;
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
    const slot=name=>frame.root.querySelector(`[data-port-slot="${name}"]`),stage=slot('stage'),gauges=slot('gauges'),controls=slot('controls'),hint=slot('hint'),feedback=slot('feedback');
    if(!stage||!gauges||!controls)throw TypeError('port_frame_slots_required');
    if(hint)controls.append(hint);
    const make=(tag,id,text,parent)=>{const el=doc.createElement(tag);el.dataset.crane=id;el.className='pc-crane-'+id;if(text!==undefined)el.textContent=text;parent?.append(el);return el;};
    const listen=(target,type,fn)=>{target?.addEventListener(type,fn);disposers.push(()=>target?.removeEventListener(type,fn));};
    // Lazy styles can change both the stage and label sizes without advancing
    // the replay clock. Never retain measurements made before those styles load.
    for(const link of doc.head.querySelectorAll?.('link[data-port-css]')??[])listen(link,'load',()=>{layoutBounds=null;});
    const button=(id,text,parent=controls)=>{const b=make('button',id,text,parent);b.setAttribute('type','button');return b;};
    const panel=make('div','readouts',undefined,gauges),sway=make('div','sway','Êm · 0,0°',panel),arc=make('div','arc',undefined,panel),needle=make('span','needle','│',arc),
      height=make('div','height','Cao 1,0 m',panel),speed=make('div','speed','Hạ 0,0 m/s',panel),touchdown=make('div','touchdown','Đặt êm',panel),wind=make('div','wind','Không gió',panel);
    const overlay=make('div','overlay',undefined,stage),brackets=make('div','brackets',undefined,overlay),drop=make('div','dropline','│',overlay),
      prediction=make('div','predictor','Dự đoán 0,8 s',overlay),offset=make('div','offset','',overlay),signalChip=make('div','signal','',overlay),status=make('div','status','',overlay);
    if(win?.ResizeObserver){const observer=new win.ResizeObserver(()=>{layoutBounds=null;});observer.observe(overlay);disposers.push(()=>observer.disconnect());}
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
    function toggleCamera(){view=view==='cab'?'outside':'cab';cameraChosen=true;frame.root.dataset.camera=view;layoutBounds=null;}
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
    const resize=(bounds={})=>{if(disposed)return;frame.resize(bounds);layoutBounds=null;if(!cameraChosen){view=frame.root.dataset.layout==='port'?'outside':'cab';frame.root.dataset.camera=view;}};
    const update=(arg={})=>{
      if(disposed)return;
      const at=finite(arg.nowMs)?Math.max(lastNow,arg.nowMs):now();lastNow=at;
      if(!weatherPaused){const current=driver.snapshot();if(at>=current.targetMs)driver.drainTo(at);else driver.advance(0);}
      const s=state(),snap=driver.snapshot(),o=task.orders[s.orderIndex]??task.orders.at(-1),estimate=qualityFromBeats(s.beats,{jobId:'lai_cau'});
      // Sway recovery is a scoring beat, not a successful placement. Feedback uses
      // the event's simulation timestamp, so draining a backlog cannot replay it.
      const contactEvent=s.milestones.slice(lastMilestone).filter(m=>m.kind==='crane_locked'||m.kind==='crane_placed').at(-1);
      lastMilestone=s.milestones.length;
      if(contactEvent&&at-contactEvent.atMs<design.tuning.frame.feedbackMs){
        const grade=contactEvent.kind==='crane_locked'?s.beats.find(b=>b.id===contactEvent.containerId+'_lock')?.grade:
          s.contact&&gradeBeat('lai_cau','place',{...s.contact.metrics,speedMs:s.contact.speedMs},{design}).grade;
        if(grade)frame.showFeedback(grade,{atMs:contactEvent.atMs});
      }
      frame.update({title:task.crane.kind==='rtg_trainer'?'Lái cẩu · Bãi tập RTG':'Lái cẩu · Cầu tàu STS',remainingS:Math.max(0,(task.durationMs-at)/1000),
        ...(authoritativeResult?{quality:authoritativeResult.quality,authoritative:true}:s.beats.length?{quality:Math.max(.8,Math.min(1.25,estimate.quality))}:{}),gameHour:task.gameHour,reducedMotion:arg.reducedMotion,step:formatCraneNumber(Math.min(s.orderIndex+1,task.orders.length))+'/'+formatCraneNumber(task.orders.length)+' · '+labels[s.phase],nowMs:at});
      if(feedback&&s.phase==='travel')feedback.hidden=true;
      command.disabled=s.phase!=='command'||weatherPaused;lock.textContent=s.locked?'Mở chốt':'Khoá chốt';lock.disabled=!['lower','locked','travel','landed'].includes(s.phase)||weatherPaused;
      finish.disabled=s.phase!=='complete'||at<task.minimumDurationS*1000||!snap.caughtUp||snap.queued>0||weatherPaused;
      const swayDeg=Math.hypot(s.thetaX,s.thetaZ)*180/Math.PI;
      sway.textContent=(swayDeg<=1.5?'Êm':swayDeg<=4?'Hơi lắc':'Lắc')+' · '+formatCraneNumber(swayDeg,1)+'°';needle.style.setProperty('--pc-crane-angle',Math.max(-12,Math.min(12,s.thetaZ*180/Math.PI))+'deg');
      const h=s.y-(s.locked?task.rules.iso[o.size].H:0)-(s.locked?o.to[1]:o.from[1]+task.rules.iso[o.size].H);
      height.textContent='Cao '+formatCraneNumber(Math.max(0,h),2)+' m';speed.textContent=(s.vy<=0?'Hạ ':'Nâng ')+formatCraneNumber(Math.abs(s.vy),2)+' m/s';
      touchdown.textContent=Math.abs(s.vy)<=.25?'Đặt êm':Math.abs(s.vy)<=.5?'Hơi mạnh':'Chạm mạnh';touchdown.dataset.grade=Math.abs(s.vy)<=.25?'perfect':Math.abs(s.vy)<=.5?'good':'miss';touchdown.hidden=h>1.5;
      const offsets=craneCastingOffsets(s,task,s.locked),band=s.locked?task.rules.beats.place:task.rules.beats.lock;
      cornerNodes.forEach((n,i)=>{const cm=offsets.corners[i]??0;n.textContent=formatCraneNumber(i+1);n.setAttribute('aria-label','Góc '+formatCraneNumber(i+1)+' · '+formatCraneNumber(cm,1)+' cm');n.dataset.grade=cm<=band.bands.perfect.max.offsetCm?'perfect':cm<=band.bands.good.max.offsetCm?'good':'miss';});
      offset.textContent='Lệch góc lớn nhất · '+(offsets.offsetCm>=100?formatCraneNumber(offsets.offsetCm/100,1)+' m':formatCraneNumber(offsets.offsetCm,1)+' cm');
      const gust=task.windTrack.find(w=>s.atMs>=w.atMs&&s.atMs<w.atMs+w.durationMs);wind.textContent=gust?'Gió giật · '+formatCraneNumber(Math.hypot(gust.x,gust.z)*15/design.tuning.crane.maxWindAccelerationMs2,1)+' m/s':'Không gió';
      prediction.hidden=!task.predictorSeconds||weatherPaused;
      let future=s;
      if(task.predictorSeconds){for(let i=0;i<Math.round(task.predictorSeconds/task.rules.simulation.stepSeconds);i++)future=stepCrane(future,future.input,task.rules.simulation.stepSeconds,task);prediction.textContent='Dự đoán '+formatCraneNumber(task.predictorSeconds,1)+' s · lệch '+formatCraneNumber(future.x,2)+' m ngang · '+formatCraneNumber(future.z,2)+' m dọc';}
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
      const placed=s.locked||['clear','complete'].includes(s.phase),targetFloor=placed?o.to:o.from,targetYaw=placed?o.targetYaw:o.yaw,sockets=props.castingSockets(o.size,{floor:targetFloor}),points=placed?sockets.bottom:sockets.top;
      const top=project([s.x,s.y,s.z]),bottom=project([s.x,task.groundY,s.z]),
        // getBoundingClientRect forces layout: re-measure at 10 Hz or when the phase/layout changes.
        layoutKey=[s.phase,s.orderIndex,frame.root.dataset.layout,view,feedback?.hidden,touchdown.hidden,prediction.hidden,signalChip.hidden,signalChip.textContent,status.textContent].join('|'),relayout=!layoutBounds||at<lastLayoutAt||at-lastLayoutAt>=100||layoutKey!==lastLayoutKey;
      if(relayout){
        // Projection, blockers and placements share the overlay's CSS pixels.
        // Its viewport rect supplies the origin/scale (host translation/scale),
        // rather than the stage's border box or pre-stylesheet inline sizes.
        const style=win?.getComputedStyle?.(overlay),cssWidth=parseFloat(style?.width),cssHeight=parseFloat(style?.height),hasOverlaySize=finite(cssWidth)&&finite(cssHeight);
        // Without resolved overlay CSS, the stage is the containing block; a
        // host's generic overlay rect need not describe that coordinate space.
        const r=(hasOverlaySize?overlay:stage).getBoundingClientRect(),width=hasOverlaySize?cssWidth:r.width,height=hasOverlaySize?cssHeight:r.height;
        layoutBounds={left:r.left,top:r.top,width,height,scaleX:r.width/width||1,scaleY:r.height/height||1};lastLayoutAt=at;lastLayoutKey=layoutKey;
      }
      const bounds=layoutBounds;
      if(top&&bottom){const dx=(bottom.x-top.x)*bounds.width,dy=(bottom.y-top.y)*bounds.height;drop.style.setProperty('left',top.x*100+'%');drop.style.setProperty('top',top.y*100+'%');drop.style.setProperty('height',Math.hypot(dx,dy)+'px');drop.style.setProperty('transform','rotate('+(-Math.atan2(dx,dy))+'rad)');drop.style.setProperty('transform-origin','50% 0');}
      if(relayout&&top&&bounds.width>0&&bounds.height>0){
        const area={left:8,top:8,right:bounds.width-8,bottom:bounds.height-8,scaleX:bounds.scaleX,scaleY:bounds.scaleY},occupied=[];
        for(const el of [gauges,controls,hint,feedback,signalChip,status]){
          if(!el||el.hidden||!el.textContent)continue;const r=el.getBoundingClientRect();
          if(r.width&&r.height){
            const b={left:(r.left-bounds.left)/bounds.scaleX,top:(r.top-bounds.top)/bounds.scaleY,right:(r.right-bounds.left)/bounds.scaleX,bottom:(r.bottom-bounds.top)/bounds.scaleY};
            // Reserve the feedback's whole CSS animation path: it can move
            // between HUD updates even while the simulation clock is frozen.
            if(el===feedback){
              const margins=(el.getAnimations?.()??[]).flatMap(a=>a.effect?.getKeyframes?.()??[]).map(k=>parseFloat(k.marginTop)).filter(finite);
              if(margins.length){const current=parseFloat(win?.getComputedStyle?.(el)?.marginTop)||0;b.top+=Math.min(current,...margins)-current;b.bottom+=Math.max(current,...margins)-current;}
            }
            occupied.push(b);
          }
        }
        placeGuide(offset,{x:8+offset.getBoundingClientRect().width/(2*bounds.scaleX),y:8},area,occupied);
        const box=s.boxes.find(b=>b.id===o.id),d=task.rules.iso[o.size],boxPoints=[];
        if(box)for(const x of [-d.W/2,d.W/2])for(const y of [0,d.H])for(const z of [-d.L/2,d.L/2]){
          const q=project([box.position[0]+x*Math.cos(box.yaw)+z*Math.sin(box.yaw),box.position[1]+y,box.position[2]-x*Math.sin(box.yaw)+z*Math.cos(box.yaw)]);
          if(q?.visible!==false&&q)boxPoints.push({x:q.x*bounds.width,y:q.y*bounds.height});
        }
        const boxRect=boxPoints.length?{left:Math.min(...boxPoints.map(p=>p.x)),right:Math.max(...boxPoints.map(p=>p.x)),top:Math.min(...boxPoints.map(p=>p.y)),bottom:Math.max(...boxPoints.map(p=>p.y))}:null;
        if(!prediction.hidden){
          const blockers=[...occupied];
          if(boxRect)blockers.push(boxRect);
          const p=project([future.x,o.to[1],future.z]);
          const r=placeGuide(prediction,{x:(p?.x??.5)*bounds.width,y:bounds.height-8},area,blockers);occupied.push(r);
        }
        brackets.dataset.projected='true';
        cornerNodes.forEach((n,i)=>{
          const p=points[i],dx=p[0]-targetFloor[0],dz=p[2]-targetFloor[2],q=project([targetFloor[0]+dx*Math.cos(targetYaw)+dz*Math.sin(targetYaw),p[1],targetFloor[2]-dx*Math.sin(targetYaw)+dz*Math.cos(targetYaw)]);
          n.hidden=q?.visible===false;
          if(q&&!n.hidden)placeGuide(n,{x:q.x*bounds.width,y:q.y*bounds.height},area,occupied,boxRect?[boxRect]:[]);
        });
      }
      host.actor?.update?.({jobId:'lai_cau',phase:s.phase,heavyTaskMul:needsEffects.heavyTaskMul??1});
      if(finishing&&!resultSent&&snap.caughtUp&&snap.queued===0){const body=recorder.body();if(body.ok){resultSent=true;const score=cranePlugin.score(body.body.events,task);host.result?.({...score,body:body.body,task});}}
    };
    resize();if(task.weather.kind==='thunderstorm')setWeather(task.weather);update();
    return Object.freeze({root:frame.root,update:Object.freeze(update),resize:Object.freeze(resize),dispose:Object.freeze(dispose),
      record:Object.freeze(record),setWeather:Object.freeze(setWeather),showSignal:Object.freeze(showSignal),setResult:Object.freeze(setResult),
      snapshot:Object.freeze(()=>Object.freeze({state:state(),recorder:recorder.snapshot(),replay:driver.snapshot(),props:props.stats(),disposed,view,authoritativeResult}))});
  }catch(error){dispose();throw error;}
});
