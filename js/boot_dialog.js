import {bootSession, pickBootLite} from './boot_session.js';

const FALLBACK = {
  reloadLoopTitle: 'Tải lại nhiều lần',
  reloadLoopBody: 'Trang bị tải lại nhiều lần, có thể máy đang thiếu bộ nhớ. Hãy đóng bớt tab và ứng dụng khác rồi thử lại.',
  reloadLoopRetry: 'Thử lại',
  reloadLoopLite: 'Dùng chất lượng Nhẹ',
  loadFailureTitle: 'Chưa tải được phố',
  loadFailureBody: 'Một phần thành phố chưa tải xong. Kiểm tra mạng rồi thử lại nhé. Nếu máy thiếu bộ nhớ, bạn có thể dùng chất lượng Nhẹ.',
};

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

export function showLoopDialog(reason = 'loop', loadGame = () => location.reload()) {
  bootSession().fail();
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

  const retryBoot = () => { bootSession().retry(); if (reason === 'failure') location.reload(); else { box.remove(); loadGame(); } };
  retry.addEventListener('click', retryBoot);
  lite.addEventListener('click', () => { pickBootLite(); retryBoot(); });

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
