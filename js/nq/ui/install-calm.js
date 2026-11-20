// NQHUD1: UI wiring only. No activity, movement or world geometry rules live here.
import {createCalmHud,campusText,campusRoomNames} from './calm.js';
import {SITE,inSite} from '../site.js';
import {interactions} from '../../gamehooks.js';
import {contentText,uiFormat,isUiText} from '../../shared/ui_text.js';

// NQHUD1: the yard owner suspends its offered action while a modal is open.
// Let its normal frame update restore eligibility after the hub has closed.
export function afterYardHubClose(win,yardActs,act){
  const frame=win.requestAnimationFrame?.bind(win)??(fn=>win.setTimeout(fn,16));
  return new Promise(resolve=>frame(()=>frame(()=>resolve(yardActs.state().act===act?yardActs.trigger():false))));
}
export function openCampusChat(game,soloWheel){
  const chat=game.net?.chat?.();
  return typeof chat?.open==='function'?chat.open():soloWheel();
}
export function installCalmHud({doc,win,game,hooks,storage,lang,controller,view,picker,talk,boardUI,wallUI,drum,timeline,classPhoto,yardActs,uniform,keepsake,tables,layout,clockLine,ceremonyState,identity}){
  const removers=[],extras=new Map(),facts=new Map();let current=null,calm;
  const inside=()=>controller.active||inSite(game.pState.pos.x,game.pState.pos.z);
  const campusLabel=key=>campusText(key,lang());
  const phone=async id=>(await import('../../phone/registry.js')).openPhone(id);
  const directions=async point=>{if(controller.active)await controller.leave();return (await import('../../map2/index.js')).setDestination({...point,guide:true});};
  const source=()=>controller.active?[]:interactions(game.pState.pos,game).filter(r=>r.kind?.startsWith('nq:'));
  const closePeers=()=>{view.close();picker.close();talk.close();boardUI.close();wallUI.close();keepsake.close();drum.stop(null);classPhoto.closeTop();
    // Timeline's public UI close action also cancels its timers/teacher focus.
    doc.querySelector?.('[data-timeline-action="close"]')?.click?.();
  };
  const actionKey=kind=>kind==='nq:drum'?'drum':kind==='nq:stall'?'flowers':kind?.includes('teacher')?'teacher':kind?.includes('class_photo')?'photo':kind==='nq:board'?'board':null;
  function contexts(all=false){
    if(controller.active)return controller.actions().filter(r=>all||r.d<=1.2).map(r=>({id:r.id,d:r.d,label:r.uiText,available:r.d<=1.2,priority:r.act==='exit'||r.act==='leave'?-1:0,run:()=>controller.act(r.id)}));
    const rows=[];
    if(current){const action=current,key=actionKey(action.kind),label=key?campusLabel('actions.'+key):action.kind==='nq:gate'?contentText(tables.world,'short.gate',lang()):action.kind==='nq:duty-water'?contentText(tables.integration,'water',lang()):action.kind==='nq:room'&&isUiText(action.shortText)?action.shortText/* lô 4: NQENTER1 doors name their room */:['nq:d1','nq:l1','nq:l2','nq:room'].includes(action.kind)?campusLabel('enter'):campusLabel('context');rows.push({...action,id:action.kind,label,run:()=>action.run?action.run(game):game.input?.pressInteract?.()});}
    const yard=yardActs.state();
    if(yard.act)rows.push({id:yard.act,d:100,label:campusLabel('actions.'+yard.act),run:()=>yardActs.trigger()});
    for(const row of extras.values())rows.push(row);
    return rows;
  }
  const guided=(near,point,run)=>near?{run:run??near.run,state:'now'}:{run:()=>directions(point),state:'guide'};
  function rows(){
    const list=source(),near=id=>list.find(r=>actionKey(r.kind)===id),yard=yardActs.state();
    const roomAction=act=>controller.actions().find(r=>r.act===act&&r.d<=1.2);
    const wall=roomAction('wall'),board=roomAction('write_board');
    return {
      schedule:{},rooms:{},info:{},
      drum:guided(near('drum'),drum.pose.standPoint),flowers:guided(near('flowers'),layout.stalls[0]),teacher:guided(near('teacher'),layout.stalls[0]),
      board:board?{run:()=>controller.act(board.id)}:guided(near('board'),layout.display),
      wall:wall?{run:()=>controller.act(wall.id)}:{run:()=>directions(SITE.doors.L1),state:'guide'},
      timeline:controller.cell==='nq_truyen_thong'?{run:()=>timeline.open(),state:['gather','flag'].includes(ceremonyState().phase)?'waiting':'now'}:{run:()=>directions(SITE.d1),state:'guide'},
      photo:guided(near('photo'),SITE.photo,()=>classPhoto.show()),
      salute:yard.act==='salute'?{run:()=>afterYardHubClose(win,yardActs,'salute'),state:yard.saluting?'on':'now'}:{run:()=>directions(SITE.flagpole),state:'waiting'},
      clap:yard.act==='clap'?{run:()=>afterYardHubClose(win,yardActs,'clap')}:{run:()=>directions(SITE.yard.centre),state:'waiting'},
      uniform:{run:()=>uniform?.setPreference(!uniform.preference()),state:uniform?.preference()?'on':'off'},
      identity:{run:()=>picker.open('panel')},passport:{run:()=>view.openTasks()},
      help:{run:()=>doc.getElementById('btnHelp')?.click()},phone:{run:()=>phone()},map:{run:()=>phone('maps')},quests:{run:()=>phone('quests')},wallet:{run:()=>phone('wallet')},
      chat:{run:()=>openCampusChat(game,async()=>(await import('../../ui/wheel.js')).openWheel(0,0,true))},voice:{run:()=>phone('settings')},
      emotes:{run:async()=>(await import('../../ui/wheel.js')).openWheel()},vehicle:{run:()=>game.callMoto?.()},jump:{run:()=>game.input?.pressJump?.()},
      ...(controller.active?{leave:{run:()=>controller.leave()}}:{})
    };
  }
  const roomRows=()=>[...Object.entries({corridor:SITE.doors.L1,classroom:SITE.doors.L1,history:SITE.d1,hall:SITE.d1,namesakes:SITE.doors.L2}).map(([id,point])=>({id:'room-'+id,label:campusLabel('rooms.'+id),run:()=>directions(point)})),...campusRoomNames(lang()).map(r=>({id:'room-'+r.id,label:r.label,run:()=>directions(SITE.doors[r.door])}))];
  const details=section=>{
    if(section!=='schedule')return [campusLabel('actions.info'),campusLabel('actions.quests')];
    const state=ceremonyState(),lines=tables.captions.ceremony[state.phase]??[];
    return [clockLine(),...lines.map((_,i)=>contentText(tables.captions,['ceremony',state.phase,i],lang()))];
  };
  const infoLabel=()=>{const hours=game.dayNight?.hours;if(!Number.isFinite(hours))return campusLabel('actions.info');const time=String(Math.floor(hours)%24).padStart(2,'0')+':'+String(Math.floor(hours*60)%60).padStart(2,'0'),role=identity?.get()?.role;return uiFormat(campusLabel('identityClock'),{time,role:campusLabel('roles.'+(['student','alumni'].includes(role)?role:'guest'))});};
  calm=createCalmHud({doc,win,storage,lang,game,inside,indoor:()=>controller.active,leave:()=>controller.leave(),rows,context:contexts,closePeers,details,roomRows,infoLabel,infoPhase:()=>ceremonyState().phase,infoPhaseText:clockLine}); // EXITBTN1: the same leave() used by Escape, including door/camera restoration.
  removers.push(hooks.on('prompt',action=>{current=action;}));
  // Sibling room prompts can register a typed label/run without depending on this UI.
  const register=e=>{const r=e.detail;if(!r?.id)return;if(r.remove)extras.delete(r.id);else if(isUiText(r.label)&&Number.isFinite(r.d)&&r.d>=0&&typeof r.run==='function')extras.set(r.id,r);};
  win.addEventListener?.('hp:nq-context',register);removers.push(()=>win.removeEventListener?.('hp:nq-context',register));
  const deferFact=e=>{if(calm.supports?.()&&inside()&&!e.detail?.requested){if(e.detail?.id)facts.set(e.detail.id,e.detail);e.stopImmediatePropagation?.();}};
  win.addEventListener?.('hp3d:fact-card',deferFact,true);removers.push(()=>win.removeEventListener?.('hp3d:fact-card',deferFact,true));
  return {...calm,tick(){calm.tick();if(!inside()&&facts.size){const queued=[...facts.values()];facts.clear();for(const detail of queued)win.dispatchEvent(new win.CustomEvent('hp3d:fact-card',{detail}));}},dispose(){for(const off of removers)off?.();extras.clear();facts.clear();calm.dispose();}};
}
