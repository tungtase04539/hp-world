// js/lm/nhatho.js — NHÀ THỜ CHÍNH TÒA HẢI PHÒNG (46 Hoàng Văn Thụ; Gothic Pháp 1880–1891) — ĐỢT 2: THAY HẲN assets/nhatho.glb.
// Khung = khung GLB cũ (world.lmFit.cathedral: θ 1,5275, tâm LM_CENTROID) ⇒ tháp ở đầu −X như GLB (đã khớp vị trí tháp trên
// pano_255_h315). Số đo: footprint LM_POLY.cathedral OBB 44,9 × 16,9 m (trong khung GLB: x −22,4…22,4, z −8,5…8,5); hộp GLB cao
// 29,7 m = đỉnh chóp tháp góc. Đọc ảnh (pano_255_h315, pano_257_h225 — chỉ đọc số/hình, không dán ảnh):
//  · tháp VUÔNG ~8 m, đỉnh BẰNG có lan can + 4 tháp góc bát giác chạy suốt thân, chóp nhọn nhỏ; tầng chuông: 3 ô tròn (hoa thị)
//    trên 3 cửa vòm nhọn lá chớp mỗi mặt; dưới: cửa chính vòm nhọn + cửa hoa hồng;
//  · gian giữa 1 khối (hall) tường ~10,5 m, cửa sổ vòm nhọn cao giữa trụ chống, mái dốc nâu-xám có diềm chóp nhỏ trên nóc;
//  · vữa xám-xanh nhạt toàn bộ (tháp + tường), gờ/chóp xám đậm hơn.
// Đầu +X: hậu cung đa giác thấp hơn (tường 10,5, mái nón nửa) — GLB cũ cũng có khối thấp đầu này.
// 7 material (stucco/stone/slate/glass/flat/wood/louvre) ⇒ ≤ 7 call; 0 JS mỗi khung.
import { windowUnit, buttress, spire, pinnacle, roseWindow, balustrade, gableRoof, steps, PROFILE, HI, lod } from './kit.js';

const WALL = 0xd0d7df, TRIM = 0xdfe3e8, STONE = 0xaeb5bd, ROOF = 0x9e9893, GLASS = 0x56657a, DOOR = 0x4a3226, LOUV = 0x6d7680;
const X0 = -20.4, X1 = 17.4, HW = 8.45, WH = 10.5, PITCH = 0.75;        // gian giữa (x0 = mặt đứng sau tháp; x1 = tường hồi hậu cung)
const TX0 = -22.4, TX1 = -14.4, THW = 4, TH = 24.0;                     // tháp: nhô 2 m trước mặt đứng, rộng 8 m, thân tới lan can
const AP = [[X1, 6], [20.94, 4.24], [22.4, 0], [20.94, -4.24], [X1, -6]];   // hậu cung (đi theo chiều để pháp tuyến onWall ra ngoài)

// các mặt tường ngoài của hộp [x0,x1]×[z0,z1] theo quy ước onWall (người ngoài thấy p0 bên trái): −X, +Z, +X, −Z
const faces = (x0, z0, x1, z1) => ({ nx: [[x0, z0], [x0, z1]], pz: [[x0, z1], [x1, z1]], px: [[x1, z1], [x1, z0]], nz: [[x1, z0], [x0, z0]] });
// đố đá cửa sổ lớn: đố giữa + đố ngang chân vòm + vòng tròn đỉnh (HI)
const tracery = (B, u, v0, w, h) => {
  B.mat('stone').color(TRIM); const zs = -0.3, vs = v0 + h - w * Math.sqrt(0.75);
  B.box(u, v0 + (vs - v0) / 2 + 0.3, zs, 0.12, vs - v0 + 0.6, 0.12);
  B.box(u, vs, zs, w, 0.12, 0.12);
  if (HI) { const r = w * 0.2, cv = vs + w * 0.42, P = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI * 2; P.push([u + r * Math.cos(t), cv + r * Math.sin(t), zs]); } B.tube(P, 0.05, 4, { cap: false }); }
};
const lancet = (B, u, v0, w, h, o = {}) => windowUnit(B, u - w / 2, v0, w, h, { arch: 'pointed', depth: 0.45, frame: 0.16, frameColor: TRIM, sill: true, glassColor: GLASS, ...o });

export default {
  build(k) {
    const fit = k.world.lmFit && k.world.lmFit.cathedral;
    if (fit) k.frame(fit.cx, fit.cz, fit.th); else k.frameOBB({ long: true });
    const B = k.builder();
    const ridge = WH + HW * Math.tan(PITCH);

    // ===== GIAN GIỮA: 2 tường dọc (7 nhịp 5,4 m, cửa sổ vòm nhọn + trụ chống) =====
    const L = X1 - X0, NB = 7, bay = L / NB;
    const win = (u) => ({ u0: u - 1.1, u1: u + 1.1, v0: 2.6, v1: 9.0, arch: 'pointed' });
    for (const [p0, p1] of [faces(X0, -HW, X1, HW).pz, faces(X0, -HW, X1, HW).nz]) {
      B.push(); B.onWall(p0, p1); B.mat('stucco').color(WALL);
      const H = []; for (let i = 0; i < NB; i++) H.push(win((i + 0.5) * bay));
      B.wall(L, 0, WH, H, { depth: 0.45 });
      for (const h of H) { const u = (h.u0 + h.u1) / 2; lancet(B, u, h.v0, 2.2, h.v1 - h.v0, { seed: h.u0 }); tracery(B, u, h.v0, 2.2, h.v1 - h.v0); }
      for (let i = 0; i <= NB; i++) { const u = i === 0 ? 0.45 : i === NB ? L - 0.45 : i * bay; buttress(B, u, 0, WH - 1.2, { w: 0.8, d: 1.1, stages: 2, color: WALL, capColor: STONE }); if (HI || i % 2 === 0) pinnacle(B, u, 0.3, WH - 0.4, 0.5, 2.4, { color: TRIM }); }
      B.pop();
    }
    // mặt đứng hai bên tháp (x = X0) + tường hồi hậu cung (x = X1)
    for (const [z0, z1] of [[-HW, -THW], [THW, HW]]) {
      B.push(); const Lw = B.onWall([X0, z0], [X0, z1]); B.mat('stucco').color(WALL);
      const h = { u0: Lw / 2 - 0.7, u1: Lw / 2 + 0.7, v0: 3.4, v1: 8.4, arch: 'pointed' };
      B.wall(Lw, 0, WH, [h], { depth: 0.45 });
      lancet(B, Lw / 2, h.v0, 1.4, h.v1 - h.v0);
      buttress(B, z0 < 0 ? 0.45 : Lw - 0.45, 0, WH - 1.2, { w: 0.8, d: 1.1, stages: 2, color: WALL, capColor: STONE });
      B.pop();
    }
    { B.push(); const [p0, p1] = faces(X0, -HW, X1, HW).px, Lw = B.onWall(p0, p1); B.mat('stucco').color(WALL); B.wall(Lw, 0, WH, []); B.pop(); }
    // gờ chân (plinth), gờ ngang 3 m, phào đầu tường
    const ringN = [[X0, -HW], [X0, HW], [X1, HW], [X1, -HW]];
    B.mat('stone').color(STONE); B.sweep(ringN, PROFILE.plinth(0.9), { y: 0, closed: true });
    B.mat('stucco').color(TRIM); B.sweep(ringN, PROFILE.band(1), { y: 2.75, closed: true });
    for (const z of [HW, -HW]) B.sweep(z > 0 ? [[X0, z], [X1, z]] : [[X1, z], [X0, z]], PROFILE.cornice(0.9), { y: WH - 0.38, side: 1 });
    // mái dốc (hồi tam giác vữa) + diềm chóp trên nóc
    gableRoof(B, X0, -HW, X1, HW, WH, { pitch: PITCH, over: 0.45, matKey: 'slate', color: ROOF, gable: 'stucco', gableColor: WALL, along: 'x' });
    if (HI) { B.mat('stone').color(STONE); for (let x = X0 + 0.6; x < X1 - 0.3; x += 0.8) B.box(x, ridge + 0.2, 0, 0.14, 0.45, 0.14); }
    B.mat('stone').color(STONE); B.box2(X0 - 0.2, ridge - 0.1, -0.16, X1 + 0.2, ridge + 0.05, 0.16);
    // ô thông gió mái (3 mỗi bên — thấy trên pano_257)
    for (const s of [1, -1]) for (const x of [-8, 1, 10]) { const zz = s * HW * 0.55, yy = WH + (HW - Math.abs(zz)) * Math.tan(PITCH); B.mat('stucco').color(TRIM); B.box(x, yy + 0.25, zz, 0.7, 0.6, 0.7); }
    // chóp nhỏ góc mặt đứng + thánh giá đỉnh hồi hậu cung
    for (const z of [-HW, HW]) pinnacle(B, X0, z, WH - 0.2, 0.75, 3.2, { color: STONE });
    for (const z of [-HW, HW]) pinnacle(B, X1, z, WH - 0.2, 0.75, 3.2, { color: TRIM });
    B.mat('flat').color(0xd8d2c0); B.box(X1 + 0.2, ridge + 1.0, 0, 0.14, 2.0, 0.14); B.box(X1 + 0.2, ridge + 1.4, 0, 0.14, 0.14, 1.1);

    // ===== HẬU CUNG đa giác (4 mặt, mỗi mặt 1 cửa vòm nhọn) + mái nửa nón =====
    for (let i = 0; i < AP.length - 1; i++) {
      B.push(); const Lw = B.onWall(AP[i], AP[i + 1]); B.mat('stucco').color(WALL);
      const h = { u0: Lw / 2 - 0.65, u1: Lw / 2 + 0.65, v0: 3.2, v1: 8.2, arch: 'pointed' };
      B.wall(Lw, 0, WH, [h], { depth: 0.45 }); lancet(B, Lw / 2, h.v0, 1.3, h.v1 - h.v0);
      B.pop();
    }
    B.mat('stone').color(STONE); B.sweep(AP, PROFILE.plinth(0.9), { y: 0, side: 1, capEnds: false });
    B.mat('stucco').color(TRIM); B.sweep(AP, PROFILE.cornice(0.8), { y: WH - 0.34, side: 1, capEnds: false });
    {
      const apex = [X1, WH + 6 * Math.tan(PITCH), 0], ov = 0.45, E = AP.map(([x, z]) => { const dx = x - X1, dz = z, l = Math.hypot(dx, dz) || 1; return [x + dx / l * ov, WH - ov * Math.tan(PITCH) * 0.6, z + dz / l * ov]; });
      B.mat('slate').color(ROOF);
      for (let i = 0; i < E.length - 1; i++) {
        const a = E[i], b = E[i + 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [apex[0] - a[0], apex[1] - a[1], apex[2] - a[2]];
        const ny = u[2] * v[0] - u[0] * v[2];
        B.poly(ny > 0 ? [a, b, apex] : [a, apex, b]);
      }
    }

    // ===== THÁP CHUÔNG =====
    const tf = faces(TX0, -THW, TX1, THW), TWd = 2 * THW;
    const lanc = [2.15, 4, 5.85];
    for (const key of ['nx', 'pz', 'px', 'nz']) {
      const [p0, p1] = tf[key]; B.push(); const Lw = B.onWall(p0, p1); B.mat('stucco').color(WALL);
      const holes = [];
      // tầng chuông: 3 cửa vòm nhọn lá chớp + 3 ô tròn phía trên
      for (const u of lanc) holes.push({ u0: u - 0.55, u1: u + 0.55, v0: 15.0, v1: 20.4, arch: 'pointed' });
      for (const u of lanc) holes.push({ u0: u - 0.55, u1: u + 0.55, v0: 21.15, v1: 22.25, arch: 'circle' });
      const front = key === 'nx', door = { u0: Lw / 2 - 1.5, u1: Lw / 2 + 1.5, v0: 0.45, v1: 6.0, arch: 'pointed' }, rose = { u0: Lw / 2 - 1.7, u1: Lw / 2 + 1.7, v0: 7.6, v1: 11.0, arch: 'circle' };
      const slits = [Lw / 2 - 1.1, Lw / 2 + 1.1].map((u) => ({ u0: u - 0.5, u1: u + 0.5, v0: 7.6, v1: 12.0, arch: 'pointed' }));
      if (front) holes.push(door, rose); else if (key !== 'px') holes.push(...slits);
      B.wall(Lw, 0, TH, holes, { depth: 0.5 });
      for (const u of lanc) {
        lancet(B, u, 15.0, 1.1, 5.4, { kind: 'shutterClosed', shutterColor: LOUV });
        if (HI || key === 'nx') roseWindow(B, u, 21.7, 0.55, { depth: 0.35, petals: lod(6, 4), frame: 0.12, color: TRIM, glassColor: 0x3d4652 });
        else { B.mat('flat').color(0x3d4652); B.push().translate(u, 21.7, -0.3); B.box(0, 0, 0, 0.9, 0.9, 0.05); B.pop(); }
      }
      if (front) {
        windowUnit(B, door.u0, door.v0, 3.0, 5.55, { arch: 'pointed', kind: 'door', depth: 0.5, sill: false, frame: 0.3, frameColor: TRIM, shutterColor: DOOR });
        roseWindow(B, Lw / 2, 9.3, 1.7, { depth: 0.5, petals: 12, frame: 0.3, color: TRIM, glassColor: GLASS });
        B.mat('stucco').color(TRIM); B.box(Lw / 2, 6.95, 0.12, 3.9, 0.22, 0.3);   // gờ trên cửa
      } else if (key !== 'px') for (const h of slits) lancet(B, h.u0 + 0.5, 7.6, 1.0, 4.4);
      B.pop();
    }
    const tring = [[TX0, -THW], [TX0, THW], [TX1, THW], [TX1, -THW]];
    B.mat('stone').color(STONE); B.sweep(tring, PROFILE.plinth(0.9), { y: 0, closed: true });
    B.mat('stucco').color(TRIM);
    for (const y of [6.9, 12.7]) B.sweep(tring, PROFILE.band(1.2), { y, closed: true });
    B.sweep(tring, PROFILE.cornice(1.1), { y: TH - 0.46, closed: true });
    B.sweep(tring, PROFILE.band(1.0), { y: 14.3, closed: true });
    // dải vòm nhỏ dưới phào (corbel table) — 1 hàng gờ đá mỗi 0,8 m
    if (HI) { B.mat('stone').color(STONE); for (const [p0, p1] of Object.values(tf)) { B.push(); const Lw = B.onWall(p0, p1); for (let u = 0.9; u < Lw - 0.6; u += 0.8) B.box(u, TH - 0.75, 0.08, 0.18, 0.4, 0.16); B.pop(); } }
    B.mat('flat').color(0x5a5f66); B.flatPoly(tring, TH - 0.05);
    balustrade(B, tring.map(([x, z]) => [x + (x < -18 ? 0.25 : -0.25), z * 0.94]), TH, { h: 0.9, pitch: 0.32, postEvery: 2.6, color: TRIM, closed: true, geom: true });
    // 4 tháp góc bát giác (suốt thân) + chóp nhọn
    const n8 = 8;
    for (const [x, z] of tring) {
      B.mat('stucco').color(WALL);
      B.lathe(x, z, [[0.62, 0], [0.62, TH + 1.3]], n8, { facets: true, a0: Math.PI / 8, a1: Math.PI / 8 + Math.PI * 2 });
      B.mat('stone').color(STONE); B.lathe(x, z, [[0.62, TH + 1.3], [0.78, TH + 1.42], [0.78, TH + 1.6]], n8, { cap: true, facets: true, a0: Math.PI / 8, a1: Math.PI / 8 + Math.PI * 2 });
      spire(B, x, z, TH + 1.6, 0.7, 3.8, { sides: 8, matKey: 'stone', color: TRIM, band: false, ball: HI, crossColor: TRIM });
    }
    // bậc cửa chính (ra phía −X)
    B.push().translate(TX0, 0, 0).rotateY(-Math.PI / 2); steps(B, 0, 0, 0.45, 4.4, 3, { rise: 0.15, tread: 0.35, color: STONE }); B.pop();

    // ===== VA CHẠM =====
    k.solid(ringN, ridge);
    k.solid(tring, TH);
    k.solid(AP, WH);
    return { entrance: { point: k.toWorld(TX0, 0), normal: [-Math.cos(k.F.th), Math.sin(k.F.th)] }, /* LMSIGN1: tower portal */ tower: TH + 1.6 + 3.8, ridge: +ridge.toFixed(1) };
  },
};
