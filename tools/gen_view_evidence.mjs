// gen_view_evidence.mjs — Đợt 6 W6-D: ĐỌC ẢNH THẬT THEO TỪNG VIEW (audit/pano_read_v1/<pano>_hHHH.json — tools/ai/ds_pano_read.mjs,
// đề r3) → js/view_evidence.js: bằng chứng CÂY + ĐỜI SỐNG PHỐ theo từng hướng nhìn và từng NỬA khung (trái/phải), đổi ra MẬT ĐỘ
// trên đúng phần phố camera nhìn thấy, để js/trees.js (plantStreetTrees) và js/props.js (xe máy/ô tô đỗ, chợ, quán, dây điện)
// đặt theo SỐ ĐẾM thật thay cho mức thô 0-3 của mô tả pano (gen_props_evidence/gen_treemap — vẫn là nền ở chỗ chưa đọc ảnh).
// Chạy từ GỐC repo: node tools/gen_view_evidence.mjs [--read audit/pano_read_v1]
//
// HÌNH HỌC (giống hệt khung ảnh game/pano_pair: nửa FOV ngang 49,4°): view = camera pano (audit_enriched X,Z — trùng PANO_CAM) +
// la bàn H (0 = Bắc = −z, 90 = Đông = +x). Ảnh x ∈ [0,1] → góc lệch θ = atan((2x−1)·tan 49,4°) (dương = phải).
// Mỗi view, mỗi nửa khung (θ<0 trái / θ≥0 phải): đo CHIỀU DÀI phố NHÌN THẤY (lấy mẫu 2 m dọc mọi phố p/s/t/r cả 2 bên, trong nêm
// |θ| ≤ 48,4°, không bị nhà thật RB che — tia camera→điểm lấy mẫu 1,5 m qua rbGrid):
//   Lt = dải HỐ CÂY (treePitLine) 4–60 m · Lb = dải XE MÁY (parkingLine) 3–40 m · Lc = dải Ô TÔ (curbLine − 0,95) 4–45 m
// rồi MẬT ĐỘ = số đếm của nửa đó (+ nửa số "ahead") / chiều dài (sàn 8/6/8 m; không thấy dải nào → −1 = không dùng).
//   cây: nhóm near+mid, bỏ shrub_potted (bụi/chậu không phải cây đường phố) · xe máy: parkedMotorbikes · ô tô: parkedCars.
//
// Định dạng (số nguyên, phẳng):
//   VIEW_EV (VIEW_EV_STRIDE = 18 số/view): X·10, Z·10, H, scene, ρtL, ρtR, ρbL, ρbR, ρcL, ρcR (×1000, −1 = không dùng),
//     stalls, umbrellas, stools (0/1), people, wires (0 none … 3 dense_tangle), poles, crowdBits (bit1 sidewalkL occupied,
//     bit2 sidewalkR occupied, bit4 = ĐÃ ĐỌC nhóm cây — chưa đọc thì ρtL/ρtR = −1, bit8 = ghi chú nhắc hàng rào cây 'hedge'), conf (×100)
//   VIEW_TREES (VIEW_TREES_STRIDE = 8 số/nhóm): viewIdx, θ0·10, θ1·10 (độ, trái âm), half (0 trái / 1 phải / 2 ahead),
//     depth (0 near / 1 mid / 2 far), count, species (TREE_SP), canopy (0 small / 1 medium / 2 large; +4 = nhóm shrub_potted là
//     HÀNG RÀO CÂY — mục openGround/buildings ghi 'hedge' phủ nhóm, xem HEDGE_MIN_DEG)
// View ảnh hỏng (usable false) bỏ qua. View có "usable" nhưng không đọc được đường (scene không phải phố) vẫn giữ: số 0 cũng là
// bằng chứng (ảnh không có xe/cây).
import fs from 'fs';
import path from 'path';
import { ROADS_DT } from '../js/mapdata.js';
import { treePitLine, parkingLine, curbLine } from '../js/xsection.js';
import { rbGrid } from '../js/rbdata.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const READ = arg('--read', 'audit/pano_read_v1');
const OUT = 'js/view_evidence.js';
const HF = 49.4 * Math.PI / 180, HF_IN = 48.4 * Math.PI / 180, TANH = Math.tan(HF);
export const TREE_SP = ['broadleaf_street', 'sau_like', 'bang', 'flame_tree', 'palm', 'pruned_stump', 'young_staked', 'bamboo', 'shrub_potted', 'conifer', 'other'];
const SCENE = ['open_street', 'narrow_alley', 'covered_passage', 'vacant_lot', 'inside_gate_yard', 'riverside', 'bridge', 'plaza', 'market', 'other'];
const WIRES = ['none', 'few', 'many', 'dense_tangle'];
const DEPTH = ['near', 'mid', 'far'], CANOPY = ['small', 'medium', 'large'];

// ---- camera pano ----
const AE = JSON.parse(fs.readFileSync('audit/audit_enriched.json', 'utf8'));
const CAM = new Map(AE.map((e) => [e.id, [+e.X, +e.Z]]));
// ---- view đã đọc ----
const files = fs.existsSync(READ) ? fs.readdirSync(READ).filter((f) => /^pano_\d+_h\d{3}\.json$/.test(f)).sort() : [];
const views = [];
for (const f of files) {
  let j; try { j = JSON.parse(fs.readFileSync(path.join(READ, f), 'utf8')); } catch (e) { continue; }
  if (!j || j.usable === false) continue;
  const c = CAM.get(j.pano); if (!c) continue;
  views.push({ id: j.id, pano: j.pano, H: +j.heading, X: c[0], Z: c[1], j });
}
// ---- lưới đoạn phố p/s/t/r (ô 32 m) — lấy mẫu dải theo yêu cầu ----
const SEGS = [];
ROADS_DT.forEach((rd, ri) => {
  if (!'pstr'.includes(rd.c)) return;
  for (let i = 0; i + 1 < rd.pts.length; i++) {
    const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    SEGS.push({ ri, ax, az, ux: (bx - ax) / L, uz: (bz - az) / L, L, lt: treePitLine(rd), lb: parkingLine(rd), lc: curbLine(rd) - 0.95 });
  }
});
const G = rbGrid();
const occluded = (cx, cz, x, z) => {
  const d = Math.hypot(x - cx, z - cz); if (d < 4) return false;
  const n = Math.floor((d - 1.5) / 1.5);
  for (let k = 1; k <= n; k++) { const t = (k * 1.5) / d; if (G.at(cx + (x - cx) * t, cz + (z - cz) * t) >= 0) return true; }
  return false;
};
// Nêm view: trả θ (rad, dương = phải) hoặc null
const wedge = (v, x, z) => {
  const h = v.H * Math.PI / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
  const dx = x - v.X, dz = z - v.Z, a = dx * fx + dz * fz, b = dx * rx + dz * rz;
  if (a <= 0) return null;
  const th = Math.atan2(b, a);
  return Math.abs(th) <= HF_IN ? th : null;
};
// ---- chiều dài dải nhìn thấy theo pano (mọi hướng của pano dùng chung các điểm lấy mẫu) ----
const byPano = new Map();
for (const v of views) { let a = byPano.get(v.pano); if (!a) byPano.set(v.pano, (a = [])); a.push(v); v.Lt = [0, 0]; v.Lb = [0, 0]; v.Lc = [0, 0]; }
const STEP = 2;
for (const [, vs] of byPano) {
  const { X: cx, Z: cz } = vs[0];
  for (const s of SEGS) {
    // khoảng cách camera → đoạn (bỏ đoạn xa > 70 m)
    let t = (cx - s.ax) * s.ux + (cz - s.az) * s.uz; t = Math.max(0, Math.min(s.L, t));
    if (Math.hypot(s.ax + s.ux * t - cx, s.az + s.uz * t - cz) > 70) continue;
    for (let q = STEP / 2; q < s.L; q += STEP) {
      const px = s.ax + s.ux * q, pz = s.az + s.uz * q;
      if (Math.hypot(px - cx, pz - cz) > 72) continue;
      for (const side of [-1, 1]) {
        const nx = -s.uz * side, nz = s.ux * side;
        for (const [kind, off, d0, d1] of [['Lt', s.lt, 4, 60], ['Lb', s.lb, 3, 40], ['Lc', s.lc, 4, 45]]) {
          const x = px + nx * off, z = pz + nz * off, d = Math.hypot(x - cx, z - cz);
          if (d < d0 || d > d1) continue;
          let occ = null;
          for (const v of vs) {
            const th = wedge(v, x, z); if (th === null) continue;
            if (occ === null) occ = occluded(cx, cz, x, z);
            if (occ) break;
            v[kind][th < 0 ? 0 : 1] += STEP;
          }
        }
      }
    }
  }
}
// ---- mật độ + nhóm cây ----
const thOf = (x) => Math.atan((2 * Math.max(0, Math.min(1, x)) - 1) * TANH) * 180 / Math.PI;
const EV = [], TR = [];
const st = { views: views.length, panos: byPano.size, treesNM: 0, bikes: 0, cars: 0, noLt: 0, noLb: 0, groups: 0, sp: {} };
// SÀN chiều dài dải (m) — số đếm của mẩu vỉa ngắn (nhìn ngang, góc phố) coi như trải trên ≥ sàn. Đo life_count W6-D: sàn 12/12/15
// thay 8/6/8 → sai số đếm TB 6,76 → 6,72 (không đáng kể; ca thừa xe 164_h135/371_h225 KHÔNG do sàn) ⇒ giữ 8/6/8 (bản đã chụp kiểm).
const FLOOR_T = +arg('--floor-t', 8), FLOOR_B = +arg('--floor-b', 6), FLOOR_C = +arg('--floor-c', 8);
const dens = (n, L, floor) => (L <= 0 ? (n > 0 ? -1 : -1) : Math.round(1000 * n / Math.max(L, floor)));
// HÀNG RÀO CÂY THEO NHÓM (FIXER w7rint vòng 1, phản biện D1): cờ 'hedge' theo VIEW (bất kỳ ghi chú nào, kể cả ghi chú nhà) biến MỌI
// nhóm bụi/chậu của view thành hàng bụi liền (1.767 bụi hàng rào ≈ 1,9× số ảnh đếm) ⇒ nay chỉ nhóm shrub_potted rộng ≥ HEDGE_MIN_DEG°
// mà một mục openGround/buildings CÓ GHI CHÚ 'hedge' của CÙNG camera (mọi hướng — ghi chú hàng rào hay nằm ở view kề không đếm nhóm
// bụi: 064_h225, 195_h270) phủ ≥ ½ khoảng LA BÀN của nhóm mới là hàng rào: mã trong trường canopy (+4; chỉ nhóm bụi/chậu — bộ đọc cây
// bỏ qua species 8). Cờ 8 theo view giữ để tra cứu.
const HEDGE_MIN_DEG = 6, dAng = (a, b) => ((a - b + 540) % 360) - 180;
const hedgeArcs = new Map();   // pano → [[tâm la bàn, bề rộng]]
for (const v of views) {
  for (const e of [...(v.j.openGround || []), ...(v.j.buildings || [])]) {
    if (!e || !/hedge/i.test(String(e.notes || '')) || !(+e.x0 >= 0) || !(+e.x1 >= 0)) continue;
    let a0 = thOf(+e.x0), a1 = thOf(+e.x1); if (a1 < a0) [a0, a1] = [a1, a0];
    let l = hedgeArcs.get(v.pano); if (!l) hedgeArcs.set(v.pano, (l = []));
    l.push([v.H + (a0 + a1) / 2, Math.max(0.5, a1 - a0)]);
  }
}
const groupHedge = (v, t0, t1) => {
  if (t1 - t0 < HEDGE_MIN_DEG) return false;
  const gm = v.H + (t0 + t1) / 2, gw = t1 - t0;
  return (hedgeArcs.get(v.pano) || []).some(([am, aw]) => { const dl = dAng(gm, am); return Math.min(aw / 2, dl + gw / 2) - Math.max(-aw / 2, dl - gw / 2) >= 0.5 * gw; });
};
views.forEach((v, vi) => {
  const j = v.j, sl = j.streetLife || {}, sc = j.scene || {};
  const tcnt = [0, 0, 0];
  for (const g of (j.trees && j.trees.groups) || []) {
    const sp = TREE_SP.indexOf(g.species), dp = DEPTH.indexOf(g.depth), half = ['left', 'right', 'ahead'].indexOf(g.side);
    if (sp < 0 || dp < 0 || half < 0 || !(g.count > 0)) continue;
    let t0 = thOf(+g.x0), t1 = thOf(+g.x1); if (t1 < t0) [t0, t1] = [t1, t0];
    const gh = sp === 8 && groupHedge(v, t0, t1);
    if (gh) { st.hedgeGroups = (st.hedgeGroups || 0) + 1; st.hedgeShrubs = (st.hedgeShrubs || 0) + Math.min(99, g.count | 0); }
    TR.push(vi, Math.round(t0 * 10), Math.round(t1 * 10), half, dp, Math.min(99, g.count | 0), sp, Math.max(0, CANOPY.indexOf(g.canopy)) + (gh ? 4 : 0));
    st.groups++; st.sp[g.species] = (st.sp[g.species] || 0) + g.count;
    if (dp < 2 && sp !== 8) tcnt[half] += g.count;
  }
  const pb = sl.parkedMotorbikes || {}, pc = sl.parkedCars || {};
  const half2 = (a, i) => (a[i] || 0) + (a.ahead || 0) / 2;
  const tL = tcnt[0] + tcnt[2] / 2, tR = tcnt[1] + tcnt[2] / 2;
  const bL = half2(pb, 'left'), bR = half2(pb, 'right'), cL = half2(pc, 'left'), cR = half2(pc, 'right');
  st.treesNM += tL + tR; st.bikes += bL + bR; st.cars += cL + cR;
  if (!(v.Lt[0] + v.Lt[1])) st.noLt++; if (!(v.Lb[0] + v.Lb[1])) st.noLb++;
  const occ = (s) => (s === 'occupied' ? 1 : 0);
  // ĐÃ ĐỌC nhóm cây? (phản biện Đợt 6 W6D-TREE: chỉ view đọc được nhóm cây mới được bỏ phiếu "không cây") — có mảng groups và
  // (có nhóm, hoặc total = 0 ghi rõ). Chưa đọc ⇒ ρ cây −1 cả 2 nửa + không bật cờ 4.
  const tg = j.trees && j.trees.groups, treesRead = Array.isArray(tg) && (tg.length > 0 || j.trees.total === 0);
  // Đợt 7 phần còn lại (22/10/2026): ảnh có HÀNG RÀO CÂY / bụi cắt tỉa (ghi chú đất trống, nhà, đời sống phố nhắc 'hedge') → cờ 8:
  // nhóm 'shrub_potted' của view đó dựng thành HÀNG bụi liền (js/streetlife.js) thay cho chậu/bụi lẻ.
  const noteTxt = JSON.stringify([(j.openGround || []).map((g) => g && g.notes), (j.buildings || []).map((b) => b && b.notes), sl.notes || '']).toLowerCase();
  const hedge = /hedge/.test(noteTxt);
  if (hedge) st.hedgeViews = (st.hedgeViews || 0) + 1;
  if (!treesRead) st.treesUnread = (st.treesUnread || 0) + 1;
  EV.push(Math.round(v.X * 10), Math.round(v.Z * 10), v.H, Math.max(0, SCENE.indexOf(sc.type)),
    treesRead ? dens(tL, v.Lt[0], FLOOR_T) : -1, treesRead ? dens(tR, v.Lt[1], FLOOR_T) : -1, dens(bL, v.Lb[0], FLOOR_B), dens(bR, v.Lb[1], FLOOR_B), dens(cL, v.Lc[0], FLOOR_C), dens(cR, v.Lc[1], FLOOR_C),
    Math.min(99, sl.stalls | 0), Math.min(99, sl.umbrellas | 0), sl.plasticStools ? 1 : 0, Math.min(99, sl.people | 0),
    Math.max(0, WIRES.indexOf(sl.wires)), Math.min(99, sl.utilityPoles | 0), occ(sc.sidewalkLeft) | (occ(sc.sidewalkRight) << 1) | (treesRead ? 4 : 0) | (hedge ? 8 : 0),
    Math.round(100 * (+j.confidence || 0)));
});
const txt = '// SINH TỰ ĐỘNG bởi tools/gen_view_evidence.mjs từ ' + READ + ' (đọc ảnh Street View thật theo từng view) — ĐỪNG SỬA TAY.\n'
  + '// VIEW_EV 18 số/view: X·10, Z·10, H, scene, ρtL, ρtR, ρbL, ρbR, ρcL, ρcR (cây/xe máy/ô tô trên 1 m dải nhìn thấy ×1000, −1 = không\n'
  + '// dùng), stalls, umbrellas, stools, people, wires(0..3), poles, occupied(bit1 trái, bit2 phải) | 4 đã đọc nhóm cây | 8 hàng rào cây, conf·100 — xem đầu tools/gen_view_evidence.mjs.\n'
  + '// VIEW_TREES 8 số/nhóm: view, θ0·10, θ1·10, half(0 trái/1 phải/2 ahead), depth(0 near/1 mid/2 far), count, species, canopy(0..2; +4 = nhóm bụi/chậu là HÀNG RÀO CÂY).\n'
  + 'export const VIEW_EV_STRIDE = 18;\nexport const VIEW_TREES_STRIDE = 8;\n'
  + 'export const TREE_SP = ' + JSON.stringify(TREE_SP) + ';\n'
  + 'export const VIEW_EV = [' + EV.join(',') + '];\n'
  + 'export const VIEW_TREES = [' + TR.join(',') + '];\n';
fs.writeFileSync(OUT, txt);
console.log(OUT, txt.length, 'byte', JSON.stringify(st));
