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

let loading = false;

function loadGame() {
  if (loading) return;
  loading = true;
  // main.js có top-level await (dựng thế giới 17–35 s) nên hẹn giờ NGAY LÚC BẮT ĐẦU import, không phải sau khi
  // import xong. Hết STABLE_MS mà tab vẫn sống = không phải vòng lặp → xoá bộ đếm.
  setTimeout(clearKey, RELOAD_LOOP.STABLE_MS);
  import('./main.js').catch((e) => console.error('[bootguard] Không nạp được main.js:', e));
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
function showLoopDialog() {
  const box = document.createElement('div');
  box.id = 'bootLoopDialog';
  box.setAttribute('role', 'alertdialog');
  box.setAttribute('aria-modal', 'true');
  box.style.cssText = 'position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;'
    + 'padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) '
    + 'max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));background:rgba(6,18,30,.84);'
    + 'font-family:"Be Vietnam Pro","Segoe UI",system-ui,-apple-system,sans-serif';

  const card = document.createElement('div');
  card.style.cssText = 'max-width:420px;width:100%;background:#10304e;color:#fff;border:1px solid rgba(255,255,255,.18);'
    + 'border-radius:16px;padding:20px;box-shadow:0 18px 50px rgba(0,0,0,.45);line-height:1.6';

  const title = document.createElement('h2');
  title.style.cssText = 'margin:0 0 10px;font-size:20px;color:#ffd9a0';
  title.textContent = FALLBACK.reloadLoopTitle;

  const body = document.createElement('p');
  body.style.cssText = 'margin:0 0 18px;font-size:16px';
  body.textContent = FALLBACK.reloadLoopBody;

  const retry = document.createElement('button');
  retry.id = 'bootLoopRetry';
  retry.type = 'button';
  retry.style.cssText = 'display:block;width:100%;min-height:44px;margin:8px 0 0;border:none;border-radius:22px;'
    + 'background:#ff4d3d;color:#fff;font:inherit;font-size:16px;font-weight:700;cursor:pointer';
  retry.textContent = FALLBACK.reloadLoopRetry;

  const lite = document.createElement('button');
  lite.id = 'bootLoopLite';
  lite.type = 'button';
  lite.style.cssText = 'display:block;width:100%;min-height:44px;margin:8px 0 0;border:1px solid rgba(255,255,255,.35);'
    + 'border-radius:22px;background:rgba(255,255,255,.14);color:#fff;font:inherit;font-size:15px;cursor:pointer';
  lite.textContent = FALLBACK.reloadLoopLite;

  retry.addEventListener('click', () => { clearKey(); box.remove(); loadGame(); });
  lite.addEventListener('click', () => { pickLiteQuality(); clearKey(); box.remove(); loadGame(); });

  card.appendChild(title);
  card.appendChild(body);
  card.appendChild(retry);
  if (qualityNow() !== 'lite') card.appendChild(lite);   // đang Nhẹ rồi thì không mời chọn lại
  box.appendChild(card);
  (document.body || document.documentElement).appendChild(box);

  // Chỉ nhánh lỗi mới nạp js/i18n.js; hỏng thì giữ chữ tiếng Việt ở trên (game luôn khởi động bằng tiếng Việt).
  import('./i18n.js').then((I) => {
    if (!box.isConnected) return;
    const tr = (k) => { try { const s = I.t(k); return s && s !== k ? s : FALLBACK[k]; } catch (e) { return FALLBACK[k]; } };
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
