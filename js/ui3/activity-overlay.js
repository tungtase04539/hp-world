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

let current=null,blocked=false,gateObserver=null;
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
  if(!current)return;
  const view=current;current=null;
  view.dispose?.();view.unregister?.();view.dialog.close();view.dialog.remove();
  view.game?.releaseKeys?.();
  if(view.focus?.isConnected)view.focus.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('hp3d:activity-close'));
}
export function showActivity(section,params={},game) {
  if(activityBlocked())return false;
  watchActivityGate();
  closeActivity();
  const focus=document.activeElement;
  closePhone();game?.releaseKeys?.();
  if(!document.getElementById('activity-overlay-css')){
    const css=document.createElement('link');css.id='activity-overlay-css';css.rel='stylesheet';
    css.href=new URL('../../css/ui3/activity-overlay.css',import.meta.url).href;document.head.append(css);
  }
  const en=document.documentElement.lang==='en',tr=(vi,eng)=>en?eng:vi;
  const dialog=document.createElement('dialog');dialog.className='act-overlay';dialog.id='activityOverlay';
  dialog.dataset.activity=section.id;dialog.setAttribute('aria-labelledby','activityTitle');
  const header=document.createElement('header');header.className='act-header';
  const well=document.createElement('span');well.className='act-well';well.append(icon('activities'));
  const heading=document.createElement('div');heading.className='act-heading';
  const title=document.createElement('h1');title.id='activityTitle';title.textContent=tr(section.title.vi,section.title.en);
  const subtitle=document.createElement('p');subtitle.className='act-subtitle';subtitle.textContent=tr('Cùng vui giữa phố','Enjoy the city together');heading.append(title,subtitle);
  const actions=document.createElement('div');actions.className='act-header-actions';
  const shrink=document.createElement('button');shrink.type='button';shrink.className='act-shrink';shrink.append(icon('chevron-down',{size:20}),document.createTextNode(tr('Thu nhỏ','Minimize')));shrink.onclick=closeActivity;
  header.append(well,heading,actions,shrink);
  const body=document.createElement('div');body.className='act-body';dialog.append(header,body);document.body.append(dialog);
  current={dialog,game,focus,dispose:()=>section.unmount?.()};
  current.unregister=game?.ui?.registerModal?.({isOpen:()=>dialog.open,close:closeActivity,blocking:true});
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeActivity();});
  for(const name of ['keydown','keyup','pointerdown','pointermove','wheel'])dialog.addEventListener(name,event=>event.stopPropagation());
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closeActivity();}});
  const context={lang:en?'en':'vi',solo:!game?.net?.online,game,net:game?.net,activityOverlay:true,close:closeActivity,
    openApp:(id,options)=>{closeActivity();openPhone(id,options);},
    overlay:{header:actions,setTitle:(text,sub,glyph='activities')=>{title.textContent=text;dialog.setAttribute('aria-label',text);subtitle.textContent=sub||'';well.replaceChildren(icon(glyph));}},
  };
  dialog.showModal();
  try{section.mount(body,context,{...params,overlay:true});}
  catch(error){closeActivity();throw error;}
  shrink.focus({preventScroll:true});
  document.dispatchEvent(new CustomEvent('hp3d:activity-open',{detail:{id:section.id,...params}}));
  return true;
}
