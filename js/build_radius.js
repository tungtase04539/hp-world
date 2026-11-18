// ============ BÁN KÍNH DỰNG THẾ GIỚI (giai đoạn trung tâm) ============
// Module THUẦN (không import, không đụng DOM khi nạp): world.js gọi pickBuildRadius(IS_IOS, location) đúng 1 lần;
// assets.js/entrypoint dùng lại cùng hàm; test Node import trực tiếp.
//
// PC + Android: 1600 m quanh Nhà hát lớn — GIỮ NGUYÊN (chủ dự án). máy iOS (IS_IOS, mọi trình duyệt iOS = WebKit):
// bán kính nhỏ hơn vì iOS giết tab khi WebContent vượt trần bộ nhớ — đo WebKit thật (Safari macOS, bản phát hành 2,
// lite/TIER 1, solo): WebContent 3,4 GB lúc vừa nạp xong 100 % ⇒ máy iOS văng về màn chào. Số đo + lựa chọn:
// KNOWLEDGE.md mục "PHONE-I" (18/11/2026).
// KẾT QUẢ ĐO (Safari macOS, lite/TIER 1, solo, ?buildR=, đỉnh WebContent lifetime-max): 1600 → 3762 MB, 1300 → 3691,
// 1200 → 3518 (−6 %), 900 → 2839 (−25 %, đã mất Chợ Sắt/Quán). Bán kính KHÔNG phải đòn bẩy bộ nhớ chính (đỉnh là đợt
// cấp phát tạm lúc dựng, phần lớn không phụ thuộc bán kính) ⇒ iOS GIỮ 1600 (không mất nội dung); hạ xuống chỉ còn là
// một hằng số (sàn 1200 = nhỏ nhất còn giữ Quán/Chợ Sắt, NQ, Nhà hát, sân đá cầu, cầu Hoàng Văn Thụ).
//
// Máy chủ KHÔNG đổi: js/shared/constants.js BUILD_RADIUS/PLAY_RADIUS (1600/1588) là đĩa hợp lệ của máy chủ cho MỌI
// máy; iOS chỉ tự giới hạn chính nó trong đĩa nhỏ hơn (main.js clampToPlayArea, entrypoint, map2 setDestination).
export const BUILD_RADIUS_FULL = 1600;
export const BUILD_RADIUS_IOS = 1000;   // 18/11 tạm chọn 1000 m (diện tích ×0,39; NQ ~340 m, Chợ Sắt, Nhà hát trong vùng) — chờ số đo Safari để chốt
// QA: ?qa=1&buildR=<m> chỉ trên máy dev (localhost/127.0.0.1/[::1]/*.localhost) — đo bộ nhớ nhiều bán kính bằng 1 bản dựng.
export const QA_BUILD_R_MIN = 400;

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\]|[a-z0-9.-]+\.localhost)$/i;

export function pickBuildRadius(ios, loc) {
  try {
    const q = new URLSearchParams(loc && loc.search || '');
    const v = Number(q.get('buildR'));
    if (q.get('qa') === '1' && LOCAL_HOST.test(String(loc && loc.hostname || '')) && Number.isFinite(v)
      && v >= QA_BUILD_R_MIN && v <= BUILD_RADIUS_FULL) return Math.round(v);
  } catch (e) { }
  return ios ? BUILD_RADIUS_IOS : BUILD_RADIUS_FULL;
}

// Vùng chơi = BUILD_RADIUS − 12 (main.js PLAY_RADIUS) — cùng công thức ở mọi nơi.
export const playRadiusOf = (buildRadius) => buildRadius - 12;
