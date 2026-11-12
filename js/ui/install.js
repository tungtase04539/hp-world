// js/ui/install.js — D1-20: cài như app + toàn màn hình ở màn tiêu đề. Phần thuần không cần DOM.
import { t, onLangChange } from '../i18n.js';

const IOS_RE = /iPad|iPhone|iPod/i;
const NOT_SAFARI_RE = /CriOS|FxiOS|EdgiOS/i;

function uaOf(o) { return String((o && (o.ua != null ? o.ua : o.userAgent)) || ''); }
function mtpOf(o) { const n = Number(o && o.maxTouchPoints); return Number.isFinite(n) ? n : 0; }

// iPhone/iPod/iPad theo UA; iPadOS 13+ giả UA máy Mac → nhận bằng maxTouchPoints (cùng luật js/vehfx.js).
export function isIOS(o) {
  return IOS_RE.test(uaOf(o)) || (/Macintosh/i.test(uaOf(o)) && mtpOf(o) > 1);
}

// 'installed' | 'prompt' | 'ios-hint' | 'none' — đúng thứ tự ưu tiên của DOT1_SPEC §3 D1-20.
export function installMode(o) {
  const s = o && typeof o === 'object' ? o : {};
  if (s.standalone === true || s.installed === true) return 'installed';
  if (s.hasPrompt === true) return 'prompt';
  const ua = uaOf(s);
  return isIOS(s) && /Safari/i.test(ua) && !NOT_SAFARI_RE.test(ua) ? 'ios-hint' : 'none';
}

let deferred = null, bound = false, installed = false, langBound = false;

function nav() { try { return typeof navigator !== 'undefined' ? navigator : null; } catch (e) { return null; } }
function byId(id) { try { return typeof document !== 'undefined' && document.getElementById ? document.getElementById(id) : null; } catch (e) { return null; } }
function dom() { return typeof document !== 'undefined' && !!document && typeof document.createElement === 'function'; }
function isStandalone() {
  try {
    if (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) return true;
    if (typeof window !== 'undefined' && window && typeof window.matchMedia === 'function'
      && window.matchMedia('(display-mode: standalone)').matches) return true;
  } catch (e) { /* trình duyệt cũ: coi như không standalone */ }
  const n = nav();
  return !!(n && n.standalone === true);
}
function modeNow() {
  const n = nav() || {};
  return installMode({ ua: n.userAgent, maxTouchPoints: n.maxTouchPoints, standalone: isStandalone(), hasPrompt: !!deferred, installed });
}
function mkButton(cls, txt) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.textContent = txt.replace(/^(?:\u{1f4f2}|\u26f6)\s*/u, '');
  return b;
}
function hide(id) { const el = byId(id); if (el && el.classList) el.classList.add('hidden'); }
function underStart(b) {
  const host = byId('startBtn');
  if (!host || !host.parentNode) return;
  host.parentNode.insertBefore(b, host.nextSibling);
}

function installButton() {
  if (byId('installBtn')) return;
  const b = mkButton('installBtn', t('installBtn'));
  b.id = 'installBtn';
  b.setAttribute('data-hud', '1');
  b.addEventListener('click', () => {
    const ev = deferred;
    deferred = null;
    if (ev) { try { const r = ev.prompt && ev.prompt(); if (r && r.catch) r.catch(() => { }); } catch (e) { } }
    hide('installBtn');
  });
  underStart(b);
}

function titleHost() {
  const t = byId('titleScreen');
  if (!t) return null;
  try { return (typeof t.querySelector === 'function' && t.querySelector('.title-inner')) || t; } catch (e) { return t; }
}
function iosHint() {
  if (byId('iosHint')) return;
  try { if (typeof localStorage !== 'undefined' && localStorage.getItem('hp3d.iosHint') === '1') return; } catch (e) { }
  const host = titleHost();
  if (!host) return;
  const card = document.createElement('div');
  card.id = 'iosHint'; card.className = 'iosHint';
  card.setAttribute('data-hud', '1');
  const h = document.createElement('b'); h.textContent = t('installIosTitle');
  const p = document.createElement('p'); p.textContent = t('installIosBody');
  const ok = mkButton('iosOk', t('installIosOk'));
  ok.addEventListener('click', () => { if (card.remove) card.remove(); else if (card.parentNode) card.parentNode.removeChild(card); });
  card.appendChild(h); card.appendChild(p); card.appendChild(ok);
  host.appendChild(card);
  try { localStorage.setItem('hp3d.iosHint', '1'); } catch (e) { }
}

function paint() {
  if (!dom()) return;
  const m = modeNow();
  if (m === 'prompt') installButton(); else hide('installBtn');
  if (m === 'ios-hint') iosHint();
}

// Toàn màn hình: CHỈ máy cảm ứng, KHÔNG iOS, và trình duyệt có requestFullscreen (DOT1_SPEC §0.1).
function fullscreenButton(ctxEarly) {
  const touch = !!(ctxEarly && (typeof ctxEarly.isTouch === 'function' ? ctxEarly.isTouch() : ctxEarly.isTouch));
  if (!touch || isIOS(nav() || {})) return;
  if (typeof document === 'undefined' || !document.documentElement
    || typeof document.documentElement.requestFullscreen !== 'function') return;
  if (byId('fsBtn')) return;
  const b = mkButton('fsBtn', t('fullscreenBtn'));
  b.id = 'fsBtn';
  b.addEventListener('click', () => {
    try { const r = document.documentElement.requestFullscreen(); if (r && r.catch) r.catch(() => { }); } catch (e) { }
    try {
      const so = typeof screen !== 'undefined' && screen && screen.orientation;
      if (so && typeof so.lock === 'function') { const r = so.lock('landscape'); if (r && r.catch) r.catch(() => { }); }
    } catch (e) { }
  });
  underStart(b);
}

function relabel() {
  try {
    const i = byId('installBtn'); if (i) i.textContent = t('installBtn').replace(/^\u{1f4f2}\s*/u, '');
    const f = byId('fsBtn'); if (f) f.textContent = t('fullscreenBtn').replace(/^\u26f6\s*/u, '');
    const c = byId('iosHint');
    if (c && c.children && c.children.length >= 3) {
      c.children[0].textContent = t('installIosTitle');
      c.children[1].textContent = t('installIosBody');
      c.children[2].textContent = t('installIosOk');
    }
  } catch (e) { }
}

// Khung D1-2 yêu cầu mọi module UI có init(); cài app chỉ cần màn tiêu đề.
export function init() { }

export function early(ctxEarly) {
  try {
    if (!bound) {
      bound = true;
      try {
        if (typeof window !== 'undefined' && window && typeof window.addEventListener === 'function') {
          window.addEventListener('beforeinstallprompt', (e) => {
            try { if (e && e.preventDefault) e.preventDefault(); } catch (x) { }
            deferred = e || null;
            try { paint(); } catch (x) { }
          });
          window.addEventListener('appinstalled', () => { installed = true; deferred = null; hide('installBtn'); });
        }
      } catch (e) { }
    }
    if (!langBound) { langBound = true; onLangChange(relabel); }
    paint();
    fullscreenButton(ctxEarly);
  } catch (e) { }
}
