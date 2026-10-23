// js/ui/accountmath.js — D2-4: hàm THUẦN cho bảng tài khoản (DOT2_SPEC §D2-4). Không DOM, không mạng, không import js/net.
// Nhắc lưu nhân vật: đủ 20 phút chơi, chưa liên kết Google, chưa bấm "đã lưu mã", tối đa 3 lần/tài khoản ("Để sau" +3 ngày).
import { inAppBrowser, chromeIntentUrl, platformOf } from '../shared/inapp.js';

export const NAG_AFTER_S = 1200;                 // 20 phút
export const NAG_MAX = 3;                        // tối đa 3 lần/tài khoản
export const NAG_LATER_MS = 3 * 24 * 60 * 60 * 1000;

// state = {s, shown, until} (hoặc null) → có hiện thẻ nhắc không. linked = đã gắn Google; saved = đã bấm "Tôi đã lưu mã".
export function nagDue(state, nowMs, opts) {
  const o = opts && typeof opts === 'object' ? opts : {};
  if (o.linked || o.saved) return false;
  const now = Number(nowMs);
  if (!Number.isFinite(now)) return false;
  const st = state && typeof state === 'object' ? state : {};
  const s = Math.max(0, Number(st.s) || 0);
  const shown = Math.max(0, Number(st.shown) || 0);
  const until = Number(st.until) || 0;
  return s >= NAG_AFTER_S && shown < NAG_MAX && now >= until;
}

// 'abcd-efgh-ijkl' / 'ABCDEFGHIJKL' → 'ABCD-EFGH-IJKL'. Độ dài ≠ 12 → trả chuỗi ĐÃ LÀM SẠCH (không nhóm).
export function formatRecovery(code) {
  const s = String(code == null ? '' : code).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  return s.length === 12 ? `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}` : s;
}

// Trình duyệt trong ứng dụng: null khi là Chrome/Safari/Firefox thường; ngược lại {app, platform, intent}.
// intent chỉ có trên Android và chỉ khi href là https (mở CÙNG trang bằng Chrome).
export function inAppView(ua, maxTouchPoints, href) {
  const app = inAppBrowser(ua);
  if (!app) return null;
  const platform = platformOf(ua, maxTouchPoints);
  return { app, platform, intent: platform === 'android' ? chromeIntentUrl(href) : null };
}

// iOS Safari (không phải Chrome/Firefox trên iOS) và KHÔNG cài như app — nơi Safari xoá dữ liệu trang sau 7 ngày.
export function isIosSafari(ua, maxTouchPoints, standalone) {
  if (standalone) return false;
  if (platformOf(ua, maxTouchPoints) !== 'ios') return false;
  return !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(String(ua == null ? '' : ua));
}
