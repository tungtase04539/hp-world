// js/ui/ime.js — gõ tiếng Việt trong ô chat (D1-15, DOT1_SPEC §3 D1-15). THUẦN: không DOM, không three, không mạng.

export const CHAT_MAX = 140;

// Enter mới gửi; đang soạn (cờ chat.js tự theo dõi hoặc ev.isComposing) thì hoãn.
// keyCode 229 KHÔNG tự chặn: nhiều bàn phím Android (Laban Key, Samsung, đôi khi Gboard) báo 229 cho MỌI phím, kể cả Enter.
export function submitAllowed(ev, composing = false) {
  if (!ev || composing || ev.isComposing) return false;
  return ev.key === 'Enter' || ev.keyCode === 13;
}

// NFC (Telex/VNI có thể ra tổ hợp dấu NFD) → trim → gộp khoảng trắng → cắt ≤ CHAT_MAX điểm mã.
// Array.from đếm theo code point nên không bao giờ cắt đôi một cặp surrogate (emoji).
export function cleanOut(text) {
  const s = String(text == null ? '' : text).normalize('NFC').trim().replace(/\s+/g, ' ');
  const a = Array.from(s);
  return a.length > CHAT_MAX ? a.slice(0, CHAT_MAX).join('') : s;
}

// Bàn phím ảo che mất bao nhiêu px: visualViewport thấp hơn cửa sổ và bị đẩy lên (offsetTop).
export function liftPx(vv, innerHeight) {
  if (!vv) return 0;
  const h = Number(vv.height), top = Number(vv.offsetTop), ih = Number(innerHeight);
  if (!Number.isFinite(h) || !Number.isFinite(top) || !Number.isFinite(ih)) return 0;
  return Math.max(0, Math.round(ih - h - top));
}
