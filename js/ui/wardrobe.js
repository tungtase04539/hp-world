// js/ui/wardrobe.js — D1-17a: nối cử chỉ vào nhân vật; D1-17b: tủ đồ nhập vai (DOT1_SPEC §2.4, §3 D1-17b).
// - Mở từ nút 👕 #btnWardrobe (D1-2 đặt sẵn) hoặc openWardrobe() (bánh xe câu D1-16 gọi).
// - Online: gửi ACTION.OUTFIT / ACTION.PROP cho MÁY CHỦ (trọng tài lưu characters.rp_outfit/rp_prop).
// - Chơi một mình: lưu {outfit, prop} vào localStorage hp3d.rp, khôi phục lúc init.
// - Mọi vùng chạm ≥ 48 px; đóng bằng Esc hoặc nút ✕; nhãn vi/en lấy từ dữ liệu dùng chung.
import { on, emit } from '../gamehooks.js';
import { emoteById } from '../shared/emotes.js';
import { OUTFITS, PROPS, RP_MIN_GAP_MS, outfitById, propById, roleplayOf } from '../shared/roleplay.js';
import { ACTION, ACTION_RESULT } from '../shared/protocol.js';
import { t, tf, lang, onLangChange } from '../i18n.js';
import { STARTER_ITEMS } from '../shared/quest3_catalog.js';
import { passportSummary } from '../passport3_core.js';

const MOVE2 = 0.25;              // (0,5 m)^2 — đi xa hơn chỗ bắt đầu cử chỉ thì tự dừng
const SAVE_KEY = 'hp3d.rp';

let ctxRef = null;
let panel = null;                // { root, title, note, role, outfitH, propH, outfits, props }
let cur = { outfit: 0, prop: 0 };
let lockedUntil = 0, lockTimer = 0;
let hudBound = false, keyBound = false, langBound = false;
let quest3Items = [], quest3Stamps = [];

// Entitlements are separate from the 12 outfit/prop byte values and hp3d.rp.
// The integration supplies committed server state or the solo reducer result.
export function setQuest3Entitlements(items = [], stamps = []) {
  quest3Items = [...new Set((Array.isArray(items) ? items : []).filter(id => STARTER_ITEMS.includes(id)))];
  quest3Stamps = passportSummary(stamps).stamps;
  relabel();
}

function entitlementText() {
  const en = lang === 'en';
  const names = {
    starter_jacket: en ? 'Delivery jacket' : 'Áo giao hàng',
    starter_helmet: en ? 'Plain helmet' : 'Mũ bảo hiểm trơn',
    starter_bag: en ? 'Delivery bag' : 'Cặp hàng',
    starter_ticket: en ? 'Free starter ticket' : 'Vé khởi đầu miễn phí',
  };
  const lines = quest3Items.map(id => `${names[id]} — ${en ? 'entitlement saved, awaiting wardrobe availability' : 'đã giữ quyền nhận, chờ tủ đồ hỗ trợ'}`);
  const summary = passportSummary(quest3Stamps);
  if (summary.count) lines.push(`${en ? 'Hải Phòng passport' : 'Hộ chiếu Hải Phòng'}: ${summary.count}/${summary.total}${summary.title ? ` — ${en ? summary.title.en : summary.title.vi}` : ''}`);
  return lines.join('\n');
}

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
    // trên xe: vị trí chạy theo xe — luật 0,5 m chỉ cho người đi bộ (lên/xuống xe đã dừng cử chỉ qua on('mount'))
    if (ctx.pState.mounted) { start.x = p.x; start.z = p.z; return; }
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

function wear(outfit, prop) {
  const P = player();
  if (outfit !== cur.outfit) { cur.outfit = outfit; if (P && typeof P.setOutfit === 'function') { try { P.setOutfit(outfit); } catch (e) { } } }
  if (prop !== cur.prop) { cur.prop = prop; if (P && typeof P.setProp === 'function') { try { P.setProp(prop); } catch (e) { } } }
  setActive();
}
// Online: máy chủ là trọng tài — bị từ chối (RATE/INVALID/BUSY/hết giờ) thì trả lại đồ cũ trên nhân vật của mình.
function send(type, id, back) {
  const soc = social();
  if (!soc || typeof soc.action !== 'function') { saveSaved(); return; }
  try {
    Promise.resolve(soc.action(type, 0, id)).then((code) => {
      if (code !== ACTION_RESULT.OK) back();
    }, () => back());
  } catch (e) { back(); }
}
function applyOutfit(id) {
  const o = outfitById(id);
  if (!o || id === cur.outfit || locked()) return false;
  const prev = cur.outfit;
  wear(o.id, cur.prop);
  emit('npcTalkOutfitChanged');
  afterChange();
  send(ACTION.OUTFIT, o.id, () => { if (cur.outfit === o.id) { wear(prev, cur.prop); emit('npcTalkOutfitChanged', false); } });
  return true;
}
function applyProp(id) {
  const p = propById(id);
  if (!p || id === cur.prop || locked()) return false;
  const prev = cur.prop;
  wear(cur.outfit, p.id);
  afterChange();
  send(ACTION.PROP, p.id, () => { if (cur.prop === p.id) wear(cur.outfit, prev); });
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
  const entitlements = document.createElement('p'); entitlements.className = 'rpNote hidden';
  entitlements.style.whiteSpace = 'pre-line';
  entitlements.setAttribute('aria-live', 'polite');
  const secO = document.createElement('div'); secO.className = 'rpSec';
  const outfitH = document.createElement('h4'); outfitH.className = 'rpSecTitle';
  const outfits = document.createElement('div'); outfits.className = 'rpGrid';
  secO.appendChild(outfitH); secO.appendChild(outfits);
  const secP = document.createElement('div'); secP.className = 'rpSec';
  const propH = document.createElement('h4'); propH.className = 'rpSecTitle';
  const props = document.createElement('div'); props.className = 'rpGrid';
  secP.appendChild(propH); secP.appendChild(props);
  root.appendChild(head); root.appendChild(note); root.appendChild(role); root.appendChild(entitlements); root.appendChild(secO); root.appendChild(secP);
  document.body.appendChild(root);

  const outfitBtns = [], propBtns = [];
  for (const o of OUTFITS.filter(o => o.id < 32)) {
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
  panel = { root, title, note, role, entitlements, outfitH, propH, outfits, props, outfitBtns, propBtns };
  relabel();
  return panel;
}

function relabel() {
  if (!panel) return;
  panel.title.textContent = t('rpTitle');
  panel.note.textContent = t('rpNote');
  panel.outfitH.textContent = t('rpOutfit');
  panel.propH.textContent = t('rpProp');
  panel.entitlements.textContent = entitlementText();
  panel.entitlements.classList.toggle('hidden', !panel.entitlements.textContent);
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
  // Online: máy chủ gửi EVENT LOOK của CHÍNH mình sau CAPS (đồ đã lưu ở characters.rp_*) và sau mỗi lần đổi —
  // áp lên nhân vật của mình, thay giá trị chơi-một-mình trong localStorage (vòng sửa 1).
  const soc = ctx && ctx.net && ctx.net.social;
  if (soc && typeof soc.on === 'function') {
    soc.on('look', (ev) => {
      if (!ev || !ev.bytes || typeof soc.myNetId !== 'function' || ev.netId !== soc.myNetId()) return;
      const rp = roleplayOf(ev.bytes);
      wear(rp.outfit, rp.prop);
    });
  }
  bindHud();
  bindKey();
  if (!langBound) { langBound = true; onLangChange(() => relabel()); }
}
