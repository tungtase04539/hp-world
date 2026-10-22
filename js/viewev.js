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

// =====================================================================================================================
// ĐỢT 7 phần còn lại (22/10/2026) — CÂY SÁT CAMERA + BỤI/CHẬU THEO ẢNH (trees.js plantStreetTrees, streetlife.js bụi/chậu)
// =====================================================================================================================
// Camera pano ĐÃ ĐỌC ẢNH (gộp 2 pano trùng toạ độ): {x, z, vs: [view…]} + lưới 16 m.
const CAMS = [], CAMG = new Map(), CAMC = 16;
{
  const byK = new Map();
  for (let o = 0, v = 0; o < VIEW_EV.length; o += VS, v++) {
    const k = VIEW_EV[o] * 100003 + VIEW_EV[o + 1];
    let c = byK.get(k);
    if (!c) {
      c = { x: VIEW_EV[o] / 10, z: VIEW_EV[o + 1] / 10, vs: [] }; byK.set(k, c); CAMS.push(c);
      const g = gk(Math.floor(c.x / CAMC), Math.floor(c.z / CAMC)); let a = CAMG.get(g); if (!a) CAMG.set(g, (a = [])); a.push(c);
    }
    c.vs.push(v);
  }
}
function camsNear(x, z, r) {
  const out = [], ci = Math.floor(x / CAMC), cj = Math.floor(z / CAMC), rr = Math.ceil(r / CAMC);
  for (let i = ci - rr; i <= ci + rr; i++) for (let j = cj - rr; j <= cj + rr; j++) {
    const a = CAMG.get(gk(i, j)); if (!a) continue;
    for (const c of a) { const d = Math.hypot(x - c.x, z - c.z); if (d <= r) out.push({ c, d }); }
  }
  return out;
}
// có camera ĐÃ ĐỌC ẢNH trong tol m của (x,z)? (PANO_CAM của panoclear.js ↔ audit_enriched: cùng toạ độ, làm tròn 0,1 m)
export function evCamAt(x, z, tol = 0.6) { return camsNear(x, z, tol).length > 0; }
const isRead = (v) => (VIEW_EV[v * VS + 16] & 4) !== 0;
// θ (độ, dương = phải) của điểm trong view v; null nếu sau lưng
const thView = (v, x, z) => {
  const o = v * VS, dx = x - VIEW_EV[o] / 10, dz = z - VIEW_EV[o + 1] / 10, D = DIR[v], fa = dx * D[0] + dz * D[1];
  return fa <= 1e-6 ? null : Math.atan2(dx * D[2] + dz * D[3], fa) * R2D;
};
// BỀ RỘNG GÓC mỗi cây của nhóm o có hợp với cây đứng cách d m không: ≥ WIDTH × 2·atan(2,5/d) (tán bán kính ≥ ~2,5 m).
// FIXER w7rint vòng 1 — ĐÃ THỬ R theo nhãn tán (2/3/4 m) + WIDTH 0,55 (loại 471_h135/498_h090 mà phản biện chỉ): giám khảo cây xanh
// FIX↔INT trên 32 view đổi cây thua 3:21, mất cả cây gần CÓ THẬT (pano_121_h090 tán to bên phải ~5 m: nhóm 2 cây rộng 78° ⇒ 39°/cây
// < 57°; 189_h000) — ảnh cây sát camera bị khung CẮT tán (phần trên ra ngoài khung) nên bề rộng góc đánh giá thấp cây gần ⇒ GIỮ luật
// gốc 2,5 m / 0,5. Khoảng cách hạt (vạch hố cây gần nhất) vẫn có thể gần hơn cây thật — xem KNOWLEDGE §8b.
function widthFits(o, d) {
  const per = (VIEW_TREES[o + 2] - VIEW_TREES[o + 1]) / 10 / Math.max(1, VIEW_TREES[o + 5]);
  return per >= NEAR_CAM.WIDTH * 2 * Math.atan(2.5 / d) * R2D;
}
// view v có NHÓM CÂY (không bụi/chậu) tầm GẦN phủ góc θ ± m độ? (không xét nhãn nửa khung: góc ảnh chính xác hơn nhãn bên)
// d (m, tuỳ chọn) = khoảng cách gốc → camera: nhóm phải đủ RỘNG GÓC cho cây ở d (xem evNearTreeSeeds) hoặc chạm mép khung.
function nearTreeCovers(v, th, m, d = 0) {
  for (const o of GROUPS.get(v) || []) {
    if (VIEW_TREES[o + 6] === 8 || VIEW_TREES[o + 4] !== 0) continue;
    const t0 = VIEW_TREES[o + 1] / 10, t1 = VIEW_TREES[o + 2] / 10;
    if (th < t0 - m || th > t1 + m) continue;
    if (d > 0 && !(VIEW_TREES[o + 5] <= 1 && (t0 <= -46 || t1 >= 46)) && !widthFits(o, d)) continue;
    return true;
  }
  return false;
}
// CÂY SÁT CAMERA: MIN = gốc cách camera tối thiểu (camera + thân người trống); CENTRE = gốc không nằm trong ±CENTRE° quanh TIA GIỮA
// của bất kỳ hướng chụp nào (8 hướng la bàn 0..315) — trừ khi ảnh hướng đó có cây gần phủ đúng giữa; MARGIN = lề góc khi đối chiếu
// gốc với khoảng x0..x1 của nhóm cây gần (tán cây 2–6 m chiếm 40–80° khung, gốc có thể ở bất kỳ đâu dưới tán); VIEW_IN = chỉ view
// thấy gốc trong ±VIEW_IN° mới bỏ phiếu (mép khung ảnh méo/cắt).
// NEG (FIXER w7rint vòng 1, phản biện D3 — pano_251_h270 thân cây che biển 'NGÂN HÀNG' chỉ nhờ view h315 thấy ở mép θ −35,7°):
// view đã đọc thấy gốc GIỮA KHUNG NHẤT (|θ| ≤ NEG°) QUYẾT — không nhóm cây gần phủ (kèm bề rộng góc hợp khoảng cách) ⇒ cấm, dù view
// khác thấy ở mép. 8 hướng cách 45° ⇒ mọi phương có view |θ| ≤ 22,5°: luật "một view mép đủ ủng hộ" chỉ còn khi view giữa chưa đọc.
// ("Không phủ" = không nhóm cây gần nào trong ±MARGIN — không xét bề rộng góc.)
export const NEAR_CAM = { MIN: 2.5, CENTRE: 9, MARGIN: 8, VIEW_IN: 42, WIDTH: 0.5, NEG: 24 };
// Cây đứng ở (x,z) trong r m quanh camera pano có được ẢNH THẬT ủng hộ không? MỌI camera đã đọc ảnh trong r phải: (a) cách ≥ MIN;
// (b) không chắn tia giữa (luật CENTRE); (c) view đã đọc thấy gốc giữa khung nhất (|θ| ≤ NEG) có nhóm cây gần phủ góc đó ±MARGIN —
// không có view như vậy thì ít nhất một view thấy gốc trong ±VIEW_IN° có nhóm phủ. Không camera đọc ảnh nào trong r →
// {ok:false, why:'nocam'} (người gọi tự quyết: camera chưa đọc ảnh = cấm).
export function evNearTreeOk(x, z, r) {
  const cams = camsNear(x, z, r);
  if (!cams.length) return { ok: false, why: 'nocam' };
  for (const { c, d } of cams) {
    if (d < NEAR_CAM.MIN) return { ok: false, why: 'min' };
    const bearing = Math.atan2(x - c.x, -(z - c.z)) * R2D;   // la bàn 0 = Bắc (−z), 90 = Đông (+x)
    for (let h = 0; h < 360; h += 45) {
      let th = bearing - h; th = ((th + 540) % 360) - 180;
      if (Math.abs(th) >= NEAR_CAM.CENTRE) continue;
      const v = c.vs.find((q) => VIEW_EV[q * VS + 2] === h);
      if (v === undefined || !isRead(v) || !nearTreeCovers(v, th, 2, d)) return { ok: false, why: 'centre' };
    }
    let sup = false, read = false, cen = 1e9, cenSup = false;
    for (const v of c.vs) {
      const th = thView(v, x, z); if (th === null || Math.abs(th) > NEAR_CAM.VIEW_IN || !isRead(v)) continue;
      read = true;
      const a = Math.abs(th);
      if (!sup && nearTreeCovers(v, th, NEAR_CAM.MARGIN, d)) sup = true;
      // view giữa nhất: có NHÓM cây gần ở phương đó không (bằng chứng âm = KHÔNG có nhóm — không xét bề rộng góc: tán cây gần bị khung
      // cắt; 189_h000 nhóm phủ đúng gốc nhưng hẹp hơn ngưỡng 1° ⇒ không phải bằng chứng âm). Hai pano trùng toạ độ: một trong hai thấy là đủ.
      const cv = nearTreeCovers(v, th, NEAR_CAM.MARGIN);
      if (a < cen - 1e-6) { cen = a; cenSup = cv; } else if (a < cen + 1e-6) cenSup = cenSup || cv;
    }
    if (!sup) return { ok: false, why: read ? 'photo-none' : 'unread' };
    if (cen <= NEAR_CAM.NEG && !cenSup) return { ok: false, why: 'photo-neg' };
  }
  return { ok: true, why: 'photo', n: cams.length };
}
// HẠT CÂY SÁT CAMERA: mỗi camera đã đọc ảnh, mỗi view đã đọc nhóm cây, mỗi NHÓM CÂY tầm gần (không bụi) → tia la bàn H + θ (θ giữa
// nhóm; nhóm ≥ 2 cây thêm ¼ và ¾ khoảng) → hit(cx, cz, dx, dz, tMax) = khoảng cách tới DẢI HỐ CÂY gần nhất trên tia (null nếu không)
// → giữ điểm MIN..rMax. Trả [{x, z, cx, cz, sp (TREE_SP), cs (0..2)}] — người gọi kiểm lại bằng evNearTreeOk + luật chỗ trồng.
export function evNearTreeSeeds(rMax, hit) {
  const out = [];
  for (const c of CAMS) for (const v of c.vs) {
    if (!isRead(v)) continue;
    const H = VIEW_EV[v * VS + 2];
    for (const o of GROUPS.get(v) || []) {
      // bụi/chậu không phải cây; CAU/CỌ (4) không gieo sát camera: hàng cau ảnh thật đa số đứng trong SÂN/khuôn viên sau rào (230_h135,
      // 537_h045 — tia chạm dải hố cây 3 m trong khi cau thật cách 7–10 m), cây cau ngay mép đường ít gặp
      if (VIEW_TREES[o + 6] === 8 || VIEW_TREES[o + 6] === 4 || VIEW_TREES[o + 4] !== 0) continue;
      const t0 = VIEW_TREES[o + 1] / 10, t1 = VIEW_TREES[o + 2] / 10, n = VIEW_TREES[o + 5];
      const ths = n >= 2 ? [t0 + (t1 - t0) * 0.25, (t0 + t1) / 2, t0 + (t1 - t0) * 0.75] : [(t0 + t1) / 2];
      // BỀ RỘNG GÓC phải hợp với cây ở gần: cây cách t m (tán bán kính ≥ ~2,5 m) chiếm ≥ 2·atan(2,5/t) khung — nhóm hẹp (trung vị
      // nhóm "near" 1 cây chỉ 12°) là cây 10–25 m cùng phương, KHÔNG phải cây sát camera. Nhóm chạm mép khung (bị cắt) miễn.
      const per = (t1 - t0) / Math.max(1, n), edge = n <= 1 && (t0 <= -46 || t1 >= 46);   // miễn mép khung CHỈ nhóm 1 cây
      for (const th of ths) {
        const b = (H + th) / R2D, dx = Math.sin(b), dz = -Math.cos(b);
        const t = hit(c.x, c.z, dx, dz, rMax);
        if (t === null || t < NEAR_CAM.MIN || t > rMax) continue;
        if (!edge && !widthFits(o, t)) continue;
        out.push({ x: c.x + dx * t, z: c.z + dz * t, cx: c.x, cz: c.z, sp: VIEW_TREES[o + 6], cs: VIEW_TREES[o + 7] });
      }
    }
  }
  return out;
}
// BỤI / CHẬU CÂY (TREE_SP 8 'shrub_potted') — tầm theo nhãn độ sâu nhóm (đề r3: near ≈ vài m tới ~15 m, mid ~10–40 m)
const SH_DEPTH = [[2.5, 18], [9, 40], [28, 70]];
export const EV_SHRUB_NEAR = 15, EV_SHRUB_BAND = 15;
// Mật độ bụi/chậu (bụi trên 1 m bề ngang khung) quanh điểm mặt đất (x,z): MỖI CAMERA MỘT PHIẾU (view đã đọc có |θ| nhỏ nhất thấy
// điểm ở d0..d1): nhóm bụi phủ góc (±m°) + đúng tầm → số bụi ÷ bề ngang nhóm tại d. Luật gộp như evLife (bài học W6-D: trung bình
// PHA LOÃNG chỗ ảnh đông): camera GẦN NHẤT < EV_SHRUB_NEAR báo 0 ⇒ 0; còn lại LỚN NHẤT các camera d ≤ gần nhất + EV_SHRUB_BAND.
// Trả {cams, dens, dNear} hoặc null (không camera đọc ảnh nào thấy điểm).
export function evShrub(x, z, d0 = 2.5, d1 = 40, m = 3) {
  const cams = camVotes(x, z, d0, d1, (v) => isRead(v));
  if (!cams.length) return null;
  const val = (c) => {
    let best = 0;
    for (const v of c.vs) for (const o of GROUPS.get(v) || []) {
      if (VIEW_TREES[o + 6] !== 8) continue;
      const t0 = VIEW_TREES[o + 1] / 10, t1 = VIEW_TREES[o + 2] / 10, [a, b] = SH_DEPTH[VIEW_TREES[o + 4]];
      if (c.th < t0 - m || c.th > t1 + m || c.d < a || c.d > b) continue;
      best = Math.max(best, VIEW_TREES[o + 5] / Math.max(1.5, c.d * (t1 - t0 + 2 * m) / R2D));
    }
    return best;
  };
  const c0 = cams[0], a0 = val(c0);
  if (c0.d < EV_SHRUB_NEAR && a0 === 0) return { cams: cams.length, dens: 0, dNear: c0.d };
  let dens = a0;
  for (const c of cams) if (c !== c0 && c.d <= c0.d + EV_SHRUB_BAND) dens = Math.max(dens, val(c));
  return { cams: cams.length, dens, dNear: c0.d };
}
// NHÓM BỤI/CHẬU: mỗi view đã đọc, mỗi nhóm bụi/chậu tầm near/mid → cb(g), g = {cx, cz, H, t0, t1 (độ), count, depth (0/1), d0, d1
// (tầm m), cs (0..2), hedge (NHÓM là hàng rào cây — canopy +4 của gen_view_evidence, ghi chú 'hedge' phủ đúng khoảng ảnh của nhóm),
// v, cam (khoá camera)}; người gọi rải tia trong t0..t1 và dò chỗ đặt.
// MỘT LẦN MỖI NHÓM THẬT (FIXER w7rint vòng 1, phản biện D2): 8 hướng ±48,4° cách 45° ⇒ 2 view kề chồng ~52°, cùng bụi được đọc ở cả
// hai (891/1.644 nhóm có bản sao cùng phương ±6° ở view kề) + 2 pano trùng toạ độ ⇒ trước đây đặt 2–3 lần. Nay trong MỖI camera,
// nhóm (near/mid lẫn nhau — cùng chậu ở 9–18 m có thể đọc là near ở view này, mid ở view kia) mà khoảng la bàn trùng ≥ ½ khoảng rộng hơn hoặc tâm lệch ≤ DUP_DEG° chỉ giữ bản GIỮA KHUNG nhất (ảnh ít méo
// nhất), số bụi = lớn nhất các bản. Trùng giữa các camera khác nhau: người gọi lọc theo điểm đặt (js/streetlife.js).
const DUP_DEG = 6, dAng = (a, b) => ((a - b + 540) % 360) - 180;
export function evShrubGroups(cb) {
  let n = 0; evShrubGroups.dup = 0;
  for (const c of CAMS) {
    const L = [];
    for (const v of c.vs) {
      if (!isRead(v)) continue;
      const H = VIEW_EV[v * VS + 2];
      for (const o of GROUPS.get(v) || []) {
        if (VIEW_TREES[o + 6] !== 8 || VIEW_TREES[o + 4] > 1) continue;
        const t0 = VIEW_TREES[o + 1] / 10, t1 = VIEW_TREES[o + 2] / 10;
        L.push({ v, o, H, t0, t1, w: Math.max(0.5, t1 - t0), b: H + (t0 + t1) / 2, cen: Math.abs((t0 + t1) / 2), dp: VIEW_TREES[o + 4], n: VIEW_TREES[o + 5] });
      }
    }
    L.sort((a, b) => a.cen - b.cen || a.v - b.v || a.o - b.o);
    const keep = [];
    for (const g of L) {
      const dup = keep.some((k) => {
        if (k.v === g.v) return false;
        const dl = dAng(g.b, k.b), ov = Math.min(k.w / 2, dl + g.w / 2) - Math.max(-k.w / 2, dl - g.w / 2);
        if (ov >= 0.5 * Math.max(k.w, g.w) || Math.abs(dl) <= DUP_DEG) { k.n = Math.max(k.n, VIEW_TREES[g.o + 5]); return true; }
        return false;
      });
      if (dup) { evShrubGroups.dup++; continue; }
      keep.push(g);
    }
    keep.sort((a, b) => a.v - b.v || a.o - b.o);   // thứ tự ổn định như trước (view, nhóm)
    const cam = c.x * 100003 + c.z;
    for (const { v, o, H, t0, t1, dp, n: cnt } of keep) {
      const [d0, d1] = SH_DEPTH[dp], cv = VIEW_TREES[o + 7];
      cb({ cx: c.x, cz: c.z, H, t0, t1, count: cnt, depth: dp, d0, d1, cs: cv & 3, hedge: (cv & 4) !== 0, v, cam });
      n++;
    }
  }
  return n;
}
