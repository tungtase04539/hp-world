import numberCopy from '../../../content/v2/ui/nametags.json' with { type: 'json' };
import { contentTable, contentText, uiFormat, drawUiText } from '../../../js/shared/ui_text.js';
const NUMBER_COPY = contentTable(numberCopy, 'content/v2/ui/nametags.json');
import { createPortFrame } from './frame.js';
import { createPilotProps } from './pilot_props.js';
import { PORT_DESIGN } from '../../shared/v2/jobs/port/design.js';
import { createRecorder, qualityFromBeats } from '../../shared/v2/jobs/port/common.js';
import { createPilotRuntime, pilotCueProvider, pilotPushPoint } from '../../shared/v2/jobs/port/pilot.js';

const styles=new WeakMap(), noop=Object.freeze(()=>{});
const idle=Object.freeze({update:noop,resize:noop,dispose:noop,snapshot:Object.freeze(()=>null)});
const fmt=(n,d)=>Number(n).toFixed(d).replace('.',',');
const fine=()=>{try{return globalThis.matchMedia?.('(pointer:fine)')?.matches!==false;}catch{return true;}};
const hint=(text,key)=>fine()?`${text} · ${key}`:text;
const telegraphs=['astern','stop','slow','half','full'];
const leverWords=['Lùi chậm','Dừng máy','Tới chậm','Tới vừa','Tới hết'];
function css(doc) {
  let item=styles.get(doc);
  if(!item) {const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('../../../css/v2/port/pilot.css',import.meta.url).href;
    link.dataset.portCss='pilot';doc.head.append(link);item={link,count:0};styles.set(doc,item);}
  item.count++;return ()=>{if(--item.count===0){item.link.remove();styles.delete(doc);}};
}

// The caller owns the renderer and world. This mount owns only its stage props,
// task-local input evidence, D5 controls and (unless injected) a G3a frame lease.
export const mountPilot = Object.freeze((options={}) => {
  if(options.enabled!==true||options.signal?.aborted) return idle;
  const {task,host={},clock,scene,profile='T1',design=PORT_DESIGN,signal,camera,input,kit,needsEffects={}}=options;
  if(typeof clock?.nowMs!=='function') throw TypeError('pilot_clock_required');
  const sim=createPilotRuntime(task), cueProvider=pilotCueProvider(task);
  let frame=options.frame, ownFrame=!frame, props, recorder, dropCss, attachDispose, disposed=false,cancelled=false,submitted=false;
  let lastBeat=0,lastPhase='',lastView='',restoreView,expanded=false,lastRadio=-1,lastBuoy=-1;
  const removers=[], nodes=[], doc=(frame?.root ?? options.root)?.ownerDocument;
  if(!doc) throw TypeError('pilot_root_required');
  const win=doc.defaultView;
  const now=()=>Math.max(0,clock.nowMs());
  const notify=e=>{sim.enqueue([e]);(host.event ?? host.onEvent)?.(e);};
  const release=()=>{
    if(!recorder)return;
    const r=recorder.releaseAll(Math.max(now(),sim.snapshot().atMs));for(const e of r.events) notify(e);
  };
  const dispose=()=>{
    if(disposed)return;disposed=true;
    try {release();} finally {
      for(const remove of removers.splice(0).reverse()) remove();
      try {restoreView?.();} finally {try {attachDispose?.();} finally {try {props?.dispose();} finally {
        for(const n of nodes)n.remove();
        try {if(ownFrame)frame?.dispose();} finally {dropCss?.();frame?.root?.classList.remove('pc-pilot');}
      }}}
    }
  };
  const cancel=reason=>{if(cancelled||disposed)return;cancelled=true;try{host.cancel?.(reason);}finally{dispose();}};
  const listen=(target,type,fn)=>{target?.addEventListener(type,fn);removers.push(()=>target?.removeEventListener(type,fn));};
  const emit=(kind,payload)=>{
    if(disposed)return {ok:false,code:'disposed'};
    // fixedStep's tick tolerance can put its boundary a fraction of a nanosecond
    // ahead of the injected clock. Never enqueue a recorded input into the past.
    const result=recorder.record({atMs:Math.max(now(),sim.snapshot().atMs),kind,payload});
    if(result.ok) {notify(result.event);host.audio?.cue?.(payload.c==='board'?'sfx-ladder-rung':payload.c==='telegraph'?'sfx-telegraph-bell':'sfx-radio-squelch');}
    else if(result.code==='overflow'||result.code==='incomplete') status.textContent='Nhật ký đã đầy. Ca chưa hoàn tất; hãy bỏ ca.';
    return result;
  };
  let stage,controls,gauges,status,ring,board,bridge,finish,rudder,lever,leverWord,readout,readoutFull,readoutCompact,prompt,radioBox,buoyBox,map,ctx,forceRange,tugX,tugZ,orderButton,radioOpen;
  const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const labelled=(n,text)=>{
    const match=text.match(/^(.*)( · (?:A \/ D|X|Tab|M|R|Q|E|Space))$/);n.textContent=match?match[1]:text;
    if(match)n.append(el('span','pc-pilot-shortcut',match[2]));
    n.setAttribute('aria-label',text);return n;
  };
  const button=(text,action,parent=controls)=>{
    const n=labelled(el('button','pc-pilot-button'),text);n.type='button';n.dataset.pilotAction=action;parent.append(n);return n;
  };
  const range=(label,action,parent=controls,min=-1,max=1,step=.25)=>{
    const wrap=el('label','pc-pilot-range pc-pilot-'+action),word=labelled(el('span'),label),n=el('input');
    n.type='range';n.min=String(min);n.max=String(max);n.step=String(step);n.value='0';n.setAttribute('aria-label',label);n.dataset.pilotRange=action;
    wrap.append(word,n);parent.append(wrap);return n;
  };
  const view=mode=>{
    if(lastView===mode)return;
    restoreView?.();restoreView=undefined;lastView=mode;
    const changed=(host.camera ?? camera)?.setMode?.(mode,{task,reducedMotion:frame.root.dataset.motion==='reduced'});
    restoreView=typeof changed==='function'?changed:changed?.restore;
  };
  function resetRangeHolds() {
    for(const n of [rudder,tugX,tugZ,forceRange]) if(n&&recorder.snapshot().held.some(h=>h.payload.c===n.dataset.pilotRange)) emit('ax',{c:n.dataset.pilotRange,v:0});
  }
  try {
    recorder=host.recorder ?? createRecorder({task,submit:host.submit ?? {},cueProvider,design,
      isCaughtUp:()=>{const s=sim.snapshot();return s.caughtUp&&s.queued===0;}});
    if(!frame) frame=createPortFrame({...options,root:options.root,kit,clock,profile,design,needsEffects,
      onEvent:n=>{if(n.type==='release_holds')release();},onCancel:cancel});
    if(!frame.root) throw TypeError('pilot_frame_required');
    frame.root.classList.add('pc-pilot');frame.root.dataset.role=task.role;frame.root.dataset.radar=String(task.radar);
    dropCss=css(doc);
    const slot=name=>frame.root.querySelector(`[data-port-slot="${name}"]`);
    stage=slot('stage');controls=slot('controls');gauges=slot('gauges');
    if(!stage||!controls||!gauges)throw TypeError('pilot_frame_slots');
    const pane=el('div','pc-pilot-console');controls.append(pane);nodes.push(pane);
    const originalControls=controls;controls=pane;
    status=el('p','pc-pilot-status');status.setAttribute('role','status');stage.append(status);nodes.push(status);
    map=el('canvas','pc-pilot-map');map.width=220;map.height=task.radar?220:160;map.setAttribute('role','img');map.setAttribute('aria-label','Luồng phao, thân tàu và dòng chảy');
    gauges.append(map);nodes.push(map);ctx=map.getContext?.('2d');
    readout=el('div','pc-pilot-readout');readout.setAttribute('role','group');gauges.append(readout);nodes.push(readout);
    readoutFull=el('span','pc-pilot-readout-full');readoutCompact=el('span','pc-pilot-readout-compact');
    readout.append(readoutFull,readoutCompact);
    ring=el('div','pc-pilot-ladder-ring');ring.setAttribute('aria-label','Vòng timing leo thang');stage.append(ring);nodes.push(ring);
    board=button('Leo thang · Space','board');bridge=button('Nhận buồng lái','bridge');finish=button('Hoàn tất ca','finish');
    prompt=el('p','pc-pilot-prompt');controls.append(prompt);
    radioBox=el('div','pc-pilot-radio');controls.append(radioBox);
    buoyBox=el('div','pc-pilot-buoy-choices');controls.append(buoyBox);
    const steering=el('div','pc-pilot-helm');controls.append(steering);
    if(task.role==='tau_keo') {
      tugX=range('Đẩy ngang xuồng','tug_x',steering);tugZ=range('Tiến / lùi xuồng','tug_z',steering);
      forceRange=range('Lực đẩy','force',steering);
      orderButton=button('Xác nhận lệnh đẩy','order',steering);
    } else if(task.effectiveRank!=='hoc_viec') {
      rudder=range(hint('Dải bánh lái','A / D'),'rudder',steering);
      const mid=button(hint('Giữa','X'),'centre',steering);mid.classList.add('pc-pilot-secondary');
      lever=range('Tay chuông','telegraph',steering,0,4,1);lever.value='1';lever.setAttribute('aria-description','W / S: lên hoặc xuống một nấc');
      leverWord=el('span','pc-pilot-lever-word');lever.parentNode.children[0].append(leverWord);
      for(const [c,text] of [['tug_port',hint('Kéo trái','Q')],['tug_stbd',hint('Kéo phải','E')]]) {
        const b=button(text,c,steering);b.dataset.pilotHold=c;
      }
    }
    const cam=button(hint('Góc nhìn','Tab'),'camera');cam.classList.add('pc-pilot-secondary');
    const zoom=button(hint('Bản đồ','M'),'map');zoom.classList.add('pc-pilot-secondary');
    radioOpen=button(hint('Bộ đàm','R'),'radio_open');radioOpen.classList.add('pc-pilot-secondary');
    listen(originalControls,'click',e=>{
      const n=e.target.closest?.('[data-pilot-action]');if(!n||disposed)return;
      const c=n.dataset.pilotAction;
      if(n.dataset.pilotHold) {
        if(host.tapToHold===true) emit(recorder.snapshot().held.some(h=>h.payload.c===c)?'ku':'kd',{c});
        return;
      }
      if(c==='camera'){view(lastView==='cam.ship_bridge'?'cam.ship_chase':'cam.ship_bridge');return;}
      if(c==='map'){expanded=!expanded;frame.root.dataset.map=expanded?'expanded':'small';return;}
      if(c==='radio_open'){radioBox.querySelector('button')?.focus();return;}
      if(c==='finish'){release();emit('tap',{c:'finish',id:'shift'});return;}
      if(c==='radio'){emit('tap',{c,id:n.dataset.choice});return;}
      if(c==='buoy'){emit('tap',{c,id:n.dataset.choice});return;}
      if(c==='order'){const o=task.pushOrders[sim.snapshot().state.orderIndex];if(o)emit('tap',{c,id:o.id});return;}
      emit('tap',{c,id:c==='board'?'ladder':c==='bridge'?'handover':'midships'});
    });
    listen(originalControls,'input',e=>{
      const n=e.target,c=n.dataset?.pilotRange;if(!c)return;
      if(c==='telegraph')emit('tap',{c,id:telegraphs[Number(n.value)]});
      else emit('ax',{c,v:Number(n.value)});
    });
    listen(originalControls,'dblclick',e=>{if(e.target===rudder)emit('tap',{c:'centre',id:'midships'});});
    listen(originalControls,'pointerdown',e=>{
      const b=e.target.closest?.('[data-pilot-hold]');
      if(b&&host.tapToHold!==true&&!b.disabled){b.setPointerCapture?.(e.pointerId);emit('kd',{c:b.dataset.pilotHold});}
    });
    listen(originalControls,'pointerup',e=>{
      const b=e.target.closest?.('[data-pilot-hold]');
      if(b&&host.tapToHold!==true&&recorder.snapshot().held.some(h=>h.payload.c===b.dataset.pilotHold))emit('ku',{c:b.dataset.pilotHold});
      resetRangeHolds();
    });
    listen(frame.root,'pointercancel',release);listen(win,'blur',release);listen(signal,'abort',()=>cancel('abort'));
    const keyControls={KeyA:'helm_port',KeyD:'helm_stbd',KeyQ:'tug_port',KeyE:'tug_stbd'};
    listen(win,'keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();cancel('escape');return;}
      if(e.repeat||disposed||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
      const s=sim.snapshot().state,c=keyControls[e.code];
      if(c&&task.controls.keys.includes(c)&&['channel','tug','berth'].includes(s.phase)&&(!c.startsWith('tug_')||s.phase!=='channel')){e.preventDefault();emit('kd',{c});return;}
      if(e.code==='Space'&&s.phase==='ladder'){e.preventDefault();emit('tap',{c:'board',id:'ladder'});}
      if(e.code==='KeyX'&&rudder)emit('tap',{c:'centre',id:'midships'});
      if(['KeyW','KeyS'].includes(e.code)&&lever&&['channel','tug','berth'].includes(s.phase))
        emit('tap',{c:'telegraph',id:telegraphs[Math.max(0,Math.min(4,s.input.telegraph+(e.code==='KeyW'?1:-1)))]});
      if(e.code==='Tab'){e.preventDefault();view(lastView==='cam.ship_bridge'?'cam.ship_chase':'cam.ship_bridge');}
      if(e.code==='KeyM'){expanded=!expanded;frame.root.dataset.map=expanded?'expanded':'small';}
      if(e.code==='KeyR')radioBox.querySelector('button')?.focus();
      if(['Digit1','Digit2','Digit3'].includes(e.code))radioBox.querySelectorAll('button')[Number(e.code.at(-1))-1]?.click();
      if(task.role==='tau_keo') {
        const axes={ArrowLeft:['tug_x',-1],ArrowRight:['tug_x',1],ArrowUp:['tug_z',1],ArrowDown:['tug_z',-1]};
        if(axes[e.code]){e.preventDefault();emit('ax',{c:axes[e.code][0],v:axes[e.code][1]});}
        if(e.code==='Space'){e.preventDefault();const o=task.pushOrders[s.orderIndex];if(o)emit('ax',{c:'force',v:o.force});}
        if(e.code==='Enter')orderButton?.click();
      }
    });
    listen(win,'keyup',e=>{
      const c=keyControls[e.code];if(c&&recorder.snapshot().held.some(h=>h.payload.c===c))emit('ku',{c});
      if(task.role==='tau_keo'&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code)) {
        const control=e.code==='Space'?'force':['ArrowLeft','ArrowRight'].includes(e.code)?'tug_x':'tug_z';
        if(recorder.snapshot().held.some(h=>h.payload.c===control))emit('ax',{c:control,v:0});
      }
    });
    if(scene) {
      props=createPilotProps({task,profile,design,materialFactory:options.materialFactory,canvasFactory:()=>doc.createElement('canvas')});scene.add(props.root);
      // Update the batched navigation marks before Three uploads any geometry.
      const previous=scene.onBeforeRender;
      const prepare=function(renderer,renderScene,renderCamera,...rest){
        previous?.call(this,renderer,renderScene,renderCamera,...rest);
        props.updateView({camera:renderCamera,height:renderer.domElement.clientHeight});
      };
      scene.onBeforeRender=prepare;
      removers.push(()=>{if(scene.onBeforeRender===prepare)scene.onBeforeRender=previous;});
    }
    attachDispose=host.attachScene?.(stage,{props,task});
    controls=originalControls;
  } catch(e) {dispose();throw e;}

  function drawMap(s) {
    if(!ctx)return;
    const radar=task.radar, w=map.width,h=map.height;
    map.dataset.kind=radar?'radar':'strip';map.setAttribute('aria-label',radar?`Ra-đa sương mù: thân tàu và phao trong ${expanded?300:150} mét`:'Bản đồ luồng, hai mép thân tàu và đường dự đoán 60 giây');
    ctx.clearRect(0,0,w,h);ctx.fillStyle=radar?'#142B2E':'#243F49';ctx.fillRect(0,0,w,h);
    const range=(radar?150:task.physics.buoySpacingM*3)*(expanded?2:1),scale=(radar?Math.min(w,h)/2-12:h-24)/range;
    const ox=w/2,oz=radar?h/2:h*.78;
    const point=(x,z)=>[ox+(x-s.ship.x)*scale,oz-(z-s.ship.z)*scale];
    ctx.strokeStyle='#E2B866';ctx.lineWidth=1;
    for(const x of [task.channel.leftX,task.channel.rightX]) {ctx.beginPath();ctx.moveTo(...point(x,s.ship.z-range));ctx.lineTo(...point(x,s.ship.z+range));ctx.stroke();}
    if(radar){ctx.strokeStyle='#7DC5AB';ctx.beginPath();ctx.arc(w/2,h/2,Math.min(w,h)/2-8,0,Math.PI*2);ctx.stroke();
      const a=frame.root.dataset.motion==='reduced'?0:s.atMs/4000*Math.PI*2;ctx.beginPath();ctx.moveTo(w/2,h/2);ctx.lineTo(w/2+Math.cos(a)*(h/2-8),h/2+Math.sin(a)*(h/2-8));ctx.stroke();}
    for(const b of task.buoys.filter(b=>Math.hypot(b.position.x-s.ship.x,b.position.z-s.ship.z)<=range)) {
      const [x,y]=point(b.position.x,b.position.z);ctx.fillStyle=b.side==='port'?'#EE786F':'#7BC691';ctx.beginPath();
      if(b.side==='port')ctx.rect(x-4,y-4,8,8);else{ctx.moveTo(x,y-5);ctx.lineTo(x+5,y+4);ctx.lineTo(x-5,y+4);ctx.closePath();}
      ctx.fill();ctx.fillStyle='#FFFFFF';ctx.font='12px sans-serif';if(Number.isSafeInteger(b.number)&&b.number>=0)drawUiText(ctx,uiFormat(contentText(NUMBER_COPY,'disc'),{d:b.number}),x+7,y+4);
    }
    ctx.strokeStyle='#FFFFFF';ctx.lineWidth=2;ctx.beginPath();
    for(const [i,[x,z]] of [[-1,-1],[1,-1],[1,1],[-1,1]].entries()) {
      const px=s.ship.x+x*task.vessel.beamM/2*Math.cos(s.ship.yawRad)+z*task.vessel.lengthM/2*Math.sin(s.ship.yawRad);
      const pz=s.ship.z-x*task.vessel.beamM/2*Math.sin(s.ship.yawRad)+z*task.vessel.lengthM/2*Math.cos(s.ship.yawRad);
      if(i)ctx.lineTo(...point(px,pz));else ctx.moveTo(...point(px,pz));
    }
    ctx.closePath();ctx.stroke();
    if(task.prediction) {
      ctx.strokeStyle='#8FD7B4';ctx.setLineDash?.([5,3]);
      for(const side of [-1,1]) {ctx.beginPath();for(let t=0;t<=task.physics.design.predictionS;t++){
        const a=s.ship.yawRad+s.ship.yawRateRadS*t,x=s.ship.x+s.ship.vx*t+side*task.vessel.beamM/2*Math.cos(a),z=s.ship.z+s.ship.vz*t-side*task.vessel.beamM/2*Math.sin(a);
        if(t)ctx.lineTo(...point(x,z));else ctx.moveTo(...point(x,z));}ctx.stroke();}ctx.setLineDash?.([]);
    }
    if(task.role==='tau_keo') {
      const p=pilotPushPoint(task,s),[x,y]=point(p.x,p.z),[tx,tz]=point(s.tug.x,s.tug.z);
      ctx.strokeStyle='#84D2CD';ctx.beginPath();ctx.arc(x,y,Math.max(3,task.berth.radiusM*scale),0,Math.PI*2);ctx.stroke();ctx.fillStyle='#E8B13A';ctx.fillRect(tx-3,tz-3,6,6);
    }
    const current=task.weather.current, [cx,cz]=point(s.ship.x,s.ship.z+range/3);
    ctx.strokeStyle='#E2B866';ctx.beginPath();ctx.moveTo(cx,cz);ctx.lineTo(cx+current.x*20,cz-current.z*20);ctx.stroke();
  }
  const snapshot=()=>Object.freeze({simulation:sim.snapshot(),recorder:recorder.snapshot(),scene:props?.stats() ?? null,view:lastView,disposed});
  const update=(o={})=>{
    if(disposed)return;
    if(typeof o==='number')o={};
    const atMs=o.nowMs ?? now();
    if(Number.isFinite(atMs)&&atMs>=sim.snapshot().targetMs)sim.drainTo(atMs);
    const snap=sim.snapshot(),s=snap.state;
    const result=qualityFromBeats(s.beats,{jobId:task.role==='tau_keo'?'tau_keo':'hoa_tieu',required:task.requiredOperations});
    const phaseLabel={pilot_boat:'Ra tàu bằng xuồng',ladder:'Leo thang dây',bridge:'Lên buồng lái',channel:'Lái theo luồng phao',tug:'Gọi tàu kéo',berth:'Cập cầu',complete:'Xong ca!'}[s.phase];
    frame.update({title:task.role==='tau_keo'?'Tàu kéo · Cảng':'Hoa tiêu',remainingS:Math.max(0,(task.durationMs-atMs)/1000),quality:result.quality,
      step:phaseLabel,gameHour:task.gameHour,nowMs:atMs,reducedMotion:o.reducedMotion});
    if(o.result?.quality!==undefined)frame.setEstimate(o.result.quality,{authoritative:true});
    frame.root.dataset.pilotPhase=s.phase;
    const boat=s.phase==='pilot_boat',ladder=s.phase==='ladder',helm=['channel','tug','berth'].includes(s.phase);
    board.hidden=!ladder;bridge.hidden=s.phase!=='bridge';finish.hidden=s.phase!=='complete';ring.hidden=!ladder;
    if(ladder) {
      const target=task.ladder.firstPeakAtMs+s.ladderIndex*task.ladder.periodMs;
      ring.style.setProperty('--pilot-ring',String(Math.max(0,Math.min(1,1-Math.abs(target-atMs)/task.ladder.periodMs))));
      ring.textContent=`Leo khi vòng khép · ${fmt(Math.max(0,(target-atMs)/1000),1)} s`;
    }
    for(const n of [rudder,lever])if(n){n.parentNode.hidden=!helm;n.disabled=!helm;}
    if(rudder)rudder.value=String(s.input.rudder);
    if(lever)lever.value=String(s.input.telegraph);
    for(const n of controls.querySelectorAll('[data-pilot-hold]')) {n.hidden=!['tug','berth'].includes(s.phase);n.disabled=n.hidden;}
    controls.querySelector('[data-pilot-action="centre"]')?.toggleAttribute('hidden',!helm);
    const currentRadio=task.radio[s.radioIndex],radioVisible=s.bridgeAtMs!==null&&Boolean(currentRadio);
    frame.root.dataset.radioActive=String(radioVisible);radioOpen.hidden=!radioVisible;
    radioBox.hidden=!radioVisible;
    if(radioVisible&&lastRadio!==s.radioIndex){radioBox.replaceChildren();for(const choice of currentRadio.choices){const b=button(choice.text,'radio',radioBox);b.dataset.choice=choice.id;}lastRadio=s.radioIndex;}
    const buoy=task.buoys[s.buoyAnswers],callVisible=task.effectiveRank==='hoc_viec'&&buoy&&s.bridgeAtMs!==null&&atMs>=s.bridgeAtMs+buoy.cueOffsetMs;
    buoyBox.hidden=!callVisible;
    if(callVisible&&lastBuoy!==s.buoyAnswers){buoyBox.replaceChildren();for(const b of task.buoys.slice(Math.max(0,s.buoyAnswers-1),s.buoyAnswers+2)){
      const n=button(`${b.side==='port'?'□ Đỏ, trái':'△ Xanh, phải'} · ${b.number}`,'buoy',buoyBox);n.dataset.choice=b.id;}lastBuoy=s.buoyAnswers;}
    prompt.textContent=radioVisible?currentRadio.prompt:callVisible?buoy.call:task.effectiveRank==='hoc_viec'&&helm?'Đi kèm: quan sát phao, nghe bộ đàm.':'';
    prompt.hidden=!prompt.textContent;
    const speed=Math.hypot(s.ship.vx,s.ship.vz),distance=Math.hypot(task.berth.position.x-s.ship.x,task.berth.position.z-s.ship.z);
    const actualStep=task.physics.telegraphTargetsMs.reduce((best,v,i)=>Math.abs(v-s.ship.speedMs)<Math.abs(task.physics.telegraphTargetsMs[best]-s.ship.speedMs)?i:best,0);
    readoutFull.textContent=`Lệnh ${fmt(s.ship.commandRudderDeg,0)}° ◇ · Thực ${fmt(s.ship.rudderDeg,0)}° ◆\n${leverWords[s.input.telegraph]} ◇ · ${leverWords[actualStep]} ◆\n${fmt(speed,2)} m/s · Còn ${fmt(distance,0)} m\nlệch ${fmt(Math.abs(s.ship.yawRad)*180/Math.PI,1)}°`;
    readoutCompact.textContent=`L ${fmt(s.ship.commandRudderDeg,0)}° ◇ · T ${fmt(s.ship.rudderDeg,0)}° ◆ · ${fmt(speed,2)} m/s · ${fmt(distance,0)} m · ${fmt(Math.abs(s.ship.yawRad)*180/Math.PI,1)}°`;
    if(lever){leverWord.textContent=' · '+leverWords[s.input.telegraph];lever.setAttribute('aria-valuetext',leverWords[s.input.telegraph]);}
    if(task.role==='tau_keo') {
      const order=task.pushOrders[s.orderIndex],point=pilotPushPoint(task,s,order);
      prompt.hidden=false;prompt.textContent=order?`Lệnh ${s.orderIndex+1}/${task.pushOrders.length}: đẩy ${order.side==='port'?'mạn trái':'mạn phải'} · lực ${Math.abs(order.force)*100}% · vòng 1,5 m`:'Đã xong các lệnh đẩy.';
      orderButton.disabled=!order||atMs<order.cueAtMs||s.forceSeconds<order.holdS;
      const bow={x:s.tug.x+Math.sin(s.tug.yawRad)*task.tug.LOA/2,z:s.tug.z+Math.cos(s.tug.yawRad)*task.tug.LOA/2};
      const gap=Math.hypot(bow.x-point.x,bow.z-point.z);
      readoutFull.textContent=`Lệnh ${Math.abs(order?.force??0)*100}% ◇ · Thực ${Math.abs(s.appliedForce)*100}% ◆\nCòn ${fmt(gap,2)} m đến vòng 1,5 m\nĐẩy đúng ${fmt(s.correctSeconds,1)} s`;
      readoutCompact.textContent=`L ${Math.abs(order?.force??0)*100}% ◇ · T ${Math.abs(s.appliedForce)*100}% ◆ · ${fmt(gap,2)} m · ${fmt(s.correctSeconds,1)} s`;
    }
    readout.setAttribute('aria-label',readoutFull.textContent.replaceAll('\n',' · '));
    if(s.beats.length>lastBeat){const b=s.beats.at(-1);frame.showFeedback(b.grade,{atMs});lastBeat=s.beats.length;}
    if(s.phase!==lastPhase){lastPhase=s.phase;view(ladder||boat?'cam.ladder_qte':'cam.ship_chase');host.actor?.pose?.(s.phase,{heavyTaskMul:needsEffects.heavyTaskMul ?? 1});}
    props?.update(s,{reducedMotion:frame.root.dataset.motion==='reduced'});drawMap(s);
    if(s.flags.length)status.textContent=s.flags.includes('grounding')?'Thân tàu chạm bờ; ca chưa hoàn tất.':s.flags.includes('hull_collision')?'Thân tàu chạm phao; ca chưa hoàn tất.':'Thao tác chưa đúng thứ tự; ca chưa hoàn tất.';
    else if(!snap.caughtUp||snap.queued)status.textContent='Đang đồng bộ thao tác…';
    else if(recorder.snapshot().incomplete)status.textContent='Nhật ký đầy; ca chưa hoàn tất.';
    else status.textContent=boat?'Đang ra tàu bằng xuồng…':ladder?'Theo nhịp sóng, leo khi vòng khép.':s.phase==='bridge'?'Nhận lệnh rồi xác nhận bộ đàm.':task.radar?'Sương mù · tầm nhìn 150 m · ra-đa':task.prediction?'Đường dự đoán 60 giây · giữ thân tàu trong luồng':'Giữ đúng luồng phao.';
    status.hidden=task.role==='tau_keo'&&s.flags.length===0&&snap.caughtUp&&snap.queued===0&&!recorder.snapshot().incomplete;
    if(finish)finish.disabled=!snap.caughtUp||snap.queued>0||atMs<task.minimumDurationS*1000||submitted||recorder.snapshot().incomplete||!result.valid||s.flags.length>0;
    if(s.finished&&!submitted&&snap.caughtUp&&snap.queued===0) {
      const body=recorder.body();
      if(body.ok){submitted=true;const returned=host.result?.({task,body:body.body,estimate:result});
        if(returned?.then)returned.then(r=>{if(!disposed&&r?.quality!==undefined)frame.setEstimate(r.quality,{authoritative:true});},()=>{if(!disposed)status.textContent='Chưa nhận được kết quả; giữ nguyên nhật ký.';});
        else if(returned?.quality!==undefined)frame.setEstimate(returned.quality,{authoritative:true});}
    }
  };
  const resize=size=>{if(!disposed)frame.resize(size);};
  update();
  return Object.freeze({update:Object.freeze(update),resize:Object.freeze(resize),dispose:Object.freeze(dispose),snapshot:Object.freeze(snapshot)});
});
