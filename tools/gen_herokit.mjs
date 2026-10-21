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
import { collectFP, mapFacadeFP, FP_COLS, FP_ENUMS, BANK_RX } from './gen_facade_fp.mjs';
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

// chương trình (chỉ số khớp js/herokit.js HP)
export const PROG = ['none', 'pagoda', 'petrol', 'market', 'school', 'bank', 'hotel', 'store', 'office', 'colonnade'];
const P = Object.fromEntries(PROG.map((v, i) => [v, i]));
// ghi chú tự do (tiếng Việt CÓ dấu hoặc tiếng Anh). Chú ý: "đen" (màu đen) ≠ "đền"; "nhà nghỉ" = nhà ống, không phải khách sạn.
const RX = {
  petrol: /trạm xăng|cây xăng|cửa hàng xăng|xăng dầu|petrol|gas station|fuel station/i,
  pagoda: /chùa|đình làng|đền thờ|(^|[\s,(])đền([\s,).]|$)|miếu|pagoda|temple|shrine/i,
  marketHall: /nhà chợ|chợ có mái|mái tôn.*chợ|chợ.*mái tôn|market hall|covered market|market building|corrugated.*market|market.*corrugated/i,
  school: /trường|school|mầm non|kindergarten|nhà trẻ/i,
  // W6-C: ghi chú tiếng Anh đề r3 hay tả BỜ sông 'far bank / opposite bank of the canal' → BANK_RX loại (gen_facade_fp)
  bank: { test: (s) => /ngân hàng/i.test(s) || BANK_RX.test(s) },
  hotel: /khách sạn|hotel|porte|resort/i,
  store: /showroom|điện máy|siêu thị|electronics|superstore|supermarket|thời trang|fashion|điện thoại|phone|salon|cửa hàng giày|shoe|nội thất|furniture/i,
  office: /văn phòng|office|mặt dựng|curtain|thương mại|tòa kính|toà kính|glass tower|cao ốc/i,
  column: /cột|column|colonnade|portico|pillar|trụ đá|trụ lớn/i,
  civic: /trụ sở|hành chính|ủy ban|uỷ ban|government|bưu điện|post office|bệnh viện|hospital|nhà hát|theatre|bảo tàng|museum|cơ quan|toà án|tòa án|ward committee|people'?s committee|administrative|municipal|police|court ?house|tax office|customs/i,
  glassy: /glass|glazed|glazing|curtain|tower/i,
  bankNeighbour: /(adjacent to|next to|beside|near|opposite|behind|across from|left of|right of)\s+(the\s+|a\s+)?(bank|atm)/i,
  fence: /rào|fence|cổng|gate/i,
  wallOnly: /^\s*(tường rào|hàng rào|rào|cổng|fence|wall|boundary|low wall|gate)/i,
  stairs: /bậc thang|bậc tam cấp|sảnh cầu thang|cầu thang|stair|steps/i,
  canopy: /mái che|mái sảnh|mái hiên kính|canopy|porte/i,
  tile: /ngói|tile roof|tiled/i,
  curved: /cong|curved|góc tròn|rounded/i,
  // phản biện W5-A: ghi chú tả NHÀ BÊN CẠNH trạm xăng ('nhà thấp kem sau trạm xăng') ≠ cây xăng
  petrolNeighbour: /(sau|cạnh|bên|gần|đối diện|behind|next to|beside|near|opposite|across from)\s+(the\s+|a\s+)?(trạm xăng|cây xăng|cửa hàng xăng|petrol|gas station|fuel station)/i,
  // sạp/quầy/bạt/ô dù/lưới che TRƯỚC nhà (chợ cóc tràn vỉa hè) ≠ NHÀ chợ: chỉ tính khi ghi chú nói rõ là nhà/hội trường chợ
  marketStall: /sạp|quầy|bạt|ô dù|lưới|stall|umbrella|tarp|(^|\s)net(ting)?(\s|$)|awning|racks?/i,
  marketHallStrong: /nhà chợ|nhà lồng|chợ có mái|chợ mái tôn|mái tôn[^,]*chợ|market hall|covered market|market building|(^|\s)shed/i,
  // ghi chú nói ≥ 3 tầng ('dãy nhà chợ cũ bốn tầng') → không phải hội trường chợ thấp
  tallNote: /(ba|bốn|năm|sáu|bảy|tám|[3-9])\s*tầng|(three|four|five|six|seven|eight|[3-9])[- ]?stor/i,
};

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

// ---- chương trình của MỘT quan sát (kiểu + ghi chú + trệt/cửa sổ) ----
function obsProg(o, note) {
  const st = o[C.style], g = o[C.ground], w = o[C.windows], fl = o[C.floors];
  const nt = note || '';
  const wallOnly = RX.wallOnly.test(nt) && !RX.pagoda.test(nt.replace(RX.wallOnly, '')) && fl <= 1;
  if (RX.petrol.test(nt) && !RX.petrolNeighbour.test(nt) && (fl <= 2 || fl < 0)) return P.petrol;
  if (wallOnly) return 0;   // quan sát tả TƯỜNG RÀO/CỔNG chứ không phải nhà
  // W6-C: cổng đình/chùa trên footprint nhiều tầng (pano_049 h45 'communal-house style gate' trên khối 5 T) ≠ thân chùa
  const gateTall = /\bgate\b|cổng/i.test(nt) && fl > 2;
  if ((st === SI.temple || (RX.pagoda.test(nt) && !/tường rào chùa|rào chùa/i.test(nt))) && !gateTall) return P.pagoda;
  // NHÀ CHỢ (hội trường mái tôn thấp — citygen ép ≤ 2 tầng): phản biện W5-A — sạp/bạt trước nhà 8 tầng (pano_006 b4401)
  // hay 'dãy nhà chợ cũ bốn tầng' (353) KHÔNG phải nhà chợ; quan sát ≥ 3 tầng cũng không
  if (((st === SI.market && o[C.roof] === RI.tin) || RX.marketHall.test(nt))
    && (!RX.marketStall.test(nt) || RX.marketHallStrong.test(nt)) && !RX.tallNote.test(nt) && (fl <= 2 || fl < 0)) return P.market;
  if (RX.bank.test(nt) && !RX.bankNeighbour.test(nt)) return P.bank;
  if (RX.hotel.test(nt) && !/nhà nghỉ/i.test(nt) && (fl >= 4 || fl < 0)) return P.hotel;
  if (RX.store.test(nt) && (g === GI.glass_store || w === WI.glass_curtain || st === SI.glass_office)) return P.store;
  if (RX.school.test(nt) && st !== SI.tube && st !== SI.tube_old) return P.school;
  if ((st === SI.neoclassical || st === SI.colonial || st === SI.civic) && RX.column.test(nt) && fl >= 2) return P.colonnade;
  if ((st === SI.civic || st === SI.colonial || st === SI.neoclassical) && RX.civic.test(nt) && fl >= 2) return P.school;   // công sở thuộc địa: cùng bộ rào + cổng + mái ngói
  // văn phòng kính: ghi chú nói văn phòng/mặt dựng/kính HOẶC vách kính, trên kiểu kính/công sở/khác (tòa "ốp tấm + kính" của 235 ghi civic)
  // W6-C: ghi chú tiếng Anh nói 'office' cho mọi công sở ('utility office … roller shutter', 'ward committee office block') —
  // bộ VĂN PHÒNG KÍNH chỉ khi ảnh có kính (kiểu glass_office / vách kính / ghi chú glass|glazed|curtain|tower)
  if ((st === SI.glass_office || st === SI.civic || st === SI.other) && fl >= 3
    && ((RX.office.test(nt) && (st === SI.glass_office || RX.glassy.test(nt))) || w === WI.glass_curtain || (st === SI.glass_office && g === GI.glass_store))) return P.office;
  if (st === SI.hotel_tower && fl >= 6 && w === WI.glass_curtain) return P.office;
  return 0;
}

// ---- gộp theo nhà ----
const per = new Map();   // bi → {tot, votes[], ...}
for (const [oi, bi, d, w] of R.hits) {
  const o = FP.obs[oi], note = FP.notes[oi] || '';
  let r = per.get(bi); if (!r) per.set(bi, (r = { tot: 0, votes: new Array(PROG.length).fill(0), obs: [] }));
  r.tot += w;
  const p = obsProg(o, note);
  if (p) { r.votes[p] += w; r.obs.push({ oi, w, p, d }); }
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
const OUT = [], stat = { prog: {}, dropped: { weak: 0, minority: 0, small: 0, far: 0 }, keepGone: 0 };
const MIN_V = 0.05;
// (21/10/2026, vòng sửa 1) CHÒI VƯỜN HOA THẬT (process_buildings 11c, RB_PARK_KEEP): KHÔNG hero — chương trình 'chùa' (chữ ảnh
// "shrine/pavilion") dựng CỔNG TAM QUAN ở mép phố qua 20-30 m quảng trường (pano_341 h090/h135: ảnh là sân lát + vòm trắng, không
// cổng) + mái nâu sẫm; nhà giữ kiểu biệt thự mái ngói chóp đỏ tường kem của 11c (khớp ảnh)
const PKEEP = RBM.RB_PARK_KEEP || [];
const parkKeep = (bi) => PKEEP.some(([x, z]) => Math.abs(CX[bi] - x) < 1.5 && Math.abs(CZ[bi] - z) < 1.5);
for (const bi of [...per.keys()].sort((a, b) => a - b)) {
  const r = per.get(bi);
  if (parkKeep(bi)) { stat.parkPavilion = (stat.parkPavilion || 0) + 1; continue; }
  let best = 0, bv = 0; for (let p = 1; p < PROG.length; p++) if (r.votes[p] > bv) { bv = r.votes[p]; best = p; }
  if (!best) continue;
  if (bv < MIN_V) { stat.dropped.weak++; continue; }
  if (bv < (FP.v >= 2 ? 0.2 : 0.25) * r.tot) { stat.dropped.minority++; continue; }
  // quan sát gần nhất của chương trình này phải ≤ 60 m (ảnh "xa" chỉ là hình bóng — không đủ để dựng chi tiết)
  const mine = r.obs.filter((q) => q.p === best);
  if (Math.min(...mine.map((q) => q.d)) > 60) { stat.dropped.far++; continue; }
  if (AREA[bi] < (best === P.petrol ? 12 : best === P.store || best === P.bank ? 25 : best === P.school ? 100 : 40)) { stat.dropped.small++; continue; }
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
  OUT.push([Math.round(CX[bi] * 10), Math.round(CZ[bi] * 10), best, avgCol(walls), avgCol(accents), flags, Math.round((fx / fw) * 10), Math.round((fz / fw) * 10)]); OUT_B.add(bi);
  stat.prog[PROG[best]] = (stat.prog[PROG[best]] || 0) + 1;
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
    if (bi === undefined) { stat.keepGone++; continue; }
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
    OUT.push(r); OUT_B.add(bi); kept++; stat.prog[PROG[r[2]]] = (stat.prog[PROG[r[2]]] || 0) + 1;
  }
}
OUT.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
// KHOÁ CHỐNG DỮ LIỆU CŨ (phản biện W5-A): số nhà + băm FNV-1a của RB_B64 — tools/check_herokit.mjs (diag gọi) báo lỗi nếu
// js/buildings_real.js đã sinh lại mà chưa chạy lại tool này (nhà đổi hình mất chương trình KHÔNG lỗi lúc chạy)
const meta = { v: 2, generator: 'tools/gen_herokit.mjs', rb: D.nB, rbHash: rbHash(RB_B64), obs: FP.obs.length, sameObsAsFacadeFP: sameObs, hits: R.hits.length, n: OUT.length,
  ...(MINV ? { minViews: MINV, panosRead: usedPano.size, keptOld: kept } : {}), ...stat,
  // đầu vào keep TƯỜNG MINH (phản biện Đợt 6 HEROKIT-PATH-DEPENDENT-REGEN): tệp + băm FNV-1a của JSON.stringify(heroes) — check_herokit so lại
  // CHỈ tên tệp (không đường dẫn): cổng phát hành build_pages cấm chữ 'audit/' trong js phát hành; check_herokit tìm ở audit/<tên>
  keep: keepPath === 'none' ? 'none' : path.basename(keepPath), keepHash, keepN, kept };
const txt = '// js/herokit_data.js — SINH TỰ ĐỘNG bởi tools/gen_herokit.mjs (Đợt 3 W5-A HERO-KIT). ĐỪNG SỬA TAY.\n'
  + '// HERO[i] = [cx·10, cz·10 (tâm diện tích footprint, dm), chương trình (HERO_PROG), màu tường sRGB | −1, màu nhấn (biển) sRGB | −1,\n'
  + '//            cờ: 1 mái ngói · 2 rào/cổng · 4 mái che sảnh · 8 bậc thang · 16 cửa vòm · 32 khối cong · 64 hàng cột · 128 điện máy · 256 thời trang · 512 điện thoại,\n'
  + '//            điểm tiêu x·10, z·10 (nơi tia quan sát chạm mặt nhà: sảnh/mái che/biển đặt ở đoạn mặt tiền đó)]\n'
  + `export const HERO_PROG = ${JSON.stringify(PROG)};\n`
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
    if (!pr) return { kept: true, prog: PROG[r[2]], c: [r[0] / 10, r[1] / 10] };   // hero cũ giữ ngoài vùng đọc ảnh (--keep)
    return { bi, prog: PROG[r[2]], area: Math.round(AREA[bi]), fl: D.floors[bi], obs: pr.obs.filter((q) => q.p === r[2]).map((q) => FP.panos[FP.obs[q.oi][C.pano]][0] + '_h' + FP.obs[q.oi][C.heading] + ' ' + (FP.notes[q.oi] || '').slice(0, 70)) };
  });
  fs.writeFileSync(A[di + 1], JSON.stringify({ heroes: dump, replacedOld: REPLACED }, null, 1));
}
