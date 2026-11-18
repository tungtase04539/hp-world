// HOTFIX-M (chủ dự án 18/11, iOS): màn cảm ứng KHÔNG tự bật bàn phím ảo.
// Ô nhập (chữ, số, ngày, select mở bảng chọn) chỉ nhận focus khi người chơi tự chạm vào ô.
// Máy có chuột/bàn phím giữ nguyên hành vi cũ. Phần tử khác (nút, khung hộp thoại, tiêu đề…) luôn được
// focus như trước nên trợ năng không đổi. Mọi chỗ gọi `.focus()` lên ô nhập đi qua đây — xem
// tests/hfm_soft_focus.test.mjs.
const NO_KEYBOARD = new Set(['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image', 'hidden']);

/** Phần tử mà focus làm hiện bàn phím ảo / bảng chọn của hệ điều hành trên màn cảm ứng. */
export function isTextEntry(el) {
  if (!el) return false;
  const tag = String(el.tagName || el.nodeName || '').toUpperCase();
  if (tag === 'SELECT') return true;
  if (tag === 'TEXTAREA') return !el.readOnly;
  if (tag === 'INPUT') return !el.readOnly && !NO_KEYBOARD.has(String(el.type || 'text').toLowerCase());
  return el.isContentEditable === true;
}

/** Con trỏ chính là ngón tay (điện thoại, máy tính bảng). Laptop có màn cảm ứng vẫn là con trỏ mịn. */
export function coarsePointer() {
  try { return !!globalThis.matchMedia?.('(pointer: coarse)')?.matches; } catch { return false; }
}

/**
 * Thay cho `el.focus(options)`. Ô nhập trên màn cảm ứng: KHÔNG focus (chỉ cuộn ô vào tầm nhìn) và trả về false
 * để nơi gọi tự báo hiệu nếu cần. Mọi trường hợp khác: focus như thường, trả về true.
 */
export function focusText(el, options) {
  if (!el || typeof el.focus !== 'function') return false;
  if (isTextEntry(el) && coarsePointer()) {
    if (!options?.preventScroll) { try { el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch { /* không bắt buộc */ } }
    return false;
  }
  try { el.focus(options); } catch { return false; }
  return true;
}

/** Luồng nhập đã xong (đã gửi mã, đã chọn kết quả) trên màn cảm ứng: bỏ focus để bàn phím ảo không che trò chơi. */
export function blurText(el) {
  if (!el || typeof el.blur !== 'function' || !isTextEntry(el) || !coarsePointer()) return false;
  try { el.blur(); } catch { return false; }
  return true;
}
