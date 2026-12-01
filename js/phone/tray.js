import {phoneLayout,nativePhoneLayout,appDetent,normalizeDetent,stepDetent,settleDetent,phoneInputBlocked,traySize,trayCameraOffset} from './tray-state.js';

// App bodies keep their mount across resizes, rotation and handle gestures.
export function createPhoneTray(host,game,{close,change,layoutChanged}={}) {
  const shell=host.querySelector('.phoneShell');
  const handle=document.createElement('button');handle.type='button';handle.id='phoneTrayHandle';handle.className='phoneTrayChrome';handle.dataset.coach='phone.tray';
  handle.innerHTML='<span class="phoneTrayGrip" aria-hidden="true"></span><span class="phoneTrayHint"></span>';
  shell.prepend(handle);
  const heading=document.createElement('header');heading.className='phoneTrayHomeHeader phoneTrayChrome';
  const title=document.createElement('h1');heading.append(title);handle.after(heading);
  const footer=document.createElement('footer');footer.className='phoneTrayFooter phoneTrayChrome';
  const stops=document.createElement('nav');stops.id='phoneDetents';footer.append(stops);shell.append(footer);
  const tr=(vi,en)=>document.documentElement.lang==='en'?en:vi;
  let layout='desktop',detent='closed',portrait='half',drag=null,savedView=null,ownsView=false,viewport,suppressClick=false;
  const native=()=>nativePhoneLayout(layout);
  const deviceLayout=()=>phoneLayout({touch:game?.isTouch?.()||document.body.classList.contains('touch')||matchMedia('(pointer:coarse)').matches,fine:matchMedia('(pointer:fine)').matches&&!matchMedia('(pointer:coarse)').matches,width:innerWidth,height:innerHeight});

  function camera(size) {
    const cam=game?.camera;if(!cam?.setViewOffset)return;
    if(native()&&!host.hidden&&detent!=='closed'){
      if(!ownsView){savedView=cam.view?{...cam.view}:null;ownsView=true;}
      const offset=trayCameraOffset(layout,detent,size);
      cam.setViewOffset(innerWidth,innerHeight,offset.x,offset.y,innerWidth,innerHeight);
    }else if(ownsView){
      if(savedView?.enabled)cam.setViewOffset(savedView.fullWidth,savedView.fullHeight,savedView.offsetX,savedView.offsetY,savedView.width,savedView.height);
      else cam.clearViewOffset();
      ownsView=false;savedView=null;
    }
  }
  function geometry(size=traySize(layout,detent,viewport.width,viewport.height,viewport.safe)) {
    host.style.setProperty('--phone-tray-size',size+'px');
    document.body.style.setProperty('--phone-tray-top',(viewport.height-size)+'px');
    camera(size);
  }
  function chrome() {
    title.textContent=tr('Điện thoại','Phone');
    const status=host.querySelector('.phoneTop');if(status){status.hidden=native();status.setAttribute('aria-hidden',String(native()));}
    if(native()){
      const label=detent==='full'?tr('Thu về nửa màn hình','Use half screen'):tr('Mở toàn màn hình','Use full screen');
      handle.setAttribute('aria-label',label);handle.setAttribute('aria-expanded',String(detent==='full'));handle.title=label;
      title.hidden=true;stops.remove();
    }else{
      // Preserve the hidden desktop/tablet chrome as well as its visible shell.
      title.hidden=false;handle.removeAttribute('aria-expanded');
      const labels={peek:tr('Liếc','Peek'),half:tr('Nửa','Half'),full:tr('Đầy','Full')};
      handle.setAttribute('aria-label',tr('Kéo để đổi nấc khay: ','Drag to resize tray: ')+(labels[detent]||''));
      handle.title=tr('Kéo lên để mở, kéo xuống để cất','Drag up to open, down to close');
      handle.querySelector('.phoneTrayHint').textContent=labels[detent]||'';
      stops.setAttribute('aria-label',tr('Nấc khay','Tray size'));stops.replaceChildren();
      if(!stops.parentNode)footer.append(stops);
      for(const [id,text] of Object.entries(labels)){
        const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.detent=id;b.dataset.coach='phone.tray.'+id;b.setAttribute('aria-pressed',String(detent===id));b.onclick=()=>set(id);stops.append(b);
      }
    }
    host.dataset.phoneLayout=layout;host.dataset.detent=detent;host.classList.toggle('phoneNative',native());
    if(native())host.setAttribute('data-hud','');else host.removeAttribute('data-hud');
    host.setAttribute('aria-modal',String(native()?phoneInputBlocked(layout,detent):true));
    if(game?.pState)game.pState.phoneOpen=!host.hidden&&(!native()||phoneInputBlocked(layout,detent));
  }
  function set(next,{notify=true}={}) {
    next=normalizeDetent(next,layout);
    if(next==='closed'){close();return;}
    const previous=detent;detent=next;if(layout==='portrait')portrait=next;
    chrome();geometry();
    if(notify&&previous!==next)change?.({layout,detent,blocked:phoneInputBlocked(layout,detent)});
  }
  function cancelDrag(){
    if(!drag)return;
    drag=null;host.classList.remove('phoneTrayDragging');host.style.removeProperty('--phone-drag-x');
  }
  function reflow() {
    const next=deviceLayout(),changed=next!==layout;
    if(changed)cancelDrag();
    layout=next;
    const view=window.visualViewport,height=Math.min(innerHeight,view?.height||innerHeight),keyboard=Math.max(0,innerHeight-height-(view?.offsetTop||0));
    host.style.setProperty('--phone-viewport-height',height+'px');host.style.setProperty('--phone-keyboard-bottom',keyboard+'px');
    const css=getComputedStyle(host);
    viewport={width:innerWidth,height,safe:{top:parseFloat(css.getPropertyValue('--phone-safe-top'))||0}};
    if(changed)detent=!host.hidden&&native()?(layout==='portrait'?portrait:'half'):'closed';
    chrome();geometry();
    if(changed){if(layout==='landscape')heading.after(footer);else shell.append(footer);layoutChanged?.();change?.({layout,detent,blocked:phoneInputBlocked(layout,detent)});}
  }
  handle.onclick=()=>{if(suppressClick){suppressClick=false;return;}set(detent==='full'?'half':'full');};
  handle.onkeydown=e=>{
    const dir=e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0;
    if(!dir)return;e.preventDefault();e.stopPropagation();set(stepDetent(detent,dir,layout));
  };
  function start(e) {
    if(drag||e.button>0||e.isPrimary===false)return;
    const grip=e.currentTarget===handle;
    if(grip?layout!=='portrait':layout!=='landscape'||e.target.closest('button'))return;
    suppressClick=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),size:traySize(layout,detent,viewport.width,viewport.height,viewport.safe)};
    e.currentTarget.setPointerCapture(e.pointerId);host.classList.add('phoneTrayDragging');
  }
  function delta(e){return layout==='portrait'?drag.y-e.clientY:drag.x-e.clientX;}
  function move(e) {
    if(!drag||drag.id!==e.pointerId)return;
    const amount=delta(e);
    if(layout==='portrait')geometry(Math.max(0,Math.min(traySize(layout,'full',viewport.width,viewport.height,viewport.safe),drag.size+amount)));
    else{
      const shift=Math.max(0,Math.min(drag.size,-amount));
      host.style.setProperty('--phone-drag-x',shift+'px');camera(drag.size-shift);
    }
  }
  function finish(e,cancel=false) {
    if(!drag||drag.id!==e.pointerId)return;
    const amount=delta(e),velocity=amount/Math.max(80,performance.now()-drag.at);
    const horizontal=layout!=='landscape'||Math.abs(amount)>Math.abs(e.clientY-drag.y);
    cancelDrag();
    if(cancel||!horizontal||Math.abs(amount)<=8){geometry();return;}
    suppressClick=true;set(settleDetent({layout,detent,delta:amount,velocity,...viewport}));
  }
  for(const node of [handle,heading]){
    node.onpointerdown=start;node.onpointermove=move;node.onpointerup=finish;
    node.onpointercancel=e=>finish(e,true);node.onlostpointercapture=e=>finish(e,true);
  }
  host.addEventListener('focusin',e=>{
    if(layout==='portrait'&&e.target.matches('.social-composer input,.social-composer textarea,[contenteditable="true"]'))set('full');
  });
  window.addEventListener('resize',reflow);window.visualViewport?.addEventListener('resize',reflow);window.visualViewport?.addEventListener('scroll',reflow);
  new MutationObserver(()=>{if(deviceLayout()!==layout)reflow();}).observe(document.body,{attributes:true,attributeFilter:['class']});
  new MutationObserver(chrome).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  reflow();
  return {
    get native(){return native();},get layout(){return layout;},get detent(){return detent;},get blocked(){return !host.hidden&&phoneInputBlocked(layout,detent);},
    heading,footer,
    open(id){if(native()&&detent==='closed')set(appDetent(id),{notify:false});else{chrome();geometry();}},
    close(){cancelDrag();detent='closed';portrait='half';chrome();camera(0);document.body.style.removeProperty('--phone-tray-top');},
    set,
  };
}
