// js/shared/benches.js — ghế đá / bàn trà đá công cộng (DOT1_SPEC D1-5). Dữ liệu THUẦN (không three, không DOM):
// server, client, test đều nạp được. 16 ghế = 2 ghế × 8 khu SPAWNS; mỗi khu 1 ghế đá 'stone' (3 chỗ) + 1 bàn trà đá
// 'tea' (bàn thấp + 4 ghế nhựa đẩu). Chỗ ngồi [dx, dz] là toạ độ CỤC BỘ (x = phải, z = trước theo yaw của ghế).
// Nguồn chọn vị trí: dữ liệu bản đồ hiện tại (ROADS_DT/RB/LANDMARK_POLY) tại các chỗ đông người thật quanh điểm
// xuất hiện — kè hồ Tam Bạc, vườn hoa Nhà hát lớn, cổng chợ Sắt, sân Ga, phố Lạch Tray, cổng chùa Hàng, Nhà thờ lớn —
// KHÔNG chụp ảnh được trong môi trường chạy. server/test/shared_benches.test.js kiểm lại toàn bộ trên bản đồ hiện tại:
// đất, ngoài lòng đường (> roadHW + 0,5 m), ngoài nhà thật ≥ 1,5 m, ngoài footprint địa danh ≥ 1,5 m, không trên cầu
// nâng, cách điểm SPAWNS ≤ 150 m, các ghế cách nhau ≥ 8 m.

export const BENCH_SEATS_MAX = 4;

// Ghế đá: mặt đá + 2 chân, 3 chỗ ngồi cách nhau 0,7 m. Bàn trà đá: 4 ghế đẩu quanh bàn thấp.
const STONE = Object.freeze([Object.freeze([-0.7, 0]), Object.freeze([0, 0]), Object.freeze([0.7, 0])]);
const TEA = Object.freeze([
  Object.freeze([-0.62, -0.62]), Object.freeze([0.62, -0.62]),
  Object.freeze([-0.62, 0.62]), Object.freeze([0.62, 0.62]),
]);

function bench(id, place, kind, x, z, yaw) {
  return Object.freeze({ id, place, kind, x, z, yaw, seats: kind === 'tea' ? TEA : STONE });
}

export const BENCHES = Object.freeze([
  bench('opera-stone', 'opera', 'stone', -23.49, 102.87, -1.438),
  bench('opera-tea', 'opera', 'tea', 17.6, 68.57, -2.892),
  bench('buudien-stone', 'buudien', 'stone', -31.14, -674.82, -2.784),
  bench('buudien-tea', 'buudien', 'tea', -41.7, -688.81, 0.357),
  bench('tambac-stone', 'tambac', 'stone', -939.67, 345.03, 0.199),
  bench('tambac-tea', 'tambac', 'tea', -878.33, 333, 0.199),
  bench('chosat-stone', 'chosat', 'stone', -1151.05, 142.13, -2.542),
  bench('chosat-tea', 'chosat', 'tea', -1153.39, 129.86, 0.6),
  bench('ga-stone', 'ga', 'stone', 553.8, 119.82, -0.836),
  bench('ga-tea', 'ga', 'tea', 557.6, 140.9, 1.773),
  bench('lachtray-stone', 'lachtray', 'stone', 968.62, 1134.29, -2.718),
  bench('lachtray-tea', 'lachtray', 'tea', 973.7, 1163.97, -1.157),
  bench('chuahang-stone', 'chuahang', 'stone', -665.97, 1079.16, -1.698),   // Opus: dời 4,5 m dọc vỉa hè — chỗ cũ trùng xe máy đỗ (ảnh P6)
  bench('chuahang-tea', 'chuahang', 'tea', -662.33, 1161.47, -1.522),
  bench('nhatho-stone', 'nhatho', 'stone', -148.55, -379.85, -1.571),
  bench('nhatho-tea', 'nhatho', 'tea', -156.7, -371.6, 1.571),            // Opus: dời 1,6 m — ghế đẩu trùng xe máy đỗ (ảnh P6)
].map((b) => Object.freeze(b)));

// Chỗ ngồi (cục bộ) → toạ độ thế giới. Xoay quanh trục Y theo yaw như three.js: local +Z → (sin, cos).
// `seat` là cặp [dx, dz] trong b.seats; nhận cả CHỈ SỐ chỗ ngồi cho tiện. Sai → null.
export function benchSeatWorld(i, seat) {
  const b = BENCHES[i];
  if (!b || !Number.isInteger(i)) return null;
  const s = Number.isInteger(seat) ? b.seats[seat] : seat;
  if (!Array.isArray(s) || s.length < 2 || !Number.isFinite(s[0]) || !Number.isFinite(s[1])) return null;
  const c = Math.cos(b.yaw), sn = Math.sin(b.yaw);
  return { x: b.x + s[0] * c + s[1] * sn, z: b.z - s[0] * sn + s[1] * c, yaw: b.yaw };
}

// Chỗ ngồi gần (x, z) nhất trong bán kính r (mét). Trả { i, seat, d } hoặc null. `seat` = chỉ số trong ghế.
export function nearestBench(x, z, r = 3) {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(r) || r < 0) return null;
  let best = null, bestD = r;
  for (let i = 0; i < BENCHES.length; i++) {
    const seats = BENCHES[i].seats;
    for (let k = 0; k < seats.length; k++) {
      const p = benchSeatWorld(i, seats[k]);
      const d = Math.hypot(p.x - x, p.z - z);
      if (d <= bestD) { bestD = d; best = { i, seat: k, d }; }
    }
  }
  return best;
}
