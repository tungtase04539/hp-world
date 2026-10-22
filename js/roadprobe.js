// roadprobe.js — DÒ MẶT ĐƯỜNG (Đợt 1 D1-4, spec §2.11): lòng đường / vỉa hè / cấp phố / ổ gà tất định.
// ESM thuần, KHÔNG three/DOM, KHÔNG import terrain (terrain kéo theo mapdata + dựng chỉ mục cả thành phố).
// Nguồn DUY NHẤT cho bề rộng lòng/vỉa và cao độ mặt là js/xsection.js (ROAD_HW, SIDEWALK_W, ROAD_TOP, SIDEWALK_TOP).
//
// Cách làm (hợp đồng §2.11):
//   • Dựng MỘT LẦN lưới đều cạnh `cell` m (mặc định 16): mỗi ô giữ chỉ số các ĐOẠN tim đường cắt qua ô đó.
//   • probe.at(x, z): duyệt ô chứa điểm + 8 ô lân cận, lấy đoạn tim gần nhất → kind/top/cls/d.
//     "Đường trên cầu nâng" (ELEVATED_RI của terrain.js) không nằm trong lưới vì người gọi truyền chỉ số way
//     qua opts.skip (terrain giữ ELEVATED_RI; roadprobe không import terrain).
//   • Ổ gà: tâm băm từ ô 8 m × 8 m cố định, số nguyên + Math.imul → CÙNG kết quả trên mọi máy, không Math.random.
//     Chỉ trên phố cấp r/w/h, bán kính 0,25–0,5 m, sâu 0,03–0,06 m, mật độ ~1 ổ/40 m làn.
import { ROAD_TOP, SIDEWALK_TOP, roadHW, sidewalkW } from './xsection.js';

const CLASSES = new Set(['p', 's', 't', 'r', 'w', 'h']);
const MINOR = new Set(['r', 'w', 'h']);   // chỉ phố nhỏ/ngõ mới có ổ gà (spec §0.1 "Ổ gà")
const PCELL = 8;                          // ô băm ổ gà 8 m × 8 m — CỐ ĐỊNH, không theo opts.cell
// Mỗi ô 8 m mà TIM phố nhỏ đi qua có 1/5 cơ hội có ổ. Tim phố cắt ~1 ô/8 m (phố thẳng) đến
// ~1 ô/11,3 m (phố chéo 45°) → ~1 ổ/40–56 m làn, trung bình ~1/45 m (spec §0.1 ghi ~1/40).
const PHOLE_P = 0.2;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

// Băm số nguyên 2 chiều → uint32 (cùng họ với citygen hh/herokit hh trong repo).
function hash2(a, b, s) {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul(((b | 0) + 0x7f4a7c15) | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35);
  h ^= h >>> 13;
  return (h ^ (s | 0)) >>> 0;
}
const hash01 = (a, b, s) => hash2(a, b, s) / 4294967296;   // [0, 1)

const clsOf = (way) => {
  const c = way && way.c;
  return CLASSES.has(c) ? c : 'r';                          // xsection coi cấp lạ là 'r'
};

// Bình phương khoảng cách điểm → đoạn (kẹp t vào [0,1]); dùng chung cho tìm gần nhất.
function d2seg(x, z, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - x1) * dx + (z - z1) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x - (x1 + dx * t), ez = z - (z1 + dz * t);
  return ex * ex + ez * ez;
}

export function createRoadProbe(roads, opts = {}) {
  const list = roads || [];
  const o = opts || {};
  const cell = Number.isFinite(o.cell) && o.cell > 0 ? o.cell : 16;
  const skip = o.skip || null;
  const skipped = (way, i) => {
    if (!skip) return false;
    if (typeof skip === 'function') return !!skip(way, i);
    if (typeof skip.has === 'function') return skip.has(i) || skip.has(way);
    if (typeof skip.includes === 'function') return skip.includes(i) || skip.includes(way);
    return false;
  };

  // ---- Đoạn tim đường (mảng song song, không cấp phát object mỗi đoạn) ----
  const segX1 = [], segZ1 = [], segX2 = [], segZ2 = [];
  const segHW = [], segSW = [], segCls = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

  for (let wi = 0; wi < list.length; wi++) {
    const way = list[wi];
    if (!way || !way.pts || way.pts.length < 2 || skipped(way, wi)) continue;
    const hw = roadHW(way), sw = sidewalkW(way), cls = clsOf(way);
    const pts = way.pts;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      if (!a || !b) continue;
      const x1 = +a[0], z1 = +a[1], x2 = +b[0], z2 = +b[1];
      if (!Number.isFinite(x1) || !Number.isFinite(z1) || !Number.isFinite(x2) || !Number.isFinite(z2)) continue;
      segX1.push(x1); segZ1.push(z1); segX2.push(x2); segZ2.push(z2);
      segHW.push(hw); segSW.push(sw); segCls.push(cls);
      if (x1 < minX) minX = x1; if (x1 > maxX) maxX = x1;
      if (x2 < minX) minX = x2; if (x2 > maxX) maxX = x2;
      if (z1 < minZ) minZ = z1; if (z1 > maxZ) maxZ = z1;
      if (z2 < minZ) minZ = z2; if (z2 > maxZ) maxZ = z2;
    }
  }

  // ---- Lưới đều: ô (cx, cz) → mảng chỉ số đoạn cắt ô ----
  const segCount = segX1.length;
  const grid = new Map();
  let gx0 = 0, gz0 = 0, gw = 0, gh = 0;
  if (segCount > 0) {
    gx0 = Math.floor(minX / cell);
    gz0 = Math.floor(minZ / cell);
    gw = Math.floor(maxX / cell) - gx0 + 1;
    gh = Math.floor(maxZ / cell) - gz0 + 1;
    for (let si = 0; si < segCount; si++) {
      const cx1 = Math.floor(Math.min(segX1[si], segX2[si]) / cell) - gx0;
      const cx2 = Math.floor(Math.max(segX1[si], segX2[si]) / cell) - gx0;
      const cz1 = Math.floor(Math.min(segZ1[si], segZ2[si]) / cell) - gz0;
      const cz2 = Math.floor(Math.max(segZ1[si], segZ2[si]) / cell) - gz0;
      for (let cz = cz1; cz <= cz2; cz++) {
        const row = cz * gw;
        for (let cx = cx1; cx <= cx2; cx++) {
          const key = row + cx;
          const arr = grid.get(key);
          if (arr === undefined) grid.set(key, [si]);
          else arr.push(si);
        }
      }
    }
  }

  // Đoạn có thể nằm trong nhiều ô của vùng 3×3 → mỗi truy vấn chỉ đo mỗi đoạn một lần.
  const seen = new Int32Array(segCount);
  let stamp = 0;
  const near = { si: -1, d: 0 };   // kết quả tạm của nearest() — không cấp phát

  // Đoạn tim gần nhất trong ô chứa điểm + 8 ô lân cận. null = không có đoạn nào.
  function nearest(x, z) {
    if (gw === 0) return null;
    const qx = Math.floor(x / cell), qz = Math.floor(z / cell);
    const cx = qx - gx0, cz = qz - gz0;
    if (cx < -1 || cx > gw || cz < -1 || cz > gh) return null;   // ngoài vùng 3×3 quanh lưới
    stamp++;
    if (stamp > 0x7ffffffe) { seen.fill(0); stamp = 1; }
    let best2 = Infinity, bestSi = -1;
    for (let dz = -1; dz <= 1; dz++) {
      const bz = cz + dz;
      if (bz < 0 || bz >= gh) continue;
      const row = bz * gw;
      for (let dx = -1; dx <= 1; dx++) {
        const bx = cx + dx;
        if (bx < 0 || bx >= gw) continue;
        const arr = grid.get(row + bx);
        if (arr === undefined) continue;
        for (let k = 0; k < arr.length; k++) {
          const si = arr[k];
          if (seen[si] === stamp) continue;
          seen[si] = stamp;
          const d2 = d2seg(x, z, segX1[si], segZ1[si], segX2[si], segZ2[si]);
          if (d2 < best2) { best2 = d2; bestSi = si; }
        }
      }
    }
    if (bestSi < 0) return null;
    near.si = bestSi;
    near.d = Math.sqrt(best2);
    return near;
  }

  // ---- Dò mặt đường ----
  function at(x, z) {
    const n = nearest(x, z);
    if (n === null) return { kind: 'none', top: 0, cls: null, d: Infinity };
    const si = n.si, d = n.d;
    if (d <= segHW[si]) return { kind: 'road', top: ROAD_TOP, cls: segCls[si], d };
    if (d <= segHW[si] + segSW[si]) return { kind: 'sidewalk', top: SIDEWALK_TOP, cls: segCls[si], d };
    return { kind: 'none', top: 0, cls: null, d };
  }

  // ---- Ổ gà tất định ----
  // Một ô PCELL × PCELL sinh TỐI ĐA một ổ (hoặc không). Ô chỉ sinh ổ khi TIM một phố nhỏ đi qua ô;
  // tâm = điểm tim gần tâm ô + lệch dọc/lệch ngang CÓ BĂM, nên ổ luôn NẰM TRÊN mặt đường và
  // không phụ thuộc việc điểm băm rơi vào đâu trong ô (phố hẹp vẫn có ổ đều).
  function potholeOfCell(cx, cz) {
    if (hash01(cx, cz, 0x51ed2701) >= PHOLE_P) return null;
    const ccx = (cx + 0.5) * PCELL, ccz = (cz + 0.5) * PCELL;   // tâm ô
    const n = nearest(ccx, ccz);
    if (n === null || !MINOR.has(segCls[n.si])) return null;
    const si = n.si, hw = segHW[si];
    const x1 = segX1[si], z1 = segZ1[si];
    const dx = segX2[si] - x1, dz = segZ2[si] - z1;
    const l2 = dx * dx + dz * dz;
    if (!(l2 > 0)) return null;
    const len = Math.sqrt(l2);
    let t = ((ccx - x1) * dx + (ccz - z1) * dz) / l2;
    t = clamp(t, 0, 1);
    // Điểm tim gần tâm ô phải nằm TRONG ô → ô này thật sự có tim phố đi qua (mỗi ô tối đa 1 ổ).
    const bx = cx * PCELL, bz = cz * PCELL;
    const qx = x1 + dx * t, qz = z1 + dz * t;
    if (qx < bx || qx >= bx + PCELL || qz < bz || qz >= bz + PCELL) return null;
    const along = (hash01(cx, cz, 0x2c1b3c6d) * 2 - 1) * PCELL * 0.4;   // lệch dọc ±3,2 m
    t = clamp(t + along / len, 0, 1);
    const nx = -dz / len, nz = dx / len;
    const lat = (hash01(cx, cz, 0x85ebca6b) * 2 - 1) * hw * 0.7;        // lệch ngang ≤ 70 % nửa lòng
    return {
      x: x1 + dx * t + nx * lat,
      z: z1 + dz * t + nz * lat,
      r: 0.25 + hash01(cx, cz, 0xc2b2ae35) * 0.25,
      depth: 0.03 + hash01(cx, cz, 0x27d4eb2f) * 0.03,
    };
  }

  // Độ sâu ổ gà tại (x, z), mét. 0 khi không phải lòng phố nhỏ hoặc không có ổ.
  function pothole(x, z) {
    const here = at(x, z);
    if (here.kind !== 'road' || !MINOR.has(here.cls)) return 0;
    const cx = Math.floor(x / PCELL), cz = Math.floor(z / PCELL);
    let depth = 0;
    // Tâm ổ có thể lệch sang ô bên (chiếu vào lòng phố) nên duyệt 3×3 ô như lưới đường.
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const ph = potholeOfCell(cx + dx, cz + dz);
        if (ph === null || ph.depth <= depth) continue;
        const ex = x - ph.x, ez = z - ph.z;
        if (ex * ex + ez * ez <= ph.r * ph.r) depth = ph.depth;
      }
    }
    return depth;
  }

  // Các ổ gà có TÂM trong bán kính r quanh (x, z) → ghi vào out [{x, z, r, depth}], trả SỐ ổ.
  // D1-23 vẽ tối đa 64 vệt quanh người chơi (2 lần/s) nên quét thêm 1 ô mỗi phía (tâm ổ lệch ô).
  function potholesNear(x, z, r, out) {
    const dst = out || [];
    dst.length = 0;
    if (gw === 0 || !(r > 0)) return 0;
    const cx = Math.floor(x / PCELL), cz = Math.floor(z / PCELL);
    const span = Math.ceil(r / PCELL) + 1;
    const rr = r * r;
    let count = 0;
    for (let dz = -span; dz <= span; dz++) {
      for (let dx = -span; dx <= span; dx++) {
        const ph = potholeOfCell(cx + dx, cz + dz);
        if (ph === null) continue;
        const ex = x - ph.x, ez = z - ph.z;
        if (ex * ex + ez * ez > rr) continue;
        // Chỉ trả ổ mà TÂM thật sự nằm trên lòng phố nhỏ (khớp điều kiện của pothole(); tránh
        // vẽ một vệt mà pothole() tại đúng tâm lại trả 0 ở ngã ba với phố chính).
        const here = at(ph.x, ph.z);
        if (here.kind !== 'road' || !MINOR.has(here.cls)) continue;
        dst.push({ x: ph.x, z: ph.z, r: ph.r, depth: ph.depth });
        count++;
      }
    }
    return count;
  }

  return { at, pothole, potholesNear };
}
