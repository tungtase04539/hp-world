// js/ui/chat.js — khung chat "nói trong 40 m" (MP-2 C1, SPEC §2 C1 Chat). Chỉ nạp khi có máy chủ (js/net/net.js).
//
// - Mở: phím T hoặc / (Enter đang là TƯƠNG TÁC), nút 💬 trên điện thoại; Esc đóng; Enter gửi. Đang gõ thì nhân vật
//   đứng yên (input.js typing() + releaseKeys() lúc mở).
// - Khung cuộn ≤ 50 dòng; khi đóng chỉ hiện vài dòng cuối rồi mờ dần. Tin hệ thống / thông báo / từ chối có màu riêng.
// - Chạm/nhấp TÊN người trong khung → menu Báo cáo (lý do) / Chặn. Báo cáo gửi msgRef của dòng đó (máy chủ tự lấy ngữ
//   cảnh — client không gửi nội dung). Chặn: ACTION BLOCK_PLAYER (máy chủ ngừng giao tin hai chiều) + ẩn ngay tại máy
//   (tin nhắn VÀ hình người đó — net.js ra.hide).
// - Bảng "Người chơi quanh đây" (nút 👥 trong ô chat / chạm biểu tượng kết nối): mọi người đang thấy (gần trước) → cùng
//   menu Báo cáo/Chặn — người KHÔNG chat (bám theo, tên xấu) cũng báo cáo/chặn được (fixer vòng 1 SAFE-3); mục "Đã chặn"
//   có nút Bỏ chặn. Danh sách chặn ở máy theo netId của PHIÊN → xoá khi vào phiên mới (resetBlocked, SAFE-2); danh sách
//   chặn theo TÀI KHOẢN ở máy chủ vẫn giữ.
// - Mọi chữ của người chơi chèn bằng textContent (không bao giờ innerHTML).
//
// D0-9 (Đợt 0) — bảng 44 câu soạn sẵn + chế độ chat do MÁY CHỦ quyết (EVENT CHAT_MODE):
// - Nút 💬 #chatPhraseBtn trong ô chat mở #chatPhrases: 7 nhóm (PHRASE_GROUPS), mỗi câu một nút cao ≥ 44 px.
//   Chạm = gửi ĐÚNG chữ `vi` qua cùng đường onSend như chữ gõ tay (giao thức không đổi).
// - Chế độ PRESET (mặc định tới khi nhận event — "đóng khi chưa biết"): ẩn ô nhập + nút Gửi, hiện dòng giải thích
//   #chatModeNote; mở chat là mở thẳng bảng câu. Chế độ FREE: ô nhập như cũ, nút 💬 vẫn còn.
// - Client KHÔNG BAO GIỜ tự đoán chế độ từ tuổi/giờ chơi — chỉ hiển thị thứ máy chủ gửi.
// - Nhận tin là câu soạn sẵn mà giao diện đang tiếng Anh → hiện bản `en` (giữ chữ gốc trong dataset để đổi ngôn ngữ
//   tại chỗ). Báo cáo vẫn dùng msgRef của dòng — không đổi.
import { QUICK_PHRASES, presetId, phraseText } from '../shared/quickchat.js';
import { AGE_BANDS } from '../shared/safety.js';
import { lang } from '../i18n.js';

const MAX_LINES = 50;

// D0-8 fix (C-8): các nhóm tuổi NHỎ HƠN nhóm hiện tại (giữ đúng thứ tự nhỏ → lớn), gồm cả 'u12'. Nhóm hiện tại
// null/không rõ → không có lựa chọn nào (máy chủ cũng không cho "hạ" từ trạng thái chưa khai — phải khai trước).
// Hàm THUẦN để test bằng node: đây là bộ lọc của hộp "Đổi nhóm tuổi".
export function lowerAgeBands(current) {
  const i = AGE_BANDS.indexOf(current);
  return i > 0 ? AGE_BANDS.slice(0, i) : [];
}

// 7 nhóm câu soạn sẵn: [id đầu, id cuối] — đúng thứ tự bảng trong DOT0_SPEC §D0-9 (Chào hỏi … Cử chỉ).
export const PHRASE_GROUPS = Object.freeze([
  Object.freeze([1, 8]), Object.freeze([9, 16]), Object.freeze([17, 20]), Object.freeze([21, 30]),
  Object.freeze([31, 34]), Object.freeze([35, 38]), Object.freeze([39, 44]),
]);

// Chữ hiển thị của một dòng chat. Giao diện tiếng Anh + tin là câu soạn sẵn → bản `en`; còn lại giữ nguyên.
// (presetId tự chuẩn hoá NFC + khoảng trắng, nên câu dán từ nơi khác vẫn nhận ra.)
export function displayText(text, lng = 'vi') {
  if (lng !== 'en') return text;
  const id = presetId(text);
  return id > 0 ? phraseText(id, 'en') : text;
}

// Khoá i18n của dòng giải thích chế độ: chỉ PRESET mới có, và chỉ với lý do 1–6 (0/không rõ = không có lời).
export function modeNoteKey(mode, reason) {
  if (!(mode === 'preset' || mode === 0)) return '';
  const r = Number(reason);
  if (!Number.isInteger(r) || r < 1 || r > 6) return '';
  return 'chatMode_' + r;
}

export function createChat({ ui, t, tf, releaseKeys, onSend, onReport, onBlock, nameOf, isTouch, listPlayers, onDeleteRequest, onChangeAge, ageBandOf }) {
  const hud = document.getElementById('hud') || document.body;
  const box = document.createElement('div');
  box.id = 'chatBox';
  // Bảng câu + dòng giải thích chế độ nằm TRONG #chatBox (trên ô nhập) → thừa hưởng đúng chỗ đặt "trên joystick"
  // của các media query sẵn có, không bao giờ đè #joystick.
  box.innerHTML = '<div id="chatLog" role="log" aria-live="polite"></div>'
    + '<div id="chatPhrases" class="hidden"><div id="chatPhrasesTitle"></div><div id="chatPhrasesBody"></div></div>'
    + '<div id="chatModeNote" class="hidden"></div>'
    + '<form id="chatForm" class="hidden" autocomplete="off"><button id="chatPeopleBtn" type="button">👥</button>'
    + '<button id="chatPhraseBtn" type="button">💬</button>'
    + '<input id="chatInput" maxlength="140" enterkeyhint="send" spellcheck="false">'
    + '<button id="chatSendBtn" type="submit"></button></form><div id="chatHint"></div>';
  hud.appendChild(box);
  const log = box.querySelector('#chatLog');
  const form = box.querySelector('#chatForm');
  const inp = box.querySelector('#chatInput');
  const sendBtn = box.querySelector('#chatSendBtn');
  const hint = box.querySelector('#chatHint');
  const peopleBtn = box.querySelector('#chatPeopleBtn');
  const phraseBtn = box.querySelector('#chatPhraseBtn');
  const phrasesEl = box.querySelector('#chatPhrases');
  const phrasesTitle = box.querySelector('#chatPhrasesTitle');
  const phrasesBody = box.querySelector('#chatPhrasesBody');
  const modeNote = box.querySelector('#chatModeNote');

  // menu người chơi (Báo cáo / Chặn)
  const menu = document.createElement('div');
  menu.id = 'chatMenu';
  menu.className = 'hidden';
  menu.innerHTML = '<div id="chatMenuName"></div><div id="chatMenuMain"></div><div id="chatMenuReasons" class="hidden"></div>';
  document.body.appendChild(menu);
  const menuName = menu.querySelector('#chatMenuName');
  const menuMain = menu.querySelector('#chatMenuMain');
  const menuReasons = menu.querySelector('#chatMenuReasons');
  let menuFor = null;     // {netId, name, msgRef}

  // đường dây hỗ trợ (SUPPORT_LINE)
  const sup = document.createElement('div');
  sup.id = 'supportLine';
  sup.className = 'hidden';
  sup.innerHTML = '<button class="closeX" type="button">✕</button><p></p>';
  document.body.appendChild(sup);
  sup.querySelector('.closeX').addEventListener('click', () => sup.classList.add('hidden'));

  // bảng người chơi quanh đây (+ đã chặn)
  const pp = document.createElement('div');
  pp.id = 'playersPanel';
  pp.className = 'hidden';
  pp.setAttribute('role', 'dialog');
  pp.innerHTML = '<button class="closeX" type="button">✕</button><h3></h3><div id="ppList"></div><h4></h4><div id="ppBlocked"></div>'
    + '<button id="ppAge" type="button" class="ppAge hidden"></button>'
    + '<button id="ppDelete" type="button" class="ppDel hidden"></button>';
  document.body.appendChild(pp);
  pp.querySelector('.closeX').addEventListener('click', () => hidePlayers());
  // D0-8 fix (C-8): "Đổi nhóm tuổi" — chỉ hiện khi net.js truyền hàm xử lý VÀ tài khoản đã khai nhóm lớn hơn 'u12'
  // (ageBandOf đọc nhóm hiện tại mỗi lần mở bảng). Bấm → đóng bảng rồi mở hộp #mpAge (chỉ các nhóm nhỏ hơn).
  const ppAge = pp.querySelector('#ppAge');
  function refreshAgeBtn() {
    if (!ppAge) return;
    let show = false;
    try { show = typeof onChangeAge === 'function' && typeof ageBandOf === 'function' && AGE_BANDS.indexOf(ageBandOf()) > 0; }
    catch (e) { show = false; }
    ppAge.classList.toggle('hidden', !show);
  }
  if (ppAge && typeof onChangeAge === 'function') {
    ppAge.addEventListener('click', (e) => {
      try { e.stopPropagation(); } catch (err) { }
      hidePlayers();
      try { onChangeAge(); } catch (err) { }
    });
  }
  // D0-15C: chân bảng 👥 — "Yêu cầu xoá tài khoản" (chỉ khi net.js truyền hàm xử lý). Đóng bảng rồi mới mở hộp xác nhận.
  const ppDel = pp.querySelector('#ppDelete');
  if (ppDel && typeof onDeleteRequest === 'function') {
    ppDel.classList.remove('hidden');
    ppDel.addEventListener('click', (e) => {
      try { e.stopPropagation(); } catch (err) { }
      hidePlayers();
      try { onDeleteRequest(); } catch (err) { }
    });
  }

  const blocked = new Set();
  const blockedNames = new Map();   // netId → tên lúc chặn (cho mục "Đã chặn")
  let open = false;

  // ---- D0-9: bảng câu soạn sẵn + chế độ (máy chủ quyết) ---------------------------------------------------------
  // Mặc định PRESET tới khi nhận EVENT CHAT_MODE — "đóng khi chưa biết" (giống mặc định của máy chủ D0-5).
  let chatMode = 'preset', modeReason = 0, modeWaitMin = 0;
  const phraseBtns = [];     // [{ el, id }] — dựng MỘT lần, chỉ cập nhật chữ khi đổi ngôn ngữ
  const groupHeads = [];     // [{ el, n }]
  // Dựng 7 nhóm theo PHRASE_GROUPS. Nhãn để label() điền (gọi ngay bên dưới + mỗi lần relabel).
  (function buildPhrases() {
    const byId = new Map(QUICK_PHRASES.map((p) => [p.id, p]));
    for (let gi = 0; gi < PHRASE_GROUPS.length; gi++) {
      const [a, b] = PHRASE_GROUPS[gi];
      const sec = document.createElement('div');
      sec.className = 'chatPhraseGroup';
      const h = document.createElement('h4');
      groupHeads.push({ el: h, n: gi + 1 });
      sec.appendChild(h);
      const grid = document.createElement('div');
      grid.className = 'chatPhraseGrid';
      for (let id = a; id <= b; id++) {
        if (!byId.has(id)) continue;               // danh sách luôn đủ 1..44; thiếu thì bỏ qua chứ không vỡ
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chatPhraseBtn';
        btn.dataset.phrase = String(id);
        btn.addEventListener('click', () => sendPhrase(id));
        phraseBtns.push({ el: btn, id });
        grid.appendChild(btn);
      }
      sec.appendChild(grid);
      phrasesBody.appendChild(sec);
    }
  })();

  function modeNoteText() {
    const key = modeNoteKey(chatMode, modeReason);
    if (!key) return '';
    return modeReason === 3 ? tf(key, { M: modeWaitMin }) : t(key);
  }
  // Áp chế độ lên giao diện: PRESET ẩn ô nhập + nút Gửi (giữ 👥 và 💬); FREE hiện lại, ẩn lời giải thích.
  function applyMode() {
    const preset = chatMode !== 'free';
    inp.classList.toggle('hidden', preset);
    sendBtn.classList.toggle('hidden', preset);
    const note = preset ? modeNoteText() : '';
    modeNote.textContent = note;
    modeNote.classList.toggle('hidden', !note);
    if (preset) { if (open) showPhrases(); }
    else hidePhrases();
  }
  // Chế độ do MÁY CHỦ gửi (net.js: EVENT CHAT_MODE). Nhận cả số 0/1 của giao thức lẫn 'preset'/'free'.
  function setMode(m, reason, waitMin) {
    chatMode = (m === 'free' || m === 1) ? 'free' : 'preset';
    modeReason = Math.max(0, Number(reason) | 0);
    modeWaitMin = Math.max(0, Number(waitMin) | 0);
    applyMode();
    return chatMode;
  }
  // CHAT_REJECTED[PRESET_ONLY] khi client tưởng đang FREE (trạng thái cũ): hiện lại PRESET, GIỮ lời giải thích cuối.
  // Event CHAT_MODE kế tiếp của máy chủ vẫn là nơi chốt lại.
  function forcePreset() {
    chatMode = 'preset';
    applyMode();
    if (open) showPhrases();
    return chatMode;
  }
  function showPhrases() {
    if (!open) return false;
    phrasesEl.classList.remove('hidden');
    phraseBtn.classList.add('on');
    try { phraseBtn.setAttribute('aria-expanded', 'true'); } catch (e) { }
    return true;
  }
  function hidePhrases() {
    phrasesEl.classList.add('hidden');
    phraseBtn.classList.remove('on');
    try { phraseBtn.setAttribute('aria-expanded', 'false'); } catch (e) { }
  }
  function togglePhrases() { if (phrasesEl.classList.contains('hidden')) showPhrases(); else hidePhrases(); }
  // Một câu soạn sẵn đi qua ĐÚNG đường onSend của chữ gõ tay (kểm tra kết nối / báo ngoại tuyến dùng chung).
  // Máy tính: gửi xong đóng ô chat như chữ gõ; điện thoại: giữ mở để nói tiếp.
  function sendPhrase(id) {
    const vi = phraseText(id, 'vi');
    if (!vi) return false;
    let ok = false;
    try { ok = onSend(vi); } catch (e) { ok = false; }
    if (ok && !isTouch()) closeChat();
    return !!ok;
  }

  function label() {
    inp.placeholder = isTouch() ? t('chatPhTouch') : t('chatPh');
    sendBtn.textContent = t('chatSend');
    hint.textContent = isTouch() ? '' : t('chatHint');
    peopleBtn.title = t('ppTitle'); peopleBtn.setAttribute('aria-label', t('ppTitle'));
    pp.querySelector('h3').textContent = t('ppTitle');
    pp.querySelector('h4').textContent = t('ppBlocked');
    if (ppAge) ppAge.textContent = t('ageChangeBtn');
    if (ppDel) ppDel.textContent = t('delBtn');
    // D0-9: bảng câu — dựng một lần, đổi ngôn ngữ chỉ thay chữ
    phrasesTitle.textContent = t('chatPresetTitle');
    phraseBtn.title = t('chatPresetTitle');
    try { phraseBtn.setAttribute('aria-label', t('chatPresetTitle')); } catch (e) { }
    for (const g of groupHeads) g.el.textContent = t('chatGroup_' + g.n);
    for (const pb of phraseBtns) pb.el.textContent = phraseText(pb.id, lang);
    applyMode();          // dòng giải thích chế độ theo ngôn ngữ mới (chatMode_3 có {M})
    relabelLines();       // câu soạn sẵn đã hiện: đổi vi ⇄ en tại chỗ
  }
  label();

  function trim() { while (log.childElementCount > MAX_LINES) log.removeChild(log.firstElementChild); }
  function scroll() { log.scrollTop = log.scrollHeight; }

  // kind: say | self | system | admin | error | support
  function addLine({ from = -1, name = '', text = '', msgRef = 0, kind = 'say' }) {
    if (kind === 'say' && blocked.has(from)) return;
    const row = document.createElement('div');
    row.className = 'chatLine ' + kind;
    if (kind === 'say' || kind === 'self') {
      const nm = document.createElement(kind === 'say' ? 'button' : 'span');
      nm.className = 'chatName';
      nm.textContent = (kind === 'self' ? t('chatYou') : (name || ('#' + from))) + ':';
      if (kind === 'say') {
        nm.type = 'button';
        nm.title = t('chatNameTip');
        nm.addEventListener('click', (e) => { e.stopPropagation(); showMenu({ netId: from, name: name || ('#' + from), msgRef }, nm); });
      }
      row.appendChild(nm);
      row.appendChild(document.createTextNode(' '));
    } else if (kind === 'admin') {
      const b = document.createElement('b'); b.textContent = t('chatAdmin') + ': '; row.appendChild(b);
    }
    const sp = document.createElement('span');
    sp.className = 'chatText';
    // D0-9: câu soạn sẵn hiện bản `en` khi giao diện tiếng Anh; giữ chữ GỐC trong dataset.text để relabelLines()
    // đổi tại chỗ khi người chơi đổi ngôn ngữ (báo cáo vẫn dùng msgRef — không đụng).
    const pid = presetId(text);
    if (pid > 0) row.dataset.text = String(text);
    sp.textContent = pid > 0 ? displayText(text, lang) : text;
    row.appendChild(sp);
    if (from >= 0) row.dataset.from = String(from);
    log.appendChild(row);
    trim(); scroll();
  }

  // Đổi ngôn ngữ: các dòng là câu soạn sẵn hiện lại theo `lang` từ chữ gốc đã giữ.
  function relabelLines() {
    try {
      for (const row of log.querySelectorAll('.chatLine')) {
        const orig = row.dataset ? row.dataset.text : null;
        if (typeof orig !== 'string') continue;
        const sp = row.querySelector ? row.querySelector('.chatText') : null;
        if (sp) sp.textContent = displayText(orig, lang);
      }
    } catch (e) { }
  }

  function showMenu(who, anchor) {
    menuFor = who;
    menuName.textContent = who.name;
    menuMain.innerHTML = '';
    const mk = (txt, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (cls) b.className = cls; b.addEventListener('click', fn); menuMain.appendChild(b); return b; };
    mk(t('chatReport'), () => showReasons(), 'warn');
    const isB = blocked.has(who.netId);
    mk(isB ? t('chatUnblock') : t('chatBlock'), () => { setBlocked(who.netId, !isB, who.name); hideMenu(); }, 'danger');
    mk(t('chatCancel'), () => hideMenu());
    menuMain.classList.remove('hidden');
    menuReasons.classList.add('hidden');
    menu.classList.remove('hidden');
    menuAnchor = anchor;
    placeMenu();
  }
  // đặt menu CẠNH dòng được chọn (bên phải nếu đủ chỗ; không thì dưới, rồi trên) — không che chính tin đang báo cáo
  let menuAnchor = null;
  function placeMenu() {
    try {
      const r = menuAnchor.getBoundingClientRect();
      const W = window.innerWidth, H = window.innerHeight;
      const mw = menu.offsetWidth || 240, mh = menu.offsetHeight || 200;
      let x, y;
      if (r.right + 8 + mw <= W - 8) { x = r.right + 8; y = r.top - 8; }
      else {
        x = Math.max(8, Math.min(W - mw - 8, r.left));
        y = r.bottom + 6 + mh <= H - 8 ? r.bottom + 6 : r.top - mh - 6;
      }
      menu.style.left = Math.round(x) + 'px';
      menu.style.top = Math.round(Math.max(8, Math.min(H - mh - 8, y))) + 'px';
    } catch (e) { }
  }
  function showReasons() {
    if (!menuFor) return;
    menuReasons.innerHTML = '';
    const h = document.createElement('div'); h.className = 'chatMenuQ'; h.textContent = tf('chatReportWhy', { NAME: menuFor.name });
    menuReasons.appendChild(h);
    for (let r = 1; r <= 6; r++) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = t('chatReason_' + r);
      b.addEventListener('click', () => { const w = menuFor; hideMenu(); if (w) onReport(w.netId, r, w.msgRef >>> 0, w.name); });
      menuReasons.appendChild(b);
    }
    const c = document.createElement('button'); c.type = 'button'; c.textContent = t('chatCancel'); c.addEventListener('click', hideMenu);
    menuReasons.appendChild(c);
    menuMain.classList.add('hidden');
    menuReasons.classList.remove('hidden');
    placeMenu();
  }
  function hideMenu() { menu.classList.add('hidden'); menuFor = null; }
  function setBlocked(netId, on, name) {
    if (onBlock(netId, on, name) === false) return;   // không có kết nối: net.js đã báo, không chặn "giả" tại máy
    if (on) { blocked.add(netId); blockedNames.set(netId, name || nameOf(netId)); } else { blocked.delete(netId); blockedNames.delete(netId); }
    if (on) for (const row of [...log.querySelectorAll('.chatLine.say')]) if (row.dataset.from === String(netId)) row.remove();
    if (!pp.classList.contains('hidden')) renderPlayers();
  }
  function resetBlocked() { blocked.clear(); blockedNames.clear(); }

  function renderPlayers() {
    const listEl = pp.querySelector('#ppList'), blEl = pp.querySelector('#ppBlocked');
    listEl.innerHTML = ''; blEl.innerHTML = '';
    let rows = [];
    try { rows = (listPlayers && listPlayers()) || []; } catch (e) { rows = []; }
    rows = rows.filter((r) => !blocked.has(r.netId));
    if (!rows.length) { const e = document.createElement('div'); e.className = 'ppEmpty'; e.textContent = t('ppNone'); listEl.appendChild(e); }
    for (const r of rows.slice(0, 60)) {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ppRow';
      const nm = document.createElement('span'); nm.className = 'ppName'; nm.textContent = r.name || ('#' + r.netId);
      const d = document.createElement('span'); d.className = 'ppDist'; d.textContent = Number.isFinite(r.dist) ? Math.round(r.dist) + ' m' : '';
      const more = document.createElement('span'); more.className = 'ppMore'; more.textContent = '⋯';
      b.append(nm, d, more);
      b.addEventListener('click', (e) => { e.stopPropagation(); showMenu({ netId: r.netId, name: r.name || ('#' + r.netId), msgRef: 0 }, b); });
      listEl.appendChild(b);
    }
    pp.querySelector('h4').classList.toggle('hidden', !blocked.size);
    refreshAgeBtn();
    for (const id of blocked) {
      const row = document.createElement('div'); row.className = 'ppRow ppBl';
      const nm = document.createElement('span'); nm.className = 'ppName'; nm.textContent = blockedNames.get(id) || ('#' + id);
      const ub = document.createElement('button'); ub.type = 'button'; ub.textContent = t('chatUnblock');
      ub.addEventListener('click', (e) => { e.stopPropagation(); setBlocked(id, false, blockedNames.get(id)); });
      row.append(nm, ub);
      blEl.appendChild(row);
    }
  }
  function showPlayers() { hideMenu(); renderPlayers(); pp.classList.remove('hidden'); releaseKeys(); }
  function hidePlayers() { pp.classList.add('hidden'); hideMenu(); }
  peopleBtn.addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.blur(); if (pp.classList.contains('hidden')) showPlayers(); else hidePlayers(); });

  ui.registerModal({ isOpen: () => !pp.classList.contains('hidden'), close: hidePlayers, blocking: true });
  ui.registerModal({ isOpen: () => !menu.classList.contains('hidden'), close: hideMenu, blocking: true });
  ui.registerModal({ isOpen: () => !sup.classList.contains('hidden'), close: () => sup.classList.add('hidden'), blocking: false });
  ui.registerModal({ isOpen: () => open, close: () => closeChat(), blocking: false });
  // Bảng câu đăng ký SAU ô chat → Esc đóng bảng câu trước (ô chat còn mở, như mọi bảng lồng nhau).
  ui.registerModal({ isOpen: () => open && !phrasesEl.classList.contains('hidden'), close: () => hidePhrases(), blocking: false });

  function openChat() {
    if (open) {
      // đang mở: PRESET → bảng câu; FREE → focus ô nhập như cũ. PRESET KHÔNG bao giờ focus ô chữ.
      if (chatMode === 'preset') showPhrases();
      else setTimeout(() => { try { inp.focus(); } catch (e) { } }, 0);
      return true;
    }
    open = true;
    releaseKeys();
    box.classList.add('open');
    form.classList.remove('hidden');
    if (chatMode === 'preset') showPhrases(); else hidePhrases();
    scroll();
    if (chatMode !== 'preset') setTimeout(() => { try { inp.focus(); } catch (e) { } }, 0);
    return true;
  }
  function closeChat() {
    if (!open) return;
    open = false;
    box.classList.remove('open');
    form.classList.add('hidden');
    hidePhrases();
    try { inp.blur(); } catch (e) { }
    hideMenu();
  }
  phraseBtn.addEventListener('click', (e) => { try { e.stopPropagation(); } catch (err) { } try { e.currentTarget.blur(); } catch (err) { } togglePhrases(); });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = inp.value.trim();
    if (txt) { if (onSend(txt)) inp.value = ''; }
    // máy tính: gửi xong đóng ô (như mọi game: T để nói tiếp). Điện thoại: GIỮ mở (bàn phím không phải bật lại cho mỗi
    // câu) — đóng bằng nút 💬
    if (!isTouch()) closeChat();
  });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeChat(); }
  });
  document.addEventListener('pointerdown', (e) => { if (!menu.classList.contains('hidden') && !menu.contains(e.target)) hideMenu(); });
  window.addEventListener('resize', () => { if (!menu.classList.contains('hidden') && menuAnchor) placeMenu(); });

  return {
    open: openChat, close: closeChat, toggle() { if (open) closeChat(); else openChat(); },
    get isOpen() { return open; },
    get menuOpen() { return !menu.classList.contains('hidden'); },
    add: addLine,
    system(text, kind = 'system') { addLine({ text, kind }); },
    support(text) { sup.querySelector('p').textContent = text; sup.classList.remove('hidden'); addLine({ text, kind: 'support' }); },
    isBlocked: (id) => blocked.has(id),
    setBlocked, resetBlocked,
    blockedList: () => [...blocked],
    showPlayers, hidePlayers,
    get playersOpen() { return !pp.classList.contains('hidden'); },
    relabel: label,
    showMenuFor(netId, name, msgRef) { showMenu({ netId, name, msgRef }, box); },
    show(on) { box.classList.toggle('hidden', !on); if (!on) closeChat(); },
    lines() { return [...log.querySelectorAll('.chatLine')].map((r) => ({ kind: r.className.replace('chatLine ', ''), text: r.textContent })); },
    // D0-9: chế độ chat (net.js chỉ HIỂN THỊ thứ máy chủ gửi) + bảng câu soạn sẵn
    setMode, forcePreset,
    get mode() { return chatMode; },
    get modeReason() { return modeReason; },
    get modeWaitMin() { return modeWaitMin; },
    modeState: () => ({
      mode: chatMode, reason: modeReason, waitMin: modeWaitMin,
      inputVisible: !inp.classList.contains('hidden'),
      phrasesOpen: !phrasesEl.classList.contains('hidden'),
    }),
    showPhrases, hidePhrases, togglePhrases,
    isPhrasesOpen: () => !phrasesEl.classList.contains('hidden'),
    sendPhrase,
    get phraseCount() { return phraseBtns.length; },
  };
}
