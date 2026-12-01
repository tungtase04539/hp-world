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
  mountBootGpuCheck(card); // GPUHELP2: static help survives any later module failure.
  box.appendChild(card);
  (document.body || document.documentElement).appendChild(box);
  retry.focus();
  box.addEventListener('keydown', e => e.stopPropagation());
  // GPUHELP2: include the disclosure, copy and recheck controls in the existing focus loop.
  box.addEventListener('keydown',e=>{if(e.key==='Tab'){const controls=[...box.querySelectorAll('button,a[href],summary,[tabindex="0"]')].filter(el=>el.getClientRects().length);const first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}});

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

// GPUHELP2: the environment gate lives in the earliest UI module so recovery needs no late imports.
export function desktopEnvironment({ userAgent = '', platform = '', maxTouchPoints = 0, mobile = false, coarse = false, fine = false } = {}) {
  const ua = String(userAgent), system = ua + ' ' + platform;
  const handheld = mobile || /Android|Mobile|Tablet|Silk|iOS|iP(?:hone|ad|od)/i.test(ua)
    || (/Macintosh|MacIntel/i.test(system) && maxTouchPoints > 1)
    || (maxTouchPoints > 0 && coarse && !fine);
  const os = /CrOS/i.test(system) ? 'chromeos' : /Windows|Win32|Win64/i.test(system) ? 'windows'
    : /Macintosh|MacIntel|Mac OS/i.test(system) ? 'macos' : /Linux|X11/i.test(system) ? 'linux' : 'unknown';
  const browser = /Edg(?:e|A|iOS)?\//i.test(ua) ? 'edge' : /OPR\/|Opera/i.test(ua) ? 'opera'
    : /CocCoc|Coc_Coc/i.test(ua) ? 'coccoc' : /Firefox\/|FxiOS\//i.test(ua) ? 'firefox'
      : /Chrome\/|Chromium\/|CriOS\//i.test(ua) ? 'chrome' : /Safari\//i.test(ua) ? 'safari' : 'unknown';
  return { desktop: !handheld, os, browser };
}

// GPUHELP2: the small fallback table is also part of the full GPU help table.
export const BOOT_GPU_COPY = {
  checkLead: { vi: 'Máy tính chạy chậm thường do trình duyệt chưa bật tăng tốc đồ hoạ (GPU).', en: 'A slow computer often means browser graphics acceleration (GPU) is off.' },
  checkLabel: { vi: 'Kiểm tra và bật GPU', en: 'Check and enable the GPU' },
  checkAction: { vi: 'Kiểm tra GPU', en: 'Check GPU' },
  liveUnknown: { vi: 'Chưa xác định được GPU: ngữ cảnh 3D chưa sẵn sàng hoặc trình duyệt đang ẩn thông tin.', en: 'Could not determine GPU use: the 3D context is not ready or the browser is hiding its details.' },
  fallbackCheck: { vi: 'Mở thẻ mới, nhập địa chỉ dưới đây. Chrome/Edge: Graphics Feature Status → WebGL / WebGL2 → Hardware accelerated là đã dùng GPU; Software only / Disabled là chưa dùng GPU. Firefox: Graphics → WebGL 2 Driver Renderer; Software / llvmpipe là vẽ bằng phần mềm.', en: 'Open a new tab and enter the address below. Chrome/Edge: Graphics Feature Status → WebGL / WebGL2 → Hardware accelerated means GPU use; Software only / Disabled means no GPU. Firefox: Graphics → WebGL 2 Driver Renderer; Software / llvmpipe means software rendering.' },
  fallbackEnable: { vi: 'Cài đặt / Settings → Hệ thống / System → Sử dụng tính năng tăng tốc đồ hoạ khi có / Use graphics acceleration when available → Khởi chạy lại / Relaunch. Firefox: Settings → General → Performance → Use hardware acceleration when available. Sau đó tải lại trang. Trang web không thể tự bật; nếu bị khoá, nhờ người quản lý máy. Bạn vẫn có thể dạo phố ở chất lượng Nhẹ.', en: 'Settings → System → Use graphics acceleration when available → Relaunch. Firefox: Settings → General → Performance → Use hardware acceleration when available. Then reload this page. A website cannot enable this setting; if locked, ask the computer administrator. You can still explore in Lite quality.' },
  fallbackSafari: { vi: 'Safari trên macOS tự quản lý GPU, không có công tắc bật. Cập nhật macOS, đóng thẻ nặng rồi mở lại trang. Xem Cẩm nang để biết thêm.', en: 'Safari on macOS manages the GPU automatically, with no enable switch. Update macOS, close demanding tabs and reopen this page. See the guide for more help.' },
  fallbackGuide: { vi: 'Mở hướng dẫn GPU trong Cẩm nang', en: 'Open GPU instructions in the guide' },
  fallbackCopy: { vi: 'Sao chép', en: 'Copy' },
  fallbackCopied: { vi: 'Đã sao chép', en: 'Copied' },
  fallbackCopyFailed: { vi: 'Chọn địa chỉ rồi sao chép thủ công.', en: 'Select the address and copy it manually.' },
  fallbackAgain: { vi: 'Kiểm tra lại', en: 'Check again' },
};

export function currentDesktopEnvironment(nav = globalThis.navigator, media = globalThis.matchMedia) {
  if (!nav) return { desktop: false, os: 'unknown', browser: 'unknown' };
  const matches = query => { try { return !!media?.(query).matches; } catch { return false; } };
  return desktopEnvironment({ userAgent: nav.userAgent, platform: nav.platform, maxTouchPoints: nav.maxTouchPoints,
    mobile: nav.userAgentData?.mobile, coarse: matches('(pointer: coarse)'), fine: matches('(any-pointer: fine)') });
}

export function mountBootGpuCheck(root, { doc = document, environment = currentDesktopEnvironment(), load = () => import('./ui3/gpu_help_block.js') } = {}) {
  if (!environment.desktop) return null;
  const lang = doc.documentElement.lang === 'en' ? 'en' : 'vi';
  const text = key => BOOT_GPU_COPY[key][lang];
  const make = (tag, key, parent) => { const el = doc.createElement(tag); if (key) el.textContent = text(key); parent.appendChild(el); return el; };
  const block = make('aside', null, root); block.className = 'u3-gpu-check';
  make('p', 'checkLead', block);
  const details = make('details', null, block), summary = make('summary', 'checkLabel', details);
  const body = make('div', null, details); body.className = 'gpu-check-body';
  make('p', 'liveUnknown', body).setAttribute('role', 'status');
  if (environment.browser === 'safari') make('p', 'fallbackSafari', body);
  else {
    make('p', 'fallbackCheck', body);
    const addressRow = value => {
      const row = make('div', null, body); row.className = 'gpu-help-address';
      const address = make('code', null, row); address.tabIndex = 0; address.textContent = value;
      const copy = make('button', 'fallbackCopy', row); copy.type = 'button'; copy.className = 'u3-button u3-button-secondary';
      const status = make('span', null, row); status.setAttribute('role', 'status');
      copy.onclick = async () => { try { await globalThis.navigator.clipboard.writeText(value); status.textContent = text('fallbackCopied'); } catch { status.textContent = text('fallbackCopyFailed'); } };
    };
    addressRow(environment.browser === 'edge' ? 'edge://gpu' : environment.browser === 'firefox' ? 'about:support' : 'chrome://gpu');
    make('p', 'fallbackEnable', body);
    addressRow(environment.browser === 'edge' ? 'edge://settings/system' : environment.browser === 'firefox' ? 'about:preferences' : 'chrome://settings/system');
  }
  const guide = make('a', 'fallbackGuide', body); guide.href = 'cam-nang/' + (lang === 'en' ? '?lang=en' : '') + '#tang-toc-do-hoa'; guide.target = '_blank'; guide.rel = 'noopener';
  let loading = false;
  const enhance = () => {
    if (!details.open || loading) return; loading = true;
    load().then(({ mountGpuCheck }) => {
      if (!block.isConnected || !details.open) return;
      const focused = block.contains(doc.activeElement);
      const ready = mountGpuCheck(root, { doc, lang, environment, open: true });
      if (ready) { block.remove(); if (focused) ready.querySelector('summary').focus(); }
    }).catch(() => {}).finally(() => { loading = false; });
  };
  const again = make('button', 'fallbackAgain', body); again.type = 'button'; again.className = 'u3-button u3-button-secondary'; again.onclick = enhance;
  details.addEventListener('toggle', enhance);
  details.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); details.open = false; summary.focus(); } });
  return block;
}
