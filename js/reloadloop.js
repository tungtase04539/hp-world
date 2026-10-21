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
