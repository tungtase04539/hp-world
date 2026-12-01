// tools/qa/evlife_check.mjs — BẤT BIẾN đời sống phố theo view (phản biện Đợt 6 W6D-EVLIFE-MAX-SPREAD, 21/10/2026).
// Với MỌI view mà ảnh thật của chính nó báo 0 sạp (0 ô dù): điểm 6 m và 10 m thẳng trước camera (đường tâm khung) phải có
// evLife().stalls < 1 (props: mức chợ r[7] = 0) và umb < 0,5 — 0,5 chỉ xảy ra khi 2 pano TRÙNG chỗ đọc khác nhau (trung bình) — trừ khi một camera KHÁC đứng gần điểm hơn (khi đó camera đó quyết, không phải lỗi lan).
// Bản cũ (LỚN NHẤT mọi view ≤ 40 m): 63,1 % điểm bị gán ≥ 1 sạp. Chạy: node tools/qa/evlife_check.mjs  (thoát 1 nếu vi phạm)
import { evLife, evTree } from '../../js/viewev.js';
import { VIEW_EV, VIEW_EV_STRIDE as VS } from '../../js/view_evidence.js';

let samples = 0, bad = 0, badU = 0, other = 0, own0 = 0, treeNear = 0, treeBad = 0;
const ex = [];
for (let o = 0; o < VIEW_EV.length; o += VS) {
  const X = VIEW_EV[o] / 10, Z = VIEW_EV[o + 1] / 10, h = VIEW_EV[o + 2] * Math.PI / 180;
  const ownSt = VIEW_EV[o + 10], ownU = VIEW_EV[o + 11];
  for (const d of [6, 10]) {
    const x = X + Math.sin(h) * d, z = Z - Math.cos(h) * d;
    // cây: điểm 6/10 m lệch 5 m sang hai bên (dải hố cây) — camera đứng đó (< 20 m, gần nhất) quyết ⇒ ρ phải bằng ρ của view CÙNG camera
    // nhìn điểm GIỮA khung nhất (không phải trung bình đều mọi view 4–60 m như trước)
    for (const side of [-1, 1]) {
      const tx = x + Math.cos(h) * 5 * side, tz = z + Math.sin(h) * 5 * side;
      const E = evTree(tx, tz); if (!E || E.dNear < Math.hypot(d, 5) - 1e-6) continue;
      let bt = 9, rs = [];
      for (let q = 0; q < VIEW_EV.length; q += VS) {
        if (VIEW_EV[q] !== VIEW_EV[o] || VIEW_EV[q + 1] !== VIEW_EV[o + 1]) continue;
        const hq = VIEW_EV[q + 2] * Math.PI / 180, dx = tx - X, dz = tz - Z, fa = dx * Math.sin(hq) - dz * Math.cos(hq); if (fa <= 0) continue;
        const th = Math.atan2(dx * Math.cos(hq) + dz * Math.sin(hq), fa), r = VIEW_EV[q + 4 + (th < 0 ? 0 : 1)];
        if (Math.abs(th) > 48.4 * Math.PI / 180 || r < 0) continue;
        if (Math.abs(Math.abs(th) - bt) < 1e-6) rs.push(r); else if (Math.abs(th) < bt) { bt = Math.abs(th); rs = [r]; }
      }
      if (!rs.length) continue; treeNear++;
      if (Math.abs(E.rho * 1000 - rs.reduce((a, b) => a + b, 0) / rs.length) > 0.5) treeBad++;
    }
    if (ownSt !== 0) continue;
    const L = evLife(x, z, 40); if (!L) continue;
    samples++; if (d === 6) own0++;
    if (L.dNear < d - 1e-6) { other++; continue; }   // camera khác gần hơn ⇒ nó quyết
    if (L.stalls >= 1) { bad++; if (ex.length < 8) ex.push([o / VS, d, +L.stalls.toFixed(2)]); }
    if (ownU === 0 && L.umb >= 0.5) badU++;
  }
}
const r = { viewsOwnStalls0: own0, samples, otherCameraCloser: other, stallsInjected: bad, umbInjected: badU, ex, treeSamples: treeNear, treeRhoNotOwn: treeBad };
console.log(JSON.stringify(r));
process.exit(bad || badU ? 1 : 0);
