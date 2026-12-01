import * as THREE from 'three';
import { addInteraction, addPose, on } from '../gamehooks.js';
import * as field from '../shared/match4v4/field.js';
import { M4_IN as I, M4_OUT as O, M4_EV as E, M4_CODE } from '../shared/match4v4/consts.js';
import { ACTION, REPORT_REASON } from '../shared/protocol.js';
import { SFLAG } from '../shared/constants.js';
import { fromLo32 } from '../shared/match4v4/wire.js';
import { content, copy } from './content.js';
import { uiPlain, setUiText, contentText } from '../shared/ui_text.js';
import { createRegistry } from './modes/index.js';
import { lt4v4PenaltyEnabled } from './flag.js';
import { createModel } from './model.js';
import { createStage, DUGOUT_SEAT_TOP } from './stage.js';
import { createView } from './view.js';
import { createTutorial } from './tutorial.js';
import { eventServerTime } from './modes/tug.js';
const SEATS=field.DUGOUTS.flatMap(d=>d.seats);
const GATE={x:626.483,z:739.711};
// Optional ports are explicit. The merged A transport has no PARTY/history
// methods; do not steal its worker, read saved credentials, or create a second
// player connection. Production keeps those controls unavailable until supplied.
export function clientPorts(ctx,extra={}) {
  return {
    friends:()=>ctx.net.social?.http?.friends?.()||Promise.resolve({ok:false}),
    history:()=>ctx.net.match.history?.()||Promise.resolve({ok:false,error:'unavailable'}),
    phrase:index=>ctx.net.match.phrase?.(index)??false,
    onPhrase:fn=>ctx.net.match.onPhrase?.(fn)||(()=>{}),
    economy:()=>ctx.net.economy?.('GET'),...extra
  };
}
export async function createClient(ctx,{ports={},search=globalThis.location?.search||'',document:doc=globalThis.document,registry=null,tutorialOptions={}}={}) {
  if(!ctx?.net?.match?.supported())return null;
  const match=ctx.net.match,modes=registry??await createRegistry(search),installations=new Map();
  if(!match.supported())return null;
  const tier=ctx.tier??1,isTouch=typeof ctx.isTouch==='function'?ctx.isTouch():!!ctx.isTouch;
  const links=clientPorts(ctx,ports),model=createModel(ctx.net.social?.myNetId?.()??0),instances=new Map(),praised=new Set(),offline=new Set();
  let disposed=false,deviceSent=false,hadSeat=-1,countdown=false,lastStart=null,heldPose=null,view,calib=null,soundContext=null;
  const screen=new THREE.Vector3(),labels=new Map(),bubbles=new Map();let labelFrame=0;
  const env={ctx,match,field,content,tier,isTouch,scene:ctx.scene,camera:ctx.camera,rig:ctx.player,penalty:lt4v4PenaltyEnabled(search),
    onBuild(){for(const mode of modes)installations.set(mode.modeId,mode.install?.(env));},onRelease(){for(const mode of modes)mode.uninstall?.();installations.clear();}};
  const stage=createStage(env);
  function sound(){
    const settings=ctx.audio?.audioSettings?.();if(settings&&(settings.muted||settings.master<=0||settings.sfx<=0))return;
    try{const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;soundContext??=new Audio();void soundContext.resume();const osc=soundContext.createOscillator(),gain=soundContext.createGain();osc.frequency.value=620;gain.gain.setValueAtTime(.08,soundContext.currentTime);gain.gain.exponentialRampToValueAtTime(.001,soundContext.currentTime+.07);osc.connect(gain);gain.connect(soundContext.destination);osc.start();osc.stop(soundContext.currentTime+.08);}catch{}
  }
  function releasePose(){heldPose=null;ctx.player?.sit?.(false);if(ctx.pState)ctx.pState.sit=false;ctx.player?.setHold?.(null);if(ctx.player?.torso)ctx.player.torso.rotation.x=0;}
  function pose(phase,brace,rest,clear=false){const rig=ctx.player;if(!rig||clear)return;
    const pulse=Math.max(0,1-phase*4);if(rig.torso)rig.torso.rotation.x=brace?-.26:-.08-pulse*.16;
    if(rig.armL)rig.armL.rotation.x=-1.1;if(rig.armR)rig.armR.rotation.x=-1.1;
    if(rig.foreL)rig.foreL.rotation.x=-.7;if(rig.foreR)rig.foreR.rotation.x=-.7;
    if(rig.legL)rig.legL.rotation.x=brace?-.22:-.07;if(rig.shinL)rig.shinL.rotation.x=brace?.34:.1;
  }
  const tutorial=createTutorial({...tutorialOptions,onChange:key=>view?.tutorialStep(key)});
  const current=()=>model.active?instances.get(model.active.matchRef):null;
  const participant=(start,seat)=>installations.get(start.mode)?.participant?.(start,seat,instances.get(start.matchRef))??null;
  function send(key,a=0,b=0,event=null){if(disposed)return false;const okay=match.send(I[key],a,b,event);if(!okay)view.notice('m4.unavailable');return okay;}
  function action(kind,event,value){
    if(calib&&kind==='tap'){
      const now=eventServerTime(event,match),index=Math.round((now-calib.t0)/calib.period);
      if(index>=0&&index<calib.n&&!calib.sent.has(index)){calib.sent.add(index);match.send(I.CALIB,index,0,event);view.notice('m4.calib.progress',{n:calib.sent.size});}return true;
    }
    const good=kind!=='tap'||tutorial.rhythm().distance<=180;
    if(tutorial.action(kind,{good,down:value!==false}))return true;
    return current()?.input?.(kind,event,value)||false;
  }
  const openRules=()=>{tutorial.action('rules');view.guide(model.active?.mode===2?'C':'B',true);};
  const openQuick=()=>view.quick(model.active?.mode===2?'penalty':'tug');
  view=createView({document:doc,modes,isTouch,penalty:env.penalty,tutorial,send,action,quick:openQuick,rules:openRules,
    score:()=>{const h=current()?.hud();return h?{r:h.r,b:h.b}:null;},name:id=>ctx.net.social?.nameOf?.(id)||'',friends:links.friends,history:links.history,praised,
    seat:index=>{if(!model.seated())seat(index);else if(model.lobby?.rows[model.seat]?.captain&&index>>2===model.seat>>2)send('CAPTAIN',index);},
    online:id=>{const avatars=ctx.net.ra?.();return !offline.has(id)&&!avatars?.isHidden?.(id)&&!(avatars?.debug?.(id)?.flags&SFLAG.AWAY)&&!!avatars?.poseOf?.(id);},
    phrase(index){if(tutorial.action('chat'))return;if(!links.phrase(index))view.notice('m4.unavailable');},
    praise(seat,kind){if(praised.has(seat)||!model.result||model.result.praiseLeft<=0)return;if(send('PRAISE',seat,kind)){praised.add(seat);model.result.praiseLeft--;view.result(model,lastStart);}},
    report(id,reason){ctx.net.social?.report?.(id,REPORT_REASON[reason],0);view.notice('m4.report.ok');view.close();},
    block(id){ctx.net.social?.action?.(ACTION.BLOCK_PLAYER,id,0);},
  });
  const style=doc.createElement('link');style.rel='stylesheet';style.href=new URL('../../css/match4v4.css',import.meta.url).href;doc.head?.append(style);
  function seat(index){if(model.lobby?.flags&1)view.codeEntry(index);else send('SEAT',index);}
  async function route(){const {setDestination}=await import('../map2/index.js');setDestination({...field.DUGOUTS[0],label:uiPlain(copy('m4.title'))});view.close();}
  function makeLabels(start,mask=start.npcMask){for(let i=0;i<8;i++)if(mask&(1<<i)){
    if(labels.has(start.matchRef+':'+i))continue;
    const node=doc.createElement('span');node.className='m4-npc-label';node.style.cssText='position:absolute;font-size:15px;background:#f5f0e5dd;padding:2px 6px;border-radius:6px;pointer-events:none;white-space:nowrap;';
    // Reuse the same registered neighbour label for every NPC, like life.js.
    setUiText(node,contentText(content.hud,['strings','m4.neighbour'],doc.documentElement.lang==='en'?'en':'vi'));
    view.root.append(node);labels.set(start.matchRef+':'+i,{node,seat:i,start,ref:start.matchRef});
  }}
  function dropMatch(ref){instances.get(ref)?.dispose();instances.delete(ref);stage.end(ref);for(const [key,row]of labels)if(row.ref===ref){row.node.remove();labels.delete(key);}for(const [id,row]of bubbles)if(row.ref===ref){row.node.remove();bubbles.delete(id);}}
  function receive(msg){if(disposed)return;const before=model.seat,old=model.matches.get(msg.matchRef);model.receive(msg);
    if(msg.kind===O.LOBBY){
      stage.lobby(model.lobby.rows,model.myId);
      if(model.seated()){
        const seat=SEATS[model.seat];heldPose={x:seat.x,z:seat.z,y:DUGOUT_SEAT_TOP-.86,yaw:seat.yaw,sit:true};
        if(!deviceSent){deviceSent=match.send(I.DEVICE,isTouch?1:0);}
        if(before!==model.seat)view.lobby(model);
        else view.updateLobby(model);
        if(model.countdown()&&!countdown){view.close();tutorial.start(model.lobby.mode===2?'C':'B',model.lobby.rows[model.seat].newcomer,{intro:!tutorial.hinted('A')});view.notice('m4.lobby.go',{s:Math.ceil(model.lobby.countdownMsLeft/1000)},model.lobby.countdownMsLeft);}
        if(!model.countdown()&&countdown)tutorial.stop();
        countdown=model.countdown();
      } else if(before>=0){releasePose();tutorial.stop();if(view.modalKind==='lobby')view.close();countdown=false;}
      else if(view.modalKind==='lobby')view.updateLobby(model);
      hadSeat=model.seat;
    } else if(msg.kind===O.START){
      const start=model.matches.get(msg.matchRef),mode=modes.find(m=>m.modeId===start.mode);if(!mode)return;
      if(instances.has(msg.matchRef))dropMatch(msg.matchRef);
      stage.frame(ctx.pState.pos,msg.serverMs);
      instances.set(msg.matchRef,mode.create({...env,pose:start.spectator?undefined:pose,sound:start.spectator?undefined:sound},start));stage.start(start);makeLabels(start);
      if(!start.spectator){lastStart=start;praised.clear();offline.clear();view.clearTeam();tutorial.skip();view.close();ctx.net.voice?.leave?.();doc.body.classList.add('m4-playing');
        heldPose=participant(start,start.mySeat);countdown=false;view.notice('m4.talent');}
    } else if(msg.kind===O.TICK||msg.kind===O.SPECTATE){instances.get(msg.matchRef)?.tick(msg.vals,msg.serverMs);stage.tick(msg.matchRef,msg.vals,msg.serverMs);}
    else if(msg.kind===O.EVENT){
      instances.get(msg.matchRef)?.event(msg.vals);stage.event(msg.matchRef,msg.vals);const [code,a,b,c]=msg.vals;
      if(code===E.MATE_LOST||code===E.MATE_BACK){const start=model.matches.get(msg.matchRef)||(lastStart?.matchRef===msg.matchRef?lastStart:null),id=start?.netIds[a];if(id){if(code===E.MATE_LOST)offline.add(id);else offline.delete(id);}
        if(start&&model.matches.has(msg.matchRef)&&Number.isInteger(a)&&a>=0&&a<8){if(code===E.MATE_LOST)makeLabels(start,1<<a);else if(!(start.npcMask&(1<<a))){const key=msg.matchRef+':'+a;labels.get(key)?.node.remove();labels.delete(key);}}
        view.notice(code===E.MATE_LOST?'m4.mate.lost':'m4.mate.back');if(view.modalKind==='result')view.result(model,lastStart);}
      else if(code===E.AFK_WARNING)view.notice('m4.lobby.afk',{s:a||15});
      else if(code===E.REFUSED)view.notice(a===M4_CODE.PLAYTIME?'m4.playtime':'m4.refused');
      else if(code===E.REWARD&&model.result?.matchRef===msg.matchRef){Object.assign(model.result,{reward:a,todayTotal:b,capped:c});view.result(model,lastStart);void links.economy();}
      else if(code===E.ABORTED){dropMatch(msg.matchRef);model.matches.delete(msg.matchRef);if(model.active?.matchRef===msg.matchRef)model.active=null;releasePose();doc.body.classList.remove('m4-playing');view.notice('m4.ineligible');}
    } else if(msg.kind===O.RESULT){dropMatch(msg.matchRef);if(old&&!old.spectator){releasePose();doc.body.classList.remove('m4-playing');view.result(model,old);void links.economy();}}
    else if(msg.kind===O.PRAISED)view.notice('m4.praised',{n:msg.vals[0]});
    else if(msg.kind===O.INVITE)view.toastAction('m4.invited',undefined,'m4.route',route);
    else if(msg.kind===O.CALL)view.toastAction('m4.called',undefined,'m4.route',route);
    else if(msg.kind===O.QUEUE_TURN)view.toastAction('m4.queue.turn',{s:msg.vals[1]},'m4.join',()=>seat(msg.vals[0]));
    else if(msg.kind===O.REJOIN_OFFER)view.toastAction('m4.reconnect',{s:msg.vals[1]},'m4.rejoin',()=>send('REJOIN'));
    else if(msg.kind===O.CALIB_START){calib={t0:fromLo32(msg.vals[0],msg.serverMs),period:msg.vals[1],n:msg.vals[2],sent:new Set(),last:-1};view.notice('tug.calib',undefined,11000);}
  }
  const offMatch=match.on(receive),offPhrase=links.onPhrase(p=>{
    const start=model.active;if(!start)return;const seat=start.netIds.indexOf(p.from),index=content.quick.phrases.findIndex(q=>q.vi===p.text);
    if(index<0||seat<0||seat>>2!==start.mySeat>>2)return;view.teamLine(index);
    let row=bubbles.get(p.from);if(!row){const node=doc.createElement('span');node.className='m4-team-bubble';view.root.append(node);row={node,ref:start.matchRef,until:0};bubbles.set(p.from,row);}
    setUiText(row.node,contentText(content.quick,['phrases',index],doc.documentElement.lang==='en'?'en':'vi'));row.until=match.serverNow()+5000;row.node.hidden=false;
  });
  function key(e){if(disposed||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.isContentEditable)return;
    if(e.type==='keydown'&&e.repeat)return;
    if(view.modalKind&&view.modalKind!=='rules'&&view.modalKind!=='lobby'&&e.code!=='Escape')return;
    let handled=false;
    if(e.code==='KeyR'&&model.seated()&&e.type==='keydown'){send('READY',model.lobby.rows[model.seat].ready?0:1,0,e);handled=true;}
    else if(e.code==='KeyE'&&model.seated()&&e.type==='keydown'){send('STAND',0,0,e);handled=true;}
    else if((model.active||tutorial.current())&&e.code==='KeyG'&&e.type==='keydown'){openQuick();handled=true;}
    else if((model.active||tutorial.current())&&e.code==='Tab'){if(e.type==='keydown')openRules();else if(view.modalKind==='rules')view.close();handled=true;}
    else if(model.active&&e.code==='Escape'&&e.type==='keydown'){if(view.modalKind)view.close();else view.leave();handled=true;}
    else if(model.active&&['KeyT','Slash'].includes(e.code)&&e.type==='keydown'){view.notice('m4.chat.off');handled=true;}
    else if(tutorial.current()?.startsWith('C-')&&e.type==='keydown'&&['Space','KeyQ','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Numpad1','Numpad2','Numpad3','Numpad4','Numpad5','Numpad6','Numpad7','Numpad8','Numpad9'].includes(e.code))handled=action(e.code==='Space'?'shot':e.code==='KeyQ'?'gold':'dive',e);
    else if((tutorial.current()||calib)&&e.code==='Space'&&e.type==='keydown')handled=action('tap',e);
    else if(tutorial.current()&&['ShiftLeft','ShiftRight'].includes(e.code))handled=action('brace',e,e.type==='keydown');
    else if(model.active)handled=current()?.key(e)||false;
    if(handled){e.preventDefault();e.stopImmediatePropagation?.();}
  }
  doc.addEventListener('keydown',key,true);doc.addEventListener('keyup',key,true);
  const touchGuard=e=>{if(!model.active)return;const node=e.target?.closest?.('#touchQuickT,#touchChatT,#chatToggle,#btnChat,#voiceToggle');if(node){e.preventDefault();e.stopImmediatePropagation();view.notice('m4.chat.off');}};
  doc.addEventListener('pointerdown',touchGuard,true);
  const offInteractions=addInteraction((pos,currentCtx)=>{
    if(currentCtx&&currentCtx!==ctx||disposed||model.active||ctx.pState.mounted||ctx.pState.ride)return null;
    if(model.seated())return [{kind:'m4-stand',label:uiPlain(copy(isTouch?'m4.lobby.stand.touch':'m4.lobby.stand')),d:0,run:()=>send('STAND')}];
    const list=[],gate=Math.hypot(pos.x-GATE.x,pos.z-GATE.z);if(gate<=3)list.push({kind:'m4-enter',label:uiPlain(copy('m4.enter')),d:gate*.01,run:()=>match.enter()});
    if(model.lobby?.rows.every(s=>s.occupied))for(const dugout of field.DUGOUTS){const d=Math.hypot(pos.x-dugout.x,pos.z-dugout.z);if(d<=4)list.push({kind:'m4-queue',label:uiPlain(copy(isTouch?'m4.queue.enter.touch':'m4.queue.enter')),d:d*.1,run:()=>{send('QUEUE',1);view.lobby(model);}});}
    for(const s of SEATS){const d=Math.hypot(pos.x-s.x,pos.z-s.z);if(d>2||model.lobby?.rows[s.index]?.occupied)continue;
      const key=model.lobby?.flags&1?'m4.seat.locked':'m4.seat.'+(s.team?'blue':'red')+(isTouch?'.touch':'');list.push({kind:'m4-seat',label:uiPlain(copy(key)),d:d*.1,run:()=>seat(s.index)});}
    const d=Math.hypot(pos.x-field.NOTICEBOARD.approach.x,pos.z-field.NOTICEBOARD.approach.z);if(d<=3)list.push({kind:'m4-read',label:uiPlain(copy(isTouch?'m4.read.touch':'m4.read')),d:d*.1,run:()=>view.guide('A')});return list;
  });
  const offPose=addPose(currentCtx=>!disposed&&(!currentCtx||currentCtx===ctx)?heldPose:null);
  function frame(dt=0){if(disposed)return;if(!match.supported()){api.dispose();return;}const now=match.serverNow();stage.frame(ctx.pState.pos,now);tutorial.frame();view.frame();
    for(const instance of instances.values())instance.frame(dt,now);
    if(model.active)heldPose=participant(model.active,model.active.mySeat);
    const show=current()||instances.values().next().value;
    const calibration=calib?{r:0,b:0,remaining:Math.max(0,Math.ceil((calib.t0+calib.n*calib.period-now)/1000)),phase:((now-calib.t0)%calib.period+calib.period)%calib.period/calib.period,stamina:100,caller:false,popup:null,calibrating:true}:null;
    const practice=tutorial.current()?.startsWith('C-')?{mode:'penalty',r:0,b:0,remaining:5,timeKey:'pk.timer',statusKey:tutorial.current()==='C-T1'?'pk.power':tutorial.current()==='C-T2'?'pk.ring':'pk.gold.can',vars:{s:5},controls:[{key:tutorial.current()==='C-T1'?'pk.power':tutorial.current()==='C-T2'?'pk.ring':'pk.gold.can',action:tutorial.current()==='C-T1'?'shot':tutorial.current()==='C-T2'?'dive':'gold'}]}:null;
    view.showHud(calibration||show?.hud()||practice||(tutorial.current()?{r:0,b:0,remaining:Math.max(0,Math.ceil((model.lobby?.countdownMsLeft||15000)/1000)),phase:tutorial.rhythm().phase,stamina:100,caller:false,popup:null}:null),!model.active&&!tutorial.current()&&!calib);
    if(calib){const beat=Math.round((now-calib.t0)/calib.period);if(beat>=0&&beat<calib.n&&beat!==calib.last&&Math.abs(now-(calib.t0+beat*calib.period))<60){calib.last=beat;sound();}if(now>calib.t0+calib.n*calib.period+400)calib=null;}
    labelFrame++;
    for(const row of labels.values()){
      const point=participant(row.start,row.seat);if(!point){row.node.hidden=true;continue;}
      screen.set(point.x,(point.y??2)+2.05,point.z).project(ctx.camera);const x=(screen.x*.5+.5)*globalThis.innerWidth,y=(-screen.y*.5+.5)*globalThis.innerHeight;
      let hidden=screen.z>1||screen.z<0||Math.abs(screen.x)>1||Math.abs(screen.y)>1||Math.hypot(point.x-ctx.camera.position.x,point.z-ctx.camera.position.z)>35;
      if(!hidden)for(const other of labels.values())if(other.visibleAt===labelFrame&&Math.abs(x-other.x)<100&&Math.abs(y-other.y)<24){hidden=true;break;}
      row.node.hidden=hidden;if(!hidden){row.x=x;row.y=y;row.visibleAt=labelFrame;row.node.style.left=x+'px';row.node.style.top=y+'px';}
    }
    for(const [id,row]of bubbles){
      const point=id===model.myId?ctx.pState.pos:ctx.net.ra?.()?.poseOf?.(id);row.node.hidden=now>=row.until||!point;
      if(row.node.hidden)continue;screen.set(point.x,(point.y||2)+2.15,point.z).project(ctx.camera);
      row.node.hidden=screen.z>1||screen.z<0||Math.abs(screen.x)>1||Math.abs(screen.y)>1;
      if(!row.node.hidden){row.node.style.left=(screen.x*.5+.5)*globalThis.innerWidth+'px';row.node.style.top=(-screen.y*.5+.5)*globalThis.innerHeight+'px';}
    }
  }
  const offFrame=on('frame',frame);
  const api={model,stage,view,tutorial,receive,action,key,frame,ports:links,
    dispose(){if(disposed)return;disposed=true;offMatch();offPhrase();offInteractions();offPose();offFrame();doc.removeEventListener('keydown',key,true);doc.removeEventListener('keyup',key,true);doc.removeEventListener('pointerdown',touchGuard,true);
      for(const instance of instances.values())instance.dispose();instances.clear();bubbles.clear();labels.clear();stage.dispose();tutorial.dispose();view.dispose();style.remove();releasePose();doc.body.classList.remove('m4-playing');void soundContext?.close();}
  };
  return api;
}
