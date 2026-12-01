// js/lm/chuahang.js — CHÙA DƯ HÀNG (Phúc Lâm tự, 121 Chùa Hàng) tự dựng (LMPROC đợt 2, 23/10/2026 — THAY assets/chuahang.glb Meshy
// + các khối thủ tục thô 'lm_chuahang' của world.js).
// Nguồn số: footprint OSM way 236830096 (LM_POLY.chuahang, khuôn viên 61 × 63 m + phần lồi sau 9,5 × 11 m), khung + hộp GLB cũ đo
// trong game (tools/qa/lm_fitdump.mjs: gác 15,9 × 16 × 11,54 m, tâm cách mép tây 9 m — lm2_survey.md). KHÔNG có pano trong 200 m
// ⇒ tỉ lệ/màu theo GLB cũ (gác 3 tầng mái đao cong) + mẫu chùa Bắc Bộ (tam quan gác chuông, chính điện chồng diêm chữ Đinh, hậu
// cung, 2 dãy nhà tổ/nhà khách, vườn tháp); nên hiệu chỉnh bằng ảnh chủ dự án tự chụp.
//
// KHUNG local = khung GLB cũ (world.lmFit.chuahang; ngoài game tính lại y công thức world.js): gốc = tâm gác, +Z = mặt tiền (tây,
// ra ngõ phố Chùa Hàng), mép trước khuôn viên z ≈ 9, mép sau z ≈ −54, ngang x ±30,6. Bố cục giữ ĐÚNG chỗ các khối cũ (chính điện
// z −13…−31 ±12, hậu cung −35…−43 ±15, 2 dãy |x| 19…27) vì 7 cây sân (trees.js) trồng TRƯỚC hook theo các khối đó — không gỡ được.
//  GÁC CHUÔNG TAM QUAN: tầng dưới xây (vữa vàng đất) 12 × 7,6 m, 3 lối cuốn vòm (giữa 3 m, bên 1,9 m) xuyên trước–sau, 4 trụ
//  đắp ô câu đối; mái 1 đao cong rộng 15,6 m (= GLB); tầng 2 gỗ son 8,4 × 5,8 m, hốc chuông trước/sau (chuông đồng); tầng 3 gỗ có
//  ô tròn; nóc 11,4 m + bờ nóc lưỡng long chầu nguyệt. Biển "CHÙA DƯ HÀNG" trên vòm giữa (2 mặt). Tường bao 2,4 m mái ngói 2 bên.
//  CHÍNH ĐIỆN (tiền đường 7 gian 24 × 10 m) mái chồng diêm 2 tầng, hiên cột son, cửa bức bàn; THƯỢNG ĐIỆN 9 × 12 m nối sau (chữ
//  Đinh); HẬU CUNG 28 × 7 m; 2 DÃY NHÀ 32 × 7 m hiên quay vào sân; nhà phụ phần lồi sau; vườn tháp (TIER ≥ 2).
// A10: 6 draw thật = ngói, gỗ, vữa/đá, đầu ngói instanced, rồng instanced, atlas biển. ≤35k/12k TIER3/1.
import { COL, rgb, mixc, hash2, seg, steps, vnRoof, vnRidge, gableRoof, bell, templeAtlas, ridgeDragons, lantern, roofTileInstances } from './kit.js';

// ---- màu (sRGB). map tileVN ≈ ×0,4 tuyến tính ⇒ đỉnh mái phải sáng (§5b); mặt dưới mái úp ⇒ sáng hơn thật ----
const C = {
  tile: 0xf2a982, tileMoss: 0xc4b896, tileLight: 0xfcc8a2,
  ridge: 0x9e978a, ridgeBand: 0x7a7468, pearl: 0xc9a85a,
  under: 0x9a7658,
  wall: 0xe3c682, wallBase: 0xa89a80, trim: 0xf0e2bc, panel: 0xc9ac6c, panelTxt: 0x8a6a3a,
  wood: 0xa65a3c, woodDark: 0x7a3e2a, col: 0xb44a34,
  door: 0xb85440, doorFrame: 0xe0a868, doorGap: 0x5c2a1e, latBack: 0x4a2c20, latBar: 0xd8a070,
  stone: 0x9d978b, stoneDark: 0x7a756c, path: 0xb2ab9e,
  shadow: 0x3a2b20, ceil: 0x8a6448,
};

// nhiễu giá trị liền mạch + loang màu ngói (rêu, ngói thay mới) theo toạ độ thế giới — như dinhhk
function vnoise(x, z) {
  const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
const tileVerts = (B) => { const b = B.bufs.get('tileVN|core'); return b ? b.p.length / 3 : 0; };
function mottle(B, from) {
  const b = B.bufs.get('tileVN|core'); if (!b) return;
  const moss = rgb(C.tileMoss), light = rgb(C.tileLight);
  for (let i = from; i < b.p.length / 3; i++) {
    const x = b.p[i * 3], y = b.p[i * 3 + 1], z = b.p[i * 3 + 2];
    const n1 = vnoise(x / 3.3, z / 3.3) * 0.65 + vnoise(x / 1.2 + 7.3, (y + z) / 1.2) * 0.35, n2 = vnoise(x / 0.8 + 31, z / 0.8 - 5);
    const m = mixc([b.c[i * 3], b.c[i * 3 + 1], b.c[i * 3 + 2]], moss, Math.min(0.45, Math.max(0, n1 - 0.48) * 1.2));
    const o = mixc(m, light, Math.max(0, n2 - 0.74) * 1.5);
    b.c[i * 3] = o[0]; b.c[i * 3 + 1] = o[1]; b.c[i * 3 + 2] = o[2];
  }
}
// điểm mặt mái vnRoof cạnh i (0 −Z, 1 +X, 2 +Z, 3 −X) gần nhất theo phương ngang với (x, z) — lưới thô rồi tinh
function roofPt(roof, i, x, z, dy = 0) {
  let best = null, bs = 0, bt = 0;
  const test = (s, t) => { if (s < 0 || s > 1 || t < 0 || t > 1) return; const p = roof.surf(i, s, t); const d = (p[0] - x) ** 2 + (p[2] - z) ** 2; if (best === null || d < best) { best = d; bs = s; bt = t; } };
  for (let a = 0; a <= 24; a++) for (let b = 0; b <= 16; b++) test(a / 24, b / 16);
  for (let h = 1 / 24; h > 1e-3; h /= 3) { const s0 = bs, t0 = bt; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) test(s0 + a * h / 3, t0 + b * h / 3); }
  return roof.surf(i, bs, bt, dy);
}
// cốt GẦM mái thấp nhất dọc đoạn (x0,z0)→(x1,z1) trên cạnh i
function underMin(roof, i, x0, z0, x1, z1, th, n = 6) {
  let y = 1e9; for (let j = 0; j <= n; j++) { const t = j / n; y = Math.min(y, roofPt(roof, i, x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, -th)[1]); }
  return y;
}
// dầm hộp theo đoạn 3D a→b
function beam(B, a, b, w, h) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], lh = Math.hypot(dx, dz), L = Math.hypot(lh, dy);
  B.push().translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2).rotateY(Math.atan2(-dz, dx)).rotateZ(Math.atan2(dy, lh));
  B.box(0, 0, 0, L, h, w);
  return B.pop();
}
// mái ngói đao cong + loang + bờ nóc
function roofVN(B, HI, x0, z0, x1, z1, y, o, ridge) {
  const t0 = tileVerts(B);
  const big = Math.max(x1 - x0, z1 - z0);
  const rf = vnRoof(B, x0, z0, x1, z1, y, { color: C.tile, under: C.under, ns: big > 14 ? (HI ? 12 : 8) : (HI ? 10 : 6), nt: HI ? 4 : 3, thick: 0.2, large: true, ...o });
  mottle(B, t0);
  if (ridge) {
    vnRidge(B, rf, { color: C.ridge, pearlColor: C.pearl, curls: HI && y > 6, hipSegments: HI ? 8 : 3, ...ridge, dragons: false });
    if (y > 6 || (ridge.dragons !== false && big > 16)) ridgeDragons(B, rf, B.templeSheet, { width: 2.6, height: 1.35, y: 0.45, instanced: true });
  }
  if (HI || y > 6) roofTileInstances(B, rf, B.templeSheet, { pitch: HI ? 0.85 : 1.5 });
  return rf;
}
// cột gỗ son trên chân tảng đá
function column(B, x, z, y0, y1, r, n) {
  B.mat('stone').color(C.stone).lathe(x, z, [[r * 1.5, y0 - 0.01], [r * 1.5, y0 + 0.08], [r * 1.2, y0 + 0.18], [r * 1.05, y0 + 0.2]], n, { cap: false });
  B.mat('wood').color(C.col).lathe(x, z, [[r * 1.02, y0 + 0.18], [r, y0 + 0.6], [r * 0.92, y1]], n);
}
// cửa bức bàn trong khung tường (u dọc tường, v = y, z ra ngoài): 4 cánh, khung + ô song trên + ô hộc giữa
function doorBay(B, HI, u0, u1, v0, v1, z) {
  const nl = 4, lw = (u1 - u0) / nl, H = v1 - v0, yL = v0 + H * 0.74;
  B.mat('wood').color(C.door).quad([u0, v0, z], [u1, v0, z], [u1, yL, z], [u0, yL, z]);
  B.mat('flat').color(0x9f6538).light(0.08).quad([u0, yL, z], [u1, yL, z], [u1, v1, z], [u0, v1, z]).light(0);
  B.mat('wood');
  for (let j = 0; j < nl; j++) {
    const a = u0 + j * lw, cx = a + lw / 2;
    if (j) B.color(C.doorGap).box(a, (v0 + v1) / 2, z + 0.02, 0.04, H, 0.04, { skip: ['nz', 'nx', 'px', 'top', 'bottom'] });
    if (!HI) continue;
    B.color(C.doorFrame);
    for (const s of [-1, 1]) B.box(cx + s * (lw / 2 - 0.05), (v0 + v1) / 2, z + 0.03, 0.08, H, 0.05, { skip: ['nz', 'nx', 'px', 'top', 'bottom'] });
    for (const f of [0.03, 0.24, 0.7, 0.74, 0.97]) B.box(cx, v0 + H * f, z + 0.03, lw - 0.1, 0.08, 0.05, { skip: ['nz', 'nx', 'px', 'top', 'bottom'] });
    B.color(C.woodDark).box(cx, v0 + H * 0.47, z + 0.02, lw * 0.45, H * 0.26, 0.03, { skip: ['nz', 'nx', 'px', 'top', 'bottom'] });
    B.color(C.latBar);
    for (let q = 1; q < 4; q++) B.box(a + 0.08 + (lw - 0.16) * q / 4, (yL + v1) / 2, z + 0.03, 0.035, v1 - yL - 0.1, 0.035, { skip: ['nz', 'nx', 'px', 'top', 'bottom'] });
  }
  if (!HI) { B.color(C.latBar); const nb = Math.max(4, Math.round((u1 - u0) / 0.4)); for (let j = 1; j < nb; j++) B.box(u0 + (u1 - u0) * j / nb, (yL + v1) / 2, z + 0.03, 0.05, v1 - yL - 0.1, 0.04, { skip: ['nz', 'nx', 'px', 'top', 'bottom'] }); }
}
// ô thoáng tròn có chữ thập gỗ (trong khung tường)
function roundWin(B, HI, cu, cv, r, z) {
  if (!HI) return;
  B.mat('wood').color(C.latBar);
  B.box(cu, cv, z, 2 * r, 0.07, 0.06, { skip: ['nz'] }); B.box(cu, cv, z, 0.07, 2 * r, 0.06, { skip: ['nz'] });
}

// NHÀ CHÙA một tầng mái (tuỳ chọn chồng diêm), trong khung con: rộng W (x), sâu D (z), mặt tiền +Z, hiên sâu porch có hàng cột.
// opt: pl nền, eave chân mái, rise, over, bays, front (cửa bức bàn mặt tiền), back/sideWalls, upper {inset, h, rise, over}
function hall(B, k, HI, { W, D, pl = 0.5, eave = 3.4, rise = 2.8, over = 1.6, lift = 0.9, flare = 0.7, ridgeK = 0.55, bays = 5, porch = 1.6, front = true, walls = [1, 1, 1], steps: st = true, upper = null, ridge = {}, doorBays = null, nC = seg(12) }) {
  const W2 = W / 2, D2 = D / 2, zf = D2 - porch;
  // nền đá + bậc
  B.mat('stone').color(C.stone).box2(-W2 - 0.45, -0.4, -D2 - 0.45, W2 + 0.45, pl, D2 + 0.45, { skip: ['bottom'] });
  B.color(C.stoneDark);
  for (const [x0, z0, x1, z1] of [[-W2 - 0.5, D2 + 0.2, W2 + 0.5, D2 + 0.5], [-W2 - 0.5, -D2 - 0.5, W2 + 0.5, -D2 - 0.2]]) B.box2(x0, pl - 0.1, z0, x1, pl + 0.01, z1, { skip: ['bottom'] });
  if (st) steps(B, 0, D2 + 0.45, pl - 0.16, Math.min(W * 0.4, 5.2), 3, { rise: 0.16, tread: 0.32, color: C.stone });
  // mái (dựng trước — tường bám gầm)
  const roof = roofVN(B, HI, -W2, -D2, W2, D2, eave, { rise, over, lift, flare, ridgeK, sag: 0.24 }, upper ? null : { w: 0.42, h: 0.55, ...ridge });
  const TH = 0.2;
  // hàng cột hiên (mặt tiền) + 2 cột hồi hiên
  const xs = []; for (let i = 0; i <= bays; i++) xs.push(-W2 + W * i / bays);
  if (front) {
    for (let j = 0; j < bays; j++) if (j % (HI ? 2 : 4) === 0 || bays <= 3) lantern(B, (xs[j] + xs[j + 1]) / 2, D2 + over * 0.72, eave - 0.05);
    for (const x of xs) column(B, x, D2, pl, roofPt(roof, 2, x, D2, -TH)[1] - 0.04, 0.2, nC);
    B.mat('wood').color(C.woodDark);
    const yb = underMin(roof, 2, -W2, D2, W2, D2, TH) - 0.12;
    B.box(0, yb, D2, W, 0.22, 0.22);                              // xà đầu cột hiên
    for (const x of xs) beam(B, [x, yb, D2], [x, yb + 0.15, zf], 0.16, 0.18);   // kẻ hiên
  }
  // tường: mặt tiền (lùi porch) cửa bức bàn; hồi + hậu ô thoáng tròn
  const wallTop = (i, x0, z0, x1, z1) => underMin(roof, i, x0, z0, x1, z1, TH) - 0.03;
  const segWall = (p0, p1, i, holes, after) => {
    B.push(); const L = B.onWall(p0, p1);
    const top = wallTop(i, p0[0], p0[1], p1[0], p1[1]);
    B.mat('stucco').color(C.wall).wall(L, pl, top, holes, { depth: 0.28 });
    B.color(C.wallBase).box(L / 2, pl + 0.22, 0.03, L, 0.44, 0.06, { skip: ['nz', 'bottom'] });
    B.mat('wood').color(C.woodDark).box(L / 2, top - 0.1, 0.04, L, 0.2, 0.08, { skip: ['nz'] });
    if (after) after(L, top);
    B.pop();
  };
  if (front) {
    const db = doorBays || xs.slice(0, -1).map((_, i) => i);
    const holes = db.map((i) => ({ u0: xs[i] + W2 + 0.3, u1: xs[i + 1] + W2 - 0.3, v0: pl + 0.12, v1: Math.min(eave + 0.2, 3.3), cap: false }));
    segWall([-W2, zf], [W2, zf], 2, holes, () => { for (const h of holes) doorBay(B, HI, h.u0, h.u1, h.v0, h.v1, -0.14); });
  }
  const circ = (L, n) => { if (!HI) n = Math.min(n, 2); const out = []; for (let j = 0; j < n; j++) { const cu = L * (j + 0.5) / n; out.push({ u0: cu - 0.45, u1: cu + 0.45, v0: pl + 1.3, v1: pl + 2.2, arch: 'circle', segments: HI ? 12 : 8, cap: C.shadow, depth: 0.2 }); } return out; };
  const sideWin = (L, n) => (L2) => { if (HI) for (let j = 0; j < n; j++) roundWin(B, HI, L * (j + 0.5) / n, pl + 1.75, 0.45, -0.12); void L2; };
  const zs = front ? zf : D2;
  if (walls[0]) { const L = zs + D2; segWall([W2, zs], [W2, -D2], 1, circ(L, Math.max(1, Math.round(L / 5))), sideWin(L, Math.max(1, Math.round(L / 5)))); }
  if (walls[2]) { const L = zs + D2; segWall([-W2, -D2], [-W2, zs], 3, circ(L, Math.max(1, Math.round(L / 5))), sideWin(L, Math.max(1, Math.round(L / 5)))); }
  if (walls[1]) { const n = Math.max(1, Math.round(W / 6)); segWall([W2, -D2], [-W2, -D2], 0, circ(W, n), sideWin(W, n)); }
  // CHỒNG DIÊM: thân gỗ lùi inset nhô qua mái dưới (dải ô thoáng song gỗ) + mái trên
  let top = roof;
  if (upper) {
    const a = W2 - upper.inset, b = D2 - upper.inset, y1 = eave + upper.h;
    const ybot = roofPt(roof, 2, 0, b, 0)[1] - 0.3;
    const roof2 = roofVN(B, HI, -a, -b, a, b, y1, { rise: upper.rise, over: upper.over, lift: 0.8, flare: 0.6, ridgeK: 0.6, sag: 0.18 }, { w: 0.5, h: 0.7, ...ridge });
    const t2 = Math.min(underMin(roof2, 2, -a, b, a, b, TH), underMin(roof2, 1, a, -b, a, b, TH)) - 0.03;
    for (const [p0, p1] of [[[-a, b], [a, b]], [[a, b], [a, -b]], [[a, -b], [-a, -b]], [[-a, -b], [-a, b]]]) {
      B.push(); const L = B.onWall(p0, p1);
      B.mat('wood').color(C.wood).quad([0, ybot, 0], [L, ybot, 0], [L, t2, 0], [0, t2, 0]);
      const vb = Math.max(ybot + 0.3, roofPt(roof, 2, 0, b, 0)[1] + 0.15), vt = t2 - 0.25;
      B.mat('flat').color(C.latBack).quad([0.3, vb, 0.02], [L - 0.3, vb, 0.02], [L - 0.3, vt, 0.02], [0.3, vt, 0.02]);
      B.mat('wood').color(C.latBar);
      const nb = Math.max(3, Math.round(L / (HI ? 0.32 : 0.8)));
      for (let j = 1; j < nb; j++) B.box(0.3 + (L - 0.6) * j / nb, (vb + vt) / 2, 0.05, 0.06, vt - vb, 0.06, { skip: ['nz', 'top', 'bottom'] });
      B.color(C.woodDark).box(L / 2, vt + 0.1, 0.06, L, 0.2, 0.1, { skip: ['nz'] }).box(L / 2, vb - 0.05, 0.06, L, 0.12, 0.1, { skip: ['nz'] });
      B.pop();
    }
    top = roof2;
  }
  void k;
  return { roof, top, pl };
}

export default {
  // gỡ khối thủ tục cũ (chính điện/hậu cung/2 dãy 'lm_chuahang' + va chạm lmBlock) — GLB đã không nạp (registry LM_REPLACES)
  suppress: { masses: 'all', names: ['lm_chuahang'] },
  build(k) {
    // khung = khung GLB cũ (world.js: tâm gác cách mép tây 9 m theo OBB footprint, +Z = mặt tiền)
    const fit = k.world && k.world.lmFit && k.world.lmFit.chuahang;
    let gx, gz, th;
    if (fit) { gx = fit.cx; gz = fit.cz; th = fit.th; } else {
      const o = k.obb, fs = (o.ux * k.face[0] + o.uz * k.face[1]) >= 0 ? 1 : -1, gu = fs * (o.hu - 9);
      gx = o.cx + gu * o.ux; gz = o.cz + gu * o.uz; th = Math.atan2(fs * o.ux, fs * o.uz);
    }
    k.frame(gx, gz, th, k.baseAt(k.poly));
    const B = k.builder({ night: { wash: 0.16, height: 13 }, aliases: { flat: 'stucco', stone: 'stucco' } }), HI = k.hi, nC = seg(8);
    B.templeSheet = templeAtlas('CHÙA DƯ HÀNG');

    // ================= GÁC CHUÔNG TAM QUAN (tâm 0,0) =================
    const GW = 6.0, GD = 3.8, PL = 0.45, E1 = 4.0, IN = 0.5;   // tầng xây 12 × 7,6 m, tường dày 0,5
    B.mat('stone').color(C.stone).box2(-GW - 0.6, -0.4, -GD - 0.6, GW + 0.6, PL, GD + 0.6, { skip: ['bottom'] });
    for (const s of [1, -1]) { B.push().rotateY(s > 0 ? 0 : Math.PI); steps(B, 0, GD + 0.6, PL - 0.15, 4.2, 3, { rise: 0.15, tread: 0.32, color: C.stone }); B.pop(); }
    const r1 = roofVN(B, HI, -GW, -GD, GW, GD, E1, { rise: 2.4, over: 1.8, lift: 1.0, flare: 0.8, ridgeK: 0.55, sag: 0.2 }, null);
    const top1 = underMin(r1, 2, -GW, GD, GW, GD, 0.2) - 0.03;
    // 3 lối cuốn (giữa ±1,5; bên 2,5…4,4) — tường ngoài + mặt trong, lòng vòm + trần lối đi
    const arches = [[-1.5, 1.5, 3.3], [-4.4, -2.5, 2.85], [2.5, 4.4, 2.85]];
    const holesF = arches.map(([a, b, v]) => ({ u0: a + GW, u1: b + GW, v0: PL, v1: v, arch: 'semi', cap: false }));
    for (const s of [1, -1]) {
      B.push(); if (s < 0) B.rotateY(Math.PI);
      B.push(); const L = B.onWall([-GW, GD], [GW, GD]);
      B.mat('stucco').color(C.wall).wall(L, PL, top1, holesF, { depth: IN });
      B.color(C.wallBase).box(L / 2, PL + 0.25, 0.03, L, 0.5, 0.06, { skip: ['nz', 'bottom'] });
      // 4 trụ đắp (khung các lối) + ô câu đối + gờ đầu trụ
      for (const u of [GW - 2.0, GW + 2.0, 0.55, L - 0.55]) {
        B.mat('stucco').color(C.trim).box(u, (PL + top1) / 2, 0.15, 0.85, top1 - PL, 0.3, { skip: ['nz', 'bottom'] });
        if (HI) { B.color(C.panel).box(u, PL + 1.9, 0.31, 0.5, 2.3, 0.02, { skip: ['nz'] }); B.color(C.panelTxt); for (let c = 0; c < 5; c++) B.box(u, PL + 1.0 + c * 0.45, 0.325, 0.22, 0.05, 0.01, { skip: ['nz'] }); }
      }
      B.mat('stucco').color(C.trim).box(L / 2, top1 - 0.2, 0.08, L, 0.18, 0.16, { skip: ['nz'] });   // gờ đầu tường
      for (const [a, b, v] of arches) {   // gờ viền vòm (cung) — ống mảnh bám cung
        if (!HI) continue;
        const r = (b - a) / 2, cu = (a + b) / 2 + GW, pts = []; for (let j = 0; j <= 10; j++) { const t = Math.PI * j / 10; pts.push([cu + (r + 0.12) * Math.cos(t), v - r + (r + 0.12) * Math.sin(t), 0.05]); }
        B.color(C.trim).tube(pts, 0.08, 4);
      }
      B.pop();
      // mặt trong tường (lối đi), khung ngược chiều
      B.push(); const L2 = B.onWall([GW - 0.5, GD - IN], [-GW + 0.5, GD - IN]);
      B.mat('stucco').color(C.wall).wall(L2, PL, E1, holesF.map((h) => ({ ...h, u0: L2 - (h.u1 - 0.5), u1: L2 - (h.u0 - 0.5) })), { depth: 0.001 });
      B.pop();
      B.pop();
    }
    B.mat('stucco').color(C.wall);
    for (const sx of [-1, 1]) {
      B.box2(sx * (GW - 0.5), PL, -GD, sx * GW, top1, GD, { skip: ['bottom', 'top'] });          // tường hồi (cả mặt trong)
      B.box2(sx * 1.5, PL, -GD + IN, sx * 2.5, E1, GD - IN, { skip: ['bottom', 'top'] });          // vách giữa các lối
      B.box2(sx * 4.4, PL, -GD + IN, sx * (GW - 0.5), E1, GD - IN, { skip: ['bottom', 'top'] });
    }
    for (const sx of [-1, 1]) { B.push(); B.onWall(sx > 0 ? [GW, GD] : [-GW, -GD], sx > 0 ? [GW, -GD] : [-GW, GD]); roundWin(B, HI, GD, PL + 2.0, 0.55, 0.04); B.pop(); }
    B.mat('wood').color(C.ceil).flatPoly([[-GW + 0.5, -GD + IN], [GW - 0.5, -GD + IN], [GW - 0.5, GD - IN], [-GW + 0.5, GD - IN]], 3.55, { up: false });
    B.mat('stone').color(C.path).flatPoly([[-1.5, -GD], [1.5, -GD], [1.5, GD], [-1.5, GD]], PL + 0.01);
    // TẦNG 2: thân gỗ son 8,4 × 5,8 nhô qua mái 1; hốc chuông trước/sau
    const A2 = 4.2, B2 = 2.9, E2 = 7.6;
    const r2 = roofVN(B, HI, -A2, -B2, A2, B2, E2, { rise: 1.9, over: 1.4, lift: 0.85, flare: 0.65, ridgeK: 0.55, sag: 0.16 }, null);
    const top2 = Math.min(underMin(r2, 2, -A2, B2, A2, B2, 0.2), underMin(r2, 1, A2, -B2, A2, B2, 0.2)) - 0.03;
    const y2 = E1 + 0.3;   // chân thân (khuất dưới mái 1)
    for (const [p0, p1, face] of [[[-A2, B2], [A2, B2], 1], [[A2, B2], [A2, -B2], 0], [[A2, -B2], [-A2, -B2], 1], [[-A2, -B2], [-A2, B2], 0]]) {
      B.push(); const L = B.onWall(p0, p1);
      const holes = face ? [{ u0: L / 2 - 0.85, u1: L / 2 + 0.85, v0: 5.65, v1: 7.25, arch: 'seg', rise: 0.3, cap: C.shadow, depth: 1.3 }] : [];
      if (HI) for (const c of face ? [L / 2 - 2.6, L / 2 + 2.6] : [L / 2]) holes.push({ u0: c - 0.42, u1: c + 0.42, v0: 6.0, v1: 6.84, arch: 'circle', segments: HI ? 12 : 8, cap: C.shadow, depth: 0.2 });
      B.mat('wood').color(C.wood).wall(L, y2, top2, holes, { depth: 0.3 });
      B.color(C.woodDark).box(L / 2, top2 - 0.12, 0.05, L, 0.24, 0.1, { skip: ['nz'] }).box(L / 2, 5.45, 0.05, L, 0.14, 0.1, { skip: ['nz'] });
      for (const u of [0.1, L - 0.1]) B.color(C.col).box(u, (y2 + top2) / 2, 0.06, 0.26, top2 - y2, 0.12, { skip: ['nz'] });
      if (face && HI) { B.color(C.woodDark); for (let j = 0; j < 7; j++) B.box(L / 2 - 0.75 + j * 0.25, 5.62, 0.04, 0.06, 0.14, 0.08, { skip: ['nz'] }); }   // lan can hốc
      for (const h of holes) if (h.arch === 'circle') roundWin(B, HI, (h.u0 + h.u1) / 2, (h.v0 + h.v1) / 2, 0.42, -0.08);
      B.pop();
    }
    for (const s of [1, -1]) {   // chuông đồng trong hốc + xà treo
      const z = s * (B2 - 0.7);
      bell(B, 0, z, 5.95, 1.0, { matKey: 'flat', color: 0x7a5a30 });
      B.mat('wood').color(C.woodDark).box(0, 7.18, z, 1.7, 0.12, 0.12);
    }
    // TẦNG 3: thân gỗ nhỏ có ô tròn + mái trên cùng (bờ nóc lưỡng long chầu nguyệt)
    const A3 = 2.6, B3 = 1.7, E3 = 10.0;
    const r3 = roofVN(B, HI, -A3, -B3, A3, B3, E3, { rise: 1.4, over: 1.2, lift: 0.75, flare: 0.6, ridgeK: 0.5, sag: 0.12 }, { w: 0.34, h: 0.45, pearlScale: 0.8 });
    const top3 = underMin(r3, 2, -A3, B3, A3, B3, 0.2) - 0.03, y3 = E2 + 0.6;
    for (const [p0, p1, face] of [[[-A3, B3], [A3, B3], 1], [[A3, B3], [A3, -B3], 0], [[A3, -B3], [-A3, -B3], 1], [[-A3, -B3], [-A3, B3], 0]]) {
      B.push(); const L = B.onWall(p0, p1);
      const holes = face ? [{ u0: L / 2 - 0.5, u1: L / 2 + 0.5, v0: 8.75, v1: 9.75, arch: 'circle', segments: HI ? 12 : 8, cap: C.shadow, depth: 0.2 }] : [];
      B.mat('wood').color(C.wood).wall(L, y3, top3, holes, { depth: 0.25 });
      B.color(C.woodDark).box(L / 2, top3 - 0.1, 0.05, L, 0.2, 0.1, { skip: ['nz'] });
      for (const u of [0.08, L - 0.08]) B.color(C.col).box(u, (y3 + top3) / 2, 0.06, 0.22, top3 - y3, 0.12, { skip: ['nz'] });
      if (face) roundWin(B, HI, L / 2, 9.25, 0.5, -0.08);
      B.pop();
    }
    // tàu mái tầng 1 (dầm viền dưới mép mái)
    if (HI) for (const [rf, n] of [[r1, 30], [r2, 20]]) for (let i = 0; i < 4; i++) { const pts = []; for (let j = 0; j <= n; j++) pts.push(rf.surf(i, j / n, 0.05, -0.32)); B.mat('wood').color(C.woodDark).tube(pts, 0.08, 4); }
    // Đèn giấy treo theo nhịp hiên, cả hai phía gác; không có PointLight hay tick.
    for (const z of [GD + 1.15, -GD - 1.15]) for (const x of (HI ? [-4.9, -2.0, 2.0, 4.9] : [-3.5, 3.5])) lantern(B, x, z, 4.05, { size: 1.15 });
    // BIỂN TÊN trên vòm giữa (2 mặt)
    const S = B;
    S.use('templeDetail', B.templeSheet.material).color(0xffffff);
    for (const s of [1, -1]) {
      const z = s * (GD + 0.33), x0 = -1.65 * s, x1 = 1.65 * s, ya = 3.5, yb = 3.5 + 0.6;
      S.use('templeDetail', B.templeSheet.material).color(0xffffff).quad([x0, ya, z], [x1, ya, z], [x1, yb, z], [x0, yb, z], B.templeSheet.sign);
      B.mat('wood').color(C.woodDark).box(0, (ya + yb) / 2, s * (GD + 0.3), 3.5, 0.74, 0.05);
    }
    // va chạm: 2 khối hai bên lối giữa (lối giữa đi qua được) + mái gác trên cao
    for (const sx of [-1, 1]) k.solid([[sx * 1.5, -GD], [sx * GW, -GD], [sx * GW, GD], [sx * 1.5, GD]].map(([x, z]) => [x, z]), 11.4);

    // ================= 2 TRỤ BIỂU trước tam quan (sân trước): thân vữa + ô câu đối + lồng đèn + mũ + búp sen =================
    for (const sx of [-1, 1]) {
      const x = sx * 8.4, z = 5.2, w = 0.85, yl = 5.0;
      B.mat('stone').color(C.stone).box(x, 0.25, z, w + 0.45, 0.5, w + 0.45, { skip: ['bottom'] });
      B.mat('stucco').color(C.trim).box(x, (0.5 + yl) / 2, z, w, yl - 0.5, w, { skip: ['bottom', 'top'] });
      B.box(x, yl + 0.09, z, w + 0.2, 0.18, w + 0.2).box(x, yl + 0.6, z, w * 0.9, 0.84, w * 0.9, { skip: ['bottom'] }).box(x, yl + 1.1, z, w + 0.34, 0.16, w + 0.34);
      for (const s of [1, -1]) {
        B.color(C.panel).box(x, 2.7, z + s * (w / 2 + 0.01), w * 0.55, 3.4, 0.02, { skip: [s > 0 ? 'nz' : 'pz'] });
        if (HI) { B.color(C.panelTxt); for (let c = 0; c < 6; c++) B.box(x, 1.4 + c * 0.52, z + s * (w / 2 + 0.025), 0.24, 0.06, 0.01); }
        B.mat('flat').color(0xe4af68).light(0.5).box(x, yl + 0.6, z + s * (w * 0.45 + 0.005), w * 0.42, 0.46, 0.01).light(0);
        B.mat('stucco').color(C.trim);
      }
      const s2 = (w + 0.34) / 2;
      B.lathe(x, z, [[s2 * Math.SQRT2, yl + 1.18], [s2 * 0.55 * Math.SQRT2, yl + 1.42], [0.001, yl + 1.5]], 4, { facets: true, a0: Math.PI / 4, a1: Math.PI / 4 + Math.PI * 2 });
      B.color(C.pearl).lathe(x, z, [[0.001, yl + 1.45], [w * 0.22, yl + 1.55], [w * 0.25, yl + 1.8], [w * 0.12, yl + 2.02], [0.001, yl + 2.25]], seg(8));
      k.collider(x, z, 0.75);
    }

    // ================= TƯỜNG BAO MẶT TIỀN (nối 2 hồi gác ra 2 mép khuôn viên) =================
    for (const sx of [-1, 1]) {
      const a = sx * (GW + 0.1), b = sx * 30.2, x0 = Math.min(a, b), x1 = Math.max(a, b), zw = 0.2, WH = 2.4;
      B.mat('stucco').color(C.wall).box2(x0, 0, zw - 0.18, x1, WH, zw + 0.18, { skip: ['bottom'] });
      B.color(C.wallBase).box2(x0, 0, zw - 0.2, x1, 0.45, zw + 0.2, { skip: ['bottom'] });
      const n = Math.round((x1 - x0) / 3.2);
      for (let j = 0; j <= n; j++) { const x = x0 + (x1 - x0) * j / n; B.color(C.trim).box(x, WH / 2, zw, 0.5, WH + 0.1, 0.5, { skip: ['bottom'] }); }
      if (HI) for (let j = 0; j < n; j++) { const x = x0 + (x1 - x0) * (j + 0.5) / n; for (const s of [1, -1]) B.color(C.panel).box(x, 1.35, zw + s * 0.19, (x1 - x0) / n - 1.3, 0.9, 0.02); }
      gableRoof(B, x0 - 0.05, zw - 0.3, x1 + 0.05, zw + 0.3, WH, { pitch: 0.5, over: 0.22, matKey: 'tileVN', color: C.tile, gable: 'stucco', gableColor: C.wall, along: 'x' });
      k.solid([[x0, zw - 0.3], [x1, zw - 0.3], [x1, zw + 0.3], [x0, zw + 0.3]], 3.0);
    }

    // ================= SÂN: lối đá giữa + lư hương =================
    B.mat('stone').color(C.path).flatPoly([[-1.6, -GD - 1.6], [1.6, -GD - 1.6], [1.6, -12.6], [-1.6, -12.6]], 0.04);
    B.color(C.stoneDark);
    for (const sx of [-1, 1]) B.box2(sx * 1.6 - 0.1, -0.1, -12.6, sx * 1.6 + 0.1, 0.08, -GD - 1.6);
    {
      const z = -8.6, n = seg(12);
      B.color(C.stoneDark).box(0, 0.3, z, 1.5, 0.6, 1.5, { skip: ['bottom'] });
      B.color(C.stone).lathe(0, z, [[0.45, 0.6], [0.32, 0.9], [0.62, 1.15], [0.66, 1.5], [0.5, 1.62], [0.001, 1.62]], n);
      B.lathe(0, z, [[0.2, 1.62], [0.2, 1.9], [0.38, 2.0], [0.001, 2.35]], n);
      k.collider(0, z, 1.0);
    }

    // ================= CHÍNH ĐIỆN (tiền đường chồng diêm) + THƯỢNG ĐIỆN (chữ Đinh) =================
    B.push().translate(0, 0, -18);
    hall(B, k, HI, { W: 24, D: 10, pl: 0.6, eave: 3.4, rise: 3.0, over: 1.8, lift: 1.0, flare: 0.8, ridgeK: 0.6, bays: 7, porch: 1.8, nC, upper: { inset: 2.5, h: 3.5, rise: 2.3, over: 1.4 }, walls: [1, 0, 1] });
    B.pop();
    B.push().translate(0, 0, -29.5);
    hall(B, k, HI, { W: 9, D: 11, pl: 0.6, eave: 3.4, rise: 3.0, over: 1.3, lift: 0.7, flare: 0.5, ridgeK: 0.5, bays: 3, porch: 0, front: false, steps: false, walls: [1, 1, 1], nC, ridge: { dragons: false } });
    B.pop();
    k.solid([[-12.5, -23], [12.5, -23], [12.5, -12.6], [-12.5, -12.6]], 9.3);
    k.solid([[-5, -35.5], [5, -35.5], [5, -23], [-5, -23]], 6.4);

    // ================= HẬU CUNG =================
    B.push().translate(0, 0, -40);
    hall(B, k, HI, { W: 28, D: 7, pl: 0.5, eave: 3.2, rise: 2.4, over: 1.2, lift: 0.7, flare: 0.55, ridgeK: 0.7, bays: 7, porch: 1.4, nC, doorBays: [2, 3, 4], ridge: { dragons: false } });
    B.pop();
    k.solid([[-14.5, -43.5], [14.5, -43.5], [14.5, -36.5], [-14.5, -36.5]], 5.6);

    // ================= 2 DÃY NHÀ TỔ / NHÀ KHÁCH (hiên quay vào sân) =================
    for (const sx of [-1, 1]) {
      B.push().translate(sx * 23, 0, -23).rotateY(sx > 0 ? -Math.PI / 2 : Math.PI / 2);
      hall(B, k, HI, { W: 32, D: 7, pl: 0.45, eave: 3.0, rise: 2.4, over: 1.2, lift: 0.6, flare: 0.5, ridgeK: 0.75, bays: 8, porch: 1.6, nC, doorBays: [1, 2, 3, 4, 5, 6], ridge: { dragons: false, pearl: false } });
      B.pop();
      k.solid([[sx * 19.5, -39], [sx * 26.5, -39], [sx * 26.5, -7], [sx * 19.5, -7]].map(([x, z]) => [x, z]), 5.4);
    }

    // ================= PHẦN SAU: nhà phụ (phần lồi footprint) + vườn tháp (TIER ≥ 2) =================
    if (HI) {
      B.push().translate(-7.8, 0, -59.2);
      hall(B, k, HI, { W: 8.2, D: 9, pl: 0.35, eave: 2.9, rise: 2.2, over: 0.9, lift: 0.4, flare: 0.3, ridgeK: 0.5, bays: 3, porch: 1.4, nC, doorBays: [1], ridge: { dragons: false, pearl: false } });
      B.pop();
      k.solid([[-12, -63.8], [-3.6, -63.8], [-3.6, -54.6], [-12, -54.6]], 5.0);
      for (const [x, z, h] of [[10, -49, 4.2], [14, -49.5, 3.4], [6.2, -49.6, 3.2]]) {   // tháp mộ gạch nhiều tầng
        B.mat('stone').color(C.stoneDark).box(x, 0.25, z, 1.7, 0.5, 1.7, { skip: ['bottom'] });
        const nt = Math.round(h / 0.9); let y = 0.5, w = 1.3;
        for (let t = 0; t < nt; t++) {
          B.mat('stucco').color(C.wallBase).box(x, y + 0.32, z, w, 0.64, w, { skip: ['bottom'] });
          B.mat('stone').color(C.stone).box(x, y + 0.7, z, w + 0.3, 0.12, w + 0.3);
          y += 0.76; w *= 0.86;
        }
        B.color(C.pearl).lathe(x, z, [[0.001, y], [0.2, y + 0.1], [0.16, y + 0.4], [0.001, y + 0.7]], 8);
        k.collider(x, z, 1.0);
      }
    }
    // Sân: dải chuyển tiếp dither cố định theo thế giới, phủ cạnh raster 2 m.
    // Hình sân lấy đúng homothety 6 m của gen_landuse; không đổi bản đồ hay lối đi.
    const P = k.poly, cx = P.reduce((a,p)=>a+p[0],0)/P.length, cz = P.reduce((a,p)=>a+p[1],0)/P.length;
    const R = Math.max(...P.map(p=>Math.hypot(p[0]-cx,p[1]-cz))), core = 1-6/R;
    const ring = t => P.map(([x,z])=>{const wx=cx+(x-cx)*t,wz=cz+(z-cz)*t,[lx,lz]=k.toLocal(wx,wz);return [lx,k.ground(wx,wz)+0.055-k.F.y0,lz];});
    B.mat('stone');
    for(let j=0;j<6;j++){
      const a=ring(core+(j/6-.5)*4/R),b=ring(core+((j+1)/6-.5)*4/R);
      B.color(mixc(0x967663,0xb4b0a3,(j+.5)/6));
      for(let i=0;i<P.length;i++){
        const q=(i+1)%P.length,buf=B._buf(),start=buf.p.length/3;
        const up=(a[q][2]-a[i][2])*(b[q][0]-a[i][0])-(a[q][0]-a[i][0])*(b[q][2]-a[i][2]);
        if(up>0) B.quad(a[i],a[q],b[q],b[i]); else B.quad(a[q],a[i],b[i],b[q]);
        for(let v=start;v<buf.p.length/3;v++)buf.e[v*2+1]=Math.sin(Math.PI*(j+(v-start>=2?1:0))/6)*.94;
      }
    }
    B.clean();
    return { entrance: { point: k.toWorld(0, GD + 0.6), normal: [Math.sin(k.F.th), Math.cos(k.F.th)], approachClearance: 3 * 0.32 + 0.8 }, /* LMSIGN1: public bell gate and its stair flight */ face: 'west', plan: 'tam quan gác chuông + chữ Đinh', ridge: 11.4, signMove: null };
  },
};
