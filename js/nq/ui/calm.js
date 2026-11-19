// NQHUD1: campus-only hub. Owners retain actions, state and activity lifetimes.
import copy from '../../../content/nq/calm_hud.json' with {type:'json'};
import {contentTable,contentText,setUiText,uiPlain} from '../../shared/ui_text.js';
import {ACTIONS,HUB_KEY,firstVisit,markVisited,chooseContext} from './calm-state.js';
const COPY=contentTable(copy,'content/nq/calm_hud.json');
export const campusText=(key,lang='vi')=>contentText(COPY,key,lang);
const visible=n=>!!n&&!n.hidden&&!n.classList?.contains('hidden')&&(!n.getClientRects||n.getClientRects().length>0);
export function createCalmHud({doc,win,storage,lang,game,inside,indoor,rows,context,closePeers,details,roomRows}){
  // Minimal legacy test hosts have no live HUD; leave their owner APIs untouched.
  if(!doc.body?.classList||!doc.getElementById)return {tick(){},dispose(){},isOpen:()=>false};
  let enabled=false,panel=null,coach=null,oldFocus=null,lastLang=lang(),active=null,dead=false,joy=null,held=new Set(),pointer=null;
  const offs=[],texts=[];
  const listen=(n,k,f,o)=>{n?.addEventListener?.(k,f,o);offs.push(()=>n?.removeEventListener?.(k,f,o));};
  const element=(tag,parent,key)=>{const n=doc.createElement(tag);parent?.append(n);if(key){setUiText(n,campusText(key,lang()));texts.push([n,key]);}return n;};
  const button=(parent,key,run)=>{const b=element('button',parent,key);b.type='button';b.onclick=run;return b;};
  const launch=button(doc.body,'hub',()=>open());launch.dataset.nqHubButton='';launch.dataset.hud='';launch.hidden=true;launch.setAttribute('aria-haspopup','dialog');launch.setAttribute('aria-keyshortcuts','U');launch.setAttribute('aria-expanded','false');
  const info=button(doc.body,'actions.info',()=>open('info'));info.dataset.nqInfo='';info.dataset.hud='';info.hidden=true;
  const action=button(doc.body,null,()=>runContext());action.dataset.nqContext='';action.dataset.hud='';action.hidden=true;action.setAttribute('aria-keyshortcuts','E');
  const overlaySelectors='.nqDrum[role="dialog"],.nqBoardOverlay,[data-nq-reader],[data-nq-timeline],.nq-classphoto-panel,.nq-classphoto-preview,.nq-classphoto-countdown-dock,[data-nq-keepsake],[data-nq-teacher-id],[aria-labelledby="nq-role-title"],.nq-id-overlay';
  function activity(){return [...doc.querySelectorAll(overlaySelectors)].some(visible);}
  function external(){return [...doc.querySelectorAll('dialog[open],#phone:not([hidden]),#map2:not([hidden]),#dialogue:not(.hidden),#helpModal:not(.hidden),#chatBox.open,#wheel:not(.hidden)')].some(visible);}
  const wake=()=>doc.dispatchEvent(new win.CustomEvent('hp:hud-wake'));
  function dismiss(){coach?.remove();coach=null;markVisited(storage);}
  function close({focus=true}={}){panel?.remove();panel=null;launch.setAttribute('aria-expanded','false');doc.body.classList.remove('nq-hub-open');if(focus&&visible(oldFocus))oldFocus.focus?.();oldFocus=null;game.releaseKeys?.();wake();}
  function execute(fn){close({focus:false});closePeers();const result=fn?.();Promise.resolve(result).catch(()=>{});wake();}
  function row(parent,id,label,run,state='now'){
    const b=button(parent,null,()=>execute(run));b.dataset.nqHubAction=id;
    const name=element('span',b);setUiText(name,label);const small=element('small',b);setUiText(small,campusText(state,lang()));return b;
  }
  function paint(section='all'){
    if(!panel)return;panel.replaceChildren();
    const header=element('header',panel);element('h2',header,'hub').id='nq-hub-title';button(header,'close',()=>close()).dataset.nqHubClose='';
    if(section==='info'||section==='schedule'||section==='rooms'){
      if(section==='rooms')for(const r of roomRows())row(panel,r.id,r.label,r.run,r.state??'guide');
      else for(const text of details(section))if(text){const line=element('p',panel);setUiText(line,text);}
    }
    const list=element('div',panel);list.className='nqHubList';
    const available=rows();
    for(const {id} of ACTIONS){const r=available[id];if(!r)continue;
      if(['info','schedule','rooms'].includes(id)){row(list,id,campusText('actions.'+id,lang()),()=>open(id));continue;}
      row(list,id,campusText('actions.'+id,lang()),r.run,r.state??'now');
    }
    if(indoor()){
      element('h3',panel,'roomActions');
      for(const r of context(true))if(r.label)row(panel,r.id,r.label,r.run,r.available===false?'near':'now').disabled=r.available===false;
    }
  }
  function open(section='all'){
    if(!enabled||dead)return;dismiss();closePeers();close({focus:false});oldFocus=doc.activeElement;game.releaseKeys?.();
    panel=element('section',doc.body);panel.dataset.nqHub='';panel.dataset.hud='';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','nq-hub-title');
    doc.body.classList.add('nq-hub-open');launch.setAttribute('aria-expanded','true');paint(section);panel.querySelector('button')?.focus();wake();
  }
  function runContext(){if(!active||activity()||external()||panel)return;execute(active.run);}
  function release(){for(const key of held)win.dispatchEvent(new win.KeyboardEvent('keyup',{key,code:key,bubbles:true}));held.clear();pointer=null;joy?.style.setProperty('--nq-joy-x','0px');joy?.style.setProperty('--nq-joy-y','0px');}
  function joystick(){
    if(joy)return;
    joy=element('div',doc.body);joy.dataset.nqJoystick='';joy.dataset.hud='';joy.tabIndex=0;joy.setAttribute('role','group');joy.setAttribute('aria-label',uiPlain(campusText('move',lang())));element('i',joy);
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
  listen(win,'keydown',e=>{
    if(!enabled||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    if(panel){
      if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}
      else if(e.key==='Tab'){const items=[...panel.querySelectorAll('button:not([disabled]),[tabindex="0"]')];const first=items[0],last=items.at(-1);if(e.shiftKey&&doc.activeElement===first||!e.shiftKey&&doc.activeElement===last){e.preventDefault();(e.shiftKey?last:first)?.focus();}}
      return;
    }
    if(activity()||external())return;
    if(e.code===HUB_KEY){e.preventDefault();e.stopImmediatePropagation();open();}
    else if(e.code==='KeyE'&&indoor()&&active){e.preventDefault();e.stopImmediatePropagation();runContext();}
  },true);
  function tick(){
    if(dead)return;
    const next=doc.body.dataset.hudLayout==='phone'&&inside()&&!game.pState.mounted&&!game.pState.ride; // NQHUD1: phone milestone; PC follows separately.
    if(next!==enabled){enabled=next;doc.body.classList.toggle('nq-calm',enabled);if(!enabled){close({focus:false});coach?.remove();coach=null;release();}}
    const blocked=!!panel||activity()||external();doc.body.classList.toggle('nq-activity-open',enabled&&blocked);
    launch.hidden=info.hidden=!enabled||blocked;
    active=enabled?chooseContext(context(),{blocked}):null;action.hidden=!enabled||!active;
    if(active?.label)setUiText(action,active.label);
    if(enabled&&indoor())joystick();if(joy)joy.hidden=!enabled||!indoor()||blocked;
    if(blocked&&held.size)release();
    if(enabled&&!blocked&&!coach&&firstVisit(storage)){
      coach=element('aside',doc.body);coach.dataset.nqHubCoach='';coach.setAttribute('role','status');element('span',coach,'coach');button(coach,'dismiss',dismiss);markVisited(storage);
    }
    if(coach)coach.hidden=blocked;
    if(lastLang!==lang()){lastLang=lang();for(const [n,key] of texts)if(n.isConnected)setUiText(n,campusText(key,lang()));if(panel)paint();}
    setUiText(launch,campusText(doc.body.dataset.hudLayout==='pc'?'hubKey':'hub',lang()));
  }
  return {tick,open,close,isOpen:()=>!!panel,activity,
    dispose(){if(dead)return;dead=true;release();close({focus:false});for(const off of offs)off();for(const n of [launch,info,action,coach,joy])n?.remove();doc.body.classList.remove('nq-calm','nq-activity-open','nq-hub-open');}};
}
