// js/lm/lechan.js — TƯỢNG ĐÀI NỮ TƯỚNG LÊ CHÂN + quảng trường (LMPROC 22/10/2026, tự dựng thay GLB Meshy gỡ vì bản quyền).
// Điêu khắc THỦ TỤC cách điệu (loft/tube/lathe) — KHÔNG chép tác phẩm: chỉ lấy tỉ lệ + dáng chung đọc từ ảnh tham chiếu nội bộ.
// Nguồn đối chiếu (nội bộ, không phát hành): pano_259 h270/h225 (2020, chính diện dọc trục lát đỏ), pano_421 h180 (2024, nhìn
// ngang từ nam: kiếm nằm NGANG bên hông trái, mũi chĩa ra sau), pano_428 h315 (2024, sau-bắc: đồng vàng sáng, tùng tầng góc).
// FIX-LC 25/10/2026: pano_259 h270 (máy tại −206,7/156,7, tâm tượng −234/166, cách ~28,8 m) cho phần đồng
// từ chóp mũ y~200 tới chân đế đồng y~365 ≈165 px; bệ đá y~365..419 ≈54 px → tỉ số ~3,06 (sai số phối cảnh).
// pano_421 h180 (−252,9/123,5, cách ~46,5 m) nhỏ/chéo góc, chỉ kiểm hình; người không đứng cùng mặt phẳng bệ.
// Thước đèn đá bên bệ pano_259 cao ảnh ~38 px, gần 1,6–1,8 m khi bệ 2,4 m. Ba bậc y~419..433 ≈14 px.
// Nguồn: Báo Hải Phòng ghi tượng ĐỒNG 7,5 m/19 tấn; luận văn ĐH Hải Phòng ghi toàn tượng đài 10,09 m,
// riêng phần tượng 7,49 m (lông chim Hạc trên mũ 0,7 m), tức 7,5 m KHÔNG gồm bệ đá/bậc. Ảnh không đủ
// phân biệt chính xác 2,4 m bệ hiện tại với 2,60 m phần không phải tượng theo hiệu 10,09−7,49; giữ bệ.
// https://baohaiphong.vn/ngay-xuan-tham-noi-luu-dau-cong-lao-nu-tuong-le-chan-537815.html
// https://lib.hpu.edu.vn/jspui/bitstream/123456789/33280/1/Van-Thi-Ha-VH1901.pdf (tr. 21, 32)
// Ước cũ f=478 px, pano_421 cách ~46 m suy 8,2–8,7 m đã phóng to ~16%; mốc mới là mặt bệ→chóp mũ 7,50 m.
// Bệ đá ĐỎ NÂU, dải chạm khắc
// vàng nâu sát đỉnh bệ; trước bệ: bàn lễ đá xám chạm + 2 đèn đá; 3 bậc đá đỏ, má bậc granit hồng; trục lát granit đỏ ~8 m từ
// bậc ra tới mép phố; 2 chậu đá xanh xám chạm lớn + bonsai hai bên trục gần phố; 2 ô bụi cắt tỉa hình mê cung cạnh bậc; chậu men
// đỏ + tùng tầng phía sau; rào sắt đen thấp quanh vườn trước; bảng giới thiệu xanh lam bên TRÁI (nam).
// Dáng tượng (đọc ảnh): đứng thẳng, mũ cao chóp ngọn lửa, áo choàng xoè cánh ở vai, tay PHẢI chống nạnh (khuỷu ra ngoài), tay
// TRÁI buông cầm chuôi kiếm ngang hông (bao kiếm chĩa ra sau), thắt lưng, xiêm dài nhiều nếp, dải lụa bay sang phải tượng
// (trái người xem) ngang gối, gấu xiêm loe.
// Khung: gốc = tâm tượng (LM.lechan), +Z = hướng mặt tượng (ĐÔNG, ra phố — world.js thLC = orientFace([0,992, −0,126])),
// +X = phải người xem đứng trước tượng (BẮC). y = m trên cốt quảng trường.
// Draw call: bronze (tượng + lư hương) · stone (bệ, bục, lát, chậu đá, bàn lễ, đèn đá) · hedge_leaf (mọi cây cắt tỉa — material
// dùng chung js/hedges.js, gộp ô) · 1 biển atlas (bảng giới thiệu + bia tên) · flat (hoa, rào, thân cây, chậu men — gộp mesh màu ô).
import * as THREE from 'three';
import { LM } from '../mapdata.js';
import { LITE } from '../device.js';
import { hash2, seg, HI, steps } from './kit.js';
import { hedgeGeometry, hedgeMaterial } from '../hedges.js';

const FACE = [0.992, -0.126];               // = world.js thLC (cùng hướng cổng trường Ngô Quyền)
const LX = LM.lechan[0], LZ = LM.lechan[1];
// vị trí cũ (world.js khối "TƯỢNG ĐÀI LÊ CHÂN"): P(a,b) = tâm + a·mặt + b·vuông góc — chậu cũ có collider r 1,2
const PERP = [0.126, 0.992];
const oldP = (a, b) => [LX + a * FACE[0] + b * PERP[0], LZ + a * FACE[1] + b * PERP[1]];

// ---------------------------------------------------------------------------------------------------------------
// biển ATLAS (1 draw call): nửa trên = bảng giới thiệu (xanh lam, chữ trắng), nửa dưới = bia tên trên bệ (nền đồng sẫm, chữ vàng)
// Chỉ TÊN CHÍNH THỨC của công trình công cộng (luật bản quyền §1) — dòng "chữ" nhỏ là vạch mờ không đọc được.
let _signMat = null;
function signAtlas() {
  if (_signMat) return _signMat;
  const q = LITE ? 0.5 : 1, W = 1024, H = 512, cv = document.createElement('canvas');
  cv.width = W * q; cv.height = H * q;
  const g = cv.getContext('2d'); if (q !== 1) g.scale(q, q);
  const fam = '"Times New Roman", Georgia, serif';
  // bảng giới thiệu (v 0,5..1 = nửa TRÊN ảnh)
  g.fillStyle = '#1d6a68'; g.fillRect(0, 0, W, H / 2);
  g.strokeStyle = '#d9e6e2'; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H / 2 - 28);
  g.fillStyle = '#f4f1e6'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let fs = 54; g.font = `bold ${fs}px ${fam}`;
  const t1 = 'TƯỢNG ĐÀI NỮ TƯỚNG LÊ CHÂN';
  while (g.measureText(t1).width > W * 0.86 && fs > 12) { fs--; g.font = `bold ${fs}px ${fam}`; }
  g.fillText(t1, W / 2, 62);
  g.fillStyle = 'rgba(236,240,232,0.42)';
  for (let i = 0; i < 7; i++) { const y = 112 + i * 18, L = i === 6 ? 0.45 : 0.86 - (i % 3) * 0.03; g.fillRect(W * (1 - L) / 2, y, W * L, 6); }
  // bia tên (v 0..0,5 = nửa DƯỚI ảnh)
  const y0 = H / 2;
  g.fillStyle = '#3b2a1c'; g.fillRect(0, y0, W, H / 2);
  g.strokeStyle = '#b8924a'; g.lineWidth = 8; g.strokeRect(18, y0 + 18, W - 36, H / 2 - 36);
  g.fillStyle = '#e2bf6e'; fs = 96; g.font = `bold ${fs}px ${fam}`;
  const t2 = 'NỮ TƯỚNG LÊ CHÂN';
  while (g.measureText(t2).width > W * 0.84 && fs > 12) { fs--; g.font = `bold ${fs}px ${fam}`; }
  g.fillText(t2, W / 2, y0 + H / 4 + 4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = LITE ? 4 : 8;
  _signMat = new THREE.MeshLambertMaterial({ map: t }); _signMat.name = 'lm_sign';
  return _signMat;
}

// hình học BufferGeometry (toạ độ THẾ GIỚI, vd hedgeGeometry) → bộ đệm material hiện tại của Builder (giữ pháp tuyến mượt + màu + uv)
function appendGeo(B, geo) {
  const b = B._buf(), base = b.p.length / 3, A = geo.attributes;
  const P = A.position.array, N = A.normal.array, C = A.color ? A.color.array : null, U = A.uv ? A.uv.array : null, n = P.length / 3;
  for (let i = 0; i < n; i++) {
    b.p.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); b.n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]);
    if (C) b.c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); else b.c.push(1, 1, 1);
    if (U) b.u.push(U[i * 2], U[i * 2 + 1]); else b.u.push(0, 0);
  }
  const I = geo.index ? geo.index.array : null;
  if (I) for (let i = 0; i < I.length; i++) b.i.push(base + I[i]); else for (let i = 0; i < n; i++) b.i.push(base + i);
  B.tris += (I ? I.length : n) / 3;
  geo.dispose();
}

// ---------------------------------------------------------------------------------------------------------------
// TƯỢNG (điêu khắc cách điệu). Gốc = mặt trên đế đồng; mặt +Z.
// FIXER v1 (22/10, phản biện "chuông vàng trơn"): dựng lại BÓNG DÁNG theo ảnh pano_259 phóng to (chính diện) — vai NGANG rộng
// (đệm vai + mép áo choàng xoè ngang), tay PHẢI chống nạnh khuỷu ra xa (khoảng trống tam giác giữa tay và eo đọc được từ xa),
// eo thắt nhỏ, tay TRÁI buông cầm chuôi kiếm ngang hông + bao kiếm chéo xuống sau, xiêm dưới nếp xoáy chéo, gấu loe lệch sang
// PHẢI người xem, vạt xiêm lẻ bên trái ngang gối; áo choàng CHỈ sau lưng (bản đầu quấn ±75–98° nên chính diện thành hình nón).
// Màu ĐỒNG NÂU (ảnh: nâu đồng sẫm, ánh ấm) thay vàng bão hoà.
// vòng thân: [y, rx, rz, cx, cz]
const BODY = [
  [0.00, 0.92, 0.78, 0.10, 0.0], [0.25, 0.86, 0.72, 0.08, 0.0], [0.70, 0.75, 0.63, 0.06, 0.01], [1.30, 0.66, 0.55, 0.04, 0.02],
  [2.00, 0.60, 0.50, 0.02, 0.03], [2.80, 0.58, 0.47, 0, 0.03], [3.50, 0.57, 0.45, 0, 0.02], [3.95, 0.52, 0.42, 0, 0.01],
  [4.28, 0.46, 0.38, 0, 0.0], [4.60, 0.50, 0.40, 0, 0.01], [5.05, 0.60, 0.44, 0, 0.04], [5.45, 0.70, 0.44, 0, 0.02],
  [5.70, 0.66, 0.40, 0, -0.02], [5.88, 0.40, 0.32, 0, -0.02], [6.00, 0.22, 0.23, 0, 0.0],
  // đầu: cằm → đỉnh đầu (mặt hơi nhô ra trước: mũi/gò má)
  [6.06, 0.20, 0.23, 0, 0.05], [6.24, 0.25, 0.29, 0, 0.04], [6.48, 0.27, 0.31, 0, 0.02], [6.72, 0.27, 0.31, 0, 0.0],
  [6.90, 0.24, 0.28, 0, -0.01], [7.00, 0.15, 0.19, 0, -0.02], [7.05, 0.03, 0.03, 0, -0.02],   // đầu NHỎ hơn (ảnh: đầu ≈ 1/8 tượng)
];
function bodyRing(r, n, foldAmp) {
  const [y, rx, rz, cx, cz] = r, pts = [];
  const A = y < 3.8 ? foldAmp * Math.pow(1 - y / 3.8, 1.1) : 0;
  const face = y > 6.15 && y < 6.85 ? 1 : 0;
  for (let j = 0; j < n; j++) {
    const t = -j / n * Math.PI * 2;               // x → −z: pháp tuyến loft hướng RA NGOÀI
    const c = Math.cos(t), s = Math.sin(t);
    let f = 1 + A * Math.sin(6 * t + y * 2.6)                                                               // nếp xiêm XOÁY CHÉO
      + (y < 2.4 ? 0.38 * Math.pow(Math.max(0, c), 1.5) * Math.pow(1 - y / 2.4, 2) : 0)                    // gấu loe sang PHẢI người xem (+X)
      + (y < 2.0 ? 0.12 * Math.max(0, -c) * (1 - y / 2.0) : 0)                                              // trái loe nhẹ
      + (y < 2.2 ? 0.16 * Math.pow(Math.max(0, -s), 2) * Math.pow(1 - y / 2.2, 1.5) : 0);                  // gấu sau loe ra sau
    if (face) f += 0.10 * Math.pow(Math.max(0, s), 10) * Math.sin(Math.PI * (y - 6.15) / 0.7);            // sống mũi/má (phía +z)
    pts.push([cx + rx * c * f, y, cz + rz * s * f]);
  }
  return pts;
}
// đường cong Bézier bậc 2 qua 3 điểm điều khiển → m điểm
function bez(a, b, c, m) { const o = []; for (let i = 0; i <= m; i++) { const t = i / m, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1], u * u * a[2] + 2 * u * t * b[2] + t * t * c[2]]); } return o; }
// dải tấm (lụa/áo choàng) 2 mặt: rings = [[p0, p1, …], …] — loft mở + loft lật
function sheet(B, rings) { B.loft(rings, { closed: false, smooth: true }); B.loft(rings, { closed: false, smooth: true, flip: true }); }

const STATUE_H = 7.5;                          // phần đồng gồm đế đồng liền tượng: mặt bệ đá → chóp mũ
const STATUE_RAW_H = 0.35 + 7.86;             // đế đồng −0,35..0; chóp mũ +7,86 quanh gốc hình học
const SC = STATUE_H / STATUE_RAW_H;           // ~0,9135; cùng một hệ số cả 3 trục
function statue(B, y0) {
  const N = HI ? seg(26) : 12, cBody = 0x5c4632, cCape = 0x54402e, cSkin = 0x654d37, cDark = 0x34281d;   // đồng nâu sẫm (bản 0x7a5a3a vẫn ra vàng dưới nắng)
  B.mat('bronze');
  B.push().translate(0, y0, 0);
  B.M = B.M.map((v, i) => (i % 4 === 3 ? v : v * SC));   // phóng đều, giữ nguyên chân đế trên mặt bệ
  // đế đồng (mỏm đá/mây) cao 0,35
  B.color(cDark);
  const bp = []; for (let i = 0; i <= 4; i++) bp.push([1.42 - i * 0.07 - (i === 4 ? 0.12 : 0), -0.35 + i * 0.0875]);
  B.lathe(0, 0, bp, seg(14), { cap: true });
  // THÂN (xiêm + giáp ngực + cổ + đầu) — 1 loft kín
  B.color(cBody);
  const rings = BODY.map((r) => bodyRing(r, N, HI ? 0.12 : 0.08));
  B.loft(rings.slice(0, 15), { closed: true, smooth: true });
  B.color(cSkin);
  B.loft(rings.slice(14), { closed: true, smooth: true });
  // thắt lưng + khoá
  B.color(cDark);
  const belt = [[4.16, 1.0], [4.22, 1.08], [4.40, 1.08], [4.46, 1.0]].map(([y, k]) => bodyRing([y, 0.47 * k, 0.39 * k, 0, 0], N, 0));
  B.loft(belt, { closed: true, smooth: false });
  B.box(0, 4.31, 0.44, 0.26, 0.24, 0.07);
  // vạt trước (tạp dề giáp) từ thắt lưng xuống gối — dải 1 mặt ép sát xiêm, hơi lệch trái người xem
  B.color(cBody);
  { const R = []; for (let i = 0; i <= 6; i++) { const y = 4.2 - i * 0.42, rz = 0.42 + 0.14 * (i / 6) + 0.04, w = 0.22 + i * 0.03, ox = -0.04 * i; R.push([[ox + w, y, rz - 0.04], [ox, y, rz + 0.02], [ox - w, y, rz - 0.04]]); } B.loft(R, { closed: false, smooth: true }); }
  // ĐỆM VAI dẹt rộng (vai NGANG như ảnh)
  for (const sx of [-1, 1]) {
    B.push().translate(sx * 0.80, 5.50, -0.02);
    B.lathe(0, 0, [[0.42, -0.14], [0.44, -0.03], [0.37, 0.07], [0.21, 0.14], [0.001, 0.16]], seg(12));
    B.pop();
  }
  // ÁO CHOÀNG: CHỈ sau lưng (φ ≤ 60–96°), mép vai xoè NGANG ±1,0 m, phần dưới bay lệch sang phải người xem
  B.color(cCape);
  {
    const CR = [ // y, Rx, Rz, φmax(độ), cz, lệch x
      [0.25, 1.0, 0.98, 60, -0.15, 0.35], [0.95, 0.92, 0.88, 60, -0.12, 0.25], [2.0, 0.82, 0.74, 62, -0.08, 0.12], [3.3, 0.74, 0.62, 64, -0.05, 0.03],
      [4.5, 0.72, 0.55, 70, -0.04, 0.0], [5.15, 0.80, 0.52, 80, -0.02, 0.0], [5.55, 1.04, 0.50, 88, 0.0, 0.0], [5.80, 0.84, 0.42, 96, 0.02, 0.0],
    ];
    const K = HI ? seg(20) : 10, rings2 = [];
    for (const [y, Rx, Rz, fm, cz, xo] of CR) {
      const R = [], amp = 0.09 * Math.pow(Math.max(0, 1 - y / 5.4), 0.8);
      for (let j = 0; j <= K; j++) {
        const ph = (1 - 2 * j / K) * fm * Math.PI / 180;   // +φ → −φ: mặt NGOÀI hướng ra sau/ra ngoài
        const f = 1 + amp * Math.sin(7 * ph + y * 1.3);
        const lift = y > 5.4 && y < 5.9 ? 0.06 * Math.pow(Math.abs(Math.sin(ph)), 6) : 0;   // mép áo choàng xoè ngang vai (ảnh pano_259)
        R.push([xo + Rx * Math.sin(ph) * f, y + lift, cz - Rz * Math.cos(ph) * f]);
      }
      rings2.push(R);
    }
    sheet(B, rings2);
  }
  // TAY PHẢI (−X, trái người xem) CHỐNG NẠNH: vai → khuỷu ra xa (x −1,45) → nắm tay đặt hông — chừa khoảng trống tam giác
  B.color(cBody);
  const nA = HI ? 9 : 6;
  { const P = [...bez([-0.74, 5.50, -0.02], [-1.32, 5.24, -0.10], [-1.46, 4.72, -0.06], 6), ...bez([-1.46, 4.72, -0.06], [-1.26, 4.24, 0.10], [-0.58, 4.20, 0.20], 6).slice(1)];
    B.tube(P, (t) => (t < 0.45 ? 0.26 - 0.08 * t / 0.45 : t < 0.88 ? 0.18 + 0.04 * Math.sin((t - 0.45) / 0.43 * Math.PI) : 0.14), nA); }
  B.color(cSkin); B.push().translate(-0.52, 4.20, 0.24); B.lathe(0, 0, [[0.001, -0.12], [0.13, -0.08], [0.15, 0.03], [0.1, 0.11], [0.001, 0.13]], seg(8)); B.pop();
  // TAY TRÁI (+X) buông hơi ra ngoài, nắm chuôi kiếm ngang hông
  B.color(cBody);
  { const P = [...bez([0.74, 5.50, -0.02], [1.10, 5.0, -0.02], [1.12, 4.5, 0.02], 6), ...bez([1.12, 4.5, 0.02], [1.14, 4.0, 0.15], [1.03, 3.74, 0.32], 6).slice(1)];
    B.tube(P, (t) => (t < 0.45 ? 0.26 - 0.07 * t / 0.45 : t < 0.9 ? 0.19 + 0.04 * Math.sin((t - 0.45) / 0.45 * Math.PI) : 0.14), nA); }
  B.color(cSkin); B.push().translate(1.02, 3.66, 0.36); B.lathe(0, 0, [[0.001, -0.13], [0.15, -0.08], [0.16, 0.04], [0.11, 0.12], [0.001, 0.14]], seg(8)); B.pop();
  // KIẾM: núm + chuôi nhô trước tay, đốc ngang, bao kiếm CHÉO xuống-sau bên phải người xem (thấy cả chính diện lẫn nghiêng)
  B.color(cDark);
  B.tube([[1.02, 3.92, 0.52], [1.02, 3.60, 0.30]], 0.055, 6);
  B.push().translate(1.02, 3.95, 0.55); B.lathe(0, 0, [[0.001, -0.09], [0.09, -0.06], [0.1, 0.02], [0.06, 0.08], [0.001, 0.1]], seg(8)); B.pop();
  B.box(1.03, 3.57, 0.27, 0.46, 0.09, 0.09);
  B.tube([[1.04, 3.52, 0.22], [1.20, 2.60, -0.24], [1.36, 1.62, -0.70], [1.40, 1.45, -0.78]], (t) => 0.09 - 0.035 * t, 6);
  // VẠT XIÊM LẺ bên trái người xem (−X) ngang gối — gợn, thu hẹp dần ra mép
  B.color(cCape);
  {
    const M = HI ? 9 : 5, Q = HI ? 5 : 3, R = [];
    for (let i = 0; i <= M; i++) {
      const s = i / M, x = -0.56 - 0.80 * Math.pow(s, 0.9), top = 3.7 - 0.9 * s - 0.12 * Math.sin(Math.PI * s), bot = 1.35 + 0.65 * Math.pow(s, 1.2), zc = 0.3 - 0.3 * s + 0.14 * Math.sin(Math.PI * 2.2 * s);
      const ring = [];
      for (let j = 0; j <= Q; j++) { const t = j / Q, y = top + (bot - top) * t; ring.push([x - 0.1 * Math.sin(Math.PI * t) * (0.3 + s), y, zc + 0.12 * Math.sin(Math.PI * t) * (1 - s) + 0.07 * Math.sin(5 * s + 3 * t)]); }
      R.push(ring);
    }
    sheet(B, R);
  }
  if (HI) {   // dải lụa thắt lưng rủ chéo xuống phải người xem
    const C = bez([0.30, 4.12, 0.42], [0.80, 2.9, 0.66], [1.05, 1.85, 0.45], 7);
    sheet(B, C.map((p) => [[p[0] - 0.12, p[1], p[2] + 0.02], [p[0] + 0.12, p[1], p[2] - 0.05]]));
  }
  // MŨ: vành + thân mũ cao thon + chóp ngọn lửa; búi tóc sau gáy
  B.color(cDark);
  B.lathe(0, -0.02, [[0.29, 6.80], [0.31, 6.85], [0.31, 6.96], [0.27, 7.0]], seg(16));
  B.color(cBody);
  B.lathe(0, -0.02, [[0.23, 7.0], [0.17, 7.26], [0.22, 7.33], [0.22, 7.38], [0.13, 7.42]], seg(14), { cap: true });
  B.push().translate(0, 0, -0.02).rotateY(Math.PI / 4);
  B.lathe(0, 0, [[0.001, 7.36], [0.13, 7.45], [0.15, 7.56], [0.1, 7.68], [0.045, 7.78], [0.001, 7.86]], 4, { facets: true });   // ngọn lửa (4 mặt)
  B.pop();
  B.color(cSkin); B.push().translate(0, 6.70, -0.28); B.lathe(0, 0, [[0.001, -0.16], [0.17, -0.1], [0.19, 0.04], [0.12, 0.15], [0.001, 0.18]], seg(10)); B.pop();
  B.pop();
}

// ---------------------------------------------------------------------------------------------------------------
// cây cắt tỉa (material lá dùng chung) — lathe trong khung builder
const GREEN = 0x426a2e, GREEN2 = 0x3a5f2a;
function dome(B, x, z, y, r, h, col = GREEN) {
  B.color(col);
  // The small clipped crowns keep their outline; smooth normals + leaf canvas
  // carry the detail on lite. Spend triangles on the landmark's face instead.
  const profile = HI ? [[r * 0.82, y], [r, y + h * 0.25], [r * 0.93, y + h * 0.6], [r * 0.6, y + h * 0.9], [0.001, y + h]]
    : [[r * 0.82, y], [r, y + h * 0.4], [0.001, y + h]];
  B.lathe(x, z, profile, HI ? seg(12) : 5);
}
function tiered(B, x, z, y, H, R0, tiers, trunkCol = 0x5b4a3a) {
  B.mat('flat').color(trunkCol); B.cyl(x, z, y, y + H * 0.92, 0.09, 0.05, HI ? 5 : 4);
  useHedge(B);
  for (let i = 0; i < tiers; i++) {
    const t = i / Math.max(1, tiers - 1), r = R0 * (1 - 0.68 * t), yy = y + H * (0.12 + 0.82 * i / tiers), hh = Math.max(0.28, H / tiers * 0.58);
    dome(B, x, z, yy, r, hh, i % 2 ? GREEN : GREEN2);
  }
}
function useHedge(B) { B.use('hedge', hedgeMaterial(), { tile: 0.8, raw: false }); }

// chậu men đỏ + tùng tầng
function redPot(B, x, z, y, s, H) {
  B.mat('flat').color(0x8a2c22);
  B.lathe(x, z, HI ? [[0.48 * s, y], [0.6 * s, y + 0.08 * s], [0.8 * s, y + 0.5 * s], [0.84 * s, y + 0.7 * s], [0.78 * s, y + 0.76 * s]]
    : [[0.48 * s, y], [0.8 * s, y + 0.5 * s], [0.84 * s, y + 0.7 * s], [0.78 * s, y + 0.76 * s]], HI ? seg(14) : 6);
  B.color(0x3b2c22); B.flatPoly(circ(x, z, 0.78 * s, HI ? 12 : 6), y + 0.7 * s);
  tiered(B, x, z, y + 0.7 * s, H, 1.0 * s, HI ? 4 : 2);
}
// chậu đá xanh xám chạm (lớn) + bonsai dáng trực
function stonePot(B, x, z, y) {
  const n = HI ? seg(20) : 8;
  B.mat('stone').color(0x4a5450);
  B.lathe(x, z, HI ? [[0.62, y], [0.72, y + 0.06], [0.58, y + 0.24], [0.8, y + 0.32], [1.22, y + 0.56], [1.36, y + 0.84], [1.42, y + 0.98], [1.44, y + 1.06], [1.30, y + 1.08], [1.26, y + 0.98]]
    : [[0.62, y], [0.58, y + 0.24], [1.22, y + 0.56], [1.44, y + 1.06], [1.26, y + 0.98]], n);
  // Lite drops the raised carved band (64 tris for two pots) so the budget goes to flowers; the pot silhouette stays.
  if (HI) { B.color(0x657069); B.lathe(x, z, [[1.25, y + 0.58], [1.31, y + 0.62], [1.39, y + 0.80], [1.34, y + 0.84]], n); }   // dải chạm nổi
  if (HI) { B.color(0x3f4844); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; B.box(x + Math.cos(a) * 1.36, y + 0.71, z + Math.sin(a) * 1.36, 0.22, 0.16, 0.06, { ry: -a + Math.PI / 2 }); } }
  B.mat('flat').color(0x3a2d22); B.flatPoly(circ(x, z, 1.27, HI ? 14 : 8), y + 0.96);
  // bonsai: thân uốn + 5 tán tầng mây
  const tr = [[x, y + 0.96, z], [x + 0.25, y + 1.6, z + 0.1], [x - 0.15, y + 2.2, z - 0.05], [x + 0.1, y + 2.75, z + 0.05]];
  B.color(0x5a4636); B.tube(tr, (t) => 0.2 - 0.12 * t, HI ? 7 : 5);
  useHedge(B);
  for (const [dx, dy, dz, r] of [[0.75, 1.75, 0.3, 0.75], [-0.7, 2.15, -0.2, 0.7], [0.35, 2.55, -0.45, 0.6], [-0.2, 2.75, 0.45, 0.55], [0.1, 3.05, 0, 0.62]]) dome(B, x + dx, z + dz, y + dy, r, r * 0.55);
}
const circ = (x, z, r, n) => { const P = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; P.push([x + r * Math.cos(a), z + r * Math.sin(a)]); } return P; };

// rào sắt đen thấp: trụ mỗi ~1,8 m, 2 thanh ngang, song đứng nhịp p
function lowRail(B, path, y, { h = 0.72, p = HI ? 0.14 : 0.3 } = {}) {
  B.mat('flat').color(0x262826);
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, ry = Math.atan2(-uz, ux);
    const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2;
    B.box(mx, y + h - 0.03, mz, L, 0.05, 0.05, { ry }); B.box(mx, y + 0.1, mz, L, 0.04, 0.04, { ry });
    const np = Math.max(1, Math.round(L / (HI ? 1.8 : 3.2)));
    for (let k = 0; k <= np; k++) { const t = k / np; B.box(a[0] + (b[0] - a[0]) * t, y + (h + 0.08) / 2, a[1] + (b[1] - a[1]) * t, 0.07, h + 0.08, 0.07, { ry, skip: ['bottom'] }); }
    const nb = Math.floor(L / p);
    if (HI) {
      for (let k = 1; k < nb; k++) { const t = k / nb; if (np && Math.abs(t * np - Math.round(t * np)) * L / np < 0.1) continue; B.box(a[0] + (b[0] - a[0]) * t, y + h / 2, a[1] + (b[1] - a[1]) * t, 0.022, h - 0.06, 0.022, { ry, skip: ['bottom', 'top'] }); }
    } else {
      B.mat('cutout').color(0x262826);
      B.quad([a[0], y + 0.1, a[1]], [b[0], y + 0.1, b[1]], [b[0], y + h - 0.03, b[1]], [a[0], y + h - 0.03, a[1]],
        [[0, 0.51], [L / 1.5, 0.51], [L / 1.5, 0.99], [0, 0.99]]);
      B.mat('flat').color(0x262826);
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
export default {
  // Gỡ thêm (ngoài legacy registry): sân cũ world.js (tấm lát, trục đỏ, 20 bụi vòm, 4 chậu + bụi, 3 cột cờ + cờ — mesh KHÔNG tên
  // đặt thẳng vào scene trong r 15,5 m), viền bụi 'lechan_hedge', collider 4 chậu cũ r 1,2. circles/groups GHI ĐÈ legacy ⇒ nhắc lại
  // collider bệ r 4,6 + Group bệ cũ.
  suppress: {
    circles: () => [[LX, LZ, 4.6], ...[[6, -4.5], [6, 4.5], [-6, -4.5], [-6, 4.5]].map(([a, b]) => [...oldP(a, b), 1.2])],
    groups: (o) => (o.isGroup && Math.abs(o.position.x - LX) < 0.05 && Math.abs(o.position.z - LZ) < 0.05)
      || (o.isMesh && !o.name && !o.userData.noMerge && Math.hypot(o.position.x - LX, o.position.z - LZ) < 15.5),
    names: ['lechan_hedge'],
  },
  build(k) {
    k.frameFace(FACE, LM.lechan);
    const B = k.builder();
    const Y0 = 0.10;                                   // mặt lát (trên nền quảng trường cũ của citygen)
    // ---------- kích thước (m, khung local) ----------
    const PX = 16.0, PZ0 = -14.0, PZ1 = 22.5;          // tấm lát: ±16 ngang, sau −14 → mép phố +21,5
    const AX = 4.0;                                    // trục lát đỏ ±4 (8 m)
    const PLX = 5.6, PLZ0 = -4.8, PLZ1 = 4.4, PLY = 0.48;   // bục (3 bậc)
    const ST = 0.38, STN = 3, STZ1 = PLZ1 + ST * STN;
    const PED = { w: 3.5, d: 3.1, y0: PLY, h: 2.4 };   // bệ
    const MZ = [[6.2, 11.2], [1.4, 7.6]];              // ô bụi mê cung hai bên bậc: |x| 6,2..11,2, z 1,4..7,6
    const FB = [[9.6, 15.4], [11.0, 20.6]];            // vườn trước có rào: |x| 9,6..15,4, z 11..20,6
    const beds = [];                                   // ô KHÔNG lát (đất/cỏ) — bỏ tấm lát
    for (const s of [-1, 1]) {
      beds.push([s * MZ[0][0], MZ[1][0], s * MZ[0][1], MZ[1][1]]);
      beds.push([s * FB[0][0], FB[1][0], s * FB[0][1], FB[1][1]]);
    }
    beds.push([-PX + 0.2, -13.6, PX - 0.2, -7.4]);     // dải vườn sau (sau bục)
    for (const s of [-1, 1]) beds.push([s * (PX - 0.2), -7.4, s * 13.8, 11.0]);   // dải bụi sát mép bên
    const inRect = (x, z, R) => x > Math.min(R[0], R[2]) && x < Math.max(R[0], R[2]) && z > Math.min(R[1], R[3]) && z < Math.max(R[1], R[3]);

    // ---------- NỀN LÁT granit xám nhạt + trục ĐỎ (tấm rời, mạch tối) ----------
    B.mat('stone').color(0x86837c);
    B.box2(-PX, -0.3, PZ0, PX, Y0 - 0.004, PZ1, { skip: ['bottom'] });             // khối nền + mạch (lộ giữa các tấm)
    const S = HI ? 1.2 : 2.4, gap = 0.016;
    for (let x = -PX; x < PX - 1e-6; x += S) for (let z = PZ0; z < PZ1 - 1e-6; z += S) {
      const x1 = Math.min(PX, x + S), z1 = Math.min(PZ1, z + S), cx = (x + x1) / 2, cz = (z + z1) / 2;
      if (Math.abs(cx) < PLX + 0.2 && cz > PLZ0 - 0.2 && cz < PLZ1) continue;          // dưới bục
      if (beds.some((R) => inRect(cx, cz, R))) continue;
      const red = Math.abs(cx) < AX && cz > STZ1 - 0.3, h = hash2(cx * 1.7 + 3, cz * 2.3);
      B.color(red ? (h < 0.5 ? 0xc98f80 : 0xd09887) : (h < 0.33 ? 0xc5c2ba : h < 0.66 ? 0xbfbcb4 : 0xcac7bf));
      if (red && Math.abs(Math.abs(cx) - AX + S / 2) < 0.01) B.color(0xb87b6c);
      B.quad([x + gap, Y0, z1 - gap], [x1 - gap, Y0, z1 - gap], [x1 - gap, Y0, z + gap], [x + gap, Y0, z + gap]);
    }
    // viền trục đỏ: dải granit sẫm 0,25 m hai bên
    B.color(0x6d6a64);
    for (const s of [-1, 1]) B.box2(s * AX - 0.13, Y0 - 0.01, STZ1, s * AX + 0.13, Y0 + 0.006, PZ1, { skip: ['bottom'] });
    // ô đất/cỏ của các bồn
    B.mat('flat');
    for (const R of beds) {
      const x0 = Math.min(R[0], R[2]), x1 = Math.max(R[0], R[2]), z0 = Math.min(R[1], R[3]), z1 = Math.max(R[1], R[3]);
      B.color(0x4a5a30); B.quad([x0, Y0 + 0.02, z1], [x1, Y0 + 0.02, z1], [x1, Y0 + 0.02, z0], [x0, Y0 + 0.02, z0]);
    }
    // Continuous kerb rings: top + outer/inner faces, no buried bottom or
    // coincident end caps. Every ring joins the one stone|core geometry.
    B.mat('stone').color(0xb7a49a);
    for (const R of beds) {
      const x0 = Math.min(R[0], R[2]), x1 = Math.max(R[0], R[2]), z0 = Math.min(R[1], R[3]), z1 = Math.max(R[1], R[3]);
      const outer = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]], inner = [[x0 + 0.15, z0 + 0.15], [x0 + 0.15, z1 - 0.15], [x1 - 0.15, z1 - 0.15], [x1 - 0.15, z0 + 0.15]];
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4, a = outer[i], b = outer[j], c = inner[j], d = inner[i], top = Y0 + 0.16;
        B.quad([a[0], top, a[1]], [b[0], top, b[1]], [c[0], top, c[1]], [d[0], top, d[1]]);
        B.quad([a[0], Y0, a[1]], [b[0], Y0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]]);
        B.quad([c[0], Y0, c[1]], [d[0], Y0, d[1]], [d[0], top, d[1]], [c[0], top, c[1]]);
      }
    }

    // ---------- BỤC + 3 BẬC đá đỏ + má bậc granit hồng ----------
    B.mat('stone').color(0x5c615d);
    B.box2(-PLX, Y0 - 0.1, PLZ0, PLX, PLY, PLZ1, { skip: ['bottom'] });
    B.color(0x8e8d86); B.box2(-PLX + 0.35, PLY, PLZ0 + 0.35, PLX - 0.35, PLY + 0.012, PLZ1 - 0.35, { skip: ['bottom'] });   // mặt bục (viền sẫm 0,35)
    steps(B, 0, PLZ1, PLY, AX * 2, STN, { rise: (PLY - Y0) / STN, tread: ST, color: 0xb46a5b });
    B.mat('stone').color(0xc29d90);
    for (const s of [-1, 1]) {   // má bậc: khối vát từ 0,95 m (sau) xuống 0,55 m (trước)
      const x0 = s * AX, x1 = s * (AX + 0.6), z0 = PLZ1 - 0.6, z1 = STZ1 + 0.5, ya = Y0 + 0.95, yb = Y0 + 0.55;
      const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
      B.quad([xa, Y0, z1], [xb, Y0, z1], [xb, yb, z1], [xa, yb, z1]);
      B.quad([xb, Y0, z0], [xa, Y0, z0], [xa, ya, z0], [xb, ya, z0]);
      B.quad([xa, Y0, z0], [xa, Y0, z1], [xa, yb, z1], [xa, ya, z0]);
      B.quad([xb, Y0, z1], [xb, Y0, z0], [xb, ya, z0], [xb, yb, z1]);
      B.quad([xa, yb, z1], [xb, yb, z1], [xb, ya, z0], [xa, ya, z0]);
    }

    // ---------- BỆ đá đỏ nâu: chân + thân + dải chạm vàng nâu + mũ ----------
    const { w: PW, d: PD, y0: py, h: PH } = PED, hw = PW / 2, hd = PD / 2;
    B.mat('stone').color(0x5e3328);
    B.box2(-hw - 0.22, py, -hd - 0.22, hw + 0.22, py + 0.32, hd + 0.22, { skip: ['bottom'] });
    B.color(0x7c4535);
    B.box2(-hw, py + 0.32, -hd, hw, py + PH - 0.62, hd, { skip: ['bottom', 'top'] });
    B.color(0x5a3126); B.box2(-hw - 0.06, py + PH - 0.66, -hd - 0.06, hw + 0.06, py + PH - 0.58, hd + 0.06, { skip: ['bottom'] });
    // dải chạm nổi: nền vàng nâu + hàng cánh sen/hoa văn khối nổi lệch nhịp
    B.color(0xb27d48); B.box2(-hw - 0.1, py + PH - 0.58, -hd - 0.1, hw + 0.1, py + PH - 0.12, hd + 0.1, { skip: ['bottom'] });
    B.color(0xc8935a);
    const yb = py + PH - 0.35;
    for (const [L, nrm, off] of [[PW + 0.2, [0, 1], hd + 0.1], [PW + 0.2, [0, -1], hd + 0.1], [PD + 0.2, [1, 0], hw + 0.1], [PD + 0.2, [-1, 0], hw + 0.1]]) {
      const n = HI ? Math.max(4, Math.round(L / 0.32)) : 4;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n * L - L / 2, big = i % 2 === 0, hh = big ? 0.3 : 0.18, ww = big ? 0.2 : 0.14;
        if (nrm[0] === 0) B.box(t, yb, nrm[1] * (off + 0.03), ww, hh, 0.06); else B.box(nrm[0] * (off + 0.03), yb, t, 0.06, hh, ww);
      }
    }
    B.color(0x5e3328); B.box2(-hw - 0.18, py + PH - 0.12, -hd - 0.18, hw + 0.18, py + PH, hd + 0.18, { skip: ['bottom'] });
    // bia tên (atlas nửa dưới) trên mặt trước thân bệ
    const yS = py + PH;
    // hoa tươi quanh chân tượng (mặt trước + 2 bên) + trên bàn lễ
    const flowers = (x0, x1, z0, z1, y, n, seed) => {
      B.mat('flat');
      for (let i = 0; i < n; i++) {
        const h1 = hash2(seed + i * 1.37, i * 2.11), h2 = hash2(i * 3.7, seed + 0.5), x = x0 + (x1 - x0) * h1, z = z0 + (z1 - z0) * h2;
        const c = [0xf2efe6, 0xf6d24a, 0xe88a2a, 0xf2efe6, 0xd8473a][i % 5];
        if (!HI) {
          B.color(c); B.lathe(x, z, [[0.001, y + 0.1], [0.11, y + 0.16], [0.1, y + 0.24], [0.001, y + 0.26]], 5);
          continue;
        }
        B.color(0x3f6a2e); B.lathe(x, z, [[0.12, y], [0.16, y + 0.1], [0.001, y + 0.16]], 5);
        B.color(c); B.lathe(x, z, [[0.001, y + 0.08], [0.12, y + 0.14], [0.1, y + 0.24], [0.001, y + 0.28]], 5);
      }
    };
    if (HI) { flowers(-1.6, 1.6, hd - 0.25, hd + 0.05, yS, 16, 1); flowers(-hw, -hw + 0.3, -1.2, 1.4, yS, 5, 2); flowers(hw - 0.3, hw, -1.2, 1.4, yS, 5, 3); }
    else flowers(-1.5, 1.5, hd - 0.2, hd, yS, 7, 1);

    // ---------- bàn lễ đá xám chạm + lư hương đồng + 2 đèn đá ----------
    const TZ0 = hd + 0.55, TZ1 = TZ0 + 0.9;
    B.mat('stone').color(0x535a57);
    B.box2(-1.25, PLY, TZ0, 1.25, PLY + 0.12, TZ1, { skip: ['bottom'] });
    B.color(0x606864); B.box2(-1.1, PLY + 0.12, TZ0 + 0.1, 1.1, PLY + 0.86, TZ1 - 0.1, { skip: ['bottom', 'top'] });
    B.color(0x737b76); B.box2(-0.9, PLY + 0.24, TZ1 - 0.1, 0.9, PLY + 0.74, TZ1 - 0.06, { skip: ['bottom'] });   // ô chạm mặt trước
    if (HI) { B.color(0x4c5350); for (let i = 0; i < 5; i++) B.box(-0.72 + i * 0.36, PLY + 0.49, TZ1 - 0.04, 0.2, 0.3, 0.04); }
    B.color(0x4e5552); B.box2(-1.32, PLY + 0.86, TZ0 - 0.06, 1.32, PLY + 1.0, TZ1 + 0.06, { skip: ['bottom'] });
    const yT = PLY + 1.0;
    B.mat('bronze').color(0x8c6a34);
    B.lathe(0, (TZ0 + TZ1) / 2, [[0.16, yT], [0.24, yT + 0.06], [0.26, yT + 0.2], [0.2, yT + 0.26], [0.22, yT + 0.3]], seg(12));
    B.mat('flat').color(0xc23a2a);
    for (const sx of [-0.85, 0.85]) B.cyl(sx, (TZ0 + TZ1) / 2, yT, yT + 0.32, 0.05, 0.05, 5);
    for (const sx of [-0.55, 0.55]) { B.color(0x3a4a8a); B.lathe(sx, (TZ0 + TZ1) / 2, [[0.08, yT], [0.13, yT + 0.12], [0.07, yT + 0.3], [0.09, yT + 0.36]], 6); }
    if (HI) { flowers(-0.75, -0.35, TZ0 + 0.3, TZ1 - 0.3, yT + 0.3, 5, 4); flowers(0.35, 0.75, TZ0 + 0.3, TZ1 - 0.3, yT + 0.3, 5, 5); }
    // đèn đá (đế vuông, trụ tròn, bầu đèn có ô tối, mái chóp 6 mặt, núm)
    const LZc = (TZ0 + TZ1) / 2 - 0.1;
    for (const sx of [-2.0, 2.0]) {
      B.mat('stone').color(0x8a8f8b);
      B.box(sx, PLY + 0.1, LZc, 0.62, 0.2, 0.62); B.box(sx, PLY + 0.26, LZc, 0.46, 0.12, 0.46);
      B.cyl(sx, LZc, PLY + 0.32, PLY + 1.02, 0.12, 0.11, seg(8));
      B.box(sx, PLY + 1.06, LZc, 0.44, 0.08, 0.44);
      B.box(sx, PLY + 1.3, LZc, 0.36, 0.42, 0.36);
      B.mat('flat').color(0x23201d); for (const [dx, dz] of [[0, 0.181], [0, -0.181], [0.181, 0], [-0.181, 0]]) B.box(sx + dx, PLY + 1.3, LZc + dz, dx ? 0.01 : 0.18, 0.22, dz ? 0.01 : 0.18);
      B.mat('stone').color(0x7e8380);
      B.lathe(sx, LZc, [[0.4, PLY + 1.51], [0.43, PLY + 1.55], [0.2, PLY + 1.72], [0.06, PLY + 1.8]], 6, { facets: true, capBottom: true });
      B.lathe(sx, LZc, [[0.001, PLY + 1.79], [0.07, PLY + 1.84], [0.05, PLY + 1.92], [0.001, PLY + 1.98]], 6);
    }
    // bia tên: tấm đặt trên mặt trước thân bệ (trên bàn lễ → vẫn thấy từ trục)
    const Sg = k.builder();
    Sg.use('lcsign', signAtlas(), { raw: true });
    const pw = 2.2, ph = 0.5, pyc = py + PH - 0.95;
    Sg.quad([-pw / 2, pyc - ph / 2, hd + 0.012], [pw / 2, pyc - ph / 2, hd + 0.012], [pw / 2, pyc + ph / 2, hd + 0.012], [-pw / 2, pyc + ph / 2, hd + 0.012], [[0, 0.01], [1, 0.01], [1, 0.49], [0, 0.49]]);

    // ---------- TƯỢNG ----------
    // Chủ dự án 22/10/2026: tượng dùng lại lechan.glb (Meshy cũ, nguồn ảnh không rõ — chủ dự án CHẤP NHẬN rủi ro, như chân dung
    // Nhà hát). world.js bật cờ world.lechanGLB khi GLB không nằm trong IP_REMOVED và tự đặt GLB lên mặt bệ theo statueBase/statueTop
    // trả về dưới đây; gỡ GLB lại (IP_REMOVED) ⇒ cờ tắt ⇒ tượng thủ tục quay về.
    const useGLB = !!(k.world && k.world.lechanGLB);
    if (!useGLB) statue(B, yS + 0.35 * SC);

    // ---------- 2 CHẬU ĐÁ + bonsai hai bên trục (gần phố) ----------
    for (const s of [-1, 1]) stonePot(B, s * 6.9, 16.4, Y0);
    // ---------- ô bụi MÊ CUNG hai bên bậc ----------
    useHedge(B);
    const hedgeRuns = [];
    const W2 = (lx, lz) => k.toWorld(lx, lz);
    for (const s of [-1, 1]) {
      const xa = s * (MZ[0][0] + 0.35), xb = s * (MZ[0][1] - 0.35), za = MZ[1][0] + 0.35, zb = MZ[1][1] - 0.35;
      hedgeRuns.push([W2(xa, za), W2(xb, za), W2(xb, zb), W2(xa, zb), W2(xa, za)]);
      const ix = (t) => xa + (xb - xa) * t, iz = (t) => za + (zb - za) * t;   // xoắn vuông bên trong
      hedgeRuns.push([W2(ix(0.2), iz(0.78)), W2(ix(0.8), iz(0.78)), W2(ix(0.8), iz(0.22)), W2(ix(0.38), iz(0.22)), W2(ix(0.38), iz(0.55)), W2(ix(0.6), iz(0.55))]);
    }
    // viền bụi: mép bên (dọc ±15,6) + mép sau (−13,4); KHÔNG chặn mặt phố (trục mở ra phố như ảnh)
    for (const s of [-1, 1]) hedgeRuns.push([W2(s * (PX - 0.6), FB[1][0] - 0.3), W2(s * (PX - 0.6), -13.2), W2(0, -13.2)]);
    const yW = k.F.y0 + Y0 + 0.02;
    appendGeo(B, hedgeGeometry(hedgeRuns, () => yW, { h: 0.62, w: 0.5, seg: HI ? 0.6 : 12, rough: HI ? 0.035 : 0.012, top: 0.05, seed: 77, base: [0.25, 0.4, 0.17], foot: 0.6 }));
    // One circular clipped ring, with no rectangular corners or extra statue.
    // Sixteen T0/T1 sides have <2% radial chord error (32 at T2/T3). The
    // straight maze runs use fewer longitudinal subdivisions to retain A8's
    // independent square + 3000-triangle statue reserve, with identical bounds.
    useHedge(B);B.color(0x587339);
    const ringN=HI?32:16,ringZ=-7.5,ringR=3.5,ringW=.45,ringY=Y0+.03;
    const rp=(r,y,a)=>[r*Math.cos(a),y,ringZ+r*Math.sin(a)];
    for(let i=0;i<ringN;i++) {
      const a=i*2*Math.PI/ringN,b=(i+1)*2*Math.PI/ringN;
      B.quad(rp(ringR,ringY,a),rp(ringR,ringY+.7,a),rp(ringR,ringY+.7,b),rp(ringR,ringY,b));
      B.quad(rp(ringR-ringW,ringY,b),rp(ringR-ringW,ringY+.7,b),rp(ringR-ringW,ringY+.7,a),rp(ringR-ringW,ringY,a));
      B.quad(rp(ringR-ringW,ringY+.7,a),rp(ringR-ringW,ringY+.7,b),rp(ringR,ringY+.7,b),rp(ringR,ringY+.7,a));
    }
    // ---------- vườn trước có rào: bụi vòm + tùng tầng cao + hoa thấp; bảng giới thiệu bên TRÁI (nam, −X) ----------
    for (const s of [-1, 1]) {
      const x0 = s * FB[0][0], x1 = s * FB[0][1];
      tiered(B, s * 12.6, 15.2, Y0, 4.6, 1.35, HI ? 6 : 4);
      useHedge(B);
      for (const [fx, fz, r] of [[0.25, 0.22, 0.95], [0.75, 0.2, 0.8], [0.55, 0.8, 1.05], [0.85, 0.62, 0.75], [0.2, 0.75, 0.7]]) {
        if (s < 0 && fx < 0.35 && fz > 0.6) continue;   // chỗ bảng giới thiệu
        dome(B, x0 + (x1 - x0) * fx, FB[1][0] + (FB[1][1] - FB[1][0]) * fz, Y0, r, r * 1.05);
      }
      lowRail(B, [[x0, FB[1][0]], [x0, FB[1][1] + 0.15], [x1, FB[1][1] + 0.15]], Y0);
    }
    // bảng giới thiệu: tấm xanh lam 2,2 × 1,3 trên 2 trụ đá, quay ra phố
    {
      const bx = -11.0, bz = 19.6, by0 = Y0 + 0.75, by1 = by0 + 1.3;
      B.mat('stone').color(0xa7a29a);
      for (const dx of [-1.0, 1.0]) B.box(bx + dx, Y0 + (by1 + 0.1 - Y0) / 2, bz, 0.16, by1 + 0.1 - Y0, 0.16);
      B.color(0x2b3a3a); B.box(bx, (by0 + by1) / 2, bz - 0.05, 2.25, 1.38, 0.06);
      Sg.quad([bx - 1.1, by0, bz - 0.015], [bx + 1.1, by0, bz - 0.015], [bx + 1.1, by1, bz - 0.015], [bx - 1.1, by1, bz - 0.015], [[0.005, 0.51], [0.995, 0.51], [0.995, 0.995], [0.005, 0.995]]);
      Sg.quad([bx + 1.1, by0, bz - 0.085], [bx - 1.1, by0, bz - 0.085], [bx - 1.1, by1, bz - 0.085], [bx + 1.1, by1, bz - 0.085], [[0.995, 0.51], [0.005, 0.51], [0.005, 0.995], [0.995, 0.995]]);
    }
    // ---------- phía sau bục: chậu men đỏ + tùng tầng, bụi vòm, dải bụi sát mép bên ----------
    for (const s of [-1, 1]) { redPot(B, s * 4.4, -6.3, Y0, 1.0, 2.9); redPot(B, s * 8.1, -3.3, Y0, 0.95, 2.6); redPot(B, s * 8.6, 9.2, Y0, 0.9, 2.2); }
    useHedge(B);
    for (let i = 0; i < (HI ? 11 : 6); i++) {
      const x = -13.8 + 27.6 * (i + 0.5) / (HI ? 11 : 6), z = -10.2 + 2.2 * hash2(i, 5.5), r = 0.85 + 0.45 * hash2(i, 9.1);
      if (Math.abs(x) < 2.4) { tiered(B, x, z - 0.6, Y0, 3.6, 1.15, HI ? 5 : 3); useHedge(B); continue; }
      dome(B, x, z, Y0, r, r * 1.1);
    }
    for (const s of [-1, 1]) for (let i = 0; i < (HI ? 6 : 3); i++) {
      const z = -6.6 + 17 * (i + 0.5) / (HI ? 6 : 3), r = 0.7 + 0.3 * hash2(i, s * 3.3);
      dome(B, s * 14.4, z, Y0, Math.min(0.72, r), r * 1.0, i % 2 ? GREEN : GREEN2);
    }
    for (const s of [-1, 1]) tiered(B, s * 12.3, -11.0, Y0, 4.2, 1.25, HI ? 5 : 3);

    // ---------- cây lớn phía sau (xếp hàng hệ cây instanced) — nền xanh đậm sau tượng như ảnh ----------
    for (const [x, z, kind, h] of [[-9.5, -17.5, 'shade', 11], [-2.5, -18.5, 'cau', 10], [4.0, -17.8, 'shade', 12], [11.0, -17.0, 'cau', 9.5], [-14.5, -16.5, 'shade', 10]]) {
      k.plant(kind, x, z, kind === 'cau' ? { h } : { h, r: 4.2 });
    }

    // ---------- VA CHẠM ----------
    k.solid([[-PLX, PLZ0], [PLX, PLZ0], [PLX, STZ1], [-PLX, STZ1]], PLY);          // bục + bậc (không đi lên — nhân vật không có mặt bậc)
    k.solid([[-hw - 0.22, -hd - 0.22], [hw + 0.22, -hd - 0.22], [hw + 0.22, hd + 0.22], [-hw - 0.22, hd + 0.22]], yS + STATUE_H);   // bệ + tượng
    for (const s of [-1, 1]) {
      k.solid([[s * MZ[0][0], MZ[1][0]], [s * MZ[0][1], MZ[1][0]], [s * MZ[0][1], MZ[1][1]], [s * MZ[0][0], MZ[1][1]]].map((p, i, a) => (s > 0 ? p : a[a.length - 1 - i])), 0.7);
      k.solid([[s * FB[0][0], FB[1][0]], [s * FB[0][1], FB[1][0]], [s * FB[0][1], FB[1][1]], [s * FB[0][0], FB[1][1]]].map((p, i, a) => (s > 0 ? p : a[a.length - 1 - i])), 0.8);
      k.collider(s * 6.9, 16.4, 1.45);
      k.collider(s * 4.0 + s * 0.3, STZ1 - 0.4, 0.45);
    }
    for (const [x, z, r] of [[-4.4, -6.3, 0.85], [4.4, -6.3, 0.85], [-8.1, -3.3, 0.8], [8.1, -3.3, 0.8], [-8.6, 9.2, 0.75], [8.6, 9.2, 0.75], [-12.3, -11, 0.9], [12.3, -11, 0.9]]) k.collider(x, z, r);
    k.collider(-12.0, 19.6, 0.3); k.collider(-10.0, 19.6, 0.3);
    return { entrance: { point: k.toWorld(0, PZ1), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: plaza's public arrival edge, beyond statue steps */ statueTop: +(k.F.y0 + yS + STATUE_H).toFixed(2), statueBase: +(k.F.y0 + yS).toFixed(2), statueGLB: useGLB, circularRing:{x:0,z:ringZ,r:ringR,width:ringW,height:.7,segments:ringN} };
  },
};
