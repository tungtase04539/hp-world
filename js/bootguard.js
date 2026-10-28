// ============ CỔNG KHỞI ĐỘNG — CHẶN VÒNG LẶP TẢI LẠI TRÊN iOS (Đợt 0 D0-12) ============
// index.html nạp module NÀY thay cho js/main.js. Nó đếm số lần khởi động trong 3 phút (sessionStorage —
// sống qua reload trong cùng tab, đúng chỗ iOS tự tải lại tab vừa bị thu hồi bộ nhớ). Đủ 3 lần trong 3 phút:
// KHÔNG nạp main.js (dựng lại thế giới 3D chỉ làm máy càng thiếu bộ nhớ), hiện hộp giải thích + 2 nút.
// Chạy ổn STABLE_MS thì xoá bộ đếm.
//
// Chất lượng đồ hoạ vẫn do js/device.js chọn theo TIER — module này KHÔNG đọc/đo WebGL, chỉ đọc lựa chọn
// người chơi đã lưu (URL ?quality=… thắng localStorage hp3d.quality, đúng như device.js).
import { RELOAD_LOOP, recordBoot, NAV_INTENT_KEY, intentFresh } from './reloadloop.js';

// Chữ dự phòng khi không nạp được js/i18n.js (trùng khoá reloadLoop* trong từ điển vi).
const FALLBACK = {
  reloadLoopTitle: 'Tải lại nhiều lần',
  reloadLoopBody: 'Trang bị tải lại nhiều lần, có thể máy đang thiếu bộ nhớ. Hãy đóng bớt tab và ứng dụng khác rồi thử lại.',
  reloadLoopRetry: 'Thử lại',
  reloadLoopLite: 'Dùng chất lượng Nhẹ',
  loadFailureTitle: 'Chưa tải được phố',
  loadFailureBody: 'Một phần thành phố chưa tải xong. Kiểm tra mạng rồi thử lại nhé. Nếu máy thiếu bộ nhớ, bạn có thể dùng chất lượng Nhẹ.',
};

function readStarts() {
  try {
    const raw = sessionStorage.getItem(RELOAD_LOOP.KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }   // chế độ riêng tư / JSON hỏng → coi như lần đầu
}
function writeStarts(starts) {
  try { sessionStorage.setItem(RELOAD_LOOP.KEY, JSON.stringify(starts)); } catch (e) { }
}
function clearKey() {
  try { sessionStorage.removeItem(RELOAD_LOOP.KEY); } catch (e) { }
}

// D0-12 fix (C-3): đánh dấu "người chơi CHỦ ĐỘNG điều hướng trong cùng tab". Ghi ngay lúc bấm, TRƯỚC khi
// trang cũ bị gỡ; lượt nạp kế đọc rồi xoá mốc này. Lỗi kho (chế độ riêng tư) → bỏ qua, hành vi cũ giữ nguyên.
function markNavIntent() {
  try { sessionStorage.setItem(NAV_INTENT_KEY, String(Date.now())); } catch (e) { }
}
function takeNavIntent() {
  try {
    const v = sessionStorage.getItem(NAV_INTENT_KEY);
    sessionStorage.removeItem(NAV_INTENT_KEY);
    return v;
  } catch (e) { return null; }
}
// Bắt ở pha CAPTURE để chắc chắn thấy cú bấm dù handler của trang gọi stopPropagation.
// - .qualityPick / #privacyLink: luôn là điều hướng có ý định (chính chủ trang này).
// - a[href] cùng gốc: mở trang khác của game rồi quay lại cũng là điều hướng có ý định.
// - target="_blank" của #privacyLink: không nạp lại tab này, nhưng đánh dấu vô hại (mốc bị xoá ở lượt nạp sau).
function installNavIntentWatcher() {
  if (typeof document === 'undefined' || !document.addEventListener) return;
  document.addEventListener('click', (e) => {
    try {
      const node = e && e.target;
      if (!node || typeof node.closest !== 'function') return;
      if (node.closest('.qualityPick')) { markNavIntent(); return; }   // #privacyLink mở tab mới (target=_blank)
      const a = node.closest('a[href]');
      if (!a || a.target === '_blank') return;   // tab mới: tab này không nạp lại — đừng để mốc nằm chờ (Opus)
      const href = a.getAttribute('href');
      if (!href) return;
      const u = new URL(href, location.href);
      if (u.origin === new URL(location.href).origin) markNavIntent();
    } catch (err) { }
  }, true);
}

// Đúng thứ tự ưu tiên của js/device.js: ?quality=full|lite|auto trên URL thắng localStorage; giá trị lạ ở URL
// thì device.js bỏ qua và đọc localStorage. Trả về lựa chọn hiện hành ('auto' khi chưa chọn gì).
function qualityNow() {
  try {
    const q = new URLSearchParams(location.search).get('quality');
    if (q === 'lite') return 'lite';
    if (q === 'full' || q === 'auto') return q;
  } catch (e) { }
  try {
    const s = localStorage.getItem('hp3d.quality');
    if (s === 'full' || s === 'lite') return s;
  } catch (e) { }
  return 'auto';
}

const ENGLISH = {
  reloadLoopTitle: 'Repeated reloads',
  reloadLoopBody: 'This page has reloaded several times. Your device may be low on memory. Close other tabs and apps, then try again.',
  reloadLoopRetry: 'Try again',
  reloadLoopLite: 'Use Lite quality',
  loadFailureTitle: 'The city could not load',
  loadFailureBody: 'Part of the city did not finish loading. Check your connection and retry. If memory is low, try Lite quality.',
};

let loading = false;

function loadGame() {
  if (loading) return;
  loading = true;
  // main.js có top-level await (dựng thế giới 17–35 s) nên hẹn giờ NGAY LÚC BẮT ĐẦU import, không phải sau khi
  // import xong. Hết STABLE_MS mà tab vẫn sống = không phải vòng lặp → xoá bộ đếm.
  setTimeout(clearKey, RELOAD_LOOP.STABLE_MS);
  import('./main.js').catch(() => showLoopDialog('failure'));
}

function pickLiteQuality() {
  try { localStorage.setItem('hp3d.quality', 'lite'); } catch (e) { }
  // URL có ?quality=… thì nó THẮNG localStorage → đổi luôn trên URL, nếu không nút này vô tác dụng.
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('quality')) {
      u.searchParams.set('quality', 'lite');
      history.replaceState(null, '', u.toString());
    }
  } catch (e) { }
}

// Hộp thoại tự dựng bằng DOM + style nội tuyến (trang chưa nạp css của game ở nhánh lỗi này cũng đủ đẹp).
function showLoopDialog(reason = 'loop') {
  if (document.getElementById('bootLoopDialog')) return;
  const fallback = document.documentElement.lang === 'en' ? ENGLISH : FALLBACK;
  const titleKey = reason === 'failure' ? 'loadFailureTitle' : 'reloadLoopTitle';
  const bodyKey = reason === 'failure' ? 'loadFailureBody' : 'reloadLoopBody';
  const box = document.createElement('div');
  box.id = 'bootLoopDialog';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.className = 'u3-out';
  box.setAttribute('aria-labelledby','boot-loop-title');

  const card = document.createElement('div');


  const title = document.createElement('h2');

  title.id='boot-loop-title';
  title.textContent = fallback[titleKey];

  const body = document.createElement('p');

  body.textContent = fallback[bodyKey];

  const retry = document.createElement('button');
  retry.id = 'bootLoopRetry';
  retry.type = 'button';retry.className='u3-button u3-button-primary';

  retry.textContent = fallback.reloadLoopRetry;

  const lite = document.createElement('button');
  lite.id = 'bootLoopLite';
  lite.type = 'button';lite.className='u3-button u3-button-secondary';

  lite.textContent = fallback.reloadLoopLite;

  const retryBoot = () => { clearKey(); if (reason === 'failure') location.reload(); else { box.remove(); loadGame(); } };
  retry.addEventListener('click', retryBoot);
  lite.addEventListener('click', () => { pickLiteQuality(); retryBoot(); });

  card.appendChild(title);
  card.appendChild(body);
  card.appendChild(retry);
  if (qualityNow() !== 'lite') card.appendChild(lite);   // đang Nhẹ rồi thì không mời chọn lại
  box.appendChild(card);
  (document.body || document.documentElement).appendChild(box);
  retry.focus();
  box.addEventListener('keydown', e => e.stopPropagation());
  box.addEventListener('keydown',e=>{if(e.key==='Tab'){const controls=[retry,...(lite.isConnected?[lite]:[])];const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});

  // Chỉ nhánh lỗi mới nạp js/i18n.js; hỏng thì giữ chữ tiếng Việt ở trên (game luôn khởi động bằng tiếng Việt).
  import('./i18n.js').then((I) => {
    if (!box.isConnected || reason === 'failure' || I.lang !== document.documentElement.lang) return;
    const tr = (k) => { try { const s = I.t(k); return s && s !== k ? s : fallback[k]; } catch (e) { return fallback[k]; } };
    title.textContent = tr('reloadLoopTitle');
    body.textContent = tr('reloadLoopBody');
    retry.textContent = tr('reloadLoopRetry');
    lite.textContent = tr('reloadLoopLite');
  }).catch(() => { });
}

// Mọi lượt đọc/ghi sessionStorage đều có try/catch riêng (chế độ riêng tư chặn kho, hoặc getter ném lỗi).
if (typeof document !== 'undefined') {
  installNavIntentWatcher();
  // ĐIỀU HƯỚNG CÓ Ý ĐỊNH (C-3): đọc + XOÁ mốc TRƯỚC recordBoot. Còn hạn → đây không phải một lần khởi động
  // đáng ngờ: giữ nguyên các mốc cũ trong sessionStorage và nạp game luôn. Mốc quá cũ/rác → tính như cũ.
  const nav = takeNavIntent();
  if (intentFresh(nav, Date.now())) {
    loadGame();
  } else {
    const { starts, loop } = recordBoot(readStarts(), Date.now());
    writeStarts(starts);
    if (loop) showLoopDialog(); else loadGame();
  }
}
