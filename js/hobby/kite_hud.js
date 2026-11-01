import {bindActivityInput} from '../ui3/activity-overlay.js';
import {icon as uiIcon} from '../ui3/icon.js';
import {KITE_WMIN} from '../shared/kite.js';
const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
const notices={weather:['Trời đổi, thu diều','Weather changed · packing kite'],landed:['Diều đã hạ · gỡ diều','Kite landed · gathering line'],tangled:['Vướng rồi · gỡ diều','Tangled · gathering the kite'],cooldown:['Đợi 5 giây rồi thả lại','Wait 5 seconds before relaunching'],lease:['Mất kết nối · thu diều','Connection lost · packing kite']};
let noticeTimer=null,noticeNode=null;
export function clearKiteNotice(){clearTimeout(noticeTimer);noticeTimer=null;noticeNode?.remove();noticeNode=null;}
export function kiteNotice(game,reason){
  const text=notices[reason];if(!text)return;
  const message=tr(text[0],text[1]),glyph=reason==='cooldown'?'info':'warning';
  if(!game.isTouch?.()){game.ui.toast(message,2600,{icon:glyph});return;}
  // Kite owns this one phone lane; a paused global "Đang tải…" FIFO cannot swallow it.
  clearKiteNotice();noticeNode=node('div','kite-notice');noticeNode.id='kiteNotice';noticeNode.setAttribute('role','status');
  noticeNode.append(uiIcon(glyph,{size:20}),node('span','',message));document.body.append(noticeNode);
  noticeTimer=setTimeout(clearKiteNotice,2600);
}
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function icon(name){const s=node('span','kite-icon');s.setAttribute('aria-hidden','true');s.style.setProperty('--kite-icon','url("'+new URL('../../assets/uikit/activities/ic-'+name+'-24.svg',import.meta.url).href+'")');return s;}
function chevron(left){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),path=document.createElementNS('http://www.w3.org/2000/svg','path');
  for(const [key,value] of Object.entries({width:26,height:26,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':1.75,'stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))svg.setAttribute(key,value);
  path.setAttribute('d',left?'M15 6l-6 6 6 6':'M9 6l6 6-6 6');svg.append(path);return svg;
}
function bindKiteHold(button,activate,options){
  bindActivityInput(button,activate,options);
  const down=button.onpointerdown,up=button.onpointerup,cancel=button.onpointercancel,blur=button.onblur;
  let pointer=null,touch=false;
  button.onpointerdown=e=>{
    if(e.button!==0||button.disabled||pointer!==null)return;
    pointer=e.pointerId;touch=e.pointerType==='touch';
    // Focusing the second thumb's button would blur and release the first hold.
    if(touch){e.preventDefault();button.setPointerCapture?.(pointer);activate(e);}else down(e);
  };
  const finish=e=>{if(pointer===null||e.pointerId!==pointer)return;pointer=null;if(touch)options.release();else up(e);};
  button.onpointerup=e=>{finish(e);up(e);};button.onpointercancel=e=>{finish(e);cancel(e);};
  button.onblur=()=>{if(pointer!==null){pointer=null;options.release();}blur();};
  window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
  return {cancel(){if(pointer!==null)finish({pointerId:pointer});blur();},dispose(){window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);}};
}
export function createKiteHud(spot,onEnd,input){
  const holds=[],bindHold=(...args)=>holds.push(bindKiteHold(...args));
  const root=node('section');root.id='kiteHud';root.dataset.hud='';root.dataset.hobby='kite';root.setAttribute('aria-label',tr('Thả diều','Kite flying'));
  const exit=node('button','kite-exit',tr('Thu diều','Pack kite'));exit.type='button';exit.prepend(icon('tha-dieu'));exit.addEventListener('click',onEnd);root.append(exit);
  const place=node('span','kite-place',document.documentElement.lang==='en'?spot.en:spot.vi);place.title=place.textContent;root.append(place);
  const strip=node('div','kite-strip');strip.setAttribute('role','status');strip.setAttribute('aria-live','off');root.append(strip);
  const values=[];
  for(const [label,ico] of [[tr('Gió','Wind'),'gio'],[tr('Cao','Height'),'do-cao'],[tr('Dây','Line'),'day-dieu']]){
    const cell=node('div','kite-stat'),title=node('span','kite-stat-label',label);title.prepend(icon(ico));
    const value=node('strong','kite-stat-value');cell.append(title,value);strip.append(cell);values.push(value);
  }
  const arrow=node('span','kite-wind-arrow','↑');arrow.setAttribute('aria-hidden','true');strip.children[0].firstChild.append(arrow);
  const warning=node('span','kite-warning');warning.hidden=true;warning.setAttribute('role','status');root.append(warning);
  const controls=node('div','kite-controls');root.append(controls);
  const pad=node('div','kite-pad'),wells=node('div','kite-steering'),left=node('button','kite-left'),right=node('button','kite-right');pad.dataset.hud='';pad.setAttribute('role','group');pad.setAttribute('aria-label',tr('Kéo ngang để lái diều','Drag sideways to steer the kite'));
  left.type=right.type='button';left.setAttribute('aria-label',tr('Lái trái','Steer left'));right.setAttribute('aria-label',tr('Lái phải','Steer right'));
  left.append(chevron(true));right.append(chevron(false));wells.append(left,right);pad.append(wells,node('span','kite-pad-caption',tr('Lái','Steer')),node('kbd','','A · D'));controls.append(pad);
  left.setAttribute('aria-pressed','false');right.setAttribute('aria-pressed','false');
  bindHold(left,()=>{input.steer=-1;left.setAttribute('aria-pressed','true');},{release:()=>{input.steer=0;left.setAttribute('aria-pressed','false');left.blur();}});
  bindHold(right,()=>{input.steer=1;right.setAttribute('aria-pressed','true');},{release:()=>{input.steer=0;right.setAttribute('aria-pressed','false');right.blur();}});
  let pointer=null,startX=0;
  pad.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();pointer=e.pointerId;startX=e.clientX;pad.setPointerCapture(pointer);});
  pad.addEventListener('pointermove',e=>{if(e.pointerId===pointer&&Math.abs(e.clientX-startX)>8)input.steer=Math.max(-1,Math.min(1,(e.clientX-startX)/40));});
  const clearPad=()=>{input.steer=0;pointer=null;left.blur();right.blur();};
  pad.addEventListener('pointerup',clearPad);pad.addEventListener('pointercancel',clearPad);pad.addEventListener('lostpointercapture',clearPad);
  pad.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();input.steer=e.key==='ArrowLeft'?-1:1;}});pad.addEventListener('keyup',clearPad);
  const pay=node('button','kite-pay'),reel=node('button','kite-reel');pay.type=reel.type='button';
  pay.setAttribute('aria-label',tr('Giữ để nhả dây','Hold to let out line'));reel.setAttribute('aria-label',tr('Giữ để thu dây','Hold to reel in'));
  pay.append(icon('tha-day'),node('span','',tr('Nhả dây','Let out')),node('kbd','','W'));
  reel.append(icon('cuon-day'),node('span','',tr('Thu dây','Reel in')),node('kbd','','S'));reel.dataset.coach='life.kite.fly';
  bindHold(pay,()=>{input.pay=1;pay.setAttribute('aria-pressed','true');},{release:()=>{input.pay=0;pay.setAttribute('aria-pressed','false');pay.blur();}});bindHold(reel,()=>{input.reel=1;reel.setAttribute('aria-pressed','true');},{release:()=>{input.reel=0;reel.setAttribute('aria-pressed','false');reel.blur();}});controls.append(pay,reel);
  const reset=()=>{for(const hold of holds)hold.cancel();input.pay=0;input.reel=0;pay.blur();reel.blur();clearPad();};window.addEventListener('blur',reset);
  document.body.append(root);document.body.classList.add('kite-active');
  const metres=Array.from({length:121},(_,i)=>i+' m'),speeds=Array.from({length:251},(_,i)=>(i/10).toFixed(1)+' m/s');
  const angles=Array.from({length:360},(_,i)=>'rotate('+i+'deg)');
  const warnings={stall:tr('Gió yếu · thu dây để nâng','Light wind · reel in to climb'),falling:tr('Diều rơi · thu dây','Falling · reel in'),launch:tr('Nhả dây để lên cao','Let out line to climb')};
  let age=1,lastH=-1,lastL=-1,lastW=-1,lastA=-1,lastMode='',idle=0,faded=false,warningHold=0;
  // @frame
  function update(s,wind,dt,steer,lineInput){
    age+=dt;idle=steer||lineInput?0:idle+dt;
    warningHold=s.windWarning||s.W<KITE_WMIN&&s.lowTime>.2?1.5:Math.max(0,warningHold-dt);
    const mode=warningHold>0&&s.mode!=='falling'?'stall':s.mode;
    const dim=idle>6&&!warnings[mode];if(dim!==faded){strip.classList.toggle('kite-idle',dim);faded=dim;}
    if(age<.125)return;age=0;
    const h=Math.max(0,Math.min(120,Math.round(s.altitude))),l=Math.round(s.L),w=Math.max(0,Math.min(250,Math.round(wind.ms*10)));
    const a=(Math.round(Math.atan2(wind.dx,-wind.dz)*180/Math.PI)+360)%360;
    if(h!==lastH){values[1].textContent=metres[h];lastH=h;}if(l!==lastL){values[2].textContent=metres[l];lastL=l;}
    if(w!==lastW){values[0].textContent=speeds[w];lastW=w;}if(a!==lastA){arrow.style.transform=angles[a];lastA=a;}
    if(mode!==lastMode){warning.textContent=warnings[mode]||'';warning.hidden=!warnings[mode];lastMode=mode;}
  }
  // @endframe
  function remove(){reset();for(const hold of holds)hold.dispose();window.removeEventListener('blur',reset);root.remove();document.body.classList.remove('kite-active');}
  return {root,update,remove};
}
