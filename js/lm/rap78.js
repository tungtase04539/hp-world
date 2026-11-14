// NX123 — builder độc lập; NYAf đăng ký và gỡ Group cũ SAU hook, trước freezeStatic.
// Giữ hội trường, mặt tiền art-deco và hai bậc tháp của đoạn world.js đã khảo sát.
// Gân/phào/cửa/poster tự vẽ trên canvas; năm khối vẫn chỉ có 60 tam giác.
import { HI } from './kit.js';
import { obbOf } from './index.js';
import { LM_FACE, LM_SIZE } from '../mapdata.js';
import { LM_POLY } from '../landmark_polys.js';

const SIGN_TEXT = 'RẠP THÁNG TÁM';
let surfaces;

function cinemaSurfaces(k) {
  if (surfaces) return surfaces;
  const T = k.THREE, cv = document.createElement('canvas');
  const w = 1536, h = 1024, q = HI ? 1 : 0.5;
  cv.width = w * q; cv.height = h * q;
  const g = cv.getContext('2d'); g.scale(q, q);
  g.fillStyle = '#efe6c8'; g.fillRect(0, 0, w, h);
  // Corniche và gân dọc có bóng cạnh, không thêm hình học hay nhiễu thời gian.
  g.fillStyle = '#b9ac8b'; g.fillRect(0, h * 0.035, w, h * 0.018);
  g.fillStyle = '#f7f1de'; g.fillRect(0, h * 0.015, w, h * 0.022);
  for (const [left, right] of [[0.035, 0.325], [0.675, 0.965]]) {
    g.fillStyle = '#e3d7b7'; g.fillRect(w * left, h * 0.08, w * (right - left), h * 0.45);
    for (let i = 0; i < 10; i++) {
      const x = w * (left + (i + 0.5) * (right - left) / 10);
      g.fillStyle = '#b4a583'; g.fillRect(x, h * 0.09, w * 0.003, h * 0.43);
      g.fillStyle = '#f7f1de'; g.fillRect(x + w * 0.003, h * 0.09, w * 0.005, h * 0.43);
    }
  }
  // Motif tháp giữa tiếp nối hai bậc khối thật phía trên mái.
  g.fillStyle = '#f7f1de'; g.fillRect(w * 0.36, 0, w * 0.28, h * 0.55);
  g.fillStyle = '#e5d8b6'; g.fillRect(w * 0.40, h * 0.02, w * 0.20, h * 0.51);
  for (const x of [0.375, 0.39, 0.61, 0.625]) {
    g.fillStyle = '#bcac88'; g.fillRect(w * x, h * 0.035, w * 0.003, h * 0.48);
    g.fillStyle = '#fff6df'; g.fillRect(w * (x + 0.003), h * 0.035, w * 0.004, h * 0.48);
  }
  g.fillStyle = '#a52520'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 ' + Math.round(h * 0.075) + 'px "Be Vietnam Pro", Arial, sans-serif';
  g.fillText('THÁNG', w / 2, h * 0.19);
  g.font = '700 ' + Math.round(h * 0.23) + 'px "Be Vietnam Pro", Arial, sans-serif';
  g.fillText('8', w / 2, h * 0.365);
  // Bảy poster trừu tượng nguyên bản: mảng màu, vòng tròn và đường chân trời.
  // Không dùng tên phim, chân dung hay hình ảnh lấy từ nguồn ngoài.
  g.fillStyle = '#292e31'; g.fillRect(w * 0.035, h * 0.555, w * 0.93, h * 0.165);
  const colors = ['#ac3c4b', '#376881', '#b9863c', '#51735b', '#775c83', '#b36d46', '#427f83'];
  for (let i = 0; i < 7; i++) {
    const x = w * (0.05 + i * 0.13), y = h * 0.57, pw = w * 0.117, ph = h * 0.135;
    g.fillStyle = colors[i]; g.fillRect(x, y, pw, ph);
    g.fillStyle = '#ecd7ad'; g.beginPath();
    g.arc(x + pw * (i % 2 ? 0.7 : 0.3), y + ph * 0.3, ph * 0.13, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#253942'; g.beginPath(); g.moveTo(x, y + ph);
    g.lineTo(x, y + ph * 0.76); g.lineTo(x + pw * 0.33, y + ph * 0.5);
    g.lineTo(x + pw * 0.65, y + ph * 0.8); g.lineTo(x + pw, y + ph * 0.6);
    g.lineTo(x + pw, y + ph); g.closePath(); g.fill();
    g.fillStyle = '#f3e7cd'; g.fillRect(x + pw * 0.12, y + ph * 0.9, pw * 0.5, ph * 0.025);
  }
  // Marquee thật che dải này; giữ diềm đỏ và năm nhịp cửa phía dưới.
  g.fillStyle = '#812d25'; g.fillRect(0, h * 0.725, w, h * 0.045);
  g.fillStyle = '#363834'; g.fillRect(0, h * 0.77, w, h * 0.23);
  for (let i = 0; i < 5; i++) {
    const x = w * (0.06 + i * 0.185), y = h * 0.785, dw = w * 0.14, dh = h * 0.205;
    g.fillStyle = '#d8c8a5'; g.fillRect(x - w * 0.008, y - h * 0.008, dw + w * 0.016, dh + h * 0.008);
    g.fillStyle = i % 2 ? '#604331' : '#334c56'; g.fillRect(x, y, dw, dh);
    g.fillStyle = '#7f8c87'; g.fillRect(x + dw * 0.06, y + dh * 0.04, dw * 0.88, dh * 0.25);
    g.fillStyle = '#c5b58e'; g.fillRect(x + dw * 0.48, y, dw * 0.035, dh);
  }
  const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = HI ? 8 : 4;
  const facade = new T.MeshLambertMaterial({ map, vertexColors: true });
  facade.name = 'lm_rap78_facade';
  // Kit sign canvas + the kit's facadeMats controller survive worker JSON/cache.
  // Builder.night/lmNight attributes are not carried by the current worker codec.
  const sign = k.sign(SIGN_TEXT, { w: 2048, h: 128, bg: '#812d25', fg: '#fff0cc', serif: false, border: '#d9b25a' }).clone();
  sign.name = 'lm_rap78_sign';
  sign.emissiveMap = k.sign(SIGN_TEXT, { w: 2048, h: 128, bg: '#000000', fg: '#fff0cc', serif: false, border: '' }).map;
  sign.emissive.set(0xffffff); sign.emissiveIntensity = 0;
  surfaces = { facade, marquee: sign };
  return surfaces;
}

export function build(k) {
  // OBB center is already correct in the dispatch legacy; preserve that origin.
  k.frameOBB({ long: false });
  const W = Math.min(k.obb.hv * 2, k.size?.[1] ?? Infinity) - 0.4;
  const D = Math.min(k.obb.hu * 2, k.size?.[0] ?? Infinity) - 0.4;
  // 20 cm inset per edge also absorbs the small OBB/LM_FACE angle difference,
  // keeping the entire replacement, including marquee, inside the old envelope.
  const fz = D / 2 - 1.2, M = cinemaSurfaces(k), B = k.builder();
  B.mat('stucco').color(0xe8dbb8).box(0, 5, -1.2, W - 2, 10, D - 2.4);
  B.color(0xefe6c8).box(0, 6.25, fz, W, 12.5, 2.4, { skip: ['pz'] });
  const uv = [[0, 0], [1, 0], [1, 1], [0, 1]], front = D / 2;
  B.use('r78_facade', M.facade).color(0xffffff).quad(
    [-W / 2, 0, front], [W / 2, 0, front], [W / 2, 12.5, front], [-W / 2, 12.5, front], uv);
  B.mat('stucco').color(0xf7f1de).box(0, 13.6, fz, 7.2, 2.6, 2.6);
  B.color(0xefe6c8).box(0, 15.5, fz, 4.6, 1.6, 2.7);
  const mz = fz + 2.4, mw = W - 4;
  B.color(0x8a2f26).box(0, 4.1, mz, mw, 0.55, 3.6, { skip: ['pz'] });
  B.use('r78_sign', M.marquee).color(0xffffff).quad(
    [-mw / 2, 3.825, mz + 1.8], [mw / 2, 3.825, mz + 1.8],
    [mw / 2, 4.375, mz + 1.8], [-mw / 2, 4.375, mz + 1.8], uv);
  const night = k.world.facadeMats || (k.world.facadeMats = []);
  if (!night.includes(M.marquee)) night.push(M.marquee);
  const hw = (W - 2) / 2, join = D / 2 - 2.4;
  const footprint = k.solid([
    [-hw, -D / 2], [hw, -D / 2], [hw, join], [W / 2, join],
    [W / 2, D / 2], [-W / 2, D / 2], [-W / 2, join], [-hw, join],
  ], 12.5);
  return {
    center: [k.F.ox, k.F.oz], frontage: W, depth: D, structuralFootprint: footprint,
    hallHeight: 10, facadeHeight: 12.5, towerTop: 16.3,
    marquee: { width: mw, bottom: 3.825, top: 4.375, projection: 3 },
    signText: SIGN_TEXT, budget: { triangles: 60, meshCalls: 3 },
  };
}

const close = (a, b) => Math.abs(a - b) < 1e-6;
const unitScale = o => close(o.scale.x, 1) && close(o.scale.y, 1) && close(o.scale.z, 1);
const suppress = Object.freeze({
  masses: 'all',
  circles: [], // The current base uses a rectangular solid; no old r13 circles.
  groups(o) {
    if (!o?.isGroup || o.name !== '' || o.children.length !== 5 || !unitScale(o)) return false;
    // All coordinate reads are lazy: this module is also imported by the worker.
    const center = obbOf(LM_POLY.rap78), face = LM_FACE.rap78;
    if (Math.abs(o.position.x - center.cx) >= 0.05 || Math.abs(o.position.z - center.cz) >= 0.05
      || !close(o.position.y, 2) || !close(o.rotation.x, 0) || !close(o.rotation.z, 0)
      || !close(o.rotation.y, Math.atan2(face[0], face[1]))) return false;
    const [depth, width] = LM_SIZE.rap78, fz = depth / 2 - 1.2;
    const boxes = [
      [[width - 2, 10, depth - 2.4], [0, 5, -1.2]],
      [[width, 12.5, 2.4], [0, 6.25, fz]],
      [[7.2, 2.6, 2.6], [0, 13.6, fz]],
      [[4.6, 1.6, 2.7], [0, 15.5, fz]],
      [[width - 4, 0.55, 3.6], [0, 4.1, fz + 2.4]],
    ];
    return o.children.every((mesh, i) => {
      if (!mesh.isMesh || mesh.name !== '' || mesh.geometry?.type !== 'BoxGeometry' || !unitScale(mesh)
        || !close(mesh.rotation.x, 0) || !close(mesh.rotation.y, 0) || !close(mesh.rotation.z, 0)) return false;
      const [size, at] = boxes[i], p = mesh.geometry.parameters;
      return [p.width, p.height, p.depth].every((v, j) => close(v, size[j]))
        && mesh.position.toArray().every((v, j) => close(v, at[j]))
        && (i === 1 ? Array.isArray(mesh.material) && mesh.material.length === 6 : !Array.isArray(mesh.material));
    });
  },
});

export default { build, suppress };
