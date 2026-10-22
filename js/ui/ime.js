// js/ui/ime.js — gõ tiếng Việt trong ô chat (D1-15, DOT1_SPEC §3 D1-15). THUẦN: không DOM, không three, không mạng.
import { CHAT } from '../shared/constants.js';

export const CHAT_MAX = 140;

// Enter mới gửi; đang soạn (cờ chat.js tự theo dõi hoặc ev.isComposing) thì hoãn.
// keyCode 229 KHÔNG tự chặn: nhiều bàn phím Android (Laban Key, Samsung, đôi khi Gboard) báo 229 cho MỌI phím, kể cả Enter.
export function submitAllowed(ev, composing = false) {
  if (!ev || composing || ev.isComposing) return false;
  return ev.key === 'Enter' || ev.keyCode === 13;
}

// Cắt bớt các code point CUỐI cho tới khi chuỗi ≤ max byte UTF-8 (mặc định CHAT.MAX_BYTES — trần của codec trên
// đường truyền: Writer.str cắt im lặng ở 420 byte nên phải cắt Ở ĐÂY để người gửi thấy đúng thứ người nhận nhận).
// Byte của một code point: < 0x80 → 1, < 0x800 → 2, < 0x10000 → 3, còn lại → 4. Array.from đếm theo code point nên
// không bao giờ cắt đôi một cặp surrogate (emoji).
export function clampBytes(s, max = CHAT.MAX_BYTES) {
  const str = String(s == null ? '' : s);
  const a = Array.from(str);
  let n = 0;
  for (let i = 0; i < a.length; i++) {
    const cp = a[i].codePointAt(0);
    const b = cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    if (n + b > max) return a.slice(0, i).join('');
    n += b;
  }
  return str;
}

// NFC (Telex/VNI có thể ra tổ hợp dấu NFD) → trim → gộp khoảng trắng → cắt ≤ CHAT_MAX điểm mã → cắt ≤ 420 byte UTF-8.
// Array.from đếm theo code point nên không bao giờ cắt đôi một cặp surrogate (emoji).
export function cleanOut(text) {
  const s = String(text == null ? '' : text).normalize('NFC').trim().replace(/\s+/g, ' ');
  const a = Array.from(s);
  return clampBytes(a.length > CHAT_MAX ? a.slice(0, CHAT_MAX).join('') : s);
}

// Bàn phím ảo che mất bao nhiêu px: visualViewport thấp hơn cửa sổ và bị đẩy lên (offsetTop).
export function liftPx(vv, innerHeight) {
  if (!vv) return 0;
  const h = Number(vv.height), top = Number(vv.offsetTop), ih = Number(innerHeight);
  if (!Number.isFinite(h) || !Number.isFinite(top) || !Number.isFinite(ih)) return 0;
  return Math.max(0, Math.round(ih - h - top));
}
