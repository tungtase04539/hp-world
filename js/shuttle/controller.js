import {createRun,MAX_INPUTS,MAX_SIM_MS} from '../shared/shuttle_sim.js';
import {shuttleFailure} from './errors.js';
import {createShuttleHud,mountPause} from '../ui3/act-hud-shuttle.js';
import {createShuttleStage2d} from '../ui3/shuttle-stage2d.js';
import {mountResult,node,button,copyText,shuttleIcon} from '../ui3/shuttle-ladder.js';
import {setUiText,uiFormat} from '../shared/ui_text.js';
import {createShuttleWorld} from '../act3d/shuttle.js';
import {shuttleClip} from '../act3d/shuttle_anim.js';
import {closeActivity} from '../ui3/activity-overlay.js';
import {closePhone} from '../phone/registry.js';
const typing=e=>!!e.target?.closest?.('input,textarea,select,[contenteditable],[role=textbox]');
export function eventStamp(e,now=()=>performance.now()) {const t=now();return Number.isFinite(e.timeStamp)&&Math.abs(e.timeStamp-t)<1000?e.timeStamp:t;}
export function createSimClock({now=()=>performance.now(),delay=0}={}) {
 const origin=now()+delay;let paused=0,pauseAt=null;
 return {at:(t=now())=>Math.floor(Math.max(0,(pauseAt??t)-origin-paused)),remaining:()=>Math.max(0,Math.ceil((origin+paused-(pauseAt??now()))/1000)),pause(at,minimum){if(pauseAt===null){const stamp=now();pauseAt=Number.isFinite(at)?Math.min(stamp,at):stamp;if(Number.isSafeInteger(minimum))pauseAt=Math.max(pauseAt,origin+paused+minimum);}},resume(){if(pauseAt!==null){paused+=now()-pauseAt;pauseAt=null;}},get paused(){return pauseAt!==null;}};
}
// Reusable boundary: tests inject clocks/targets; neither mouse nor touch grades in rAF.
export function bindShuttleInput({root,clock,now=()=>performance.now(),incoming,aim,setAim,press,hit,pause,active,canPause=active,receivers=()=>[],keyTarget=window,doc=document,schedule=setTimeout,cancel=clearTimeout}={}) {
 let high=false,pointer=null,pending=null,timer=null;const offs=[];
 const listen=(target,name,fn,options)=>{target.addEventListener(name,fn,options);offs.push(()=>target.removeEventListener(name,fn,options));};
 function commit(){if(timer!==null){cancel(timer);timer=null;}if(!pending)return;const p=pending;pending=null;root.classList.remove('is-swiping');if(active())press({t:p.t,aim:p.aim,flags:p.flags});}
 function key(e){if(typing(e)||e.repeat)return;
  if(e.key==='Escape'&&canPause()){e.preventDefault();e.stopImmediatePropagation();commit();pause();return;}
  if(!active())return;if(['KeyW','ArrowUp'].includes(e.code))high=true;
  if(['KeyA','ArrowLeft','KeyD','ArrowRight'].includes(e.code)){e.preventDefault();e.stopImmediatePropagation();const n=Math.max(1,receivers().length),d=['KeyA','ArrowLeft'].includes(e.code)?-1:1;setAim((aim()+d+n)%n);return;}
  if(e.code==='Space'||e.key===' '){e.preventDefault();e.stopImmediatePropagation();const f=incoming();hit(high?'high':f?.kind||'inside');press({t:clock.at(eventStamp(e,now)),aim:aim(),flags:high?1:0});}
 }
 function down(e){if(!active()||typing(e)||e.button!==0&&e.button!==2)return;
  const target=e.target?.closest?.('[data-aim]'),f=incoming(),t=clock.at(eventStamp(e,now)),near=!!f&&t>=f.due-400;
  if(target&&!near){e.preventDefault();setAim(Number(target.dataset.aim));return;}
  if(e.target?.closest?.('button')&&!target)return;
  const touch=e.pointerType==='touch'||e.pointerType==='pen';if(touch&&e.clientY<Math.min(300,innerHeight*.4)&&!target)return;
  e.preventDefault();e.stopPropagation();if(pending)commit();const flags=e.button===2||high?1:0;hit(flags?'high':f?.kind||'inside');if(target)setAim(Number(target.dataset.aim));
  if(!touch){press({t,aim:aim(),flags});return;}
  pointer=e.pointerId;root.setPointerCapture?.(pointer);pending={t,aim:aim(),flags,x:e.clientX,y:e.clientY,wall:eventStamp(e,now)};root.classList.add('is-swiping');timer=schedule(commit,90);
 }
 function move(e){const target=e.target?.closest?.('[data-aim]');if(!pending){if(e.pointerType==='mouse'&&target)setAim(Number(target.dataset.aim));return;}if(e.pointerId!==pointer)return;
  e.preventDefault();if(eventStamp(e,now)-pending.wall>90)return;const dx=e.clientX-pending.x,dy=e.clientY-pending.y;if(Math.hypot(dx,dy)<12)return;
  if(dy< -12&&Math.abs(dx)<-dy*.7)pending.flags=1;
  else{const candidates=receivers(),angle=Math.atan2(dy,dx);let best=-1,error=35*Math.PI/180;for(let i=0;i<candidates.length;i++){const p=candidates[i],a=Math.atan2(p.y-pending.y,p.x-pending.x),d=Math.abs(Math.atan2(Math.sin(a-angle),Math.cos(a-angle)));if(d<=error){best=i;error=d;}}if(best>=0){pending.aim=best;setAim(best);}}
 }
 listen(keyTarget,'keydown',key,true);listen(keyTarget,'keyup',e=>{if(['KeyW','ArrowUp'].includes(e.code))high=false;},true);
 listen(root,'pointerdown',down);listen(root,'pointermove',move);listen(root,'pointerup',e=>{if(e.pointerId===pointer)commit();});listen(root,'pointercancel',commit);listen(root,'contextmenu',e=>e.preventDefault());
 const autoPause=()=>{if(canPause()){commit();pause();}};listen(doc,'visibilitychange',()=>{if(doc.hidden)autoPause();});listen(keyTarget,'pagehide',autoPause);listen(keyTarget,'blur',()=>{high=false;autoPause();});
 return {pendingTime:()=>pending?.t??null,flush:commit,destroy(){if(timer!==null)cancel(timer);pending=null;for(const off of offs)off();}};
}
export function createShuttleController(ctx,{registry,command,getProgress,open,settings,saveSettings}={}) {
 let session=null,starting=false,generation=0,extensionSession=null;
 const now=()=>performance.now();
 let audio=null;
 function sound(kind='kick',kickType='inside') {const config=ctx.audio?.audioSettings?.();if(config&&(config.muted||config.master<=0||config.sfx<=0))return;try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audio||=new Audio();void audio.resume();const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime,pitches={inside:420,outside:480,thigh:340,heel:300,high:560};o.type=kind==='miss'?'triangle':'sine';o.frequency.setValueAtTime(kind==='perfect'?880:kind==='drum'?160:kind==='miss'?110:pitches[kickType]||420,t);o.frequency.exponentialRampToValueAtTime(kind==='perfect'?1320:kind==='drum'?60:kind==='miss'?55:180,t+.12);g.gain.setValueAtTime(.035*(config?.master??1)*(config?.sfx??1),t);g.gain.exponentialRampToValueAtTime(.0001,t+.14);o.connect(g).connect(audio.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(t);o.stop(t+.15);}catch{/* Optional synthesized audio. */}}
 function removeSession(s){s.gateObserver?.disconnect();s.input?.destroy();s.pauseView?.destroy();s.resultView?.destroy();s.stage?.destroy();s.world?.destroy();s.hud?.destroy();s.unregister?.();if(s.raf)cancelAnimationFrame(s.raf);s.root.remove();document.body.classList.remove('shuttle-playing');if(session===s)session=null;}
 async function leave(level){if(extensionSession)return extensionSession.pause?.();const s=session;if(!s)return;generation++;if(!s.result)void command({action:'abandon',runId:s.start.runId,requestId:crypto.randomUUID()});removeSession(s);open(typeof level==='string'&&/^(10|[1-9])$/.test(level)?Number(level):undefined);}
 function pause(at){if(extensionSession)return extensionSession.pause?.();const s=session;if(!s||!['play','countdown'].includes(s.phase))return;s.clock.pause(at,s.phase==='play'?Math.max(s.run.result().simMs,s.inputs.at(-1)?.[0]||0):undefined);s.phaseBeforePause=s.phase;s.phase='pause';ctx.releaseKeys?.();s.pauseView=mountPause(s.root,{settings:{...settings},lang:s.lang,onResume:resume,onRestart:()=>restart(s.start.level),onLeave:leave,onSettings:change=>{Object.assign(settings,change);saveSettings();if('reducedMotion' in change){s.hud.setReduced(change.reducedMotion);}},onCalibrate:()=>calibrate(s)});}
 function resume(){if(extensionSession)return extensionSession.resume?.();const s=session;if(!s||s.phase!=='pause')return;s.pauseView?.destroy();s.pauseView=null;s.clock.resume();s.lastFrame=now();s.phase=s.phaseBeforePause;ctx.releaseKeys?.();}
 async function restart(level){const s=session;if(s){void command({action:'abandon',runId:s.start.runId,requestId:crypto.randomUUID()});removeSession(s);}return start(level);}
 function calibrate(s){s.pauseView?.destroy();s.pauseView=null;const root=node('section',undefined,'shuttle-kit shuttle-pause'),count=node('strong',copyText('calibrationCount',{n:1},s.lang)),help=node('p',copyText('calibrationHelp',undefined,s.lang)),tap=button(copyText('kick',undefined,s.lang),sample,'primary');root.append(count,help,tap,button(copyText('back',undefined,s.lang),done));s.root.append(root);const errors=[];let target=now()+750,beat=0,raf=0,dead=false;
  function sample(e){if(beat<1||dead)return;e?.preventDefault?.();errors.push(eventStamp(e||{},now)-target);if(errors.length>=8){settings.offsetMs=Math.max(-80,Math.min(80,Math.round(errors.reduce((a,b)=>a+b,0)/8)));saveSettings();done();}else{target=now()+750;beat=0;setUiText(count,uiFormat(copyText('calibrationCount',{n:errors.length+1},s.lang),{}));}}
  function key(e){if((e.code==='Space'||e.key===' ')&&!e.repeat){e.preventDefault();e.stopImmediatePropagation();sample(e);}if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();done();}}
  function frame(){if(dead)return;if(now()>=target&&beat===0){sound('drum');beat=1;}if(now()>target+650){target=now()+750;beat=0;}raf=requestAnimationFrame(frame);}
  function done(){if(dead)return;dead=true;cancelAnimationFrame(raf);window.removeEventListener('keydown',key,true);root.remove();if(session===s){s.phase=s.phaseBeforePause;s.clock.resume();s.lastFrame=now();pause();}}
  tap.onclick=null;tap.onpointerdown=sample;tap.onkeydown=e=>{if(e.key==='Enter')sample(e);};window.addEventListener('keydown',key,true);s.pauseView={destroy(){if(!dead){dead=true;cancelAnimationFrame(raf);window.removeEventListener('keydown',key,true);root.remove();}}};raf=requestAnimationFrame(frame);
 }
 async function finish(s){if(s.phase==='finish'||s.result||session!==s)return;s.phase='finish';s.clock.pause();s.input?.destroy();s.world?.destroy();s.world=null;s.stage?.destroy();s.stage=null;s.hud?.destroy();s.hud=null;const waiting=node('section',undefined,'shuttle-kit shuttle-pause');waiting.append(node('h2',copyText('complete',undefined,s.lang)));s.root.append(waiting);
  const body=s.finishBody||={action:'finish',runId:s.start.runId,inputs:s.inputs,requestId:crypto.randomUUID()};const r=await command(body);if(session!==s)return;waiting.remove();
  if(!r.ok){const failure=shuttleFailure(r,s.lang),error=node('section',undefined,'shuttle-kit shuttle-pause');error.append(node('p',failure.text));if(failure.retryable)error.append(button(copyText('tryAgain',undefined,s.lang),()=>{error.remove();s.phase='play';void finish(s);},'primary'));error.append(button(copyText('back',undefined,s.lang),leave));s.root.append(error);return;}
  s.result=r;s.phase='result';if(r.passed||r.newRecord)ctx.player.playClip?.(shuttleClip('celebrate',ctx.tier));s.root.classList.add('has-result');s.resultView=mountResult(s.root,r,{registry,lang:s.lang,reducedMotion:settings.reducedMotion,next:()=>Number(s.start.level)===8&&!registry.playMode('net')?leave():restart(Number(s.start.level)+1),retry:()=>restart(s.start.level),back:leave,how:()=>leave(s.start.level)});
  const p=await getProgress();if(session!==s)return;registry.events.dispatchEvent(new CustomEvent('run:end',{detail:r}));registry.events.dispatchEvent(new CustomEvent('progress',{detail:p}));
  for(const stage of r.unlockedStages||[])registry.toast({icon:shuttleIcon('star',36),title:copyText('stageUnlock',{n:stage},s.lang),sub:copyText('stage'+stage,undefined,s.lang)});
  for(const key of r.newAchievements||[])registry.toast({icon:shuttleIcon('star',36),title:copyText('achievementUnlock',undefined,s.lang),sub:copyText(key,undefined,s.lang)});
 }
 async function start(level){if(starting)return false;starting=true;const ticket=++generation;
  try{
   const mode=Number(level)>=9?'net':level==='daily'?'daily':null,extension=mode&&registry.playMode(mode);if(extension)return extension.start(level,{...settings},ctx.shuttle);if(mode)return false;
   if(ctx.pState.mounted||Math.hypot(ctx.pState.pos.x+9,ctx.pState.pos.z-102)>8){registry.toast({icon:shuttleIcon(),title:copyText('error'),sub:copyText(ctx.pState.mounted?'onFoot':'comeCloser')});return false;}
   const progress=await getProgress();if(ticket!==generation)return false;if(progress.ok===false){registry.toast({icon:shuttleIcon(),title:copyText('error'),sub:shuttleFailure(progress).text});return false;}
   const r=await command({action:'start',level,assist:settings.assist,offsetMs:settings.offsetMs,requestId:crypto.randomUUID()});if(ticket!==generation)return false;if(!r.ok){registry.toast({icon:shuttleIcon(),title:copyText('error'),sub:shuttleFailure(r).text});return false;}
   if(session)removeSession(session);closeActivity();closePhone();ctx.releaseKeys?.();
   const root=node('div',undefined,'shuttle-session shuttle-kit');root.tabIndex=-1;document.body.append(root);document.body.classList.add('shuttle-playing');const tier=ctx.tier??0,clock=createSimClock({now,delay:3000}),run=createRun(r.level,{seed:r.seed,windowPct:r.windowPct,assist:r.assist,offsetMs:r.offsetMs,unlockedKinds:progress.unlockedKinds});
   const s={root,start:r,clock,run,phase:'countdown',inputs:[],aim:0,lang:document.documentElement.lang==='en'?'en':'vi',lastFrame:now(),lastMisses:0,lastBeat:-1,online:!!ctx.net?.online,connection:ctx.net?.conn};session=s;
   // Match the Activities account gate: quit without reopening a modal behind it.
   if(window.MutationObserver){s.gateObserver=new window.MutationObserver(()=>{if(session===s&&(document.getElementById('mpOver')||document.getElementById('mpGone'))){generation++;removeSession(s);}});s.gateObserver.observe(document.body,{childList:true});}
   s.unregister=ctx.ui?.registerModal?.({isOpen:()=>session===s,blocking:true,close:pause});
   s.hud=createShuttleHud(root,{level:r.level,pause,reducedMotion:settings.reducedMotion,lang:s.lang,tier});if(tier===0)s.stage=createShuttleStage2d(root,{level:r.level,select:i=>{s.aim=i;},skin:registry.skin(0),lang:s.lang});else s.world=createShuttleWorld(ctx,{tier,level:r.level,registry,host:root,lang:s.lang,now});
   s.input=bindShuttleInput({root,clock,now,incoming:run.next,aim:()=>s.aim,setAim:i=>{s.aim=i;},active:()=>session===s&&s.phase==='play',canPause:()=>session===s&&['countdown','play'].includes(s.phase),pause,hit:kind=>s.world?.kick(kind),receivers:()=>s.world?.projection.receivers||s.stage?.dots.map(n=>{const b=n.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};})||[],press:input=>{
    if(s.inputs.length>=MAX_INPUTS){void finish(s);return;}
    // Delayed events can arrive behind the accepted sim clock. Record exactly
    // what the engine accepted, and never serialize a rejected press.
    const accepted={...input,t:Math.min(MAX_SIM_MS,Math.max(input.t,run.result().simMs,s.inputs.at(-1)?.[0]||0))};let v;
    try{v=run.press(accepted);}catch(e){if(['bad_inputs','non_monotonic'].includes(e.message))return;throw e;}
    s.inputs.push([accepted.t,accepted.aim,accepted.flags]);if(!v.ignored){s.hud.grade(v,accepted.t);s.world?.grade(v,accepted.t);s.lastMisses=run.result().misses;sound(v.grade==='miss'?'miss':v.grade==='perfect'?'perfect':'kick',v.kind);}if(run.result().ended)void finish(s);
   }});
   const countdown=node('div',undefined,'shuttle-kit shuttle-countdown');root.append(countdown);s.countdown=countdown;root.focus();
   function frame(){if(session!==s)return;if(s.online&&(!ctx.net?.online||s.connection==='live'&&ctx.net.conn!=='live')){generation++;removeSession(s);return;}const stamp=now();if(stamp-s.lastFrame>250&&['countdown','play'].includes(s.phase))pause(s.lastFrame);s.lastFrame=stamp;
    const t=clock.at(),remaining=clock.remaining();if(s.phase==='countdown'){setUiText(countdown,uiFormat(copyText('countdown',{n:remaining||1},s.lang),{}));if(remaining===0){s.phase='play';countdown.remove();}}
    if(s.phase==='play'){const pending=s.input.pendingTime(),through=pending===null?Math.max(0,t-100):Math.min(Math.max(0,t-100),pending);run.tick(Math.max(run.result().simMs,through));const result=run.result(),f=run.next();if(result.misses>s.lastMisses){s.lastMisses=result.misses;s.hud.grade({grade:'miss',early:false,errMs:(f?.win.ok||240)+1},t);s.world?.grade({grade:'miss'},t);sound('miss');}if(result.ended){void finish(s);s.raf=requestAnimationFrame(frame);return;}if(Number(level)===8){const beat=f?(t>=f.at+f.T/2?f.at+f.T/2:f.at):s.lastBeat;if(beat!==s.lastBeat){s.lastBeat=beat;sound('drum');}}}
    if(['play','countdown','pause'].includes(s.phase)){const f=run.next(),result=run.result(),projection=s.world?.update(f,result,t,s.aim,settings.reducedMotion);s.stage?.update(result,f,t,s.aim,settings);s.hud?.update(result,f,t,projection);}
    s.raf=requestAnimationFrame(frame);
   }
   s.raf=requestAnimationFrame(frame);registry.events.dispatchEvent(new CustomEvent('run:start',{detail:{...r,tier}}));return true;
  }finally{starting=false;}
 }
 return {start,pause,resume,leave,get context(){return ctx;},bindExtensionSession:s=>{extensionSession=s;},get active(){return !!extensionSession&&extensionSession.phase!=='result'||!!session&&session.phase!=='result';},get session(){return extensionSession||session;},destroy(){generation++;extensionSession?.destroy?.();if(session)removeSession(session);void audio?.close?.();}};
}
