// tools/gen_herokit.mjs — Đợt 3 W5-A HERO-KIT: chọn CHƯƠNG TRÌNH DỰNG ĐẶC TRƯNG cho từng nhà "không phải nhà ống" (ngân hàng,
// văn phòng kính, khách sạn, showroom/siêu thị, cây xăng, nhà chợ, trường/công sở thuộc địa, chùa, nhà cột tân cổ điển)
// từ QUAN SÁT ẢNH PANO THẬT (fp_json: kiểu + GHI CHÚ tự do của agent trích xuất) + thẻ OSM (amenity/shop/tourism/religion).
//
// usage: node tools/gen_herokit.mjs <fp_json dir> <fp_plan.json> [--keep <tệp> | --no-keep] [--dump out.json]
//   W6-C (21/10/2026): đầu vào chuẩn = node tools/gen_herokit.mjs audit/pano_read_v1 audit/fp_plan.json (ghi chú tiếng Anh đề r3,
//   ĐÃ CAM KẾT trong repo — không còn mất như fp_json 15/10; FOV lấy FP.halfFov 49,4°)
//   KEEP MẶC ĐỊNH = audit/herokit_keep_v1.json (đã CAM KẾT: {v, about, keyedRbHash, n, heroes:[[...]]} — cùng cột HERO) ⇒ lệnh
//   chuẩn KHÔNG cần --keep. `--keep <tệp>` ghi đè (nhận .json trên hoặc .js cũ 'export const HERO = [...]'); `--no-keep` = không giữ
//   (MẤT ~175 hero ở nhà mà ảnh mới không phân loại lại). Tệp keep chỉ DỰNG LẠI khi js/buildings_real.js đổi, bằng
//   tools/rekey_herokit.mjs (KNOWLEDGE §10 W6-C) — không phải cách sửa lỗi check_herokit.
//   → js/herokit_data.js (SINH TỰ ĐỘNG — đừng sửa tay). Đầu vào ảnh/JSON gốc nằm ngoài repo như --collect của
//   tools/gen_facade_fp.mjs (ghi chú tự do không vào audit/facade_fp.json). Tất định: cùng đầu vào + cùng tệp keep → cùng byte.
//
// ÁNH XẠ ảnh → nhà = mapFacadeFP của W4-A (cùng tia, cùng trọng số) trên footprint HIỆN TẠI của js/buildings_real.js.
// Khoá runtime = TÂM DIỆN TÍCH footprint (dm) — js/herokit.js khớp lân cận ≤ 0,6 m ⇒ ai sinh lại buildings_real.js mà nhà
// không đổi hình vẫn khớp; nhà đổi hình thì mất chương trình (không lỗi) → chạy lại tool này sau process_buildings.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { collectFP, mapFacadeFP, FP_COLS, FP_ENUMS } from './gen_facade_fp.mjs';
import { PROG, P, RX, obsProg, heroPick } from './hero_prog.mjs';   // W7 FIXER: luật hero dùng chung với process_buildings 10c
import * as RBM from '../js/buildings_real.js';
const { RB_B64 } = RBM;
import { decodeRB } from '../js/buildings_data.js';
import { rbHash, parseHeroKeep } from './check_herokit.mjs';

const A = process.argv.slice(2);
if (A.length < 2) { console.error('usage: node tools/gen_herokit.mjs <fp_json dir> <fp_plan.json> [--keep <tệp> | --no-keep] [--dump out.json]'); process.exit(1); }
const optA = (k) => { const i = A.indexOf(k); return i >= 0 ? A[i + 1] : null; };

// ---- tệp KEEP (hero CŨ): mặc định bản đã CAM KẾT trong repo; đọc SỚM để thiếu tệp là báo lỗi ngay, không âm thầm bỏ qua ----
const KEEP_DEFAULT = 'audit/herokit_keep_v1.json';
const ROOT_DIR = fileURLToPath(new URL('..', import.meta.url));
const NO_KEEP = A.includes('--no-keep');
if (NO_KEEP && A.includes('--keep')) { console.error('chọn MỘT: --keep <tệp> hoặc --no-keep'); process.exit(1); }
if (!NO_KEEP && A.includes('--keep') && !optA('--keep')) { console.error('--keep cần <tệp>'); process.exit(1); }
let OLD = null, keepPath = 'none';
if (!NO_KEEP) {
  const arg = optA('--keep');
  const keepFile = arg ? path.resolve(arg) : path.join(ROOT_DIR, KEEP_DEFAULT);
  keepPath = arg ? path.relative(ROOT_DIR, keepFile).split(path.sep).join('/') : KEEP_DEFAULT;
  let txtK;
  try { txtK = fs.readFileSync(keepFile, 'utf8'); }
  catch (e) {
    console.error(`không đọc được tệp keep ${keepPath} (${keepFile}): ${e.message}`
      + (arg ? '' : ` — tệp cam kết phải có trong repo; dựng lại bằng tools/rekey_herokit.mjs hoặc dùng --no-keep`));
    process.exit(1);
  }
  try { OLD = parseHeroKeep(txtK); }
  catch (e) { console.error(`tệp keep ${keepPath} không hợp lệ: ${e.message}`); process.exit(1); }
}
const keepHash = rbHash(JSON.stringify(OLD || [])), keepN = OLD ? OLD.length : 0;
const C = Object.fromEntries(FP_COLS.map((k, i) => [k, i]));
const SI = Object.fromEntries(FP_ENUMS.style.map((v, i) => [v, i]));
const GI = Object.fromEntries(FP_ENUMS.ground.map((v, i) => [v, i]));
const WI = Object.fromEntries(FP_ENUMS.windows.map((v, i) => [v, i]));
const RI = Object.fromEntries(FP_ENUMS.roof.map((v, i) => [v, i]));
// chương trình (PROG/P), regex ghi chú (RX), obsProg + luật chọn hero một nhà: tools/hero_prog.mjs (W7 FIXER, dùng chung)

const fpDir = A[0], planFile = A[1];
const FP = collectFP(fpDir, planFile, { notes: true });
// W6-C LAI (khi lượt đọc ảnh chưa đủ): --min-views N = chỉ dùng pano có ≥ N view đọc (cùng luật mergeV1 của audit/facade_fp.json v 3);
// keep (mặc định audit/herokit_keep_v1.json, ghi đè bằng --keep <tệp>, tắt bằng --no-keep) = giữ hero CŨ ở nhà ảnh mới không phân loại lại
const MINV = optA('--min-views') ? +optA('--min-views') : 0, KEEP_R = 60;
const usedPano = new Set();
if (MINV && FP.stats.viewsByPano) {
  const ok = new Set(FP.panos.map((p, i) => ((FP.stats.viewsByPano[p[0]] || 0) >= MINV ? i : -1)).filter((i) => i >= 0));
  const keep = FP.obs.map((o) => ok.has(o[C.pano]));
  FP.obs = FP.obs.filter((_, i) => keep[i]); FP.notes = FP.notes.filter((_, i) => keep[i]);
  for (const i of ok) usedPano.add(i);
} else FP.panos.forEach((_, i) => usedPano.add(i));
// kiểm: obs phải TRÙNG với audit/facade_fp.json đã cam kết (cùng hàm gộp) — nếu lệch thì fp_json đã đổi, ghi rõ
let committed = null; try { committed = JSON.parse(fs.readFileSync(new URL('../audit/facade_fp.json', import.meta.url), 'utf8')); } catch {}
const sameObs = committed ? committed.obs.length === FP.obs.length : null;

const D = decodeRB(RB_B64);
const polys = [], CX = new Float64Array(D.nB), CZ = new Float64Array(D.nB), AREA = new Float64Array(D.nB);
for (let b = 0; b < D.nB; b++) {
  const s = D.vStart[b], n = D.vStart[b + 1] - s, Pl = [];
  let a = 0, cx = 0, cz = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, xa = D.x[s + i], za = D.z[s + i], xb = D.x[s + j], zb = D.z[s + j], c = xa * zb - xb * za;
    a += c; cx += (xa + xb) * c; cz += (za + zb) * c; Pl.push([xa, za]);
  }
  if (Math.abs(a) < 1e-6) { cx = D.x[s]; cz = D.z[s]; } else { cx /= 3 * a; cz /= 3 * a; }
  CX[b] = cx; CZ[b] = cz; AREA[b] = Math.abs(a) / 2; polys.push(Pl);
}
const R = mapFacadeFP(polys, FP, { keepHits: true });


// ---- gộp theo nhà ----
const per = new Map();   // bi → {tot, votes[], ...}
for (const [oi, bi, d, w] of R.hits) {
  const o = FP.obs[oi], note = FP.notes[oi] || '';
  let r = per.get(bi); if (!r) per.set(bi, (r = { tot: 0, votes: new Array(PROG.length).fill(0), obs: [], all: [] }));
  r.tot += w;
  const p = obsProg(o, note);
  r.all.push({ oi, w, p, d });
  if (p) { r.votes[p] += w; r.obs.push({ oi, w, p, d }); }
}
// ---- WP7-D D1 MẶT NẠ MẶT (22/10/2026): chương trình hero chỉ dựng trên MẶT mà ảnh đồng ý ----
// Mỗi quan sát chạm nhà: điểm chạm ≈ pano + hướng tâm quan sát × d → cạnh footprint gần nhất → pháp tuyến NGOÀI → cung 22,5°
// (16 cung, góc theo quy ước heading: 0 = −z, 90 = +x). ĐỒNG Ý = quan sát cùng chương trình; CHỐNG = quan sát gần (≤ 30 m) tả
// nhà ống/phố cũ (kiểu tube/tube_old) không có chương trình. Bit cung đồng ý (16 thấp) | bit cung chống (16 cao, chỉ khi chống
// > 2× đồng ý của cung đó ± 1). Runtime (js/herokit.js heroFaceOK): mặt ở cung chống không nhận đồ 3D hero; có cung đồng ý thì
// chỉ mặt trong cung đó ± 1. Hero GIỮ (tệp keep) không có mặt nạ (= không lọc).
const MASK_PROG = new Set([P.school, P.office, P.bank, P.hotel, P.store, P.colonnade]);
const SEC = (nx, nz) => ((Math.round(((Math.atan2(nx, -nz) * 180) / Math.PI) / 22.5) % 16) + 16) % 16;
const MASK_ST = new Set([SI.tube, SI.tube_old]);
const maskStat = { masked: 0, contraFaces: 0, noAgree: 0 };
function faceMask(bi, best, all) {
  if (!MASK_PROG.has(best)) return 0;
  const Pl = polys[bi], n = Pl.length, agree = new Float64Array(16), contra = new Float64Array(16);
  for (const q of all) {
    const ag = q.p === best, co = !q.p && q.d <= 30 && MASK_ST.has(FP.obs[q.oi][C.style]);
    if (!(ag && q.d <= 60) && !co) continue;
    const o = FP.obs[q.oi], pano = FP.panos[o[C.pano]], xm = (o[C.x0] + o[C.x1]) / 2;
    const brg = ((o[C.heading] + (Math.atan((xm - 0.5) * 2 * Math.tan(((FP.halfFov || 49) * Math.PI) / 180)) * 180) / Math.PI) * Math.PI) / 180;
    const hx = pano[1] + Math.sin(brg) * q.d, hz = pano[2] - Math.cos(brg) * q.d;
    let bd = 1e9, bs = -1;
    for (let i = 0; i < n; i++) {
      const [ax, az] = Pl[i], [bx, bz] = Pl[(i + 1) % n], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez; if (L2 < 1e-6) continue;
      const t = Math.max(0, Math.min(1, ((hx - ax) * ex + (hz - az) * ez) / L2)), dd = Math.hypot(ax + ex * t - hx, az + ez * t - hz);
      if (dd < bd) {
        const L = Math.sqrt(L2); let nx = -ez / L, nz = ex / L;
        if (nx * ((ax + bx) / 2 - CX[bi]) + nz * ((az + bz) / 2 - CZ[bi]) < 0) { nx = -nx; nz = -nz; }
        bd = dd; bs = SEC(nx, nz);
      }
    }
    if (bs < 0) continue;
    if (ag) agree[bs] += q.w; else contra[bs] += q.w;
  }
  let am = 0, cm = 0;
  for (let s = 0; s < 16; s++) {
    const a3 = agree[s] + agree[(s + 1) % 16] + agree[(s + 15) % 16];
    if (contra[s] >= 0.15 && contra[s] > 2 * a3) cm |= 1 << s;
    else if (agree[s] > 0) am |= 1 << s;
  }
  // FIXER w7rint vòng 1 (phản biện D7): không cung đồng ý (chương trình chỉ từ quan sát > 60 m) vẫn GIỮ cung chống — ảnh ≤ 30 m
  // gọi mặt đó là nhà ống ⇒ không đồ 3D hero ở mặt đó (bản trước trả 0 = bỏ luôn cung chống). Runtime chỉ đọc 16 bit cao.
  if (!am) { maskStat.noAgree++; if (!cm) return 0; maskStat.contraOnly = (maskStat.contraOnly || 0) + 1; return cm * 65536; }
  maskStat.masked++; if (cm) maskStat.contraFaces++;
  return am + cm * 65536;
}
const toLin = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
const toS = (l) => Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * Math.pow(l, 1 / 2.4) - 0.055));
const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
function avgCol(list) {   // trung bình tuyến tính có trọng số quanh màu nặng nhất (< 70)
  if (!list.length) return -1;
  list.sort((a, b) => b.w - a.w || a.c - b.c);
  const ref = rgb(list[0].c), acc = [0, 0, 0]; let ws = 0;
  for (const { c, w } of list) { const q = rgb(c); if (Math.hypot(q[0] - ref[0], q[1] - ref[1], q[2] - ref[2]) > 70) continue; for (let k = 0; k < 3; k++) acc[k] += toLin(q[k]) * w; ws += w; }
  const s = acc.map((v) => Math.max(0, Math.min(255, toS(v / ws))));
  return (s[0] << 16) | (s[1] << 8) | s[2];
}
const OUT_B = new Set();   // chỉ số nhà đã có hero (mới hoặc keep) — keep khớp lân cận không được thành hero THỨ HAI của cùng nhà
// E3b: nghỉ hai khoá cũ không còn nền có bằng chứng; giữ nguyên tệp keep đầu vào.
const HERO_KEEP_RETIRED = [
  {"x":499.3,"z":-266.8,"program":"bank","reason":"E3b 2026-11-05: syn_in_20997802 bị PHOTO_VETO_HAND tại pano_338_h000 (dump: area 57 m²). Ảnh mô tả nút giao thoáng/cây và ki-ốt 1 tầng, không khối ngân hàng 4 tầng tại tâm keep; không có footprint thật chứa điểm này."},
  {"x":582.4,"z":-235.9,"program":"office","reason":"E3b 2026-11-05: không footprint Overture chứa điểm; footprint gần nhất cách 14,5 m. Điểm cách mép công viên OSM 242184456 5,252 m, bước 8b rawParkDist < 6 không cho nhà SINH. Pano_195 h045/h090 thấy tháp xa qua dải cây; không có sightline_195 trong đầu vào, không phục hồi văn phòng tại tâm cũ."}
];
const OUT = [], stat = { prog: {}, dropped: { weak: 0, minority: 0, small: 0, far: 0 }, keepGone: 0, keepRetired: 0, keepUnexplained: 0 };
// (21/10/2026, vòng sửa 1) CHÒI VƯỜN HOA THẬT (process_buildings 11c, RB_PARK_KEEP): KHÔNG hero — chương trình 'chùa' (chữ ảnh
// "shrine/pavilion") dựng CỔNG TAM QUAN ở mép phố qua 20-30 m quảng trường (pano_341 h090/h135: ảnh là sân lát + vòm trắng, không
// cổng) + mái nâu sẫm; nhà giữ kiểu biệt thự mái ngói chóp đỏ tường kem của 11c (khớp ảnh)
const PKEEP = RBM.RB_PARK_KEEP || [];
const parkKeep = (bi) => PKEEP.some(([x, z]) => Math.abs(CX[bi] - x) < 1.5 && Math.abs(CZ[bi] - z) < 1.5);
const nearB = (x10, z10) => { let bi, bd = 36; for (let b = 0; b < D.nB; b++) { const d2 = (CX[b] * 10 - x10) ** 2 + (CZ[b] * 10 - z10) ** 2; if (d2 <= bd) { bd = d2; bi = b; } } return bi; };
// E3bFFU: Trần Phú hotel block / OSM 737465374. Tia khách sạn phía sau có thể
// trúng lô nhà ống vừa carve; chỉ thân mang khóa carry mới nhận chương trình hotel.
const inTranPhu = (bi) => Math.hypot(CX[bi] - 690, CZ[bi] + 245) <= 110;
const tranPhuCarry = RBM.RB_HERO_CARRY_OSM?.['737465374:hotel'];
const tranPhuBody = tranPhuCarry ? nearB(...tranPhuCarry.to) : undefined;
function programAllowed(bi, prog) {
  if (prog !== P.hotel || !inTranPhu(bi) || bi === tranPhuBody) return true;
  stat.dropped.tranPhuHotelLot = (stat.dropped.tranPhuHotelLot || 0) + 1;
  return false;
}
// một dòng HERO của nhà bi với chương trình best từ các quan sát mine (màu tường/nhấn, cờ, điểm tiêu)
function heroRow(bi, best, mine) {
  const walls = [], accents = []; let flags = 0, fl = 0, flw = 0, fx = 0, fz = 0, fw = 0;
  for (const q of mine) {
    const o = FP.obs[q.oi], nt = FP.notes[q.oi] || '';
    // ĐIỂM TIÊU: nơi tia quan sát (giữa [x0,x1] trong ảnh) chạm mặt nhà — khối gộp lớn (b1471 2.321 m²: ngân hàng + văn phòng +
    // quán) thì sảnh/mái che/biển đặt ĐÚNG đoạn mặt tiền ảnh thấy, không giữa cạnh dài nhất
    const pano = FP.panos[o[C.pano]], xm = (o[C.x0] + o[C.x1]) / 2;
    const brg = ((o[C.heading] + (Math.atan((xm - 0.5) * 2 * Math.tan(((FP.halfFov || 49) * Math.PI) / 180)) * 180) / Math.PI) * Math.PI) / 180;
    fx += (pano[1] + Math.sin(brg) * q.d) * q.w; fz += (pano[2] - Math.cos(brg) * q.d) * q.w; fw += q.w;
    if (o[C.wall] >= 0) walls.push({ c: o[C.wall], w: q.w });
    if (o[C.signPresent] === 1 && o[C.signBg] >= 0) accents.push({ c: o[C.signBg], w: q.w });
    if (o[C.roof] === RI.tile || RX.tile.test(nt)) flags |= 1;
    if (RX.fence.test(nt) || o[C.ground] === GI.gate || o[C.ground] === GI.wall) flags |= 2;
    if (RX.canopy.test(nt)) flags |= 4;
    if (RX.stairs.test(nt)) flags |= 8;
    if (o[C.windows] === WI.arched) flags |= 16;
    if (RX.curved.test(nt)) flags |= 32;
    if (RX.column.test(nt)) flags |= 64;
    // loại cửa hàng (chữ biển herokit CHUNG theo ngành, không thương hiệu): 128 điện máy/siêu thị · 256 thời trang/giày · 512 điện thoại
    if (/điện máy|siêu thị|electronics|supermarket|superstore/i.test(nt)) flags |= 128;
    else if (/thời trang|fashion|giày|shoe|boutique|quần áo|clothes|salon/i.test(nt)) flags |= 256;
    else if (/điện thoại|phone|mobile/i.test(nt)) flags |= 512;
    if (o[C.floors] > 0) { fl += o[C.floors] * q.w; flw += q.w; }
  }
  const pr = per.get(bi);
  const row = [Math.round(CX[bi] * 10), Math.round(CZ[bi] * 10), best, avgCol(walls), avgCol(accents), flags, Math.round((fx / fw) * 10), Math.round((fz / fw) * 10)];
  const fm = pr ? faceMask(bi, best, pr.all) : 0;
  if (fm) row.push(fm);
  return row;
}
for (const bi of [...per.keys()].sort((a, b) => a - b)) {
  const r = per.get(bi);
  if (parkKeep(bi)) { stat.parkPavilion = (stat.parkPavilion || 0) + 1; continue; }
  const hp = heroPick(r, FP.v >= 2, AREA[bi]);   // tools/hero_prog.mjs (cùng luật process_buildings 10c dùng để KHÔNG tách dãy có hero)
  if (!hp.best) { if (hp.reason) stat.dropped[hp.reason]++; continue; }
  const best = hp.best, mine = hp.mine;
  if (!programAllowed(bi, best)) continue;
  OUT.push(heroRow(bi, best, mine)); OUT_B.add(bi);
  stat.prog[PROG[best]] = (stat.prog[PROG[best]] || 0) + 1;
}
// W7 FIXER: hero CỬA HÀNG của dãy gộp đã tách (process_buildings 10c → RB_HERO_CARRY [tâm lô ·10, chương trình, (giữ: tâm cũ ·10)])
// sang LÔ chứa điểm tiêu: tâm dãy cũ không còn nhà ⇒ trước đây hero mất. Hero ẢNH: lô đó chưa có hero mà có quan sát của
// chương trình ⇒ dựng (bỏ ngưỡng đa số/xa: dãy cha đã qua heroPick; giữ ngưỡng nền). Hero GIỮ: vòng keep dưới.
// FIXER vòng 2: ngưỡng nền của hero CHUYỂN = CARRY_MIN_AREA (15 m²), không phải 25 m² của heroPick — dãy cha (≥ 25 m²) đã qua
// ngưỡng; lô tách ≥ 3 m mặt phố là đúng MỘT cửa hàng nhà ống (heroStore chỉ cần cạnh ≥ 3 m). 25 m² làm mất 2 hero cửa hàng ảnh
// dot3 (−66.7, 282.7 lô 21,7 m²; 336.8, −304.1 lô 20,9 m²) — lô CÓ quan sát cửa hàng, chỉ nhỏ (thống kê tách: carrySmall ≠ carryNoObs)
const CARRY_MIN_AREA = 15;
const CARRY = RBM.RB_HERO_CARRY || [];
const carryKeep = new Map();   // 'x,z' tâm hero giữ cũ → chỉ số nhà lô
for (const c of CARRY) {
  const bi = nearB(c[0], c[1]);
  if (bi === undefined) { stat.carryMiss = (stat.carryMiss || 0) + 1; continue; }
  if (!programAllowed(bi, c[2])) continue;
  if (c.length > 3) { carryKeep.set(c[3] + ',' + c[4], bi); continue; }
  if (OUT_B.has(bi)) { stat.carryHad = (stat.carryHad || 0) + 1; continue; }
  const r = per.get(bi), mine = r ? r.obs.filter((q) => q.p === c[2]) : [];
  if (!mine.length) { stat.carryNoObs = (stat.carryNoObs || 0) + 1; continue; }
  if (AREA[bi] < CARRY_MIN_AREA) { stat.carrySmall = (stat.carrySmall || 0) + 1; continue; }
  OUT.push(heroRow(bi, c[2], mine)); OUT_B.add(bi); stat.carryPhoto = (stat.carryPhoto || 0) + 1;
  stat.prog[PROG[c[2]]] = (stat.prog[PROG[c[2]]] || 0) + 1;
}
let kept = 0; const REPLACED = [];
if (OLD) {
  const have = new Set(OUT.map((r) => r[0] + ',' + r[1]));
  // hero cũ BỊ THAY chỉ khi chính nhà đó được ảnh đọc mới QUAN SÁT đủ (tổng trọng số ≥ KEEP_W) — ảnh mới có cơ hội phân loại;
  // nhà không ai nhìn thấy trong vùng đọc (khoảng cách tới pano đọc không đủ) giữ hero cũ. (Luật "trong 60 m pano đọc" bỏ
  // nhầm 61/101 hero quanh 67 pano vì pano kề chưa đọc vẫn đã quan sát chúng.)
  const KEEP_W = 0.1, byC = new Map();
  for (let b = 0; b < D.nB; b++) byC.set(Math.round(CX[b] * 10) + ',' + Math.round(CZ[b] * 10), b);
  for (const r of OLD) {
    if (have.has(r[0] + ',' + r[1])) continue;
    let bi = byC.get(r[0] + ',' + r[1]);
    if (bi === undefined) {   // khớp lân cận ≤ 0,6 m như runtime js/herokit.js (nhà dịch nhẹ khi sinh lại vẫn giữ)
      let bd = 36; for (let b = 0; b < D.nB; b++) { const d2 = (CX[b] * 10 - r[0]) ** 2 + (CZ[b] * 10 - r[1]) ** 2; if (d2 <= bd) { bd = d2; bi = b; } }
    }
    // tâm hero keep KHÔNG còn khớp nhà nào trong buildings_real HIỆN TẠI ⇒ BỎ (trước đây vẫn đẩy vào OUT ⇒ check_herokit báo "không khớp")
    let carried = false;
    if (bi === undefined && carryKeep.has(r[0] + ',' + r[1])) { bi = carryKeep.get(r[0] + ',' + r[1]); carried = true; }   // W7 FIXER: dãy tách
    // E3bF: duy nhất keep hotel của OSM 737465374 được theo thân đã carve.
    // Không nới bán kính đối sánh, không đổi luật carry/retired của các keep khác.
    const hotelCarry = RBM.RB_HERO_CARRY_OSM?.['737465374:hotel'];
    if (bi === undefined && r[2] === P.hotel && hotelCarry?.from[0] === r[0] && hotelCarry.from[1] === r[1]) {
      bi = nearB(...hotelCarry.to); carried = bi !== undefined;
    }
    if (bi === undefined) { stat.keepGone++;
      if (HERO_KEEP_RETIRED.some(k => k.x === r[0]/10 && k.z === r[1]/10 && k.program === PROG[r[2]])) stat.keepRetired++;
      else stat.keepUnexplained++;
      continue; }
    if (!programAllowed(bi, r[2])) continue;
    if (parkKeep(bi)) { stat.parkPavilion = (stat.parkPavilion || 0) + 1; continue; }
    // (21/10/2026) nhà đã có hero MỚI (tâm lệch ≤ 0,6 m so với keep — nhà dịch nhẹ khi sinh lại) ⇒ bỏ keep: trước đây cả hai cùng vào
    // OUT, runtime heroAt chỉ trả 1 ⇒ check_herokit "2/688 không khớp" (Hồ Sen (−125, 776) sau khi lề vườn hoa đổi lô quanh đó)
    if (OUT_B.has(bi)) { stat.keepDupBuilding = (stat.keepDupBuilding || 0) + 1; continue; }
    const pr = per.get(bi);
    if (pr && pr.tot >= KEEP_W && !(pr.votes[r[2]] >= 0.08)) {   // ảnh mới vẫn có phiếu cho CHÍNH chương trình cũ (dưới ngưỡng đa số) → giữ
      stat.replacedOld = (stat.replacedOld || 0) + 1;
      REPLACED.push({ old: PROG[r[2]], c: [r[0] / 10, r[1] / 10], tot: +pr.tot.toFixed(2), votes: pr.votes.map((v, i) => (v > 0 ? PROG[i] + ':' + v.toFixed(2) : '')).filter(Boolean).join(' '),
        notes: R.hits.filter((h) => h[1] === bi).sort((p, q) => q[3] - p[3]).slice(0, 3).map((h) => FP.panos[FP.obs[h[0]][C.pano]][0] + '_h' + FP.obs[h[0]][C.heading] + ' ' + FP_ENUMS.style[FP.obs[h[0]][C.style]] + ' ' + (FP.notes[h[0]] || '').slice(0, 90)) });
      continue;
    }
    if (carried) { OUT.push([Math.round(CX[bi] * 10), Math.round(CZ[bi] * 10), ...r.slice(2)]); stat.carryKeep = (stat.carryKeep || 0) + 1; }
    else OUT.push(r);
    OUT_B.add(bi); kept++; stat.prog[PROG[r[2]]] = (stat.prog[PROG[r[2]]] || 0) + 1;
  }
}
// ---- WP7-D D3 CÔNG TRƯỜNG (22/10/2026): chương trình 'site' (chỉ số PROG.length — KHÔNG thêm vào tools/hero_prog.mjs: luật đó
// dùng chung với process_buildings 10c) cho nhà CHƯA có hero mà ẢNH GẦN xác nhận đang xây: ≥ 2 quan sát kiểu 'construction'
// (≤ 60 m, ≥ 2 view) chiếm ≥ 67 % trọng số quan sát gần (vòng 1: 50 % nhận cả footprint gộp nhà thuốc + công trình kề — pano_357 h000). Cờ 1024 = cẩu tháp (ghi chú nói crane/cẩu, nhà ≥ 5 tầng).
// js/herokit.js heroSite: giàn giáo ống + lưới che 3D trước mặt phố + cẩu tháp. Không có dữ liệu OSM 'construction' dưới nhà
// (raster landuse đè lớp BLD) ⇒ bằng chứng ảnh là điều kiện duy nhất; nhà RS.CONS mà ảnh không xác nhận (pano_266) là luật
// kiểu dựng của citygen (WP7-B B6), không phải ở đây.
const P_SITE = PROG.length, PROG_OUT = [...PROG, 'site'];
const SITE_RX_CRANE = /crane|cẩu/i;
for (const bi of [...per.keys()].sort((a, b) => a - b)) {
  if (OUT_B.has(bi) || parkKeep(bi) || AREA[bi] < 40) continue;
  const r = per.get(bi), near = r.all.filter((q) => q.d <= 60), cons = near.filter((q) => FP.obs[q.oi][C.style] === SI.construction);
  if (cons.length < 2) continue;
  const views = new Set(cons.map((q) => FP.obs[q.oi][C.pano] * 1000 + FP.obs[q.oi][C.heading]));
  const wC = cons.reduce((t, q) => t + q.w, 0), wN = near.reduce((t, q) => t + q.w, 0);
  if (views.size < 2 || wC < 0.67 * wN) { stat.siteWeak = (stat.siteWeak || 0) + 1; continue; }
  const row = heroRow(bi, P_SITE, cons.map((q) => ({ ...q, p: P_SITE })));
  row[5] = (cons.some((q) => SITE_RX_CRANE.test(FP.notes[q.oi] || '')) && D.floors[bi] >= 5 ? 1024 : 0);
  OUT.push(row); OUT_B.add(bi); stat.prog.site = (stat.prog.site || 0) + 1;
}
OUT.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
// E3bFFU: trung bình nhiều tia hoặc focus của keep trước carve có thể nằm ngoài
// footprint. Chiếu lên cạnh gần nhất của CHÍNH nhà, rồi lượng tử dm như HERO.
// Chỉ đĩa Trần Phú; không đổi focus/biển của bất kỳ hero nào bên ngoài.
for (let i = 0; i < OUT.length; i++) {
  const row = OUT[i], bi = nearB(row[0], row[1]);
  if (bi === undefined || !inTranPhu(bi)) continue;
  const fx = row[6] / 10, fz = row[7] / 10, poly = polys[bi];
  let bd = Infinity, sx = fx, sz = fz;
  for (let k = 0; k < poly.length; k++) {
    const [ax, az] = poly[k], [bx, bz] = poly[(k + 1) % poly.length];
    const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez;
    if (L2 < 1e-12) continue;
    const t = Math.max(0, Math.min(1, ((fx - ax) * ex + (fz - az) * ez) / L2));
    const x = ax + ex * t, z = az + ez * t, d2 = (x - fx) ** 2 + (z - fz) ** 2;
    if (d2 < bd) { bd = d2; sx = x; sz = z; }
  }
  const x10 = Math.round(sx * 10), z10 = Math.round(sz * 10);
  if (x10 !== row[6] || z10 !== row[7]) {
    OUT[i] = [...row]; OUT[i][6] = x10; OUT[i][7] = z10;
    stat.tranPhuFocusSnapped = (stat.tranPhuFocusSnapped || 0) + 1;
  }
}
// KHOÁ CHỐNG DỮ LIỆU CŨ (phản biện W5-A): số nhà + băm FNV-1a của RB_B64 — tools/check_herokit.mjs (diag gọi) báo lỗi nếu
// js/buildings_real.js đã sinh lại mà chưa chạy lại tool này (nhà đổi hình mất chương trình KHÔNG lỗi lúc chạy)
const meta = { v: 2, generator: 'tools/gen_herokit.mjs', rb: D.nB, rbHash: rbHash(RB_B64), obs: FP.obs.length, sameObsAsFacadeFP: sameObs, hits: R.hits.length, n: OUT.length,
  ...(MINV ? { minViews: MINV, panosRead: usedPano.size, keptOld: kept } : {}), ...stat,
  // đầu vào keep TƯỜNG MINH (phản biện Đợt 6 HEROKIT-PATH-DEPENDENT-REGEN): tệp + băm FNV-1a của JSON.stringify(heroes) — check_herokit so lại
  // CHỈ tên tệp (không đường dẫn): cổng phát hành build_pages cấm chữ 'audit/' trong js phát hành; check_herokit tìm ở audit/<tên>
  keep: keepPath === 'none' ? 'none' : path.basename(keepPath), keepHash, keepN, kept, faceMask: maskStat };
const txt = '// js/herokit_data.js — SINH TỰ ĐỘNG bởi tools/gen_herokit.mjs (Đợt 3 W5-A HERO-KIT). ĐỪNG SỬA TAY.\n'
  + '// HERO[i] = [cx·10, cz·10 (tâm diện tích footprint, dm), chương trình (HERO_PROG), màu tường sRGB | −1, màu nhấn (biển) sRGB | −1,\n'
  + '//            cờ: 1 mái ngói · 2 rào/cổng · 4 mái che sảnh · 8 bậc thang · 16 cửa vòm · 32 khối cong · 64 hàng cột · 128 điện máy · 256 thời trang · 512 điện thoại,\n'
  + '//            điểm tiêu x·10, z·10 (nơi tia quan sát chạm mặt nhà: sảnh/mái che/biển đặt ở đoạn mặt tiền đó),\n'
  + '//            [tuỳ chọn] mặt nạ mặt WP7-D: bit cung 22,5° pháp tuyến ngoài ĐỒNG Ý (0-15) + CHỐNG ×65536 (js/herokit.js heroFaceOK)]\n'
  + `export const HERO_PROG = ${JSON.stringify(PROG_OUT)};\n`
  + `export const HERO_META = ${JSON.stringify(meta)};\n`
  + 'export const HERO = [\n' + OUT.map((r) => JSON.stringify(r)).join(',\n') + '\n];\n';
fs.writeFileSync(new URL('../js/herokit_data.js', import.meta.url), txt);
console.log('ghi js/herokit_data.js', OUT.length, 'nhà', JSON.stringify(meta));
// --why x,z[,r]: chẩn đoán — phiếu từng nhà quanh điểm (vì sao có/không có chương trình)
const wi = A.indexOf('--why');
if (wi >= 0) {
  const [wx, wz, wr = 30] = A[wi + 1].split(',').map(Number);
  for (const [bi, r] of [...per.entries()].sort((a, b) => a[0] - b[0])) {
    if (Math.hypot(CX[bi] - wx, CZ[bi] - wz) > wr) continue;
    console.log(`b${bi} c(${CX[bi].toFixed(0)},${CZ[bi].toFixed(0)}) A${AREA[bi].toFixed(0)} tot${r.tot.toFixed(3)} votes ${r.votes.map((v, i) => v > 0 ? PROG[i] + ':' + v.toFixed(3) : '').filter(Boolean).join(' ')}`);
    for (const [oi, b2, d, w] of R.hits) if (b2 === bi) { const o = FP.obs[oi]; console.log(`    ${FP.panos[o[C.pano]][0]}_h${o[C.heading]} d${d} w${w} ${FP_ENUMS.style[o[C.style]]} p=${PROG[obsProg(o, FP.notes[oi])]} | ${(FP.notes[oi] || '').slice(0, 80)}`); }
  }
}
const di = A.indexOf('--dump');
if (di >= 0) {
  const dump = OUT.map((r) => {
    const bi = [...per.keys()].find((b) => Math.round(CX[b] * 10) === r[0] && Math.round(CZ[b] * 10) === r[1]);
    const pr = per.get(bi);
    if (!pr) return { kept: true, prog: PROG_OUT[r[2]], c: [r[0] / 10, r[1] / 10] };   // hero cũ giữ ngoài vùng đọc ảnh (--keep)
    return { bi, prog: PROG_OUT[r[2]], area: Math.round(AREA[bi]), fl: D.floors[bi], obs: pr.obs.filter((q) => q.p === r[2]).map((q) => FP.panos[FP.obs[q.oi][C.pano]][0] + '_h' + FP.obs[q.oi][C.heading] + ' ' + (FP.notes[q.oi] || '').slice(0, 70)) };
  });
  fs.writeFileSync(A[di + 1], JSON.stringify({ heroes: dump, replacedOld: REPLACED }, null, 1));
}
