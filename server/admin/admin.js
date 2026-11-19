// Admin page — server/admin/admin.js (served by server/src/admin/index.js under a strict CSP: no inline script,
// no external resources). Every piece of player text is inserted as a text node (h() / textContent), never as HTML.
const $ = (s) => document.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const kid of kids.flat(3)) { if (kid == null || kid === false) continue; el.append(kid instanceof Node ? kid : String(kid)); }
  return el;
}
const clear = (el, ...kids) => { el.replaceChildren(...kids.flat(3).filter((k) => k != null && k !== false)); return el; };

// ---- labels -----------------------------------------------------------------------------------------------------
const REPORT_REASON = { 0: 'bộ lọc tự đánh dấu', 1: 'chửi bới', 2: 'quấy rối', 3: 'gian lận', 4: 'spam', 5: 'tên xấu', 6: 'khác' };
const WHY = { profanity: 'tục', profanity_mild: 'chửi nhẹ', sexual: 'tình dục', hate: 'miệt thị / đe doạ', scam: 'lừa đảo', personal_info: 'dò thông tin riêng',
  self_harm: 'tự hại', url: 'link', phone: 'số điện thoại', handle: 'nick mạng xã hội', evasion: 'lách luật', mixed_script: 'chữ lạ', flood: 'lặp ký tự',
  caps: 'viết hoa', flag: 'đánh dấu', control: 'ký tự ẩn' };
const ACTION_VI = { pass: 'cho qua', mask: 'che từ xấu rồi gửi', flag: 'gửi + đưa vào hàng chờ', block: 'CHẶN', system: 'hệ thống' };
const KIND_VI = { mute: 'khoá chat', shadow: 'khoá chat ẩn', ban: 'cấm vào game', kick: 'đuổi khỏi game', warn: 'nhắc nhở', voice: 'cắt đàm thoại' };
const SOURCE_VI = { admin: 'quản trị', auto_report: 'tự động (báo cáo)', auto_filter: 'tự động (bộ lọc)', system: 'hệ thống' };
// Đợt 0 D0-13 — nhóm tuổi hiển thị cho chủ dự án (NULL = tài khoản có trước Đợt 0, chưa khai)
const AGE_ORDER = ['u12', '12-13', '14-15', '16-17', '18+'];
const AGE_VI = { u12: 'dưới 12', '12-13': '12–13', '14-15': '14–15', '16-17': '16–17', '18+': '18+' };
const ageLabel = (b) => (b ? AGE_VI[b] || b : 'chưa khai');
// Đợt 1 D1-25 — lý do của mức tin cậy (số trong EVENT TRUST / CHAT_MODE_REASON của js/shared/protocol.js)
const REASON_VI = { 0: 'đã mở chữ tự do', 1: 'nhóm tuổi', 2: 'tài khoản mới', 3: 'giờ chơi thật', 4: 'chế tài',
  5: 'công tắc chữ tự do đang tắt', 6: 'chưa khai nhóm tuổi', 7: 'van tải kiểm duyệt', 8: 'báo cáo bị xác nhận', 9: 'trần mức của chủ dự án' };
const trustLevelLabel = (t) => (t ? `${t.level} · ${REASON_VI[t.reason] || 'không rõ'}` : '—');
const trustPill = (t) => h('span', { class: 'pill ' + (t && t.level === 2 ? 'ok' : t && t.level === 1 ? 'warn' : ''),
  title: 'Mức tin cậy và lý do' }, 'Mức ' + trustLevelLabel(t));

// Đợt 1 D1-25 — tên công tắc tính năng trên trang (khoá trong máy chủ → tên env hiển thị)
const SWITCH_ORDER = ['tea', 'codes', 'dm', 'benchChat', 'meetLinks'];
const SWITCH_VI = { tea: 'Mời trà đá', codes: 'Mã kết bạn trao tay', dm: 'Tin riêng', benchChat: 'Ghế đá trò chuyện', meetLinks: 'Link hẹn "gặp tôi ở đây"' };
const SWITCH_ENV = { tea: 'SOCIAL_TEA', codes: 'SOCIAL_CODES', dm: 'SOCIAL_DM', benchChat: 'SOCIAL_BENCH_CHAT', meetLinks: 'MEET_LINKS' };
const LINK_KIND_VI = { exact: 'chính xác (2 giờ)', area: 'khu công cộng (7 ngày)' };
const todayText = (m) => (m == null ? '—' : m + ' phút');
const why = (arr) => (arr || []).filter((r) => r !== 'control' && r !== 'flood' && r !== 'caps').map((r) => WHY[r] || r).join(', ');
const pad = (n) => String(n).padStart(2, '0');
const hhmmss = (iso) => { const d = new Date(iso); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const dt = (iso) => { if (!iso) return '—'; const d = new Date(iso); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function left(ms) {
  if (ms == null) return 'vĩnh viễn';
  const s = Math.max(0, Math.round(ms / 1000));
  if (s >= 86400) return `${Math.round(s / 86400)} ngày`;
  if (s >= 3600) return `${Math.round(s / 3600)} giờ`;
  if (s >= 60) return `${Math.round(s / 60)} phút`;
  return `${s} giây`;
}
function sanctionPills(s) {
  if (!s) return [];
  const out = [];
  const now = Date.now();
  for (const k of ['ban', 'shadow', 'mute', 'voice']) {
    const u = s[k];
    if (u === 0 || u === undefined) continue;
    out.push(h('span', { class: 'pill bad' }, `${KIND_VI[k]} ${u === null ? 'vĩnh viễn' : 'còn ' + left(u - now)}`));
  }
  return out;
}
const fmtPlay = (s) => (s >= 3600 ? `${(s / 3600).toFixed(1)} giờ` : `${Math.round((s || 0) / 60)} phút`);

// ---- api --------------------------------------------------------------------------------------------------------
let csrf = '';
async function api(method, url, body) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (method !== 'GET') { opts.headers['content-type'] = 'application/json'; opts.headers['x-csrf-token'] = csrf; opts.body = JSON.stringify(body ?? {}); }
  const res = await fetch(url, opts);
  let data = {};
  try { data = await res.json(); } catch { /* empty */ }
  if (res.status === 401 && url !== '/admin/api/login') { showLogin('Phiên đăng nhập đã hết, hãy đăng nhập lại.'); throw new Error('unauthorized'); }
  if (!res.ok) throw Object.assign(new Error(data.error || 'http ' + res.status), { data, status: res.status });
  return data;
}
let toastTimer = 0;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3500);
}
const fail = (e) => { if (e.message !== 'unauthorized') toast('Lỗi: ' + (e.data?.detail || e.message)); };

// ---- login ------------------------------------------------------------------------------------------------------
function showLogin(msg = '') {
  stopLive();
  $('#app').hidden = true; $('#login').hidden = false;
  $('#loginMsg').textContent = msg;
  $('#tokenInput').focus();
}
async function showApp() {
  $('#login').hidden = true; $('#app').hidden = false;
  startLive();
  initMap();
  refreshDeletionBadge();          // Đợt 0 D0-15S — the badge shows the pending deletion requests at login too
  loadOperations();
  loadSocial();                    // Đợt 1 D1-25 — the social card on the overview tab
  loadChannels();                  // Đợt 2 D2-14 — the channel card on the overview tab
  loadBoot();                      // Đợt 2 D2-14 — the boot-time table
  loadQuest3History();
  loadAlertsOverview();
}
$('#loginForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const token = $('#tokenInput').value.trim();
  try {
    const r = await api('POST', '/admin/api/login', { token });
    csrf = r.csrf;
    $('#tokenInput').value = '';
    showApp();
  } catch (e) {
    $('#loginMsg').textContent = e.status === 429 ? `Sai quá nhiều lần. Thử lại sau ${Math.ceil((e.data?.retryAfterS || 60) / 60)} phút.` : 'Mã quản trị không đúng.';
  }
});
$('#logoutBtn').addEventListener('click', async () => { try { await api('POST', '/admin/api/logout'); } catch { /* ignore */ } csrf = ''; showLogin('Đã đăng xuất.'); });

// ---- tabs -------------------------------------------------------------------------------------------------------
const loaders = {};
loaders.demo = async () => {
  try {
    const r=await api('GET','/admin/api/demo');
    const root=$('#demoSummary'); clear(root);
    const table=(title,rows,keys) => {
      root.append(h('h3',{},title)); const t=h('table',{},h('thead',{},h('tr',{},keys.map(k=>h('th',{},k)))));
      const body=h('tbody'); for(const row of rows) body.append(h('tr',{},keys.map(k=>h('td',{},String(row[k]??'')))));t.append(body);root.append(t);
    };
    table('Góp ý mới',r.feedback,['id','at','kind','description','status']);
    for(const f of r.feedback) root.append(h('button',{onclick:async()=>{
      try {const d=await api('GET','/admin/api/demo/feedback/'+f.id);const box=$('#demoDetail');
        clear(box,h('h3',{},'Góp ý #'+f.id),h('p',{},d.description),h('pre',{},JSON.stringify(d.diagnostics,null,2)));
        if(d.screenshot) box.append(h('img',{src:d.screenshot,alt:'Ảnh game gửi kèm',width:640}));
        for(const status of ['reviewed','resolved'])box.append(h('button',{onclick:async()=>{try{await api('POST','/admin/api/demo/feedback/'+f.id,{status});loaders.demo();}catch(e){fail(e);}}},status==='reviewed'?'Đã xem':'Đã xử lý'));
      } catch(e){fail(e);}
    }},'Xem #'+f.id));
    table('Lỗi theo tần suất',r.errors,['hits','version','message','last_at']);
    table('Khảo sát theo ngày',r.survey,['day','n','score','will_return']);
    table('Câu trả lời khảo sát',r.surveyAnswers,['day','score','favorite','annoyance','will_return']);
    table('Người mới và quay lại theo ngày chơi đầu tiên (số tuyệt đối; chỉ kết luận khi mature=true)',r.retention,['day','new_players','returning_players','d1','d1_mature','d3','d3_mature','d7','d7_mature']);
    root.append(h('h3',{},'Phiên có đồng ý — xem lại sự kiện'));
    for(const s of r.sessions) root.append(h('button',{onclick:async()=>{
      try {const events=await api('GET','/admin/api/demo/replay/'+s.id);clear($('#demoDetail'),h('h3',{},'Phiên '+s.at),
        h('ol',{},events.map(e=>h('li',{},e.at+' '+JSON.stringify(e.event)))));}catch(e){fail(e);}
    }},s.at));
    const day=new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    const q=await api('GET','/admin/api/quest3/metrics?day='+day);
    table('Bước nhập môn bị kẹt',q.tutorial.steps,['step','players','stuck']);
    table('Nghề đầu tiên được chọn',q.firstJobs,['job_id','players']);
  }catch(e){fail(e);}
};
$('#demoRefresh').addEventListener('click',()=>loaders.demo());
let currentTab = 'overview';
function openTab(name) {
  currentTab = name;
  for (const b of document.querySelectorAll('#tabs button')) b.classList.toggle('active', b.dataset.tab === name);
  for (const s of document.querySelectorAll('.tab')) s.classList.toggle('active', s.id === 'tab-' + name);
  if (loaders[name]) loaders[name]();
  if (name === 'overview') requestAnimationFrame(() => { resizeMap(); });
}
$('#tabs').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-tab]'); if (b) openTab(b.dataset.tab); });

// ---- live -------------------------------------------------------------------------------------------------------
let liveTimer = 0, seq = 0, livePlayers = [], liveBusy = false;
function startLive() { stopLive(); seq = 0; clear($('#feed')); tickLive(); liveTimer = setInterval(tickLive, 1500); }
function stopLive() { clearInterval(liveTimer); liveTimer = 0; }
async function tickLive() {
  if (document.hidden || liveBusy) return;
  liveBusy = true;
  try {
    const r = await api('GET', '/admin/api/live?since=' + seq);
    seq = r.seq;
    renderChips(r.stats, r.alerts);
    if (currentTab === 'overview' && Date.now() - alertsLoadedAt > 30000) loadAlertsOverview();
    livePlayers = r.players || [];
    drawPlayers();
    appendFeed(r.chat || []);
    const open = r.open || { reports: 0, flags: 0 };
    $('#badgeReports').textContent = open.reports + open.flags ? String(open.reports + open.flags) : '';
  } catch (e) { if (e.message !== 'unauthorized') renderChips(null); } finally { liveBusy = false; }
}
function chip(label, value, cls = '') { return h('span', { class: 'chip ' + cls }, label + ' ', h('b', {}, value)); }
function renderChips(s) {
  const c = $('#chips');
  if (!s) return clear(c, chip('Máy chủ', 'mất kết nối', 'bad'));
  const kb = (b) => (b == null ? '…' : (b / 1024).toFixed(1) + ' KB/s');
  clear(c,
    chip('Người chơi', String(s.ccu) + (s.sockets !== s.ccu ? ` (${s.sockets} kết nối)` : '')),
    chip('Tick p50/p99', s.tickP50 == null ? '…' : `${s.tickP50.toFixed(1)} / ${s.tickP99.toFixed(1)} ms`, s.tickP99 > 50 ? 'bad' : s.tickP99 > 25 ? 'warn' : ''),
    chip('Gửi đi', kb(s.bytesOutPerS) + (s.bytesOutPerClient != null ? ` · ${(s.bytesOutPerClient / 1024).toFixed(1)}/người` : '')),
    chip('Giảm tải', 'L' + (s.degrade || 0), s.degrade >= 2 ? 'bad' : s.degrade >= 1 ? 'warn' : ''),
    chip('CPU', s.cpu == null ? '…' : Math.round(s.cpu) + ' %', s.cpu > 300 ? 'warn' : ''),
    chip('RAM', s.rssMB + ' MB', s.rssMB > 1400 ? 'bad' : s.rssMB > 1000 ? 'warn' : ''),
    chip('Trễ vòng lặp', s.loopP99 == null ? '…' : s.loopP99.toFixed(1) + ' ms', s.loopP99 > 50 ? 'warn' : ''),
    chip('Cảnh báo', 'nhật ký quản trị'),
  );
}

// ---- chat lines (feed + report context) --------------------------------------------------------------------------
function lineEl(l, { onName } = {}) {
  const cls = ['line', l.action === 'system' ? 'system' : l.shadow ? 'shadow' : l.action === 'block' ? 'block' : l.flagged || l.action === 'flag' ? 'flag' : l.action === 'mask' ? 'mask' : '',
    l.who === 'target' ? 'target' : '', l.mark ? 'mark' : ''].filter(Boolean).join(' ');
  const name = l.action === 'system' ? (l.name || 'Hệ thống') : (l.name || 'người chơi');
  const nameEl = h('span', { class: 'n', title: l.accountId || '' }, name);
  if (l.accountId && onName) nameEl.addEventListener('click', () => onName(l.accountId));
  const reasons = why(l.reasons);
  return h('div', { class: cls, title: l.raw ? 'Câu gốc: ' + l.raw : null },
    h('span', { class: 't' }, hhmmss(l.at)), nameEl,
    h('span', { class: 'x' }, l.text),
    l.raw && l.action === 'mask' ? h('span', { class: 'why' }, '(gốc: ', l.raw, ')') : null,
    reasons ? h('span', { class: 'why' }, '· ' + reasons) : null,
    l.shadow ? h('span', { class: 'why' }, '· khoá ẩn, chỉ người gửi thấy') : null,
    l.who === 'reporter' ? h('span', { class: 'why' }, '· người báo cáo') : null,
    // vòng sửa 1: nhãn kênh cho ngữ cảnh báo cáo — tin riêng 1:1 / ghế đá không bị nhầm là chat công khai
    l.channel === 3 ? h('span', { class: 'why' }, '· tin riêng' + (l.toWho === 'reporter' ? ' gửi người báo cáo' : l.toWho === 'target' ? ' gửi người bị báo cáo' : '')) : null,
    l.channel === 4 ? h('span', { class: 'why' }, '· ghế đá' + (Number.isInteger(l.bench) ? ' số ' + (l.bench + 1) : '')) : null);
}
function appendFeed(lines) {
  const feed = $('#feed');
  const only = $('#feedOnlyFlag').checked;
  const atBottom = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 40;
  for (const l of lines) {
    const el = lineEl(l, { onName: openPlayer });
    el.dataset.bad = l.action === 'block' || l.flagged ? '1' : '';
    if (only && !el.dataset.bad) el.hidden = true;
    feed.append(el);
  }
  while (feed.childElementCount > 400) feed.firstElementChild.remove();
  if (atBottom) feed.scrollTop = feed.scrollHeight;
}
$('#feedOnlyFlag').addEventListener('change', () => {
  const only = $('#feedOnlyFlag').checked;
  for (const el of $('#feed').children) el.hidden = only && !el.dataset.bad;
});

// ---- map --------------------------------------------------------------------------------------------------------
let roads = null, mapReady = false;
const view = { cx: 0, cz: 0, scale: 0.2 };
let roadLayer = null, roadKey = '';
const canvas = $('#map');
async function initMap() {
  if (mapReady) return;
  mapReady = true;
  try {
    const mod = await import('/admin/mapdata.js');
    roads = mod.ROADS_DT || [];
    $('#mapInfo').textContent = `${roads.length} đoạn đường · lăn chuột để phóng to, kéo để di chuyển`;
  } catch { roads = []; $('#mapInfo').textContent = 'Không tải được bản đồ đường phố (js/mapdata.js).'; }
  resizeMap(true);
}
function resizeMap(fit = false) {
  const r = canvas.getBoundingClientRect();
  if (!r.width) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr);
  if (fit) view.scale = (Math.min(r.width, r.height) / 2) / 1700;
  roadKey = '';
  drawPlayers();
}
window.addEventListener('resize', () => resizeMap());
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function toScreen(x, z) {
  const dpr = canvas.width / canvas.getBoundingClientRect().width || 1;
  return [((x - view.cx) * view.scale + canvas.width / dpr / 2) * dpr, ((z - view.cz) * view.scale + canvas.height / dpr / 2) * dpr];
}
function drawRoads() {
  const key = `${canvas.width}x${canvas.height}|${view.cx}|${view.cz}|${view.scale}`;
  if (key === roadKey && roadLayer) return roadLayer;
  roadKey = key;
  roadLayer = roadLayer || document.createElement('canvas');
  roadLayer.width = canvas.width; roadLayer.height = canvas.height;
  const g = roadLayer.getContext('2d');
  g.clearRect(0, 0, roadLayer.width, roadLayer.height);
  const dpr = canvas.width / (canvas.getBoundingClientRect().width || 1);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const pass of [0, 1]) {
    g.strokeStyle = pass ? css('--road-main') : css('--road');
    g.lineWidth = Math.max(0.6, Math.min(4, view.scale * (pass ? 9 : 5))) * dpr;
    g.beginPath();
    for (const r of roads || []) {
      const main = r.c === 'p' || r.c === 't' || r.c === 's';
      if (!!pass !== main) continue;
      const p = r.pts;
      if (!p || p.length < 2) continue;
      const [x0, y0] = toScreen(p[0][0], p[0][1]);
      g.moveTo(x0, y0);
      for (let i = 1; i < p.length; i++) { const [x, y] = toScreen(p[i][0], p[i][1]); g.lineTo(x, y); }
    }
    g.stroke();
  }
  // play area (PLAY_RADIUS 1588 m)
  const [cx, cy] = toScreen(0, 0);
  g.strokeStyle = css('--muted'); g.setLineDash([6 * dpr, 6 * dpr]); g.lineWidth = dpr;
  g.beginPath(); g.arc(cx, cy, 1588 * view.scale * dpr, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  return roadLayer;
}
function drawPlayers() {
  if (!canvas.width || currentTab !== 'overview') return;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.drawImage(drawRoads(), 0, 0);
  const dpr = canvas.width / (canvas.getBoundingClientRect().width || 1);
  g.fillStyle = css('--dot');
  g.font = `${12 * dpr}px system-ui, sans-serif`;
  const showNames = view.scale > 0.6;
  for (const p of livePlayers) {
    if (p.x == null) continue;
    const [x, y] = toScreen(p.x, p.z);
    if (x < -10 || y < -10 || x > canvas.width + 10 || y > canvas.height + 10) continue;
    g.beginPath(); g.arc(x, y, 3.5 * dpr, 0, Math.PI * 2); g.fill();
    if (showNames && p.name) { g.fillStyle = css('--ink'); g.fillText(p.name, x + 6 * dpr, y - 6 * dpr); g.fillStyle = css('--dot'); }
  }
}
let drag = null;
canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, cx: view.cx, cz: view.cz, moved: false }; canvas.setPointerCapture(e.pointerId); });
canvas.addEventListener('pointermove', (e) => {
  if (drag) {
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
    view.cx = drag.cx - dx / view.scale; view.cz = drag.cz - dy / view.scale; drawPlayers();
    return;
  }
  const p = nearestPlayer(e);
  const tip = $('#mapTip');
  if (p) { tip.textContent = `${p.name || '?'} · ${Math.round(p.x)}, ${Math.round(p.z)}`; tip.style.left = (e.offsetX + 12) + 'px'; tip.style.top = (e.offsetY + 8) + 'px'; tip.hidden = false; }
  else tip.hidden = true;
});
canvas.addEventListener('pointerup', (e) => {
  if (drag && !drag.moved) { const p = nearestPlayer(e); if (p?.accountId) openPlayer(p.accountId); }
  drag = null;
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = canvas.getBoundingClientRect();
  const mx = e.clientX - r.left - r.width / 2, my = e.clientY - r.top - r.height / 2;
  const wx = view.cx + mx / view.scale, wz = view.cz + my / view.scale;
  view.scale = Math.max(0.05, Math.min(8, view.scale * (e.deltaY < 0 ? 1.2 : 1 / 1.2)));
  view.cx = wx - mx / view.scale; view.cz = wz - my / view.scale;
  drawPlayers();
}, { passive: false });
function nearestPlayer(e) {
  const r = canvas.getBoundingClientRect();
  const wx = view.cx + (e.clientX - r.left - r.width / 2) / view.scale, wz = view.cz + (e.clientY - r.top - r.height / 2) / view.scale;
  let best = null, bd = (10 / view.scale) ** 2;
  for (const p of livePlayers) { if (p.x == null) continue; const d = (p.x - wx) ** 2 + (p.z - wz) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}

// ---- sanction buttons (reports + player detail) ------------------------------------------------------------------
function actionBar(onAction) {
  const days = h('input', { type: 'number', min: '0', max: '3650', value: '7', title: 'Số ngày cho "Khoá ẩn" / "Cấm" (0 = vĩnh viễn)' });
  const btn = (label, action, cls = '', ask = null) => h('button', { class: cls, onclick: async (ev) => {
    if (ask && !confirm(ask)) return;
    ev.target.disabled = true;
    const v = String(days.value).trim();
    if ((action === 'ban' || action === 'shadow') && v === '') { alert('Nhập số ngày (0 = vĩnh viễn).'); ev.target.disabled = false; return; }
    if ((action === 'ban' || action === 'shadow') && Number(v) === 0 && !confirm(action === 'ban' ? 'CẤM VĨNH VIỄN người này?' : 'Ẩn tin VĨNH VIỄN người này?')) { ev.target.disabled = false; return; }
    try { await onAction(action, v === '' ? null : Number(v)); } finally { ev.target.disabled = false; }
  } }, label);
  return h('div', { class: 'actions' },
    btn('Khoá chat 10 phút', 'mute10m'), btn('1 giờ', 'mute1h'), btn('24 giờ', 'mute24h'),
    btn('Khoá chat vĩnh viễn', 'mute_forever', 'danger', 'Khoá chat vĩnh viễn người này?'),
    btn('Khoá ẩn', 'shadow', '', 'Khoá ẩn: người này vẫn gõ được nhưng không ai thấy. Đồng ý?'),
    // ADMIN1 (19/11): đàm thoại không được ghi âm — quyết định dựa trên báo cáo của người chơi
    btn('Cắt đàm thoại 7 ngày', 'voice7d', '', 'Cắt đàm thoại 7 ngày: người này không gọi và không nói chuyện gần được nữa, chat chữ vẫn dùng bình thường. Đồng ý?'),
    btn('Đuổi khỏi game', 'kick', 'danger'),
    btn('Cấm vào game', 'ban', 'danger', 'Cấm người này vào game (số ngày ở ô bên cạnh, 0 = vĩnh viễn)?'),
    h('label', { class: 'small' }, 'ngày ', days));
}
const ACTION_DONE = { mute10m: 'Đã khoá chat 10 phút', mute1h: 'Đã khoá chat 1 giờ', mute24h: 'Đã khoá chat 24 giờ', mute_forever: 'Đã khoá chat vĩnh viễn',
  shadow: 'Đã khoá ẩn', kick: 'Đã đuổi khỏi game', ban: 'Đã cấm vào game', warn: 'Đã nhắc nhở', dismiss: 'Đã bỏ qua báo cáo',
  voice7d: 'Đã cắt đàm thoại 7 ngày' };

// ---- reports ----------------------------------------------------------------------------------------------------
loaders.reports = async () => {
  const box = $('#reportList');
  try {
    const r = await api('GET', '/admin/api/reports?status=' + $('#reportStatus').value);
    if (!r.reports.length) return clear(box, h('p', { class: 'muted' }, 'Không có báo cáo nào.'));
    clear(box, r.reports.map(reportCard));
  } catch (e) { fail(e); }
};
$('#reportStatus').addEventListener('change', () => loaders.reports());
$('#reportsRefresh').addEventListener('click', () => loaders.reports());
function reportCard(rep) {
  const ctx = (rep.context || []).map((l) => lineEl(l, { onName: openPlayer }));
  const act = async (action, days) => {
    try {
      await api('POST', `/admin/api/reports/${rep.id}/action`, { action, days });
      toast(ACTION_DONE[action] || 'Xong');
      loaders.reports();
    } catch (e) { fail(e); }
  };
  return h('div', { class: 'card report' },
    h('div', { class: 'meta' },
      rep.escalated ? h('span', { class: 'pill bad', title: 'Hệ thống đã tự khoá chat 10 phút khi đủ 3 người báo cáo — hãy xem trước' }, '⚠ tự khoá') : null,
      h('b', {}, '#' + rep.id), h('span', { class: 'muted small' }, dt(rep.at)),
      h('span', { class: 'pill ' + (rep.source === 'player' ? 'warn' : '') }, rep.source === 'player' ? 'người chơi báo cáo' : 'bộ lọc tự đánh dấu'),
      rep.source === 'player' ? h('span', {}, rep.reporter_name || 'ai đó', ' → ') : null,
      h('a', { href: '#', onclick: (e) => { e.preventDefault(); openPlayer(rep.target_id); } }, rep.target_name || rep.target_id),
      rep.voice ? h('span', { class: 'pill bad', title: 'Gửi từ bảng đàm thoại. Đàm thoại không được ghi âm: chỉ có đoạn ~30 giây khi người báo cáo đã bật lưu bằng chứng mic.' }, 'báo cáo đàm thoại') : null,
      h('span', {}, '· ', rep.voice ? 'đàm thoại' : REPORT_REASON[rep.reason] || 'khác'),
      rep.voice ? h('span', { class: 'pill ' + (rep.voice_reporters_24h >= 2 ? 'bad' : '') }, `${rep.voice_reporters_24h || 0} người báo cáo đàm thoại về người này trong 24 giờ`) : null,
      rep.detail && rep.detail !== 'voice' ? h('span', { class: 'muted small' }, '(' + why(rep.detail.split(',')) + ')') : null,
      rep.safety ? h('span', { class: 'pill bad' }, 'AN TOÀN TRẺ EM — xem trước') : null,
      rep.hits > 1 ? h('span', { class: 'pill bad' }, `${rep.hits} lần bị đánh dấu`) : null,
      rep.source === 'player' && !rep.counts ? h('span', { class: 'pill', title: 'Không có bằng chứng người bị báo cáo đã nói gì gần người báo cáo — báo cáo này không tính vào tự động khoá chat (tài khoản báo cáo mới vẫn được tính nếu có bằng chứng)' }, 'không tính tự khoá') : null,
      rep.open_on_target > 1 ? h('span', { class: 'pill bad' }, `${rep.open_on_target} báo cáo đang chờ về người này`) : null,
      sanctionPills(rep.sanction)),
    ctx.length ? h('div', { class: 'ctx' }, ctx) : h('p', { class: 'muted small' }, 'Không có dòng chat nào quanh thời điểm báo cáo.'),
    h('button',{onclick:async ev=>{
      try {const v=await api('GET','/admin/api/demo/voice/'+rep.id);if(!v){toast('Không có bằng chứng mic.');return;}
        const host=ev.target.parentNode;for(const s of v.audio) host.append(h('audio',{controls:true,src:'data:'+v.mime+';base64,'+s}));ev.target.disabled=true;
      }catch(e){fail(e);}
    }},'Nghe bằng chứng mic (nếu có)'),
    rep.status === 'open'
      ? h('div', { class: 'actions' }, actionBar(act), h('button', { onclick: () => act('dismiss') }, 'Bỏ qua'))
      : h('p', { class: 'muted small' }, `Đã ${rep.status === 'dismissed' ? 'bỏ qua' : 'xử lý'} (${rep.resolution || ''}) lúc ${dt(rep.resolved_at)} bởi ${rep.resolved_by || '?'}`));
}

// ---- players ----------------------------------------------------------------------------------------------------
loaders.players = async () => searchPlayers();
loaders.anticheat = async () => {
  try {
    const r = await api('GET', '/admin/api/anticheat/suspects?limit=100');
    const box = $('#anticheatList');
    const paused = !r.enabled ? h('p', { class: 'muted' }, 'Đang tắt thu thập; vẫn có thể xem bằng chứng đã lưu.') : null;
    if (!r.rows.length) return clear(box, paused, h('p', { class: 'muted' }, 'Chưa có phiên đáng ngờ.'));
    clear(box, paused, r.rows.map(x => h('div', { class: 'prow', onclick: () => loadAnticheatAccount(x.account_id) },
      h('span', {}, h('b', {}, x.display_name || x.account_id), ' ', h('span', { class: 'pill ' + (x.category === 'normal' ? 'ok' : 'bad') }, `${x.category} · ${x.score}`)),
      h('span', { class: 'small muted' }, Array.isArray(x.reasons) ? x.reasons.join(' · ') : JSON.stringify(x.reasons || [])))));
  } catch (e) { fail(e); }
};
async function loadAnticheatAccount(id) {
  const box = $('#anticheatDetail'); clear(box, h('p', { class: 'muted' }, 'Đang tải…'));
  try {
    const base = '/admin/api/anticheat/accounts/' + encodeURIComponent(id);
    const localTime = time => new Date(time - new Date(time).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const from = h('input', { type: 'datetime-local', id: 'anticheatFrom', value: localTime(Date.now() - 3600000) });
    const to = h('input', { type: 'datetime-local', id: 'anticheatTo', value: localTime(Math.ceil(Date.now() / 60000) * 60000) });
    const plot = h('canvas', { id: 'anticheatMap', width: 900, height: 500, class: 'anticheat-map', 'aria-label': 'Vệt di chuyển trên bản đồ đường phố 2D' });
    const notice = h('p', { class: 'small muted', id: 'anticheatTrailStatus' });
    const featureBox = h('div'), timeline = h('div', { class: 'scroll-x', id: 'anticheatTimeline' }), comparison = h('p', { id: 'anticheatComparison' });
    const loadRange = async () => {
      const start = new Date(from.value), end = new Date(to.value);
      if (!Number.isFinite(+start) || !Number.isFinite(+end) || +end < +start || +end - +start > 86400000) return toast('Chọn khoảng tối đa 24 giờ.');
      notice.textContent = 'Đang đọc vệt riêng tư…';
      const query = '?from=' + encodeURIComponent(start.toISOString()) + '&to=' + encodeURIComponent(end.toISOString());
      try {
        const [r, trail] = await Promise.all([api('GET', base + query), api('GET', base + '/trail' + query)]);
        drawAnticheatMap(plot, trail.positions);
        notice.textContent = `${trail.positions.length} mẫu · ${trail.unavailable} tệp chưa đọc được${trail.truncated ? ' · đã giới hạn mẫu' : ''}. Xanh: bắt đầu; cam: kết thúc. Khoảng trống được ngắt nét.`;
        clear(featureBox, r.features.map(f => h('div', {}, h('b', {}, `${f.category} · ${f.score}`), h('p', {}, (f.reasons || []).join(' · ')), h('pre', {}, JSON.stringify(f.feature, null, 2)))));
        const b = r.baseline;
        comparison.textContent = b?.sessions > 0 ? `So với ${b.sessions} phiên chưa gắn cờ trong 30 ngày (chưa xác nhận là người thật): tốc độ TB ${Number(b.speed_mean).toFixed(2)} m/s, CV nhịp ${Number(b.cadence_cv).toFixed(3)}, thu nhập/giờ ${Math.round(b.income_per_hour)}.` : 'Chưa đủ phiên chưa gắn cờ để so sánh; điểm chỉ là gợi ý.';
        clear(timeline, h('table', {}, h('thead', {}, h('tr', {}, ['Lúc', 'Loại', 'Hành động / vi phạm', 'Khu', 'Đối tượng'].map(text => h('th', {}, text)))), h('tbody', {}, r.events.map(e => h('tr', {}, h('td', {}, dt(e.occurred_at)), h('td', {}, e.event_type), h('td', {}, e.kind), h('td', {}, e.zone || '—'), h('td', {}, e.object_id || e.detail?.reason || '—'))))), h('p', { class: 'muted small' }, 'Tối đa 200 sự kiện gần nhất trong khoảng; thu hẹp thời gian để xem thêm.'));
      } catch (e) { notice.textContent = 'Không tải được vệt; hãy thu hẹp khoảng thời gian hoặc kiểm tra Storage.'; fail(e); }
    };
    clear(box, h('h3', {}, 'Tài khoản ', id), h('div', { class: 'toolbar' }, h('label', {}, 'Từ ', from), h('label', {}, 'Đến ', to), h('button', { id: 'anticheatRange', onclick: loadRange }, 'Xem khoảng')), plot, notice,
      h('h3', {}, 'Đặc trưng / điểm'), comparison, featureBox, h('h3', {}, 'Dòng thời gian hành động và vi phạm'), timeline,
      h('div', { class: 'actions' }, h('button', { class: 'danger', onclick: async () => { if (!confirm('Khoá chat tài khoản này?')) return; await api('POST', '/admin/api/anticheat/accounts/' + id + '/sanction', { action: 'mute24h' }); toast('Đã ghi quyết định'); } }, 'Khoá 24 giờ'), h('button', { class: 'danger', onclick: async () => { if (!confirm('Cấm tài khoản này?')) return; await api('POST', '/admin/api/anticheat/accounts/' + id + '/sanction', { action: 'ban', days: 7 }); toast('Đã ghi quyết định'); } }, 'Cấm 7 ngày')));
    await loadRange();
  } catch (e) { clear(box, h('p', { class: 'muted' }, 'Không tải được.')); fail(e); }
}
function drawAnticheatMap(plot, points = []) {
  const dpr = window.devicePixelRatio || 1, width = Math.max(320, plot.clientWidth || 900), height = Math.round(width * 500 / 900);
  plot.width = Math.round(width * dpr); plot.height = Math.round(height * dpr);
  const g = plot.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const valid = points.filter(p => Number.isFinite(p.x) && Number.isFinite(p.z));
  let minX = -1600, maxX = 1600, minZ = -1600, maxZ = 1600;
  if (valid.length) { minX = Math.min(...valid.map(p => p.x)); maxX = Math.max(...valid.map(p => p.x)); minZ = Math.min(...valid.map(p => p.z)); maxZ = Math.max(...valid.map(p => p.z)); }
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  const scale = Math.min((width - 60) / Math.max(200, maxX - minX), (height - 60) / Math.max(200, maxZ - minZ));
  const xy = p => [(p.x - cx) * scale + width / 2, (p.z - cz) * scale + height / 2];
  g.fillStyle = '#17202b'; g.fillRect(0, 0, width, height); g.strokeStyle = '#526375'; g.lineWidth = 1;
  g.beginPath();
  for (const road of roads || []) for (let i = 0; i < (road.pts || []).length; i++) { const p = xy({ x: road.pts[i][0], z: road.pts[i][1] }); if (i === 0) g.moveTo(...p); else g.lineTo(...p); }
  g.stroke(); g.strokeStyle = '#48baff'; g.lineWidth = 3; g.beginPath();
  for (let i = 0; i < valid.length; i++) { const a = valid[i - 1], p = valid[i], pixel = xy(p); if (!a || p.at - a.at > 10000 || p.zone !== a.zone || p.epoch !== a.epoch) g.moveTo(...pixel); else g.lineTo(...pixel); }
  g.stroke();
  for (const [p, color] of [[valid[0], '#48de99'], [valid.at(-1), '#ffbc64']]) if (p) { g.fillStyle = color; g.beginPath(); g.arc(...xy(p), 5, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ffffff'; g.font = '13px sans-serif'; g.fillText(`Bắc ↑ · ${Math.round(width / scale)} m ngang`, 12, 22);
}
$('#anticheatRefresh').addEventListener('click', () => loaders.anticheat());
$('#playerSearch').addEventListener('submit', (e) => { e.preventDefault(); searchPlayers(); });
async function searchPlayers() {
  try {
    const r = await api('GET', '/admin/api/players?q=' + encodeURIComponent($('#playerQ').value.trim()));
    const box = $('#playerList');
    if (!r.players.length) return clear(box, h('p', { class: 'muted' }, 'Không tìm thấy ai.'));
    clear(box, r.players.map((p) => h('div', { class: 'prow', onclick: () => openPlayer(p.id) },
      h('span', {}, p.online ? '● ' : '○ ', h('b', {}, p.display_name || '(chưa có nhân vật)'), ' ', h('span', { class: 'muted small' }, p.kind === 'guest' ? 'khách' : 'tài khoản')),
      h('span', {}, p.status !== 'active' ? h('span', { class: 'pill bad' }, p.status) : null, sanctionPills(p.sanction),
        trustPill(p.trust), h('span', { class: 'muted small' }, ' ' + fmtPlay(p.play_seconds))),
      h('span', { class: 'muted small' }, 'Nhóm tuổi: ', ageLabel(p.ageBand), ' · Hôm nay ', todayText(p.todayMin)))));
  } catch (e) { fail(e); }
}
// Đợt 0 D0-13 — chủ dự án đặt nhóm tuổi (kể cả NÂNG); mọi thay đổi vào nhật ký quản trị.
function ageControl(a) {
  const sel = h('select', { title: 'Nhóm tuổi của người chơi' },
    a.age_band ? null : h('option', { value: '' }, '(chọn nhóm tuổi)'),
    AGE_ORDER.map((b) => h('option', { value: b }, ageLabel(b))));
  sel.value = a.age_band || '';
  const save = async () => {
    const band = sel.value;
    if (!band) { alert('Chọn nhóm tuổi trước.'); return; }
    const who = a.display_name || '(chưa có nhân vật)';
    if (!confirm(`Đặt nhóm tuổi "${ageLabel(band)}" cho ${who}?\n\nChủ dự án được đặt bất kỳ nhóm nào, kể cả NÂNG nhóm. Thao tác này được ghi vào nhật ký quản trị.`)) return;
    try {
      await api('POST', `/admin/api/players/${a.id}/age`, { ageBand: band });
      toast('Đã đặt nhóm tuổi ' + ageLabel(band));
      openPlayer(a.id);
    } catch (e) { fail(e); }
  };
  return h('div', { class: 'toolbar' },
    h('span', { class: 'small' }, 'Đặt nhóm tuổi:'), sel,
    h('button', { class: 'primary', onclick: save }, 'Đặt nhóm tuổi'));
}

// Đợt 1 D1-25 — trần mức tin cậy. The server applies Math.min(computed, cap): a cap only HOLDS DOWN, never grants.
function trustControl(a, social) {
  const cap = social.trust.cap;
  const sel = h('select', { title: 'Trần mức tin cậy do chủ dự án đặt (thao tác được ghi nhật ký)' },
    h('option', { value: '' }, 'không trần'),
    h('option', { value: '0' }, 'trần mức 0 — Mới đến'),
    h('option', { value: '1' }, 'trần mức 1 — Người quen'),
    h('option', { value: '2' }, 'trần mức 2 — Người phố'));
  sel.value = cap == null ? '' : String(cap);
  const save = async () => {
    const to = sel.value === '' ? null : Number(sel.value);
    const who = a.display_name || '(chưa có nhân vật)';
    if (!confirm(`Đặt ${to == null ? 'KHÔNG TRẦN' : 'trần mức ' + to} tin cậy cho ${who}?\n\nTrần mức chỉ GIỮ NGƯỜI CHƠI Ở DƯỚI mức đó, không nâng mức. Áp ngay cho phiên đang chơi. Thao tác được ghi nhật ký quản trị.`)) return;
    try {
      await api('POST', `/admin/api/players/${a.id}/trust-cap`, { cap: to });
      toast(to == null ? 'Đã bỏ trần mức tin cậy' : 'Đã đặt trần mức ' + to);
      openPlayer(a.id);
    } catch (e) { fail(e); }
  };
  return h('div', { class: 'toolbar' },
    h('span', { class: 'small' }, 'Trần mức tin cậy:'), sel,
    h('button', { class: 'primary', onclick: save }, 'Lưu trần mức'));
}

// Đợt 1 D1-25 — the player page's social block: level + reason + cap, friend COUNTS (never the list), the minor
// flag, today's age-matrix count and the open meet links WITHOUT coordinates. Every string goes in as a text node.
function socialBox(a, social) {
  const revoke = async (link) => {
    if (!confirm(`Thu hồi link hẹn ${link.id} (${LINK_KIND_VI[link.kind] || link.kind}) của ${a.display_name || 'người này'}?\n\nLink hết hiệu lực ngay với mọi người.`)) return;
    try {
      await api('POST', `/admin/api/players/${a.id}/meet/${link.id}/revoke`, {});
      toast('Đã thu hồi link hẹn');
      openPlayer(a.id);
    } catch (e) { fail(e); }
  };
  return [
    h('h3', {}, 'Mức tin cậy'),
    h('p', {}, 'Hiện tại: ', h('b', {}, trustLevelLabel(social.trust)), ' ',
      social.trust.cap == null
        ? h('span', { class: 'muted small' }, '(không trần)')
        : h('span', { class: 'pill warn' }, `trần mức ${social.trust.cap}`)),
    a.status === 'deleted' ? null : trustControl(a, social),
    h('p', {}, 'Bạn bè: ', h('b', {}, String(social.friends)), ' · trong đó dưới 16 tuổi: ', h('b', {}, String(social.friendsU16)),
      social.minorFlag
        ? h('span', { class: 'pill bad', title: 'Tài khoản 18+ có từ 3 bạn dưới 16 tuổi trở lên — nên xem lại các tình bạn qua mã' }, '⚠ người lớn có ≥ 3 bạn dưới 16')
        : null),
    h('p', { class: 'small' }, 'Lời mời trà đá bị ma trận tuổi chặn hôm nay: ', h('b', {}, String(social.teaMatrixBlockedToday))),
    h('h3', {}, 'Link hẹn đang mở'),
    social.meetLinks.length
      ? h('div', { class: 'scroll-x' }, h('table', {},
          h('tr', {}, h('th', {}, 'Mã link'), h('th', {}, 'Loại'), h('th', {}, 'Khu'), h('th', {}, 'Hết hạn'), h('th', {}, '')),
          social.meetLinks.map((l) => h('tr', {},
            h('td', { class: 'small' }, l.id),
            h('td', {}, LINK_KIND_VI[l.kind] || l.kind),
            h('td', {}, l.place),
            h('td', {}, dt(l.expiresAt)),
            h('td', {}, h('button', { class: 'danger', onclick: () => revoke(l) }, 'Thu hồi'))))))
      : h('p', { class: 'muted small' }, 'Không có link hẹn nào đang mở.'),
    h('p', { class: 'muted small' }, 'Trang chỉ hiện SỐ bạn bè (không hiện danh sách bạn) và không hiện toạ độ của link hẹn — chỉ loại, khu và hạn.'),
  ];
}

async function openPlayer(id) {
  if (currentTab !== 'players') openTab('players');
  const box = $('#playerDetail');
  clear(box, h('p', { class: 'muted' }, 'Đang tải…'));
  try {
    const r = await api('GET', '/admin/api/players/' + encodeURIComponent(id));
    const a = r.account;
    const act = async (action, days) => {
      try { await api('POST', `/admin/api/players/${a.id}/sanction`, { action, days }); toast(ACTION_DONE[action] || 'Xong'); openPlayer(a.id); } catch (e) { fail(e); }
    };
    const revoke = async (sid) => { try { await api('POST', `/admin/api/sanctions/${sid}/revoke`); toast('Đã gỡ'); openPlayer(a.id); } catch (e) { fail(e); } };
    const now = Date.now();
    clear(box,
      h('h2', {}, a.display_name || '(chưa có nhân vật)', ' ', r.online ? h('span', { class: 'pill ok' }, 'đang chơi') : h('span', { class: 'pill' }, 'không online')),
      h('p', { class: 'small muted' }, `Mã tài khoản ${a.id} · ${a.kind === 'guest' ? 'khách' : 'tài khoản'} · trạng thái ${a.status} · tạo ${dt(a.created_at)} · lần cuối ${dt(a.last_seen)} · đã chơi ${fmtPlay(a.play_seconds)}`),
      h('p', { class: 'small' }, 'Nhóm tuổi: ', h('b', {}, ageLabel(a.age_band)),
        a.age_set_at ? ` · đặt lúc ${dt(a.age_set_at)}` : ' · chưa từng đặt', ' · Hôm nay ', todayText(r.todayMin)),
      // Đợt 2 D2-14: cột "Google" — CHỈ có/không; mã băm chủ thể không bao giờ rời máy chủ.
      h('p', { class: 'small' }, 'Liên kết Google: ', r.google ? h('span', { class: 'pill ok' }, 'có') : h('span', { class: 'pill' }, 'không')),
      // Đợt 0 D0-15: a tombstoned account (reachable through a kept report) has no age band to set — show no control
      a.status === 'deleted' ? null : ageControl(a),
      socialBox(a, r.social),
      h('div', { class: 'meta' }, sanctionPills(r.sanction), h('span', { class: 'small muted' }, ` chặn ${r.blocks?.blocking ?? 0} người · bị ${r.blocks?.blocked_by ?? 0} người chặn`)),
      actionBar(act),
      h('h3', {}, 'Xử phạt'),
      r.sanctions.length ? h('div', { class: 'scroll-x' }, h('table', {}, h('tr', {}, h('th', {}, 'Lúc'), h('th', {}, 'Loại'), h('th', {}, 'Đến'), h('th', {}, 'Nguồn'), h('th', {}, 'Lý do'), h('th', {}, '')),
        r.sanctions.map((s) => {
          const live = !s.revoked_at && ['mute', 'shadow', 'ban', 'voice'].includes(s.kind) && (!s.until || new Date(s.until).getTime() > now);
          return h('tr', {}, h('td', {}, dt(s.starts_at)), h('td', {}, KIND_VI[s.kind] || s.kind), h('td', {}, s.until ? dt(s.until) : (['kick', 'warn'].includes(s.kind) ? '—' : 'vĩnh viễn')),
            h('td', {}, SOURCE_VI[s.source] || s.source), h('td', {}, s.reason || ''),
            h('td', {}, s.revoked_at ? h('span', { class: 'muted small' }, 'đã gỡ') : live ? h('button', { onclick: () => revoke(s.id) }, 'Gỡ') : ''));
        }))) : h('p', { class: 'muted small' }, 'Chưa bị xử phạt lần nào.'),
      h('h3', {}, 'Bị báo cáo'),
      r.reports.length ? h('div', { class: 'scroll-x' }, h('table', {}, r.reports.map((x) => h('tr', {}, h('td', {}, dt(x.at)), h('td', {}, x.source === 'player' ? (x.reporter_name || '?') : 'bộ lọc'),
        h('td', {}, x.detail === 'voice' ? 'đàm thoại' : REPORT_REASON[x.reason] || ''), h('td', {}, x.status === 'open' ? h('span', { class: 'pill warn' }, 'đang chờ') : (x.resolution || x.status)))))) : h('p', { class: 'muted small' }, 'Không có.'),
      // ADMIN1 (19/11) — chat phá rối: các dòng còn trong bộ nhớ máy chủ + ngữ cảnh máy chủ đã lưu kèm từng báo cáo,
      // nút xử lí ngay bên cạnh. Chat thường KHÔNG được lưu xuống đĩa.
      h('h3', {}, 'Chat vừa xong ', h('span', { class: 'muted small' }, '(bộ nhớ máy chủ, mất khi khởi động lại; không gồm tin riêng / ghế đá / nhóm)')),
      (r.liveChat || []).length ? h('div', { class: 'ctx' }, r.liveChat.map((l) => lineEl({ ...l, accountId: null }))) : h('p', { class: 'muted small' }, 'Không còn dòng nào trong bộ nhớ.'),
      h('h3', {}, 'Ngữ cảnh các báo cáo về người này'),
      r.reports.some((x) => (x.context || []).length)
        ? r.reports.filter((x) => (x.context || []).length).map((x) => h('details', {},
          h('summary', {}, `#${x.id} · ${dt(x.at)} · ${x.source === 'player' ? (x.reporter_name || '?') : 'bộ lọc'} · ${x.detail === 'voice' ? 'đàm thoại' : REPORT_REASON[x.reason] || ''} · ${x.context.length} dòng`),
          h('div', { class: 'ctx' }, x.context.filter((l) => l && l.who !== 'emotes').map((l) => lineEl(l)))))
        : h('p', { class: 'muted small' }, 'Chưa có báo cáo nào kèm dòng chat.'),
      (r.liveChat || []).length || r.reports.length ? actionBar(act) : null,
      h('h3', {}, 'Chat đã lưu'),
      r.chat.length ? h('div', { class: 'ctx' }, r.chat.slice().reverse().map((l) => lineEl({ ...l, name: a.display_name, accountId: null }))) : h('p', { class: 'muted small' }, 'Chưa chat.'));
  } catch (e) { clear(box, h('p', { class: 'muted' }, 'Không tải được.')); fail(e); }
}

// ---- Tên Ngô Quyền (ADMIN1, chủ dự án 19/11) ----------------------------------------------------------------------
// Tên hiện ngay, không chờ duyệt; trang này để chủ dự án ẩn tên / khoá chat / cắt đàm thoại / cấm khi thấy vi phạm.
// Mọi chữ do người chơi nhập (tên, niên khoá, tên nhân vật) đi qua h() → text node, không bao giờ thành HTML.
const NQ_KIND_VI = { s: 'học sinh', a: 'cựu học sinh' };
const NQ_FLAG_VI = { reserved: 'gần giống tên người hoặc chức danh được bảo vệ', policy: 'ngoài danh sách tên thường gặp, hoặc có cụm từ cần xem' };
const NQ_PAGE = 200;
let nqOffset = 0;
function askReason(what) {
  const v = prompt(what + '\nGõ lý do (bắt buộc, 3–200 ký tự):');
  if (v == null) return null;
  const s = v.trim();
  if (s.length < 3 || s.length > 200) { alert('Lý do cần từ 3 đến 200 ký tự.'); return null; }
  return s;
}
function nqRow(x) {
  const shown = x.name || x.given || '';
  const label = shown || '(không khai tên)';
  const run = async (what, fn, done) => {
    const reason = askReason(`${what}: ${label}`);
    if (!reason) return;
    try { await fn(reason); toast(done); loaders.nqnames(); } catch (e) { fail(e); loaders.nqnames(); }
  };
  const name = (action) => (reason) => api('POST', '/admin/api/nq/id/name', { accountId: x.accountId, hash: x.hash, action, reason });
  const sanction = (action, days) => (reason) => api('POST', `/admin/api/players/${x.accountId}/sanction`, { action, days, note: reason });
  const b = (text, onclick, cls = '') => h('button', { class: cls, onclick }, text);
  return h('tr', { class: x.hidden ? 'nq-hidden' : '' },
    h('td', {}, h('span', { class: 'nq-name' }, label),
      x.name && x.given ? h('div', { class: 'muted small' }, 'tên gọi: ', x.given) : null,
      x.displayName ? h('div', { class: 'muted small' }, 'nhân vật: ', x.displayName) : null),
    h('td', {}, NQ_KIND_VI[x.kind] || x.kind, h('div', { class: 'muted small' }, x.khoa || '')),
    h('td', {}, x.online ? h('span', { class: 'pill ok' }, x.inCampus ? 'đang ở trong trường' : 'đang chơi') : h('span', { class: 'pill' }, 'không online'),
      x.netId != null ? h('div', { class: 'muted small' }, 'số #' + x.netId) : null,
      h('div', { class: 'muted small' }, 'nhóm tuổi: ', x.online ? ageLabel(x.ageBand) : '— (không online)', ' · lần cuối ', dt(x.lastSeen))),
    h('td', {},
      x.flag ? h('span', { class: 'pill warn', title: NQ_FLAG_VI[x.flag] || '' }, 'chính sách đánh dấu') : null,
      x.flag ? h('div', { class: 'muted small' }, NQ_FLAG_VI[x.flag] || x.flag) : null,
      x.reporters ? h('span', { class: 'pill bad' }, `${x.reporters} người báo cáo`) : null,
      x.denied ? h('span', { class: 'pill bad' }, 'đã ẩn tên') : null,
      x.held ? h('span', { class: 'pill bad' }, 'tự ẩn vì đủ báo cáo') : null,
      x.pending ? h('span', { class: 'pill warn' }, 'đang chờ duyệt') : null,
      x.allowed ? h('span', { class: 'pill ok' }, 'đã xem, cho hiện') : null,
      sanctionPills(x.sanction)),
    h('td', {}, h('div', { class: 'actions' },
      x.hasName && !x.denied ? b('Ẩn tên', () => run('Ẩn tên', name('deny'), 'Đã ẩn tên')) : null,
      // one action (allow): a hidden name comes back; a name that is still shown is marked reviewed and can no longer be auto-hidden
      x.hasName && x.hidden ? b('Cho hiện lại', () => run('Cho hiện lại tên', name('allow'), 'Đã cho hiện tên')) : null,
      x.hasName && !x.hidden && ((x.flag && !x.allowed) || x.reporters > 0) ? b('Tên này ổn', () => run('Xác nhận tên này ổn (không tự ẩn vì báo cáo nữa)', name('allow'), 'Đã ghi nhận tên ổn')) : null,
      b('Cấm chat 24 giờ', () => run('Cấm chat 24 giờ', sanction('mute24h'), 'Đã khoá chat 24 giờ')),
      b('Cắt đàm thoại 7 ngày', () => run('Cắt đàm thoại 7 ngày', sanction('voice7d'), 'Đã cắt đàm thoại 7 ngày')),
      b('Ban 7 ngày', () => run('Cấm vào game 7 ngày', sanction('ban', 7), 'Đã cấm vào game 7 ngày'), 'danger'),
      b('Ban vĩnh viễn', () => { if (confirm('CẤM VĨNH VIỄN người này?')) run('Cấm vào game VĨNH VIỄN', sanction('ban', 0), 'Đã cấm vĩnh viễn'); }, 'danger'),
      h('a', { href: '#', onclick: (e) => { e.preventDefault(); openPlayer(x.accountId); } }, 'Xem người chơi'))));
}
loaders.nqnames = async () => {
  const box = $('#nqNamesBox');
  try {
    const r = await api('GET', `/admin/api/nq/id/list?limit=${NQ_PAGE}&offset=${nqOffset}`);
    if (!r.rows.length && nqOffset > 0) { nqOffset = 0; return loaders.nqnames(); }
    const only = $('#nqNamesOnlyFlag').checked;
    const rows = only ? r.rows.filter((x) => x.flag || x.reporters || x.hidden) : r.rows;
    $('#nqNamesInfo').textContent = !r.enabled ? 'Tính năng tên Ngô Quyền đang TẮT trên máy chủ.'
      : `${r.total} tên trong bộ nhớ` + (r.total > r.rows.length ? ` · đang xem ${r.offset + 1}–${r.offset + r.rows.length}` : '')
        + (r.reviewHold ? ' · máy chủ đang bật chế độ CHỜ DUYỆT (NQ_ID_REVIEW_HOLD)' : '') + ` · tự ẩn khi đủ ${r.reportN} người báo cáo`;
    $('#nqNamesPrev').hidden = r.offset === 0;
    $('#nqNamesNext').hidden = r.offset + r.rows.length >= r.total;
    if (!rows.length) return clear(box, h('p', { class: 'muted' }, only ? 'Không có dòng nào bị đánh dấu.' : 'Chưa có ai khai tên.'));
    clear(box, h('table', { class: 'nq-names' },
      h('tr', {}, h('th', {}, 'Tên đang hiện'), h('th', {}, 'Vai · niên khoá'), h('th', {}, 'Trạng thái'), h('th', {}, 'Dấu hiệu'), h('th', {}, 'Xử lí')),
      rows.map(nqRow)));
  } catch (e) { fail(e); }
};
$('#nqNamesRefresh').addEventListener('click', () => loaders.nqnames());
$('#nqNamesOnlyFlag').addEventListener('change', () => loaders.nqnames());
$('#nqNamesPrev').addEventListener('click', () => { nqOffset = Math.max(0, nqOffset - NQ_PAGE); loaders.nqnames(); });
$('#nqNamesNext').addEventListener('click', () => { nqOffset += NQ_PAGE; loaders.nqnames(); });

// ---- account deletion requests (Đợt 0 D0-15S) --------------------------------------------------------------------
// The player asks from inside the game; the owner erases here. Everything the server sends is inserted with h()/
// textContent — never innerHTML. A done request may be run again (the server answers already: true).
async function refreshDeletionBadge() {
  try {
    const r = await api('GET', '/admin/api/deletions?status=pending');
    $('#badgeDeletions').textContent = r.pending ? String(r.pending) : '';
    return r;
  } catch { return null; }
}
const DEL_WAIT_ASK = 'Sẽ xoá vĩnh viễn: biệt danh, nhân vật, vị trí, nhóm tuổi, giờ chơi, mã khôi phục, các phiên đăng nhập, mã thiết bị, danh sách chặn, nhật ký chat; tên và các dòng chat của người này trong những báo cáo người đó đã gửi hoặc có mặt; báo cáo tự động của bộ lọc về dòng chat của người đó.\n\n'
  + 'Người đang chơi sẽ bị đưa ra khỏi thành phố ngay.\n\n'
  + 'GIỮ LẠI: báo cáo của người khác gửi về người này (theo hạn xoá dữ liệu), lịch sử chế tài và nhật ký quản trị.\n\n'
  + 'KHÔNG HOÀN TÁC ĐƯỢC. Tiếp tục?';
async function eraseDeletionRequest(r, ev, reload) {
  const who = r.displayName || 'người chơi này';
  if (!confirm(`XOÁ DỮ LIỆU TÀI KHOẢN của ${who}?\n\n${DEL_WAIT_ASK}`)) return;
  ev.target.disabled = true;
  try {
    const out = await api('POST', `/admin/api/deletions/${r.id}/erase`, {});
    toast(out.already ? 'Tài khoản này đã được xoá trước đó' : 'Đã xoá dữ liệu tài khoản');
    reload();
  } catch (e) { fail(e); ev.target.disabled = false; }
}
loaders.deletions = async () => {
  const reload = () => { loaders.deletions(); };
  try {
    const r = await api('GET', '/admin/api/deletions?status=pending');
    $('#badgeDeletions').textContent = r.pending ? String(r.pending) : '';
    const box = $('#deletionPending');
    if (!r.requests.length) clear(box, h('p', { class: 'muted' }, 'Không có yêu cầu xoá tài khoản nào đang chờ.'));
    else clear(box, h('div', { class: 'scroll-x' }, h('table', {},
      h('tr', {}, h('th', {}, 'Yêu cầu lúc'), h('th', {}, 'Người chơi'), h('th', {}, 'Đã chờ'), h('th', {}, 'Đang chơi'), h('th', {}, '')),
      r.requests.map((x) => h('tr', {},
        h('td', {}, dt(x.requestedAt)),
        h('td', {}, x.displayName
          ? h('a', { href: '#', onclick: (e) => { e.preventDefault(); openPlayer(x.accountId); } }, x.displayName)
          : h('span', { class: 'muted small' }, x.accountId)),
        h('td', {}, x.waitH > 48 ? h('span', { class: 'pill bad', title: 'Yêu cầu đã chờ quá 48 giờ — nên xử lý sớm' }, x.waitH + ' giờ') : x.waitH + ' giờ'),
        h('td', {}, x.online ? h('span', { class: 'pill ok' }, 'đang chơi') : h('span', { class: 'muted' }, '—')),
        h('td', {}, h('button', { class: 'danger', onclick: (ev) => eraseDeletionRequest(x, ev, reload) }, 'Xoá dữ liệu tài khoản')))))));
    const d = await api('GET', '/admin/api/deletions?status=done');
    const rows = (d.requests || []).slice(0, 50);
    clear($('#deletionDone'), rows.length
      ? h('div', { class: 'scroll-x' }, h('table', {},
        h('tr', {}, h('th', {}, 'Yêu cầu lúc'), h('th', {}, 'Xoá lúc'), h('th', {}, 'Ai xoá')),
        rows.map((x) => h('tr', {}, h('td', {}, dt(x.requestedAt)), h('td', {}, dt(x.doneAt)), h('td', {}, x.doneBy || '—')))))
      : h('p', { class: 'muted' }, 'Chưa xoá tài khoản nào.'));
  } catch (e) { fail(e); }
};
$('#deletionsRefresh').addEventListener('click', () => loaders.deletions());

// ---- invites ----------------------------------------------------------------------------------------------------
loaders.invites = async () => {
  try {
    const r = await api('GET', '/admin/api/invites');
    const box = $('#inviteBatches');
    if (!r.batches.length) return clear(box, h('p', { class: 'muted' }, 'Chưa có mã mời nào.' + (r.inviteRequired ? ' Người chơi mới cần mã mời để vào.' : '')));
    clear(box, h('div', { class: 'scroll-x' }, h('table', {},
      h('tr', {}, h('th', {}, 'Lô'), h('th', { class: 'num' }, 'Số mã'), h('th', { class: 'num' }, 'Lượt còn / tổng'), h('th', {}, 'Tạo lúc'), h('th', {}, 'Hết hạn'), h('th', {}, 'Ghi chú')),
      r.batches.map((b) => h('tr', {}, h('td', {}, b.batch), h('td', { class: 'num' }, b.codes), h('td', { class: 'num' }, `${b.uses_left} / ${b.uses_total}`),
        h('td', {}, dt(b.created_at)), h('td', {}, b.expires_at ? dt(b.expires_at) + (b.expired ? ' (đã hết)' : '') : 'không'), h('td', {}, b.note || ''))))));
  } catch (e) { fail(e); }
};
$('#inviteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    const r = await api('POST', '/admin/api/invites', { count: Number(f.get('count')), uses: Number(f.get('uses')), days: Number(f.get('days')), note: f.get('note') || null });
    $('#inviteCodes').value = r.codes.join('\n');
    $('#inviteOut').hidden = false;
    toast(`Đã tạo ${r.codes.length} mã (lô ${r.batch})`);
    loaders.invites();
  } catch (err) { fail(err); }
});
$('#copyCodes').addEventListener('click', async () => {
  const t = $('#inviteCodes');
  try { await navigator.clipboard.writeText(t.value); toast('Đã sao chép'); } catch { t.select(); document.execCommand('copy'); toast('Đã sao chép'); }
});

// ---- notify -----------------------------------------------------------------------------------------------------
$('#broadcastForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = new FormData(e.target).get('text');
  try { await api('POST', '/admin/api/broadcast', { text }); e.target.reset(); toast('Đã gửi thông báo'); } catch (err) { fail(err); }
});
$('#restartForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const minutes = Number(new FormData(e.target).get('minutes'));
  if (!confirm(`Báo cho mọi người chơi: máy chủ khởi động lại sau ${minutes} phút?`)) return;
  try { await api('POST', '/admin/api/restart', { seconds: minutes * 60 }); toast('Đã báo cho người chơi'); } catch (err) { fail(err); }
});
// ---- safety switch (Đợt 0 D0-13) ----------------------------------------------------------------------------------
async function loadSafetySwitch() {
  const box = $('#switchBox');
  try {
    const r = await api('GET', '/admin/api/safety');
    const on = r.chatFreeText;
    clear(box,
      h('p', {}, 'Gõ chữ tự do: ', h('b', {}, on ? 'BẬT' : 'TẮT'), r.overridden ? h('span', { class: 'muted small' }, ' (đang ghi đè)') : null),
      h('button', { class: on ? 'danger' : 'primary', onclick: async (ev) => {
        const ask = on
          ? 'TẮT gõ chữ tự do? Mọi người sẽ chỉ dùng câu soạn sẵn cho tới khi bật lại.'
          : 'BẬT gõ chữ tự do? Người đủ điều kiện sẽ gõ được chữ tự do.';
        if (!confirm(ask)) return;
        ev.target.disabled = true;
        try {
          await api('POST', '/admin/api/safety', { chatFreeText: !on });
          toast(on ? 'Đã TẮT gõ chữ tự do' : 'Đã BẬT gõ chữ tự do');
          loadSafetySwitch();
        } catch (e) { fail(e); ev.target.disabled = false; }
      } }, on ? 'Tắt gõ chữ tự do' : 'Bật gõ chữ tự do'),
      h('p', { class: 'muted small' }, 'Công tắc này ghi đè cấu hình CHAT_FREE_TEXT lúc máy chủ đang chạy và MẤT khi khởi động lại máy chủ (khi đó quay về giá trị trong tệp cấu hình). Tắt = mọi người chỉ dùng câu soạn sẵn.'),
      h('p', { class: 'muted small' }, 'Giá trị trong tệp cấu hình: ' + (r.configChatFreeText ? 'BẬT' : 'TẮT') + '.'),
    );
  } catch (e) { fail(e); }
}

// ---- xã hội Đợt 1 (D1-25) ----------------------------------------------------------------------------------------
// Bảng tổng: van tải kiểm duyệt (số cặp báo cáo đang mở có bằng chứng / ngưỡng), năm công tắc tính năng đổi được
// lúc chạy, cờ người lớn có ≥ 3 bạn dưới 16, và số lời mời trà đá bị ma trận tuổi chặn hôm nay. Không hiện nội dung
// tin nhắn hay toạ độ ở đây. Mọi chữ do máy chủ trả về đều vào bằng textContent (h()).
let socialBusy = false;
async function loadSocial() {
  const box = $('#socialBox');
  if (!box || socialBusy) return;
  socialBusy = true;
  try {
    const r = await api('GET', '/admin/api/social');
    const b = r.backlog || { open: 0, over: false, max: 0 };
    const switches = r.switches || {};
    const minorFlags = r.minorFlags || [];
    const teaMatrix = r.teaMatrix || [];
    clear(box,
      h('p', {}, 'Báo cáo đang chờ (cặp người báo cáo ↔ người bị báo cáo có bằng chứng): ',
        h('b', {}, `${b.open} / ${b.max}`), ' ',
        b.over ? h('span', { class: 'pill bad' }, 'van tải đang bật') : h('span', { class: 'pill ok' }, 'van tải bình thường')),
      h('p', { class: 'muted small' }, b.over
        ? 'Vượt ngưỡng: tài khoản CHƯA TỪNG đạt mức 2 phải chờ gấp đôi ngưỡng; tài khoản chưa từng có chữ tự do cũng chờ gấp đôi để mở chữ ở ghế đá. Người đã đạt giữ nguyên.'
        : 'Dưới ngưỡng: ngưỡng mức 2 và chữ tự do ở ghế đá áp bình thường.'),
      h('div', { class: 'switches' }, SWITCH_ORDER.map((name) => {
        const on = switches[name] === true;
        return h('div', { class: 'switch-row' },
          h('span', {}, h('b', {}, SWITCH_VI[name]), h('span', { class: 'muted small' }, ' · ' + SWITCH_ENV[name])),
          h('span', { class: 'pill ' + (on ? 'ok' : 'bad') }, on ? 'BẬT' : 'TẮT'),
          h('button', { class: on ? 'danger' : 'primary', onclick: async (ev) => {
            if (on && !confirm(`TẮT "${SWITCH_VI[name]}" (${SWITCH_ENV[name]})?\n\nMọi hành động của tính năng này bị từ chối ngay cho tới khi bật lại.`)) return;
            ev.target.disabled = true;
            try {
              await api('POST', '/admin/api/social/switch', { name, on: !on });
              toast(`${on ? 'Đã TẮT' : 'Đã BẬT'} ${SWITCH_VI[name]}`);
              loadSocial();
            } catch (e) { fail(e); ev.target.disabled = false; }
          } }, on ? 'Tắt' : 'Bật'));
      })),
      h('h3', {}, 'Người lớn có ≥ 3 bạn dưới 16'),
      minorFlags.length
        ? h('div', { class: 'scroll-x' }, h('table', {},
            h('tr', {}, h('th', {}, 'Người chơi'), h('th', { class: 'num' }, 'Bạn dưới 16')),
            minorFlags.map((x) => h('tr', {},
              h('td', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); openPlayer(x.accountId); } }, x.displayName || x.accountId)),
              h('td', { class: 'num' }, String(x.n))))))
        : h('p', { class: 'muted small' }, 'Không có ai.'),
      h('h3', {}, 'Lời mời trà đá bị ma trận tuổi chặn hôm nay'),
      teaMatrix.length
        ? h('div', { class: 'scroll-x' }, h('table', {},
            h('tr', {}, h('th', {}, 'Người mời'), h('th', { class: 'num' }, 'Số lời mời bị chặn')),
            teaMatrix.map((x) => h('tr', {},
              h('td', {}, h('a', { href: '#', onclick: (e) => { e.preventDefault(); openPlayer(x.accountId); } }, x.displayName || x.accountId)),
              h('td', { class: 'num' }, String(x.count))))))
        : h('p', { class: 'muted small' }, 'Chưa có lời mời nào bị chặn hôm nay.'),
      h('p', { class: 'muted small' }, 'Công tắc đổi được lúc máy chủ đang chạy; thao tác được ghi nhật ký quản trị. Tắt một tính năng không xoá dữ liệu (bạn bè, mã, link hẹn vẫn còn).'));
  } catch (e) { fail(e); }
  finally { socialBusy = false; }
}
// ---- kênh + thời gian vào game (Đợt 2 D2-14) ----------------------------------------------------------------------
// Kênh: máy chủ là trọng tài (dịch vụ channels của D2-7); trang chỉ đọc stats() và xin force(id, 'open'|'drain').
// "Cho vãn" KHÔNG đuổi ai — kênh tự hết người. Thời gian vào game: chỉ số liệu gộp; p50/p95 ước từ thùng log2.
const GPU_VI = { igpu: 'GPU tích hợp', dgpu: 'GPU rời', mobile: 'điện thoại', unknown: 'không rõ' };
async function forceChannel(ch, op, ev) {
  const ask = op === 'drain'
    ? `Cho Kênh ${ch.id} vãn?\n\nKênh không nhận người mới và gợi ý người trong kênh về Kênh 1 — nhưng KHÔNG BAO GIỜ tự chuyển ai.`
    : `Mở lại Kênh ${ch.id}?`;
  if (!confirm(ask)) return;
  ev.target.disabled = true;
  try {
    await api('POST', '/admin/api/channels/' + ch.id, { op });
    toast(op === 'drain' ? `Kênh ${ch.id} đang vãn` : `Đã mở Kênh ${ch.id}`);
    loadChannels();
  } catch (e) { fail(e); ev.target.disabled = false; }
}
async function loadChannels() {
  const box = $('#channelsBox');
  if (!box) return;
  try {
    const r = await api('GET', '/admin/api/channels');
    const rows = r.channels || [];
    clear(box, rows.length
      ? h('div', { class: 'scroll-x' }, h('table', {},
          h('tr', {}, h('th', {}, 'Kênh'), h('th', { class: 'num' }, 'Người'), h('th', {}, 'Trạng thái'), h('th', {}, 'Mở lúc'), h('th', {}, '')),
          rows.map((ch) => h('tr', {},
            h('td', {}, 'Kênh ' + ch.id),
            h('td', { class: 'num' }, String(ch.ccu)),
            h('td', {}, ch.draining ? h('span', { class: 'pill warn' }, 'đang vãn') : h('span', { class: 'pill ok' }, 'mở')),
            h('td', {}, dt(ch.openedAt)),
            h('td', {}, ch.id === 1
              ? h('span', { class: 'muted small' }, 'kênh chính')
              : h('span', { class: 'actions' },
                  ch.draining
                    ? h('button', { class: 'primary', onclick: (ev) => forceChannel(ch, 'open', ev) }, 'Mở lại')
                    : h('button', { onclick: (ev) => forceChannel(ch, 'drain', ev) }, 'Cho vãn')))))))
      : h('p', { class: 'muted' }, 'Chưa có kênh nào.'),
      h('p', { class: 'muted small' }, '“Cho vãn” = kênh không nhận người mới, người trong kênh được gợi ý về Kênh 1 — KHÔNG BAO GIỜ tự chuyển ai. Kênh 1 là kênh chính, không bao giờ vãn.'));
  } catch (e) { fail(e); }
}
async function loadBoot() {
  const box = $('#bootBox');
  if (!box) return;
  try {
    const days = Math.max(1, Math.min(180, Number($('#bootDays').value) || 14));
    const rows = await api('GET', '/admin/api/boot?days=' + days);
    clear(box, rows.length
      ? h('div', { class: 'scroll-x' }, h('table', {},
          h('tr', {}, h('th', {}, 'Mức'), h('th', {}, 'Lớp GPU'), h('th', {}, 'Lần đầu'), h('th', { class: 'num' }, 'Số lượt'), h('th', { class: 'num' }, 'p50 (ms)'), h('th', { class: 'num' }, 'p95 (ms)')),
          rows.map((x) => h('tr', {},
            h('td', {}, 'Mức ' + x.tier),
            h('td', {}, GPU_VI[x.gpuClass] || x.gpuClass),
            h('td', {}, x.firstVisit ? 'có' : 'không'),
            h('td', { class: 'num' }, String(x.n)),
            h('td', { class: 'num' }, String(x.p50Ms)),
            h('td', { class: 'num' }, String(x.p95Ms))))))
      : h('p', { class: 'muted' }, 'Chưa có số liệu.'),
      h('p', { class: 'muted small' }, 'Số liệu ẩn danh, chỉ gộp theo ngày + mức chất lượng + lớp GPU + lần đầu + loại link; p50/p95 ước từ thùng thời gian (không phải số đo chính xác).'));
  } catch (e) { fail(e); }
}
async function loadQuest3History() {
  const box = $('#quest3History'), detail = $('#quest3Steps');
  const dayInput = $('#quest3Day');
  dayInput.value ||= new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const days = Number($('#quest3Days').value);
  if (!dayInput.checkValidity() || !Number.isInteger(days) || days < 1 || days > 31) {
    clear(box, h('p', { class: 'msg' }, 'Chọn ngày hợp lệ và số ngày từ 1 đến 31.')); clear(detail); return;
  }
  const button = $('#quest3Refresh'); button.disabled = true;
  clear(box, h('p', { class: 'muted' }, 'Đang tải…')); clear(detail);
  try {
    const result = await api('GET', '/admin/api/quest3/metrics?day=' + encodeURIComponent(dayInput.value) + '&days=' + days);
    const history = result.history ?? [];
    function showSteps(row) {
      const tutorial = row.tutorial;
      clear(detail, h('h3', {}, 'Các bước cuối ngày ' + row.day),
        h('div', { class: 'scroll-x' }, h('table', {},
          h('tr', {}, ['Bước', 'Đang ở bước', 'Đã bỏ qua bước', 'Kẹt ≥24 giờ'].map(x => h('th', {}, x))),
          Array.from({ length: 14 }, (_, step) => {
            const state = tutorial.steps.filter(s => s.step === step && !s.finished);
            return h('tr', {}, h('td', {}, 'T' + step), h('td', {}, state.reduce((n, s) => n + s.players, 0)),
              h('td', {}, tutorial.skippedSteps.find(s => s.step === step)?.players ?? 0),
              h('td', {}, state.reduce((n, s) => n + s.stuck, 0)));
          }))),
        h('p', { class: 'muted small' }, 'Tài khoản cũ thiếu mốc bắt đầu: ' + tutorial.legacyUnknownEntry + '. Các số bước/bỏ qua/kẹt là trạng thái tại cuối ngày; hôm nay tính tới lúc tải.'));
    }
    if (!history.length) { clear(box, h('p', { class: 'muted' }, 'Chưa có số liệu.')); return; }
    clear(box, h('div', { class: 'scroll-x' }, h('table', {},
      h('tr', {}, ['Ngày', 'Bắt đầu', 'Hoàn thành', 'Đủ 20–30 phút', 'Kẹt ≥24 giờ'].map(x => h('th', {}, x))),
      history.map(row => h('tr', {}, h('td', {}, h('button', { onclick: () => showSteps(row) }, row.day)),
        h('td', {}, row.tutorial.enteredToday), h('td', {}, row.tutorial.completedToday),
        h('td', {}, row.tutorial.completedIn20To30Minutes),
        h('td', {}, row.tutorial.steps.reduce((n, s) => n + s.stuck, 0)))))));
    showSteps(history.at(-1));
  } catch (e) { clear(box, h('p', { class: 'msg' }, 'Không tải được số liệu nhập môn.')); fail(e); }
  finally { button.disabled = false; }
}
$('#quest3Refresh').addEventListener('click', loadQuest3History);
let alertsBefore = null, alertsNext = null, alertsLoadVersion = 0, alertsLoadedAt = 0;
async function loadAlertsOverview() {
  const version = ++alertsLoadVersion;
  try {
    const q = new URLSearchParams();
    if ($('#alertsSeverity')?.value) q.set('severity', $('#alertsSeverity').value);
    if ($('#alertsStatus')?.value) q.set('status', $('#alertsStatus').value);
    if ($('#alertsDay').value) {
      const day = $('#alertsDay').value;
      q.set('from', day + 'T00:00:00+07:00');
      const end = new Date(day + 'T00:00:00+07:00'); end.setUTCDate(end.getUTCDate() + 1);
      q.set('to', end.toISOString());
    }
    if (alertsBefore) q.set('before', alertsBefore);
    q.set('limit', '100');
    const r = await api('GET', '/admin/api/alerts?' + q);
    if (version !== alertsLoadVersion) return;
    alertsLoadedAt = Date.now(); alertsNext = r.nextBefore;
    $('#alertsNext').hidden = !alertsNext;
    const counts = $('#alertsCounts');
    clear(counts,
      h('span', { class: 'pill bad' }, `Đỏ chưa xem: ${r.counts?.critical || 0}`),
      h('span', { class: 'pill warn' }, `Vàng chưa xem: ${r.counts?.warning || 0}`),
      h('span', { class: 'pill' }, 'Nhật ký được lưu qua khởi động lại; không gửi ra ngoài.'));
    const rows = r.rows || r.recent || [];
    if (!rows.length) return clear($('#alertsOverview'), h('p', { class: 'muted small' }, 'Chưa có cảnh báo.'));
    const sev = { critical: 'Đỏ', warning: 'Vàng', info: 'Xanh' };
    clear($('#alertsOverview'), h('table', {},
      h('tr', {}, ['Lúc', 'Mức', 'Nội dung', 'Lặp', 'Trạng thái', 'Thao tác'].map(x => h('th', {}, x))),
      rows.map(a => h('tr', {},
        h('td', {}, 'Gần nhất: ', dt(a.lastAt || a.at), h('p', { class: 'small' }, 'Đầu: ', dt(a.firstAt || a.at))), h('td', {}, h('span', { class: 'pill ' + (a.severity === 'critical' ? 'bad' : a.severity === 'warning' ? 'warn' : 'ok') }, sev[a.severity] || a.severity)),
        h('td', {}, h('p', {}, a.text), h('p', { class: 'small' }, a.suggestion || ''),
          a.outageFrom ? h('p', {}, `Đã ngừng từ ${new Date(a.outageFrom).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })} tới ${a.outageTo ? new Date(a.outageTo).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : 'chưa phục hồi'}`) : null,
          a.note ? h('p', { class: 'small' }, 'Ghi chú: ', a.note) : null),
        h('td', { class: 'num' }, a.repeatCount || 1), h('td', {}, a.status === 'resolved' ? 'đã xử lý' : a.status === 'acknowledged' ? 'đã xem' : 'chưa xem',
          a.acknowledgedAt ? h('p', { class: 'small' }, 'Đã xem: ', a.acknowledgedBy, ' · ', dt(a.acknowledgedAt)) : null,
          a.resolvedAt ? h('p', { class: 'small' }, 'Đã xử lý: ', a.resolvedBy, ' · ', dt(a.resolvedAt)) : null),
        h('td', {}, a.id == null ? '' : [
          a.status === 'open' ? h('button', { onclick: () => updateAlert(a, 'acknowledged') }, 'Đã xem') : null,
          a.status !== 'resolved' ? h('button', { onclick: () => updateAlert(a, 'resolved') }, 'Đã xử lý') : null,
          a.status !== 'open' ? h('button', { onclick: () => updateAlert(a, 'open') }, 'Mở lại') : null,
        ])))));
  } catch (e) { if (version === alertsLoadVersion) clear($('#alertsOverview'), h('p', { role: 'alert' }, 'Không tải được nhật ký cảnh báo. Bấm Tải lại.')); fail(e); }
}
async function updateAlert(alert, status) {
  const note = prompt(status === 'resolved' ? 'Ghi chú xử lý (tuỳ chọn):' : 'Ghi chú (tuỳ chọn):', alert.note || '');
  if (note === null) return;
  try { await api('POST', '/admin/api/alerts/' + encodeURIComponent(alert.id), { status, note }); await loadAlertsOverview(); }
  catch (e) { fail(e); }
}
loaders.overview = () => { loadSocial(); loadChannels(); loadBoot(); loadQuest3History(); loadAlertsOverview(); };
$('#socialRefresh').addEventListener('click', () => loadSocial());
$('#channelsRefresh').addEventListener('click', () => loadChannels());
$('#bootRefresh').addEventListener('click', () => loadBoot());
const resetAlerts = () => { alertsBefore = null; loadAlertsOverview(); };
$('#alertsOverviewRefresh').addEventListener('click', resetAlerts);
$('#alertsSeverity').addEventListener('change', resetAlerts);
$('#alertsStatus').addEventListener('change', resetAlerts);
$('#alertsDay').addEventListener('change', resetAlerts);
$('#alertsNext').addEventListener('click', () => { alertsBefore = alertsNext; loadAlertsOverview(); });

loaders.notify = async () => { loadSafetySwitch(); };

// ---- filter -----------------------------------------------------------------------------------------------------
let filterData = null;
const LIST_VI = { profanity: 'Tục nặng (chặn)', mild: 'Chửi nhẹ (che)', sexual: 'Tình dục (chặn)', hate: 'Miệt thị / đe doạ (chặn + hàng chờ)', scam: 'Lừa đảo (chặn + hàng chờ)',
  probe: 'Dò thông tin riêng (hàng chờ)', selfharm: 'Tự hại (hàng chờ + hỗ trợ)', allow: 'Cụm vô hại (bỏ qua)', ambiguous: 'Từ vô hại trùng chữ tục', reserved: 'Tên cấm dùng' };
loaders.filter = async () => {
  try {
    filterData = await api('GET', '/admin/api/filter');
    $('#filterVersion').textContent = 'Phiên bản ' + filterData.version;
    const sel = $('#listName');
    const cur = sel.value || 'profanity';
    clear(sel, filterData.names.map((n) => h('option', { value: n }, LIST_VI[n] || n)));
    sel.value = cur;
    $('#listText').value = filterData.lists[sel.value] || '';
    clear($('#filterAudit'), h('div', { class: 'scroll-x' }, h('table', {}, filterData.audit.map((a) => h('tr', {}, h('td', {}, dt(a.at)), h('td', {}, a.action === 'load' ? 'khởi động' : 'nạp lại'),
      h('td', {}, a.actor), h('td', {}, a.ok ? '' : 'LỖI ' + (a.error || '')),
      h('td', { class: 'small' }, Object.entries(a.changes || {}).map(([k, c]) => `${k}: +${c.nAdded} −${c.nRemoved}`).join(' · ') || 'không đổi'))))));
  } catch (e) { fail(e); }
};
$('#listName').addEventListener('change', () => { if (filterData) $('#listText').value = filterData.lists[$('#listName').value] || ''; });
$('#listSave').addEventListener('click', async () => {
  const name = $('#listName').value;
  if (!confirm(`Lưu danh sách "${LIST_VI[name] || name}"? Bộ lọc áp dụng ngay.`)) return;
  try { const r = await api('PUT', '/admin/api/filter/' + name, { text: $('#listText').value }); $('#listMsg').textContent = 'Đã lưu · phiên bản ' + r.version; loaders.filter(); } catch (e) { fail(e); }
});
$('#filterReload').addEventListener('click', async () => {
  try { const r = await api('POST', '/admin/api/filter/reload'); $('#listMsg').textContent = 'Đã nạp lại · phiên bản ' + r.version; loaders.filter(); } catch (e) { fail(e); }
});
$('#filterTest').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const r = await api('POST', '/admin/api/filter/test', { text: $('#filterTestInput').value });
    const out = $('#filterTestOut');
    clear(out, h('b', {}, ACTION_VI[r.action] || r.action), r.action === 'mask' ? ` → "${r.text}"` : '', why(r.reasons) ? ` (${why(r.reasons)})` : '', r.support ? ' · gửi lời nhắn hỗ trợ' : '');
  } catch (err) { fail(err); }
});

// ---- netprobe / audit --------------------------------------------------------------------------------------------
loaders.net = async () => {
  try {
    const r = await api('GET', '/admin/api/netprobe');
    const box = $('#netBox');
    if (!r.available || !r.rows.length) return clear(box, h('p', { class: 'muted' }, 'Chưa có dữ liệu đo mạng. Nhờ người chơi mở trang netprobe.html trên điện thoại rồi chọn nhà mạng.'));
    clear(box, h('div', { class: 'scroll-x' }, h('table', {},
      h('tr', {}, h('th', {}, 'Nhà mạng'), h('th', {}, 'Kiểu mạng'), h('th', { class: 'num' }, 'Số lần đo'), h('th', { class: 'num' }, 'Trễ giữa (ms)'), h('th', { class: 'num' }, 'Trễ p95 (ms)'),
        h('th', { class: 'num' }, 'Dao động (ms)'), h('th', { class: 'num' }, 'Mất gói (%)'), h('th', {}, 'Lần cuối')),
      r.rows.map((x) => h('tr', {}, h('td', {}, x.carrier), h('td', {}, x.net), h('td', { class: 'num' }, x.n), h('td', { class: 'num' }, x.medianMs ?? '—'),
        h('td', { class: 'num' }, x.p95Ms ?? '—'), h('td', { class: 'num' }, x.jitterMs ?? '—'), h('td', { class: 'num' }, x.lossPct ?? '—'), h('td', {}, dt(x.lastAt)))))));
  } catch (e) { fail(e); }
};
$('#netRefresh').addEventListener('click', () => loaders.net());
const AUDIT_VI = { login: 'đăng nhập', login_failed: 'đăng nhập SAI', logout: 'đăng xuất', sanction: 'xử phạt', sanction_revoke: 'gỡ xử phạt', report_dismiss: 'bỏ qua báo cáo',
  invites_create: 'tạo mã mời', broadcast: 'gửi thông báo', restart_notice: 'báo khởi động lại', filter_reload: 'nạp lại bộ lọc', filter_save: 'sửa danh sách lọc', alert: 'cảnh báo',
  account_erase: 'xoá dữ liệu tài khoản', channel_force: 'mở / cho vãn kênh', nq_id_name: 'ẩn / cho hiện tên Ngô Quyền', nq_id_review: 'duyệt tên Ngô Quyền' };
loaders.audit = async () => {
  try {
    const r = await api('GET', '/admin/api/audit');
    clear($('#auditBox'), h('div', { class: 'scroll-x' }, h('table', {},
      h('tr', {}, h('th', {}, 'Lúc'), h('th', {}, 'Ai'), h('th', {}, 'Việc'), h('th', {}, 'Đối tượng'), h('th', {}, 'Chi tiết'), h('th', {}, 'Từ')),
      r.rows.map((a) => h('tr', {}, h('td', {}, dt(a.at)), h('td', {}, a.actor), h('td', {}, AUDIT_VI[a.action] || a.action), h('td', { class: 'small' }, a.target || ''),
        h('td', { class: 'small' }, a.detail ? JSON.stringify(a.detail) : ''), h('td', { class: 'small' }, a.ip || ''))))));
  } catch (e) { fail(e); }
};
$('#auditRefresh').addEventListener('click', () => loaders.audit());

// ---- boot -------------------------------------------------------------------------------------------------------
document.addEventListener('visibilitychange', () => { if (!document.hidden && liveTimer) tickLive(); });
(async () => {
  try {
    const s = await api('GET', '/admin/api/session');
    if (s.ok) { csrf = s.csrf; showApp(); } else showLogin();
  } catch { showLogin('Không kết nối được máy chủ.'); }
})();

async function loadOperations() {
  const box = $('#opsBox');
  try {
    const s = await api('GET', '/admin/api/operations');
    const open = h('input', {type:'checkbox'}); open.checked = s.registrationOpen;
    const message = h('input', {value:s.message, maxlength:300, placeholder:'Thông báo hiển thị cho mọi người', 'aria-label':'Thông báo công khai'});
    const start = h('input', {type:'datetime-local', 'aria-label':'Bắt đầu bảo trì'});
    const end = h('input', {type:'datetime-local', 'aria-label':'Kết thúc bảo trì'});
    const localDate = value => { const d = new Date(value); return new Date(d - d.getTimezoneOffset()*60000).toISOString().slice(0,16); };
    if(s.maintenanceStart) start.value = localDate(s.maintenanceStart);
    if(s.maintenanceEnd) end.value = localDate(s.maintenanceEnd);
    const note = h('p', {role:'status'});
    const save = h('button', {onclick:async () => { try {
      await api('POST','/admin/api/operations',{registrationOpen:open.checked,message:message.value,maintenanceStart:start.value ? new Date(start.value).toISOString() : null,maintenanceEnd:end.value ? new Date(end.value).toISOString() : null});
      note.textContent = 'Đã lưu và thông báo trong game.';
    } catch(e) { note.textContent = e.message; } }}, 'Lưu vận hành');
    clear(box, h('h2',{},'Vận hành Phố Cảng'), h('label',{},open,' Mở đăng ký'), message, h('label',{},'Bảo trì từ ',start), h('label',{},' đến ',end), save, note);
  } catch(e) { clear(box,h('p',{},e.message)); }
}

// D11 controls use the same tokens and fields as the in-game kit.
let platformDraftId = null;
loaders.platform = async () => {
  try {
    const [history,flags,drafts] = await Promise.all([api('GET','/admin/api/platform/config'),api('GET','/admin/api/platform/race-flags'),api('GET','/admin/api/platform/mail/drafts')]);
    $('#platformConfig').value = JSON.stringify(history[0]?.value || {prices:{},rates:{},flags:{},event:null},null,2);
    const list=$('#platformConfigHistory'); clear(list);
    for(const row of history) {
      const rollback=h('button',{class:'pc-btn',onclick:async()=>{try{await api('POST','/admin/api/platform/config/rollback',{revision:row.revision});toast('Đã quay lui cấu hình');loaders.platform();}catch(e){toast(e.message);}}},'Quay lui');
      list.append(h('div',{class:'pc-card'},`Bản ${row.revision} · ${new Date(row.created_at).toLocaleString('vi-VN')} · ${row.actor}`,rollback));
    }
    clear($('#platformRaceFlags'),...flags.map(x=>h('div',{class:'pc-card'},`${x.account_id} · ${x.race_id} · ${x.reason} · ${new Date(x.created_at).toLocaleString('vi-VN')}`,
      h('button',{class:'pc-btn',onclick:async()=>{try{await api('POST',`/admin/api/platform/race-flags/${x.id}/review`,{});loaders.platform();}catch(e){toast(e.message);}}},'Đã xem'))));
    clear($('#platformMailDrafts'),...drafts.map(x=>h('div',{class:'pc-card'},
      `${x.subject_vi} · ${JSON.stringify(x.audience)} · ${JSON.stringify(x.attachment)} · hết hạn ${new Date(x.expires_at).toLocaleString('vi-VN')}`,
      h('pre',{},`${x.subject_vi}\n${x.body_vi}\n\n${x.subject_en}\n${x.body_en}`),
      h('button',{class:'pc-btn primary',onclick:async()=>{try{const r=await api('POST',`/admin/api/platform/mail/${x.id}/approve`,{});toast(`Đã gửi ${r.recipients} thư`);loaders.platform();}catch(e){toast(e.message);}}},'Duyệt và gửi'),
      h('button',{class:'pc-btn',onclick:async()=>{try{await api('POST',`/admin/api/platform/mail/${x.id}/cancel`,{});toast('Đã hủy bản nháp');loaders.platform();}catch(e){toast(e.message);}}},'Hủy bản nháp'))));
  } catch(e) { toast(e.message); }
};
$('#platformConfigSave').addEventListener('click',async()=>{
  try {await api('POST','/admin/api/platform/config',JSON.parse($('#platformConfig').value));toast('Cấu hình đã đọc nóng');loaders.platform();} catch(e){toast(e.message);}
});
$('#platformMail').addEventListener('submit',async ev=>{
  ev.preventDefault(); const f=new FormData(ev.currentTarget),kind=f.get('kind'),value=String(f.get('value')).trim(),audience=f.get('audience');
  const body={subjectVi:f.get('subjectVi'),subjectEn:f.get('subjectEn'),bodyVi:f.get('bodyVi'),bodyEn:f.get('bodyEn'),
    audience:audience==='all'?{kind:'all'}:audience==='party'?{kind:'party',id:String(f.get('ids')).trim()}:{kind:'accounts',ids:String(f.get('ids')).split(',').map(x=>x.trim()).filter(Boolean)},
    attachments:[kind==='money'?{kind,amount:Number(value)}:{kind,itemId:value}],expiresAt:new Date(f.get('expiresAt')).toISOString()};
  try {const r=await api('POST','/admin/api/platform/mail/draft',body);platformDraftId=r.id;$('#platformMailDraft').textContent=`Bản nháp ${r.id}. Kiểm tra người nhận và quà, rồi duyệt gửi.`;$('#platformMailApprove').disabled=false;loaders.platform();}
  catch(e){toast(e.message);}
});
$('#platformMailApprove').addEventListener('click',async()=>{
  if(!platformDraftId)return;
  try {const r=await api('POST',`/admin/api/platform/mail/${platformDraftId}/approve`,{});$('#platformMailDraft').textContent=`Đã gửi tới ${r.recipients} người.`;$('#platformMailApprove').disabled=true;platformDraftId=null;}
  catch(e){toast(e.message);}
});
$('#platformContent').addEventListener('submit',async ev=>{
  ev.preventDefault();const f=new FormData(ev.currentTarget);
  try {await api('POST',`/admin/api/platform/content/${encodeURIComponent(f.get('kind'))}/${encodeURIComponent(f.get('id'))}`,{vi:f.get('vi'),en:f.get('en'),active:f.has('active')});toast('Đã lưu nội dung');}
  catch(e){toast(e.message);}
});
$('#platformPush').addEventListener('submit',async ev=>{
  ev.preventDefault();const f=new FormData(ev.currentTarget);
  try {const r=await api('POST','/admin/api/platform/push',{kind:f.get('kind'),title:f.get('title'),body:f.get('body')});toast(`Đã gửi ${r.sent} thông báo`);}
  catch(e){toast(e.message);}
});
