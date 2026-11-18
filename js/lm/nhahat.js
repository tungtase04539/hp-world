// js/lm/nhahat.js — NHÀ HÁT LỚN HẢI PHÒNG (quảng trường Nhà hát; Pháp 1904–1912) — ĐỢT 2: THAY HẲN assets/nhahat.glb.
// Khung = khung GLB cũ (world.lmFit.opera: θ 0,0023, s 21 đều, tâm LM_CENTROID + (0,1; 15,5)); local +Z = mặt tiền ra quảng trường.
// SỐ ĐO (mét, local; y trên cốt nền k.F.y0):
//  · footprint LM_POLY.opera trong khung: khối trước ±10,3 tới z 9,3; 2 cánh thấp ±14,5 (z −2,4…6,4); khán phòng ±10,3 tới
//    z −16,8; khối sau (sân khấu + phòng ban) ±13,2, z −16,8…−39,6.
//  · mặt tiền đo trên ẢNH CHIẾU TRỰC GIAO của GLB cũ (tools/opera_banners/ortho.py, 0,025 m/px) + pano_054_h315, pano_250_h045
//    (cột/bệ/ban công/cửa), pano_053_h270 + pano_052_h225 (khối sau 2 tầng cao): 4 CỘT TRẮNG khổng lồ x ±2,45 / ±6,85 trên bệ
//    vuông (sàn 1,05 → 3,6), thân tới 12,3; dầm đầu cột + diềm hoa thị + phào tới 14,1; attic tới 15,2, khối biển "NHÀ HÁT
//    THÀNH PHỐ" ±3 m tới 16,4 + trán cong; 3 cửa gỗ đỏ sẫm tầng trệt (cao 4,9), ban công lan can giữa các cột (5,2–6,4), cửa sổ
//    trán tam giác 2 nhịp bên; nhịp giữa = CHÂN DUNG BÁC (2,8 × 3,92 m, y 7,83–11,75 — đúng khung GLB, KNOWLEDGE §5.6); 2 nhịp
//    bên ±8…10,3 cao 12 + lan can mái; cánh thấp 6 m + lan can mái + mái hắt sắt hông; khán phòng 2 tầng cửa sổ + mái đá xám thấp.
//  · màu theo ảnh nắng: tường vàng kem, gờ/phào kem trắng, cột trắng, cửa gỗ đỏ nâu, bậc đá xám.
// CHÂN DUNG: ảnh chuẩn bản MÀU = đúng ảnh nguồn đã dập vào texture GLB (img_bacho.jpg hiện ở ngoài repo: hp-world-work/phaseD/art-source/) →
// assets/nhahat_portrait.jpg 512 px (thu nhỏ đều, KHÔNG sửa/vẽ lại). Vật liệu như GLB: nền tối + emissive = ảnh (luôn đúng màu).
// BĂNG RÔN + BIỂN ATTIC: cùng atlas chữ chuẩn js/opera_banners.js (operaBannerAtlas) trên tấm phẳng, cùng kích thước vùng GLB.
// A11: 9 material kể cả cutout và băng rôn; hình học lite (trừ băng rôn A10) ≤9k. Chân dung giữ nguyên.
import { column, pier, balustrade, steps, hipRoof, pediment, flagpole, PROFILE, HI } from './kit.js';
import { facadeWindow as windowUnit, facadeWall, facadeLedge, budgetMouldings } from './ga.js';
import { operaBannerAtlas } from '../opera_banners.js';
import { budgetLatheProfile } from './lathe_profile.js';

const WALL = 0xefd9a0, TRIM = 0xf3ead2, COLW = 0xf4f1ea, STONE = 0xb3ada2, ROOF = 0x676b6e, DOOR = 0x6a2c24, GLASS = 0x7a807c;
const IRON = 0x5a463a, FRAME = 0x6d675d, ENT = 0xf2dfa8;
const FL = 1.05;                                  // cốt sàn (mặt bậc trên cùng)
const ZW = 7.0, XPI = 7.0, XP = 8.0, XB = 10.3;   // tường mặt tiền · trụ góc sảnh (trong/ngoài) · nhịp bên / khán phòng
const ZH0 = -16.8;                                // lưng khán phòng = mặt trước khối sau
const XW = 14.5, ZWF = 6.4, ZWB = -2.4;           // cánh thấp
const XR = 13.2, ZR0 = -39.6;                     // khối sau
const ZC = 8.6, CX = [-6.85, -2.45, 2.45, 6.85], CR = 0.42, CY0 = 3.6, CY1 = 12.3;   // cột
const S = 21;                                     // scale GLB cũ (đổi hộp atlas băng rôn → mét)

const faces = (x0, z0, x1, z1) => ({ nx: [[x0, z0], [x0, z1]], pz: [[x0, z1], [x1, z1]], px: [[x1, z1], [x1, z0]], nz: [[x1, z0], [x0, z0]] });
const bays = (L, n, m = 0) => Array.from({ length: n }, (_, i) => m + (i + 0.5) * (L - 2 * m) / n);

// mặt tường có cửa trong khung onWall: ops [{u, w, v0, v1, arch, kind, deco}] — deco(B, o) vẽ thêm (mũ cửa, bệ…)
function face(B, p0, p1, y0, y1, ops, { color = WALL, pil = null, extra = null } = {}) {
  B.push(); const L = B.onWall(p0, p1);
  B.mat('stucco').color(color);
  facadeWall(B, L, y0, y1, ops.map((o) => ({ u0: o.u - o.w / 2, u1: o.u + o.w / 2, v0: o.v0, v1: o.v1, arch: o.arch || false, cap: false })));
  for (const o of ops) {
    windowUnit(B, o.u - o.w / 2, o.v0, o.w, o.v1 - o.v0, { arch: o.arch || false, kind: o.kind || 'casement', frame: o.frame ?? 0.16, frameColor: TRIM, sill: o.kind !== 'door', keystone: !!o.arch, shutterColor: DOOR, glassColor: GLASS, seed: o.u * 7 + o.v0 });
    if (o.deco) o.deco(B, o);
  }
  if (pil) { B.mat('stucco').color(TRIM); for (const u of pil(L)) B.box(u, (y0 + y1) / 2, 0.06, 0.6, y1 - y0, 0.12, { skip: ['bottom'] }); }
  if (extra) extra(B, L);
  B.pop();
  return L;
}
// mũ cửa sổ: gờ phào trên consol + bệ lan can giả (tạp dề) dưới
const hood = (B, o) => {
  B.mat('stucco').color(TRIM);
  const u = o.u, w = o.w + 0.5, y = (o.arch ? o.v1 : o.v1) + 0.3;
  facadeLedge(B, u, y, .16, w + .2, .16, .34); facadeLedge(B, u, y - .12, .1, w, .1, .22);
  if (HI) for (const s of [-1, 1]) B.box(u + s * (w / 2 - 0.08), y - 0.36, 0.11, 0.14, 0.4, 0.2);
};
const apron = (B, o) => {
  B.mat('stucco').color(TRIM); const u = o.u, w = o.w + 0.2;
  B.box(u, o.v0 - 0.48, 0.05, w, 0.72, 0.1);
  B.mat('flat').color(0xc9b98c); B.box(u, o.v0 - 0.48, 0.1, w - 0.3, 0.42, 0.02);
};
// hoa thị (đĩa tiện) trên mặt phẳng z của khung hiện tại
const rosette = (B, x, y, z, r = 0.2) => { B.push().translate(x, y, z).rotateX(Math.PI / 2); B.lathe(0, 0, [[r, 0.02], [r * 1.05, r * 0.3], [0.001, r * 0.62]], HI ? 6 : 4); B.pop(); };
// bình (urn) trên bệ
const urn = (B, x, y, z, s = 1) => B.lathe(x, z, [[0.001, y], [0.22 * s, y], [0.12 * s, y + 0.12 * s], [0.3 * s, y + 0.4 * s], [0.26 * s, y + 0.6 * s], [0.14 * s, y + 0.68 * s], [0.18 * s, y + 0.74 * s], [0.001, y + 0.9 * s]], 10);

export default {
  suppress: { masses: 'all', names: ['lm_opera_plinth', 'lm_opera_steps', 'lm_opera_rear'] },
  build(k) {
    const fit = k.world.lmFit && k.world.lmFit.opera;
    if (fit) k.frame(fit.cx, fit.cz, fit.th); else k.frame(k.centroid[0] + 0.1, k.centroid[1] + 15.5, 0.0023);   // = world.js LM_FIT.opera (lm_check chạy ngoài world)
    const B = k.builder();
    budgetMouldings(B);
    const lathe = B.lathe;
    B.lathe = function(x, z, profile, n, opt) {
      if (profile.length === 5 && profile[4][1] - profile[0][1] > 2) profile = [profile[0], profile[2], profile[4]];
      return lathe.call(this, x, z, budgetLatheProfile(profile, HI ? .03 : .05), n, opt);
    };
    const T = k.THREE;

    // ===== NỀN: sân thềm đá trước sảnh + 2 cánh, 6 bậc xuống quảng trường =====
    B.mat('stone').color(STONE);
    B.box2(-XW, -0.4, 6.0, XW, FL, 8.8, { skip: ['bottom'] });
    B.box2(-8.6, -0.4, 8.8, 8.6, FL, 9.7, { skip: ['bottom'] });
    steps(B, 0, 9.7, FL - 0.15, 17.2, 6, { rise: 0.15, tread: 0.38, color: STONE });
    B.mat('stone').color(0xa29c92);
    B.sweep([[-XW, 6.0], [-XW, 8.8], [-8.6, 8.8], [-8.6, 9.7], [8.6, 9.7], [8.6, 8.8], [XW, 8.8], [XW, 6.0]], [[0, FL - 0.12], [0.08, FL - 0.12], [0.08, FL], [0, FL + 0.02]], { side: 1, y: 0 });

    // ===== SẢNH GIỮA (loggia): tường cửa z = ZW giữa 2 trụ góc =====
    const door = (u) => ({ u, w: 2.1, v0: FL, v1: 4.9, kind: 'door', frame: 0.2, deco: (B2, o) => { B2.mat('stucco').color(TRIM); B2.box(o.u, 4.25, -0.2, o.w, 0.12, 0.08); B2.box(o.u, 5.12, 0.1, o.w + 0.8, 0.2, 0.26); } });
    const upw = (u) => ({ u, w: 1.6, v0: 6.75, v1: 10.05, frame: 0.18 });
    face(B, [-XPI, ZW], [XPI, ZW], -0.3, CY1, [door(XPI - 4.65), door(XPI), door(XPI + 4.65), upw(XPI - 4.65), upw(XPI + 4.65)], {
      extra: (B2) => { B2.mat('stucco').color(TRIM); B2.box(XPI, 5.0, 0.05, 2 * XPI, 0.14, 0.12); },   // gờ ngang trên cửa
    });
    // trán tam giác trên 2 cửa sổ bên
    for (const x of [-4.65, 4.65]) pediment(B, x - 1.2, x + 1.2, 10.45, ZW + 0.34, { rise: 0.6, depth: 0.34, cornice: 0.24, color: TRIM });
    // trụ góc sảnh (2 bên, nhô 0,6 m) + gờ chân
    B.mat('stucco').color(WALL);
    for (const s of [-1, 1]) {
      B.box2(s * XPI, -0.3, 6.0, s * XP, CY1, 7.6, { skip: ['bottom'] });
      B.mat('stucco').color(TRIM); B.box2(s * (XPI + 0.08), FL, 7.6, s * (XP - 0.08), CY1, 7.68, { skip: ['bottom'] }); B.mat('stucco').color(WALL);
    }
    // bệ cột + cột trắng (ionic: cuộn xoắn đầu cột như ảnh)
    for (const x of CX) pier(B, x, ZC, FL, CY0 - FL, { w: 1.2, capH: 0.28, capOver: 0.07, baseH: 0.4, baseOver: 0.06 });
    B.mat('stucco').color(COLW);
    for (const x of CX) column(B, x, ZC, CY0, CY1 - CY0, { r: CR, order: 'ionic' });
    // ban công 3 nhịp giữa các cột: tấm sàn trên consol + lan can đặc ô sắt sẫm
    for (let i = 0; i < 3; i++) {
      const x0 = CX[i] + CR + 0.04, x1 = CX[i + 1] - CR - 0.04;
      B.mat('stucco').color(TRIM); B.box2(x0, 5.18, ZW, x1, 5.42, 8.8);
      if (HI) for (const t of [0.2, 0.8]) B.box((x0 + x1) / 2 + (t - 0.5) * (x1 - x0), 4.92, 8.2, 0.22, 0.5, 1.0);
      B.box2(x0, 5.42, 8.5, x1, 6.32, 8.72); B.box2(x0 - 0.02, 6.32, 8.45, x1 + 0.02, 6.44, 8.78);
      B.mat('flat').color(IRON); B.box2(x0 + 0.25, 5.56, 8.72, x1 - 0.25, 6.2, 8.74);
      B.mat('stucco').color(TRIM); for (let u = x0 + 0.25 + 0.55; u < x1 - 0.5; u += 0.55) B.box(u, 5.88, 8.745, 0.07, 0.64, 0.02);
    }
    // ===== DẦM ĐẦU CỘT: 2 lớp dầm + diềm hoa thị + răng cưa + phào lớn (vàng kem nhạt như ảnh — cột trắng nổi trên nền vàng) =====
    B.mat('stucco').color(ENT);
    B.box2(-8.25, CY1, 6.4, 8.25, CY1 + 0.32, 9.2, { skip: ['bottom'] });
    B.box2(-8.3, CY1 + 0.32, 6.4, 8.3, CY1 + 0.65, 9.27);
    B.mat('stucco').color(WALL); B.box2(-8.2, CY1 + 0.65, 6.4, 8.2, CY1 + 1.18, 9.17);
    B.mat('stucco').color(ENT);
    B.sweep([[-8.2, 6.4], [8.2, 6.4], [8.2, 9.17], [-8.2, 9.17]], PROFILE.cornice(1.9), { y: CY1 + 1.18, closed: true });
    const YC = CY1 + 1.18 + 0.42 * 1.9;           // đỉnh phào ≈ 14,13
    if (HI) {
      for (let x = -7.9; x <= 7.91; x += 0.3) B.box(x, CY1 + 1.12, 9.24, 0.14, 0.13, 0.14);   // răng cưa dưới phào
      for (const z of [7.0, 7.6, 8.2, 8.8]) for (const s of [-1, 1]) B.box(s * 8.27, CY1 + 1.12, z, 0.14, 0.13, 0.14);
    }
    for (let i = 0; i < 15; i++) rosette(B, -7.7 + i * 1.1, CY1 + 0.92, 9.17, 0.16);
    // ===== ATTIC + khối biển + bệ góc có bình + cuộn xoắn =====
    B.mat('stucco').color(WALL);
    B.box2(-8.1, YC, 6.4, 8.1, 15.15, 8.85);
    B.mat('stucco').color(TRIM);
    B.sweep([[-8.15, 6.4], [8.15, 6.4], [8.15, 8.9], [-8.15, 8.9]], PROFILE.coping(1.4), { y: 15.12, closed: true });
    for (const s of [-1, 1]) {   // ô lõm attic
      B.mat('flat').color(0xd7c288); B.box2(s * 3.9, YC + 0.18, 8.85, s * 6.9, 14.95, 8.87);
      B.mat('stucco').color(TRIM); B.box2(s * 7.15, YC, 7.9, s * 8.15, 15.6, 8.95, { skip: ['bottom'] });
      B.box2(s * 7.08, 15.6, 7.83, s * 8.22, 15.74, 9.02);
      if (HI) urn(B, s * 7.65, 15.74, 8.42, 0.95);
    }
    // khối biển "NHÀ HÁT THÀNH PHỐ": thân + phào + trán cong + 2 cuộn xoắn hai bên
    B.mat('stucco').color(WALL); B.box2(-3.0, YC, 7.2, 3.0, 16.0, 9.0);
    B.mat('stucco').color(TRIM);
    B.sweep([[-3.0, 7.2], [3.0, 7.2], [3.0, 9.0], [-3.0, 9.0]], PROFILE.cornice(0.75), { y: 16.0, closed: true });
    B.box2(-2.42, 15.06, 9.0, 2.42, 16.0, 9.05);   // khung biển
    {   // trán cong thấp (parabol) trên phào khối biển: mặt trước + mặt trên dốc ra sau
      const yb = 16.3, n = HI ? 10 : 6, W = 1.95, RISE = 0.5, zf = 9.07, zb = 7.4, P = [];
      for (let i = 0; i <= n; i++) { const x = -W + 2 * W * i / n; P.push([x, yb + 0.08 + RISE * (1 - (x / W) ** 2)]); }
      for (let i = 0; i < n; i++) {
        const [xa, ya] = P[i], [xb, yb2] = P[i + 1];
        B.poly([[xa, yb, zf], [xb, yb, zf], [xb, yb2, zf], [xa, ya, zf]]);
        B.quad([xa, ya, zf], [xb, yb2, zf], [xb, yb2 - 0.1, zb], [xa, ya - 0.1, zb]);
      }
    }
    if (HI) for (const s of [-1, 1]) {   // cuộn xoắn tựa hai bên khối biển
      const P = []; for (let i = 0; i <= 18; i++) { const t = i / 18 * Math.PI * 2.4, r = 0.62 * (1 - t / (Math.PI * 3.2)); P.push([s * (3.45 + Math.cos(t) * r * 0.9), YC + 0.62 + Math.sin(t) * r, 8.6]); }
      B.tube(P, 0.11, 6);
      B.box2(s * 3.0, YC, 8.2, s * 3.5, YC + 0.3, 9.0);
    }
    // ===== 2 NHỊP BÊN (±8…10,3): tường, cửa, ô tròn, phào + lan can mái + bệ bình =====
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -XB : XP, x1 = s < 0 ? -XP : XB, uc = (x1 - x0) / 2;
      face(B, [x0, ZW], [x1, ZW], -0.3, 12.0, [
        { u: uc, w: 1.3, v0: FL, v1: 4.3, arch: 'semi', kind: 'door' },
        { u: uc, w: 1.1, v0: 6.9, v1: 9.6, deco: hood },
        { u: uc, w: 0.9, v0: 10.35, v1: 11.25, arch: 'circle', frame: 0.12 },
      ], { extra: (B2, L) => { B2.mat('stucco').color(TRIM); B2.box(s < 0 ? 0.25 : L - 0.25, 6, 0.08, 0.5, 12.6, 0.16, { skip: ['bottom'] }); B2.box(L / 2, 5.0, 0.05, L, 0.14, 0.12); } });
      B.mat('stucco').color(TRIM);
      B.sweep([[x0, ZW], [x1, ZW]], PROFILE.cornice(1.25), { y: 11.98, side: 1 });
      balustrade(B, [[x0 + 0.1, ZW + 0.05], [x1 - 0.1, ZW + 0.05]], 12.5, { h: 0.9, pitch: HI ? 0.28 : 0.45, postEvery: 2.4, rail: 0.22, color: TRIM, geom: false });
      B.mat('stucco').color(TRIM); B.box(s * 9.95, 12.95, ZW, 0.7, 0.9, 0.7);
      if (HI) urn(B, s * 9.95, 13.4, ZW, 0.8);
      for (const dx of [-0.6, 0, 0.6]) if (HI) rosette(B, (x0 + x1) / 2 + dx, 11.6, ZW + 0.02, 0.13);
    }
    // ===== KHÁN PHÒNG: 2 tường dọc x = ±10,3 (z ZH0…ZW), 6 nhịp, tầng trên cửa sổ có mũ; tầng dưới (sau cánh) =====
    const HB = 6, LH = ZW - ZH0;
    for (const s of [-1, 1]) {
      const [p0, p1] = s > 0 ? faces(-XB, ZH0, XB, ZW).px : faces(-XB, ZH0, XB, ZW).nx;
      const zOf = (u) => (s > 0 ? ZW - u : ZH0 + u), ops = [];
      for (const u of bays(LH, HB)) {
        ops.push({ u, w: 1.4, v0: 8.0, v1: 10.9, deco: hood });
        if (zOf(u) < ZWB - 0.9) ops.push({ u, w: 1.5, v0: 2.0, v1: 5.4, arch: 'seg' });
      }
      face(B, p0, p1, -0.3, 12.6, ops, { pil: (L) => bays(L, HB).slice(1).map((u) => u - L / HB / 2) });
    }
    B.mat('stone').color(STONE); B.sweep([[-XB, ZH0], [XB, ZH0], [XB, ZW], [-XB, ZW]], PROFILE.plinth(1.2), { y: -0.2, closed: true });
    B.mat('stucco').color(TRIM);
    B.sweep([[-XB, ZH0], [-XB, 5.9]], PROFILE.band(1.2), { y: 7.2, side: 1 }); B.sweep([[XB, ZH0], [XB, 5.9]], PROFILE.band(1.2), { y: 7.2, side: -1 });
    B.sweep([[-XB, ZH0], [-XB, 5.9]], PROFILE.cornice(1.25), { y: 11.98, side: 1 }); B.sweep([[XB, ZH0], [XB, 5.9]], PROFILE.cornice(1.25), { y: 11.98, side: -1 });
    B.mat('stucco').color(WALL);
    B.flatPoly([[-XB, ZH0], [XB, ZH0], [XB, ZW], [-XB, ZW]], 12.5);
    for (const s of [-1, 1]) B.box2(s * (XB - 0.32), 12.5, ZH0, s * XB, 13.15, 5.9, { skip: ['bottom'] });
    hipRoof(B, -9.7, ZH0 + 0.6, 9.7, 5.6, 12.5, { pitch: 0.3, over: 0, matKey: 'slate', color: ROOF, fascia: 0 });
    // ===== 2 CÁNH THẤP: tường 6 m, cửa vòm, phào + lan can mái, sân thềm lan can trước, mái hắt sắt hông =====
    for (const s of [-1, 1]) {
      const x0 = s < 0 ? -XW : XB, x1 = s < 0 ? -XB : XW, F = faces(x0, ZWB, x1, ZWF), Lf = x1 - x0;
      face(B, F.pz[0], F.pz[1], -0.3, 6.5, [{ u: Lf / 2, w: 1.8, v0: FL, v1: 4.4, arch: 'semi', kind: 'door' }]);
      const [o0, o1] = s > 0 ? F.px : F.nx, Lo = ZWF - ZWB;
      face(B, o0, o1, -0.3, 6.5, bays(Lo, 3).map((u) => ({ u, w: 1.5, v0: 0.3, v1: 3.6, arch: 'semi', kind: 'door' })), { pil: () => [0.3, Lo - 0.3] });
      face(B, F.nz[0], F.nz[1], -0.3, 6.5, [{ u: Lf / 2, w: 1.3, v0: 2.0, v1: 4.6, arch: 'seg' }]);
      B.mat('stucco').color(TRIM);
      const ring = [[x0, ZWB], [x1, ZWB], [x1, ZWF], [x0, ZWF]];
      B.sweep(ring, PROFILE.cornice(0.95), { y: 5.9, closed: true });
      B.mat('stone').color(STONE); B.sweep(ring, PROFILE.plinth(1.2), { y: -0.2, closed: true });
      B.mat('stucco').color(WALL); B.flatPoly(ring, 6.3);
      const xo = s * (XW - 0.12), xi = s * (XB + 0.12);
      balustrade(B, [[xi, ZWF - 0.12], [xo, ZWF - 0.12], [xo, ZWB + 0.12], [xi, ZWB + 0.12]], 6.3, { h: 0.85, pitch: HI ? 0.28 : 0.45, postEvery: 2.2, rail: 0.2, color: TRIM, geom: false });
      // sân thềm trước cánh: lan can đặc thấp ô sắt (ảnh pano_054)
      const tz = 8.62;
      B.mat('stucco').color(TRIM);
      B.box2(s * 8.7, FL, tz - 0.12, s * (XW - 0.05), FL + 0.85, tz + 0.12, { skip: ['bottom'] });
      B.box2(s * (XW - 0.29), FL, ZWF, s * (XW - 0.05), FL + 0.85, tz - 0.12, { skip: ['bottom'] });
      B.box2(s * 8.66, FL + 0.85, tz - 0.16, s * (XW - 0.01), FL + 0.95, tz + 0.16);
      B.mat('flat').color(IRON);
      for (let x = 9.0; x < XW - 0.9; x += 1.15) B.box2(s * x, FL + 0.18, tz + 0.12, s * (x + 0.85), FL + 0.68, tz + 0.135);
      // mái hắt sắt hông cánh (tấm tôn trên giằng)
      const xs0 = s * XW, xs1 = s * (XW + 2.3);
      B.mat('flat').color(0x3c3f41);
      B.poly(s > 0 ? [[xs0, 4.55, ZWB + 0.4], [xs0, 4.55, ZWF - 0.4], [xs1, 4.2, ZWF - 0.4], [xs1, 4.2, ZWB + 0.4]] : [[xs0, 4.55, ZWF - 0.4], [xs0, 4.55, ZWB + 0.4], [xs1, 4.2, ZWB + 0.4], [xs1, 4.2, ZWF - 0.4]]);
      B.poly(s > 0 ? [[xs0, 4.47, ZWF - 0.4], [xs0, 4.47, ZWB + 0.4], [xs1, 4.12, ZWB + 0.4], [xs1, 4.12, ZWF - 0.4]] : [[xs0, 4.47, ZWB + 0.4], [xs0, 4.47, ZWF - 0.4], [xs1, 4.12, ZWF - 0.4], [xs1, 4.12, ZWB + 0.4]]);
      B.box2(Math.min(xs1, xs1 + s * 0.05), 3.98, ZWB + 0.4, Math.max(xs1, xs1 + s * 0.05), 4.22, ZWF - 0.4);
      for (const z of [ZWB + 0.6, (ZWB + ZWF) / 2, ZWF - 0.6]) B.tube([[s * XW, 3.3, z], [s * (XW + 1.0), 3.7, z], [s * (XW + 2.25), 4.12, z]], 0.04, 4);
    }
    // ===== KHỐI SAU (sân khấu + phòng ban): 2 tầng cao, 5 × 6 nhịp, tạp dề lan can + mũ cửa, gờ tầng, phào + tường mái =====
    {
      const F = faces(-XR, ZR0, XR, ZH0), YT = 12.2;
      const ops = (L, n) => bays(L, n).flatMap((u) => [
        { u, w: 1.5, v0: 1.9, v1: 5.6, arch: 'seg' },
        { u, w: 1.5, v0: 7.5, v1: 11.0, deco: (B2, o) => { hood(B2, o); apron(B2, o); } },
      ]);
      const pil = (n) => (L) => [0.3, ...bays(L, n).slice(1).map((u) => u - L / n / 2), L - 0.3];
      face(B, F.px[0], F.px[1], -0.3, YT + 0.6, ops(ZH0 - ZR0, 5), { pil: pil(5) });
      face(B, F.nx[0], F.nx[1], -0.3, YT + 0.6, ops(ZH0 - ZR0, 5), { pil: pil(5) });
      face(B, F.nz[0], F.nz[1], -0.3, YT + 0.6, ops(2 * XR, 6), { pil: pil(6) });
      for (const s of [-1, 1]) {   // dải mặt trước lộ ra ngoài khán phòng (x ±10,3…13,2)
        const a = s < 0 ? [-XR, ZH0] : [XB, ZH0], b = s < 0 ? [-XB, ZH0] : [XR, ZH0];
        face(B, a, b, -0.3, YT + 0.6, [{ u: 1.45, w: 1.2, v0: 7.5, v1: 11.0, deco: hood }, { u: 1.45, w: 1.2, v0: 1.9, v1: 5.6, arch: 'seg' }]);
      }
      const ring = [[-XR, ZR0], [XR, ZR0], [XR, ZH0], [-XR, ZH0]];
      B.mat('stone').color(STONE); B.sweep(ring, PROFILE.plinth(1.2), { y: -0.2, closed: true });
      B.mat('stucco').color(TRIM);
      B.sweep(ring, PROFILE.band(1.3), { y: 6.6, closed: true });
      B.sweep(ring, PROFILE.cornice(1.35), { y: YT, closed: true });
      B.mat('stucco').color(WALL);
      B.box2(-XR, YT + 0.57, ZR0, XR, 13.5, ZR0 + 0.3); B.box2(-XR, YT + 0.57, ZH0 - 0.3, XR, 13.5, ZH0);
      B.box2(-XR, YT + 0.57, ZR0, -XR + 0.3, 13.5, ZH0); B.box2(XR - 0.3, YT + 0.57, ZR0, XR, 13.5, ZH0);
      B.flatPoly(ring, YT + 0.6);
      hipRoof(B, -XR + 0.6, ZR0 + 0.6, XR - 0.6, ZH0 - 0.6, YT + 0.6, { pitch: 0.27, over: 0, matKey: 'slate', color: ROOF, fascia: 0 });
      B.mat('stucco').color(TRIM); B.sweep(ring, PROFILE.coping(1.2), { y: 13.45, closed: true });
    }
    // ===== CỜ: 3 cột cờ trên mái sảnh + 2 trên nhịp bên (ảnh: hàng cờ đỏ trên attic) =====
    flagpole(B, 0, 8.1, 16.3, 5.2, { w: 2.2 });
    for (const x of [-5.4, 5.4]) flagpole(B, x, 6.7, 15.15, 4.2, { w: 1.4 });
    for (const x of [-9.2, 9.2]) flagpole(B, x, 6.2, 12.5, 4.6, { w: 1.4 });

    // ===== CHÂN DUNG BÁC (ảnh chuẩn, emissive như GLB) + khung =====
    {
      const z = ZW + 0.14, x0 = -1.4, x1 = 1.4, y0 = 7.83, y1 = 11.75, f = 0.14;
      B.mat('flat').color(FRAME);
      B.box2(x0 - f, y0 - f, ZW, x1 + f, y0, z + 0.05); B.box2(x0 - f, y1, ZW, x1 + f, y1 + f, z + 0.05);
      B.box2(x0 - f, y0, ZW, x0, y1, z + 0.05); B.box2(x1, y0, ZW, x1 + f, y1, z + 0.05);
      let tex = null;
      try { tex = new T.TextureLoader().load('assets/nhahat_portrait.jpg'); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = k.hi ? 8 : 4; } catch (e) { tex = null; }   // node (lm_check): không có ảnh
      const pm = new T.MeshLambertMaterial({ color: 0x181716, emissive: 0xffffff, emissiveMap: tex });
      pm.name = 'lm_nhahat_portrait';
      B.use('nh_portrait', pm, { raw: true });
      B.poly([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    // ===== BĂNG RÔN + BIỂN ATTIC (chữ chuẩn, atlas js/opera_banners.js; kích thước vùng = GLB cũ) =====
    {
      const A = operaBannerAtlas();
      const bm = new T.MeshLambertMaterial({ map: A.tex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
      bm.name = 'lm_nhahat_banners';
      const sz = (key) => { const b = A.box(key); return [(b[1] - b[0]) * S, (b[3] - b[2]) * S]; };
      const panel = (key, cx, y0, z) => {
        const [w, h] = sz(key), [u0, v0, u1, v1] = A.rect(key);
        B.use('nh_banners', bm, { raw: true });
        B.poly([[cx - w / 2, y0, z], [cx + w / 2, y0, z], [cx + w / 2, y0 + h, z], [cx - w / 2, y0 + h, z]], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
        return [w, h];
      };
      panel('main', 0, 5.64, ZC + CR + 0.06);
      const [wl] = sz('left'), [wr] = sz('right');
      panel('left', -(XB + 0.1) + wl / 2, 5.71, ZW + 0.74);
      panel('right', XB + 0.1 - wr / 2, 5.71, ZW + 0.74);
      panel('plaque', 0, 15.2, 9.07);
      B.mat('flat').color(IRON);   // thanh treo băng dọc
      B.box(-(XB + 0.1) + wl / 2, 11.78, ZW + 0.74, wl + 0.1, 0.08, 0.08); B.box(XB + 0.1 - wr / 2, 11.84, ZW + 0.74, wr + 0.1, 0.08, 0.08);
    }

    // ===== VA CHẠM =====
    k.solid([[-XB, ZH0], [XB, ZH0], [XB, ZW], [-XB, ZW]], 16.4);
    k.solid([[-XR, ZR0], [XR, ZR0], [XR, ZH0], [-XR, ZH0]], 13.5);
    for (const s of [-1, 1]) k.solid(s > 0 ? [[XB, ZWB], [XW, ZWB], [XW, 8.8], [XB, 8.8]] : [[-XW, ZWB], [-XB, ZWB], [-XB, 8.8], [-XW, 8.8]], 7.3);
    k.solid([[-XB, ZW], [XB, ZW], [XB, 8.8], [8.6, 8.8], [8.6, 12.0], [-8.6, 12.0], [-8.6, 8.8], [-XB, 8.8]], FL);
    return { entrance: { point: k.toWorld(0, 9.6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 0.1 + 6 * 0.38 + 0.8 }, /* LMSIGN1: main doors; clear the six-step flight */ top: 16.9, portrait: [2.8, 3.92], frontage:29, columnHeight:CY1-CY0, columns:CX.length };
  },
};
