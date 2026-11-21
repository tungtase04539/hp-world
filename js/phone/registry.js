// Phone navigation owns no remote state or gameplay authority.
import {icon} from '../ui3/icon.js';
import {PHONE_APPS,PHONE_GROUPS,resolvePhoneRoute,phoneRouteController} from './routes.js';
import {createShellScope,renderPhoneTabs,renderHeaderAction} from './chrome.js';
import {renderPhoneHome,phoneGameClock} from './home.js';
import {readPhoneSummary} from './summary.js';
import {createPhoneTray} from './tray.js';
import {createTouchNavigation,bindTouchHistory,touchTabFor} from './touch-tabs.js';
import {makeTouchTabs,renderTouchHome,touchRouteController,touchShortcut,updateObjectiveCard,updateTouchMap} from './touch-home.js';
import {readSoloFunds} from '../interior/solo-shop.js';
import {isPhoneKeyBlocked} from '../ui/phone_key_guard.js';
const apps=new Map(),pendingBadges=new Map(),listeners=new Map(),notices=[],lastTabs=new Map();
let host,screen,home,title,subtitle,banner,tabBar,actionButton,appHeader,tray,active=null,activeRoute=null,scope=null,backHandler=null,game=null,returnFocus;
let releaseKeys=()=>{},syncStatus=()=>{},objective={},talent=null,stampTotal=null,renderQueued=false;
let summary={},summaryAt=0,summaryPending=false,summaryVersion=0;
const navigation=createTouchNavigation();
let sections,walletValue,syncHistory=()=>{};
const solo=()=>!game?.net?.online;
const lang=()=>document.documentElement.lang==='en'?'en':'vi';
const tr=(vi,en)=>lang()==='en'?en:vi;
const label=app=>app.title?.[lang()]||app.title?.vi||app.id;
const emit=(event,detail={})=>{document.dispatchEvent(new CustomEvent('hp3d:phone-'+event,{detail}));for(const fn of listeners.get(event)||[])fn(detail);};
export function phoneKeyAction(e,visible){
  if(e.key==='Escape')return visible?'back':null;
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.isContentEditable)return null;
  const key=e.key?.toLowerCase();return key==='p'?'home':key==='m'?'map':key==='b'?'wardrobe':null;
}
export const onPhone=(event,fn)=>{if(!listeners.has(event))listeners.set(event,new Set());listeners.get(event).add(fn);return ()=>listeners.get(event)?.delete(fn);};
export function registerPhoneApp(app){
  if(!app||!/^[a-z][a-z0-9-]*$/.test(app.id)||typeof app.mount!=='function')throw new TypeError('Invalid phone app');
  apps.set(app.id,app);renderHome();
  return ()=>{if(apps.get(app.id)!==app)return;if(active===app)openPhone();apps.delete(app.id);renderHome();};
}
export function visiblePhoneApps(isSolo=solo()){
  const merged=PHONE_APPS.flatMap(app=>{
    const resolved=phoneRouteController(resolvePhoneRoute(app.id),apps,isSolo);
    return resolved?[{...resolved.app,...app}]:[];
  });
  const known=new Set([...PHONE_APPS.map(a=>a.id),...Object.values(PHONE_GROUPS).flat().map(([id])=>id)]);
  return [...merged,...[...apps.values()].filter(a=>!known.has(a.id)&&(!isSolo||a.solo===true)).sort((a,b)=>(a.order||0)-(b.order||0))];
}
function badgeCount(id){
  const ids=PHONE_GROUPS[id]?.map(([key])=>key)||[id];
  return ids.filter(key=>!solo()||apps.get(key)?.solo===true).reduce((n,key)=>n+(pendingBadges.get(key)||0)+(Number(apps.get(key)?.badge?.())||0),0);
}
function updateLauncher(){
  const launcher=document.getElementById('phoneLauncher');if(!launcher)return;
  const total=visiblePhoneApps().reduce((n,app)=>n+badgeCount(app.id),0);
  launcher.setAttribute('aria-label',(host.hidden?tr('Mở điện thoại','Open phone'):tr('Cất điện thoại','Put phone away'))+(total?' · '+total+' '+tr('thông báo','notifications'):''));
  let badge=launcher.querySelector('.phoneBadge');
  if(total){if(!badge){badge=document.createElement('b');badge.className='phoneBadge';badge.setAttribute('aria-hidden','true');launcher.append(badge);}badge.textContent=String(Math.min(total,99));}else badge?.remove();
}
function renderHome(){
  if(!home)return;updateLauncher();if(host.hidden)return;
  if(tray?.native){
    updateSections();
    if(!active)renderTouchHome(home,{tab:navigation.tab,apps,lang:lang(),solo:solo(),net:game?.net,game,objective,notices,open:openPhone,close:closePhone,notify,refresh:scheduleHome});
    return;
  }
  if(active)return;
  let streetNews=null;try{streetNews=game?.v2StreetNews?.rows?.(3)??null;}catch{/* Optional world presentation is unavailable. */}
  renderPhoneHome(home,{game,apps:visiblePhoneApps(),lang:lang(),objective,talent,stampTotal,summary,notices,open:openPhone,badge:badgeCount,native:tray?.native,streetNews});
  renderDock();
}
function scheduleHome(){if(renderQueued)return;renderQueued=true;queueMicrotask(()=>{renderQueued=false;renderHome();});}
async function refreshSummary(){
  if(solo()||summaryPending||Date.now()-summaryAt<15000)return;
  const owner=game.net.hudIdentity?.().playerId,version=++summaryVersion;summaryPending=true;summaryAt=Date.now();
  try{const next=await readPhoneSummary(game.net);if(version===summaryVersion&&!solo()&&game.net.hudIdentity?.().playerId===owner){summary={...summary,...next};scheduleHome();}}
  finally{if(version===summaryVersion)summaryPending=false;}
}
function renderDock(){
  const dock=host.querySelector('#phoneDock');dock.replaceChildren();
  if(tray?.native){dock.hidden=true;return;}
  for(const id of ['maps','messages','photo','settings']){
    const app=visiblePhoneApps().find(a=>a.id===id);if(!app)continue;
    const button=document.createElement('button');button.type='button';button.setAttribute('aria-label',label(app));button.dataset.app=id;
    const glyph=document.createElement('span');glyph.className='phoneDockIcon';glyph.append(icon(app.icon));
    const count=badgeCount(id);
    if(count>0){const badge=document.createElement('b');badge.className='phoneBadge';badge.textContent=String(Math.min(99,count));badge.setAttribute('aria-hidden','true');glyph.append(badge);button.setAttribute('aria-label',label(app)+' · '+count+' '+tr('thông báo','notifications'));}
    button.append(glyph);const text=document.createElement('span');text.textContent=label(app);button.append(text);button.onclick=()=>openPhone(id);dock.append(button);
  }
}
function updateSections(){
  if(!sections||!tray.native)return;
  const counts=new Map();
  for(const app of visiblePhoneApps()){
    const tab=touchTabFor(app.id);counts.set(tab,(counts.get(tab)||0)+badgeCount(app.id));
  }
  sections.update(navigation.tab,{lang:lang()},id=>counts.get(id)||0,home.hidden?screen:home);
}
function selectSection(id){
  const entry=navigation.select(id);
  if(!presentPhone(entry?.id,entry?.params,false)){navigation.select(id);presentPhone(null,null,false);}
  sections.nav.querySelector('#phone-section-'+id)?.focus({preventScroll:true});
}
function arrangeChrome(){
  if(!tray)return;
  const inApp=home.hidden,back=host.querySelector('#phoneBack'),close=host.querySelector('#phoneClose');
  const top=host.querySelector('.phoneTop'),status=host.querySelector('.phoneStatus');
  appHeader.prepend(back);back.hidden=tray.native&&!inApp;
  if(tray.native){
    if(!sections){
      sections=makeTouchTabs(selectSection);
      const wallet=document.createElement('span');wallet.className='phoneBalance';wallet.append(icon('wallet',{size:18}));
      walletValue=document.createElement('b');wallet.append(walletValue);
      status.insertBefore(wallet,host.querySelector('#phoneNetwork'));
      close.replaceChildren(icon('close',{size:26}));
    }
    tray.footer.append(sections.nav);tray.heading.append(status,close);
    updateSections();
  }else{
    if(sections){
      sections.nav.remove();sections=null;walletValue.parentNode.remove();walletValue=null;
      top.prepend(status);close.replaceChildren(icon('chevron-down',{size:22}));
      home.removeAttribute('role');home.removeAttribute('aria-labelledby');navigation.reset();
    }
    (inApp?appHeader:top).append(close);
  }
  host.querySelector('#phoneDock').hidden=inApp||tray.native;
}
function setHeader(value){
  if(value.title!==undefined)title.textContent=value.title;
  if(value.subtitle!==undefined){subtitle.textContent=value.subtitle;subtitle.hidden=!value.subtitle;}
  if(Object.hasOwn(value,'action'))renderHeaderAction(actionButton,value.action);
  if(Object.hasOwn(value,'onBack'))backHandler=value.onBack;
}
export const setPhoneHeader=value=>scope?.api.setHeader(value);
export const setPhoneTabs=value=>scope?.api.setTabs(value);
function context(){return {lang:lang(),solo:solo(),net:solo()?null:game?.net,game,native:tray.native,openApp:openPhone,close:closePhone,notify,t:key=>key,shell:scope.api};}
function unmount(){
  const previous=active;scope?.dispose();scope=null;active=null;activeRoute=null;backHandler=null;
  previous?.unmount?.();screen.replaceChildren();screen.className='';screen.removeAttribute('style');host.classList.remove('phoneExpanded');
  renderPhoneTabs(tabBar,null,screen);renderHeaderAction(actionButton,null);subtitle.textContent='';subtitle.hidden=true;
}
function compatibilityTabs(resolved,route){
  if(!resolved.tabs.length)return;
  renderPhoneTabs(tabBar,{label:label(PHONE_APPS.find(a=>a.id===route.id)),active:resolved.tab,
    tabs:resolved.tabs.map(([,id,vi,en])=>({id,label:tr(vi,en)})),
    onChange:tab=>{const entry=resolved.tabs.find(([,id])=>id===tab);if(entry){lastTabs.set(route.id,tab);openPhone(entry[0],{...route.params,tab});}},
  },screen);
}
export function openPhone(appId,params){return presentPhone(appId,params,true);}
function presentPhone(appId,params,record){
  if(!host)return false;
  const shortcut=tray.native&&touchShortcut(appId);
  if(shortcut){
    const control=document.getElementById(shortcut);if(!control||control.disabled)return false;
    closePhone();control.click();return true;
  }
  if(tray.native&&['wheel','garage'].includes(appId)){
    if(solo())return false;
    params={...params,page:appId};appId='wallet';
  }
  const route=appId?resolvePhoneRoute(appId,params):null;
  if(route&&!route.params.tab){
    if(route.id==='quests'&&params?.story)route.params.tab='tour';
    else if(route.id==='messages'&&params?.who)route.params.tab='mail';
    else if(route.id===route.sourceId&&lastTabs.has(route.id)){
      const remembered={...route,params:{...route.params,tab:lastTabs.get(route.id)}};
      if(phoneRouteController(remembered,apps,solo()))route.params.tab=remembered.params.tab;
    }
  }
  const resolved=route?(tray.native?touchRouteController:phoneRouteController)(route,apps,solo()):null;
  if(appId&&!resolved)return false;
  if(host.hidden)returnFocus=document.activeElement;
  if(tray.native&&record){
    if(appId)navigation.visit(appId,route.params);
    else navigation.select(navigation.tab);
  }
  if(tray.native)home.scrollTop=0;
  host.hidden=false;game?.pState&&(game.pState.phoneOpen=true);releaseKeys();tray.open(route?.id||null);syncHistory();
  if(resolved&&active===resolved.app&&active.onParams){
    activeRoute=route;active.onParams({...route.params,...(resolved.tab?{tab:resolved.tab}:{})});
    compatibilityTabs(resolved,route);if(tray.native)updateSections();syncStatus();emit('app',{id:appId,appId:route.id,tab:resolved.tab||route.params.tab});emit('open',{id:appId,appId:route.id});return true;
  }
  unmount();
  home.hidden=!!appId;screen.hidden=!appId;appHeader.hidden=!appId;
  // App canvases put Close beside Back/title; Home keeps it in the status row.
  host.classList.toggle('phoneAtHome',!appId);host.querySelector('#phoneDock').hidden=!!appId;
  arrangeChrome();
  if(resolved){
    active=resolved.app;activeRoute=route;pendingBadges.delete(active.id);notices.forEach(n=>{if(n.app===active.id)n.read=true;});
    title.textContent=label(PHONE_APPS.find(a=>a.id===route.id)||active);
    const owner=active;
    scope=createShellScope({header:setHeader,tabs:value=>renderPhoneTabs(tabBar,value,screen),back:value=>{backHandler=value;}},()=>active===owner);
    compatibilityTabs(resolved,route);screen.classList.add('phoneAppIn');
    active.mount(screen,context(),{...route.params,...(resolved.tab?{tab:resolved.tab}:{})});
    host.querySelector('#phoneBack').focus({preventScroll:true});
    emit('app',{id:appId,appId:route.id,tab:resolved.tab||route.params.tab});
  }else{title.textContent='Phố Cảng';renderHome();refreshSummary();host.querySelector('#phoneClose').focus({preventScroll:true});}
  updateLauncher();syncStatus();emit('open',{id:appId||null,appId:route?.id||null});return true;
}
export function closePhone(){
  if(!host||host.hidden)return;unmount();host.hidden=true;game?.pState&&(game.pState.phoneOpen=false);tray.close();navigation.reset();syncHistory();updateLauncher();
  if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});emit('close');
}
export function backPhone(){
  if(!host||host.hidden)return false;
  if(backHandler?.()||active?.onBack?.())return true;
  if(active&&tray.native){
    const entry=navigation.back();
    if(!presentPhone(entry?.id,entry?.params,false)){navigation.select(navigation.tab);presentPhone(null,null,false);}
  }else if(active)openPhone();else closePhone();
  return true;
}
export function notify({app,title:heading,body,action}={}){
  if(!host||!heading)return;
  if(app&&apps.has(app))pendingBadges.set(app,(pendingBadges.get(app)||0)+1);
  const notice={app,title:heading,body,action,read:false,at:Date.now()};notices.unshift(notice);notices.splice(12);
  banner.replaceChildren();const button=document.createElement('button');button.type='button';button.append(icon('bell',{size:20}));
  const text=document.createElement('span');text.textContent=heading+(body?' · '+body:'');button.append(text);notice.copy=text;
  button.onclick=()=>{if(action)action();else if(app)openPhone(app);notice.read=true;banner.hidden=true;renderHome();};banner.append(button);banner.hidden=false;
  clearTimeout(banner._timer);banner._timer=setTimeout(()=>{banner.hidden=true;},4200);renderHome();
}
export function initPhone({game:ctx,keys}={}){
  if(host)return;game=ctx;releaseKeys=keys||(()=>{});
  if(!document.getElementById('u3-quests-css')){const css=document.createElement('link');css.id='u3-quests-css';css.rel='stylesheet';css.href=new URL('../../css/phone-quests.css',import.meta.url).href;document.head.append(css);}
  host=document.createElement('section');host.id='phone';host.hidden=true;host.className='phoneAtHome';host.setAttribute('role','dialog');host.setAttribute('aria-modal','true');host.setAttribute('aria-label',tr('Điện thoại Phố Cảng','Phố Cảng phone'));
  if(game?.tier<=1)host.classList.add('phoneStill');
  host.innerHTML='<div class="phoneShell"><div class="phoneTop"><div class="phoneStatus" role="group" aria-live="off"><span id="phoneClock"></span><span id="phoneWeather"></span><span id="phoneNetwork"></span></div><button id="phoneClose" type="button"></button></div><header class="phoneAppHeader" hidden><button id="phoneBack" type="button"></button><div class="phoneHeading"><h1 id="phoneTitle">Phố Cảng</h1><small id="phoneSubtitle" hidden></small></div><button id="phoneHeaderAction" type="button" hidden></button></header><nav id="phoneTabs" role="tablist" hidden></nav><div id="phoneBanner" role="status" hidden></div><main id="phoneScreen" hidden></main><div id="phoneHome"></div><nav id="phoneDock"></nav></div>';
  document.body.append(host);screen=host.querySelector('#phoneScreen');home=host.querySelector('#phoneHome');title=host.querySelector('#phoneTitle');subtitle=host.querySelector('#phoneSubtitle');banner=host.querySelector('#phoneBanner');tabBar=host.querySelector('#phoneTabs');actionButton=host.querySelector('#phoneHeaderAction');appHeader=host.querySelector('.phoneAppHeader');
  const back=host.querySelector('#phoneBack'),close=host.querySelector('#phoneClose');back.append(icon('back',{size:22}));close.append(icon('chevron-down',{size:22}));back.onclick=backPhone;back.dataset.coach='phone.back';close.onclick=closePhone;
  tray=createPhoneTray(host,game,{close:closePhone,change:detail=>{releaseKeys();emit('detent',detail);if(!host.hidden)emit('open',{id:activeRoute?.sourceId||null,appId:activeRoute?.id||null,...detail});},layoutChanged:()=>{
    if(tray?.native&&activeRoute)navigation.visit(activeRoute.sourceId,activeRoute.params);
    arrangeChrome();renderHome();syncHistory();
  }});
  syncHistory=bindTouchHistory(window,()=>tray.native&&!host.hidden,backPhone);
  arrangeChrome();
  game?.ui?.registerModal?.({get blocking(){return tray.blocked;},isOpen:()=>tray.blocked,close:closePhone});
  for(const type of ['keydown','keyup'])host.addEventListener(type,e=>{if(/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.isContentEditable)e.stopPropagation();});
  host.addEventListener('pointermove',e=>e.stopPropagation());
  host.addEventListener('keydown',e=>{
    if(e.key!=='Tab'||document.querySelector('dialog[open]')||(tray.native&&!tray.blocked))return;
    const controls=[...host.querySelectorAll('button,a[href],input,select,textarea,summary,[tabindex="0"]')].filter(el=>!el.disabled&&el.getClientRects().length);
    const first=controls[0],last=controls.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
  });
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return;const action=phoneKeyAction(e,!host.hidden);if(!action)return;
    if(action!=='back'&&isPhoneKeyBlocked({document,window,isModalOpen:game?.ui?.isAnyModalOpen}))return;
    e.preventDefault();e.stopImmediatePropagation();if(action==='back')backPhone();else if(action==='home')openPhone();else openPhone(action==='wardrobe'?'wardrobe':'maps');
  },true);
  // Only fixed chrome starts a swipe: scrolling an app never navigates.
  for(const bar of [host.querySelector('.phoneTop'),appHeader]){let start;
    bar.addEventListener('pointerdown',e=>{if(!tray.native&&e.pointerType==='touch'&&!e.target.closest('button'))start={x:e.clientX,y:e.clientY,id:e.pointerId};});
    bar.addEventListener('pointercancel',()=>{start=null;});
    bar.addEventListener('pointerup',e=>{if(start&&start.id===e.pointerId&&e.clientY-start.y>60&&Math.abs(e.clientX-start.x)<50)backPhone();start=null;});
  }
  // Horizontal Back on the app bar also works in standalone web apps.
  let backSwipe;
  appHeader.addEventListener('pointerdown',e=>{
    if(!tray.native||e.button>0||e.target.closest('button'))return;
    backSwipe={id:e.pointerId,x:e.clientX,y:e.clientY};appHeader.setPointerCapture(e.pointerId);
  });
  appHeader.addEventListener('pointercancel',()=>{backSwipe=null;});
  appHeader.addEventListener('pointerup',e=>{
    if(backSwipe?.id===e.pointerId&&e.clientX-backSwipe.x>80&&Math.abs(e.clientY-backSwipe.y)<50)backPhone();
    backSwipe=null;
  });
  const launcher=document.createElement('button');launcher.id='phoneLauncher';launcher.dataset.coach='hud.phone';launcher.type='button';launcher.append(icon('phone'));launcher.onclick=()=>host.hidden?openPhone():closePhone();document.body.append(launcher);
  let lastSolo=solo(),lastOwner=game?.net?.hudIdentity?.().playerId||'solo',lastHour;
  syncStatus=()=>{
    if(host.hidden)return;
    const time=phoneGameClock(game),clock=host.querySelector('#phoneClock');
    if(!tray.native||clock.textContent!==time)clock.textContent=time;
    const weather=host.querySelector('#phoneWeather'),wet=(game?.weather?.current?.precipitation||0)>.05;
    const symbol=wet?'rain':document.documentElement.dataset.theme==='night'?'moon':'sun';
    if(weather.dataset.icon!==symbol){weather.dataset.icon=symbol;weather.replaceChildren(icon(symbol,{size:18}));weather.setAttribute('aria-label',wet?tr('Trời mưa','Rain'):symbol==='moon'?tr('Ban đêm','Night'):tr('Trời nắng','Sunny'));}
    const isSolo=solo(),network=host.querySelector('#phoneNetwork'),networkLabel=isSolo?tr('Độc lập','Solo'):tr('Trực tuyến','Online');
    if(!tray.native||network.textContent!==networkLabel)network.textContent=networkLabel;
    if(!tray.native||network.dataset.online!==String(!isSolo))network.dataset.online=String(!isSolo);
    const summaryLabel=`${tr('Giờ trong game','Game time')} ${time}, ${weather.getAttribute('aria-label')||tr('thời tiết chưa rõ','weather unavailable')}, ${network.textContent.toLowerCase()}`;host.querySelector('.phoneStatus').setAttribute('aria-label',summaryLabel);
    const owner=game?.net?.hudIdentity?.().playerId||'solo';
    if(lastSolo!==isSolo||lastOwner!==owner){lastSolo=isSolo;lastOwner=owner;stampTotal=null;talent=null;summary={};summaryAt=0;summaryVersion++;summaryPending=false;notices.length=0;pendingBadges.clear();lastTabs.clear();if(tray.native)navigation.reset();if(activeRoute&&!(tray.native?touchRouteController:phoneRouteController)(activeRoute,apps,isSolo))openPhone();else if(activeRoute){const previous=activeRoute;unmount();openPhone(previous.sourceId,previous.params);}else renderHome();}
    if(tray.native&&walletValue){
      const balance=isSolo?readSoloFunds().balance:summary.balance;
      const formatted=Number.isFinite(balance)?balance.toLocaleString(lang()==='en'?'en-US':'vi-VN',{style:'currency',currency:'VND',currencyDisplay:'narrowSymbol'}):'—';
      if(walletValue.textContent!==formatted)walletValue.textContent=formatted;
    }
    if(tray.native&&!active&&navigation.tab==='map'){
      updateTouchMap(home.querySelector('canvas'));
    }
    if(!active||tray.native)refreshSummary();
    if(time.split(':')[0]!==lastHour){lastHour=time.split(':')[0];scheduleHome();}
  };
  setInterval(syncStatus,1000);
  const translate=()=>{host.setAttribute('aria-label',tr('Điện thoại Phố Cảng','Phố Cảng phone'));back.setAttribute('aria-label',tr('Lùi','Back'));close.setAttribute('aria-label',tr('Cất điện thoại','Put phone away'));host.querySelector('#phoneDock').setAttribute('aria-label',tr('Ứng dụng nhanh','Quick apps'));if(active)title.textContent=label(PHONE_APPS.find(a=>a.id===activeRoute.id)||active);renderHome();syncStatus();updateLauncher();};
  new MutationObserver(translate).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  document.addEventListener('hp:hud-objective',e=>{
    objective={...objective,...e.detail};
    if(tray.native){
      const card=!host.hidden&&!active&&home.querySelector('.phoneTouchGoal');
      if(card)updateObjectiveCard(card,{game,lang:lang(),objective,open:openPhone});
    }else scheduleHome();
  });
  window.addEventListener('hp3d:talent-state',e=>{talent=e.detail?.snapshot;scheduleHome();});
  window.addEventListener('hp3d:stamp-added',e=>{stampTotal=e.detail?.total;scheduleHome();});
  window.addEventListener('weatherchange',scheduleHome);
  translate();
}
