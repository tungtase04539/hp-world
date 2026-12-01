// js/shared/invite.js — link mời Đợt 1 (D1-20, DOT1_SPEC §2.7): hàm THUẦN, không DOM, không mạng. Tách khỏi
// js/net/social.js (23/10) để js/ui/share.js dùng được khi CHƠI MỘT MÌNH mà không nạp js/net/* (tools/qa/mp2_nonet.mjs).
// js/net/social.js tái xuất y nguyên — API cũ không đổi.
import { SPAWNS } from './spawns.js';

// Crockford base32, đúng 10 ký tự (đã bỏ I, L, O, U).
const MEET_RE = /^[0-9A-HJKMNP-TV-Z]{10}$/;

// 'abcd-2345-xy' → 'ABCD2345XY'; sai dạng → ''. Dùng chung cho parseInvite và meetResolve.
export function normalizeMeetCode(v) {
  const s = String(v == null ? '' : v).replace(/[-\s]/g, '').toUpperCase();
  return MEET_RE.test(s) ? s : '';
}

// Đọc hash mời MỘT lần: '#meet=<mã>' → { meet }, '#khu=<id>' → { khu } (id phải có trong SPAWNS), còn lại → null.
// Chỉ đúng một khoá ngay sau '#' (location.hash); chuỗi không bắt đầu bằng '#' hay có thêm tham số → null.
export function parseInvite(hash) {
  if (typeof hash !== 'string') return null;
  let m = /^#meet=([0-9A-Za-z\s-]+)$/.exec(hash);
  if (m) { const code = normalizeMeetCode(m[1]); return code ? { meet: code } : null; }
  m = /^#khu=([A-Za-z0-9_]+)$/.exec(hash);
  if (m) { const id = m[1].toLowerCase(); return SPAWNS.some((sp) => sp.id === id) ? { khu: id } : null; }
  return null;
}

// URL chia sẻ: bỏ hash cũ của base rồi gắn '#meet=' + code (URL KHÔNG BAO GIỜ chứa toạ độ).
export function shareUrl(base, code) {
  const b = String(base == null ? '' : base).split('#')[0];
  return b + '#meet=' + String(code == null ? '' : code);
}
