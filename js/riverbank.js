// riverbank.js — BỜ KÈ SÔNG (Đợt 3 W3-F, AUDIT3 FP-6 "embankment kit"): sông Tam Bạc / Cấm / Đào Hạ Lý trong thành phố.
//
// Ảnh thật (pano_203/221/198/290/294): tim phố ven sông → lòng → bó vỉa → DẢI DẠO lát ca-rô đỏ-xám ~4,5-5 m (cây non chống
// cọc, đèn gang 2 bóng) → LAN CAN gang xanh hoa văn trên gờ bê tông thấp (pano_221: gờ sơn sọc đỏ-trắng) → TƯỜNG KÈ đứng
// → mặt nước đục nâu-ô liu thấp hơn ~2 m; hoa giấy (bougainvillea) rủ trên lan can. Game cũ: nước PHẲNG với vỉa hè (lưới
// nền 13,3 m vẽ bờ thành dốc thoải ~5 m, mép nước "răng cưa" theo ô), không lan can, không đèn, cây cổ thụ cả 2 bên phố.
//
// Gồm 2 phần:
//  (1) snapBankGrid(geo, …): NẮN lưới nền local (13,3 m) quanh mép polygon SÔNG: đỉnh trong ±0,72 ô quanh mép → kéo đúng
//      VỀ MÉP (cao độ đất), đỉnh nước kế tiếp → DÌM −60 m ⇒ bờ dựng đứng, mép nước bám polygon (hết dốc thoải "nước sát vỉa
//      hè"). Kênh hẹp (< ~20 m) giữ nguyên (nắn sẽ lấp kênh).
//  (2) buildRiverbanks(scene, deps): lấy mẫu mép polygon sông 2 m/điểm → tường kè + gờ đỉnh kè (mọi bờ trong R) ; bờ có
//      PHỐ chạy dọc (≤ khoảng kè W3-F + 5 m, song song) = "dải dạo": mặt lát ca-rô từ gờ kè tới mép vỉa hè, lan can gang
//      (tấm hoa văn alphaTest 1 quad/2 m + tay vịn + trụ), đèn gang 2 bóng mỗi 16 m, khóm hoa giấy, collider chặn rơi xuống
//      sông; trả về vị trí CÂY NON chống cọc (world.js trồng bằng trees.js plant('non')) + keep(x,z) = vùng phố ven sông
//      KHÔNG trồng cây đường phố cổ thụ (cả phía nhà — ảnh pano_203 h90/h180 phía nhà không có cây).
//      Dải bờ tự phát ('strip', Tam Bạc đoạn bắc) + BÃI BỒI cửa Tam Bạc (mapdata BEACHES): trả thêm CÂY LỚN (bankTrees) — hàng
//      cây trong dải giữa lan can và kè (ảnh 336/337/520) + lùm cây rải trên bãi (ảnh vệ tinh tile 7, pano_331/384 h270).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as MD from './mapdata.js';
import { claimPoly } from './claims.js';
import { ribbonFrames, marchToKerb, smoothOuter, ribbonGeometry } from './paving.js';   // 21/10/2026: dải dạo = dải lát LIỀN (như kè hồ)

const isRiverName = (n) => /^Sông/.test(n || '');
// bãi bồi (đất do process_osm §6b3b tách khỏi polygon sông) — import * : mapdata cũ không có export này vẫn chạy
const BEACHES = MD.BEACHES || [];
function inPoly(x, z, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; }
  return c;
}
const beachAt = (x, z) => BEACHES.some((B) => inPoly(x, z, B));

// ---------------------------------------------------------------------------------------------------------------
// (1) nắn lưới nền theo mép sông. geo: BufferGeometry lưới local (position y đã tính). waterSD(x,z): âm = trong nước.
// skip(x,z): vùng không đụng (hộp lưới mịn hồ). nx: số đỉnh/hàng (lọc thô), rMax: chỉ trong vùng polygon (R_POLY).
// Trả về số đỉnh đã nắn.
export function snapBankGrid(geo, { step, waterSD, isRiverAt, skip, landY, recolor, nx, rMax = Infinity }) {
  const pos = geo.attributes.position, B = 0.72 * step, H = 0.5;
  const wsnap = new Map();   // đỉnh NƯỚC đã kéo về mép: i → [x, z, sd gốc] (để hoàn tác nếu tạo tam giác đất phủ nước)
  let n = 0;
  // lọc thô (nx = số đỉnh/hàng của lưới đều): chỉ đỉnh cách ≤ 4 ô một chỗ đổi khô/ướt THEO CAO ĐỘ ĐỈNH (y < 1 = ướt) mới cần
  // waterSD (vùng xử lý: −B − 1,5 ô … +B ⇒ ≤ 2,3 ô từ mép) — bỏ ~85 % lần gọi waterSD trên lưới 301² (~40 ms bước 'ground')
  let near = null;
  if (nx && pos.count % nx === 0) {
    const nz = pos.count / nx, wet = new Uint8Array(pos.count), t = new Uint8Array(pos.count), R = 4;
    for (let i = 0; i < pos.count; i++) wet[i] = pos.getY(i) < 1.0 ? 1 : 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, w = wet[k];
      if ((i + 1 < nx && wet[k + 1] !== w) || (j + 1 < nz && wet[k + nx] !== w)) { t[k] = 1; if (i + 1 < nx) t[k + 1] = 1; if (j + 1 < nz) t[k + nx] = 1; }
    }
    const h = new Uint8Array(pos.count); near = new Uint8Array(pos.count);   // giãn R ô (Chebyshev): hàng rồi cột
    for (let j = 0; j < nz; j++) { let last = -1e9; for (let i = 0; i < nx; i++) { if (t[j * nx + i]) last = i; if (i - last <= R) h[j * nx + i] = 1; }
      last = 1e9; for (let i = nx - 1; i >= 0; i--) { if (t[j * nx + i]) last = i; if (last - i <= R) h[j * nx + i] = 1; } }
    for (let i = 0; i < nx; i++) { let last = -1e9; for (let j = 0; j < nz; j++) { if (h[j * nx + i]) last = j; if (j - last <= R) near[j * nx + i] = 1; }
      last = 1e9; for (let j = nz - 1; j >= 0; j--) { if (h[j * nx + i]) last = j; if (last - j <= R) near[j * nx + i] = 1; } }
  }
  for (let i = 0; i < pos.count; i++) {
    if (near && !near[i]) continue;
    const x = pos.getX(i), z = pos.getZ(i);
    if (x * x + z * z > rMax * rMax) continue;   // ngoài R_POLY nước theo POLYLINE (terrain) — polygon không quyết định bờ
    if (skip && skip(x, z)) continue;
    const sd = waterSD(x, z);
    if (sd >= B || sd < -B - step * 1.5) continue;
    if (isRiverAt && !isRiverAt(x, z)) continue;
    // gradient (hướng ra ĐẤT) bằng sai phân trung tâm
    let gx = waterSD(x + H, z) - waterSD(x - H, z), gz = waterSD(x, z + H) - waterSD(x, z - H);
    const gl = Math.hypot(gx, gz); if (gl < 1e-4) continue;
    gx /= gl; gz /= gl;
    const ex = x - gx * sd, ez = z - gz * sd;           // điểm trên mép
    // mép THẬT phải có đất ngay sau nó: cạnh CHUNG giữa 2 polygon sông (Tam Bạc 2 mảnh nối ở z≈−566) cũng có |sd| nhỏ
    // → nắn đỉnh nước về đó thành "gờ đất" giữa lòng sông (vệt nêm trắng/cỏ pano_221 h270)
    if (waterSD(ex + gx * 1.5, ez + gz * 1.5) < 0.3) continue;
    // kênh hẹp: phía nước bên kia mép phải còn nước ≥ B + 8 m — không thì bỏ (nắn sẽ lấp lòng kênh)
    if (waterSD(ex - gx * (B + 8), ez - gz * (B + 8)) > -2) continue;
    // dải ±B quanh mép → kéo VỀ MÉP ở cao độ đất; đỉnh nước kế tiếp GIỮ chỗ nhưng dìm SÂU (−60): tam giác bờ dốc gần đứng,
    // phần nhô trên mặt nước ≤ 2/62 cạnh ô (≤ 0,6 m — sau tường kè). (Kéo cả đỉnh nước về "chân kè 3 m" như lưới mịn hồ
    // 5 m sinh tam giác dài dọc bờ nhô lên mặt nước thành NÊM — ô 13,3 m quá thưa cho cách đó.)
    if (sd >= -B) { if (sd < 0) wsnap.set(i, [x, z, sd]); pos.setXYZ(i, ex, landY, ez); if (recolor) recolor(i, ex + gx * 1.5, ez + gz * 1.5); }
    else pos.setY(i, -60);
    n++;
  }
  // tam giác cả 3 đỉnh ở cao độ đất mà TÂM nằm trong nước (góc bờ lõm/bậc polygon — pano_221 h270): trả đỉnh nước sâu nhất
  // về chỗ cũ + dìm sâu
  const idx = geo.index ? geo.index.array : null;
  if (idx && wsnap.size) {
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      if (pos.getY(a) < landY - 0.01 || pos.getY(b) < landY - 0.01 || pos.getY(c) < landY - 0.01) continue;
      if (!wsnap.has(a) && !wsnap.has(b) && !wsnap.has(c)) continue;
      const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
      if (waterSD(cx, cz) > -1.2) continue;
      let w = -1, ws = 0;
      for (const v of [a, b, c]) { const s = wsnap.get(v); if (s && s[2] < ws) { ws = s[2]; w = v; } }
      if (w < 0) continue;
      const [ox, oz] = wsnap.get(w); pos.setXYZ(w, ox, -60, oz); wsnap.delete(w);
    }
  }
  if (n) { pos.needsUpdate = true; if (geo.attributes.color) geo.attributes.color.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere(); }
  return n;
}

// ---------------------------------------------------------------------------------------------------------------
function Buf() { return { p: [], n: [], c: [], u: [], idx: [] }; }
function quad(B, a, b, c, d, nrm, cols, uv) {   // a,b,c,d ngược chiều kim đồng hồ nhìn từ phía pháp tuyến
  const o = B.p.length / 3;   // (r5: 1 lệnh push mỗi thuộc tính — quad() là điểm nóng dựng bờ kè)
  B.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
  const nx = nrm[0], ny = nrm[1], nz = nrm[2];
  B.n.push(nx, ny, nz, nx, ny, nz, nx, ny, nz, nx, ny, nz);
  if (Array.isArray(cols[0])) { const [c0, c1, c2, c3] = cols; B.c.push(c0[0], c0[1], c0[2], c1[0], c1[1], c1[2], c2[0], c2[1], c2[2], c3[0], c3[1], c3[2]); }
  else B.c.push(cols[0], cols[1], cols[2], cols[0], cols[1], cols[2], cols[0], cols[1], cols[2], cols[0], cols[1], cols[2]);
  if (uv) B.u.push(uv[0][0], uv[0][1], uv[1][0], uv[1][1], uv[2][0], uv[2][1], uv[3][0], uv[3][1]); else B.u.push(0, 0, 0, 0, 0, 0, 0, 0);
  B.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
}
// withUV = false cho material KHÔNG texture (r5): freezeStatic gộp lượt 1 chép từng tam giác (splitGeometryByTile — kể cả
// mesh nhỏ, qua toWorld) rồi XOÁ uv — chép uv là phí. (Đã thử CHIA Ô SẴN theo lưới freeze: không lợi gì — mesh nhỏ cũng bị
// chép từng tam giác khi gộp; chi phí freeze ∝ số tam giác × số thuộc tính.)
function toGeo(B, withUV = true) {
  if (!B.idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
  if (withUV) g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2));
  g.setIndex(B.idx);
  // nhả mảng JS nguồn (đã chép sang typed array): closure trả về (keep/promSide…) giữ NGỮ CẢNH hàm dựng — mảng Buf
  // nằm trong ngữ cảnh đó (hàm con dùng chung) ⇒ không nhả thì ~30 MB heap sống suốt phiên (heap sau gc so với dot3: +54 → +27 MB)
  B.p = B.n = B.c = B.u = B.idx = [];
  return g;
}
// hộp quay quanh y (đủ 5 mặt, không đáy)
function box(B, cx, cy, cz, sx, sy, sz, rotY, col) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const P = (lx, ly, lz) => [cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c];
  const N = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c];
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  quad(B, P(-hx, -hy, hz), P(hx, -hy, hz), P(hx, hy, hz), P(-hx, hy, hz), N(0, 0, 1), col);
  quad(B, P(hx, -hy, -hz), P(-hx, -hy, -hz), P(-hx, hy, -hz), P(hx, hy, -hz), N(0, 0, -1), col);
  quad(B, P(hx, -hy, hz), P(hx, -hy, -hz), P(hx, hy, -hz), P(hx, hy, hz), N(1, 0, 0), col);
  quad(B, P(-hx, -hy, -hz), P(-hx, -hy, hz), P(-hx, hy, hz), P(-hx, hy, -hz), N(-1, 0, 0), col);
  quad(B, P(-hx, hy, hz), P(hx, hy, hz), P(hx, hy, -hz), P(-hx, hy, -hz), N(0, 1, 0), col);
}
// DẢI LIỀN dọc bờ (W3-F r5, phản biện perf): mẫu 2 m liên tiếp trên CÙNG cạnh polygon thẳng hàng → gộp thành 1 đoạn quét,
// chỉ thêm khung ở đỉnh polygon (vát góc) / chỗ đổi màu (sọc gờ đỏ-trắng); nắp 2 đầu chỉ ở chỗ đứt. Trước: tường + gờ + bệ +
// tay vịn = hộp/quad MỖI MẪU (≈ 96k tam giác) — freezeStatic tách ô thành lưới KHÔNG chỉ mục (3 đỉnh/tam giác) ⇒ ~10 MB GPU
// + thời gian gộp tỉ lệ số tam giác.
// faces: [{ a:[l,y], b:[l,y], n:[nl,ny], ca?, cb? }] — mặt cắt: l theo pháp tuyến bờ (về phía ĐẤT), y tuyệt đối; n pháp tuyến
// mặt trong mặt cắt; ca/cb màu 2 mép (mặc định màu đoạn). cap: đa giác mặt cắt (4 điểm) cho nắp đầu/cuối, hoặc null.
function Run(B, faces, cap) {
  let F = [], segN = [], segT = [], segC = [];
  const P = (Fr, p) => [Fr.x + Fr.lx * p[0], p[1], Fr.z + Fr.lz * p[0]];
  function face4(V, N, C) {   // V: 4 góc theo vòng; đảo thứ tự nếu pháp tuyến hình học ngược N
    const ux = V[1][0] - V[0][0], uy = V[1][1] - V[0][1], uz = V[1][2] - V[0][2], vx = V[2][0] - V[0][0], vy = V[2][1] - V[0][1], vz = V[2][2] - V[0][2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * N[0] + gy * N[1] + gz * N[2] >= 0) quad(B, V[0], V[1], V[2], V[3], N, C);
    else quad(B, V[3], V[2], V[1], V[0], N, [C[3], C[2], C[1], C[0]]);
  }
  function flush() {
    if (F.length >= 2) {
      for (let i = 0; i < F.length - 1; i++) {
        const n = segN[i], c = segC[i];
        for (const f of faces) {
          const N = [n[0] * f.n[0], f.n[1], n[1] * f.n[0]], ca = f.ca || c, cb = f.cb || c;
          face4([P(F[i], f.a), P(F[i + 1], f.a), P(F[i + 1], f.b), P(F[i], f.b)], N, [ca, ca, cb, cb]);
        }
      }
      if (cap) {
        const e = F.length - 1, t0 = segT[0], t1 = segT[segT.length - 1];
        face4(cap.map((p) => P(F[0], p)), [-t0[0], 0, -t0[1]], [segC[0], segC[0], segC[0], segC[0]]);
        face4(cap.map((p) => P(F[e], p)), [t1[0], 0, t1[1]], [segC[e - 1], segC[e - 1], segC[e - 1], segC[e - 1]]);
      }
    }
    F = []; segN = []; segT = []; segC = [];
  }
  function add(ax, az, bx, bz, nx, nz, col) {
    const L = Math.hypot(bx - ax, bz - az); if (L < 1e-4) return;
    const tx = (bx - ax) / L, tz = (bz - az) / L, last = F[F.length - 1];
    if (last && Math.abs(last.x - ax) + Math.abs(last.z - az) < 0.02) {
      const k = segN.length - 1;
      if (segC[k] === col && segT[k][0] * tx + segT[k][1] * tz > 0.9999999 && segN[k][0] * nx + segN[k][1] * nz > 0.99) { last.x = bx; last.z = bz; return; }
      const mx = segN[k][0] + nx, mz = segN[k][1] + nz, ml = Math.hypot(mx, mz);
      if (ml > 0.2) {   // khớp nối: vát góc (mặt cắt giữ bề rộng — hệ số 1/cos, chặn 2)
        const ux = mx / ml, uz = mz / ml, sc = 1 / Math.max(0.5, ux * nx + uz * nz);
        last.lx = ux * sc; last.lz = uz * sc;
        F.push({ x: bx, z: bz, lx: nx, lz: nz }); segN.push([nx, nz]); segT.push([tx, tz]); segC.push(col);
        return;
      }
    }
    flush();
    F.push({ x: ax, z: az, lx: nx, lz: nz }, { x: bx, z: bz, lx: nx, lz: nz }); segN.push([nx, nz]); segT.push([tx, tz]); segC.push(col);
  }
  return { add, flush };
}
function cyl(B, cx, cz, y0, y1, r0, r1, n, col) {
  for (let k = 0; k < n; k++) {
    const a1 = (k / n) * Math.PI * 2, a2 = ((k + 1) / n) * Math.PI * 2, am = (a1 + a2) / 2;
    const c1 = Math.cos(a1), s1 = Math.sin(a1), c2 = Math.cos(a2), s2 = Math.sin(a2);
    quad(B, [cx + c1 * r0, y0, cz + s1 * r0], [cx + c1 * r1, y1, cz + s1 * r1], [cx + c2 * r1, y1, cz + s2 * r1], [cx + c2 * r0, y0, cz + s2 * r0],
      [Math.cos(am), 0, Math.sin(am)], col);
  }
}
// pháp tuyến 8 mặt khối lá blob() (bát diện dẹt: 4 đỉnh ngang r, chóp +0,7r, đáy −0,6r) — cặp [mặt trên, mặt dưới] mỗi cạnh
const BLOB_N = (() => {
  const P = [[1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1]], T = [0, 0.7, 0], D = [0, -0.6, 0], out = [];
  const nrm = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    return [nx / l, ny / l, nz / l];
  };
  for (let k = 0; k < 4; k++) { const a = P[k], b = P[(k + 1) % 4]; out.push(nrm(b, a, T), nrm(a, b, D)); }
  return out;
})();
const rgb = (hex, f = 1) => { const c = new THREE.Color(hex); return [c.r * f, c.g * f, c.b * f]; };
const hash = (x, z, s) => { const v = Math.sin(x * 12.9898 + z * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); };

// texture ca-rô DỰ PHÒNG (trong game dải dạo vẽ bằng material vỉa hè roadnet — deps.paveMat): 1 ô 1,6 m = 4 × 8 viên 40×20 cm
// đỏ hồng bạc màu ↔ xám như bàn cờ, CÙNG màu roadtex lớp 3 (176,140,130)/(170,167,161). (Bản cũ ô vuông 0,4 m (146,116,108)/
// (132,128,122) sẫm hơn hè hồ/hè phố ~25 % — 1 trong 4 "ca-rô" lệch tông, sửa 21/10/2026.)
function caroTexture() {
  const S = 64, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const C = 4, R = 8, bw = S / C, bh = S / R;
  for (let y = 0; y < R; y++) for (let x = 0; x < C; x++) {
    const [r, gg, b] = ((x + y) & 1) === 0 ? [176, 140, 130] : [170, 167, 161], k = 0.95 + rnd() * 0.08;
    g.fillStyle = `rgb(${r * k | 0},${gg * k | 0},${b * k | 0})`; g.fillRect(x * bw, y * bh, bw, bh);
  }
  g.strokeStyle = 'rgba(60,50,45,0.3)'; g.lineWidth = 1;
  for (let i = 0; i <= C; i++) { g.beginPath(); g.moveTo(i * bw + 0.5, 0); g.lineTo(i * bw + 0.5, S); g.stroke(); }
  for (let i = 0; i <= R; i++) { g.beginPath(); g.moveTo(0, i * bh + 0.5); g.lineTo(S, i * bh + 0.5); g.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// tấm lan can gang hoa văn (alpha): khung + song đứng + vòng tròn + chùm hoa văn — 1 ô = 2 m × 0,85 m
function railTexture() {
  const W = 256, H = 112, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.strokeStyle = '#2c4a3a'; g.fillStyle = '#2c4a3a';
  g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);                       // khung
  g.lineWidth = 3;
  for (let x = 16; x < W; x += 16) { g.beginPath(); g.moveTo(x, 8); g.lineTo(x, H - 8); g.stroke(); }   // song đứng
  g.lineWidth = 3;
  for (let x = 32; x < W; x += 64) {                                          // vòng tròn + chữ S hoa văn
    g.beginPath(); g.arc(x, H / 2, 20, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(x + 32, H * 0.32, 9, Math.PI * 0.2, Math.PI * 1.6); g.stroke();
    g.beginPath(); g.arc(x + 32, H * 0.68, 9, Math.PI * 1.2, Math.PI * 2.6); g.stroke();
  }
  g.fillRect(0, H * 0.5 - 2, W, 4);                                           // thanh ngang giữa
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// tấm lan can dải bờ tự phát (Tam Bạc đoạn bắc): sắt sẫm CHUỖI VÒNG TRÒN lồng nhau (Ø ~0,45 m, tâm cách 0,25 m) giữa thanh
// trên/dưới — ảnh pano_519 h180, 331 h270 (khối ô B2 "phố thuyền" cũng vẽ kiểu này) — 1 ô = 2 m × 0,7 m
function ringTexture() {
  const W = 256, H = 112, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.strokeStyle = '#2b2e2c'; g.fillStyle = '#2b2e2c';
  g.fillRect(0, 2, W, 7); g.fillRect(0, H - 8, W, 6);                        // thanh trên / dưới
  g.fillRect(0, 0, 6, H);                                                     // trụ sắt đầu ô
  g.lineWidth = 3.2;
  for (let x = 0; x <= W + 32; x += 32) { g.beginPath(); g.arc(x, H / 2, 34, 0, Math.PI * 2); g.stroke(); }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------------------------------------------------------
// deps: { WATER, waterSD, roads (ROADS_DT mặt đất), hw(x), sw(x) (x = way/đoạn {c, w?, sw?} hoặc cấp — W3-A), roadSurfaceAt, LAND_H, R, lampGlow (material đèn), addCollider,
//         panoCams, keClear(x) (khoảng kè W3-F: hw + vỉa hè + 2,5), deckAt(x,z) (có mặt cầu nâng phủ — không lan can/đèn dưới cầu),
//         waterY(x,z) (cao độ mặt nước — Tam Bạc nâng, terrain.waterLevelAt; thiếu = 0) }
export function buildRiverbanks(scene, deps) {
  const t0 = performance.now();
  const { WATER, waterSD, LAND_H = 2, R = 1650 } = deps;
  // bãi bồi → claim 'rough' (landuse tô CỎ DẠI/đất cát thay màu đỉnh xám "bãi trống"; không chặn cây/prop — chỉ citygen)
  BEACHES.forEach((B, i) => claimPoly(B, 'rough', 'beach_' + i));
  const TOP = LAND_H + 0.25;                    // mặt dải dạo = mặt vỉa hè (xsection SIDEWALK_TOP)
  const stats = { samples: 0, promM: 0, wildM: 0, lamps: 0, saplings: 0, bloom: 0, colliders: 0 };
  // ---- lưới đoạn phố mặt đất (p/s/t/r) ----
  const segs = [];
  deps.roads.forEach((r, ri) => {
    if (!['p', 's', 't', 'r'].includes(r.c) || r.pts.length < 2) return;
    for (let i = 0; i < r.pts.length - 1; i++) segs.push({ ax: r.pts[i][0], az: r.pts[i][1], bx: r.pts[i + 1][0], bz: r.pts[i + 1][1], c: r.c, w: r.w, sw: r.sw, ri });
  });
  const GC = 24, G = new Map(), gk = (i, j) => (i + 4096) * 8192 + (j + 4096);
  segs.forEach((s, si) => {
    for (let i = Math.floor((Math.min(s.ax, s.bx) - 20) / GC); i <= Math.floor((Math.max(s.ax, s.bx) + 20) / GC); i++)
      for (let j = Math.floor((Math.min(s.az, s.bz) - 20) / GC); j <= Math.floor((Math.max(s.az, s.bz) + 20) / GC); j++) {
        const k = gk(i, j); let a = G.get(k); if (!a) G.set(k, a = []); a.push(si);
      }
  });
  // ---- lấy mẫu mép sông 2 m ----
  const S = [];
  for (const W of WATER) {
    if (!isRiverName(W.n)) continue;
    const P = W.pts;
    for (let e = 0; e < P.length; e++) {
      const a = P[e], b = P[(e + 1) % P.length];
      if (Math.hypot(a[0], a[1]) > R + 60 && Math.hypot(b[0], b[1]) > R + 60) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.2) continue;
      const tx = dx / L, tz = dz / L, n = Math.max(1, Math.round(L / 2));
      for (let k = 0; k < n; k++) {
        const x = a[0] + dx * (k + 0.5) / n, z = a[1] + dz * (k + 0.5) / n;
        if (Math.hypot(x, z) > R) continue;
        let nx = -tz, nz = tx;                               // pháp tuyến về phía ĐẤT
        const s1 = waterSD(x + nx * 2.5, z + nz * 2.5), s2 = waterSD(x - nx * 2.5, z - nz * 2.5);
        if (s1 < 0 && s2 < 0) continue;                      // cạnh trong (2 polygon sông kề nhau)
        if (s1 < s2) { nx = -nx; nz = -nz; }
        if (Math.min(s1, s2) > 0) continue;                  // không phải mép nước thật
        S.push({ x, z, tx, tz, nx, nz, L: L / n, poly: W, e });
      }
    }
  }
  stats.samples = S.length;
  // ---- phân loại: dải dạo (phố chạy dọc bờ) / bờ thường ----
  for (const s of S) {
    s.beach = BEACHES.length > 0 && beachAt(s.x + s.nx * 3, s.z + s.nz * 3);   // bờ bãi bồi (phía đất là bãi)
    // ứng viên: ô của mẫu (lưới đăng ký đoạn phố ±20 m); bờ bãi: cả các ô ±3 (72 m)
    let a = G.get(gk(Math.floor(s.x / GC), Math.floor(s.z / GC)));
    if (s.beach) {
      const u = new Set(), ci = Math.floor(s.x / GC), cj = Math.floor(s.z / GC);
      for (let i = ci - 3; i <= ci + 3; i++) for (let j = cj - 3; j <= cj + 3; j++) { const b = G.get(gk(i, j)); if (b) for (const v of b) u.add(v); }
      a = u.size ? [...u] : null;
    }
    s.road = null;
    if (a) {
      let best = null, bd = Infinity;
      for (const si of a) {
        const r = segs[si], dx = r.bx - r.ax, dz = r.bz - r.az, l = Math.hypot(dx, dz); if (l < 0.5) continue;
        const ux = dx / l, uz = dz / l;
        if (Math.abs(ux * s.tx + uz * s.tz) < 0.72) continue;
        const t = (s.x - r.ax) * ux + (s.z - r.az) * uz; if (t < -2 || t > l + 2) continue;
        const px = r.ax + ux * Math.max(0, Math.min(l, t)), pz = r.az + uz * Math.max(0, Math.min(l, t));
        const d = Math.hypot(s.x - px, s.z - pz);
        if ((px - s.x) * s.nx + (pz - s.z) * s.nz < 0.5 * d) continue;      // phố phải ở phía ĐẤT
        // ≤ +5: dải dạo; xa hơn: dải bờ "tự phát" (xem dưới). Bờ bãi bồi cách phố tới ~65 m (pano_331/332): +75
        const lim = deps.keClear(r) + (s.beach ? 75 : 25);
        if (d > lim) continue;
        if (d < bd) { bd = d; best = { si, d, c: r.c, w: r.w, sw: r.sw, px, pz, ux, uz }; }
      }
      s.road = best;
    }
    // dưới mặt cầu phẳng / phố đâm ra sông: có mặt đường NGAY mép nước → không lan can/đèn (tường kè vẫn có)
    s.bridge = deps.roadSurfaceAt ? deps.roadSurfaceAt(s.x + s.nx * 0.8, s.z + s.nz * 0.8) > 0 : false;
    // dưới mặt cầu NÂNG (Lạc Long +2 m: roadnet bỏ dải mặt đất → roadSurfaceAt = 0) cũng không lan can/đèn/cây non
    if (!s.bridge && deps.deckAt && deps.deckAt(s.x + s.nx * 0.8, s.z + s.nz * 0.8)) s.bridge = true;
  }
  // làm mượt phân loại: đoạn "dải dạo" ngắn < 6 m giữa bờ thường → bỏ; khe < 6 m giữa 2 đoạn dải dạo → lấp
  for (let i = 1; i < S.length - 1; i++) if (!S[i].road && S[i - 1].road && S[i + 1].road && S[i - 1].poly === S[i + 1].poly) S[i].road = S[i - 1].road;
  // phân loại bờ: 'prom' = dải dạo sát phố (Tam Bạc đoạn cong/tây, pano_198-212, 290-299); 'strip' = Tam Bạc đoạn BẮC (bắc Lạc Long
  // → cửa Cấm, mảnh polygon bắc z < −568, pano_519/336/331): hàng cổ thụ + lan can sắt cũ + dải lán/bạt, KHÔNG dải dạo ca-rô (dù bờ
  // gần phố) — pano_221 h270: dải bụi/cây bắt đầu NGAY sau lan can gang; 'wild' = chỉ kè (không phố dọc / dưới cầu / bờ xa phố —
  // bờ Cấm cạnh nút HVT, pano_349 h270: bãi bê tông + lan can thấp, không lán).
  // CÓ TRỄ (sửa 21/10/2026 "bờ sông cạnh hồ Tam Bạc chưa chuẩn"): bản cũ xét TỪNG mẫu `gapW > 7 ? 'wild'` — ri 82 (bờ nam Tam Bạc
  // cạnh hồ) cách mép nước 14-16 m ⇒ gapW dao động quanh 7 ⇒ dải dạo đứt 60 m / 38 m / 16 m (không lát, không lan can, không đèn,
  // dải đất 7 m giữa vỉa hè và kè). Nay: trên mỗi đoạn bờ liên tục có phố dọc, khe = TRUNG VỊ gapW trong ±10 m; 'wild' chỉ khi
  // > GAP_WILD (7 m như cũ) trên ≥ 20 m liền; khe 'wild' ≤ 70 m kẹp giữa 2 đoạn 'prom' CÙNG phố → 'prom' (ri 82: quãng 60 m và
  // 38 + 16 m → 64 m sau trung vị). Ngưỡng 9 m (thử): lật thêm ~500 m bờ ngoại vi không có pano đối chiếu (ri 290/236/196) → giữ 7.
  const GAP_WILD = deps.gapWild ?? 7, BAND = 10, WILD_MIN = 20, FILL_MAX = 70;
  const riOf = (s) => segs[s.road.si].ri;
  for (const s of S) {
    s.gapW = s.road ? s.road.d - deps.hw(s.road) - deps.sw(s.road) : 0;
    s.north = (/Tam Bạc/.test(s.poly.n) && s.z < -568 && s.x < -250) || s.beach;
    s.mode = !s.road || s.bridge ? 'wild' : s.north ? 'strip' : 'cand';
  }
  if (!deps.noHysteresis) {
    const near = (a, b) => a.poly === b.poly && Math.abs((a.x + a.tx * a.L / 2) - (b.x - b.tx * b.L / 2)) + Math.abs((a.z + a.tz * a.L / 2) - (b.z - b.tz * b.L / 2)) < 0.05;
    let i = 0;
    while (i < S.length) {
      if (S[i].mode !== 'cand') { i++; continue; }
      let j = i + 1; while (j < S.length && S[j].mode === 'cand' && near(S[j - 1], S[j])) j++;
      const R = S.slice(i, j), c = [];
      let acc = 0; for (const s of R) { c.push(acc + s.L / 2); acc += s.L; }
      const wild = R.map((s, k) => {
        const w = []; for (let q = k; q >= 0 && c[k] - c[q] <= BAND; q--) w.push(R[q].gapW);
        for (let q = k + 1; q < R.length && c[q] - c[k] <= BAND; q++) w.push(R[q].gapW);
        w.sort((a, b) => a - b); return w[w.length >> 1] > GAP_WILD;
      });
      // các quãng 'wild' liền KẸP GIỮA 2 mẫu prom của đoạn: < WILD_MIN m → prom; ≤ FILL_MAX m cùng phố → prom. Quãng < WILD_MIN chạm
      // ĐẦU MÚT đoạn (bờ hết phố dọc / đổi polygon) chỉ lật khi CẢ quãng sát ngưỡng (khe ≤ GAP_WILD + 1 m — nhiễu quanh 7 m, vd. mũi
      // hợp lưu ri 82 (−1196,154) khe 7,0-7,3); không thì ngưỡng cũ từng mẫu (gapW > 7). Phản biện vòng 1, Sông Cấm ri 359
      // (−210…−238, −972): đoạn 18 m toàn khe 12-23 m (bãi cỏ công viên) từng bị lật prom vì "< 20 m" ⇒ quạt lát 90° chồm 10 m vào
      // bãi cỏ + dải cỏ 6 m cắt ngang 2 dải lát; đuôi 8 m khe 7-9 m nối dài dải lát về phía cỏ (ri 290 (−1535,452) 14 m khe 17-23 cùng lỗi).
      for (let a = 0; a < R.length;) {
        if (!wild[a]) { a++; continue; }
        let b = a; while (b + 1 < R.length && wild[b + 1]) b++;
        const len = c[b] - c[a] + (R[a].L + R[b].L) / 2, inner = a > 0 && b < R.length - 1;
        if (inner && (len < WILD_MIN || (len <= FILL_MAX && riOf(R[a - 1]) === riOf(R[b + 1])))) for (let q = a; q <= b; q++) wild[q] = false;
        else if (!inner && len < WILD_MIN) {
          let mx = 0; for (let q = a; q <= b; q++) mx = Math.max(mx, R[q].gapW);
          for (let q = a; q <= b; q++) wild[q] = mx > GAP_WILD + 1 && R[q].gapW > GAP_WILD;
        }
        a = b + 1;
      }
      R.forEach((s, k) => { s.mode = wild[k] ? 'wild' : 'prom'; });
      i = j;
    }
  } else for (const s of S) if (s.mode === 'cand') s.mode = s.gapW > 7 ? 'wild' : 'prom';
  if (deps.debug) deps.debug.modes = S.map((s) => ({ x: s.x, z: s.z, L: s.L, mode: s.mode, gapW: s.gapW, ri: s.road ? riOf(s) : -1, poly: s.poly.n, bridge: !!s.bridge }));

  const wall = Buf(), cap = Buf(), plinth = Buf(), iron = Buf(), panel = Buf(), lamp = Buf(), bloom = Buf();
  const shackB = Buf(), boatB = Buf(), ringPanel = Buf(), sand = Buf(), vergeB = Buf();
  // LỀ BÃI ĐỖ trước lan can dải bờ tự phát (Đ3-W5 sửa r2, pano_336): ảnh 336 h0/h180/h270 — giữa mép ngõ 5,5 m (W5-D) và lan
  // can là lề bê tông ~4 m có cổ thụ + 2 hàng xe máy đỗ (h270 ~15 chiếc) + ô tô đỗ (h0), lan can ~8 m từ tim ngõ; dot3 (vỉa
  // 3,5 m, lan can 9 m) gần đúng phía sông. 335/337/519/520 (ảnh) lan can/lán SÁT mép ngõ ⇒ chỉ quanh 336: đủ bề rộng trong
  // r0, vuốt về 0 ở r1 (theo điểm trên tim phố). Chỉ ngõ hẹp (vỉa < 2 m) — phố vỉa rộng đã có chỗ đỗ.
  const STRIP_VERGE = [{ x: -400.7, z: -688.1, w: 4.0, r0: 15, r1: 23 }];
  const vergeOf = (x, z) => {
    let v = 0;
    for (const g of STRIP_VERGE) { const d = Math.hypot(x - g.x, z - g.z); if (d < g.r1) v = Math.max(v, g.w * Math.min(1, (g.r1 - d) / (g.r1 - g.r0))); }
    return v;
  };
  const C_VG1 = rgb(0x8e8b83), C_VG2 = rgb(0x7f7c74);
  const vergeQ = [];   // mặt lề đã dựng (4 đỉnh XZ + bề rộng) → vergeAt(x,z) cho props.js (xe máy đỗ trên lề)
  stats.stripM = 0; stats.stripN = 0; stats.shacks = 0; stats.boats = 0; stats.beachM = 0;
  const shacks = [], bankTrees = [], treeGrid = new Map();
  // Sửa hồi quy AUDIT4 R1: tường kè be sáng 0xbdb6a6 + nắng → bờ đối diện đọc thành "dải cát be" thay mặt sông (203/212).
  // Ảnh thật 212 h0: đá xám hơi lục (130-160), nửa dưới ố sẫm ô liu (80-100) + vệt thoát nước. Mặt nước Tam Bạc nâng
  // (terrain.js TB_LEVEL 1,1) → tường lộ ~1,15 m: xám nhạt trên → xám giữa → VỆT TRIỀU sẫm từ ~1,05 → rêu sẫm dưới
  // (bờ Cấm nước y 0: dải sẫm 1 m trên mặt nước = vệt triều thật).
  const C_TOP = rgb(0x8f9087), C_MID = rgb(0x7a7a70), C_TIDE = rgb(0x575445), C_LOW = rgb(0x46443a), C_CAP = rgb(0x9d9e95);
  const C_SAND = rgb(0x9d8f72), C_WET = rgb(0x5f5848);
  const C_IRON = rgb(0x2c4a3a), C_LAMP = rgb(0x1f2a26);
  // keepSegs: si → [t0, t1] quãng (m dọc đoạn phố) CÓ dải dạo — keep/promSide chỉ tác dụng trong quãng đó (+6 m): 1 đoạn
  // ROADS_DT dài (Phố Tam Bạc 221 → 335, 190 m) vừa có dải dạo (đầu nam) vừa là dải bờ tự phát (đoạn bắc) — áp cả đoạn từng
  // xoá hàng cổ thụ + xe máy đỗ phía sông ở pano_336/337/520 (12 → 4 cây, 30 → 13 xe trong 22 m)
  const saplings = [], keepSegs = new Map(), lampGlobes = [];
  let lampAcc = 7, saplAcc = 4, bloomAcc = 11;
  const paveSegs = [];   // mẫu 'prom' có mặt lát → dải liền (paveRibbons sau vòng lặp)
  const WF = -0.7;                        // mặt tường kè: 0,7 m về phía nước tính từ mép polygon
  // dải liền (Run, r5): tường kè (2 dải màu dọc) + gờ đỉnh kè; bệ lan can (sọc đỏ-trắng 1 m ở phố s/p) + tay vịn gang
  const C_PL = rgb(0xd8d4ca), C_PLR = rgb(0xb33a2e), YP = TOP + 0.02, YH = YP + 1.12;
  const runWall = Run(wall, [{ a: [WF, TOP], b: [WF, 1.65], n: [-1, 0], ca: C_TOP, cb: C_MID }, { a: [WF, 1.65], b: [WF, 1.05], n: [-1, 0], ca: C_MID, cb: C_TIDE }, { a: [WF, 1.05], b: [WF, -1.4], n: [-1, 0], ca: C_TIDE, cb: C_LOW }], null);
  const runCap = Run(cap, [{ a: [WF - 0.05, TOP + 0.02], b: [0.45, TOP + 0.02], n: [0, 1], ca: C_CAP, cb: C_CAP }], null);
  const boxFaces = (h, y0, y1) => [{ a: [h, y0], b: [h, y1], n: [1, 0] }, { a: [h, y1], b: [-h, y1], n: [0, 1] }, { a: [-h, y1], b: [-h, y0], n: [-1, 0] }];
  const runPlinth = Run(plinth, boxFaces(0.17, YP, YP + 0.34), [[0.17, YP], [0.17, YP + 0.34], [-0.17, YP + 0.34], [-0.17, YP]]);
  const runHand = Run(iron, boxFaces(0.045, YH, YH + 0.08), [[0.045, YH], [0.045, YH + 0.08], [-0.045, YH + 0.08], [-0.045, YH]]);
  for (let i = 0; i < S.length; i++) {
    const s = S[i], h = s.L / 2;
    const ax = s.x - s.tx * h, az = s.z - s.tz * h, bx = s.x + s.tx * h, bz = s.z + s.tz * h;
    const off = (x, z, d) => [x + s.nx * d, z + s.nz * d];
    if (s.beach) {
      // bờ BÃI BỒI: dốc cát tự nhiên (không kè) từ mép đất xuống dưới mặt nước 4,5 m ra lòng — che vách đứng của lưới nền nắn
      const [o1x, o1z] = off(ax, az, -4.5), [o2x, o2z] = off(bx, bz, -4.5), yT = LAND_H + 0.01;
      const up = (s.tx * s.nz - s.tz * s.nx) < 0, N = [-s.nx * 0.5, 0.86, -s.nz * 0.5];
      const V = [[o1x, -0.7, o1z], [o2x, -0.7, o2z], [bx, yT, bz], [ax, yT, az]], Cc = [C_WET, C_WET, C_SAND, C_SAND];
      if (up) quad(sand, V[0], V[1], V[2], V[3], N, Cc); else quad(sand, V[3], V[2], V[1], V[0], N, [Cc[3], Cc[2], Cc[1], Cc[0]]);
      stats.beachM += s.L;
    } else {
      // tường kè (mặt hướng ra nước, đỉnh sáng → vệt rêu/ố sát nước) + gờ đỉnh kè từ mặt tường tới +0,45 m trong đất
      runWall.add(ax, az, bx, bz, s.nx, s.nz, null);
      runCap.add(ax, az, bx, bz, s.nx, s.nz, null);
    }
    // phân loại (có trễ) đã tính ở trên: 'strip' — lan can cũ ở MÉP VỈA HÈ, giữa lan can và kè là dải bờ tự phát (lán tôn, bạt)
    // dưới hàng cây cổ thụ — cây đường phố GIỮ
    const gapW = s.gapW, north = s.north, mode = s.mode;
    // thuyền gỗ neo dọc bờ sông Tam Bạc đoạn bắc (ảnh vệ tinh tile 7: thuyền đậu dày 2 bờ; pano_519 h180)
    if (mode !== 'prom' && north && hash(s.x, s.z, 61) < 0.2) boat(s);
    if (mode === 'strip') {
      stats.stripM += s.L;
      // lề bãi đỗ trước lan can (STRIP_VERGE, chỉ 336): lán/cây chỉ trong phần dải CÒN LẠI sau lan can đã dời
      const gapR = gapW - stripRail(s);
      const sh = hash(s.x, s.z, 71) < (s.beach ? 0.22 : 0.14) && gapR > 4 ? shack(s, gapR) : null;
      // cây lớn trong dải giữa kè và lan can (ảnh 336/337/520/331 h180-h270: tán rợp ngay sau lan can che kín mặt sông):
      // hàng 1 trong 6 m sát lan can; dải rộng ≥ 8 m thêm hàng thưa phía kè (bãi bồi: lùm rải riêng bên dưới)
      if (gapR > 3.6) {
        const lo = sh ? sh.d + 1.2 : 1.6, hi = gapR - 2.0;
        if (hi > lo && hash(s.x, s.z, 111) < 0.2) { const d = hi - Math.min(6, hi - lo) * hash(s.x, s.z, 114); bankTree(s.x + s.nx * d, s.z + s.nz * d, hash(s.x, s.z, 115)); }
        if (!s.beach && hi - lo >= 8 && hash(s.x, s.z, 112) < 0.1) { const d = lo + (hi - 6 - lo) * hash(s.x, s.z, 113); bankTree(s.x + s.nx * d, s.z + s.nz * d, hash(s.x, s.z, 116)); }
      }
      continue;
    }
    if (mode === 'wild') { stats.wildM += s.L; continue; }
    stats.promM += s.L;
    {
      const r = segs[s.road.si], t = (s.road.px - r.ax) * s.road.ux + (s.road.pz - r.az) * s.road.uz, k = keepSegs.get(s.road.si);
      if (k) { if (t < k[0]) k[0] = t; if (t > k[1]) k[1] = t; } else keepSegs.set(s.road.si, [t, t]);
    }
    // mặt lát dải dạo: ca-rô LIỀN từ gờ kè (+0,45) tới sát BÓ VỈA (mép nhựa − 0,24 viên bó vỉa shader) — phủ luôn vỉa hè phố
    // phía sông (ảnh pano_203/201: cả dải giữa bó vỉa và lan can là ca-rô đỏ-xám). Gom mẫu → dải liền (sau vòng lặp, paving.js)
    const outer = s.road.d - deps.hw(s.road) - 0.24;
    if (outer > 0.8) paveSegs.push({ ax, az, bx, bz, rd: Math.min(outer, 16) });
    // gờ lan can (bê tông thấp) + tấm hoa văn + tay vịn + trụ
    {
      const rl = 0.0, y0 = TOP + 0.02;
      const [r1x, r1z] = off(ax, az, rl), [r2x, r2z] = off(bx, bz, rl);
      const ang = Math.atan2(s.tx, s.tz);
      // gờ: phố s/p (pano_221 Phố Tam Bạc bắc) sơn sọc đỏ-trắng ~1 m; phố t/r (pano_203) xám
      const striped = s.road.c !== 'r' && s.road.c !== 't';
      runPlinth.add(ax, az, s.x, s.z, s.nx, s.nz, C_PL);
      runPlinth.add(s.x, s.z, bx, bz, s.nx, s.nz, striped ? C_PLR : C_PL);
      // tấm hoa văn (2 mặt cùng 1 quad: material DoubleSide)
      const yb = y0 + 0.36, yt = y0 + 1.12;
      quad(panel, [r1x, yb, r1z], [r2x, yb, r2z], [r2x, yt, r2z], [r1x, yt, r1z], [s.nx, 0, s.nz], [1, 1, 1], [[0, 0], [s.L / 2, 0], [s.L / 2, 1], [0, 1]]);
      runHand.add(r1x, r1z, r2x, r2z, s.nx, s.nz, C_IRON);
      if ((i % 2) === 0) box(iron, r1x, y0 + 0.75, r1z, 0.1, 0.8, 0.1, ang, C_IRON);
      if ((i % 2) === 0 && deps.addCollider) { const [qx, qz] = off(s.x, s.z, -0.9); deps.addCollider(qx, qz, 1.0); stats.colliders++; }
    }
    // đèn gang 2 bóng mỗi ~16 m, 0,8 m trong lan can
    lampAcc += s.L;
    if (lampAcc >= 16) {
      lampAcc = 0;
      const [lx, lz] = off(s.x, s.z, 0.85);
      const y0 = TOP;
      cyl(lamp, lx, lz, y0, y0 + 0.5, 0.2, 0.16, 8, C_LAMP);
      cyl(lamp, lx, lz, y0 + 0.5, y0 + 3.9, 0.075, 0.06, 6, C_LAMP);
      const ang = Math.atan2(s.tx, s.tz);
      box(lamp, lx, y0 + 3.75, lz, 0.06, 0.06, 1.3, ang, C_LAMP);
      for (const sg of [-0.62, 0.62]) {
        const gx = lx + s.tx * sg, gz = lz + s.tz * sg;
        cyl(lamp, gx, gz, y0 + 3.62, y0 + 3.78, 0.05, 0.05, 6, C_LAMP);
        lampGlobes.push([gx, y0 + 3.94, gz]);
      }
      stats.lamps++;
    }
    // cây non chống cọc mỗi ~9 m (1,7 m trong lan can), so le không đè đèn
    saplAcc += s.L;
    if (saplAcc >= 9) {
      saplAcc = 0;
      const [px, pz] = off(s.x, s.z, 1.7);
      if (lampAcc > 2 && lampAcc < 14 && !(deps.panoCams || []).some((p) => (p[0] - px) ** 2 + (p[1] - pz) ** 2 < 16)) { saplings.push([px, pz]); stats.saplings++; }
    }
    // khóm hoa giấy (bougainvillea) ôm lan can ~mỗi 24-40 m: gò lá xanh + chùm hoa tím hồng, cao giữa thấp 2 đầu,
    // rủ ra phía nước (ảnh pano_203 h0/h270)
    bloomAcc += s.L;
    if (bloomAcc >= 30 && hash(s.x, s.z, 3) < 0.45) {
      bloomAcc = 0;
      // khối LIỀN từ gờ lên (không "nấm hồng" lơ lửng): mật độ dày ở dưới, đỉnh vòm giữa; tán rủ ra phía nước (v < 0)
      const n = 26 + Math.floor(hash(s.x, s.z, 5) * 10), span = 1.3 + hash(s.x, s.z, 6) * 1.1;
      for (let k = 0; k < n; k++) {
        const uu = hash(s.x, s.z, 10 + k) * 2 - 1, u = uu * span;
        const v = -0.6 + hash(s.x, s.z, 20 + k) * 0.95;
        const hmax = 0.9 + 0.7 * (1 - uu * uu), q = hash(s.x, s.z, 30 + k);
        const bx2 = s.x + s.tx * u + s.nx * v, bz2 = s.z + s.tz * u + s.nz * v, by = TOP + 0.15 + q * q * hmax;
        const r = 0.24 + hash(s.x, s.z, 40 + k) * 0.22;
        const hc = hash(s.x, s.z, 50 + k);
        const col = hc < 0.5 ? rgb(hc < 0.25 ? 0x3a6229 : 0x4b7a35) : rgb(hc < 0.78 ? 0xb52f72 : 0xcf4a8a);
        blob(bloom, bx2, by, bz2, r, col);
      }
      box(bloom, s.x + s.nx * 0.45, TOP + 0.5, s.z + s.nz * 0.45, 0.1, 1.0, 0.1, 0, rgb(0x5a4632));
      stats.bloom++;
    }
  }
  runWall.flush(); runCap.flush(); runPlinth.flush(); runHand.flush();
  const paveGeo = paveRibbons();
  // lùm cây trên BÃI BỒI (ảnh vệ tinh tile 7: lùm cây lớn dày giữa bãi, thưa sát mép nước): lưới 7 m xê dịch, mật độ theo
  // ô 22 m (lùm), cách mép nước ≥ 3,5 m
  for (const B of BEACHES) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of B) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let gx = x0; gx <= x1; gx += 7) for (let gz = z0; gz <= z1; gz += 7) {
      const px = gx + (hash(gx, gz, 121) - 0.5) * 5, pz = gz + (hash(gx, gz, 122) - 0.5) * 5;
      if (!inPoly(px, pz, B) || waterSD(px, pz) < 3.5) continue;
      const c = hash(Math.floor(px / 22), Math.floor(pz / 22), 131);
      if (hash(px, pz, 132) < 0.1 + 0.55 * c * c) bankTree(px, pz, hash(px, pz, 133));
    }
  }
  stats.bankTrees = bankTrees.length;
  // lan can dải bờ tự phát: song sắt sẫm thấp trên gờ, chạy THEO PHỐ ở mép vỉa hè (+0,5 m) — trong STRIP_VERGE lùi thêm
  // bề rộng lề (2 đầu mẩu tính riêng → lan can liền, vát chéo ở quãng chuyển) + mặt bê tông lề từ mép vỉa tới chân lan can.
  // Trả bề rộng lề ở tâm mẩu (0 ngoài STRIP_VERGE).
  function stripRail(s) {
    const r = s.road, dl = Math.hypot(s.x - r.px, s.z - r.pz) || 1, wx = (s.x - r.px) / dl, wz = (s.z - r.pz) / dl;
    const base = deps.hw(r) + deps.sw(r), narrow = deps.sw(r) < 2, h = s.L / 2 + 0.02;
    const pax = r.px - r.ux * h, paz = r.pz - r.uz * h, pbx = r.px + r.ux * h, pbz = r.pz + r.uz * h;
    const va = narrow ? vergeOf(pax, paz) : 0, vb = narrow ? vergeOf(pbx, pbz) : 0;
    const oa = base + 0.5 + va, ob = base + 0.5 + vb;
    const Ax = pax + wx * oa, Az = paz + wz * oa, Bx = pbx + wx * ob, Bz = pbz + wz * ob;
    const cx = (Ax + Bx) / 2, cz = (Az + Bz) / 2, len = Math.hypot(Bx - Ax, Bz - Az), ang = Math.atan2(Bx - Ax, Bz - Az);
    const y0 = TOP - 0.2;
    box(plinth, cx, y0 + 0.2, cz, 0.3, 0.4, len + 0.01, ang, rgb(0xb9b3a5));
    const yb = y0 + 0.4, yt = y0 + 1.1;
    quad(ringPanel, [Ax, yb, Az], [Bx, yb, Bz], [Bx, yt, Bz], [Ax, yt, Az], [wx, 0, wz], [1, 1, 1], [[0, 0], [len / 2, 0], [len / 2, 1], [0, 1]]);
    box(iron, cx, yt + 0.03, cz, 0.07, 0.06, len + 0.01, ang, rgb(0x2a2f2b));
    if (va > 0 || vb > 0) {
      // mặt lề: bê tông cũ xám ở cao độ đất (+3 cm; bậc xuống từ vỉa 0,25 như ảnh 336 h270) — đồ props đứng mặt đất (+1,2 cm)
      const yv = LAND_H + 0.03, P1 = [pax + wx * base, yv, paz + wz * base], P2 = [pbx + wx * base, yv, pbz + wz * base];
      const P3 = [pbx + wx * (ob - 0.35), yv, pbz + wz * (ob - 0.35)], P4 = [pax + wx * (oa - 0.35), yv, paz + wz * (oa - 0.35)];
      const cA = hash(pax, paz, 141) < 0.5 ? C_VG1 : C_VG2, cB = hash(pbx, pbz, 141) < 0.5 ? C_VG1 : C_VG2;
      const up = (P2[2] - P1[2]) * (P3[0] - P1[0]) - (P2[0] - P1[0]) * (P3[2] - P1[2]) > 0;
      if (up) quad(vergeB, P1, P2, P3, P4, [0, 1, 0], [cA, cB, cB, cA]); else quad(vergeB, P4, P3, P2, P1, [0, 1, 0], [cA, cB, cB, cA]);
      const q = [[P1[0], P1[2]], [P2[0], P2[2]], [P3[0], P3[2]], [P4[0], P4[2]]], v = (va + vb) / 2;
      vergeQ.push({ q, v, x0: Math.min(P1[0], P2[0], P3[0], P4[0]), x1: Math.max(P1[0], P2[0], P3[0], P4[0]), z0: Math.min(P1[2], P2[2], P3[2], P4[2]), z1: Math.max(P1[2], P2[2], P3[2], P4[2]) });
      stats.vergeM = (stats.vergeM || 0) + s.L;
    }
    const k = stats.stripN++;
    // trụ bê tông mỗi ~6 m; chậu cây cảnh dọc chân lan can phía vỉa hè (ảnh 519 h180: chậu xi măng + cây bụi)
    if (k % 3 === 0) box(plinth, cx, y0 + 0.62, cz, 0.3, 1.24, 0.3, ang, rgb(0xa9a497));
    if (hash(s.x, s.z, 81) < 0.3) {
      const px = cx - wx * 0.45, pz = cz - wz * 0.45;
      cyl(plinth, px, pz, y0 + 0.2, y0 + 0.62, 0.22, 0.28, 8, rgb(0x8b877c));
      for (let q = 0; q < 5; q++) blob(bloom, px + (hash(s.x, s.z, 82 + q) - 0.5) * 0.5, y0 + 0.78 + hash(s.x, s.z, 87 + q) * 0.45, pz + (hash(s.x, s.z, 92 + q) - 0.5) * 0.5,
        0.2 + hash(s.x, s.z, 97 + q) * 0.15, rgb(hash(s.x, s.z, 102 + q) < 0.5 ? 0x3d6a2c : 0x507f36));
    }
    if (deps.addCollider && (k % 2) === 0) deps.addCollider(cx + wx * 0.8, cz + wz * 0.8, 0.9);
    return (va + vb) / 2;
  }
  // lán tôn/bạt tự phát giữa lan can và kè (ảnh pano_519 h180: mái tôn xanh, bạt cam/xanh, thấp ~2,4 m)
  function shack(s, gapW) {
    // thấp (1,9-2,4 m), mái tôn/bạt MÀU (xanh dương, cam, gỉ) nhô 0,6 m về phía phố + diềm bạt rủ — nhìn từ phố thấy MÁI và
    // BẠT sặc sỡ (ảnh 519 h180), không phải bức tường xám
    // bờ bãi bồi (bờ cách phố tới 65 m): lán dựng SÁT SAU LAN CAN theo hướng phố (ảnh 331/332 h270: dãy nhà tôn thấp dưới
    // tán cây ngay sau hàng rào), không ở mép nước xa
    const dep = Math.min(gapW - 1.2, 3.6), wid = 2.6 + hash(s.x, s.z, 72) * 2.2, h = 1.9 + hash(s.x, s.z, 73) * 0.5;
    let cx = s.x + s.nx * (0.3 + dep / 2), cz = s.z + s.nz * (0.3 + dep / 2), ang = Math.atan2(s.tx, s.tz), nx = s.nx, nz = s.nz;
    if (s.beach) {
      const r = s.road, dl = Math.hypot(s.x - r.px, s.z - r.pz) || 1, wx = (s.x - r.px) / dl, wz = (s.z - r.pz) / dl;
      const o = deps.hw(r) + deps.sw(r) + 0.5 + 1.1 + dep / 2;
      cx = r.px + wx * o; cz = r.pz + wz * o; ang = Math.atan2(r.ux, r.uz); nx = -wx; nz = -wz;
    }
    const gy = TOP - 0.25;
    // vách: tôn kẽm bạc / tôn gỉ / bạt xanh / ván cũ (r5, phản biện r2: vách xám nhạt đọc thành "hộp bê tông" ở 519/336)
    const wallC = [rgb(0x8e979b), rgb(0x8a5c40), rgb(0x3f6fa6), rgb(0x9a8a6c)][Math.floor(hash(s.x, s.z, 74) * 4)];
    box(shackB, cx, gy + h / 2, cz, dep, h, wid, ang, wallC);
    const roofC = [rgb(0x3b78c4), rgb(0xd9772b), rgb(0x9c5a3c), rgb(0x2f8fd0)][Math.floor(hash(s.x, s.z, 75) * 4)];
    const rx = cx + nx * 0.3, rz = cz + nz * 0.3;
    box(shackB, rx, gy + h + 0.08, rz, dep + 1.2, 0.12, wid + 0.5, ang, roofC);
    // diềm bạt rủ phía phố
    const fx = cx + nx * (dep / 2 + 0.85), fz = cz + nz * (dep / 2 + 0.85);
    box(shackB, fx, gy + h - 0.3, fz, 0.05, 0.65, wid + 0.4, ang, hash(s.x, s.z, 77) < 0.5 ? rgb(0x2f7fc1) : rgb(0xe08a3a));
    stats.shacks++;
    shacks.push([cx, cz, Math.max(dep, wid) / 2 + 1.0]);
    return { d: 0.3 + dep + 0.6 };
  }
  // cây lớn bờ sông (world.js trồng plant('shade')): cách lán, camera pano, cây khác ≥ 4,5 m
  function bankTree(x, z, q) {
    for (const [hx, hz, hr] of shacks) if ((x - hx) ** 2 + (z - hz) ** 2 < hr * hr) return;
    if ((deps.panoCams || []).some((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 < 25)) return;
    const k = Math.floor(x / 5) * 100003 + Math.floor(z / 5);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = treeGrid.get(k + i * 100003 + j); if (a) for (const [tx, tz] of a) if ((tx - x) ** 2 + (tz - z) ** 2 < 20) return; }
    let a = treeGrid.get(k); if (!a) treeGrid.set(k, a = []); a.push([x, z]);
    bankTrees.push([x, z, 8.5 + q * 4.5, 3.2 + q * 2.2]);
  }
  // thuyền gỗ neo sát kè (thân thon 2 đầu + mui bạt)
  function boat(s) {
    const L = 6.5 + hash(s.x, s.z, 62) * 3, Wd = 1.7 + hash(s.x, s.z, 63) * 0.5, off = 1.8 + Wd / 2 + hash(s.x, s.z, 64) * 1.2;
    const cx = s.x - s.nx * off, cz = s.z - s.nz * off, ang = Math.atan2(s.tx, s.tz) + (hash(s.x, s.z, 65) - 0.5) * 0.12;
    const hull = rgb(hash(s.x, s.z, 66) < 0.5 ? 0x4a3a2c : 0x3d5560);
    const wy = deps.waterY ? deps.waterY(cx, cz) : 0;   // mặt nước Tam Bạc nâng (terrain.js waterLevelAt)
    box(boatB, cx, wy + 0.25, cz, Wd, 0.75, L * 0.7, ang, hull);
    for (const sg of [-1, 1]) box(boatB, cx + s.tx * sg * L * 0.4, wy + 0.35, cz + s.tz * sg * L * 0.4, Wd * 0.55, 0.6, L * 0.18, ang, hull);
    if (hash(s.x, s.z, 67) < 0.7) box(boatB, cx, wy + 1.05, cz, Wd * 0.9, 0.85, L * 0.32, ang, rgb(hash(s.x, s.z, 68) < 0.5 ? 0x2f6aa8 : 0x6b6a5c));
    stats.boats++;
  }
  function blob(B, x, y, z, r, col) {   // khối lá/hoa: bát diện dẹt 8 mặt (pháp tuyến mặt không đổi theo r — BLOB_N tính sẵn)
    const P = [[x + r, y, z], [x, y, z + r], [x - r, y, z], [x, y, z - r]], T = [x, y + r * 0.7, z], D = [x, y - r * 0.6, z];
    for (let k = 0; k < 4; k++) {
      const a = P[k], b = P[(k + 1) % 4];
      triP(B, b, a, T, col, BLOB_N[k * 2]); triP(B, a, b, D, col, BLOB_N[k * 2 + 1]);   // ngược chiều kim đồng hồ nhìn từ NGOÀI
    }
  }
  function triP(B, a, b, c, col, n) {
    const o = B.p.length / 3;
    B.p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    B.n.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    B.c.push(col[0], col[1], col[2], col[0], col[1], col[2], col[0], col[1], col[2]);
    B.u.push(0, 0, 0, 0, 0, 0);
    B.idx.push(o, o + 1, o + 2);
  }
  // DẢI DẠO = DẢI LÁT LIỀN (sửa 21/10/2026): bản cũ 1 quad MỖI MẪU 2 m vuông góc cạnh ⇒ nêm hở ở 13 đỉnh rẽ 4-28° cạnh hồ
  // ((−1150,36) 28°, (−406,−74) 12°…), mép ngoài răng cưa, texture riêng sẫm ô vuông. Nay gom mẫu liên tiếp (nối đầu-cuối, cùng
  // polygon) thành đa tuyến → paving.js: khung vát / QUẠT bo tròn ở khúc lồi, mép ngoài đo tới mép NHỰA thật (roadSurfaceAt) − 0,24,
  // làm mượt; cao TOP + 0,02 (= gờ kè, 2 cm trên vỉa hè roadnet); mặt đứng mép ngoài. Vật liệu: deps.paveMat (material vỉa hè
  // roadnet, lớp 3 CARO — cùng màu kè hồ + hè phố).
  function paveRibbons() {
    if (!paveSegs.length) return null;
    // nhóm mẫu nối đầu-cuối → đa tuyến { pts, rds (bề rộng tới bó vỉa theo điểm) }
    const groups = []; let g = null;
    for (const p of paveSegs) {
      if (!g || Math.abs(g.last.bx - p.ax) + Math.abs(g.last.bz - p.az) > 0.05) {
        groups.push(g = { pts: [[p.ax, p.az]], rds: [p.rd] });
      } else g.rds[g.rds.length - 1] = Math.min(g.rds[g.rds.length - 1], p.rd);
      g.pts.push([p.bx, p.bz]); g.rds.push(p.rd); g.last = p;
    }
    // nối nhóm CHUNG ĐẦU MÚT (điểm bắt đầu vòng polygon nằm giữa dải dạo; mũi đất giữa 2 polygon sông — hợp lưu): 2 dải gặp
    // nhau ở 1 đỉnh lồi từng CHỒNG nhau (−1229,31 / −1196,154: 6-7 m²) → nối thành 1 đa tuyến, góc lồi thành quạt bo tròn
    const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 0.05;
    const rev = (G) => { G.pts.reverse(); G.rds.reverse(); };
    for (let merged = true; merged;) {
      merged = false;
      for (let i = 0; i < groups.length && !merged; i++) for (let j = 0; j < groups.length && !merged; j++) {
        if (i === j) continue;
        const A = groups[i], B = groups[j];
        let ok = false;
        if (same(A.pts[A.pts.length - 1], B.pts[0])) ok = true;
        else if (same(A.pts[0], B.pts[0])) { rev(A); ok = true; }
        else if (same(A.pts[A.pts.length - 1], B.pts[B.pts.length - 1])) { rev(B); ok = true; }
        if (!ok) continue;
        const k = A.pts.length - 1;
        A.rds[k] = Math.min(A.rds[k], B.rds[0]);
        for (let q = 1; q < B.pts.length; q++) { A.pts.push(B.pts[q]); A.rds.push(B.rds[q]); }
        groups.splice(j, 1); merged = true;
      }
    }
    const parts = [];
    for (const G of groups) {
      const pts = G.pts, rds = G.rds;
      if (pts.length < 2) continue;
      // phía đất: điểm giữa đoạn đầu + pháp tuyến trái 2 m — trên đất (waterSD > 0) → side +1
      const dx = pts[1][0] - pts[0][0], dz = pts[1][1] - pts[0][1], L = Math.hypot(dx, dz) || 1;
      const side = waterSD((pts[0][0] + pts[1][0]) / 2 - dz / L * 2, (pts[0][1] + pts[1][1]) / 2 + dx / L * 2) > waterSD((pts[0][0] + pts[1][0]) / 2 + dz / L * 2, (pts[0][1] + pts[1][1]) / 2 - dx / L * 2) ? 1 : -1;
      const F = ribbonFrames(pts, { closed: false, side, step: 2.2 });
      const cum = [0]; for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]));
      const rdAt = (u) => { let k = 0; while (k < cum.length - 2 && cum[k + 1] < u) k++; const t = Math.max(0, Math.min(1, (u - cum[k]) / Math.max(1e-6, cum[k + 1] - cum[k]))); return rds[k] + (rds[k + 1] - rds[k]) * t; };
      const raw = F.map((f) => {
        const rd = rdAt(f.s);
        if (!deps.roadSurfaceAt) return rd;
        const r = marchToKerb(f, { surfaceAt: deps.roadSurfaceAt, stop: (x, z) => waterSD(x, z) < 0.2, cap: Math.min(16, rd + 1.5) });
        return r.hit ? Math.min(r.d, 16) : rd;
      });
      const dOut = smoothOuter(F, raw, { slope: 0.25 }).map((v) => Math.max(v, 0.8));
      parts.push(ribbonGeometry(F, 0.45, dOut, { y: TOP + 0.02, yBot: LAND_H - 0.05, faceIn: false, faceOut: true }));
    }
    if (!parts.length) return null;
    const cat = (k) => { const n = parts.reduce((a, p) => a + p[k].length, 0), o = new Float32Array(n); let q = 0; for (const p of parts) { o.set(p[k], q); q += p[k].length; } return o; };
    const index = new Uint32Array(parts.reduce((a, p) => a + p.index.length, 0));
    let q = 0, base = 0; for (const p of parts) { for (let i = 0; i < p.index.length; i++) index[q++] = p.index[i] + base; base += p.position.length / 3; }
    stats.paveTris = index.length / 3; stats.paveRuns = parts.length; stats.paveLoops = parts.reduce((a, p) => a + p.loopsO, 0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(cat('position'), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(cat('normal'), 3));
    const uv = cat('uv');
    if (deps.paveMat) {
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.setAttribute('aSurf', new THREE.BufferAttribute(cat('aSurf'), 4));
      geo.setAttribute('aZeb', new THREE.BufferAttribute(cat('aZeb'), 2));
    } else { for (let i = 0; i < uv.length; i++) uv[i] /= 1.6; geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    geo.setIndex(new THREE.BufferAttribute(index, 1));
    geo.computeBoundingSphere();
    if (deps.debug) deps.debug.pave = parts;
    return geo;
  }
  // ---- ráp mesh ----
  const add = (B, mat, name, cast = true) => {
    const g = toGeo(B, !!mat.map); if (!g) return null;
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = cast; m.receiveShadow = true;
    scene.add(m); return m;
  };
  const vc = () => new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true });
  add(wall, vc(), 'riverbank_wall');
  add(cap, vc(), 'riverbank_cap');
  add(plinth, vc(), 'riverbank_plinth');
  add(iron, vc(), 'riverbank_iron');
  add(lamp, vc(), 'riverbank_lamps');
  add(bloom, vc(), 'riverbank_bloom');
  add(shackB, vc(), 'riverbank_shacks');
  add(sand, vc(), 'riverbank_beach', false);
  add(vergeB, vc(), 'riverbank_verge', false);
  const bm = add(boatB, vc(), 'riverbank_boats'); if (bm) bm.castShadow = true;
  if (paveGeo) {
    const pm = new THREE.Mesh(paveGeo, deps.paveMat || new THREE.MeshLambertMaterial({ map: caroTexture() }));
    pm.name = 'riverbank_promenade'; pm.castShadow = false; pm.receiveShadow = true; scene.add(pm);
  }
  // tấm hoa văn: alphaTest, 2 mặt; KHÔNG transparent (gộp được) — bóng: customDepth không cần (tắt cast)
  const pm = add(panel, new THREE.MeshLambertMaterial({ map: railTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), 'riverbank_railpanel', false);
  if (pm) pm.userData.noMerge = true;
  const rp = add(ringPanel, new THREE.MeshLambertMaterial({ map: ringTexture(), alphaTest: 0.5, side: THREE.DoubleSide }), 'riverbank_ringpanel', false);
  if (rp) rp.userData.noMerge = true;
  // bóng đèn (material phát sáng dùng chung của thành phố → sáng về đêm theo daynight)
  if (lampGlobes.length && deps.lampGlow) {
    const gs = lampGlobes.map(([x, y, z]) => { const g = new THREE.SphereGeometry(0.17, 8, 4); g.translate(x, y, z); return g; });
    const m = new THREE.Mesh(mergeGeometries(gs), deps.lampGlow); gs.forEach((g) => g.dispose());
    m.name = 'riverbank_globes'; scene.add(m);
  }
  // vùng KHÔNG trồng cây đường phố (phố ven sông có dải dạo: cả 2 phía)
  // quãng có dải dạo của đoạn si chứa hình chiếu (x,z)? (tham số t 0..1 của đoạn; null = không)
  const inKeep = (si, x, z) => {
    const k = keepSegs.get(si); if (!k) return null;
    const r = segs[si], dx = r.bx - r.ax, dz = r.bz - r.az, l2 = dx * dx + dz * dz; if (!l2) return null;
    const l = Math.sqrt(l2), tm = ((x - r.ax) * dx + (z - r.az) * dz) / l;
    if (tm < k[0] - 6 || tm > k[1] + 6) return null;
    const t = tm / l; if (t < -0.05 || t > 1.05) return null;
    return Math.max(0, Math.min(1, t));
  };
  const keep = keepSegs.size ? (x, z) => {
    const a = G.get(gk(Math.floor(x / GC), Math.floor(z / GC))); if (!a) return false;
    for (const si of a) {
      const t = inKeep(si, x, z); if (t === null) continue;
      const r = segs[si], dx = r.bx - r.ax, dz = r.bz - r.az;
      if (Math.hypot(x - r.ax - dx * t, z - r.az - dz * t) < deps.hw(r) + deps.sw(r) + 1.5) return true;
    }
    return false;
  } : () => false;
  // promSide(x,z): điểm thuộc hành lang phố có dải dạo VÀ ở PHÍA SÔNG của tim phố (gần nước hơn tim) — đồ vỉa hè props.js
  // (quán cóc, xe máy đỗ, cột) không đặt lên dải dạo ca-rô (ảnh pano_203: dải dạo trống, chỉ cây non + đèn)
  const promSide = keepSegs.size ? (x, z) => {
    const a = G.get(gk(Math.floor(x / GC), Math.floor(z / GC))); if (!a) return false;
    for (const si of a) {
      const t = inKeep(si, x, z); if (t === null) continue;
      const r = segs[si], dx = r.bx - r.ax, dz = r.bz - r.az;
      const px = r.ax + dx * t, pz = r.az + dz * t;
      if (Math.hypot(x - px, z - pz) > deps.hw(r) + deps.sw(r) + 1.5) continue;
      if (waterSD(x, z) < waterSD(px, pz) - 0.5) return true;
    }
    return false;
  } : () => false;
  S.length = 0;   // mẫu bờ không còn dùng (closure keep/promSide giữ ngữ cảnh hàm)
  stats.promM = Math.round(stats.promM); stats.wildM = Math.round(stats.wildM); stats.stripM = Math.round(stats.stripM);
  stats.ms = Math.round(performance.now() - t0);
  // vergeAt(x,z): bề rộng lề bãi đỗ (STRIP_VERGE) nếu điểm nằm trên mặt lề đã dựng, không thì 0 (props.js: bên phố có lề → vỉa
  // rộng thêm, xe máy đỗ trên lề)
  let vx0 = Infinity, vx1 = -Infinity, vz0 = Infinity, vz1 = -Infinity;
  for (const g of vergeQ) { vx0 = Math.min(vx0, g.x0); vx1 = Math.max(vx1, g.x1); vz0 = Math.min(vz0, g.z0); vz1 = Math.max(vz1, g.z1); }
  const vergeAt = (x, z) => {
    if (x < vx0 || x > vx1 || z < vz0 || z > vz1) return 0;
    for (const g of vergeQ) if (x >= g.x0 && x <= g.x1 && z >= g.z0 && z <= g.z1 && inPoly(x, z, g.q)) return g.v;
    return 0;
  };
  if (stats.vergeM) stats.vergeM = Math.round(stats.vergeM);
  return { stats, saplings, bankTrees, keep, promSide, vergeAt };   // (không trả mesh — xem bridges.js)
}
