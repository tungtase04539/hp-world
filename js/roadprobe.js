// roadprobe.js — DÒ MẶT ĐƯỜNG (Đợt 1 D1-4, spec §2.11): lòng đường / vỉa hè / cấp phố / ổ gà tất định.
// ESM thuần, KHÔNG three/DOM, KHÔNG import terrain (terrain kéo theo mapdata + dựng chỉ mục cả thành phố).
// Nguồn DUY NHẤT cho bề rộng lòng/vỉa và cao độ mặt là js/xsection.js (ROAD_HW, SIDEWALK_W, ROAD_TOP, SIDEWALK_TOP).
//
// Cách làm (hợp đồng §2.11):
//   • Dựng MỘT LẦN lưới đều cạnh `cell` m (mặc định 16): mỗi ô giữ các đoạn trong vùng 3×3 quanh nó.
//   • probe.at(x, z): một tra cứu ô, lấy đoạn tim gần nhất → kind/top/cls/d.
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

const clsOf = (way) => {
  const c = way && way.c;
  return CLASSES.has(c) ? c : 'r';                          // xsection coi cấp lạ là 'r'
};

// Bình phương khoảng cách điểm → đoạn (kẹp t vào [0,1]); dùng chung cho tìm gần nhất.
function d2seg(x, z, x1, z1, dx, dz, l2) {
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
  const segHW = [], segSW = [], segCls = [], segMinor = [];
  // Segment geometry is immutable. Hoist these operations out of every
  // candidate distance test, retaining division (not a rounded reciprocal).
  const segDX = [], segDZ = [], segL2 = [];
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
      segMinor.push(MINOR.has(cls));
      const dx = x2 - x1, dz = z2 - z1;
      segDX.push(dx); segDZ.push(dz); segL2.push(dx * dx + dz * dz);
      if (x1 < minX) minX = x1; if (x1 > maxX) maxX = x1;
      if (x2 < minX) minX = x2; if (x2 > maxX) maxX = x2;
      if (z1 < minZ) minZ = z1; if (z1 > maxZ) maxZ = z1;
      if (z2 < minZ) minZ = z2; if (z2 > maxZ) maxZ = z2;
    }
  }

  // Materialize the 3×3 neighbourhood once, instead of nine Map lookups plus
  // per-query duplicate stamps. Each segment occurs once in a query bucket.
  const segCount = segX1.length;
  const grid = new Map();
  const segCX1 = new Int32Array(segCount), segCZ1 = new Int32Array(segCount);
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
      segCX1[si] = cx1; segCZ1[si] = cz1;
      for (let cz = cz1 - 1; cz <= cz2 + 1; cz++) {
        const row = (cz + 1) * (gw + 2);
        for (let cx = cx1 - 1; cx <= cx2 + 1; cx++) {
          const key = row + cx + 1;
          const arr = grid.get(key);
          if (arr === undefined) grid.set(key, [si]);
          else arr.push(si);
        }
      }
    }
    // Store each bucket in the original row-major 3x3 tie order once. A road
    // vertex (common for navigation/accepted poses) can then stop at distance
    // zero without rescanning all crossing candidates to resolve ties.
    const counts = new Int32Array(9), offsets = new Int32Array(9), scratch = [];
    for (const [key, arr] of grid) {
      const cz = Math.floor(key / (gw + 2)) - 1, cx = key % (gw + 2) - 1;
      // The first occupied cell is one of only nine neighbours. Stable
      // counting sort avoids comparator closures and O(n log n) build work.
      counts.fill(0);
      for (let i = 0; i < arr.length; i++) {
        const si = arr[i], rank = Math.max(segCZ1[si] - cz + 1, 0) * 3 + Math.max(segCX1[si] - cx + 1, 0);
        counts[rank]++;
      }
      offsets[0] = 0;
      for (let i = 1; i < 9; i++) offsets[i] = offsets[i - 1] + counts[i - 1];
      for (let i = 0; i < arr.length; i++) {
        const si = arr[i], rank = Math.max(segCZ1[si] - cz + 1, 0) * 3 + Math.max(segCX1[si] - cx + 1, 0);
        scratch[offsets[rank]++] = si;
      }
      for (let i = 0; i < arr.length; i++) arr[i] = scratch[i];
    }
  }

  const near = { si: -1, d: 0 };   // kết quả tạm của nearest() — không cấp phát

  // Đoạn tim gần nhất trong ô chứa điểm + 8 ô lân cận. null = không có đoạn nào.
  function nearest(x, z) {
    if (gw === 0) return null;
    const qx = Math.floor(x / cell), qz = Math.floor(z / cell);
    const cx = qx - gx0, cz = qz - gz0;
    if (cx < -1 || cx > gw || cz < -1 || cz > gh) return null;   // ngoài vùng 3×3 quanh lưới
    const arr = grid.get((cz + 1) * (gw + 2) + cx + 1);
    if (arr === undefined) return null;
    let best2 = Infinity, bestSi = -1;
    for (let k = 0; k < arr.length; k++) {
      const si = arr[k];
      const d2 = d2seg(x, z, segX1[si], segZ1[si], segDX[si], segDZ[si], segL2[si]);
      if (d2 < best2) { best2 = d2; bestSi = si; }
      if (d2 === 0) break; // ordered ties + the distance lower bound make this exact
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
  // Geometry is immutable for the life of a probe. Cache both holes and empty
  // cells in a bounded, direct-mapped numeric table (no objects on cache misses).
  // Full coordinates distinguish hash collisions, including beyond int32 range.
  const holeSlots = 2048, holeMask = holeSlots - 1;
  const holeState = new Uint8Array(holeSlots);   // 0 unknown, 1 empty, 2 hole
  const holeCX = new Float64Array(holeSlots), holeCZ = new Float64Array(holeSlots);
  const holes = new Float64Array(holeSlots * 4); // x, z, r, depth
  // Một ô PCELL × PCELL sinh TỐI ĐA một ổ (hoặc không). Ô chỉ sinh ổ khi TIM một phố nhỏ đi qua ô;
  // tâm = điểm tim gần tâm ô + lệch dọc/lệch ngang CÓ BĂM, nên ổ luôn NẰM TRÊN mặt đường và
  // không phụ thuộc việc điểm băm rơi vào đâu trong ô (phố hẹp vẫn có ổ đều).
  function potholeOfCell(cx, cz) {
    const hash = hash2(cx, cz, 0);
    // Most cells fail the density hash; do not let those evict useful geometry.
    if (((hash ^ 0x51ed2701) >>> 0) / 4294967296 >= PHOLE_P) return -1;
    const slot = hash & holeMask;
    if (holeState[slot] && holeCX[slot] === cx && holeCZ[slot] === cz) {
      return holeState[slot] === 2 ? slot * 4 : -1;
    }
    holeCX[slot] = cx; holeCZ[slot] = cz; holeState[slot] = 1;
    const ccx = (cx + 0.5) * PCELL, ccz = (cz + 0.5) * PCELL;   // tâm ô
    const n = nearest(ccx, ccz);
    if (n === null || !segMinor[n.si]) return -1;
    const si = n.si, hw = segHW[si];
    const x1 = segX1[si], z1 = segZ1[si];
    const dx = segDX[si], dz = segDZ[si], l2 = segL2[si];
    if (!(l2 > 0)) return -1;
    const len = Math.sqrt(l2);
    let t = ((ccx - x1) * dx + (ccz - z1) * dz) / l2;
    t = clamp(t, 0, 1);
    // Điểm tim gần tâm ô phải nằm TRONG ô → ô này thật sự có tim phố đi qua (mỗi ô tối đa 1 ổ).
    const bx = cx * PCELL, bz = cz * PCELL;
    const qx = x1 + dx * t, qz = z1 + dz * t;
    if (qx < bx || qx >= bx + PCELL || qz < bz || qz >= bz + PCELL) return -1;
    // hash2's salt is only a final XOR: reuse the exact unsigned base hash
    // rather than recomputing the same integer mixing four times on a miss.
    const along = ((((hash ^ 0x2c1b3c6d) >>> 0) / 4294967296) * 2 - 1) * PCELL * 0.4;   // lệch dọc ±3,2 m
    t = clamp(t + along / len, 0, 1);
    const nx = -dz / len, nz = dx / len;
    const lat = ((((hash ^ 0x85ebca6b) >>> 0) / 4294967296) * 2 - 1) * hw * 0.7;        // lệch ngang ≤ 70 % nửa lòng
    const off = slot * 4;
    holes[off] = x1 + dx * t + nx * lat;
    holes[off + 1] = z1 + dz * t + nz * lat;
    holes[off + 2] = 0.25 + ((hash ^ 0xc2b2ae35) >>> 0) / 4294967296 * 0.25;
    holes[off + 3] = 0.03 + ((hash ^ 0x27d4eb2f) >>> 0) / 4294967296 * 0.03;
    holeState[slot] = 2;
    return off;
  }

  // A moving wheel repeatedly visits the same 8m cell. Cache its immutable
  // 3x3 hole candidates too, instead of hashing/probing nine cells per wheel.
  // Copy geometry, never offsets into the separately evictable hole cache.
  // Fixed 4096 slots, at most nine holes each; complete coordinates disambiguate
  // collisions even outside int32. Count+1 distinguishes an empty cached cell.
  const querySlots = 4096, queryMask = querySlots - 1, queryStride = 9 * 4;
  const queryState = new Uint8Array(querySlots);
  const queryCX = new Float64Array(querySlots), queryCZ = new Float64Array(querySlots);
  const queryHoles = new Float64Array(querySlots * queryStride);

  // Độ sâu ổ gà tại (x, z), mét. 0 khi không phải lòng phố nhỏ hoặc không có ổ.
  function pothole(x, z) {
    const here = nearest(x, z);
    if (here === null || here.d > segHW[here.si] || !segMinor[here.si]) return 0;
    const cx = Math.floor(x / PCELL), cz = Math.floor(z / PCELL);
    const slot = hash2(cx, cz, 0x13a5b789) & queryMask, offset = slot * queryStride;
    let count;
    if (queryState[slot] && queryCX[slot] === cx && queryCZ[slot] === cz) count = queryState[slot] - 1;
    else {
      count = 0;
      // Tâm ổ có thể lệch sang ô bên (chiếu vào lòng phố).
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const ph = potholeOfCell(cx + dx, cz + dz);
          if (ph < 0) continue;
          const dest = offset + count++ * 4;
          for (let k = 0; k < 4; k++) queryHoles[dest + k] = holes[ph + k];
        }
      }
      queryCX[slot] = cx; queryCZ[slot] = cz; queryState[slot] = count + 1;
    }
    let depth = 0;
    for (let i = 0; i < count; i++) {
      const ph = offset + i * 4;
      if (queryHoles[ph + 3] <= depth) continue;
      const ex = x - queryHoles[ph], ez = z - queryHoles[ph + 1], r = queryHoles[ph + 2];
      if (ex * ex + ez * ez <= r * r) depth = queryHoles[ph + 3];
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
        if (ph < 0) continue;
        const px = holes[ph], pz = holes[ph + 1];
        const ex = x - px, ez = z - pz;
        if (ex * ex + ez * ez > rr) continue;
        // Chỉ trả ổ mà TÂM thật sự nằm trên lòng phố nhỏ (khớp điều kiện của pothole(); tránh
        // vẽ một vệt mà pothole() tại đúng tâm lại trả 0 ở ngã ba với phố chính).
        const here = nearest(px, pz);
        if (here === null || here.d > segHW[here.si] || !segMinor[here.si]) continue;
        dst.push({ x: px, z: pz, r: holes[ph + 2], depth: holes[ph + 3] });
        count++;
      }
    }
    return count;
  }

  return { at, pothole, potholesNear };
}
