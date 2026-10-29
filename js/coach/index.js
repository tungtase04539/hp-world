import { placeHint, edgePoint } from './layout.js';

export function createCoach({ document:doc = document, window:win = window, world = null, isTouch = () => matchMedia('(pointer:coarse)').matches } = {}) {
  const root=doc.createElement('div');root.id='coach-overlay';root.hidden=true;
  root.innerHTML='<div class="coach-ring"></div><div class="coach-tip" role="status"><span class="coach-hand" aria-hidden="true">☞</span><span class="coach-copy"></span></div><span class="coach-edge" aria-hidden="true">➤</span>';
  // A manual popover paints above native activity dialogs without changing
  // viewport coordinates or moving the hint into the dialog's scroll container.
  root.setAttribute('popover','manual');
  Object.assign(root.style,{margin:'0',padding:'0',border:'0',background:'transparent',overflow:'visible'});
  doc.body.append(root);
  let activity=doc.getElementById('activityOverlay');
  const raise=()=>{activity=doc.getElementById('activityOverlay');if(!root.hidden&&root.showPopover){root.hidePopover();root.showPopover();}};
  doc.addEventListener('hp3d:activity-open',raise);
  const ring=root.querySelector('.coach-ring'),tip=root.querySelector('.coach-tip'),copy=root.querySelector('.coach-copy'),edge=root.querySelector('.coach-edge');
  if(doc.body?.classList?.contains('touch')){
    const dismiss=doc.createElement('button');dismiss.type='button';dismiss.className='lean-coach-close';dismiss.textContent='×';dismiss.setAttribute('aria-label',doc.documentElement?.lang==='en'?'Dismiss hint':'Đóng gợi ý');
    dismiss.onclick=()=>{doc.querySelector('[data-coach="resident.later"]')?.click();clear();};tip.append(dismiss);
  }
  let current=null,frame=0,enabled=true,marked=null,lastText='',lastPaint=0;
  try { enabled=win.localStorage.getItem('hp3d.coach.enabled')!=='off'; } catch {}
  function visible(el) {
    return !!el && !el.closest('[hidden],[inert],[aria-hidden="true"]') && win.getComputedStyle(el).visibility!=='hidden' && el.getBoundingClientRect().width>0 && el.getBoundingClientRect().height>0;
  }
  function lookup(key) { return [...doc.querySelectorAll('[data-coach]')].find(el=>el.dataset.coach===key && visible(el)); }
  function resolve(target) {
    const rotate=doc.getElementById('rotateDismiss');if(visible(rotate))return rotate;
    if(['social.friend','social.group','social.party.chat'].includes(target)){const npc=lookup('social.npc.'+(target==='social.party.chat'?'chat':target.split('.').at(-1)));if(npc)return npc;}
    if(target==='quan.open'&&lookup('quan.name')&&!lookup('quan.name').value.trim())return lookup('quan.name');
    if(target==='quan.cook'){
      if(lookup('quan.prepare'))return lookup('quan.prepare');
      if(lookup('quan.cook')?.disabled)return lookup('quan.ingredients');
    }
    if(target==='home.place'&&lookup('home.place')?.disabled)return lookup('home.furniture');
    if(target==='home.place'&&lookup('home.item')?.value!=='home_plant'&&lookup('home.item'))return lookup('home.item');
    if(typeof target!=='string')return visible(target)?target:null;
    const exact=lookup(target);if(exact)return exact;
    if(doc.body?.classList?.contains('touch')&&(['hud.left','hud.top','hud.right'].includes(target)||[...doc.querySelectorAll('[data-coach]')].some(el=>el.dataset.coach===target&&el.closest('#hud-right'))))return lookup('hud.phone');
    if(target==='social.mic')return lookup('social.voice');
    if(target==='social.cohort')return lookup('app.resident-social')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target==='club.join')return lookup('app.club')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target==='social.group'||target==='social.party.chat')return lookup('social.party')||lookup('social.desk');
    if(target==='social.friend')return lookup('social.friends')||lookup('social.players')||resolve('social.chat');
    const hidden=[...doc.querySelectorAll('[data-coach]')].find(el=>el.dataset.coach===target);
    const group=hidden?.closest('.hud-group');
    if(group){const toggle=group.querySelector('.hud-toggle');if(visible(toggle))return toggle;}
    if(target==='app.photo'&&(lookup('photo.camera')||lookup('photo.open')))return lookup('photo.camera')||lookup('photo.open');
    if(target.startsWith('app.'))return lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target.startsWith('home.'))return lookup('home.decorate')||lookup('app.home')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target.startsWith('quan.'))return lookup('quan.prepare')||lookup('quan.ingredients')||lookup('app.quan')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target==='quest.photo')return lookup('photo.camera')||lookup('photo.save')||lookup('quest.menu')||lookup('hud.right')||(doc.body?.classList?.contains('touch')?lookup('hud.phone'):null);
    if(target.startsWith('wallet.')){const app=lookup('app.wallet');if(app)return app;const tab=lookup('wallet.shop');if(tab)return tab;return lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');}
    if(target==='map.route')return lookup('map.result')||lookup('map.search');
    if(target==='life.checkin')return lookup('life.checkin.route')||lookup('life.checkin.tab')||lookup('activity.thu-vui')||lookup('app.activities')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target.startsWith('life.cafe.'))return lookup('life.cafe.view')||lookup('activity.activities')||lookup('app.activities')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(target.startsWith('quest.job.'))return lookup('quest.menu')||lookup('hud.right')||(doc.body?.classList?.contains('touch')?lookup('hud.phone'):null);
    if(target==='contact.moto'||target.startsWith('contact.'))return lookup('app.contacts')||lookup(doc.getElementById('phone')?.hidden===false?'phone.back':'hud.phone');
    if(hidden?.closest('#phone'))return lookup('hud.phone');
    return lookup('hud.restore');
  }
  function unmark(){marked?.classList.remove('coach-target');marked=null;}
  function tick(){
    if(!current||!enabled)return;
    frame=win.requestAnimationFrame(tick);
    const now=win.performance?.now?.()??Date.now();if(now-lastPaint<100)return;lastPaint=now;
    const viewport=win.visualViewport, width=viewport?.width||win.innerWidth,height=viewport?.height||win.innerHeight,ox=viewport?.offsetLeft||0,oy=viewport?.offsetTop||0;
    root.style.left=ox+'px';root.style.top=oy+'px';root.style.width=width+'px';root.style.height=height+'px';
    let rect=null,el=null;edge.hidden=true;
    const rotate=doc.getElementById('rotateDismiss'),dialogue=doc.getElementById('dialogue');
    if(visible(rotate)){el=rotate;const r=el.getBoundingClientRect();rect={left:r.left-ox,top:r.top-oy,bottom:r.bottom-oy,width:r.width,height:r.height};}
    else if(visible(dialogue)){el=dialogue;const r=el.getBoundingClientRect();rect={left:r.left-ox,top:r.top-oy,bottom:r.bottom-oy,width:r.width,height:r.height};}
    else if(current.options.world){
      const p=world?.project?.(current.target);
      if(p){
        if(p.behind||p.x < -1||p.x>1||p.y < -1||p.y>1||p.z>1){const q=edgePoint(p,width,height);if(q){edge.hidden=false;edge.style.left=q.x+'px';edge.style.top=q.y+'px';edge.style.transform=`translate(-50%,-50%) rotate(${q.angle}deg)`;rect={left:q.x-12,top:q.y-12,bottom:q.y+12,width:24,height:24};}}
        else rect={left:(p.x+1)*width/2-18,top:(1-p.y)*height/2-18,bottom:(1-p.y)*height/2+18,width:36,height:36};
      }
    } else {el=resolve(current.target);if(el){const r=el.getBoundingClientRect();rect={left:r.left-ox,top:r.top-oy,bottom:r.bottom-oy,width:r.width,height:r.height};}}
    // A street lesson stays pending while the phone is in use. Only phone
    // targets (or the active rotate/dialogue prompt) may cover its controls.
    if(visible(doc.getElementById('phone'))&&!el?.closest?.('#phone')&&!visible(rotate)&&!visible(dialogue)){rect=null;el=null;edge.hidden=true;}
    if(activity?.open&&!el?.closest?.('#activityOverlay')){rect=null;el=null;edge.hidden=true;}
    if(marked!==el){unmark();marked=el;marked?.classList.add('coach-target');}
    root.hidden=!rect;
    if(root.showPopover){if(rect&&!root.matches(':popover-open'))root.showPopover();else if(!rect)root.hidePopover();}
    if(rect){
      const opts=current.options,rotating=el?.id==='rotateDismiss',talking=el?.id==='dialogue',key=rotating?null:talking?'E':el?.getAttribute('aria-keyshortcuts')||opts.key, text=String(rotating?(doc.documentElement?.lang==='en'?'Keep playing in portrait, or rotate to landscape.':'Chơi màn hình dọc, hoặc xoay ngang nhé.'):talking?(doc.documentElement?.lang==='en'?'Continue the conversation.':'Bấm để nghe tiếp nhé.'):opts.text||(doc.documentElement?.lang==='en'?'Tap here.':'Nhấn vào đây nhé.')).slice(0,200)+(key?` · ${isTouch()?(doc.documentElement?.lang==='en'?'Tap':'Chạm'):key}`:'');
      if(text!==lastText){copy.textContent=text;lastText=text;}
      root.classList.toggle('coach-pulse',opts.pulse!==false);root.classList.toggle('coach-dim',opts.dim===true&&!opts.world&&!activity?.open);
      Object.assign(ring.style,{left:rect.left-5+'px',top:rect.top-5+'px',width:rect.width+10+'px',height:rect.height+10+'px'});
      const q=placeHint(rect,width,height,Math.min(280,width-24),tip.offsetHeight||88);
      Object.assign(tip.style,{left:q.x+'px',top:q.y+'px',width:q.width+'px'});
      tip.classList.toggle('coach-above',!q.below);
    }
  }
  function clear(){win.cancelAnimationFrame(frame);frame=0;current=null;root.hidden=true;root.hidePopover?.();unmark();world?.clear?.();}
  return {
    point(target,options={}){clear();current={target,options};if(options.world&&enabled)world?.point?.(target);if(enabled)tick();},
    clear,
    setEnabled(value){if(enabled===(value===true))return;enabled=value===true;try{win.localStorage.setItem('hp3d.coach.enabled',enabled?'on':'off');}catch{}if(!enabled){win.cancelAnimationFrame(frame);root.hidden=true;root.hidePopover?.();unmark();world?.clear?.();}else if(current){if(current.options.world)world?.point?.(current.target);tick();}},
    get enabled(){return enabled;},
    get target(){return current?.target??null;},
    destroy(){clear();doc.removeEventListener('hp3d:activity-open',raise);root.remove();},
  };
}
