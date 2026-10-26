// Phố Cảng phone extension point. No network work lives in the shell.
const apps = new Map();
const pendingBadges = new Map();
let host, screen, home, title, status, banner, active = null, game = null, releaseKeys = () => {}, syncStatus = () => {};
const listeners = new Map();
const solo = () => !game?.net?.online;
const lang = () => document.documentElement.lang === 'en' ? 'en' : 'vi';
const tr = (vi, en) => lang() === 'en' ? en : vi;
const label = app => app.title?.[lang()] || app.title?.vi || app.id;
const emit = (event, detail = {}) => { document.dispatchEvent(new CustomEvent(`hp3d:phone-${event}`, { detail })); for (const fn of listeners.get(event) || []) fn(detail); };
export function phoneKeyAction(e, visible) {
  if(e.key==='Escape')return visible?'back':null;
  if(e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.isComposing||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.isContentEditable)return null;
  const key=e.key?.toLowerCase();return key==='p'?'home':key==='m'?'map':null;
}
export const onPhone = (event, fn) => { if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event).add(fn); return () => listeners.get(event)?.delete(fn); };
export function registerPhoneApp(app) {
  if (!app || !/^[a-z][a-z0-9-]*$/.test(app.id) || typeof app.mount !== 'function') throw new TypeError('Invalid phone app');
  apps.set(app.id, app); renderHome(); return () => { if (active?.id === app.id) openPhone(); apps.delete(app.id); renderHome(); };
}
export function visiblePhoneApps(isSolo = solo()) { return [...apps.values()].filter(a => !isSolo || a.solo === true).sort((a,b) => (a.order||0)-(b.order||0)); }
function context() { return { lang:lang(), solo:solo(), net:solo()?null:game?.net, game, openApp:openPhone, close:closePhone, notify, t:key=>key }; }
function renderHome() {
  if (!home) return;
  const launcher=document.getElementById('phoneLauncher');
  if(launcher){let badge=launcher.querySelector('.phoneBadge');const total=[...pendingBadges.values()].reduce((a,b)=>a+b,0);launcher.setAttribute('aria-label',(host.hidden?tr('Mở điện thoại','Open phone'):tr('Cất điện thoại','Put phone away'))+(total?` · ${total} ${tr('thông báo','notifications')}`:''));if(total){if(!badge){badge=document.createElement('b');badge.className='phoneBadge';launcher.append(badge);}badge.textContent=String(Math.min(99,total));badge.setAttribute('aria-hidden','true');}else badge?.remove();}
  home.replaceChildren();
  const hero=document.createElement('div');hero.className='phoneHero';
  const place=document.createElement('span');place.textContent=tr('Hải Phòng · hôm nay','Hải Phòng · today');
  const clock=document.createElement('strong');clock.id='phoneHeroClock';clock.textContent=game?.dayNight?.clockString||'08:00';
  const line=document.createElement('small');line.textContent=tr('Đi một vòng phố Cảng nhé.','Take a walk around the port city.');
  hero.append(place,clock,line);home.append(hero);
  for (const app of visiblePhoneApps()) {
    const button=document.createElement('button'); button.type='button';button.className='phoneTile';button.dataset.coach='app.'+app.id;button.setAttribute('aria-label',label(app));
    const img=document.createElement('img'); img.src=app.icon;img.alt='';img.width=48;img.height=48;
    const name=document.createElement('span');name.textContent=label(app);button.append(img,name);
    const count=Number(app.badge?.() || 0)+(pendingBadges.get(app.id)||0);if(count>0){button.setAttribute('aria-label',`${label(app)} · ${count} ${tr('thông báo','notifications')}`);const badge=document.createElement('b');badge.className='phoneBadge';badge.textContent=String(Math.min(99,count));button.append(badge);}
    button.onclick=()=>openPhone(app.id);home.append(button);
  }
}
export function openPhone(appId, params) {
  if (!host) return false;
  if (appId && !visiblePhoneApps().some(a=>a.id===appId)) return false;
  if (active?.id === appId && appId) { active.onParams?.(params); host.hidden=false; return true; }
  if (active) { active.unmount?.(); screen.replaceChildren(); active=null;host.classList.remove('phoneExpanded'); }
  host.hidden=false;document.getElementById('phoneLauncher')?.setAttribute('aria-label',tr('Cất điện thoại','Put phone away')); game?.pState && (game.pState.phoneOpen=true); releaseKeys();syncStatus();
  if (appId) { active=apps.get(appId);pendingBadges.delete(appId);renderHome();title.textContent=label(active);home.hidden=true;screen.hidden=false;screen.classList.remove('phoneAppIn');if(!host.classList.contains('phoneStill')){void screen.offsetWidth;screen.classList.add('phoneAppIn');}active.mount(screen,context(),params);emit('app',{id:appId}); }
  else { title.textContent='Phố Cảng';screen.hidden=true;home.hidden=false;renderHome();syncStatus(); }
  emit('open',{id:appId||null}); return true;
}
export function closePhone() { if (!host || host.hidden) return; if(active){active.unmount?.();screen.replaceChildren();active=null;} host.classList.remove('phoneExpanded');host.hidden=true;document.getElementById('phoneLauncher')?.setAttribute('aria-label',tr('Mở điện thoại','Open phone'));game?.pState && (game.pState.phoneOpen=false);emit('close'); }
export function backPhone() { if(host?.hidden)return false; if(active?.onBack?.())return true; if(active)openPhone();else closePhone();return true; }
export function notify({app,title:heading,body,action}={}) {
  if(!host || !heading)return;
  if(app && apps.has(app))pendingBadges.set(app,(pendingBadges.get(app)||0)+1);
  banner.replaceChildren();const b=document.createElement('button');b.type='button';b.textContent=`${heading}${body?' · '+body:''}`;b.onclick=()=>{if(action)action();else if(app)openPhone(app);banner.hidden=true;};banner.append(b);banner.hidden=false;
  clearTimeout(banner._timer);banner._timer=setTimeout(()=>banner.hidden=true,4200);renderHome();
}
export function initPhone({ game:ctx, keys }={}) {
  if(host)return; game=ctx;releaseKeys=keys||(()=>{});
  host=document.createElement('section');host.id='phone';host.className='pc-kit';host.hidden=true;host.setAttribute('aria-label','Điện thoại Phố Cảng');
  if(game?.tier<=1)host.classList.add('phoneStill');
  host.innerHTML='<div class="phoneShell"><div class="phoneStatus"><span id="phoneClock">08:00</span><span id="phoneWeather">☀</span><span id="phoneNetwork">Độc lập</span></div><header><button id="phoneBack" type="button" aria-label="Lùi">‹</button><strong id="phoneTitle">Phố Cảng</strong><button id="phoneClose" type="button" aria-label="Cất điện thoại">×</button></header><div id="phoneBanner" role="status" hidden></div><main id="phoneScreen" hidden></main><div id="phoneHome"></div><nav id="phoneDock" aria-label="Ứng dụng nhanh"></nav></div>';
  document.body.append(host);screen=host.querySelector('#phoneScreen');home=host.querySelector('#phoneHome');title=host.querySelector('#phoneTitle');status=host.querySelector('.phoneStatus');banner=host.querySelector('#phoneBanner');
  host.querySelector('#phoneBack').onclick=backPhone;host.querySelector('#phoneClose').onclick=closePhone;
  const typing=e=>/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)||e.target?.isContentEditable;
  host.addEventListener('keydown',e=>{if(typing(e))e.stopPropagation();});host.addEventListener('keyup',e=>{if(typing(e))e.stopPropagation();});host.addEventListener('pointermove',e=>e.stopPropagation());
  document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;const action=phoneKeyAction(e,!host.hidden);if(!action)return;e.preventDefault();e.stopImmediatePropagation();
    if(action==='back')backPhone();else if(action==='home')openPhone();else openPhone('maps');
  },true);
  const launcher=document.createElement('button');launcher.id='phoneLauncher';launcher.dataset.coach='hud.phone';launcher.type='button';launcher.setAttribute('aria-label',tr('Mở điện thoại','Open phone'));launcher.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="18" r="1" fill="currentColor"/></svg>';
  launcher.onclick=()=>host.hidden?openPhone():closePhone();document.body.append(launcher);
  const dock=host.querySelector('#phoneDock');
  for(const [target,text] of [['btnChat','Trò chuyện'],['demoFeedbackButton','Góp ý']]){
    if(!document.getElementById(target))continue;
    const b=document.createElement('button');b.type='button';b.textContent=target==='btnChat'?tr('Trò chuyện','Chat'):tr('Góp ý','Feedback');b.dataset.coach='phone.dock.'+target;b.onclick=()=>{closePhone();document.getElementById(target)?.click();};dock.append(b);
  }
  let lastSolo=solo();syncStatus=()=>{if(host.hidden)return;const time=game?.dayNight?.clockString||'08:00';host.querySelector('#phoneClock').textContent=time;const hero=host.querySelector('#phoneHeroClock');if(hero)hero.textContent=time;const isSolo=solo();host.querySelector('#phoneNetwork').textContent=isSolo?tr('Độc lập','Solo'):tr('Trực tuyến','Online');if(isSolo!==lastSolo){lastSolo=isSolo;if(active&&!active.solo&&isSolo)openPhone();else renderHome();}host.querySelector('#phoneWeather').textContent=(game?.weather?.current?.precipitation||0)>.05?'☂':'☀';};setInterval(syncStatus,1000);
  const translateShell=()=>{
    host.setAttribute('aria-label',tr('Điện thoại Phố Cảng','Phố Cảng phone'));
    host.querySelector('#phoneBack').setAttribute('aria-label',tr('Lùi','Back'));
    host.querySelector('#phoneClose').setAttribute('aria-label',tr('Cất điện thoại','Put phone away'));
    launcher.setAttribute('aria-label',host.hidden?tr('Mở điện thoại','Open phone'):tr('Cất điện thoại','Put phone away'));
    dock.setAttribute('aria-label',tr('Ứng dụng nhanh','Quick apps'));
    for(const button of dock.children)button.textContent=button.dataset.coach==='phone.dock.btnChat'?tr('Trò chuyện','Chat'):tr('Góp ý','Feedback');
    if(active)title.textContent=label(active);
    renderHome();syncStatus();
  };
  new MutationObserver(translateShell).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  translateShell();
}
