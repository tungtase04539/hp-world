// js/lm/ga.js — GA HẢI PHÒNG (nhà ga Pháp 1902, Lương Khánh Thiện) TỰ DỰNG — LMPROC đợt 2, thay assets/ga.glb (Meshy) + 2 cánh
// khối thủ tục cũ 'lm_station_wings'. Dựng CÙNG KHUNG GLB cũ (world.lmFit.station_bldg: local +Z = mặt tiền TÂY-BẮC ra quảng
// trường ga, +X = bên phải người nhìn mặt tiền = cánh dài tây-nam).
//
// SỐ ĐO (C:/Users/Admin/hp-world-work/w2/lm2_survey.md — footprint OSM way 241081956 quy về khung GLB):
//  • SẢNH GIỮA x −13,05…12,85 (25,9 m) × z −10,26…10,24 (20,5 m — nhô 4,3 m cả trước lẫn sau so với cánh).
//  • CÁNH +X x 12,85…71,1 (58,3 m), CÁNH −X x −46,7…−13,05 (33,7 m), sâu z −6…6 (12 m).
//  • Chiều cao đọc pano (ảnh chỉ để đo — pano_442_h135 gần chính diện, pano_472_h135 lệch 13°): bước 3 nhịp cửa chính ≈ 5 m
//    (72 px / 377 px sảnh 26 m) ⇒ gờ mái chính ≈ 11 m (2,2 nhịp), đỉnh tầng attic ≈ 13,4 m, đỉnh trán tường đồng hồ ≈ 15,5 m.
//  • Mặt tiền sảnh: tầng trệt cao (cửa chính giữa + 2 cửa sổ rộng 3 ô cuốn vòm thấp + 2 cửa hẹp 2 đầu), chữ đỏ GA HẢI PHÒNG
//    (dòng phụ "Haiphong Station") giữa trệt và lầu, lầu 1: 3 cửa rộng 3 ô cuốn thấp + 2 cửa hẹp, gờ mái đậm, tầng attic có dãy
//    cửa sổ thấp, giữa là ô tường nhô có đồng hồ tròn + trán tường tam giác (2 trụ nhỏ hai đầu) + cột cờ. Trụ góc giật mạch.
//    Màu: sảnh kem nhạt, cánh vàng đậm, phào trắng, mái sảnh tôn/đá xám, mái cánh ngói đỏ. Cánh 2 tầng: trệt dãy vòm bán nguyệt
//    (hành lang), lầu cửa chữ nhật.
// Ngân sách (index.js đo): stucco, flat, glass, tileFR, slate + biển chữ (canvas riêng) = 6 call; TIER 1 bỏ song đố/giật mạch/
// cửa attic, ít đoạn cung hơn. 0 JS mỗi khung.
import * as THREE from 'three';
import { COL, windowUnit, clockFace, pediment, flagpole, steps, hipRoof, PROFILE, pier } from './kit.js';
import { LITE } from '../device.js';

function facadeOutline({ u0, u1, v0, v1, arch, rise }) {
  if (!arch) return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const w = u1 - u0, r = arch === 'semi' ? w / 2 : (rise ?? w * .15);
  const R = (w * w / 4 + r * r) / (2 * r), a = Math.asin(Math.min(1, w / (2 * R)));
  const n = arch === 'semi' ? (LITE ? 4 : 8) : (LITE ? 2 : 4), P = [[u0, v0], [u1, v0]];
  for (let i = 0; i <= n; i++) { const t = Math.PI / 2 - a + 2 * a * i / n; P.push([u0 + w / 2 + R * Math.cos(t), v1 - R + R * Math.sin(t)]); }
  return P;
}

// Phào nông áp tường: mặt trước + mặt trên/dưới, không tạo nắp ở hai đầu
// chìm trong viền. Giữ toàn bộ độ nhô và các pháp tuyến tạo bóng của bậu.
export function facadeLedge(B, x, y, z, w, h, d) {
  const l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2,f=z+d/2,k=z-d/2;
  B.quad([l,b,f],[r,b,f],[r,t,f],[l,t,f]);
  B.quad([l,t,f],[r,t,f],[r,t,k],[l,t,k]);
  B.quad([l,b,k],[r,b,k],[r,b,f],[l,b,f]);
}

// Giữ đỉnh/đáy/độ đua lớn nhất của phào; chỉ gộp các gờ trong sai số 3/5 cm.
// Không đổi silhouette chính, không sửa kit dùng chung của A10.
export function budgetMouldings(B, tolerance = LITE ? .05 : .03) {
  const sweep=B.sweep;
  B.sweep=function(path,profile,opt) {
    if(profile.length<5)return sweep.call(this,path,profile,opt);
    const keep=new Set([0,profile.length-1]);
    for(const axis of [0,1])for(const sign of [-1,1]){let at=0;for(let i=1;i<profile.length;i++)if(profile[i][axis]*sign>profile[at][axis]*sign)at=i;keep.add(at);}
    const split=(a,b)=>{const A=profile[a],C=profile[b],dx=C[0]-A[0],dy=C[1]-A[1],L2=dx*dx+dy*dy;let best=-1,dist=tolerance;
      for(let i=a+1;i<b;i++){const P=profile[i],t=L2?Math.max(0,Math.min(1,((P[0]-A[0])*dx+(P[1]-A[1])*dy)/L2)):0,d=Math.hypot(P[0]-A[0]-dx*t,P[1]-A[1]-dy*t);if(d>dist){dist=d;best=i;}}
      if(best>=0){keep.add(best);split(a,best);split(best,b);}
    };
    const fixed=[...keep].sort((a,b)=>a-b);for(let j=1;j<fixed.length;j++)split(fixed[j-1],fixed[j]);
    return sweep.call(this,path,profile.filter((_,i)=>keep.has(i)),opt);
  };
  return B;
}

// A11: dùng chung cho mặt đứng thuộc địa; kit.js thuộc A10. Kính/chớp là một card
// lùi SAU lỗ tường thật. Phần chữ nhật ngoài cung vòm bị tường che, UV trong lỗ
// không đổi. Viền vát 5 cm giữ pháp tuyến/bóng; bỏ hai má 5 cm trùng với reveal.
export function facadeWindow(B, u, v, w, h, opt = {}) {
  const { frame = 0.14, frameColor = COL.frameWhite, arch = false } = opt;
  const keep = B.mk, color = B.c;
  const box = B.box, fill = B.flatPolyZ;
  B.box = function(x, y, z, sx, sy, sz, o) {
    if (this.mk !== 'louvre' && this.mk !== this.louvreKey && !(opt.kind === 'door' && this.mk === 'flat')) return box.call(this, x, y, z, sx, sy, sz, o);
    const X = sx/2, Y = sy/2, Z = sz/2;
    this.quad([x-X,y-Y,z+Z],[x+X,y-Y,z+Z],[x+X,y+Y,z+Z],[x-X,y+Y,z+Z]);
    if(!this.louvreTwoSided || this.mk==='flat') this.quad([x+X,y-Y,z-Z],[x-X,y-Y,z-Z],[x-X,y+Y,z-Z],[x+X,y+Y,z-Z]); return this;
  };
  B.flatPolyZ = function(P, z) {
    if (opt.surface && arch) P = facadeOutline({ u0:u, u1:u+w, v0:v, v1:v+h, arch });
    return fill.call(this, P, z);
  };
  try { windowUnit(B, u, v, w, h, { ...opt, depth: opt.surface ? .094 : opt.depth, arch: false, frame: 0, sill: false, lintel: false, keystone: false }); }
  finally { B.box = box; B.flatPolyZ = fill; }
  if (frame > 0 && !opt.frameCard) {
    B.mat('stucco').color(frameColor);
    const P = facadeOutline({ u0: u, u1: u + w, v0: v, v1: v + h, arch });
    for (let i = 1; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L < 1e-6 || (Math.abs(dy) < 1e-6 && Math.abs(a[1] - v) < 1e-6)) continue;
      const ex = dy / L * frame, ey = -dx / L * frame;
      B.quad([b[0], b[1], 0.05], [a[0], a[1], 0.05], [a[0] + ex, a[1] + ey, 0], [b[0] + ex, b[1] + ey, 0]);
    }
  }
  B.mat('stucco').color(frameColor);
  if (opt.sill !== false) facadeLedge(B, u + w / 2, v - .05, .08, w + frame * 2 + .12, .1, .22);
  if (opt.lintel && !arch) facadeLedge(B, u + w / 2, v + h + frame + .09, .07, w + frame * 2 + .2, .18, .16);
  if (arch && opt.keystone) { B.mat('stucco').color(frameColor); facadeLedge(B, u + w / 2, v + h + frame * .4, .08, w * .12, frame * 1.8, .14); }
  B.mat(keep); B.c = color;
  return B;
}

// Nắp tối nằm sau reveal: một quad đủ phủ lỗ, kể cả vòm; không tessellate
// lại phần bị tường/kính che. Lỗ + độ sâu + silhouette vẫn do kit.wall dựng.
export function facadeWall(B, L, y0, y1, holes, opt = {}) {
  const keep = B.mk, color = B.c;
  holes = holes.filter(h => !h.surface);
  const outline = [[0, y0], [L, y0], [L, y1], [0, y1]], cuts = holes.map(facadeOutline), all = [...outline, ...cuts.flat()];
  const vec = P => P.map(([x, y]) => new THREE.Vector2(x, y));
  for (const tri of THREE.ShapeUtils.triangulateShape(vec(outline), cuts.map(vec))) {
    let [a, b, c] = tri.map(i => all[i]);
    if ((b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0])) [b, c] = [c, b];
    B.poly([a, b, c].map(([x, y]) => [x, y, 0]));
  }
  for (let j = 0; j < holes.length; j++) {
    const h = holes[j], P = cuts[j], z = -(h.depth ?? opt.depth ?? 0.3);
    B.mat(keep); B.c = color; if (opt.revealColor) B.color(opt.revealColor);
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      B.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], z], [a[0], a[1], z]);
    }
    if (h.cap !== false) {
      B.mat('flat').color(h.cap || opt.capColor || 0x1c1a18);
      B.quad([h.u0, h.v0, z], [h.u1, h.v0, z], [h.u1, h.v1, z], [h.u0, h.v1, z]);
    }
  }
  B.mat(keep); B.c = color;
  return B;
}

// khung GLB đo trong game (?lmproc=off, tools/qa/lm_fitdump.mjs) — dự phòng khi chạy ngoài world (tools/lm_check.mjs)
const FIT0 = { th: -2.3647, cx: 585.445, cz: 161.5921 };
const P0 = -13.05, P1 = 12.85, PZ = 10.25, WZ = 6;       // sảnh x P0..P1, z ±PZ (thực −10,26…10,24); cánh z ±WZ
const WA1 = 71.1, WB0 = -46.7;                            // đầu cánh +X / −X
const C = {
  wall: 0xeadbb8, trim: 0xf7f2e6, plinth: 0xaaa497, wing: 0xe3c07a, wingTrim: 0xf4ecd8, roofP: 0x80878a, sign: '#b3302a',
  frame: 0xf3efe6, glass: 0x8fa3ad, cap: 0x2a2724,
};
const Y = { floor: 0.6, band1: 5.05, sill1: 6.45, corn: 10.6, attic: 13.05, roof: 13.32, wingEave: 8.0 };

// biển chữ GA HẢI PHÒNG: chữ đỏ gắn thẳng lên tường (nền trong suốt, alphaTest) + dòng phụ nghiêng — canvas tự vẽ, 1 call
let _signMat;
export function signMat(THREE) {
  if (_signMat) return _signMat;
  const W = 2048, H = 256, q = LITE ? 0.5 : 1, cv = document.createElement('canvas'); cv.width = W * q; cv.height = H * q;
  const g = cv.getContext('2d'); g.clearRect(0, 0, W, H);
  if (q !== 1) g.scale(q, q);
  const draw = (txt, font, top, bot, fill, stroke) => {
    let fs = bot - top; g.font = font(fs);
    let m = g.measureText(txt), hh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    fs = Math.floor(fs * Math.min((bot - top) / hh, W * 0.94 / m.width)); g.font = font(fs); m = g.measureText(txt);
    const y = top + ((bot - top) - (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent)) / 2 + m.actualBoundingBoxAscent;   // baseline theo hộp chữ (dấu chồng Ả/Ò không bị cắt)
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    if (stroke) { g.lineWidth = fs * 0.06; g.strokeStyle = stroke; g.strokeText(txt, W / 2, y); }
    g.fillStyle = fill; g.fillText(txt, W / 2, y);
  };
  draw('GA HẢI PHÒNG', (s) => `bold ${s}px "Times New Roman", Georgia, serif`, 6, 186, C.sign, '#6e1a14');
  draw('Haiphong Station', (s) => `italic bold ${s}px "Times New Roman", Georgia, serif`, 194, 250, '#7a3a26', null);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5 }); m.name = 'lm_ga_sign';
  return (_signMat = m);
}

export default {
  // gỡ 2 cánh + thân sau sảnh thủ tục cũ (lmBlock 'lm_station_wings', va chạm key station_bldg) — module dựng lại cả dải 118 m
  suppress: { masses: 'all', names: ['lm_station_wings'] },
  build(k) {
    const { THREE } = k, HI = k.hi;
    const fit = (k.world && k.world.lmFit && k.world.lmFit.station_bldg) || FIT0;
    k.frame(fit.cx, fit.cz, fit.th);
    const B = k.builder();
    budgetMouldings(B);

    // ---- tiện ích trong khung tường (onWall: u dọc tường, v = y, z ra ngoài) ----
    const mull = (u0, v0, w, h, d, rise) => {   // song đố trắng 3 ô + đố ngang (TIER ≥ 2)
      if (!HI) return;
      B.mat('flat').color(C.frame);
      const z = -d + 0.1, vt = v0 + h - rise;
      for (const f of [1 / 3, 2 / 3]) { const x = u0 + w * f; B.quad([x-.045,v0,z+.03],[x+.045,v0,z+.03],[x+.045,vt,z+.03],[x-.045,vt,z+.03]); }
      const y=v0+h*.7; B.quad([u0,y-.045,z+.03],[u0+w,y-.045,z+.03],[u0+w,y+.045,z+.03],[u0,y+.045,z+.03]);
    };
    const rustic = (u0, u1, y0, y1, z0 = 0.12) => {   // trụ góc giật mạch: lớp đá 0,55 m, mạch lõm 4 cm (TIER 1: 1 khối)
      if (!HI) { B.box((u0 + u1) / 2, (y0 + y1) / 2, z0 / 2, u1 - u0, y1 - y0, z0, { skip: ['nz', 'bottom'] }); return; }
      const n = Math.max(1, Math.round((y1 - y0) / 0.55)), hh = (y1 - y0) / n;
      for (let i = 0; i < n; i++) B.box((u0 + u1) / 2, y0 + hh * (i + 0.5), z0 / 2, u1 - u0, hh - 0.05, z0, { skip: ['nz'] });
    };
    // mặt đứng: L dài, y0..y1, holes [{u0,u1,v0,v1,arch,rise}] + kiểu lấp mỗi lỗ; trả về để vẽ cửa
    const facade = (L, y0, y1, ops, { depth = 0.35, frameC = C.frame, color }) => {
      B.mat('stucco').color(color);
      facadeWall(B, L, y0, y1, ops.map((o) => ({ u0: o.u, u1: o.u + o.w, v0: o.v, v1: o.v + o.h, arch: o.arch || false, rise: o.rise, depth: o.depth ?? depth, cap: false })), { depth });
      for (const o of ops) {
        facadeWindow(B, o.u, o.v, o.w, o.h, { arch: o.arch || false, depth: o.depth ?? depth, kind: 'casement', frame: o.frame ?? 0.16, frameColor: frameC, sill: o.sill !== false, keystone: !!o.arch && o.key !== false, lintel: !o.arch && !!o.lintel, glassColor: C.glass, seed: o.u * 3 + o.v });
        if (o.mull) mull(o.u, o.v, o.w, o.h, o.depth ?? depth, o.arch ? (o.rise ?? o.w * 0.15) : 0);
      }
    };

    // =========================== SẢNH GIỮA ===========================
    const PL = P1 - P0, PD = 2 * PZ, uc = PL / 2;
    // mặt tiền (+Z) & mặt sau ga (−Z): cùng bố cục (mặt sau ra sân ga, không biển chữ)
    const pavFront = (back) => {
      B.push();
      const L = back ? B.onWall([P1, -PZ], [P0, -PZ]) : B.onWall([P0, PZ], [P1, PZ]);
      const ops = [];
      for (const s of [-1, 1]) {   // 2 cửa sổ rộng + 2 cửa hẹp mỗi tầng
        ops.push({ u: uc + s * 5 - 1.5, v: 1.4, w: 3.0, h: 3.2, arch: 'seg', rise: 0.42, mull: true });
        ops.push({ u: uc + s * 9.7 - 0.6, v: 1.7, w: 1.2, h: 2.8, arch: 'seg', rise: 0.22 });
        ops.push({ u: uc + s * 5 - 1.5, v: 6.6, w: 3.0, h: 3.0, arch: 'seg', rise: 0.4, mull: true });
        ops.push({ u: uc + s * 9.7 - 0.6, v: 6.8, w: 1.2, h: 2.7, arch: 'seg', rise: 0.22 });
      }
      ops.push({ u: uc - 1.6, v: Y.floor, w: 3.2, h: 4.0, arch: 'seg', rise: 0.45, mull: true, sill: false });   // cửa chính (kính)
      ops.push({ u: uc - 1.5, v: 6.6, w: 3.0, h: 3.0, arch: 'seg', rise: 0.4, mull: true });
      // tầng attic: dãy cửa thấp 2 bên ô đồng hồ
      const attic = HI ? [-10.3, -6.4, 6.4, 10.3].map((x) => ({ u: uc + x - 1.0, v: 11.75, w: 2.0, h: 0.85, sill: false, frame: 0.12 })) : [];
      facade(L, 0, Y.attic + 0.05, [...ops, ...attic], { color: C.wall });
      // trụ: 2 trụ góc giật mạch + 2 trụ phẳng giữa nhịp hẹp/rộng (đến gờ mái)
      B.mat('stucco').color(C.trim);
      rustic(0, 1.35, Y.floor, Y.corn); rustic(L - 1.35, L, Y.floor, Y.corn);
      for (const s of [-1, 1]) B.box(uc + s * 7.55, (Y.floor + Y.corn) / 2, 0.05, 0.8, Y.corn - Y.floor, 0.1, { skip: ['nz', 'bottom'] });
      if (HI) for (let u = 0.45; u < L - 0.3; u += 0.62) B.box(u, Y.corn - 0.14, 0.13, 0.16, 0.26, 0.26, { skip: ['nz'] });   // con sơn dưới gờ mái
      // ô tường nhô đồng hồ + trán tường + 2 trụ nhỏ + cột cờ
      B.mat('stucco').color(C.wall);
      B.box2(uc - 2.9, Y.corn + 0.5, 0, uc + 2.9, 13.9, 0.32, { skip: ['nz', 'bottom'] });
      B.mat('stucco').color(C.trim);
      for (const s of [-1, 1]) B.box2(uc + s * 2.9 - (s > 0 ? 0.45 : 0), Y.corn + 0.5, 0.32, uc + s * 2.9 + (s < 0 ? 0.45 : 0), 13.9, 0.42, { skip: ['nz', 'bottom'] });
      B.push().translate(0, 0, 0.32);
      clockFace(B, uc, 12.55, 0.82, { z0: 0.07, face: 0xf5f1e6, rim: 0x2f3438, hands: 0x23272a, h: 10, m: 8 });
      B.pop();
      const top = pediment(B, uc - 3.7, uc + 3.7, 13.9, 0.62, { rise: 1.7, depth: 1.0, cornice: 0.3, color: C.trim, tympanum: C.wall });
      B.mat('stucco').color(C.trim); B.box(uc, 14.6, 0.5, 1.2, 0.6, 0.12);   // huy hiệu nhỏ giữa tam giác
      for (const s of [-1, 1]) pier(B, uc + s * 3.55, 0.12, 13.9, 0.85, { w: 0.42, capH: 0.12, baseH: 0.1, top: HI ? 'ball' : null });
      if (!back) flagpole(B, uc, -0.3, top - 0.2, 5.2, { flag: true, w: 1.7 });
      // biển chữ (chỉ mặt tiền): giữa trệt và lầu
      if (!back) {
        B.use('ga_sign', signMat(THREE), { tile: 1, raw: true });
        B.quad([uc - 5.2, 5.3, 0.07], [uc + 5.2, 5.3, 0.07], [uc + 5.2, 6.33, 0.07], [uc - 5.2, 6.33, 0.07], [[0, 0], [1, 0], [1, 1], [0, 1]]);
        // bảng xanh trong lòng vòm cửa chính (ảnh pano_442) — không chữ
        B.mat('flat').color(0x2f5d96); B.box(uc, 4.25, -0.12, 3.0, 0.5, 0.06);
        // bậc tam cấp đá trước cửa chính
        steps(B, uc, 0, Y.floor, 5.2, 3, { rise: 0.2, tread: 0.38, color: C.plinth, matKey: 'stucco' });
      }
      B.pop();
    };
    pavFront(false); pavFront(true);
    // 2 đầu hồi sảnh (x = P0 / P1): phần nhô trước/sau có cửa hẹp 2 tầng; giữa bị mái cánh che
    for (const right of [true, false]) {
      B.push();
      const L = right ? B.onWall([P1, PZ], [P1, -PZ]) : B.onWall([P0, -PZ], [P0, PZ]);
      const ops = [];
      for (const u of [2.15, L - 2.15]) {
        ops.push({ u: u - 0.6, v: 1.7, w: 1.2, h: 2.8, arch: 'seg', rise: 0.22 });
        ops.push({ u: u - 0.6, v: 6.8, w: 1.2, h: 2.7, arch: 'seg', rise: 0.22 });
      }
      const attic = HI ? [L / 2 - 4, L / 2 + 4].map((u) => ({ u: u - 1.0, v: 11.75, w: 2.0, h: 0.85, sill: false, frame: 0.12 })) : [];
      facade(L, 0, Y.attic + 0.05, [...ops, ...attic], { color: C.wall });
      B.mat('stucco').color(C.trim);
      rustic(0, 1.0, Y.floor, Y.corn); rustic(L - 1.0, L, Y.floor, Y.corn);
      B.pop();
    }
    // phào: chân bệ, đai trệt/lầu, gờ mái chính đậm, gờ attic; mái sảnh hông thấp xám
    const pring = [[P0, -PZ], [P1, -PZ], [P1, PZ], [P0, PZ]];
    B.mat('stucco').color(C.plinth); B.sweep(pring, PROFILE.plinth(1.0), { y: 0, closed: true });
    B.mat('stucco').color(C.trim);
    B.sweep(pring, PROFILE.band(1.5), { y: Y.band1, closed: true });
    B.sweep(pring, PROFILE.sill(1.3), { y: Y.sill1 - 0.1, closed: true });
    B.sweep(pring, PROFILE.cornice(1.55), { y: Y.corn, closed: true });
    B.sweep(pring, PROFILE.cornice(0.75), { y: Y.attic - 0.05, closed: true });
    hipRoof(B, P0, -PZ, P1, PZ, Y.roof, { pitch: 0.22, over: 0.1, matKey: 'slate', color: C.roofP, fascia: 0 });
    k.solid([[P0, -PZ], [P1, -PZ], [P1, PZ], [P0, PZ]], Y.roof + 2.5);

    // =========================== 2 CÁNH ===========================
    // trệt: hành lang vòm bán nguyệt (lỗ sâu 1,2 m, kính lùi trong), lầu: cửa chữ nhật có mi; trụ phẳng mỗi nhịp; mái hông ngói
    const wingFace = (p0, p1, endWall) => {
      B.push();
      const L = B.onWall(p0, p1), n = Math.max(1, Math.round(L / (endWall ? 5.5 : 4.2))), pitch = L / n, ops = [];
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * pitch;
        if (endWall) ops.push({ u: u - 0.75, v: 1.6, w: 1.5, h: 2.8, arch: 'semi', depth: 0.35 });
        else ops.push({ u: u - 1.25, v: Y.floor, w: 2.5, h: 4.3, arch: 'semi', depth: 1.2, sill: false, mull: true });
        ops.push({ u: u - 0.7, v: 5.8, w: 1.4, h: 1.5, lintel: true, depth: 0.3 });
      }
      facade(L, 0, Y.wingEave, ops, { color: C.wing, frameC: C.wingTrim });
      B.mat('stucco').color(C.wingTrim);
      for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.3, Math.max(0.3, i * pitch)); B.box(u, (Y.floor + Y.wingEave) / 2, 0.05, 0.6, Y.wingEave - Y.floor, 0.1, { skip: ['nz', 'bottom'] }); }
      B.pop();
    };
    for (const [x0, x1, hipX0, hipX1] of [[P1, WA1, P1 - 6, WA1], [WB0, P0, WB0, P0 + 6]]) {
      const right = x0 === P1;
      wingFace([x0, WZ], [x1, WZ], false);
      wingFace([x1, -WZ], [x0, -WZ], false);
      if (right) wingFace([x1, WZ], [x1, -WZ], true); else wingFace([x0, -WZ], [x0, WZ], true);
      const ring = [[x0, -WZ], [x1, -WZ], [x1, WZ], [x0, WZ]];
      B.mat('stucco').color(C.plinth); B.sweep(ring, PROFILE.plinth(1.0), { y: 0, closed: true });
      B.mat('stucco').color(C.wingTrim);
      B.sweep(ring, PROFILE.band(1.3), { y: 5.25, closed: true });
      B.sweep(ring, PROFILE.cornice(1.1), { y: Y.wingEave - 0.35, closed: true });
      // đầu mái giáp sảnh kéo vào trong sảnh 6 m ⇒ mặt hông mái nằm trọn trong sảnh (không lộ dốc hông áp tường)
      hipRoof(B, hipX0, -WZ, hipX1, WZ, Y.wingEave + 0.05, { pitch: 0.36, over: 0.8, matKey: 'tileFR', color: COL.tileRed, fascia: 0.2, fasciaColor: C.wingTrim });
      k.solid(ring, Y.wingEave + 2.4);
    }
    return { entrance: { point: k.toWorld((P0 + P1) / 2, PZ), normal: [Math.sin(k.F.th), Math.cos(k.F.th)] }, /* LMSIGN1: central hall */ fit: [fit.cx, fit.cz, fit.th] };
  },
};
