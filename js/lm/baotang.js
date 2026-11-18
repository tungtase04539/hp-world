// js/lm/baotang.js — BẢO TÀNG HẢI PHÒNG (66 Điện Biên Phủ) TỰ DỰNG (LMPROC đợt 1, 22/10/2026) — thay GLB Meshy gỡ vì bản quyền.
// Nguồn tỉ lệ/hình (CHỈ đối chiếu nội bộ, không phát hành ảnh): footprint OSM LM_POLY.museum (13 đỉnh, 36,0 × 28,8 m); pano thật
// pano_046_h045 (góc tây-nam), pano_161_h315 (góc đông-nam), pano_394_h135 (mặt tây); ảnh vệ tinh audit/satellite real_6/real_8.
// ĐO TỪ ẢNH (f = 478 px, camera pano ~2,5 m, 2 góc độc lập khớp nhau ±0,8 m): đỉnh vòm cửa trệt ≈ 7,2 m, ban công lầu ≈ 8,5 m,
// đỉnh cửa lầu ≈ 12,5 m, mặt trên phào (chân đầu hồi) ≈ 15,3 m, đỉnh vòm mái ≈ 21,5–22,3 m, đường kính vòm ≈ 4,6 m.
// Hình khối (khớp footprint + vệ tinh): 2 CÁNH đông/tây rộng 7,8 m chạy suốt chiều sâu (mái ngói đỏ 4 dốc thấp sau lan can) +
// thân giữa 21 m lùi 1,8 m ở mặt nam / 2 m mặt bắc (mái bằng). Mặt nam ra ĐBP: 2 KHỐI GÓC nhô (tây-nam, đông-nam) — mỗi khối có
// trụ áp góc, cửa vòm lớn tầng trệt, cửa lầu + ban công con tiện, đầu hồi tam giác + bình trang trí, và một VÒM CHUÔNG gân
// (tấm đá đen/kẽm xám cũ, tám gân hẹp, vương miện + chóp) phía sau đầu hồi (cả 2 góc đều thấy vòm: pano_046 thấy vòm trên góc
// tây-nam, pano_161 trên góc đông-nam — tính theo góc nhìn + cao độ ⇒ 2 vòm đối xứng). Thân giữa 5 gian: cửa vòm + đá khoá,
// lầu cửa chữ nhật + ban công nhỏ giữa trụ áp, diềm ghi 'BẢO TÀNG HẢI PHÒNG' (chữ đỏ), phào đậm + lan can con tiện mái bằng.
// Trệt kẻ mạch ngang (rusticated). Khuôn viên: rào sắt sáng trên bệ vữa + trụ, cổng chính giữa ĐBP, cổng phụ Đinh Tiên Hoàng,
// sân lát + 2 thảm cỏ + bờ cây xanh thấp trong rào (pano_161), 2 cây cau sát mặt tây (pano_394).
// Ngân sách (lm_check): ≤ 6 call = stucco, glass, louvre, tileFR, cutout, sign ('flat' gộp màu ≈ 0 call).
import * as THREE from 'three';
import { HI, seg, windowUnit, balustrade, pier, steps, hipRoof, PROFILE, holePoly, rng } from './kit.js';   // (FIXER v1: + cánh phụ tây, gân vòm dải)
import { LITE } from '../device.js';

// ---- màu (sRGB) hiệu chỉnh theo pano_046/161/394 ----
const C = {
  // FIXER v1 (22/10): tường NGÀ/kem nhạt (ảnh 046/161: ngà, chỉ trắng — bản đầu vàng hơn thật); chỉ trắng sáng hơn
  wall: 0xf1e8cc,       // vữa ngà kem (ảnh nắng 046/161 sau bù sáng; bản đầu 0xefdfb0 ra vàng be)
  wallLow: 0xeee4c6,    // trệt hơi đậm hơn (mạch ngang)
  trim: 0xfcf9f0,       // phào/chỉ/trụ áp trắng ngà
  groove: 0xc4b893,     // mạch ngang trệt
  annex: 0xf7f3e8, annexTrim: 0xfdfcf7,   // cánh phụ vòng cung phía tây (trắng — ảnh 046)
  plinth: 0xb7ae9c,     // bệ đá xám
  stepC: 0xbcb5a6,
  slate: 0x77848b,      // kẽm/đá đen cũ: màu nền tối, ánh cạnh đến từ pháp tuyến và gân hẹp
  roofFlat: 0x8e8a80,
  tile: 0xa3523c,       // ngói đỏ (vệ tinh)
  shutter: 0x5e4129,    // chớp nâu sẫm (pano_394)
  slat: 0x3e2a1a,
  glass: 0x8d9ea6,
  iron: 0xd9d9d3,       // rào sắt sơn sáng
  pierC: 0xeee5ca,
  paving: 0xc9c1ae, lawn: 0x5f7d3c, hedge: 0x3f5f2c, path: 0xd3cbb8,
};

// ---- cao độ (m trên cốt nền) ----
const Y = {
  base: -0.4, plinth: 1.0, band: 7.85, bandS: 1.5, arch: 13.15, frieze: 13.4, corn: 14.3, cornS: 1.7, top: 15.0,
  para: 1.0, attic: 16.55, domeR: 2.3, domeH: 3.85,
};

// Aged zinc: quiet clouding and fine hammer marks. The separate height canvas
// drives a real bump response to daylight/moonlight; no alternating colour bands.
let _zincMat = null;
function zincMaterial() {
  if (_zincMat) return _zincMat;
  const size=LITE?128:256,r=rng(0x10b40),cv=document.createElement('canvas'),bump=document.createElement('canvas');
  cv.width=cv.height=bump.width=bump.height=size;
  const g=cv.getContext('2d'),h=bump.getContext('2d');
  g.fillStyle='#c1c6c6';g.fillRect(0,0,size,size);h.fillStyle='#808080';h.fillRect(0,0,size,size);
  for(let j=0;j<65;j++){
    const x=r()*size,y=r()*size,rad=(.025+r()*.12)*size;
    const cloud=g.createRadialGradient(x,y,0,x,y,rad);cloud.addColorStop(0,j%2?'rgba(49,59,59,.12)':'rgba(227,228,214,.16)');cloud.addColorStop(1,'rgba(120,130,126,0)');g.fillStyle=cloud;g.fillRect(x-rad,y-rad,rad*2,rad*2);
  }
  for(let j=0;j<1800;j++){
    const x=r()*size,y=r()*size,v=118+Math.floor(r()*20);h.fillStyle=`rgb(${v},${v},${v})`;h.fillRect(x,y,1,1);
    g.fillStyle=j%2?'rgba(255,255,250,.025)':'rgba(32,42,42,.035)';g.fillRect(x,y,1,1);
  }
  const map=new THREE.CanvasTexture(cv),normalHeight=new THREE.CanvasTexture(bump);
  map.colorSpace=THREE.SRGBColorSpace;map.wrapS=map.wrapT=normalHeight.wrapS=normalHeight.wrapT=THREE.RepeatWrapping;
  map.anisotropy=normalHeight.anisotropy=LITE?4:8;
  _zincMat=new THREE.MeshPhongMaterial({vertexColors:true,map,bumpMap:normalHeight,bumpScale:.025,specular:0x5b6468,shininess:22});
  _zincMat.name='lm_museum_zinc';return _zincMat;
}

// biển chữ đỏ không nền (alphaTest) — tên CHÍNH THỨC công trình công cộng (luật §1); canvas tự vẽ, cache module
let _signMat = null;
function signLetters(text) {
  if (_signMat) return _signMat;
  const w = 2048, h = 128, q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = w * q; cv.height = h * q;
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  g.clearRect(0, 0, w, h);
  let fs = 92; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`;
  while (g.measureText(text).width > w * 0.96 && fs > 10) { fs -= 2; g.font = `bold ${fs}px "Times New Roman", Georgia, serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(70,20,16,0.55)'; g.fillText(text, w / 2 + 2, h * 0.56 + 3);   // bóng chữ nổi
  g.fillStyle = '#b3262b'; g.fillText(text, w / 2, h * 0.56);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  _signMat = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.45 }); _signMat.name = 'lm_sign';
  return _signMat;
}

// bình trang trí (đầu hồi, góc lan can) trên đế vuông
function urn(B, x, z, y, s = 1) {
  B.box(x, y + 0.16 * s, z, 0.46 * s, 0.32 * s, 0.46 * s, { skip: ['bottom'] });
  const yb = y + 0.32 * s, p = [[0.12, 0], [0.21, 0.06], [0.13, 0.16], [0.27, 0.36], [0.2, 0.56], [0.07, 0.64], [0.11, 0.7], [0.001, 0.86]];
  B.lathe(x, z, p.map(([r, h]) => [r * s, yb + h * s]), seg(8));
}

// tứ giác 3D quay ra hướng out (tự đảo thứ tự)
function qOut(B, q, out) {
  const ax = q[1][0] - q[0][0], ay = q[1][1] - q[0][1], az = q[1][2] - q[0][2], bx = q[3][0] - q[0][0], by = q[3][1] - q[0][1], bz = q[3][2] - q[0][2];
  const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
  if (nx * out[0] + ny * out[1] + nz * out[2] >= 0) B.poly(q); else B.poly([q[1], q[0], q[3], q[2]]);
}
// gân vòm dải phẳng: nr gân quanh (cx,cz) theo profile [[r,y]], rộng w(r), nổi d (mặt ngoài + 2 má)
function ribs(B, cx, cz, prof, nr, w, d) {
  for (let i = 0; i < nr; i++) {
    const a = i / nr * Math.PI * 2 + Math.PI / 8;
    const P = (r, y, s, dd) => { const t = a + s * (w(r) / 2) / Math.max(0.05, r); return [cx + Math.cos(t) * (r + dd), y, cz + Math.sin(t) * (r + dd)]; };
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1], o = [Math.cos(a), 0.4, Math.sin(a)];
      qOut(B, [P(r0, y0, -1, d), P(r0, y0, 1, d), P(r1, y1, 1, d), P(r1, y1, -1, d)], o);
      for (const s of [-1, 1]) qOut(B, [P(r0, y0, s, -0.02), P(r0, y0, s, d), P(r1, y1, s, d), P(r1, y1, s, -0.02)], [-Math.sin(a) * s, 0, Math.cos(a) * s]);
    }
  }
}

// mạch ngang trệt (rusticated): dải tối mỏng nổi 2,5 cm, cắt quanh lỗ cửa — 'flat' (gộp màu, 0 call)
function grooves(B, L, holes, y0, y1, step) {
  if (!HI) return;
  const keep = B.mk; B.mat('flat').color(C.groove);
  for (let y = y0 + step; y < y1 - 0.15; y += step) {
    let iv = [[0.05, L - 0.05]];
    for (const h of holes) {
      if (y < h.v0 - 0.25 || y > h.v1 + 0.35) continue;
      const a = h.u0 - 0.3, b = h.u1 + 0.3, nv = [];
      for (const [p, q] of iv) { if (b <= p || a >= q) nv.push([p, q]); else { if (a > p) nv.push([p, a]); if (b < q) nv.push([b, q]); } }
      iv = nv;
    }
    for (const [a, b] of iv) if (b - a > 0.2) B.quad([a, y, 0.025], [b, y, 0.025], [b, y + 0.05, 0.025], [a, y + 0.05, 0.025]);
  }
  B.mat(keep);
}

// CHỚP ĐÓNG (pano_394: chớp gỗ nâu sẫm) vẽ bằng 'flat' (0 call — thay material louvre, tiết kiệm 1 draw call/khung):
// tấm theo đúng lỗ (cả vòm thấp) + nan ngang tối + khe giữa 2 cánh (HI)
function shutters(B, h, depth) {
  const keep = B.mk, z = -depth + 0.1;
  B.mat('flat').color(C.shutter); B.flatPolyZ(holePoly(h), z);
  if (HI) {
    B.color(C.slat);
    const top = h.arch ? h.v1 - (h.rise ?? (h.u1 - h.u0) * 0.15) : h.v1;
    for (let y = h.v0 + 0.1; y < top - 0.08; y += 0.12) B.quad([h.u0 + 0.05, y, z + 0.005], [h.u1 - 0.05, y, z + 0.005], [h.u1 - 0.05, y + 0.025, z + 0.005], [h.u0 + 0.05, y + 0.025, z + 0.005]);
    const um = (h.u0 + h.u1) / 2; B.quad([um - 0.02, h.v0, z + 0.008], [um + 0.02, h.v0, z + 0.008], [um + 0.02, top, z + 0.008], [um - 0.02, top, z + 0.008]);
  }
  B.mat(keep);
}

// TRỤ ÁP (pilaster) trong khung tường: tâm u, rộng w, từ y0 tới y1, nổi d; đầu trụ + chân trụ
function pilaster(B, u, w, y0, y1, d = 0.14, cap = true) {
  B.box(u, (y0 + y1) / 2, d / 2, w, y1 - y0, d, { skip: ['nz', 'bottom'] });
  if (cap) {
    B.box(u, y1 - 0.12, d / 2 + 0.05, w + 0.18, 0.24, d + 0.1, { skip: ['nz'] });
    if (HI) B.box(u, y1 - 0.33, d / 2 + 0.02, w + 0.08, 0.1, d + 0.04, { skip: ['nz'] });
    B.box(u, y0 + 0.12, d / 2 + 0.04, w + 0.12, 0.24, d + 0.08, { skip: ['nz', 'bottom'] });
  }
}

// BAN CÔNG lầu trong khung tường: tâm u, rộng w, nhô d, sàn ở y
function balcony(B, u, w, d, y, { side = true } = {}) {
  B.mat('stucco').color(C.trim);
  B.box(u, y - 0.09, d / 2, w, 0.18, d, { skip: ['nz'] });
  B.box(u, y - 0.23, d / 2 - 0.05, w - 0.1, 0.1, d - 0.1, { skip: ['nz', 'top'] });
  if (HI) for (const s of [-1, 1]) {   // công-xon
    B.box(u + s * (w / 2 - 0.25), y - 0.55, d * 0.35, 0.22, 0.5, d * 0.7, { skip: ['nz', 'top'] });
  }
  const x0 = u - w / 2 + 0.1, x1 = u + w / 2 - 0.1, zf = d - 0.1;
  const path = side ? [[x0, 0.02], [x0, zf], [x1, zf], [x1, 0.02]] : [[x0, zf], [x1, zf]];
  balustrade(B, path, y, { h: 0.95, pitch: 0.27, postEvery: 1.6, rail: 0.16, color: C.trim });
}

export default {
  build(k) {
    k.frameOBB();   // X dọc cạnh dài (Đ-T, dọc ĐBP), +Z = mặt tiền NAM (LM_FACE 181°)
    const B = k.builder({ night: { wash: 0.12, height: 25 }, aliases: { flat: 'stucco' } });
    const P = k.polyLocal();
    // ---- khung kích thước từ footprint thật ----
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]);
    const xW = Math.min(...xs), xE = Math.max(...xs), zS = Math.max(...zs), zN = Math.min(...zs);
    const recS = P.filter(([, z]) => z > 0 && z < zS - 1), recN = P.filter(([, z]) => z < 0 && z > zN + 1);
    const xPW = Math.min(...recS.map((p) => p[0])), xPE = Math.max(...recS.map((p) => p[0]));
    const zSc = recS.reduce((s, p) => s + p[1], 0) / recS.length, zNc = recN.reduce((s, p) => s + p[1], 0) / recN.length;
    const pavW = xPW - xW, pavE = xE - xPE;
    // vòng ngoài 12 đỉnh (đi sao cho pháp tuyến ngoài của onWall đúng): A..L
    const A = [xW, zS], Bv = [xPW, zS], Cv = [xPW, zSc], D = [xPE, zSc], E = [xPE, zS], F = [xE, zS],
      G = [xE, zN], H = [xPE, zN], I = [xPE, zNc], J = [xPW, zNc], K = [xPW, zN], L = [xW, zN];
    const ring = [A, Bv, Cv, D, E, F, G, H, I, J, K, L];

    // ---- MỘT MẶT ĐỨNG: tường có lỗ + cửa + mạch + trụ áp + ban công. bays: [{u, g?, up?, bal?}] ----
    const elev = (p0, p1, bays, { pil = [], corner = [true, true], seed = 0 } = {}) => {
      B.push(); const Lw = B.onWall(p0, p1);
      const holes = [], gH = [];
      for (const b of bays) {
        if (b.g) { const h = { u0: b.u - b.g.w / 2, u1: b.u + b.g.w / 2, v0: b.g.v0, v1: b.g.v1, arch: b.g.arch || false }; holes.push(h); gH.push(h); }
        if (b.up) holes.push({ u0: b.u - b.up.w / 2, u1: b.u + b.up.w / 2, v0: b.up.v0, v1: b.up.v1, arch: b.up.arch || false });
      }
      B.mat('stucco').color(C.wall); B.wall(Lw, Y.base, Y.top, holes, { depth: 0.5 });
      bays.forEach((b, i) => {
        if (b.g) windowUnit(B, b.u - b.g.w / 2, b.g.v0, b.g.w, b.g.v1 - b.g.v0, { arch: b.g.arch || false, depth: 0.5, kind: 'casement', frame: b.g.frame ?? 0.2, keystone: !!b.g.arch, lintel: !b.g.arch, sill: !b.g.door, frameColor: C.trim, shutterColor: C.shutter, glassColor: C.glass, seed: seed + i * 2 });
        if (b.g && b.g.shut) shutters(B, { u0: b.u - b.g.w / 2, u1: b.u + b.g.w / 2, v0: b.g.v0, v1: b.g.v1, arch: b.g.arch || false }, 0.5);
        if (b.up && b.up.shut) shutters(B, { u0: b.u - b.up.w / 2, u1: b.u + b.up.w / 2, v0: b.up.v0, v1: b.up.v1, arch: b.up.arch || false }, 0.45);
        if (b.up) windowUnit(B, b.u - b.up.w / 2, b.up.v0, b.up.w, b.up.v1 - b.up.v0, { arch: b.up.arch || false, depth: 0.45, kind: 'casement', frame: 0.16, lintel: true, sill: !b.bal, frameColor: C.trim, shutterColor: C.shutter, glassColor: C.glass, seed: seed + i * 2 + 1 });
        if (b.bal === 'full') balcony(B, b.u, b.up.w + 1.1, 0.85, Y.band + 0.62);
        else if (b.bal === 'small') balcony(B, b.u, b.up.w + 0.5, 0.42, b.up.v0 + 0.02, { side: false });
      });
      grooves(B, Lw, gH, Y.plinth, Y.band, 0.56);
      B.mat('stucco').color(C.trim);
      if (corner[0]) pilaster(B, 0.45, 0.9, Y.plinth, Y.arch, 0.16);
      if (corner[1]) pilaster(B, Lw - 0.45, 0.9, Y.plinth, Y.arch, 0.16);
      for (const u of pil) pilaster(B, u, 0.55, Y.band + 0.3, Y.arch, 0.12);
      B.pop();
      return Lw;
    };
    // kiểu lỗ cửa
    const archBig = { w: 2.2, v0: 1.35, v1: 7.2, arch: 'semi' };
    const archMid = { w: 2.0, v0: 1.45, v1: 7.0, arch: 'semi' };
    const doorMain = { w: 2.5, v0: 1.02, v1: 7.25, arch: 'semi', door: true, frame: 0.26 };
    const winPav = { w: 1.7, v0: Y.band + 0.66, v1: 12.55 };
    const winMid = { w: 1.5, v0: Y.band + 0.75, v1: 12.3 };
    const winShut = { w: 1.45, v0: Y.band + 0.75, v1: 12.2, shut: true };
    const winRearG = { w: 1.5, v0: 2.2, v1: 6.4, arch: 'seg', shut: true };

    // ---- MẶT NAM (ĐBP) ----
    elev(A, Bv, [{ u: pavW / 2, g: archBig, up: winPav, bal: 'full' }], { seed: 1 });
    elev(E, F, [{ u: pavE / 2, g: archBig, up: winPav, bal: 'full' }], { seed: 3 });
    const Lc = xPE - xPW, nb = 5, bw = Lc / nb, cBays = [], cPil = [];
    for (let i = 0; i < nb; i++) {
      const u = bw * (i + 0.5), mid = i === (nb - 1) / 2;
      cBays.push({ u, g: mid ? doorMain : archMid, up: winMid, bal: 'small' });
      if (i > 0) cPil.push(bw * i);
    }
    elev(Cv, D, cBays, { pil: cPil, corner: [false, false], seed: 11 });
    elev(Bv, Cv, [], { corner: [false, false] });
    elev(D, E, [], { corner: [false, false] });
    // ---- MẶT ĐÔNG / TÂY (28,8 m): gian khối góc + 3 gian giữa + gian góc bắc ----
    const side = (p0, p1, southAtStart, seed) => {
      const Ls = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), pv = Math.min(pavW, pavE), mids = 3, mw = (Ls - 2 * pv) / mids, bays = [], pil = [pv, Ls - pv];
      const uS = southAtStart ? pv / 2 : Ls - pv / 2, uN = southAtStart ? Ls - pv / 2 : pv / 2;
      bays.push({ u: uS, g: archBig, up: winPav, bal: 'small' });
      bays.push({ u: uN, g: archMid, up: winShut });
      for (let i = 0; i < mids; i++) bays.push({ u: pv + mw * (i + 0.5), g: archMid, up: winShut });
      for (let i = 1; i < mids; i++) pil.push(pv + mw * i);
      elev(p0, p1, bays, { pil, seed });
    };
    side(F, G, true, 21);    // đông: đi nam → bắc
    side(L, A, false, 31);   // tây: đi bắc → nam
    // ---- MẶT BẮC (sau) ----
    const rear = [];
    for (let i = 0; i < nb; i++) rear.push({ u: bw * (i + 0.5), g: winRearG, up: winShut });
    elev(I, J, rear, { corner: [false, false], seed: 41 });
    elev(G, H, [{ u: pavE / 2, g: winRearG, up: winShut }], { seed: 51 });
    elev(K, L, [{ u: pavW / 2, g: winRearG, up: winShut }], { seed: 53 });
    elev(H, I, [], { corner: [false, false] });
    elev(J, K, [], { corner: [false, false] });

    // ---- PHÀO / ĐAI / BỆ quanh thân (vòng kín lõm — mitre tự xử lý) ----
    B.mat('stucco').color(C.plinth); B.sweep(ring, PROFILE.plinth(2.1), { y: Y.base, closed: true });
    B.color(C.trim);
    B.sweep(ring, PROFILE.band(Y.bandS), { y: Y.band, closed: true });
    B.sweep(ring, PROFILE.band(1.15), { y: Y.arch, closed: true });
    B.sweep(ring, PROFILE.cornice(Y.cornS), { y: Y.corn, closed: true });
    if (HI) {   // hàng răng cưa (dentil) dưới phào — mặt nam + 2 mặt bên (mặt nhìn thấy từ phố)
      B.color(C.trim);
      for (const [p0, p1] of [[A, Bv], [Cv, D], [E, F], [F, G], [L, A]]) {
        B.push(); const Lw = B.onWall(p0, p1);
        for (let u = 0.35; u < Lw - 0.2; u += 0.42) B.box(u, Y.corn - 0.07, 0.11, 0.2, 0.14, 0.22, { skip: ['nz', 'top'] });
        B.pop();
      }
    }
    // mái bằng (thân giữa + 2 ô khối góc) — 'flat' gộp màu
    B.mat('flat').color(C.roofFlat); B.flatPoly(ring, Y.top - 0.02);

    // ---- LAN CAN MÁI: con tiện (nam + đông + tây), tường chắn đặc (bắc) ----
    const paraH = Y.para;
    balustrade(B, [Bv, Cv, D, E], Y.top, { h: paraH, pitch: 0.3, postEvery: 2.1, rail: 0.26, color: C.trim });
    balustrade(B, [F, G], Y.top, { h: paraH, pitch: 0.3, postEvery: 2.4, rail: 0.26, color: C.trim });
    balustrade(B, [L, A], Y.top, { h: paraH, pitch: 0.3, postEvery: 2.4, rail: 0.26, color: C.trim });
    B.mat('stucco').color(C.wall);
    for (const [p0, p1] of [[G, H], [H, I], [I, J], [J, K], [K, L]]) {
      B.push(); const Lw = B.onWall(p0, p1);
      B.box(Lw / 2, Y.top + paraH * 0.45, -0.1, Lw + 0.24, paraH * 0.9, 0.24, { skip: ['bottom'] });
      B.color(C.trim); B.box(Lw / 2, Y.top + paraH * 0.95, -0.1, Lw + 0.34, 0.12, 0.36, { skip: ['bottom'] }); B.color(C.wall);
      B.pop();
    }
    // bình trên trụ lan can các góc chính
    B.mat('stucco').color(C.trim);
    for (const [x, z] of [[F[0] - 0.15, F[1] - 0.15], [G[0] - 0.15, G[1] + 0.15], [L[0] + 0.15, L[1] + 0.15], [A[0] + 0.15, A[1] - 0.15], [Cv[0] + 0.15, Cv[1] - 0.15], [D[0] - 0.15, D[1] - 0.15]]) urn(B, x, z, Y.top + paraH, 1.0);

    // ---- 2 KHỐI GÓC NAM: đầu hồi tam giác + gác vuông + VÒM CHUÔNG gân ----
    const rise = 2.15;
    for (const [p0, p1, cx, pw] of [[A, Bv, (xW + xPW) / 2, pavW], [E, F, (xPE + xE) / 2, pavE]]) {
      B.push(); const Lw = B.onWall(p0, p1), y0 = Y.top, back = -1.1, sl = Math.atan2(rise, Lw / 2), rl = Math.hypot(Lw / 2, rise) + 0.35;
      B.mat('stucco').color(C.wall);
      B.poly([[0.25, y0, 0], [Lw - 0.25, y0, 0], [Lw / 2, y0 + rise - 0.12, 0]]);                         // mặt nhĩ (tympanum)
      B.poly([[Lw / 2, y0 + rise - 0.12, back], [Lw - 0.25, y0, back], [0.25, y0, back]]);
      B.mat('stucco').color(C.trim);
      for (const s of [-1, 1]) {   // phào xiên (raking cornice) 2 mái
        B.push().translate(Lw / 2 + s * Lw / 4 - s * 0.05, y0 + rise / 2 + 0.06, (back + 0.45) / 2).rotateZ(-s * sl);
        B.box(0, 0, 0, rl, 0.34, 0.45 - back, { skip: [] });
        B.box(0, 0.2, 0.06, rl, 0.08, 0.45 - back + 0.12, { skip: ['bottom'] });
        B.pop();
      }
      if (HI) { B.push().translate(Lw / 2, y0 + rise * 0.42, 0.0).rotateX(Math.PI / 2); B.lathe(0, 0, [[0.42, 0], [0.42, 0.08], [0.001, 0.08]], seg(12)); B.pop(); }   // huy hiệu tròn giữa nhĩ
      urn(B, 0.35, 0.05, y0, 1.05); urn(B, Lw - 0.35, 0.05, y0, 1.05); urn(B, Lw / 2, -0.25, y0 + rise + 0.05, 0.95);
      B.pop();
      // gác vuông đỡ vòm + phào gác
      const cz = zS - pw / 2, hs = 2.75;
      B.mat('stucco').color(C.wall); B.box2(cx - hs, Y.top - 0.05, cz - hs, cx + hs, Y.attic, cz + hs, { skip: ['bottom'] });
      B.color(C.trim);
      const sq = [[cx - hs, cz - hs], [cx + hs, cz - hs], [cx + hs, cz + hs], [cx - hs, cz + hs]];
      B.sweep(sq, PROFILE.cornice(0.75), { y: Y.attic - 0.32, closed: true });
      B.sweep(sq, PROFILE.plinth(0.6), { y: Y.top - 0.05, closed: true });
      // ô cửa tròn (oeil-de-boeuf) giữa mỗi mặt gác — viền trắng + nền tối
      if (HI) for (const [nx, nz] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
        B.push().translate(cx + nx * (hs + 0.02), (Y.top + Y.attic) / 2 - 0.1, cz + nz * (hs + 0.02)).rotateY(Math.atan2(nx, nz)).rotateX(Math.PI / 2);
        B.mat('flat').color(0x2a2724); B.lathe(0, 0, [[0.34, 0.012], [0.001, 0.012]], seg(12));
        B.mat('stucco').color(C.trim); B.lathe(0, 0, [[0.46, 0.0], [0.46, 0.08], [0.34, 0.08]], seg(12));
        B.pop();
      }
      // vòm chuông: thân trống thấp → mặt kẽm/đá đen → gân kẽm hẹp → vương miện + chóp
      const R = Y.domeR, y1 = Y.attic, n = seg(48);
      B.mat('stucco').color(C.trim);
      B.lathe(cx, cz, [[R * 1.12, y1], [R * 1.12, y1 + 0.16], [R * 1.04, y1 + 0.22], [R * 1.04, y1 + 0.42], [R * 1.1, y1 + 0.5], [R * 1.1, y1 + 0.58]], n);
      const yd = y1 + 0.58, H = Y.domeH;
      const prof = [[1.0, 0], [1.035, 0.1], [1.03, 0.32], [0.98, 0.56], [0.88, 0.75], [0.72, 0.89], [0.53, 0.975], [0.36, 1.0]].map(([r, h]) => [R * r, yd + H * h]);
      B.use('zinc', zincMaterial(), { tile: 1.8, raw: false }).color(C.slate); B.lathe(cx, cz, prof, n, { smooth: true });
      // Tám gân theo bản dựng mặt đứng hiện có; gờ kẽm 8–12 cm, cùng vật liệu vòm.
      // Không chia vòm thành những múi trắng xen xám như bạt lều.
      B.color(0x9ca6a8);
      ribs(B, cx, cz, prof, 8, (r) => 0.075 + 0.045 * r / R, 0.035);
      // ô cửa nhỏ (lucarne) chân vòm phía nam — khung trắng + kính tối
      if (HI) {
        B.push().translate(cx, yd + 0.55, cz + R * 1.03 - 0.06).rotateX(Math.PI / 2);
        B.mat('stucco').color(C.trim); B.lathe(0, 0, [[0.001, -0.02], [0.42, -0.02], [0.42, 0.14], [0.001, 0.14]], seg(10));
        B.mat('flat').color(0x302d2a); B.lathe(0, 0, [[0.3, 0.145], [0.001, 0.145]], seg(10));
        B.pop();
      }
      const yt = yd + H;
      B.mat('stucco').color(C.trim);
      B.lathe(cx, cz, [[R * 0.38, yt - 0.05], [R * 0.38, yt + 0.22], [R * 0.44, yt + 0.28], [R * 0.44, yt + 0.36], [R * 0.3, yt + 0.4]], seg(16), { cap: true });
      if (HI) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; B.lathe(cx + Math.cos(a) * R * 0.4, cz + Math.sin(a) * R * 0.4, [[0.07, yt + 0.36], [0.001, yt + 0.62]], 4, { facets: true }); }   // vương miện
      B.mat('flat').color(0x55585a);
      B.lathe(cx, cz, [[0.12, yt + 0.4], [0.16, yt + 0.55], [0.06, yt + 0.75], [0.11, yt + 0.85], [0.03, yt + 1.0], [0.001, yt + 1.35]], seg(8));
    }
    // ---- MÁI NGÓI ĐỎ 2 cánh (sau khối góc vòm, vệ tinh real_6) ----
    for (const [x0, x1, pw] of [[xW, xPW, pavW], [xPE, xE, pavE]]) hipRoof(B, x0 + 0.3, zN + 0.3, x1 - 0.3, zS - pw - 0.1, Y.top, { pitch: 0.52, over: 0, fascia: 0, color: C.tile });

    // ---- LỐI VÀO GIỮA: bậc + chiếu nghỉ ----
    const cX = (xPW + xPE) / 2;
    B.mat('stucco').color(C.stepC);
    B.box2(cX - 2.6, Y.base, zSc, cX + 2.6, Y.plinth, zSc + 1.3, { skip: ['bottom', 'nz'] });
    steps(B, cX, zSc + 1.3, Y.plinth - 0.15, 4.6, 6, { rise: 0.15, tread: 0.34, color: C.stepC, matKey: 'stucco' });
    B.mat('stucco').color(C.trim);
    for (const s of [-1, 1]) B.box2(cX + s * 2.6 - 0.25, Y.base, zSc, cX + s * 2.6 + 0.25, Y.plinth + 0.9, zSc + 3.3, { skip: ['bottom'] });   // má bậc

    // ---- BIỂN TÊN: chữ đỏ trên diềm thân giữa ----
    const S = k.builder({ night: { wash: 0.12, height: 25 } });
    S.use('sign', signLetters('BẢO TÀNG HẢI PHÒNG'));
    const sw = Math.min(11.5, Lc - 3), sy0 = Y.frieze + 0.08, sy1 = Y.corn - 0.06;
    S.quad([cX - sw / 2, sy0, zSc + 0.03], [cX + sw / 2, sy0, zSc + 0.03], [cX + sw / 2, sy1, zSc + 0.03], [cX - sw / 2, sy1, zSc + 0.03], [[0, 0], [1, 0], [1, 1], [0, 1]]);

    // ---- KHUÔN VIÊN: rào sắt (dò mép vỉa hè bằng roadNet; node/không có đường ⇒ số đo bản đồ) ----
    const probe = (x, z, dx, dz, maxD, def) => {
      for (let d = 1; d <= maxD; d += 0.25) { const [wx, wz] = k.toWorld(x + dx * d, z + dz * d); if (k.roadAt(wx, wz) > 0.02) return d - 0.45; }
      return def;
    };
    const dS = probe(cX, zS, 0, 1, 16, 11.2), dW = probe(xW, (zS + zN) / 2, -1, 0, 12, 5.4);
    const zF = zS + Math.max(6, dS), xF = xW - Math.max(3.5, dW), xFE = xE + 13, ch = 2.6, gw = 2.6;

    // ---- CÁNH PHỤ PHÍA TÂY (FIXER v1): nhà trắng 1 tầng cao, đầu TÂY cong (bow) có cửa vòm — ảnh pano_046 h045 (sau hàng rào, trái
    // khối góc vòm) + crop z046. Đúng footprint RB 14539 (Overture: 5,3 × 6,5 m sát mặt tây bảo tàng) mà trước đây citygen dựng thành
    // nhà ống 2 tầng cửa cuốn; TARGETS.baotang.site claim ô này TRƯỚC fabric. Kéo sát tường tây bảo tàng (khe 1,2 m trong ảnh là
    // khối nối); đỉnh cong lùi ≥ 0,6 m sau tuyến rào (rào chạy liền trước mặt cong như ảnh).
    const AXW = [[67.1, -481.3], [72.4, -481.2], [72.5, -487.7], [67.2, -487.8]].map(([x, z]) => k.toLocal(x, z));
    const aZ0 = Math.min(...AXW.map((p) => p[1])), aZ1 = Math.max(...AXW.map((p) => p[1]));
    const aR = (aZ1 - aZ0) / 2, aZc = (aZ0 + aZ1) / 2, aXext = Math.max(Math.min(...AXW.map((p) => p[0])), xF + 0.6), aXB = aXext + aR, AH = 8.3;
    {
      // đường bao (ngoài bên phải): mặt bắc (tây ← đông), bow 5 mặt (bắc → tây → nam), mặt nam (tây → đông)
      const nb = 5, path = [[xW + 0.02, aZ0], [aXB, aZ0]];
      for (let i = 1; i < nb; i++) { const ph = Math.PI / 2 - i * Math.PI / nb; path.push([aXB - aR * Math.cos(ph), aZc - aR * Math.sin(ph)]); }
      path.push([aXB, aZ1], [xW + 0.02, aZ1]);
      const archA = { w: 1.25, v0: 1.25, v1: 6.4, arch: 'semi' };
      for (let i = 0; i < path.length - 1; i++) {
        const p0 = path[i], p1 = path[i + 1];
        B.push(); const Lw = B.onWall(p0, p1);
        const win = Lw > 1.9 && (i >= 2 && i <= 4 || i === path.length - 2);
        const holes = win ? [{ u0: Lw / 2 - archA.w / 2, u1: Lw / 2 + archA.w / 2, v0: archA.v0, v1: archA.v1, arch: 'semi' }] : [];
        B.mat('stucco').color(C.annex); B.wall(Lw, Y.base, AH, holes, { depth: 0.4 });
        if (win) windowUnit(B, Lw / 2 - archA.w / 2, archA.v0, archA.w, archA.v1 - archA.v0, { arch: 'semi', depth: 0.4, kind: 'casement', frame: 0.16, keystone: true, sill: true, frameColor: C.annexTrim, glassColor: C.glass, seed: 61 + i });
        if (HI && i > 0 && i < path.length - 1) { B.mat('stucco').color(C.annexTrim); B.box(0, (Y.plinth + AH - 0.5) / 2, 0.06, 0.34, AH - 0.5 - Y.plinth, 0.12, { skip: ['nz', 'bottom'] }); }   // trụ áp ở mỗi gãy của bow
        B.pop();
      }
      B.mat('stucco').color(C.plinth); B.sweep(path, PROFILE.plinth(1.7), { y: Y.base, side: 1 });
      B.color(C.annexTrim); B.sweep(path, PROFILE.band(1.0), { y: 6.95, side: 1 }); B.sweep(path, PROFILE.cornice(1.25), { y: AH - 0.5, side: 1 });
      B.mat('flat').color(C.roofFlat); B.flatPoly(path.slice().reverse(), AH - 0.02);
      balustrade(B, path, AH, { h: 0.85, pitch: 0.3, postEvery: 2.0, rail: 0.22, color: C.annexTrim });
      k.solid([...path], AH + 0.8);
    }
    // rào: bệ vữa thấp + gờ trắng, song sắt (tấm cắt), cột sắt mảnh + chóp giáo mỗi 2,4 m, trụ vữa thấp mỗi 4 cột (pano_161/394)
    // song sắt: HI = thanh hình học 'flat' (0 call) + 2 đai ngang; LO = tấm cắt alpha (dùng chung call với lan can con tiện TIER 1)
    const bars = (a, b, y0, y1) => {
      const Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      if (!HI) { B.mat('cutout').color(C.iron); const U = Ls / 0.6; B.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], [[0, 0.51], [U, 0.51], [U, 0.99], [0, 0.99]]); return; }
      B.mat('flat').color(C.iron);
      const n = Math.max(2, Math.round(Ls / 0.14));
      for (let q = 1; q < n; q++) { const t = q / n; B.box(a[0] + (b[0] - a[0]) * t, (y0 + y1) / 2, a[1] + (b[1] - a[1]) * t, 0.022, y1 - y0, 0.022, { ry, skip: ['top', 'bottom'] }); }
      for (const yy of [y0 + (y1 - y0) * 0.68, y0 + (y1 - y0) * 0.78]) B.box((a[0] + b[0]) / 2, yy, (a[1] + b[1]) / 2, Ls, 0.035, 0.03, { ry });
    };
    const fence = (path) => {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1], Ls = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Ls < 0.3) continue;
        const ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, ph = 0.55, ft = 2.05;
        B.mat('stucco').color(C.pierC); B.box(mx, ph / 2, mz, Ls, ph, 0.42, { ry, skip: ['bottom'] });
        B.color(C.trim); B.box(mx, ph + 0.04, mz, Ls + 0.04, 0.08, 0.5, { ry, skip: ['bottom'] });
        bars(a, b, ph + 0.08, ft);
        B.mat('flat').color(C.iron);
        B.box(mx, ft - 0.03, mz, Ls, 0.05, 0.05, { ry }); B.box(mx, ph + 0.16, mz, Ls, 0.04, 0.04, { ry });
        const np = Math.max(1, Math.round(Ls / 2.4));
        for (let q = 0; q <= np; q++) {
          if (q === np && i < path.length - 2) continue;   // đỉnh nối: cột của đoạn sau
          const t = q / np, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, big = q % 4 === 0 || q === np;
          if (big) { B.mat('stucco').color(C.pierC); B.box(x, (ph + 0.42) / 2, z, 0.52, ph + 0.42, 0.56, { ry, skip: ['bottom'] }); B.color(C.trim); B.box(x, ph + 0.46, z, 0.6, 0.08, 0.64, { ry, skip: ['bottom'] }); }
          B.mat('flat').color(C.iron); B.box(x, (ph + ft + 0.3) / 2, z, 0.08, ft + 0.3 - ph, 0.08, { ry, skip: ['bottom'] });
          if (HI) B.lathe(x, z, [[0.07, ft + 0.3], [0.09, ft + 0.36], [0.001, ft + 0.58]], 4, { facets: true });
        }
      }
    };
    fence([[cX + gw + 0.55, zF], [xFE, zF]]);
    fence([[xF, zN + 1.5], [xF, zF - ch], [xF + ch, zF], [cX - gw - 0.55, zF]]);
    // cổng chính (giữa ĐBP): 2 cột cổng sắt cao trên đế vữa + 2 cánh song sắt + vòm cuốn sắt
    for (const s of [-1, 1]) {
      const x = cX + s * (gw + 0.3);
      B.mat('stucco').color(C.pierC); pier(B, x, zF, 0, 1.0, { w: 0.7, capH: 0.14, baseH: 0.2 });
      B.mat('flat').color(C.iron); B.box(x, 2.0, zF, 0.22, 2.0, 0.22, { skip: ['bottom'] });
      B.lathe(x, zF, [[0.17, 3.0], [0.2, 3.08], [0.12, 3.2], [0.16, 3.35], [0.001, 3.65]], seg(8));
    }
    for (const s of [-1, 1]) bars([cX + s * 0.02, zF], [cX + s * gw, zF], 0.1, 2.35);
    B.mat('flat').color(C.iron); B.box(cX, 2.38, zF, gw * 2, 0.07, 0.06); B.box(cX, 0.14, zF, gw * 2, 0.06, 0.06);
    { const arc = []; for (let i = 0; i <= 12; i++) { const t = i / 12; arc.push([cX - gw + 2 * gw * t, 2.4 + Math.sin(t * Math.PI) * 0.55, zF]); } B.tube(arc, 0.035, 4); }

    // ---- NỀN SÂN: lát + 2 thảm cỏ + bờ cây thấp sau rào (đặt trên mặt lô, dưới vỉa hè 0,25 m) ----
    const yG = 0.07;
    B.mat('flat').color(C.paving);
    B.flatPoly([[xF, zN - 1], [xFE, zN - 1], [xFE, zF], [xF + ch, zF], [xF, zF - ch]], yG, { holes: [ring.slice().reverse()] });
    B.color(C.path); B.flatPoly([[cX - 2.4, zSc + 3.3], [cX + 2.4, zSc + 3.3], [cX + 2.4, zF], [cX - 2.4, zF]], yG + 0.015);
    for (const s of [-1, 1]) {
      const xa = cX + s * 3.4, xb = s < 0 ? xPW + 0.6 : xPE - 0.6, z0 = zSc + 1.8, z1 = zF - 1.6;
      B.color(C.lawn); B.flatPoly([[Math.min(xa, xb), z0], [Math.max(xa, xb), z0], [Math.max(xa, xb), z1], [Math.min(xa, xb), z1]], yG + 0.03);
    }
    B.color(C.hedge);
    B.box2(xF + ch + 0.4, 0, zF - 1.25, cX - gw - 1.0, 0.75, zF - 0.45, { skip: ['bottom'] });
    B.box2(cX + gw + 1.0, 0, zF - 1.25, xFE - 0.6, 0.75, zF - 0.45, { skip: ['bottom'] });

    // ---- cây cau sát mặt tây (pano_394) ----
    k.plant('cau', xW - 2.0, Math.min(zS - 9.5, aZ0 - 2.2), { h: 13 });
    k.plant('cau', xW - 2.2, Math.min(zS - 14.5, aZ0 - 7.2), { h: 14 });

    // ---- VA CHẠM: thân + bậc ----
    k.solid(ring, Y.top + Y.para);
    k.solid([[cX - 2.9, zSc], [cX + 2.9, zSc], [cX + 2.9, zSc + 3.3], [cX - 2.9, zSc + 3.3]], Y.plinth);
    // biển địa danh (landmarks.js, dựng SAU hook): mặc định đứng giữa lối cổng chính ĐBP → dời sang thảm cỏ tây cạnh lối đi
    const sgW = k.toWorld(cX - 4.4, zF - 2.4);
    return { entrance: { point: k.toWorld(cX, zF), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: Dien Bien Phu gate */ signMove: { museum: [+sgW[0].toFixed(2), +sgW[1].toFixed(2)] }, annex: { r: +aR.toFixed(2), h: AH }, domes: 2, fence: { zF: +zF.toFixed(1), xF: +xF.toFixed(1), dS: +dS.toFixed(2), dW: +dW.toFixed(2) } };
  },
};
