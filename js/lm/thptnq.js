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
import { HI, material } from './kit.js';
import { TIER } from '../device.js';
import { buildCampus } from './thptnq_campus.js';
import { paintCampusAtlas, lightCampusAtlas, campusWindowMap } from './thptnq_campus_materials.js';

let _louvres;
function louvreMaterial() {
  if(!_louvres){
    _louvres=material('louvre').clone();_louvres.side=THREE.FrontSide;_louvres.name='lm_nq_louvres';
    _louvres.map=campusWindowMap(THREE);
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

export default {
  suppress: {masses:'all',names:['lm_thptnq','lm_thptnq_wall','v5_congso_phap_482'],
    circles:[[-246.20836958125474,231.53429417941638,7.6],
      // The removed v5_congso_phap_482 group left three coarse collision discs.
      [-200.35242502168526,323.04188862790585,7],[-201.4776,314.1125,7],[-202.60277497831478,305.1831113720942,7]]},
  build(k) {
    const atlas=signMat(!HI);
    if(k.world.facadeMats&&!k.world.facadeMats.includes(atlas))k.world.facadeMats.push(atlas);
    return buildCampus(k,{atlas,louvres:louvreMaterial()});
  },
};
