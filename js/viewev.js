// viewev.js — Đợt 6 W6-D: tra BẰNG CHỨNG THEO VIEW (js/view_evidence.js — SINH bởi tools/gen_view_evidence.mjs từ ảnh Street
// View thật đã đọc, audit/pano_read_v1) cho một điểm trên mặt đất: những view nào NHÌN THẤY điểm đó (camera pano + hướng la bàn,
// nêm ±48,4° — cùng khung ảnh game/pano_pair), điểm rơi vào NỬA nào của khung (trái/phải), và mật độ cây / xe máy / ô tô đã đổi
// ra "trên 1 m dải phố nhìn thấy" của nửa khung đó. Không import three → chạy được trong node (tools/qa).
// Chỗ chưa có view đọc ảnh: mọi hàm trả −1/null → bộ đặt cây/đồ phố dùng nền cũ (treemap / props_evidence theo pano).
import { VIEW_EV, VIEW_EV_STRIDE as VS, VIEW_TREES, VIEW_TREES_STRIDE as TS } from './view_evidence.js';

export const HAS_VIEW_EV = VIEW_EV.length > 0;
const HF_IN = 48.4 * Math.PI / 180, R2D = 180 / Math.PI;
// tầm dùng mật độ (khớp tools/gen_view_evidence.mjs): 0 cây (hố cây 4–60 m) · 1 xe máy (3–40 m) · 2 ô tô (4–45 m)
export const EV_TREE = 0, EV_BIKE = 1, EV_CAR = 2;
const RANGE = [[4, 60], [3, 40], [4, 45]];
const CELL = 64, grid = new Map(), gk = (i, j) => i * 100003 + j;
const DIR = [];   // [fx, fz, rx, rz] mỗi view
for (let o = 0, v = 0; o < VIEW_EV.length; o += VS, v++) {
  const x = VIEW_EV[o] / 10, z = VIEW_EV[o + 1] / 10, h = VIEW_EV[o + 2] * Math.PI / 180;
  DIR.push([Math.sin(h), -Math.cos(h), Math.cos(h), Math.sin(h)]);
  const k = gk(Math.floor(x / CELL), Math.floor(z / CELL)); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(v);
}
const GROUPS = new Map();   // view → [offset nhóm cây…]
for (let o = 0; o < VIEW_TREES.length; o += TS) { const v = VIEW_TREES[o]; let a = GROUPS.get(v); if (!a) GROUPS.set(v, (a = [])); a.push(o); }

// gọi cb(v, half (0 trái/1 phải), θ độ, d) cho mọi view thấy (x,z) ở khoảng cách [d0, d1]
export function viewsSeeing(x, z, d0, d1, cb) {
  if (!HAS_VIEW_EV) return 0;
  let n = 0;
  const ci = Math.floor(x / CELL), cj = Math.floor(z / CELL), r = Math.ceil(d1 / CELL);
  for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
    const a = grid.get(gk(i, j)); if (!a) continue;
    for (const v of a) {
      const o = v * VS, dx = x - VIEW_EV[o] / 10, dz = z - VIEW_EV[o + 1] / 10, d = Math.hypot(dx, dz);
      if (d < d0 || d > d1) continue;
      const D = DIR[v], fa = dx * D[0] + dz * D[1]; if (fa <= 0) continue;
      const th = Math.atan2(dx * D[2] + dz * D[3], fa);
      if (Math.abs(th) > HF_IN) continue;
      cb(v, th < 0 ? 0 : 1, th * R2D, d); n++;
    }
  }
  return n;
}
// mật độ TB (trên 1 m dải) của các view thấy điểm; −1 = không view nào có số dùng được
export function evDensity(x, z, kind) {
  let s = 0, n = 0;
  const [d0, d1] = RANGE[kind];
  viewsSeeing(x, z, d0, d1, (v, half) => { const r = VIEW_EV[v * VS + 4 + kind * 2 + half]; if (r >= 0) { s += r; n++; } });
  return n ? s / n / 1000 : -1;
}
// MỖI CAMERA MỘT PHIẾU (phản biện Đợt 6 W6D-TREE/EVLIFE, 21/10/2026): các hướng của cùng pano chồng nêm nhau (8 hướng × ±48,4°)
// ⇒ lấy view có |θ| nhỏ nhất (điểm nằm GIỮA khung nhất) của mỗi camera; ok(v, half) lọc view có số dùng được. Hai pano TRÙNG toạ độ
// (550 pano có cặp đọc 2 lần cùng chỗ, vd. view 3527/719) cùng hướng ⇒ cả hai vào vs, chia đều trọng số (ảnh đọc khác nhau → trung bình).
// Trả mảng {vs: [view…], half, th, d} xếp theo d tăng dần.
function camVotes(x, z, d0, d1, ok) {
  const best = new Map();
  viewsSeeing(x, z, d0, d1, (v, half, th, d) => {
    if (ok && !ok(v, half)) return;
    const o = v * VS, k = VIEW_EV[o] * 100003 + VIEW_EV[o + 1], b = best.get(k);
    if (b && Math.abs(Math.abs(th) - Math.abs(b.th)) < 1e-6 && half === b.half) b.vs.push(v);
    else if (!b || Math.abs(th) < Math.abs(b.th)) best.set(k, { vs: [v], half, th, d });
  });
  return [...best.values()].sort((a, b) => a.d - b.d);
}
// Trọng số theo khoảng cách: camera GẦN (d < near) quyết một mình (ảnh đứng ngay đó thấy rõ nhất, view xa không được ghi đè);
// còn lại trung bình trọng số 1/max(d, 6)² — view xa 40 m nặng bằng 1/16 view 10 m.
const W_D = (d) => 1 / Math.max(d, 6) ** 2;
function weighted(cams, near) {
  let out;
  if (cams.length && cams[0].d < near) out = [{ c: cams[0], w: 1 }];
  else { let W = 0; out = cams.map((c) => { const w = W_D(c.d); W += w; return { c, w }; }); for (const q of out) q.w /= W; }
  const flat = [];   // {v, half, th, d, w} — view trùng chỗ chia đều trọng số camera
  for (const { c, w } of out) for (const v of c.vs) flat.push({ v, half: c.half, th: c.th, d: c.d, w: w / c.vs.length });
  return flat;
}
// cây tại điểm: mật độ + loài/tán của NHÓM cây (cùng nửa khung hoặc "ahead", góc θ trong khoảng nhóm ±4°, tầm hợp với
// near < 26 m / mid 14–66 m / far > 50 m) — chọn theo số cây × trọng số camera (u ∈ [0,1) do người gọi băm). sp −1 = không nhóm nào.
// Mật độ: camera gần nhất (< EV_TREE_NEAR m) quyết, xa hơn thì trung bình 1/d². Trước 21/10 là trung bình ĐỀU mọi view 4–60 m
// ⇒ view xa ghi đè camera đứng ngay đó (pano_108_h315 thêm 3 cây giữa khung, 335_h090 / 109_h270 mất cây gần).
// Chỉ view có ρ ≥ 0 (dải hố cây nhìn thấy + ĐÃ ĐỌC nhóm cây — gen_view_evidence ghi −1 khi chưa đọc) được bỏ phiếu, kể cả phiếu "không cây".
const DEPTH_OK = [(d) => d < 26, (d) => d > 14 && d < 66, (d) => d > 50];
export const EV_TREE_NEAR = 20;
export function evTree(x, z, u = 0.5) {
  const cams = camVotes(x, z, RANGE[0][0], RANGE[0][1], (v, half) => VIEW_EV[v * VS + 4 + half] >= 0);
  if (!cams.length) return null;
  const W = weighted(cams, EV_TREE_NEAR);
  let rho = 0;
  const cand = [];
  for (const { v, half, th, d, w } of W) {
    rho += w * VIEW_EV[v * VS + 4 + half];
    for (const o of GROUPS.get(v) || []) {
      const gh = VIEW_TREES[o + 3], sp = VIEW_TREES[o + 6];
      if (sp === 8 || (gh !== 2 && gh !== half)) continue;   // bụi/chậu không phải cây phố
      if (th < VIEW_TREES[o + 1] / 10 - 4 || th > VIEW_TREES[o + 2] / 10 + 4 || !DEPTH_OK[VIEW_TREES[o + 4]](d)) continue;
      cand.push([o, w * VIEW_TREES[o + 5]]);
    }
  }
  let sp = -1, cs = -1;
  if (cand.length) {
    let tot = 0; for (const [, q] of cand) tot += q;
    let t = u * tot;
    for (const [o, q] of cand) { t -= q; if (t < 0) { sp = VIEW_TREES[o + 6]; cs = VIEW_TREES[o + 7]; break; } }
    if (sp < 0) { const o = cand[cand.length - 1][0]; sp = VIEW_TREES[o + 6]; cs = VIEW_TREES[o + 7]; }
  }
  return { rho: rho / 1000, sp, cs, views: W.length, dNear: cams[0].d };
}
// đời sống phố (số đếm CẢ KHUNG — ảnh đọc không cho vị trí/độ sâu sạp) tại điểm, từ camera thấy điểm trong dMax (mỗi camera một
// phiếu = view có |θ| nhỏ nhất; 2 pano trùng toạ độ cùng hướng → trung bình). LUẬT (vòng sửa 2, phản biện Đợt 6, 21/10/2026):
//  · TỪNG TRƯỜNG: camera GẦN NHẤT < EV_LIFE_NEAR (15 m) báo 0 ⇒ 0 (ảnh đứng ngay đó không thấy thì không có);
//  · còn lại: LỚN NHẤT trong các camera "gần ngang" (d ≤ d gần nhất + EV_LIFE_BAND 15 m) — camera xa hơn không lan tới.
// Lịch sử: W6-D lấy LỚN NHẤT mọi view ≤ 40 m ⇒ sạp một camera thấy sát mình lan 40 m theo mọi nêm, đè camera gần báo 0 (pano_071:
// sạp bạt đen + sạp trái cây từ pano_070 cách 38 m; 31,6 % điểm 6/10 m trước view 0 sạp bị gán sạp). Vòng sửa 1 lấy TRUNG BÌNH
// 1/d² ⇒ PHA LOÃNG đúng chỗ ảnh đông (giám khảo 4.385 view cùng GPU bản nền: streetlife −1,2; view ảnh ≥ 3 sạp −2,4, dây chằng chịt
// −2,4); đo giữ mức "ảnh đông" trong khung chính view đó: sạp ≥ 3 MAX 73,9 % · TB 57,2 % · luật này 69,1 %; dây chằng chịt 91,0 /
// 71,1 / 88,2 %; ≥ 10 người 68,0 / 52,7 / 64,3 %; lan vào view 0: 31,6 / 0,2 / 0,2 %. null = không view nào.
// tools/qa/evlife_check.mjs giữ bất biến.
export const EV_LIFE_NEAR = 15, EV_LIFE_BAND = 15;
const LIFE_F = [['stalls', 10], ['umb', 11], ['stools', 12], ['people', 13], ['wires', 14], ['poles', 15]];
export function evLife(x, z, dMax = 40) {
  const cams = camVotes(x, z, 0, dMax);
  if (!cams.length) return null;
  const val = (c, i) => { let s = 0; for (const v of c.vs) s += VIEW_EV[v * VS + i]; return s / c.vs.length; };
  const c0 = cams[0], near = c0.d < EV_LIFE_NEAR, band = cams.filter((c) => c.d <= c0.d + EV_LIFE_BAND);
  // gần + báo 0 (hoặc 2 pano trùng chỗ đọc lệch nhau ≤ 0,5) ⇒ giữ giá trị camera gần, không lấy camera khác
  const pick = (f) => { const a = f(c0); return near && a <= 0.5 ? a : Math.max(...band.map(f)); };
  const L = { n: cams.length, scene: VIEW_EV[c0.vs[0] * VS + 3], occ: 0, dNear: c0.d };
  for (const [k, i] of LIFE_F) L[k] = pick((c) => val(c, i));
  L.stools = L.stools >= 0.5 ? 1 : 0;
  const occBit = (b) => pick((c) => c.vs.reduce((s, v) => s + ((VIEW_EV[v * VS + 16] >> b) & 1), 0) / c.vs.length);
  L.occ = (occBit(0) >= 0.5 ? 1 : 0) | (occBit(1) >= 0.5 ? 2 : 0);
  if (pick((c) => c.vs.reduce((s, v) => s + (VIEW_EV[v * VS + 3] === 8 ? 1 : 0), 0) / c.vs.length) >= 0.5) L.scene = 8;
  return L;
}
// có NHÓM cây loài sp (TREE_SP) phủ điểm không? → {views: số view thấy điểm (tầm cây 4–60 m), hit: số view có nhóm sp ở đúng góc/
// nửa/tầm}. Dùng để chỉ giữ cau/cọ nơi ẢNH thấy cau (W6-D "palms only where seen").
export function evHasSpecies(x, z, sp) {
  let views = 0, hit = 0;
  viewsSeeing(x, z, RANGE[0][0], RANGE[0][1], (v, half, th, d) => {
    if (!(VIEW_EV[v * VS + 16] & 4)) return;   // view CHƯA đọc nhóm cây (cờ treesRead) không bỏ phiếu "không thấy cau"
    views++;
    for (const o of GROUPS.get(v) || []) {
      const gh = VIEW_TREES[o + 3];
      if (VIEW_TREES[o + 6] !== sp || (gh !== 2 && gh !== half)) continue;
      if (th < VIEW_TREES[o + 1] / 10 - 6 || th > VIEW_TREES[o + 2] / 10 + 6 || !DEPTH_OK[VIEW_TREES[o + 4]](d)) continue;
      hit++; break;
    }
  });
  return { views, hit };
}
