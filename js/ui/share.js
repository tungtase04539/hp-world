// js/ui/share.js — D1-20: link "gặp tôi ở đây" + nhận link hẹn trước khi vào thành phố (DOT1_SPEC §3 D1-20).
import { SPAWNS } from '../shared/spawns.js';
import { shareUrl, parseInvite } from '../shared/invite.js';
import { t, tf } from '../i18n.js';
import { on } from '../gamehooks.js';

// Link khu tĩnh (không cần máy chủ): bỏ hash cũ, gắn '#khu='. Không bao giờ chứa toạ độ.
export function staticLink(href, id) {
  return String(href == null ? '' : href).split('#')[0] + '#khu=' + String(id == null ? '' : id);
}

let CX = null, dlg = null, invite = null, invitePlace = null, inviteWait = null, shareBound = false;

function dom() { return typeof document !== 'undefined' && !!document && typeof document.createElement === 'function' && !!document.body; }
function byId(id) { try { return typeof document !== 'undefined' && document.getElementById ? document.getElementById(id) : null; } catch (e) { return null; } }
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
function btn(cls, txt) { return el('button', cls, txt); }
function spawnOf(id) { const s = String(id || '').toLowerCase(); return SPAWNS.find((x) => x.id === s) || null; }
function locHref() { try { return typeof location !== 'undefined' ? location.href : ''; } catch (e) { return ''; } }
function toast(msg, ms = 3200) { try { if (CX && CX.ui && CX.ui.toast) CX.ui.toast(msg, ms); } catch (e) { } }
function clearHash() {
  try {
    if (typeof history !== 'undefined' && history.replaceState && typeof location !== 'undefined') {
      history.replaceState(null, '', location.pathname + location.search);
    }
  } catch (e) { }
}

// ---- màn tiêu đề: băng "Bạn được rủ tới…" + mở link ----
function titleHost() {
  const t = byId('titleScreen');
  if (!t) return null;
  try { return (typeof t.querySelector === 'function' && t.querySelector('.title-inner')) || t; } catch (e) { return t; }
}
function showInviteNotice(text, placeName) {
  if (!dom()) return;
  const host = titleHost();
  if (!host) return;
  const old = byId('inviteBanner');
  if (old) { if (old.remove) old.remove(); else if (old.parentNode) old.parentNode.removeChild(old); }
  const b = el('div', 'inviteBanner');
  b.id = 'inviteBanner';
  b.appendChild(el('p', 'inviteTxt', text || tf('inviteBanner', { PLACE: placeName || '' })));
  if (!text) {
    const go = btn('inviteGo', t('inviteGo'));
    go.addEventListener('click', () => { const s = byId('startBtn'); if (s && s.click) s.click(); });
    b.appendChild(go);
  }
  host.appendChild(b);
}

export function early(c) {
  try {
    const soc = c && c.net && c.net.social;
    invite = soc && typeof soc.invite === 'function' ? soc.invite() : (c && c.net ? null : parseInvite(typeof location !== 'undefined' ? location.hash : ''));   // Opus: không máy chủ (net = null) vẫn đọc #khu=
    if (!invite) return;
    if (invite.khu) {
      const sp = spawnOf(invite.khu);
      if (sp) { invitePlace = sp; showInviteNotice(null, sp.name); }   // Opus: link khu tĩnh cũng dịch chuyển khi chơi một mình
    } else if (invite.meet && soc.http && typeof soc.http.meetResolve === 'function') {
      inviteWait = Promise.resolve(soc.http.meetResolve(invite.meet)).then((r) => {
        if (r && r.ok) {
          const sp = spawnOf(r.place && r.place.id);
          if (sp) invitePlace = sp;
          showInviteNotice(null, (r.place && r.place.name) || (sp && sp.name) || '');
        } else showInviteNotice(t('mpErr_meet_not_found'));
        return r;
      }).catch(() => null);
    }
    if (CX) soloPlace();   // early() gọi sau init() (test/đường lạ) vẫn dịch chuyển được
  } catch (e) { }
}

// ---- vào thế giới ----
export function init(ctx) {
  try {
    CX = ctx || null;
    bindShare();
    bindJoined();
    soloPlace();
  } catch (e) { }
}

function bindShare() {
  const b = byId('btnShare');
  if (!b || shareBound) return;
  shareBound = true;
  b.classList.remove('hidden');
  b.textContent = '📍';
  b.title = t('shareBtn');
  if (b.setAttribute) b.setAttribute('aria-label', t('shareBtn'));
  b.addEventListener('click', (e) => { if (e && e.preventDefault) e.preventDefault(); open(); });
}

function bindJoined() {
  const soc = CX && CX.net && CX.net.social;
  if (!soc || typeof soc.on !== 'function') return;
  soc.on('joined', (ev) => {
    try {
      if (ev && ev.spawnHint && ev.spawnHint.id === 'meet_ignored') {
        // Opus (ảnh P10): toast lúc vào bị các toast địa danh đè → thêm dòng hệ thống trong chat khi chat có, rồi toast 8 s
        const off = on('frame', () => {
          const c = CX.net.chat && CX.net.chat();
          if (!c) return;
          off();
          try { c.system(t('meetIgnored')); } catch (e) { }
          setTimeout(() => toast(t('meetIgnored'), 8000), 2500);
        });
      }
    } catch (e) { }
    clearHash();
  });
}

// Chơi một mình: dịch chuyển tới KHU của link (link chính xác cũng chỉ về khu). KHÔNG BAO GIỜ dịch chuyển khi online.
function soloPlace() {
  if (!invite) return;
  const net = CX && CX.net;
  const go = () => {
    const run = () => {
      const sp = invitePlace;
      if (!sp || !CX || typeof CX.place !== 'function') return;
      try { CX.place(sp.x, sp.z, sp.yaw); } catch (e) { }
      clearHash();
    };
    if (inviteWait) { try { inviteWait.then(run); } catch (e) { } } else run();
  };
  if (!net) { go(); return; }
  if (net.mode === 'solo') { go(); return; }
  if (net.mode === 'online') return;
  const off = on('frame', () => {
    const m = net.mode;
    if (!m || m === 'idle') return;
    off();
    if (m !== 'online') go();
  });
}

// ---- hộp thoại chia sẻ ----
function online() {
  try {
    return !!(CX && CX.net && CX.net.online && CX.net.social
      && typeof CX.net.social.enabled === 'function' && CX.net.social.enabled());
  } catch (e) { return false; }
}
function canExact(soc) {
  try { const tr = soc.trust && soc.trust(); return !!(tr && tr.caps && tr.caps.exactShare); } catch (e) { return false; }
}
function errText(code) {
  if (!code) return '';
  const k = 'mpErr_' + code;
  const s = t(k);
  return s === k ? '' : s;
}
function when(iso) {
  try { const d = new Date(iso); return isFinite(d.getTime()) ? d.toLocaleString() : ''; } catch (e) { return ''; }
}

function ensure() {
  if (dlg) return dlg;
  if (!dom()) return null;
  const root = el('aside', 'shareDlg hidden');
  root.id = 'shareDlg';
  root.setAttribute('data-hud', '1');
  root.setAttribute('role', 'dialog');
  const head = el('div', 'sdHead');
  const title = el('b', 'sdTitle', t('shareTitle'));
  const close = btn('sdClose', '✕');
  close.setAttribute('aria-label', 'Esc');
  close.addEventListener('click', () => { if (dlg) dlg.root.classList.add('hidden'); });
  head.appendChild(title); head.appendChild(close);
  const body = el('div', 'sdBody');
  root.appendChild(head); root.appendChild(body);
  document.body.appendChild(root);
  dlg = { root, title, body, key: false };
  return dlg;
}

function open() {
  const p = ensure();
  if (!p) return;
  if (!p.key && typeof document.addEventListener === 'function') {
    p.key = true;
    document.addEventListener('keydown', (e) => {
      if (!dlg || dlg.root.classList.contains('hidden')) return;
      if (e.key === 'Escape' || e.key === 'Esc') { if (e.preventDefault) e.preventDefault(); dlg.root.classList.add('hidden'); }
    }, true);
  }
  p.title.textContent = t('shareTitle');
  fill();
  p.root.classList.remove('hidden');
}

function fill() {
  const body = dlg.body;
  body.textContent = '';
  const st = { spawn: null, make: null, name: '', res: null };
  const err = el('p', 'sdErr hidden');
  const soc = online() ? CX.net.social : null;
  const http = soc && soc.http ? soc.http : null;

  if (!soc || !http) {
    body.appendChild(el('p', 'sdNote', t('shareSolo')));
    body.appendChild(areaSection(st, err, null, false));
    body.appendChild(err);
    body.appendChild(resultBox(st));
    return;
  }

  const exact = canExact(soc);
  const area = areaSection(st, err, (sp) => http.meetCreate({ place: sp.id }), exact);
  if (exact) {
    const sec = el('div', 'sdExact');
    sec.appendChild(el('p', 'sdNote', t('shareExact')));
    const row = el('div', 'sdRow');
    const mk = btn('sdMake', t('shareMake'));
    mk.addEventListener('click', async () => {
      mk.disabled = true;
      let r = null;
      try { r = await http.meetCreate({}); } catch (e) { r = null; }
      mk.disabled = false;
      got(r, st, null, err);
    });
    const alt = btn('sdAlt', t('shareAreaPick'));
    alt.addEventListener('click', () => {
      if (sec.remove) sec.remove();
      area.classList.remove('hidden');
    });
    row.appendChild(mk); row.appendChild(alt);
    sec.appendChild(row);
    body.appendChild(sec);
  }
  body.appendChild(area);
  body.appendChild(err);
  body.appendChild(resultBox(st));
  if (typeof http.meetMine === 'function') mine(body, http);
}

// Danh sách 8 khu (KHÔNG chọn sẵn khu nào) + [Tạo link]. create=null → link khu tĩnh (chơi một mình).
function areaSection(st, err, create, hidden) {
  const sec = el('div', 'sdArea' + (hidden ? ' hidden' : ''));
  if (create) sec.appendChild(el('p', 'sdNote', t(hidden ? 'shareAreaPick' : 'shareAreaMinor')));   // Opus: 16+ chọn khu / một mình (đã có shareSolo) không thấy câu "để giữ an toàn" của trẻ
  const grid = el('div', 'sdPlaces');
  const all = [];
  for (const sp of SPAWNS) {
    const b = btn('sdPlace', sp.name);
    b.addEventListener('click', () => {
      st.spawn = sp;
      for (const x of all) {
        const on = x === b;
        x.classList.toggle('on', on);
        if (x.setAttribute) x.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (st.make) st.make.disabled = false;
    });
    all.push(b); grid.appendChild(b);
  }
  sec.appendChild(grid);
  const mk = btn('sdMake', t('shareMake'));
  mk.disabled = true;
  st.make = mk;
  mk.addEventListener('click', async () => {
    if (!st.spawn) return;
    if (!create) { show(st, staticLink(locHref(), st.spawn.id), st.spawn.name); return; }
    mk.disabled = true;
    let r = null;
    try { r = await create(st.spawn); } catch (e) { r = null; }
    mk.disabled = false;
    got(r, st, st.spawn, err);
  });
  sec.appendChild(mk);
  return sec;
}

function resultBox(st) {
  const box = el('div', 'sdResult hidden');
  const inp = document.createElement('input');
  inp.type = 'text'; inp.readOnly = true; inp.className = 'sdUrl';
  const row = el('div', 'sdRow');
  const copy = btn('sdCopy', t('shareCopy'));
  copy.addEventListener('click', () => copyText(inp, copy));
  row.appendChild(copy);
  let send = null;
  try {
    if (typeof navigator !== 'undefined' && navigator && typeof navigator.share === 'function') {
      send = btn('sdSend', t('shareSend'));
      send.addEventListener('click', () => shareOut(inp.value, st.name));
      row.appendChild(send);
    }
  } catch (e) { }
  box.appendChild(inp); box.appendChild(row);
  st.res = { box, inp };
  return box;
}

function show(st, url, name) {
  st.name = name || '';
  if (!st.res) return;
  st.res.inp.value = url;
  st.res.box.classList.remove('hidden');
}

function got(r, st, spawn, err) {
  if (!r || !r.ok) {
    const msg = errText(r && r.error);
    if (msg) { err.textContent = msg; err.classList.remove('hidden'); }
    return;
  }
  err.classList.add('hidden');
  const name = (r.place && r.place.name) || (spawn && spawn.name) || '';
  show(st, shareUrl(locHref(), r.code), name);
}

function mine(host, http) {
  const sec = el('div', 'sdMine');
  sec.appendChild(el('h4', 'sdMineTitle', t('meetMine')));
  const list = el('div', 'sdMineList');
  sec.appendChild(list);
  host.appendChild(sec);
  loadMine(http, list);
}

async function loadMine(http, list) {
  let r = null;
  try { r = await http.meetMine(); } catch (e) { return; }
  if (!list || !r || !r.ok || !Array.isArray(r.links)) return;
  list.textContent = '';
  for (const l of r.links) {
    const row = el('div', 'sdMineRow');
    const info = el('div', 'sdMineInfo');
    const pname = (l.place && l.place.name) || '';
    info.textContent = (l.kind === 'exact' ? '📍 ' : '🏙️ ') + pname + (l.expiresAt ? ' · ' + when(l.expiresAt) : '');
    const rev = btn('sdRevoke', t('meetRevoke'));
    rev.addEventListener('click', async () => {
      rev.disabled = true;
      let rr = null;
      try { rr = await http.meetRevoke(l.id); } catch (e) { rr = null; }
      if (rr && rr.ok) { toast(t('meetRevoked')); loadMine(http, list); } else rev.disabled = false;
    });
    row.appendChild(info); row.appendChild(rev);
    list.appendChild(row);
  }
}

// Toast bị hộp thoại che ở màn thấp → đổi chữ nút trong 1,8 s để người chơi vẫn thấy đã chép.
function copyText(inp, b) {
  const done = () => {
    toast(t('shareCopied'));
    if (b) {
      b.textContent = t('shareCopied');
      setTimeout(() => { b.textContent = t('shareCopy'); }, 1800);
    }
  };
  try {
    if (typeof navigator !== 'undefined' && navigator && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inp.value).then(done, () => fallbackCopy(inp, done));
      return;
    }
  } catch (e) { }
  fallbackCopy(inp, done);
}
function fallbackCopy(inp, done) {
  try {
    if (inp.select) inp.select();
    if (typeof document !== 'undefined' && document.execCommand) document.execCommand('copy');
    done();
  } catch (e) { }
}

// navigator.share KHÔNG kèm biệt danh — chỉ tên khu + URL.
function shareOut(url, name) {
  try {
    if (typeof navigator !== 'undefined' && navigator && typeof navigator.share === 'function') {
      const r = navigator.share({ text: tf('shareText', { PLACE: name || '' }), url });
      if (r && r.catch) r.catch(() => { });
    }
  } catch (e) { }
}
