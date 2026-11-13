// js/lm/_dummy2.js — BẢNG MẪU ĐỢT 2 (chỉ bật bằng ?lmproc=dummy2:<tên>, vd dummy2:nhatho — KHÔNG phát hành, không phải công trình
// thật). Dựng vào khung của <tên> (TARGETS) nên GLB LM_REPLACES của tên đó thôi nạp ⇒ kiểm cơ chế THAY GLB + mọi thành phần kit
// mới: vòm nhọn/lỗ tròn, cửa hoa hồng, trụ chống, chóp nhọn + pinnacle, mặt đồng hồ, mái mansard + cửa mái, hàng cột đôi ionic +
// trán tường, mái chồng diêm, tam quan, chuông, material slate/brick.
import { COL, windowUnit, buttress, spire, pinnacle, roseWindow, clockFace, pediment, colonnade, mansardRoof, tieredVnRoof, vnRidge, tamQuan, bell, steps, PROFILE } from './kit.js';

export default {
  target: 'trienlam',   // (dummy2:<tên> ghi đè — index.js dùng TARGETS[<tên>])
  exempt: true,
  build(k) {
    k.frameOBB();
    const B = k.builder();
    // ---- 1. tháp chuông gothic (trái): thân 6 × 6 m cao 16, cửa vòm nhọn, hoa hồng, trụ chống góc, chóp bát giác + 4 pinnacle ----
    const tx = -14, tz = 0, TW = 6, TH = 16;
    const ring = [[tx - TW / 2, tz - TW / 2], [tx + TW / 2, tz - TW / 2], [tx + TW / 2, tz + TW / 2], [tx - TW / 2, tz + TW / 2]];
    B.mat('stucco').color(COL.stuccoWhite);
    B.push(); B.onWall([tx - TW / 2, tz + TW / 2], [tx + TW / 2, tz + TW / 2]);
    const door = { u0: 1.9, u1: 4.1, v0: 0, v1: 4.6, arch: 'pointed' }, rose = { u0: 1.6, u1: 4.4, v0: 6.2, v1: 9.0, arch: 'circle' }, bellW = { u0: 2.2, u1: 3.8, v0: 11.2, v1: 14.4, arch: 'pointed', k: 0.8 };
    B.wall(TW, 0, TH, [door, rose, bellW], { depth: 0.5 });
    windowUnit(B, door.u0, door.v0, 2.2, 4.6, { arch: 'pointed', kind: 'door', depth: 0.5, sill: false, shutterColor: COL.woodDark });
    roseWindow(B, 3, 7.6, 1.4, { depth: 0.5 });
    windowUnit(B, bellW.u0, bellW.v0, 1.6, 3.2, { arch: 'pointed', kind: 'shutterClosed', depth: 0.5, shutterColor: COL.woodDark });
    buttress(B, 0.35, 0, TH - 1, { w: 0.7, d: 1.0, stages: 3 });
    buttress(B, TW - 0.35, 0, TH - 1, { w: 0.7, d: 1.0, stages: 3 });
    B.pop();
    for (const [p0, p1] of [[ring[1], ring[0]], [ring[0], ring[3]], [ring[2], ring[1]]]) { B.push(); const L = B.onWall(p0, p1); B.mat('stucco').color(COL.stuccoWhite); B.wall(L, 0, TH, [{ u0: L / 2 - 0.8, u1: L / 2 + 0.8, v0: 11.2, v1: 14.4, arch: 'pointed', k: 0.8 }], { depth: 0.5 }); B.pop(); }
    B.mat('stucco').color(COL.trimWhite); B.sweep(ring, PROFILE.cornice(1.2), { y: TH - 0.2, closed: true });
    spire(B, tx, tz, TH + 0.3, 3.0, 13, { cross: true });
    for (const [px, pz] of ring) pinnacle(B, px, pz, TH + 0.2, 0.6, 3.2);
    // ---- 2. tháp đồng hồ + mái mansard (giữa) ----
    const cx = 0, CW = 7, CH = 11;
    B.mat('brick').color(0xb4573e); B.box2(cx - CW / 2, 0, -CW / 2, cx + CW / 2, CH, CW / 2, { skip: ['bottom'] });
    B.push(); B.onWall([cx - CW / 2, CW / 2], [cx + CW / 2, CW / 2]); clockFace(B, CW / 2, CH - 2.2, 1.4, { z0: 0.08 }); B.pop();
    mansardRoof(B, cx - CW / 2, -CW / 2, cx + CW / 2, CW / 2, CH, { lowerH: 3, inset: 0.8, dormers: 1, over: 0.3 });
    // ---- 3. tiền sảnh cột đôi ionic + trán tường (phải) ----
    const px0 = 6, px1 = 18, pz = 3;
    B.mat('stone').color(COL.stone); B.box2(px0 - 1, -0.3, pz - 3.5, px1 + 1, 0.9, pz + 1, { skip: ['bottom'] });
    steps(B, (px0 + px1) / 2, pz + 1, 0.9, 10, 5, { rise: 0.18 });
    const cl = colonnade(B, px0, px1, pz, 0.9, 7.5, { n: 3, paired: true, pairGap: 1.0, r: 0.38, order: 'ionic', color: COL.stuccoCream });
    pediment(B, px0 - 0.8, px1 + 0.8, cl.top, pz + 0.75, { depth: 1.8, color: COL.stuccoCream });
    B.mat('stucco').color(COL.stuccoCream); B.box2(px0 - 1, 0.9, pz - 3.5, px1 + 1, cl.top, pz - 1.6, { skip: ['bottom'] });
    // ---- 4. tam quan + gác chuông chồng diêm (sau) ----
    B.lodTier('near');
    tamQuan(B, 0, -9, 0, { wm: 3.4, hm: 4.4, ws: 2.2, hs: 3.2 });
    B.lodTier('core');
    B.mat('wood').color(COL.woodRed);
    for (const [x, z] of [[12, -9], [16, -9], [12, -5.5], [16, -5.5]]) B.cyl(x, z, 0, 4.2, 0.2, 0.18, 10);
    const roofs = tieredVnRoof(B, 12, -9, 16, -5.5, 4.2, { tiers: 3, gap: 1.7, shrink: 0.45, over: 1.0, lift: 0.6, flare: 0.45, ridgeK: 0.4 });
    for (const rf of roofs) vnRidge(B, rf, { w: 0.25, h: 0.3, dragons: false, pearl: rf === roofs[roofs.length - 1] });
    bell(B, 14, -7.25, 2.2, 1.6);
    // ---- va chạm ----
    k.solid(ring, TH);
    k.solid([[cx - CW / 2, -CW / 2], [cx + CW / 2, -CW / 2], [cx + CW / 2, CW / 2], [cx - CW / 2, CW / 2]], CH);
    k.solid([[px0 - 1, pz - 3.5], [px1 + 1, pz - 3.5], [px1 + 1, pz - 1.6], [px0 - 1, pz - 1.6]], cl.top);
    return { dummy2: true };
  },
};
