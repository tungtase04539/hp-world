// ============ BỘ ĐẾM VÒNG LẶP TẢI LẠI (Đợt 0 D0-12) ============
// iOS Safari có thể tự tải lại tab vừa bị hệ điều hành thu hồi bộ nhớ. Nếu việc đó lặp lại nhiều lần trong
// thời gian ngắn thì nạp lại cả thế giới 3D chỉ làm máy càng thiếu bộ nhớ → phải DỪNG và báo người chơi.
//
// Module THUẦN (không DOM, không sessionStorage) để test được bằng node. js/bootguard.js lo phần đọc/ghi
// sessionStorage và hiện hộp thoại.
//
//   starts: các mốc khởi động trước đó (ms). Có thể là rác/không phải mảng → coi như [].
//   Giữ các mốc nằm trong (nowMs − WINDOW_MS, nowMs] (bỏ mốc quá cũ, mốc ở tương lai, phần tử không phải số),
//   thêm nowMs, rồi báo loop khi số mốc mới ≥ MAX.
export const RELOAD_LOOP = Object.freeze({ MAX: 3, WINDOW_MS: 180000, STABLE_MS: 120000, KEY: 'hp3d.boots' });

export function recordBoot(starts, nowMs, opts = RELOAD_LOOP) {
  const max = opts && Number.isFinite(opts.MAX) ? opts.MAX : RELOAD_LOOP.MAX;
  const windowMs = opts && Number.isFinite(opts.WINDOW_MS) ? opts.WINDOW_MS : RELOAD_LOOP.WINDOW_MS;
  const prev = Array.isArray(starts) ? starts : [];
  const oldest = nowMs - windowMs;   // (nowMs − WINDOW_MS, nowMs] — mốc ĐÚNG bằng oldest bị loại
  const kept = prev.filter((t) => typeof t === 'number' && Number.isFinite(t) && t > oldest && t <= nowMs);
  const next = kept.concat(nowMs);   // mảng MỚI — không bao giờ sửa mảng người gọi
  return { starts: next, loop: next.length >= max };
}

// D0-12 fix (C-3): KHÔNG phải lần "khởi động" nào cũng là dấu hiệu thiếu bộ nhớ. Người chơi tự bấm một liên kết
// cùng tab (đổi chất lượng, mở trang chính sách rồi quay lại) cũng làm cả trang nạp lại. bootguard.js ghi mốc
// Date.now() vào sessionStorage NGAY LÚC BẤM (trước khi trang cũ bị gỡ); lượt nạp kế đọc mốc đó: còn ≤ 15 giây thì
// đây là điều hướng CÓ Ý ĐỊNH — không tính vào bộ đếm vòng lặp. Mốc cũ/rác/thiếu → vẫn tính như trước.
// Tách THUẦN để test bằng node (không DOM, không sessionStorage): raw là chuỗi/whatever đọc từ khoá.
export const NAV_INTENT_KEY = 'hp3d.navIntent';
export const NAV_INTENT_MS = 15000;

export function intentFresh(raw, nowMs) {
  if (raw == null || !Number.isFinite(nowMs)) return false;
  const at = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(at) || at <= 0) return false;
  const age = nowMs - at;              // mốc ở TƯƠNG LAI (đồng hồ bị chỉnh) không được coi là ý định
  return age >= 0 && age <= NAV_INTENT_MS;
}
