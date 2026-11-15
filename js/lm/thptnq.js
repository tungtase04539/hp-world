// js/lm/thptnq.js — TRƯỜNG THPT NGÔ QUYỀN (trường Bonnal, 1919–20s; phố Mê Linh × Nguyễn Đức Cảnh) — TỰ DỰNG (LMPROC 22/10/2026).
// Thay GLB Meshy cổng chính (gỡ bản quyền) + khuôn viên lmBlock cũ (world.js) bằng hình học thủ tục theo ẢNH THẬT (chỉ đối chiếu nội bộ):
//  • pano_261 h270 (chính diện cổng, ~8 m): cổng 3 gian ~19 m — gian giữa 2 trụ kem + bảng tên + mái ngói hông đỏ trên con sơn
//    gỗ tối, nóc ~7,5 m, cánh sắt đen 2 cánh hoa cuộn vàng; 2 gian bên = tường dày mái ngói hông + đầu hồi tam giác trắng nhìn ra
//    phố trên cổng đi bộ vòm, gian nam có bảng tin kính tối, gian bắc có biển nhỏ.
//  • pano_260 h225 / pano_482 h270: tường rào vàng ô lõm khung trắng, đỉnh mỗi ô vồng cung giữa 2 trụ mũ trắng; sau rào: dãy
//    BẮC cổng 3 tầng (tầng 3 cửa vòm thấp kính khung xanh, tầng 2 cửa chữ nhật rộng), dãy NAM cổng 2 tầng hiên vòm + đầu hồi.
//  • pano_037 h180 / h270, pano_427 h135: cổng phụ góc đông-bắc trên Nguyễn Đức Cảnh (mái ngói, bảng "NGÔ QUYỀN", cửa vòm sắt);
//    phía đông cổng phụ = nhà 2 tầng băng kính xanh ngọc sau tường rào; phía tây = DÃY CHÍNH 3 tầng sát vỉa hè (không rào),
//    vữa vàng nhạt, trụ áp + đai trắng, cửa cao chớp lá sách xanh đóng, tầng 3 cửa vòm thấp, mái ngói đỏ dốc thấp.
// Tên trên biển = tên chính thức công trình công cộng (quy tắc §1 bản quyền). A11: ≤25k/9k tam giác
// TIER3/1, 7 mesh thật; chớp canvas, cổng/chi tiết rào cùng atlas biển, phào/viền vát giữ ánh sáng.
// Kiểm: node tools/lm_check.mjs thptnq.
import * as THREE from 'three';
import { facadeWindow as windowUnit, facadeWall, budgetMouldings } from './ga.js';
import { COL, PROFILE, hipRoof, gableRoof, pier, flagpole, HI, material } from './kit.js';
import { TIER } from '../device.js';
import { buildCampus, campusFeature, inwardFacade, inwardSolids, inwardTerraces, retainNorthStreet } from './thptnq_campus.js';
import { paintCampusAtlas, lightCampusAtlas } from './thptnq_campus_materials.js';

let _louvres;
function louvreMaterial() {
  if(!_louvres){
    _louvres=material('louvre').clone();_louvres.side=THREE.FrontSide;_louvres.name='lm_nq_louvres';
    // Street shutters retain their outward appearance. Their inward backs
    // must not float above the replacement courtyard roof through open rooms.
    // FrontSide is serialized by the existing worker/cache material codec.
  }
  return _louvres;
}

// ---- màu (sRGB) hiệu chỉnh theo ảnh pano (trời âm u — sáng hơn ảnh một chút vì ánh sáng game gắt hơn) ----
const C = {
  wall: 0xedd9a1,       // vữa vàng kem nhạt dãy chính (pano_427 #e8dcb5 nắng / 037 #e8c987 bóng)
  wallE: 0xe7cd8e,      // dãy đông (pano_260 #e3c98a)
  gate: 0xe9d8a6,       // trụ/tường cổng kem (pano_261 #e8d8a8)
  fence: 0xe8d29a,      // tường rào
  trim: 0xf4eedf,       // gờ/mũ/khung trắng
  pil: 0xefdfb4,        // trụ áp nhạt hơn tường
  plinth: 0xcdb98a,     // chân tường
  shutter: 0x50a676,    // chớp lá sách xanh lá tươi (pano_427 — louvre map tối đi ~35 %)
  frameG: 0x2c5f47,     // khung cửa kính xanh
  teal: 0x5fa79b,       // kính xanh ngọc nhà góc (pano_037 h180)
  glassG: 0x7f9f8c,     // kính khung xanh dãy đông (pano_260: đố xanh, kính tối)
  iron: 0x1b1b1d, gold: 0xc8a046, wood: 0x3b2a1d,
  roof: 0xa75440, roofDark: 0x8e4636,
  board: 0x2a2d30, recess: 0x8f8064, plaque: 0x8a6a34,
};
const PI = Math.PI;

// ---------------------------------------------------------------------------------------------------------------
// BIỂN TÊN (1 material cho cả cổng chính + cổng phụ = 1 draw call): nền kem, chữ đỏ serif — dòng nhỏ trên + "NGÔ QUYỀN" lớn
const _signMats = new Map();
function signMat(lite) {
  if (_signMats.has(TIER)) return _signMats.get(TIER);
  const W = lite ? 512 : 1024, H = W / 4, cv = document.createElement('canvas'); cv.width = W; cv.height = W * 3;
  // Match the worker's canvas backing in the main-thread fallback as well.
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#efe4c4'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#a8261c'; g.lineWidth = H * 0.035; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1);
  g.fillStyle = '#b0241a'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fam = '"Times New Roman", Georgia, serif';
  const fit = (t, px, maxW, bold) => { let f = px; g.font = `${bold}${f}px ${fam}`; while (g.measureText(t).width > maxW && f > 6) { f--; g.font = `${bold}${f}px ${fam}`; } };
  fit('TRƯỜNG TRUNG HỌC PHỔ THÔNG', Math.round(H * 0.17), W * 0.6, 'bold '); g.fillText('TRƯỜNG TRUNG HỌC PHỔ THÔNG', W / 2, H * 0.22);
  fit('NGÔ QUYỀN', Math.round(H * 0.5), W * 0.86, 'bold '); g.fillText('NGÔ QUYỀN', W / 2, H * 0.62);
  // Cánh cổng: song sắt + cuộn vàng trên card, khung thật vẫn tạo silhouette.
  // Cùng atlas biển tên nên không thêm material/call. Nét sáng lệch 1 px đọc ra
  // gờ kim loại; nền alpha để nhìn xuyên sân, Lambert nhận ánh sáng ngày/đêm.
  g.save(); g.translate(0, H); g.scale(W / 2, W * .75);
  g.clearRect(0, 0, 2, 1); g.lineWidth = .012; g.strokeStyle = '#242c28';
  for (let i = 1; i < 25; i++) {
    const x = i / 25; g.fillStyle = '#303b32'; g.fillRect(x - .006, 0, .012, 1); g.fillStyle = '#73806f'; g.fillRect(x - .006, 0, .003, 1);
  }
  const scroll = (sx, sy, rx, ry, turns, shrink = 0) => {
    g.beginPath();
    for (let i = 0; i <= 70; i++) { const t = i / 70, a = t * Math.PI * turns, r = 1 - shrink * t, x = sx + Math.cos(a) * rx * r, y = sy + Math.sin(a) * ry * r; if (!i) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
  };
  g.strokeStyle = '#6e501e'; g.lineWidth = .015;
  for (const sg of [-1, 1]) { scroll(.5 + sg * .2, .68, .065, .08, 3.2, .6); scroll(.5 + sg * .2, .43, .12, .06, 1); }
  for (let k = 0; k < 2; k++) { g.beginPath(); for (let j = 0; j <= 70; j++) { const a = j / 70 * Math.PI * 2, s = Math.sin(a), d = 1 - .82 * (1 - Math.cos(a)) / 2, sc = k ? .62 : 1;
    const x = .5 + .39 * s * d * sc, y = .94 - .48 * (1 - Math.cos(a)) / 2 * sc;
    if (!j) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
  g.strokeStyle = '#d7b15f'; g.lineWidth = .007;
  for (const sg of [-1, 1]) { scroll(.497 + sg * .2, .677, .065, .08, 3.2, .6); scroll(.497 + sg * .2, .427, .12, .06, 1); }
  for (let i = 0; i < 8; i++) scroll((i + .5) / 8, .2, .04, .035, 2);
  // Ô tường rào: gờ nổi + ô lõm. Thân/mũ vồng và trụ có cạnh thật; nét phào
  // mảnh nằm trên atlas, không lặp hàng chục hộp chìm trong tường.
  g.fillStyle = '#e8d4a0'; g.fillRect(1, 0, 1, 1);
  g.strokeStyle = '#f2ead3'; g.lineWidth = .035;
  g.beginPath(); g.moveTo(1.06, .25); g.quadraticCurveTo(1.5, -.05, 1.94, .25); g.stroke();
  g.strokeStyle = '#a89470'; g.lineWidth = .012;
  g.beginPath(); g.moveTo(1.06, .273); g.quadraticCurveTo(1.5, -.027, 1.94, .273); g.stroke();
  g.strokeStyle = '#f2ead3'; g.lineWidth = .022; g.strokeRect(1.09, .4, .82, .45);
  g.strokeStyle = '#a89470'; g.lineWidth = .009; g.strokeRect(1.102, .415, .8, .437);
  g.restore();
  paintCampusAtlas(g, W);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = lite ? 4 : 8;
  // Closed render and thin arcade cards share this bucket. Back-side shadow
  // casting avoids the oblique self-shadow acne seen on N041's ochre wall.
  const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: .4, side: THREE.DoubleSide, shadowSide: THREE.BackSide }); m.name = 'lm_sign_thptnq';
  lightCampusAtlas(m, W, THREE);
  _signMats.set(TIER, m); return m;
}

// ---------------------------------------------------------------------------------------------------------------
// HÌNH HỌC PHỤ
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const area2 = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; };

// TẤM ĐÙN theo z: đa giác (x,y) [lõm được, không lỗ] dày z0..z1 trong khung hiện tại — mặt trước (+z), sau (−z), cạnh viền
// (má vòm, đỉnh tường…) pháp tuyến ra ngoài đa giác.
function slab(B, pts, z0, z1, { front = true, back = true, sides = true, skipEdge = null } = {}) {
  const ccw = area2(pts) > 0;
  if (front || back) {
    const T = THREE.ShapeUtils.triangulateShape(pts.map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const [a, b, c] of T) {
      const A = pts[a], Bp = pts[b], Cp = pts[c], cr = (Bp[0] - A[0]) * (Cp[1] - A[1]) - (Bp[1] - A[1]) * (Cp[0] - A[0]);
      const [p, q, r] = cr > 0 ? [A, Bp, Cp] : [A, Cp, Bp];
      if (front) B.poly([[p[0], p[1], z1], [q[0], q[1], z1], [r[0], r[1], z1]]);
      if (back) B.poly([[p[0], p[1], z0], [r[0], r[1], z0], [q[0], q[1], z0]]);
    }
  }
  if (sides) for (let i = 0; i < pts.length; i++) {
    if (skipEdge && skipEdge(i)) continue;
    const a = pts[i], b = pts[(i + 1) % pts.length]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 1e-4) continue;
    // CCW (x,y): pháp tuyến ngoài cạnh a→b = (dy, −dx)
    const ex = ccw ? b[1] - a[1] : a[1] - b[1], ey = ccw ? a[0] - b[0] : b[0] - a[0];
    const q = [[a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1]];
    // pháp tuyến của q (a0,b0,b1) = (b−a)×(ẑ) → (dy, −dx)·… kiểm hướng rồi lật
    const ux = b[0] - a[0], uy = b[1] - a[1], nx = uy, ny = -ux;   // (b−a) × (0,0,1)
    if (nx * ex + ny * ey >= 0) B.poly(q); else B.poly([q[1], q[0], q[3], q[2]]);
  }
  return B;
}
// cung (cx, cy, r) từ góc a0 → a1, n đoạn (điểm cuối gồm)
const arc = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
// cung thấp (segmental) qua 2 chân (x0,y)…(x1,y) vồng rise — trả điểm từ x0 → x1
function segArc(x0, x1, y, rise, n) {
  const w = x1 - x0, R = (w * w / 4 + rise * rise) / (2 * rise), cx = (x0 + x1) / 2, cy = y + rise - R, a = Math.asin(Math.min(1, w / 2 / R));
  return arc(cx, cy, R, PI / 2 + a, PI / 2 - a, n);
}

// KHUNG MẶT: đoạn P→Q (local [x,z]) có pháp tuyến ngoài N ⇒ onWall đúng chiều (người đứng phía N thấy P/Q trái-phải đúng)
function face(B, P, Q, N) {
  const nx = -(Q[1] - P[1]), nz = Q[0] - P[0];
  B.push();
  return nx * N[0] + nz * N[1] > 0 ? B.onWall(P, Q) : B.onWall(Q, P);
}

// ---------------------------------------------------------------------------------------------------------------
// MẶT ĐỨNG CỔ ĐIỂN trong khung onWall (x 0..L, y lên, z ra ngoài): tường có lỗ + cửa + trụ áp + ô trang trí.
// sp: { color, trim, bay, margin, top (cao đỉnh tường), floors: [{ y, v0, w, h, arch, kind, depth, cap, unit, glass, transom,
//        panel }], pilasters, pw }
function facade(B, L, sp) {
  const nb = Math.max(1, Math.round((L - 2 * sp.margin) / sp.bay)), bw = (L - 2 * sp.margin) / nb;
  const holes = [], fl = [];
  for (let i = 0; i < nb; i++) {
    const cx = sp.margin + bw * (i + 0.5);
    for (const f of sp.floors) {
      if (f.skip && f.skip(i, nb)) continue;
      const w = Math.min(f.w, bw - 0.7);
      holes.push({ u0: cx - w / 2, u1: cx + w / 2, v0: f.y + f.v0, v1: f.y + f.v0 + f.h, arch: f.arch || false, depth: f.depth ?? 0.32, cap: f.unit === false ? f.cap : false, surface: f.unit !== false && (!f.kind || f.kind === 'shutterClosed') });
      fl.push(f);
    }
  }
  B.mat('stucco').color(sp.color); facadeWall(B, L, -0.3, sp.top, holes, { depth: 0.32 });
  holes.forEach((h, i) => {
    const f = fl[i];
    if (f.rail) { B.mat('stucco').color(sp.trim); B.box((h.u0 + h.u1) / 2, h.v0 + 0.5, -0.12, h.u1 - h.u0, 1.0, 0.18, { skip: ['bottom'] }); }   // lan can đặc hành lang
    if (f.unit === false) {
      // FIXER v1: tường SAU hành lang hiên có cửa đi/cửa sổ chớp (ảnh pano_482 h270/h315 thấy cửa sau vòm; bản đầu hộp tối trống)
      if (f.inner) {
        const iw = Math.min(f.inner.w, h.u1 - h.u0 - 0.6), cxh = (h.u0 + h.u1) / 2;
        B.push().translate(0, 0, -h.depth);
        windowUnit(B, cxh - iw / 2, f.y + f.inner.v0, iw, f.inner.h, { arch: f.inner.arch || false, depth: 0.02, kind: f.inner.kind || 'shutterClosed', frame: HI ? 0.1 : 0, sill: false, frameColor: sp.trim, shutterColor: f.inner.shutter ?? C.shutter, glassColor: COL.glass, seed: i * 5 + 3 });
        B.pop();
      }
      return;
    }
    windowUnit(B, h.u0, h.v0, h.u1 - h.u0, h.v1 - h.v0, {
      surface: h.surface, arch: h.arch, depth: h.depth, kind: f.kind || 'shutterClosed', frame: HI ? (f.frame ?? 0.13) : 0, sill: HI && f.sill !== false,
      frameColor: sp.trim, shutterColor: f.shutter ?? C.shutter, glassColor: f.glass ?? COL.glass, seed: i * 7 + (sp.seed || 0), keystone: HI && !!f.key,
    });
    if (HI && f.transom) { B.mat('flat').color(shade(C.shutter, 0.8)); B.box((h.u0 + h.u1) / 2, h.v0 + (h.v1 - h.v0) * f.transom, -h.depth + 0.12, h.u1 - h.u0, 0.09, 0.06); }
    if (HI && f.panel) {   // ô trang trí nổi dưới cửa (khung trắng + lõi tường)
      const pw2 = (h.u1 - h.u0) + 0.2, y0 = f.y + 0.25, y1 = h.v0 - 0.35;
      if (y1 - y0 > 0.3) { B.mat('stucco').color(sp.trim); B.box((h.u0 + h.u1) / 2, (y0 + y1) / 2, 0.025, pw2, y1 - y0, 0.05, { skip: ['bottom', 'nz'] }); B.color(sp.color); B.box((h.u0 + h.u1) / 2, (y0 + y1) / 2, 0.055, pw2 - 0.2, y1 - y0 - 0.2, 0.02, { skip: ['bottom', 'nz', 'top'] }); }
    }
  });
  if (sp.pilasters !== false) {   // trụ áp giữa các gian + 2 góc
    B.mat('stucco').color(sp.pilColor ?? C.pil);
    const pw = sp.pw ?? 0.55;
    for (let i = 0; i <= nb; i++) {
      const x = i === 0 ? pw / 2 : i === nb ? L - pw / 2 : sp.margin + bw * i;
      B.box(x, (sp.top - 0.3) / 2, 0.06, pw, sp.top + 0.3, 0.12, { skip: ['bottom', 'nz', 'top'] });
    }
  }
  return { nb, bw, holes };
}

// KHỐI NHÀ CỔ ĐIỂN trong khung onWall: mặt trước z = 0 (x 0..L), thân lùi tới z = −D. sp: { front, back, ends, color, H (đỉnh tường),
// bands: [y], roof: {pitch, over, color} | 'flat', parapet }
function block(B, L, D, sp) {
  const H = sp.H, ring = [[0, 0], [L, 0], [L, -D], [0, -D]];
  const lowerWing = sp.inward && sp.inward.top < H-.1;
  const start = lowerWing ? new Map([...B.bufs].map(([key,b])=>[key,b.i.length])) : null;
  // mặt trước
  if (sp.inwardFront) { inwardFacade(B, L, sp.inwardFront); inwardTerraces(sp.context,B,L,sp.inwardFront); }
  else facade(B, L, { color: sp.color, trim: C.trim, top: H, seed: 1, ...sp.front });
  // mặt sau (nhìn từ sân): quay 180° quanh tâm
  B.push(); B.translate(L, 0, -D); B.rotateY(PI);
  if (sp.inward && !lowerWing) { inwardFacade(B, L, sp.inward); inwardTerraces(sp.context,B,L,sp.inward); }
  else if (lowerWing) { /* The old capped back is replaced after the street shell. */ }
  else if (sp.inwardFront) {
    B.mat('stucco').color(sp.color);B.quad([0,-.3,0],[L,-.3,0],[L,H,0],[0,H,0]);
    B.color(C.trim);for(const y of [4.45,H-.25])B.quad([0,y,0.02],[L,y,.02],[L,y+.14,.02],[0,y+.14,.02]);
  }
  else facade(B, L, { color: sp.color, trim: C.trim, top: H, seed: 2, ...(sp.back || sp.front) });
  B.pop();
  // 2 đầu hồi
  for (const [p0, p1] of [[[0, -D], [0, 0]], [[L, 0], [L, -D]]]) {
    B.push(); const Le = B.onWall(p0, p1);
    if(sp.inwardFront){
      B.mat('stucco').color(sp.color);B.quad([0,-.3,0],[Le,-.3,0],[Le,H,0],[0,H,0]);
      B.color(C.trim);for(const y of [4.45,H-.25])B.quad([0,y,.02],[Le,y,.02],[Le,y+.14,.02],[0,y+.14,.02]);
    } else facade(B, Le, { color: sp.color, trim: C.trim, top: H, seed: 3, ...(sp.ends || { floors: [], bay: Le, margin: 0 }) });
    B.pop();
  }
  // gờ: chân tường, đai tầng, phào đỉnh
  const mouldingStart=new Map([...B.bufs].map(([key,b])=>[key,b.i.length]));
  if(!sp.inwardFront){
  B.mat('stucco').color(C.plinth); B.sweep(ring, PROFILE.plinth(0.9), { y: -0.25, closed: true });
  B.color(C.trim);
  for (const y of sp.bands || []) B.sweep(ring, (HI ? PROFILE.band(1.3) : [[0,0],[.13,0],[.13,.12],[0,.12]]), { y, closed: true });
  B.sweep(ring, PROFILE.cornice(sp.cornice ?? 1.5), { y: H - 0.55, closed: true });
  }
  if(sp.inward) {
    const M=B.M;
    for(const [key,b]of B.bufs){const first=mouldingStart.get(key)||0,out=b.i.slice(0,first);let removed=0;
      for(let j=first;j<b.i.length;j+=3){const ids=b.i.slice(j,j+3),p=ids.map(i=>b.p.slice(i*3,i*3+3)),cx=p.reduce((s,v)=>s+(v[0]-M[3])*M[0]+(v[2]-M[11])*M[8],0)/3,cz=p.reduce((s,v)=>s+(v[0]-M[3])*M[2]+(v[2]-M[11])*M[10],0)/3;
        if(cx>.3&&cx<L-.3&&cz< -D+.5)removed++;else out.push(...ids);
      }b.i=out;B.tris-=removed;
    }
  }
  B.nqKeepRoof=true;
  if (sp.roof === 'flat') {
    const ph = sp.parapet ?? 0.9;
    B.color(sp.color); B.sweep(ring, [[0, 0], [0, ph], [-0.25, ph], [-0.25, 0]], { y: H, closed: true });   // tường chắn mái 2 mặt
    B.color(C.trim); B.sweep(ring, PROFILE.coping(1.6), { y: H + (sp.parapet ?? 0.9), closed: true });
    B.mat('flat').color(0x8a857c); B.flatPoly(ring.map(([x, z]) => [x, z]), H + 0.25);
  } else {
    const r = sp.roof || {};
    const roof=()=>hipRoof(B, 0, -D, L, 0, H, { pitch: r.pitch ?? 0.42, over: r.over ?? 0.75, color: r.color ?? C.roof, fascia: 0.2, fasciaColor: C.trim });
    if(sp.inwardFront?.id==='west')campusFeature(B,'clock_roof','clock-roof',roof,{storeys:2,eave:H,ridge:H+(D+2*(r.over??.75))/2*Math.tan(r.pitch??.42),slopes:2,hipEnds:2});
    else roof();
  }
  B.nqKeepRoof=false;
  if (lowerWing) {
    // The street retains its three floors and outward roof slope. Replace the
    // courtyard half above the two-storey eave, including its old roof slope.
    retainNorthStreet(B,start,D,sp.inward.top);
    B.push().translate(L,0,-D).rotateY(PI);
    inwardFacade(B,L,sp.inward);
    inwardTerraces(sp.context,B,L,sp.inward);
    B.pop();
  }
  return ring;
}

// ---------------------------------------------------------------------------------------------------------------
// SẮT: cánh cổng (khung + song + mũi giáo + hoa cuộn vàng) trong khung hiện tại, x 0..w, mặt phẳng z = 0; top(x) = cao đỉnh
function ironLeaf(B, w, top, { pitch = 0.11, scroll = true, y0 = 0.08 } = {}) {
  const t = 0.035;
  B.mat('flat').color(C.iron);
  // khung: 2 đố đứng + đáy + giữa + đỉnh (theo đường cong)
  B.box(0.03, (y0 + top(0)) / 2, 0, 0.06, top(0) - y0, 0.05, { skip: ['bottom'] });
  B.box(w - 0.03, (y0 + top(w)) / 2, 0, 0.06, top(w) - y0, 0.05, { skip: ['bottom'] });
  for (const yy of [y0 + 0.04, y0 + 0.5]) B.box(w / 2, yy, 0, w, 0.07, 0.05);
  const nTop = HI ? 6 : 3;
  for (let i = 0; i < nTop; i++) {
    const xa = w * i / nTop, xb = w * (i + 1) / nTop, ya = top(xa), yb = top(xb), L = Math.hypot(xb - xa, yb - ya);
    B.push().translate((xa + xb) / 2, (ya + yb) / 2 - 0.03, 0).rotateZ(Math.atan2(yb - ya, xb - xa)); B.box(0, 0, 0, L + 0.02, 0.07, 0.05); B.pop();
  }
  const ymid = y0 + (top(w / 2) - y0) * 0.36;
  B.box(w / 2, ymid, 0, w, 0.05, 0.04);
  const keep = B.mk;
  B.use('sign_thptnq', signMat(!HI));
  for (let i = 0; i < nTop; i++) {
    const xa = w * i / nTop, xb = w * (i + 1) / nTop, maxH = Math.max(top(xa), top(xb), top(w / 2));
    const uv = (x, y) => [.001 + x / w * .498, .002 + (y - y0) / (maxH - y0) * .746];
    const ya = top(xa) - .035, yb = top(xb) - .035;
    B.quad([xa, y0, .025], [xb, y0, .025], [xb, yb, .025], [xa, ya, .025], [uv(xa,y0),uv(xb,y0),uv(xb,yb),uv(xa,ya)]);
  }
  B.mat(keep);
  B.color(C.iron);
}
// CON SƠN gỗ dưới mái (trong khung hiện tại): chân áp mặt đứng z = zf ở cao yb, vươn ra +z (sg = ±1) tới zr ở cao yt
function bracket(B, x, zf, zr, yb, yt) {
  const sg = Math.sign(zr - zf) || 1, Lz = Math.abs(zr - zf);
  B.mat('flat').color(C.wood);
  B.box(x, (yb + yt) / 2 - 0.05, zf + sg * 0.06, 0.14, yt - yb - 0.1, 0.12, { skip: [sg > 0 ? 'nz' : 'pz'] });                        // tấm đứng áp tường
  B.box(x, yt - 0.08, zf + sg * Lz / 2, 0.16, 0.16, Lz, { skip: [sg > 0 ? 'nz' : 'pz'] });                                              // xà ngang đỡ mái
  const pts = []; const n = HI ? 5 : 3;
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([x, yb + 0.1 + (yt - yb - 0.25) * Math.sin(t * PI / 2), zf + sg * (0.08 + (Lz - 0.25) * (1 - Math.cos(t * PI / 2)))]); }
  B.tube(pts, 0.065, 3, { cap: false });                                                                              // thanh chống cong
  if (HI) { const s = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI * 1.5, r = 0.14 * (1 - i / 14); s.push([x, yb + 0.25 + r * Math.sin(a), zf + sg * (0.2 + r * Math.cos(a))]); } B.tube(s, 0.03, 3); }   // cuộn
}

// ---------------------------------------------------------------------------------------------------------------
// TƯỜNG RÀO ô vồng (pano_260/482/037): trong khung onWall (x 0..L dọc tường, z ra phố, tâm tường z = 0). Trả số ô.
function fenceWall(B, L, { h = 2.4, rise = 0.42, bay = 3.9, th = 0.32, pw = 0.5 } = {}) {
  const nb = Math.max(1, Math.round(L / bay)), bw = L / nb, n = HI ? 6 : 3;
  for (let i = 0; i < nb; i++) {
    const x0 = i * bw + pw / 2, x1 = (i + 1) * bw - pw / 2;
    const top = segArc(x0, x1, h, rise, n);
    const pts = [[x0, -0.3], [x1, -0.3], ...top.slice().reverse()];
    B.mat('stucco').color(C.fence); slab(B, pts, -th / 2, th / 2, { skipEdge: (j) => j === 0 });
    // mũ vồng trắng (đỉnh + 2 mép)
    B.color(C.trim);
    for (let j = 0; j < n; j++) {
      const a = top[j], b = top[j + 1], dx = b[0] - a[0], dy = b[1] - a[1], Ls = Math.hypot(dx, dy);
      B.push().translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.04, 0).rotateZ(Math.atan2(dy, dx)); B.box(0, 0, 0, Ls + 0.01, 0.1, th + 0.12, { skip: ['bottom', 'nx', 'px'] }); B.pop();
    }
    B.use('sign_thptnq', signMat(!HI));
    B.quad([x0, .05, th/2+.006], [x1, .05, th/2+.006], [x1, h-.15, th/2+.006], [x0, h-.15, th/2+.006], [[.501,.002],[.999,.002],[.999,.748],[.501,.748]]);
    B.mat('stucco');
  }
  // trụ + mũ
  B.color(C.fence);
  for (let i = 0; i <= nb; i++) {
    const x = Math.min(L - pw / 2, Math.max(pw / 2, i * bw)), top = h + rise * .2;
    B.box(x, (top-.3)/2, 0, pw, top+.3, th+.14, { skip: ['bottom','top'] });
    // Đế 3 cm là đường bóng vữa, không thêm hai hộp lồng nhau.
    B.color(C.plinth); B.quad([x-pw/2,.18,(th+.14)/2+.002],[x+pw/2,.18,(th+.14)/2+.002],[x+pw/2,.21,(th+.14)/2+.002],[x-pw/2,.21,(th+.14)/2+.002]); B.color(C.fence);
  }
  // màu trụ: pier() dùng màu hiện tại (kem) — mũ trắng vẽ lại đè
  B.color(C.trim);
  for (let i = 0; i <= nb; i++) { const x = Math.min(L - pw / 2, Math.max(pw / 2, i * bw)); B.box(x, h + rise * 0.2 + 0.05, 0, pw + 0.16, 0.12, th + 0.3, { skip: ['bottom', 'nx', 'px'] }); }
  return nb;
}

// ---------------------------------------------------------------------------------------------------------------
export default {
  // gỡ CẢ khuôn viên lmBlock cũ (khối + tường rào + va chạm key thptnq) — dựng lại toàn bộ theo ảnh
  // + nhà ô GIỮ 'v5_congso_phap_482' (hộp atlas 26 × 12 m "công sở Pháp arcade" — chính là dãy hiên vòm của trường trong ảnh
  // pano_482 h270, nay dựng thật ở 4d; 3 collider r 7 của nó nằm gọn trong thân 4d + dải sau rào ⇒ không cần gỡ)
  suppress: { masses: 'all', names: ['lm_thptnq', 'lm_thptnq_wall', 'v5_congso_phap_482'],
    // One v6_ndc_tower13 circle survives the old hull-based removal. Its
    // measured centre is inside the north body; replace it with wall strips.
    circles: [[-246.20836958125474, 231.53429417941638, 7.6]],
  },
  build(k) {
    k.frameOBB();
    const atlasMaterial=signMat(!HI);
    if(k.world.facadeMats&&!k.world.facadeMats.includes(atlasMaterial))k.world.facadeMats.push(atlasMaterial);
    const B = k.builder(), S = k.builder(); let pole;
    budgetMouldings(B);
    B.louvreKey='nq_louvres'; B.louvreTwoSided=true;
    B.custom.set(B.louvreKey,{m:louvreMaterial(),tile:.5,raw:false});
    const mat=B.mat;
    B.mat=function(key){return mat.call(this,key==='louvre'?this.louvreKey:key);};
    const box = B.box;
    B.box = function(x,y,z,w,h,d,opt={}) {
      if(d>.2 || !opt.skip?.includes('nz')) return box.call(this,x,y,z,w,h,d,opt);
      // Ô trang trí/trụ áp mỏng: hai mặt vát giữ đỉnh nhô và phản ứng ánh sáng.
      const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,k=z-d/2,f=z+d/2;
      this.quad([l,b,k],[x,b,f],[x,t,f],[l,t,k]);
      this.quad([x,b,f],[r,b,k],[r,t,k],[x,t,f]); return this;
    };
    const P = k.poly;
    // góc theo HÌNH HỌC (không chỉ số cứng): A đông-bắc, F đông-nam, D tây-bắc, E tây-nam (+x đông, +z nam)
    const arg = (f) => P.reduce((bi, p, i) => (f(p) > f(P[bi]) ? i : bi), 0);
    const iA = arg(([x, z]) => x - z), iF = arg(([x, z]) => x + z), iD = arg(([x, z]) => -x - z), iE = arg(([x, z]) => -x + z);
    const PL = k.polyLocal(P), Pos = k.polyLocal(k.offStreet(P, 0.4));   // đa giác né phố (mép sau vỉa hè)
    const cen = PL.reduce((s, p) => [s[0] + p[0] / PL.length, s[1] + p[1] / PL.length], [0, 0]);
    const side = (i0, i1) => {
      const a = PL[i0], b = PL[i1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      let n = [-t[1], t[0]]; if ((cen[0] - a[0]) * n[0] + (cen[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
      const at = (u, v) => [a[0] + t[0] * u + n[0] * v, a[1] + t[1] * u + n[1] * v];
      const inset = (u) => { for (let v = 0; v < 25; v += 0.25) { const [x, z] = at(u, v); if (inPoly(x, z, Pos)) return v; } return 0; };
      const insetR = (u0, u1) => { let m = 0; for (let u = u0; u <= u1 + 1e-6; u += Math.max(1, (u1 - u0) / 8)) m = Math.max(m, inset(u)); return m; };
      return { a, t, n, L, at, inset, insetR, out: [-n[0], -n[1]] };
    };
    const N = side(iA, iD), E = side(iA, iF), Sd = side(iF, iE), W = side(iD, iE);
    const solids = [];
    const originalSolid=k.solid;
    k.solid=(ring,h,...options)=>{solids.push(h);return originalSolid(ring,h,...options);};
    const solid = (ring, h) => k.solid(ring, h);
    const rectRing = (Sx, u0, u1, v0, v1) => [Sx.at(u0, v0), Sx.at(u1, v0), Sx.at(u1, v1), Sx.at(u0, v1)];
    const wN0 = N.inset(N.L * 0.5), wE0 = E.inset(E.L * 0.5);
    const lay = { L: { N: +N.L.toFixed(1), E: +E.L.toFixed(1), S: +Sd.L.toFixed(1), W: +W.L.toFixed(1) } };

    // ===== 1. CỔNG CHÍNH (mặt đông, phố Mê Linh) — tâm cách góc đông-bắc 60,6 m dọc cạnh (pano_261) =====
    const uG = Math.min(58.6, E.L - 14), HW = 9.6;   // pano_261 h270: tâm mái giữa lệch trái 6,7° ở ~10 m ⇒ 2 m bắc hơn tâm GLB cũ (60,6)
    const wG = E.insetR(uG - HW, uG + HW), vG = wG + 0.35;   // tim tường rào/cổng (mặt trước tường ~ mép sau vỉa hè)
    lay.gate = { uG, wG: +wG.toFixed(2) };
    face(B, E.at(uG - HW, vG), E.at(uG + HW, vG), E.out); B.translate(HW, 0, 0);
    {
      // --- gian giữa: 2 trụ lớn, dầm + bảng tên, cánh sắt 2 cánh, mái hông ngói trên con sơn ---
      const px = 2.55, pw = 0.9, op = px - pw / 2;   // mép trong trụ ±2,1
      B.mat('stucco').color(C.gate);
      for (const s of [-1, 1]) {
        const x = s * px;
        pier(B, x, 0, -0.3, 4.15, { w: pw, d: 0.95, capH: 0.22, capOver: 0.07, baseH: 0.75, baseOver: 0.05 });
        B.color(C.gate); B.box(x, 4.15 + 0.6, 0, pw - 0.06, 1.2, 0.89, { skip: ['bottom'] });              // thân trên (đỡ mái)
        B.color(C.trim); B.box(x, 5.38, 0, pw + 0.1, 0.16, 1.05, { skip: ['bottom'] });                     // mũ trên
        if (HI) { B.color(C.trim); for (const zz of [0.476, -0.476]) B.box(x, 2.3, zz, pw - 0.3, 2.6, 0.02, { skip: ['bottom', 'top'] }); }   // ô nổi mặt trụ
        B.color(C.gate);
      }
      // dầm trên cửa: vòm thấp mặt dưới (chân 3,05 → đỉnh 3,4), đỉnh 5,3
      const lin = [[-op, 3.05], ...segArc(-op, op, 3.05, 0.35, HI ? 10 : 5).slice(1, -1), [op, 3.05], [op, 5.3], [-op, 5.3]];
      B.color(C.gate); slab(B, lin, -0.32, 0.32);
      B.color(C.trim); B.box(0, 3.98, 0.33, 2 * op, 0.1, 0.06, { skip: ['bottom'] }); B.box(0, 3.98, -0.33, 2 * op, 0.1, 0.06, { skip: ['bottom'] });
      // vành gỗ quanh mái + mái hông nóc ~7,5 m
      B.color(C.trim); B.box(0, 5.42, 0, 6.1, 0.18, 3.0, { skip: ["bottom"] });
      hipRoof(B, -3.05, -1.5, 3.05, 1.5, 5.55, { pitch: 0.6, over: 0.5, color: C.roof, fascia: 0.16, fasciaColor: C.roofDark, soffitColor: 0x4a3a2c });
      // con sơn: trước + sau mỗi trụ, 2 bên trụ
      for (const s of [-1, 1]) for (const dx of [-0.32, 0.32]) for (const sz of [1, -1]) bracket(B, s * px + dx, sz * 0.475, sz * 1.42, 4.05, 5.33);
      // cánh cổng sắt (đóng): đỉnh vồng nhẹ về giữa
      const gw = op - 0.04, top = (xg) => 2.75 + 0.3 * (1 - Math.pow(xg / gw, 2));
      for (const s of [-1, 1]) { B.push().translate(s < 0 ? -gw : 0, 0, 0.05); ironLeaf(B, gw, (x) => top(x + (s < 0 ? -gw : 0))); B.pop(); }
      S.use('sign_thptnq', signMat(!HI));
    }
    // bảng tên cổng chính (ghi vào builder S trong CÙNG khung — chép ma trận)
    S.M = B.M.slice(); S.quad([-2.45, 4.1, 0.505], [2.45, 4.1, 0.505], [2.45, 5.18, 0.505], [-2.45, 5.18, 0.505], [[0, .75], [1, .75], [1, 1], [0, 1]]);
    B.push(); B.M = S.M.slice(); B.mat('flat').color(0x7a2a1e); B.box(0, 4.64, 0.47, 5.05, 1.22, 0.06); B.pop();   // khung bảng (gỗ sơn đỏ sẫm) áp mặt trụ
    {
      // --- 2 gian bên: tường dày 1,2 m, lỗ vòm đi bộ (cánh mở vào trong), mái hông + đầu hồi trắng nhìn ra phố ---
      for (const s of [-1, 1]) {
        const X = (x) => s * x;   // gian nam (s = −1, trái nhìn từ phố) | bắc (s = +1) đối xứng
        const xa = 3.0, xb = 9.6, g0 = 3.75, g1 = 5.35, gs = 2.15, gr = (g1 - g0) / 2;
        // đa giác tường (x,y) có khe vòm đi bộ chạm đất
        const pts = [[xa, -0.3], [g0, -0.3], [g0, gs], ...arc((g0 + g1) / 2, gs, gr, PI, 0, HI ? 10 : 5).slice(1, -1), [g1, gs], [g1, -0.3], [xb, -0.3], [xb, 3.5], [xa, 3.5]].map(([x, y]) => [X(x), y]);
        B.mat('stucco').color(C.gate); slab(B, pts, -0.6, 0.6, { skipEdge: (j) => pts[j][1] < -0.29 && pts[(j + 1) % pts.length][1] < -0.29 });
        // trụ ngoài cổng đi bộ + trụ đầu
        for (const xc of [g1 + 0.35, xb - 0.3]) { B.color(C.gate); B.box(X(xc), 1.55, 0, 0.7, 3.7, 1.36, { skip: ['bottom'] }); B.color(C.trim); B.box(X(xc), 3.45, 0, 0.82, 0.14, 1.46, { skip: ['bottom'] }); }
        // gờ chân + phào đỉnh tường bên
        B.color(C.plinth); B.box(X((xa + xb) / 2), 0.1, 0, xb - xa, 0.8, 1.3, { skip: ['bottom'] });
        B.color(C.trim); B.box(X((xa + xb) / 2), 3.42, 0, xb - xa + 0.1, 0.16, 1.4, { skip: ['bottom'] });
        B.color(C.trim); B.box(X((g0 + g1) / 2), gs + gr + 0.12, 0.62, 0.22, 0.32, 0.06);   // đá khoá vòm
        // vành vòm trắng + đai ngang + trụ áp viền (pano_261: khung trắng quanh vòm và ô tường)
        for (const zz of [0.62, -0.62]) {
          const av = arc((g0 + g1) / 2, gs, gr + 0.1, PI, 0, HI ? 10 : 5).map(([x, y]) => [X(x), y, zz]);
          B.tube([[X(g0 - 0.1), gs - 0.6, zz], ...av, [X(g1 + 0.1), gs - 0.6, zz]], 0.06, HI ? 4 : 3);
          B.box(X((xa + xb) / 2), 2.95, zz, xb - xa, 0.12, 0.08);
          if (HI) for (const xp of [5.95, 9.0]) B.box(X(xp), 1.4, zz, 0.08, 2.6, 0.06);
        }
        // bảng tin (nam, kính tối khung trắng) | biển nhỏ (bắc)
        if (s < 0) { B.color(C.trim); B.box(X(7.45), 1.75, 0.63, 2.9, 1.6, 0.06); B.mat('flat').color(C.board); B.box(X(7.45), 1.75, 0.665, 2.6, 1.3, 0.02); }
        else { B.mat('flat').color(C.plaque); B.box(X(7.3), 1.95, 0.63, 0.75, 0.75, 0.05); }
        // mái hông gian bên + đầu hồi (tam giác trắng) trên cổng đi bộ
        const x0 = Math.min(X(xa), X(xb)), x1 = Math.max(X(xa), X(xb));
        hipRoof(B, x0, -0.9, x1, 0.9, 3.72, { pitch: 0.62, over: 0.45, color: C.roof, fascia: 0.16, fasciaColor: C.trim });
        const q0 = Math.min(X(3.25), X(6.05)), q1 = Math.max(X(3.25), X(6.05));
        gableRoof(B, q0, -0.95, q1, 1.25, 3.72, { pitch: 0.62, over: 0.28, color: C.roof, gable: 'stucco', gableColor: C.trim, along: 'z' });
        // cánh sắt cổng đi bộ — MỞ vào sân ~80° (bản lề ở mép sau má vòm; rotateY(a): x → (cos a, −sin a) ⇒ hướng vào giữa + vào sân)
        const lw = (g1 - g0) / 2 - 0.05, cxO = X((g0 + g1) / 2);
        for (const h0 of [g0 + 0.04, g1 - 0.04]) {
          const xh = X(h0), a = Math.sign(cxO - xh) > 0 ? 1.4 : PI - 1.4;
          B.push().translate(xh, 0, -0.64).rotateY(a); ironLeaf(B, lw, () => 2.3, { scroll: HI }); B.pop();
        }
      }
    }
    B.pop();
    // va chạm cổng: 2 gian bên (chừa lỗ đi bộ) + gian giữa (cánh đóng)
    {
      // tâm cổng = E.at(uG, vG); x cổng (+ bắc) = −u; z cổng (+ phố) = −v
      const R = (x0, x1, z0, z1) => rectRing(E, uG - x1, uG - x0, vG - z1, vG - z0);
      solid(R(-3.05, 3.05, -0.5, 0.5), 5.4);                         // trụ + cánh giữa
      for (const s of [-1, 1]) {
        solid(s < 0 ? R(-3.75, -3.0, -0.6, 0.6) : R(3.0, 3.75, -0.6, 0.6), 3.5);
        solid(s < 0 ? R(-9.6, -5.35, -0.6, 0.6) : R(5.35, 9.6, -0.6, 0.6), 3.5);
      }
    }

    // ===== 2. TƯỜNG RÀO mặt đông (2 phía cổng) + mặt bắc trước nhà góc (đông cổng phụ) =====
    const uSG = 18, vN = N.insetR(0, 30) + 0.35;                    // cổng phụ cách góc đông-bắc 18 m (pano_037 h180 chiếu ngược)
    const wEn = E.insetR(0, 8);                                     // độ lùi vỉa hè Mê Linh ở góc bắc
    const fences = [
      [E, Math.max(vN, 0.5), uG - HW, vG],                        // góc đông-bắc → cổng chính
      [E, uG + HW, E.L - 1.2, vG],                                // cổng chính → góc đông-nam (nhà dân)
      [N, wEn + 0.35, uSG - 2.55, vN],                            // Nguyễn Đức Cảnh: góc → cổng phụ
    ];
    for (const [Sx, u0, u1, v] of fences) {
      if (u1 - u0 < 1.5) continue;
      const Lw = face(B, Sx.at(u0, v), Sx.at(u1, v), Sx.out);
      fenceWall(B, Lw); B.pop();
      solid(rectRing(Sx, u0, u1, v - 0.2, v + 0.2), 2.4);
    }
    lay.fence = { vN: +vN.toFixed(2), vG: +vG.toFixed(2), wEn: +wEn.toFixed(2) };

    // ===== 3. CỔNG PHỤ góc đông-bắc (Nguyễn Đức Cảnh): 2 trụ, vòm bán nguyệt, cánh sắt, bảng "NGÔ QUYỀN", mái hông =====
    face(B, N.at(uSG - 2.55, vN), N.at(uSG + 2.55, vN), N.out); B.translate(2.55, 0, 0);
    {
      const px = 2.1, pw = 0.8, op = px - pw / 2;   // lòng cổng ±1,7
      B.mat('stucco').color(C.gate);
      for (const s of [-1, 1]) {
        pier(B, s * px, 0, -0.3, 3.75, { w: pw, d: 0.9, capH: 0.2, capOver: 0.06, baseH: 0.7, baseOver: 0.05 });
        B.color(C.gate); B.box(s * px, 3.75 + 0.45, 0, pw - 0.06, 0.9, 0.84, { skip: ['bottom'] });
        B.color(C.trim); B.box(s * px, 4.72, 0, pw + 0.1, 0.14, 1.0, { skip: ['bottom'] });
        B.color(C.gate);
      }
      const spring = 2.0;
      const lin = [[-op, spring], ...arc(0, spring, op, PI, 0, HI ? 12 : 6).slice(1, -1), [op, spring], [op, 4.65], [-op, 4.65]];
      B.color(C.gate); slab(B, lin, -0.3, 0.3);
      B.color(C.trim); B.box(0, spring + op + 0.1, 0.31, 0.24, 0.3, 0.05);
      B.color(C.trim); B.box(0, 4.78, 0, 5.1, 0.16, 2.6, { skip: ['bottom'] });
      hipRoof(B, -2.55, -1.3, 2.55, 1.3, 4.86, { pitch: 0.66, over: 0.42, color: C.roof, fascia: 0.14, fasciaColor: C.roofDark, soffitColor: 0x4a3a2c });
      for (const s of [-1, 1]) for (const sz of [1, -1]) bracket(B, s * (px + 0.28), sz * 0.45, sz * 1.22, 3.55, 4.7);
      const gw = op - 0.03, top = (x) => spring + Math.sqrt(Math.max(0, op * op - x * x)) - 0.12;
      // Only these two recorded leaves move: their original hinges stay put.
      for (const s of [-1, 1]) { B.push().translate(s * gw, 0, -.46).rotateY(s < 0 ? 1.48 : PI - 1.48); ironLeaf(B, gw, () => 2.75, { scroll: HI }); B.pop(); }
      S.M = B.M.slice(); S.quad([-1.55, 3.92, 0.31], [1.55, 3.92, 0.31], [1.55, 4.6, 0.31], [-1.55, 4.6, 0.31], [[.06, .7625], [.94, .7625], [.94, .9875], [.06, .9875]]);
    }
    B.pop();
    for (const [a,b] of [[uSG-2.55,uSG-1.7],[uSG+1.7,uSG+2.55]]) solid(rectRing(N,a,b,vN-.45,vN+.45),4.8);

    // ===== 4. NHÀ =====
    // 4a. DÃY CHÍNH 3 tầng dọc Nguyễn Đức Cảnh — sát vỉa hè (pano_427/037: không rào), từ cổng phụ về tây
    {
      const u0 = uSG + 2.8, u1 = Math.min(N.L - 2.5, 64), v0 = N.insetR(u0, u1) + 0.3, D = 12.5;   // pano_036 h135: góc tây-bắc là nhà phố, dãy chính dừng ~24 m trước góc
      const Lb = face(B, N.at(u0, v0), N.at(u1, v0), N.out);
      const sh = HI ? C.shutter : 0x6cc195;   // TIER 1: mặt BẮC (luôn trong bóng) ra gần đen ⇒ chớp sáng hơn cho đúng xanh lá pano_427
      const f1 = { y: 0, v0: 0.35, w: 2.0, h: 3.7, kind: 'shutterClosed', transom: 0.78, depth: 0.2, shutter: sh };
      const f2 = { y: 5.0, v0: 0.7, w: 1.9, h: 3.05, kind: 'shutterClosed', transom: 0.8, panel: true, depth: 0.2, shutter: sh };
      const f3 = { y: 9.8, v0: 0.7, w: 1.85, h: 2.95, arch: 'seg', kind: 'shutterClosed', panel: true, depth: 0.2, shutter: sh };
      // sân: hành lang hiên (lỗ sâu 2,2 m, đáy tối) — tầng trệt vòm, tầng trên chữ nhật
      const IN_D = { v0: 0.05, w: 1.3, h: 2.7, shutter: sh }, IN_W = { v0: 0.95, w: 1.25, h: 2.0, shutter: sh };   // cửa/cửa sổ tường sau hiên
      const g1 = { y: 0, v0: 0.0, w: 2.6, h: 3.6, arch: 'seg', unit: false, depth: 2.2, cap: C.recess, inner: IN_D };
      const g2 = { y: 5.0, v0: 0.95, w: 2.6, h: 3.0, arch: 'seg', unit: false, depth: 2.2, cap: C.recess, rail: true, inner: IN_W };
      const g3 = { y: 9.8, v0: 0.95, w: 2.6, h: 2.9, arch: 'seg', unit: false, depth: 2.2, cap: C.recess, rail: true, inner: IN_W };
      block(B, Lb, D, {
        color: C.wall, H: 14.9, bands: [4.85, 9.65], cornice: 1.6,
        front: { bay: 3.7, margin: 0.6, floors: [f1, f2, f3], pw: 0.62 },
        back: { bay: 3.6, margin: 0.6, floors: [g1, g2, g3], pilasters: true },
        ends: { bay: 4.2, margin: 1.2, floors: [{ ...f2, panel: false }, { ...f3, panel: false }] },
        roof: { pitch: 0.4, over: 0.8 },
        context:k, inward: { id: 'north', floors: [0, 4.2], top: 7.7, pitch: 4.8, depth: 2.2 },
      });
      // 2 khối đầu nhô (attic + trán vòm) — mỗi đầu 2 gian
      for (const xe of [0, Lb - 8.6]) {
        B.mat('stucco').color(C.wall); B.box2(xe, 14.3, -0.2, xe + 8.6, 15.9, 0.25, { skip: ['bottom','nz'] });
        B.color(C.trim); B.box2(xe - 0.05, 15.9, -0.25, xe + 8.65, 16.06, 0.32, { skip: ['bottom','nz'] });
        const cr = segArc(xe + 2.2, xe + 6.4, 16.06, 0.75, HI ? 8 : 4);
        B.color(C.wall); slab(B, cr, -0.15, 0.2, { back:false,skipEdge: (j) => j === cr.length - 1 });
        B.color(C.trim); for (let j = 0; j < cr.length - 1; j++) { const a = cr[j], b = cr[j + 1]; B.push().translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, 0.03).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])); B.box(0, 0, 0, Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.02, 0.12, 0.44, { skip: ['bottom','nz','nx','px'] }); B.pop(); }
      }
      B.pop();
      inwardSolids(k,N,u0,u1,v0,v0+D,15,{pitch:4.8,stair:true});
      lay.main = { u0: +u0.toFixed(1), u1: +u1.toFixed(1), v0: +v0.toFixed(2), L: +Lb.toFixed(1) };
    }
    // 4a'. GÓC TÂY-BẮC: dãy nhà phố thấp (pano_036 h135: nhà 2 tầng trắng, cửa hàng 1–2 tầng — KHÔNG tên/biển hiệu) trong lô OSM
    {
      const ua = 64.6, ub = N.L - 0.6, lots = [[6.2, 2, 0xebe8df], [5.4, 1, 0xd9d3c6], [6.6, 3, 0xe4d7b3], [99, 2, 0xd3dad3]];
      let u = ua;
      for (const [w0, fl, col] of lots) {
        const w = Math.min(w0, ub - u); if (w < 3) break;
        const v0 = N.insetR(u, u + w) + 0.3, H = fl * 3.6 + 0.4, D = 11;
        const Lb = face(B, N.at(u, v0), N.at(u + w, v0), N.out);
        const gnd = { y: 0, v0: 0.05, w: w - 1.0, h: 2.7, kind: 'shutterClosed', shutter: 0x9a9ea0, frame: 0, sill: false, depth: 0.25 };
        const up = Array.from({ length: fl - 1 }, (_, i) => ({ y: 3.6 * (i + 1), v0: 0.9, w: Math.min(2.6, w - 2), h: 1.7, kind: 'casement', frame: 0.08 }));
        block(B, Lb, D, { color: col, H, bands: [], cornice: 0.7, roof: 'flat', parapet: 0.5, front: { bay: w, margin: 0, floors: [gnd, ...up], pilasters: false }, back: { bay: w, margin: 0, floors: [], pilasters: false }, ends: { bay: D, margin: 0, floors: [], pilasters: false } });
        B.pop();
        solid(rectRing(N, u, u + w, v0, v0 + D), H);
        u += w;
      }
    }
    // 4b. NHÀ GÓC đông-bắc 2 tầng (băng kính xanh ngọc trên, hiên vòm thấp dưới), mái bằng — sau tường rào
    {
      const u0 = wEn + 1.2, u1 = uSG - 3.0, v0 = vN + 4.2, D = 10;
      if (u1 - u0 > 6) {
        const Lb = face(B, N.at(u0, v0), N.at(u1, v0), N.out);
        const t1 = { y: 0, v0: 0.0, w: 2.9, h: 3.2, arch: 'seg', unit: false, depth: 1.8, cap: C.recess, inner: { v0: 0.05, w: 1.3, h: 2.6 } };
        const t2 = { y: 4.2, v0: 0.5, w: 3.3, h: 2.5, kind: 'casement', glass: C.teal, frame: 0.1, sill: false };
        block(B, Lb, D, { color: C.wall, H: 8.6, bands: [4.0, 7.2], cornice: 1.2, roof: 'flat', parapet: 0.7, front: { bay: 3.9, margin: 0.4, floors: [t1, t2], pw: 0.45 }, ends: { bay: 3.4, margin: 0.8, floors: [t2] }, context:k, inward:{id:'corner',floors:[0,4.2],top:8.6,pitch:3.9,depth:2.2} });
        // diềm ô chữ nhật khung trắng dưới phào (pano_037 h180)
        if (HI) { B.mat('stucco').color(C.trim); const nb = Math.round(Lb / 1.3); for (let i = 0; i < nb; i++) { const x = (i + 0.5) * Lb / nb; B.box(x, 7.65, 0.04, Lb / nb - 0.25, 0.42, 0.06, { skip: ['bottom', 'nz'] }); } }
        B.pop();
        inwardSolids(k,N,u0,u1,v0,v0+D,9.3,{pitch:3.9});
        lay.corner = { u0: +u0.toFixed(1), u1: +u1.toFixed(1) };
      }
    }
    // 4c. DÃY ĐÔNG phía BẮC cổng: 3 tầng, tầng 3 cửa vòm thấp kính khung xanh rộng, tầng 2 cửa chữ nhật rộng (pano_260 h225)
    {
      const u0 = Math.max(vN + 15.2, 16), u1 = uG - HW - 1.2, v0 = vG + 3.2, D = 10.5;   // pano_260: tầng 2 ngay trên đỉnh rào
      if (u1 - u0 > 8) {
        const Lb = face(B, E.at(u1, v0), E.at(u0, v0), E.out);
        const e1 = { y: 0, v0: 0.8, w: 3.4, h: 2.4, kind: 'casement', glass: C.glassG, frame: 0.11 };
        const e2 = { y: 4.3, v0: 0.85, w: 3.7, h: 2.0, kind: 'casement', glass: C.glassG, frame: 0.16 };
        const e3 = { y: 8.5, v0: 0.6, w: 3.9, h: 2.5, arch: 'seg', kind: 'casement', glass: C.glassG, key: true, frame: 0.16 };
        const g1 = { y: 0, v0: 0, w: 2.8, h: 3.4, arch: 'seg', unit: false, depth: 2.0, cap: C.recess, inner: { v0: 0.05, w: 1.3, h: 2.6 } };
        const g2 = { y: 4.3, v0: 0.8, w: 2.8, h: 2.7, arch: 'seg', unit: false, depth: 2.0, cap: C.recess, rail: true, inner: { v0: 0.95, w: 1.25, h: 1.9 } };
        block(B, Lb, D, { color: C.wallE, H: 12.7, bands: [4.15, 8.35], cornice: 1.4, front: { bay: 5.6, margin: 0.5, floors: [e1, e2, e3], pw: 0.7 }, back: { bay: 4.2, margin: 0.5, floors: [g1, g2, { ...g2, y: 8.5 }] }, ends: { bay: 3.5, margin: 1.5, floors: [e2, e3] }, roof: { pitch: 0.42, over: 0.7 }, context:k, inward:{id:'eastN',floors:[0,4.3],top:8.6,pitch:4.2,depth:2.2} });
        B.pop();
        inwardSolids(k,E,u0,u1,v0,v0+D,12.7,{pitch:4.2});
        lay.eastN = { u0: +u0.toFixed(1), u1: +u1.toFixed(1) };
      }
    }
    // 4d. DÃY ĐÔNG phía NAM cổng: 2 tầng HIÊN VÒM (trệt vòm thấp, lầu vòm bán nguyệt) + khối đầu hồi tam giác (pano_482 h270)
    {
      const u0 = uG + HW + 1.2, u1 = E.L - 3.5, v0 = vG + 7.5, D = 10.5;   // pano_482 h270: lùi sâu sau rào (vòm trệt vừa nhô khỏi đỉnh rào)
      if (u1 - u0 > 8) {
        const Lb = face(B, E.at(u1, v0), E.at(u0, v0), E.out);
        const a1 = { y: 0, v0: 0, w: 2.7, h: 3.5, arch: 'seg', unit: false, depth: 2.3, cap: C.recess, inner: { v0: 0.05, w: 1.3, h: 2.6 } };
        const a2 = { y: 4.5, v0: 0.3, w: 2.3, h: 3.4, arch: 'semi', unit: false, depth: 2.3, cap: C.recess, inner: { v0: 0.95, w: 1.2, h: 2.0 } };
        const w1 = { y: 0, v0: 0.8, w: 1.5, h: 2.7, kind: 'shutterOpen' };
        const w2 = { y: 4.5, v0: 0.9, w: 1.5, h: 2.6, kind: 'shutterOpen' };
        block(B, Lb, D, { color: C.wallE, H: 9.0, bands: [4.35], cornice: 1.3, front: { bay: 3.7, margin: 0.5, floors: [a1, a2] }, back: { bay: 3.8, margin: 0.6, floors: [w1, w2] }, ends: { bay: 3.6, margin: 1.4, floors: [w1, w2] }, roof: { pitch: 0.42, over: 0.7 }, context:k, inward:{id:'eastS',floors:[0,4.5],top:9,pitch:3.8,depth:2.2} });
        // lan can tầng hiên (dải đặc thấp khung trắng ngang mỗi vòm lầu)
        B.mat('stucco').color(C.trim); B.box(Lb / 2, 4.5 + 0.55, 0.06, Lb - 1.0, 0.12, 0.14, { skip: ['bottom'] });
        // khối đầu hồi nhô (2 gian, đầu nam = trái nhìn từ phố) + trán tam giác
        { const x0 = 0.0, x1 = 7.6, y = 9.0, apex = 11.4; B.color(C.wallE); B.box2(x0, -0.3, 0.0, x1, y, 0.5, { skip: ['bottom', 'nz'] });
          B.color(C.trim); B.box2(x0 - 0.05, y - 0.35, -0.05, x1 + 0.05, y, 0.62, { skip: ['bottom'] });
          B.color(C.wallE); slab(B, [[x0, y], [x1, y], [(x0 + x1) / 2, apex]], -0.2, 0.5);
          B.color(C.trim); for (const [a, b] of [[[x0 - 0.15, y], [(x0 + x1) / 2, apex + 0.12]], [[(x0 + x1) / 2, apex + 0.12], [x1 + 0.15, y]]]) { B.push().translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.05, 0.15).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])); B.box(0, 0, 0, Math.hypot(b[0] - a[0], b[1] - a[1]), 0.16, 0.8, { skip: ['bottom'] }); B.pop(); }
        }
        B.pop();
        inwardSolids(k,E,u0,u1,v0,v0+D,9.5,{pitch:3.8});
        lay.eastS = { u0: +u0.toFixed(1), u1: +u1.toFixed(1) };
      }
    }
    // 4e/4f. DÃY NAM + DÃY TÂY 2 tầng (mặt nhìn vào sân — chỉ thấy từ sân/trên cao): cửa chớp xanh, mái ngói hông
    {
      const yard = (Sx, u0, u1, vb, D, H, seed) => {
        if (u1 - u0 < 8) return;
        const vF = vb + D;   // mặt sân ở v = vb + D, thân lùi về mép lô
        const Lb = face(B, Sx.at(u0, vF), Sx.at(u1, vF), Sx.n);
        const y1 = { y: 0, v0: 0.6, w: 1.5, h: 2.8, kind: seed % 2 ? 'shutterOpen' : 'shutterClosed' };
        const y2 = { y: 4.6, v0: 0.8, w: 1.5, h: 2.6, kind: 'shutterClosed' };
        const clock=seed===2;
        block(B, Lb, D, { color: C.wall, H, bands: [4.45], cornice: 1.2, front: { bay: 3.8, margin: 0.5, floors: [y1, y2] }, back: { bay: 4.5, margin: 0.8, floors: HI ? [{ ...y2, kind: 'casement', frame: 0, sill: false }] : [], pilasters: false }, ends: { bay: 4, margin: 1.5, floors: [y2] }, roof: { pitch: 0.42, over: 0.7 }, context:k, inwardFront:{id:clock?'west':'south',floors:[0,4.6],top:H,pitch:clock?4.8:3.8,depth:2.2} });
        B.pop();
        inwardSolids(k,Sx,u0,u1,vb,vF,H,{pitch:clock?4.8:3.8});
        if(clock){
          // Owner: the clock building faces the main Mê Linh gate. Looking
          // toward this east-facing wall, left is the south end of the range.
          const fp=W.at((u0+u1)/2+3,vF+6);
          pole={fp,M:B.M.slice()};k.collider(fp[0],fp[1],.4);
          lay.clock={side:'W',u0,u1,v0:vb,v1:vF,h:H};
        }
      };
      yard(Sd, 17.5, Sd.L - 14, 1.0, 11, 9.4, 1);
      yard(W, 17, W.L - 15, 1.0, 11, 9.4, 2);
    }

    // Sign boards and ironwork already share one atlas/material. Join their
    // world-space buffers so the second builder does not add a duplicate call.
    for(const [key,src] of S.bufs){
      const dst=B.bufs.get(key);
      if(dst){const offset=dst.p.length/3;for(const field of ['p','n','c','u'])dst[field].push(...src[field]);for(const i of src.i)dst.i.push(i+offset);}
      else B.bufs.set(key,src);
      if(S.custom.has(src.mk))B.custom.set(src.mk,S.custom.get(src.mk));
    }
    B.tris+=S.tris;S.tris=0;
    S.bufs.clear();
    // Preserve every old atlas texel while adding the original campus pages.
    const campusAtlasVertices=new Set();
    for(const f of B.nqCampusFeatures||[])for(const r of f.ranges)if(r.key==='sign_thptnq|core')for(let i=r.vertexStart;i<r.vertexStart+r.vertexCount;i++)campusAtlasVertices.add(i);
    for(const b of B.bufs.values())if(b.mk==='sign_thptnq')for(let i=1;i<b.u.length;i+=2)if(!campusAtlasVertices.has((i-1)/2))b.u[i]=(2+b.u[i])/3;
    const { fp, M } = pole, bk = B.bk; B.push(); B.M = M; B.bk = 'core';
    campusFeature(B,'flagpole','pole',()=>flagpole(B, fp[0], fp[1], 0, 11),{height:11,radius:.4}); B.pop(); B.bk = bk;
    const campus=buildCampus(k,B,N,W);
    // NQ's optional yard cloth adapter discovers the landmark cloth at the end
    // of this flat index buffer. Keep that existing contract after the campus
    // adds its clock, treads and furniture; vertices/materials stay unchanged.
    const poleFeature=campus.features.find(f=>f.kind==='pole');
    for(const r of poleFeature.ranges){
      const buffer=B.bufs.get(r.key),end=r.start+r.count;
      const poleIndices=buffer.i.splice(r.start,r.count);buffer.i.push(...poleIndices);
      for(const f of campus.features)for(const other of f.ranges)if(other!==r&&other.key===r.key&&other.start>=end)other.start-=r.count;
      r.start=buffer.i.length-r.count;
    }
    lay.solids = solids.length; lay.ins = { N: +wN0.toFixed(2), E: +wE0.toFixed(2) };
    k.solid=originalSolid;
    k.log('layout', JSON.stringify(lay));
    return { layout: lay, campus };
  },
};

function shade(c, f) { const a = new THREE.Color(c); return [a.r * f, a.g * f, a.b * f]; }
