// js/ui/account.js — D2-4: bảng "Tài khoản" (DOT2_SPEC §D2-4): Google, mã khôi phục, huy hiệu; nhắc lưu nhân vật sau
// 20 phút; nhập huy hiệu từ hp3d.progress.v1 MỘT lần; nút Google ở màn tiêu đề + dải trình duyệt trong ứng dụng.
// Chỉ nạp khi online (js/dot2.js import ĐỘNG khi ctxEarly.net khác null) — chơi một mình không kéo tệp này.
// GIS (accounts.google.com/gsi/client) CHỈ nạp sau khi người chơi bấm nút Google VÀ đồng ý acctGoogleNotice; không bao
// giờ lúc khởi động. Mọi chữ cho người chơi đi qua t()/tf()/tx() (js/i18n_dot2.js, js/i18n_dot1.js).
import { createSession } from '../net/session.js';
import { t, tf, tx, onLangChange } from '../i18n.js';
import { BADGES } from '../shared/badges.js';
import { inAppView, isIosSafari, formatRecovery, nagDue, NAG_LATER_MS } from './accountmath.js';

const GIS = 'https://accounts.google.com/gsi/client';
const K_NAG = 'hp3d.nag.', K_SAVED = 'hp3d.recoverySaved.', K_TRIED = 'hp3d.badgesTried.', K_GL = 'hp3d.gl.';
const K_PROGRESS = 'hp3d.progress.v1';
const APPS = { zalo: 'Zalo', facebook: 'Facebook', messenger: 'Messenger', instagram: 'Instagram', tiktok: 'TikTok' };
const TICK_MS = 1000, SAVE_S = 15, BADGE_RETRY_MS = 60000;

let C = null, net = null, S = null;
let opt = null, optP = null;                 // null = chưa biết; '' = máy chủ tắt Google; chuỗi = clientId
let panelEl = null, nagEl = null, timer = 0, lastSave = 0;
let badgeDone = false, badgeNext = 0;
let gisP = null, inappDone = false, langHooked = false;
const labels = [];                            // chữ trên màn tiêu đề đổi khi đổi ngôn ngữ

const d = () => { try { return typeof document !== 'undefined' ? document : null; } catch (e) { return null; } };
const $ = (id) => { const x = d(); try { return x && x.getElementById ? x.getElementById(id) : null; } catch (e) { return null; } };
const ua = () => { try { return navigator && typeof navigator.userAgent === 'string' ? navigator.userAgent : ''; } catch (e) { return ''; } };
const touch = () => { try { return navigator ? Number(navigator.maxTouchPoints) || 0 : 0; } catch (e) { return 0; } };
const href = () => { try { return typeof location !== 'undefined' && location.href ? String(location.href) : ''; } catch (e) { return ''; } };
const standalone = () => { try { return !!(navigator && navigator.standalone === true); } catch (e) { return false; } };
const iosSafari = () => isIosSafari(ua(), touch(), standalone());
const inAppNow = () => { try { return inAppView(ua(), touch(), href()); } catch (e) { return null; } };
const online = () => {
  try { return !!net && (net.mode == null || net.mode === 'online') && net.conn === 'live'; } catch (e) { return false; }
};
const visible = () => { try { const x = d(); return !x || x.visibilityState !== 'hidden'; } catch (e) { return true; } };

function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsSet(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); return true; } catch (e) { return false; } }
function sesGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function sesSet(k, v) { try { sessionStorage.setItem(k, String(v)); } catch (e) { } }
function acctId() { try { const a = S && S.account; return a && a.id ? String(a.id) : null; } catch (e) { return null; } }
function isLinked(id) { return !!id && lsGet(K_GL + id) === '1'; }
function isSaved(id) { return !!id && lsGet(K_SAVED + id) === '1'; }
function toast(msg, ms) { try { if (C && C.ui && typeof C.ui.toast === 'function') C.ui.toast(msg, ms || 4000); } catch (e) { } }

function mk(tag, cls, text, id) {
  const doc = d();
  if (!doc || typeof doc.createElement !== 'function') return null;
  const e = doc.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = String(text);
  if (id) e.id = id;
  return e;
}
function btn(text, on) { const b = mk('button', 'acct-btn', text); if (b) { b.type = 'button'; if (on) b.addEventListener('click', on); } return b; }
function clear(el) { if (el) { while (el.firstChild) el.removeChild(el.firstChild); } }
// Phần tử NGAY SAU el (null nếu cuối). nextSibling có ở DOM thật; bản DOM rút gọn chỉ có children → dò theo chỉ số.
function nextOf(el) {
  if (!el) return null;
  try {
    if (el.nextSibling !== undefined) return el.nextSibling;
    const p = el.parentNode;
    if (p && p.children) { const i = Array.prototype.indexOf.call(p.children, el); if (i >= 0) return p.children[i + 1] || null; }
  } catch (e) { }
  return null;
}
function msg(host, text) { const p = mk('p', 'acct-msg', text); if (host && p) host.appendChild(p); return p; }
function head(key) { return mk('h4', null, t(key)); }
function dialog(id) {
  const doc = d();
  const root = doc && (doc.body || doc.documentElement);
  if (!root) return null;
  const ov = mk('div', 'acct-ov', null, id);
  const card = mk('div', 'acct-card');
  if (!ov || !card) return null;
  try { ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); } catch (e) { }
  const x = mk('button', 'acct-x', '✕');
  if (x) { x.type = 'button'; x.addEventListener('click', () => { try { ov.remove(); } catch (e) { } }); card.appendChild(x); }
  ov.appendChild(card);
  root.appendChild(ov);
  return { ov, card };
}

// ---- trạng thái phiên: dùng session của net nếu có, không thì mở session riêng trên CÙNG kho localStorage ----
function ensure(ctx) {
  try {
    if (ctx) C = ctx;
    const n = C && C.net;
    if (!n || typeof n !== 'object') return false;
    net = n;
    if (!S) {
      if (n.session && typeof n.session.authOptions === 'function') S = n.session;
      else if (n.cfg && typeof n.cfg === 'object') S = createSession(n.cfg);
    }
    return !!S;
  } catch (e) { return false; }
}
function ensureOpts() {
  if (opt !== null) return Promise.resolve(opt);
  if (optP) return optP;
  optP = (async () => {
    try {
      if (!S || typeof S.authOptions !== 'function') return null;
      const r = await S.authOptions();
      if (r && r.ok) { opt = r.google || ''; return opt; }
    } catch (e) { }
    return null;                              // lỗi mạng: CHƯA biết, lần sau thử lại
  })();
  try { optP.finally(() => { optP = null; }); } catch (e) { }
  return optP;
}

// ---- GIS: chèn <script async> ĐÚNG MỘT LẦN, chỉ sau khi người chơi đã bấm + đồng ý ----
function loadGis() {
  const cur = () => { try { return typeof window !== 'undefined' ? window.google : null; } catch (e) { return null; } };
  const has = () => { const w = cur(); return !!(w && w.accounts && w.accounts.id); };
  if (has()) return Promise.resolve(cur());
  if (gisP) return gisP;
  gisP = new Promise((resolve, reject) => {
    let done = false;
    const ok = () => { if (done) return; done = true; if (has()) resolve(cur()); else reject(new Error('gis')); };
    // lỗi/quá giờ → bỏ promise đã hỏng để lần bấm sau chèn lại thẻ script (mạng 3G chập chờn), không phải tải lại trang
    let s = null;
    const bad = () => { if (done) return; done = true; gisP = null; try { if (s) s.remove(); } catch (e) { } reject(new Error('gis')); };
    try {
      const doc = d();
      s = doc && mk('script');
      if (!s) { bad(); return; }
      s.src = GIS; s.async = true; s.onload = ok; s.onerror = bad;
      const head = doc.head || doc.body || doc.documentElement;
      if (!head) { bad(); return; }
      head.appendChild(s);
      setTimeout(bad, 15000);   // ~15 s, UI không treo
    } catch (e) { bad(); }
  });
  return gisP;
}

function errText(r) {
  const e = r && r.error;
  if (e === 'google_conflict') return t('acctGoogleConflict');
  if (e === 'google_not_linked') return t('acctGoogleNotLinked');
  if (e === 'rate_limited') return tf('mpErr_rate_limited', { S: Math.max(1, Number(r.retryAfterS) || 60) });
  if (e === 'banned') return tf('mpErr_banned', { FOR: '' });
  if (e === 'network' || e === 'timeout') return t('mpErr_network');
  if (e === 'unauthorized' || (r && r.status === 401)) return t('mpErr_unauthorized');
  return t('delErr');
}

async function copy(text) {
  try {
    if (navigator && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(String(text));
      return true;
    }
  } catch (e) { }
  return false;
}

// ---- dải "đang mở trong Zalo/Facebook…" ở màn tiêu đề (đóng được, nhớ theo phiên trang) ----
function injectInApp() {
  if (inappDone) return;
  inappDone = true;
  const v = inAppNow();
  if (!v || sesGet('hp3d.inappOff') === '1' || $('acctInapp')) return;
  const doc = d();
  let inner = null;
  try { inner = doc && typeof doc.querySelector === 'function' ? doc.querySelector('.title-inner') : null; } catch (e) { }
  const host = inner || $('titleScreen');
  if (!host) return;
  const bar = mk('div', 'acct-inapp', null, 'acctInapp');
  if (!bar) return;
  bar.setAttribute('role', 'status');
  bar.appendChild(mk('p', null, tf('inAppBanner', { APP: APPS[v.app] || v.app })));
  const row = mk('div', 'acct-inapp-row');
  if (v.intent) { const a = mk('a', 'acct-btn', t('inAppOpenChrome')); if (a) { a.href = v.intent; row.appendChild(a); } }
  if (v.platform === 'ios') row.appendChild(mk('span', 'acct-hint', t('inAppIosHow')));
  const cp = btn(t('inAppCopy'), async () => {
    if (await copy(href())) { cp.textContent = t('inAppCopied'); setTimeout(() => { cp.textContent = t('inAppCopy'); }, 2000); }
  });
  if (cp) row.appendChild(cp);
  const x = mk('button', 'acct-x', '✕');
  if (x) { x.type = 'button'; x.addEventListener('click', () => { try { bar.remove(); } catch (e) { } sesSet('hp3d.inappOff', '1'); }); }
  bar.appendChild(row);
  if (x) bar.appendChild(x);
  if (inner && inner.firstChild) inner.insertBefore(bar, inner.firstChild); else host.appendChild(bar);
}

// ---- nút "Đăng nhập bằng Google" cạnh "Có mã khôi phục?" ở màn tiêu đề ----
async function titleGid() {
  if ($('acctGidTitle') || $('acctGidNote')) return;
  const g = await ensureOpts();
  if (!g) return;
  const rec = $('mpRecLink');
  const host = rec && rec.parentNode ? rec.parentNode : $('mpPanel');
  if (!host) return;
  if (inAppNow()) {                               // Google chặn đăng nhập trong webview → câu giải thích thay nút
    const note = mk('p', 'acct-inapp-note', t('acctGoogleInApp'), 'acctGidNote');
    if (note) host.insertBefore(note, nextOf(rec));
    return;
  }
  const b = mk('button', 'mp-link', t('acctGoogleLogin'), 'acctGidTitle');
  if (!b) return;
  b.type = 'button';
  b.addEventListener('click', (e) => { try { e.preventDefault(); } catch (err) { } askGid('login'); });
  host.insertBefore(b, nextOf(rec));
  labels.push({ el: b, key: 'acctGoogleLogin' });
}

// ---- hộp đồng ý acctGoogleNotice → nạp GIS → Google trả credential → session.googleLink/googleLogin ----
function askGid(mode) {
  if (inAppNow()) { toast(t('acctGoogleInApp'), 5000); return; }
  closeEl($('acctNotice'));
  const g = dialog('acctNotice');
  if (!g) return;
  g.card.appendChild(mk('h3', null, t(mode === 'login' ? 'acctGoogleLogin' : 'acctGoogleLink')));
  g.card.appendChild(mk('p', 'acct-msg', t('acctGoogleNotice')));
  const row = mk('div', 'acct-row');
  const yes = btn(t('delOk'), () => { try { g.ov.remove(); } catch (e) { } startGid(mode); });
  const no = btn(t('chatCancel'), () => { try { g.ov.remove(); } catch (e) { } });
  if (yes) row.appendChild(yes);
  if (no) row.appendChild(no);
  g.card.appendChild(row);
}

async function startGid(mode) {
  closeEl($('acctGidBox'));
  const g = dialog('acctGidBox');
  if (!g) return;
  g.card.appendChild(mk('h3', null, t(mode === 'login' ? 'acctGoogleLogin' : 'acctGoogleLink')));
  const st = msg(g.card, t('mpWorking'));
  const host = mk('div', 'acct-gsi', null, 'acctGsiHost');
  if (host) g.card.appendChild(host);
  const clientId = await ensureOpts();
  if (!clientId) { if (st) st.textContent = t('delErr'); return; }
  let w = null;
  try { w = await loadGis(); } catch (e) { if (st) st.textContent = t('mpErr_network'); return; }
  if (st) st.textContent = '';
  if (!mountGid(w, host, clientId, (cred) => submitGid(cred, mode, g, st))) {
    if (st) st.textContent = t('delErr');
  }
}

function mountGid(w, host, clientId, onCred) {
  try {
    const id = w && w.accounts && w.accounts.id;
    if (!id || typeof id.initialize !== 'function') return false;
    id.initialize({ client_id: clientId, callback: (r) => { const c = r && r.credential; if (c) onCred(c); } });
    if (typeof id.renderButton === 'function' && host) { id.renderButton(host, { type: 'standard', size: 'large', text: 'continue_with' }); return true; }
    if (typeof id.prompt === 'function') { id.prompt(); return true; }
  } catch (e) { }
  return false;
}

async function submitGid(cred, mode, g, st) {
  if (st) st.textContent = t('mpWorking');
  let r = null;
  try { r = mode === 'login' ? await S.googleLogin(cred) : await S.googleLink(cred); } catch (e) { r = { ok: false, error: 'network' }; }
  if (r && !r.ok && r.error === 'google_already_linked') r = { ok: true, linked: true, already: true };
  if (r && r.ok) {
    const id = acctId();
    if (id) lsSet(K_GL + id, '1');
    closeEl(g && g.ov); closeNag();
    if (mode === 'login') {
      toast(tf('mpRecovered', { NAME: (r.account && r.account.displayName) || '' }), 5000);
      afterLogin(r.account);
    } else { toast(t('acctGoogleLinked'), 4000); refreshPanel(); }
    return;
  }
  if (st) st.textContent = errText(r);
}

function afterLogin(acc) {
  const who = $('mpWho'), form = $('mpForm');
  // Chỉ tên nhân vật (textContent): không dựng HTML từ chuỗi người chơi; net.js tự vẽ lại #mpWho ở lần labelTitle sau.
  if (who && acc) { who.textContent = String(acc.displayName || ''); who.classList.remove('hidden'); }
  if (form) form.classList.add('hidden');
}

// ---- bảng "Tài khoản" ----
function closeEl(el) { try { if (el) el.remove(); } catch (e) { } }
function closePanel() { closeEl(panelEl); panelEl = null; }
function refreshPanel() { if (panelEl) { closePanel(); openPanel(); } }

async function openPanel() {
  if (!ensure() || !d()) return;
  closePanel();
  const g = dialog('acctPanel');
  if (!g) return;
  panelEl = g.ov;
  g.card.appendChild(mk('h3', null, t('acctTitle')));
  const acc = (() => { try { return S.account; } catch (e) { return null; } })();
  g.card.appendChild(mk('div', 'acct-who', acc ? String(acc.displayName || '') : ''));
  const gs = mk('div', 'acct-sec', null, 'acctGidSec');
  const rs = mk('div', 'acct-sec', null, 'acctRecSec');
  const bs = mk('div', 'acct-sec', null, 'acctBadgeSec');
  for (const s of [gs, rs, bs]) if (s) g.card.appendChild(s);
  if (opt === null) await ensureOpts();
  if (!panelEl) return;                            // người chơi đã đóng trong lúc chờ
  if (!acc) { if (gs) msg(gs, t('mpErr_unauthorized')); return; }
  renderGid(gs);
  renderRecovery(rs);
  renderBadges(bs);
}

function renderGid(sec) {
  if (!sec) return;
  clear(sec);
  if (opt === '' || opt === null) return;          // máy chủ tắt Google / chưa biết
  const id = acctId();
  if (inAppNow()) { msg(sec, t('acctGoogleInApp')); return; }
  if (isLinked(id)) {
    msg(sec, t('acctGoogleLinked'));
    const b = btn(t('acctGoogleUnlink'), async () => {
      b.disabled = true;
      let r = null;
      try { r = await S.googleUnlink(); } catch (e) { r = { ok: false, error: 'network' }; }
      b.disabled = false;
      if (r && r.ok) { lsSet(K_GL + id, null); toast(t('acctGoogleUnlink'), 3000); refreshPanel(); }
      else msg(sec, errText(r));
    });
    if (b) sec.appendChild(b);
  } else {
    const b = btn(t('acctGoogleLink'), () => askGid('link'));
    if (b) sec.appendChild(b);
  }
}

function renderRecovery(sec) {
  if (!sec) return;
  clear(sec);
  sec.appendChild(head('acctRecovery'));
  if (isSaved(acctId())) msg(sec, t('acctRecoverySaved'));
  const b = btn(t('acctRecoveryNew'), () => confirmRotate(sec));
  if (b) sec.appendChild(b);
}

function confirmRotate(sec) {
  const box = mk('div', 'acct-confirm');
  if (!box) return;
  msg(box, t('acctRecoveryNewWarn'));
  const row = mk('div', 'acct-row');
  const yes = btn(t('acctRecoveryNew'), async () => {
    if (yes) yes.disabled = true;
    let r = null;
    try { r = await S.rotateRecovery(); } catch (e) { r = { ok: false, error: 'network' }; }
    if (yes) yes.disabled = false;
    if (!r || !r.ok) { msg(box, errText(r)); return; }
    closeEl(box);
    showCode(sec, r.recoveryCode);
  });
  const no = btn(t('chatCancel'), () => closeEl(box));
  if (yes) row.appendChild(yes);
  if (no) row.appendChild(no);
  box.appendChild(row);
  sec.appendChild(box);
}

function showCode(sec, code) {
  const box = mk('div', 'acct-codebox');
  if (!box) return;
  const c = mk('div', 'acct-code', formatRecovery(code));
  if (c) box.appendChild(c);
  const row = mk('div', 'acct-row');
  const cp = btn(t('mpCopy'), async () => {
    if (await copy(formatRecovery(code))) { cp.textContent = t('mpCopied'); setTimeout(() => { cp.textContent = t('mpCopy'); }, 2000); }
  });
  const done = btn(t('acctRecoverySaved'), () => {
    lsSet(K_SAVED + acctId(), '1');
    closeEl(box); closeNag();
    toast(t('acctRecoverySaved'), 3000);
  });
  if (cp) row.appendChild(cp);
  if (done) row.appendChild(done);
  box.appendChild(row);
  sec.appendChild(box);
}

async function renderBadges(sec) {
  if (!sec) return;
  clear(sec);
  sec.appendChild(head('acctBadges'));
  const list = mk('div', 'acct-badges');
  if (list) sec.appendChild(list);
  let r = null;
  try { r = await S.badges(); } catch (e) { r = { ok: false, error: 'network' }; }
  if (!panelEl) return;
  if (!r || !r.ok) { msg(sec, errText(r)); return; }
  if (!list) return;
  for (const b of r.badges) {
    const id = b && b.id ? String(b.id) : '';
    const meta = BADGES.find((x) => x.id === id);
    const chip = mk('span', 'acct-badge', meta ? tx(meta) : id);
    if (chip && b && b.at) { try { chip.title = String(b.at); } catch (e) { } }
    if (chip) list.appendChild(chip);
  }
}

// ---- nhắc lưu nhân vật: đếm giây phiên 'active' + tab hiện, lưu tối đa mỗi ~15 s ----
function readNag(id) {
  try {
    const o = JSON.parse(lsGet(K_NAG + id) || 'null');
    if (!o || typeof o !== 'object') return { s: 0, shown: 0, until: 0 };
    return { s: Math.max(0, Number(o.s) || 0), shown: Math.max(0, Number(o.shown) || 0), until: Number(o.until) || 0 };
  } catch (e) { return { s: 0, shown: 0, until: 0 }; }
}
function writeNag(id, st) {
  lsSet(K_NAG + id, JSON.stringify({
    s: Math.max(0, Math.floor(Number(st.s) || 0)),
    shown: Math.max(0, Math.floor(Number(st.shown) || 0)),
    until: Math.max(0, Math.floor(Number(st.until) || 0)),
  }));
}
function closeNag() { closeEl(nagEl); nagEl = null; }

function showNag(id, st) {
  if (nagEl) return;
  st.shown = Math.min(99, (Number(st.shown) || 0) + 1);
  writeNag(id, st);
  const g = dialog('acctNag');
  if (!g) return;
  nagEl = g.ov;
  g.card.appendChild(mk('h3', null, t('nagTitle')));
  g.card.appendChild(mk('p', 'acct-msg', t('nagBody')));
  if (iosSafari()) g.card.appendChild(mk('p', 'acct-msg', t('nagIos')));
  const row = mk('div', 'acct-row');
  if (opt && !inAppNow()) { const b = btn(t('acctGoogleLink'), () => askGid('link')); if (b) row.appendChild(b); }
  const rec = btn(t('acctRecovery'), () => { closeNag(); openPanel(); });
  const later = btn(t('nagLater'), () => {
    const s = readNag(id);
    s.shown = Math.max(1, Number(s.shown) || 1);
    s.until = Date.now() + NAG_LATER_MS;
    writeNag(id, s); closeNag();
  });
  if (rec) row.appendChild(rec);
  if (later) row.appendChild(later);
  g.card.appendChild(row);
}

// ---- nhập huy hiệu từ tiến trình cũ MỘT lần/tài khoản; KHÔNG BAO GIỜ xoá hp3d.progress.v1 ----
let badgeBusy = false;
async function importBadgesOnce() {
  if (badgeBusy) return;
  const id = acctId();
  if (!id || !S || typeof S.importBadges !== 'function') return;
  if (badgeDone) return;
  if (lsGet(K_TRIED + id) === '1') { badgeDone = true; return; }
  let p = null;
  try { p = JSON.parse(lsGet(K_PROGRESS) || 'null'); } catch (e) { badgeDone = true; return; }   // JSON hỏng: không đánh dấu
  if (!p || typeof p !== 'object' || Array.isArray(p)) { badgeDone = true; return; }
  badgeBusy = true;
  let r = null;
  try { r = await S.importBadges(p); } catch (e) { r = { ok: false, error: 'network' }; } finally { badgeBusy = false; }
  if (r && r.ok) {
    badgeDone = true;
    lsSet(K_TRIED + id, '1');
    toast(tf('acctBadgesImported', { N: (r.badges || []).length }), 5000);
    return;
  }
  const e = r && r.error;
  if (e === 'badges_done' || e === 'bad_progress') { badgeDone = true; lsSet(K_TRIED + id, '1'); }
  else badgeNext = Date.now() + BADGE_RETRY_MS;   // mạng/5xx/403/401: thử lại lần vào sau
}

// ---- nút 👤 cạnh 👥 trong ô chat (≥ 48 px trên CSS) ----
function ensureButton() {
  if (!d() || $('accountBtn')) return;
  const form = $('chatForm');
  if (!form || typeof form.insertBefore !== 'function') return;
  const b = mk('button', null, '👤', 'accountBtn');
  if (!b) return;
  b.type = 'button';
  b.title = t('acctTitle');
  try { b.setAttribute('aria-label', t('acctTitle')); } catch (e) { }
  b.addEventListener('click', (e) => { try { e.preventDefault(); e.stopPropagation(); } catch (err) { } openPanel(); });
  form.insertBefore(b, nextOf($('chatPeopleBtn')));
}

function tick() {
  try {
    ensureButton();
    if (!online() || !visible()) return;
    const now = Date.now();
    if (!badgeDone && now >= badgeNext) importBadgesOnce();
    const id = acctId();
    if (!id) return;
    const st = readNag(id);
    st.s = (Number(st.s) || 0) + 1;
    if (!lastSave || now - lastSave >= SAVE_S * 1000) { writeNag(id, st); lastSave = now; }
    if (!nagEl && nagDue(st, now, { linked: isLinked(id), saved: isSaved(id), isIosSafari: iosSafari() })) {
      if(typeof CustomEvent!=='function'||typeof document.dispatchEvent!=='function')showNag(id,st);
      else {
        const reminder=new CustomEvent('hp:save-due',{cancelable:true,detail:{open:()=>showNag(id,st)}});
        if(document.dispatchEvent(reminder))showNag(id,st);
      }
    }
  } catch (e) { }
}

function hookLang() {
  if (langHooked) return;
  langHooked = true;
  try { onLangChange(() => { for (const x of labels) { try { if (x.el && x.el.parentNode) x.el.textContent = t(x.key); } catch (e) { } } }); } catch (e) { }
}

// Lúc màn tiêu đề: dải trình duyệt trong ứng dụng + nút Google (KHÔNG nạp GIS).
export function early(ctx) {
  try {
    if (!ensure(ctx) || !d()) return;
    hookLang();
    injectInApp();
    titleGid();
  } catch (e) { }
}

// Khi thế giới xong: nút 👤, bộ đếm 20 phút, nhập huy hiệu (khi phiên online).
export function init(ctx) {
  try {
    if (!ensure(ctx)) return;
    hookLang();
    ensureButton();
    if (!timer) {
      timer = setInterval(tick, TICK_MS);
      try { timer.unref && timer.unref(); } catch (e) { }
    }
  } catch (e) { }
}
