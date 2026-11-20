import { cvh2Enabled } from './cvh2_flag.js';
const CVH2_ON = cvh2Enabled();
// js/lm/registry.js — BẢNG ĐĂNG KÝ LMPROC (chỉ import cờ đồng bộ: assets.js đọc ĐỒNG BỘ lúc nạp module, trước PRELOAD_HINT và trước khi
// world.js gọi registerModel/placeGLB). js/lm/index.js re-export LM_MODULES và dựng theo lmActiveList().
//
// URL (A/B, QA): ?lmproc=off (tắt hết — y hệt trước LMPROC, mọi GLB Meshy như cũ) · ?lmproc=only:baotang,nhatho · ?lmproc=dummy
// (module kiểm hạ tầng _dummy.js thay chỗ Triển lãm) · ?lmproc=dummy:<tên> (_dummy.js dựng vào khung <tên> — với tên có
// LM_REPLACES thì GLB đó KHÔNG nạp: kiểm cơ chế thay GLB; KHÔNG phát hành) · ?lmproc=dummy2:<tên> (như trên với bảng mẫu kit đợt 2
// _dummy2.js) · ?lmproc=all (mặc định = các dòng khác null, trừ LM_OPT_IN; dùng only: để nghiệm thu các dòng đó).

// ===== REGISTRY — MỘT DÒNG MỖI ĐỊA DANH: tệp builder trong js/lm/ hoặc null (chưa dựng ⇒ giữ cách cũ). Mỗi agent chỉ sửa dòng
// của mình (không xung đột gộp). =====
export const LM_MODULES = {
  hoanbien: 'hoanbien.js',
  baotang: 'baotang.js',    // Bảo tàng Hải Phòng (66 Điện Biên Phủ) — key cũ 'museum'
  dennghe: 'dennghe.js',    // Đền Nghè (thờ Nữ tướng Lê Chân)
  dentamky: 'dentamky.js',   // Đền Tam Kỳ
  dinhhk: 'dinhhk.js',     // Đình Hàng Kênh
  lechan: 'lechan.js',   // Tượng đài Nữ tướng Lê Chân + quảng trường (tượng điêu khắc thủ tục + bệ + bục + sân, 22/10)
  quanhoa: 'quanhoa.js',    // Quán Hoa (dải phố hoa)
  thptnq: 'thptnq.js',     // THPT Ngô Quyền (cổng + khuôn viên)
  trienlam: 'trienlam.js',   // Trung tâm Triển lãm và Mỹ thuật
  // ĐỢT 2 (23/10/2026): thay GLB Meshy ĐANG DÙNG — bật dòng (null → '<tên>.js') là GLB ở LM_REPLACES thôi nạp
  nhatho: 'nhatho.js', // Nhà thờ chính tòa — key 'cathedral' (THAY assets/nhatho.glb, 23/10)
  buudien: 'buudien.js',     // Bưu điện trung tâm — key 'postoffice' (thay assets/buudien.glb — LM_REPLACES)
  ga: 'ga.js',       // Ga Hải Phòng — key 'station_bldg' (đợt 2: sảnh đồng hồ + 2 cánh vòm, thay ga.glb + lm_station_wings)
  chuahang: 'chuahang.js',    // Chùa Dư Hàng — key 'chuahang' (thay assets/chuahang.glb + khối thủ tục 'lm_chuahang')
  nhnn: 'nhnn.js',   // Ngân hàng Nhà nước — key 'nhnn'
  nhahat: 'nhahat.js',   // Nhà hát lớn — key 'opera' (thay assets/nhahat.glb; chân dung Bác + băng rôn chữ chuẩn dựng lại trong module)
  svd_lachtray: 'svd_lachtray.js',
  ubnd: 'ubnd.js',
  rap78: 'rap78.js',
  thcsnq: 'thcsnq.js',
  thcstp: 'thcstp.js',
  bvviettiep: 'bvviettiep.js',
  nhaken: 'nhaken.js',
  ...(CVH2_ON ? { viettiep: 'viettiep.js', cvhkhu: 'cvhkhu.js' } : {}),
  gear_kiosk: 'gear_kiosk.js', // ACTGEAR3 — quầy tạm cạnh cổng công trường Chợ Sắt
};

// Các khung mới giao frustum C1–C8; chờ duyệt cảnh Gate B, chỉ bật bằng qa=1&lmproc=only:<keys>.
export const LM_OPT_IN = Object.freeze(['ubnd', 'rap78', 'thcsnq', 'thcstp', 'bvviettiep']);

// ===== GLB MESHY mà module THAY HẲN (khi module đang bật): assets.js không preload/đăng ký (cả bản lite), world.js không đặt
// va chạm/lmMasses theo viền GLB (lmSolidGLB). Biển tên địa danh, khối thủ tục phụ ngoài GLB, sân, cây GIỮ — module tự gỡ bằng
// suppress (gợi ý trong js/lm/index.js TARGETS). Muốn giữ GLB khi bật module (vd chỉ dựng phần phụ) ⇒ xoá dòng ở đây. =====
export const LM_REPLACES = {
  nhatho: 'assets/nhatho.glb',
  buudien: 'assets/buudien.glb',
  ga: 'assets/ga.glb',
  chuahang: 'assets/chuahang.glb',
  nhnn: 'assets/nhnn.glb',
  nhahat: 'assets/nhahat.glb',
};

// A11: trần cứng cho hình học module (kể cả band near). Calls = số mesh thật
// trước freezeStatic, không trừ material flat. Băng rôn A10 tính riêng.
export const LM_BUDGETS = Object.freeze({
  hoanbien: { 3: 14000, 1: 5000, calls: 6 },
  nhaken: { 3: 6000, 1: 2200, calls: 6 },
  svd_lachtray: { 3: 15535, 1: 3647, calls: 5 },
  nhnn: { 3: 45000, 1: 16000, calls: 5 },
  // INTEG2: owner 19/11 windows per photos (NQWIN2 timing +0.15 ms worst) on top of the campus shell fixes; T1 12559 + 150, T3 32238 + 500, 6 -> 8 calls (inward boundary material, opening atlas).
  // NQEND1 A+B: +213 T1 / +383 T3; measured 12772/32621, caps = measured +150/+500.
  // NQROOMS2 A-D: +2370 T1 / +2212 T3; measured 15142/34833, caps = measured +150/+500.
  // D6CORE1: owner 20/11: D6 corridor section and central stair; +578 T1 / +812 T3; measured 15720/35645, caps = measured +150/+500.
  thptnq: { 3: 36145, 1: 15870, calls: 8 },
  quanhoa: { 3: 10000, 1: 4000, calls: 6 },
  nhahat: { 3: 24000, 1: 9000, calls: 9 },
  ga: { 3: 24000, 1: 13000, calls: 6 },
  baotang: { 3: 39263, 1: 12274, calls: 7 },
  dennghe: { 3: 16156, 1: 8713, calls: 5 },
  dentamky: { 3: 12603, 1: 6505, calls: 7 },
  dinhhk: { 3: 23939, 1: 9162, calls: 7 },
  lechan: { 3: 24583, 1: 6048, calls: 7 },
  trienlam: { 3: 22460, 1: 7775, calls: 7 },
  nhatho: { 3: 35185, 1: 14256, calls: 8 },
  buudien: { 3: 14564, 1: 7381, calls: 7 },
  chuahang: { 3: 34775, 1: 12347, calls: 7 },
  ubnd: { 3: 5623, 1: 4160, calls: 7 },
  rap78: { 3: 63, 1: 63, calls: 4 },
  thcsnq: { 3: 2048, 1: 768, calls: 6 },
  thcstp: { 3: 105, 1: 105, calls: 5 },
  bvviettiep: { 3: 2984, 1: 2595, calls: 7 },
  ...(CVH2_ON ? {
    viettiep: { 3: 9000, 1: 3500, calls: 6 },
    cvhkhu: { 3: 18000, 1: 6500, calls: 6 },
  } : {}),
  gear_kiosk: { 3: 650, 1: 92, calls: 4 }, // measured 616/88 (ACTGEAR3 art pass) + five percent, no global cap increase
});
export const LM_TOTAL_BUDGETS = Object.freeze({ 3: 340000, 1: 142000 });

import { qaAllowed } from '../qagate.js';
export const LM_FLAG = (() => { try { return qaAllowed() ? new URLSearchParams(location.search).get('lmproc') || '' : ''; } catch (e) { return ''; } })();
// ?lmproc=dummy:<tên> ⇒ tên được _dummy.js dựng (khung + TARGETS của <tên>, không phải target 'trienlam' của module);
// ?lmproc=dummy2:<tên> ⇒ _dummy2.js (bảng mẫu thành phần kit đợt 2: gothic, mansard, đồng hồ, cột đôi, tam quan…)
const _dm = /^dummy(2?):(.+)$/.exec(LM_FLAG);
export const LM_DUMMY_AT = _dm ? _dm[2] : null;
const LM_DUMMY_FILE = _dm && _dm[1] ? '_dummy2.js' : '_dummy.js';

// [[tên, tệp]] các module ĐANG BẬT theo URL
export function lmActiveList() {
  if (LM_FLAG === 'off') return [];
  const list = Object.entries(LM_MODULES).filter(([, f]) => f);
  if (LM_FLAG.startsWith('only:')) { const want = new Set(LM_FLAG.slice(5).split(',')); return list.filter(([n]) => want.has(n)); }
  const defaults = list.filter(([n]) => !LM_OPT_IN.includes(n));
  if (LM_FLAG === 'dummy') return [...defaults.filter(([n]) => n !== 'trienlam'), ['trienlam', '_dummy.js']];
  if (LM_DUMMY_AT && !LM_OPT_IN.includes(LM_DUMMY_AT)
    && (CVH2_ON || !['viettiep', 'cvhkhu'].includes(LM_DUMMY_AT))) return [...defaults.filter(([n]) => n !== LM_DUMMY_AT), [LM_DUMMY_AT, LM_DUMMY_FILE]];
  return defaults;
}

// URL GLB bị module đang bật thay (bản gốc 'assets/x.glb'; bản lite assets_lite/x.glb chỉ nạp qua registerModel ⇒ cùng bị chặn)
export const LM_REPLACED = new Set(lmActiveList().map(([n]) => LM_REPLACES[n]).filter(Boolean));
export const lmReplaced = (url) => LM_REPLACED.has(url);
