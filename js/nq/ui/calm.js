// NQHUD1: campus-only hub. Owners retain actions, state and activity lifetimes.
import copy from '../../../content/nq/calm_hud.json' with {type:'json'};
import names from '../../../content/nq/namesakes.json' with {type:'json'};
import {contentTable,contentText,setUiText,uiPlain,uiJoin,uiFormat} from '../../shared/ui_text.js';
import {ACTIONS,HUB_KEY,firstVisit,markVisited,chooseContext,roomHintSeen,markRoomHintSeen} from './calm-state.js';
import {createInfoPeek} from './info-peek.js'; // NQHUD2
const COPY=contentTable(copy,'content/nq/calm_hud.json');
const NAMES=contentTable(names,'content/nq/namesakes.json');
export const campusText=(key,lang='vi')=>contentText(COPY,key,lang);
export const campusRoomNames=lang=>NAMES.namesakes.map((row,index)=>({id:row.id,label:contentText(NAMES,['namesakes',index,'name'],lang),door:index===0?'L1':'L2'}));
const visible=n=>!!n&&!n.hidden&&!n.classList?.contains('hidden')&&(!n.getClientRects||n.getClientRects().length>0);
export function createCalmHud({doc,win,storage,lang,game,inside,indoor,leave,rows,context,closePeers,details,roomRows,infoLabel,infoPhase,infoPhaseText}){ // EXITBTN1: leave is the room controller's existing Escape path.
  // Minimal legacy test hosts have no live HUD; leave their owner APIs untouched.
  if(!doc.body?.classList||!doc.getElementById)return {tick(){},dispose(){},isOpen:()=>false};
  let enabled=false,panel=null,coach=null,oldFocus=null,lastLang=lang(),active=null,dead=false,joy=null,held=new Set(),pointer=null,coachPending=firstVisit(storage);
  const borrowed=[],revealed=[];
  const offs=[],texts=[];
  const listen=(n,k,f,o)=>{n?.addEventListener?.(k,f,o);offs.push(()=>n?.removeEventListener?.(k,f,o));};
  const element=(tag,parent,key)=>{const n=doc.createElement(tag);parent?.append(n);if(key){setUiText(n,contentText(COPY,key,lang()));texts.push([n,key]);}return n;};
  const button=(parent,key,run)=>{const b=element('button',parent,key);b.type='button';b.onclick=run;return b;};
  const launch=button(doc.body,'hub',()=>open());launch.dataset.nqHubButton='';launch.dataset.hud='';launch.hidden=true;launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-keyshortcuts','U');launch.setAttribute('aria-expanded','false');
  const info=button(doc.body,'actions.info',()=>open('info'));info.dataset.nqInfo='';info.dataset.hud='';info.hidden=true;
  const action=button(doc.body,null,()=>runContext());action.dataset.nqContext='';action.dataset.hud='';action.hidden=true;action.setAttribute('aria-keyshortcuts','E');
  // EXITBTN1: one persistent room affordance, owned and budgeted by the calm HUD.
  let leaving=false,hintPending=!roomHintSeen(storage);
  const exit=button(doc.body,null,()=>runLeave());exit.dataset.nqExit='';exit.dataset.hud='';exit.hidden=true;exit.setAttribute('aria-keyshortcuts','Escape');
  const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
  const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M10 4H4v16h6M8 12h12m-4-4 4 4-4 4');icon.append(path);exit.append(icon);
  const exitLabel=element('span',exit);
  const overlaySelectors='[role="dialog"][aria-modal="true"],.nqDrum[role="dialog"],.nqBoardOverlay,[data-nq-reader],[data-nq-timeline],.nq-classphoto-panel,.nq-classphoto-preview,.nq-classphoto-countdown-dock,[data-nq-keepsake],[data-nq-teacher-id],[aria-labelledby="nq-role-title"],.nq-id-overlay';
  function activity(){return [...doc.querySelectorAll(overlaySelectors)].some(visible);}
  function external(){return [...doc.querySelectorAll('dialog[open],#phone:not([hidden]),#map2:not([hidden]),#dialogue:not(.hidden),#helpModal:not(.hidden),#chatBox.open,#wheel:not(.hidden)')].some(visible);}
  const peek=createInfoPeek({doc,win,button:info,enabled:()=>enabled,blocked:()=>!!panel||activity()||external()||!!doc.activeElement?.closest?.('input,textarea,select,[contenteditable="true"],[role="textbox"]'),phase:infoPhase,phaseText:infoPhaseText}); // NQHUD2
  const wake=()=>doc.dispatchEvent(new win.CustomEvent('hp:hud-wake'));
  function dismiss(){coach?.remove();coach=null;markVisited(storage);}
  function restore(){for(const [node,hidden] of revealed.splice(0))node.hidden=hidden;for(const [node,parent,next] of borrowed.splice(0))if(parent?.isConnected){if(next?.parentNode===parent)parent.insertBefore(node,next);else parent.append(node);}}
  function close({focus=true}={}){restore();panel?.remove();panel=null;for(let i=texts.length-1;i>=0;i--)if(texts[i][0].isConnected===false)texts.splice(i,1);launch.setAttribute('aria-expanded','false');doc.body.classList.remove('nq-hub-open');if(enabled&&!activity()&&!external())launch.hidden=info.hidden=false;if(focus&&visible(oldFocus))oldFocus.focus?.();oldFocus=null;game.releaseKeys?.();wake();}
  function execute(fn){close({focus:false});closePeers();const result=fn?.();Promise.resolve(result).catch(()=>{});wake();}
  function row(parent,id,label,run,state='now'){
    const b=button(parent,null,()=>execute(run));b.dataset.nqHubAction=id;
    const name=element('span',b);setUiText(name,uiJoin([label]));const small=element('small',b);setUiText(small,contentText(COPY,state,lang()));return b;
  }
  function paint(section='all'){
    if(!panel)return;restore();panel.replaceChildren();for(let i=texts.length-1;i>=0;i--)if(texts[i][0].isConnected===false)texts.splice(i,1);panel.dataset.section=section;
    const header=element('header',panel);element('h2',header,'hub').id='nq-hub-title';button(header,'close',()=>close()).dataset.nqHubClose='';
    if(section==='info'||section==='schedule'||section==='rooms'){
      if(section==='rooms')for(const r of roomRows())row(panel,r.id,r.label,r.run,r.state??'guide');
      else for(const text of details(section))if(text){const line=element('p',panel);setUiText(line,text);}
      if(section==='info'){
        for(const n of [doc.getElementById('hud-top'),doc.querySelector('[data-hud-removed="place-pill"]'),doc.getElementById('hud-objective')])if(n?.parentNode){borrowed.push([n,n.parentNode,n.nextSibling]);panel.append(n);}
        for(const n of panel.querySelectorAll('[data-hud-removed="weather-chip"],[data-hud-removed="place-pill"]')){revealed.push([n,n.hidden]);n.hidden=false;}
      }
    }
    const list=element('div',panel);list.className='nqHubList';
    const available=rows();
    for(const {id} of ACTIONS){const r=available[id];if(!r)continue;
      if(['info','schedule','rooms'].includes(id)){row(list,id,contentText(COPY,'actions.'+id,lang()),()=>open(id));continue;}
      row(list,id,contentText(COPY,'actions.'+id,lang()),r.run,r.state??'now');
    }
    if(indoor()){
      element('h3',panel,'roomActions');
      for(const r of context(true))if(r.label)row(panel,r.id,r.label,r.run,r.available===false?'near':'now').disabled=r.available===false;
    }
  }
  function open(section='all'){
    peek.close(); // NQHUD2
    if(!enabled||dead)return;dismiss();closePeers();close({focus:false});oldFocus=doc.activeElement;game.releaseKeys?.();
    panel=element('section',doc.body);panel.dataset.nqHub='';panel.dataset.hud='';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','nq-hub-title');
    doc.body.classList.add('nq-hub-open');launch.setAttribute('aria-expanded','true');paint(section);panel.querySelector('button')?.focus();wake();
  }
  function runContext(){if(!active||activity()||external()||panel)return;execute(active.run);}
  async function runLeave(){
    if(dead||!enabled||!indoor()||leaving||panel||activity()||external()||typeof leave!=='function')return false;
    leaving=true;exit.disabled=true;release();game.releaseKeys?.();
    try{return await leave();}finally{leaving=false;exit.disabled=false;tick();}
  }
  function release(){for(const key of held)win.dispatchEvent(new win.KeyboardEvent('keyup',{key,code:key,bubbles:true}));held.clear();pointer=null;joy?.style.setProperty('--nq-joy-x','0px');joy?.style.setProperty('--nq-joy-y','0px');}
  function joystick(){
    if(joy)return;
    joy=element('div',doc.body);joy.dataset.nqJoystick='';joy.dataset.hud='';joy.tabIndex=0;joy.setAttribute('role','group');joy.setAttribute('aria-label',uiPlain(contentText(COPY,'move',lang())));element('i',joy);
    const move=e=>{if(pointer!==e.pointerId)return;const r=joy.getBoundingClientRect(),x=Math.max(-40,Math.min(40,e.clientX-r.x-r.width/2)),y=Math.max(-40,Math.min(40,e.clientY-r.y-r.height/2));
      const next=new Set([x< -10?'ArrowLeft':x>10?'ArrowRight':null,y< -10?'ArrowUp':y>10?'ArrowDown':null].filter(Boolean));
      for(const key of held)if(!next.has(key))win.dispatchEvent(new win.KeyboardEvent('keyup',{key,code:key,bubbles:true}));
      for(const key of next)if(!held.has(key))win.dispatchEvent(new win.KeyboardEvent('keydown',{key,code:key,bubbles:true}));held=next;
      joy.style.setProperty('--nq-joy-x',x+'px');joy.style.setProperty('--nq-joy-y',y+'px');
    };
    listen(joy,'pointerdown',e=>{e.preventDefault();e.stopPropagation();pointer=e.pointerId;joy.setPointerCapture(e.pointerId);move(e);});listen(joy,'pointermove',move);
    for(const name of ['pointerup','pointercancel','lostpointercapture'])listen(joy,name,release);listen(win,'blur',release);
  }
  const offModal=game.ui?.registerModal?.({blocking:true,isOpen:()=>!!panel,close});if(typeof offModal==='function')offs.push(offModal);
  listen(doc,'hp3d:phone-open',()=>{if(panel)close({focus:false});});
  listen(win,'keydown',e=>{
    if(!enabled||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    if(panel){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}
      else if(e.key==='Tab'){const items=[...panel.querySelectorAll('button:not([disabled]),[tabindex="0"]')];const first=items[0],last=items.at(-1);if(e.shiftKey&&doc.activeElement===first||!e.shiftKey&&doc.activeElement===last){e.preventDefault();(e.shiftKey?last:first)?.focus();}}
      return;
    }
    if(activity()){if(['KeyE','Enter'].includes(e.code)&&!e.target?.closest?.('button,[role="button"]')){e.preventDefault();e.stopImmediatePropagation();}return;}
    if(external())return;
    if(e.code===HUB_KEY){e.preventDefault();e.stopImmediatePropagation();open();}
    else if(e.code==='KeyE'&&active){e.preventDefault();e.stopImmediatePropagation();runContext();}
  },true);
  function tick(){
    if(dead)return;
    const next=inside()&&!game.pState.mounted&&!game.pState.ride; // NQHUD1: shared phone, tablet and PC rules.
    if(next!==enabled){enabled=next;doc.body.classList.toggle('nq-calm',enabled);if(!enabled){close({focus:false});coach?.remove();coach=null;release();}}
    const blocked=!!panel||activity()||external();doc.body.classList.toggle('nq-activity-open',enabled&&blocked);
    // EXITBTN1: modal owners keep their own close action; no competing room exit.
    const room=enabled&&indoor();doc.body.classList.toggle('nq-room',room);
    exit.hidden=!room||blocked;
    const pc=doc.body.dataset.hudLayout==='pc',exitText=contentText(COPY,pc?'exitRoomKey':'exitRoom',lang());
    if(exitLabel.textContent!==uiPlain(exitText))setUiText(exitLabel,exitText);
    if(room&&!blocked&&hintPending){hintPending=false;markRoomHintSeen(storage);win.dispatchEvent(new win.CustomEvent('hp:nq-notice',{detail:{id:'exit-room-hint',text:contentText(COPY,pc?'exitHintKey':'exitHint',lang())}}));}
    launch.hidden=info.hidden=!enabled||blocked;
    active=enabled?chooseContext(context(),{blocked}):null;action.hidden=!enabled||!active;
    if(active?.label){const label=doc.body.dataset.hudLayout==='pc'?uiFormat(contentText(COPY,'contextKey',lang()),{action:active.label}):uiJoin([active.label]);if(action.textContent!==uiPlain(label))setUiText(action,label);}
    if(enabled&&indoor())joystick();if(joy)joy.hidden=!enabled||!indoor()||blocked;
    if(blocked&&held.size)release();
    if(enabled&&!blocked&&!coach&&coachPending){
      coachPending=false;coach=element('aside',doc.body);coach.dataset.nqHubCoach='';coach.setAttribute('role','status');element('span',coach,'coach');button(coach,'dismiss',dismiss);markVisited(storage);
    }
    if(coach)coach.hidden=blocked;
    if(lastLang!==lang()){lastLang=lang();for(const [n,key] of texts)if(n.isConnected)setUiText(n,contentText(COPY,key,lang()));if(panel)paint(panel.dataset.section);if(joy)joy.setAttribute('aria-label',uiPlain(contentText(COPY,'move',lang())));}
    const hubText=contentText(COPY,doc.body.dataset.hudLayout==='pc'?'hubKey':'hub',lang());if(launch.textContent!==uiPlain(hubText))setUiText(launch,hubText);
    const status=doc.body.dataset.hudLayout==='pc'?infoLabel?.():null;if(status&&info.textContent!==uiPlain(status))setUiText(info,uiJoin([status]));
    peek.tick(); // NQHUD2
  }
  return {tick,open,close,isOpen:()=>!!panel,activity,supports:()=>true,
    dispose(){if(dead)return;dead=true;peek.dispose();release();close({focus:false});for(const off of offs)off();for(const n of [launch,info,action,exit,coach,joy])n?.remove();doc.body.classList.remove('nq-calm','nq-activity-open','nq-hub-open','nq-room');}}; // EXITBTN1
}
