import {phoneLayout,nativePhoneLayout,appDetent,normalizeDetent,stepDetent,settleDetent,phoneInputBlocked,traySize,trayCameraOffset} from './tray-state.js';

// All layout/projection writes happen on opening, resize or pointer events.
// App bodies and their mount lifetimes are independent of a tray's detent.
export function createPhoneTray(host,game,{close,change,layoutChanged}={}) {
  const shell=host.querySelector('.phoneShell');
  const handle=document.createElement('button');handle.type='button';handle.id='phoneTrayHandle';handle.className='phoneTrayChrome';handle.dataset.coach='phone.tray';
  handle.innerHTML='<span class="phoneTrayGrip" aria-hidden="true"></span><span class="phoneTrayHint"></span>';
  shell.prepend(handle);
  const heading=document.createElement('header');heading.className='phoneTrayHomeHeader phoneTrayChrome';
  const title=document.createElement('h1');title.textContent='';heading.append(title);handle.after(heading);
  const footer=document.createElement('footer');footer.className='phoneTrayFooter phoneTrayChrome';
  const stops=document.createElement('nav');stops.id='phoneDetents';footer.append(stops);shell.append(footer);
  let layout='desktop',detent='closed',routeId=null,drag=null,savedView=null,ownsView=false,viewport,suppressClick=false;
  const native=()=>nativePhoneLayout(layout);
  const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
  const names=()=>layout==='landscape'?{half:tr('Hẹp','Narrow'),full:tr('Rộng','Wide')}:{peek:tr('Liếc','Peek'),half:tr('Nửa','Half'),full:tr('Đầy','Full')};
  function camera(size) {
    const cam=game?.camera;if(!cam?.setViewOffset)return;
    if(native()&&!host.hidden&&detent!=='closed'){
      if(!ownsView){savedView=cam.view?{...cam.view}:null;ownsView=true;}
      const offset=trayCameraOffset(layout,detent,size);
      cam.setViewOffset(innerWidth,innerHeight,offset.x,offset.y,innerWidth,innerHeight);
    }else if(ownsView){
      if(savedView?.enabled)cam.setViewOffset(savedView.fullWidth,savedView.fullHeight,savedView.offsetX,savedView.offsetY,savedView.width,savedView.height);
      else cam.clearViewOffset();ownsView=false;savedView=null;
    }
  }
  function geometry(size) {
    if(size===undefined)size=traySize(layout,detent,viewport.width,viewport.height,viewport.safe);
    host.style.setProperty('--phone-tray-size',size+'px');
    // This one variable moves only the idle joystick above the portrait tray.
    document.body.style.setProperty('--phone-tray-top',(viewport.height-size)+'px');
    camera(size);
  }
  function chrome() {
    const labels=names();title.textContent=tr('Điện thoại','Phone');
    const status=host.querySelector('.phoneTop');if(status){status.hidden=native();status.setAttribute('aria-hidden',String(native()));}
    handle.setAttribute('aria-label',tr('Kéo để đổi nấc khay: ','Drag to resize tray: ')+(labels[detent]||''));
    handle.title=tr('Kéo lên để mở, kéo xuống để cất','Drag up to open, down to close');
    handle.querySelector('.phoneTrayHint').textContent=labels[detent]||'';
    stops.setAttribute('aria-label',tr('Nấc khay','Tray size'));stops.replaceChildren();
    for(const [id,text] of Object.entries(labels)){
      const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.detent=id;b.dataset.coach='phone.tray.'+id;b.setAttribute('aria-pressed',String(detent===id));b.onclick=()=>set(id);stops.append(b);
    }
    host.dataset.phoneLayout=layout;host.dataset.detent=detent;host.classList.toggle('phoneNative',native());
    if(native())host.setAttribute('data-hud','');else host.removeAttribute('data-hud');
    host.setAttribute('aria-modal',String(native()?phoneInputBlocked(layout,detent):true));
    if(game?.pState)game.pState.phoneOpen=!host.hidden&&(!native()||phoneInputBlocked(layout,detent));
  }
  function set(next,{notify=true}={}) {
    next=normalizeDetent(next,layout);
    if(next==='closed'){close();return;}
    const previous=detent;detent=next;chrome();geometry();
    if(notify&&previous!==next)change?.({layout,detent,blocked:phoneInputBlocked(layout,detent)});
  }
  function reflow() {
    const next=phoneLayout({touch:game?.isTouch?.()||document.body.classList.contains('touch')||matchMedia('(pointer:coarse)').matches,width:innerWidth,height:innerHeight});
    const changed=next!==layout;layout=next;
    const view=window.visualViewport,height=Math.min(innerHeight,view?.height||innerHeight),keyboard=Math.max(0,innerHeight-height-(view?.offsetTop||0));
    host.style.setProperty('--phone-viewport-height',height+'px');host.style.setProperty('--phone-keyboard-bottom',keyboard+'px');
    // env() values are resolved by CSS; no device-name or guessed notch sizes.
    const css=getComputedStyle(host);
    viewport={width:innerWidth,height,safe:{top:parseFloat(css.getPropertyValue('--phone-safe-top'))||0}};
    detent=normalizeDetent(detent,layout);if(changed&&native()&&!host.hidden&&detent==='closed')detent=appDetent(routeId);chrome();geometry();
    if(changed){layoutChanged?.();change?.({layout,detent,blocked:phoneInputBlocked(layout,detent)});}
  }
  handle.onclick=()=>{if(suppressClick){suppressClick=false;return;}set(stepDetent(detent,detent==='full'?-1:1,layout));};
  handle.onkeydown=e=>{
    const dir=['ArrowUp','ArrowLeft'].includes(e.key)?1:['ArrowDown','ArrowRight'].includes(e.key)?-1:0;
    if(!dir)return;e.preventDefault();e.stopPropagation();set(stepDetent(detent,dir,layout));
  };
  handle.onpointerdown=e=>{
    if(!native()||e.button>0)return;e.preventDefault();suppressClick=false;
    drag={id:e.pointerId,start:layout==='portrait'?e.clientY:e.clientX,at:performance.now(),size:traySize(layout,detent,viewport.width,viewport.height,viewport.safe),moved:false};
    handle.setPointerCapture(e.pointerId);host.classList.add('phoneTrayDragging');
  };
  handle.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const delta=drag.start-(layout==='portrait'?e.clientY:e.clientX);drag.moved||=Math.abs(delta)>8;
    geometry(Math.max(0,Math.min(traySize(layout,'full',viewport.width,viewport.height,viewport.safe),drag.size+delta)));
  };
  const finish=(e,cancel=false)=>{
    if(!drag||drag.id!==e.pointerId)return;
    const current=drag;drag=null;host.classList.remove('phoneTrayDragging');
    if(cancel){geometry();return;}
    const delta=current.start-(layout==='portrait'?e.clientY:e.clientX);
    if(current.moved){suppressClick=true;set(settleDetent({layout,detent,delta,velocity:delta/Math.max(80,performance.now()-current.at),...viewport}));
    }else{geometry();}
  };
  handle.onpointerup=e=>finish(e);handle.onpointercancel=e=>finish(e,true);
  host.addEventListener('focusin',e=>{
    // Typing needs the keyboard room of Full/Wide. Reading/quick phrases keep Half.
    if(native()&&e.target.matches('.social-composer input,.social-composer textarea,[contenteditable="true"]'))set('full');
  });
  window.addEventListener('resize',reflow);window.visualViewport?.addEventListener('resize',reflow);window.visualViewport?.addEventListener('scroll',reflow);
  new MutationObserver(()=>{const next=phoneLayout({touch:game?.isTouch?.()||document.body.classList.contains('touch')||matchMedia('(pointer:coarse)').matches,width:innerWidth,height:innerHeight});if(next!==layout)reflow();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(chrome).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  reflow();
  return {
    get native(){return native();},get layout(){return layout;},get detent(){return detent;},get blocked(){return !host.hidden&&phoneInputBlocked(layout,detent);},
    heading,footer,stops,
    open(id){const changed=routeId!==id||host.hidden||detent==='closed';routeId=id;if(native()&&changed)set(appDetent(id),{notify:false});else{chrome();geometry();}},
    close(){detent='closed';routeId=null;chrome();camera(0);document.body.style.removeProperty('--phone-tray-top');},
    set,
  };
}
