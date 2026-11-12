// js/ui/firstload.js — "Mở là chơi": báo dung lượng tải lần đầu + "nên dùng Wi-Fi" (DOT2_SPEC §D2-12, D2-12).
// Chơi một mình cũng dùng được: KHÔNG import js/net/*, KHÔNG chạm DOM ở cấp module (test node trần import thẳng).
// Chỉ BÁO, không hỏi, không chặn. Số sinh là danh mục GLB, không phải byte trước playable.
// Không suy cache đầy đủ từ boot profile hoặc một file còn trong CacheStorage.
import { ASSET_MB } from '../assetsizes.js';
import { tf, tx, onLangChange } from '../i18n.js';

const NOTE_ID = 'firstLoadNote';

// Lớp GPU từ chuỗi renderer — dùng cho telemetry vào game (§2.8 POST /v1/telemetry/boot). Hàm THUẦN.
// Thứ tự: di động trước (Adreno/Mali/Apple GPU/PowerVR), rồi GPU rời, rồi iGPU (Intel/Radeon tích hợp/890M), còn lại unknown.
export function gpuClass(rendererString) {
  const s = String(rendererString == null ? '' : rendererString);
  if (!s) return 'unknown';
  if (/Adreno|Mali|Apple GPU|PowerVR/i.test(s)) return 'mobile';
  if (/NVIDIA|RTX|GTX|Radeon\s+RX/i.test(s)) return 'dgpu';
  if (/Intel|Radeon\s*\(TM\)\s*Graphics|Iris|UHD|890M/i.test(s)) return 'igpu';
  return 'unknown';
}

// Hàm THUẦN: {mb, wifi} khi cần báo dung lượng lần đầu, null khi đã có trong bộ nhớ đệm hoặc không biết cỡ.
// conn = navigator.connection (có thể thiếu): báo Wi-Fi khi mạng di động / tiết kiệm dữ liệu / 2g–3g.
export function firstLoadText(quality, cachedOk, conn) {
  if (cachedOk) return null;
  const mb = ASSET_MB[quality];
  if (!Number.isFinite(mb) || mb <= 0) return null;
  const c = conn && typeof conn === 'object' ? conn : null;
  const wifi = !!c && (c.type === 'cellular' || c.saveData === true
    || c.effectiveType === '2g' || c.effectiveType === '3g');
  return { mb, wifi };
}

// Chất lượng THẬT SẮP dùng: device.js quyết định theo TIER (cảm ứng ≠ máy yếu). Import động để node trần vẫn import được.
async function qualityInUse() {
  try {
    const d = await import('../device.js');
    if (!d.LITE) return 'full';
    return d.IS_MOBILE ? 'mobile' : 'lite';   // mobile chỉ dùng lite khi GPU/TIER tương ứng
  } catch (e) {
    let q = '';
    try { q = new URLSearchParams(location.search).get('quality') || ''; } catch (err) { }
    if (q !== 'full') { try { q = localStorage.getItem('hp3d.quality') || q; } catch (err) { } }
    return q === 'full' ? 'full' : 'lite';
  }
}

function noteText(r) {
  return tx({ vi: `Danh mục GLB tối đa khoảng ${r.mb} MiB, tải dần khi khám phá; không phải dung lượng phải tải trước khi vào. Bộ nhớ đệm có thể giảm tải.`, en: `GLB catalog up to about ${r.mb} MiB, streamed as you explore; this is not the download required before entry. Cached files can reduce downloads.` })
    + (r.wifi ? ' ' + tf('firstLoadWifi') : '');
}

let started = false;
let noteEl = null;
let last = null;

async function render() {
  if (typeof document === 'undefined') return;
  try {
    const quality = await qualityInUse();
    // Một boot profile hoặc một GLB trong cache không chứng minh cả bộ đã có,
    // còn đúng SHA, hay cache.put đã thành công. Không hứa "đã cache" từ dấu vết đó.
    const r = firstLoadText(quality, false, typeof navigator !== 'undefined' ? navigator.connection : null);
    if (!r) return;
    last = r;
    let el = document.getElementById(NOTE_ID);
    if (!el) {
      el = document.createElement('p');
      el.id = NOTE_ID;
      el.className = 'firstload-note';
      el.style.cssText = 'margin:6px auto 0;font-size:13px;line-height:1.4;color:#ffd9a0;text-align:center';
      const row = document.querySelector('.quality-row');
      if (row) row.insertAdjacentElement('afterend', el);
      else {
        const inner = document.querySelector('.title-inner');
        if (!inner) return;
        inner.appendChild(el);
      }
      onLangChange(() => { if (noteEl && last) noteEl.textContent = noteText(last); });
    }
    noteEl = el;
    el.textContent = noteText(r);
  } catch (e) { /* báo dung lượng là trang trí — lỗi không được làm hỏng màn tiêu đề */ }
}

// Màn tiêu đề (dot2 gọi khi có ctxEarly). Chạy MỘT lần; lỗi bị nuốt.
export function early() {
  if (started) return;
  started = true;
  if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
    // để màn tiêu đề vẽ xong trước (không tranh khung đầu)
    window.requestAnimationFrame(() => { render(); });
  } else render();
}

// Giữ hợp đồng khung §2.11 — không có việc gì khi thế giới đã dựng xong.
export function init() {}
