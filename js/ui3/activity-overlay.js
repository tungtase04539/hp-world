import { closePhone, openPhone } from '../phone/registry.js';
import { icon } from './icon.js';

// Ordinary touch/pen buttons activate only on a stationary release. Real-time
// controls opt in explicitly; hold controls never consume synthesized clicks.
export function bindActivityInput(button,activate,{immediate=false,release=null}={}) {
  let pointer=null,startX=0,startY=0,moved=false,started=false;
  const hold=!!release;
  const finish=()=>{pointer=null;if(started){started=false;release?.();}};
  const move=event=>{if(event.pointerId===pointer&&Math.hypot(event.clientX-startX,event.clientY-startY)>=8)moved=true;};
  button.onpointerdown=event=>{
    if(event.button!==0||button.disabled||pointer!==null)return;
    if(hold||immediate||event.pointerType==='mouse'){
      event.preventDefault();button.focus?.({preventScroll:true});started=hold;
      return activate(event);
    }
    pointer=event.pointerId;startX=event.clientX;startY=event.clientY;moved=false;
    button.setPointerCapture?.(pointer);
  };
  button.onpointermove=move;
  button.onpointerup=event=>{
    if(hold){finish();return;}
    if(event.pointerId!==pointer)return;
    move(event);const tap=!moved;pointer=null;
    if(tap&&!button.disabled)return activate(event);
  };
  button.onpointercancel=finish;
  button.onlostpointercapture=finish;
  button.onclick=event=>{if(!hold&&event.detail===0&&!button.disabled)return activate(event);};
  if(hold){
    button.style.touchAction='none';
    button.onkeydown=event=>{if(![' ','Enter'].includes(event.key))return;event.preventDefault();if(!event.repeat&&!button.disabled){started=true;return activate(event);}};
    button.onkeyup=event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();finish();}};
    button.onblur=finish;
  }
  return button;
}

let current=null,blocked=false,gateObserver=null,minimized=null;
function ensureOverlayCss(){
  if(document.getElementById('activity-overlay-css'))return;
  const css=document.createElement('link');css.id='activity-overlay-css';css.rel='stylesheet';
  css.href=new URL('../../css/ui3/activity-overlay.css',import.meta.url).href;document.head.append(css);
}
if(typeof document!=='undefined'&&document.head)ensureOverlayCss();
function activityBlocked(){
  if(document.getElementById('mpOver')||document.getElementById('mpGone'))blocked=true;
  return blocked;
}
function watchActivityGate(){
  if(gateObserver)return;
  gateObserver=new MutationObserver(()=>{
    if(!activityBlocked())return;
    closeActivity();gateObserver.disconnect();
    (document.getElementById('mpOver')||document.getElementById('mpGone'))?.querySelector('.mpOk')?.focus();
  });
  gateObserver.observe(document.body,{childList:true});
}
export const activityIsOpen=()=>!!current;
export function closeActivity() {
  minimized?.remove();minimized=null;
  if(!current)return;
  const view=current;current=null;
  view.dispose?.();view.unregister?.();view.dialog.close();view.dialog.remove();
  view.game?.releaseKeys?.();
  if(view.focus?.isConnected)view.focus.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('hp3d:activity-close'));
}
export function minimizeActivity(){
  if(!current)return;
  const view=current;
  closeActivity();
  if(activityBlocked())return;
  const pill=document.createElement('button');pill.type='button';pill.id='activityMinimized';pill.className='act-minimized';
  const en=document.documentElement.lang==='en';
  pill.setAttribute('aria-label',(en?'Reopen: ':'Mở lại: ')+view.title.textContent);
  pill.append(icon('activities',{size:20}),document.createTextNode(view.title.textContent));
  bindActivityInput(pill,()=>showActivity(view.section,view.params,view.game));
  minimized=pill;document.body.append(pill);
}
export function showActivity(section,params={},game) {
  if(activityBlocked())return false;
  watchActivityGate();
  closeActivity();
  const focus=document.activeElement;
  closePhone();game?.releaseKeys?.();
  ensureOverlayCss();
  const en=document.documentElement.lang==='en',tr=(vi,eng)=>en?eng:vi;
  const dialog=document.createElement('dialog');dialog.className='act-overlay';dialog.id='activityOverlay';
  dialog.dataset.activity=section.id;dialog.setAttribute('aria-labelledby','activityTitle');
  const header=document.createElement('header');header.className='act-header';
  const well=document.createElement('span');well.className='act-well';well.append(icon('activities'));
  const heading=document.createElement('div');heading.className='act-heading';
  const title=document.createElement('h1');title.id='activityTitle';title.textContent=tr(section.title.vi,section.title.en);
  const subtitle=document.createElement('p');subtitle.className='act-subtitle';subtitle.textContent='';heading.append(title,subtitle);
  const actions=document.createElement('div');actions.className='act-header-actions';
  const help=document.createElement('button');help.type='button';help.className='act-help';help.hidden=true;help.append(document.createTextNode('?'));help.setAttribute('aria-label',tr('Cách chơi','How to play'));help.title=tr('Cách chơi','How to play');help.setAttribute('aria-controls','activityHelp');help.setAttribute('aria-expanded','false');
  const shrink=document.createElement('button');shrink.type='button';shrink.className='act-shrink';shrink.append(icon('minus',{size:20}));shrink.setAttribute('aria-label',tr('Thu nhỏ','Minimize'));shrink.title=tr('Thu nhỏ (Esc)','Minimize (Esc)');shrink.onclick=minimizeActivity;
  const exit=document.createElement('button');exit.type='button';exit.className='act-exit';exit.append(icon('close',{size:20}));exit.setAttribute('aria-label',tr('Rời hoạt động','Leave activity'));exit.title=tr('Rời hoạt động','Leave activity');exit.onclick=closeActivity;
  header.append(well,heading,actions,help,shrink,exit);
  const helpPanel=document.createElement('section');helpPanel.id='activityHelp';helpPanel.className='act-help-panel';helpPanel.hidden=true;helpPanel.setAttribute('aria-label',tr('Cách chơi','How to play'));
  let helpKey='',glyphShown='activities';
  const toggleHelp=value=>{helpPanel.hidden=!value;help.setAttribute('aria-expanded',String(value));};
  help.onclick=()=>toggleHelp(helpPanel.hidden);
  const body=document.createElement('div');body.className='act-body';dialog.append(header,helpPanel,body);document.body.append(dialog);
  current={dialog,game,focus,title,section,params:{...params},dispose:()=>section.unmount?.()};
  const view=current;
  current.unregister=game?.ui?.registerModal?.({isOpen:()=>dialog.open,close:minimizeActivity,blocking:true});
  dialog.addEventListener('cancel',event=>{event.preventDefault();minimizeActivity();});
  for(const name of ['keydown','keyup','pointerdown','pointermove','wheel'])dialog.addEventListener(name,event=>event.stopPropagation());
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();if(!helpPanel.hidden){toggleHelp(false);help.focus({preventScroll:true});}else minimizeActivity();}});
  dialog.addEventListener('pointerdown',event=>{
    if(event.target!==dialog)return;const r=dialog.getBoundingClientRect();
    if(event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>=r.top&&event.clientY<=r.bottom)return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.pcMotion==='reduce'||document.documentElement.dataset.motion==='reduced')return;
    shrink.animate?.([{transform:'scale(1)'},{transform:'scale(1.18)'},{transform:'scale(1)'}],{duration:320,easing:'ease-out'});
  });
  const context={lang:en?'en':'vi',solo:!game?.net?.online,game,net:game?.net,activityOverlay:true,close:closeActivity,
    openApp:(id,options)=>{closeActivity();openPhone(id,options);},
    overlay:{header:actions,
      setTitle:(text,sub,glyph='activities')=>{if(title.textContent!==text){title.textContent=text;dialog.setAttribute('aria-label',text);}if(subtitle.textContent!==(sub||''))subtitle.textContent=sub||'';if(glyphShown!==glyph){glyphShown=glyph;well.replaceChildren(icon(glyph));}},
      setHelp:lines=>{const key=lines.join('|');if(helpKey===key)return;helpKey=key;helpPanel.replaceChildren();const h=document.createElement('strong');h.textContent=tr('Cách chơi','How to play');const list=document.createElement('ul');for(const text of lines){const li=document.createElement('li');li.textContent=text;list.append(li);}helpPanel.append(h,list);help.hidden=!lines.length;},
      setExit:fn=>{exit.onclick=fn||closeActivity;},
      setParams:next=>Object.assign(view.params,next),
    },
  };
  dialog.showModal();
  try{section.mount(body,context,{...params,overlay:true});}
  catch(error){closeActivity();throw error;}
  shrink.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('hp3d:activity-open',{detail:{id:section.id,...params}}));
  return true;
}
