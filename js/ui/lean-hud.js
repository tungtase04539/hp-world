import {icon} from '../ui3/icon.js';
import {lang, onLangChange} from '../i18n.js';
import {readLeanPreferences, saveLeanPreferences, leanLayoutPreferences, leanState, IDLE_MS} from './lean-hud-state.js';
import {setText,setAttr,setProp,setClass} from './hud-dom.js';

const tr = (vi, en) => lang === 'en' ? en : vi;

// Shared collapse/fade controller; geometry is selected by the HUD layout.
export function initLeanHUD({hud, groups, toggles, objective, layout = null}) {
  let activeLayout = layout || (document.body.classList.contains('touch') ? {kind:'phone'} : {kind:'pc'});
  let active = false, prefs, timer, titleTimer, stopTimer, moving=null, idle = false, showTitle = false;
  let guide, copy, distance, ring, objectiveData = null, turn = null, stampCount = null;
  let nearTurn = false, queued = false;
  const sourceTitle = objective.querySelector('strong');
  const sourceDistance = objective.querySelector('small');
  const button = objective.querySelector('.hud-objective-open');
  document.addEventListener('hp:hud-objective', e => { if (!active) objectiveData = {...objectiveData, ...e.detail}; });
  const read=()=>leanLayoutPreferences(readLeanPreferences(),activeLayout.kind);
  const save = () => {
    const shared=readLeanPreferences();prefs.seen=shared.seen;prefs.layouts=shared.layouts;
    const fields=Object.fromEntries(['mapCollapsed','statusCollapsed','guidanceCollapsed'].map(key=>[key,prefs[key]]));
    prefs.layouts[activeLayout.kind]=fields;
    saveLeanPreferences({...shared,...(activeLayout.kind==='phone'?fields:{}),noFade:prefs.noFade,layouts:prefs.layouts});
  };
  function render() {
    if (!active) return;
    const state = leanState(prefs, {idle, nearTurn});
    if(document.querySelector?.('[data-nq-hub][data-section="info"]'))state.statusCollapsed=false; // NQHUD1: an explicit information request expands its existing owner.
    setClass(hud,'lean-idle', idle);
    setClass(hud,'lean-no-fade', prefs.noFade);
    setClass(groups.top,'lean-collapsed', state.statusCollapsed);
    setClass(groups.map,'lean-collapsed', prefs.mapCollapsed);
    setClass(groups.map,'lean-near-turn', nearTurn);
    setClass(objective,'lean-collapsed', state.guidanceCollapsed);
    setClass(objective,'lean-near-turn', nearTurn);
    setProp(groups.top.querySelector('.hud-body'),'inert',state.statusCollapsed);
    setAttr(toggles.map,'aria-expanded', String(!prefs.mapCollapsed));
    setAttr(toggles.map,'aria-label', prefs.mapCollapsed ? tr('Hiện lại bản đồ nhỏ', 'Restore minimap') : tr('Thu gọn bản đồ thành la bàn', 'Collapse minimap to compass'));
    setAttr(button,'aria-expanded', String(!state.guidanceCollapsed));
  }
  function wake() {
    if (!active) return;
    clearTimeout(timer);
    if (idle) { idle = false; render(); }
    const campus=document.body.classList.contains('nq-calm'); // NQHUD1: use this HUD's existing idle/wake lifecycle.
    if(activeLayout.kind==='pc'&&moving===false&&!campus)return;
    timer = setTimeout(() => { idle = true; render(); }, campus?5000:IDLE_MS);
  }
  function guidance() {
    queued = false;
    if (!active) return;
    const route = turn && !turn.hidden ? turn.textContent.trim() : '';
    // The route producer publishes the actual instruction and remaining ETA.
    // Never infer an instruction, distance or progress from the mock-up.
    const match = /(?:Rẽ|Turn).*?(\d+)\s*m\b/i.exec(route);
    const wasNear = nearTurn; nearTurn = !!match && Number(match[1]) <= 150;
    const title = objectiveData?.title || '';
    const task = objectiveData?.task || '';
    const text = route || (showTitle ? title : task || title);
    setText(copy, text);
    setText(distance, route ? '' : objectiveData?.distance || sourceDistance?.textContent || '');
    const stamps = sourceTitle?.querySelector('.u3-pc-stamp-count');
    const counts = /(\d+)\s*\/\s*(\d+)/.exec(stamps?.textContent || '');
    const progress = counts ? Math.max(0, Math.min(1, Number(counts[1]) / Number(counts[2]))) : null;
    const angle = progress === null ? '0deg' : progress * 360 + 'deg';
    if (ring.style.getPropertyValue('--lean-progress') !== angle) ring.style.setProperty('--lean-progress', angle);
    const aria = [title, text !== title ? text : '', distance.textContent, counts ? counts[0] : ''].filter(Boolean).join(' · ');
    setAttr(button,'aria-label', aria + ' · ' + tr('Chạm để thu gọn hoặc mở rộng', 'Tap to collapse or expand'));
    setProp(button,'title',aria);
    const has = !!text;
    if (objective.hidden !== !has) objective.hidden = !has;
    if (wasNear !== nearTurn) render();
  }
  function queueGuidance() { if (!queued) { queued = true; queueMicrotask(guidance); } }
  let watchedLauncher,previousBadge='';
  function discover() {
    const launcher = document.getElementById('phoneLauncher');
    if (launcher) {
      if(launcher!==watchedLauncher){watchedLauncher=launcher;previousBadge=launcher.querySelector('.phoneBadge')?.textContent||'';new MutationObserver(()=>{const badge=launcher.querySelector('.phoneBadge')?.textContent||'';if(badge!==previousBadge){previousBadge=badge;wake();}}).observe(launcher,{childList:true,characterData:true,subtree:true});}
      // Keep the launcher beside (rather than inside) the status body. The
      // status body is inert/hidden when its text collapses; the phone button
      // must remain the live hit target in that state.
      const host = groups.top;
      if (host && launcher.parentNode !== host) host.insertBefore(launcher, host.firstChild);
    }
    const next = document.getElementById('map2Turn');
    if (next && next !== turn) {
      turn = next;
      new MutationObserver(queueGuidance).observe(turn, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['hidden']});
      queueGuidance();
    }
    const stamps = sourceTitle?.querySelector('.u3-pc-stamp-count');
    if (stamps && stamps !== stampCount) { stampCount = stamps; new MutationObserver(queueGuidance).observe(stamps, {childList:true, characterData:true, subtree:true}); queueGuidance(); }
  }
  function activate() {
    // PC uses the same state machine (4 s fade, collapse persistence and
    // no-fade preference) while keeping its own geometry. Touch layouts still
    // wait for the real `body.touch` signal from input.js.
    const touchLayout = activeLayout.kind === 'phone' || activeLayout.kind === 'tablet';
    if (active || (touchLayout && !document.body.classList.contains('touch'))) return;
    active = true; prefs = read(); hud.classList.add('lean-touch');
    hud.classList.add('lean-' + activeLayout.kind);
    guide = document.createElement('span'); guide.className = 'lean-guide';
    ring = document.createElement('span'); ring.className = 'lean-guide-ring'; ring.setAttribute('aria-hidden', 'true'); ring.append(icon('flag', {size:18}));
    copy = document.createElement('span'); copy.className = 'lean-guide-copy';
    distance = document.createElement('small'); distance.className = 'lean-guide-distance';
    guide.append(ring, copy, distance); button.append(guide);
    button.onclick = () => { prefs.guidanceCollapsed = !objective.classList.contains('lean-collapsed'); save(); render(); wake(); };
    toggles.left.onclick = button.onclick;
    toggles.map.onclick = () => {
      prefs.mapCollapsed = !prefs.mapCollapsed; save(); render(); wake();
      document.dispatchEvent(new CustomEvent('hp:coach-event', {detail:{event:'hud:map'}}));
    };
    // Status chips shrink with one tap; the launcher retains its direct phone action.
    groups.top.querySelector('.hud-body').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); prefs.statusCollapsed = true; save(); render(); }, true);
    new MutationObserver(discover).observe(document.body, {childList:true});
    new MutationObserver(() => { discover(); queueGuidance(); }).observe(sourceTitle, {childList:true});
    // Quest distance changes independently of its title. Observe its producer
    // directly; unchanged route visibility must never act as a polling clock.
    if(sourceDistance)new MutationObserver(queueGuidance).observe(sourceDistance,{childList:true,characterData:true,subtree:true});
    document.addEventListener('hp:hud-objective', e => {
      const changed = objectiveData?.title !== e.detail?.title || objectiveData?.task !== e.detail?.task;
      objectiveData = {...objectiveData, ...e.detail};
      if (changed) {
        showTitle = true; clearTimeout(titleTimer);
        titleTimer = setTimeout(() => { showTitle = false; guidance(); }, 2000);
        wake();
      }
      guidance();
    });
    document.addEventListener('pointerdown', wake, {capture:true, passive:true});
    document.addEventListener('pointermove', e => { if (e.buttons||document.body.classList.contains('nq-calm')||activeLayout.kind==='pc'&&e.target.closest?.('#hud-top,#hud-map,#hud-objective,#hud-bottom')) wake(); }, {capture:true, passive:true}); // NQHUD1: camera/look input wakes the existing campus HUD too.
    document.addEventListener('hp:hud-wake', wake);
    document.addEventListener('keydown',()=>{if(document.body.classList.contains('nq-calm'))wake();}); // NQHUD1
    document.addEventListener('hp:hud-motion',e=>{
      if(activeLayout.kind!=='pc'||moving===e.detail)return;
      moving=e.detail;clearTimeout(stopTimer);clearTimeout(timer);
      if(moving)timer=setTimeout(()=>{idle=true;render();},IDLE_MS);
      else stopTimer=setTimeout(wake,1000);
    });
    document.addEventListener('hp:hud-news',wake);
    window.addEventListener('hp3d:stamp-added',wake);
    document.addEventListener('hp:hud-lean-preference', () => { prefs = read(); render(); wake(); });
    window.addEventListener('storage', () => { prefs = read(); render(); });
    onLangChange(() => { render(); guidance(); });
    discover(); guidance(); render(); wake();
  }
  document.addEventListener('hp:hud-layout', e => {
    const next = e.detail;
    if (!next?.kind) return;
    activeLayout = next;
    for (const kind of ['phone', 'tablet', 'pc']) hud.classList.toggle('lean-' + kind, kind === next.kind);
    discover();
    activate();
    if (active) { prefs=read();render(); guidance(); }
  });
  new MutationObserver(activate).observe(document.body, {attributes:true, attributeFilter:['class']});
  activate();
}
