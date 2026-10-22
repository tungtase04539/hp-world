// js/ui/wardrobe.js — D1-17a: nối cử chỉ vào nhân vật; D1-17b: tủ đồ nhập vai (DOT1_SPEC §2.4, §3 D1-17b).
// - Mở từ nút 👕 #btnWardrobe (D1-2 đặt sẵn) hoặc openWardrobe() (bánh xe câu D1-16 gọi).
// - Online: gửi ACTION.OUTFIT / ACTION.PROP cho MÁY CHỦ (trọng tài lưu characters.rp_outfit/rp_prop).
// - Chơi một mình: lưu {outfit, prop} vào localStorage hp3d.rp, khôi phục lúc init.
// - Mọi vùng chạm ≥ 48 px; đóng bằng Esc hoặc nút ✕; nhãn vi/en lấy từ dữ liệu dùng chung.
import { on } from '../gamehooks.js';
import { emoteById } from '../shared/emotes.js';
import { OUTFITS, PROPS, RP_MIN_GAP_MS, outfitById, propById } from '../shared/roleplay.js';
import { ACTION } from '../shared/protocol.js';
import { t, tf, lang, onLangChange } from '../i18n.js';

const MOVE2 = 0.25;              // (0,5 m)^2 — đi xa hơn chỗ bắt đầu cử chỉ thì tự dừng
const SAVE_KEY = 'hp3d.rp';

let ctxRef = null;
let panel = null;                // { root, title, note, role, outfitH, propH, outfits, props }
let cur = { outfit: 0, prop: 0 };
let lockedUntil = 0, lockTimer = 0;
let hudBound = false, keyBound = false, langBound = false;

const domReady = () => typeof document !== 'undefined' && !!document && typeof document.createElement === 'function' && !!document.body;

function byId(id) {
  try { return typeof document !== 'undefined' && typeof document.getElementById === 'function' ? document.getElementById(id) : null; }
  catch (e) { return null; }
}

// ---- D1-17a: cử chỉ của mình (giữ nguyên hành vi đã gộp) ----
function initEmotes(ctx, P) {
  if (!P || typeof P.playEmote !== 'function') return;
  const soc = ctx.net && ctx.net.social;
  const myId = () => (soc && typeof soc.myNetId === 'function' ? soc.myNetId() : -1);
  let start = null;   // { x, z } chỗ bắt đầu cử chỉ, null khi không có cử chỉ

  // Dừng cử chỉ của mình; gửi EMOTE 0 nếu đó là cử chỉ LẶP và đang online (cử chỉ một lần tự hết).
  function stop(send) {
    const id = typeof P.emoteId === 'function' ? P.emoteId() : 0;
    if (typeof P.stopEmote === 'function') P.stopEmote();
    start = null;
    const e = id ? emoteById(id) : null;
    if (send && e && e.loop && soc && typeof soc.stopEmote === 'function') soc.stopEmote();
  }

  on('emote', (a) => {
    const id = a && typeof a === 'object' ? a.id : a;
    if (P.playEmote(id) === false) { start = null; return; }
    const p = ctx.pState && ctx.pState.pos;
    start = p ? { x: p.x, z: p.z } : null;
  });

  on('frame', (dt) => {
    if (typeof P.tickEmote === 'function') P.tickEmote(dt);
    if (!start) return;
    if (typeof P.emoteId === 'function' && !P.emoteId()) { start = null; return; }   // cử chỉ một lần đã hết
    const p = ctx.pState && ctx.pState.pos;
    if (!p) return;
    const dx = p.x - start.x, dz = p.z - start.z;
    if (dx * dx + dz * dz > MOVE2) stop(true);
  });

  on('mount', () => stop(true));   // lên/xuống xe đều dừng cử chỉ

  // Máy chủ tự dừng cử chỉ LẶP của mình (EVENT EMOTE [myNetId, 0], §2.8) → dừng tại chỗ, không gửi lại.
  if (soc && typeof soc.on === 'function') {
    soc.on('emote', (ev) => {
      if (!ev || ev.id !== 0) return;
      const own = myId();
      if (own < 0 || ev.netId === own) stop(false);
    });
  }
}

// ---- D1-17b: tủ đồ nhập vai ----
function social() {
  const s = ctxRef && ctxRef.net && ctxRef.net.social;
  try { return s && typeof s.enabled === 'function' && s.enabled() ? s : null; } catch (e) { return null; }
}
function player() { return ctxRef && ctxRef.player; }
function label(o) { return lang === 'en' ? o.en : o.vi; }
function locked() { return Date.now() < lockedUntil; }

function loadSaved() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(SAVE_KEY) : null;
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (!v || typeof v !== 'object') return null;
    const o = outfitById(Number(v.outfit)), p = propById(Number(v.prop));
    return { outfit: o ? o.id : 0, prop: p ? p.id : 0 };
  } catch (e) { return null; }
}
function saveSaved() {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(SAVE_KEY, JSON.stringify({ outfit: cur.outfit, prop: cur.prop }));
  } catch (e) { /* chế độ riêng tư / đầy bộ nhớ: bỏ qua */ }
}

function setActive() {
  if (!panel) return;
  for (const b of panel.outfitBtns) b.classList.toggle('on', Number(b.rpId) === cur.outfit);
  for (const b of panel.propBtns) b.classList.toggle('on', Number(b.rpId) === cur.prop);
  const o = outfitById(cur.outfit);
  const role = o && o.id ? (lang === 'en' ? o.role_en : o.role_vi) : null;
  panel.role.textContent = role ? tf('rpTag', { ROLE: role }) : '';
  panel.role.classList.toggle('hidden', !role);
  for (const b of [...panel.outfitBtns, ...panel.propBtns]) b.setAttribute('aria-pressed', b.classList.contains('on') ? 'true' : 'false');
}
function setLocked(on) {
  if (!panel) return;
  for (const b of [...panel.outfitBtns, ...panel.propBtns]) b.disabled = !!on;
}
function afterChange() {
  setActive();
  lockedUntil = Date.now() + RP_MIN_GAP_MS;
  setLocked(true);
  if (lockTimer) clearTimeout(lockTimer);
  lockTimer = setTimeout(() => { lockTimer = 0; setLocked(false); }, RP_MIN_GAP_MS);
}

function applyOutfit(id) {
  const o = outfitById(id);
  if (!o || id === cur.outfit || locked()) return false;
  const P = player();
  cur.outfit = o.id;
  if (P && typeof P.setOutfit === 'function') { try { P.setOutfit(o.id); } catch (e) { } }
  afterChange();
  const soc = social();
  if (soc && typeof soc.action === 'function') {
    try { soc.action(ACTION.OUTFIT, 0, o.id); } catch (e) { }
  } else saveSaved();
  return true;
}
function applyProp(id) {
  const p = propById(id);
  if (!p || id === cur.prop || locked()) return false;
  const P = player();
  cur.prop = p.id;
  if (P && typeof P.setProp === 'function') { try { P.setProp(p.id); } catch (e) { } }
  afterChange();
  const soc = social();
  if (soc && typeof soc.action === 'function') {
    try { soc.action(ACTION.PROP, 0, p.id); } catch (e) { }
  } else saveSaved();
  return true;
}

function mkButton(cls, txt) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = cls; b.textContent = txt;
  return b;
}

function ensurePanel() {
  if (panel) return panel;
  if (!domReady()) return null;
  const root = document.createElement('aside');
  root.id = 'rpPanel';
  root.className = 'rpPanel hidden';
  root.setAttribute('data-hud', '1');
  root.setAttribute('role', 'dialog');
  const head = document.createElement('div'); head.className = 'rpHead';
  const title = document.createElement('b'); title.className = 'rpTitle';
  const close = mkButton('rpClose', '✕');
  close.setAttribute('aria-label', 'Esc');
  close.addEventListener('click', (e) => { if (e && e.preventDefault) e.preventDefault(); closeWardrobe(); });
  head.appendChild(title); head.appendChild(close);
  const note = document.createElement('p'); note.className = 'rpNote';
  const role = document.createElement('div'); role.className = 'rpRole hidden';
  const secO = document.createElement('div'); secO.className = 'rpSec';
  const outfitH = document.createElement('h4'); outfitH.className = 'rpSecTitle';
  const outfits = document.createElement('div'); outfits.className = 'rpGrid';
  secO.appendChild(outfitH); secO.appendChild(outfits);
  const secP = document.createElement('div'); secP.className = 'rpSec';
  const propH = document.createElement('h4'); propH.className = 'rpSecTitle';
  const props = document.createElement('div'); props.className = 'rpGrid';
  secP.appendChild(propH); secP.appendChild(props);
  root.appendChild(head); root.appendChild(note); root.appendChild(role); root.appendChild(secO); root.appendChild(secP);
  document.body.appendChild(root);

  const outfitBtns = [], propBtns = [];
  for (const o of OUTFITS) {
    const b = mkButton('rpItem', '');
    b.rpId = o.id;
    b.addEventListener('click', () => applyOutfit(o.id));
    outfits.appendChild(b); outfitBtns.push(b);
  }
  for (const p of PROPS) {
    const b = mkButton('rpItem', '');
    b.rpId = p.id;
    b.addEventListener('click', () => applyProp(p.id));
    props.appendChild(b); propBtns.push(b);
  }
  panel = { root, title, note, role, outfitH, propH, outfits, props, outfitBtns, propBtns };
  relabel();
  return panel;
}

function relabel() {
  if (!panel) return;
  panel.title.textContent = t('rpTitle');
  panel.note.textContent = t('rpNote');
  panel.outfitH.textContent = t('rpOutfit');
  panel.propH.textContent = t('rpProp');
  for (const b of panel.outfitBtns) {
    const o = outfitById(b.rpId);
    if (!o) continue;
    b.textContent = label(o);
    b.title = t('rpWear') + ': ' + label(o);
    b.setAttribute('aria-label', b.title);
  }
  for (const b of panel.propBtns) {
    const p = propById(b.rpId);
    if (!p) continue;
    b.textContent = label(p);
    b.title = t('rpHold') + ': ' + label(p);
    b.setAttribute('aria-label', b.title);
  }
  setActive();
}

export function openWardrobe() {
  const p = ensurePanel();
  if (!p) return false;
  bindKey();
  relabel();
  p.root.classList.remove('hidden');
  return true;
}
export function closeWardrobe() { if (panel) panel.root.classList.add('hidden'); }
export function isWardrobeOpen() { return !!(panel && !panel.root.classList.contains('hidden')); }

function bindHud() {
  if (hudBound) return;
  const b = byId('btnWardrobe');
  if (!b) return;
  hudBound = true;
  b.classList.remove('hidden');
  b.textContent = '👕';
  b.title = t('rpBtn');
  if (b.setAttribute) b.setAttribute('aria-label', t('rpBtn'));
  b.addEventListener('click', (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();
    if (isWardrobeOpen()) closeWardrobe(); else openWardrobe();
  });
}

function bindKey() {
  if (keyBound || typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
  keyBound = true;
  const onKey = (e) => {
    if (!isWardrobeOpen()) return;
    if (e.key === 'Escape' || e.key === 'Esc') {
      if (e.preventDefault) e.preventDefault();
      if (e.stopPropagation) e.stopPropagation();
      closeWardrobe();
    }
  };
  document.addEventListener('keydown', onKey, true);
  if (typeof window !== 'undefined' && window !== document && typeof window.addEventListener === 'function') window.addEventListener('keydown', onKey, true);
}

export function init(ctx) {
  ctxRef = ctx || null;
  const P = ctx && ctx.player;
  initEmotes(ctx || {}, P);
  // Trạng thái hiện tại của nhân vật (nếu có), rồi khôi phục lựa chọn đã lưu khi chơi một mình.
  if (P && typeof P.outfitId === 'function') { try { cur.outfit = P.outfitId() | 0; } catch (e) { } }
  if (P && typeof P.propId === 'function') { try { cur.prop = P.propId() | 0; } catch (e) { } }
  const saved = loadSaved();
  if (saved) {
    cur = saved;
    if (P && typeof P.setOutfit === 'function') { try { P.setOutfit(cur.outfit); } catch (e) { } }
    if (P && typeof P.setProp === 'function') { try { P.setProp(cur.prop); } catch (e) { } }
  }
  bindHud();
  bindKey();
  if (!langBound) { langBound = true; onLangChange(() => relabel()); }
}
