// js/lm/nhnn.js — NGÂN HÀNG NHÀ NƯỚC chi nhánh Hải Phòng (góc Cù Chính Lan × Nguyễn Tri Phương × Bến Bính; ngân hàng Pháp cũ, tân
// cổ điển ốp granit) — ĐỢT 2: THAY HẲN assets/nhnn.glb (302 k tam giác).
// Khung = khung GLB cũ (world.lmFit.nhnn: θ −1,1118, tâm LM_CENTROID + (2, 1)); local +Z = mặt Cù Chính Lan (TN 244°), +X = mặt
// Nguyễn Tri Phương, −Z = Bến Bính. Số đo: hộp GLB 51,5 × 19,8 × 45,3 m (ngang × cao × sâu), footprint LM_POLY.nhnn trong khung GLB
// x −29…28, z −22,5…+25 (OSM 4 đỉnh thô, gồm cả sân trước) ⇒ thân 51 × 41,5 m, cao tới đỉnh attic ≈ 19 m (= hộp GLB).
// Đọc ảnh (chỉ đọc số/hình, không dán ảnh): pano_064_h000 (góc +X+Z, 12 m), pano_066_h045 (mặt +Z), pano_063_h270 / pano_080_h225
// (mặt sau −Z), pano_438_h135 (góc −X+Z):
//  · ốp ĐÁ GRANIT xám trắng xếp khối (mạch mảnh), tầng đế kẻ mạch ngang có cửa sổ thấp song sắt; 2 tầng trên cửa cao CHỚP XANH LÁ
//    đóng, tầng 1 có lan can con tiện trong lòng cửa + mũ cửa (gờ + 2 công-xon), tầng 2 có ban công con tiện;
//  · KHỐI GÓC nhô (pavilion) ở các góc: tầng 2 cửa đôi kẹp cột tròn áp tường + ban công liền; gờ đai mỗi tầng, phào đầu tường nặng có
//    công-xon, attic trên khối góc;
//  · mặt +Z: giữa lùi 1,2 m, BAN CÔNG CON TIỆN LIỀN suốt tầng 1, lan can con tiện mái; mặt +X: giữa lùi có HIÊN CỘT ĐÔI trên bệ cao +
//    bậc thềm lớn + 2 cây cau (GLB cũ đặt hiên cột vào sân chữ U quay ra Cù Chính Lan — ảnh thật: hiên cột ở mặt Nguyễn Tri Phương);
//  · mặt sau: khối giữa nhô + ban công trên công-xon; rào: mặt trước bệ đá cao + song sắt xanh đậm, mặt sau trụ vàng kem + song đen;
//  · sân trong (giếng trời) giữa khối — GLB cũ và vệ tinh: nhìn từ trên thấy mái bằng xám bao quanh sân.
// A11: 5 mesh/material (đá, vữa, màu, kính, atlas relief/chữ). Con tiện/khung cửa/răng phào là cards,
// tay vịn và phào chính vẫn có thể tích; ≤45k/16k tam giác TIER3/1, 0 JS mỗi khung sau khi hiện.
import * as THREE from 'three';
import { HI, seg, balustrade as kitBalustrade, column, colonnade, steps, pier, PROFILE, rng, hashStr } from './kit.js';
import { facadeWindow, facadeWall, facadeLedge, budgetMouldings } from './ga.js';
import { LITE } from '../device.js';
import { budgetLatheProfile } from './lathe_profile.js';

// ---- màu (sRGB) theo pano_064/066/063 ----
const C = {
  wall: 0xf1f0eb,      // granit xám trắng (nắng) — map đá xếp khối xám nhạt nhân vào
  base: 0xe7e5df,      // tầng đế đậm hơn chút
  quoin: 0xf7f6f2,     // dải góc khối nhô
  trim: 0xf6f5f1,      // gờ/khung/mũ cửa/cột
  groove: 0x9d9a92,    // mạch ngang tầng đế
  shutter: 0x6c9e6f,   // chớp xanh lá (ảnh: xanh lá vừa)
  glass: 0x6b7c86, door: 0x3b4a48,
  roof: 0x8f8d88, coping: 0xd9d7d0,
  fencePlinth: 0xc4c0b4, iron: 0x2b4a3a, ironBlack: 0x26282a, cream: 0xe8d6a2,
  paving: 0xc4bfb3, step: 0xd2cfc6,
};
// ---- cao độ (m trên cốt nền) ----
const H = { base: -0.4, pod: 1.6, b1: 4.4, f1: 10.2, fr: 15.4, corn: 16.0, top: 16.84, para: 0.9, attic: 18.5 };
// ---- mặt bằng (khung GLB) ----
const XW = -25.5, XE = 25.5, ZF = 19.5, ZFC = 17.7, ZB = -22, ZBP = -23, XC = 24.3, PW = 10, PZ0 = 9.5, PZ1 = -12, RB = 7;
const COURT = [[13, 7], [-13, 7], [-13, -10], [13, -10]];   // giếng trời (đi ngược vòng ngoài ⇒ tường quay VÀO sân)
// Vòng ngoài dùng chung cho mặt đứng, mái và kế hoạch mép mái (chỉ số 0..15).
const RING = [
  [XW, ZF], [XW + PW, ZF], [XW + PW, ZFC], [XE - PW, ZFC], [XE - PW, ZF], [XE, ZF],
  [XE, PZ0], [XC, PZ0], [XC, PZ1], [XE, PZ1], [XE, ZB],
  [RB, ZB], [RB, ZBP], [-RB, ZBP], [-RB, ZB], [XW, ZB],
];
const KIND = ['pav', 'plain', 'front', 'plain', 'pav', 'pav', 'plain', 'porch', 'plain', 'pav', 'row', 'plain', 'rear', 'plain', 'row', 'side'];

// E8: lan can chạy cả hai mặt bên và vòng qua khối giữa Bến Bính.
// Phần 10 m dưới attic góc vẫn đặc; không vẽ con tiện xuyên khối attic.
// Trả bản sao trong khung local, chưa lùi 15 cm, để builder và QA dùng cùng kế hoạch.
export function roofEdgePlan() {
  return RING.flatMap((a, idx) => {
    const b = RING[(idx + 1) % RING.length], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const span = idx === 15 ? [PW, L - PW] : idx === 10 ? [PW, L] : idx === 14 ? [0, L - PW]
      : [2, 7, 11, 12, 13].includes(idx) ? [0, L] : null;
    const part = (from, to, type) => ({ idx, kind: KIND[idx], type, length: to - from,
      a: [a[0] + dx * from / L, a[1] + dz * from / L], b: [a[0] + dx * to / L, a[1] + dz * to / L] });
    if (!span) return [part(0, L, 'parapet')];
    const [from, to] = span, parts = [];
    if (from > 0) parts.push(part(0, from, 'parapet'));
    parts.push(part(from, to, 'balustrade'));
    if (to < L) parts.push(part(to, L, 'parapet'));
    return parts;
  });
}

// đá xếp khối: hàng 0,45 m, viên 0,9 m so le, sắc độ từng viên, mạch mảnh — tile 3,6 m (512 px)
let _ashlar = null;
function ashlarMat() {
  if (_ashlar) return _ashlar;
  const S = 512, q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = cv.height = S * q;
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  const r = rng(hashStr('nn_ashlar')), rows = 8, cols = 4, rh = S / rows, cw = S / cols;
  g.fillStyle = 'rgb(168,166,160)'; g.fillRect(0, 0, S, S);
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * cw + ((j & 1) ? cw / 2 : 0), y = j * rh, v = 236 + (r() - 0.5) * 22, w = r() < 0.12 ? 0.94 : 1;
    g.fillStyle = `rgb(${v * w | 0},${(v - 1) * w | 0},${(v - 4) * w | 0})`; g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
    const gr = g.createLinearGradient(0, y, 0, y + rh); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(1, 'rgba(0,0,0,0.07)');
    g.fillStyle = gr; g.fillRect(x + 1.5, y + 1.5, cw - 3, rh - 3);
  }
  for (let i = 0; i < 14000; i++) { const t = r(); g.fillStyle = t < 0.5 ? 'rgba(120,118,112,0.22)' : 'rgba(255,255,255,0.25)'; g.fillRect(r() * S, r() * S, 1.5, 1.5); }
  for (let i = 0; i < 40; i++) {   // vệt mưa mờ
    const x = r() * S, y = r() * S * 0.7, L = 30 + r() * 140, gr = g.createLinearGradient(0, y, 0, y + L);
    gr.addColorStop(0, 'rgba(110,110,105,0.10)'); gr.addColorStop(1, 'rgba(110,110,105,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, L);
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  _ashlar = new THREE.MeshLambertMaterial({ vertexColors: true, map: t }); _ashlar.name = 'lm_nn_ashlar';
  return _ashlar;
}
// chữ nổi trên diềm hiên cột (tên CHÍNH THỨC công trình công cộng — luật §1), nền trong suốt
let _sign = null;
function signLetters(text = 'NGÂN HÀNG NHÀ NƯỚC') {
  if (_sign) return _sign;
  const w = 2048, h = 128, q = LITE ? 0.5 : 1, cv = document.createElement('canvas');
  cv.width = w * q; cv.height = 512 * q;
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  let fs = 84; const font = () => `bold ${fs}px "Times New Roman", Georgia, serif`; g.font = font();
  while (g.measureText(text).width > w * 0.94 && fs > 10) { fs -= 2; g.font = font(); }
  const m = g.measureText(text), y = (h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
  g.textAlign = 'center';
  g.fillStyle = 'rgba(60,58,52,0.55)'; g.fillText(text, w / 2 + 2, y + 3);
  g.fillStyle = '#c9a54e'; g.fillText(text, w / 2, y);
  // Cùng atlas với chữ: con tiện, chớp, răng phào, song sắt. RGB có bóng cạnh,
  // nhưng vẫn nhận ánh sáng Lambert; trụ/tay vịn/reveal giữ hình khối thật.
  const top = 144, bottom = 496, hh = bottom - top;
  g.save(); g.translate(0, top);
  for (const cx of [64, 192]) {
    const gr = g.createLinearGradient(cx - 35, 0, cx + 35, 0);
    gr.addColorStop(0, '#8d8d89'); gr.addColorStop(0.28, '#fafaf6'); gr.addColorStop(0.58, '#e8e8e2'); gr.addColorStop(1, '#a1a19a');
    g.fillStyle = gr; g.beginPath(); g.moveTo(cx - 20, hh); g.lineTo(cx + 20, hh);
    g.lineTo(cx + 18, hh * 0.88); g.bezierCurveTo(cx + 38, hh * 0.64, cx + 23, hh * 0.35, cx + 11, hh * 0.22);
    g.lineTo(cx + 21, hh * 0.11); g.lineTo(cx + 21, 0); g.lineTo(cx - 21, 0); g.lineTo(cx - 21, hh * 0.11);
    g.lineTo(cx - 11, hh * 0.22); g.bezierCurveTo(cx - 23, hh * 0.35, cx - 38, hh * 0.64, cx - 18, hh * 0.88); g.closePath(); g.fill();
  }
  for (let i = 0; i < 52; i++) {
    const y0 = i * hh / 52, gr = g.createLinearGradient(0, y0, 0, y0 + hh / 52);
    gr.addColorStop(0, '#fafafa'); gr.addColorStop(0.62, '#cdcdcd'); gr.addColorStop(1, '#5f5f5f');
    g.fillStyle = gr; g.fillRect(256, y0, 256, hh / 52);
  }
  g.fillStyle = '#d9d9d3'; g.fillRect(256, 0, 7, hh); g.fillRect(505, 0, 7, hh); g.fillRect(381, 0, 6, hh);
  g.fillStyle = '#7c7c76'; g.fillRect(388, 0, 3, hh);
  const frame = g.createLinearGradient(512, 0, 768, 0); frame.addColorStop(0, '#babbb5'); frame.addColorStop(.1, '#f0f0e9'); frame.addColorStop(.87, '#ecece6'); frame.addColorStop(1, '#999b94');
  g.fillStyle=frame;g.fillRect(512,0,23,hh);g.fillRect(745,0,23,hh);g.fillRect(512,0,256,15);
  g.fillStyle='#aaa99f';g.fillRect(535,15,3,hh-15);g.fillRect(535,15,210,3);
  const post=g.createLinearGradient(1280,0,1536,0);post.addColorStop(0,'#a8a99f');post.addColorStop(.25,'#eeeee8');post.addColorStop(.7,'#dfdfd8');post.addColorStop(1,'#b4b5ab');
  g.fillStyle=post;g.fillRect(1280,0,256,hh);
  const dent = g.createLinearGradient(848, 0, 914, 0); dent.addColorStop(0, '#f8f8f3'); dent.addColorStop(.45, '#d2d2cd'); dent.addColorStop(1, '#6d6d67');
  g.fillStyle = dent; g.fillRect(848, 0, 66, hh * .8); g.fillStyle = '#5b5b55'; g.fillRect(848, hh * .8, 66, hh * .2);   // bóng đổ sâu dưới răng phào
  for (let i = 0; i < 5; i++) { const x = 1024 + (i + .5) * 256 / 5; g.fillStyle = '#a6aaa6'; g.fillRect(x - 5, 0, 10, hh); g.fillStyle = '#eeeeea'; g.fillRect(x - 5, 0, 3, hh); }
  g.fillStyle = '#c4c8c4'; g.fillRect(1024, hh * .48, 256, 8);
  g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  _sign = new THREE.MeshLambertMaterial({ map: t, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide }); _sign.name = 'lm_nn_detail';
  return _sign;
}

const detailUV = (slot, u1 = 1) => [[slot / 8, 16 / 512], [(slot + u1) / 8, 16 / 512], [(slot + u1) / 8, 368 / 512], [slot / 8, 368 / 512]];
function detailStrip(B, a, b, y0, y1, slot, pitch, color) {
  B.use('nn_detail', signLetters()).color(color);
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / pitch));
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0;
    const x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
    B.quad([x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0], detailUV(slot));
  }
}
function balustrade(B, path, y, opt) {
  const quad = B.quad, box = B.box;
  B.box = function(x,y,z,w,h,d,{ry=0}={}) {
    const key=this.mk,color=this.c;
    this.push().translate(x,y,z).rotateY(ry);this.use('nn_detail',signLetters());
    quad.call(this,[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0],detailUV(5));
    quad.call(this,[0,-h/2,d/2],[0,-h/2,-d/2],[0,h/2,-d/2],[0,h/2,d/2],detailUV(5));
    this.pop().mat(key);this.c=color;return this;
  };
  B.quad = function(a, b, c, d, uv) {
    if (this.mk !== 'cutout') return quad.call(this, a, b, c, d, uv);
    detailStrip(this, [a[0], a[2]], [b[0], b[2]], a[1], c[1], 0, (opt.pitch || .3) * 2, opt.color);
    this.mat('cutout'); return this;
  };
  try { kitBalustrade(B, path, y, { ...opt, geom: false }); } finally { B.quad = quad; B.box = box; }
}
function windowUnit(B, u, v, w, h, opt) {
  const fill = B.flatPolyZ, key = B.mk, color = B.c;
  B.flatPolyZ = function(P, z) {
    if (this.mk !== 'louvre') return fill.call(this, P, z);
    this.use('nn_detail', signLetters());
    this.quad([u, v, z], [u + w, v, z], [u + w, v + h, z], [u, v + h, z], detailUV(1));
    return this;
  };
  try {
    const frame=opt.frame??.14;
    facadeWindow(B, u, v, w, h, { ...opt, frameCard: !opt.arch, surface: opt.kind === 'shutterClosed' });
    if(frame>0&&!opt.arch){B.use('nn_detail',signLetters()).color(opt.frameColor);
      B.quad([u-frame,v,.05],[u+w+frame,v,.05],[u+w+frame,v+h+frame,.05],[u-frame,v+h+frame,.05],detailUV(2));}
    B.mat(key); B.c=color; return B;
  } finally { B.flatPolyZ = fill; }
}

export default {
  build(k) {
    const fit = k.world.lmFit && k.world.lmFit.nhnn;
    if (fit) k.frame(fit.cx, fit.cz, fit.th); else k.frameOBB({ long: true });
    const B = k.builder();
    budgetMouldings(B);
    const lathe = B.lathe;
    B.lathe = function(x, z, profile, n, opt) {
      if (profile.length === 5 && profile[4][1] - profile[0][1] > 2) profile = [profile[0], profile[2], profile[4]];
      else if (profile.length === 5 && profile[4][1] - profile[0][1] < .3) profile = [profile[0], profile[3], profile[4]];
      return lathe.call(this, x, z, budgetLatheProfile(profile, HI ? .03 : .05), Math.min(n, HI ? 8 : 5), opt);
    };
    B.use('nn_ashlar', ashlarMat(), { tile: 3.6, raw: false });
    const ASH = 'nn_ashlar';

    // vòng ngoài (người ngoài thấy p0 bên TRÁI): +Z trái→phải, +X trước→sau, −Z phải→trái, −X sau→trước
    const ring = RING;
    // kiểu mặt từng cạnh: pav (khối góc) · plain (mặt hồi ngắn) · row (hàng gian thường) · front (giữa +Z) · porch (giữa +X) · rear (khối giữa sau)

    // ---- chi tiết nhỏ ----
    const hood = (u, w, v) => {   // mũ cửa tầng 1: gờ ngang + 2 công-xon
      B.mat('stucco').color(C.trim);
      facadeLedge(B, u, v + .26, .2, w + .7, .2, .4);
      facadeLedge(B, u, v + .12, .13, w + .45, .1, .26);
      if (HI) for (const s of [-1, 1]) B.box(u + s * (w / 2 + 0.22), v - 0.12, 0.12, 0.16, 0.42, 0.24, { skip: ['nz', 'top'] });
    };
    const balconette = (u, w, v, d = 0.32) => {   // lan can con tiện trong lòng cửa + bậu đá
      B.mat('stucco').color(C.trim);
      B.box(u, v - 0.08, d / 2, w + 0.55, 0.16, d + 0.05, { skip: ['nz'] });
      balustrade(B, [[u - w / 2 - 0.18, d - 0.08], [u + w / 2 + 0.18, d - 0.08]], v, { h: 0.78, pitch: 0.24, postEvery: 9, rail: 0.14, color: C.trim });
    };
    const balcony = (u0, u1, v, d, { brackets = HI } = {}) => {   // ban công liền: sàn + công-xon + lan can
      B.mat('stucco').color(C.trim);
      B.box((u0 + u1) / 2, v - 0.1, d / 2, u1 - u0, 0.2, d, { skip: ['nz'] });
      if (brackets) for (let u = u0 + 0.4; u <= u1 - 0.3; u += 1.6) B.box(u, v - 0.5, d * 0.4, 0.2, 0.6, d * 0.8, { skip: ['nz', 'top'] });
      balustrade(B, [[u0 + 0.1, 0.02], [u0 + 0.1, d - 0.12], [u1 - 0.1, d - 0.12], [u1 - 0.1, 0.02]], v, { h: 0.9, pitch: 0.27, postEvery: 2.4, rail: 0.18, color: C.trim });
    };
    const grooves = (L, holes) => {   // mạch ngang tầng đế (rusticated), cắt quanh lỗ
      if (!HI) return;
      B.mat('flat').color(C.groove);
      for (let y = 0.95; y < H.b1 - 0.3; y += 0.5) {
        let iv = [[0.05, L - 0.05]];
        for (const h of holes) {
          if (y < h.v0 - 0.2 || y > h.v1 + 0.2) continue;
          const a = h.u0 - 0.22, b = h.u1 + 0.22, nv = [];
          for (const [p, q] of iv) { if (b <= p || a >= q) nv.push([p, q]); else { if (a > p) nv.push([p, a]); if (b < q) nv.push([b, q]); } }
          iv = nv;
        }
        for (const [a, b] of iv) if (b - a > 0.2) B.quad([a, y, 0.02], [b, y, 0.02], [b, y + 0.045, 0.02], [a, y + 0.045, 0.02]);
      }
    };
    const shut = (u, w, v0, v1, seed) => windowUnit(B, u - w / 2, v0, w, v1 - v0, { depth: 0.35, kind: 'shutterClosed', frame: 0.16, frameColor: C.trim, sill: true, shutterColor: C.shutter, seed });
    const glaz = (u, w, v0, v1, o = {}) => windowUnit(B, u - w / 2, v0, w, v1 - v0, { depth: 0.35, kind: 'casement', frame: 0.14, frameColor: C.trim, sill: true, glassColor: C.glass, ...o });
    // song sắt cửa tầng đế (flat, gộp màu)
    const grille = (u, w, v0, v1) => detailStrip(B, [u - w / 2, -0.15], [u + w / 2, -0.15], v0, v1, 4, 0.8, C.ironBlack);

    // ---- MỘT MẶT ĐỨNG ----
    const elev = (p0, p1, kind, seed) => {
      B.push(); const L = B.onWall(p0, p1);
      const holes = [], todo = [];
      const G = { w: 1.2, v0: 1.25, v1: 2.95 }, F1 = { w: 1.6, v0: 5.25, v1: 9.2 }, F2 = { w: 1.65, v0: 11.05, v1: 14.65 };
      const addH = (u, w, v0, v1, arch = false) => { const h = { u0: u - w / 2, u1: u + w / 2, v0, v1, arch, surface: v0 > H.b1 && !arch }; holes.push(h); return h; };
      let n = 0;
      if (kind === 'pav') {
        n = 2; const bw = L / n;
        for (let i = 0; i < n; i++) {
          const u = bw * (i + 0.5);
          addH(u, G.w, G.v0, G.v1); addH(u, 1.9, F1.v0, F1.v1); addH(u, 1.7, F2.v0, F2.v1);
          todo.push(() => { glaz(u, G.w, G.v0, G.v1, { frame: 0.1 }); grille(u, G.w, G.v0, G.v1); shut(u, 1.9, F1.v0, F1.v1, seed + i); balconette(u, 1.9, F1.v0); hood(u, 1.9, F1.v1); shut(u, 1.7, F2.v0, F2.v1, seed + i + 7); });
        }
        todo.push(() => {   // tầng 2: cột tròn áp tường kẹp 2 cửa + ban công liền
          balcony(0.5, L - 0.5, F2.v0 - 0.15, 0.75, { brackets: false });
          B.mat('stucco').color(C.trim);
          for (const u of [L * 0.06 + 0.35, L / 2, L * 0.94 - 0.35]) column(B, u, 0.32, F2.v0 - 0.15, H.fr - (F2.v0 - 0.15), { r: 0.24, order: 'tuscan', n: seg(10) });
          // dải góc (quoin) 2 mép khối nhô
          B.mat(ASH).color(C.quoin);
          for (const u of [0.45, L - 0.45]) B.box(u, (H.base + H.f1) / 2, 0.07, 0.9, H.f1 - H.base, 0.14, { skip: ['nz', 'bottom'] });
        });
      } else if (kind === 'plain') {
        n = 0;
      } else {   // row / front / rear / side
        n = Math.max(1, Math.round(L / (kind === 'side' ? 3.75 : 3.5))); const bw = L / n;
        for (let i = 0; i < n; i++) {
          const u = bw * (i + 0.5), wide = kind === 'front';
          const w1 = wide ? 1.95 : 1.75;
          addH(u, G.w, G.v0, G.v1); addH(u, w1, F1.v0, F1.v1); addH(u, F2.w, F2.v0, F2.v1);
          todo.push(() => {
            glaz(u, G.w, G.v0, G.v1, { frame: 0.1 }); grille(u, G.w, G.v0, G.v1);
            shut(u, w1, F1.v0, F1.v1, seed + i); hood(u, w1, F1.v1); shut(u, F2.w, F2.v0, F2.v1, seed + i + 11);
            if (kind === 'row' || kind === 'side') balconette(u, w1, F1.v0);
            if (kind === 'front' || kind === 'rear') { B.mat('stucco').color(C.trim); B.box(u, F2.v0 - 0.06, 0.12, F2.w + 0.4, 0.12, 0.26, { skip: ['nz'] }); }
          });
        }
        if (kind === 'front') todo.push(() => balcony(0.3, L - 0.3, F1.v0 - 0.12, 1.1));
        if (kind === 'rear') todo.push(() => balcony(0.6, L - 0.6, F1.v0 - 0.12, 1.2));
      }
      // tường: đế (đậm) + thân — 2 dải để màu đế khác
      B.mat(ASH).color(C.base); facadeWall(B, L, H.base, H.b1, holes.filter((h) => h.v1 <= H.b1 + 0.01), { depth: 0.35 });
      const up = holes.filter((h) => h.v1 > H.b1 + 0.01);
      B.mat(ASH).color(C.wall); facadeWall(B, L, H.b1, H.top, up, { depth: 0.35 });
      grooves(L, holes);
      for (const f of todo) f();
      // công-xon dưới phào (mặt nhìn từ phố)
      if (HI && kind !== 'plain') { B.mat('stucco').color(C.trim); for (let u = 0.35; u < L - 0.2; u += 0.7) detailStrip(B, [u - .35, .4], [u + .35, .4], H.corn - .36, H.corn - .04, 3, .7, C.trim); }
      B.pop();
      return L;
    };
    // cạnh 'porch' có cửa vòm từ cốt bệ 1,6 (< mép đế 4,4) ⇒ dựng riêng: tường đế 1 dải từ base tới top
    const elevPorch = (p0, p1, seed) => {
      B.push(); const L = B.onWall(p0, p1), n = 5, bw = L / n, holes = [];
      for (let i = 0; i < n; i++) { const u = bw * (i + 0.5); holes.push({ u0: u - 1.05, u1: u + 1.05, v0: H.pod, v1: 6.3, arch: 'semi' }, { u0: u - 0.7, u1: u + 0.7, v0: 7.1, v1: 9.4, surface: true }, { u0: u - 0.75, u1: u + 0.75, v0: 11.25, v1: 14.65, surface: true }); }
      B.mat(ASH).color(C.wall); facadeWall(B, L, H.base, H.top, holes, { depth: 0.35 });
      for (let i = 0; i < n; i++) {
        const u = bw * (i + 0.5);
        glaz(u, 2.1, H.pod, 6.3, { arch: 'semi', glassColor: C.door, sill: false, keystone: true, frame: 0.2, seed: seed + i });
        shut(u, 1.4, 7.1, 9.4, seed + i + 3); shut(u, 1.5, 11.25, 14.65, seed + i + 9);
      }
      if (HI) { B.mat('stucco').color(C.trim); for (let u = 0.35; u < L - 0.2; u += 0.7) detailStrip(B, [u - .35, .4], [u + .35, .4], H.corn - .36, H.corn - .04, 3, .7, C.trim); }
      B.pop();
      return L;
    };
    for (let i = 0; i < ring.length; i++) {
      const p0 = ring[i], p1 = ring[(i + 1) % ring.length];
      if (KIND[i] === 'porch') elevPorch(p0, p1, 100 + i * 10); else elev(p0, p1, KIND[i], 100 + i * 10);
    }

    // ---- GỜ / ĐAI / PHÀO quanh thân ----
    B.mat('stucco').color(C.trim);
    B.sweep(ring, PROFILE.plinth(1.5), { y: H.base, closed: true });
    B.sweep(ring, PROFILE.band(1.7), { y: H.b1 - 0.1, closed: true });
    B.sweep(ring, PROFILE.band(1.35), { y: H.f1, closed: true });
    B.sweep(ring, PROFILE.band(0.9), { y: H.fr, closed: true });
    B.sweep(ring, PROFILE.cornice(2.0), { y: H.corn, closed: true });

    // ---- MÁI BẰNG + GIẾNG TRỜI ----
    B.mat('flat').color(C.roof); B.flatPoly(ring, H.top - 0.02, { holes: [COURT] });
    // tường sân trong (đơn giản: cửa chớp 2 tầng trên, cửa kính tầng đế, phào mỏng)
    for (let i = 0; i < COURT.length; i++) {
      const p0 = COURT[i], p1 = COURT[(i + 1) % COURT.length];
      B.push(); const L = B.onWall(p0, p1), n = Math.max(1, Math.round(L / 3.6)), bw = L / n, holes = [];
      for (let j = 0; j < n; j++) { const u = bw * (j + 0.5); holes.push({ u0: u - 0.7, u1: u + 0.7, v0: 1.0, v1: 3.4 }, { u0: u - 0.75, u1: u + 0.75, v0: 5.4, v1: 9.0, surface: true }, { u0: u - 0.7, u1: u + 0.7, v0: 11.1, v1: 14.4, surface: true }); }
      B.mat(ASH).color(C.base); facadeWall(B, L, 0, H.top, holes, { depth: 0.3 });
      for (let j = 0; j < n; j++) {
        const u = bw * (j + 0.5);
        windowUnit(B, u - 0.7, 1.0, 1.4, 2.4, { depth: 0.3, kind: 'casement', frame: 0, sill: false, glassColor: C.glass, seed: 300 + i * 20 + j });
        windowUnit(B, u - 0.75, 5.4, 1.5, 3.6, { depth: 0.3, kind: 'shutterClosed', frame: 0, sill: HI, shutterColor: C.shutter });
        windowUnit(B, u - 0.7, 11.1, 1.4, 3.3, { depth: 0.3, kind: 'shutterClosed', frame: 0, sill: HI, shutterColor: C.shutter });
      }
      B.pop();
    }
    B.mat('stucco').color(C.trim); B.sweep(COURT, PROFILE.band(1.4), { y: H.top - 0.25, closed: true });
    B.mat('flat').color(C.paving); B.flatPoly(COURT.slice().reverse(), 0.06);

    // ---- LAN CAN / TƯỜNG CHẮN MÁI ----
    const para = (a, b) => {   // tường chắn đặc + gờ đỉnh
      B.push(); const L = B.onWall(a, b);
      B.mat(ASH).color(C.wall); B.box(L / 2, H.top + H.para * 0.45, -0.15, L + 0.3, H.para * 0.9, 0.3, { skip: ['bottom'] });
      B.mat('stucco').color(C.coping); B.box(L / 2, H.top + H.para * 0.95, -0.15, L + 0.4, 0.12, 0.44, { skip: ['bottom'] });
      B.pop();
    };
    for (const { a, b, type } of roofEdgePlan()) {
      if (type === 'balustrade') {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), ox = dz / L * 0.15, oz = -dx / L * 0.15;   // (ox, oz) = pháp tuyến TRONG × 0,15
        balustrade(B, [[a[0] + ox, a[1] + oz], [b[0] + ox, b[1] + oz]], H.top, { h: 1.0, pitch: 0.3, postEvery: 3.1, rail: 0.26, color: C.trim });
      } else para(a, b);
    }
    // ---- ATTIC 4 khối góc (đỉnh ≈ 19 m = hộp GLB) ----
    const PAV = [[XW, ZF - PW, XW + PW, ZF], [XE - PW, PZ0, XE, ZF], [XE - PW, ZB, XE, PZ1], [XW, ZB, XW + PW, ZB + PW]];
    for (const [x0, z0, x1, z1] of PAV) {
      B.mat(ASH).color(C.wall); B.box2(x0 + 0.05, H.top - 0.05, z0 + 0.05, x1 - 0.05, H.attic, z1 - 0.05, { skip: ['bottom'] });
      const sq = [[x0 - 0.05, z1 + 0.05], [x1 + 0.05, z1 + 0.05], [x1 + 0.05, z0 - 0.05], [x0 - 0.05, z0 - 0.05]];
      B.mat('stucco').color(C.trim);
      B.sweep(sq, PROFILE.cornice(0.9), { y: H.attic - 0.38, closed: true });
      B.sweep(sq, PROFILE.band(0.8), { y: H.top + 0.5, closed: true });
      B.mat('flat').color(C.roof); B.box2(x0 + 0.6, H.attic, z0 + 0.6, x1 - 0.6, H.attic + 0.35, z1 - 0.6, { skip: ['bottom'] });
    }

    // ---- HIÊN CỘT ĐÔI mặt +X (Nguyễn Tri Phương): bệ cao 1,6 + 4 cặp cột ionic + diềm chữ + sân thượng lan can + bậc thềm ----
    const XCOL = XC + 2.8, PZa = PZ0 - 1.2, PZb = PZ1 + 1.2;
    B.push(); const Lp = B.onWall([XCOL, PZa], [XCOL, PZb]);   // x dọc hiên (+Z → −Z), z ra phố (+X thế giới)
    {
      const dd = 1.0, back = -(XCOL - XC);
      B.mat(ASH).color(C.base); B.box2(-1.0, H.base, back, Lp + 1.0, H.pod, 0.95, { skip: ['bottom'] });
      B.mat('stucco').color(C.trim); B.sweep([[-1.0, back], [-1.0, 0.95], [Lp + 1.0, 0.95], [Lp + 1.0, back]], PROFILE.band(1.2), { y: H.pod - 0.2, side: -1 });
      B.mat('flat').color(C.step); B.box2(-0.9, H.pod, back, Lp + 0.9, H.pod + 0.02, 0.9);
      const col = colonnade(B, 0.6, Lp - 0.6, 0, H.pod, H.f1 - H.pod - 0.15, { n: 4, paired: true, pairGap: 0.95, r: 0.36, order: HI ? 'ionic' : 'tuscan', entH: 1.1, entDepth: dd, color: C.trim });
      // trần + mái hiên (sàn sân thượng tầng 2) nối về tường
      B.mat('stucco').color(C.trim); B.box2(-0.4, H.f1 - 0.15 + 0.68, back, Lp + 0.4, col.top, -dd / 2);
      B.sweep([[-0.75, back], [-0.75, dd / 2 + 0.15], [Lp + 0.75, dd / 2 + 0.15], [Lp + 0.75, back]], PROFILE.cornice(0.9), { y: col.top - 0.05, side: -1 });
      balustrade(B, [[-0.6, back + 0.1], [-0.6, dd / 2], [Lp + 0.6, dd / 2], [Lp + 0.6, back + 0.1]], col.top + 0.32, { h: 0.95, pitch: 0.28, postEvery: 2.0, rail: 0.22, color: C.trim });
      // chữ nổi trên diềm
      const sw = Math.min(11, Lp - 3), sy0 = H.f1 - 0.15 + 0.1, sy1 = sy0 + 0.55, zs = dd / 2 + 0.03;
      B.use('nn_detail', signLetters(), { tile: 1, raw: true }).color(0xffffff);
      B.quad([Lp / 2 - sw / 2, sy0, zs], [Lp / 2 + sw / 2, sy0, zs], [Lp / 2 + sw / 2, sy1, zs], [Lp / 2 - sw / 2, sy1, zs], [[0, 0.75], [1, 0.75], [1, 1], [0, 1]]);
      B.mat(ASH);
      // bậc thềm 10 bậc (1,6 m) rộng 10 m ra phố + 2 má bậc
      steps(B, Lp / 2, 0.95, H.pod, 10, 10, { rise: 0.16, tread: 0.33, color: C.step, matKey: 'stucco' });
      B.mat(ASH).color(C.base);
      for (const s of [-1, 1]) B.box2(Lp / 2 + s * 5.0 - 0.35, H.base, 0.9, Lp / 2 + s * 5.0 + 0.35, H.pod + 0.75, 0.95 + 3.3, { skip: ['bottom'] });
      B.mat('stucco').color(C.trim);
      for (const s of [-1, 1]) B.lathe(Lp / 2 + s * 5.0, 0.95 + 3.0, [[0.001, H.pod + 0.75], [0.22, H.pod + 0.8], [0.14, H.pod + 0.95], [0.28, H.pod + 1.2], [0.001, H.pod + 1.45]], seg(8));
    }
    B.pop();

    // ---- RÀO: trước (+Z) bệ đá cao + song sắt xanh đậm; sau (−Z) trụ vàng kem + song đen (dò mép vỉa hè bằng roadNet) ----
    const probe = (x, z, dx, dz, maxD, def) => {
      for (let d = 1; d <= maxD; d += 0.25) { const [wx, wz] = k.toWorld(x + dx * d, z + dz * d); if (k.roadAt(wx, wz) > 0.02) return d - 0.45; }
      return def;
    };
    const dF = probe(0, ZF, 0, 1, 12, 5.0), dB = probe(0, ZBP, 0, -1, 12, 4.0), dE = probe(XE, (PZ0 + ZF) / 2, 1, 0, 14, 8);
    const zF = ZF + Math.max(2.5, Math.min(dF, 6)), zB = ZBP - Math.max(2.0, Math.min(dB, 5)), xF = XW - 4, xE = XE + Math.max(2.5, Math.min(dE, 9));
    const bars = (a, b, y0, y1, color) => {
      const Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      detailStrip(B, a, b, y0, y1, 4, 0.55, color);
      B.mat('flat').color(color);
      for (const yy of [y0 + 0.12, y0 + (y1 - y0) * 0.3, y0 + (y1 - y0) * 0.36, y1 - 0.05, y1 - 0.25, y0 + (y1 - y0) * 0.75]) B.box((a[0] + b[0]) / 2, yy, (a[1] + b[1]) / 2, Ls, 0.04, 0.04, { ry });
    };
    const fence = (path, { plinthH, plinthC, ironC, pierC, pierEvery, h }) => {
      for (let i = 0; i < path.length - 1; i++) {
        const a = path[i], b = path[i + 1], Ls = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Ls < 0.3) continue;
        const ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
        B.mat(ASH).color(plinthC); B.box(mx, plinthH / 2, mz, Ls, plinthH, 0.45, { ry, skip: ['bottom'] });
        B.mat('stucco').color(C.coping); B.box(mx, plinthH + 0.04, mz, Ls + 0.05, 0.08, 0.55, { ry, skip: ['bottom'] });
        bars(a, b, plinthH + 0.08, h, ironC);
        const np = Math.max(1, Math.round(Ls / pierEvery));
        for (let q = 0; q <= np; q++) {
          if (q === np && i < path.length - 2) continue;
          const t = q / np, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
          if (pierC) { B.mat('stucco').color(pierC); pier(B, x, z, 0, h + 0.2, { w: 0.5, ry, capH: 0.16, baseH: 0.25 }); }
          else { B.mat('flat').color(ironC); B.box(x, (plinthH + h) / 2 + 0.1, z, 0.09, h - plinthH + 0.2, 0.09, { ry, skip: ['bottom'] }); }
        }
      }
    };
    fence([[xF, zF], [xE - 2.4, zF]], { plinthH: 1.05, plinthC: C.fencePlinth, ironC: C.iron, pierC: null, pierEvery: 2.6, h: 2.85 });
    fence([[xE, ZB + 1], [xE, zB], [xF, zB]], { plinthH: 0.7, plinthC: C.cream, ironC: C.ironBlack, pierC: C.cream, pierEvery: 4.5, h: 2.3 });
    // trụ cổng góc +X+Z (pano_064: trụ vuông trắng mũ cầu)
    B.mat('stucco').color(C.trim);
    for (const [x, z] of [[xE - 2.4, zF], [xE, zF - 2.4]]) pier(B, x, z, 0, 3.1, { w: 0.8, capH: 0.22, baseH: 0.3, top: 'ball' });
    // sân trước hiên cột
    B.mat('flat').color(C.paving); B.flatPoly([[XC, PZ1 - 0.5], [xE, PZ1 - 0.5], [xE, PZ0 + 0.5], [XC, PZ0 + 0.5]].slice().reverse(), 0.05);

    // ---- cây cau 2 bên bậc thềm (pano_064) ----
    k.plant('cau', XCOL + 4.6, PZa - 0.2, { h: 11 });
    k.plant('cau', XCOL + 4.6, PZb + 0.2, { h: 12 });

    // ---- VA CHẠM ----
    k.solid(ring, H.top + H.para);
    k.solid([[XC, PZ0], [XCOL + 0.95, PZ0], [XCOL + 0.95, PZ1], [XC, PZ1]], H.pod);
    return { entrance: { point: k.toWorld(xE - 1.2, zF - 1.2), normal: [Math.sin((fit?.th ?? k.F.th) + Math.PI / 4), Math.cos((fit?.th ?? k.F.th) + Math.PI / 4)] }, /* LMSIGN1: opening between the two corner gate piers */ body: [XE - XW, ZF - ZB], top: H.attic, fence: { dF: +dF.toFixed(2), dB: +dB.toFixed(2), dE: +dE.toFixed(2) } };
  },
};
