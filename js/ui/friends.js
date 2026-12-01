// js/ui/friends.js — D1-19: bạn bè, tin riêng, mức tin cậy (DOT1_SPEC §D1-19); MÁY CHỦ quyết mọi thứ xã hội.
import { on } from '../gamehooks.js';
import { t, tf, onLangChange } from '../i18n.js';
import { SPAWNS } from '../shared/spawns.js';
import { ACTION, ACTION_RESULT, FRIEND_KIND, TEA_KIND } from '../shared/protocol.js';
import { blurText } from './soft_focus.js';
import { friendChannelView } from './channel.js';   // D2-8: nhãn "Kênh N" + nút "Theo bạn" trên dòng bạn

const HK = 'hp3d.hideStrangerEmotes';
// ---- hàm THUẦN ----
export function fmtLeft(ms) {
  const s = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export function withChannel(list, entry, first) {
  const o = (Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object' && x.id);
  if (!entry || typeof entry !== 'object' || !entry.id) return o;
  const r = o.filter((x) => x.id !== entry.id);
  if (first) r.unshift(entry); else r.push(entry);
  return r;
}
export function withoutChannel(list, id) {
  return (Array.isArray(list) ? list : []).filter((x) => x && typeof x === 'object' && x.id && x.id !== id);
}
export function errKey(error) {
  const e = String(error == null ? '' : error);
  const F = { friend_code_invalid: 'mpErr_friend_code_invalid', friend_limit: 'mpErr_friend_limit',
    friend_exists: 'mpErr_friend_exists', friend_denied: 'mpErr_friend_denied',
    rate_limited: 'actRes_5', timeout: 'actRes_5', network: 'mpErr_network', unauthorized: 'mpErr_unauthorized' };
  if (F[e]) return F[e];
  const k = 'mpErr_' + e;
  return e && t(k) !== k ? k : 'teaDenied';
}
export function trustLines(p) {
  const o = p && typeof p === 'object' ? p : {};
  const lv = Math.max(0, Math.min(2, Number(o.level) | 0)), nx = o.nextLevel == null ? -1 : Number(o.nextLevel) | 0;
  const out = [{ key: 'trustNow', params: { LEVEL: t('trustLevel_' + lv) } }];
  if (nx > lv && nx <= 2) {
    out.push({ key: 'trustNext', params: { LEVEL: t('trustLevel_' + nx),
      MIN: Math.max(0, Math.ceil((Number(o.needPlayS) || 0) / 60)),
      HOURS: Math.max(0, Math.ceil((Number(o.needAgeS) || 0) / 3600)) } });
  } else if (lv >= 2) out.push({ key: 'trustMax' });
  out.push({ key: 'trustHelp' });
  if (o.caps && typeof o.caps === 'object' && !o.caps.readFree) out.push({ key: 'trustAgeNote' });
  return out;
}

// ---- trạng thái ----
let C = null, S = null, Ch = null, built = false, TP = null, PREFS = null;
let F = new Map(), NM = new Set();
const FC = new Map();      // D2-8: fno → kênh bạn đang ở (chỉ khi khác kênh mình; 0 = cùng kênh → không giữ)
let dmF = 0, dmN = '', hide = false, refT = 0, lastP = 0, chan = '', ppO = false, chO = null, enL = null;
let filD = false, raL = null, codeEnd = 0, codeT = 0, teaEl = null, teaT = 0;
const E = {}, L = [], MR = new Map();
let pick = null;

const d = () => { try { return typeof document !== 'undefined' ? document : null; } catch (e) { return null; } };
const $ = (id) => { try { const x = d(); return x && typeof x.getElementById === 'function' ? x.getElementById(id) : null; } catch (e) { return null; } };
function mk(tag, cls, id) {
  const x = d();
  if (!x || typeof x.createElement !== 'function') return null;
  const e = x.createElement(tag);
  if (cls) e.className = cls;
  if (id) e.id = id;
  return e;
}
function lb(e, k) { if (e) { L.push({ el: e, key: k }); e.textContent = t(k); } return e; }
function tst(s) { try { if (s && C && C.ui && typeof C.ui.toast === 'function') C.ui.toast(s, 2600); } catch (e) { } }
function unref(x) { try { if (x && typeof x.unref === 'function') x.unref(); } catch (e) { } return x; }
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
function en() { try { return !!(S && typeof S.enabled === 'function' && S.enabled()); } catch (e) { return false; } }
function cap(k) {
  try {
    const p = S && typeof S.trust === 'function' ? (S.trust() || TP) : TP;
    return !!(p && p.caps && p.caps[k]);
  } catch (e) { return !!(TP && TP.caps && TP.caps[k]); }
}
function H() { try { return S && S.http ? S.http : null; } catch (e) { return null; } }
function nm(id) {
  try { const n = S && typeof S.nameOf === 'function' ? String(S.nameOf(id) || '') : ''; return n || ('#' + (id | 0)); }
  catch (e) { return '#' + (id | 0); }
}
function an(id) { for (const s of SPAWNS) if (s.id === id) return s.name; return String(id == null ? '' : id); }
function ai(a) { const s = SPAWNS[(a | 0) - 1]; return s ? s.id : null; }
function rh() { try { return typeof localStorage !== 'undefined' && localStorage.getItem(HK) === '1'; } catch (e) { return false; } }
function wh(v) { try { if (typeof localStorage !== 'undefined') localStorage.setItem(HK, v ? '1' : '0'); } catch (e) { } }

// ---- đầu vào ----
export function init(ctx) {
  try {
    if (C || !ctx) return;
    C = ctx;
    const soc = ctx.net && ctx.net.social;
    if (!soc || typeof soc.on !== 'function') return;
    S = soc;
    hide = rh();
    TP = typeof soc.trust === 'function' ? (soc.trust() || null) : null;
    on('frame', frame);
    onLangChange(relabel);
    S.on('friend', onFriend);
    S.on('trust', (p) => { TP = p && typeof p === 'object' ? p : null; renderTrust(); });
    S.on('enabled', () => { try { frame(); } catch (e) { } });
    S.on('tea', onTea);
    S.on('dm', onDm);
    S.on('friendChannel', onFriendChannel);   // D2-8
  } catch (e) { }
}

function frame() {
  try {
    if (!Ch) {
      const c = C && C.net && typeof C.net.chat === 'function' ? C.net.chat() : null;
      if (!c) return;
      Ch = c;
      wire();
    }
    if (!built) { if (en()) build(); else return; }
    poll();
  } catch (e) { }
}

function wire() {
  if (!Ch) return;
  try { Ch.onSend((ch, text) => (ch === 'dm' ? !!S.sendDm(text) : undefined)); } catch (e) { }
  try {
    Ch.addMenuItem({ key: 'tea', label: () => t('teaInvite'), visible: () => cap('teaInvite'), run: teaRun });
  } catch (e) { }
}

async function teaRun(netId) {
  try {
    const c = await S.action(ACTION.TEA_INVITE, netId | 0, 0), R = ACTION_RESULT;
    tst(c === R.OK ? tf('teaSent', { NAME: nm(netId) }) : c === R.TOO_FAR ? t('actRes_6')
      : c === R.RATE ? t('actRes_5') : c === R.ALREADY ? t('actRes_7') : t('teaDenied'));
  } catch (e) { tst(t('teaDenied')); }
}

// ---- dựng giao diện trong bảng 👥 ----
function build() {
  const pp = $('playersPanel');
  if (!pp) return;
  const tabs = mk('div', 'frTabs', 'frTabs'), bN = mk('button', 'frTabBtn on', 'frTabNear'), bF = mk('button', 'frTabBtn', 'frTabFr');
  if (!tabs || !bN || !bF) return;
  bN.type = 'button'; bF.type = 'button';
  lb(bN, 'ppTitle'); lb(bF, 'frTab');
  bN.addEventListener('click', () => { try { pp.classList.remove('fr'); bN.classList.add('on'); bF.classList.remove('on'); } catch (e) { } });
  bF.addEventListener('click', () => { try { pp.classList.add('fr'); bF.classList.add('on'); bN.classList.remove('on'); } catch (e) { } refresh(); });
  tabs.append(bN, bF);
  pp.insertBefore(tabs, pp.firstChild);
  E.tabs = tabs;
  bF.dataset.coach='social.friends';
  const pane = mk('div', 'frPane', 'frPane');
  if (!pane) return;
  pp.appendChild(pane);
  E.pane = pane;
  const sT = mk('div', 'frSec');
  sT.appendChild(lb(mk('h4'), 'trustTitle'));
  E.trust = mk('div', 'frTrust', 'frTrust');
  sT.appendChild(E.trust);
  pane.appendChild(sT);
  E.list = mk('div', 'frList', 'frList');
  pane.appendChild(E.list);

  const sC = mk('div', 'frSec');
  sC.appendChild(lb(mk('h4'), 'frCodeTitle'));
  E.codeBtn = mk('button', 'frBtn', 'frCodeMake');
  E.codeBtn.type = 'button';
  lb(E.codeBtn, 'frCodeMake');
  E.codeBtn.addEventListener('click', makeCode);
  sC.appendChild(E.codeBtn);
  E.codeBox = mk('div', 'frCodeBox hidden', 'frCodeBox');
  E.codeVal = mk('div', 'frCodeVal', 'frCodeVal');
  E.codeLeft = mk('div', 'frCodeLeft', 'frCodeLeft');
  if (E.codeBox) {
    E.codeBox.append(E.codeVal, E.codeLeft, lb(mk('div', 'frNote'), 'frCodeNote'));
    sC.appendChild(E.codeBox);
  }
  E.codeMsg = mk('div', 'frErr', 'frCodeMsg');
  sC.appendChild(E.codeMsg);
  const r2 = mk('div', 'frRow2');
  E.codeIn = mk('input', 'frIn', 'frCodeIn');
  E.codeIn.type = 'text';
  try { E.codeIn.setAttribute('enterkeyhint', 'send'); E.codeIn.setAttribute('autocomplete', 'off'); } catch (e) { }
  E.codeIn.placeholder = t('frCodeEnter');
  E.codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { try { e.preventDefault(); } catch (_) { } redeem(); } });
  E.codeGo = mk('button', 'frBtn frSend', 'frCodeGo');
  E.codeGo.type = 'button';E.codeGo.dataset.coach='social.friend';
  lb(E.codeGo, 'chatSend');
  E.codeGo.addEventListener('click', redeem);
  r2.append(E.codeIn, E.codeGo);
  sC.appendChild(r2);
  pane.appendChild(sC);

  const sP = mk('div', 'frSec');
  sP.appendChild(lb(mk('h4'), 'frPrivacy'));
  E.area = chk(sP, 'frChkArea', 'frShowArea');
  E.online = chk(sP, 'frChkOnline', 'frShowOnline');
  E.tea = chk(sP, 'frChkTea', 'frTeaPref');
  E.hide = chk(sP, 'frChkHide', 'frHideEmotes');
  pane.appendChild(sP);
  if (E.area) E.area.box.addEventListener('change', () => pref(E.area.box, 'showArea'));
  if (E.online) E.online.box.addEventListener('change', () => pref(E.online.box, 'showOnline'));
  if (E.tea) E.tea.box.addEventListener('change', () => pref(E.tea.box, 'teaInvites'));
  if (E.hide) {
    E.hide.box.checked = hide;
    E.hide.box.addEventListener('change', () => { hide = !!E.hide.box.checked; wh(hide); filD = false; applyFilter(); });
  }
  try {
    if (C.ui && typeof C.ui.registerModal === 'function') C.ui.registerModal({
      isOpen: () => !!(pick && pick.root && !pick.root.classList.contains('hidden')),
      close: () => pickDone(null), blocking: true,
    });
  } catch (e) { }
  built = true;
  renderTrust();
}

function chk(parent, id, key) {
  const w = mk('label', 'frChk', 'frW_' + id), box = mk('input', '', id);
  if (!w || !box) return null;
  box.type = 'checkbox';
  w.append(box, lb(mk('span', 'frChkText'), key));
  parent.appendChild(w);
  return { wrap: w, box };
}

function relabel() {
  try {
    for (const x of L) x.el.textContent = t(x.key);
    if (E.codeIn) E.codeIn.placeholder = t('frCodeEnter');
    if (E.dmBlock) E.dmBlock.textContent = t('frBlock');
    renderList(); renderTrust(); applyChannel();
  } catch (e) { }
}

// ---- danh sách bạn bè ----
async function refresh() {
  const h = H();
  if (!h || typeof h.friends !== 'function') return;
  try {
    const r = await h.friends();
    if (!r || !r.ok) return;
    const m = new Map(), ns = new Set();
    for (const f of r.friends || []) if (f && typeof f === 'object') {
      m.set(f.fno | 0, f);
      if (f.displayName) ns.add(String(f.displayName));
    }
    F = m; NM = ns; filD = false;
    if (r.prefs && typeof r.prefs === 'object') {
      PREFS = { showArea: !!r.prefs.showArea, showOnline: !!r.prefs.showOnline, teaInvites: !!r.prefs.teaInvites };
      boxes();
    }
    renderList(); renderTrust(); applyFilter(); applyChannel();
  } catch (e) { }
}

function schedule(now) {
  if (refT) clearTimeout(refT);
  refT = unref(setTimeout(() => { refT = 0; refresh(); }, now ? 0 : 1000));
}
function boxes() {
  if (!PREFS) return;
  if (E.area) E.area.box.checked = !!PREFS.showArea;
  if (E.online) E.online.box.checked = !!PREFS.showOnline;
  if (E.tea) E.tea.box.checked = !!PREFS.teaInvites;
}

function renderList() {
  const box = E.list;
  if (!box) return;
  box.innerHTML = '';
  const rows = [...F.values()].sort((a, b) => ((b.online ? 1 : 0) - (a.online ? 1 : 0))
    || String(a.displayName || '').localeCompare(String(b.displayName || '')));
  if (!rows.length) {
    const e = mk('div', 'ppEmpty');
    if (e) { e.textContent = t('frEmpty'); box.appendChild(e); }
    return;
  }
  for (const f of rows) box.appendChild(friendRow(f));
}

function friendRow(f) {
  const row = mk('div', 'frRow'), top = mk('div', 'frTop'), dot = mk('span', 'frDot' + (f.online ? ' on' : '')),
    name = mk('span', 'frName');
  name.textContent = String(f.displayName || ('#' + (f.fno | 0)));
  top.append(dot, name);
  const st = mk('div', 'frStatus');
  st.textContent = f.online ? t('frOnline') : t('frOffline');
  if (f.online && f.area) st.textContent += ' · ' + tf('frNear', { PLACE: an(f.area) });
  // D2-8: bạn đang ở kênh khác mình → nhãn "Kênh N" + nút "Theo bạn" (máy chủ quyết; xem followFriend).
  const fv = friendChannelView(f.online ? FC.get(f.fno | 0) || 0 : 0);
  if (fv.show) st.textContent += ' · ' + fv.text;
  const acts = mk('div', 'frActs');
  acts.append(actBtn(t('frMsg'), () => dmStart(f), ''), actBtn(t('frRemove'), () => removeAsk(f), 'warn'),
    actBtn(t('frBlock'), () => blockAsk(f), 'danger'));
  if (fv.show) {
    const b = actBtn(fv.label, () => followFriend(f), '');
    if (b) { b.className += ' frChanBtn'; b.id = 'frFollow' + (f.fno | 0); acts.appendChild(b); }
  }
  row.append(top, st, acts);
  return row;
}

// D2-8: FOLLOW chỉ gửi YÊU CẦU; máy chủ trả mã. OK → máy chủ gửi EVENT CHANNEL (lý do FOLLOW) và channel.js báo
// "Đã sang Kênh N" một lần; ở đây chỉ báo khi bị từ chối/chờ (DENIED/RATE/BUSY) — KHÔNG tự tính kênh.
async function followFriend(f) {
  try {
    const code = S && typeof S.follow === 'function' ? await S.follow(f.fno | 0) : ACTION_RESULT.DENIED;
    if (code !== ACTION_RESULT.OK) tst(t('chanFollowDenied'));
  } catch (e) { tst(t('chanFollowDenied')); }
}

function onFriendChannel(p) {
  try {
    if (!p) return;
    const fno = p.fno | 0, ch = p.channel | 0;
    if (!(fno > 0)) return;
    if (ch > 0) FC.set(fno, ch); else FC.delete(fno);
    renderList();
  } catch (e) { }
}

function actBtn(txt, fn, cls) {
  const b = mk('button', 'frBtn' + (cls ? ' ' + cls : ''));
  if (!b) return b;
  b.type = 'button'; b.textContent = txt;
  b.addEventListener('click', (e) => { try { e.stopPropagation(); } catch (_) { } try { fn(); } catch (_) { } });
  return b;
}

// ---- nhắn riêng ----
async function dmStart(f) {
  try {
    const fno = f.fno | 0;
    if (f.dm === 'none') { tst(t('dmNotAllowed')); return; }
    let c = await S.dmOpen(fno);
    if (c === ACTION_RESULT.INVALID) { await refresh(); await delay(1000); c = await S.dmOpen(fno); }
    if (c !== ACTION_RESULT.OK) {
      tst(t(c === ACTION_RESULT.TOO_FAR ? 'actRes_6' : c === ACTION_RESULT.RATE ? 'actRes_5' : 'dmNotAllowed'));
      return;
    }
    dmF = fno; dmN = String(f.displayName || '');
    try { Ch.setChannels(withChannel(Ch.channels(), { id: 'dm', label: () => tf('chanDm', { NAME: dmN }) }, true)); } catch (e) { }
    try { Ch.open(); Ch.hidePlayers(); } catch (e) { }
    applyChannel();
  } catch (e) { }
}
function dropDm() {
  try { if (Ch) Ch.setChannels(withoutChannel(Ch.channels(), 'dm')); } catch (e) { }
  dmF = 0; dmN = '';
  applyChannel();
}
function buildDmBar() {
  if (E.dmBar) return;
  const box = $('chatBox');
  if (!box) return;
  const bar = mk('div', 'frDmBar hidden', 'frDmBar'), n = mk('span', 'frDmName'),
    b = mk('button', 'frBtn danger', 'frDmBlock'), note = mk('div', 'frDmNote hidden');
  if (!bar || !n || !b || !note) return;
  b.type = 'button'; b.textContent = t('frBlock');
  b.addEventListener('click', () => blockAsk({ fno: dmF, displayName: dmN || '#' + (dmF | 0) }));
  bar.append(n, b, note);
  const form = $('chatForm');
  if (form && form.parentNode === box) box.insertBefore(bar, form); else box.appendChild(bar);
  E.dmBar = bar; E.dmName = n; E.dmBlock = b; E.dmNote = note;
}
function applyChannel() {
  if (!built || !Ch) return;
  let ch = '';
  try { ch = Ch.channel(); } catch (e) { }
  chan = ch;                                    // giữ nhịp poll đúng khi chính module đổi kênh
  if (ch !== 'dm') { hideDmBar(); setInput(false); return; }
  buildDmBar();
  if (!E.dmBar) return;
  const f = F.get(dmF);
  if (E.dmName) E.dmName.textContent = dmN || (f ? String(f.displayName || '') : '');
  const free = !!(f && f.dm === 'free' && cap('freeDm'));
  setInput(!free);
  if (E.dmNote) { E.dmNote.textContent = free ? '' : t('dmPresetOnly'); E.dmNote.classList.toggle('hidden', free); }
  let open = false;
  try { open = !!Ch.isOpen; } catch (e) { }
  E.dmBar.classList.toggle('hidden', !open);
}
function hideDmBar() { if (E.dmBar) E.dmBar.classList.add('hidden'); }
// Chỉ mở ô nhập khi MÁY CHỦ nói cặp này được gõ chữ; câu soạn sẵn vẫn đi qua lưới 💬.
function setInput(dis) {
  const inp = $('chatInput');
  if (!inp) return;
  const was = !!inp.disabled;
  inp.disabled = !!dis;
  if (dis) inp.placeholder = t('dmPresetOnly');
  else if (was) { inp.placeholder = ''; try { if (Ch) Ch.relabel(); } catch (e) { } }
}

// ---- chặn / bỏ kết bạn ----
function removeAsk(f) { return friendAct(f, 'frRemoveAsk', t('frRemove'), (h) => h.remove(f.fno | 0)); }
function blockAsk(f) { return friendAct(f, 'frBlockAsk', t('frBlock'), (h) => h.block(f.fno | 0)); }
async function friendAct(f, q, label, fn) {
  try {
    if (!(await choose(tf(q, { NAME: f.displayName }), [{ label, value: 1 }, { label: t('frCancel'), value: 0 }]))) return;
    const h = H(); if (!h) return;
    const r = await fn(h);
    if (r && r.ok) { if (dmF === (f.fno | 0)) dropDm(); schedule(1); } else tst(t(errKey(r && r.error)));
  } catch (e) { }
}
function pref(box, key) {
  const h = H(); if (!h) return;
  const v = !!box.checked;
  h.setPrefs({ [key]: v }).then((r) => {
    if (r && r.ok) { PREFS = { showArea: !!r.showArea, showOnline: !!r.showOnline, teaInvites: !!r.teaInvites }; boxes(); }
    else { box.checked = !v; tst(t(errKey(r && r.error))); }
  }).catch(() => { box.checked = !v; });
}

// ---- dòng tin riêng: nút Báo cáo từng tin của người kia ----
function onDm(p) {
  try {
    if (!p) return;
    const ref = p.msgRef >>> 0;
    if (ref) {
      MR.set(ref, { fno: p.fno | 0, mine: !!p.mine });
      if (MR.size > 300) MR.delete(MR.keys().next().value);
    }
    setTimeout(scanReports, 0);
  } catch (e) { }
}
function scanReports() {
  try {
    const log = $('chatLog');
    if (!log || typeof log.querySelectorAll !== 'function') return;
    for (const row of log.querySelectorAll('.chatLine')) {
      if (!row.classList || !row.classList.contains('dm')) continue;
      if (row.dataset && row.dataset.frRep) continue;
      const ref = Number(row.dataset && row.dataset.msgRef) >>> 0, info = MR.get(ref);
      if (!info) continue;
      if (row.dataset) row.dataset.frRep = '1';
      const f = F.get(info.fno), tag = row.querySelector && row.querySelector('.chatTag');   // Opus: chat.js chỉ biết '#fno' → tên bạn
      if (f && f.displayName && tag) tag.textContent = tf(info.mine ? 'dmTo' : 'dmFrom', { NAME: f.displayName });
      if (info.mine) continue;
      const b = mk('button', 'frRepBtn');
      if (!b) continue;
      b.type = 'button'; b.textContent = t('frReport');
      b.addEventListener('click', (e) => { try { e.stopPropagation(); } catch (_) { } reportLine(ref); });
      row.appendChild(b);
    }
  } catch (e) { }
}
async function reportLine(ref) {
  try {
    const info = MR.get(ref), f = info ? F.get(info.fno) : null;
    const name = f ? String(f.displayName || '') : '#' + (info ? info.fno : 0), opts = [];
    for (let i = 1; i <= 6; i++) opts.push({ label: t('chatReason_' + i), value: i });
    opts.push({ label: t('chatCancel'), value: 0 });
    const reason = await choose(tf('chatReportWhy', { NAME: name }), opts);
    if (reason && S && typeof S.report === 'function') S.report(0, reason | 0, ref >>> 0);
  } catch (e) { }
}

// ---- thẻ chọn/xác nhận (không dùng window.confirm/alert) ----
function pickEl() {
  if (pick) return pick.root;
  const x = d();
  if (!x || !x.body) return null;
  const root = mk('div', 'frCard hidden', 'frChoice'), box = mk('div', 'frCardIn'),
    title = mk('div', 'frAskTitle'), acts = mk('div', 'frActs');
  if (!root || !box || !title || !acts) return null;
  try { root.setAttribute('data-hud', ''); } catch (e) { }
  box.append(title, acts); root.appendChild(box); x.body.appendChild(root);
  pick = { root, title, acts, res: null };
  return root;
}
function choose(title, opts) {
  return new Promise((resolve) => {
    const root = pickEl();
    if (!root || !pick) { resolve(null); return; }
    if (pick.res) { const r0 = pick.res; pick.res = null; r0(null); }
    pick.res = resolve;
    pick.title.textContent = String(title || '');
    pick.acts.innerHTML = '';
    for (const o of opts) pick.acts.appendChild(actBtn(o.label, () => pickDone(o.value), o.value ? '' : 'frCancel'));
    root.classList.remove('hidden');
  });
}
function pickDone(v) {
  if (!pick) return;
  pick.root.classList.add('hidden');
  const r = pick.res; pick.res = null;
  if (r) r(v);
}

// ---- lời mời trà đá đến ----
function onTea(p) {
  try {
    if (!p) return;
    const name = nm(p.netId);
    if (p.kind === TEA_KIND.INVITE) showTea(p);
    else if (p.kind === TEA_KIND.ACCEPTED) { tst(tf('teaAccepted', { NAME: name })); schedule(1); }
    else if (p.kind === TEA_KIND.DECLINED) tst(tf('teaDeclined', { NAME: name }));
    else if (p.kind === TEA_KIND.EXPIRED) tst(t('teaExpired'));
  } catch (e) { }
}
function showTea(p) {
  closeTea();
  const x = d();
  if (!x || !x.body) return;
  const root = mk('div', 'frTea', 'frTea'), msg = mk('div', 'frTeaMsg'), row = mk('div', 'frActs'), small = mk('div', 'frActs frSmall');
  if (!root || !msg || !row || !small) return;
  try { root.setAttribute('data-hud', ''); } catch (e) { }
  const name = nm(p.netId);
  msg.textContent = tf('teaIncoming', { NAME: name });
  row.append(actBtn(t('teaAccept'), () => answerTea(p, 1), ''), actBtn(t('teaLater'), () => answerTea(p, 0), ''));
  small.append(actBtn(t('frBlock'), () => { closeTea(); try { Ch.setBlocked(p.netId, true, name); } catch (e) { } }, 'frSmallBtn'),
    actBtn(t('frReport'), () => { closeTea(); try { Ch.showMenuFor(p.netId, name, 0); } catch (e) { } }, 'frSmallBtn'));
  root.append(msg, row, small);
  x.body.appendChild(root);
  teaEl = root;
  teaT = unref(setTimeout(closeTea, 60000));
}
function answerTea(p, v) {
  try { S.action(ACTION.TEA_ANSWER, p.inviteId >>> 0, v); } catch (e) { }
  closeTea();
}
function closeTea() {
  if (teaT) { clearTimeout(teaT); teaT = 0; }
  if (teaEl) {
    try { if (teaEl.remove) teaEl.remove(); else if (teaEl.parentNode) teaEl.parentNode.removeChild(teaEl); } catch (e) { }
    teaEl = null;
  }
}

// ---- ẩn cử chỉ người lạ (chỉ ở máy) ----
function applyFilter() {
  try {
    const ra = C && C.net && typeof C.net.ra === 'function' ? C.net.ra() : null;
    if (!ra || typeof ra.setEmoteFilter !== 'function') return false;
    if (ra !== raL) { raL = ra; filD = false; }
    ra.setEmoteFilter(hide
      ? (id) => { const n = S && typeof S.nameOf === 'function' ? String(S.nameOf(id) || '') : ''; return !!n && NM.has(n); }
      : null);
    filD = true;
    return true;
  } catch (e) { return false; }
}

function onFriend(p) {
  try {
    if (!p) return;
    const fno = p.fno | 0, f = F.get(fno), a = p.arg | 0;
    if (p.kind === FRIEND_KIND.ONLINE) {
      if (f) { f.online = true; f.area = a > 0 ? ai(a) : null; tst(tf('frCameOnline', { NAME: f.displayName })); }
      renderList();
    } else if (p.kind === FRIEND_KIND.OFFLINE) {
      if (f) { f.online = false; f.area = null; }
      FC.delete(fno);
      renderList();
    } else if (p.kind === FRIEND_KIND.AREA) {
      if (f) f.area = a > 0 ? ai(a) : null;
      renderList();
    } else if (p.kind === FRIEND_KIND.REMOVED) {
      F.delete(fno);
      FC.delete(fno);
      if (dmF === fno) dropDm();
      renderList();
    }
    schedule(0);
  } catch (e) { }
}

// ---- vòng khung ----
function frMode() { const pp = $('playersPanel'); return !!(pp && pp.classList.contains('fr')); }
function poll() {
  const now = Date.now(), socOn = en();
  if (socOn !== enL) {
    enL = socOn;
    if (E.tabs) E.tabs.classList.toggle('hidden', !socOn);
    if (!socOn) { const pp = $('playersPanel'); if (pp) pp.classList.remove('fr'); hideDmBar(); }
  }
  if (!socOn || !Ch) return;
  const o = !!Ch.playersOpen;
  if (o && !ppO && frMode()) refresh();
  ppO = o;
  const io = !!Ch.isOpen;
  if (io !== chO) { chO = io; applyChannel(); }
  if (now - lastP < 250) return;
  lastP = now;
  const ch = Ch.channel();
  if (ch !== chan) { chan = ch; applyChannel(); }
  if (hide && !filD) applyFilter();
}

// ---- mã kết bạn trao tay ----
function showErr(k) { if (E.codeMsg) E.codeMsg.textContent = k ? t(k) : ''; }
async function makeCode() {
  const h = H();
  if (!h || !E.codeBtn) return;
  E.codeBtn.disabled = true;
  try {
    const r = await h.makeCode();
    if (!r || !r.ok) { showErr(errKey(r && r.error)); return; }
    showErr('');
    E.codeVal.textContent = String(r.code || '');
    const end = Date.parse(r.expiresAt);
    codeEnd = Number.isFinite(end) ? end : Date.now() + 600000;
    E.codeBox.classList.remove('hidden');
    tickCode();
    if (!codeT) codeT = unref(setInterval(tickCode, 500));
  } catch (e) { } finally { E.codeBtn.disabled = false; }
}
function tickCode() {
  if (!E.codeBox || !E.codeLeft || E.codeBox.classList.contains('hidden')) return;
  const left = codeEnd - Date.now();
  E.codeLeft.textContent = fmtLeft(left);
  if (left <= 0) {
    E.codeBox.classList.add('hidden');
    if (E.codeVal) E.codeVal.textContent = '';
    if (codeT) { clearInterval(codeT); codeT = 0; }
  }
}
async function redeem() {
  const h = H();
  if (!h || !E.codeIn) return;
  const code = String(E.codeIn.value == null ? '' : E.codeIn.value).trim();
  if (!code) return;
  E.codeGo.disabled = true; blurText(E.codeIn);
  try {
    let r = await h.redeem(code);
    if (r && r.ok) { doneRedeem(r); return; }
    if (r && r.error === 'friend_confirm') {           // KHÔNG bao giờ tự xác nhận
      const ok = await choose(t('frAdultTitle') + '\n\n' + t('frAdultBody'),
        [{ label: t('frAdultOk'), value: 1 }, { label: t('frCancel'), value: 0 }]);
      if (!ok) return;
      r = await h.redeem(code, { confirm: true });
      if (r && r.ok) { doneRedeem(r); return; }
    }
    showErr(errKey(r && r.error));
  } catch (e) { showErr('teaDenied'); } finally { if (E.codeGo) E.codeGo.disabled = false; }
}
function doneRedeem(r) {
  C?.resident?.signal('social:friend');
  showErr('');
  if (E.codeIn) E.codeIn.value = '';
  tst(tf('frCodeOk', { NAME: r && r.friend && r.friend.displayName ? String(r.friend.displayName) : '' }));
  schedule(1);
}

// ---- thẻ mức tin cậy ----
function renderTrust() {
  const box = E.trust;
  if (!box) return;
  box.innerHTML = '';
  if (TP) {
    let lines = [];
    try { lines = trustLines(TP); } catch (e) { lines = []; }
    for (const ln of lines) {
      const el = mk('div', 'frTrustLine');
      if (!el) continue;
      el.textContent = tf(ln.key, ln.params);
      box.appendChild(el);
    }
  }
  if (E.area) E.area.wrap.classList.toggle('hidden', !cap('readFree'));
}
