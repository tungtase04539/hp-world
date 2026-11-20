// roadnet.js — MẠNG ĐƯỜNG THẬT (Đợt 3 WP6): đồ thị nút giao + dải lòng đường (ribbon) + đa giác nút giao có bó vỉa
// bo góc + vỉa hè/bó vỉa/mặt đứng theo js/xsection.js. THUẦN JS (không import three) → chạy được trong node để kiểm.
//
// Vì sao: bản cũ (world.js layRoad) đặt HỘP 30 m dọc từng đoạn ROADS_DT: 80% tam giác là mặt hộp vô hình, vỉa hè chạy
// XUYÊN ngã tư, không có góc bo, vạch kẻ là hộp MeshBasic, đèn tín hiệu chỉ ở 19 điểm INTERSECTIONS.
//
// DỮ LIỆU: ROADS_DT bị simplify 6 m (ngõ 5 m) TỪNG WAY RIÊNG → đỉnh chung của ngã ba thường MẤT khỏi phố đi thẳng
// (1.697/2.850 đầu mút "lơ lửng"). Bước 1 nối lại đồ thị:
//   (a) T-SNAP: đầu mút không chung với way nào mà cách đoạn của way khác ≤ 6,5 m → kéo đầu mút về hình chiếu trên
//       đoạn đó (CHÈN đỉnh vào phố đi thẳng, KHÔNG đổi hình phố đi thẳng — WP1 bám mặt tiền theo ROADS_DT);
//   (b) X-CROSS: 2 đoạn của 2 way cắt nhau ở giữa → chèn đỉnh giao vào cả hai (trừ chỗ có mặt cầu).
// Bước 2 phân loại từng NÚT theo nhánh: phố (p/s/t/r, có vỉa hè) vs ngõ (h/w, không vỉa hè):
//   • ≥2 nhánh phố: tập chính = các nhánh phố; nhánh ngõ = LỐI RẼ (cắt ngõ ở mép ngoài vỉa hè, vỉa hè phố chạy liền).
//   • tập chính 2 nhánh cùng bề rộng, gãy ≤ 50° → nối MITER (dải liền, vạch kẻ liền).
//   • còn lại → NÚT GIAO: mỗi cặp nhánh kề nhau (theo góc) có 1 GÓC: bo cung bán kính R (fillet, góc < 176°),
//     thẳng (≈180°) hoặc vòng quanh tâm (góc > 184°, phía ngoài khúc cua). Lùi đầu dải (setback) = max tiếp điểm.
//     Đa giác nút giao = nắp các nhánh + đường bó vỉa các góc; vỉa hè góc = dải giữa đường bó vỉa và góc lưng Q.
// Bước 3 phát hình học theo TỪNG Ô (tile T m) cho 2 mesh: 'roads_x,z' (nhựa/bê tông/lát + nút giao) và
// 'sidewalk_x,z' (mặt vỉa hè, mặt đứng bó vỉa, mép lưng, nắp). Thuộc tính đỉnh:
//   position, normal, uv (dải: u dọc m, v ngang m có dấu; vỉa hè: u dọc, d cách bó vỉa; mặt đứng: u, cao),
//   aSurf = (lớp texture, mã vạch kẻ, nửa lòng hw, d cách bó vỉa), aZeb = (u bắt đầu vùng zebra đầu, u đầu vùng zebra cuối).
//   Riêng mặt nhựa: kênh d = số làn một chiều đã xác nhận (1..6), hoặc 99 cho bố trí vạch cũ.
// Vạch kẻ vẽ TRONG shader (roadtex.js) theo (u, v) → 0 tam giác thêm, không z-fight.
import { ROAD_TOP, SIDEWALK_TOP, roadHW, sidewalkW } from './xsection.js';
import { buildSignalPlans } from './signal_plan.js';
import { signalDisplayLines } from './signal_display.js';
// ROADCLEAR3: producer identity stays here so server road queries do not gain
// the client paving/bridge dependencies. No serialized vertex/schema change.
const junctionPaving = new WeakMap();
export function markJunctionPaving(geometry, triangles) { junctionPaving.set(geometry, new Set(triangles)); }
export function junctionPavingTriangles(geometry) { return junctionPaving.get(geometry); }

const STREET = { p: 1, s: 1, t: 1, r: 1 };
const RANK = { p: 5, s: 4, t: 3, r: 2, w: 1, h: 0 };
// bán kính bo bó vỉa góc phố (m) theo cấp THẤP hơn của 2 nhánh — phố HP: góc bo nhỏ 3-7 m
const CORNER_R = { p: 7, s: 6, t: 4.5, r: 3, w: 1.2, h: 1.2 };
// lớp trong DataArrayTexture (roadtex.js)
export const RL = { ASPHALT: 0, CONCRETE: 1, GACH_XAM: 2, CARO_DO_XAM: 3, TERRACOTTA: 4, CON_SAU: 5, CURB: 6, DECAL: 7, MACRO: 8, KE_HO: 9 };
const SW_LAYER = { gach_xam: 2, caro_do_xam: 3, terracotta: 4, con_sau: 5 };
// mã vạch kẻ (bit) — shader roadtex.js giải mã
export const MK = {
  CDY: 1,        // tim vàng đứt (vạch 1.1 vàng — QCVN 41:2019 phân 2 chiều)
  CDBL: 2,       // tim vàng đôi liền
  EDGE: 4,       // vạch mép trắng liền cách bó vỉa 0,45 m
  LANES: 8,      // vạch trắng đứt: chia đều lòng một chiều đã xác nhận, nếu không thì ±hw/2
  CDW: 16,       // tim trắng đứt (đường cũ)
  STOP0: 32,     // vạch dừng ở ĐẦU dải (xe đi về đầu dải, nửa v<0)
  STOP1: 64,     // vạch dừng ở CUỐI dải (nửa v>0)
  WUV: 128,      // texture theo toạ độ THẾ GIỚI (đa giác nút giao, góc vỉa hè)
  GUTTER: 256,   // dải rãnh biên bê tông sát bó vỉa (p/s)
  FACE: 512,     // mặt đứng (bó vỉa, mép lưng, nắp)
  BACK: 1024,    // mặt đứng mép LƯNG vỉa hè (tối hơn)
  ZEB0: 2048,    // zebra ở đầu dải (u − aZeb.x ∈ [0,8; 3,8])
  ZEB1: 4096,    // zebra ở cuối dải
  FADED: 1 << 21, // Đợt 6 W6-B: tim đường MỜ (nhãn ảnh 256) — trên seed (bit 13..20); shader roadtex.js giải mã (P >> 21) & 1
  PAINT: 2048,   // (vỉa hè/mặt đứng) bó vỉa sơn sọc ĐỎ-TRẮNG — trên cầu (pano_074 cầu qua sông Tam Bạc)
  // bit 13+: seed của đoạn chạy (nắp cống/vá đường không lặp giữa các phố)
};
// Đoạn đại lộ có dải phân cách OSM nhưng ẢNH THẬT cho thấy mặt đường liền + tim vàng (chép từ world.js MEDIAN_SKIP
// — pano_153/225/195, pano_155-160). Trong các vòng này vẫn vẽ tim đường dù gần MEDIANS.
const MEDIAN_SKIP = [[572, -451.2, 90], [667.9, -640.2, 90], [589.3, -204, 90], [176, -457, 90], [287, -455, 90], [414, -454, 90]];

const nR = (d) => [-d[1], d[0]];          // pháp tuyến "phải" của hướng d (x đông, z nam): bên phải người đi theo d
const norm = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
const D2R = Math.PI / 180;

// ---------- tam giác hoá đa giác đơn (ear clipping; đa giác nút giao ≤ ~60 đỉnh) ----------
function earClip(P) {
  const n = P.length; if (n < 3) return [];
  let A = 0; for (let i = 0, j = n - 1; i < n; j = i++) A += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  const idx = []; for (let i = 0; i < n; i++) idx.push(i);
  if (A < 0) idx.reverse();
  const cr = (a, b, c) => (P[b][0] - P[a][0]) * (P[c][1] - P[b][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[b][0]);
  const inTri = (p, a, b, c) => {
    const s1 = (P[b][0] - P[a][0]) * (p[1] - P[a][1]) - (P[b][1] - P[a][1]) * (p[0] - P[a][0]);
    const s2 = (P[c][0] - P[b][0]) * (p[1] - P[b][1]) - (P[c][1] - P[b][1]) * (p[0] - P[b][0]);
    const s3 = (P[a][0] - P[c][0]) * (p[1] - P[c][1]) - (P[a][1] - P[c][1]) * (p[0] - P[c][0]);
    return s1 > 1e-9 && s2 > 1e-9 && s3 > 1e-9;
  };
  const out = [];
  let guard = 0;
  while (idx.length > 3 && guard++ < 4 * n + 20) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const a = idx[(i + idx.length - 1) % idx.length], b = idx[i], c = idx[(i + 1) % idx.length];
      if (cr(a, b, c) <= 1e-9) continue;
      let ok = true;
      for (const j of idx) { if (j === a || j === b || j === c) continue; if (inTri(P[j], a, b, c)) { ok = false; break; } }
      if (!ok) continue;
      out.push([a, b, c]); idx.splice(i, 1); cut = true; break;
    }
    if (!cut) {   // suy biến (thẳng hàng/tự cắt nhẹ): bỏ đỉnh "phẳng" nhất rồi thử tiếp
      let bi = 0, bv = Infinity;
      for (let i = 0; i < idx.length; i++) {
        const v = Math.abs(cr(idx[(i + idx.length - 1) % idx.length], idx[i], idx[(i + 1) % idx.length]));
        if (v < bv) { bv = v; bi = i; }
      }
      idx.splice(bi, 1);
    }
  }
  if (idx.length === 3 && cr(idx[0], idx[1], idx[2]) > 1e-9) out.push([idx[0], idx[1], idx[2]]);
  return out;
}
// dải tam giác giữa 2 chuỗi điểm cùng chiều (bó vỉa ↔ lưng vỉa hè): đi theo đường chéo ngắn hơn
function zipper(nA, nB, PA, PB) {
  const out = []; let i = 0, j = 0;
  const d = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2;
  while (i < nA - 1 || j < nB - 1) {
    if (i === nA - 1) { out.push([0, i, 1, j, 1, j + 1]); j++; }
    else if (j === nB - 1) { out.push([0, i, 1, j, 0, i + 1]); i++; }
    else if (d(PA[i + 1], PB[j]) < d(PA[i], PB[j + 1])) { out.push([0, i, 1, j, 0, i + 1]); i++; }
    else { out.push([0, i, 1, j, 1, j + 1]); j++; }
  }
  return out;   // mỗi tam giác: [chuỗi, chỉ số] ×3 (chuỗi 0 = A, 1 = B)
}
function distToPolyline(p, L) {
  let best = Infinity;
  for (let i = 0; i < L.length - 1; i++) {
    const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    let t = l2 ? ((p[0] - ax) * dx + (p[1] - az) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    best = Math.min(best, Math.hypot(p[0] - ax - dx * t, p[1] - az - dz * t));
  }
  return L.length === 1 ? Math.hypot(p[0] - L[0][0], p[1] - L[0][1]) : best;
}
function segSegDist(ax, az, bx, bz, cx, cz, dx, dz) {   // khoảng cách 2 đoạn (0 nếu cắt nhau)
  const o = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  if (o(ax, az, bx, bz, cx, cz) * o(ax, az, bx, bz, dx, dz) < 0 && o(cx, cz, dx, dz, ax, az) * o(cx, cz, dx, dz, bx, bz) < 0) return 0;
  return Math.min(segDist(ax, az, cx, cz, dx, dz), segDist(bx, bz, cx, cz, dx, dz), segDist(cx, cz, ax, az, bx, bz), segDist(dx, dz, ax, az, bx, bz));
}
function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

// ---------- lưới băm đoạn ----------
function buildSegGrid(ways, cell) {
  const g = new Map();
  ways.forEach((w, wi) => {
    for (let i = 0; i < w.pts.length - 1; i++) {
      const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1];
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (cell * 0.5)));
      let last = null;
      for (let s = 0; s <= n; s++) {
        const x = ax + (bx - ax) * s / n, z = az + (bz - az) * s / n;
        const k = Math.floor(x / cell) * 100003 + Math.floor(z / cell);
        if (k === last) continue; last = k;
        let a = g.get(k); if (!a) g.set(k, a = []);
        if (!a.length || a[a.length - 1][0] !== wi || a[a.length - 1][1] !== i) a.push([wi, i]);
      }
    }
  });
  return {
    near(x, z, cb) {     // gọi cb(wi, i) cho đoạn trong 3×3 ô quanh (x,z) — có thể trùng, cb tự lọc
      const ix = Math.floor(x / cell), iz = Math.floor(z / cell);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = g.get((ix + a) * 100003 + iz + b); if (l) for (const [wi, i] of l) cb(wi, i);
      }
    },
    cells: g,
  };
}
function applyInsertions(ways, ins) {
  const byW = new Map();
  for (const e of ins) { let l = byW.get(e.wi); if (!l) byW.set(e.wi, l = []); l.push(e); }
  for (const [wi, list] of byW) {
    const w = ways[wi], out = [];
    list.sort((a, b) => a.i - b.i || a.t - b.t);
    let li = 0;
    for (let i = 0; i < w.pts.length; i++) {
      out.push(w.pts[i]);
      while (li < list.length && list[li].i === i) { out.push([list[li].x, list[li].z]); li++; }
    }
    w.pts = dedupe(out);
  }
}
function dedupe(pts) {
  const out = [];
  for (const p of pts) { const l = out[out.length - 1]; if (l && Math.abs(l[0] - p[0]) < 0.05 && Math.abs(l[1] - p[1]) < 0.05) continue; out.push(p); }
  return out;
}

// ======================================================================================================
// buildRoadNet(ROADS_DT, deps) → { tiles: Map('tx,tz' → {roads, sidewalk}), junctions, signals, stats }
// deps: { groundHeightNoDeck, groundHeight, isWater, swTypeOf(ri), LAND_H, R (bán kính dựng), T (cạnh ô),
//         MEDIANS, MARKS (ROAD_MARK_EVIDENCE) }
// ======================================================================================================
export function buildRoadNet(ROADS_DT, deps) {
  const t0 = (typeof performance !== 'undefined' ? performance : Date).now();
  const { groundHeightNoDeck: ghN, isWater } = deps;
  const LAND_H = deps.LAND_H ?? 2, R = deps.R ?? 1600, T = deps.T ?? 450;
  // CITYX offline emission only. Keep R (junction/signalling decisions) fixed to
  // preserve every existing core primitive and the traffic comparison baseline.
  const emitR = deps.emitRadius ?? R;
  const MEDIANS = deps.MEDIANS || [], MARKS = deps.MARKS || [];
  // W3-D: bằng chứng vạch kẻ — nhãn nhìn ảnh pano (tim Y/D/W/N), node OSM đèn tín hiệu / vạch qua đường (js/roadmarks.js)
  const LABELS = deps.LABELS || [], OSM_SIG = deps.OSM_SIGNALS || [], OSM_X = deps.OSM_CROSSINGS || [], PAVE = deps.PAVE || [];
  const OWN_SIG = deps.OWNER_SIGNALS ?? OSM_SIG.owner ?? [];
  const LAB_R = 250;   // Đợt 6 W6-B: tầm lan nhãn ảnh dọc way (m) — xem emitRun
  const PARKS = deps.PARKS || [];   // đa giác công viên/vườn hoa (mapdata PARKS): ô vỉa hè giáp vườn lấy lớp "phía công viên" (PAVE[3])
  const gh = (x, z) => Math.max(ghN(x, z), LAND_H);
  const stats = { tsnap: 0, tsnapIns: 0, xcross: 0, nodes: 0, junctions: 0, miters: 0, driveways: 0, deadEnds: 0, signals: 0, zebraArms: 0, runs: 0, waterGaps: 0, chordCorners: 0,
    sigOsm: 0, sigOwner: 0, sigEv: 0, zebOsm: 0, zebSig: 0, zebEv: 0, midX: 0, marks: { def: 0, lab: 0, ev: 0, none: 0, dual: 0 } };
  const gapQuads = [];   // W2-A: [4 đỉnh XZ của mẩu nhựa khe, mặt nhựa so với nền] × n → surfaceAt (makeQueries)

  // ---------- 0) way ----------
  const ways = [];
  // Đợt 3 W3-A: nửa lòng/vỉa hè RIÊNG từng way (mapdata ROADS_DT[i].w/.sw qua xsection.roadHW/sidewalkW; thiếu → theo cấp)
  let nAll = 0;   // si = chỉ số way NẾU không bỏ cầu nâng → seed vá đường/lệch 1,5 mm của mọi phố khác GIỮ NGUYÊN
  ROADS_DT.forEach((r, ri) => {
    const pts = dedupe(r.pts.map(([x, z]) => [x, z])); if (pts.length < 2) return;
    const si = nAll++;
    if (deps.skipWay && deps.skipWay(ri)) return;   // W3-F: cầu nâng (js/bridges.js dựng mặt cầu trên cao)
    ways.push({ ri, si, c: r.c, pts, cut: r.cut || null, hw: roadHW(r), sw: sidewalkW(r) });   // cut: đầu mút cắt dưới mặt cầu (roadgraph.trimRoadEnds)
  });
  const vkey = (x, z) => Math.round(x * 20) + ',' + Math.round(z * 20);
  // mặt cầu VÒM có mô hình riêng (terrain BRIDGES: HVT, Bính…) — dải đường dưới vòm bị cắt (kiểm giải tích, không gọi địa hình)
  const ARCH = (deps.bridges || []).filter((b) => b.rise > 3);
  const onArch = (x, z) => {
    for (const b of ARCH) {
      const dx = x - b.x, dz = z - b.zc, al = dx * b.sin + dz * b.cos, ac = dx * b.cos - dz * b.sin;
      if (Math.abs(ac) < 10 && Math.abs(al) < b.half) return true;
    }
    return false;
  };

  // ---------- 1a) T-snap đầu mút lơ lửng ----------
  {
    const use = new Map();
    ways.forEach((w) => w.pts.forEach(([x, z]) => { const k = vkey(x, z); use.set(k, (use.get(k) || 0) + 1); }));
    const grid = buildSegGrid(ways, 16);
    const ins = [], insBySeg = new Map();
    const SNAP = 6.5;
    ways.forEach((w, wi) => {
      for (const k of [0, w.pts.length - 1]) {
        const E = w.pts[k];
        if (use.get(vkey(E[0], E[1])) > 1) continue;
        if (w.cut && w.cut[k ? 1 : 0]) continue;      // W3-F: phố cụt sát tường đầu cầu nâng — không kéo sang phố khác
        let bs = Infinity, bw = -1, bi = -1, bt = 0;
        grid.near(E[0], E[1], (wj, j) => {
          if (wj === wi) return;
          const [ax, az] = ways[wj].pts[j], [bx, bz] = ways[wj].pts[j + 1];
          const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (l2 < 1e-6) return;
          let t = ((E[0] - ax) * dx + (E[1] - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const d = Math.hypot(E[0] - ax - dx * t, E[1] - az - dz * t);
          if (d > SNAP) return;
          // điểm = khoảng cách − 0,3·cấp: đầu ngõ chạm cả ngõ khác lẫn phố gần như nhau → ưu tiên phố cấp cao
          const sc = d - 0.3 * RANK[ways[wj].c];
          if (sc < bs) { bs = sc; bw = wj; bi = j; bt = t; }
        });
        if (bw < 0) continue;
        const ow = ways[bw], [ax, az] = ow.pts[bi], [bx, bz] = ow.pts[bi + 1], L = Math.hypot(bx - ax, bz - az);
        let P;
        if (bt * L < 2.5) P = [ax, az];
        else if ((1 - bt) * L < 2.5) P = [bx, bz];
        else {
          const sk = bw + ':' + bi; let l = insBySeg.get(sk); if (!l) insBySeg.set(sk, l = []);
          const hit = l.find((e) => Math.abs(e.t - bt) * L < 2.0);
          if (hit) P = [hit.x, hit.z];
          else { P = [ax + (bx - ax) * bt, az + (bz - az) * bt]; const e = { wi: bw, i: bi, t: bt, x: P[0], z: P[1] }; l.push(e); ins.push(e); stats.tsnapIns++; }
        }
        w.pts[k] = [P[0], P[1]];
        const kk = vkey(P[0], P[1]); use.set(kk, (use.get(kk) || 0) + 1);
        stats.tsnap++;
      }
    });
    applyInsertions(ways, ins);
    for (const w of ways) w.pts = dedupe(w.pts);
  }
  // ---------- 1b) giao cắt chéo không có đỉnh chung ----------
  {
    const grid = buildSegGrid(ways, 24);
    const segBase = []; { let acc = 0; for (const w of ways) { segBase.push(acc); acc += w.pts.length; } }
    const seen = new Set(), ins = [], insBySeg = new Map();
    const addIns = (wi, i, t, x, z) => {
      const sk = wi + ':' + i; let l = insBySeg.get(sk); if (!l) insBySeg.set(sk, l = []);
      if (l.some((e) => Math.hypot(e.x - x, e.z - z) < 1.0)) return;
      const e = { wi, i, t, x, z }; l.push(e); ins.push(e);
    };
    for (const list of grid.cells.values()) {
      for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) {
        const [wa, ia] = list[a], [wb, ib] = list[b];
        if (wa === wb) continue;
        const ga = segBase[wa] + ia, gb = segBase[wb] + ib, key = ga < gb ? ga * 1048576 + gb : gb * 1048576 + ga;
        if (seen.has(key)) continue; seen.add(key);
        const [p1x, p1z] = ways[wa].pts[ia], [p2x, p2z] = ways[wa].pts[ia + 1];
        const [q1x, q1z] = ways[wb].pts[ib], [q2x, q2z] = ways[wb].pts[ib + 1];
        const rx = p2x - p1x, rz = p2z - p1z, sx = q2x - q1x, sz = q2z - q1z;
        const den = rx * sz - rz * sx; if (Math.abs(den) < 1e-9) continue;
        const t = ((q1x - p1x) * sz - (q1z - p1z) * sx) / den, u = ((q1x - p1x) * rz - (q1z - p1z) * rx) / den;
        if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
        const x = p1x + rx * t, z = p1z + rz * t;
        const La = Math.hypot(rx, rz), Lb = Math.hypot(sx, sz);
        if (t * La < 1 || (1 - t) * La < 1 || u * Lb < 1 || (1 - u) * Lb < 1) continue;   // sát đỉnh sẵn có
        if (onArch(x, z)) continue;      // mặt cầu vượt → không phải nút
        // cắt chéo NÔNG (< 25°): 2 làn/nhánh nhập-tách chồng nhau (nút cầu Bính: 2 way 's' song song cách 5 m cắt nhau
        // 16°) — chèn nút ở đây sinh nút giao lùi 25-40 m, đa giác méo + vỉa hè vụn. Để 2 dải CHỒNG nhau (lệch 1,5 mm).
        if (Math.abs(den) < 0.42 * La * Lb) { stats.xshallow = (stats.xshallow || 0) + 1; continue; }
        addIns(wa, ia, t, x, z); addIns(wb, ib, u, x, z); stats.xcross++;
      }
    }
    applyInsertions(ways, ins);
  }

  const _now = () => (typeof performance !== 'undefined' ? performance : Date).now();
  stats.tGraph = Math.round(_now() - t0);
  // ---------- 2) nút + nhánh ----------
  const nodes = new Map();
  const nodeAt = (x, z) => { const k = vkey(x, z); let n = nodes.get(k); if (!n) nodes.set(k, n = { x, z, arms: [] }); return n; };
  ways.forEach((w, wi) => {
    const n = w.pts.length;
    w.armF = new Array(n); w.armB = new Array(n); w.node = new Array(n);
    for (let k = 0; k < n; k++) w.node[k] = nodeAt(w.pts[k][0], w.pts[k][1]);
    const hw = w.hw, sw = w.sw;
    const swType = deps.swTypeOf ? deps.swTypeOf(w.ri) : 'gach_xam';
    for (let k = 0; k < n; k++) {
      for (const dir of [1, -1]) {
        const j = k + dir; if (j < 0 || j >= n) continue;
        const dx = w.pts[j][0] - w.pts[k][0], dz = w.pts[j][1] - w.pts[k][1], L = Math.hypot(dx, dz);
        // Arm points OUT of the junction; inbound travel has the opposite way direction.
        const oneway = ROADS_DT[w.ri].traffic?.oneway || 0;
        const inbound = !oneway || oneway === (dir > 0 ? 2 : 1);
        const arm = { wi, k, dir, inbound, ri: w.ri, c: w.c, hw, sw, swType, d: [dx / L, dz / L], ang: Math.atan2(dz, dx), len: L, node: w.node[k], spec: null };
        if (dir > 0) w.armF[k] = arm; else w.armB[k] = arm;
        w.node[k].arms.push(arm);
      }
    }
  });
  stats.nodes = nodes.size;
  // chiều dài "đoạn chạy" của nhánh tới nút kế tiếp có bậc ≠ 2 (để kẹp setback ≤ 45%)
  for (const w of ways) {
    for (let k = 0; k < w.pts.length; k++) for (const dir of [1, -1]) {
      const arm = dir > 0 ? w.armF[k] : w.armB[k]; if (!arm) continue;
      let L = 0, j = k;
      while (true) {
        const j2 = j + dir; if (j2 < 0 || j2 >= w.pts.length) break;
        L += Math.hypot(w.pts[j2][0] - w.pts[j][0], w.pts[j2][1] - w.pts[j][1]); j = j2;
        if (w.node[j].arms.length !== 2) break;
      }
      arm.runLen = L;
    }
  }

  // ---------- 3) xử lý nút: phân loại → gom CỤM nút giao gần nhau → hình học góc ----------
  // lưới điểm 50 m (bằng chứng pano / node OSM): near(x, z, r ≤ 50) → các điểm trong bán kính r
  const ptGrid = (list) => {
    const G = new Map();
    for (const m of list) { const k = Math.floor(m[0] / 50) + ',' + Math.floor(m[1] / 50); let l = G.get(k); if (!l) G.set(k, l = []); l.push(m); }
    return (x, z, r) => {
      const out = [], ix = Math.floor(x / 50), iz = Math.floor(z / 50);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const l = G.get((ix + a) + ',' + (iz + b)); if (!l) continue;
        for (const m of l) if ((m[0] - x) ** 2 + (m[1] - z) ** 2 < r * r) out.push(m);
      }
      return out;
    };
  };
  const marksNear = ptGrid(MARKS), sigNear = ptGrid(OSM_SIG), ownNear = ptGrid(OWN_SIG), xNear = ptGrid(OSM_X);
  const swSpec = (e, cut, cap) => ({ e, cut, cap });
  // điểm trên đường mép: gốc O (nút của nhánh) + pháp tuyến·off + hướng·t
  const lineAt = (O, nx, nz, off, d, t) => [O[0] + nx * off + d[0] * t, O[1] + nz * off + d[1] * t];
  function intersect(OA, nA, offA, dA, OB, nB, offB, dB) {   // OA + nA·offA + t·dA = OB + nB·offB + s·dB
    const rx = OB[0] + nB[0] * offB - OA[0] - nA[0] * offA, rz = OB[1] + nB[1] * offB - OA[1] - nA[1] * offA;
    const det = dA[0] * (-dB[1]) - dA[1] * (-dB[0]);
    if (Math.abs(det) < 1e-6) return null;
    return [(rx * (-dB[1]) - rz * (-dB[0])) / det, (dA[0] * rz - dA[1] * rx) / det];
  }
  // GÓC giữa nhánh a (phía +nR) và nhánh b kế tiếp theo chiều tăng góc (phía −nR của b)
  function makeCorner(a, b, Rforce) {
    const nA = nR(a.d), nB = nR(b.d), mB = [-nB[0], -nB[1]];
    let gap = Math.atan2(a.d[0] * b.d[1] - a.d[1] * b.d[0], a.d[0] * b.d[0] + a.d[1] * b.d[1]);
    if (gap <= 0) gap += 2 * Math.PI;
    const deg = gap / D2R, same = Math.hypot(a.O[0] - b.O[0], a.O[1] - b.O[1]) < 0.3;
    const C = { a, b, gap, type: 'fillet', tuA: 0, tuB: 0, curb: null, back: null, hasSW: a.sw > 0 && b.sw > 0 };
    if (deg < 8 || deg > 352) { C.type = 'chord'; return C; }    // 2 nhánh song song (đầu dải phân cách) — nối dây cung sau khi có setback
    if (deg >= 184) {
      if (!same) {   // phía ngoài của cụm 2 nút: nối thẳng mép 2 nhánh tại gốc mỗi nhánh
        C.type = 'straight';
        C.curb = [lineAt(a.O, nA[0], nA[1], a.hw, a.d, 0), lineAt(b.O, mB[0], mB[1], b.hw, b.d, 0)];
        C.back = [lineAt(a.O, nA[0], nA[1], a.hw + a.sw, a.d, 0), lineAt(b.O, mB[0], mB[1], b.hw + b.sw, b.d, 0)];
        return C;
      }
      C.type = 'round';   // phía ngoài khúc cua / chữ Y: bo vòng quanh tâm nút
      let a0 = Math.atan2(nA[1], nA[0]), a1 = Math.atan2(mB[1], mB[0]);
      while (a1 < a0) a1 += Math.PI * 2;
      const n = Math.max(1, Math.ceil((a1 - a0) / (Math.PI / 10)));
      C.curb = []; C.back = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, an = a0 + (a1 - a0) * t, r = a.hw + (b.hw - a.hw) * t, rb = r + a.sw + (b.sw - a.sw) * t;
        C.curb.push([a.O[0] + Math.cos(an) * r, a.O[1] + Math.sin(an) * r]);
        C.back.push([a.O[0] + Math.cos(an) * rb, a.O[1] + Math.sin(an) * rb]);
      }
      return C;
    }
    if (deg > 176) {    // gần thẳng (phía đối diện ngã ba)
      C.type = 'straight';
      C.curb = [lineAt(a.O, nA[0], nA[1], a.hw, a.d, 0), lineAt(b.O, mB[0], mB[1], b.hw, b.d, 0)];
      C.back = [lineAt(a.O, nA[0], nA[1], a.hw + a.sw, a.d, 0), lineAt(b.O, mB[0], mB[1], b.hw + b.sw, b.d, 0)];
      if (same && Math.abs(a.hw - b.hw) < 0.01 && Math.abs(a.sw - b.sw) < 0.01) C.miter = norm(nA[0] - nB[0], nA[1] - nB[1]);
      return C;
    }
    const ts = intersect(a.O, nA, a.hw, a.d, b.O, mB, b.hw, b.d);
    if (!ts) { C.type = 'chord'; return C; }
    const [t0, s0] = ts, half = gap / 2;
    let Rr = Rforce ?? Math.min(CORNER_R[a.c] ?? 3, CORNER_R[b.c] ?? 3);
    if (Rforce === undefined && C.hasSW) Rr = Math.min(Rr, 0.85 * Math.min(a.sw, b.sw) / Math.max(1e-3, 1 - Math.sin(half)));
    Rr = Math.max(Rr, 0);
    const tau = Rr / Math.tan(half);
    C.t0 = t0; C.s0 = s0; C.R = Rr;
    C.tuA = t0 + tau; C.tuB = s0 + tau;
    const TA = lineAt(a.O, nA[0], nA[1], a.hw, a.d, C.tuA), TB = lineAt(b.O, mB[0], mB[1], b.hw, b.d, C.tuB);
    C.curb = [TA];
    if (Rr > 0.05) {
      const P = lineAt(a.O, nA[0], nA[1], a.hw, a.d, t0), bis = norm(a.d[0] + b.d[0], a.d[1] + b.d[1]);
      const cx = P[0] + bis[0] * Rr / Math.sin(half), cz = P[1] + bis[1] * Rr / Math.sin(half);
      const aA = Math.atan2(TA[1] - cz, TA[0] - cx);
      let sweep = Math.atan2(TB[1] - cz, TB[0] - cx) - aA;
      while (sweep > Math.PI) sweep -= 2 * Math.PI; while (sweep < -Math.PI) sweep += 2 * Math.PI;
      const n = Math.max(2, Math.ceil(Math.abs(sweep) / (Math.PI / 14)));
      for (let i = 1; i < n; i++) { const an = aA + sweep * i / n; C.curb.push([cx + Math.cos(an) * Rr, cz + Math.sin(an) * Rr]); }
    }
    C.curb.push(TB);
    if (C.hasSW) {
      const q = intersect(a.O, nA, a.hw + a.sw, a.d, b.O, mB, b.hw + b.sw, b.d);
      if (q) { C.tq = q[0]; C.sq = q[1]; C.Q = lineAt(a.O, nA[0], nA[1], a.hw + a.sw, a.d, q[0]); }
    }
    return C;
  }

  // 3a) phân loại từng nút
  const juncNodes = [];
  for (const N of nodes.values()) {
    const arms = N.arms.slice().sort((p, q) => p.ang - q.ang);
    N.h = gh(N.x, N.z);
    for (const a of arms) a.O = [N.x, N.z];
    const streets = arms.filter((a) => STREET[a.c]);
    N.major = streets.length >= 2 ? streets : arms;
    N.minor = streets.length >= 2 ? arms.filter((a) => !STREET[a.c]) : [];
    const M = N.major;
    if (M.length === 1) {
      M[0].spec = { trim: 0, cut: null, capA: true, sw: [swSpec(0, null, true), swSpec(0, null, true)] };
      N.kind = 'dead'; stats.deadEnds++;
    } else if (M.length === 2 && M[0].hw === M[1].hw && M[0].sw === M[1].sw &&
               M[0].d[0] * M[1].d[0] + M[0].d[1] * M[1].d[1] <= -Math.cos(50 * D2R)) {
      const [a, b] = M, na = nR(a.d), nb = nR(b.d), m = norm(na[0] - nb[0], na[1] - nb[1]);
      a.spec = { trim: 0, cut: m, sw: [swSpec(0, m, false), swSpec(0, m, false)] };
      b.spec = { trim: 0, cut: m, sw: [swSpec(0, m, false), swSpec(0, m, false)] };
      if (a.wi === b.wi && a.k === b.k) a.cont = b.cont = true;
      N.kind = 'miter'; stats.miters++;
    } else { N.kind = 'junc'; juncNodes.push(N); }
  }
  // 3b) gom cụm: 2 nút giao nối TRỰC TIẾP bằng 1 đoạn phố ngắn (≤ hw1+hw2+3, ≤ 14 m) → 1 nút giao (ngã ba lệch,
  // đường đôi cắt phố ngang...). Cụm giới hạn đường kính 26 m. Đoạn nối thành "trong cụm" (không dựng dải riêng).
  const farNode = (a) => ways[a.wi].node[a.k + a.dir];
  const backArm = (a) => (a.dir > 0 ? ways[a.wi].armB[a.k + 1] : ways[a.wi].armF[a.k - 1]);
  for (const N of juncNodes) N.cl = { nodes: [N] };
  const maxHw = (N) => Math.max(...N.major.map((a) => a.hw));
  for (const N of juncNodes) {
    for (const a of N.major) {
      const F = farNode(a), b = backArm(a);
      if (!F || F.kind !== 'junc' || F.cl === N.cl || !b || !F.major.includes(b)) continue;
      if (a.len > Math.min(14, maxHw(N) + maxHw(F) + 3)) continue;
      const all = N.cl.nodes.concat(F.cl.nodes);
      let diam = 0; for (const p of all) for (const q of all) diam = Math.max(diam, Math.hypot(p.x - q.x, p.z - q.z));
      if (diam > 26) continue;
      const cl = { nodes: all }; for (const p of all) p.cl = cl;
    }
  }
  const clusters = [...new Set(juncNodes.map((N) => N.cl))];
  for (const cl of clusters) {
    const set = new Set(cl.nodes);
    const arms = [];
    for (const N of cl.nodes) for (const a of N.major) {
      const F = farNode(a);
      if (set.has(F) && F !== N && a.len <= 14.01) { a.internal = true; continue; }
      arms.push(a);
    }
    cl.arms = arms;
    if (cl.nodes.length > 1) stats.clusterNodes = (stats.clusterNodes || 0) + cl.nodes.length;
  }
  // 3c) hình học nút giao (cụm)
  const junctions = [];
  for (const cl of clusters) junction(cl);
  // 3d) lối rẽ ngõ (sau khi biết nhánh chính)
  for (const N of nodes.values()) {
    for (const a of N.minor || []) {
      // LỐI RẼ: ngõ cắt ở mép NGOÀI vỉa hè phố (vỉa hè phố chạy liền qua miệng ngõ như thật)
      let trim = 0;
      for (const s of N.major) {
        const cos = a.d[0] * s.d[0] + a.d[1] * s.d[1];
        if (cos < -0.2) continue;
        const sin = Math.abs(a.d[0] * s.d[1] - a.d[1] * s.d[0]);
        trim = Math.max(trim, (s.hw + s.sw + a.hw * Math.abs(cos)) / Math.max(sin, 0.2));
      }
      a.spec = { trim: trim + 0.02, cut: null, capA: true, drive: true };
      stats.driveways++;
    }
  }

  function junction(cl) {
    let cx = 0, cz = 0; for (const N of cl.nodes) { cx += N.x; cz += N.z; } cx /= cl.nodes.length; cz /= cl.nodes.length;
    const arms = cl.arms.slice();
    for (const a of arms) a.pang = Math.atan2(a.O[1] + a.d[1] * 12 - cz, a.O[0] + a.d[0] * 12 - cx);
    arms.sort((p, q) => p.pang - q.pang);
    const k = arms.length;
    const J = { x: cx, z: cz, h: Math.min(...cl.nodes.map((N) => N.h)), arms, corners: [], nodes: cl.nodes, rad: 0 };
    if (k < 2) {   // cụm khép kín (vòng xuyến nhỏ) — chỉ phủ đa giác các nút
      for (const a of arms) a.spec = { trim: 0, cut: null, capA: true, sw: [swSpec(0, null, true), swSpec(0, null, true)] };
      J.degenerate = true; junctions.push(J); return;
    }
    const corners = J.corners;
    for (let i = 0; i < k; i++) corners.push(makeCorner(arms[i], arms[(i + 1) % k]));
    for (let i = 0; i < k; i++) {
      const a = arms[i], cR = corners[i], cL = corners[(i + k - 1) % k];
      a.sMax = Math.min(0.45 * a.runLen, 40);
      a.s = Math.min(Math.max(0, cR.tuA, cL.tuB), a.sMax);
    }
    for (let i = 0; i < k; i++) {
      let C = corners[i]; const a = C.a, b = C.b;
      if (C.type === 'fillet' && (C.tuA > a.s + 1e-3 || C.tuB > b.s + 1e-3)) {
        const tauMax = Math.min(a.s - C.t0, b.s - C.s0);
        if (tauMax > 0.05) { C = corners[i] = makeCorner(a, b, tauMax * Math.tan(C.gap / 2)); }
        else { C.type = 'chord'; stats.chordCorners++; }
      }
      if (C.type === 'chord') {
        const nA = nR(a.d), nB = nR(b.d);
        C.tuA = a.s; C.tuB = b.s;
        C.curb = [lineAt(a.O, nA[0], nA[1], a.hw, a.d, a.s), lineAt(b.O, -nB[0], -nB[1], b.hw, b.d, b.s)];
      }
    }
    for (let i = 0; i < k; i++) arms[i].spec = { trim: arms[i].s, cut: null, sw: [null, null], junc: true };
    for (let i = 0; i < k; i++) {
      const C = corners[i], a = C.a, b = C.b;
      if (a.sw > 0 && b.sw > 0 && C.type !== 'chord') {
        if (C.type === 'straight' && C.miter) {
          a.spec.sw[1] = swSpec(0, C.miter, false); b.spec.sw[0] = swSpec(0, C.miter, false);
        } else if (C.type === 'fillet') {
          let eA = Math.max(0, C.tuA, C.tq ?? C.tuA), eB = Math.max(0, C.tuB, C.sq ?? C.tuB);
          const okQ = C.Q && eA <= a.sMax + 2 && eB <= b.sMax + 2;
          if (!okQ) { eA = Math.max(0, Math.min(Math.max(C.tuA, eA), a.sMax)); eB = Math.max(0, Math.min(Math.max(C.tuB, eB), b.sMax)); }
          a.spec.sw[1] = swSpec(eA, null, false); b.spec.sw[0] = swSpec(eB, null, false);
          C.eA = eA; C.eB = eB; C.useQ = okQ; C.piece = true;
        } else {   // straight khác bề rộng / round / phía ngoài cụm
          a.spec.sw[1] = swSpec(0, null, false); b.spec.sw[0] = swSpec(0, null, false);
          C.piece = !!C.back;
        }
      } else {
        // 1 trong 2 nhánh không vỉa hè (ngõ) hoặc dây cung: dải vỉa hè dừng ở tiếp điểm + nắp; mép nhựa có gờ
        if (a.sw > 0) a.spec.sw[1] = swSpec(Math.max(0, Math.min(C.type === 'fillet' || C.type === 'chord' ? C.tuA : 0, a.sMax)), null, true);
        if (b.sw > 0) b.spec.sw[0] = swSpec(Math.max(0, Math.min(C.type === 'fillet' || C.type === 'chord' ? C.tuB : 0, b.sMax)), null, true);
        C.skirt = true;
      }
    }
    for (const a of arms) J.rad = Math.max(J.rad, Math.hypot(a.O[0] - cx, a.O[1] - cz) + Math.max(a.s + a.sw + 1, a.hw + a.sw));
    // zebra / đèn tín hiệu (W3-D): CHỈ theo BẰNG CHỨNG — node OSM traffic_signals / crossing trong vùng nút (rad + 10 m),
    // hoặc mô tả pano (≤ 45 m, gán cho 1 nút tốt nhất ở bước sau). Bản cũ bật theo số nhánh (≥ 2 nhánh p/s → đèn, ≥ 2 nhánh
    // p/s/t → zebra) → AUDIT3: đèn/zebra "ma" ở 056, 180, 363, 377, 496, 083, 092, 212, 391 (131 nút đèn, chỉ 23 có node OSM).
    const st = arms.filter((a) => STREET[a.c]);
    J.nSt = st.length;
    J.nPS = st.filter((a) => a.c === 'p' || a.c === 's').length;
    J.nPST = J.nPS + st.filter((a) => a.c === 't').length;
    J.rankSum = arms.reduce((s, a) => s + RANK[a.c], 0);
    J.inside = Math.hypot(cx, cz) < R;
    J.osmS = sigNear(cx, cz, Math.min(49, J.rad + 10)).length > 0;
    J.ownS = ownNear(cx, cz, Math.min(49, J.rad + 10)).length > 0;
    J.xPts = xNear(cx, cz, Math.min(49, J.rad + 10));
    J.evS = false; J.evZ = false;
    junctions.push(J);
    stats.junctions++;
  }
  // bằng chứng chữ pano → MỘT nút tốt nhất quanh điểm đó (nhiều nhánh/cấp cao, GẦN: −1 điểm mỗi 3 m).
  //   • đèn (16): nút ≤ 45 m (đèn nhìn thấy từ xa, thường ở nút lớn phía trước);
  //   • zebra (8): CHỈ nút mà pano nằm trong vùng nút + 12 m (≤ 45) — vạch qua đường được tả là vạch Ở CHỖ camera.
  //     Không có → m.unusedZ → vạch GIỮA KHỐI trên đoạn phố gần pano (bên dưới). Phản biện W3-D: bản cũ (≤ 45 m, −d/12)
  //     gán chữ "Vạch qua đường" của pano_551 cho nút lớn cách 41 m → zebra ma ở 496 h000 và MẤT vạch thật ở 551
  //     (8/24 chữ zebra rơi vào nút > 25 m).
  {
    const JG = new Map();
    for (const J of junctions) { const k = Math.floor(J.x / 50) + ',' + Math.floor(J.z / 50); let l = JG.get(k); if (!l) JG.set(k, l = []); l.push(J); }
    for (const m of MARKS) {
      if (!(m[2] & 24)) continue;
      let bS = null, sS = -1e9, bZ = null, sZ = -1e9;
      const ix = Math.floor(m[0] / 50), iz = Math.floor(m[1] / 50);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const J of JG.get((ix + a) + ',' + (iz + b)) || []) {
        const d = Math.hypot(J.x - m[0], J.z - m[1]);
        if (d > 45 || J.degenerate || !(J.nSt >= 3) || !J.inside) continue;
        const s = J.rankSum + 2 * J.nPS - d / 3;
        if ((m[2] & 16) && s > sS) { sS = s; bS = J; }
        if ((m[2] & 8) && d <= Math.min(45, J.rad + 12) && s > sZ) { sZ = s; bZ = J; }
      }
      if (bS) bS.evS = true;
      // chữ tả CẢ đèn lẫn vạch ("gần ngã tư có đèn …, có vạch sang đường" — pano_526) → vạch ở nút có đèn đó
      if (m[2] & 8) { const Z = bZ || bS; if (Z) Z.evZ = true; else m.unusedZ = true; }
    }
  }
  for (const J of junctions) {
    if (J.degenerate || !J.xPts) { J.signal = J.zebra = false; continue; }
    J.signal = J.inside && J.nSt >= 3 && (J.osmS || J.ownS || (J.evS && J.nPST >= 2));
    J.zebra = J.inside && J.nSt >= 3 && (J.signal || J.xPts.length > 0 || J.evZ);
  }
  // đèn tín hiệu: nút cách nhau ≥ 45 m (cụm sát nhau chỉ giữ 1: OSM > pano > nhiều nhánh/cấp cao)
  {
    const sig = junctions.filter((J) => J.signal);
    const score = (J) => (J.osmS || J.ownS ? 200 : 0) + (J.evS ? 100 : 0) + J.rankSum;
    sig.sort((p, q) => score(q) - score(p));
    const kept = [];
    for (const J of sig) {
      if (kept.some((K) => Math.hypot(K.x - J.x, K.z - J.z) < 45)) { J.signal = false; continue; }
      kept.push(J);
      J.sigSrc = J.osmS ? 'osm' : J.ownS ? 'owner' : 'pano';
    }
    stats.signals = kept.length;
    stats.sigOsm = kept.filter((J) => J.sigSrc === 'osm').length;
    stats.sigOwner = kept.filter((J) => J.sigSrc === 'owner').length;
    stats.sigEv = kept.length - stats.sigOsm - stats.sigOwner;
    // nút bị bỏ đèn (cụm < 45 m) chỉ còn zebra nếu có node OSM / bằng chứng chữ zebra
    for (const J of junctions) if (J.zebra && !J.signal) J.zebra = J.xPts.length > 0 || J.evZ;
  }
  // Signal phases are derived once from the final signal set and shared by controls and poles.
  buildSignalPlans(junctions, ways, ROADS_DT);
  // zebra theo NHÁNH: node OSM rơi trên nhánh (gần vị trí vạch: gốc + setback + 2,3 m) → nhánh đó; nút có đèn → mọi nhánh
  // phố (như ảnh thật: ngã tư đèn luôn kẻ đủ); node OSM ở tâm nút / bằng chứng chữ → các nhánh p/s/t
  for (const J of junctions) {
    if (!J.zebra) continue;
    const st = J.arms.filter((a) => a.spec && STREET[a.c]);
    const hitArm = new Set();
    for (const p of J.xPts) {
      let ba = null, bd = 1e9;
      for (const a of st) {
        const zx = a.O[0] + a.d[0] * ((a.s ?? 0) + 2.3), zz = a.O[1] + a.d[1] * ((a.s ?? 0) + 2.3);
        const along = (p[0] - a.O[0]) * a.d[0] + (p[1] - a.O[1]) * a.d[1], lat = Math.abs(-(p[0] - a.O[0]) * a.d[1] + (p[1] - a.O[1]) * a.d[0]);
        if (along < (a.s ?? 0) - 3 || lat > a.hw + 2.5) continue;
        const d = Math.hypot(p[0] - zx, p[1] - zz); if (d < bd && d < 14) { bd = d; ba = a; }
      }
      if (ba) hitArm.add(ba);
    }
    const allPST = J.signal || J.evZ || (J.xPts.length > 0 && hitArm.size === 0);
    for (const a of st) {
      const z = hitArm.has(a) || (allPST && (a.c !== 'r' || J.signal));
      if (!z) continue;
      a.spec.zebra = true; stats.zebraArms++;
      if (hitArm.has(a)) stats.zebOsm++; else if (J.signal) stats.zebSig++; else stats.zebEv++;
    }
    for (const a of st) if (J.signal) a.spec.stop = true;
    // Control keeps its authored anchor; visible lines come from the final entries.
    if(J.plan)for(const a of J.arms)if(a.spec)a.spec.displayStop=false;
  }

  // ---------- 3e) W3-D: bằng chứng theo WAY — nhãn tim đường (nhìn ảnh pano) + vạch qua đường GIỮA KHỐI ----------
  // nửa lòng của way: w.hw nếu có (W3-A gán bề rộng RIÊNG từng way) — không thì theo cấp. `??` → hwOf không bị gọi khi đã có w.hw
  const wHW = (w) => w.hw ?? hwOf(w.c);
  const stGrid = buildSegGrid(ways.map((w) => (STREET[w.c] ? w : { pts: [] })), 24);
  // điểm → đoạn phố gần nhất (≤ maxD): {wi, k, t, d}; cùng khoảng cách ưu tiên cấp cao
  const nearestStreetSeg = (x, z, maxD) => {
    let best = null, bs = Infinity;
    stGrid.near(x, z, (wi, k) => {
      const w = ways[wi], [ax, az] = w.pts[k], [bx, bz] = w.pts[k + 1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz; if (l2 < 1e-6) return;
      let t = ((x - ax) * dx + (z - az) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d > maxD) return;
      const sc = d - 0.2 * RANK[w.c];
      if (sc < bs) { bs = sc; best = { wi, k, t, d }; }
    });
    return best;
  };
  for (const w of ways) { w.labels = null; w.xings = null; w.pave = null; }
  // vật liệu vỉa hè theo chữ pano (ROAD_PAVE_EVIDENCE): cùng cách gán way; đoạn chạy/nhánh lấy điểm gần nhất ≤ 120 m
  for (const Pv of PAVE) {
    if (!Pv[2]) continue;
    const h = nearestStreetSeg(Pv[0], Pv[1], 12); if (!h) continue;
    (ways[h.wi].pave ||= []).push(Pv);
  }
  // nhãn ảnh: gán cho WAY gần nhất (camera Street View đi trên lòng đường) — roadnet lan dọc way ≤ 150 m (emitRun)
  // Nhãn W (trắng đứt = 1 chiều nhiều làn) còn gán cho dải ĐỐI DIỆN của đường đôi: way phố khác có đoạn ≤ 20 m, song song
  // (|cos| > 0,94), mép lòng cách 0..8 m (cùng tiêu chí dualRun) — camera chỉ đi 1 dải nhưng ảnh thấy cả 2 (phản biện
  // W3-D: Lê Quang Đạo 216/478 dải xa vẫn tim vàng vì dualRun cả đoạn 360 m chỉ đạt 46%). Nhãn lan có cờ `far` → thua nhãn
  // riêng của way đó (+40 m khi chọn nhãn gần nhất).
  for (const L of LABELS) {
    const h = nearestStreetSeg(L[0], L[1], 12); if (!h) continue;
    (ways[h.wi].labels ||= []).push(L);
    if (!(L[2] & 4)) continue;
    const w0 = ways[h.wi], [ax0, az0] = w0.pts[h.k], [bx0, bz0] = w0.pts[h.k + 1];
    const l0 = Math.hypot(bx0 - ax0, bz0 - az0); if (l0 < 1) continue;
    const ux = (bx0 - ax0) / l0, uz = (bz0 - az0) / l0, px = ax0 + (bx0 - ax0) * h.t, pz = az0 + (bz0 - az0) * h.t;
    const got = new Set([h.wi]);
    stGrid.near(px, pz, (wj, k) => {
      if (got.has(wj)) return;
      const o = ways[wj], [ax, az] = o.pts[k], [bx, bz] = o.pts[k + 1];
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 1) return;
      if (Math.abs((dx * ux + dz * uz) / l) < 0.94) return;
      const tt = ((px - ax) * dx + (pz - az) * dz) / (l * l); if (tt < 0 || tt > 1) return;
      const d = Math.hypot(px - ax - dx * tt, pz - az - dz * tt), gap = d - wHW(w0) - wHW(o);
      if (d > 20 || gap <= -0.5 || gap >= 8) return;
      got.add(wj);
      const F = [L[0], L[1], L[2], L[3]]; F.far = true;
      (o.labels ||= []).push(F);
      stats.labFar = (stats.labFar || 0) + 1;
    });
  }
  // way TÁCH ở process_osm (SPLIT_WAYS: mapdata ROADS_DT[ri].sp = chỉ số way gốc) dùng CHUNG nhãn ảnh với nửa kia như khi còn là
  // 1 way (382: nửa đông Bến Bính không có camera riêng, trước khi tách hưởng nhãn 'không vạch tim' của 384 ≤ 150 m)
  {
    const grp = new Map();
    ways.forEach((w) => { const r = ROADS_DT[w.ri]; const g = r && r.sp >= 0 ? r.sp : w.ri; if (!grp.has(g)) grp.set(g, []); grp.get(g).push(w); });
    for (const list of grp.values()) {
      if (list.length < 2 || !list.some((w) => ROADS_DT[w.ri].sp >= 0)) continue;
      const all = list.flatMap((w) => w.labels || []);
      if (all.length) for (const w of list) w.labels = all.slice();
    }
  }
  // vạch qua đường giữa khối: node OSM crossing không thuộc vùng nút giao có zebra (rad + 4 m) và nằm trên lòng phố
  // (≤ hw + 2 m); bằng chứng chữ pano "có vạch qua đường" mà không có nút giao nào ≤ 45 m (m.unusedZ) → đoạn phố gần nhất
  // ≤ 15 m (pano_294 Thế Lữ, pano_079 Bến Bính). Vẽ bằng cách tách dải tại vạch (emitRun) — không cần shader mới.
  {
    const JG = ptGrid(junctions.filter((J) => !J.degenerate).map((J) => [J.x, J.z, J]));
    const nearZebJ = (x, z, pad) => JG(x, z, 49).some((e) => e[2].zebra && Math.hypot(e[0] - x, e[1] - z) < e[2].rad + pad);
    const add = (p, maxD, src) => {
      if (nearZebJ(p[0], p[1], 4)) return;
      const h = nearestStreetSeg(p[0], p[1], maxD); if (!h) return;
      const w = ways[h.wi]; if (src === 'osm' && h.d > wHW(w) + 2) return;
      const L = (w.xings ||= []);
      const [ax, az] = w.pts[h.k], [bx, bz] = w.pts[h.k + 1], segL = Math.hypot(bx - ax, bz - az);
      // trùng (≤ 8 m dọc cùng đoạn) → bỏ
      if (L.some((q) => q.k === h.k && Math.abs(q.t - h.t) * segL < 8)) return;
      L.push({ k: h.k, t: h.t, src });
    };
    for (const p of OSM_X) add(p, 9, 'osm');
    // chữ pano: có node OSM crossing ≤ 20 m → chữ tả CHÍNH vạch đó (pano_290 ↔ node Thế Lữ cách 12 m), không thêm vạch;
    // nhiều pano ≤ 25 m cùng tả 1 vạch (551 + 393 Đinh Tiên Hoàng) → 1 vạch ở pano GẦN NÚT GIAO nhất (vạch giữa khối hay ở
    // đầu đoạn gần nút; ảnh thật: vạch ngay trước 551 h180, còn 551 h000/393 h000 trống). KHÔNG lấy trung điểm (rơi vào
    // khoảng giữa 2 pano — chỗ cả 2 ảnh đều thấy trống).
    const xOsm = ptGrid(OSM_X), pz = [];
    const dJ = (x, z) => { let d = 1e9; for (const e of JG(x, z, 60)) d = Math.min(d, Math.hypot(e[0] - x, e[1] - z)); return d; };
    for (const m of MARKS) {
      if (!m.unusedZ || xOsm(m[0], m[1], 20).length) continue;
      const g = pz.find((q) => Math.hypot(q[0] - m[0], q[1] - m[1]) < 25);
      if (!g) pz.push([m[0], m[1], dJ(m[0], m[1])]);
      else { const d = dJ(m[0], m[1]); if (d < g[2]) { g[0] = m[0]; g[1] = m[1]; g[2] = d; } }
    }
    // nút ≤ 30 m: vạch dời 4 m dọc đoạn VỀ PHÍA nút (đầu khối) — đặt đúng chân camera thì không hướng nào thấy (551: ảnh
    // h180 thấy vạch cách 2-6 m về phía nút cách 25 m); xa hơn → không biết phía nào, giữ tại pano
    for (const q of pz) {
      let x = q[0], z = q[1];
      const h = q[2] <= 30 && nearestStreetSeg(x, z, 15);
      if (h) {
        const w = ways[h.wi], [ax, az] = w.pts[h.k], [bx, bz] = w.pts[h.k + 1], l = Math.hypot(bx - ax, bz - az) || 1;
        const ux = (bx - ax) / l * 4, uz = (bz - az) / l * 4;
        if (dJ(x + ux, z + uz) < dJ(x - ux, z - uz)) { x += ux; z += uz; } else { x -= ux; z -= uz; }
      }
      add([x, z], 15, 'pano');
    }
    for (const m of MARKS) delete m.unusedZ;
  }
  // đường ĐÔI (2 chiều xe là 2 way song song, có/không dải phân cách): mép lòng 2 dải cách nhau 0..8 m dọc ≥ 60% đoạn chạy
  // → mỗi dải là 1 chiều: KHÔNG tim vàng, vạch trắng phân làn (ảnh thật Lê Quang Đạo pano_216/478, cầu HVT)
  const dualRun = (w, P, cum) => {
    const L = cum[cum.length - 1]; if (L < 20) return false;
    const n = Math.max(3, Math.floor(L / 10)); let hit = 0;
    const hwA = wHW(w);
    for (let i = 0; i <= n; i++) {
      const u = L * i / n; let j = 0; while (j < P.length - 2 && cum[j + 1] < u) j++;
      const sl = Math.max(1e-6, cum[j + 1] - cum[j]), t = (u - cum[j]) / sl;
      const ux = (P[j + 1][0] - P[j][0]) / sl, uz = (P[j + 1][1] - P[j][1]) / sl;
      const x = P[j][0] + (P[j + 1][0] - P[j][0]) * t, z = P[j][1] + (P[j + 1][1] - P[j][1]) * t;
      let ok = false;
      stGrid.near(x, z, (wj, k) => {
        if (ok || wj === w.wi0) return;
        const o = ways[wj], [ax, az] = o.pts[k], [bx, bz] = o.pts[k + 1];
        const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); if (l < 1) return;
        if (Math.abs((dx * ux + dz * uz) / l) < 0.94) return;
        const tt = ((x - ax) * dx + (z - az) * dz) / (l * l); if (tt < 0 || tt > 1) return;
        const d = Math.hypot(x - ax - dx * tt, z - az - dz * tt), gap = d - hwA - wHW(o);
        if (gap > -0.5 && gap < 8) ok = true;
      });
      if (ok) hit++;
    }
    return hit >= 0.6 * (n + 1);
  };

  // lớp vỉa hè: bằng chứng chữ pano gần nhất trên way (≤ 120 m tới đa tuyến P / tới điểm), không có → SIDEWALK_BY_ROAD
  // (theo TỪNG Ô vỉa hè: phố dài đổi vật liệu dọc đường như ảnh thật — Mê Linh xám, đoạn công sở caro…)
  const paveAt = (w, x, z) => {
    let best = null, bd = 120 * 120;
    if (w.pave) for (const Pv of w.pave) { const d = (Pv[0] - x) ** 2 + (Pv[1] - z) ** 2; if (d < bd) { bd = d; best = Pv[2]; } }
    return best;
  };
  // PHÍA CÔNG VIÊN (phản biện W3-D vòng 2): chữ pano tả vỉa hè phía NHÀ ("caro đỏ-xám …; phần công viên lát gạch xám") —
  // lấy cho cả 2 bên làm bờ vườn Tố Hữu 223-226/043 thành caro đỏ (ảnh: đá xám). Ô vỉa hè có mép ngoài (đẩy ra 1,5 / 4 / 7 m)
  // nằm TRONG đa giác PARKS → lớp "phía công viên" (PAVE[3]) của bằng chứng gần nhất (≤ 150 m) thuộc CHÍNH vườn đó (điểm pano
  // ≤ 25 m tới đa giác; mặt lát là của vườn, không của way); không có → mặc định của way (SIDEWALK_BY_ROAD), KHÔNG lấy chữ phía nhà.
  const parkBB = PARKS.map((P) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of P) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    return [x0, z0, x1, z1];
  });
  const inPoly = (P, x, z) => {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
    return c;
  };
  const parkAt = (x, z) => {
    for (let k = 0; k < PARKS.length; k++) { const b = parkBB[k]; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; if (inPoly(PARKS[k], x, z)) return k; }
    return -1;
  };
  const parkEv = PARKS.map(() => []);
  for (const Pv of PAVE) {
    if (!Pv[3]) continue;
    for (let k = 0; k < PARKS.length; k++) {
      const b = parkBB[k]; if (Pv[0] < b[0] - 25 || Pv[0] > b[2] + 25 || Pv[1] < b[1] - 25 || Pv[1] > b[3] + 25) continue;
      if (inPoly(PARKS[k], Pv[0], Pv[1]) || distToPolyline(Pv, PARKS[k]) <= 25) parkEv[k].push(Pv);
    }
  }
  // lớp ô vỉa hè phía công viên: null = không giáp vườn; -1 = giáp vườn nhưng không có bằng chứng → mặc định way
  const parkLayer = (mx, mz, ux, uz) => {
    if (!PARKS.length) return null;
    let k = -1;
    for (const r of [1.5, 4, 7]) if ((k = parkAt(mx + ux * r, mz + uz * r)) >= 0) break;   // đa giác vườn Tố Hữu lùi ~4,6 m sau mép hè
    if (k < 0) return null;
    let best = -1, bd = 150 * 150;
    for (const Pv of parkEv[k]) { const d = (Pv[0] - mx) ** 2 + (Pv[1] - mz) ** 2; if (d < bd) { bd = d; best = Pv[3]; } }
    return best;
  };
  // LỚP GÓC vỉa hè nút giao giữa nhánh a và b (sửa 21/10/2026): bản cũ luôn lấy nhánh a (armSwLayer(a): bằng chứng 8 m dọc a / mặc định a) ⇒ góc giữa phố có bằng
  // chứng ca-rô (ven hồ Tam Bạc) và phố nhánh mặc định gạch xám ra XÁM/đỏ (97 + 9 tam giác trong 30 m quanh hồ — lệch màu ở góc
  // bo). Nay: phía công viên như cũ; rồi bằng chứng pano (≤ 120 m) GẦN GÓC NHẤT của 2 nhánh; không nhánh nào có → mặc định của
  // nhánh HẠNG cao hơn (bằng hạng: a như cũ).
  const cornerSwLayer = (a, b, probe) => {
    const pl = parkLayer(probe[0], probe[1], probe[2], probe[3]);
    if (pl != null) { stats.pavePark = (stats.pavePark || 0) + 1; return pl > 0 ? pl : SW_LAYER[a.swType] ?? RL.GACH_XAM; }
    let best = null, bd = 120 * 120;
    for (const arm of [a, b]) {
      const w = ways[arm.wi]; if (!w || !w.pave) continue;
      for (const Pv of w.pave) { const d = (Pv[0] - probe[0]) ** 2 + (Pv[1] - probe[1]) ** 2; if (d < bd) { bd = d; best = Pv[2]; } }
    }
    if (best != null) { stats.cornerEv = (stats.cornerEv || 0) + 1; return best; }
    const m = RANK[b.c] > RANK[a.c] ? b : a;
    return SW_LAYER[m.swType] ?? RL.GACH_XAM;
  };

  stats.tNodes = Math.round(_now() - t0);
  // ---------- 4) phát hình học ----------
  const tiles = new Map();
  const bufOf = (x, z, kind) => {
    const k = Math.floor(x / T) + ',' + Math.floor(z / T);
    let t = tiles.get(k); if (!t) tiles.set(k, t = { roads: newBuf(), sidewalk: newBuf() });
    return t[kind];
  };
  // bộ đệm typed array tự giãn (tránh mảng JS + GC khi phát ~200k đỉnh)
  function newBuf() { return { p: new Float32Array(3072), n: new Float32Array(3072), uv: new Float32Array(2048), s: new Float32Array(4096), z: new Float32Array(2048), idx: new Uint32Array(3072), vc: 0, ic: 0 }; }
  const grow = (a, need) => { if (need <= a.length) return a; let L = a.length * 2; while (L < need) L *= 2; const b = new a.constructor(L); b.set(a); return b; };
  const inRange = (x, z) => x * x + z * z < (emitR + T * 0.5) ** 2;
  // ---- CỘT ĐÈN TÍN HIỆU: cột PHẢI đứng trên vỉa hè ĐÃ PHÁT THẬT. Vị trí hình học (góc phải nhánh, mép bó vỉa +0,6 m)
  // KHÔNG đảm bảo: vỉa hè có thể bị cắt (foreign/swForeign: đường đôi, phố song song sát), nằm trong lòng phố khác, trong
  // đa giác nút giao hay khe giữa 2 làn đường đôi (phản biện WP6: 32/426 cột đứng trên nhựa/đất, vd. (-187,-577), Hồ Sen
  // (-114,712)). → ứng viên a.s+1,2 → a.s+8 m (1 m/bước) dọc mỗi nhánh phố; emit() ĐĂNG KÝ các tam giác mặt trên nằm trong
  // ô 4 m quanh ứng viên (bitmap ô 4 m + ô thô 32 m, lọc theo hộp bao của cả polygon — khỏi quét lại ~150k tam giác sau
  // khi phát: bản quét-sau tốn ~70 ms lúc JIT còn nguội); placeSignals() chọn ứng viên đầu tiên có tâm + vòng r 0,25 m đều
  // trên tam giác vỉa hè và không điểm nào trên tam giác lòng; không có → bỏ cột nhánh đó; y = mặt vỉa hè nội suy.
  const publicJunctions = () => junctions.map((J) => ({ x: J.x, z: J.z, h: J.h, rad: J.rad, signal: !!J.signal, zebra: !!J.zebra, sigSrc: J.sigSrc, ownS: !!J.ownS, plan: J.plan, arms: J.arms.map((a) => ({ c: a.c, dx: a.d[0], dz: a.d[1], ox: a.O[0], oz: a.O[1], setback: a.s ?? 0, trim: a.spec?.trim ?? a.s ?? 0, zebra: !!a.spec?.zebra, stop: !!a.spec?.stop, hw: a.hw, sw: a.sw, inbound: !!a.inbound, ph: a.ph ?? 0 })) }));
  const trafficContext = {};
  const signalLines = signalDisplayLines(deps.trafficRoads || ROADS_DT, publicJunctions(), R - 12, trafficContext);
  // Require agreement with actual traffic edges, not a photograph label that
  // may have spread from a nearby two-way street. Outside the core, CITYX owns
  // the shipped road meshes and keeps its existing marking bytes.
  const oneWayLanes=new Map(),disputedWays=new Set();
  for(const e of trafficContext.graph?.edges||[]){
    const tag=ROADS_DT[e.ri]?.traffic?.oneway;
    if(!tag||e.oneway!==tag){disputedWays.add(e.ri);continue;}
    oneWayLanes.set(e.ri,Math.max(1,Math.min(6,e.traffic?.lanes||2)));
  }
  for(const ri of disputedWays)oneWayLanes.delete(ri);
  // rev/CD9: strips (by way) whose painted centre is yellow (CDY/CDBL) — a two-way road to the player's eye.
  const yellowCentre = new Map();
  const sigCands = [];
  for(const line of signalLines){
    const pts=[], {x,z,tx,tz,hw,sw}=line;
    // Search the actual pavement on both sides, nearest the controlled line.
    // The full 25 cm footing must be on sidewalk and outside every road face.
    for(const side of [1,-1])for(let along=0;along<=8;along+=.5)
      for(const sign of along?[1,-1]:[1])for(let lateral=hw+.65;lateral<=hw+Math.max(.4,sw-.4);lateral+=.5)
        if(Math.hypot(along,lateral)<=14.5)pts.push([x+tx*along*sign-tz*lateral*side,z+tz*along*sign+tx*lateral*side]);
    const reach=Math.max(14.5,2*hw+sw),fallback=[];
    for(const side of [1,-1])for(let along=-8;along<=8;along+=.5)for(let lateral=.5;lateral<=reach;lateral+=.5)
      if(Math.hypot(along,lateral)<=reach)fallback.push({along,lateral,side,d:Math.hypot(along,lateral)});
    fallback.sort((a,b)=>a.d-b.d);
    for(const {along,lateral,side}of fallback)pts.push([x+tx*along-tz*lateral*side,z+tz*along+tx*lateral*side]);
    // The display frame follows the real stop-stripe tangent. Authored arm dx/dz
    // remain control metadata; a curved approach can differ by over 20 degrees.
    sigCands.push({pts,stop:[x,z],s:{dx:line.dx,dz:line.dz,tx,tz,nx:tz,nz:-tx,hw,phase:line.phase,plan:line.plan,jx:line.jx,jz:line.jz,ri:line.ri,dir:line.dir,inbound:true,entry:line.ref}});
  }
  const SG = (() => {
    if (!sigCands.length) return null;
    const SC = 4, RING = 0.55, ring = [[0, 0], [RING, 0], [-RING, 0], [0, RING], [0, -RING]];
    const G0 = Math.floor(-(R + T) / SC), GN = Math.ceil(2 * (R + T) / SC) + 2, bm = new Uint8Array(GN * GN);
    const CC = 8, GC = Math.ceil(GN / CC), cbm = new Uint8Array(GC * GC), want = new Map();
    for (const c of sigCands) for (const p of c.pts) for (const [ox, oz] of ring) {
      const ix = Math.floor((p[0] + ox) / SC) - G0, iz = Math.floor((p[1] + oz) / SC) - G0;
      if (ix >= 0 && iz >= 0 && ix < GN && iz < GN) { bm[ix * GN + iz] = 1; cbm[(ix >> 3) * GC + (iz >> 3)] = 1; want.set(ix * 100003 + iz, null); }
    }
    const cl = (v, n) => (v < 0 ? 0 : v > n - 1 ? n - 1 : v);
    let nT = 0;
    // polygon V ([x,y,z,...]) + tam giác cục bộ → đăng ký tam giác vào ô 4 m có ứng viên
    const reg = (V, tris, isSw) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const v of V) { if (v[0] < x0) x0 = v[0]; if (v[0] > x1) x1 = v[0]; if (v[2] < z0) z0 = v[2]; if (v[2] > z1) z1 = v[2]; }
      const X0 = Math.floor(x0 / SC) - G0, X1 = Math.floor(x1 / SC) - G0, Z0 = Math.floor(z0 / SC) - G0, Z1 = Math.floor(z1 / SC) - G0;
      if (X1 < 0 || Z1 < 0 || X0 >= GN || Z0 >= GN) return;
      let hit = false;
      for (let a = cl(X0, GN) >> 3; a <= cl(X1, GN) >> 3 && !hit; a++) for (let b = cl(Z0, GN) >> 3; b <= cl(Z1, GN) >> 3; b++) if (cbm[a * GC + b]) { hit = true; break; }
      if (!hit) return;
      for (const [ia, ib, ic] of tris) {
        const A = V[ia], B = V[ib], C = V[ic];
        const tx0 = cl(Math.floor(Math.min(A[0], B[0], C[0]) / SC) - G0, GN), tx1 = cl(Math.floor(Math.max(A[0], B[0], C[0]) / SC) - G0, GN);
        const tz0 = cl(Math.floor(Math.min(A[2], B[2], C[2]) / SC) - G0, GN), tz1 = cl(Math.floor(Math.max(A[2], B[2], C[2]) / SC) - G0, GN);
        let tri = null;
        for (let ix = tx0; ix <= tx1; ix++) for (let iz = tz0; iz <= tz1; iz++) {
          if (!bm[ix * GN + iz]) continue;
          const k = ix * 100003 + iz; let l = want.get(k); if (!l) want.set(k, l = []);
          if (!tri) { tri = [A[0], A[2], B[0], B[2], C[0], C[2], A[1], B[1], C[1], isSw]; nT++; }
          l.push(tri);
        }
      }
    };
    // tọa độ trọng tâm (u,v,w) nếu (x,z) trong tam giác (kể cả biên, dung sai 1e-6), không thì null
    const bary = (Tr, x, z) => {
      const d = (Tr[3] - Tr[5]) * (Tr[0] - Tr[4]) + (Tr[4] - Tr[2]) * (Tr[1] - Tr[5]); if (Math.abs(d) < 1e-9) return null;
      const u = ((Tr[3] - Tr[5]) * (x - Tr[4]) + (Tr[4] - Tr[2]) * (z - Tr[5])) / d, v = ((Tr[5] - Tr[1]) * (x - Tr[4]) + (Tr[0] - Tr[4]) * (z - Tr[5])) / d;
      return u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6 ? [u, v, 1 - u - v] : null;
    };
    const probe = (x, z) => {   // → { sw: y mặt vỉa hè cao nhất | null, road: có lòng đường }
      const l = want.get((Math.floor(x / SC) - G0) * 100003 + Math.floor(z / SC) - G0); let sw = null, road = false;
      if (l) for (const Tr of l) { const w = bary(Tr, x, z); if (!w) continue; if (Tr[9]) { const y = w[0] * Tr[6] + w[1] * Tr[7] + w[2] * Tr[8]; sw = sw === null ? y : Math.max(sw, y); } else road = true; }
      return { sw, road };
    };
    return { reg, probe, ring, nT: () => nT };
  })();
  function placeSignals(out) {
    if (!SG) return;
    let moved = 0, dropped = 0;
    for (const c of sigCands) {
      let ok = null;
      for (let i = 0; i < c.pts.length && !ok; i++) {
        const [px, pz] = c.pts[i]; let y = null, good = true;
        for (const [ox, oz] of SG.ring) { const r = SG.probe(px + ox, pz + oz); if (r.road || r.sw === null) { good = false; break; } if (!ox && !oz) y = r.sw; }
        if (good) { ok = { x: px, z: pz, y }; if (i) moved++; }
      }
      if (!ok) { dropped++; continue; }
      const side = Math.sign((c.stop[0] - ok.x) * c.s.nx + (c.stop[1] - ok.z) * c.s.nz) || 1;
      out.push(Object.assign({ x: ok.x, z: ok.z, y: ok.y, side }, c.s));
    }
    stats.sigMoved = moved; stats.sigDropped = dropped; stats.sigTris = SG.nT();
  }
  // thêm 1 đa giác (đỉnh [x,y,z,u,v,d]) + tam giác (chỉ số cục bộ), pháp tuyến want (đảo thứ tự nếu ngược)
  function emit(kind, V, tris, nrm, surf, zeb, junctionCorner = false) {
    let cx = 0, cz = 0; for (const v of V) { cx += v[0]; cz += v[2]; } cx /= V.length; cz /= V.length;
    if (!inRange(cx, cz)) return;
    const B = bufOf(cx, cz, kind), base = B.vc, nv = base + V.length;
    B.p = grow(B.p, nv * 3); B.n = grow(B.n, nv * 3); B.uv = grow(B.uv, nv * 2); B.s = grow(B.s, nv * 4); B.z = grow(B.z, nv * 2);
    B.idx = grow(B.idx, B.ic + tris.length * 3);
    const z0 = zeb ? zeb[0] : -1e4, z1 = zeb ? zeb[1] : 1e4;
    for (let i = 0; i < V.length; i++) {
      const v = V[i], j = base + i;
      B.p[j * 3] = v[0]; B.p[j * 3 + 1] = v[1]; B.p[j * 3 + 2] = v[2];
      B.n[j * 3] = nrm[0]; B.n[j * 3 + 1] = nrm[1]; B.n[j * 3 + 2] = nrm[2];
      B.uv[j * 2] = v[3]; B.uv[j * 2 + 1] = v[4];
      B.s[j * 4] = surf[0]; B.s[j * 4 + 1] = surf[1]; B.s[j * 4 + 2] = surf[2]; B.s[j * 4 + 3] = v[5] ?? 99;
      B.z[j * 2] = z0; B.z[j * 2 + 1] = z1;
    }
    B.vc = nv;
    for (const [a, b, c] of tris) {
      const A = V[a], Bv = V[b], C = V[c];
      const ux = Bv[0] - A[0], uy = Bv[1] - A[1], uz = Bv[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const flip = nx * nrm[0] + ny * nrm[1] + nz * nrm[2] < 0;
      if (junctionCorner) (B.cornerTriangles ||= []).push(B.ic / 3); // ROADCLEAR3
      B.idx[B.ic++] = base + a; B.idx[B.ic++] = base + (flip ? c : b); B.idx[B.ic++] = base + (flip ? b : c);
    }
    if (SG && nrm[1] > 0.5) SG.reg(V, tris, kind === 'sidewalk');   // mặt trên gần ứng viên cột đèn tín hiệu
  }
  const quadTris = [[0, 1, 2], [0, 2, 3]];
  // mặt đứng giữa 2 điểm mặt bằng p1→p2 từ yTop xuống yBot, pháp tuyến ngang về phía (fx,fz)
  function face(kind, p1, p2, yT1, yB1, yT2, yB2, fx, fz, u1, u2, surf) {
    const dx = p2[0] - p1[0], dz = p2[1] - p1[1];
    let nx = -dz, nz = dx; const l = Math.hypot(nx, nz); if (l < 1e-4) return; nx /= l; nz /= l;
    if (nx * fx + nz * fz < 0) { nx = -nx; nz = -nz; }
    emit(kind, [[p1[0], yT1, p1[1], u1, yT1 - yB1], [p2[0], yT2, p2[1], u2, yT2 - yB2], [p2[0], yB2, p2[1], u2, 0], [p1[0], yB1, p1[1], u1, 0]],
      quadTris, [nx, 0, nz], surf, null);
  }

  // mặt cắt dọc 1 đoạn chạy P (đa tuyến) trong [uA, uB] với nhát cắt đầu/cuối (null = vuông góc, [mx,mz] = miter)
  function sections(P, cum, uA, uB, cutA, cutB) {
    const out = [];
    const segAt = (u) => { let j = 0; while (j < P.length - 2 && cum[j + 1] < u) j++; return j; };
    const nrmOf = (j) => { const dx = P[j + 1][0] - P[j][0], dz = P[j + 1][1] - P[j][1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l, dx / l, dz / l]; };
    const push = (u, j, m) => {
      const t = Math.min(1, Math.max(0, (u - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])));
      const x = P[j][0] + (P[j + 1][0] - P[j][0]) * t, z = P[j][1] + (P[j + 1][1] - P[j][1]) * t;
      const nn = nrmOf(j);
      let mx = nn[0], mz = nn[1], k = 1;
      // miter m có thể NGƯỢC chiều pháp tuyến dải (nhánh đi ra khỏi nút ngược chiều way): đổi dấu để (mx,mz) luôn cùng
      // phía nn — vị trí off() không đổi, nhưng hướng mặt đứng bó vỉa/gờ suy từ mx,mz (trước: 91 mặt bó vỉa quay LƯNG về
      // lòng đường → bị cull, lộ khe hở xanh giữa lòng và vỉa hè, vd pano_457)
      if (m) { const dot = m[0] * nn[0] + m[1] * nn[1]; if (Math.abs(dot) > 0.3) { const sg = dot < 0 ? -1 : 1; mx = m[0] * sg; mz = m[1] * sg; k = 1 / Math.abs(dot); } }
      out.push({ x, z, mx, mz, k, u, dx: nn[2], dz: nn[3], h: gh(x, z) });
    };
    push(uA, segAt(uA), uA < 0.01 ? cutA : null);
    for (let j = 1; j < P.length - 1; j++) {
      if (cum[j] <= uA + 0.01 || cum[j] >= uB - 0.01) continue;
      const a = nrmOf(j - 1), b = nrmOf(j);
      const m = norm(a[0] + b[0], a[1] + b[1]), dot = m[0] * b[0] + m[1] * b[1];
      out.push({ x: P[j][0], z: P[j][1], mx: m[0], mz: m[1], k: 1 / Math.max(dot, 0.5), u: cum[j], dx: (a[2] + b[2]) / 2, dz: (a[3] + b[3]) / 2, h: gh(P[j][0], P[j][1]) });
    }
    push(uB, segAt(uB), uB > cum[cum.length - 1] - 0.01 ? cutB : null);
    // chia nhỏ: ô ≤ 48 m (cull theo ô) + bám địa hình (lệch > 3 cm so với nội suy → chia 8 m)
    const res = [out[0]];
    for (let i = 1; i < out.length; i++) {
      const A = out[i - 1], Bs = out[i], L = Bs.u - A.u;
      let n = Math.max(1, Math.ceil(L / 48));
      const hm = gh((A.x + Bs.x) / 2, (A.z + Bs.z) / 2);
      if (Math.abs(hm - (A.h + Bs.h) / 2) > 0.03) n = Math.max(n, Math.ceil(L / 8));
      for (let s = 1; s < n; s++) {
        const u = A.u + L * s / n, j = segAt(u);
        const t = Math.min(1, Math.max(0, (u - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j])));
        const x = P[j][0] + (P[j + 1][0] - P[j][0]) * t, z = P[j][1] + (P[j + 1][1] - P[j][1]) * t, nn = nrmOf(j);
        res.push({ x, z, mx: nn[0], mz: nn[1], k: 1, u, dx: nn[2], dz: nn[3], h: gh(x, z) });
      }
      res.push(Bs);
    }
    return res;
  }
  const off = (S, v) => [S.x + S.mx * v * S.k, S.z + S.mz * v * S.k];
  const nearMedian = (x, z) => {
    if (MEDIAN_SKIP.some(([qx, qz, qr]) => (x - qx) ** 2 + (z - qz) ** 2 < qr * qr)) return false;
    for (const L of MEDIANS) for (let i = 0; i < L.length - 1; i++) if (segDist(x, z, L[i][0], L[i][1], L[i + 1][0], L[i + 1][1]) < 9) return true;
    return false;
  };
  // LÒNG ĐƯỜNG KHÁC: vỉa hè không được mọc trong lòng/vỉa hè của phố khác (đường đôi, 2 phố song song sát nhau)
  const lumen = buildSegGrid(ways.map((w) => (STREET[w.c] ? w : { pts: [] })), 16);
  ways.forEach((w, wi) => { w.wi0 = wi; });
  const segBase2 = []; { let acc = 0; for (const w of ways) { segBase2.push(acc); acc += w.pts.length; } }
  const seenStamp = new Int32Array(ways.reduce((s2, w) => s2 + w.pts.length, 0) + 1); let stamp = 0;
  // ứng viên "phố khác" quanh 1 đoạn chạy: đoạn phố của way khác nằm trong hộp bao (+14 m), trừ đoạn chạm nút/cụm 2 đầu
  function foreignCands(P, w, nA, nB) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const out = [], cell = 16; stamp++;
    const touch = (N) => N === nA || N === nB || (N.cl && (N.cl === nA.cl || N.cl === nB.cl));
    for (let ix = Math.floor((x0 - 14) / cell); ix <= Math.floor((x1 + 14) / cell); ix++)
      for (let iz = Math.floor((z0 - 14) / cell); iz <= Math.floor((z1 + 14) / cell); iz++) {
        const l = lumen.cells.get(ix * 100003 + iz); if (!l) continue;
        for (const [wj, j] of l) {
          if (wj === w.wi0) continue;
          const key = segBase2[wj] + j; if (seenStamp[key] === stamp) continue; seenStamp[key] = stamp;
          const o = ways[wj];
          const [ax, az] = o.pts[j], [bx, bz] = o.pts[j + 1];
          const ohw = o.hw, win = RANK[o.c] > RANK[w.c] || (RANK[o.c] === RANK[w.c] && wj < w.wi0);
          if (touch(o.node[j]) || touch(o.node[j + 1])) {
            // đoạn chạm nút 2 đầu (phố cắt ngang ở nút giao) bỏ qua — TRỪ khi gần SONG SONG với đoạn chạy gần nhất
            // (làn nhập/tách chồng nhau, nút cầu Bính): khi đó vẫn chặn vỉa hè nằm TRONG lòng nó, chỉ xét điểm nằm
            // ngang thân đoạn (hình chiếu 0..1) để không cắt vỉa hè phố nối tiếp thẳng hàng ở nút miter.
            const L = Math.hypot(bx - ax, bz - az); if (L < 1) continue;
            const mx = (ax + bx) / 2, mz = (az + bz) / 2;
            let bi = 0, bd = Infinity;
            for (let i = 0; i < P.length - 1; i++) { const d = segDist(mx, mz, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < bd) { bd = d; bi = i; } }
            const qx = P[bi + 1][0] - P[bi][0], qz = P[bi + 1][1] - P[bi][1], ql = Math.hypot(qx, qz) || 1;
            if (Math.abs(((bx - ax) * qx + (bz - az) * qz) / (L * ql)) < 0.94 || bd > ohw + w.hw + w.sw) continue;
            out.push([ax, az, bx, bz, ohw - 0.2, -1, 1, wj, o.c]);
            continue;
          }
          out.push([ax, az, bx, bz, ohw - 0.2, win ? ohw + o.sw - 0.3 : -1, 0, wj, o.c]);
        }
      }
    return out;
  }
  // đoạn S1→S2 (theo tim) có đi gần ứng viên nào (≤ hw+sw+băng ứng viên)? — chỉ khi đó mới chia mịn
  function closeQuadOf(cands, reach) {
    return (S1, S2) => {
      for (const c of cands) {
        if (c[6]) {   // đoạn song song chạm nút: chỉ khi trung điểm ô nằm ngang thân đoạn và đủ gần
          const mx = (S1.x + S2.x) / 2, mz = (S1.z + S2.z) / 2, dx = c[2] - c[0], dz = c[3] - c[1];
          const t = ((mx - c[0]) * dx + (mz - c[1]) * dz) / (dx * dx + dz * dz);
          if (t > 0 && t < 1 && segDist(mx, mz, c[0], c[1], c[2], c[3]) < c[4] + reach) return true;
          continue;
        }
        const lim = Math.max(c[4], c[5]) + reach;
        if (segSegDist(S1.x, S1.z, S2.x, S2.z, c[0], c[1], c[2], c[3]) < lim) return true;
      }
      return false;
    };
  }
  // 2 = trong lòng phố khác, 1 = trong vỉa hè phố khác "thắng" (cấp cao hơn), 0 = sạch
  function foreign(x, z, cands) {
    let hit = 0;
    for (const c of cands) {
      if (c[6]) {   // đoạn song song chạm nút: chỉ "trong lòng" và chỉ khi điểm nằm ngang thân đoạn
        const dx = c[2] - c[0], dz = c[3] - c[1], t = ((x - c[0]) * dx + (z - c[1]) * dz) / (dx * dx + dz * dz);
        if (t > 0.02 && t < 0.98 && segDist(x, z, c[0], c[1], c[2], c[3]) < c[4]) return 2;
        continue;
      }
      const d = segDist(x, z, c[0], c[1], c[2], c[3]);
      if (d < c[4]) return 2;
      if (d < c[5]) hit = 1;
    }
    return hit;
  }

  for (const w of ways) {
    const n = w.pts.length;
    const street = !!STREET[w.c], hw = w.hw, sw = w.sw;
    const swLayer = SW_LAYER[deps.swTypeOf ? deps.swTypeOf(w.ri) : 'gach_xam'] ?? RL.GACH_XAM;
    const roadLayer = street ? RL.ASPHALT : w.c === 'w' ? RL.GACH_XAM : RL.CONCRETE;
    let ka = 0;
    for (let kb = 1; kb < n; kb++) {
      if (kb < n - 1 && w.armB[kb].cont) continue;
      if (!w.armF[ka].internal) emitRun(w, ka, kb, street, hw, sw, swLayer, roadLayer);
      ka = kb;
    }
  }

  // KHE ĐẤT GIỮA 2 LÀN ĐƯỜNG ĐÔI: OSM vẽ 2 chiều xe là 2 way song song cách nhau ~1-2 m (Hồ Sen pano_327, nút Bính,
  // đường lên cầu Bính) → giữa 2 dải nhựa lộ dải đất trống; ảnh thật pano_327: 1 mặt đường LIỀN (zebra chạy suốt). Mỗi
  // mép dải (chia ≤ 4 m) nhìn sang ứng viên phố khác GẦN SONG SONG (|cos| > 0,95) ở đúng phía đó; khe 0 < g ≤ 2,5 m
  // (khác cấp ≤ 1,2 m), cắt đúng khoảng liên tục kể cả đầu nhọn (ROADCLEAR3) → dải NHỰA phủ đúng khe,
  // thấp hơn dải 0,5 mm, UV thế giới, không vạch. (Thử dải phân cách nổi cho g > 1,2 m: trái ảnh pano_327 → bỏ.)
  // CẢ 2 way của cặp đều phát (gần nút giao dải 1 bên bị cắt lùi → chỉ bên kia còn mép): phần trùng khít, cùng UV thế
  // giới/màu, lệch nhau 0,5 mm (way chỉ số lớn thấp hơn) → không thấy z-fight. stats.gapFill = m² (tính cả trùng).
  function gapFill(w, p1a, p1b, p2a, p2b, y1, y2, cands) {
    for (const sg of [-1, 1]) {
      const e1 = sg < 0 ? p1a : p1b, e2 = sg < 0 ? p2a : p2b;
      const ex = e2[0] - e1[0], ez = e2[1] - e1[1], eL = Math.hypot(ex, ez); if (eL < 0.3) continue;
      const ux = ex / eL, uz = ez / eL, ox = -uz, oz = ux;   // (ox,oz) ⟂ mép; hướng "ra ngoài" = phía sg
      const sx = (e1[0] - (sg < 0 ? p1b : p1a)[0]), sz = (e1[1] - (sg < 0 ? p1b : p1a)[1]);
      const outS = ox * sx + oz * sz >= 0 ? 1 : -1;
      for (const c of cands) {
        const lo = c[7] > w.wi0 ? 0.0005 : 0.001;   // CẢ 2 way cùng phát (vùng nút giao chỉ 1 bên còn dải); trùng khít, cùng màu
        const cdx = c[2] - c[0], cdz = c[3] - c[1], cl = Math.hypot(cdx, cdz); if (cl < 1) continue;
        if (Math.abs((cdx * ux + cdz * uz) / cl) < 0.95) continue;
        const same = c[8] === w.c, gmax = same ? 2.5 : 1.2, ohw = c[4] + 0.2;
        if (segSegDist(e1[0], e1[1], e2[0], e2[1], c[0], c[1], c[2], c[3]) > ohw + gmax + 0.5) continue;
        // ROADCLEAR3: intersect the continuous seam interval. Requiring two
        // valid 4 m samples loses tapering ends and every gap below 5 cm.
        // c[4] is the foreign-sidewalk exclusion width (real half-width - .2).
        let nx=-cdz/cl,nz=cdx/cl;
        if((c[0]-(e1[0]+e2[0])/2)*nx+(c[1]-(e1[1]+e2[1])/2)*nz<0){nx=-nx;nz=-nz;}
        if((nx*ox+nz*oz)*outS<.7)continue;
        let low=0,high=1;
        const limit=(a,b,min,max)=>{
          const delta=b-a;
          if(Math.abs(delta)<1e-10){if(a<min||a>max)high=-1;return;}
          const t0=(min-a)/delta,t1=(max-a)/delta;
          low=Math.max(low,Math.min(t0,t1));high=Math.min(high,Math.max(t0,t1));
        };
        const projection=p=>((p[0]-c[0])*cdx+(p[1]-c[1])*cdz)/(cl*cl);
        const gap=p=>(c[0]-p[0])*nx+(c[1]-p[1])*nz-ohw;
        limit(projection(e1),projection(e2),-3/cl,1+3/cl);
        limit(gap(e1),gap(e2),0,gmax);
        if(high-low<1e-8)continue;
        const n=Math.max(1,Math.ceil(eL*(high-low)/4)),run=[];
        for(let i=0;i<=n;i++){
          const t=low+(high-low)*i/n,x=e1[0]+ex*t,z=e1[1]+ez*t,y=y1+(y2-y1)*t,g=Math.max(0,gap([x,z]));
          run.push([x,z,y,[x+nx*g,z+nz*g,g]]);
        }
        for (let i = 1; i <= n; i++) {
          const A = run[i - 1], B = run[i]; if (!A || !B) continue;
          const len = Math.hypot(B[0] - A[0], B[1] - A[1]), area = len * (A[3][2] + B[3][2]) / 2;
          if(area<1e-8)continue; // ROADCLEAR3: coincident ribbons have no seam.
          const yA = A[2] - lo, yB = B[2] - lo;
          emit('roads', [[A[0], yA, A[1], A[0], A[1]], [B[0], yB, B[1], B[0], B[1]], [B[3][0], yB, B[3][1], B[3][0], B[3][1]], [A[3][0], yA, A[3][1], A[3][0], A[3][1]]],
            A[3][2]<1e-7?[[0,1,2]]:B[3][2]<1e-7?[[0,1,3]]:quadTris, [0, 1, 0], [RL.ASPHALT, MK.WUV, 0], null); // ROADCLEAR3: a taper ends in one triangle.
          stats.gapFill = (stats.gapFill || 0) + area;
          // W2-A: surfaceAt phải biết mẩu nhựa phủ khe (trước đây trả 0,25 = vỉa hè ở đây → cây/cột/đèn đứng giữa lòng)
          gapQuads.push(A[0], A[1], B[0], B[1], B[3][0], B[3][1], A[3][0], A[3][1], ROAD_TOP + 0.004 * RANK[w.c] - lo);
        }
      }
    }
  }
  function emitRun(w, ka, kb, street, hw, sw, swLayer, roadLayer) {
    const sA = w.armF[ka].spec, sB = w.armB[kb].spec;
    if (!sA || !sB) return;
    const nA = w.node[ka], nB = w.node[kb];
    const P = w.pts.slice(ka, kb + 1), cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1];
    let anyIn = false;
    for (let i = 0; i < P.length - 1 && !anyIn; i++) if (segDist(0, 0, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]) < emitR + T * 0.5) anyIn = true;
    if (!anyIn) return;
    stats.runs++;
    // đoạn qua sông DƯỚI mặt cầu vòm có mô hình riêng (HVT/Bính: groundHeight − NoDeck > 1 m) → cắt dải; sông/kênh
    // không có mô hình cầu giữ dải phẳng 2,11 m làm MẶT CẦU (terrain cũng cho đi bộ trên cầu phẳng 2,05 ở tim đường)
    const gaps = [];
    {
      const ns = ARCH.length ? Math.max(1, Math.ceil(L / 4)) : 0;
      let g0 = -1;
      const ptAt = (u) => { let j = 0; while (j < P.length - 2 && cum[j + 1] < u) j++; const t = (u - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); return [P[j][0] + (P[j + 1][0] - P[j][0]) * t, P[j][1] + (P[j + 1][1] - P[j][1]) * t]; };
      for (let i = 0; i <= ns; i++) {
        const u = L * i / ns, [x, z] = ptAt(u), wet = onArch(x, z);
        if (wet && g0 < 0) g0 = u;
        if ((!wet || i === ns) && g0 >= 0) { const g1 = wet ? L : u; if (g1 - g0 > 8) gaps.push([Math.max(0, g0 - 2), Math.min(L, g1 + 2)]); g0 = -1; }
      }
      // W3-F: KHOẢNG MẶT CẦU NÂNG trên chính way này (cầu phố Lạc Long: BRIDGE_WAYS pts[i0..i1]) — deps.deckGapAt(ri,x,z);
      // biên dò 1 m rồi chia đôi tới ~1 cm: dải mặt đất dừng ĐÚNG chỗ mặt cầu bắt đầu (y hồ sơ = mặt đất, không bậc/không khe)
      if (deps.deckGapAt) {
        const inG = (u) => { const [x, z] = ptAt(u); return deps.deckGapAt(w.ri, x, z); };
        const n1 = Math.max(1, Math.ceil(L));
        let prev = inG(0), a0 = prev ? 0 : -1;
        const edge = (lo, hi) => { const vlo = inG(lo); for (let it = 0; it < 8; it++) { const m = (lo + hi) / 2; if (inG(m) === vlo) lo = m; else hi = m; } return (lo + hi) / 2; };
        for (let i = 1; i <= n1; i++) {
          const u = L * i / n1, cur = inG(u);
          if (cur && !prev) a0 = edge(L * (i - 1) / n1, u);
          if (!cur && prev) { gaps.push([a0, edge(L * (i - 1) / n1, u)]); a0 = -1; }
          prev = cur;
        }
        if (prev && a0 >= 0) gaps.push([a0, L]);
        gaps.sort((p, q) => p[0] - q[0]);
      }
      if (gaps.length) stats.waterGaps += gaps.length;
    }
    const pieces = (u0, u1) => {     // [u0,u1] trừ khoảng nước → [[a,b,capA,capB]]
      const out = []; let a = u0, capA = false;
      for (const [g0, g1] of gaps) {
        if (g1 <= a || g0 >= u1) continue;
        if (g0 > a) out.push([a, g0, capA, true]);
        a = Math.max(a, g1); capA = true;
      }
      if (u1 > a) out.push([a, u1, capA, false]);
      return out;
    };
    // ---- vạch kẻ theo cấp + bằng chứng pano (≤ 14 m) ----
    // W3-D: mặc định theo cấp CHỈ còn ở p/s (+ t đủ rộng); NHÃN ẢNH pano trên cùng way (≤ 150 m) quyết định trước,
    // rồi mới tới chữ mô tả (≤ 14 m). Bản cũ: t luôn vàng đứt, s luôn vàng + mép; bằng chứng chỉ THÊM vạch → AUDIT3 MARK:
    // tim vàng trên phố hẹp Hạ Lý/Dư Hàng/Mê Linh/Chùa Hàng/Cầu Đất (111 115 129 143 336 345 372 102 106 308), vạch vàng
    // trên từng chiều của đường đôi (216 478). Bề rộng lòng: `ROADS_DT[ri].w` nếu generator có (W3-A), không thì theo cấp.
    let pat = 0, laneCount = 99;
    if (street) {
      const wid = deps.widthOf ? deps.widthOf(w.ri, w.c) : (ROADS_DT[w.ri] && ROADS_DT[w.ri].w) || 2 * hw;
      const dual = w.c !== 'p' && dualRun(w, P, cum);
      const gut = w.c === 'p' || w.c === 's' ? MK.GUTTER : 0;
      // Đợt 6 W6-B: tim mặc định theo THỐNG KÊ ĐỌC ẢNH toàn thành phố (ROAD_MARK_DEFAULT, khoá cấp + lòng ≥ 8 m: mã tim phổ biến
      // nhất trên 549 pano) thay cho luật cứng. Kết quả đọc 21/10: p≥8 vàng đôi 69 %, s≥8 vàng đứt 56 % (không 20 %), t≥8 vàng đứt
      // 72 %, r≥8 vàng đứt 50 % (n 12), s/t < 8 m + r + h phần lớn KHÔNG vạch ⇒ gần trùng luật cũ (G11 "t nên không vạch" KHÔNG
      // đúng với ảnh); cái thiếu là ĐỘ PHỦ nhãn (nay mọi pano + lan 250 m). Lớp ít mẫu (null) → luật cũ.
      const DF = deps.MARK_DEFAULT && deps.MARK_DEFAULT[w.c + (wid >= 8 ? 1 : 0)];
      if (DF) {
        const c = DF.c;
        // mép: theo cấp như cũ (p, s lòng ≥ 8 m) — model đọc ảnh SÓT vạch mép nên tỉ lệ DF.edge không dùng (gen_roadmarks)
        pat = (c & 2 ? MK.CDBL : c & 1 ? MK.CDY : c & 4 ? MK.CDW : 0) | (w.c === 'p' || (w.c === 's' && wid >= 8) ? MK.EDGE : 0) | gut;
        if (dual && (pat & MK.CDY)) pat = (pat & ~MK.CDY) | MK.CDW;   // 1 dải của đường đôi: tim trắng đứt (như mặc định cũ)
        if (w.c === 'p' && (pat & MK.CDBL)) pat |= MK.LANES;
        stats.marks.dfData = (stats.marks.dfData || 0) + 1;
      } else if (w.c === 'p') pat = MK.CDBL | MK.EDGE | MK.LANES | MK.GUTTER;
      else if (w.c === 's') pat = wid >= 8 ? ((dual ? MK.CDW : MK.CDY) | MK.EDGE | MK.GUTTER) : MK.GUTTER;
      else if (w.c === 't') pat = wid >= 8 ? (dual ? MK.CDW : MK.CDY) : 0;
      if (dual) stats.marks.dual++;
      // nhãn ảnh gần nhất trên way này (khoảng cách tới đa tuyến đoạn chạy ≤ LAB_R; nhãn lan từ dải đối diện +40 m). Đợt 6 W6-B:
      // nhãn ở MỌI pano (đọc ảnh) → tầm 150 → 250 m: đoạn giữa 2 pano cùng way (cách ≤ 500 m) lấy nhãn pano gần hơn thay vì mặc định
      // Nhiều pano nằm TRÊN cùng một đoạn chạy (d ≈ 0–2 m) → chọn nhãn gần nhất là ngẫu nhiên (Lạch Tray 408–413: 1 pano đọc
      // sai 'vàng liền' từng kẻ vàng đôi cả đoạn) ⇒ BỎ PHIẾU giữa các nhãn trong (gần nhất + 20 m): tim theo đa số (nhãn người ×2,
      // nhãn lan từ dải đối diện ×0,5; hoà → nhãn gần nhất), mép (64) / mờ (256) theo đa số trọng số.
      let lab = 0, lbd = LAB_R;
      if (w.labels) {
        const C = [];
        for (const Lb of w.labels) { const d = distToPolyline([Lb[0], Lb[1]], P) + (Lb.far ? 40 : 0); if (d < LAB_R) C.push([d, Lb]); if (d < lbd) { lbd = d; lab = Lb[2]; } }
        if (C.length > 1) {
          const vt = new Map(); let wsum = 0, we = 0, wf = 0;
          for (const [d, Lb] of C) {
            if (d > lbd + 20) continue;
            const wt = (Lb[3] ? 2 : 1) * (Lb.far ? 0.5 : 1), c = Lb[2] & 39;
            vt.set(c, (vt.get(c) || 0) + wt); wsum += wt; if (Lb[2] & 64) we += wt; if (Lb[2] & 256) wf += wt;
          }
          let bc = lab & 39, bv = vt.get(bc) || 0;
          for (const [c, v] of vt) if (v > bv) { bv = v; bc = c; }
          lab = bc | (we * 2 >= wsum ? 64 : 0) | (wf * 2 >= wsum ? 256 : 0);
          if (vt.size > 1) stats.marks.vote = (stats.marks.vote || 0) + 1;
        }
      }
      if (lab) {
        // vạch mép: nhãn ảnh 64 = THẤY mép (cả phố t/r); không bit → như trước (p/s có mép; tim 'không vạch' thì chỉ p)
        const eb = lab & 64 ? MK.EDGE : (w.c === 'p' || w.c === 's' ? MK.EDGE : 0);
        const edge = eb | gut;
        if (lab & 32) pat = (lab & 64 || w.c === 'p' ? MK.EDGE : 0) | gut;
        else if (lab & 2) pat = MK.CDBL | edge | (w.c === 'p' ? MK.LANES : 0);
        else if (lab & 1) pat = MK.CDY | edge;
        else if (lab & 4) pat = MK.CDW | edge;
        if ((lab & 256) && !(lab & 32)) { pat |= MK.FADED; stats.marks.faded = (stats.marks.faded || 0) + 1; }
        stats.marks.lab++;
      } else {
        let ev = 0, bx0 = Infinity, bx1 = -Infinity, bz0 = Infinity, bz1 = -Infinity;
        for (const [x, z] of P) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (z < bz0) bz0 = z; if (z > bz1) bz1 = z; }
        for (const m of MARKS) {
          if (m[0] < bx0 - 14 || m[0] > bx1 + 14 || m[1] < bz0 - 14 || m[1] > bz1 + 14) continue;
          for (let i = 0; i < P.length - 1; i++) if (segDist(m[0], m[1], P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]) < 14) ev |= m[2];
        }
        if (ev & 7) stats.marks.ev++; else stats.marks.def++;
        if (ev & 2) pat = (pat & ~(MK.CDY | MK.CDW)) | MK.CDBL;
        else if ((ev & 1) && !(pat & MK.CDBL)) pat = (pat & ~MK.CDW) | MK.CDY;
        else if ((ev & 4) && !(pat & (MK.CDBL | MK.CDY))) pat |= MK.CDW;
      }
      // Đ3-W5-D: lòng < 6 m (ngõ Tam Bạc bắc 5,5 m — ghi đè pano street_fit) không có vạch tim/làn: nhãn ảnh lan ≤ 150 m từ
      // đầu nút rộng (221) từng kẻ tim vàng giữa ngõ (ảnh 520/336: mặt ngõ trơn)
      if (wid < 6) pat &= ~(MK.CDY | MK.CDBL | MK.CDW | MK.LANES | MK.FADED);
      if ((pat & (MK.CDY | MK.CDBL)) && oneWayLanes.has(w.ri) && P.every(([x,z])=>x*x+z*z<=(R-12)**2)) {
        pat=(pat&~(MK.CDY|MK.CDBL|MK.CDW))|MK.LANES;
        laneCount=oneWayLanes.get(w.ri);
      }
      if (!(pat & (MK.CDY | MK.CDBL | MK.CDW|MK.LANES))) stats.marks.none++;
      if (pat & (MK.CDY | MK.CDBL)) { let ys = yellowCentre.get(w.ri); if (!ys) yellowCentre.set(w.ri, ys = []); ys.push(P); }
    }
    // mặt nhựa nâng theo cấp (+4 mm/cấp): 2 dải chồng nhau (đường đôi/nhánh song song) → dải cấp cao thắng, không z-fight
    // (+1,5 mm cho way lẻ: 2 dải CÙNG cấp chồng nhau — làn nhập/tách nông không chèn nút — không z-fight vạch kẻ ở gần)
    const yR = ROAD_TOP + 0.004 * RANK[w.c] + 0.0015 * (w.si & 1);
    const cands = street && sw > 0 ? foreignCands(P, w, nA, nB) : [];
    // ---- lòng đường ----
    const u0 = sA.trim, u1 = L - sB.trim;
    if (u1 - u0 > 0.2) {
      const zebOK = street && u1 - u0 >= 14;
      // aZeb = u của 2 đầu dải tại NÚT GIAO (vạch kẻ dừng trước nút; nối miter/đường cụt: vạch chạy liền)
      const zeb = [sA.junc ? u0 : -1e4, sB.junc ? u1 : 1e4];
      const seed = ((w.si * 131 + ka * 17) & 255) << 13;   // W3-F: si (chỉ số way trước khi bỏ cầu nâng) → seed phố khác giữ nguyên
      const zFirst = (zebOK && sA.zebra ? MK.ZEB0 : 0) | (zebOK && sA.stop && sA.displayStop!==false ? MK.STOP0 : 0);
      const zLast = (zebOK && sB.zebra ? MK.ZEB1 : 0) | (zebOK && sB.stop && sB.displayStop!==false ? MK.STOP1 : 0);
      // W3-D: VẠCH QUA ĐƯỜNG GIỮA KHỐI tại u = uc → tách dải ở uc + 1,5: phần trước vẽ zebra ở CUỐI (aZeb.y = uc + 2,3 →
      // vạch u ∈ [uc − 1,5; uc + 1,5]), phần sau mang ZEB0 với aZeb.x = uc − 2,3 (không vẽ lại, chỉ để tim đường dừng/tiếp
      // tục cách vạch 3,3 m như ở nút giao). Shader roadtex.js không đổi.
      const xu = [];
      if (street && w.xings) {
        const us = [];
        for (const q of w.xings) if (q.k >= ka && q.k < kb) { const j = q.k - ka; us.push(cum[j] + q.t * (cum[j + 1] - cum[j])); }
        us.sort((p1, p2) => p1 - p2);
        for (const u of us) if (u > u0 + 7 && u < u1 - 7 && (!xu.length || u - xu[xu.length - 1] > 9)) xu.push(u);
        stats.midX += xu.length;
        if (xu.length && (stats.midXs ||= []).length < 400) for (const u of xu) { let j = 0; while (j < P.length - 2 && cum[j + 1] < u) j++; const t = (u - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); stats.midXs.push([+(P[j][0] + (P[j + 1][0] - P[j][0]) * t).toFixed(1), +(P[j][1] + (P[j + 1][1] - P[j][1]) * t).toFixed(1)]); }
      }
      const spl = xu.map((u) => u + 1.5);
      for (const [a, b, gA, gB] of pieces(u0, u1)) {
        const subs = []; { let s0 = a; for (let i = 0; i < spl.length; i++) if (spl[i] > s0 + 0.05 && spl[i] < b - 0.05) { subs.push([s0, spl[i]]); s0 = spl[i]; } subs.push([s0, b]); }
        let Sfirst = null, Slast = null;   // mặt cắt đầu/cuối của cả mẩu (nắp đường cụt)
        for (const [sa, sb] of subs) {
          const iP = spl.findIndex((v) => Math.abs(v - sa) < 1e-6), iN = spl.findIndex((v) => Math.abs(v - sb) < 1e-6);
          const zebS = [iP >= 0 ? xu[iP] - 2.3 : zeb[0], iN >= 0 ? xu[iN] + 2.3 : zeb[1]];
          const pr = pat | seed | (iP >= 0 ? MK.ZEB0 : zFirst) | (iN >= 0 ? MK.ZEB1 : zLast);
          const Ss = sections(P, cum, sa, sb, sa === a && !gA ? sA.cut : null, sb === b && !gB ? sB.cut : null);
          if (!Sfirst) Sfirst = Ss[0];
          Slast = Ss[Ss.length - 1];
          for (let i = 0; i < Ss.length - 1; i++) {
            const S1 = Ss[i], S2 = Ss[i + 1];
            const y1 = S1.h + yR, y2 = S2.h + yR;
            const p1a = off(S1, -hw), p1b = off(S1, hw), p2a = off(S2, -hw), p2b = off(S2, hw);
            let pq = pr;
            if (w.c === 'p' && (pq & (MK.CDBL | MK.CDY | MK.CDW)) && nearMedian((S1.x + S2.x) / 2, (S1.z + S2.z) / 2)) pq &= ~(MK.CDBL | MK.CDY | MK.CDW);
            // Asphalt does not use the curb-distance channel. Store the
            // confirmed full-carriageway lane count there; 99 remains legacy.
            emit('roads', [[p1a[0], y1, p1a[1], S1.u, -hw,laneCount], [p1b[0], y1, p1b[1], S1.u, hw,laneCount], [p2b[0], y2, p2b[1], S2.u, hw,laneCount], [p2a[0], y2, p2a[1], S2.u, -hw,laneCount]],
              quadTris, [0, 1, 0], [roadLayer, pq, hw], zebS);
            if (cands.length) gapFill(w, p1a, p1b, p2a, p2b, y1, y2, cands);
            if (!street) {   // ngõ: gờ 2 bên xuống đất (không có bó vỉa che)
              for (const sg of [-1, 1]) {
                const q1 = sg < 0 ? p1a : p1b, q2 = sg < 0 ? p2a : p2b;
                face('roads', q1, q2, y1, S1.h - 0.05, y2, S2.h - 0.05, S1.mx * sg, S1.mz * sg, S1.u, S2.u, [RL.CURB, MK.FACE, 0]);
              }
            }
          }
        }
        const capAt = (Sx, dirSign) => {   // nắp cuối dải (đường cụt, miệng ngõ, mép sông)
          const p1 = off(Sx, -hw), p2 = off(Sx, hw), y = Sx.h + yR;
          face('roads', p1, p2, y, Sx.h - 0.05, y, Sx.h - 0.05, Sx.dx * dirSign, Sx.dz * dirSign, -hw, hw, [RL.CURB, MK.FACE, 0]);
        };
        if (gA || (a === u0 && sA.capA)) capAt(Sfirst, -1);
        if (gB || (b === u1 && sB.capA)) capAt(Slast, 1);
      }
    }
    // ---- vỉa hè 2 bên ----
    const closeQuad = closeQuadOf(cands, hw + sw);
    // (x,z) trên mép trong vỉa hè, (ux,uz) hướng dải, (ox,oz) pháp tuyến ra ngoài: có làn phố khác GẦN SONG SONG ở phía đó
    // mà mép lòng của nó cách ≤ 2,5 m (khác cấp ≤ 1,2 m)? — cùng tiêu chí gapFill (đường đôi: khe phủ nhựa, không vỉa hè)
    const dualGap = (x, z, ux, uz, ox, oz) => {
      for (const c of cands) {
        const cdx = c[2] - c[0], cdz = c[3] - c[1], cl = Math.hypot(cdx, cdz); if (cl < 1) continue;
        if (Math.abs((cdx * ux + cdz * uz) / cl) < 0.95) continue;
        const t = ((x - c[0]) * cdx + (z - c[1]) * cdz) / (cl * cl); if (t < 0 || t > 1) continue;
        const fx = c[0] + cdx * t - x, fz = c[1] + cdz * t - z, d = Math.hypot(fx, fz), g = d - c[4] - 0.2;
        if (g > (c[8] === w.c ? 2.5 : 1.2) || g < -0.5 || fx * ox + fz * oz < 0.7 * d) continue;
        return true;
      }
      return false;
    };
    if (street && sw > 0) {
      for (const side of [0, 1]) {
        const sg = side ? 1 : -1;
        const st = sA.sw ? sA.sw[side] : null, en = sB.sw ? sB.sw[1 - side] : null;
        if (!st || !en) continue;
        const e0 = st.e, e1 = L - en.e;
        if (e1 - e0 < 0.2) continue;
        for (const [a, b, gA, gB] of pieces(e0, e1)) {
          const S0 = sections(P, cum, a, b, gA ? null : st.cut, gB ? null : en.cut);
          const vin = sg * hw, vout = sg * (hw + sw), vmid = sg * (hw + sw * 0.5);
          // lọc vỉa hè lấn phố khác: ô nào có ứng viên gần thì chia mịn 5 m rồi kiểm từng ô (giữa ô + mép trong)
          const S = [];
          const bad = (S1, S2) => {
            if (!cands.length) return 0;
            const m1 = off(S1, vmid), m2 = off(S2, vmid), c1 = off(S1, vin), c2 = off(S2, vin);
            const f = Math.max(foreign((m1[0] + m2[0]) / 2, (m1[1] + m2[1]) / 2, cands), foreign((c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2, cands));
            if (f) return f;
            // mép trong nhìn sang làn đường đôi song song cách ≤ 2,5 m → không vỉa hè trong khe (gapFill phủ nhựa)
            const [ux, uz] = norm(c2[0] - c1[0], c2[1] - c1[1]), ol = Math.hypot(S1.mx, S1.mz) || 1;
            return dualGap((c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2, ux, uz, sg * S1.mx / ol, sg * S1.mz / ol) ? 2 : 0;
          };
          for (let i = 0; i < S0.length; i++) {
            if (i > 0 && cands.length && closeQuad(S0[i - 1], S0[i])) {
              const A = S0[i - 1], Bq = S0[i], n = Math.ceil((Bq.u - A.u) / 5);
              const [ddx, ddz] = norm(Bq.x - A.x, Bq.z - A.z);   // 2 mặt cắt liên tiếp luôn trên CÙNG 1 đoạn thẳng
              for (let q = 1; q < n; q++) {   // điểm chia: nội suy tuyến tính, mặt cắt vuông góc đoạn
                const t = q / n;
                S.push({ x: A.x + (Bq.x - A.x) * t, z: A.z + (Bq.z - A.z) * t, mx: -ddz, mz: ddx, k: 1, u: A.u + (Bq.u - A.u) * t, dx: ddx, dz: ddz, h: A.h + (Bq.h - A.h) * t, sub: true });
              }
            }
            S.push(S0[i]);
          }
          let prevSkip = false;
          for (let i = 0; i < S.length - 1; i++) {
            const S1 = S[i], S2 = S[i + 1];
            if (bad(S1, S2) && (S1.sub || S2.sub || closeQuad(S1, S2))) { if (!prevSkip && i > 0) capAt(S1, 1); prevSkip = true; stats.swForeign = (stats.swForeign || 0) + 1; continue; }
            if (prevSkip) capAt(S1, -1);
            prevSkip = false;
            const t1 = S1.h + SIDEWALK_TOP, t2 = S2.h + SIDEWALK_TOP;
            const i1 = off(S1, vin), o1 = off(S1, vout), i2 = off(S2, vin), o2 = off(S2, vout);
            const paint = isWater((i1[0] + i2[0]) / 2, (i1[1] + i2[1]) / 2) ? MK.PAINT : 0;   // trên cầu
            let lay = swLayer;
            const omx = (o1[0] + o2[0]) / 2, omz = (o1[1] + o2[1]) / 2, oux = omx - (i1[0] + i2[0]) / 2, ouz = omz - (i1[1] + i2[1]) / 2, oul = Math.hypot(oux, ouz) || 1;
            const pl = parkLayer(omx, omz, oux / oul, ouz / oul);
            if (pl != null) { if (pl > 0) lay = pl; stats.pavePark = (stats.pavePark || 0) + 1; if (pl > 0) stats.paveParkEv = (stats.paveParkEv || 0) + 1; }
            else if (w.pave) { const v = paveAt(w, (o1[0] + i2[0]) / 2, (o1[1] + i2[1]) / 2); if (v != null) { lay = v; stats.paveEv = (stats.paveEv || 0) + 1; } }
            const tileV = [[i1[0], t1, i1[1], S1.u, 0, 0], [o1[0], t1, o1[1], S1.u, sw, sw], [o2[0], t2, o2[1], S2.u, sw, sw], [i2[0], t2, i2[1], S2.u, 0, 0]];
            // Miter cuts can shorten one edge to centimetres while its opposite
            // spans metres. Ribbon UVs then fan/stretch the approved tile pattern.
            // Reuse the junction world-UV path only for these distorted quads;
            // preserve positions, curb distances, layer and ordinary street UVs.
            const distorted = quadTris.some(ids => {
              const scales = ids.map((a,j) => {
                const b=ids[(j+1)%3],A=tileV[a],B=tileV[b];
                return Math.hypot(A[0]-B[0],A[2]-B[2])/Math.max(1e-8,Math.hypot(A[3]-B[3],A[4]-B[4]));
              });
              return Math.max(...scales)>8*Math.min(...scales);
            });
            if (distorted) for (const v of tileV) { v[3]=v[0];v[4]=v[2]; }
            emit('sidewalk', tileV, quadTris, [0, 1, 0], [lay, paint | (distorted ? MK.WUV : 0), hw], null);
            // mặt đứng bó vỉa (về phía lòng đường) + mép lưng xuống đất
            face('sidewalk', i1, i2, t1, S1.h + ROAD_TOP, t2, S2.h + ROAD_TOP, -S1.mx * sg, -S1.mz * sg, S1.u, S2.u, [RL.CURB, MK.FACE | paint, 0]);
            face('sidewalk', o1, o2, t1, S1.h - 0.05, t2, S2.h - 0.05, S1.mx * sg, S1.mz * sg, S1.u, S2.u, [RL.CURB, MK.FACE | MK.BACK, 0]);
          }
          function capAt(Sx, dirSign) {
            const p1 = off(Sx, vin), p2 = off(Sx, vout), y = Sx.h + SIDEWALK_TOP;
            face('sidewalk', p1, p2, y, Sx.h - 0.05, y, Sx.h - 0.05, Sx.dx * dirSign, Sx.dz * dirSign, 0, sw, [RL.CURB, MK.FACE, 0]);
          }
          if (gA || (a === e0 && st.cap)) capAt(S[0], -1);
          if (!prevSkip && (gB || (b === e1 && en.cap))) capAt(S[S.length - 1], 1);
        }
      }
    }
  }

  stats.tRuns = Math.round(_now() - t0);
  // ---------- 5) nút giao: đa giác lòng + vỉa hè góc ----------
  const signals = [];
  for (const J of junctions) {
    if (!inRange(J.x, J.z)) continue;
    const arms = J.arms, k = arms.length;
    const yR = ROAD_TOP + 0.004 * Math.max(...arms.map((a) => RANK[a.c]), ...J.nodes.flatMap((N) => N.major.map((a) => RANK[a.c])));
    const y = J.h + yR, ys = J.h + SIDEWALK_TOP;
    const anyStreet = J.nodes.some((N) => N.major.some((a) => STREET[a.c]));
    const layer = anyStreet ? RL.ASPHALT : J.nodes.some((N) => N.major.some((a) => a.c === 'h')) ? RL.CONCRETE : RL.GACH_XAM;
    const poly = [];
    const push = (p) => { const l = poly[poly.length - 1]; if (l && Math.abs(l[0] - p[0]) < 0.01 && Math.abs(l[1] - p[1]) < 0.01) return; poly.push(p); };
    if (J.degenerate) {   // cụm không còn nhánh ngoài: phủ bao lồi các nút + bề rộng
      for (const N of J.nodes) for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4; push([N.x + Math.cos(an) * 4, N.z + Math.sin(an) * 4]); }
    } else {
      for (let i = 0; i < k; i++) {
        const a = arms[i], nA = nR(a.d), C = J.corners[i];
        push(lineAt(a.O, -nA[0], -nA[1], a.hw, a.d, a.s));
        push(lineAt(a.O, nA[0], nA[1], a.hw, a.d, a.s));
        for (const p of C.curb) push(p);
      }
    }
    if (poly.length > 2 && Math.abs(poly[0][0] - poly[poly.length - 1][0]) < 0.01 && Math.abs(poly[0][1] - poly[poly.length - 1][1]) < 0.01) poly.pop();
    let area = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) area += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
    if (Math.abs(area) > 0.1 && !J.degenerate) {
      let tris = earClip(poly);
      if (tris.length < poly.length - 4) { stats.fanFallback = (stats.fanFallback || 0) + 1; tris = []; const c = poly.length; poly.push([J.x, J.z]); for (let i = 0; i < c; i++) tris.push([c, i, (i + 1) % c]); }
      emit('roads', poly.map((p) => [p[0], y, p[1], p[0], p[1]]), tris, [0, 1, 0], [layer, MK.WUV, 0], null);
      J.poly = poly; J.yTop = yR;
    }
    if (J.degenerate) continue;
    for (const C of J.corners) {
      const a = C.a, b = C.b;
      if (C.skirt && C.curb && C.curb.length > 1)
        for (let i = 0; i < C.curb.length - 1; i++) face('roads', C.curb[i], C.curb[i + 1], y, J.h - 0.05, y, J.h - 0.05, (C.curb[i][0] + C.curb[i + 1][0]) / 2 - J.x, (C.curb[i][1] + C.curb[i + 1][1]) / 2 - J.z, 0, 1, [RL.CURB, MK.FACE, 0]);
      if (!C.piece) continue;
      const nA = nR(a.d), nB = nR(b.d);
      let curb, back;
      if (C.type === 'fillet') {
        curb = [];
        if (C.eA > C.tuA + 0.01) curb.push(lineAt(a.O, nA[0], nA[1], a.hw, a.d, C.eA));
        curb.push(...C.curb);
        if (C.eB > C.tuB + 0.01) curb.push(lineAt(b.O, -nB[0], -nB[1], b.hw, b.d, C.eB));
        back = [lineAt(a.O, nA[0], nA[1], a.hw + a.sw, a.d, C.eA)];
        if (C.useQ && C.Q) { const l = back[0]; if (Math.hypot(C.Q[0] - l[0], C.Q[1] - l[1]) > 0.01) back.push(C.Q); }
        const eB = lineAt(b.O, -nB[0], -nB[1], b.hw + b.sw, b.d, C.eB);
        const l = back[back.length - 1]; if (Math.hypot(eB[0] - l[0], eB[1] - l[1]) > 0.01) back.push(eB);
      } else { curb = C.curb; back = C.back; }
      if (!back || back.length < 1 || curb.length < 2) continue;
      // mép ngoài góc (giữa polyline lưng) đẩy ra xa tâm nút → kiểm phía công viên
      const bm = back[back.length >> 1], bdx = bm[0] - J.x, bdz = bm[1] - J.z, bdl = Math.hypot(bdx, bdz) || 1;
      const swL = cornerSwLayer(a, b, [bm[0], bm[1], bdx / bdl, bdz / bdl]);
      const V = [];
      for (const p of curb) V.push([p[0], ys, p[1], p[0], p[1], 0]);
      for (const p of back) V.push([p[0], ys, p[1], p[0], p[1], Math.min(4, distToPolyline(p, curb))]);
      const zt = zipper(curb.length, back.length, curb, back).map(([ca, ia, cb, ib, cc, ic]) => [ca ? curb.length + ia : ia, cb ? curb.length + ib : ib, cc ? curb.length + ic : ic]);
      emit('sidewalk', V, zt, [0, 1, 0], [swL, MK.WUV, a.hw], null, true); // ROADCLEAR3: only a junction corner can leave a stranded corner fragment.
      // mặt đứng bó vỉa về phía lòng (xa tâm cung = về phía tâm nút) + mép lưng
      for (let i = 0; i < curb.length - 1; i++) face('sidewalk', curb[i], curb[i + 1], ys, J.h + ROAD_TOP, ys, J.h + ROAD_TOP, J.x - (curb[i][0] + curb[i + 1][0]) / 2, J.z - (curb[i][1] + curb[i + 1][1]) / 2, 0, 1, [RL.CURB, MK.FACE, 0]);
      for (let i = 0; i < back.length - 1; i++) face('sidewalk', back[i], back[i + 1], ys, J.h - 0.05, ys, J.h - 0.05, (back[i][0] + back[i + 1][0]) / 2 - J.x, (back[i][1] + back[i + 1][1]) / 2 - J.z, 0, 1, [RL.CURB, MK.FACE | MK.BACK, 0]);
    }
  }
  // Paint the same immutable stop coordinate used by admission. The stripe is
  // four tenths of a metre long, within the actual incoming carriageway.
  // rev/CD9 (art review, ref 42 Nguyễn Đức Cảnh): an OSM one-way edge drawn with a yellow centre line would get a
  // curb-to-curb bar across the painted oncoming lane ⇒ there the bar covers only the right half (v ≥ 0,4 m), like
  // the old shader stop. Display only: c.stop, the pole and admission are unchanged.
  for(const line of signalLines){
    const ys=yellowCentre.get(line.ri);
    if(line.left<.4&&ys&&ys.some((P)=>distToPolyline([line.x,line.z],P)<=line.hw+1)){line.left=.4;line.yellowCentre=true;}
    const {x,z,tx,tz,left,right,hw}=line, V=[];
    const y=gh(x,z)+ROAD_TOP+.03;
    for(const [along,lat]of [[0,left],[0,right],[.4,right],[.4,left]])
      V.push([x+tx*along-tz*lat,y,z+tz*along+tx*lat,4.9-along,-1]);
    emit('roads',V,quadTris,[0,1,0],[RL.ASPHALT,MK.STOP0,Math.max(2,hw)],[0,1e4]);
  }
  { const ts = _now(); placeSignals(signals); stats.tSig = +(_now() - ts).toFixed(1); }

  stats.tJunc = Math.round(_now() - t0);
  // ---------- 6) đóng gói ----------
  for (const [, t] of tiles) for (const kind of ['roads', 'sidewalk']) {
    const B = t[kind];
    t[kind] = B.vc ? {
      position: B.p.slice(0, B.vc * 3), normal: B.n.slice(0, B.vc * 3), uv: B.uv.slice(0, B.vc * 2),
      aSurf: B.s.slice(0, B.vc * 4), aZeb: B.z.slice(0, B.vc * 2),
      index: B.vc > 65535 ? B.idx.slice(0, B.ic) : Uint16Array.from(B.idx.subarray(0, B.ic)),
    } : null;
    if (kind === 'sidewalk' && t[kind]) markJunctionPaving(t[kind], B.cornerTriangles || []); // ROADCLEAR3
  }
  // tra cứu nút giao cho hệ khác (cây/prop/biển tránh miệng ngã tư) + mặt đi được. Dữ liệu tra cứu được ĐÓNG GÓI gọn
  // (typed array) rồi dựng hàm ở makeQueries() NGOÀI phạm vi này: closure trả về trong buildRoadNet giữ sống CẢ ngữ cảnh
  // (ways/nodes/arms/lưới… ~43 MB heap, đo node --expose-gc) — nay chỉ giữ ~1-2 MB.
  const pub = publicJunctions();
  let nSeg = 0; for (const w of ways) nSeg += w.pts.length - 1;
  const segs = new Float32Array(nSeg * 7);
  { let k = 0;
    for (const w of ways) {
      const hw = w.hw, top = ROAD_TOP + 0.004 * RANK[w.c], outer = STREET[w.c] ? hw + w.sw : -1;
      for (let i = 0; i < w.pts.length - 1; i++, k += 7) {
        segs[k] = w.pts[i][0]; segs[k + 1] = w.pts[i][1]; segs[k + 2] = w.pts[i + 1][0]; segs[k + 3] = w.pts[i + 1][1];
        segs[k + 4] = hw; segs[k + 5] = top; segs[k + 6] = outer;
      }
    } }
  const jd = new Float32Array(junctions.length * 4), jpoly = junctions.map((J) => (J.poly ? Float32Array.from(J.poly.flat()) : null));
  junctions.forEach((J, i) => { jd[i * 4] = J.x; jd[i * 4 + 1] = J.z; jd[i * 4 + 2] = J.rad; jd[i * 4 + 3] = J.yTop ?? -1; });
  const q = makeQueries(segs, jd, jpoly, pub, ARCH.map((b) => ({ x: b.x, zc: b.zc, sin: b.sin, cos: b.cos, half: b.half })), Float32Array.from(gapQuads));
  stats.ms = Math.round((typeof performance !== 'undefined' ? performance : Date).now() - t0);
  return { tiles, signals, signalLines, stats, nearJunction: q.nearJunction, surfaceAt: q.surfaceAt, junctions: pub,
    trafficContext: trafficContext.graph ? trafficContext : null };
}

// Hàm tra cứu dựng từ dữ liệu GỌN (xem cuối buildRoadNet). segs = [ax,az,bx,bz,hw,mặt nhựa,mép ngoài vỉa hè|-1]×n,
// jd = [x,z,rad,yTop]×n, jpoly = đa giác nút giao (x,z phẳng) | null.
function makeQueries(segs, jd, jpoly, pub, ARCH, gq = new Float32Array(0)) {
  const C = 16, grid = new Map(), nSeg = segs.length / 7;
  // mẩu nhựa phủ khe đường đôi (gapFill): [x0,z0,x1,z1,x2,z2,x3,z3,mặt]×n — tứ giác lồi, lưới ô C
  const ggrid = new Map(), nG = gq.length / 9;
  for (let q = 0; q < nG; q++) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < 4; k++) { const x = gq[q * 9 + k * 2], z = gq[q * 9 + k * 2 + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let j = Math.floor(z0 / C); j <= Math.floor(z1 / C); j++) { const k = i * 100003 + j; let l = ggrid.get(k); if (!l) ggrid.set(k, l = []); l.push(q); }
  }
  const inGap = (x, z) => {   // → mặt nhựa khe (so với nền) | −1
    const l = ggrid.get(Math.floor(x / C) * 100003 + Math.floor(z / C)); if (!l) return -1;
    for (const q of l) {
      const o = q * 9; let s = 0, inside = true;
      for (let k = 0; k < 4; k++) {
        const ax = gq[o + k * 2], az = gq[o + k * 2 + 1], bx = gq[o + ((k + 1) % 4) * 2], bz = gq[o + ((k + 1) % 4) * 2 + 1];
        const c = (bx - ax) * (z - az) - (bz - az) * (x - ax);
        if (c !== 0) { if (!s) s = Math.sign(c); else if (Math.sign(c) !== s) { inside = false; break; } }
      }
      if (inside) return gq[o + 8];
    }
    return -1;
  };
  for (let s = 0; s < nSeg; s++) {
    const ax = segs[s * 7], az = segs[s * 7 + 1], bx = segs[s * 7 + 2], bz = segs[s * 7 + 3];
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (C * 0.5)));
    let last = null;
    for (let i = 0; i <= n; i++) {
      const k = Math.floor((ax + (bx - ax) * i / n) / C) * 100003 + Math.floor((az + (bz - az) * i / n) / C);
      if (k === last) continue; last = k;
      let l = grid.get(k); if (!l) grid.set(k, l = []);
      if (l[l.length - 1] !== s) l.push(s);
    }
  }
  const jgrid = new Map(), nJ = jd.length / 4;
  for (let i = 0; i < nJ; i++) { const k = Math.floor(jd[i * 4] / 50) * 100003 + Math.floor(jd[i * 4 + 1] / 50); let l = jgrid.get(k); if (!l) jgrid.set(k, l = []); l.push(i); }
  const nearJ = (x, z, pad, cb) => {
    const ix = Math.floor(x / 50), iz = Math.floor(z / 50);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = jgrid.get((ix + a) * 100003 + iz + b); if (!l) continue;
      for (const i of l) { const r = jd[i * 4 + 2] + pad; if ((jd[i * 4] - x) ** 2 + (jd[i * 4 + 1] - z) ** 2 < r * r && cb(i)) return i; }
    }
    return -1;
  };
  const nearJunction = (x, z, pad = 0) => { const i = nearJ(x, z, pad, () => true); return i < 0 ? null : pub[i]; };
  const pip = (P, x, z) => {
    let c = false; const n = P.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = P[i * 2], zi = P[i * 2 + 1], xj = P[j * 2], zj = P[j * 2 + 1];
      if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  const onArch = (x, z) => {
    for (const b of ARCH) { const dx = x - b.x, dz = z - b.zc; if (Math.abs(dx * b.cos - dz * b.sin) < 10 && Math.abs(dx * b.sin + dz * b.cos) < b.half) return true; }
    return false;
  };
  // MẶT ĐI ĐƯỢC: độ cao mặt nhựa / mặt vỉa hè so với groundHeight tại (x,z) — cho chân người chơi/NPC/prop
  // (groundHeight là NỀN LAND_H; lòng đường nổi +0,11..0,13 m, vỉa hè +0,25 m theo xsection.js). Trả 0 ngoài mạng đường
  // và trên mặt cầu vòm (mô hình cầu riêng). Lòng thắng vỉa hè; trong đa giác nút giao = lòng (kể cả vùng góc bo).
  const surfaceAtRef = (x, z) => {
    if (ARCH.length && onArch(x, z)) return 0;
    let road = -1, side = false;
    const ix = Math.floor(x / C), iz = Math.floor(z / C);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = grid.get((ix + a) * 100003 + iz + b); if (!l) continue;
      for (const s of l) {
        const o = s * 7, d = segDist(x, z, segs[o], segs[o + 1], segs[o + 2], segs[o + 3]);
        if (d <= segs[o + 4]) road = Math.max(road, segs[o + 5]);
        else if (d <= segs[o + 6]) side = true;
      }
    }
    let jy = -1;
    nearJ(x, z, 0, (i) => { if (jpoly[i] && pip(jpoly[i], x, z)) { jy = jd[i * 4 + 3]; return true; } return false; });
    if (jy >= 0) return Math.max(jy, road);
    if (road >= 0) return road;
    // khe đường đôi phủ nhựa (W2-A): dải vỉa hè giải tích của 2 way trùm khe → trước trả 0,25 (vỉa) dù mặt vẽ là NHỰA
    if (nG) { const gy = inGap(x, z); if (gy >= 0) return gy; }
    return side ? SIDEWALK_TOP : 0;
  };
  // ---------- surfaceAt NHANH (GFX-N3) — CÙNG phép thử, CÙNG kết quả từng bit với surfaceAtRef ở trên ----------
  // Đo hồ sơ CPU lúc dựng: props/cây gọi surfaceAt ~11 triệu lần (chân đồ vỉa hè × 9 điểm đĩa), mỗi lần bản gốc tra 9 ô
  // lưới đoạn (≈ 40 lần segDist, phần lớn trùng lặp/ở xa) + 9 ô lưới nút giao + 1 closure ⇒ ~3 s của bước `final`.
  // Bản nhanh chỉ BỎ các phép thử chứng minh được là không thể đổi kết quả, phép thử còn lại giữ NGUYÊN biểu thức:
  //  • mỗi ô 16 m (đúng ô của `grid`) gộp 9 danh sách lân cận 1 lần, khử trùng (max/side không phụ thuộc thứ tự, lặp lại
  //    vô hại) rồi chia 4×4 ô con 4 m: ô con chỉ giữ đoạn có khoảng cách tâm ô con ≤ max(hw, mép vỉa) + nửa đường chéo
  //    + EPS. Đoạn bị loại cách MỌI điểm ô con > max(hw, mép vỉa) + EPS (bất đẳng thức tam giác; EPS = 1 mm ≫ sai số
  //    dấu phẩy động ~1e-9 m của segDist) ⇒ nhánh `d <= hw` lẫn `d <= outer` đều sai ở bản gốc ⇒ bỏ không đổi gì.
  //    So sánh viết dạng !(d > …) để NaN ⇒ GIỮ đoạn (an toàn).
  //  • nút giao: lấy ứng viên từ ĐÚNG các khoá jgrid mà bản gốc sẽ tra cho điểm trong ô (cửa sổ 3×3 ô 50 m), giữ thứ tự
  //    duyệt gốc (cột x tăng → hàng z tăng → thứ tự danh sách); mỗi lần tra lọc lại theo cửa sổ 3×3 của CHÍNH điểm đó
  //    rồi chạy nguyên phép thử bán kính + pip ⇒ nút giao khớp đầu tiên trùng bản gốc. Loại trước: không có đa giác
  //    (cb luôn sai) hoặc tâm ô cách tâm nút ≥ |rad| + nửa đường chéo ô + EPS (phép thử bán kính chắc chắn sai).
  //  • toạ độ không hữu hạn / ngoài ±LIM ô (khoá ix·100003+iz hết đơn trị) ⇒ gọi thẳng bản gốc.
  // Bộ đệm theo ô có trần CELL_CAP (đầy thì xoá sạch, kết quả không đổi); surfaceAt.trim() nhả hết (clearance gọi sau
  // khi dựng xong). surfaceAt.ref = bản gốc (test tests/gfxn3_surface_identity.test.mjs so từng bit).
  const SUB = 4, EPS = 1e-3, HALF_SUB = SUB * Math.SQRT1_2 + EPS, HALF_CELL = C * Math.SQRT1_2 + EPS, LIM = 40000, CELL_CAP = 8192;
  const stamp = new Int32Array(nSeg); let gen = 0;
  const cells = new Map(), EMPTY = { A: new Int32Array(17).fill(17), J: null }; let lastK = NaN, lastRec = null;
  const buildCell = (ix, iz) => {
    const uniq = [], mx = ix * C + C / 2, mz = iz * C + C / 2; gen++;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = grid.get((ix + a) * 100003 + iz + b); if (!l) continue;
      for (const s of l) if (stamp[s] !== gen) {
        stamp[s] = gen; const o = s * 7;   // lọc thô cả ô 16 m trước (cùng lập luận, nửa đường chéo ô)
        if (!(segDist(mx, mz, segs[o], segs[o + 1], segs[o + 2], segs[o + 3]) > Math.max(segs[o + 4], segs[o + 6]) + HALF_CELL)) uniq.push(o);
      }
    }
    // A = [17 mốc][o = s·7 của từng đoạn ứng viên, xếp theo ô con]: ô con q dùng A[A[q] … A[q+1])
    const flat = [], start = new Array(17);
    for (let sx = 0; sx < 4; sx++) for (let sz = 0; sz < 4; sz++) {
      const cx = ix * C + (sx + 0.5) * SUB, cz = iz * C + (sz + 0.5) * SUB;
      start[sx << 2 | sz] = 17 + flat.length;
      for (const o of uniq) if (!(segDist(cx, cz, segs[o], segs[o + 1], segs[o + 2], segs[o + 3]) > Math.max(segs[o + 4], segs[o + 6]) + HALF_SUB)) flat.push(o);
    }
    start[16] = 17 + flat.length;
    // nút giao: [i, ô50 x, ô50 z]×n theo thứ tự duyệt gốc; null nếu không có ứng viên
    const jl = [];
    const fx0 = Math.floor(ix * C / 50) - 1, fx1 = Math.floor((ix * C + C) / 50) + 1, fz0 = Math.floor(iz * C / 50) - 1, fz1 = Math.floor((iz * C + C) / 50) + 1;
    for (let fx = fx0; fx <= fx1; fx++) for (let fz = fz0; fz <= fz1; fz++) {
      const l = jgrid.get(fx * 100003 + fz); if (!l) continue;
      for (const i of l) {
        if (!jpoly[i]) continue;
        if (Math.hypot(jd[i * 4] - mx, jd[i * 4 + 1] - mz) >= Math.abs(jd[i * 4 + 2]) + HALF_CELL) continue;
        jl.push(i, fx, fz);
      }
    }
    if (!flat.length && !jl.length) return EMPTY;   // ô xa mọi đường/nút giao (công viên, mặt nước): dùng chung 1 bản ghi
    const A = new Int32Array(17 + flat.length); A.set(start, 0); A.set(flat, 17);
    return { A, J: jl.length ? Int32Array.from(jl) : null };
  };
  const surfaceAt = (x, z) => {
    const ix = Math.floor(x / C), iz = Math.floor(z / C);
    if (!(ix > -LIM && ix < LIM && iz > -LIM && iz < LIM)) return surfaceAtRef(x, z);
    if (ARCH.length && onArch(x, z)) return 0;
    const k = ix * 100003 + iz;
    let rec = lastRec;
    if (k !== lastK) {
      rec = cells.get(k);
      if (!rec) { if (cells.size >= CELL_CAP) cells.clear(); cells.set(k, (rec = buildCell(ix, iz))); }
      lastK = k; lastRec = rec;
    }
    // ô con: x − ix·C ∈ [0, 16] (làm tròn có thể chạm đúng 16 khi x âm sát 0) ⇒ chặn 3; lệch ≤ 1 ulp nằm trong EPS
    let sx = (x - ix * C) * 0.25 | 0, sz = (z - iz * C) * 0.25 | 0;
    if (sx > 3) sx = 3; if (sz > 3) sz = 3;
    const A = rec.A, q = sx << 2 | sz;
    let road = -1, side = false;
    for (let p = A[q], e = A[q + 1]; p < e; p++) {
      const o = A[p], d = segDist(x, z, segs[o], segs[o + 1], segs[o + 2], segs[o + 3]);
      if (d <= segs[o + 4]) road = Math.max(road, segs[o + 5]);
      else if (d <= segs[o + 6]) side = true;
    }
    let jy = -1;
    const J = rec.J;
    if (J) {
      const jx = Math.floor(x / 50), jz = Math.floor(z / 50);
      for (let p = 0; p < J.length; p += 3) {
        const a = J[p + 1] - jx, b = J[p + 2] - jz;
        if (a < -1 || a > 1 || b < -1 || b > 1) continue;   // ngoài cửa sổ 3×3 bản gốc tra cho điểm này
        const i = J[p], r = jd[i * 4 + 2] + 0;
        if ((jd[i * 4] - x) ** 2 + (jd[i * 4 + 1] - z) ** 2 < r * r && pip(jpoly[i], x, z)) { jy = jd[i * 4 + 3]; break; }
      }
    }
    if (jy >= 0) return Math.max(jy, road);
    if (road >= 0) return road;
    if (nG) { const gy = inGap(x, z); if (gy >= 0) return gy; }
    return side ? SIDEWALK_TOP : 0;
  };
  surfaceAt.ref = surfaceAtRef;
  surfaceAt.trim = () => { cells.clear(); lastK = NaN; lastRec = null; };
  return { nearJunction, surfaceAt };
}
