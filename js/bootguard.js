// Count interrupted attempts, never normal visits or time spent compiling.
import { NAV_INTENT_KEY } from './reloadloop.js';
import { bootSession, beginBoot } from './boot_session.js';
import { showLoopDialog } from './boot_dialog.js';

function markNavIntent() {
  try { sessionStorage.setItem(NAV_INTENT_KEY, String(Date.now())); } catch (e) { }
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
      const current = new URL(location.href);
      if (u.origin === current.origin && (u.pathname !== current.pathname || u.search !== current.search)) markNavIntent();
    } catch (err) { }
  }, true);
}

let loading = false;
function loadGame() {
  if (loading) return;
  loading = true;
  if (!bootSession().active) beginBoot();
  import('./main.js').catch(() => showLoopDialog('failure'));
}
if (typeof document !== 'undefined') {
  installNavIntentWatcher();
  if (typeof window !== 'undefined') {
    const fail = () => { if (bootSession().active) showLoopDialog('failure'); };
    window.addEventListener('error', fail);
    window.addEventListener('unhandledrejection', fail);
  }
  if (bootSession().recover().loop) showLoopDialog('loop', loadGame);
  else loadGame();
}
