// js/lm/_dummy.js — MODULE KIỂM HẠ TẦNG LMPROC (chỉ bật bằng ?lmproc=dummy; KHÔNG phát hành, KHÔNG phải Triển lãm thật).
// Dựng trong footprint Trung tâm Triển lãm một "bảng mẫu" dùng MỌI thành phần kit: tường có lỗ (vòm + chữ nhật) + cửa chớp,
// phào/đai/bệ vuốt, lan can con tiện, cột cổ điển + bậc, mái hông ngói Tây, mái đình đao cong + bờ nóc/rồng/kìm, vòm + đèn lồng,
// rào sắt + trụ, cột cờ, biển tên. Mục đích: kiểm gỡ dấu vết cũ, va chạm, draw call / tam giác, gộp freezeStatic, LITE.
import { COL, windowUnit, column, balustrade, ironFence, steps, hipRoof, vnRoof, vnRidge, dome, flagpole, pier, PROFILE } from './kit.js';

export default {
  target: 'trienlam',
  exempt: true,   // bảng mẫu dùng MỌI material — miễn ngân sách call trong tools/lm_check.mjs
  build(k) {
    k.frameOBB();                                   // X dọc 57 m, +Z ra mặt tiền (đông, quảng trường)
    const B = k.builder();
    const L = Math.min(54, (k.size ? k.size[0] : 57) - 3), D = 9, H1 = 4.8, H2 = 9.4, x0 = -L / 2, x1 = L / 2, z0 = -D / 2, z1 = D / 2;
    // ---- thân 2 tầng: 4 tường (người đứng NGOÀI thấy p0 trái, p1 phải) ----
    const bays = 9, bw = (x1 - x0) / bays, holesF = [];
    for (let i = 0; i < bays; i++) {
      const cx = x0 + bw * (i + 0.5);
      holesF.push({ u0: cx - x0 - 1.0, u1: cx - x0 + 1.0, v0: 0.6, v1: 3.9, arch: 'semi' });          // trệt: vòm
      holesF.push({ u0: cx - x0 - 0.8, u1: cx - x0 + 0.8, v0: 5.6, v1: 8.2 });                          // lầu: chữ nhật
    }
    B.mat('stucco').color(COL.stuccoCream);
    B.push(); const LF = B.onWall([x0, z1], [x1, z1]); B.wall(LF, 0, H2, holesF, { depth: 0.35 });
    holesF.forEach((h, i) => windowUnit(B, h.u0, h.v0, h.u1 - h.u0, h.v1 - h.v0, { arch: h.arch, depth: 0.35, kind: i % 2 ? 'shutterOpen' : (i === 8 ? 'door' : 'casement'), keystone: true, lintel: true, seed: i }));
    B.pop();
    for (const [p0, p1] of [[[x1, z0], [x0, z0]], [[x0, z0], [x0, z1]], [[x1, z1], [x1, z0]]]) {
      B.push(); const Lw = B.onWall(p0, p1);
      const hs = []; const nb = Math.max(1, Math.floor(Lw / 4.5));
      for (let i = 0; i < nb; i++) { const c = (i + 0.5) * Lw / nb; hs.push({ u0: c - 0.6, u1: c + 0.6, v0: 1.0, v1: 3.4 }, { u0: c - 0.6, u1: c + 0.6, v0: 5.8, v1: 8.0 }); }
      B.mat('stucco').color(COL.stuccoCream); B.wall(Lw, 0, H2, hs, { depth: 0.3 });
      hs.forEach((h, i) => windowUnit(B, h.u0, h.v0, 1.2, h.v1 - h.v0, { kind: i % 2 ? 'shutterClosed' : 'casement', seed: i + 50 }));
      B.pop();
    }
    // ---- phào/đai/bệ quanh thân + mái bằng + lan can con tiện ----
    const ring = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    B.mat('stucco').color(COL.trimWhite);
    B.sweep(ring, PROFILE.plinth(1.1), { y: -0.2, closed: true });
    B.sweep(ring, PROFILE.band(1.2), { y: H1, closed: true });
    B.sweep(ring, PROFILE.cornice(1.3), { y: H2 - 0.1, closed: true });
    B.mat('stone').color(0x9d9a92); B.flatPoly(ring, H2 + 0.4);
    balustrade(B, [[x0 + 0.3, z1 + 0.25], [x1 - 0.3, z1 + 0.25]], H2 + 0.45, { h: 0.95 });
    // ---- tiền sảnh cột (4 cột Tuscan + đầu hồi phẳng) + bậc ----
    const pc = 0, pz = z1 + 2.6;
    for (const dx of [-4.5, -1.5, 1.5, 4.5]) column(B, pc + dx, pz, 0.45, H1 - 0.45, { r: 0.32 });
    B.mat('stucco').color(COL.trimWhite); B.box(pc, H1 + 0.35, pz - 1.0, 10.6, 0.7, 3.4);
    steps(B, pc, z1 + 3.4, 0.45, 10, 3, { rise: 0.15 });
    B.mat('stone').color(COL.stone); B.box2(pc - 5.6, -0.3, z1, pc + 5.6, 0.45, z1 + 3.4, { skip: ['bottom'] });
    // ---- vòm góc trái (trên mái) ----
    dome(B, x0 + 3.2, z0 + 3.2, H2 + 0.4, 2.4, { h: 2.4 });
    // ---- khối mái ngói Tây (giữa phải) + đình mái cong (cuối phải) ----
    B.mat('stucco').color(COL.stuccoYellow); B.box2(x1 - 20, H2 + 0.4, z0 + 1, x1 - 12, H2 + 3.4, z1 - 1, { skip: ['bottom'] });
    hipRoof(B, x1 - 20, z0 + 1, x1 - 12, z1 - 1, H2 + 3.4, { pitch: 0.55, over: 0.5 });
    B.mat('wood').color(COL.lacquerRed);
    for (const [cx, cz] of [[x1 - 9, z0 + 1.6], [x1 - 2, z0 + 1.6], [x1 - 9, z1 - 1.6], [x1 - 2, z1 - 1.6]]) B.cyl(cx, cz, H2 + 0.4, H2 + 3.6, 0.22, 0.2, 10);
    const roof = vnRoof(B, x1 - 9, z0 + 1.6, x1 - 2, z1 - 1.6, H2 + 3.6, { over: 1.1, lift: 0.7, flare: 0.5, ridgeK: 0.45 });
    vnRidge(B, roof);
    // ---- rào sắt + cổng 2 trụ trước sân, cột cờ ----
    B.lodTier('near');
    ironFence(B, [[x0, z1 + 8], [pc - 3, z1 + 8]], 0, { h: 1.8 });
    ironFence(B, [[pc + 3, z1 + 8], [x1, z1 + 8]], 0, { h: 1.8 });
    B.mat('stucco').color(COL.stuccoCream); pier(B, pc - 3.4, z1 + 8, 0, 3.2, { w: 0.8, top: 'lotus' }); pier(B, pc + 3.4, z1 + 8, 0, 3.2, { w: 0.8, top: 'lotus' });
    flagpole(B, x0 + 2, z1 + 6, 0, 9);
    B.lodTier('core');
    // ---- biển tên (chỉ cho dummy) ----
    const S = k.builder();
    S.use('sign', k.sign('LMPROC — KIỂM HẠ TẦNG', { w: 1024, h: 128 }));
    S.quad([-6, H2 - 1.35, z1 + 0.42], [6, H2 - 1.35, z1 + 0.42], [6, H2 - 0.35, z1 + 0.42], [-6, H2 - 0.35, z1 + 0.42], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    // ---- va chạm: thân + tiền sảnh ----
    k.solid(ring, H2);
    k.solid([[pc - 5.6, z1], [pc + 5.6, z1], [pc + 5.6, z1 + 3.4], [pc - 5.6, z1 + 3.4]], H1);
    return { dummy: true };
  },
};
