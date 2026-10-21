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
// cây tại điểm: mật độ + loài/tán của NHÓM cây (cùng nửa khung hoặc "ahead", góc θ trong khoảng nhóm ±4°, tầm hợp với
// near < 26 m / mid 14–66 m / far > 50 m) — chọn theo trọng số số cây (u ∈ [0,1) do người gọi băm). sp −1 = không nhóm nào.
const DEPTH_OK = [(d) => d < 26, (d) => d > 14 && d < 66, (d) => d > 50];
export function evTree(x, z, u = 0.5) {
  let s = 0, n = 0;
  const cand = [];
  viewsSeeing(x, z, RANGE[0][0], RANGE[0][1], (v, half, th, d) => {
    const r = VIEW_EV[v * VS + 4 + half]; if (r >= 0) { s += r; n++; }
    for (const o of GROUPS.get(v) || []) {
      const gh = VIEW_TREES[o + 3], sp = VIEW_TREES[o + 6];
      if (sp === 8 || (gh !== 2 && gh !== half)) continue;   // bụi/chậu không phải cây phố
      if (th < VIEW_TREES[o + 1] / 10 - 4 || th > VIEW_TREES[o + 2] / 10 + 4 || !DEPTH_OK[VIEW_TREES[o + 4]](d)) continue;
      cand.push(o);
    }
  });
  if (!n) return null;
  let sp = -1, cs = -1;
  if (cand.length) {
    let tot = 0; for (const o of cand) tot += VIEW_TREES[o + 5];
    let t = u * tot;
    for (const o of cand) { t -= VIEW_TREES[o + 5]; if (t < 0) { sp = VIEW_TREES[o + 6]; cs = VIEW_TREES[o + 7]; break; } }
    if (sp < 0) { const o = cand[cand.length - 1]; sp = VIEW_TREES[o + 6]; cs = VIEW_TREES[o + 7]; }
  }
  return { rho: s / n / 1000, sp, cs, views: n };
}
// đời sống phố (không theo nửa khung) của các view thấy điểm trong dMax: lớn nhất mỗi trường; null = không view nào
export function evLife(x, z, dMax = 40) {
  let L = null;
  viewsSeeing(x, z, 0, dMax, (v) => {
    const o = v * VS;
    if (!L) L = { n: 0, stalls: 0, umb: 0, stools: 0, people: 0, wires: 0, poles: 0, scene: VIEW_EV[o + 3], occ: 0 };
    L.n++;
    L.stalls = Math.max(L.stalls, VIEW_EV[o + 10]); L.umb = Math.max(L.umb, VIEW_EV[o + 11]); L.stools |= VIEW_EV[o + 12];
    L.people = Math.max(L.people, VIEW_EV[o + 13]); L.wires = Math.max(L.wires, VIEW_EV[o + 14]); L.poles = Math.max(L.poles, VIEW_EV[o + 15]);
    L.occ |= VIEW_EV[o + 16]; if (VIEW_EV[o + 3] === 8) L.scene = 8;
  });
  return L;
}
// có NHÓM cây loài sp (TREE_SP) phủ điểm không? → {views: số view thấy điểm (tầm cây 4–60 m), hit: số view có nhóm sp ở đúng góc/
// nửa/tầm}. Dùng để chỉ giữ cau/cọ nơi ẢNH thấy cau (W6-D "palms only where seen").
export function evHasSpecies(x, z, sp) {
  let views = 0, hit = 0;
  viewsSeeing(x, z, RANGE[0][0], RANGE[0][1], (v, half, th, d) => {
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
