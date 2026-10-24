// js/vehspots.js — XE V2: chỗ lấy xe (chủ dự án 24/10/2026, quyết định 5).
//   - Xe đạp + xe máy: ở các ĐIỂM GỬI XE sẵn có — vỉa hè 8 điểm vào thành phố (js/shared/spawns.js, đã kiểm nằm trên
//     vỉa hè phố thật, ngoài nhà) và cạnh xe máy/xích lô mặc định của world.vehicleSpawns; đặt vào chỗ trống gần nhất.
//   - Ô tô: bãi đỗ VEN ĐƯỜNG LỚN — một khoảng trống trong dải đỗ ô tô sát bó vỉa (world.props.parkedCars: tâm ở
//     curbLine − 0,95, đã được giao thông né) gần mỗi điểm vào; không chắn lòng đường, không lên vỉa hè. Ô tô thêm vào
//     cũng được nối vào danh sách xe đỗ để giao thông né như xe đỗ thật.
// vehicleRef (giữ chỗ trên máy chủ) của xe thêm ở đây là SỐ CỐ ĐỊNH theo điểm (ref 0x1000 + …), KHÔNG theo chỉ số trong danh
// sách: dải xe đỗ của props thưa hơn ở chất lượng lite (cap 1400/3600) nên khoảng trống chọn cho ô tô có thể lệch giữa máy
// full và máy lite — "ô tô của điểm k" vẫn là MỘT chỗ giữ trên máy chủ. Xe cũ của world.js giữ ref = chỉ số + 1.
// Gọi MỘT lần trước createVehicles (main.js).
import { SPAWNS } from './shared/spawns.js';

const CAR_GAP = 6.2;   // m: khoảng trống dọc bó vỉa cần cho một ô tô dài 4,6 m (+ 0,8 m mỗi đầu)

export function addRideSpawns(world) {
  const out = world.vehicleSpawns;
  if (!out || world._rideSpawns) return;
  world._rideSpawns = true;
  const free = (x, z, r) => (world.findFree ? world.findFree(x, z, r, 12) : [x, z]);
  const put = (type, x, z, heading, r, ref) => {
    const p = free(x, z, r);
    if (p && Number.isFinite(p[0])) out.push({ type, x: p[0], z: p[1], heading, ref });
  };
  const base = out.slice();   // xe mặc định của world.js (trước khi thêm)
  // 1) xe đạp ở vỉa hè các điểm vào: lệch 4,5 m dọc phố (không đứng đè lên chỗ người chơi mới xuất hiện)
  SPAWNS.forEach((s, k) => {
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
    // 1 xe đạp/điểm (xe máy: nút "gọi xe máy" riêng + xe máy mặc định) — giữ lượt vẽ thấp (đo perf A/B: mỗi xe 2 lượt)
    put('bike', s.x + fx * 4.5, s.z + fz * 4.5, s.yaw + Math.PI / 2, 0.6, 0x1100 + k * 4);
  });
  // 2) xe đạp cạnh xe mặc định trên cạn (Nhà hát lớn, Lê Chân)
  base.forEach((v, k) => {
    if (v.type !== 'motorbike' && v.type !== 'cyclo') return;
    put('bike', v.x + 2.2 * Math.cos(v.heading || 0), v.z - 2.2 * Math.sin(v.heading || 0), v.heading || 0, 0.6, 0x1200 + k);
  });
  // 3) ô tô: khoảng trống trong dải đỗ sát bó vỉa gần mỗi điểm vào (≤ 160 m)
  const P = world.props;
  const cars = (P && P.parkedCars) || [];
  if (!cars.length) return;
  const added = [], dbg = world._rideDbg = { cars: cars.length, cand: 0, clash: 0, busy: 0 };
  for (let k = 0; k < SPAWNS.length; k++) {
    const s = SPAWNS[k];
    let best = null, bd = 160 * 160;
    // chỉ xe đỗ trong 170 m quanh điểm (O(n²) trên cả 1.776 xe đỗ từng tốn ~0,5 s lúc dựng)
    const local = cars.filter((c) => Math.abs(c.x - s.x) < 170 && Math.abs(c.z - s.z) < 170);
    for (const c of local) {
      if ((c.len || 4.4) > 5.2 || (c.hw || 0.9) > 1.2 || !Number.isFinite(c.heading)) continue;   // không xe khách / xe tải
      const fx = Math.sin(c.heading), fz = Math.cos(c.heading);
      for (const dir of [1, -1]) {
        const off = (c.len || 4.4) / 2 + CAR_GAP / 2;
        const x = c.x + fx * off * dir, z = c.z + fz * off * dir;
        const d2 = (x - s.x) ** 2 + (z - s.z) ** 2;
        if (d2 >= bd) continue;
        // khoảng trống thật: không xe đỗ nào khác (kể cả ô tô vừa thêm) chồng lên đoạn CAR_GAP này
        let clash = false;
        for (const o of local) {
          if (o === c) continue;
          if (Math.hypot(o.x - x, o.z - z) < CAR_GAP / 2 + (o.len || 4.4) / 2 - 0.3) { clash = true; break; }
        }
        for (const o of added) if (Math.hypot(o.x - x, o.z - z) < 30) clash = true;
        dbg.cand++;
        if (clash) { dbg.clash++; continue; }
        if (world.isFree && !world.isFree(x, z, 0.8)) { dbg.busy++; continue; }   // cột điện / cây / nhà
        best = { x, z, heading: c.heading }; bd = d2;
      }
    }
    if (best) { added.push(best); out.push({ type: 'car', ...best, ref: 0x1000 + k }); }
  }
  // giao thông né ô tô lái được đang đỗ như mọi xe đỗ (mảng MỚI: bộ vẽ xe đỗ của props giữ mảng cũ của nó)
  if (added.length) P.parkedCars = [...cars, ...added.map((a) => ({ x: a.x, z: a.z, heading: a.heading, len: 4.6, hw: 0.9, ride: true }))];
}
