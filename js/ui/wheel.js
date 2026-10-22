// js/ui/wheel.js — D1-16: bánh xe câu + lưới cử chỉ; WHEEL_SECTORS THUẦN (nạp được bằng node), DOM chỉ trong init(ctx).
import { on, emit } from '../gamehooks.js';
import { EMOTES, emoteById, emoteAllowed } from '../shared/emotes.js';
import { phraseText } from '../shared/quickchat.js';
import { MODE } from '../shared/constants.js';
import { t, lang, onLangChange } from '../i18n.js';

export const RECENT_KEY = 'hp3d.recent', RECENT_MAX = 8;
const DEAD = 28, HOLD = 400, DWELL = 150;
const R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const S = (k, vi, en, p, e, r) => ({ key: k, vi, en, phrases: p, emotes: !!e, recent: !!r });
// ĐÚNG 8 khu; câu 39–44 không còn trong bánh xe (thay bằng cử chỉ 1–6).
export const WHEEL_SECTORS = [
  S('greet', 'Chào hỏi', 'Greetings', R(1, 8)), S('along', 'Đi cùng', 'Come along', R(9, 16)),
  S('food', 'Ăn uống', 'Food & drink', R(17, 20)), S('feel', 'Cảm xúc', 'Feelings', R(21, 30)),
  S('outing', 'Đi chơi', 'Going out', R(31, 34)), S('help', 'Giúp nhau', 'Helping out', R(35, 38)),
  S('emotes', 'Cử chỉ', 'Gestures', null, 1), S('recent', 'Gần đây', 'Recent', null, 0, 1),
];

export function sectorAt(dx, dy, n = 8, dead = DEAD) {
  if (!(Math.hypot(dx, dy) > dead) || !(n > 0)) return -1;
  let a = Math.atan2(dy, dx) + Math.PI / 2;
  if (a < 0) a += Math.PI * 2;
  return Math.floor(a / (Math.PI * 2 / n)) % n;
}
export function pushRecent(l, it) {
  const o = Array.isArray(l) ? l.filter((x) => typeof x === 'string' && x) : [];
  return typeof it !== 'string' || !it ? o.slice(0, RECENT_MAX) : [it, ...o.filter((x) => x !== it)].slice(0, RECENT_MAX);
}
export function itemFrom(c, lng = 'vi', wp = true) {
  const s = typeof c === 'string' ? c : '', id = Number(s.slice(1));
  if (!Number.isInteger(id) || id < 1) return null;
  if (s[0] === 'p') { const l = wp ? phraseText(id, lng) : ''; return l ? { kind: 'p', id, label: l } : null; }
  const e = s[0] === 'e' ? emoteById(id) : null;
  return e ? { kind: 'e', id, label: lng === 'en' ? e.en : e.vi, icon: e.icon } : null;
}

// ---- giao diện: chỉ chạy khi có DOM; mọi hàm ở đây không ném ----
let G = null, rt = null, ri = null, gd = null, cX = 0, cY = 0, rad = 110;
let ss = [], bt = [], its = [], st = 0, hs = -1, hi = -1;
let ti = null, ht = 0, dt = 0, ds = -1, sw = false, hd = false, bd = false, bb = false, ph = null, pb = [], dn = false;

const hasDom = () => typeof document !== 'undefined' && !!document && typeof document.createElement === 'function' && !!document.body;
const byId = (id) => { try { return typeof document !== 'undefined' && typeof document.getElementById === 'function' ? document.getElementById(id) : null; } catch (e) { return null; } };
const lab = (e) => (lang === 'en' ? e.en : e.vi);
const chatNow = () => { try { return G && G.net && typeof G.net.chat === 'function' ? G.net.chat() : null; } catch (e) { return null; } };
const hasChat = () => { const c = chatNow(); return !!(c && typeof c.sendPhrase === 'function'); };

function curMode() {
  const ps = G && G.pState, v = ps && ps.mounted;
  if (v) return v.type === 'boat' ? MODE.BOAT : v.type === 'cyclo' ? MODE.CYCLO : MODE.MOTO;
  return ps && ps.sit ? MODE.SIT : MODE.WALK;
}
function remember(c) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(RECENT_KEY, JSON.stringify(pushRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'), c)));
  } catch (e) { }
}
function recentItems() {
  let raw = null;
  try { raw = typeof localStorage !== 'undefined' ? JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') : null; } catch (e) { raw = null; }
  const o = [];
  for (const c of Array.isArray(raw) ? raw : []) {
    const it = itemFrom(c, lang, hasChat());
    if (it) o.push(it);
    if (o.length >= RECENT_MAX) break;
  }
  return o;
}
function sendPhrase(id) {
  const c = chatNow();
  if (!c || typeof c.sendPhrase !== 'function') return false;
  let ok = false;
  try { ok = !!c.sendPhrase(id); } catch (e) { ok = false; }
  if (ok) remember('p' + id);
  return ok;
}
function sendEmote(id) {
  if (!emoteAllowed(id, curMode())) return false;
  emit('emote', id);
  const s = G && G.net && G.net.social;
  let live = false;
  try { live = !!(s && typeof s.enabled === 'function' && s.enabled() && typeof s.emote === 'function'); } catch (e) { live = false; }
  if (live) { try { s.emote(id); } catch (e) { } }
  remember('e' + id);
  return true;
}
const sendItem = (it) => (it ? (it.kind === 'p' ? sendPhrase(it.id) : sendEmote(it.id)) : false);

function mkBtn(cls, txt) { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = txt; return b; }
function stopEv(e) { if (e && e.preventDefault) e.preventDefault(); if (e && e.stopPropagation) e.stopPropagation(); }
function clearEl(el) { if (el) while (el.firstChild) el.removeChild(el.firstChild); }
function place(b, i, n, r) {
  const a = -Math.PI / 2 + i * Math.PI * 2 / n;
  b.style.left = Math.round(r * Math.cos(a)) + 'px';
  b.style.top = Math.round(r * Math.sin(a)) + 'px';
}
function mark(i) { for (let k = 0; k < bt.length; k++) if (bt[k]) bt[k].classList.toggle('on', k === i); }
function stopDwell() { if (dt) { clearTimeout(dt); dt = 0; } ds = -1; }
// Ô cử chỉ (bánh xe + bảng 💬)
function cell(e, cls) {
  const off = !emoteAllowed(e.id, curMode());
  const b = mkBtn(cls + (off ? ' off' : ''), e.icon + ' ' + lab(e));
  b.dataset.emote = String(e.id);
  b.disabled = off;
  b.addEventListener('click', () => { if (sendEmote(e.id)) closeWheel(); });
  return b;
}

function ensureRoot() {
  if (rt) return rt;
  if (!hasDom()) return null;
  rt = document.createElement('div'); rt.id = 'wheel'; rt.className = 'wheelRoot hidden';
  rt.setAttribute('data-hud', '1');
  ri = document.createElement('div'); ri.id = 'wheelRing'; ri.className = 'wheelRing';
  gd = document.createElement('div'); gd.id = 'wheelGrid'; gd.className = 'wheelGrid hidden';
  rt.appendChild(ri); rt.appendChild(gd);
  document.body.appendChild(rt);
  rt.addEventListener('contextmenu', (e) => { if (e && e.preventDefault) e.preventDefault(); });
  return rt;
}

// Vòng hiện tại: st 1 = 8 khu, st 2 = mục của khu đang chọn.
function draw() {
  if (!ri) return;
  stopDwell();
  clearEl(ri); ri.style.display = '';
  if (gd) gd.classList.add('hidden');
  bt = [];
  const list = st === 2 ? its : ss, n = list.length;
  if (st === 2 && !n) { st = 1; draw(); return; }
  for (let i = 0; i < n; i++) {
    const it = st === 2 ? list[i] : null;
    const off = !!it && it.kind === 'e' && !emoteAllowed(it.id, curMode());
    const b = mkBtn('wheelBtn ' + (it ? 'wheelItem' : 'wheelSec') + (off ? ' off' : ''),
      it ? (it.icon ? it.icon + ' ' : '') + it.label : t('wheelSector_' + list[i].key));
    b.disabled = off;
    place(b, i, n, it ? rad * 0.8 : rad);
    if (!off) b.addEventListener('click', (e) => { stopEv(e); if (it) { sendItem(it); closeWheel(); } else showItems(i); });
    ri.appendChild(b); bt.push(b);
  }
}
function showSectors() {
  st = 1; its = []; hs = -1; hi = -1;
  ss = hasChat() ? WHEEL_SECTORS.slice() : WHEEL_SECTORS.filter((s) => !s.phrases);
  draw();
}
function showItems(i) {
  const s = ss[i];
  if (!s) return;
  if (s.emotes) { showGrid(); return; }
  its = s.recent ? recentItems() : (s.phrases || []).map((id) => itemFrom('p' + id, lang, hasChat())).filter(Boolean);
  st = 2; hs = i; hi = -1;
  draw();
}
function showGrid() {
  if (!gd) return;
  stopDwell();
  st = 3; hs = -1; hi = -1; bt = [];
  clearEl(ri); ri.style.display = 'none';
  clearEl(gd); gd.classList.remove('hidden');
  for (const e of EMOTES) gd.appendChild(cell(e, 'wheelBtn wheelCell'));
}

export function openWheel(x, y) {
  if (!ensureRoot()) return false;
  prepare();
  const w = typeof window !== 'undefined' ? window : null;
  const vw = (w && w.innerWidth) || 640, vh = (w && w.innerHeight) || 480;
  rad = Math.max(66, Math.min(130, Math.min(vw, vh) / 2 - 56));
  const mx = rad + 60, my = rad + 32;   // kẹp tâm + nửa nút: cả vòng nằm trong màn
  cX = Number.isFinite(x) ? Math.max(mx, Math.min(vw - mx, x)) : vw / 2;
  cY = Number.isFinite(y) ? Math.max(my, Math.min(vh - my, y)) : vh / 2;
  ri.style.left = Math.round(cX) + 'px';
  ri.style.top = Math.round(cY) + 'px';
  rt.classList.remove('hidden');
  showSectors();
  return true;
}
export function closeWheel() {
  stopDwell();
  st = 0; its = []; bt = []; ss = []; hs = -1; hi = -1; ti = null;
  if (rt) rt.classList.add('hidden');
  if (ri) { ri.style.display = ''; clearEl(ri); }
  if (gd) { gd.classList.add('hidden'); clearEl(gd); }
}

function btnOf(el) { for (let n = el; n; n = n.parentNode) if (n.id === 'btnChat' || n.id === 'chatPhraseBtn') return n; return null; }
function onDown(e) {
  sw = false;
  dn = !!st;
  if (st && e && rt && !rt.contains(e.target)) closeWheel(); // chạm ra ngoài = đóng
  if (!e || !btnOf(e.target)) return;
  prepare();
  const p = { id: e.pointerId, x: e.clientX, y: e.clientY };
  if (ht) clearTimeout(ht);
  ht = setTimeout(() => { ht = 0; if (!openWheel(p.x, p.y)) return; ti = p.id; sw = true; }, HOLD);
}
function onMove(e) {
  if (ti === null || !e || e.pointerId !== ti || !st || st === 3) return;
  const dx = e.clientX - cX, dy = e.clientY - cY;
  if (st === 2) {
    if (Math.hypot(dx, dy) <= DEAD) { showSectors(); return; }
    const ii = sectorAt(dx, dy, its.length);
    if (ii !== hi) { hi = ii; mark(ii); }
    return;
  }
  const si = sectorAt(dx, dy, ss.length);
  if (si === ds) { if (si >= 0 && hs !== si) { hs = si; mark(si); } return; }
  stopDwell();
  hs = si; mark(si);
  if (si >= 0) { ds = si; dt = setTimeout(() => { dt = 0; if (st === 1 && ti !== null && ds === si) showItems(si); }, DWELL); }
}
function onUp(e) {
  if (ht) { clearTimeout(ht); ht = 0; return; } // chạm nhanh: click cũ vẫn mở lưới câu
  if (ti === null || !e || e.pointerId !== ti) return;
  if (st === 3) { ti = null; return; } // lưới cử chỉ giữ mở để người chơi chạm
  if (st === 2 && its.length) {
    const it = its[sectorAt(e.clientX - cX, e.clientY - cY, its.length)];
    if (it) sendItem(it);
  }
  closeWheel();
}
function onCancel(e) {
  if (ht) { clearTimeout(ht); ht = 0; }
  if (ti !== null && e && e.pointerId === ti) closeWheel();
}
function onClickCapture(e) {
  if (!sw && e && !hasChat() && (btnOf(e.target) || {}).id === 'btnChat') { stopEv(e); if (!dn) openWheel(); return; }
  if (!sw) return;
  sw = false;
  if (!e || !btnOf(e.target)) return;    // chỉ nuốt click trên chính nút 💬
  if (e.preventDefault) e.preventDefault();
  if (e.stopImmediatePropagation) e.stopImmediatePropagation();
}
function typing(el) {
  if (!el) return false;
  const tag = String(el.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !!el.isContentEditable;
}
function onKey(e) {
  if (!e || e.ctrlKey || e.altKey || e.metaKey) return;
  if (!st) {
    if ((e.key === 'v' || e.key === 'V' || e.code === 'KeyV') && !typing(document.activeElement)) { if (openWheel()) stopEv(e); }
    return;
  }
  if (e.key === 'Escape' || e.key === 'Esc') { stopEv(e); closeWheel(); return; }
  const k = String(e.key || '');
  const d = k === '0' ? 9 : k.length === 1 && k >= '1' && k <= '9' ? k.charCodeAt(0) - 49 : -1;
  if (d < 0) return;
  stopEv(e);
  if (st === 1) { if (d < ss.length) showItems(d); }
  else if (st === 2 && its[d]) { sendItem(its[d]); closeWheel(); }
}

function labelPhraseEmotes() {
  if (ph) ph.textContent = t('wheelSector_emotes');
  for (const it of pb) {
    const e = emoteById(it.id);
    if (!e) continue;
    it.el.textContent = e.icon + ' ' + lab(e);
    it.el.classList.toggle('off', it.el.disabled = !emoteAllowed(it.id, curMode()));
  }
}
// Thêm MỘT lần 24 cử chỉ vào cuối #chatPhrasesBody; gắn contextmenu cho hai nút 💬.
function prepare() {
  if (!bb) {
    const a = byId('btnChat'), b = byId('chatPhraseBtn');
    if (a || b) {
      bb = true;
      for (const el of [a, b]) if (el && el.addEventListener) el.addEventListener('contextmenu', (e) => { if (e && e.preventDefault) e.preventDefault(); });
    }
  }
  if (!hasDom() || byId('wheelEmotes') || !byId('chatPhrases')) return labelPhraseEmotes();
  const body = byId('chatPhrasesBody');
  if (body) {
    const wrap = document.createElement('div'); wrap.className = 'chatPhraseGroup'; wrap.id = 'wheelEmotes';
    ph = document.createElement('h4'); wrap.appendChild(ph);
    const g = document.createElement('div'); g.className = 'chatPhraseGrid';
    for (const e of EMOTES) { const b = cell(e, 'chatPhraseBtn wheelEmoteBtn'); g.appendChild(b); pb.push({ el: b, id: e.id }); }
    wrap.appendChild(g); body.appendChild(wrap);
  }
  return labelPhraseEmotes();
}

function chatHintWatch() {
  if (hd) return;
  const c = chatNow();
  let isOpen = false;
  try { isOpen = !!(c && c.isOpen); } catch (e) { isOpen = false; }
  if (!isOpen) return;
  hd = true;
  try { if (typeof localStorage !== 'undefined') localStorage.setItem('hp3d.wheelHint', '1'); } catch (e) { }
  let touch = false;
  try { touch = typeof G.isTouch === 'function' ? !!G.isTouch() : !!G.isTouch; } catch (e) { touch = false; }
  const ui = G && G.ui;
  if (ui && typeof ui.toast === 'function') { try { ui.toast(t(touch ? 'wheelOpenHint' : 'wheelKeyHint'), 5000); } catch (e) { } }
}

export function init(ctx) {
  G = ctx || {};
  try { hd = typeof localStorage !== 'undefined' && localStorage.getItem('hp3d.wheelHint') === '1'; } catch (e) { hd = false; }
  if (hasDom() && !bd) {
    bd = true;
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', onUp, true);
    document.addEventListener('pointercancel', onCancel, true);
    document.addEventListener('click', onClickCapture, true);
    document.addEventListener('keydown', onKey, true);
    onLangChange(() => {
      labelPhraseEmotes();
      if (st === 1) showSectors();
      else if (st === 2 && hs >= 0) showItems(hs);
    });
  }
  on('frame', chatHintWatch);
}
