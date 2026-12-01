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
// - D1-15: ô nhập THẬT không maxlength (giới hạn 140 điểm mã bằng js/ui/ime.js: NFC, chờ compositionend, nút Gửi
//   48 px, đẩy khung lên theo visualViewport); kênh Quanh đây / Ghế đá / Riêng + dòng DM (tím) / ghế đá (xanh lá).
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
import { CHAT_MAX, submitAllowed, cleanOut, clampBytes, liftPx } from './ime.js';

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

export function createChat({ ui, t, tf, releaseKeys, onSend, onReport, onBlock, nameOf, isTouch, listPlayers, onDeleteRequest, onChangeAge, ageBandOf, net, social, friendNameOf }) {
  const hud = document.getElementById('hud') || document.body;
  const box = document.createElement('div');
  box.id = 'chatBox';
  // Bảng câu + dòng giải thích chế độ nằm TRONG #chatBox (trên ô nhập) → thừa hưởng đúng chỗ đặt "trên joystick"
  // của các media query sẵn có, không bao giờ đè #joystick.
  // D1-15: #chatInput KHÔNG có maxlength (maxlength đếm UTF-16 trước NFC → cắt/nhân đôi chữ khi đang soạn trên
  // Chrome Android); giới hạn 140 điểm mã bằng js/ui/ime.js cleanOut.
  box.innerHTML = '<div id="chatLog" role="log" aria-live="polite"></div>'
    + '<div id="chatPhrases" class="hidden"><div id="chatPhrasesTitle"></div><div id="chatPhrasesBody"></div></div>'
    + '<div id="chatModeNote" class="hidden"></div>'
    + '<div id="chatChannels" class="hidden"></div>'
    + '<form id="chatForm" class="hidden" autocomplete="off"><button id="chatPeopleBtn" type="button">👥</button>'
    + '<button id="chatPhraseBtn" type="button">💬</button>'
    + '<input id="chatInput" enterkeyhint="send" spellcheck="false">'
    + '<button id="chatSendBtn" type="submit"></button></form><div id="chatHint"></div>';
  hud.appendChild(box);
  const log = box.querySelector('#chatLog');
  const form = box.querySelector('#chatForm');
  const inp = box.querySelector('#chatInput');
  const sendBtn = box.querySelector('#chatSendBtn');
  const hint = box.querySelector('#chatHint');
  const peopleBtn = box.querySelector('#chatPeopleBtn');
  peopleBtn.dataset.coach='social.players';
  const phraseBtn = box.querySelector('#chatPhraseBtn');
  const phrasesEl = box.querySelector('#chatPhrases');
  const phrasesTitle = box.querySelector('#chatPhrasesTitle');
  const phrasesBody = box.querySelector('#chatPhrasesBody');
  const modeNote = box.querySelector('#chatModeNote');
  const chanBar = box.querySelector('#chatChannels');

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

  // ---- D1-15: kênh gửi (Quanh đây / Ghế đá / Riêng) + đường gửi mới cho WP sau ----
  // setChannels([{id,label}]) thay danh sách; kênh ĐẦU TIÊN của danh sách được chọn (D1-21 truyền ghế đá trước khi
  // muốn mặc định kênh ghế; D1-19 truyền đúng một kênh 'dm'). Kênh SAY vẫn đi đường onSend cũ của net.js.
  let channels = [{ id: 'say', label: '' }];
  let curChan = 'say';
  const sendSubs = new Set();        // fn(channel, text) cho kênh ≠ SAY (D1-19/D1-21)
  const extraMenu = [];              // mục thêm vào menu Báo cáo/Chặn (D1-19 "Mời trà đá 🍵")

  function normChannel(id) {
    if (typeof id === 'number') return id === 0 ? 'say' : id === 4 ? 'bench' : (id === 3 || id === 5) ? 'dm' : '';
    const s = String(id == null ? '' : id).toLowerCase();
    if (s === 'dm_self') return 'dm';
    return s === 'say' || s === 'bench' || s === 'dm' ? s : '';
  }
  function chanLabel(c) {
    try {
      const v = typeof c.label === 'function' ? c.label() : c.label;
      return String(v == null ? '' : v) || t('chanSay');
    } catch (e) { return t('chanSay'); }
  }
  function renderChannels() {
    if (!chanBar) return;
    chanBar.innerHTML = '';
    const show = open && (channels.length > 1 || curChan !== 'say');
    chanBar.classList.toggle('hidden', !show);
    for (const c of channels) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chatChanBtn' + (c.id === curChan ? ' on' : '');
      b.dataset.chan = c.id;
      b.textContent = chanLabel(c);
      b.addEventListener('click', (e) => { try { e.stopPropagation(); } catch (err) { } try { b.blur(); } catch (err) { } setChannel(c.id); });
      chanBar.appendChild(b);
    }
  }
  function setChannels(list) {
    const arr = Array.isArray(list) ? list : [];
    const out = [];
    for (const e of arr) {
      if (e == null) continue;
      const id = normChannel(e && typeof e === 'object' ? e.id : e);
      if (!id || out.some((x) => x.id === id)) continue;
      out.push({ id, label: e && typeof e === 'object' ? e.label : '' });
    }
    channels = out.length ? out : [{ id: 'say', label: '' }];
    curChan = channels[0].id;
    renderChannels();
    return channels.map((c) => ({ id: c.id, label: c.label }));
  }
  function setChannel(id) {
    const c = normChannel(id);
    if (!c || !channels.some((x) => x.id === c)) return false;
    curChan = c;
    renderChannels();
    return true;
  }
  function onSendSub(fn) {
    if (typeof fn !== 'function') return () => { };
    sendSubs.add(fn);
    return () => { sendSubs.delete(fn); };
  }
  // Gửi một dòng: SAY → đường cũ (deps.onSend); kênh khác → các listener chat.onSend(fn). Mọi chữ qua cleanOut.
  function sendThrough(channel, text) {
    const ch = normChannel(channel) || curChan;
    const txt = cleanOut(text);
    if (!txt) return false;
    if (ch === 'say') { try { return !!onSend(txt); } catch (e) { return false; } }
    let any = false, ok = true;
    for (const fn of [...sendSubs]) {
      any = true;
      try { if (fn(ch, txt) === false) ok = false; } catch (e) { ok = false; }
    }
    return any && ok;
  }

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
    try { ok = sendThrough(curChan, vi); } catch (e) { ok = false; }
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
    renderChannels();     // nhãn kênh (label có thể là hàm theo ngôn ngữ hiện tại)
  }
  label();

  function trim() { while (log.childElementCount > MAX_LINES) log.removeChild(log.firstElementChild); }
  let scrollPending=false;
  function scroll() {
    if(scrollPending)return;
    scrollPending=true;
    const apply=()=>{scrollPending=false;if(log.isConnected!==false)log.scrollTop=log.scrollHeight;};
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(apply);
    else Promise.resolve().then(apply);
  }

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
    // D1-15: mục do WP khác gắn (D1-19 "Mời trà đá 🍵"); visible() hỏng/không có → hiện như mặc định.
    for (const it of extraMenu) {
      let vis = true, txt = '';
      try { vis = typeof it.visible === 'function' ? !!it.visible(who.netId) : true; } catch (e) { vis = false; }
      if (!vis) continue;
      try { txt = String(typeof it.label === 'function' ? it.label() : (it.label == null ? '' : it.label)); } catch (e) { txt = ''; }
      if (!txt) continue;
      mk(txt, () => { hideMenu(); try { it.run(who.netId); } catch (e) { } });
    }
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
    if(typeof CustomEvent==='function'&&typeof document.dispatchEvent==='function')document.dispatchEvent(new CustomEvent('hp:hud-open',{detail:'bottom'}));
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
    renderChannels();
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
    applyLift();
    hideMenu();
    renderChannels();
  }
  phraseBtn.addEventListener('click', (e) => { try { e.stopPropagation(); } catch (err) { } try { e.currentTarget.blur(); } catch (err) { } togglePhrases(); });

  // ---- D1-15: gõ tiếng Việt (IME) + bàn phím ảo ----
  // composing: tự theo dõi bằng compositionstart/end (isComposing của một số bàn phím Android không đáng tin).
  let composing = false, pendingSend = false, liftOn = false;

  // Giới hạn 140 điểm mã + 420 byte UTF-8 SAU NFC ở sự kiện input, CHỈ khi không soạn (codec cắt im lặng ở 420 byte
  // → cắt ở đây để thứ người chơi thấy trong ô đúng là thứ được gửi). Không trim/gộp khoảng trắng ở đây: làm vậy
  // sẽ nuốt dấu cách vừa gõ (người chơi không thể viết câu nhiều từ); cleanOut đầy đủ chạy lúc gửi.
  function capInput() {
    let v = '';
    try { v = String(inp.value == null ? '' : inp.value); } catch (e) { return; }
    const n = v.normalize('NFC');
    const a = Array.from(n);
    const c = clampBytes(a.length > CHAT_MAX ? a.slice(0, CHAT_MAX).join('') : n);
    if (c === n) return;                                 // trong giới hạn → không đụng giá trị đang gõ
    inp.value = c;
    try { inp.setSelectionRange(c.length, c.length); } catch (e) { }
  }
  // Đường gửi CHÍNH (sự kiện submit của form + Enter): mọi chữ qua cleanOut; kênh ≠ SAY đi chat.onSend.
  function submitInput() {
    if (composing) { pendingSend = true; return false; }
    let txt = '';
    try { txt = cleanOut(inp.value); } catch (e) { txt = ''; }
    let ok = false;
    if (txt) ok = sendThrough(curChan, txt);
    if (ok) inp.value = '';
    // máy tính: gửi xong đóng ô (như mọi game: T để nói tiếp). Điện thoại: GIỮ mở (bàn phím không phải bật lại cho mỗi
    // câu) — đóng bằng nút 💬
    if (!isTouch()) closeChat();
    return !!ok;
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); submitInput(); });
  inp.addEventListener('compositionstart', () => { composing = true; });
  inp.addEventListener('compositionend', () => {
    composing = false;
    if (pendingSend) { pendingSend = false; submitInput(); }   // Enter tới lúc đang soạn → gửi ngay sau khi chốt chữ
  });
  inp.addEventListener('input', () => { if (!composing) capInput(); });   // sửa giá trị giữa lúc soạn làm hỏng bộ gõ
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeChat(); return; }
    const enter = e.key === 'Enter' || e.keyCode === 13;
    if (!enter) return;                                  // KHÔNG chặn phím khác (keyCode 229 tự nó không chặn gì)
    if (!submitAllowed(e, composing)) { if (composing || e.isComposing) pendingSend = true; return; }
    e.preventDefault();                                  // tránh form submit lần hai; Enter luôn có tác dụng
    submitInput();
  });

  // Bàn phím ảo: đẩy #chatBox lên đúng phần bị che (visualViewport), chỉ khi đang focus trên máy cảm ứng.
  function applyLift() {
    let px = 0;
    try {
      if (liftOn && isTouch()) {
        const vv = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport : null;
        const ih = typeof window !== 'undefined' ? (window.innerHeight || 0) : 0;
        px = liftPx(vv ? { height: vv.height, offsetTop: vv.offsetTop } : null, ih);
      }
    } catch (e) { px = 0; }
    try { box.style.transform = px > 0 ? 'translateY(-' + px + 'px)' : ''; } catch (e) { }
  }
  inp.addEventListener('focus', () => { liftOn = true; applyLift(); });
  inp.addEventListener('blur', () => { liftOn = false; applyLift(); });
  try {
    const vv = typeof window !== 'undefined' && window.visualViewport ? window.visualViewport : null;
    if (vv && typeof vv.addEventListener === 'function') { vv.addEventListener('resize', applyLift); vv.addEventListener('scroll', applyLift); }
  } catch (e) { }

  document.addEventListener('pointerdown', (e) => { if (!menu.classList.contains('hidden') && !menu.contains(e.target)) hideMenu(); });
  window.addEventListener('resize', () => { applyLift(); if (!menu.classList.contains('hidden') && menuAnchor) placeMenu(); });

  // ---- D1-15: dòng tin kênh (DM / ghế đá) + menu người chơi mở rộng + nghe net.social ----
  function dmName(fno) {
    try { if (typeof friendNameOf === 'function') { const n = friendNameOf(fno); if (n) return String(n); } } catch (e) { }
    try { const n = nameOf(fno); if (n && String(n)[0] !== '#') return String(n); } catch (e) { }
    return '#' + (fno | 0);
  }
  // chat.line({ channel, name, text, mine, msgRef, from }) — channel nhận 'say'|'bench'|'dm' hoặc số CHANNEL.
  function addChannelLine(o) {
    const src = o && typeof o === 'object' ? o : {};
    const ch = normChannel(src.channel) || (src.mine ? 'dm' : 'say');
    const text = String(src.text == null ? '' : src.text);
    if (!text) return null;
    const from = Number(src.from);
    const hasFrom = Number.isFinite(from) && from >= 0;
    if (ch === 'say') return addLine({ from: hasFrom ? from : -1, name: String(src.name || ''), text, msgRef: src.msgRef, kind: src.mine ? 'self' : 'say' });
    if (ch === 'bench' && hasFrom && blocked.has(from)) return null;
    const mine = !!src.mine;
    const name = String(src.name == null ? '' : src.name) || (ch === 'bench' && hasFrom ? '#' + from : '');
    const row = document.createElement('div');
    row.className = 'chatLine ' + ch;
    const tag = document.createElement(ch === 'bench' && hasFrom ? 'button' : 'b');
    tag.className = ch === 'bench' && hasFrom ? 'chatName chatTag' : 'chatTag';
    if (tag.tagName === 'BUTTON') {
      tag.type = 'button';
      tag.addEventListener('click', (e) => { try { e.stopPropagation(); } catch (err) { } showMenu({ netId: from, name, msgRef: src.msgRef >>> 0 }, tag); });
    }
    tag.textContent = ch === 'dm' ? tf(mine ? 'dmTo' : 'dmFrom', { NAME: name }) : t('chanBench') + (name ? ' · ' + name : '');
    row.appendChild(tag);
    row.appendChild(document.createTextNode(': '));
    const sp = document.createElement('span');
    sp.className = 'chatText';
    sp.textContent = text;
    row.appendChild(sp);
    if (hasFrom) row.dataset.from = String(from);
    if (src.msgRef != null) row.dataset.msgRef = String(src.msgRef >>> 0);
    log.appendChild(row);
    trim(); scroll();
    return row;
  }
  // chat.addMenuItem({ key, label: () => string, visible: (netId) => bool, run: (netId) => void })
  function addMenuItem(item) {
    if (!item || typeof item.run !== 'function') return () => { };
    const rec = { key: String(item.key == null ? '' : item.key), label: item.label, visible: item.visible, run: item.run };
    const i = extraMenu.findIndex((x) => x.key === rec.key);
    if (i >= 0) extraMenu[i] = rec; else extraMenu.push(rec);
    return () => { const j = extraMenu.indexOf(rec); if (j >= 0) extraMenu.splice(j, 1); };
  }
  // dm/benchChat từ D1-13 (§2.10). net.js chưa truyền `net` vào createChat (tệp ngoài WP này) → nhận deps.net/deps.social.
  const soc = social && typeof social.on === 'function' ? social : (net && net.social && typeof net.social.on === 'function' ? net.social : null);
  if (soc) {
    try {
      soc.on('dm', (p) => { if (p && typeof p === 'object') addChannelLine({ channel: 'dm', name: dmName(p.fno), text: p.text, mine: p.mine, msgRef: p.msgRef, from: p.fno }); });
      soc.on('benchChat', (p) => {
        if (!p || typeof p !== 'object') return;
        let nm = '';
        try { nm = nameOf ? String(nameOf(p.netId) || '') : ''; } catch (err) { nm = ''; }
        addChannelLine({ channel: 'bench', name: nm, text: p.text, mine: false, msgRef: p.msgRef, from: p.netId });
      });
    } catch (e) { }
  }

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
    // D1-15 — kênh + dòng DM/ghế đá + điểm gắn cho WP sau
    presetButton: () => phraseBtn,
    setChannels, setChannel,
    channel: () => curChan,
    channels: () => channels.map((c) => ({ id: c.id, label: c.label })),
    onSend: onSendSub,
    line: addChannelLine,
    addMenuItem,
  };
}
