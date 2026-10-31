import {bindActivityInput} from '../ui3/activity-overlay.js';
const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;}
function icon(name){const s=node('span','kite-icon');s.setAttribute('aria-hidden','true');s.style.setProperty('--kite-icon','url("'+new URL('../../assets/uikit/activities/ic-'+name+'-24.svg',import.meta.url).href+'")');return s;}
export function createKiteHud(spot,onEnd,input){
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
  const pad=node('button','kite-pad');pad.type='button';pad.dataset.hud='';pad.setAttribute('aria-label',tr('Kéo ngang để lái diều','Drag sideways to steer the kite'));
  pad.append(icon('lai'),node('span','',tr('Lái','Steer')),node('kbd','','A · D'));controls.append(pad);
  let pointer=null,startX=0;
  pad.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();pointer=e.pointerId;startX=e.clientX;pad.setPointerCapture(pointer);});
  pad.addEventListener('pointermove',e=>{if(e.pointerId===pointer)input.steer=Math.max(-1,Math.min(1,(e.clientX-startX)/40));});
  const clearPad=()=>{input.steer=0;pointer=null;};
  pad.addEventListener('pointerup',clearPad);pad.addEventListener('pointercancel',clearPad);pad.addEventListener('lostpointercapture',clearPad);
  pad.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();input.steer=e.key==='ArrowLeft'?-1:1;}});pad.addEventListener('keyup',clearPad);
  const pay=node('button','kite-pay'),reel=node('button','kite-reel');pay.type=reel.type='button';
  pay.setAttribute('aria-label',tr('Giữ để nhả dây','Hold to let out line'));reel.setAttribute('aria-label',tr('Giữ để thu dây','Hold to reel in'));
  pay.append(icon('tha-day'),node('span','',tr('Nhả dây','Let out')),node('kbd','','W'));
  reel.append(icon('cuon-day'),node('span','',tr('Thu dây','Reel in')),node('kbd','','S'));reel.dataset.coach='life.kite.fly';
  bindActivityInput(pay,()=>{input.pay=1;},{release:()=>{input.pay=0;}});bindActivityInput(reel,()=>{input.reel=1;},{release:()=>{input.reel=0;}});controls.append(pay,reel);
  const reset=()=>{input.pay=0;input.reel=0;clearPad();};window.addEventListener('blur',reset);window.addEventListener('pointerup',reset);window.addEventListener('pointercancel',reset);
  document.body.append(root);document.body.classList.add('kite-active');
  const metres=Array.from({length:121},(_,i)=>i+' m'),speeds=Array.from({length:251},(_,i)=>(i/10).toFixed(1)+' m/s');
  const angles=Array.from({length:360},(_,i)=>'rotate('+i+'deg)');
  const warnings={stall:tr('Gió yếu · thu dây để nâng','Light wind · reel in to climb'),falling:tr('Diều rơi · thu dây','Falling · reel in'),launch:tr('Nhả dây để lên cao','Let out line to climb')};
  let age=1,lastH=-1,lastL=-1,lastW=-1,lastA=-1,lastMode='',idle=0,faded=false;
  // @frame
  function update(s,wind,dt,steer,lineInput){
    age+=dt;idle=steer||lineInput?0:idle+dt;
    const dim=idle>6&&!warnings[s.mode];if(dim!==faded){strip.classList.toggle('kite-idle',dim);faded=dim;}
    if(age<.125)return;age=0;
    const h=Math.max(0,Math.min(120,Math.round(s.altitude))),l=Math.round(s.L),w=Math.max(0,Math.min(250,Math.round(wind.ms*10)));
    const a=(Math.round(Math.atan2(wind.dx,-wind.dz)*180/Math.PI)+360)%360;
    if(h!==lastH){values[1].textContent=metres[h];lastH=h;}if(l!==lastL){values[2].textContent=metres[l];lastL=l;}
    if(w!==lastW){values[0].textContent=speeds[w];lastW=w;}if(a!==lastA){arrow.style.transform=angles[a];lastA=a;}
    if(s.mode!==lastMode){warning.textContent=warnings[s.mode]||'';warning.hidden=!warnings[s.mode];lastMode=s.mode;}
  }
  // @endframe
  function remove(){reset();window.removeEventListener('blur',reset);window.removeEventListener('pointerup',reset);window.removeEventListener('pointercancel',reset);root.remove();document.body.classList.remove('kite-active');}
  return {root,update,remove};
}
