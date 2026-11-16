import {createNetRun,NET_CELLS,swipeAim} from '../shared/shuttle_net.js';
import {createDailyRun,DAILY_TEMPLATES,dailyFor,vnDay} from '../shared/shuttle_daily.js';
import {createRun,MAX_INPUTS} from '../shared/shuttle_sim.js';
import {SHUTTLE_COURT} from '../shared/shuttle_court.js';
import {EVENT,ACTION_RESULT} from '../shared/protocol.js';
import {packKick,unpackEvent,DUO_INVITE,DUO_KIND} from '../shared/shuttle_duo.js';
import {createNetWorld} from '../act3d/shuttle_net.js';
import {createDuoWorld,createDuoSpectator} from '../act3d/shuttle_duo.js';
import {createShuttleWorld} from '../act3d/shuttle.js';
import {createNet2d} from '../ui3/shuttle-net2d.js';
import {createShuttleStage2d} from '../ui3/shuttle-stage2d.js';
import {bNode,bButton,bText,playerText,installModesStyle,mountDaily,mountDuo} from '../ui3/shuttle-modes.js';
import {setUiText,uiPlain,uiFormat} from '../shared/ui_text.js';
import {createSimClock,eventStamp} from './controller.js';
import {setDestination} from '../map2/index.js';
import {closeActivity} from '../ui3/activity-overlay.js';
import {closePhone} from '../phone/registry.js';
import {on,addInteraction} from '../gamehooks.js';

const names=['inside','outside','thigh','heel','high','smash'];
const kindNumber=kind=>DUO_KIND[kind]??0;
export function install(api){
 const ctx=api.controller.context,registry=api.registry,lang=()=>document.documentElement.lang==='en'?'en':'vi',ct=(k,v)=>bText(k,v,lang());
 installModesStyle();registry.registerSimMode('net',createNetRun);registry.registerSimMode('daily',createDailyRun);
 let active=null,starting=false,dailyState=null,dailyDay=null,nextDaily=0,notice=null,dead=false;
 const spectator=createDuoSpectator(ctx);
 const duo={mode:'rally',session:null,rtt:undefined,send:async(kind,target=0,arg=0)=>{const at=performance.now(),code=await ctx.net?.social?.shuttle?.(kind,target,arg);duo.rtt=performance.now()-at;return {ok:code===ACTION_RESULT.OK,code};}};
 // The legacy map paints string labels on canvas; keep its built-in label.
 const route=()=>{setDestination({...SHUTTLE_COURT,id:'shuttle-net',kind:'activity',guide:true});closeActivity();closePhone();};
 const toast=(key,sub)=>registry.toast({title:ct(key),sub:sub?ct(sub):undefined});
 const where={...SHUTTLE_COURT,r:8,label:ct('court')};
 registry.registerPlayMode('net',{where,start});registry.registerPlayMode('daily',{where,start});
 registry.registerTab({id:'daily',order:3,vi:bText('today',null,'vi'),en:bText('today',null,'en'),mount:host=>mountDaily(host,{api,lang:lang(),start,route})});
 registry.registerTab({id:'duo',order:4,vi:bText('duo',null,'vi'),en:bText('duo',null,'en'),mount:host=>mountDuo(host,{ctx,duo,lang:lang(),route})});
 const offInteraction=addInteraction(pos=>!api.active&&Math.hypot(pos.x-SHUTTLE_COURT.x,pos.z-SHUTTLE_COURT.z)<3.5?[{kind:'shuttle-net',d:Math.hypot(pos.x-SHUTTLE_COURT.x,pos.z-SHUTTLE_COURT.z),experienceSource:'shuttle-net',experienceKind:'shuttle',label:'<b>E</b> — '+uiPlain(ct('court')),run:()=>api.open('shuttle-opera',{level:9})}]:[]);
 function decorate(){
  const tabs=registry.tabs(),index=tabs.findIndex(t=>t.id==='daily');for(const nav of document.querySelectorAll('.shuttle-tabs'))nav.children[index]?.classList.toggle('shuttle-daily-dot',dailyState?.attemptsLeft===3);
  for(const detail of document.querySelectorAll('.shuttle-detail[data-level="9"],.shuttle-detail[data-level="10"]')){
   const far=Math.hypot(ctx.pState.pos.x-SHUTTLE_COURT.x,ctx.pState.pos.z-SHUTTLE_COURT.z)>8;
   if(far&&!detail.querySelector('[data-shuttle-route]')){const button=bButton(ct('route'),route,'shuttle-button');button.dataset.shuttleRoute='true';detail.append(button);}
   if(!far)detail.querySelector('[data-shuttle-route]')?.remove();
  }
 }
 const observer=new MutationObserver(decorate);observer.observe(document.body,{childList:true,subtree:true});
 async function refreshDaily(){if(!ctx.net?.online)return;try{const s=await api.command({action:'daily_state'});if(!s.ok||dead)return;dailyState=s;if(dailyDay!==s.day){dailyDay=s.day;let old;try{old=localStorage.getItem('hp3d.shuttle.daily.notice');localStorage.setItem('hp3d.shuttle.daily.notice',s.day);}catch{}if(old!==s.day)toast(old?'newDay':'dailyToast');}decorate();}catch{/* Retry on the next poll. */}}
 const offFrame=on('frame',()=>{if(performance.now()>nextDaily){nextDaily=performance.now()+30000;void refreshDaily();}});
 void refreshDaily();
 async function start(level,settings=api.settings){
  if(starting||duo.session)return false;starting=true;
  try{
   if(level==='daily')await refreshDaily();
   const daily=level==='daily',template=daily?(dailyState||dailyFor(vnDay(Date.now()))).template:null,net=!daily||template===11,p=net?SHUTTLE_COURT:{x:-9,z:102};
   if(ctx.pState.mounted){toast('onFoot');return false;}if(Math.hypot(ctx.pState.pos.x-p.x,ctx.pState.pos.z-p.z)>8){toast('comeCloser');if(net)route();return false;}
   if(daily&&settings.assist){toast('assistRefused');return false;}
   const r=await api.command({action:'start',level,assist:daily?false:settings.assist,offsetMs:settings.offsetMs,requestId:crypto.randomUUID()});
   if(!r.ok){toast(r.error==='daily_no_attempts'?'noAttempts':r.error==='not_available'||!ctx.net?.online?'onlineOnly':'unavailable');return false;}
   if(active)active.destroy();if(api.controller.session)await api.controller.leave();
   const run=createRun(r.level,{seed:r.seed,assist:r.assist,offsetMs:r.offsetMs,windowPct:r.windowPct}),s=makeSession({level,start:r,run,net,daily,template,settings});
   s.clock=createSimClock({delay:3000});s.phase='countdown';s.inputs=[];s.frame();void refreshDaily();registry.events.dispatchEvent(new CustomEvent('run:start',{detail:{...r,tier:ctx.tier}}));return true;
  }finally{starting=false;}
 }
 function modal(s,title,actions){s.modal?.remove();const shade=bNode('div',undefined,'shuttle-net-modal'),panel=bNode('section');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.append(bNode('h2',title));for(const [key,fn]of actions)panel.append(bButton(ct(key),fn));shade.append(panel);s.root.append(shade);s.modal=shade;panel.querySelector('button')?.focus();return panel;}
 function makeSession({level=9,start,run,net=true,daily=false,template=null,settings=api.settings,online=false,match,other}={}){
  spectator.clear();closeActivity();closePhone();ctx.releaseKeys?.();const root=bNode('div',undefined,'shuttle-net-session');root.tabIndex=-1;document.body.append(root);document.body.classList.add('shuttle-playing');
  const s={root,level,start,run,net,daily,template,settings:{...settings},online,match,other,phase:'play',aim:1,high:false,lastFrame:performance.now(),flight:null,flightAt:0,lastSeq:-1,score:[0,0],rally:0,serve:0,aNet:null,gradeUntil:0,bubbleUntil:0,raf:0,dead:false,modal:null};active=s;if(online)duo.session=s;api.controller.bindExtensionSession(s);
  const top=bNode('div',undefined,'shuttle-net-top'),info=bNode('div',undefined,'shuttle-net-meta'),title=bNode('strong',ct(daily?'today':online?duo.mode==='net'?'duoNet':'duoRally':Number(level)===10?'tung':'court')),progress=bNode('small'),score=bNode('div',undefined,'shuttle-net-score'),scoreText=bNode('strong'),serve=bNode('small');score.append(scoreText,serve);info.append(title,progress);const menu=bButton(ct(online?'leave':'pause'),()=>s.pause());top.append(info,score,menu);root.append(top);
  const zone=bNode('div',undefined,'shuttle-net-kickzone'),timing=bNode('div',undefined,'shuttle-net-timing'),grade=bNode('div',undefined,'shuttle-net-grade'),bubble=bNode('div',undefined,'shuttle-net-bubble'),warning=bNode('div',ct('far'),'shuttle-net-warning'),hint=bNode('div',ct(ctx.input?.isTouch?'kickHint':'pcHint'),'shuttle-net-hint'),aimName=bNode('div',ct('cells.1'),'shuttle-net-aim-name');root.append(zone,timing,grade,bubble,warning,hint,aimName);
  const targets=bNode('div',undefined,'shuttle-net-targets');for(let i=0;i<6;i++){const b=bButton(ct('cells.'+i),()=>selectAim(i));b.dataset.aim=i;targets.append(b);}root.append(targets);if(!net)targets.hidden=true;
  const fan=bNode('div',undefined,'shuttle-net-thumb-fan');for(let i=0;i<3;i++)fan.append(bNode('i'));root.append(fan);if(!ctx.input?.isTouch)fan.hidden=true;
  const lift=bButton(ct('lift'),()=>{s.high=!s.high;lift.classList.toggle('selected',s.high);},'shuttle-net-lift');root.append(lift);
  const tier=ctx.tier??0,modeLevel=daily?DAILY_TEMPLATES[template].level:level;
  if(tier===0)s.stage=net?createNet2d(root,{lang:lang()}):createShuttleStage2d(root,{level:modeLevel,select:selectAim,skin:registry.skin(0),lang:lang()});
  else s.world=online?createDuoWorld(ctx,{mode:duo.mode,tier,registry,host:root,lang:lang()}):net?createNetWorld(ctx,{level:modeLevel,tier,skin:registry.skin(tier)}):createShuttleWorld(ctx,{level:modeLevel,tier,registry,host:root,lang:lang()});
  const quick=bNode('div',undefined,'shuttle-net-quick shuttle-quick');if(online){for(let i=0;i<6;i++)quick.append(bButton(ct('quick.'+i),()=>duo.send('QUICK',s.match,i+1)));root.append(quick);lift.hidden=duo.mode==='rally';}
  const offs=[],listen=(target,event,fn,options)=>{target.addEventListener(event,fn,options);offs.push(()=>target.removeEventListener(event,fn,options));};let pending=null,pendingTimer=null;
  function selectAim(aim){s.aim=Math.max(0,Math.min(net?5:2,aim));setUiText(aimName,uiFormat(ct('cells.'+s.aim),{}));for(let i=0;i<targets.children.length;i++)targets.children[i].classList.toggle('selected',i===s.aim);}
  function showGrade(v){if(v.ignored)return;setUiText(grade,uiFormat(ct(v.grade),{}));s.gradeUntil=performance.now()+850;s.world?.kick(v.kind||'inside');}
  function current(){return online?s.flight:run.next();}
  async function press(at){if(s.dead||s.phase!=='play'||s.modal)return;const f=current();if(!f)return;
   if(online){if(f.to!==ctx.net.social.myNetId()||s.sentSeq===f.seq)return;const dtLocal=Math.max(0,Math.min(65535,Math.round(at-s.flightAt))),error=Math.abs(dtLocal-f.Tdisplay),windows=f.windows,grade=error<=windows.perfect?3:error<=windows.good?2:error<=windows.ok?1:0,kind=s.high?'high':f.raised?'smash':'inside';s.sentSeq=f.seq;const word=packKick({seq:f.seq,kind:kindNumber(kind),grade,aim:s.aim,dtLocal});showGrade({grade:['miss','ok','good','perfect'][grade],kind});await duo.send('KICK',word.target,word.arg);s.high=false;
   }else{const t=s.clock.at(at),row=[t,s.aim,s.high?1:0];if(s.inputs.length>=MAX_INPUTS){void finish(s);return;}s.inputs.push(row);const v=run.press({t,aim:s.aim,flags:row[2]});showGrade(v);s.world?.grade?.(v,t);s.high=false;if(run.result().ended)void finish(s);}
  }
  function commit(){clearTimeout(pendingTimer);pendingTimer=null;if(!pending)return;const p=pending;pending=null;root.classList.remove('is-swiping');void press(p.at);}
  listen(root,'pointerdown',e=>{const receiver=e.target.closest?.('.shuttle-world-name,.shuttle-receiver');if(!receiver||net)return;e.preventDefault();e.stopImmediatePropagation();const at=eventStamp(e),f=current(),t=online?at-s.flightAt:s.clock.at(at);selectAim(Number(receiver.dataset.aim));if(f&&f.due-t<=400)void press(at);},true);
  listen(zone,'pointerdown',e=>{if(e.button!==0||s.phase!=='play'||s.modal)return;e.preventDefault();zone.setPointerCapture(e.pointerId);pending={x:e.clientX,y:e.clientY,id:e.pointerId,at:eventStamp(e)};pendingTimer=setTimeout(commit,90);root.classList.add('is-swiping');s.world?.setAiming?.(true);});
  listen(zone,'pointermove',e=>{if(pending&&pending.id===e.pointerId){e.preventDefault();selectAim(net?swipeAim(e.clientX-pending.x,e.clientY-pending.y):e.clientX<pending.x-18?0:e.clientX>pending.x+18?2:1);}else if(e.pointerType==='mouse'){s.world?.setAiming?.(true);const points=s.world?.projection.receivers||[];let nearest=-1,best=Infinity;for(let i=0;i<points.length;i++){const d=Math.hypot(points[i].x-e.clientX,points[i].y-e.clientY);if(d<best){nearest=i;best=d;}}if(nearest>=0)selectAim(nearest);}});
  listen(zone,'pointerup',commit);listen(zone,'pointercancel',()=>{clearTimeout(pendingTimer);pending=null;});listen(zone,'pointerleave',()=>{if(!pending)s.world?.setAiming?.(false);});
  listen(window,'keydown',e=>{if(e.target?.closest?.('input,textarea,select,[contenteditable]')||s.dead)return;const keys=['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyW','Escape'];if(!keys.includes(e.code))return;e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;if(e.code==='Escape'){s.pause();return;}if(e.code==='Space'){void press(eventStamp(e));return;}if(e.code==='KeyW'){s.high=true;return;}if(e.code==='ArrowLeft')selectAim(s.aim%3===0?s.aim:s.aim-1);if(e.code==='ArrowRight')selectAim(s.aim%3===2?s.aim:s.aim+1);if(e.code==='ArrowUp')selectAim(s.aim%3+3);if(e.code==='ArrowDown')selectAim(s.aim%3);},true);
  function resume(){s.modal?.remove();s.modal=null;if(!online&&s.phase==='pause'){s.clock.resume();s.phase=s.previousPhase;s.lastFrame=performance.now();}ctx.releaseKeys?.();}
  s.resume=resume;
  s.pause=()=>{if(s.dead||s.phase==='result')return;if(online){modal(s,ct('leaveConfirm'),[['back',resume],['leave',async()=>{await duo.send('ANSWER',s.match,2);}]]);return;}if(s.phase==='pause')return;s.previousPhase=s.phase;s.phase='pause';s.clock.pause();ctx.releaseKeys?.();modal(s,ct('pause'),[['resume',resume],['retry',()=>{void abandon(s);void start(level,settings);}],['leave',()=>{void abandon(s);api.open();}]]);};
  for(const name of ['blur','pagehide'])listen(window,name,()=>{if(!online)s.pause();});listen(document,'visibilitychange',()=>{if(document.hidden&&!online)s.pause();});
  s.unregister=ctx.ui?.registerModal?.({isOpen:()=>!s.dead,blocking:true,close:s.pause});
  s.destroy=()=>{if(s.dead)return;s.dead=true;cancelAnimationFrame(s.raf);clearTimeout(pendingTimer);for(const off of offs)off();s.unregister?.();s.world?.destroy();s.stage?.destroy();s.root.remove();document.body.classList.remove('shuttle-playing');if(active===s){active=null;api.controller.bindExtensionSession(null);}if(duo.session===s)duo.session=null;ctx.releaseKeys?.();};
  s.receiveFlight=f=>{s.flightAt=performance.now();s.sentSeq=null;const receiving=f.to===ctx.net.social.myNetId(),factor=f.kind===5&&f.grade===3?.7:1,cell=NET_CELLS[Math.min(5,f.aim)];s.flight={...f,receiving,at:0,due:f.Tdisplay,T:f.Tdisplay,raised:f.kind===4,far:false,kind:names[f.kind],windows:{ok:Math.round((net?230:240)*(1+f.windowPct)*factor),good:Math.round(140*factor),perfect:Math.round(80*factor)},landing:{xMm:receiving&&f.from!==f.to?-cell[0]:cell[0],zMm:cell[1],yMm:0},wind:{xMm:0,zMm:0},pigeonBlocks:[],calledReceiver:0};};
  s.receivePoint=p=>{s.aNet??=p.serve;s.world?.setSide?.(ctx.net.social.myNetId()===s.aNet?0:1);s.score=p.score;s.rally=p.rally;s.serve=p.serve;if(p.badge){setUiText(bubble,uiFormat(ct('badge',{n:p.badge}),{}));s.bubbleUntil=performance.now()+2200;}};
  s.quick=line=>{setUiText(bubble,uiFormat(ct('quick.'+(line-1)),{}));s.bubbleUntil=performance.now()+2200;};
  s.wait=(other,seconds)=>{setUiText(bubble,uiFormat(ct('reconnect',{name:playerText(ctx.net.social.nameOf(other),lang()),n:seconds}),{}));s.bubbleUntil=performance.now()+1500;};
  s.result=()=>run?.result();
  s.frame=()=>{if(s.dead)return;const now=performance.now();if(!online&&now-s.lastFrame>250&&['play','countdown'].includes(s.phase))s.pause();s.lastFrame=now;
   let t=online?Math.round(now-s.flightAt):s.clock.at(),f=current(),result=online?{score:s.score,rally:s.rally,points:s.rally,touches:s.rally,lives:null}:run.result();
   if(!online&&s.phase==='countdown'){const n=s.clock.remaining();setUiText(grade,uiFormat(ct('countdown',{n:n||1}),{}));s.gradeUntil=now+100;if(!n)s.phase='play';}
   if(!online&&s.phase==='play'){const through=pending?Math.min(t-100,s.clock.at(pending.at)):t-100;run.tick(Math.max(result.simMs,through,0));result=run.result();f=current();if(result.ended){void finish(s);return;}}
   if(s.phase!=='result'){const projection=s.world?.update(f,result,t,s.aim,s.settings.reducedMotion);s.stage?.update(result,f,t,s.aim,s.settings);
    if(net){const my=online&&ctx.net.social.myNetId()!==s.aNet?1:0;setUiText(scoreText,uiFormat(ct('score',{a:result.score[my]??0,b:result.score[1-my]??0,name:online?playerText(ctx.net.social.nameOf(other),lang()):ct('my')}),{}));setUiText(serve,uiFormat(ct('serveName',{name:online?s.serve===ctx.net.social.myNetId()?ct('you'):playerText(ctx.net.social.nameOf(other),lang()):result.serve===0?ct('you'):ct('my')}),{}));}
    else{setUiText(scoreText,uiFormat(ct('rally',{n:online?s.rally:result.streak}),{}));setUiText(serve,uiFormat(ct('dailyProgress',{n:result.touches,p:result.perfect||0}),{}));}
    if(daily)setUiText(progress,uiFormat(ct('dailyRules.'+template),{}));else setUiText(progress,uiFormat(ct(online?'playedReward':'kickHint'),{}));
    warning.hidden=!f?.far;if(projection?.landing){warning.style.left=Math.max(28,Math.min(innerWidth-28,projection.landing.x))+'px';warning.style.top=Math.max(210,Math.min(innerHeight-240,projection.landing.y))+'px';const ring=f?.raised?projection.head:projection.landing;timing.style.left=ring.x+'px';timing.style.top=ring.y+'px';}
    timing.hidden=!f||tier===0||f.receiving===false;timing.classList.toggle('smash',!!f?.raised);timing.classList.toggle('far',!!f?.far);if(f)timing.style.setProperty('--ring-scale',Math.max(.65,1+2*(1-Math.min(1,(t-f.at)/f.T))));
    if(f?.raised&&Number(modeLevel)===10&&f.seq!==s.lastSeq){s.lastSeq=f.seq;setUiText(bubble,uiFormat(ct('smashCall'),{}));s.bubbleUntil=now+1600;}else if(f&&!f.raised&&Number(modeLevel)===10&&f.seq!==s.lastSeq){s.lastSeq=f.seq;setUiText(bubble,uiFormat(ct('liftCall'),{}));s.bubbleUntil=now+1200;}
   }
   grade.hidden=now>s.gradeUntil;bubble.hidden=now>s.bubbleUntil;s.raf=requestAnimationFrame(s.frame);
  };
  selectAim(1);root.focus({preventScroll:true});return s;
 }
 async function abandon(s){if(!s.online&&!s.receipt)void api.command({action:'abandon',runId:s.start.runId,requestId:crypto.randomUUID()});s.destroy();}
 async function finish(s){if(s.dead||s.phase==='finish'||s.phase==='result')return;s.phase='finish';s.clock.pause();s.world?.destroy();s.world=null;s.stage?.destroy();s.stage=null;
  const body=s.finishBody||={action:'finish',runId:s.start.runId,inputs:s.inputs,requestId:crypto.randomUUID()},r=await api.command(body);if(s.dead)return;
  if(!r.ok){modal(s,ct('unavailable'),[['retry',()=>{s.phase='play';void finish(s);}],['back',()=>{void abandon(s);api.open();}]]);return;}
  s.receipt=r;s.phase='result';const panel=modal(s,ct(s.daily?r.passed?'dailyWin':'lose':r.passed?'win':'lose'),[['retry',()=>{s.destroy();void start(s.level,s.settings);}],['back',()=>{s.destroy();api.open();}]]);
  panel.append(bNode('p',ct('stars',{n:r.stars||0})));if(!r.passed&&r.analysis){panel.append(bNode('p',ct(r.analysis.dominant)),bNode('p',ct(Number(s.level)===10?'liftTip':'timingTip')));}for(const chip of r.chips||[])if(chip.kind==='money')panel.append(bNode('p',ct('reward',{n:chip.amount})));if(r.money)panel.append(bNode('p',ct('reward',{n:r.money})));
  registry.events.dispatchEvent(new CustomEvent('run:end',{detail:r}));await api.getProgress();void refreshDaily();
 }
 function startDuo(inv){if(active)active.destroy();duo.mode=inv.mode?'net':'rally';const s=makeSession({online:true,net:!!inv.mode,match:inv.handle,other:inv.other});s.frame();}
 function inviteNotice(inv){notice?.remove();const root=bNode('div',undefined,'shuttle-net-session'),s={root,modal:null},name=playerText(ctx.net.social.nameOf(inv.other),lang());document.body.append(root);notice=root;modal(s,ct('invitePrompt',{name,mode:ct(inv.mode?'duoNet':'duoRally')}),[['accept',async()=>{await duo.send('ANSWER',inv.handle,1);root.remove();}],['decline',()=>{void duo.send('ANSWER',inv.handle,0);root.remove();}]]);setTimeout(()=>root.remove(),Math.min(60000,inv.seconds*1000));}
 const receive=event=>{try{
  const type=event.type===EVENT.SHUTTLE_FLIGHT?'flight':event.type===EVENT.SHUTTLE_POINT?'point':event.type===EVENT.SHUTTLE_END?'end':event.type===EVENT.SHUTTLE_INVITE?'invite':'quick',m=unpackEvent(type,event.args);
  if(type==='invite'){if(m.kind===DUO_INVITE.INVITE)inviteNotice(m);else if(m.kind===DUO_INVITE.ACCEPTED){notice?.remove();startDuo(m);}else if(m.kind===DUO_INVITE.WAITING_RECONNECT)duo.session?.wait(m.other,m.seconds);else if(m.kind===DUO_INVITE.DECLINED)toast('declined');else if(m.kind===DUO_INVITE.EXPIRED){notice?.remove();toast('expired');}return;}
  const s=duo.session;if(!s||s.match!==m.match){if(type==='flight'&&!api.active)spectator.receive(m);return;}if(type==='flight')s.receiveFlight(m);if(type==='point')s.receivePoint(m);if(type==='quick')s.quick(m.line);if(type==='end'){s.phase='result';s.flight=null;s.world?.destroy();s.world=null;const panel=modal(s,ct('complete'),[['back',()=>{s.destroy();api.open();}]]);panel.append(bNode('p',ct('reward',{n:m.money})));}
 }catch{/* Invalid additive messages are ignored, never a text path. */}};
 const offNet=ctx.net?.social?.on?.('shuttle',receive);
 const destroy=api.destroy;api.destroy=()=>{dead=true;offNet?.();offFrame();offInteraction();observer.disconnect();notice?.remove();active?.destroy();spectator.destroy();destroy();};
 // Local QA uses the same command/event ports; it never receives account secrets.
 api.duo=duo;duo.receive=receive;
}
