// process_buildings.mjs v1 — footprint THẬT (Overture: OSM + Google Open Buildings + Microsoft ML) → js/buildings_real.js
// (định dạng RB01 + mục chữ nhật RBR1, xem js/buildings_data.js).
// Chạy (gốc repo): node tools/process_buildings.mjs [--dump <file.json>]   (~35-45 s máy rảnh, tới ~100 s khi máy bận;
// tất định: chạy lại ra byte y hệt; tự giải mã lại kết quả và DỪNG không ghi file nếu có footprint hỏng)
// Cần tools/ov_buildings.csv (python tools/fetch_overture.py) — gitignore, KHÔNG commit; tools/osm_roads_dt.json (tên phố
// cho vùng phố cũ; thiếu thì bỏ qua). Gỡ lỗi: DEBUG_PT=x,z (lý do kéo mặt tiền + bằng chứng lô khe quanh điểm),
// DEBUG_BLK=1; --dump ghi thêm *_gap.json (lý do từng lô khe), *_intdbg.json (bằng chứng hạt lõi ô), *_inv.json (bị bỏ ở 9d).
// Ngưỡng bằng chứng lõi ô (env): INT_NEAR_R/INT_NEAR_MIN, INT_R/INT_FRAC, OPEN_R/OPEN_A (xem bước 8b).
//
// Mục tiêu: đùn footprint lên phải RA ĐƯỢC "bức tường phố" thật (nhà ống liền mạch sát vỉa hè, mỗi lô 4-6 m một
// màu/tầng) và "thảm mái" vệ tinh (đo: ô phố ~66% mái, Overture gốc 42%). Các bước (thống kê in cuối + RB_META.stats):
//   1. đọc CSV + dịch theo nguồn (MS −1,−1; GG −1,−2,5) + lọc nước (tâm hoặc > 50% diện tích)/bãi giải toả Hoàng Diệu
//   2. khử trùng lặp MỌI nguồn (> 50% bỏ nhỏ; 10-50% cắt nhỏ theo cạnh nhà lớn) + bỏ "vỏ" OSM chứa nhà khác (> 60%)
//   3. CẮT phần lấn hành lang phố (ROADS_DT + js/xsection.js facadeLine; ngõ h/phố đi bộ w chỉ cắt nếu mất ≤ 35%)
//   4. KÉO MẶT TIỀN lùi ≤ 7 m ra đúng facadeLine của phố game vẽ — vùng quét không đè nhà khác/hành lang/vùng cấm
//   5. CHIA LÔ khối mặt phố > 9 m thành lô 3,8-6 m vuông góc phố; "khối dính" ML (> 400 m², dãy nhà bị máy gộp) cắt
//      dải trước sâu 14-20 m thành lô + phần sau chia lưới 4,5-7,5 × 10-16 m
//   6. KÉO SÂU + VUÔNG HOÁ lô mặt phố (ML nông 8-11 m → 13-20 m nếu phía sau trống; lô 4 đỉnh → chữ nhật)
//   7. LẤP KHE mặt phố ≥ 3,5 m bằng lô SINH. Bằng chứng: NHÀ DÂN thật phía sau (không tính công trình công cộng/khối lớn/
//      cao ốc/nhà trong địa danh) hoặc tia quan sát pano NHÀ ỐNG (không tia tả công trình/cao ốc, không tia chạm địa danh)
//      tựa vào nhà thật ≤ 8 m. Veto: ven nước/công viên, SÂN TRƯỚC (dải 25 m chạm địa danh + 12 m / công trình lớn), cảng
//      phía bắc Hoàng Diệu, pano "mặt thoáng"
//   8. LÕI Ô PHỐ trên lưới chiếm chỗ 0,5 m: NỚI nhà thật nông (không tốn byte) rồi MỌC nhà sinh 4,5-8 × 10-18 m tới COV_TARGET
//      — chỉ nơi có BẰNG CHỨNG CỤC BỘ (nhà thật trong ±10 m, tỉ lệ nhà thật ±16 m ≥ 30%, không thuộc "đất trống mở")
//   9. chữ nhật hoá (mã RBR1 19 byte/nhà), nở lấp khe mái, khép khe 3-80 cm giữa nhà kề, cắt chồng lấn còn sót,
//      CHỐT cuối: hành lang phố p/s/t/r (cả mũ khúc cua/chỗ nối way), camera pano (sinh 3 m / thật 1 m), địa danh (sinh
//      3 m), TẦM NHÌN THÔNG theo ảnh Street View (9c3, tools/pano_loop/sightline_open.json — Đợt 6 W6-A); kiểm hợp lệ trên TOẠ ĐỘ ĐÃ LÀM TRÒN như file (đơn chặt, tường-ra-ngoài, ≥ 6 m², bề hẹp ≥ 1,2 m)
//  9e. (W6-C) phủ quyết nhà SINH mà ảnh Street View cùng hướng phản bác (đất trống/rào tôn/nhìn xuyên — gen_facade_fp photoContra)
//  10. mặt tiền cuối + ghép quan sát pano (tầng/màu/kiểu: tia la bàn từ pano, nhà đầu tiên trong 26 m)
//  11. thuộc tính: kiểu (phố cũ thời Pháp, cảng, OSM class, chữ pano), tầng (OSM > pano > phân bố pano địa phương,
//      làm trơn ±2), mái + màu mái (hiệu chỉnh theo vệ tinh), màu tường (chữ màu pano → WALL_PALETTE), INFO (cấp phố,
//      góc phố, công năng tầng trệt)
//  12. loại cạnh: PARTY (+ edgeCover = tầng thấp nhất nhà che), FRONT, BACK, SIDE
// Toàn bộ ngẫu nhiên theo seed (hash id / toạ độ). Ngân sách: ≤ 1,8 MB base64, giải mã < 60 ms.
import fs from 'fs';
import { fileURLToPath } from 'url';
import { ROADS_DT, PARKS, RAIL, LM, WATER } from '../js/mapdata.js';
import { waterSD } from '../js/terrain.js';
import { roadHW, facadeLine } from '../js/xsection.js';
import { LM_POLY } from '../js/landmark_polys.js';
import { cbWallSegments, CB_WALL_TH } from '../js/anchorwalls.js';
import { clearedZone, HD_A, HD_U, HD_N, HD_KEEP } from '../js/hdzone.js';
const HD_BY_ID = new Map(HD_KEEP.map(k => [k.id, k]));
import { PANO_CAM } from '../js/panoclear.js';
import { PANO_SIDES } from '../js/panosides.js';
import { encodeRB, decodeRB, rectOf, EDGE, STYLE, ROOF, FLAG, INFO, ROADC } from '../js/buildings_data.js';
import {
  signedArea, absArea, outward, centroid, bbox, pointInPoly, segDist, cleanPoly, isSimple, clipHalf, clipStrip,
  minRect, Grid, overlapArea, hash32, rng, pickW, polyEdgeDist,
} from './bgeom.mjs';
import { LU, luAt, LU_VETO, LU_WALL, WALL, RX_FUEL, classifyObs, makeEvidence, makeNameIndex, zoneAt, ZONES, WallSet } from './parcels_ev.mjs';
import { collectFP, loadFacadeFP, mapFacadeFP, photoContra, photoVetoReal, obsV2, obsHalfFov, makeCaster, FP_ENUMS, OPEN_KINDS } from './gen_facade_fp.mjs';
import { planRowCuts, splitPolyAtCuts } from './row_split.mjs';   // W7-A A1 (F4 DeepSeek, Opus đọc diff)
import { tranPhuCarve } from './qa/e3b/tranphu_carve.mjs';
import { heroVotes, heroPick, heroFocus, PROG as HERO_PROG } from './hero_prog.mjs';   // W7 FIXER: dãy có hero KHÔNG tách (bước 10c)
import { parseHeroKeep } from './check_herokit.mjs';
import { WALL_PALETTE } from '../js/buildings_data.js';

const T0 = Date.now();
// tên OSM kho/xưởng: 'kho' là TỪ riêng (W7-A: /kho/ trơn khớp "Bệnh viện Đa KHOa…" ×3 ⇒ bệnh viện thành KHO mái tôn; "Kho bạc
// Nhà nước" là công sở, không phải kho)
const KHO_RX = /(^|[\s,(])kho(?=$|[\s,)])(?!\s*bạc)|xưởng/i;
const ARGV = process.argv.slice(2);
const DUMP = ARGV.includes('--dump') ? ARGV[ARGV.indexOf('--dump') + 1] : null;
const R_MAX = 1750;          // footprint thật: > PLAY_RADIUS 1588 + tầm nhìn mép
const R_SYN = 1640;          // nhà SINH (lấp khe/lõi) chỉ trong vùng chơi (+ chút mép) — giữ ngân sách byte
const LON0 = 106.68182, LAT0 = 20.85750;
const UX = 111320 * Math.cos((LAT0 * Math.PI) / 180), UZ = 110574;
const SHIFT = { 'Microsoft ML Buildings': [-1, -1], 'Google Open Buildings': [-1, -2.5], OpenStreetMap: [0, 0] };
const SRC = { 'Microsoft ML Buildings': 'MS', 'Google Open Buildings': 'GG', OpenStreetMap: 'OSM' };
// E3b #8, chủ dự án duyệt 2026-11-04: cụm bệnh viện tư nhân đông Nhà Thương.
// Không có pano gần để đếm tầng; quyết định này thắng mọi luật OSM/ảnh/làm trơn/ki-ốt.
const FLOORS_OWNER = { 1019670903: 16, 1019670902: 7, 1019670905: 10 };
// Overture dùng UUID, không phải way id: nhận diện đúng nguồn OSM bằng hình học gốc,
// không đọc/sao chép thẻ name hay brand. So tâm diện tích ≤ 3 m và diện tích ±10%.
const OWNER_OSM = JSON.parse(fs.readFileSync(new URL('./osm_buildings.json', import.meta.url), 'utf8')).elements
  .filter(e => FLOORS_OWNER[e.id] && e.geometry)
  .map(e => { const pts = e.geometry.slice(0, -1).map(p => [(p.lon - LON0) * UX, -(p.lat - LAT0) * UZ]); return { id: e.id, c: centroid(pts), area: absArea(pts) }; });
// E3bF: nhận diện Trần Phú hotel block bằng OSM geometry; không dùng name/brand.
const TRAN_PHU_OSM = (() => {
  const e = JSON.parse(fs.readFileSync(new URL('./osm_buildings.json', import.meta.url), 'utf8')).elements.find(e => e.id === 737465374);
  if (!e?.geometry) throw new Error('E3bF: thiếu geometry OSM 737465374');
  const pts = e.geometry.slice(0, -1).map(p => [(p.lon - LON0) * UX, -(p.lat - LAT0) * UZ]);
  return { c: centroid(pts), area: absArea(pts) };
})();
const ST = {};   // thống kê
const stat = (k, v = 1) => { ST[k] = (ST[k] || 0) + v; };
const lap = (name) => {
  console.log(`  [${((Date.now() - T0) / 1000).toFixed(1)}s] ${name}`);
  if (process.env.E3B_TRACE) console.log('[E3b trace] '+JSON.stringify({step:name,hd:B.filter(b=>b.hdRestore).map(b=>({id:b.id,c:centroid(b.pts),area:absArea(b.pts),dead:b.dead||false})),heroes:[[499.3,-266.8],[582.4,-235.9]].map(c=>({c,containing:B.filter(b=>pointInPoly(b.pts,...c)).map(b=>({id:b.id,dead:b.dead||false}))}))}));
};

// ======================================================================================================
// 0. ĐẦU VÀO PHỤ: phố (lưới đoạn), vùng cấm (nước/công viên/địa danh/bãi giải toả), pano
// ======================================================================================================
const SEGS = [];
ROADS_DT.forEach((r, ri) => {
  for (let i = 0; i + 1 < r.pts.length; i++) {
    const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.5) continue;
    const ux = (bx - ax) / L, uz = (bz - az) / L;
    // Đợt 3 W3-A: lòng/mặt tiền RIÊNG từng phố (mapdata ROADS_DT[i].w/.sw — tools/street_fit.mjs), không còn theo cấp.
    // flR = mặt tiền dùng để CẮT nhà THẬT = min(theo phố, theo cấp): mặt tiền theo phố là 1 số cho cả way (phố rộng ở đoạn này
    // hẹp ở đoạn kia) → cắt nhà thật Overture theo nó từng xoá/cắt lùi nhà đứng đúng chỗ (review r2: drop_road 262 → 317,
    // pano_222 h180 Overture 7,1 m → game 28,4 m). Nhà SINH vẫn theo fl (mặt tiền phố).
    SEGS.push({ ri, k: i, ax, az, bx, bz, L, ux, uz, nx: -uz, nz: ux, c: r.c, hw: roadHW(r), fl: facadeLine(r), flR: Math.min(facadeLine(r), facadeLine(r.c)) });
  }
});
const segGrid = new Grid(32);
SEGS.forEach((s, i) => { const p = s.fl + 2; segGrid.insert(i, [Math.min(s.ax, s.bx) - p, Math.min(s.az, s.bz) - p, Math.max(s.ax, s.bx) + p, Math.max(s.az, s.bz) + p]); });
// toạ độ cục bộ của điểm theo đoạn: t (0..1 dọc đoạn), v (lệch ngang có dấu, dương = phía pháp tuyến trái n)
const segLocal = (s, x, z) => [((x - s.ax) * s.ux + (z - s.az) * s.uz) / s.L, (x - s.ax) * s.nx + (z - s.az) * s.nz];
// điểm có nằm trong hành lang (lòng + vỉa hè, tới facadeLine − tol) của đoạn nào không; skipRi: bỏ qua phố này
function inCorridor(x, z, tol = 0, skip = null, classes = null) {
  let hit = null;
  segGrid.query([x, z, x, z], (i) => {
    if (hit) return; const s = SEGS[i];
    if (skip && skip(s)) return; if (classes && !classes.includes(s.c)) return;
    if (segDist(x, z, s.ax, s.az, s.bx, s.bz) < s.fl - tol) hit = s;
  });
  return hit;
}

// Vùng cấm dựng nhà SINH + vùng loại nhà thật
const PARK_POLYS = PARKS.map((p) => ({ p, bb: bbox(p) }));
const LM_POLYS = Object.entries(LM_POLY).map(([k, p]) => ({ k, p, bb: bbox(p) }));
const inPolyList = (L, x, z, pad = 0) => L.some((o) => x >= o.bb[0] - pad && x <= o.bb[2] + pad && z >= o.bb[1] - pad && z <= o.bb[3] + pad &&
  (pointInPoly(o.p, x, z) || (pad > 0 && polyNear(o.p, x, z, pad))));
// ĐẤT CÔNG VIÊN THÔ (21/10/2026, chủ dự án: "nhiều nhà mọc trên dãy công viên thành phố"): PARKS (mapdata) là bản simplify 5 m
// và BỎ đa giác < 600 m² ⇒ mép vườn hoa + các mảnh cỏ nhỏ OSM (mũi tây nam Nguyễn Du 1296056651/1295994214/1295994215, mảnh
// 680099861/680099863 cạnh tượng Lê Chân) lọt khỏi mọi phủ quyết công viên ⇒ nhà SINH mọc sát/trên cỏ (rb23871 cạnh Triển lãm,
// rb17986/17987 đầu tây nam Kim Đồng). RAW_PARKS = đa giác GỐC tools/osm_parks.json (park/garden/grass, không simplify, không
// ngưỡng diện tích) trong R_SYN. inParkLand = PARKS ∪ RAW_PARKS (± pad) ∪ raster cỏ (LU.GRASS). KHÔNG gộp LU.PLAZA ở đây: raster
// quảng trường bờ bắc sông Cấm (z −1400…−1530) phủ 60+ nhà thật (thử 21/10) — PLAZA chỉ dùng ở phép đo vòng quanh lô (bước 7/8).
// Bỏ đa giác OSM SAI theo ảnh: 962486870 (cạnh cầu HVT) — pano_304_h270 / pano_311_h225 thấy chung cư 5-6 T thật, không có cỏ.
const RAW_PARK_SKIP = new Set([962486870]);
const RAW_PARKS = [];
for (const e of JSON.parse(fs.readFileSync(new URL('./osm_parks.json', import.meta.url), 'utf8')).elements || []) {
  const t = e.tags || {};
  if (!e.geometry || e.geometry.length < 4 || RAW_PARK_SKIP.has(e.id)) continue;
  if (!(t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass')) continue;
  const p = e.geometry.map((g) => [(g.lon - LON0) * UX, -(g.lat - LAT0) * UZ]);
  if (p.length > 3 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 0.01) p.pop();
  const bb = bbox(p);
  if (Math.hypot(Math.max(bb[0], 0, -bb[2]), Math.max(bb[1], 0, -bb[3])) > R_SYN + 50) continue;   // điểm bbox gần gốc nhất ngoài R_SYN
  RAW_PARKS.push({ id: e.id, p, bb, area: absArea(p), inParks: false });
}
// mảnh cỏ có trong PARKS (≥ 600 m² sau simplify) hay không — luật nhà thật bước 11b chỉ áp cho mảnh KHÔNG có trong PARKS
for (const r of RAW_PARKS) { const [cx, cz] = centroid(r.p); r.inParks = inPolyList(PARK_POLYS, cx, cz); }
const inRawPark = (x, z, pad = 0) => inPolyList(RAW_PARKS, x, z, pad);
const inParkLand = (x, z, pad = 0) => inPolyList(PARK_POLYS, x, z, pad) || inRawPark(x, z, pad) || luAt(x, z) === LU.GRASS;
// khoảng cách đa giác Q tới đa giác công viên thô gần nhất (∞ nếu > lim)
function rawParkDist(Q, lim) {
  const bb = bbox(Q); let d = Infinity;
  for (const r of RAW_PARKS) {
    if (r.bb[0] > bb[2] + lim || r.bb[2] < bb[0] - lim || r.bb[1] > bb[3] + lim || r.bb[3] < bb[1] - lim) continue;
    d = Math.min(d, polyDist(Q, r.p)); if (d === 0) break;
  }
  return d;
}
function polyNear(P, x, z, d) { for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (segDist(x, z, a[0], a[1], b[0], b[1]) < d) return true; } return false; }
// giao 2 đoạn (kể cả chạm) — cho polyDist
function segCross(a, b, c, d) {
  const cr = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
  return ((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0));
}
// khoảng cách 2 đa giác (0 nếu chồng/cắt nhau)
function polyDist(P, Q) {
  for (const [x, z] of P) if (pointInPoly(Q, x, z)) return 0;
  for (const [x, z] of Q) if (pointInPoly(P, x, z)) return 0;
  for (let i = 0; i < P.length; i++) for (let j = 0; j < Q.length; j++) if (segCross(P[i], P[(i + 1) % P.length], Q[j], Q[(j + 1) % Q.length])) return 0;
  let d = Infinity;
  for (const [x, z] of P) d = Math.min(d, polyEdgeDist(Q, x, z));
  for (const [x, z] of Q) d = Math.min(d, polyEdgeDist(P, x, z));
  return d;
}
// Đa giác đơn THEO NGHĨA CHẶT (renderer/tam giác hoá cần): isSimple (cạnh không kề không cắt nhau) + không "gai" (2 cạnh
// kề quay ngược nhau, góc < ~18°: isSimple không thấy vì chỉ xét cạnh không kề) + không đỉnh nào chạm (≤ 3 cm) cạnh
// không kề (vòng gập 8-10 cm sau làm tròn 0,1 m — review: 7 đa giác hỏng sau encode)
function strictSimple(P) {
  const n = P.length; if (n < 3 || !isSimple(P)) return false;
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
    if (lu < 1e-6 || lv < 1e-6) return false;
    if ((ux * vx + uz * vz) / (lu * lv) < -0.95) return false;
    for (let j = 0; j < n; j++) {
      if (j === i || (j + 1) % n === i) continue;
      const p = P[j], q = P[(j + 1) % n];
      if (segDist(b[0], b[1], p[0], p[1], q[0], q[1]) < 0.03) return false;
    }
  }
  return true;
}
// bỏ đỉnh "gai" (2 cạnh kề quay ngược nhau > 162°) lặp tới khi hết; trả đa giác mới
function despike(P) {
  let Q = P.slice(), changed = true;
  while (changed && Q.length > 3) {
    changed = false;
    for (let i = 0; i < Q.length && Q.length > 3; i++) {
      const a = Q[(i + Q.length - 1) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length];
      const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1], lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz);
      if (lu < 1e-6 || lv < 1e-6 || (ux * vx + uz * vz) / (lu * lv) < -0.95) { Q.splice(i, 1); i--; changed = true; }
    }
  }
  return Q;
}
// Siêu khối Hải quân/Cảng + nút giao cầu HVT: CHỈ cấm nhà SINH (nhà thật để WP2 claim quyết định)
// Đợt 3 W3-A: mép TÂY tới sát lòng Lý Tự Trọng (x 480): tim mới cách tường mỏ neo ~8 m → dải 2-3 m trước tường từng mọc lô SINH;
// mép ĐÔNG x 655-656: tường mỏ neo Trần Hưng Đạo nay đặt sau mặt tiền theo phố (world.js cbFitFence, x ≈ 650-654) → lô SINH
// (shophouse biển BÁNH ĐA CUA) từng mọc NGAY sau tường, trong khuôn viên Hải quân (pano_225 h270)
const CB1 = [[480, -468], [655, -468], [656, -800], [560, -800], [560, -682], [480, -672]];
const noSynZone = (x, z) => clearedZone(x, z, false) || pointInPoly(CB1, x, z) || (x > -300 && x < 120 && z > -1045 && z < -845);
// camera pano: lưới 8 m
const camGrid = new Grid(8); PANO_CAM.forEach(([x, z], i) => camGrid.insert(i, [x, z, x, z]));
function nearCam(x, z, r) { let h = false; camGrid.query([x - r, z - r, x + r, z + r], (i) => { if (!h && Math.hypot(PANO_CAM[i][0] - x, PANO_CAM[i][1] - z) < r) h = true; }); return h; }
// Đường sắt: world.js dựng nền đá ballast rộng 42 m (sân ga: đoạn có tâm ≤ 230 m quanh LM.station, ~10 ray song song)
// hoặc 3 m (tuyến) dọc RAIL → nhà sinh/nở không được đè lên (vệ tinh real_3: bãi ray trống). Chia đoạn 30 m như world.js.
const RAILS = [];
for (const r of RAIL) for (let i = 0; i + 1 < r.pts.length; i++) {
  const [x1, z1] = r.pts[i], [x2, z2] = r.pts[i + 1], L = Math.hypot(x2 - x1, z2 - z1); if (L < 1) continue;
  const nCh = Math.max(1, Math.ceil(L / 30));
  for (let c = 0; c < nCh; c++) {
    const ax = x1 + ((x2 - x1) * c) / nCh, az = z1 + ((z2 - z1) * c) / nCh, bx = x1 + ((x2 - x1) * (c + 1)) / nCh, bz = z1 + ((z2 - z1) * (c + 1)) / nCh;
    const yard = Math.hypot((ax + bx) / 2 - LM.station[0], (az + bz) / 2 - LM.station[1]) < 230;
    if (Math.hypot(ax, az) > R_MAX + 100 && Math.hypot(bx, bz) > R_MAX + 100) continue;
    RAILS.push([ax, az, bx, bz, yard ? 21.5 : 2.5]);
  }
}
const railGrid = new Grid(32); RAILS.forEach((r, i) => railGrid.insert(i, [Math.min(r[0], r[2]) - r[4], Math.min(r[1], r[3]) - r[4], Math.max(r[0], r[2]) + r[4], Math.max(r[1], r[3]) + r[4]]));
function nearRail(x, z) { let h = false; railGrid.query([x, z, x, z], (i) => { const r = RAILS[i]; if (!h && segDist(x, z, r[0], r[1], r[2], r[3]) < r[4]) h = true; }); return h; }
// Không được dựng nhà SINH tại điểm này
// Đợt 3 W3-A: nhà SINH cách camera pano ≥ 6 m (trước 3 m — AUDIT3 CAMNEAR: tường SYNTH 3,1 m ở pano_501, 3,9 m ở 460)
const SYN_CAM = 6;
// Đ3-W5-D NGÕ HẸP: camera đứng TRONG lòng một way hẹp (mặt tiền theo phố ≤ NARROW_FL — vd Tam Bạc bắc 5,5 + vỉa 1 m, ghi đè
// street_fit) thì nhà hai bên ngõ THẬT cách camera 2,5-4 m (ảnh 519/333/335 h0-h90: cửa nhà sát mép ngõ). SYN_CAM 6 m quanh
// camera xoá 12 m mặt ngõ + miệng ngõ 2 bên ⇒ cả ô giữa 2 ngõ h trống trơn (519 h0/h90 = bãi trống). Với camera đó nhà SINH
// chỉ cần ≥ NARROW_CAM (lô khe đặt ở facadeLine ≈ 3,75 m từ tim). Camera khác giữ 6 m (AUDIT3 CAMNEAR 501/460).
const NARROW_FL = 4.5, NARROW_CAM = 3.2;
const NARROW_CAMS = new Set();
PANO_CAM.forEach(([x, z], i) => {
  let best = null;
  segGrid.query([x - 8, z - 8, x + 8, z + 8], (k) => { const s = SEGS[k]; const d = segDist(x, z, s.ax, s.az, s.bx, s.bz); if (!best || d < best.d) best = { d, s }; });
  if (best && best.s.fl <= NARROW_FL && best.d <= best.s.hw && ['p', 's', 't', 'r'].includes(best.s.c)) NARROW_CAMS.add(i);
});
const camNeed = (i) => (NARROW_CAMS.has(i) ? NARROW_CAM : SYN_CAM);
function nearCamSyn(x, z) {
  let h = false;
  camGrid.query([x - SYN_CAM, z - SYN_CAM, x + SYN_CAM, z + SYN_CAM], (i) => { if (!h && Math.hypot(PANO_CAM[i][0] - x, PANO_CAM[i][1] - z) < camNeed(i)) h = true; });
  return h;
}
const synBlocked = (x, z) => waterSD(x, z) < 1.5 || inParkLand(x, z, 3) || inPolyList(LM_POLYS, x, z, 3) || noSynZone(x, z) || nearRail(x, z) ||
  nearCamSyn(x, z) || Math.hypot(x, z) > R_SYN;
// W3-B Ô ĐẤT (tools/parcels_ev.mjs): bằng chứng kiểu ô từ pano (khuôn viên/nhà ở/cửa hàng/đất trống/chợ theo NÓN nhìn của
// từng quan sát) + lớp sử dụng đất OSM (js/landuse_data.js) + tên phố (OSM thô) → bỏ phiếu theo phố. Dùng ở: bước 4 (không
// kéo mặt tiền nhà khuôn viên ra vỉa hè), bước 7 (veto lô khe + TƯỜNG RÀO/RÀO TÔN), bước 8 (sân khuôn viên + đất cấm), bước
// 11 (kiểu/công năng), bước 13 (RB_PARCELS cho js/parcels.js).
const PEV = makeEvidence(JSON.parse(fs.readFileSync(new URL('../audit/audit_enriched.json', import.meta.url), 'utf8')), PANO_SIDES);
const PWALLS = new WallSet();
// đầu vào gitignore (tools/osm_roads_dt.json, tools/osm_alleys.json — chép từ repo chính): THIẾU → DỪNG (trước: try/catch im
// lặng → máy tích hợp không có file sinh ra dữ liệu KHÁC: không Bayes theo phố/vùng, không veto miệng ngõ, mà không ai biết).
// Cố ý chạy thiếu: HP_ALLOW_MISSING_INPUTS=1 → cảnh báo to + RB_META.stats.missing_input_* = 1.
const missingInput = (f, what, e) => {
  const msg = `tools/${f} không đọc được (${e && e.code || e}) — ${what}. Chép từ repo chính (gitignore).`;
  if (process.env.HP_ALLOW_MISSING_INPUTS !== '1') { console.error(`\n!!! LỖI: ${msg}\n    (chạy thiếu có chủ ý: HP_ALLOW_MISSING_INPUTS=1)\n`); process.exit(2); }
  console.warn(`\n!!! CẢNH BÁO: ${msg} DỮ LIỆU SINH RA SẼ KHÁC BẢN COMMIT.\n`); stat('missing_input_' + f.replace(/\W/g, '_'));
};
let nameAt = () => null;
try { nameAt = makeNameIndex(JSON.parse(fs.readFileSync(new URL('./osm_roads_dt.json', import.meta.url), 'utf8')), (lon, lat) => [(lon - LON0) * UX, -(lat - LAT0) * UZ]); }
catch (e) { missingInput('osm_roads_dt.json', 'bỏ tỉ lệ cửa hàng theo phố + vùng biệt thự', e); }
// tỉ lệ mặt tiền bán hàng THEO TÊN PHỐ từ chính 551 pano (quan sát shop/chợ vs nhà ở/khuôn viên, tên phố = way OSM gần pano)
const STREET_SHOP = new Map();
for (const p of PEV.panos) {
  const nm = nameAt(p.x, p.z, 14); if (!nm) continue;
  let r = STREET_SHOP.get(nm); if (!r) STREET_SHOP.set(nm, (r = [0, 0]));
  for (const o of p.obs) { const k = o.cls.kind; if (k === 'shop' || k === 'market') r[0]++; else if (k === 'home' || k === 'compound') r[1]++; }
}


// ======================================================================================================
// 1. ĐỌC CSV Overture
// ======================================================================================================
function parseCSVLine(L) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < L.length; i++) {
    const ch = L[i];
    if (q) { if (ch === '"') { if (L[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur); return out;
}
const csvTxt = fs.readFileSync(new URL('./ov_buildings.csv', import.meta.url), 'utf8').split(/\r?\n/);
const HDR = parseCSVLine(csvTxt[0]);
const col = (n) => HDR.indexOf(n);
const C_ID = col('id'), C_NAME = col('name'), C_H = col('height'), C_NF = col('num_floors'), C_CLS = col('class'), C_SUB = col('subtype'), C_SRC = col('src'), C_WKT = col('wkt');
let B = [];   // mọi nhà: {id, src, cls, sub, name, nfl, hgt, pts, flags, ...}
for (let li = 1; li < csvTxt.length; li++) {
  if (!csvTxt[li]) continue;
  const F = parseCSVLine(csvTxt[li]);
  const wkt = F[C_WKT] || '';
  const rings = [];
  for (const m of wkt.matchAll(/\(\(([^()]*)\)/g)) {
    const r = m[1].split(',').map((s) => s.trim().split(/\s+/).map(Number)).map(([lo, la]) => [(lo - LON0) * UX, -(la - LAT0) * UZ]);
    r.pop(); if (r.length >= 3) rings.push(r);
  }
  if (!rings.length) continue;
  rings.sort((a, b) => absArea(b) - absArea(a));
  const srcName = F[C_SRC], sh = SHIFT[srcName] || [0, 0];
  const pts = rings[0].map(([x, z]) => [x + sh[0], z + sh[1]]);
  const [cx, cz] = centroid(pts);
  if (Math.hypot(cx, cz) > R_MAX) { stat('far'); continue; }
  const owner = srcName === 'OpenStreetMap' && OWNER_OSM.find(o => Math.hypot(cx-o.c[0], cz-o.c[1]) <= 3 && Math.abs(absArea(pts)/o.area-1) <= 0.1);
  const tranPhu = srcName === 'OpenStreetMap' && Math.hypot(cx-TRAN_PHU_OSM.c[0], cz-TRAN_PHU_OSM.c[1]) <= 3 && Math.abs(absArea(pts)/TRAN_PHU_OSM.area-1) <= 0.1;
  B.push({ id: F[C_ID], src: SRC[srcName] || 'MS', cls: F[C_CLS] || '', sub: F[C_SUB] || '', name: F[C_NAME] || '',
    nfl: +F[C_NF] || 0, hgt: +F[C_H] || 0, pts: outward(cleanPoly(pts)), ...(owner ? { osmWayId: owner.id } : {}), ...(tranPhu ? { osmWayId: 737465374, name: '' } : {}), ...(HD_BY_ID.has(F[C_ID]) ? { hdRestore: HD_BY_ID.get(F[C_ID]) } : {}) });
}
ST.read = B.length;
lap(`đọc ${B.length} footprint trong R${R_MAX}`);

// --- loại: quá nhỏ, nước, bãi giải toả, không đơn ---
function waterFrac(P) {
  const bb = bbox(P), A = absArea(P), step = Math.max(0.8, Math.sqrt(A / 40));
  let n = 0, w = 0;
  for (let x = bb[0] + step / 2; x < bb[2]; x += step) for (let z = bb[1] + step / 2; z < bb[3]; z += step) {
    if (!pointInPoly(P, x, z)) continue; n++; if (waterSD(x, z) < 0) w++;
  }
  return n ? w / n : 0;
}
// Sửa hồi quy AUDIT4 (pano_299 h90): DẢI BỜ giữa phố ven nước và mép nước. W3-F §6b3 (process_osm) ĐẨY mép sông ≥ hw +
// vỉa hè + 2,5 m khỏi phố chạy dọc bờ → dải đất mới = vỉa hè + kè + dải dạo (riverbank.js vẽ ca-rô + lan can LIỀN). Footprint
// ML/Google từng nằm nửa trong nước cũ (drop_water) nay có tâm trên dải đó và SỐNG SÓT → khối nhà xám 3 tầng chắn dải dạo
// (ảnh thật: dải dạo + sông mở). Luật: tâm nhà cách nước < 12 m, có đoạn phố p/s/t/r chạy dọc phía ĐẤT (hướng tâm → phố
// cùng chiều gradient waterSD, cos ≥ 0,7), có đỉnh chạm nước (waterSD < 0,5 — nhà đè lên kè) và khoảng mép lòng phố → mép nước qua tâm < BANK_GAP m (không đủ chỗ vỉa hè + nhà).
const BANK_GAP = 12;
const RIVER_POLYS = WATER.filter((w) => /^(Sông|Kênh)/.test(w.n || ''));
function bankStrip(P, touch = true) {   // touch=false: W6-A bước 9c3 (dải dạo ảnh thật xác nhận thông — không cần chạm nước)
  const [cx, cz] = centroid(P), sd = waterSD(cx, cz);
  if (sd >= 12) return false;
  if (touch && !P.some(([x, z]) => waterSD(x, z) < 0.5)) return false;   // chỉ nhà CHẠM/chìa ra nước (đè lên tường kè + dải dạo)
  const gx = waterSD(cx + 1, cz) - waterSD(cx - 1, cz), gz = waterSD(cx, cz + 1) - waterSD(cx, cz - 1), gl = Math.hypot(gx, gz);
  if (gl < 1e-6) return false;
  // chỉ SÔNG/KÊNH (mép bị §6b3 đẩy) — hồ có kè/ki-ốt riêng, không đụng
  const qx = cx - (gx / gl) * (sd + 1.5), qz = cz - (gz / gl) * (sd + 1.5);
  if (!RIVER_POLYS.some((w) => pointInPoly(w.pts, qx, qz))) return false;
  let hit = false;
  segGrid.query([cx - 30, cz - 30, cx + 30, cz + 30], (i) => {
    if (hit) return; const s = SEGS[i]; if (!'pstr'.includes(s.c)) return;
    const [t, v] = segLocal(s, cx, cz); if (t < 0 || t > 1) return;
    const sg = v >= 0 ? -1 : 1;   // hướng từ tâm nhà → tim phố
    if ((sg * s.nx * gx + sg * s.nz * gz) / gl < 0.7) return;
    if (Math.abs(v) - s.hw + sd < BANK_GAP) hit = true;
  });
  return hit;
}
// 2026-10-15 (sửa hồi quy 336 h180/h270): DẢI BỜ NGÕ HẸP ven sông (Tam Bạc bắc — riverbank.js mode 'strip': lan can ở mép vỉa
// ngõ, giữa lan can và kè là dải bờ tự phát: hàng cổ thụ + lán/bạt THẤP do riverbank.js tự dựng). Footprint ML (Google/MS) ở đó
// là mái bạt/tán cây/sạp — bankStrip không bắt vì không đỉnh nào chạm nước và dải rộng > 12 m. Trước W5-D lòng phố cấp s 10 m +
// vỉa 3,5 m cắt mất phần lớn (dot3: hộp 4 × 7 m cách camera 14 m); ngõ 5,5 m nay để nguyên 5 × 15 m cách 336 ~8 m = khối nhà
// trắng 1 tầng chắn h180/h270 (ảnh thật: lan can + cây + sông, sạp bạt thấp dưới mép). Luật: nguồn KHÔNG phải OSM, tâm cách nước
// < 12 m (sông/kênh), có đoạn ngõ HẸP (mặt tiền ≤ NARROW_FL) chạy dọc phía đất (cos ≥ 0,7) với mép lòng → mép nước qua tâm
// < NARROW_BANK_GAP, trong 40 m quanh camera NARROW_CAMS (lán thật xa ngõ > 20 m — 331 h270 — giữ).
const NARROW_BANK_GAP = 20;
function narrowBankStrip(b) {
  if (b.src === 'OSM') return false;
  const P = b.pts, [cx, cz] = centroid(P), sd = waterSD(cx, cz);
  if (sd >= 12 || sd < 0) return false;
  const gx = waterSD(cx + 1, cz) - waterSD(cx - 1, cz), gz = waterSD(cx, cz + 1) - waterSD(cx, cz - 1), gl = Math.hypot(gx, gz);
  if (gl < 1e-6) return false;
  const qx = cx - (gx / gl) * (sd + 1.5), qz = cz - (gz / gl) * (sd + 1.5);
  if (!RIVER_POLYS.some((w) => pointInPoly(w.pts, qx, qz))) return false;
  let near = false;
  camGrid.query([cx - 40, cz - 40, cx + 40, cz + 40], (i) => { if (!near && NARROW_CAMS.has(i) && Math.hypot(PANO_CAM[i][0] - cx, PANO_CAM[i][1] - cz) < 40) near = true; });
  if (!near) return false;
  let hit = false;
  segGrid.query([cx - 30, cz - 30, cx + 30, cz + 30], (i) => {
    if (hit) return; const s = SEGS[i]; if (!'pstr'.includes(s.c) || s.fl > NARROW_FL) return;
    const [t, v] = segLocal(s, cx, cz); if (t < 0 || t > 1) return;
    const sg = v >= 0 ? -1 : 1;
    if ((sg * s.nx * gx + sg * s.nz * gz) / gl < 0.7) return;
    if (Math.abs(v) - s.hw + sd < NARROW_BANK_GAP) hit = true;
  });
  return hit;
}
B = B.filter((b) => {
  if (b.pts.length < 3 || absArea(b.pts) < 8) { stat('drop_small'); return false; }
  if (!isSimple(b.pts)) { stat('drop_nonsimple'); return false; }
  const [cx, cz] = centroid(b.pts);
  if (waterSD(cx, cz) < 0 || waterFrac(b.pts) > 0.5) { stat('drop_water'); return false; }
  if (bankStrip(b.pts)) { stat('drop_bank'); if (process.env.BANK_DBG) console.log('drop_bank', b.src || '', cx.toFixed(1), cz.toFixed(1), absArea(b.pts).toFixed(0)); return false; }
  if (narrowBankStrip(b)) { stat('drop_bank_narrow'); if (process.env.BANK_DBG) console.log('drop_bank_narrow', b.src || '', cx.toFixed(1), cz.toFixed(1), absArea(b.pts).toFixed(0)); return false; }
  if (clearedZone(cx, cz, false) && !b.hdRestore) { stat('drop_cleared'); return false; }
  return true;
});
lap(`sau lọc nước/nhỏ: ${B.length}`);

// ======================================================================================================
// 2. KHỬ TRÙNG LẶP cùng nguồn + bỏ "vỏ" OSM chứa nhà khác
// ======================================================================================================
function rebuildGrid() { const g = new Grid(16); B.forEach((b, i) => { if (!b.dead) g.insert(i, (b.bb = bbox(b.pts))); }); return g; }
let grid = rebuildGrid();
for (const b of B) b.area = absArea(b.pts);
const RAW0 = B.map((b) => b.pts);   // footprint Overture gốc (đã dịch/lọc nước) — để đo "trước" (độ phủ, mặt phố)
console.log('  mặt phố có nhà (Overture gốc) %:', JSON.stringify(frontageStats('overture_raw')));
// vỏ OSM: > 60% diện tích bị nhà KHÁC (nhỏ hơn) phủ
for (let i = 0; i < B.length; i++) {
  const b = B[i]; if (b.src !== 'OSM' || b.area < 150) continue;
  let cov = 0;
  grid.query(b.bb, (j) => { if (j === i || B[j].area >= b.area) return; cov += overlapArea(b.pts, B[j].pts, 0.6); });
  if (cov > 0.6 * b.area) { b.dead = 'container'; stat('drop_container'); }
}
// cùng nguồn: >50% (theo nhà nhỏ) → bỏ nhỏ; 10-50% → cắt nhà nhỏ theo cạnh nhà lớn (nửa mặt phẳng), không được thì bỏ
for (let i = 0; i < B.length; i++) {
  const b = B[i]; if (b.dead) continue;
  grid.query(b.bb, (j) => {
    if (j <= i || b.dead) return; const o = B[j]; if (o.dead) return;   // mọi nguồn (Overture còn sót ~50 cặp ML↔OSM chồng)
    const [big, small] = b.area >= o.area ? [b, o] : [o, b];
    const ov = overlapArea(big.pts, small.pts, 0.3); if (ov < 0.5) return;
    const fr = ov / small.area;
    if (fr > 0.5) { small.dead = 'dup'; stat('drop_dup'); return; }
    // (chồng mép nhỏ < 10% cũng cắt luôn cho sạch) thử từng cạnh của nhà lớn: giữ phần nhà nhỏ PHÍA NGOÀI cạnh đó, chọn kết quả giữ nhiều diện tích nhất mà hết chồng
    let best = null;
    const P = big.pts;
    for (let k = 0; k < P.length; k++) {
      const a = P[k], c = P[(k + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1) continue;
      const nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;   // pháp tuyến ngoài của nhà lớn
      const parts = clipHalf(small.pts, nx, nz, nx * a[0] + nz * a[1]);
      for (const q of parts) {
        const Q = outward(cleanPoly(q)); if (Q.length < 3) continue;
        const A = absArea(Q); if (A < 8 || (best && A <= best.A)) continue;
        if (overlapArea(big.pts, Q, 0.3) > 0.06 * A) continue;
        best = { Q, A };
      }
    }
    if (best && best.A > 0.35 * small.area) { small.pts = best.Q; small.area = best.A; small.cut = 1; stat('dedup_cut'); }
    else { small.dead = 'dup'; stat('drop_dup2'); }
  });
}
B = B.filter((b) => !b.dead);
grid = rebuildGrid();
lap(`sau khử trùng lặp: ${B.length}`);

// ======================================================================================================
// 3. CẮT phần lấn hành lang phố (tới facadeLine). Ngõ h / phố đi bộ w: chỉ cắt nếu mất ≤ 35% (hình học ROADS_DT
//    của ngõ lệch tới 5 m sau simplify — không xén nhà thật vì một ngõ vẽ sai)
// ======================================================================================================
const realFacade = (b, s) => b.hdRestore?.curb && ROADS_DT[s.ri].name === 'Phố Hoàng Diệu' ? s.hw + 0.15 : s.flR;
function corridorClip(b, opts = {}) {
  const minKeep = opts.minKeep ?? 0.35;
  let P = b.pts; const A0 = absArea(P); const bb = bbox(P);
  const cand = [];
  segGrid.query([bb[0] - 11, bb[1] - 11, bb[2] + 11, bb[3] + 11], (i) => cand.push(i));
  cand.sort((i, j) => i - j);
  let changed = false;
  for (const i of cand) {
    const s = SEGS[i];
    if (opts.skipRi !== undefined && s.ri === opts.skipRi) continue;
    // đỉnh nào lấn (trong dải t∈[0,1] của đoạn, |v| < fl)?
    let intr = false, sv = 0;
    for (const [x, z] of P) { const [t, v] = segLocal(s, x, z); if (t >= 0 && t <= 1 && Math.abs(v) < realFacade(b, s) - 0.05) intr = true; }   // chỉ nhà thật đi qua đây
    // đoạn đâm xuyên nhà mà không đỉnh nào lấn: kiểm tâm đoạn ∩ đa giác
    if (!intr) {
      for (const t of [0.25, 0.5, 0.75]) { const x = s.ax + (s.bx - s.ax) * t, z = s.az + (s.bz - s.az) * t; if (pointInPoly(P, x, z)) intr = true; }
      if (!intr) continue;
    }
    const [cx, cz] = centroid(P); sv = segLocal(s, cx, cz)[1];
    const sg = sv >= 0 ? 1 : -1;
    const c0 = sg * (s.ax * s.nx + s.az * s.nz) + realFacade(b, s);
    const parts = clipHalf(P, sg * s.nx, sg * s.nz, c0).map((q) => outward(cleanPoly(q))).filter((q) => q.length >= 3);
    parts.sort((p, q) => absArea(q) - absArea(p));
    const keep = parts.length ? absArea(parts[0]) : 0;
    if (s.c === 'h' || s.c === 'w') { if (keep < 0.65 * absArea(P)) { stat('clip_skip_' + s.c); continue; } }
    if (!parts.length || keep < 1) return null;
    P = parts[0]; changed = true;
  }
  if (!changed) return b.pts;
  const A = absArea(P);
  if (A < 12 || A < minKeep * A0) return null;
  return P;
}
for (const b of B) {
  const P = corridorClip(b);
  if (P === null) { b.dead = 'road'; stat('drop_road'); continue; }
  if (P !== b.pts) { b.pts = P; b.area = absArea(P); b.clipped = 1; stat('clip_road'); }
}
B = B.filter((b) => !b.dead);
grid = rebuildGrid();
lap(`sau cắt hành lang phố: ${B.length}`);

// ======================================================================================================
// Phân loại công trình (trước khi kéo/chia): dân dụng nhà ống vs công trình lớn/công cộng
// ======================================================================================================
const CIVIC_CLS = new Set(['school', 'university', 'hospital', 'kindergarten', 'public', 'office', 'library', 'train_station', 'temple',
  'stadium', 'college', 'government', 'civic', 'church', 'religious', 'hotel', 'commercial', 'retail', 'industrial', 'warehouse', 'apartments']);
const CIVIC_SUB = new Set(['civic', 'education', 'medical', 'religious', 'entertainment', 'transportation', 'industrial', 'commercial']);
// Cảng/kho (phía bắc Hoàng Diệu tới sông Cấm; ven Bạch Đằng phía sông): khối lớn ở đây là KHO THẬT, không phải dãy nhà dính
const portZone = (x, z) => (z < -840 && x > 100 && x < 1300) || (z < -480 && x < -380 && waterSD(x, z) < 140);
const portGapZone = (x, z) => z < -840 && x > 100 && x < 1300 && (x - HD_A[0]) * HD_N[0] + (z - HD_A[1]) * HD_N[1] > 0;
function classify(b) {
  const mr = minRect(b.pts); b.mr = mr;
  b.civic = CIVIC_CLS.has(b.cls) || CIVIC_SUB.has(b.sub) || /trường|bệnh viện|uỷ ban|ubnd|chùa|đền|đình|nhà thờ|công ty|cung văn hoá|cung văn hóa|chợ|ga /i.test(b.name);
  // "khối dính": footprint ML/GG không phân loại > 400 m² ngoài vùng cảng = cả dãy nhà ống bị máy gộp làm một (ảnh vệ
  // tinh cho thấy từng mái riêng) → được kéo mặt tiền + chia lô + chia lưới phần sau như nhà thường
  const [cx, cz] = centroid(b.pts);
  b.mass = b.src !== 'OSM' && b.src !== 'SYN' && !b.cls && !b.name && b.area > 400 && b.area < 12000 && !portZone(cx, cz);
  // ...trừ khối GỌN (gần chữ nhật, cạnh dài/ngắn < 1,7: dáng cao ốc/khách sạn/chợ) hoặc pano thấy nhà ≥ 6 tầng ở đó
  if (b.mass && mr && b.area > 0.88 * mr.w * mr.d && mr.w / Math.max(1, mr.d) < 1.7 && b.pts.length <= 6) b.mass = false;
  if (b.tallObs || b.lowBlock) b.mass = false;
  b.big = !b.mass && (b.area > 1000 || (mr && mr.d > 30));
}
// Quan sát pano nhà CAO (≥ 6 tầng, tia tới 80 m) chạm footprint lớn (> 300 m²) → giữ nguyên khối (không chia lô) + số tầng đó
{
  const g0 = new Grid(16); B.forEach((b, i) => g0.insert(i, (b.bb = bbox(b.pts))));
  const A0 = JSON.parse(fs.readFileSync(new URL('../audit/audit_enriched.json', import.meta.url), 'utf8'));
  let n = 0, nNo = 0, nLowBlock = 0;
  const AP = A0.filter((p) => typeof p.X === 'number');
  // MÂU THUẪN (lượt 5, review: tháp kính 13 T "ma" b5277 góc Nguyễn Đức Cảnh × Mê Linh — tia pano_427 h90 đi 73 m chạm footprint
  // mà pano_428 đứng cách 26 m tả nhà 2-4 T ở đúng hướng đó): pano KHÁC gần footprint hơn (≤ 30 m, gần hơn điểm chạm) có quan
  // sát ≤ 5 T với nón (±25°, nới theo bề rộng) phủ tâm footprint và KHÔNG có quan sát ≥ 6 T trong ±40° → bỏ khớp cao tầng
  const contradicted = (bi, p0, dHit) => {
    const [cx, cz] = centroid(B[bi].pts);
    for (const q of AP) {
      if (q === p0) continue;
      const d = Math.hypot(cx - q.X, cz - q.Z); if (d > 30 || d < 3 || d >= dHit) continue;
      const brg = Math.atan2(cx - q.X, -(cz - q.Z));
      let low = null, lowDa = 9, tall = false;
      for (const o of q.buildings || []) {
        const fl = +o.floors || 0; if (!fl) continue;
        let da = Math.abs(brg - ((+o.heading || 0) * Math.PI) / 180) % (2 * Math.PI); if (da > Math.PI) da = 2 * Math.PI - da;
        if (fl >= 6 && da <= 0.7) tall = true;
        if (fl <= 5 && da <= Math.max(0.44, Math.atan2(Math.max(4, (+o.width_m || 0) / 2), d)) && da < lowDa) { low = o; lowDa = da; }
      }
      if (low && !tall) return { id: q.id, o: low };
    }
    return null;
  };
  // W7-A (A3a, 22/10/2026): KHO/XƯỞNG (tên OSM 'kho/xưởng', lớp industrial/warehouse) là mái thấp — tia quan sát cao ốc đi QUA nó
  // (không dừng, không nhận tallObs). Trước: pano_283 h090 "cao ốc văn phòng/chung cư 10 T" chạm footprint OSM 242303134 "Kho hàng
  // cảng Hải Phòng" (170×40 m) ở 58 m ⇒ KHỐI MA 10 tầng sát chân cầu Hoàng Văn Thụ (pano_282/312 h090 — ảnh: mái tôn nhà kho cảng)
  const lowShed = (b) => KHO_RX.test(b.name) || /industrial|warehouse/.test(b.cls);
  for (const p of AP) for (const o of p.buildings || []) {
    const fl = +o.floors || 0; if (fl < 6 || fl > 45) continue;
    const h = ((+o.heading || 0) * Math.PI) / 180, dx = Math.sin(h), dz = -Math.cos(h);
    let hit = -1, dHit = 0;
    for (let d = 3; d <= 80 && hit < 0; d += 0.7) {
      const x = p.X + dx * d, z = p.Z + dz * d;
      g0.query([x, z, x, z], (j) => { if (hit < 0 && pointInPoly(B[j].pts, x, z)) { if (lowShed(B[j])) { stat('tall_obs_shed_pass'); return; } hit = j; dHit = d; } });
      if (hit >= 0 && absArea(B[hit].pts) < 300) hit = -2;   // chạm nhà nhỏ trước → che mất cao ốc, thôi
    }
    if (hit < 0) continue;
    const cq = contradicted(hit, p, Math.hypot(...((c) => [c[0] - p.X, c[1] - p.Z])(centroid(B[hit].pts))));
    if (cq) {
      nNo++;
      // quan sát thấp phủ footprint KHÔNG phải dãy nhà ống (shop/nhà ở/"nhà ống"/"dãy") — vd 269 h90 "khối nhà kiểu vòm cuốn 4 T" —
      // → giữ NGUYÊN khối (không chia lô như "khối dính"); dãy shophouse (428 h135 "shophouse đồ thờ") → luật khối dính chia lô
      const ck = classifyObs(cq.o).kind;
      if (ck !== 'shop' && ck !== 'home' && !/nhà ống|shophouse|dãy nhà|liền kề|nhà phố/.test(String(cq.o.style || '').toLowerCase())) { B[hit].lowBlock = true; nLowBlock++; }
      if (process.env.HP_DEBUG_TALL) console.log('tallObs contradicted', p.id, Math.round(o.heading), fl + 'F', 'd', dHit.toFixed(0), 'by', cq.id, cq.o.heading, cq.o.floors + 'F', ck || '-', 'c', centroid(B[hit].pts).map(Math.round));
      continue;
    }
    B[hit].tallObs = Math.max(B[hit].tallObs || 0, fl); n++;
  }
  ST.tall_obs_matched = n; ST.tall_obs_contradicted = nNo; ST.tall_obs_contradicted_block = nLowBlock;
}
for (const b of B) classify(b);
// W3-B: kiểu ô của từng nhà thật theo nón quan sát pano (tâm nhà) — chỉ áp ở bước 4/11 cho nhà có mặt phố
{ let n = 0; for (const b of B) { const k = PEV.kindAtPoly(b.pts, centroid(b.pts)); if (k.kind) { b.pk = k; n++; } } ST.pk_real = n; }

// ======================================================================================================
// 4. MẶT PHỐ: tìm cạnh nhìn ra phố + KÉO mặt tiền ra facadeLine
// ======================================================================================================
// cạnh (a→b) có pháp tuyến ngoài n nhìn ra đoạn s? trả {s, sg, d (khoảng cách mặt tiền hiện tại tới facadeLine, >0 = lùi)}
function frontOf(P, k, self, maxBack = 7.2, dbg = null) {
  const a = P[k], c = P[(k + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1.2) return null;
  const ex = (c[0] - a[0]) / L, ez = (c[1] - a[1]) / L, nx = -ez, nz = ex;
  const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
  let best = null;
  segGrid.query([mx - 22, mz - 22, mx + 22, mz + 22], (i) => {
    const s = SEGS[i];
    if (s.c === 'h') return;   // ngõ: không coi là mặt phố để kéo (vỉa = 0, hình học lệch)
    const [t, v] = segLocal(s, mx, mz);
    const sg = v >= 0 ? 1 : -1;
    const d = sg * v - s.fl;
    if (dbg && d < 12 && t > -0.2 && t < 1.2) dbg('  edge', k, 'L', L.toFixed(1), 'seg', s.ri, s.c, 'cos', Math.abs(ex * s.ux + ez * s.uz).toFixed(3), 't', t.toFixed(2), 'nrm', (nx * sg * s.nx + nz * sg * s.nz).toFixed(2), 'd', d.toFixed(2));
    if (Math.abs(ex * s.ux + ez * s.uz) < 0.906) return;   // song song ±25°
    if (t < -0.02 || t > 1.02) return;
    if (nx * sg * s.nx + nz * sg * s.nz > -0.9) return;   // pháp tuyến cạnh phải quay VỀ phía phố
    if (d < -0.6 || d > maxBack) return;
    if (!best || d < best.d) best = { s, sg, d };
  });
  if (!best) return null;
  // không bị nhà khác che giữa cạnh và phố (≥ 2/3 tia tự do)
  let free = 0;
  for (const t of [0.2, 0.5, 0.8]) {
    const px = a[0] + (c[0] - a[0]) * t, pz = a[1] + (c[1] - a[1]) * t;
    let blocked = false;
    for (let d = 0.6; d < best.d + 0.6 && !blocked; d += 0.8) {
      const qx = px + nx * d, qz = pz + nz * d;
      grid.query([qx, qz, qx, qz], (j) => { if (!blocked && j !== self && !B[j].dead && pointInPoly(B[j].pts, qx, qz)) blocked = true; });
    }
    if (!blocked) free++;
  }
  if (free < 2) { if (dbg) dbg('  edge', k, 'ray-blocked'); return null; }
  return best;
}
// vùng quét (đa giác) có chồng nhà khác / vào vùng cấm không? (lấy mẫu lưới 0,4 m, lõm vào 0,12 m)
function sweepFree(Q, self, opts = {}) {
  const bb = bbox(Q);
  const nb = [];
  grid.query([bb[0] - 0.5, bb[1] - 0.5, bb[2] + 0.5, bb[3] + 0.5], (j) => { if (j !== self && !B[j].dead && !(opts.ignore && opts.ignore.has(j))) nb.push(j); });
  const step = 0.4;
  for (let x = bb[0] + 0.12; x < bb[2]; x += step) for (let z = bb[1] + 0.12; z < bb[3]; z += step) {
    if (!pointInPoly(Q, x, z)) continue;
    // lõm 0,12 m khỏi biên Q
    let edge = false;
    for (let i = 0; i < Q.length && !edge; i++) { const a = Q[i], c = Q[(i + 1) % Q.length]; if (segDist(x, z, a[0], a[1], c[0], c[1]) < 0.12) edge = true; }
    if (edge) continue;
    for (const j of nb) if (pointInPoly(B[j].pts, x, z)) return false;
    if (opts.corr && inCorridor(x, z, 0.05)) return false;
    // vùng cấm: địa danh + 3 m (CẢ đa giác, không chỉ tâm), camera pano 3 m (hợp đồng SPEC §WP1.4)
    if (opts.zones && (waterSD(x, z) < 0.5 || inPolyList(PARK_POLYS, x, z) || inPolyList(LM_POLYS, x, z, 3) || nearCam(x, z, 3) || nearRail(x, z))) return false;
  }
  return true;
}
// kéo đỉnh i của P theo vector (dx,dz)·f, trả đa giác mới
function movePts(P, idx, vec, f) {
  return P.map((p, i) => (idx.has(i) ? [p[0] + vec.get(i)[0] * f, p[1] + vec.get(i)[1] * f] : p));
}

// Đợt 3 W3-A: kéo mặt tiền tối đa 1,5 m RA phố (trước 7,2 m — facadeLine theo cấp hẹp hơn phố thật nên nhà thật bị kéo
// 3-7 m vào lòng phố thật: AUDIT3 CAMNEAR pano_441 3,4 vs 9,5 m Overture). Nay facadeLine theo từng phố ≈ tường Overture
// → chỉ còn bù co ML ~1 m.
const SNAP_MAX = 1.5;
let nSnap = 0, nSnapPart = 0, snapDist = 0;
const DBGPV = process.env.DEBUG_PV ? process.env.DEBUG_PV.split(',').map(Number) : null;
const DBG = process.env.DEBUG_PT ? process.env.DEBUG_PT.split(',').map(Number) : null;
const dbgNear = (b) => DBG && b.bb && b.bb[0] < DBG[0] + 12 && b.bb[2] > DBG[0] - 12 && b.bb[1] < DBG[1] + 12 && b.bb[3] > DBG[1] - 12;
function snapFront(bi) {
  const b = B[bi];
  const dbg = dbgNear(b) ? (...a) => console.log('   [dbg snap]', b.id.slice(0, 12), b.src, Math.round(b.area), ...a) : null;
  if (b.hdRestore || b.civic || b.big) { if (dbg) dbg('civic/big', b.civic, b.big); return; }
  // W3-B: nhà trong KHUÔN VIÊN (biệt thự/công sở có tường rào — pano) giữ khoảng lùi thật; tường rào dựng ở bước 7
  if (b.pk && b.pk.kind === 'compound') { stat('snap_skip_compound'); if (dbg) dbg('compound'); return; }
  const P = b.pts; const n = P.length;
  const fronts = [];
  for (let k = 0; k < n; k++) { const f = frontOf(P, k, bi, SNAP_MAX, dbg); if (f) fronts.push({ k, ...f }); }
  if (!fronts.length) { if (dbg) dbg('no front'); return; }
  b.hadFront = 1;
  // vector dời mỗi đỉnh: tới facadeLine của đoạn (đỉnh thuộc 2 cạnh mặt phố khác phố → giao 2 đường)
  const vec = new Map(), vsrc = new Map();
  for (const f of fronts) {
    if (f.d <= 0.08) continue;
    for (const vi of [f.k, (f.k + 1) % n]) {
      const [x, z] = P[vi]; const [, v] = segLocal(f.s, x, z); const dd = f.sg * v - f.s.fl;
      if (dd <= 0) continue;
      const mv = [-f.sg * f.s.nx * dd, -f.sg * f.s.nz * dd];
      if (vec.has(vi)) {
        // góc phố (2 mặt tiền nhìn ra 2 đoạn KHÁC NHAU lệch > 45°): cộng 2 dịch ≈ giao 2 đường. Cùng đoạn / 2 đoạn gần
        // song song (2 cạnh mặt tiền liền nhau của 1 nhà nhìn ra 1 phố): GIỮ dịch lớn hơn — cộng sẽ dời đỉnh 2 lần, quá
        // facadeLine vào lòng phố (review: mảnh khối ML ở (−687,826) lấn 4,5 m vào phố s)
        const o = vec.get(vi), os = vsrc.get(vi);
        if (os !== f.s && Math.abs(os.ux * f.s.ux + os.uz * f.s.uz) < 0.7) vec.set(vi, [o[0] + mv[0], o[1] + mv[1]]);
        else if (Math.hypot(mv[0], mv[1]) > Math.hypot(o[0], o[1])) { vec.set(vi, mv); vsrc.set(vi, f.s); }
      } else { vec.set(vi, mv); vsrc.set(vi, f.s); }
    }
  }
  if (!vec.size) return;
  const idx = new Set(vec.keys());
  // Đợt 3 W3-A: camera pano trong 15 m — mặt tiền KHÔNG được tiến gần camera hơn footprint Overture gốc (camera truth)
  const bbP = bbox(P), cams = [];
  camGrid.query([bbP[0] - 15, bbP[1] - 15, bbP[2] + 15, bbP[3] + 15], (i) => { const [x, z] = PANO_CAM[i]; cams.push([x, z, pointInPoly(P, x, z) ? 0 : polyEdgeDist(P, x, z)]); });
  // thử f = 1, nếu vướng thì chia đôi dần
  let lo = 0, hi = 1, ok = null;
  const test = (fr) => {
    const Q = movePts(P, idx, vec, fr);
    if (!isSimple(Q) || signedArea(Q) >= 0) return null;
    for (const [x, z, d0] of cams) if (pointInPoly(Q, x, z) || polyEdgeDist(Q, x, z) < d0 - 0.05) return null;
    // vùng quét = Q trừ P ≈ kiểm từng tứ giác (cạnh cũ → cạnh mới) của các cạnh mặt phố
    for (const f of fronts) {
      const i0 = f.k, i1 = (f.k + 1) % n;
      if (!idx.has(i0) && !idx.has(i1)) continue;
      const quad = [P[i0], P[i1], Q[i1], Q[i0]];
      if (absArea(quad) < 0.05) continue;
      // hành lang của CHÍNH phố được kéo tới cũng kiểm (mẫu lõm 0,12 m nên mặt tiền đúng facadeLine vẫn qua; vượt quá thì
      // bị chặn — trước đây bỏ qua phố này nên đỉnh dời quá đà lọt vào lòng phố)
      if (!sweepFree(outward(quad), bi, { corr: true, zones: true })) return null;
    }
    return Q;
  };
  ok = test(1);
  if (!ok) {
    for (let it = 0; it < 5; it++) { const m = (lo + hi) / 2; const Q = test(m); if (Q) { lo = m; ok = Q; } else hi = m; }
    if (ok && lo < 0.25) ok = null;
    if (ok) nSnapPart++;
  }
  if (!ok) { if (dbg) dbg('sweep blocked', JSON.stringify(fronts.map((f) => [f.k, f.s.c, +f.d.toFixed(2)]))); return; }
  if (dbg) dbg('SNAP ok', JSON.stringify(fronts.map((f) => [f.k, f.s.c, +f.d.toFixed(2)])), 'frac', lo || 1);
  let md = 0; for (const v of vec.values()) md = Math.max(md, Math.hypot(v[0], v[1]));
  snapDist += md * (ok === null ? 0 : 1);
  b.pts = outward(cleanPoly(ok)); b.area = absArea(b.pts); b.snapped = 1; nSnap++;
  grid.update(bi, (b.bb = bbox(b.pts)));
}
// thứ tự: gần phố trước (ổn định theo id)
const order = B.map((b, i) => i).sort((i, j) => (B[i].id < B[j].id ? -1 : 1));
for (const i of order) snapFront(i);
ST.snap = nSnap; ST.snap_partial = nSnapPart; ST.snap_mean_m = +(snapDist / Math.max(1, nSnap)).toFixed(2);
lap(`kéo mặt tiền: ${nSnap} nhà (một phần ${nSnapPart})`);

// ======================================================================================================
// 5. CHIA LÔ khối mặt phố dài + cắt khối quá sâu
// ======================================================================================================
// cạnh mặt phố tốt nhất (dài nhất) của nhà (sau kéo, d ≈ 0)
function mainFront(bi, maxBack = 1.0) {
  const P = B[bi].pts; let best = null;
  for (let k = 0; k < P.length; k++) {
    const f = frontOf(P, k, bi, maxBack); if (!f) continue;
    const a = P[k], c = P[(k + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (!best || L > best.L) best = { k, L, ...f };
  }
  return best;
}
// Chia lưới 1 khối: dải dọc u rộng 4,5-7,5 m, mỗi dải cắt sâu (trục v) 10-16 m (vị trí cắt lệch theo từng dải)
function subdivide(P, ux, uz, seedStr) {
  const vx = -uz, vz = ux, R = rng(hash32(seedStr));
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [x, z] of P) { const u = x * ux + z * uz, v = x * vx + z * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const cuts = (a, b, lo, hi) => { const c = [a]; let t = a; while (b - t > hi + 1) { t += lo + R() * (hi - lo); c.push(t); } c.push(b); return c; };
  const uc = cuts(u0, u1, 4.5, 7.5), out = [];
  for (let i = 0; i + 1 < uc.length; i++) {
    for (const q of clipStrip(P, ux, uz, uc[i], uc[i + 1])) {
      const vc = cuts(v0, v1, 10, 16);
      for (let k = 0; k + 1 < vc.length; k++) for (const r of clipStrip(q, vx, vz, vc[k], vc[k + 1])) {
        const Q = outward(cleanPoly(r)); if (Q.length >= 3 && absArea(Q) >= 8) out.push(Q);
      }
    }
  }
  return out;
}
const LOT_MIN = 3.8, LOT_MAX = 6.0;
const newB = [];
let nLotSrc = 0, nLots = 0, nRear = 0;
for (let bi = 0; bi < B.length; bi++) {
  const b = B[bi]; if (b.hdRestore || b.dead || b.civic || b.big || b.tallObs) continue;
  if (b.pk && b.pk.kind === 'compound') continue;   // W3-B: nhà khuôn viên (biệt thự/công sở) không chia lô nhà ống
  if (!b.mass && b.area > 400 && b.src !== 'OSM') continue;   // khối gọn lớn (không phải dãy dính): giữ nguyên
  if (b.src === 'OSM' && b.cls && b.cls !== 'house' && b.cls !== 'terrace' && b.cls !== 'residential') continue;
  const f = mainFront(bi); if (!f) continue;
  const P = b.pts;
  const s = f.s; const sg = f.sg;
  // trục: u dọc phố, n = từ phố VÀO trong ô phố; độ sâu điểm p = n·p − fl0 (0 tại facadeLine)
  const ux = s.ux, uz = s.uz, nx = sg * s.nx, nz = sg * s.nz;
  let u0 = Infinity, u1 = -Infinity, dmax = 0;
  const fl0 = sg * (s.ax * s.nx + s.az * s.nz) + s.fl;   // n·p tại facadeLine
  for (const [x, z] of P) { const u = x * ux + z * uz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); dmax = Math.max(dmax, x * nx + z * nz - fl0); }
  const W = u1 - u0;
  const R = rng(hash32(b.id + 'lot'));
  const pieces = [];
  // khối quá sâu (> 22 m): cắt khối trước sâu D, phần sau thành nhà riêng
  let front = [P], rear = [];
  if (dmax > 22 && W < 220) {
    const D = 14 + R() * 6;
    front = clipHalf(P, -nx, -nz, -(fl0 + D)).map((q) => outward(cleanPoly(q))).filter((q) => q.length >= 3 && absArea(q) > 6);
    rear = clipHalf(P, nx, nz, fl0 + D).map((q) => outward(cleanPoly(q))).filter((q) => q.length >= 3 && absArea(q) > 6);
  }
  if (W > 9 && W < 220) {
    // bề rộng lô: 3,8-6 m, đỉnh ~4,5-5 m
    const cuts = [u0]; let u = u0;
    while (u1 - u > LOT_MAX + 0.5) {
      let w = 3.9 + R() * 1.4 + (R() < 0.25 ? R() * 0.8 : 0);
      if (u1 - (u + w) < LOT_MIN) w = (u1 - u) / 2;
      u += w; cuts.push(u);
    }
    cuts.push(u1);
    for (const F of front) for (let k = 0; k + 1 < cuts.length; k++) {
      const a = k === 0 ? -Infinity : cuts[k], c = k === cuts.length - 2 ? Infinity : cuts[k + 1];
      for (const q of clipStrip(F, ux, uz, a === -Infinity ? -1e9 : a, c === Infinity ? 1e9 : c)) {
        const Q = outward(cleanPoly(q)); if (Q.length < 3 || absArea(Q) < 6) continue;
        pieces.push({ pts: Q, lot: 1 });
      }
    }
  } else if (rear.length) for (const F of front) pieces.push({ pts: F, lot: 0 });
  if (!pieces.length) continue;
  for (const R2 of rear) {
    // phần sau của khối dính → lưới nhà (mái riêng từng nhà như ảnh vệ tinh); phần sau nhà thường → 1 khối
    if (b.mass && absArea(R2) > 150) { for (const q of subdivide(R2, ux, uz, b.id + 'rear')) { pieces.push({ pts: q, lot: 0, rear: 1, cell: 1 }); nRear++; } }
    else { pieces.push({ pts: R2, lot: 0, rear: 1 }); nRear++; }
  }
  nLotSrc++; b.dead = 'split';
  // W3-B: id lô = id nhà mẹ + chỉ số TRONG nhà mẹ (trước: + newB.length toàn cục → thêm/bớt 1 lô ở bất kỳ đâu (veto khuôn viên)
  // đổi id — tức seed mặt tiền/màu/tầng — của MỌI lô phía sau trong cả thành phố; A/B và gộp nhánh nhiễu toàn cục)
  for (let pk = 0; pk < pieces.length; pk++) {
    const p = pieces[pk];
    newB.push({ id: b.id + '#' + pk, src: b.src, cls: b.cls, sub: b.sub, name: '', nfl: b.nfl, hgt: b.hgt, pts: p.pts, area: absArea(p.pts),
      lot: p.lot, rear: p.rear, cell: p.cell, parent: b.id, snapped: b.snapped, clipped: b.clipped, civic: false, big: false });
    if (p.lot) nLots++;
  }
}
// khối dính KHÔNG có mặt phố (nằm trong lõi ô) → chia lưới theo trục dài
let nCells = 0;
for (const b of B) {
  if (b.dead || !b.mass) continue;
  const mr = b.mr; if (!mr) continue;
  const parts = subdivide(b.pts, mr.ux, mr.uz, b.id + 'cell');   // cắt dọc trục dài mỗi 4,5-7,5 m (bề ngang nhà), sâu 10-16 m
  if (parts.length < 2) continue;
  b.dead = 'cells';
  for (let k = 0; k < parts.length; k++) {
    const q = parts[k];
    newB.push({ id: b.id + '#c' + k, src: b.src, cls: '', sub: '', name: '', nfl: 0, hgt: 0, pts: q, area: absArea(q), cell: 1, parent: b.id,
      snapped: b.snapped, clipped: b.clipped, civic: false, big: false });
    nCells++;
  }
}
ST.mass_cells = nCells;
B = B.filter((b) => !b.dead).concat(newB);
for (const b of B) if (!b.mr) classify(b);
for (const b of B) if (b.cell || b.parent) b.mass = false;
for (const b of B) if (b.parent && !b.pk) { const k = PEV.kindAtPoly(b.pts, centroid(b.pts)); if (k.kind) b.pk = k; }   // W3-B: lô/mảnh tách
grid = rebuildGrid();
ST.lot_masses = nLotSrc; ST.lots = nLots; ST.rear_parts = nRear;
lap(`chia lô: ${nLotSrc} khối → ${nLots} lô (+${nRear} khối sau); tổng ${B.length}`);

// ======================================================================================================
// 6. KÉO SÂU + VUÔNG HOÁ lô mặt phố: ML/GG chỉ sâu 8-11 m (thật 15-25 m) → kéo mép sau tới 13-20 m nếu phía sau trống;
//    lô 4 đỉnh có 2 hông vuông góc phố → mép sau song song mặt tiền (hình chữ nhật: mã hoá gọn 19 byte, xem RBR1)
// ======================================================================================================
// toạ độ cục bộ theo mặt phố f: u dọc phố, d sâu vào trong ô (0 tại facadeLine)
function frontFrame(f) {
  const s = f.s, sg = f.sg, nx = sg * s.nx, nz = sg * s.nz;
  const fl0 = sg * (s.ax * s.nx + s.az * s.nz) + s.fl;
  return { ux: s.ux, uz: s.uz, nx, nz, fl0,
    loc: (x, z) => [x * s.ux + z * s.uz, x * nx + z * nz - fl0],
    world: (u, d) => [u * s.ux + (fl0 + d) * nx, u * s.uz + (fl0 + d) * nz] };
}
// hình chữ nhật [ua,ub]×[d0,d1] theo khung F, thứ tự tường-ra-ngoài
const frameRect = (F, ua, ub, d0, d1) => outward([F.world(ua, d0), F.world(ub, d0), F.world(ub, d1), F.world(ua, d1)]);
// 4 đỉnh của chữ nhật RBR1 (y hệt decodeRB) + gán chữ nhật/đa giác cho nhà sau một phép CẮT: chữ nhật chỉ khi Q đúng là
// chữ nhật (lệch ≤ 3 cm) và b.pts luôn = hình sẽ được ghi (trước đây rectOf dung sai tới ~0,4 m cho cạnh 20 m nhưng b.pts
// giữ đa giác cắt → file lệch so với hình đã kiểm: chồng lấn/lấn vỉa hè quay lại sau encode)
const rectPts = (r) => { const ca = Math.cos(r.ang), sa = Math.sin(r.ang); return [[r.x0, r.z0], [r.x0 + r.w * ca, r.z0 + r.w * sa], [r.x0 + r.w * ca + r.d * sa, r.z0 + r.w * sa - r.d * ca], [r.x0 + r.d * sa, r.z0 - r.d * ca]]; };
function setRectOrPoly(b, Q) { const r = rectOf(Q, 0.5, 0.03, 0.03); if (r) { b.rect = r; b.pts = rectPts(r); } else { b.rect = null; b.pts = Q; } b.area = absArea(b.pts); }
let nDeep = 0, deepGain = 0, nSquare = 0;
for (let bi = 0; bi < B.length; bi++) {
  const b = B[bi]; if (b.hdRestore || b.civic || b.big || b.rear || (b.pk && b.pk.kind === 'compound')) continue;   // W3-B: khuôn viên không kéo sâu
  if (b.src === 'OSM' && !b.lot) continue;   // footprint OSM vẽ tay từ ảnh: giữ nguyên (trừ khi đã chia lô)
  const f = mainFront(bi); if (!f) continue;
  const F = frontFrame(f), P = b.pts, n = P.length;
  const L = P.map(([x, z]) => F.loc(x, z));
  const dmax = Math.max(...L.map((l) => l[1]));
  const R = rng(hash32(b.id + 'deep'));
  const Dt = 13 + R() * 7;
  // --- lô 4 đỉnh vuông góc phố: dựng lại thành chữ nhật [ua,ub]×[0,T] ---
  if (n === 4) {
    const fr = L.filter((l) => l[1] < 0.6), bk = L.filter((l) => l[1] >= 0.6);
    if (fr.length === 2 && bk.length === 2) {
      const fu = fr.map((l) => l[0]).sort((a, c) => a - c), bu = bk.map((l) => l[0]).sort((a, c) => a - c);
      if (Math.abs(fu[0] - bu[0]) < 0.35 && Math.abs(fu[1] - bu[1]) < 0.35 && fu[1] - fu[0] > 2) {
        const ua = Math.max(fu[0], bu[0]), ub = Math.min(fu[1], bu[1]);
        const dminB = Math.min(bk[0][1], bk[1][1]), dmaxB = Math.max(bk[0][1], bk[1][1]);
        let T = Math.max(dmaxB, b.src === 'OSM' ? 0 : Dt);
        const free = (t) => t <= dminB + 0.05 || sweepFree(frameRect(F, ua, ub, dminB - 0.05, t), bi, { corr: true, zones: true });
        if (!free(T)) {
          let lo = dminB, hi = T;
          for (let it = 0; it < 6; it++) { const m = (lo + hi) / 2; if (free(m)) lo = m; else hi = m; }
          T = lo;
        }
        const A0 = b.area;
        b.pts = frameRect(F, ua, ub, 0, T); b.area = absArea(b.pts); b.squared = 1; nSquare++;
        if (T > dmaxB + 1) { b.deep = 1; nDeep++; deepGain += b.area - A0; }
        grid.update(bi, (b.bb = bbox(b.pts)));
        continue;
      }
    }
  }
  // --- đa giác khác: dời các đỉnh sâu nhất thêm (Dt − dmax) nếu trống ---
  if (b.src === 'OSM' || dmax > Dt - 1.5) continue;
  const idx = new Set(); L.forEach((l, i) => { if (l[1] > dmax - 0.6) idx.add(i); });
  if (idx.size < 2 || idx.size > n - 2) continue;
  const vec = new Map(); for (const i of idx) vec.set(i, [F.nx * (Dt - dmax), F.nz * (Dt - dmax)]);
  let umin = Infinity, umax = -Infinity; for (const i of idx) { umin = Math.min(umin, L[i][0]); umax = Math.max(umax, L[i][0]); }
  const test = (fr) => {
    const Q = movePts(P, idx, vec, fr);
    if (!isSimple(Q) || signedArea(Q) >= 0) return null;
    if (!sweepFree(frameRect(F, umin, umax, dmax - 0.05, dmax + (Dt - dmax) * fr), bi, { corr: true, zones: true })) return null;
    return Q;
  };
  let ok = test(1), lo = 0, hi = 1;
  if (!ok) { for (let it = 0; it < 5; it++) { const m = (lo + hi) / 2; const Q = test(m); if (Q) { lo = m; ok = Q; } else hi = m; } if (lo * (Dt - dmax) < 1.5) ok = null; }
  if (!ok) continue;
  const A0 = b.area;
  b.pts = outward(cleanPoly(ok)); b.area = absArea(b.pts); b.deep = 1; nDeep++; deepGain += b.area - A0;
  grid.update(bi, (b.bb = bbox(b.pts)));
}
ST.deepened = nDeep; ST.deep_gain_m2 = Math.round(deepGain); ST.squared = nSquare;
lap(`kéo sâu: ${nDeep} lô (+${Math.round(deepGain)} m²), vuông hoá ${nSquare}`);

// ======================================================================================================
// 7. LẤP KHE MẶT PHỐ ≥ 3,5 m bằng lô nhà ống SINH (SYNTH|LOT)
//    Bằng chứng: (a) KHÔNG lấp mặt ven nước (nước trong 24 m phía sau → kè/đường dạo ven hồ-sông) hay ven công viên
//    (công viên trong 16 m phía sau → dải vườn hoa, quảng trường); (b) lấp khi ô phố phía sau (±14 m dọc phố, sâu 2-32 m)
//    có ≥ 120 m² nhà THẬT, HOẶC một tia quan sát pano (audit_enriched: hướng la bàn của nhà được tả) cắt lô ở 3-22 m.
//    KHÔNG dùng js/panosides.js làm bằng chứng âm: audit chỉ tả 2-4 nhà/pano nên bit tắt ≠ "không có nhà".
// ======================================================================================================
let nGapLots = 0;
const GAPDBG = [];   // gỡ lỗi (--dump): [x, z, lý do]
const INVDBG = [];   // gỡ lỗi (--dump): footprint bị bỏ ở 9d [id, nguồn, sinh?, đa giác đã làm tròn]
const INTDBG = [];   // gỡ lỗi (--dump): hạt nhà sinh lõi ô [x, z, ô nhà thật ±INT_NEAR_R, tỉ lệ thật ±INT_R]
function buildingAt(x, z) { let h = -1; grid.query([x, z, x, z], (j) => { if (h < 0 && !B[j].dead && pointInPoly(B[j].pts, x, z)) h = j; }); return h; }
function occupiedAt(x, z) { return buildingAt(x, z) >= 0; }
function sideSamples(s, sg) {
  const out = [];
  const off = s.fl + 1.2;
  for (let t = 0; t <= s.L; t += 0.5) {
    const x = s.ax + s.ux * t + sg * s.nx * off, z = s.az + s.uz * t + sg * s.nz * off;
    // nút giao: gần phố KHÁC (≠ phố này) trong facadeLine + 3 m (ngõ h: + 0,5 m)
    let junc = false;
    segGrid.query([x - 14, z - 14, x + 14, z + 14], (i) => {
      if (junc) return; const o = SEGS[i]; if (o.ri === s.ri) return;
      const m = o.c === 'h' ? 0.5 : 3;
      if (segDist(x, z, o.ax, o.az, o.bx, o.bz) < o.fl + m) junc = true;
    });
    out.push({ t, x, z, junc });
  }
  return out;
}
const FRONTDBG = [];
function riverSide(x, z, nx, nz) { for (let d = 0; d <= 70; d += 5) if (waterSD(x + nx * d, z + nz * d) < 1) return true; return false; }
function waterfront(x, z, nx, nz) { for (const d of [0, 4, 9, 14, 19, 24]) if (waterSD(x + nx * d, z + nz * d) < 1) return true; return false; }
function frontageStats(tag) {
  const res = {};
  for (const c of ['p', 's', 't', 'r']) res[c] = [0, 0];
  for (const s of SEGS) {
    if (!(s.c in res)) continue; if (Math.hypot((s.ax + s.bx) / 2, (s.az + s.bz) / 2) > 1600) continue;
    for (const sg of [1, -1]) for (const p of sideSamples(s, sg)) {
      if (p.junc) continue;
      const occ = occupiedAt(p.x, p.z);
      // mẫu "mặt thoáng thật" không tính: ven nước/công viên phía sau, địa danh, bãi giải toả/siêu khối/nút cầu
      const nx = sg * s.nx, nz = sg * s.nz;
      if (!occ && (waterfront(p.x, p.z, nx, nz) || inPolyList(PARK_POLYS, p.x, p.z) || inPolyList(PARK_POLYS, p.x + nx * 8, p.z + nz * 8) ||
        inPolyList(LM_POLYS, p.x, p.z, 3) || noSynZone(p.x, p.z))) continue;
      res[s.c][1]++; if (occ) res[s.c][0]++;
      if (DUMP && tag === 'after_infill' && Math.round(p.t * 2) % 4 === 0) FRONTDBG.push([+p.x.toFixed(1), +p.z.toFixed(1), s.c, occ ? 1 : 0]);
    }
  }
  const o = {}; for (const c in res) o[c] = +(100 * res[c][0] / Math.max(1, res[c][1])).toFixed(1);
  ST['frontage_' + tag] = o;
  return o;
}
console.log('  mặt phố có nhà (trước lấp khe) %:', JSON.stringify(frontageStats('before_infill')));
// ô phố phía sau (±14 m dọc phố, sâu 2-32 m) có ≥ 120 m² NHÀ DÂN thật (không phải 1 ki-ốt lẻ trong vườn/quảng trường).
// Công trình công cộng / khối lớn (> 400 m²) / cao ốc / nhà trong đa giác địa danh KHÔNG là bằng chứng: khoảng trống
// trước chúng là sân/khuôn viên/quảng trường thật (review: Nhà hát lớn, Bảo tàng từng "chứng minh" dãy nhà ống trong sân)
const inLMc = (o) => (o.inLM ??= inPolyList(LM_POLYS, ...centroid(o.pts)) ? 1 : 0);
function builtEvidence(x, z, ux, uz, nx, nz) {
  let A = 0;
  const cx = x + nx * 17, cz = z + nz * 17;
  grid.query([cx - 22, cz - 22, cx + 22, cz + 22], (j) => {
    const o = B[j]; if (o.dead || o.synth || o.civic || o.big || o.tallObs || o.area > 400 || inLMc(o)) return;
    const [bx, bz] = centroid(o.pts); const a = (bx - x) * ux + (bz - z) * uz, d = (bx - x) * nx + (bz - z) * nz;
    if (Math.abs(a) <= 14 && d >= 2 && d <= 32) A += Math.min(o.area, 400);
  });
  return A >= 120;
}
// SÂN TRƯỚC / KHUÔN VIÊN: dải lô sâu 25 m phía sau mặt phố chạm (a) đa giác địa danh + 12 m hoặc (b) công trình công
// cộng > 250 m² / khối lớn / cao ốc / nhà > 1000 m² → khe đó là sân trước, bãi xe, lối vào của công trình (Bảo tàng HP,
// Nhà hát lớn, trường THPT Ngô Quyền, bưu điện…) — không bịa nhà ống vào
function forecourt(Q) {
  const bb = bbox(Q);
  for (const o of LM_POLYS) {
    if (o.bb[0] > bb[2] + 12 || o.bb[2] < bb[0] - 12 || o.bb[1] > bb[3] + 12 || o.bb[3] < bb[1] - 12) continue;
    if (polyDist(Q, o.p) < 12) return true;
  }
  let hit = false;
  grid.query(bb, (j) => {
    if (hit) return; const o = B[j]; if (o.dead || o.synth) return;
    if (!((o.civic && o.area > 250) || o.big || o.tallObs || o.area > 1000)) return;
    if (overlapArea(Q, o.pts, 0.5) > 2) hit = true;
  });
  return hit;
}
// mặt ven công viên/vườn hoa: công viên trong 16 m phía sau facadeLine → để thoáng (dải vườn hoa HP, quảng trường)
// 21/10/2026: dò thêm đất công viên THÔ (RAW_PARKS + raster cỏ) và quảng trường lát (LU.PLAZA) — dải vườn hoa trung tâm có quảng
// trường Nhà hát–Quán Hoa–NVT, sân Triển lãm… không nằm trong PARKS
function parkfront(x, z, nx, nz) {
  for (const d of [2, 6, 10, 16]) { const px = x + nx * d, pz = z + nz * d; if (inParkLand(px, pz) || luAt(px, pz) === LU.PLAZA) return true; }
  return false;
}
// quan sát pano (audit) ỦNG HỘ lô: tia từ pano theo hướng quan sát cắt hình chữ nhật lô ở cự ly 3-22 m
const AUD0 = JSON.parse(fs.readFileSync(new URL('../audit/audit_enriched.json', import.meta.url), 'utf8'));
// Chỉ quan sát NHÀ ỐNG/NHÀ DÂN (≤ 6 tầng, chữ không tả công trình công cộng/cao ốc) và tia không chạm đa giác địa danh
// trong 80 m: review — pano_055/056 ven quảng trường Nhà hát Lớn tả "Nhà hát Pháp cổ" hướng 315 (cách ~60 m), tia đó
// xuyên quảng trường trống và từng "chứng minh" 6 lô nhà ống giữa quảng trường.
const OBS_CIVIC_RX = /nhà hát|văn hóa|văn hoá|công sở|cơ quan|bảo tàng|nhà thờ|chùa|đền|đình|trường|bưu điện|ủy ban|uỷ ban|ga |chợ|cao tầng|cao ốc|tòa nhà|toà nhà|khách sạn|ngân hàng|trung tâm|bệnh viện|tượng đài|công viên|quảng trường/;
const RAYS = [];
for (const p of AUD0) if (typeof p.X === 'number') for (const o of p.buildings || []) {
  if ((+o.floors || 0) > 6 || OBS_CIVIC_RX.test(String(o.style || '').toLowerCase())) { stat('obs_ray_skip_civic'); continue; }
  const h = ((+o.heading || 0) * Math.PI) / 180, dx = Math.sin(h), dz = -Math.cos(h);
  let lm = false; for (let d = 2; d <= 80 && !lm; d += 1) if (inPolyList(LM_POLYS, p.X + dx * d, p.Z + dz * d)) lm = true;
  if (lm) { stat('obs_ray_skip_lm'); continue; }
  RAYS.push([p.X, p.Z, dx, dz]);
}
const rayGrid = new Grid(40); RAYS.forEach((r, i) => rayGrid.insert(i, [r[0], r[1], r[0], r[1]]));
// Pano "MẶT THOÁNG": chữ tả khu vực (area/summary) có vườn hoa/quảng trường/hồ/sông/nút giao… VÀ hướng tới nhà
// không có nhà nào được tả (bit PANO_SIDES tắt) → nhà SINH không mọc trong 32 m theo hướng đó. Nhà sinh chắn tầm nhìn
// pano thật là lỗi nặng hơn thiếu 1 lô (vd pano_021 hướng 270: nút giao + vườn hoa, từng bị 1 lô sinh chắn trước mặt
// 6 m). Chỉ dùng làm bằng chứng âm khi có chữ "mặt thoáng" — pano thường chỉ tả 2-4 nhà nên bit tắt ≠ không có nhà.
// (W3-B thêm: chợ/sạp, công trường/đất trống/rào tôn, bến/bãi xe, khuôn viên cơ quan-trường-viện-biệt thự, cây xăng — vẫn
//  CHỈ áp cho hướng pano không tả nhà nào ± ô kề; "sân" trần quá chung chung (sân thượng) → chỉ các cụm sân-cụ-thể)
const OPEN_RX = /vườn hoa|công viên|quảng trường|bờ hồ|ven hồ|mặt hồ|bờ sông|ven sông|kè |bãi đất|bãi trống|vòng xuyến|bùng binh|khuôn viên|sân vận động|đảo cây|bãi đỗ|chợ|sạp|công trường|đang xây|quây tôn|rào tôn|giải t[ỏo]a|đất trống|lô trống|bến xe|bãi xe|sân (trường|chợ|bóng|trước|rộng|bê tông|cờ)|trụ sở|cơ quan|tường rào|biệt thự|nhà văn h[óo]a|trường (học|thpt|thcs|tiểu|mầm|trung)|bệnh viện|mầm non|cây xăng/;
const OPENP = [], PANOVETO = [];
for (const [x, z, mask] of PANO_SIDES) {
  const a = AUD0.find((p) => typeof p.X === 'number' && Math.abs(p.X - x) < 0.6 && Math.abs(p.Z - z) < 0.6);
  if (a && OPEN_RX.test(`${a.area || ''} ${a.summary || ''}`.toLowerCase())) OPENP.push([x, z, mask]);
}
ST.open_panos = OPENP.length;
// pano tả CÂY XĂNG trong khu vực (chữ cấp pano) — pkSupport không mọc lô sinh quanh pano đó (lượt 5; OPEN_RX đầy đủ quá rộng
// cho việc này: 59 lô shophouse THẬT ở phố buôn bán "ven sông/cạnh công viên/gần chợ" (074/075/027/233…) từng bị chặn oan)
const FUEL_IDS = new Set(AUD0.filter((p) => typeof p.X === 'number' && RX_FUEL.test(`${p.area || ''} ${p.summary || ''}`.toLowerCase())).map((p) => p.id));
const openGrid = new Grid(40); OPENP.forEach((p, i) => openGrid.insert(i, [p[0], p[1], p[0], p[1]]));
function panoOpenVeto(Q) {
  const [cx, cz] = centroid(Q); let v = false;
  openGrid.query([cx - 45, cz - 45, cx + 45, cz + 45], (i) => {
    if (v) return; const [px, pz, mask] = OPENP[i];
    let d = Infinity;
    for (let k = 0; k < Q.length; k++) { const a = Q[k], c = Q[(k + 1) % Q.length]; d = Math.min(d, segDist(px, pz, a[0], a[1], c[0], c[1])); }
    if (d > 28) return;
    const h = ((Math.atan2(cx - px, -(cz - pz)) * 180) / Math.PI + 360) % 360;   // la bàn: 0 bắc (−z), 90 đông (+x)
    // hướng lô và cả 2 hướng kề đều không có nhà được tả (cung thoáng ≥ 135°): ô 45° quá thô — phố chạy chéo qua 2 ô
    // có dãy nhà một bên vẫn hay bị tả ở ô kề (mẫu kiểm tay 10 lô: luật 1 ô chặn nhầm 1-3/10)
    const sc = Math.round(h / 45) % 8, off = (k) => !((mask >> ((k + 8) % 8)) & 1);
    if (off(sc) && off(sc - 1) && off(sc + 1)) { v = true; if (DUMP) PANOVETO.push([+cx.toFixed(1), +cz.toFixed(1), px, pz, Math.round(h), +d.toFixed(1)]); }
  });
  return v;
}
// nhà THẬT (không sinh) trong d m quanh đa giác Q — lô chỉ có bằng chứng tia pano phải nối tiếp/tựa vào dãy nhà thật
// (review: lô giữa quảng trường Nhà hát Lớn chỉ có tia pano, nhà thật gần nhất ở bên kia phố)
function realNear(Q, dmax) {
  const bb = bbox(Q); let hit = false;
  grid.query([bb[0] - dmax, bb[1] - dmax, bb[2] + dmax, bb[3] + dmax], (j) => { if (!hit && !B[j].dead && !B[j].synth && polyDist(Q, B[j].pts) < dmax) hit = true; });
  return hit;
}
function obsSupport(Q) {
  if (!realNear(Q, 8)) return false;
  const [cx, cz] = centroid(Q); let ok = false;
  rayGrid.query([cx - 30, cz - 30, cx + 30, cz + 30], (i) => {
    if (ok) return; const [px, pz, dx, dz] = RAYS[i];
    for (let d = 3; d <= 22 && !ok; d += 0.5) if (pointInPoly(Q, px + dx * d, pz + dz * d)) ok = true;
  });
  return ok;
}
// W3-B: lô khe rơi vào ô KHÔNG phải dãy nhà ống → không bịa nhà. Khuôn viên có tường rào (pano) / trường-viện-cơ quan
// thật phía sau → TƯỜNG RÀO/HÀNG RÀO sắt ở mép sau vỉa hè (+ cổng, js/parcels.js) và SÂN khuôn viên (bước 8 không mọc nhà
// sinh vào); đất trống/công trường (pano) → RÀO TÔN / tường lô; chợ (pano) → để thoáng (sạp); đất OSM cấm (sân trường/
// viện/chùa, công trường, bãi xe, cỏ, chợ, sân thể thao) → tường theo lớp hoặc để thoáng.
const CIVIC_WALL_RX = /school|kindergarten|college|university|hospital|government|public|religious|military|police|townhall/;
function civicFront(F, ua, ub) {
  const Q = frameRect(F, ua, ub, 0, 25), bb = bbox(Q); let hit = false;
  grid.query(bb, (j) => {
    if (hit) return; const o = B[j]; if (o.dead || o.synth || !o.civic) return;
    if (!(CIVIC_WALL_RX.test(o.cls) || /trường|bệnh viện|ủy ban|uỷ ban|công an|doanh trại|mầm non/i.test(o.name))) return;
    if (overlapArea(Q, o.pts, 0.5) > 2) hit = true;
  });
  return hit;
}
function parcelVeto(s, sg, ta, tb, F, uBase, hasEv = null) {
  const um = uBase + (ta + tb) / 2;
  let lu = -1, nLu = 0, nPub = 0, nGrass = 0;
  for (const d of [2, 6, 11]) {
    const [x, z] = F.world(um, d); const c = luAt(x, z);
    if (LU_VETO.has(c)) { nLu++; lu = c; }
    if (c === LU.PLAZA || c === LU.PARKING) nPub++; else if (c === LU.GRASS) nGrass++;
  }
  const [kx, kz] = F.world(um, 6);
  let k = PEV.kindAt(kx, kz);
  // ĐẤT CÔNG THOÁNG (OSM quảng trường lát / bãi đỗ; cỏ-vườn) phía sau lô: không nhà sinh, KHÔNG tường/rào/sân khuôn viên —
  // xét TRƯỚC nón khuôn viên / mặc định biệt thự (review lượt 4: rào sắt + cổng 29,5 m bao quảng trường Nhà hát phía Đinh
  // Tiên Hoàng, pano_055 h180-h270; đất phía sau 100 % PLAZA). Cỏ: trừ khi nón pano TẠI CHỖ tả khuôn viên CÓ rào (sân cỏ
  // trường/cơ quan sau hàng rào thật).
  if (nPub >= 2 || (nPub + nGrass >= 2 && !(k.kind === 'compound' && k.walled))) return 'open';
  if (!k.kind) {
    // lô không nằm trong nón quan sát nào: kẹp giữa 2 lô khuôn viên (±8 m dọc phố) → khuôn viên; phố VÙNG biệt thự/hành
    // chính (parcels_ev.ZONES.villa): 1 bên khuôn viên đủ, không bên nào cũng mặc định hàng rào biệt thự (không bịa nhà ống)
    const kl = PEV.kindAt(...F.world(um - 8, 6)), kr = PEV.kindAt(...F.world(um + 8, 6));
    const villa = zoneAt(kx, kz, nameAt) === 'villa';
    if ((kl.kind === 'compound' && kr.kind === 'compound') || (villa && (kl.kind === 'compound' || kr.kind === 'compound'))) k = kl.kind === 'compound' ? kl : kr;
    else if (villa && kl.kind !== 'shop' && kr.kind !== 'shop') k = { kind: 'compound', walled: true, wall: WALL.FENCE, col: (hash32(`${s.ri}|${sg}`) & 1) ? 0 : 1, villa: true };
    // (lượt 5) LAN/MẶC ĐỊNH (không nón tại chỗ) chỉ THAY nhà sinh: lô không có bằng chứng nhà (builtEvidence/obsSupport — lẽ ra
    // 'noev' bỏ) là đất trống/công viên → KHÔNG tường/cổng, vẫn giữ sân (lõi ô không mọc nhà sinh như lượt 4) (review lượt 4: rào
    // biệt thự mặc định + cổng trong dải công viên trung tâm quanh cây xăng 475 / 474 h135 / 398 h0 — đất OSM chỉ là URB)
    if (k.kind && hasEv && !hasEv()) { stat('pk_spread_noev'); k = { ...k, walled: false }; }
    if (k.kind) stat('pk_spread');
  }
  let why = null, wall = -1, col = 0, depth = 0;
  if (k.kind === 'compound') { why = 'compound'; if (k.walled) { wall = k.wall >= 0 ? k.wall : WALL.FENCE; col = Math.max(0, k.col); } depth = 22; }
  else if (k.kind === 'vacant') { why = 'vacant'; wall = k.wall >= 0 ? k.wall : WALL.HOARD; col = k.col >= 0 ? k.col : 8; depth = 18; }
  else if (k.kind === 'market') { why = 'market'; depth = 12; }
  else if (nLu >= 2) {
    why = 'lu'; wall = LU_WALL[lu] ?? -1; col = 0; if (lu === LU.DIRT) [wall, col] = PEV.vacantWallNear(kx, kz);
    // nón pano TẠI CHỖ tả dãy BÁN HÀNG / nhà ở / nhà không-khuôn-viên (khách sạn, văn phòng…) → đa giác OSM khuôn viên (bệnh
    // viện…) phủ lấn mặt tiền thật: không dựng rào (review lượt 4: rào CAMPUS 55 m cắt ngang mặt tiền khách sạn + cửa hàng
    // Trần Quang Khải, pano_355 h180-h270)
    if (wall >= 0 && (k.kind === 'shop' || k.kind === 'home' || PEV.seenOpenFront(kx, kz))) { wall = -1; stat('lu_wall_skip_seen'); }
  }
  else if (civicFront(F, uBase + ta, uBase + tb)) { why = 'civic'; wall = WALL.FENCE; col = 1; depth = 14; }
  if (DBGPV && Math.hypot(kx - DBGPV[0], kz - DBGPV[1]) < DBGPV[2]) console.log('  [dbg pv]', kx.toFixed(1), kz.toFixed(1), why, 'wall', wall, 'k', k.kind, k.score && k.score.toFixed(2), 'lu', lu, nLu, nPub, nGrass, JSON.stringify(k.V || {}), (() => { const b = PEV.votes(kx, kz).best; return b ? b.p.id + ' h' + b.o.deg + ' ' + b.o.fl + 'F' : ''; })());
  if (!why) return null;
  const wa = F.world(uBase + ta, 0.3), wb = F.world(uBase + tb, 0.3);
  // tường không được đứng sát camera pano (≥ 3,5 m — như nhà sinh; đoạn vi phạm bỏ hẳn: thành khe/lối vào)
  let camHit = false;
  camGrid.query([Math.min(wa[0], wb[0]) - 4, Math.min(wa[1], wb[1]) - 4, Math.max(wa[0], wb[0]) + 4, Math.max(wa[1], wb[1]) + 4], (i) => {
    if (!camHit && segDist(PANO_CAM[i][0], PANO_CAM[i][1], wa[0], wa[1], wb[0], wb[1]) < 3.5) camHit = true;
  });
  if (wall >= 0 && camHit) stat('wall_cam_skip');
  if (wall >= 0 && !camHit) PWALLS.add(wall, col, wa, wb, `${s.ri}|${sg}`, depth ? frameRect(F, uBase + ta, uBase + tb, 0, depth) : null, sg);
  else if (depth) PWALLS.yards.push(frameRect(F, uBase + ta, uBase + tb, 0, depth));
  return why;
}
// W3-B (AUDIT3 GAP 469 — lỗ Overture, không nhà thật nào trong 62 m): lô nằm GẦN pano (≤ 22 m) trong nón quan sát tả nhà
// ống bán hàng / nhà ở (điểm phiếu ≥ 0,3) là đủ bằng chứng dù phía sau không có footprint thật
// W3-B: MIỆNG NGÕ thật (tools/osm_alleys.json — service/footway/path/track; ngõ < 28 m và lối đi bộ KHÔNG vào ROADS_DT nên
// lấp khe từng bít mất) → lô khe / tường rào cắt qua đoạn ngõ đó bị bỏ (để thoáng lối vào)
const ALLEY = [], alleyGrid = new Grid(24);
try {
  for (const w of JSON.parse(fs.readFileSync(new URL('./osm_alleys.json', import.meta.url), 'utf8')).elements) {
    if (!w.geometry || !w.tags || !/^(service|footway|path|track|alley|pedestrian)$/.test(w.tags.highway || '')) continue;
    if (/^(sidewalk|crossing|traffic_island)$/.test(w.tags.footway || '')) continue;   // vỉa hè/vạch qua đường vẽ thành footway
    const P = w.geometry.map((g) => [(g.lon - LON0) * UX, -(g.lat - LAT0) * UZ]);
    for (let i = 0; i + 1 < P.length; i++) {
      const s = [P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]]; if (Math.hypot(s[2] - s[0], s[3] - s[1]) < 0.3) continue;
      if (Math.hypot(s[0], s[1]) > R_MAX + 50) continue;
      ALLEY.push(s); alleyGrid.insert(ALLEY.length - 1, [Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3])]);
    }
  }
} catch (e) { missingInput('osm_alleys.json', 'bỏ veto miệng ngõ', e); }
function alleyMouth(Q, ux, uz) {
  const bb = bbox(Q); let hit = false;
  alleyGrid.query(bb, (i) => {
    if (hit) return; const s = ALLEY[i];
    const L = Math.hypot(s[2] - s[0], s[3] - s[1]); if (Math.abs(((s[2] - s[0]) * ux + (s[3] - s[1]) * uz) / L) > 0.7) return;   // chạy dọc phố (lối vỉa hè) — không phải miệng ngõ
    if (pointInPoly(Q, s[0], s[1]) || pointInPoly(Q, s[2], s[3])) { hit = true; return; }
    for (let k = 0; k < Q.length && !hit; k++) if (segCross([s[0], s[1]], [s[2], s[3]], Q[k], Q[(k + 1) % Q.length])) hit = true;
  });
  return hit;
}
// (lượt 5, review: lô sinh 1 tầng dưới mái che cây xăng pano_475/418) nón quan sát CÂY XĂNG phủ lô, hoặc pano bỏ phiếu MẠNH
// NHẤT tả khu vực có cây xăng → không đủ bằng chứng mọc nhà sinh trên lỗ footprint
function pkSupport(F, um) {
  const [x, z] = F.world(um, 6);
  let nearP = false, fuel = false;
  PEV.near(x, z, 30, (p) => {
    const d = Math.hypot(p.x - x, p.z - z); if (d <= 22) nearP = true;
    if (d < 3 || d > 30 || fuel) return;
    const brg = Math.atan2(x - p.x, -(z - p.z));
    for (const o of p.obs) {
      if (!o.cls.open) continue;
      let da = Math.abs(brg - o.h) % (2 * Math.PI); if (da > Math.PI) da = 2 * Math.PI - da;
      if (da <= Math.max(0.6, Math.atan2(Math.max(4, o.w / 2), d))) { fuel = true; break; }
    }
  });
  if (!nearP) return false;
  if (fuel) { stat('gap_pk_fuel_veto'); return false; }
  const k = PEV.kindAt(x, z);
  const ok = (k.kind === 'shop' || k.kind === 'home') && k.score >= 0.3;
  if (!ok) return false;
  const bp = PEV.votes(x, z).best;
  if (bp && FUEL_IDS.has(bp.p.id)) { stat('gap_pk_fuel_pano'); return false; }
  stat('gap_pk_support');
  return true;
}
// Đ3-W5-D: BẰNG CHỨNG NHÀ TỪ VÂN TAY ẢNH (audit/facade_fp.json, W4-A): lô khe không có footprint thật quanh (veto 'noev')
// nhưng một pano ≤ 40 m CHỤP THẤY nhà đúng hướng đó (quan sát near/mid, lõi 76% [x0,x1] của nhà trong ảnh, khoảng cách hợp độ
// sâu: near 2-22 m, mid 6-40 m) và tia camera → lô KHÔNG xuyên nhà nào đã có (nhà đã có = chính nhà được quan sát) ⇒ đủ bằng
// chứng. Ví dụ pano_115 h180: góc đông-nam ngã tư Hạ Lý — ảnh thật nhà phố trắng 5 T + mái hiên xanh, Overture trống → game
// từng là "quảng trường" trống. Bỏ kiểu market/construction (sạp/công trường không phải nhà).
const FPGAP = (() => {
  const F = loadFacadeFP(); if (!F) return null;
  const byP = new Map();   // W6-C: FOV + ngưỡng near theo NGUỒN từng quan sát (tệp lai v 3)
  const ci = Object.fromEntries(F.cols.map((k, i) => [k, i])), stx = F.enums.style;
  const bad = new Set([stx.indexOf('market'), stx.indexOf('construction'), stx.indexOf('other')]);
  const shed = stx.indexOf('shed');
  for (const o of F.obs) {
    const dep = o[ci.depth];
    const kind = bad.has(o[ci.style]) ? 2 : o[ci.style] === shed ? 1 : 0;   // 0 nhà, 1 lán, 2 sạp/công trường/khác (rào, ki-ốt…)
    const x0 = o[ci.x0], x1 = o[ci.x1], m = 0.12 * (x1 - x0);
    const T = Math.tan(obsHalfFov(F, o) * Math.PI / 180), nm = obsV2(F, o) ? 30 : 22;   // đề r3 near < 20 m mắt người ⇒ tia đo p90 25 m
    const br = (x) => (o[ci.heading] + Math.atan((x - 0.5) * 2 * T) * 180 / Math.PI);
    const l = byP.get(o[ci.pano]) || byP.set(o[ci.pano], []).get(o[ci.pano]);
    l.push([br(x0 + m), br(x1 - m), dep, kind, nm]);
  }
  return { panos: F.panos, byP };   // W6-C: đề r3 near < 20 m mắt người ⇒ tia đo p90 25 m
})();
// Phản biện W5-D (109 h180: lô 6 T cách 13 m giữa khung, ảnh thật là bãi đất rào tôn — 1 quan sát near "7 T" phủ rộng
// x 0-0,4 khung h180 trong khi khung h135 CÙNG pano thấy near 'other' 1 T = rào): một pano ủng hộ lô khi MỌI điểm kiểm
// (mép trước + tâm lô) đều được một quan sát nhà/lán phủ VỚI KHOẢNG CÁCH HỢP ĐỘ SÂU (near 2-22 m; mid 10-40 m — mid gần hơn
// 10 m nghĩa là camera nhìn XUYÊN chỗ đó tới nhà xa) VÀ không quan sát nào của pano đó phủ điểm ấy mà phản bác: near kiểu
// 'other'/sạp/công trường (rào, ki-ốt), hoặc mid/far khi điểm < 10 m (khoảng trống trước nhà xa). Thêm: lô nằm trong ±FP_AXIS°
// quanh trục phố của camera (cuối tầm nhìn dọc phố) không nhận bằng chứng vân tay.
const FP_AXIS = 25;
const camAxis = (() => { const m = new Map(); return (px, pz) => {
  const key = px + ',' + pz; if (m.has(key)) return m.get(key);
  let best = null;
  segGrid.query([px - 10, pz - 10, px + 10, pz + 10], (k) => { const q = SEGS[k]; if (q.c === 'h') return; const d = segDist(px, pz, q.ax, q.az, q.bx, q.bz); if (d < 10 && (!best || d < best.d)) best = { d, ux: q.ux, uz: q.uz, ri: q.ri }; });
  if (best) best.pts = SEGS.filter((q) => q.ri === best.ri).flatMap((q) => [[q.ax, q.az], [q.bx, q.bz]]);
  m.set(key, best); return best; }; })();
const FPDBG = process.env.FPDBG ? process.env.FPDBG.split(',').map(Number) : null;
function fpPointOK(L, px, pz, x, z) {
  const d = Math.hypot(x - px, z - pz); if (d > 40 || d < 2) return false;
  const bt = Math.atan2(x - px, -(z - pz)) * 180 / Math.PI;
  let sup = false;
  for (const [b0, b1, dep, kind, nearMax] of L) {
    let u = bt; while (u < b0 - 180) u += 360; while (u > b0 + 180) u -= 360;
    if (u < b0 || u > b1) continue;
    if (dep === 0 && kind === 2) return false;          // near rào/ki-ốt/sạp
    if (dep >= 1 && d < 10) return false;               // nhìn xuyên tới nhà xa
    if (kind !== 2 && (dep === 0 ? d <= nearMax : dep === 1 && d >= 10)) sup = true;
  }
  return sup;
}
function fpGapSupport(Q) {
  if (!FPGAP) return false;
  const [x, z] = Q[0];
  for (const [pi, L] of FPGAP.byP) {
    const P = FPGAP.panos[pi], px = P[1], pz = P[2], d = Math.hypot(x - px, z - pz);
    if (d > 40 || d < 2) continue;
    if (FPDBG && Math.hypot(x - FPDBG[0], z - FPDBG[1]) < (FPDBG[2] || 40)) console.log('   [fp try]', x.toFixed(1), z.toFixed(1), P[0], Q.map(([qx, qz]) => fpPointOK(L, px, pz, qx, qz) + '@' + Math.hypot(qx - px, qz - pz).toFixed(1) + '/' + ((Math.atan2(qx - px, -(qz - pz)) * 180 / Math.PI + 360) % 360).toFixed(0)).join(' '));
    if (!Q.every(([qx, qz]) => fpPointOK(L, px, pz, qx, qz))) continue;
    const ax = camAxis(px, pz);
    // trên trục phố camera VÀ phố còn chạy tiếp quá lô (đỉnh way chiếu ≥ khoảng cách lô − 2 m) ⇒ lô chắn tầm nhìn dọc phố.
    // Phố CỤT tại nút chữ T trước lô (115 h180: nhà góc đông-nam đối diện đầu phố) thì lô đóng khung thật → giữ.
    if (ax && Q.some(([qx, qz]) => { const dd = Math.hypot(qx - px, qz - pz) || 1, c = ((qx - px) * ax.ux + (qz - pz) * ax.uz) / dd;
      if (Math.abs(c) <= Math.cos(FP_AXIS * Math.PI / 180)) return false;
      const sg = Math.sign(c); if (FPDBG && Math.hypot(qx - FPDBG[0], qz - FPDBG[1]) < (FPDBG[2] || 40)) console.log('   [fp axis]', ax.ri, ax.ux.toFixed(2), ax.uz.toFixed(2), c.toFixed(2)); return ax.pts.some(([vx, vz]) => sg * ((vx - px) * ax.ux + (vz - pz) * ax.uz) >= dd * Math.abs(c) - 2); })) { stat('gap_fp_axis'); continue; }
    let occl = false;
    const ux = (x - px) / d, uz = (z - pz) / d;
    for (let t = 2; t < d - 2.5 && !occl; t += 1) if (occupiedAt(px + ux * t, pz + uz * t)) { occl = true; if (FPDBG && Math.hypot(x - FPDBG[0], z - FPDBG[1]) < (FPDBG[2] || 40)) { const j = buildingAt(px + ux * t, pz + uz * t); console.log('   [fp occl] t', t, B[j].id, B[j].src, centroid(B[j].pts).map(Math.round)); } }
    if (!occl) {
      stat('gap_fp_support');
      if (FPDBG && Math.hypot(x - FPDBG[0], z - FPDBG[1]) < (FPDBG[2] || 40)) console.log('   [fp gap]', x.toFixed(1), z.toFixed(1), P[0], 'd', d.toFixed(1), 'brg', ((Math.atan2(x - px, -(z - pz)) * 180 / Math.PI + 360) % 360).toFixed(0));
      return true;
    }
  }
  return false;
}
// Đ3-W5-D (phản biện 331 h0): lô khe dọc NGÕ HẸP quanh camera NARROW_CAMS chỉ dựng khi ảnh của chính camera ngõ đó (≤ 30 m)
// KHÔNG phản bác: nếu hướng tới lô được quan sát nhưng chỉ thấy lán (shed) hoặc nhà ở độ sâu mid/far (rào + cây + lán lùi sau
// — 331 h270-h315) mà không có quan sát NHÀ near nào ⇒ mép ngõ bên đó không phải dãy nhà ⇒ bỏ. Không có quan sát nào → như cũ.
function narrowLaneContra(x, z) {
  if (!FPGAP) return false;
  let other = false;
  for (const [pi, L] of FPGAP.byP) {
    const P = FPGAP.panos[pi], px = P[1], pz = P[2], d = Math.hypot(x - px, z - pz);
    if (d > 30 || d < 1 || !nearNarrowCam(px, pz, 1.5)) continue;
    const bt = Math.atan2(x - px, -(z - pz)) * 180 / Math.PI;
    for (const [b0, b1, dep, kind] of L) {
      let u = bt; while (u < b0 - 180) u += 360; while (u > b0 + 180) u -= 360;
      if (u < b0 || u > b1) continue;
      if (dep === 0 && kind === 0) return false;
      other = true;
    }
  }
  return other;
}
function fillGap(s, sg, t0, t1) {
  const L = t1 - t0; if (L < 3.5) return;
  const R = rng(hash32(`gap${s.ri}_${s.k}_${sg}_${Math.round(t0 * 10)}`));
  const nl = Math.max(1, Math.round(L / (4.2 + R() * 0.9)));
  const ws = []; for (let i = 0; i < nl; i++) ws.push(0.85 + R() * 0.3);
  const sw = ws.reduce((a, c) => a + c, 0);
  let t = t0;
  const nx = sg * s.nx, nz = sg * s.nz;
  const F = frontFrame({ s, sg });
  const uBase = s.ax * s.ux + s.az * s.uz;
  for (let i = 0; i < nl; i++) {
    const w = (ws[i] / sw) * L; const ta = t + 0.02, tb = t + w - 0.02; t += w;
    const D = 12 + R() * 6;
    const mx = s.ax + s.ux * (ta + tb) / 2 + nx * s.fl, mz = s.az + s.uz * (ta + tb) / 2 + nz * s.fl;
    if (waterfront(mx, mz, nx, nz)) { stat('gap_veto_water'); GAPDBG.push([mx, mz, 'water']); continue; }
    // Đ3-W5-D (phản biện 331 h0): phía SÔNG của ngõ hẹp ven sông (way mặt tiền ≤ NARROW_FL quanh camera NARROW_CAMS) là dải
    // bờ tự phát — rào thấp, cây, lán (riverbank 'strip' của world.js; vân tay 331 h270-h315 toàn 'shed' xa), KHÔNG dãy nhà:
    // lô sinh ở mặt tiền 3,75 m bên đó = hộp 1 T có cửa sổ cách camera 10 m. Nước trong 70 m theo pháp tuyến ra ngoài ⇒ bỏ.
    if (s.fl <= NARROW_FL && nearNarrowCam(mx, mz, 40)) {
      if (riverSide(mx, mz, nx, nz)) { stat('gap_veto_narrow_river'); GAPDBG.push([mx, mz, 'water']); continue; }
      if (narrowLaneContra(mx + nx * 2, mz + nz * 2)) { stat('gap_veto_narrow_seen'); GAPDBG.push([mx, mz, 'noev']); continue; }
    }
    if (parkfront(mx, mz, nx, nz)) { stat('gap_veto_park'); GAPDBG.push([mx, mz, 'park']); continue; }
    // cảng/kho phía BẮC Hoàng Diệu (bờ sông Cấm): mặt đường trước kho là bãi/cổng/tường rào, không phải dãy nhà ống
    // (review: lô sinh trước kho cảng x 1132-1244). Chỉ phía bắc tim Hoàng Diệu — phía nam là phố dân thật.
    if (portGapZone(mx, mz)) { stat('gap_veto_port'); GAPDBG.push([mx, mz, 'port']); continue; }
    if (alleyMouth(frameRect(F, uBase + ta, uBase + tb, 0, 6), s.ux, s.uz)) { stat('gap_veto_alley'); GAPDBG.push([mx, mz, 'alley']); continue; }   // W3-B miệng ngõ
    { const v = parcelVeto(s, sg, ta, tb, F, uBase, () => builtEvidence(mx, mz, s.ux, s.uz, nx, nz) || obsSupport(frameRect(F, uBase + ta, uBase + tb, 0, 12))); if (v) { stat('gap_veto_' + v); GAPDBG.push([mx, mz, v]); continue; } }   // W3-B
    if (forecourt(frameRect(F, uBase + ta, uBase + tb, 0, 25))) { stat('gap_veto_forecourt'); GAPDBG.push([mx, mz, 'forecourt']); continue; }
    if (panoOpenVeto(frameRect(F, uBase + ta, uBase + tb, 0, 12))) { stat('gap_veto_pano'); GAPDBG.push([mx, mz, 'noev']); continue; }
    if (DBG && Math.hypot(mx - DBG[0], mz - DBG[1]) < 8) console.log('   [dbg gap]', mx.toFixed(1), mz.toFixed(1), s.c, 'ri', s.ri, 'fl', s.fl, 'n', nx.toFixed(2), nz.toFixed(2), 'river', riverSide(mx, mz, nx, nz), 'ncam', nearNarrowCam(mx, mz, 40), 'ev', builtEvidence(mx, mz, s.ux, s.uz, nx, nz), 'obs', obsSupport(frameRect(F, uBase + ta, uBase + tb, 0, 12)));
    if (!builtEvidence(mx, mz, s.ux, s.uz, nx, nz) && !obsSupport(frameRect(F, uBase + ta, uBase + tb, 0, 12)) && !pkSupport(F, uBase + (ta + tb) / 2) && !fpGapSupport([[mx + nx * 2, mz + nz * 2], centroid(frameRect(F, uBase + ta, uBase + tb, 0, D))])) { stat('gap_veto_noev'); GAPDBG.push([mx, mz, 'noev']); continue; }
    const rect = (d) => frameRect(F, uBase + ta, uBase + tb, 0, d);
    let lo = 0, hi = D;
    const okD = (d) => { const Q = rect(d); if (!sweepFree(Q, -1, { corr: true, zones: true })) return false;
      const [cx, cz] = centroid(Q); return !synBlocked(cx, cz); };
    if (okD(D)) lo = D; else { for (let it = 0; it < 6; it++) { const m = (lo + hi) / 2; if (okD(m)) lo = m; else hi = m; } }
    // lô NÔNG 3-6 m: nhà thật lùi 3-6 m sau vỉa mà không kéo ra được (lệch góc > 25°, vướng tia…) → khối "cơi nới"
    // mặt tiền tựa lưng vào nhà đó (rất phổ biến ở HP). Chỉ khi cái chặn phía sau là NHÀ DÂN nhỏ (không phải công
    // trình công cộng/khối lớn có sân trước thật) — kiểm 5 điểm dọc mép sau lô, cách thêm 0,6 m.
    let shallow = false;
    if (lo < 6) {
      let ok = lo >= 3, nHit = 0, frontReal = false;
      for (let k = 0; k < 5 && ok; k++) {
        const u = uBase + ta + ((k + 0.5) / 5) * (tb - ta);
        const [x, z] = F.world(u, lo + 0.6);
        const j = buildingAt(x, z); if (j < 0) continue;
        nHit++; const o = B[j];
        if (o.civic || o.big || o.tallObs || o.area > 400) ok = false;
        // Đợt 3 W3-A: nhà THẬT phía sau có cạnh mặt phố ngay ngắn (song song ±25°, ≤ 7,2 m — loại snapFront cũ từng kéo ra) =
        // nhà lùi THẬT, nay giữ đúng chỗ Overture (SNAP_MAX 1,5) → không dựng "cơi nới" SINH chắn trước nó (FP-1: không mặt
        // nhà sinh nào gần camera hơn nhà thật; review: lô nông 275 → 1338 khi chặn kéo). Cơi nới chỉ trước nhà lệch góc.
        else if (!o.synth && o.pts.some((_, q) => frontOf(o.pts, q, j, 7.2))) { ok = false; frontReal = true; }
      }
      if (frontReal) { stat('gap_veto_shallow_real'); GAPDBG.push([mx, mz, 'shallow']); continue; }
      if (!ok || nHit < 2) { stat('gap_too_shallow'); GAPDBG.push([mx, mz, 'shallow']); continue; }
      shallow = true; stat('gap_shallow_lots');
    }
    GAPDBG.push([mx, mz, 'ok']);
    const Q = rect(lo);
    const nb = { id: `syn_gap_${s.ri}_${s.k}_${sg}_${Math.round(ta * 10)}`, src: 'SYN', cls: '', sub: '', name: '', nfl: 0, hgt: 0,
      pts: Q, area: absArea(Q), lot: 1, synth: 1, gap: 1, shallow };
    classify(nb);
    B.push(nb); grid.insert(B.length - 1, (nb.bb = bbox(Q))); nGapLots++;
  }
}
// Đ3-W5-D: NGÕ h quanh camera NGÕ HẸP (NARROW_CAMS, ≤ 30 m): Tam Bạc bắc rẽ nhánh vào các ngõ 'service' OSM (pano_519 h90:
// "P. Tam Bạc" nhánh đông, nhà 2 bên sát mép) nhưng khối giữa 2 ngõ KHÔNG có footprint Overture nào → lõi ô bị veto 'near'
// (không nhà thật quanh) và lấp khe chỉ chạy dọc p/s/t/r ⇒ ô trống trơn ngay cạnh camera. Cho lấp khe chạy cả dọc ngõ h
// ở đó (vẫn qua mọi veto: nước, công viên, miệng ngõ, ô đất, sân trước, pano mở, BẰNG CHỨNG nhà).
const nearNarrowCam = (x, z, r) => { let h = false; camGrid.query([x - r, z - r, x + r, z + r], (i) => { if (!h && NARROW_CAMS.has(i) && Math.hypot(PANO_CAM[i][0] - x, PANO_CAM[i][1] - z) < r) h = true; }); return h; };
for (let si = 0; si < SEGS.length; si++) {
  const s = SEGS[si];
  if (!['p', 's', 't', 'r'].includes(s.c) && !(s.c === 'h' && nearNarrowCam((s.ax + s.bx) / 2, (s.az + s.bz) / 2, 30 + s.L / 2))) continue;
  for (const sg of [1, -1]) {
    let run = [];
    const flush = () => { if (run.length * 0.5 >= 3.5) fillGap(s, sg, run[0].t, run[run.length - 1].t + 0.5); run = []; };
    for (const p of sideSamples(s, sg)) {
      const occ = occupiedAt(p.x, p.z), blk = !p.junc && !occ && synBlocked(p.x, p.z);
      const free = !p.junc && !occ && !blk;
      if (DUMP && (p.junc || blk) && Math.round(p.t * 2) % 4 === 0) GAPDBG.push([p.x, p.z, p.junc ? 'junc' : 'blocked']);
      if (free) run.push(p); else flush();
    }
    flush();
  }
}
ST.gap_lots = nGapLots;
console.log('  mặt phố có nhà (sau lấp khe) %:', JSON.stringify(frontageStats('after_infill')));
lap(`lấp khe mặt phố: +${nGapLots} lô`);

// ======================================================================================================
// 8. LẤP LÕI Ô PHỐ trên lưới chiếm chỗ 0,5 m (tới COV_TARGET mái/ô; nhà 4-8 × 7-17 m, trục sâu ⟂ phố gần nhất)
//    Giữ trống: ngõ h (+0,4 m), sân khuôn viên công trình công cộng/lớn (đệm 10 m), địa danh (+3 m), công viên, nước,
//    camera pano (3 m), ô phố gần như không có nhà thật (< 18%: công viên/bãi/khuôn viên chưa map)
// ======================================================================================================
const COV_TARGET = 0.77;
const RS = 0.5, RH = 1760, RN = Math.ceil((2 * RH) / RS);   // 7040² ô
const OCC = new Uint8Array(RN * RN);   // 0 trống, 1 nhà thật, 4 nhà sinh, 2 đường/hè (rào ô phố), 3 cấm
let ROADM = null;                      // bản sao OCC chỉ có đường (2) + vùng cấm (3), chụp trước khi tô nhà
// LỀ 4 m quanh đất công viên (21/10/2026, vòng sửa 1): CHỈ cấm nhà SINH (hạt/mọc lõi ô 8, nở 9a của nhà sinh) — KHÔNG ghi 3 vào
// OCC vì OCC=3 cũng chặn NỚI nhà THẬT (8a boxFree, 9a edgeReach): footprint Google/MS sát vườn hoa nhỏ từng teo (rb39591
// 79 → 22 m² 4 T, rb38687 62 → 28 m², Hồ Sen) để lại dải lát xám giữa dãy nhà và mép cỏ. Ô lề không tính là 'trống' trong
// mọi phép đếm phủ ô (giữ quyết định nhà sinh như vòng 1). Lòng đa giác công viên THÔ (pad 0) vẫn là 3: nhà thật cũng không nở vào cỏ.
const PMARG = new Uint8Array(RN * RN);
const isFree = (o) => OCC[o] === 0 && PMARG[o] === 0;
const ri = (x) => Math.floor((x + RH) / RS);
function fillPoly(P, val, pad = 0, onlyFree = false) {
  const bb = bbox(P);
  const j0 = Math.max(0, ri(bb[1] - pad)), j1 = Math.min(RN - 1, ri(bb[3] + pad));
  for (let j = j0; j <= j1; j++) {
    const z = -RH + (j + 0.5) * RS;
    let xs = [];
    if (pad > 0) { // nới: lấy khoảng x của đa giác nới thô = bbox hàng của các điểm trong ±pad
      for (let dz = -pad; dz <= pad; dz += RS) {
        const zz = z + dz;
        for (let i = 0, n = P.length; i < n; i++) { const a = P[i], c = P[(i + 1) % n]; if ((a[1] > zz) !== (c[1] > zz)) xs.push(a[0] + ((zz - a[1]) * (c[0] - a[0])) / (c[1] - a[1])); }
      }
      if (xs.length < 2) continue;
      xs = [Math.min(...xs), Math.max(...xs)];
    } else {
      for (let i = 0, n = P.length; i < n; i++) { const a = P[i], c = P[(i + 1) % n]; if ((a[1] > z) !== (c[1] > z)) xs.push(a[0] + ((z - a[1]) * (c[0] - a[0])) / (c[1] - a[1])); }
      xs.sort((p, q) => p - q);
    }
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const i0 = Math.max(0, ri(xs[k] - pad)), i1 = Math.min(RN - 1, ri(xs[k + 1] + pad));
      for (let i = i0; i <= i1; i++) { const o = j * RN + i; if (onlyFree) { if (OCC[o] === 0) OCC[o] = val; } else OCC[o] = val; }
    }
  }
}
function fillSeg(s, w, val) {
  const bb = [Math.min(s.ax, s.bx) - w, Math.min(s.az, s.bz) - w, Math.max(s.ax, s.bx) + w, Math.max(s.az, s.bz) + w];
  for (let j = Math.max(0, ri(bb[1])); j <= Math.min(RN - 1, ri(bb[3])); j++) for (let i = Math.max(0, ri(bb[0])); i <= Math.min(RN - 1, ri(bb[2])); i++) {
    const x = -RH + (i + 0.5) * RS, z = -RH + (j + 0.5) * RS;
    if (segDist(x, z, s.ax, s.az, s.bx, s.bz) < w) OCC[j * RN + i] = val;
  }
}
{
  // vùng cấm thô (2 m) → 3
  for (let j = 0; j < RN; j += 4) for (let i = 0; i < RN; i += 4) {
    const x = -RH + (i + 2) * RS, z = -RH + (j + 2) * RS;
    let bl = Math.hypot(x, z) > R_SYN + 2 || waterSD(x, z) < 1 || noSynZone(x, z);
    if (!bl) bl = inPolyList(PARK_POLYS, x, z);
    if (!bl && inRawPark(x, z)) { bl = true; stat('raw_park_cells'); }   // 21/10: lòng mảnh cỏ/vườn OSM gốc (ngoài PARKS)
    if (!bl && LU_VETO.has(luAt(x, z))) { bl = true; stat('lu_veto_cells'); }   // W3-B: sân trường/viện/chùa, chợ, bãi, công trường, cỏ (OSM)
    if (bl) for (let jj = j; jj < Math.min(RN, j + 4); jj++) OCC.fill(3, jj * RN + i, jj * RN + Math.min(RN, i + 4));
    else if (inRawPark(x, z, 4) || inPolyList(PARK_POLYS, x, z, 4)) {   // 21/10: lề 4 m quanh vườn hoa — chỉ nhà SINH (PMARG)
      stat('park_margin_cells');
      for (let jj = j; jj < Math.min(RN, j + 4); jj++) PMARG.fill(1, jj * RN + i, jj * RN + Math.min(RN, i + 4));
    }
  }
  for (const o of LM_POLYS) fillPoly(o.p, 3, 3);
  for (const r of RAW_PARKS) fillPoly(r.p, 3);   // lòng mảnh cỏ OSM gốc ĐÚNG 0,5 m (lưới thô 2 m ở trên lọt ≤ 1 m mép: nhà thật nở 8a/9a vào cỏ)
  for (const [ax, az, bx, bz, w] of RAILS) fillSeg({ ax, az, bx, bz }, w, 3);
  for (const [x, z] of PANO_CAM) fillPoly([[x - 3, z - 3], [x + 3, z - 3], [x + 3, z + 3], [x - 3, z + 3]], 3);
  for (const Y of PWALLS.yards) fillPoly(Y, 3);   // W3-B: sân khuôn viên / lô trống sau tường rào-rào tôn / sân chợ (bước 7)
  for (const s of SEGS) fillSeg(s, s.c === 'h' ? s.hw + 0.4 : s.fl, 2);
  ROADM = OCC.slice();   // bản sạch đường/hè/ngõ (2) + vùng cấm (3) TRƯỚC khi nhà (nới 0,3 m) ghi đè lên — dùng ở bước 9a
  for (const b of B) if (!b.dead) fillPoly(b.pts, b.synth ? 4 : 1, 0.3);   // nới 0,3 m: ô bị phủ MỘT PHẦN cũng tính là có nhà (nhà mới không lấn mép)
  // sân khuôn viên: đệm 10 m quanh công trình công cộng/lớn (chỉ ô đang trống)
  for (const b of B) if (!b.dead && !b.synth && (b.civic || b.area > 1500)) fillPoly(b.pts, 3, 10, true);
}
lap('raster chiếm chỗ');
// ô phố = thành phần liên thông 4-hướng của ô KHÔNG phải đường
const LAB = new Int32Array(RN * RN).fill(-1);
const blocks = [];
{
  const stack = new Int32Array(RN * RN);
  for (let o0 = 0; o0 < RN * RN; o0++) {
    if (LAB[o0] !== -1 || OCC[o0] === 2) continue;
    const id = blocks.length; let sp = 0; stack[sp++] = o0; LAB[o0] = id;
    let nReal = 0, nSyn = 0, nFree = 0;
    while (sp) {
      const o = stack[--sp];
      const v = OCC[o]; if (v === 1) nReal++; else if (v === 4) nSyn++; else if (v === 0 && !PMARG[o]) nFree++;
      const i = o % RN;
      if (i > 0 && LAB[o - 1] === -1 && OCC[o - 1] !== 2) { LAB[o - 1] = id; stack[sp++] = o - 1; }
      if (i < RN - 1 && LAB[o + 1] === -1 && OCC[o + 1] !== 2) { LAB[o + 1] = id; stack[sp++] = o + 1; }
      if (o >= RN && LAB[o - RN] === -1 && OCC[o - RN] !== 2) { LAB[o - RN] = id; stack[sp++] = o - RN; }
      if (o < RN * (RN - 1) && LAB[o + RN] === -1 && OCC[o + RN] !== 2) { LAB[o + RN] = id; stack[sp++] = o + RN; }
    }
    blocks.push({ nReal, nSyn, nFree });
  }
}
lap(`ô phố: ${blocks.length}`);
const blkCov = (k) => (k.nReal + k.nSyn) / Math.max(1, k.nReal + k.nSyn + k.nFree);
function coverage(tag) {
  let b = 0, f = 0, br = 0;
  for (const k of blocks) { if (k.nReal + k.nSyn + k.nFree < 400) continue; b += k.nReal + k.nSyn; br += k.nReal; f += k.nFree; }
  ST['coverage_' + tag] = +(100 * b / Math.max(1, b + f)).toFixed(1);
  ST['coverage_real_' + tag] = +(100 * br / Math.max(1, b + f)).toFixed(1);
  ST['buildable_km2'] = +((b + f) * RS * RS / 1e6).toFixed(2);
  return ST['coverage_' + tag];
}
console.log('  phủ mái ô phố (trước lấp lõi) %:', coverage('before_interior'));
let nInterior = 0;
{
  const R = rng(1234567);
  const cand = [];
  for (let j = 2; j < RN - 2; j += 5) for (let i = 2; i < RN - 2; i += 5) {   // lưới thưa 2,5 m
    const o = j * RN + i; if (!isFree(o)) continue;
    const bl = blocks[LAB[o]]; if (!bl || bl.nReal + bl.nSyn + bl.nFree < 600) continue;
    if (bl.nReal / (bl.nReal + bl.nSyn + bl.nFree) < 0.18) continue;   // ô gần như trống nhà thật: không bịa
    cand.push(o);
  }
  // W3-B: thứ tự theo HASH từng ô (không xáo bằng RNG tuần tự): thêm/bớt 1 ứng viên (veto mới) không xáo lại thứ tự mọc của
  // CẢ thành phố → thay đổi chỉ lan cục bộ (A/B nhóm đối chứng, gộp nhánh W3-A/W3-B)
  { const hk = new Map(cand.map((o) => [o, hash32('in' + o)])); cand.sort((a, b) => hk.get(a) - hk.get(b) || a - b); }
  const nearestSeg = (x, z) => {
    let best = null, bd = 80;
    segGrid.query([x - 80, z - 80, x + 80, z + 80], (i) => { const s = SEGS[i]; const d = segDist(x, z, s.ax, s.az, s.bx, s.bz); if (d < bd) { bd = d; best = s; } });
    return best;
  };
  // Ô trong hình chữ nhật cục bộ [a0,a1]×[b0,b1] quanh (cx,cz) (trục a = (ux,uz), b = (−uz,ux)) đều trống; viền `gap`
  // quanh nó không được là đường/vùng cấm (nhà khác OK → nhà mới được áp tường chung vào nhà cũ như phố thật)
  let openTest = null;   // 8b: hàm (x,z) → đất trống mở (lõi nhà sinh không được mọc vào), gán sau khi tính OPEN
  let boxSyn = true;     // hộp cho nhà SINH: lề công viên PMARG cũng chặn (8a nới nhà THẬT đặt false)
  const boxFree = (cx, cz, ux, uz, a0, a1, b0, b1, gap) => {
    const vx = -uz, vz = ux;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [a, b] of [[a0 - gap, b0 - gap], [a1 + gap, b0 - gap], [a1 + gap, b1 + gap], [a0 - gap, b1 + gap]]) {
      const x = cx + ux * a + vx * b, z = cz + uz * a + vz * b;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    for (let j = ri(z0); j <= ri(z1); j++) for (let i = ri(x0); i <= ri(x1); i++) {
      if (i < 0 || j < 0 || i >= RN || j >= RN) return false;
      const x = -RH + (i + 0.5) * RS - cx, z = -RH + (j + 0.5) * RS - cz;
      const a = x * ux + z * uz, b = x * vx + z * vz;
      if (a < a0 - gap || a > a1 + gap || b < b0 - gap || b > b1 + gap) continue;
      const v = OCC[j * RN + i];
      if (boxSyn && PMARG[j * RN + i]) return false;                   // lề công viên: lõi lẫn viền (như vùng cấm cũ)
      if (v === 0) { if (openTest && a >= a0 && a <= a1 && b >= b0 && b <= b1 && openTest(x + cx, z + cz)) return false; continue; }
      if (a >= a0 && a <= a1 && b >= b0 && b <= b1) return false;   // lõi: phải trống hẳn
      if (v === 2 || v === 3) return false;                            // viền: không sát đường/vùng cấm
    }
    return true;
  };
  // MỌC hình chữ nhật từ hạt 2×2 m: nới từng cạnh 0,5 m tới kích thước đích (sâu 9-16 m theo a, rộng 4-7,2 m theo b)
  // hoặc tới khi vướng → lấp khít khe giữa nhà thật như thảm nhà ống thật (không để lại dải trống 5-10 m)
  const STEP = 0.5, GAP = 0.6;
  // 8a. NỚI nhà THẬT trong lõi ô (footprint ML nông/vỡ — thật là nhà ống 4-8 × 10-18 m): mọc từng cạnh 0,5 m vào chỗ
  //     trống (không thêm nhà → không tốn byte), dừng khi vướng hoặc tới kích thước nhà ống / ô đạt COV_TARGET
  let nGrow = 0, growA = 0;
  boxSyn = false;
  {
    const R = rng(7654321);
    const ids = [];
    for (let bi = 0; bi < B.length; bi++) {
      const b = B[bi]; if (b.hdRestore || b.dead || b.synth || b.civic || b.big || b.pts.length !== 4) continue;
      if (b.lot || mainFront(bi, 2)) continue;   // nhà mặt phố đã xử lý ở bước 4-6
      ids.push(bi);
    }
    { const hk = new Map(ids.map((i) => [i, hash32(B[i].id + 'grow8a')])); ids.sort((a, b) => hk.get(a) - hk.get(b) || a - b); }   // W3-B: thứ tự theo hash (xem lõi ô)
    for (const bi of ids) {
      const b = B[bi];
      const mr = minRect(b.pts); if (!mr) continue;
      // chỉ nhà gần chữ nhật (diện tích ≥ 92% hình chữ nhật bao nhỏ nhất)
      if (b.area < 0.92 * mr.w * mr.d) continue;
      const [cx, cz] = centroid(b.pts);
      const o = ri(cz) * RN + ri(cx); const bl = blocks[LAB[o]]; if (!bl || blkCov(bl) >= COV_TARGET) continue;
      const ux = mr.ux, uz = mr.uz;   // a = trục dài
      const vx = -uz, vz = ux;
      // khung cục bộ quanh tâm hình chữ nhật bao
      const uc = (mr.u0 + mr.u1) / 2, vc = (mr.v0 + mr.v1) / 2;
      const ox = uc * ux + vc * vx, oz = uc * uz + vc * vz;
      let a0 = -mr.w / 2, a1 = mr.w / 2, b0 = -mr.d / 2, b1 = mr.d / 2;
      const r2 = rng(hash32(b.id + 'grow'));
      const Lt = Math.max(mr.w, 10 + r2() * 8), St = Math.max(mr.d, 4.2 + r2() * 3.3);
      const lim = [a1 + 6, a0 - 6, b1 + 4, b0 - 4];
      const grow = [true, true, true, true], first = [0.35, 0.35, 0.35, 0.35];   // bước đầu mỗi cạnh: bỏ qua dải nới 0,3 m của chính nhà này
      for (let it = 0; it < 80 && grow.some(Boolean); it++) {
        const k = it % 4; if (!grow[k]) continue;
        if ((k < 2 && a1 - a0 >= Lt) || (k >= 2 && b1 - b0 >= St)) { grow[k] = false; continue; }
        if ((k === 0 && a1 + STEP > lim[0]) || (k === 1 && a0 - STEP < lim[1]) || (k === 2 && b1 + STEP > lim[2]) || (k === 3 && b0 - STEP < lim[3])) { grow[k] = false; continue; }
        const f = first[k]; first[k] = 0;
        const ok = k === 0 ? boxFree(ox, oz, ux, uz, a1 + f, a1 + f + STEP, b0, b1, GAP) : k === 1 ? boxFree(ox, oz, ux, uz, a0 - f - STEP, a0 - f, b0, b1, GAP)
          : k === 2 ? boxFree(ox, oz, ux, uz, a0, a1, b1 + f, b1 + f + STEP, GAP) : boxFree(ox, oz, ux, uz, a0, a1, b0 - f - STEP, b0 - f, GAP);
        if (!ok) { grow[k] = false; continue; }
        if (k === 0) a1 += STEP; else if (k === 1) a0 -= STEP; else if (k === 2) b1 += STEP; else b0 -= STEP;
      }
      const W = (a, c) => [ox + ux * a + vx * c, oz + uz * a + vz * c];
      const P = outward([W(a0, b0), W(a0, b1), W(a1, b1), W(a1, b0)]);
      const A = absArea(P);
      if (A < b.area + 6) continue;
      const add = Math.round((A - b.area) / (RS * RS)); bl.nReal += add; bl.nFree -= add;
      growA += A - b.area;
      b.pts = P; b.area = A; b.grown = 1; nGrow++;
      fillPoly(P, 1, 0.3);
      grid.update(bi, (b.bb = bbox(P)));
    }
  }
  boxSyn = true;
  ST.grown = nGrow; ST.grown_m2 = Math.round(growA);
  lap(`nới nhà thật lõi ô: ${nGrow} (+${Math.round(growA)} m²) → phủ ${coverage('after_grow')}%`);
  // 8b. BẰNG CHỨNG CỤC BỘ cho nhà sinh lõi ô (review: dải đất giải toả đường sắt ~200 m không có footprint nào từng bị rải
  //     nhà sinh vì luật cũ chỉ xét CẢ ô phố ≥ 18% nhà thật): hạt phải (a) có nhà THẬT trong ô vuông ±INT_NEAR_R m và
  //     (b) tỉ lệ nhà thật / (thật + trống) trong ô vuông ±INT_R m quanh hạt ≥ INT_FRAC — khoảng trống lớn không có nhà thật
  //     xung quanh là bãi/sân/công trường thật, không phải nhà ML bỏ sót. Đo trên raster TRƯỚC khi mọc nhà sinh (ảnh tích
  //     phân lưới thô 2 m) → không phụ thuộc thứ tự mọc.
  const CS = 4, CN = Math.ceil(RN / CS), CW = CN + 1;
  const IR = new Int32Array(CW * CW), IFR = new Int32Array(CW * CW);
  {
    const cr = new Int32Array(CN * CN), cf = new Int32Array(CN * CN);
    for (let j = 0; j < RN; j++) { const rc = ((j / CS) | 0) * CN; for (let i = 0; i < RN; i++) { const v = OCC[j * RN + i]; if (v === 1) cr[rc + ((i / CS) | 0)]++; else if (v === 0 && !PMARG[j * RN + i]) cf[rc + ((i / CS) | 0)]++; } }
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) {
      const o = (j + 1) * CW + i + 1;
      IR[o] = cr[j * CN + i] + IR[o - CW] + IR[o - 1] - IR[o - CW - 1];
      IFR[o] = cf[j * CN + i] + IFR[o - CW] + IFR[o - 1] - IFR[o - CW - 1];
    }
  }
  const boxSum = (I, x, z, r) => {
    const c = RS * CS, i0 = Math.max(0, Math.floor((x - r + RH) / c)), i1 = Math.min(CN - 1, Math.floor((x + r + RH) / c));
    const j0 = Math.max(0, Math.floor((z - r + RH) / c)), j1 = Math.min(CN - 1, Math.floor((z + r + RH) / c));
    return I[(j1 + 1) * CW + i1 + 1] - I[j0 * CW + i1 + 1] - I[(j1 + 1) * CW + i0] + I[j0 * CW + i0];
  };
  const INT_NEAR_R = +(process.env.INT_NEAR_R ?? 10), INT_NEAR_MIN = +(process.env.INT_NEAR_MIN ?? 8);   // ≥ 8 ô 0,5 m = 2 m² nhà thật
  const INT_R = +(process.env.INT_R ?? 16), INT_FRAC = +(process.env.INT_FRAC ?? 0.3);
  // (c) ĐẤT TRỐNG MỞ (phép "mở" hình thái trên lưới thô 2 m): lõi = ô trống cách mọi thứ không-trống (nhà, đường, vùng cấm)
  //     ≥ OPEN_R m (vừa 1 đĩa Ø 2·OPEN_R); thành phần lõi liên thông ≥ OPEN_A m² (≈ bãi trống > ~27×27 m) là đất trống
  //     thật → mọi ô trong OPEN_R + 1 m quanh lõi đó (cả mép, sát dãy nhà thật) cấm mọc nhà sinh. Một nhà/cụm nhà ML bỏ
  //     sót (≤ 20×20 m) không tạo lõi đủ lớn. (Review: mép dải giải toả đường sắt vẫn mọc 1 hàng nhà sau luật (a)(b).)
  const OPEN_R = +(process.env.OPEN_R ?? 5), OPEN_A = +(process.env.OPEN_A ?? 300);
  const OPEN = new Uint8Array(CN * CN);
  {
    const cs = RS * CS, INF = 1e9, dt = new Float32Array(CN * CN);
    for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) {
      const o = (j + 1) * CW + i + 1, f = IFR[o] - IFR[o - CW] - IFR[o - 1] + IFR[o - CW - 1];   // ô 0,5 m trống trong ô thô
      dt[j * CN + i] = f >= CS * CS - 2 ? INF : 0;
    }
    const chamfer = (d) => {
      const a = cs, b = cs * Math.SQRT2;
      for (let j = 0; j < CN; j++) for (let i = 0; i < CN; i++) {
        const o = j * CN + i; let v = d[o]; if (v === 0) continue;
        if (i > 0) v = Math.min(v, d[o - 1] + a);
        if (j > 0) { v = Math.min(v, d[o - CN] + a); if (i > 0) v = Math.min(v, d[o - CN - 1] + b); if (i < CN - 1) v = Math.min(v, d[o - CN + 1] + b); }
        d[o] = v;
      }
      for (let j = CN - 1; j >= 0; j--) for (let i = CN - 1; i >= 0; i--) {
        const o = j * CN + i; let v = d[o]; if (v === 0) continue;
        if (i < CN - 1) v = Math.min(v, d[o + 1] + a);
        if (j < CN - 1) { v = Math.min(v, d[o + CN] + a); if (i < CN - 1) v = Math.min(v, d[o + CN + 1] + b); if (i > 0) v = Math.min(v, d[o + CN - 1] + b); }
        d[o] = v;
      }
    };
    chamfer(dt);
    // thành phần lõi (8 hướng) → lõi lớn
    const lab = new Int32Array(CN * CN).fill(-1), stack = new Int32Array(CN * CN), d2 = new Float32Array(CN * CN).fill(INF);
    let nComp = 0, nBig = 0;
    for (let o0 = 0; o0 < CN * CN; o0++) {
      if (lab[o0] !== -1 || dt[o0] < OPEN_R) continue;
      let sp = 0, n = 0; stack[sp++] = o0; lab[o0] = nComp; const mem = [];
      while (sp) {
        const o = stack[--sp]; n++; mem.push(o); const i = o % CN, j = (o - i) / CN;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= CN || jj >= CN) continue;
          const q = jj * CN + ii; if (lab[q] === -1 && dt[q] >= OPEN_R) { lab[q] = nComp; stack[sp++] = q; }
        }
      }
      if (n * cs * cs >= OPEN_A) { nBig++; for (const o of mem) d2[o] = 0; }
      nComp++;
    }
    chamfer(d2);
    let nOpen = 0; for (let o = 0; o < CN * CN; o++) if (d2[o] <= OPEN_R + 1) { OPEN[o] = 1; nOpen++; }
    ST.open_land_m2 = Math.round(nOpen * cs * cs); ST.open_cores = nBig;
  }
  const isOpen = (x, z) => { const c = RS * CS, i = Math.floor((x + RH) / c), j = Math.floor((z + RH) / c); return i >= 0 && j >= 0 && i < CN && j < CN && OPEN[j * CN + i] === 1; };
  openTest = isOpen;
  for (const o of cand) {
    if (!isFree(o)) continue;
    const bl = blocks[LAB[o]];
    if (blkCov(bl) >= COV_TARGET) continue;
    const i = o % RN, j = (o - i) / RN;
    const cx = -RH + (i + 0.5) * RS, cz = -RH + (j + 0.5) * RS;
    const nearR = boxSum(IR, cx, cz, INT_NEAR_R), rr = boxSum(IR, cx, cz, INT_R), ff = boxSum(IFR, cx, cz, INT_R), fr = rr / Math.max(1, rr + ff);
    if (nearR < INT_NEAR_MIN) { stat('interior_veto_near'); continue; }
    if (fr < INT_FRAC) { stat('interior_veto_frac'); continue; }
    if (isOpen(cx, cz)) { stat('interior_veto_open'); continue; }
    const s = nearestSeg(cx, cz); if (!s) continue;
    const r2 = rng(o + 7);
    const par = r2() < 0.2;
    const ux = par ? s.ux : s.nx, uz = par ? s.uz : s.nz;   // a = trục SÂU (dài), vuông góc phố gần nhất như nhà ống
    let a0 = -1, a1 = 1, b0 = -1, b1 = 1;
    if (!boxFree(cx, cz, ux, uz, a0, a1, b0, b1, GAP)) continue;
    const Dt = 10 + r2() * 8, Wt = 4.5 + r2() * 3.5;
    const grow = [true, true, true, true];
    for (let it = 0; it < 80 && grow.some(Boolean); it++) {
      const k = it % 4; if (!grow[k]) continue;
      if ((k < 2 && a1 - a0 >= Dt) || (k >= 2 && b1 - b0 >= Wt)) { grow[k] = false; continue; }
      const ok = k === 0 ? boxFree(cx, cz, ux, uz, a1, a1 + STEP, b0, b1, GAP) : k === 1 ? boxFree(cx, cz, ux, uz, a0 - STEP, a0, b0, b1, GAP)
        : k === 2 ? boxFree(cx, cz, ux, uz, a0, a1, b1, b1 + STEP, GAP) : boxFree(cx, cz, ux, uz, a0, a1, b0 - STEP, b0, GAP);
      if (!ok) { grow[k] = false; continue; }
      if (k === 0) a1 += STEP; else if (k === 1) a0 -= STEP; else if (k === 2) b1 += STEP; else b0 -= STEP;
    }
    const D = a1 - a0, Wd = b1 - b0;
    if (Math.min(D, Wd) < 3.8 || Math.max(D, Wd) < 6 || D * Wd < 32) continue;   // không rải "mẩu" < 32 m² (tốn byte, không giống nhà)
    const vx = -uz, vz = ux;
    const W = (a, b) => [cx + ux * a + vx * b, cz + uz * a + vz * b];
    const P = outward([W(a0, b0), W(a0, b1), W(a1, b1), W(a1, b0)]);
    // 21/10/2026 (dải vườn hoa trung tâm): lô lõi ô ven đất thoáng công cộng — vòng 12 điểm cách tâm 8 m có ≥ 5 điểm cỏ/quảng
    // trường/công viên thô, hoặc lô cách đa giác công viên thô < 6 m ⇒ không mọc nhà (rb17983 trước pano_338 h000 quảng trường
    // cây xanh + ki-ốt 1 T; rb23871 bãi cỏ cạnh Triển lãm pano_001 h270; rb17986/87 đầu tây nam Kim Đồng pano_230 h270)
    {
      let nOpen = 0; const [qx, qz] = centroid(P);
      for (let a = 0; a < 12; a++) {
        const x = qx + Math.cos((a * Math.PI) / 6) * 8, z = qz + Math.sin((a * Math.PI) / 6) * 8, c = luAt(x, z);
        if (c === LU.GRASS || c === LU.PLAZA || inRawPark(x, z) || inPolyList(PARK_POLYS, x, z)) nOpen++;
      }
      if (nOpen >= 5 || rawParkDist(P, 6) < 6) { stat('interior_veto_parkland'); continue; }
    }
    if (panoOpenVeto(P)) { stat('interior_veto_pano'); continue; }
    const nb = { id: `syn_in_${o}`, src: 'SYN', cls: '', sub: '', name: '', nfl: 0, hgt: 0, pts: P, area: absArea(P), synth: 1, interior: 1 };
    classify(nb);
    B.push(nb); grid.insert(B.length - 1, (nb.bb = bbox(P)));
    fillPoly(P, 4, 0.3);
    const add = Math.round(nb.area / (RS * RS)); bl.nSyn += add; bl.nFree -= add;
    nInterior++;
    if (DUMP) INTDBG.push([+cx.toFixed(1), +cz.toFixed(1), nearR, +fr.toFixed(3)]);
  }
}
ST.interior = nInterior;
if (process.env.DEBUG_BLK) {
  const agg = { small: [0, 0], lowreal: [0, 0], attarget: [0, 0], below: [0, 0] };
  for (const k of blocks) {
    const tot = k.nReal + k.nSyn + k.nFree; if (tot < 400) continue;
    const key = tot < 600 ? 'small' : k.nReal / tot < 0.18 ? 'lowreal' : blkCov(k) >= COV_TARGET - 0.01 ? 'attarget' : 'below';
    agg[key][0] += tot * RS * RS; agg[key][1] += k.nFree * RS * RS;
  }
  console.log('  [blk] (diện tích dựng được, trống) m²:', JSON.stringify(Object.fromEntries(Object.entries(agg).map(([k, v]) => [k, v.map(Math.round)]))));
}
lap(`lấp lõi: +${nInterior} nhà`);
console.log('  phủ mái ô phố (sau lấp lõi) %:', coverage('after_interior'));

// ======================================================================================================
// 9. CHỮ NHẬT HOÁ (mã hoá gọn RBR1): đa giác 4 đỉnh lệch vuông ≤ 1,2° → đúng chữ nhật (giữ đỉnh 0)
// ======================================================================================================
B = B.filter((b) => !b.dead);
grid = rebuildGrid();
// đa giác 5-8 đỉnh gần chữ nhật (khấc ≤ 6% và ≤ 5 m²) → chữ nhật bao nhỏ nhất nếu không đè nhà khác
let nSq2 = 0;
for (let bi = 0; bi < B.length; bi++) {
  const b = B[bi]; if (b.pts.length < 5 || b.pts.length > 8 || b.civic) continue;
  const mr = minRect(b.pts); if (!mr) continue;
  const A = mr.w * mr.d; if (A > 1.06 * b.area || A - b.area > 5) continue;
  const vx = -mr.uz, vz = mr.ux;
  const W = (u, v) => [u * mr.ux + v * vx, u * mr.uz + v * vz];
  const Q = outward([W(mr.u0, mr.v0), W(mr.u1, mr.v0), W(mr.u1, mr.v1), W(mr.u0, mr.v1)]);
  if (!sweepFree(Q, bi, { corr: true })) continue;
  b.pts = Q; b.area = absArea(Q); b.notch = 1; nSq2++;
  grid.update(bi, (b.bb = bbox(Q)));
}
ST.notch_squared = nSq2;
let nRect = 0;
for (const b of B) {
  const r = b.synth || b.lot || b.squared ? rectOf(b.pts) : rectOf(b.pts, 2.2, 0.1, 0.35);   // footprint thật: lệch ≤ 2,2° và ≤ 35 cm (sai số nguồn ~1 m)
  if (!r) continue;
  const ca = Math.cos(r.ang), sa = Math.sin(r.ang);
  b.pts = [[r.x0, r.z0], [r.x0 + r.w * ca, r.z0 + r.w * sa], [r.x0 + r.w * ca + r.d * sa, r.z0 + r.w * sa - r.d * ca], [r.x0 + r.d * sa, r.z0 - r.d * ca]];
  b.rect = r; nRect++;
}
grid = rebuildGrid();
ST.rects = nRect;
// ======================================================================================================
// 9a. NỞ nhà chữ nhật lấp khe 0,3-3 m còn lại giữa các mái (ảnh vệ tinh real_1..8: mái liền mái, chỉ ngõ/phố hở;
//     footprint ML/GG lại hụt ~1 m mỗi phía + nhà sinh đặt cách nhau ≥ 0,3 m) — KHÔNG thêm nhà → không tốn byte.
//     Mỗi vòng mỗi cạnh tiến ≤ 0,5 m tới điểm chạm CHÍNH XÁC của nhà láng giềng (cắt đa giác láng giềng vào dải quét)
//     hoặc ô raster đường/hè/ngõ (2) hay vùng cấm (3: nước, công viên, địa danh +3 m, camera pano, sân khuôn viên).
//     Cạnh mặt tiền đã nằm trên facadeLine nên tự đứng yên. Trần nở mỗi cạnh: nhà thật 1,5 m, nhà sinh 2,5 m.
// ======================================================================================================
function edgeReach(bi, k, maxE) {
  const P = B[bi].pts, n = P.length, a = P[k], c = P[(k + 1) % n], syn = !!B[bi].synth;
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1) return 0;
  const ex = (c[0] - a[0]) / L, ez = (c[1] - a[1]) / L, nx = -ez, nz = ex;
  const t0 = ex * a[0] + ez * a[1], s0 = nx * a[0] + nz * a[1];
  let best = maxE;
  // đường/hè/ngõ + vùng cấm trên raster (bước 0,25 m, mẫu dọc cạnh 0,4 m)
  for (let t = 0.15; t < L - 0.1 && best > 0; t += 0.4) {
    const px = a[0] + ex * t, pz = a[1] + ez * t;
    for (let s = 0.25; s <= best + 0.25; s += 0.25) {
      const x = px + nx * s, z = pz + nz * s, i = ri(x), j = ri(z);
      if (i < 0 || j < 0 || i >= RN || j >= RN) { best = Math.min(best, s - 0.25); break; }
      const o = j * RN + i, v = ROADM[o];
      if (v === 2 || v === 3 || OCC[o] === 3 || (syn && PMARG[o])) { best = Math.min(best, s - 0.25); break; }
    }
  }
  if (best <= 0.05) return 0;
  // nhà láng giềng: điểm chạm chính xác trong dải t ∈ (t0, t0+L), s ∈ [s0, s0+best]
  const sw = [a, c, [c[0] + nx * best, c[1] + nz * best], [a[0] + nx * best, a[1] + nz * best]];
  grid.query(bbox(sw), (j) => {
    if (j === bi || best <= 0) return;
    for (const q1 of clipStrip(B[j].pts, ex, ez, t0 + 0.05, t0 + L - 0.05)) {
      for (const q2 of clipStrip(q1, nx, nz, s0 - 0.03, s0 + best)) for (const p of q2) best = Math.min(best, Math.max(0, nx * p[0] + nz * p[1] - s0));
    }
  });
  return best;
}
{
  let nGrowE = 0, growE = 0;
  const cap = (b) => (b.synth ? 2.5 : 1.5);
  const ids = []; B.forEach((b, i) => { if (!b.hdRestore && b.rect && !b.civic && !b.big && !b.tallObs && b.area < 600) { ids.push(i); b.ext = [0, 0, 0, 0]; } });
  for (let round = 0; round < 5; round++) {
    for (const bi of ids) {
      const b = B[bi];
      for (let k = 0; k < 4; k++) {
        const room = cap(b) - b.ext[k]; if (room < 0.1) continue;
        const P = b.pts, a = P[k], c = P[(k + 1) % 4], L = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const W2 = Math.hypot(P[(k + 2) % 4][0] - c[0], P[(k + 2) % 4][1] - c[1]);   // bề đo theo hướng nở
        const dimCap = (L >= W2 ? 9 : 22) - W2;   // cạnh dài nở → bề ngắn ≤ 9 m; cạnh ngắn nở → bề dài ≤ 22 m
        const e = Math.min(0.5, room, dimCap, edgeReach(bi, k, Math.min(0.5, room, dimCap)) - 0.02);
        if (e < 0.1) continue;
        const nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;
        const Q = P.map((p, i) => (i === k || i === (k + 1) % 4 ? [p[0] + nx * e, p[1] + nz * e] : p));
        const r = rectOf(Q); if (!r) continue;
        const A = absArea(Q); growE += A - b.area;
        b.pts = Q; b.area = A; b.rect = r; b.ext[k] += e; b.grown2 = 1;
        grid.update(bi, (b.bb = bbox(Q)));
      }
    }
  }
  for (const bi of ids) if (B[bi].grown2) nGrowE++;
  ST.expanded = nGrowE; ST.expanded_m2 = Math.round(growE);
  lap(`nở chữ nhật lấp khe: ${nGrowE} nhà (+${Math.round(growE)} m²)`);
}
// ======================================================================================================
// 9b. KHÉP KHE giữa 2 nhà kề (cạnh song song ngược chiều, cách 3-80 cm, chồng ≥ 60% cạnh): dời cạnh của nhà "mềm"
//     (nhà sinh > nhà đã nới/vuông hoá/chia lô > nhà nhỏ hơn) chạm hẳn nhà kia. Không khép → tường chung (PARTY,
//     chỉ dựng phần trên edgeCover) sẽ để lộ khe nhìn xuyên vào trong nhà; phố thật nhà ống liền tường.
// ======================================================================================================
let nClose = 0;
{
  const soft = (b) => (b.synth ? 3 : b.grown || b.squared || b.lot || b.cell ? 2 : 1);
  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi], P = b.pts, n = P.length;
    if (b.hdRestore || b.civic || b.big) continue;
    for (let k = 0; k < n; k++) {
      const a = P[k], c = P[(k + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1.5) continue;
      const ex = (c[0] - a[0]) / L, ez = (c[1] - a[1]) / L, nx = -ez, nz = ex;
      let best = null;
      grid.query([Math.min(a[0], c[0]) - 1, Math.min(a[1], c[1]) - 1, Math.max(a[0], c[0]) + 1, Math.max(a[1], c[1]) + 1], (j) => {
        if (j === bi) return; const o = B[j], Q = o.pts;
        for (let m = 0; m < Q.length; m++) {
          const p = Q[m], q = Q[(m + 1) % Q.length], Lq = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Lq < 1.5) continue;
          if (((q[0] - p[0]) * ex + (q[1] - p[1]) * ez) / Lq > -0.995) continue;
          const dp = (p[0] - a[0]) * nx + (p[1] - a[1]) * nz, dq = (q[0] - a[0]) * nx + (q[1] - a[1]) * nz;
          const g = (dp + dq) / 2; if (g < 0.03 || g > 0.8 || Math.abs(dp - dq) > 0.1) continue;
          let t0 = (p[0] - a[0]) * ex + (p[1] - a[1]) * ez, t1 = (q[0] - a[0]) * ex + (q[1] - a[1]) * ez; if (t0 > t1) [t0, t1] = [t1, t0];
          const ov = Math.min(L, t1) - Math.max(0, t0); if (ov < 0.6 * L) continue;
          if (!best || g < best.g) best = { j, g };
        }
      });
      if (!best) continue;
      const o = B[best.j];
      const mine = soft(b) > soft(o) || (soft(b) === soft(o) && (b.area < o.area || (b.area === o.area && bi > best.j)));
      if (!mine) continue;
      const g = best.g;
      const quad = outward([a, c, [c[0] + nx * g, c[1] + nz * g], [a[0] + nx * g, a[1] + nz * g]]);
      if (!sweepFree(quad, bi, { corr: true, zones: true, ignore: new Set([best.j]) })) continue;
      // khe mỏng (< 24 cm) lọt lưới lấy mẫu của sweepFree → dò thêm dọc đường giữa khe
      let third = false;
      for (let t = 0.1; t < L - 0.05 && !third; t += 0.25) {
        const qx = a[0] + ex * t + nx * g / 2, qz = a[1] + ez * t + nz * g / 2;
        grid.query([qx, qz, qx, qz], (j) => { if (!third && j !== bi && j !== best.j && pointInPoly(B[j].pts, qx, qz)) third = true; });
      }
      if (third) continue;
      const Q2 = P.map((p, i) => (i === k || i === (k + 1) % n ? [p[0] + nx * g, p[1] + nz * g] : p));
      if (!isSimple(Q2) || signedArea(Q2) >= 0) continue;
      b.pts = Q2; b.area = absArea(Q2); b.closed = 1; nClose++;
      grid.update(bi, (b.bb = bbox(Q2)));
      if (b.rect) { const r = rectOf(Q2); b.rect = r; }
    }
  }
}
ST.gaps_closed = nClose;
lap(`khép khe nhà kề: ${nClose}`);
lap(`chữ nhật: ${nRect}/${B.length}`);

// ======================================================================================================
// 9c. CHỒNG LẤN CÒN SÓT (> 1 m²: dữ liệu nguồn chồng, chữ nhật hoá ±35 cm…): cắt nhà "mềm" theo cạnh nhà kia;
//     nhà sinh không cắt sạch được thì bỏ. Mái 2 nhà chồng cùng độ cao sẽ nhấp nháy (z-fight) khi nhìn từ trên.
// ======================================================================================================
{
  let nFix = 0, nDrop = 0;
  const soft = (b) => (b.synth ? 3 : b.grown || b.squared || b.lot || b.cell ? 2 : 1);
  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi]; if (b.dead) continue;
    grid.query(b.bb, (j) => {
      if (j <= bi || b.dead) return; const o = B[j]; if (o.dead) return;
      const ov = overlapArea(b.pts, o.pts, 0.25); if (ov < 1) return;
      const [hard, sf, si] = soft(b) > soft(o) || (soft(b) === soft(o) && b.area < o.area) ? [o, b, bi] : [b, o, j];
      let best = null;
      const P = hard.pts;
      for (let k = 0; k < P.length; k++) {
        const a = P[k], c = P[(k + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.8) continue;
        const nx = -(c[1] - a[1]) / L, nz = (c[0] - a[0]) / L;
        for (const q of clipHalf(sf.pts, nx, nz, nx * a[0] + nz * a[1])) {
          const Q = outward(cleanPoly(q)); if (Q.length < 3) continue;
          const A = absArea(Q); if (best && A <= best.A) continue;
          if (overlapArea(hard.pts, Q, 0.25) > 0.3) continue;
          best = { Q, A };
        }
      }
      if (best && (best.A > 0.6 * sf.area || !sf.synth)) {
        setRectOrPoly(sf, best.Q); sf.ovcut = 1; nFix++;
        grid.update(si, (sf.bb = bbox(sf.pts)));
      } else if (sf.synth) { sf.dead = 'overlap'; nDrop++; grid.remove(si); }
    });
  }
  B = B.filter((b) => !b.dead);
  grid = rebuildGrid();
  ST.overlap_fixed = nFix; ST.overlap_dropped = nDrop;
  lap(`chồng lấn: cắt ${nFix}, bỏ ${nDrop} nhà sinh`);
}
// ======================================================================================================
// 9d. KIỂM HỢP LỆ lần cuối (sau mọi phép cắt/nở/khép): đa giác đơn, tường-ra-ngoài, ≥ 6 m², bề hẹp nhất ≥ 1,2 m.
//     Hỏng thì làm sạch đỉnh (cleanPoly) rồi kiểm lại; vẫn hỏng → bỏ (thống kê drop_invalid). Renderer (WP2) và lưới
//     va chạm giả định mọi footprint hợp lệ — 1 đa giác răng cưa diện tích 0 từng lọt ra từ clipHalf.
// ======================================================================================================
// 9d-0. CHỐT HÀNH LANG PHỐ lần cuối: không nhà nào (thật hay sinh) được lấn > 0,3 m vào lòng + vỉa hè (facadeLine) của
//     phố p/s/t/r — tính cả "mũ tròn" ở đỉnh gãy GIỮA polyline (góc ngoài chỗ phố bẻ hướng; corridorClip bước 3 chỉ xét
//     dải t∈[0,1] nên sót footprint gốc ở khúc cua, vd GG (−70,581)) và ở chỗ nối 2 way. Đầu CỤT thật / đầu chạm ngang
//     phố khác không có mũ (game không vẽ vỉa vòng qua đầu phố; phố kia tự có hành lang). Lấn > 0,2 m (chừa 0,1 m làm tròn) → cắt nửa mặt phẳng tại facadeLine (tiếp tuyến mũ ở khúc
//     cua); còn lấn / mất > 50% → bỏ.
// đầu polyline NỐI TIẾP một phố khác (đầu mút trùng ≤ 1 m: OSM tách way tại nút) cũng là khúc gãy → có mũ
const ENDCAP = ROADS_DT.map((r, ri) => [0, r.pts.length - 1].map((e) => ROADS_DT.some((o, rj) => rj !== ri &&
  [o.pts[0], o.pts[o.pts.length - 1]].some((q) => Math.hypot(q[0] - r.pts[e][0], q[1] - r.pts[e][1]) < 1))));
function capDist(s, x, z) {
  const t = (x - s.ax) * s.ux + (z - s.az) * s.uz;
  if (t >= 0 && t <= s.L) return Math.abs((x - s.ax) * s.nx + (z - s.az) * s.nz);
  const nPts = ROADS_DT[s.ri].pts.length;
  if (t < 0) return s.k > 0 || ENDCAP[s.ri][0] ? Math.hypot(x - s.ax, z - s.az) : Infinity;
  return s.k + 2 < nPts || ENDCAP[s.ri][1] ? Math.hypot(x - s.bx, z - s.bz) : Infinity;
}
function streetIntrusion(P, real = false, owner = null) {
  const bb = bbox(P); let worst = null;
  const S = [];
  for (let k = 0; k < P.length; k++) {
    const a = P[k], c = P[(k + 1) % P.length], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 0.5));
    for (let m = 0; m < n; m++) S.push([a[0] + ((c[0] - a[0]) * m) / n, a[1] + ((c[1] - a[1]) * m) / n]);
  }
  segGrid.query([bb[0] - 1, bb[1] - 1, bb[2] + 1, bb[3] + 1], (i) => {
    const s = SEGS[i]; if (!'pstr'.includes(s.c)) return;
    for (const [x, z] of S) { const pen = (real ? realFacade(owner || {}, s) : s.fl) - capDist(s, x, z); if (pen > 0.2 && (!worst || pen > worst.pen)) worst = { s, x, z, pen }; }   // 0,2: chừa 0,1 m cho làm tròn
    // phố đâm xuyên giữa nhà (không mẫu biên nào gần): kiểm điểm giữa đoạn
    if (!worst && pointInPoly(P, (s.ax + s.bx) / 2, (s.az + s.bz) / 2)) worst = { s, x: (s.ax + s.bx) / 2, z: (s.az + s.bz) / 2, pen: s.fl };
  });
  return worst;
}
function streetGuard(b) {
  const A0 = b.area;
  for (let pass = 0; pass < 4; pass++) {
    const w = streetIntrusion(b.pts, !b.synth, b); if (!w) return true;
    const s = w.s, P = b.pts, [cx, cz] = centroid(P);
    const t = (w.x - s.ax) * s.ux + (w.z - s.az) * s.uz;
    let nx, nz, qx, qz;
    if (t >= 0 && t <= s.L) { const sg = (cx - s.ax) * s.nx + (cz - s.az) * s.nz >= 0 ? 1 : -1; nx = sg * s.nx; nz = sg * s.nz; qx = s.ax; qz = s.az; }
    else {
      [qx, qz] = t < 0 ? [s.ax, s.az] : [s.bx, s.bz];
      let dx = w.x - qx, dz = w.z - qz, L = Math.hypot(dx, dz);
      if (L < 0.3) { dx = cx - qx; dz = cz - qz; L = Math.hypot(dx, dz) || 1; }
      nx = dx / L; nz = dz / L;
    }
    const parts = clipHalf(P, nx, nz, nx * qx + nz * qz + (b.synth ? s.fl : realFacade(b, s))).map((q) => outward(cleanPoly(q))).filter((q) => q.length >= 3);
    parts.sort((p, q) => absArea(q) - absArea(p));
    if (!parts.length || absArea(parts[0]) < Math.max(8, 0.5 * A0)) return false;
    setRectOrPoly(b, parts[0]); b.guard = 1;
  }
  return !streetIntrusion(b.pts, !b.synth, b);
}
// Camera pano: nhà SINH cách ≥ 3 m (SPEC), nhà thật ≥ 1 m (nới/kéo/nở không được trùm lên camera; nhà thật GỐC chứa
// camera mà cắt mất > 50% thì giữ nguyên — WP2 deadPano xử lý). Cắt nửa mặt phẳng vuông góc hướng camera → nhà.
function nearestOnPoly(P, x, z) {
  let best = null, bd = Infinity;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], c = P[(i + 1) % P.length], dx = c[0] - a[0], dz = c[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(qx - x, qz - z);
    if (d < bd) { bd = d; best = [qx, qz]; }
  }
  return best;
}
// Đợt 3 W3-A: nhà SINH ≥ 6 m (SYN_CAM), nhà thật đã sửa ≥ 3 m (trước 3 / 1 m). Nhà thật mà cắt mất > 50% → giữ nguyên hình
// gốc (camera đứng sát nhà thật = thật).
function camGuard(b) {
  const need = (b.synth ? SYN_CAM : 3) + 0.1, P0 = b.pts, A0 = b.area, R0 = b.rect;   // +0,1 m cho làm tròn toạ độ
  for (let pass = 0; pass < 3; pass++) {
    const P = b.pts, bb = bbox(P); let hit = null;
    camGrid.query([bb[0] - need, bb[1] - need, bb[2] + need, bb[3] + need], (i) => {
      const [x, z] = PANO_CAM[i], inside = pointInPoly(P, x, z), d = inside ? -1 : polyEdgeDist(P, x, z);
      const ni = b.synth ? camNeed(i) + 0.1 : need;   // W5-D: camera trong ngõ hẹp → nhà sinh chỉ cần ≥ NARROW_CAM
      if (d < ni - 0.05 && (!hit || d < hit.d)) hit = { x, z, d, inside, ni };
    });
    if (!hit) return true;
    let [tx, tz] = hit.inside ? centroid(P) : nearestOnPoly(P, hit.x, hit.z);
    let L = Math.hypot(tx - hit.x, tz - hit.z);
    if (L < 0.05) { [tx, tz] = centroid(P); L = Math.hypot(tx - hit.x, tz - hit.z) || 1; }
    const nx = (tx - hit.x) / L, nz = (tz - hit.z) / L;
    const parts = clipHalf(P, nx, nz, nx * hit.x + nz * hit.z + hit.ni).map((q) => outward(cleanPoly(q))).filter((q) => q.length >= 3);
    parts.sort((p, q) => absArea(q) - absArea(p));
    if (!parts.length || absArea(parts[0]) < Math.max(8, 0.5 * A0)) {
      if (b.synth) return false;
      b.pts = P0; b.area = A0; b.rect = R0; return true;
    }
    setRectOrPoly(b, parts[0]); b.guard = 1;
  }
  return true;
}
{
  let nG = 0, nGD = 0, nC = 0, nCD = 0;
  for (const b of B) {
    const was = b.guard;
    if (!streetGuard(b)) { b.dead = 'street'; nGD++; continue; }
    if (b.guard && !was) nG++;
    const P1 = b.pts;
    if (!camGuard(b)) { b.dead = 'cam'; nCD++; continue; }
    if (b.pts !== P1) nC++;
    // nhà SINH cách địa danh ≥ 3 m (lưới mẫu 0,4 m / raster 0,5 m ở các bước trước để lọt vài nhà 2,9 m) → bỏ
    if (b.synth) {
      const bb = bbox(b.pts);
      if (LM_POLYS.some((o) => !(o.bb[0] > bb[2] + 3.1 || o.bb[2] < bb[0] - 3.1 || o.bb[1] > bb[3] + 3.1 || o.bb[3] < bb[1] - 3.1) && polyDist(b.pts, o.p) < 3.1)) { b.dead = 'lm'; stat('lm_guard_drop'); continue; }
    }
  }
  B = B.filter((b) => !b.dead);
  grid = rebuildGrid();
  ST.street_guard_clip = nG; ST.street_guard_drop = nGD; ST.cam_guard_clip = nC; ST.cam_guard_drop = nCD;
  lap(`chốt hành lang phố: cắt ${nG}, bỏ ${nGD}; camera pano: cắt ${nC}, bỏ ${nCD}`);
}
// 9c2. TƯỜNG MỎ NEO Hải quân (js/anchorwalls.js — CÙNG đường khớp world.js dựng): không nhà nào (thật/sinh) đứng TRƯỚC tường.
//      Review W3-A r2: nhà thật nay cắt theo flR (≤ mặt tiền cấp) → khối nhà trong khuôn viên (Overture lệch 1-2 m) nhô ra trước
//      tường đã đẩy lùi sau mặt tiền theo phố (pano_224 h180/h270 dãy nhà ống biển quán che tường mỏ neo; ảnh thật: vỉa caro →
//      tường → nhà công sở PHÍA SAU). Cắt nửa mặt phẳng sau tâm tường + nửa bề dày + 0,3 m (chỉ nhà có tâm chiếu vào đoạn ±1 m,
//      tâm cách tường ≤ 8 m phía phố — phía bên kia phố không bị đụng); còn < 8 m² → bỏ. Nhà TRONG khuôn viên (sau tường ≤ 30 m
//      hoặc tâm trong CB1) `cbIn`: không mặt tiền buôn bán, nhà ống/cũ → công sở CIVIC (ảnh 224/225 h270: công sở vàng sau tường;
//      footprint Overture ở đây từng ra dãy nhà ống biển quán nhô trên đỉnh tường).
{
  const WS = cbWallSegments(ROADS_DT), M = CB_WALL_TH / 2 + 0.3;
  let nClip = 0, nDrop = 0, nBehind = 0;
  for (const b of B) {
    let bb = bbox(b.pts);
    { const [cx, cz] = centroid(b.pts); if (pointInPoly(CB1, cx, cz)) b.cbIn = 1; }
    for (const w of WS) {
      if (bb[0] > Math.max(w.ax, w.bx) + 30 || bb[2] < Math.min(w.ax, w.bx) - 30 || bb[1] > Math.max(w.az, w.bz) + 30 || bb[3] < Math.min(w.az, w.bz) - 30) continue;
      const [cx, cz] = centroid(b.pts);
      const t = (cx - w.ax) * w.ux + (cz - w.az) * w.uz; if (t < -1 || t > w.L + 1) continue;
      const c0 = w.ax * w.nx + w.az * w.nz + M;   // giữ n·p ≥ c0 (phía khuôn viên)
      const dc = cx * w.nx + cz * w.nz - c0; if (dc < -8 || dc > 40) continue;
      if (dc >= -0.5 && dc <= 30) b.cbIn = 1;
      const minD = Math.min(...b.pts.map(([x, z]) => x * w.nx + z * w.nz - c0));
      if (minD >= -0.05) continue;
      const parts = clipHalf(b.pts, w.nx, w.nz, c0).map((q) => outward(cleanPoly(q))).filter((q) => q.length >= 3);
      parts.sort((p, q) => absArea(q) - absArea(p));
      if (!parts.length || absArea(parts[0]) < 8) { b.dead = 'cbwall'; nDrop++; break; }
      setRectOrPoly(b, parts[0]); b.guard = 1; nClip++; bb = bbox(b.pts);
    }
    if (b.cbIn && !b.dead) nBehind++;
  }
  B = B.filter((b) => !b.dead);
  grid = rebuildGrid();
  ST.cbwall_clip = nClip; ST.cbwall_drop = nDrop; ST.cbwall_in = nBehind;
  lap(`tường mỏ neo Hải quân: cắt ${nClip}, bỏ ${nDrop}, trong khuôn viên ${nBehind}`);
}
// 9c3. TẦM NHÌN THÔNG THEO ẢNH (Đợt 6 W6-A): tools/pano_loop/sightline_open.json (tools/gen_sightline.mjs ← audit/sightline_v1:
//      đầu dò tia tools/qa/pano_blockers.mjs thấy nhà game chắn < 8 m giữa khung, DeepSeek vision + Opus xem ảnh: ảnh Street View
//      THÔNG — ngõ đi tiếp, dải dạo ven sông, lô trống/công trường, sân, ngã tư). Hình quạt từ camera theo la bàn h, ±SL_HALF,
//      bán kính `clear`: nhà SINH chạm quạt → bỏ; nhà THẬT (Overture lệch/ML nhận nhầm/kéo mặt tiền) → cắt theo nửa mặt phẳng giữ
//      PHẦN LỚN NHẤT trong 3 cách (sau vòng cung bán kính clear ⟂ hướng nhìn | ngoài cạnh trái quạt | ngoài cạnh phải quạt);
//      còn < max(8 m², 30 %) → bỏ. Không đụng nhà ô dựng tay / địa danh (không thuộc RB).
{
  const SL_HALF = 14 * Math.PI / 180;
  let SL = [];
  try { SL = JSON.parse(fs.readFileSync(new URL('./pano_loop/sightline_open.json', import.meta.url), 'utf8')).views; }
  catch (e) { missingInput('pano_loop/sightline_open.json', 'bỏ bước tầm nhìn thông theo ảnh', e); }
  // tia (cx,cz)+t·(dx,dz) cắt đa giác: t nhỏ nhất > 0 (Infinity nếu không)
  const rayPoly = (P, cx, cz, dx, dz) => {
    let best = Infinity;
    for (let k = 0; k < P.length; k++) {
      const [ax, az] = P[k], [bx, bz] = P[(k + 1) % P.length], ex = bx - ax, ez = bz - az, den = dx * ez - dz * ex;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((ax - cx) * ez - (az - cz) * ex) / den, u = ((ax - cx) * dz - (az - cz) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1 && t < best) best = t;
    }
    return best;
  };
  const inSector = (P, cx, cz, h, R) => {
    if (pointInPoly(P, cx, cz)) return true;
    for (let a = -SL_HALF; a <= SL_HALF + 1e-9; a += SL_HALF / 14) if (rayPoly(P, cx, cz, Math.sin(h + a), -Math.cos(h + a)) <= R) return true;
    return P.some(([x, z]) => { const L = Math.hypot(x - cx, z - cz); if (L > R || L < 1e-6) return L < 1e-6; let da = Math.atan2(x - cx, -(z - cz)) - h; da = Math.atan2(Math.sin(da), Math.cos(da)); return Math.abs(da) <= SL_HALF; });
  };
  let nDrop = 0, nClip = 0, nHit = 0, nHoard = 0, nBank = 0, nBankFar = 0; const bankList = [];
  for (const s of SL) {
    const h = s.h * Math.PI / 180, R = s.clear, dx = Math.sin(h), dz = -Math.cos(h);
    const q = [s.x - R - 1, s.z - R - 1, s.x + R + 1, s.z + R + 1];
    const cand = [];
    grid.query(q, (j) => { const b = B[j]; if (!b.dead && inSector(b.pts, s.x, s.z, h, R)) cand.push(b); });
    // ảnh thật thấy NƯỚC (dải dạo ven sông): mọi nhà ML (không OSM) trong 40 m quanh camera đứng trên DẢI BỜ giữa phố và sông
    // (luật bankStrip, bỏ điều kiện chạm nước) cũng bỏ — lượt 1 còn sót nhà ngoài quạt ở 204 h270 / 211 h045 (ảnh: dải dạo trống)
    // CÙNG BỜ với camera (phản biện Đợt 6 W6A-WATER-BANK, 21/10/2026): đoạn camera → tâm nhà không được cắt qua mặt nước (lấy mẫu
    // 1 m, waterSD < 0) — sông Tam Bạc/Lạch Tray hẹp, nhà bờ BÊN KIA trong 40 m không phải dải dạo ảnh đang thấy. Danh sách bỏ ghi vào
    // RB_META.stats.sight_bank_list (soát lại trên ảnh ghép), số nhà bờ kia được tha: sight_bank_far.
    if (s.ground === 'water') grid.query([s.x - 40, s.z - 40, s.x + 40, s.z + 40], (j) => {
      const b = B[j]; if (b.dead || b.src === 'OSM' || cand.includes(b)) return;
      const [cx, cz] = centroid(b.pts), L = Math.hypot(cx - s.x, cz - s.z); if (L > 40) return;
      if (!bankStrip(b.pts, false)) return;
      for (let t = 0; t <= L; t += 1) if (waterSD(s.x + (cx - s.x) * t / L, s.z + (cz - s.z) * t / L) < 0) { nBankFar++; return; }
      b.dead = 'sight'; nDrop++; nBank++; bankList.push([s.id || '', Math.round(cx * 10) / 10, Math.round(cz * 10) / 10]);
    });
    if (cand.length) nHit++;
    for (const b of cand) {
      if (b.synth) {
        b.dead = 'sight'; nDrop++;
        // ảnh thật thấy RÀO/BẠT QUÂY công trường-lô trống ở đây (s.hoard, Opus xem ảnh) → rào tôn (WALL.HOARD, màu 8 như lô trống bước 7) dọc cạnh nhà sinh nhìn về
        // camera (≥ 3,5 m như tường bước 7); thứ tự a→b để phía TRONG lô ở pháp tuyến trái (−uz, ux) như WallSet mong đợi
        if (s.hoard) {
          const P = b.pts, [cx, cz] = centroid(P); let e = null;
          for (let k = 0; k < P.length; k++) {
            const a = P[k], c = P[(k + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 2) continue;
            const d = segDist(s.x, s.z, a[0], a[1], c[0], c[1]);
            const mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2, nx = (cx - mx), nz = (cz - mz);
            if ((s.x - mx) * nx + (s.z - mz) * nz >= 0) continue;   // cạnh không nhìn về camera
            if (!e || d < e.d) e = { a, c, d };
          }
          if (e && e.d >= 3.5) {
            let [a, c] = [e.a, e.c]; const ux = c[0] - a[0], uz = c[1] - a[1];
            if ((-uz) * (cx - a[0]) + ux * (cz - a[1]) < 0) [a, c] = [c, a];
            PWALLS.add(WALL.HOARD, 8, a.slice(), c.slice(), `sight|${s.id}|${nHoard}`, null, 1); nHoard++;
          }
        }
        continue;
      }
      // ảnh thật thấy MẶT NƯỚC ở dải giữa (dải dạo ven sông Tam Bạc 204/206/211): nhà ML đứng giữa camera và sông là nhận nhầm
      // (mái bạt/ki-ốt/cây) — cắt quạt để lại mẩu nhà trên dải dạo (lượt 1: 204 h270, 211 h045) → bỏ cả nhà (trừ OSM)
      if (s.ground === 'water' && b.src !== 'OSM') { b.dead = 'sight'; nDrop++; continue; }
      const A0 = b.area, opts = [[dx, dz, dx * s.x + dz * s.z + R]];
      for (const sg of [-1, 1]) {   // cạnh quạt h ± SL_HALF; pháp tuyến hướng RA NGOÀI quạt, giữ phía đó (+0,2 m)
        const ex = Math.sin(h + sg * SL_HALF), ez = -Math.cos(h + sg * SL_HALF);
        let nx = -ez, nz = ex; if (nx * dx + nz * dz > 0) { nx = -nx; nz = -nz; }
        opts.push([nx, nz, nx * s.x + nz * s.z + 0.2]);
      }
      let best = null;
      for (const [nx, nz, c] of opts) {
        const parts = clipHalf(b.pts, nx, nz, c).map((Q) => outward(cleanPoly(Q))).filter((Q) => Q.length >= 3);
        for (const Q of parts) if (!best || absArea(Q) > absArea(best)) best = Q;
      }
      if (!best || absArea(best) < Math.max(8, 0.3 * A0)) { b.dead = 'sight'; nDrop++; continue; }
      setRectOrPoly(b, best); b.guard = 1; nClip++;
    }
  }
  B = B.filter((b) => !b.dead);
  grid = rebuildGrid();
  ST.sight_views = SL.length; ST.sight_hit = nHit; ST.sight_clip = nClip; ST.sight_drop = nDrop; ST.sight_hoard = nHoard; ST.sight_bank = nBank; ST.sight_bank_far = nBankFar; ST.sight_bank_list = bankList;
  lap(`tầm nhìn thông theo ảnh: ${nHit}/${SL.length} view chạm nhà — cắt ${nClip}, bỏ ${nDrop} (dải bờ ${nBank}), rào tôn ${nHoard}`);
}
// 9d. KIỂM HỢP LỆ trên TOẠ ĐỘ ĐÃ LÀM TRÒN như file (đa giác: lưới 0,1 m; chữ nhật: x0/z0 0,1 m, góc u16, w/d cm — y hệt
//     encodeRB/decodeRB): làm tròn → bỏ đỉnh gai (2 cạnh kề quay ngược > 162°) → cleanPoly → đơn CHẶT (strictSimple),
//     tường-ra-ngoài, ≥ 6 m², bề hẹp nhất ≥ 1,2 m; hỏng → bỏ (drop_invalid). Kiểm trên số thực rồi làm tròn ở encode từng
//     để lọt 7 đa giác tự cắt (gai 1,7 m, vòng gập 8-10 cm). Các bước 10-12 (mặt tiền, tường chung) chạy trên toạ độ này.
{
  let nInv = 0;
  const q10 = (v) => Math.round(v * 10) / 10, TAU = 2 * Math.PI;
  for (const b of B) {
    if (b.rect) {
      const r = b.rect;
      let a = r.ang % TAU; if (a < 0) a += TAU;
      const ang = ((Math.round((a / TAU) * 65536) & 0xffff) * TAU) / 65536;
      const x0 = q10(r.x0), z0 = q10(r.z0), w = Math.round(r.w * 100) / 100, d = Math.round(r.d * 100) / 100;
      if (Math.min(w, d) < 1.2 || w * d < 6) { b.dead = 'invalid'; nInv++; stat('inv_rect'); continue; }   // mảnh vụn / lát mỏng (vách 0,5 m)
      const ca = Math.cos(ang), sa = Math.sin(ang);
      b.rect = { x0, z0, ang, w, d };
      b.pts = [[x0, z0], [x0 + w * ca, z0 + w * sa], [x0 + w * ca + d * sa, z0 + w * sa - d * ca], [x0 + d * sa, z0 - d * ca]];
      b.area = w * d;
      continue;
    }
    const P = outward(cleanPoly(despike(cleanPoly(b.pts.map(([x, z]) => [q10(x), q10(z)]), 0.05, 0.02)), 0.05, 0.02));
    const mr = P.length >= 3 ? minRect(P) : null;
    if (P.length < 3 || !strictSimple(P) || signedArea(P) >= 0 || absArea(P) < 6 || !mr || mr.d < 1.2) {
      stat(P.length < 3 ? 'inv_few' : !strictSimple(P) ? (isSimple(P) ? 'inv_spike_touch' : 'inv_cross') : absArea(P) < 6 ? 'inv_small' : 'inv_thin' + (b.synth ? '_syn' : b.parent ? '_piece' : '_raw'));
      b.dead = 'invalid'; nInv++; if (DUMP) INVDBG.push([b.id, b.src, b.synth ? 1 : 0, P]); continue;
    }
    b.pts = P; b.area = absArea(P);
  }
  B = B.filter((b) => !b.dead);
  grid = rebuildGrid();
  ST.drop_invalid = nInv;
  lap(`kiểm hợp lệ (toạ độ làm tròn): bỏ ${nInv}`);
}
// độ phủ THẬT cuối cùng (raster không nới — số nới 0,3 m ở bước 8 chỉ để đặt nhà an toàn, phóng đại độ phủ)
function exactCoverage(onlyReal) {
  for (let o = 0; o < RN * RN; o++) if (OCC[o] === 1 || OCC[o] === 4) OCC[o] = 0;
  for (const b of B) if (!onlyReal || !b.synth) fillPoly(b.pts, b.synth ? 4 : 1);
  for (const k of blocks) { k.nReal = 0; k.nSyn = 0; k.nFree = 0; }
  for (let o = 0; o < RN * RN; o++) {
    const l = LAB[o]; if (l < 0) continue; const k = blocks[l], v = OCC[o];
    if (v === 1) k.nReal++; else if (v === 4) k.nSyn++; else if (v === 0 && !PMARG[o]) k.nFree++;
  }
}
{ // độ phủ của footprint Overture gốc trên cùng lưới ô phố
  for (let o = 0; o < RN * RN; o++) if (OCC[o] === 1 || OCC[o] === 4) OCC[o] = 0;
  for (const P of RAW0) fillPoly(P, 1);
  let nb = 0, nf = 0;
  for (let o = 0; o < RN * RN; o++) { const l = LAB[o]; if (l < 0) continue; const k = blocks[l]; if (k.nReal + k.nSyn + k.nFree < 400) continue; if (OCC[o] === 1) nb++; else if (isFree(o)) nf++; }
  ST.coverage_overture_raw = +(100 * nb / Math.max(1, nb + nf)).toFixed(1);
  console.log('  phủ mái ô phố (Overture gốc) %:', ST.coverage_overture_raw);
}
exactCoverage(false);
console.log('  phủ mái ô phố THẬT (cuối) %:', coverage('final'), '— trong đó nhà thật', ST.coverage_real_final + '%');
// ------------------------------------------------------------------------------------------------------
// 9e. W6-C PHỦ QUYẾT NHÀ SINH THEO ẢNH THẬT (audit/facade_fp.json v2 — đọc 4.385 ảnh Street View, đề r3): nhà SINH là vật
//     ĐẦU TIÊN tia camera pano chạm (2–45 m) mà ảnh CÙNG hướng thấy đất trống/bãi/công trường/vườn/nước/rào tôn, hoặc chỉ thấy
//     nhà XA hơn hẳn (nhìn xuyên), hoặc tường/cổng sát mà không nhà gần — ≥ 60% tia phản bác, ≥ 2 tia phản bác mạnh, tia ủng hộ
//     ≤ max(2, 15%) ⇒ bỏ lô SINH (tools/gen_facade_fp.mjs photoContra). Ví dụ pano_015 h045 (bãi gạch vụn Hoàng Diệu → khối
//     be 2 T), pano_057 h000 (rào tôn đỏ + quán cóc → nhà vàng 2 T), pano_272 h315 (cổng sắt + sân → tường vàng 2 T sát hè).
//     Chạy SAU 9d (hình học cuối), TRƯỚC mặt tiền/vân tay/thuộc tính/cạnh chung — chỉ XOÁ, không đổi hình nhà khác.
// ------------------------------------------------------------------------------------------------------
const PHOTO_VETO = [];
// pano_338 h000: ảnh = ngã ba rộng hàng cây, biệt thự trắng sau cây + ki-ốt ngân hàng 1 T; game từng dựng khối SINH 4 T (lõi ô,
// rb17983 bản 8a6f18a) ngay giữa khung
const PHOTO_VETO_HAND = [{ view: 'pano_338_h000', at: [499.3, -266.8], r: 4 }];
{
  const F2 = loadFacadeFP();
  const cand = new Set(); B.forEach((b, i) => { if (b.synth) cand.add(i); });
  const R = photoContra(B.map((b) => b.pts), cand, F2);
  if (R) {
    for (const [bi, r] of [...R.res.entries()].sort((p, q) => p[0] - q[0])) {
      if (!R.veto(r)) continue;
      const b = B[bi]; b.dead = true; stat('photo_veto_synth');
      const [cx, cz] = centroid(b.pts);
      PHOTO_VETO.push({ id: b.id, c: [+cx.toFixed(1), +cz.toFixed(1)], area: Math.round(absArea(b.pts)), rays: r.rays, contra: r.contra, why: r.why,
        views: [...r.views].map((k) => F2.panos[Math.floor(k / 1000)][0] + '_h' + String(k % 1000).padStart(3, '0')) });
    }
    ST.photo_seen_synth = R.res.size;
    // (21/10/2026, dải vườn hoa trung tâm) phủ quyết TAY theo ảnh đã kiểm mắt — nhà SINH có tâm trong r m quanh điểm: tia
    // photoContra không tới (camera cách lô ~25 m sau hàng cây), panoOpenVeto không bắn (chữ audit không tả "mặt thoáng")
    for (const v of PHOTO_VETO_HAND) for (const b of B) {
      if (b.dead || !b.synth) continue; const [cx, cz] = centroid(b.pts);
      if (Math.hypot(cx - v.at[0], cz - v.at[1]) >= v.r) continue;
      b.dead = true; stat('photo_veto_hand');
      PHOTO_VETO.push({ id: b.id, c: [+cx.toFixed(1), +cz.toFixed(1)], area: Math.round(absArea(b.pts)), why: 'hand', views: [v.view] });
    }
    B = B.filter((b) => !b.dead);
    grid = rebuildGrid();
    exactCoverage(false);
  } else ST.photo_veto_skipped = 1;
  lap(`phủ quyết nhà SINH theo ảnh: ${PHOTO_VETO.length} lô (thấy ${ST.photo_seen_synth || 0})`);
}
// ------------------------------------------------------------------------------------------------------
// 9e2. W7-A (A3c, 22/10/2026) PHỦ QUYẾT NHÀ THẬT theo ảnh: footprint Overture/ML (không tên OSM, không công trình/địa danh/
//      khuôn viên neo, không có số tầng nguồn) mà KHÔNG quan sát nhà nào trong ảnh gán vào (mapFacadeFP) và tia camera ≤ 32 m
//      chạm nó thấy ĐẤT MỞ (đất trống/bãi/công viên/quảng trường/nước/kè/sân — KHÔNG tính tường/rào/tôn) từ ≥ 2 pano, ≥ 60 %
//      tia, 0 tia có nhà ⇒ bỏ (gen_facade_fp.photoVetoReal). ≤ 600 m² (khối lớn hơn chỉ ghi để duyệt), trần 150 nhà.
//      Danh sách: --dump x.json → x_realveto.json (Opus duyệt trên ảnh ghép REAL|GAME, KNOWLEDGE §10).
// ------------------------------------------------------------------------------------------------------
const REAL_VETO = [], REALVETO_ALL = [];
{
  const F2 = loadFacadeFP();
  if (F2 && F2.v >= 2) {
    const polys = B.map((b) => b.pts);
    // (KHÔNG loại nhà mà mapFacadeFP gán quan sát: tia tới lô trống CHẠM footprint ma trước ⇒ quan sát nhà PHÍA SAU lô được gán
    // nhầm cho nó — lọc đó bỏ 3.224/3.332 ứng viên; thay bằng tia ỦNG HỘ hợp độ sâu của photoVetoReal)
    const cand = new Set();
    B.forEach((b, i) => {
      if (b.synth || b.civic || b.cbIn || b.tallObs || b.nfl > 0 || b.hgt > 0 || (b.src === 'OSM' && b.name) || inLMc(b)) return;
      cand.add(i);
    });
    const R = photoVetoReal(polys, cand, F2);
    // ngưỡng ỦNG HỘ nới ≤ max(2, 10 % tia) (spec gốc: 0 tia) — pano_534 h045 (bãi sỏi trống bờ sông, game 3 nhà phố) có 2/24 tia
    // trùng mép quan sát nhà xa; mọi điều kiện khác giữ (≥ 2 pano, ≥ 4 tia đất mở, ≥ 60 %)
    // + 0 tia ủng hộ thì ≥ 2 VIEW (2 lần đọc ảnh độc lập, có thể cùng pano khác hướng — pano_534 h000/h045: 2 nhà ống trên bãi sỏi)
    const vetoR = (r) => r.open >= 4 && r.open / r.rays >= 0.6 && ((r.sup === 0 && r.views.size >= 2) || (r.sup <= Math.max(2, 0.1 * r.rays) && r.panos.size >= 2));
    const hits = [...R.res.entries()].filter(([, r]) => vetoR(r))
      .sort((p, q) => q[1].open / q[1].rays - p[1].open / p[1].rays || q[1].panos.size - p[1].panos.size || p[0] - q[0]);
    ST.real_veto_seen = R.res.size; ST.real_veto_hit = hits.length;
    if (DUMP) for (const [bi, r] of R.res) if (r.open > 0) REALVETO_ALL.push({ id: B[bi].id, c: centroid(B[bi].pts).map((v) => +v.toFixed(1)), area: Math.round(absArea(B[bi].pts)), rays: r.rays, sup: r.sup, open: r.open, other: r.other, panos: r.panos.size, views: [...r.views] });
    let n = 0;
    for (const [bi, r] of hits) {
      const b = B[bi], [cx, cz] = centroid(b.pts), area = Math.round(absArea(b.pts));
      const rec = { id: b.id, src: b.src, c: [+cx.toFixed(1), +cz.toFixed(1)], area, rays: r.rays, open: r.open, panos: r.panos.size,
        views: [...r.views].sort((x, y) => x - y).map((k) => F2.panos[Math.floor(k / 1000)][0] + '_h' + String(k % 1000).padStart(3, '0')) };
      if (area > 600 || n >= 150) { rec.kept = area > 600 ? 'big' : 'cap'; REAL_VETO.push(rec); continue; }
      b.dead = true; n++; REAL_VETO.push(rec);
    }
    ST.real_veto = n;
    if (n) { B = B.filter((b) => !b.dead); grid = rebuildGrid(); exactCoverage(false); }
  }
  lap(`phủ quyết nhà THẬT theo ảnh: ${ST.real_veto || 0} nhà (đủ điều kiện ${ST.real_veto_hit || 0}, thấy ${ST.real_veto_seen || 0})`);
}

// ======================================================================================================
// 10. MẶT TIỀN THẬT + PANO: cạnh mặt phố cuối, ghép quan sát pano (tầng/màu/kiểu) vào nhà
// ======================================================================================================
// cạnh mặt phố (p/s/t/r/w) cách facadeLine ≤ 1,5 m; cạnh nhìn ra ngõ h (≤ 2,5 m sau mép ngõ) cũng là mặt tiền
function frontOfAny(P, k, self) {
  const f = frontOf(P, k, self, 1.5); if (f) return f;
  const a = P[k], c = P[(k + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 1.2) return null;
  const ex = (c[0] - a[0]) / L, ez = (c[1] - a[1]) / L, nx = -ez, nz = ex, mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
  let best = null;
  segGrid.query([mx - 8, mz - 8, mx + 8, mz + 8], (i) => {
    const s = SEGS[i]; if (s.c !== 'h') return;
    if (Math.abs(ex * s.ux + ez * s.uz) < 0.85) return;
    const [t, v] = segLocal(s, mx, mz); if (t < -0.05 || t > 1.05) return;
    const sg = v >= 0 ? 1 : -1; if (nx * sg * s.nx + nz * sg * s.nz > -0.85) return;
    const d = sg * v - s.fl; if (d < -0.8 || d > 2.5) return;
    if (!best || d < best.d) best = { s, sg, d };
  });
  return best;
}
for (let bi = 0; bi < B.length; bi++) {
  const b = B[bi], P = b.pts;
  b.fronts = [];
  for (let k = 0; k < P.length; k++) { const f = frontOfAny(P, k, bi); if (f) b.fronts.push({ k, ...f }); }
  b.fronts.sort((p, q) => { const lp = Math.hypot(P[(p.k + 1) % P.length][0] - P[p.k][0], P[(p.k + 1) % P.length][1] - P[p.k][1]);
    const lq = Math.hypot(P[(q.k + 1) % P.length][0] - P[q.k][0], P[(q.k + 1) % P.length][1] - P[q.k][1]);
    const cr = (f) => 'pstrwh'.indexOf(f.s.c); return cr(p) - cr(q) || lq - lp; });
}
lap('mặt tiền cuối');
// quan sát pano → nhà: tia từ pano theo hướng la bàn, nhà đầu tiên chạm trong 2-36 m
const AUD = AUD0;
const OBS = [];   // {x,z (điểm chạm), floors, fr:[a,b]?, color, style, features, width, bi}
for (const p of AUD) {
  if (typeof p.X !== 'number') continue;
  for (const o of p.buildings || []) {
    // nhà tả "phía xa / ở xa / nền" KHÔNG phải nhà sát pano mà tia chạm đầu tiên → bỏ (từng gán 10-15 tầng cho nhà ống)
    if (/phía xa|ở xa|xa xa|nền xa|phía sau xa|đằng xa|xa hơn/.test(String(o.style || '').toLowerCase())) { stat('obs_far_skipped'); continue; }
    const h = ((+o.heading || 0) * Math.PI) / 180, dx = Math.sin(h), dz = -Math.cos(h);
    let hit = -1, hx = 0, hz = 0;
    for (let d = 2; d <= 26 && hit < 0; d += 0.5) { hx = p.X + dx * d; hz = p.Z + dz * d; hit = buildingAt(hx, hz); }   // nhà quan sát ~10-16 m
    const fl = +o.floors || 0;
    const m = String(o.style || '').match(/(\d+)\s*[-–]\s*(\d+)\s*tầng/);
    OBS.push({ px: p.X, pz: p.Z, x: hx, z: hz, floors: fl, fr: m ? [+m[1], +m[2]] : null, color: String(o.color || ''), style: String(o.style || ''),
      features: String(o.features || ''), width: +o.width_m || 0, bi: hit });
  }
}
const obsGrid = new Grid(40); OBS.forEach((o, i) => obsGrid.insert(i, [o.px, o.pz, o.px, o.pz]));
let nObsHit = 0;
for (const o of OBS) {
  if (o.bi < 0 || !o.floors || o.floors > 40) continue;
  const b = B[o.bi];
  // cao ốc (≥ 7 tầng) chỉ khớp nhà có footprint đủ lớn — nhà ống 4×15 m không thể là "tòa văn phòng 12 tầng"
  if (o.floors >= 7 && b.area < 250) { stat('obs_tall_small_skipped'); continue; }
  // W3-B (AUDIT3 HEIGHT "nhà kim" 152/023): quan sát ≥ 6 tầng (văn phòng/khách sạn/ngân hàng kính) rơi vào mảnh footprint
  // < 9 m²/tầng (6 T → 54 m²) là tia chạm nhầm mảnh nhỏ trước công trình thật → bỏ (vd pano_152: mảnh 33 m² thành tháp kính 6 T)
  if (o.floors >= 6 && b.area < 9 * o.floors) { stat('obs_tall_needle_skipped'); continue; }
  nObsHit++;
  (b.obs = b.obs || []).push(o);
  // dãy nhà (bề rộng quan sát ≥ 12 m): lan sang lô mặt phố cùng phía trong ±width/2 dọc phố
  if (o.width >= 12 && o.floors <= 6 && b.fronts.length) {   // (cao ốc ≥ 7 tầng là 1 công trình riêng, không lan sang lô bên)
    const f0 = b.fronts[0]; const F = frontFrame(f0); const [u0] = F.loc(o.x, o.z);
    grid.query([o.x - o.width, o.z - o.width, o.x + o.width, o.z + o.width], (j) => {
      if (j === o.bi) return; const q = B[j]; if (!q.fronts || !q.fronts.length || q.fronts[0].s !== f0.s || q.fronts[0].sg !== f0.sg) return;
      const [cx, cz] = centroid(q.pts); const [u] = F.loc(cx, cz);
      if (Math.abs(u - u0) <= o.width / 2) (q.obsRow = q.obsRow || []).push(o);
    });
  }
}
ST.obs = OBS.length; ST.obs_hit = nObsHit;
lap(`quan sát pano ghép vào nhà: ${nObsHit}/${OBS.length}`);
// ------------------------------------------------------------------------------------------------------
// 10b. VÂN TAY MẶT TIỀN (Đợt 3 W4-A): quan sát TỪNG NHÀ trong ảnh pano thật (audit/facade_fp.json, tools/gen_facade_fp.mjs)
//      → tia la bàn qua [x0, x1] của nhà trong ảnh → footprint CUỐI chạm đầu tiên. Áp ở bước 11 (applyFP: tầng/kiểu/màu/
//      công năng) + mục RBF1 trong file (citygen: biển màu thật, mái hiên, ban công, cửa sổ, tầng trệt, phong hoá).
// ------------------------------------------------------------------------------------------------------
// W4-A: trọng số < FP_MIN_W (tia xiên/xa, 1 tia) bỏ hẳn; số tầng chỉ áp khi trọng số ≥ FP_FLOORS_W (applyFP, bước 11)
const FP_MIN_W = 0.03, FP_FLOORS_W = 0.2;
const FPD = loadFacadeFP();
const SPLITDBG = [];   // W7-A A1: --dump → x_split.json (mỗi dãy: id, cắt, lô, số màu/tầng phân biệt trước/sau)
// W7 FIXER: đầu vào luật 'dãy có hero không tách' (bước 10c) — hero GIỮ đã cam kết + GHI CHÚ ảnh (như gen_herokit: audit/pano_read_v1
// --collect, cùng thứ tự obs với audit/facade_fp.json — lệch thì chỉ dùng hero giữ và ghi ST.hero_guard_notes = 0)
const HERO_CARRY = [];   // [tâm lô ·10, chương trình, (hero giữ: x·10, z·10 gốc)] → buildings_real RB_HERO_CARRY → gen_herokit
const HERO_CARRY_OSM = {};   // E3bF: ngoại lệ một keep theo OSM id + program, không nới carry store.
let TRAN_PHU_PARCEL = null;
const TRAN_PHU_PARCEL_TRACE = [];
const HERO_G = (() => {
  const keep = parseHeroKeep(fs.readFileSync(new URL('../audit/herokit_keep_v1.json', import.meta.url), 'utf8'));
  let notes = null, v2 = false, F = null;
  if (FPD) try {
    F = collectFP(fileURLToPath(new URL('../audit/pano_read_v1', import.meta.url)), fileURLToPath(new URL('../audit/fp_plan.json', import.meta.url)), { notes: true });
    if (F.obs.length === FPD.obs.length && F.obs.every((o, i) => o.join() === FPD.obs[i].join())) { notes = F.notes; v2 = F.v >= 2; }
  } catch (e) { console.log('  (luật hero 10c: không đọc được ghi chú ảnh — chỉ hero giữ)', e.message); }
  ST.hero_guard_notes = notes ? 1 : 0;
  return { keep, notes, v2, F };
})();
if (FPD) {
  const R = mapFacadeFP(B.map((b) => b.pts), FPD, { keepPts: true });
  for (const [bi, r] of R.fp) if (r.w >= FP_MIN_W) B[bi].fpr = r;
  ST.fp = { ...R.stats, kept: B.filter((b) => b.fpr).length };
  const tranPhuPer = R.per.get(B.findIndex(b => b.osmWayId === 737465374)) || [];
  splitRows(R);
  carveTranPhu(tranPhuPer);
} else { ST.fp = { missing: 1 }; console.log('  (không có audit/facade_fp.json — bỏ vân tay mặt tiền)'); }
lap(`vân tay mặt tiền: ${ST.fp.kept || 0} nhà, tách ${ST.fp_split_rows || 0} dãy gộp → ${ST.fp_split_lots || 0} lô`);
// ------------------------------------------------------------------------------------------------------
// 10c. W7-A (A1 + A3d, 22/10/2026) TÁCH DÃY GỘP THEO ẢNH. Dãy nhà ống ML gộp thành 1 footprint (mặt phố dài hơn hẳn bề rộng
//      nhà quan sát — luật `partial` của applyFP: trước đây XOÁ màu/trệt/biển/ban công của cả dãy) + khối lớn thật > 600 m² mặt
//      phố ≥ 18 m mà ≥ 2 quan sát nói nhà ống (A3d, pano_231/268: khối kính gộp trên phố nhà ống): chiếu điểm chạm tia của TỪNG
//      quan sát lên trục cạnh mặt phố dài nhất → [s0, s1]; cắt ở trung điểm giữa 2 quan sát liền kề KHÁC NHAU (tường ΔRGB ≥ 40 /
//      tầng / trệt) cách ≥ 3 m, siết lô có quan sát về bề rộng quan sát (widthM + ≤ 3 m), lô ≥ 3 m, bắt đỉnh ≤ 0,5 m
//      (tools/row_split.mjs planRowCuts) → cắt đa giác theo dải vuông góc (splitPolyAtCuts; đa giác lõm tách rời → bỏ). Khối A3d
//      không có quan sát khác nhau → chia đều theo widthM trung vị nhà ống (3,5–8 m). Lô có quan sát: ánh xạ ảnh LẠI trên hình
//      mới (mapFacadeFP) → vân tay RIÊNG (màu/tầng/trệt/biển); lô dư: vân tay dãy cũ ở chế độ partial (như trước).
// ------------------------------------------------------------------------------------------------------
function normPiece(Q, asRect) {
  const q10 = (v) => Math.round(v * 10) / 10, TAU = 2 * Math.PI;
  const r = asRect ? rectOf(Q, 0.5, 0.03, 0.03) : null;
  if (r) {
    let a = r.ang % TAU; if (a < 0) a += TAU;
    const ang = ((Math.round((a / TAU) * 65536) & 0xffff) * TAU) / 65536;
    const x0 = q10(r.x0), z0 = q10(r.z0), w = Math.round(r.w * 100) / 100, d = Math.round(r.d * 100) / 100;
    if (Math.min(w, d) < 1.2 || w * d < 6) return null;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    return { rect: { x0, z0, ang, w, d }, pts: [[x0, z0], [x0 + w * ca, z0 + w * sa], [x0 + w * ca + d * sa, z0 + w * sa - d * ca], [x0 + d * sa, z0 - d * ca]], area: w * d };
  }
  const P = outward(cleanPoly(despike(cleanPoly(Q.map(([x, z]) => [q10(x), q10(z)]), 0.05, 0.02)), 0.05, 0.02));
  const mr = P.length >= 3 ? minRect(P) : null;
  if (P.length < 3 || !strictSimple(P) || signedArea(P) >= 0 || absArea(P) < 6 || !mr || mr.d < 1.2) return null;
  return { rect: null, pts: P, area: absArea(P) };
}
// E3bF: chỉ tách dải 15 m theo facadeLine của OSM 737465374. Các khối khác
// giữ nguyên luật 10c. Ánh xạ lại ảnh trên từng lô, chỉ giữ lô có tia nhà ống 2–5 tầng.
function carveTranPhu(per) {
  const parents = B.filter(b => b.osmWayId === 737465374);
  if (parents.length !== 1) throw new Error('E3bF: OSM 737465374 phải có đúng một thân');
  const parent = parents[0], bi = B.indexOf(parent), original = parent.pts;
  const plan = tranPhuCarve(original, ROADS_DT, FPD, per), bodyGeo = normPiece(plan.body, false);
  const geo = plan.lots.map(p => normPiece(p, false));
  if (!bodyGeo || geo.some(g => !g)) throw new Error('E3bF: carve lượng tử không hợp lệ');
  const C = Object.fromEntries(FPD.cols.map((k, i) => [k, i]));
  // Kích thước dải dùng near/mid trong helper. Màu/tầng mỗi lô dùng mọi tia
  // nhà ống 2–5 tầng ở hai pano này, kể cả far theo cửa sổ/trọng số gốc của mapper.
  const lowReadings = FPD.obs.flatMap((o,oi) =>
    ['pano_230','pano_231'].includes(FPD.panos[o[C.pano]][0]) &&
    ['tube','tube_old','colonial'].includes(FP_ENUMS.style[o[C.style]]) &&
    o[C.floors] >= 2 && o[C.floors] <= 5 ? [oi] : []);
  const lowFP = { ...FPD, obs: lowReadings.map(oi => FPD.obs[oi]) };
  const polys = B.map((b, i) => i === bi ? bodyGeo.pts : b.pts).concat(geo.map(g => g.pts));
  const mapped = mapFacadeFP(polys, lowFP, { keepPts: true });
  const lots = [];
  geo.forEach((g, j) => {
    const fpr = mapped.fp.get(B.length+j);
    if (!fpr || fpr.w < FP_MIN_W || fpr.floors < 2 || fpr.floors > 5) return;
    lots.push({ ...parent, ...g, id: 'osm:737465374~lot:' + j, bb: bbox(g.pts),
      name: '', cls: '', sub: '', nfl: fpr.floors, hgt: 0, tallObs: 0, obs: null, obsRow: null,
      mr: null, fpr, fp: null, cut: 1, tranPhuLot: j,
      tranPhuObs: (mapped.per.get(B.length+j) || []).map(e => lowReadings[e.oi]) });
  });
  if (lots.length < 5) throw new Error('E3bF: thiếu năm lô có ảnh');
  // Tia tháp được nhìn qua riêng dải thấp mới; mọi footprint lân cận vẫn chắn tia.
  const towerFP = { ...FPD, obs: FPD.obs.filter(o => o[C.style] === FP_ENUMS.style.indexOf('hotel_tower') && o[C.floors] >= 5) };
  const tower = mapFacadeFP(polys.slice(0, B.length), towerFP, { keepPts: true });
  const fpr = tower.fp.get(bi);
  if (!fpr || fpr.floors < 5) throw new Error('E3bF: thiếu bằng chứng thân hotel_tower');
  const body = { ...parent, ...bodyGeo, bb: bbox(bodyGeo.pts), mr: null, cut: 1, fpr, fp: null,
    nfl: Math.max(5, parent.nfl, fpr.floors), hgt: 0, tallObs: 0, obs: null, obsRow: null };
  const keep = HERO_G.keep.find(k => HERO_PROG[k[2]] === 'hotel' && Math.hypot(k[0]/10-TRAN_PHU_OSM.c[0], k[1]/10-TRAN_PHU_OSM.c[1]) <= 1);
  if (!keep || !pointInPoly(body.pts, keep[0]/10, keep[1]/10)) throw new Error('E3bF: thân phải chứa điểm keep hotel');
  HERO_CARRY_OSM['737465374:hotel'] = { from: keep.slice(0, 2), to: centroid(body.pts).map(v => Math.round(v*10)) };
  TRAN_PHU_PARCEL = { original, body, lots };
  B[bi] = body; B.push(...lots); grid = rebuildGrid();
  for (const b of [body, ...lots]) {
    b.fronts = [];
    for (let k = 0; k < b.pts.length; k++) { const f = frontOfAny(b.pts, k, B.indexOf(b)); if (f) b.fronts.push({ k, ...f }); }
    b.fronts.sort((a, c) => 'pstrwh'.indexOf(a.s.c)-'pstrwh'.indexOf(c.s.c) ||
      Math.hypot(...b.pts[(c.k+1)%b.pts.length].map((v,i)=>v-b.pts[c.k][i]))-Math.hypot(...b.pts[(a.k+1)%b.pts.length].map((v,i)=>v-b.pts[a.k][i])));
  }
  ST.tranphu_carve = { osmWayId: 737465374, road: plan.road, depth: plan.depth, span: plan.span,
    planned: geo.length, lots: lots.length, bodyArea: body.area, bodyFloors: body.nfl,
    lotFloors: lots.map(b => b.nfl), lotObservations: lots.map(b => b.tranPhuObs) };
}
function splitRows(R) {
  const CF = Object.fromEntries(FPD.cols.map((k, i) => [k, i]));
  const SI = (k) => FP_ENUMS.style.indexOf(k);
  const TUBE_ST = new Set([SI('tube'), SI('tube_old'), SI('colonial')]);
  const rgbD = (a, b) => Math.hypot(((a >> 16) & 255) - ((b >> 16) & 255), ((a >> 8) & 255) - ((b >> 8) & 255), (a & 255) - (b & 255));
  // số màu tường / số tầng PHÂN BIỆT trong danh sách quan sát (như wave7/partial_rows.mjs: đại diện tham lam ΔRGB < 40; tầng ≠ far)
  const distinct = (L) => {
    const reps = [], fl = new Set();
    for (const e of L) {
      const o = FPD.obs[e.oi];
      if (o[CF.wall] >= 0 && !reps.some((c) => rgbD(c, o[CF.wall]) < 40)) reps.push(o[CF.wall]);
      if (o[CF.floors] > 0 && o[CF.depth] !== 2) fl.add(o[CF.floors]);
    }
    return [reps.length, fl.size];
  };
  // ĐỘ THUẦN (thước đo A1 chống nhiễu đọc): phần trọng số của cụm màu trội (ΔRGB < 40 quanh quan sát có màu nặng nhất) và của số
  // tầng phổ biến nhất (theo trọng số, bỏ far). Nhà đơn thật vẫn có nhiễu đọc ⇒ so với mốc nhà đơn hẹp (fp_noise_single)
  const purity = (L) => {
    const cw = L.filter((e) => FPD.obs[e.oi][CF.wall] >= 0).sort((p, q) => q.w - p.w);
    let pc = null, pf = null;
    if (cw.length >= 2) { const ref = FPD.obs[cw[0].oi][CF.wall]; let a = 0, t = 0; for (const e of cw) { t += e.w; if (rgbD(ref, FPD.obs[e.oi][CF.wall]) < 40) a += e.w; } pc = a / t; }
    const fw = new Map(); let ft = 0;
    for (const e of L) { const o = FPD.obs[e.oi]; if (o[CF.floors] > 0 && o[CF.depth] !== 2) { fw.set(o[CF.floors], (fw.get(o[CF.floors]) || 0) + e.w); ft += e.w; } }
    if (fw.size && L.filter((e) => FPD.obs[e.oi][CF.floors] > 0 && FPD.obs[e.oi][CF.depth] !== 2).length >= 2) pf = Math.max(...fw.values()) / ft;
    return [pc, pf];
  };
  const PUR = { single: [], before: [], after: [] };
  const mean = (a) => { const v = a.filter((x) => x != null); return v.length ? +(v.reduce((p, q) => p + q, 0) / v.length).toFixed(3) : null; };
  const kids = [];
  const nB0 = B.length;
  // nhiễu đọc ảnh (thước đo A1): nhà ĐƠN hẹp (mặt phố ≤ 8 m, không partial) có ≥ 2 quan sát — tỉ lệ ≥ 2 màu / ≥ 2 số tầng phân biệt
  { let n = 0, mc = 0, mf = 0;
    for (let bi = 0; bi < nB0; bi++) { const b = B[bi]; if (!b.fpr || !b.fronts || !b.fronts.length) continue;
      const P = b.pts; let fl = 0; for (const f of b.fronts) fl = Math.max(fl, Math.hypot(P[(f.k + 1) % P.length][0] - P[f.k][0], P[(f.k + 1) % P.length][1] - P[f.k][1]));
      if (fl > 8) continue; const L = (R.per.get(bi) || []).filter((e) => e.w >= FP_MIN_W); if (L.length < 2) continue;
      const d = distinct(L); n++; if (d[0] >= 2) mc++; if (d[1] >= 2) mf++; PUR.single.push(purity(L)); }
    ST.fp_noise_single = { n, multiColour: +(mc / Math.max(1, n)).toFixed(3), multiFloors: +(mf / Math.max(1, n)).toFixed(3) }; }
  for (let bi = 0; bi < nB0; bi++) {
    const b = B[bi], fr = b.fpr, P = b.pts, n = P.length;
    if (!fr || b.hdRestore) continue;
    const L0 = (R.per.get(bi) || []).filter((e) => e.w >= FP_MIN_W);
    // trục tách = cạnh mặt phố dài nhất; nhà KHÔNG có cạnh mặt phố (620/815 dãy partial: lùi > 1,5 m sau facadeLine, khối ôm góc —
    // applyFP dùng cạnh dài nhất) → cạnh nhận NHIỀU điểm chạm tia ảnh nhất (≤ 2,5 m), hoà thì cạnh dài hơn
    let k = -1, fL = 0, fLc = 0;
    const eLen = (i) => Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]);
    if (b.fronts && b.fronts.length) { for (const f of b.fronts) { const l = eLen(f.k); if (l > fL) { fL = l; k = f.k; } } fLc = fL; }
    else {
      let best = -1;
      for (let i = 0; i < n; i++) {
        const l = eLen(i); fLc = Math.max(fLc, l); if (!(fr.widthM > 0 && l > Math.max(2 * fr.widthM, fr.widthM + 6))) continue;   // chỉ cạnh DÀI (dãy), không đầu hồi
        const a = P[i], ux = (P[(i + 1) % n][0] - a[0]) / l, uz = (P[(i + 1) % n][1] - a[1]) / l;
        let h = 0; for (const e of L0) for (const p of e.pts || []) { const du = (p[0] - a[0]) * ux + (p[1] - a[1]) * uz, dv = (p[0] - a[0]) * -uz + (p[1] - a[1]) * ux; if (Math.abs(dv) <= 2.5 && du >= -1 && du <= l + 1) h++; }
        if (h > best || (h === best && l > fL)) { best = h; k = i; fL = l; }
      }
      if (best <= 0) continue;
    }
    const partial = fr.widthM > 0 && fLc > Math.max(2 * fr.widthM, fr.widthM + 6);
    const nTube = L0.filter((e) => TUBE_ST.has(FPD.obs[e.oi][CF.style])).length;
    const mega = !b.synth && b.area > 600 && fL >= 18 && nTube >= 2;
    if (!partial && !mega) continue;
    const rec = { id: b.id, c: centroid(P).map((v) => +v.toFixed(1)), fL: +fL.toFixed(1), nObs: L0.length, before: distinct(L0), pur0: purity(L0), mega: mega ? 1 : 0 };
    PUR.before.push(rec.pur0);
    SPLITDBG.push(rec);
    if (b.civic || b.cbIn || inLMc(b) || (b.src === 'OSM' && b.name) || b.tallObs || b.lowBlock) { rec.skip = 'kind'; stat('fp_split_skip_kind'); continue; }
    // W7 FIXER (phản biện tích hợp đợt 7): dãy MANG HERO không tách — gen_herokit khớp hero theo TÂM footprint (≤ 0,6 m) nên dãy
    // bị cắt thì hero mất chỗ bám (16 hero mất, 11 trong herokit_keep_v1: trường (−591, 584) pano_275 h135 thành 6 lô nhà ống, 2
    // khách sạn, ngân hàng…). (1) hero GIỮ (audit/herokit_keep_v1.json) tâm ≤ 1 m tâm dãy; (2) ảnh đọc + ghi chú cho hero theo ĐÚNG
    // luật gen_herokit (tools/hero_prog.mjs heroPick). Chương trình CẢ TOÀ NHÀ (trường/khách sạn/ngân hàng/văn phòng kính/hàng cột/
    // chùa/chợ/cây xăng) ⇒ KHÔNG tách. 'store' (mặt tiền kính MỘT cửa hàng trong dãy nhà ống) ⇒ VẪN tách, hero CHUYỂN sang lô chứa
    // điểm tiêu (RB_HERO_CARRY → gen_herokit): cả dãy thành showroom kính cũng sai như mất hero
    let carry = null;
    { const kh = HERO_G.keep.find((k) => Math.hypot(k[0] / 10 - rec.c[0], k[1] / 10 - rec.c[1]) <= 1.0);
      const hp = HERO_G.notes ? heroPick(heroVotes(R.per.get(bi) || [], FPD, HERO_G.notes), HERO_G.v2, b.area) : { best: 0 };
      const prog = kh ? kh[2] : hp.best;
      if (prog && HERO_PROG[prog] !== 'store') { rec.skip = 'hero'; rec.hero = (kh ? 'keep:' : '') + HERO_PROG[prog]; stat(kh ? 'fp_split_skip_hero_keep' : 'fp_split_skip_hero_photo'); continue; }
      if (prog) { carry = { f: kh ? [kh[6] / 10, kh[7] / 10] : heroFocus(hp.mine, HERO_G.F), keep: kh ? [kh[0], kh[1]] : null, prog }; rec.hero = (kh ? 'keep:' : '') + 'store→lô'; } }
    let wt = 0, wa = 0; for (const e of L0) { const st = FPD.obs[e.oi][CF.style]; if (st < 0) continue; wa += e.w; if (TUBE_ST.has(st)) wt += e.w; }
    if (!mega && (wa === 0 || wt < 0.5 * wa)) { rec.skip = 'style'; stat('fp_split_skip_style'); continue; }
    const a = P[k], c = P[(k + 1) % n], ux = (c[0] - a[0]) / fL, uz = (c[1] - a[1]) / fL, nx = -uz, nz = ux;
    const obs = [];
    for (const e of L0) {
      const ss = [];
      for (const p of e.pts || []) {
        const du = (p[0] - a[0]) * ux + (p[1] - a[1]) * uz, dv = (p[0] - a[0]) * nx + (p[1] - a[1]) * nz;
        if (Math.abs(dv) <= 2.5 && du >= -1 && du <= fL + 1) ss.push(du);   // chỉ điểm chạm CẠNH MẶT PHỐ (không phải hông nhà)
      }
      if (!ss.length) continue;
      const o = FPD.obs[e.oi];
      let wall = o[CF.wall];
      if (wall >= 0 && o[CF.signBg] >= 0 && o[CF.signPresent] !== 0 && rgbD(wall, o[CF.signBg]) < 40) wall = -1;   // màu biển ghi nhầm làm màu tường
      obs.push({ id: e.oi, s0: Math.min(...ss), s1: Math.max(...ss), w: e.w, wall, floors: o[CF.depth] === 2 ? -1 : o[CF.floors], ground: o[CF.ground], widthM: o[CF.widthM] });
    }
    const verts = P.map((p) => (p[0] - a[0]) * ux + (p[1] - a[1]) * uz).filter((u) => u > 0 && u < fL);
    let plan = planRowCuts(fL, obs, { verts });
    if (!plan && mega) {   // A3d: khối nhà ống gộp không có quan sát khác nhau → chia đều theo bề rộng nhà ống quan sát
      const ws = L0.filter((e) => TUBE_ST.has(FPD.obs[e.oi][CF.style])).map((e) => FPD.obs[e.oi][CF.widthM]).filter((w) => w > 0).sort((x, y) => x - y);
      const W = Math.max(3.5, Math.min(8, ws.length ? ws[(ws.length - 1) >> 1] : 5)), m = Math.round(fL / W);
      if (m >= 2) {
        const cuts = []; for (let i = 1; i < m; i++) cuts.push((fL * i) / m);
        plan = { cuts, lots: cuts.concat([fL]).map((u1, i) => ({ u0: i ? cuts[i - 1] : 0, u1, obs: [], kind: 'rest' })) };
        rec.uniform = 1;
      }
    }
    if (!plan) { rec.skip = 'none'; stat('fp_split_none'); if (DUMP) rec.obs = obs.map((o) => [+o.s0.toFixed(1), +o.s1.toFixed(1), o.wall, o.floors, o.ground, o.widthM, +o.w.toFixed(2)]); continue; }
    const pieces = splitPolyAtCuts(P, a, [ux, uz], plan.cuts);
    // mảnh qua ĐÚNG phép làm tròn + kiểm hợp lệ của bước 9d (file lưu đa giác lưới 0,1 m / chữ nhật x0 z0 0,1 m, góc u16, w d cm)
    const geo = pieces && pieces.map((Q) => normPiece(Q, !!b.rect));
    if (!geo || geo.some((g) => !g)) { rec.skip = 'geom'; stat('fp_split_bad_geom'); continue; }
    // tự kiểm (tests/wave7_data.test.mjs đọc RB_META.stats): lô ≥ 3 m, các lô LÁT KÍN mặt phố [0, L], tổng diện tích ≈ dãy gốc
    { let mn = Infinity, gap = 0; plan.lots.forEach((l, j) => { mn = Math.min(mn, l.u1 - l.u0); if (j) gap = Math.max(gap, Math.abs(l.u0 - plan.lots[j - 1].u1)); });
      gap = Math.max(gap, Math.abs(plan.lots[0].u0), Math.abs(plan.lots[plan.lots.length - 1].u1 - fL));
      const ae = Math.abs(geo.reduce((p, g) => p + g.area, 0) - absArea(P)) / absArea(P);
      ST.fp_split_min_lot_m = +Math.min(ST.fp_split_min_lot_m ?? Infinity, mn).toFixed(3);
      ST.fp_split_tile_gap_m = +Math.max(ST.fp_split_tile_gap_m ?? 0, gap).toFixed(4);
      ST.fp_split_area_err = +Math.max(ST.fp_split_area_err ?? 0, ae).toFixed(4); }
    b.dead = true; stat('fp_split_rows'); if (mega) stat('fp_split_mega'); if (rec.uniform) stat('fp_split_uniform');
    rec.cuts = plan.cuts.map((u) => +u.toFixed(2)); rec.lots = [];
    if (carry) {   // lô chứa điểm tiêu (không lô nào chứa ⇒ lô gần nhất)
      let bj = -1, bd = Infinity;
      geo.forEach((g, j) => { const d = pointInPoly(g.pts, carry.f[0], carry.f[1]) ? 0 : polyEdgeDist(g.pts, carry.f[0], carry.f[1]); if (d < bd) { bd = d; bj = j; } });
      const [cx, cz] = centroid(geo[bj].pts);
      HERO_CARRY.push([Math.round(cx * 10), Math.round(cz * 10), carry.prog, ...(carry.keep || [])]); stat(carry.keep ? 'fp_split_hero_carry_keep' : 'fp_split_hero_carry_photo');
    }
    rec.plan = plan.lots.map((l) => (l.obs.length ? distinct(l.obs.map((oi) => ({ oi }))) : null));
    geo.forEach((g, j) => {
      const nb = { ...b, id: b.id + '~' + j, dead: false, fpr: null, fp: null, obs: null, obsRow: b.obsRow ? b.obsRow.slice() : null, mr: null, cut: 1,
        splitOf: b.id, splitKind: plan.lots[j].kind, splitParentFpr: fr, splitMega: mega ? 1 : 0 };
      nb.rect = g.rect; nb.pts = g.pts; nb.area = g.area;
      nb.bb = bbox(nb.pts);
      for (const o of b.obs || []) { if (pointInPoly(nb.pts, o.x, o.z)) (nb.obs = nb.obs || []).push(o); else (nb.obsRow = nb.obsRow || []).push(o); }
      kids.push(nb); rec.lots.push(plan.lots[j].kind);
      stat('fp_split_lots'); stat(plan.lots[j].kind === 'obs' ? 'fp_split_lots_obs' : 'fp_split_lots_rest');
    });
  }
  if (!kids.length) return;
  B = B.filter((b) => !b.dead).concat(kids);
  grid = rebuildGrid();
  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi]; if (!b.splitOf) continue;
    const P = b.pts; b.fronts = [];
    for (let k = 0; k < P.length; k++) { const f = frontOfAny(P, k, bi); if (f) b.fronts.push({ k, ...f }); }
    b.fronts.sort((p, q) => { const lp = Math.hypot(P[(p.k + 1) % P.length][0] - P[p.k][0], P[(p.k + 1) % P.length][1] - P[p.k][1]);
      const lq = Math.hypot(P[(q.k + 1) % P.length][0] - P[q.k][0], P[(q.k + 1) % P.length][1] - P[q.k][1]);
      const cr = (f) => 'pstrwh'.indexOf(f.s.c); return cr(p) - cr(q) || lq - lp; });
  }
  // ánh xạ ảnh LẠI trên hình mới: lô có quan sát nhận vân tay riêng; lô dư giữ vân tay dãy (partial, như trước)
  const R2 = mapFacadeFP(B.map((b) => b.pts), FPD, { keepPts: true });
  const byId = new Map(SPLITDBG.map((r) => [r.id, r]));
  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi]; if (!b.splitOf) continue;
    const r2 = R2.fp.get(bi), rec = byId.get(b.splitOf);
    if (b.splitKind === 'obs' && r2 && r2.w >= FP_MIN_W) {
      b.fpr = r2; stat('fp_split_own');
      const L2 = (R2.per.get(bi) || []).filter((e) => e.w >= FP_MIN_W);
      (rec.after = rec.after || []).push(distinct(L2)); const pu = purity(L2); (rec.pur1 = rec.pur1 || []).push(pu); PUR.after.push(pu);
    } else {
      b.fpr = b.splitMega && !TUBE_ST.has(b.splitParentFpr.style) ? { ...b.splitParentFpr, style: SI('tube') } : b.splitParentFpr;
      b.fpForce = 1;   // applyFP: chế độ partial (không ép màu/trệt/biển của nhà khác cho lô không quan sát)
      if (b.splitKind === 'obs') stat('fp_split_obs_lost');
    }
    delete b.splitParentFpr;
  }
  // thước đo A1: độ thuần màu/tầng trung bình — nhà đơn hẹp (mốc nhiễu) · dãy partial TRƯỚC tách · lô có quan sát SAU tách
  ST.fp_split_purity = { colour: { single: mean(PUR.single.map((p) => p[0])), rowBefore: mean(PUR.before.map((p) => p[0])), lotAfter: mean(PUR.after.map((p) => p[0])) },
    floors: { single: mean(PUR.single.map((p) => p[1])), rowBefore: mean(PUR.before.map((p) => p[1])), lotAfter: mean(PUR.after.map((p) => p[1])) } };
}

// ======================================================================================================
// 11. THUỘC TÍNH: kiểu, tầng, mái, màu tường, công năng tầng trệt
// ======================================================================================================
// phố cũ thời Pháp (nhà ống cũ cửa chớp, biệt thự) — ven các phố lõi lịch sử
const OLD_STREETS = ['Điện Biên Phủ', 'Hoàng Văn Thụ', 'Minh Khai', 'Lý Tự Trọng', 'Trần Hưng Đạo', 'Lê Đại Hành', 'Hoàng Diệu', 'Đinh Tiên Hoàng',
  'Trần Phú', 'Phan Bội Châu', 'Tam Bạc', 'Lãn Ông', 'Quang Trung', 'Ký Con', 'Nguyễn Tri Phương', 'Hoàng Ngân', 'Phan Chu Trinh', 'Hồ Xuân Hương',
  'Phạm Hồng Thái', 'Nguyễn Thái Học', 'Lý Thường Kiệt', 'Tôn Thất Thuyết', 'Trạng Trình', 'Kỳ Đồng', 'Phạm Bá Trực', 'Thất Khê', 'Phù Đổng', 'Cù Chính Lan'];
const oldSegs = new Grid(40); const OLDS = [];
try {
  for (const w of JSON.parse(fs.readFileSync(new URL('./osm_roads_dt.json', import.meta.url), 'utf8')).elements) {
    const nm = w.tags && w.tags.name; if (!nm || !w.geometry || !OLD_STREETS.some((s) => nm.includes(s))) continue;
    const P = w.geometry.map((g) => [(g.lon - LON0) * UX, -(g.lat - LAT0) * UZ]);
    for (let i = 0; i + 1 < P.length; i++) { OLDS.push([...P[i], ...P[i + 1]]); const s = OLDS[OLDS.length - 1]; oldSegs.insert(OLDS.length - 1, [Math.min(s[0], s[2]) - 1, Math.min(s[1], s[3]) - 1, Math.max(s[0], s[2]) + 1, Math.max(s[1], s[3]) + 1]); }
  }
} catch { console.log('  (không có tools/osm_roads_dt.json — bỏ vùng phố cũ)'); }
const OLD_BOX = [-1250, -960, 900, 330];
function oldQuarter(x, z) {
  if (x < OLD_BOX[0] || x > OLD_BOX[2] || z < OLD_BOX[1] || z > OLD_BOX[3]) return false;
  let h = false; oldSegs.query([x - 40, z - 40, x + 40, z + 40], (i) => { const s = OLDS[i]; if (!h && segDist(x, z, s[0], s[1], s[2], s[3]) < 40) h = true; });
  return h;
}
const FLOOR_W = [4.3, 29.7, 41, 16, 3.6, 2.2, 1.2, 0.8, 0.5, 0.4, 0.3];   // phân bố 1.133 quan sát pano (1..11 tầng)
const FLOOR_W_IN = [8, 38, 37, 12, 3, 1.2, 0.5, 0.3];                   // lõi ô (trong ngõ): thấp hơn chút
// màu tường từ chữ mô tả (bỏ đoạn tả biển hiệu/mái/bạt/kính)
const COLW = [
  [/vàng ố|vàng cũ|vàng đất|ố vàng|loang|bạc màu|rêu/, [23, 16, 21]], [/vàng nhạt|vàng kem|kem/, [0, 14, 6]], [/vàng/, [4, 5, 0]],
  [/trắng ngà|trắng kem/, [6, 17]], [/trắng/, [1, 17, 19]], [/xám|bê tông|ghi|xi măng/, [3, 13, 18, 29]],
  [/xanh ngọc|xanh lá|xanh nhạt|xanh rêu|xanh lơ/, [10, 7, 25]], [/xanh/, [11, 24]], [/hồng/, [9, 8, 26]], [/cam/, [20, 15, 27]],
  [/nâu|gạch|đỏ/, [21, 28]], [/be|beige/, [12, 16]],
];
function wallFromWords(txt, r) {
  for (const seg of txt.toLowerCase().split(/[,;/+()]| và | - |–/)) {
    if (/biển|mái|bạt|kính|cửa|chữ|đèn|ô dù/.test(seg)) continue;
    for (const [re, ids] of COLW) if (re.test(seg)) return ids[Math.floor(r * ids.length)];
  }
  return -1;
}
const WALL_BY_STYLE = {
  [STYLE.TUBE]: [[0, 9], [1, 10], [17, 6], [14, 6], [4, 5], [6, 5], [2, 4], [12, 4], [11, 4], [24, 2], [7, 3], [10, 3], [9, 3], [26, 1.5], [20, 2], [27, 1], [29, 3], [3, 3], [25, 1.5], [8, 2]],
  [STYLE.OLD]: [[23, 9], [4, 8], [5, 6], [0, 6], [16, 5], [15, 3], [14, 3], [21, 2], [3, 2], [12, 2], [10, 1], [9, 1]],
  [STYLE.VILLA]: [[4, 8], [5, 6], [0, 5], [23, 4], [15, 3], [17, 3], [6, 2], [9, 1]],
  [STYLE.KTT]: [[3, 6], [13, 5], [18, 4], [12, 4], [29, 5], [0, 3], [23, 3], [16, 2], [11, 2], [9, 1]],
  [STYLE.GLASS]: [[19, 5], [18, 4], [2, 4], [1, 4], [3, 3], [11, 2]],
  [STYLE.CIVIC]: [[4, 8], [0, 5], [14, 4], [5, 4], [1, 3], [23, 2], [9, 1]],
  [STYLE.SHED]: [[18, 5], [29, 5], [3, 4], [13, 4], [11, 3], [1, 2], [24, 1]],
};
const pickPair = (r, L) => L[pickW(r, L.map((p) => p[1]))][0];
// mái: [loại, trọng số] theo kiểu nhà; màu theo loại mái (hiệu chỉnh theo ảnh vệ tinh real_1..8: "biển" tôn đỏ gỉ +
// ngói/gạch lá nem đỏ cam + bê tông xám; tôn xanh rải rác)
const ROOF_BY_STYLE = {
  [STYLE.TUBE]: [[ROOF.FLAT_PARAPET, 50], [ROOF.GABLE_TON, 22], [ROOF.SHED_TON, 20], [ROOF.FLAT, 4], [ROOF.HIP_TILE, 4]],
  [STYLE.OLD]: [[ROOF.HIP_TILE, 30], [ROOF.FLAT_PARAPET, 35], [ROOF.GABLE_TON, 20], [ROOF.SHED_TON, 15]],
  [STYLE.VILLA]: [[ROOF.HIP_TILE, 80], [ROOF.FLAT_PARAPET, 20]],
  [STYLE.KTT]: [[ROOF.FLAT_PARAPET, 70], [ROOF.GABLE_TON, 20], [ROOF.FLAT, 10]],
  [STYLE.GLASS]: [[ROOF.FLAT_PARAPET, 85], [ROOF.FLAT, 15]],
  [STYLE.CIVIC]: [[ROOF.HIP_TILE, 45], [ROOF.FLAT_PARAPET, 45], [ROOF.GABLE_TON, 10]],
  [STYLE.SHED]: [[ROOF.GABLE_TON, 55], [ROOF.SHED_TON, 30], [ROOF.FLAT, 15]],
};
// Hiệu chỉnh THEO TỪNG NHÀ (scratch roofbld.py: trung vị pixel vệ tinh trong 8.885 footprint thật 30-600 m² của
// real_1/3/5/6/8, cân trắng gray-world): vệ tinh đỏ/nâu đỏ 29% · xám bê tông 46% · xám xanh đá (tôn xanh/bê tông
// bóng râm) 18% · sáng/trắng 2%. Bộ trọng số cũ cho đỏ 55% · sáng 19% · xám 20% → quá đỏ-cam và quá nhiều mái trắng.
// Giữ đỏ cao hơn số đo (~42%: mù khí làm đỏ gỉ trên ảnh ngả xám), mái bằng chủ yếu xám, tôn dốc đỏ gỉ + xám + xanh đá.
// Lượt review: lớp "sáng" (bảng màu 5/6/9: v ≥ 0,6, s < 0,14) còn 11% vs vệ tinh 2% → hạ trọng số 5/6 sang xám 13/15/7.
const ROOFC = {
  [ROOF.FLAT_PARAPET]: [[13, 18], [15, 15], [7, 12], [5, 2], [6, 1], [9, 1], [0, 5], [3, 5], [10, 6], [2, 1], [14, 2], [1, 1], [11, 3], [4, 2], [12, 4]],
  [ROOF.FLAT]: [[5, 1], [13, 6], [15, 4], [9, 1], [7, 3]],
  [ROOF.GABLE_TON]: [[0, 12], [3, 11], [10, 9], [1, 2], [14, 2], [11, 3], [4, 4], [12, 7], [13, 12], [7, 7], [15, 7], [5, 2], [6, 1], [8, 2]],
  [ROOF.SHED_TON]: [[0, 12], [3, 11], [10, 9], [1, 2], [14, 2], [11, 3], [4, 4], [12, 7], [13, 12], [7, 7], [15, 7], [5, 2], [6, 1], [8, 2]],
  [ROOF.HIP_TILE]: [[2, 5], [1, 6], [0, 5], [10, 6], [3, 5], [14, 4]],
};
// mái lớn (> 800 m²: trường, chợ, kho, khách sạn) — ảnh vệ tinh: chủ yếu bê tông xám / tôn bạc, ít đỏ
const ROOFC_BIG = [[5, 12], [6, 10], [9, 6], [13, 10], [15, 6], [4, 4], [12, 3], [0, 5], [10, 3]];
const CIV_TALL = new Set(['hotel', 'office', 'apartments', 'commercial']);
// W3-B: xác suất mặt tiền BÁN HÀNG khi nhà không nằm trong nón quan sát pano nào: bảng theo cấp phố, kéo về tỉ lệ cửa hàng
// ĐO từ 551 pano CÙNG TÊN PHỐ (Bayes, k = 4 quan sát ảo), phố r trong khu phố cũ không có số đo ≤ 0,35, trần theo VÙNG
// (biệt thự/hành chính 0,2; đô thị mới 0,3 — parcels_ev.ZONES/ZONE_POLYS). Trước: chỉ theo cấp phố (AUDIT3 TYPO/SIGN).
const SHOP_P = { p: 0.88, s: 0.82, t: 0.72, r: 0.5, w: 0.6, h: 0.15 };
function shopProb(b, f0) {
  const cls = SHOP_P[f0.s.c] ?? 0.3;
  const P = b.pts, a = P[f0.k], c = P[(f0.k + 1) % P.length], mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
  const nm = nameAt(mx, mz, 20), ss = nm ? STREET_SHOP.get(nm) : null;
  let p = cls;
  if (ss && ss[0] + ss[1] >= 3) p = (ss[0] + 4 * cls) / (ss[0] + ss[1] + 4);
  else if (f0.s.c === 'r' && oldQuarter(mx, mz)) p = Math.min(p, 0.35);
  const z = zoneAt(mx, mz, nameAt); if (z) p = Math.min(p, ZONES[z].shop);
  return p;
}
const OBS_NOT_SHED_RX = /công trình công cộng|hội nghị|tân cổ điển|công sở|trụ sở|cơ quan|biệt thự|nhà hát|bảo tàng|ủy ban|uỷ ban|bưu điện/;
// W4-A: áp VÂN TAY (b.fpr, bước 10b) SAU luật thống kê — quan sát thật của CHÍNH nhà này thắng. Số tầng chỉ khi đủ chắc
// (FP_FLOORS_W) và không phải "nhà kim" (≥ 7 tầng trên nền < max(9·tầng, 120) m²).
const FPS = (k) => FP_ENUMS.style.indexOf(k);
const FP_DATA_STYLE = new Map([[FPS('tube'), STYLE.TUBE], [FPS('tube_old'), STYLE.OLD], [FPS('colonial'), STYLE.OLD], [FPS('neoclassical'), STYLE.CIVIC],
  [FPS('villa'), STYLE.VILLA], [FPS('apartment'), STYLE.KTT], [FPS('glass_office'), STYLE.GLASS], [FPS('hotel_tower'), STYLE.GLASS],
  [FPS('shed'), STYLE.SHED], [FPS('civic'), STYLE.CIVIC], [FPS('construction'), STYLE.TUBE]]);
const FPG = (k) => FP_ENUMS.ground.indexOf(k);
const FP_USE = new Map([[FPG('shop_open'), INFO.USE_SHOP], [FPG('shutter'), INFO.USE_SHOP], [FPG('glass_store'), INFO.USE_SHOP], [FPG('market'), INFO.USE_SHOP],
  [FPG('restaurant'), INFO.USE_SHOP], [FPG('home'), INFO.USE_HOME], [FPG('gate'), INFO.USE_GATE], [FPG('wall'), INFO.USE_GATE]]);
const WALL_RGB = WALL_PALETTE.map((h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255]);
const nearestWall = (c) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, bl = c & 255; let bi = 0, bd = 1e9;
  WALL_RGB.forEach((p, i) => { const d = 0.3 * (p[0] - r) ** 2 + 0.59 * (p[1] - g) ** 2 + 0.11 * (p[2] - bl) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; };
function applyFP(b, fr) {
  const st0 = b.style, fl0 = b.floors;
  // W4-A r2 (phản biện): tầng chỉ áp khi các quan sát ĐỒNG THUẬN (phần trọng số trong ±1 tầng quanh trung vị ≥ 0,6 —
  // #13088 "16 vs 1", #2025 "15 vs 3" bị chặn); nhà có số tầng CHẮC (OSM levels/height, tallObs) đổi > 3 tầng cần ≥ 0,75
  // VÀ ≥ 2 quan sát near/mid (#306 OSM 15 → 5 đồng thuận 0,62: giữ 15); mọi nhà đổi > 3 tầng cần ≥ 2 quan sát near/mid.
  // (hạ tầng cao ốc khi NHIỀU quan sát gần cùng thấy nhà thấp vẫn ÁP: #590 tallObs 20 → 2 = showroom 2 tầng đứng TRƯỚC khách
  // sạn ở pano_080 h45 — tallObs khớp nhầm; #7426 25 → 3 phố nhà ống Lạch Tray pano_061 h180)
  if (fr.floors > 0 && fr.w >= FP_FLOORS_W && !(fr.floors >= 7 && b.area < Math.max(9 * fr.floors, 120))) {
    const nf = Math.max(1, Math.min(40, b.synth ? Math.min(fr.floors, 9) : fr.floors));
    const sure = b.nfl > 0 || b.hgt > 0 || b.tallObs > 0, big = Math.abs(nf - b.floors) > 3;
    if (fr.flAgree < 0.6) stat('fp_floors_disagree');
    else if (sure && big && !(fr.flAgree >= 0.75 && fr.flNM >= 2)) stat('fp_floors_sure_kept');
    else if (big && fr.flNM < 2) stat('fp_floors_single_kept');   // đổi > 3 tầng từ ≤ 1 quan sát gần/vừa (#13078 2 → 15 từ 1 quan sát 41 m)
    else { if (Math.abs(nf - b.floors) >= 4) stat('fp_floors_big'); b.floors = nf; b.fixed = true; b.pano = 1; }
  } else if (fr.floors >= 6 && fr.n >= 2 && fr.flAgree >= 0.6 && (fr.flSure ?? 1) >= 0.5 && !b.synth && !(b.nfl > 0 || b.hgt > 0) && b.area >= 9 * fr.floors
    && fr.floors > b.floors + 2) {
    // W7-A (A3e): cổng cao ốc xa NỚI — ≥ 2 quan sát (trước 3), ≥ 6 tầng (trước 8), tầng CHẮC (floorsSure ≥ 50 % trọng số), nền
    // ≥ 9·tầng m² (trước max(9·tầng, 300)); vẫn đồng thuận ≥ 0,6, nhà thật, chưa có số tầng nguồn, cao hơn hiện tại > 2 tầng
    // W6-C: CAO ỐC ở xa (mid/far, trọng số < FP_FLOORS_W vì độ sâu far 0,25 × ít tia) mà ≥ 3 quan sát từ các ảnh ĐỒNG THUẬN ≥ 8 tầng
    // trên footprint lớn chưa có số tầng nguồn → nâng (giám khảo hay chê "tháp 20+ tầng cuối phố bị thiếu, đường chân trời thấp")
    b.floors = Math.min(40, fr.floors); b.fixed = true; b.pano = 1; stat('fp_floors_tall_far');
  }
  // Sửa hồi quy W4 (pano_519 h90): quan sát 'shed' (lán/quán tạm mái tôn 1 tầng DỰNG SÁT nhà thật) trúng footprint nhà 3 tầng
  // mà tầng vân tay (1) không áp được → khối 3 tầng màu tôn nâu + kiểu KHO/sạp chợ = "tháp gỗ nâu" thay căn nhà góc trắng.
  // Lán/kho mà nhà CUỐI vẫn > 2 tầng ⇒ quan sát tả VẬT KHÁC đứng trước nhà → bỏ CẢ vân tay của nhà này (giữ thống kê)
  if (fr.style === FPS('shed') && b.floors > 2) { stat('fp_shed_tall_dropped'); return; }
  if (!b.cbIn && FP_DATA_STYLE.has(fr.style)) b.style = FP_DATA_STYLE.get(fr.style);
  if (b.floors >= 7 && b.roofType !== ROOF.FLAT) b.roofType = ROOF.FLAT_PARAPET;
  // mái NGÓI thấy được từ phố (nhà Pháp/biệt thự) → mái ngói 4 dốc (renderer tự lùi về mái hồi nếu footprint không vuông vức)
  if (fr.roof === FP_ENUMS.roof.indexOf('tile') && b.floors <= 4 && b.roofType !== ROOF.HIP_TILE) { b.roofType = ROOF.HIP_TILE; b.roofColor = [2, 1, 0, 10, 3, 14][hash32(b.id + 'fproof') % 6]; }
  // màu tường ĐO TRÊN ẢNH gồm cả bóng râm/ngược sáng (pano_432 h270: tường "#33302c" → khối đen sì trong game, nơi đèn game
  // tự đổ bóng lần nữa) → nâng độ sáng tương đối tối thiểu 0,55 (giữ sắc độ; 0,42 vẫn xám tối trong bóng game) trừ nhà kính/khách sạn kính
  // W4-A r2 (phản biện): chặn độ bão hoà HSV S ≤ 0,3-0,45 theo sắc độ (giữ H + độ sáng V) — màu biển/bạt lọt vào làm tường (640/4.311
  // tường S > 0,45: khối đỏ/cam/tím pano_193/092/446/175/368); tường thật HP (vàng/hồng/xanh ngọc) đều ≤ ~0,45
  if (fr.wall >= 0) {
    const c = [(fr.wall >> 16) & 255, (fr.wall >> 8) & 255, fr.wall & 255], mx = Math.max(...c), mn = Math.min(...c);
    // sắc độ H: đỏ/cam/hồng sẫm (H < 35° hoặc > 300°) và lam/tím (200-300°) là màu BIỂN/BẠT điển hình, tường thật hiếm khi rực
    // → trần 0,3 / 0,35 (ảnh r2: 368 h90, 446 h270 vẫn khối đỏ ở 0,45); vàng/xanh lá/xanh ngọc giữ 0,45
    let H = 0; if (mx > mn) { const d = mx - mn; H = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; H *= 60; }
    const sCap = H < 35 || H > 300 ? 0.3 : H >= 200 ? 0.35 : 0.45;
    if (mx > 0 && (mx - mn) / mx > sCap) {
      const lo = mx * (1 - sCap), q = c.map((v) => Math.round(mx - ((mx - v) * (mx - lo)) / (mx - mn)));
      fr = { ...fr, wall: (q[0] << 16) | (q[1] << 8) | q[2] }; stat('fp_wall_desat');
    }
  }
  if (fr.wall >= 0 && fr.style !== FPS('glass_office') && fr.style !== FPS('hotel_tower')) {
    const r = (fr.wall >> 16) & 255, g = (fr.wall >> 8) & 255, bl = fr.wall & 255, L = (0.2126 * r + 0.7152 * g + 0.0722 * bl) / 255;
    if (L < 0.55) {
      const k = 0.55 / Math.max(L, 0.05), up = (c) => Math.min(255, Math.round(c * k + (L < 0.08 ? 60 : 0)));
      fr = { ...fr, wall: (up(r) << 16) | (up(g) << 8) | up(bl) }; stat('fp_wall_lifted');
    }
  }
  // W7-A (A2, 22/10/2026) SẮC ĐỘ tường ảnh: ảnh chụp ngược sáng/mù khí + trung bình tuyến tính nhiều quan sát làm nhạt màu
  // (fb_probe 100 view: game S .138 vs thật .171; tường ảnh trung vị S ≈ 0,07) ⇒ S' = min(trần sắc độ W3-C, 1,45·S), giữ H và V;
  // trắng/xám thật (S ≤ 0,03) không đổi
  if (fr.wall >= 0) {
    const c = [(fr.wall >> 16) & 255, (fr.wall >> 8) & 255, fr.wall & 255], mx = Math.max(...c), mn = Math.min(...c), S = mx > 0 ? (mx - mn) / mx : 0;
    let H = 0; if (mx > mn) { const d = mx - mn; H = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; H *= 60; }
    const sCap = H < 35 || H > 300 ? 0.3 : H >= 200 ? 0.35 : 0.45;
    // gối mềm (knee) thay cho kẹp cứng: x = 1,45·S; x ≤ 0,75·trần giữ nguyên, trên đó nén mũ về ≤ 0,95·trần — không dồn đống tường
    // ở ĐÚNG trần (kẹp cứng: 10 % tường ảnh ở trần; W3-C desat cũ đã 5,9 %), tường đã bị kẹp desat cũng giãn xuống [0,75; 0,95]·trần
    if (S > 0.03) {
      const x = S * 1.45, k0 = 0.75 * sCap, S2 = x <= k0 ? x : k0 + 0.2 * sCap * (1 - Math.exp(-(x - k0) / (0.2 * sCap)));
      const q = c.map((v) => Math.max(0, Math.min(255, Math.round(mx - ((mx - v) * S2) / S))));
      fr = { ...fr, wall: (q[0] << 16) | (q[1] << 8) | q[2] }; stat('fp_wall_chroma'); if (x > k0) stat('fp_wall_chroma_knee');
    }
  }
  if (fr.wall >= 0) { b.wall = nearestWall(fr.wall); }
  // W7-A (A3f): ảnh thấy MÁI TÔN trên nhà ≤ 2 tầng ⇒ mái tôn sóng (dốc 2 mái / 1 mái nếu nền hẹp-sâu), màu tôn
  if (fr.roof === FP_ENUMS.roof.indexOf('tin') && b.floors <= 2 && b.roofType !== ROOF.GABLE_TON && b.roofType !== ROOF.SHED_TON) {
    const mr = b.mr || minRect(b.pts);
    b.roofType = mr && mr.d > 28 ? ROOF.FLAT_PARAPET : mr && mr.w / Math.max(1, mr.d) < 0.6 ? ROOF.SHED_TON : ROOF.GABLE_TON;
    if (b.roofType !== ROOF.FLAT_PARAPET) { b.roofColor = pickPair(rng(hash32(b.id + 'tin'))(), ROOFC[b.roofType]); stat('fp_roof_tin'); }
  }
  // DÃY GỘP (mặt phố dài hơn hẳn bề rộng nhà quan sát: ML gộp nhiều nhà ống thành 1 khối không chia lô được): quan sát chỉ tả
  // MỘT nhà trong dãy → không ép tầng trệt/biển/mái hiên/ban công/màu cho CẢ dãy (pano_092 h180: 1 cửa cuốn → cả dãy 5 bay
  // cửa cuốn trơn không biển). Giữ kiểu/tầng/tuổi + màu nền (chỉ số WALL_PALETTE); citygen giữ đa dạng từng bay như cũ.
  // (nhà KHÔNG có cạnh mặt phố — khối lớn ôm góc phố, citygen tự nâng cạnh hông thành mặt phố — dùng cạnh dài nhất: pano_092 h180)
  let fLmax = 0; const P = b.pts;
  for (let k = 0; k < P.length; k++) { if (b.fronts.length && !b.fronts.some((f) => f.k === k)) continue; const a = P[k], c = P[(k + 1) % P.length]; fLmax = Math.max(fLmax, Math.hypot(c[0] - a[0], c[1] - a[1])); }
  const partial = b.fpForce || (fr.widthM > 0 && fLmax > Math.max(2 * fr.widthM, fr.widthM + 6));
  if (partial) { stat('fp_partial'); if (b.fpForce) stat('fp_partial_forced'); fr = { ...fr, ground: -1, sign: { size: -1 }, awning: -1, balcony: -1, windows: -1, wall: -1, gsub: -1 }; }   // windows −1: không ép 1 bộ FU cho mọi bay của dãy
  const use = FP_USE.get(fr.ground);
  if (use !== undefined && !b.cbIn && b.fronts.length) b.info = (b.info & ~INFO.USE_MASK) | (use << INFO.USE_SHIFT);
  else if (!b.cbIn && b.fronts.length && (fr.style === FPS('glass_office') || fr.style === FPS('hotel_tower')) && fr.ground < 0) b.info = (b.info & ~INFO.USE_MASK) | (INFO.USE_OFFICE << INFO.USE_SHIFT);
  const rgb = (c) => (c >= 0 ? [(c >> 16) & 255, (c >> 8) & 255, c & 255] : [255, 255, 255]);
  const [wr, wg, wb] = rgb(fr.wall), sg = fr.sign || { size: -1 };
  const [br, bg, bb] = sg.bg >= 0 && sg.size > 0 ? rgb(sg.bg) : [255, 255, 255], [fr2, fg2, fb2] = sg.fg >= 0 && sg.size > 0 ? rgb(sg.fg) : [255, 255, 255];
  // màu 255,255,255 vừa là "trắng" vừa là "không rõ" ở kênh u8 → trắng thật lưu 254 (citygen coi 255×3 = không rõ)
  const u = (r, g, bl) => (r === 255 && g === 255 && bl === 255 ? [254, 254, 254] : [r, g, bl]);
  const W = fr.wall >= 0 ? u(wr, wg, wb) : [255, 255, 255], BG = sg.size > 0 && sg.bg >= 0 ? u(br, bg, bb) : [255, 255, 255], FG = sg.size > 0 && sg.fg >= 0 ? u(fr2, fg2, fb2) : [255, 255, 255];
  b.fp = { wallR: W[0], wallG: W[1], wallB: W[2], bgR: BG[0], bgG: BG[1], bgB: BG[2], fgR: FG[0], fgG: FG[1], fgB: FG[2],
    style: fr.style, balcony: fr.balcony, windows: fr.windows, ground: fr.ground, size: sg.size, span: sg.span || 0, awning: fr.awning,
    roof: fr.roof, age: fr.age, floors: fr.floors, conf: Math.min(254, Math.round(fr.w * 40)), gsub: fr.gsub ?? -1 };
  if (fr.gsub > 0) stat('fp_gsub');
  stat('fp_applied'); if (b.style !== st0) stat('fp_style_changed'); if (b.floors !== fl0) stat('fp_floors_changed');
}
for (const b of B) {
  const R = rng(hash32(b.id + 'attr'));
  const [cx, cz] = centroid(b.pts);
  const old = oldQuarter(cx, cz);
  const party0 = b.fronts.length > 0;
  const obs = b.obs || b.obsRow || null;
  const ob = obs ? obs[0] : null;
  const ostyle = obs ? obs.map((o) => o.style).join(' ').toLowerCase() : '';                       // kiểu: chỉ chữ "style"
  const ouse = obs ? obs.map((o) => o.style + ' ' + o.features).join(' ').toLowerCase() : '';     // công năng: style + features
  // --- kiểu ---
  let style;
  const mr = b.mr || minRect(b.pts);
  // W3-B: quan sát pano TẢ công trình công cộng / công sở / biệt thự / kiểu Pháp (không phải kho-xưởng) thắng luật "vùng cảng
  // → kho" (pano_020 h0: Trung tâm Hội nghị TP — tân cổ điển Pháp 3 tầng 70 m, footprint OSM lớn — từng thành KHO cửa cuốn)
  const obsNotShed = OBS_NOT_SHED_RX.test(ostyle) && !/kho|xưởng/.test(ostyle);
  // công trình công cộng/công sở KIỂU PHÁP (tân cổ điển/thuộc địa) ≤ 3 tầng theo pano → bộ mô-đun VILLA (cửa chớp, vòm, lan can
  // con tiện; trệt G_HOME0/G_CIVIC không dải biển); CIVIC giữ cho công sở hiện đại (bộ trệt G6 có G_GLASS mang dải biển).
  // VILLA trần 3 tầng → chỉ khi quan sát ≤ 3 tầng.
  const frenchCivic = /pháp|tân cổ điển|thuộc địa/.test(ostyle) && /công sở|trụ sở|cơ quan|ủy ban|uỷ ban|công trình công cộng|hội nghị|bưu điện|bảo tàng|nhà hát/.test(ostyle)
    && Math.max(0, ...(obs || []).map((o) => +o.floors || 0)) <= 3;
  if (portZone(cx, cz) && b.area > 250 && !b.lot && obsNotShed && !/industrial|warehouse/.test(b.cls)) stat('style_port_obs_override');
  if (/industrial|warehouse/.test(b.cls) || KHO_RX.test(b.name) || (portZone(cx, cz) && b.area > 250 && !b.lot && !obsNotShed) || (b.area > 2500 && !b.civic && !obsNotShed)) style = STYLE.SHED;
  else if (b.civic && !CIV_TALL.has(b.cls)) { style = frenchCivic ? STYLE.VILLA : STYLE.CIVIC; if (frenchCivic) stat('style_civic_french_villa'); }
  else if (/apartments/.test(b.cls) || /tập thể|chung cư/.test(ostyle)) style = STYLE.KTT;
  else if (CIV_TALL.has(b.cls) || /cao ốc|văn phòng|khách sạn|ngân hàng|tòa nhà|toà nhà|mặt kính|ốp kính|vách kính/.test(ostyle)) style = STYLE.GLASS;
  else if (/biệt thự|villa/.test(ostyle)) style = STYLE.VILLA;
  else if (/công sở|trụ sở|cơ quan|trường|ủy ban|uỷ ban|công trình công cộng|hội nghị/.test(ostyle) && b.area > 150) {
    style = frenchCivic ? STYLE.VILLA : STYLE.CIVIC;
    if (style === STYLE.VILLA) stat('style_civic_french_villa');
  }
  else if (/kho|xưởng/.test(ostyle) && b.area > 120) style = STYLE.SHED;
  else if (/pháp|cũ|cổ|thuộc địa/.test(ostyle)) style = STYLE.OLD;
  else if (!b.lot && !b.interior && b.area > 350 && b.area < 2500 && mr && mr.w / Math.max(1, mr.d) > 2.2 && mr.d > 8 && mr.d < 17) style = R() < 0.6 ? STYLE.KTT : STYLE.TUBE;
  else if (old) {
    const villaOK = !b.lot && !b.interior && b.area > 90 && b.area < 450 && mr && mr.w / Math.max(1, mr.d) < 1.8;
    style = villaOK && R() < 0.4 ? STYLE.VILLA : R() < 0.45 ? STYLE.OLD : STYLE.TUBE;
  } else style = !b.lot && !b.interior && b.area > 120 && b.area < 400 && mr && mr.w / Math.max(1, mr.d) < 1.5 && R() < 0.05 ? STYLE.VILLA
    : R() < (b.interior ? 0.12 : 0.15) ? STYLE.OLD : STYLE.TUBE;
  // khuôn viên Hải quân: công sở (CIVIC) — nhà ống/cũ có cạnh mặt phố ≥ 3 bay bị citygen vẽ thành DÃY CỬA HÀNG (wideF) bất kể
  // công năng → biển quán nhô trên đỉnh tường mỏ neo (pano_224/225 h270)
  if (b.cbIn && (style === STYLE.TUBE || style === STYLE.OLD || style === STYLE.VILLA || style === STYLE.KTT)) style = STYLE.CIVIC;
  // W3-B: nhà MẶT PHỐ trong khuôn viên (nón quan sát pano: biệt thự/công sở/trường/viện…) → kiểu VILLA/CIVIC (mô-đun trệt
  // không có cửa hàng/dải biển); cao ốc/KTT/kho giữ kiểu
  const pk = b.pk && b.fronts.length ? b.pk : null, pkk = pk ? pk.kind : '';
  if (pkk === 'compound' && !b.synth && (style === STYLE.TUBE || style === STYLE.OLD)) { style = pk.villa && b.area < 600 ? STYLE.VILLA : STYLE.CIVIC; stat('pk_style_' + (style === STYLE.VILLA ? 'villa' : 'civic')); }
  // --- tầng ---
  let floors = 0, fixed = false;
  if (b.nfl > 0) { floors = Math.round(b.nfl); fixed = true; }
  else if (b.hgt > 0) { floors = Math.max(1, Math.round((b.hgt - 0.6) / 3.3)); fixed = true; }
  else if (b.tallObs) { floors = b.tallObs; fixed = true; b.pano = 1; }
  else if (b.obs) {
    const o = b.obs[0];
    floors = o.fr ? o.fr[0] + Math.floor(R() * (o.fr[1] - o.fr[0] + 1)) : Math.round(b.obs.reduce((a, q) => a + q.floors, 0) / b.obs.length);
    fixed = true; b.pano = 1;
  } else if (b.obsRow) {
    const o = b.obsRow[0];
    floors = o.fr ? o.fr[0] + Math.floor(R() * (o.fr[1] - o.fr[0] + 1)) : Math.max(1, o.floors + (R() < 0.3 ? (R() < 0.5 ? -1 : 1) : 0));
    b.pano = 1;
  }
  if (!floors) {
    if (style === STYLE.SHED) floors = 1 + (R() < 0.3 ? 1 : 0);
    else if (style === STYLE.CIVIC) floors = 2 + Math.floor(R() * 3);
    else if (style === STYLE.KTT) floors = 4 + Math.floor(R() * 2);
    else if (b.area > 1200) floors = 4 + Math.floor(R() * 6);
    else if (b.area > 400 && !b.parent && !b.mass && b.src !== 'SYN' && mr && mr.w / Math.max(1, mr.d) < 1.7) floors = 3 + Math.floor(R() * 5);   // khối gọn lớn
    else {
      // phân bố địa phương: quan sát pano trong 80 m (≥ 4 quan sát) trộn 55% với phân bố chung
      const loc = new Array(12).fill(0); let nl = 0;
      obsGrid.query([cx - 80, cz - 80, cx + 80, cz + 80], (i) => { const o = OBS[i]; if (o.floors >= 1 && o.floors <= 6 && Math.hypot(o.px - cx, o.pz - cz) < 80) { loc[o.floors - 1]++; nl++; } });
      const base = b.interior ? FLOOR_W_IN : FLOOR_W;
      const sb = base.reduce((a, c) => a + c, 0);
      const w = new Array(12).fill(0).map((_, i) => (base[i] || 0) / sb * (nl >= 4 ? 0.45 : 1) + (nl >= 4 ? 0.55 * loc[i] / nl : 0));
      floors = 1 + pickW(R(), w);
      if (b.area < 25) floors = Math.min(floors, 2);
      // không bằng chứng: nhà "kim" 7-11 tầng trên nền < 100 m² giữa ô phố là nhiễu (pano chỉ thấy loại này ở mặt phố
      // lớn — nhà nghỉ/khách sạn mini) → lõi ô/ngõ ≤ 6 tầng; lô mặt phố p/s giữ đuôi 7-8 tầng của phân bố
      const fc = b.fronts[0] ? b.fronts[0].s.c : '';
      floors = Math.min(floors, (fc === 'p' || fc === 's') && b.area >= 45 ? 8 : 6);
      // "đuôi" 6-8 tầng (nhà nghỉ/khách sạn mini, nhà ống xây mới) trên mặt phố p/s/t: GIỮ khi làm trơn (không kéo
      // xuống còn láng giềng+2) — không thì mặt phố mất hết điểm nhô cao (đo: lô mặt phố 6+ tầng 1,3% vs pano 5,4%)
      if (floors >= 6 && (fc === 'p' || fc === 's' || fc === 't')) b.spike = 1;
    }
  }
  if (style === STYLE.GLASS && floors < 4 && !fixed) floors = 4 + Math.floor(R() * 4);
  // W3-B (AUDIT3 HEIGHT "nhà kim"/biệt thự 8-10 tầng: 152, 023, 225): đuôi 7-8 tầng bốc thăm KHÔNG cho lô hẹp < 90 m² (thật:
  // nhà ống 5-6 tầng là trần trên nền 4×15 m) và KHÔNG cho mặt phố khuôn viên / vùng biệt thự (≤ 4 tầng) khi không có số đo.
  // Không cộng "+1 tầng phố thương mại": trung bình số tầng mặt phố ≤ 25 m quanh 436 pano = 3,00 vs quan sát pano 3,06.
  if (!fixed && b.area < 90) floors = Math.min(floors, b.area < 60 ? 5 : 6);   // lô < 60 m² (≈ 4×15 m): ≤ 5 tầng
  if (!fixed && b.fronts.length && (pkk === 'compound' || zoneAt(cx, cz, nameAt) === 'villa')) floors = Math.min(floors, 4);
  if (b.synth) floors = Math.min(floors, b.interior ? 5 : 7);   // nhà SINH không bao giờ là cao ốc (cao ốc thật có footprint thật)
  if (b.shallow) floors = Math.min(floors, 3);                   // khối cơi nới nông trước nhà lùi: 1-3 tầng
  if (style === STYLE.VILLA) floors = Math.min(floors, 3);
  b.floors = Math.max(1, Math.min(40, floors)); b.fixed = fixed; b.style = style;
  // --- mái ---
  let rt = ROOF_BY_STYLE[style][pickW(R(), ROOF_BY_STYLE[style].map((p) => p[1]))][0];
  if (b.floors >= 7 && rt !== ROOF.FLAT) rt = ROOF.FLAT_PARAPET;
  if ((rt === ROOF.GABLE_TON || rt === ROOF.HIP_TILE) && mr && mr.d > 28) rt = ROOF.FLAT_PARAPET;   // mái dốc nhịp quá lớn → bằng
  b.roofType = rt; b.roofColor = pickPair(R(), b.area > 800 && rt !== ROOF.HIP_TILE ? ROOFC_BIG : ROOFC[rt]);
  // --- màu tường ---
  let wall = ob ? wallFromWords(obs.map((o) => o.color).join(', '), R()) : -1;
  if (wall < 0) wall = pickPair(R(), WALL_BY_STYLE[style]);
  b.wall = wall;
  // --- công năng tầng trệt ---
  const f0 = b.fronts[0];
  let use = INFO.USE_HOME;
  // trong khuôn viên Hải quân (sau tường mỏ neo, cbIn): USE_HOME TRƯỚC mọi nhánh — CIVIC/GLASS/SHED + USE_HOME chỉ có ở đây và
  // citygen đọc cặp này thành tầng trệt KHÔNG biển (G_CIVIC/G_WARE; review W3-A r3: nhánh cũ đặt sau CIVIC → không bao giờ chạy,
  // và CIVIC/GATE vẫn ra G_GLASS có dải biển → "BÁNH MÌ"/"SỬA XE MÁY" sau tường ở pano_224/225 h270)
  // (tích hợp W3: luật cbIn của W3-A đứng TRƯỚC luật khuôn viên pano của W3-B → mỗi nhà chỉ theo MỘT luật khuôn viên)
  if (b.cbIn) use = INFO.USE_HOME;
  else if (style === STYLE.GLASS) use = INFO.USE_OFFICE;
  else if (pkk === 'compound') use = style === STYLE.VILLA ? INFO.USE_HOME : INFO.USE_OFFICE;   // W3-B: khuôn viên — không bán hàng
  else if (pkk === 'home') use = INFO.USE_HOME;                                                 // W3-B: dãy nhà ở (pano)
  else if (style === STYLE.CIVIC || style === STYLE.SHED || (style === STYLE.VILLA && R() < 0.6)) use = INFO.USE_GATE;
  else if (/cửa hàng|shop|bán|quán|kinh doanh|biển|cửa cuốn|nhà hàng|cà phê|spa|showroom/.test(ouse)) use = INFO.USE_SHOP;
  else if (pkk === 'shop' || pkk === 'market') use = INFO.USE_SHOP;                            // W3-B: nón quan sát pano
  else if (pkk === 'home') use = INFO.USE_HOME;
  else if (f0) use = R() < shopProb(b, f0) ? INFO.USE_SHOP : INFO.USE_HOME;
  const roads = new Set(b.fronts.filter((f) => f.s.c !== 'h').map((f) => f.s.ri));
  b.info = (f0 ? ROADC.indexOf(f0.s.c) : 0) | (roads.size >= 2 ? INFO.CORNER : 0) | (use << INFO.USE_SHIFT) |
    ((pkk === 'compound' ? INFO.PK_COMPOUND : pkk === 'market' ? INFO.PK_MARKET : pkk === 'home' ? INFO.PK_HOME : 0) << INFO.PK_SHIFT);
  if (f0 && !b.synth) stat('use_' + ['home', 'shop', 'office', 'gate'][use]);
  if (b.fpr) applyFP(b, b.fpr);   // W4-A: vân tay mặt tiền thắng luật thống kê
  b.party0 = party0;
}
// làm trơn ±2 tầng giữa nhà sát nhau (không đụng nhà có số tầng chắc chắn: OSM/pano trực tiếp)
for (let pass = 0; pass < 2; pass++) for (let bi = 0; bi < B.length; bi++) {
  const b = B[bi]; if (b.fixed || b.shallow || b.style === STYLE.SHED || b.area > 1200) continue;
  let lo = -Infinity, hi = Infinity;
  grid.query([b.bb[0] - 0.8, b.bb[1] - 0.8, b.bb[2] + 0.8, b.bb[3] + 0.8], (j) => {
    if (j === bi) return; const o = B[j];
    // cao ốc/khối lớn cạnh dãy nhà ống không kéo dãy đó lên (từng sinh nhà "kim" 11 tầng sát khách sạn 13 tầng)
    if (o.area > 400 || o.floors >= 7 || o.spike || o.style === STYLE.SHED || o.style === STYLE.CIVIC || o.style === STYLE.GLASS) return;
    lo = Math.max(lo, o.floors - 2); hi = Math.min(hi, o.floors + 2);
  });
  if (lo > hi) continue;
  if (b.floors < lo) b.floors = lo; else if (b.floors > hi && !b.spike) b.floors = hi;
}
// 11b. (21/10/2026) NHÀ THẬT nhỏ trên MẢNH CỎ OSM KHÔNG có trong PARKS (< 600 m² / ngoài simplify): là chòi/ki-ốt vườn hoa,
//      không phải nhà ống — pano_404_h135 (mũi tây nam Nguyễn Du, mảnh cỏ 1296056651): chòi 2 T mái ngói cam + dãy nhà thấp
//      mái ngói đỏ, footprint Google rb2803/rb18883 từng thành nhà 3-4 T. Giữ hình, hạ ≤ 2 T (< 40 m²: 1 T), kiểu biệt thự
//      mái ngói, không biển hàng. Nhà trong đa giác PARKS: runtime claimPoly(PARKS) quyết định như cũ.
for (const b of B) {
  if (b.synth || b.area > 400) continue;
  const bb = bbox(b.pts);
  for (const r of RAW_PARKS) {
    if (r.inParks || r.bb[0] > bb[2] || r.bb[2] < bb[0] || r.bb[1] > bb[3] || r.bb[3] < bb[1]) continue;
    if (overlapArea(b.pts, r.p, 0.5) < 0.5 * b.area) continue;
    b.floors = Math.min(b.floors, b.area < 40 ? 1 : 2); b.style = STYLE.VILLA; b.fixed = 1;
    b.roofType = ROOF.HIP_TILE; b.roofColor = pickPair(rng(hash32(b.id + 'pav'))(), ROOFC[ROOF.HIP_TILE]);
    b.info = (b.info & ~INFO.USE_MASK) | (INFO.USE_HOME << INFO.USE_SHIFT);
    stat('park_pavilion'); console.log('   chòi vườn hoa:', b.id, centroid(b.pts).map((v) => v.toFixed(1)).join(','), b.floors + ' T', 'OSM', r.id);
    break;
  }
}
// 11c. (21/10/2026, vòng sửa 1) CHÒI VƯỜN HOA THẬT TRONG PARKS: footprint OSM có GHI num_floors 1-2, ≤ 200 m², tâm trong đa giác
//      PARKS = công trình vườn hoa thật (chòi/đình nghỉ/ki-ốt) — runtime claimPoly(PARKS,'park') từng GIẾT nó như mọi nhà trong
//      công viên ⇒ quảng trường Kim Đồng mất chòi mái ngói đỏ tường kem (OSM a7e8212c, 121 m², 1 T; ảnh pano_341 h090/h135,
//      pano_230 h270/h315, pano_195 h000, pano_342 h090 — 4 camera giao đúng tâm (587,5; −284,9)). Footprint ML (Google/MS) trong
//      công viên KHÔNG được giữ (hay là bồn cây/vòm/bóng cây). Kiểu: biệt thự mái ngói chóp, tường kem, không biển hàng.
//      Xuất RB_PARK_KEEP (tâm) → citygen miễn claim 'park'/'plaza' (claim khác: địa danh, clear… vẫn giết).
const PARK_KEEP = [];
for (const b of B) {
  if (b.synth || b.src !== 'OSM' || !(b.nfl >= 1 && b.nfl <= 2) || b.area > 200) continue;
  const [cx, cz] = centroid(b.pts);
  if (!inPolyList(PARK_POLYS, cx, cz)) continue;
  b.floors = Math.min(b.nfl, 2); b.style = STYLE.VILLA; b.fixed = 1; b.wall = 0;
  b.roofType = ROOF.HIP_TILE; b.roofColor = pickPair(rng(hash32(b.id + 'pav'))(), ROOFC[ROOF.HIP_TILE]);
  b.info = (b.info & ~INFO.USE_MASK) | (INFO.USE_HOME << INFO.USE_SHIFT);
  // vân tay ảnh: bỏ tầng trệt/biển/mái hiên (chữ 'shrine/kiosk' từng thành 2 bay cửa hàng bày hàng — ảnh: tường kem kín + cửa gỗ)
  if (b.fp) b.fp = { ...b.fp, ground: -1, gsub: -1, size: -1, span: 0, awning: -1, bgR: 255, bgG: 255, bgB: 255, fgR: 255, fgG: 255, fgB: 255 };
  PARK_KEEP.push([+cx.toFixed(1), +cz.toFixed(1)]);
  stat('park_pavilion_keep'); console.log('   chòi trong PARKS (giữ):', b.id, cx.toFixed(1) + ',' + cz.toFixed(1), b.floors + ' T', Math.round(b.area) + ' m²');
}
// 11d. W7-A (A3b, 22/10/2026) KI-ỐT / LÁN: nhà ĐỨNG RIÊNG (không sát nhà nào ≤ 0,3 m) và (nền < 35 m² mà không có quan sát ảnh nói
//      khác, hoặc ảnh nói lán/sạp chợ) ⇒ 1 tầng mái tôn. Nhà có số tầng nguồn (OSM/cao ốc) giữ. Đặt TRƯỚC bước 12 (tường chung
//      tính theo tầng nhà kề — nhà đứng riêng không có tường chung nên không lệch).
const KIOSK_DBG = [];
{
  const SHEDLIKE = new Set([FP_ENUMS.style.indexOf('shed'), FP_ENUMS.style.indexOf('market'), FP_ENUMS.style.indexOf('other')]);
  for (let bi = 0; bi < B.length; bi++) {
    const b = B[bi]; if (b.nfl > 0 || b.hgt > 0 || b.tallObs || b.floors <= 1 && (b.roofType === ROOF.GABLE_TON || b.roofType === ROOF.SHED_TON)) continue;
    const photoShed = b.fpr && SHEDLIKE.has(b.fpr.style) && b.floors <= 2 && b.area <= 150;
    // nền nhỏ: ảnh nói lán/sạp/khác (< 35 m²), hoặc KHÔNG quan sát nào và < 20 m² (vụn nhà sau/ki-ốt — 35 m² không ảnh bắt 710 nhà,
    // phần lớn nhà nhỏ trong ngõ: quá tay)
    // W7 FIXER (phản biện tích hợp đợt 7): nhánh KHÔNG ẢNH chỉ khi nhà ĐỨNG HẲN RIÊNG (khe ≥ 1,5 m tới mọi footprint — footprint ML
    // của dãy nhà ống hay hở 0,3–1 m giữa 2 nhà kề: 92/251 ca cũ khe < 1 m, gồm 2 nhà 4 T) và không phải nhà OSM CÓ TÊN (miếu/am/
    // chòi bảo vệ có tên: tên là bằng chứng riêng, mái tôn có thể sai). Nhánh ảnh (lán/sạp/khác) giữ khe 0,3 m như cũ
    // Đợt 7 phần còn lại (22/10, rà dư luật A3b): nhánh KHÔNG ẢNH bỏ nhà có MẶT PHỐ (cạnh ≤ 1,5 m facadeLine phố p/s/t/r/w):
    // pano_007 h315 (−617,9; 172,1) 19,6 m² — nhà ống 2 T trong dãy shophouse Quang Trung (khe ML 2,5 m) thành lán tôn 1 T.
    // Ki-ốt thật trên mặt phố có quan sát ảnh (nhánh ảnh); không ảnh thì chỉ nhà trong sân/ngõ/khuôn viên
    const streetFront = (b.fronts || []).some((f) => f.s.c !== 'h');
    const noPhotoTiny = b.area < 20 && !b.fpr && !(b.src === 'OSM' && b.name) && !streetFront;
    const tiny = (b.area < 35 && b.fpr && SHEDLIKE.has(b.fpr.style)) || noPhotoTiny;
    if (!photoShed && !tiny) continue;
    let touch = false, gap = Infinity;
    grid.query([b.bb[0] - 3, b.bb[1] - 3, b.bb[2] + 3, b.bb[3] + 3], (j) => { if (j !== bi) gap = Math.min(gap, polyDist(b.pts, B[j].pts)); });
    touch = gap < (photoShed || (b.fpr && SHEDLIKE.has(b.fpr.style)) ? 0.3 : 1.5);
    if (DUMP) KIOSK_DBG.push({ id: b.id, src: b.src, synth: b.synth ? 1 : 0, hasName: !!b.name, c: centroid(b.pts).map((v) => +v.toFixed(1)), area: +b.area.toFixed(1), fl0: b.floors, photo: photoShed ? 1 : 0, fpr: b.fpr ? 1 : 0, sf: streetFront ? 1 : 0, gap: +Math.min(gap, 9).toFixed(2), touch: touch ? 1 : 0 });
    if (touch) continue;
    b.floors = 1; b.fixed = true;
    const mr = b.mr || minRect(b.pts);
    b.roofType = mr && mr.w / Math.max(1, mr.d) < 0.6 ? ROOF.SHED_TON : ROOF.GABLE_TON;
    b.roofColor = pickPair(rng(hash32(b.id + 'kiosk'))(), ROOFC[b.roofType]);
    stat(photoShed ? 'kiosk_photo' : 'kiosk_tiny');
  }
}
// E3b D: tầng/kiểu của footprint giữ lấy từ quan sát 016–019 đủ điều kiện.
// Veto nhà thật vẫn đánh giá bình thường; báo cáo trace ghi nếu có ứng viên bị loại.
for (const b of B) if (b.hdRestore) {
  b.floors=b.hdRestore.floors; b.fixed=true;
  const kind=b.hdRestore.style;
  b.style=kind==='tube_old'||kind==='colonial'?STYLE.OLD:kind==='villa'?STYLE.VILLA:STYLE.TUBE;
  if (b.fp) b.fp={...b.fp,floors:b.floors,style:FP_ENUMS.style.indexOf(kind)};
  if (b.floors>2 && b.roofType===ROOF.SHED_TON) b.roofType=ROOF.FLAT_PARAPET;
  stat('hd_restored');
}
// E3b #8: áp CUỐI mọi luật tầng (kể cả applyFP và 11d), trước edgeCover/encode.
// Giữ hình học, kiểu và màu; bỏ biển cửa hàng/ngân hàng bị tia xa gán lên khu bệnh viện.
for (const b of B) if (FLOORS_OWNER[b.osmWayId]) {
  b.floors = FLOORS_OWNER[b.osmWayId]; b.fixed = true; b.roofType = ROOF.FLAT_PARAPET;
  b.info = (b.info & ~(INFO.USE_MASK | INFO.PK_MASK)) | (INFO.PK_COMPOUND << INFO.PK_SHIFT);
  if (b.fp) b.fp = { ...b.fp, floors: b.floors, ground: FPG('home'), size: 0, span: 0, gsub: 0 };
  stat('owner_hospital_floors');
}
// 11e. W7-A (A2) DÃY RỘNG không màu ảnh (citygen wideF: mặt phố ≥ 3 bay ≈ 10,5 m, ≤ 5 tầng, nhà ống/cũ): màu nền b.wall = MODE có
//      trọng số khoảng cách (1 − d/80, ≤ 80 m, CÙNG phố–cùng phía) của tường ĐO TRÊN ẢNH (b.fp.wall) thay cho bảng màu theo kiểu
{
  const photo = [];
  for (const b of B) if (b.fp && !(b.fp.wallR === 255 && b.fp.wallG === 255 && b.fp.wallB === 255) && b.fronts.length && b.fronts[0].s.c !== 'h') {
    const [cx, cz] = centroid(b.pts); photo.push({ x: cx, z: cz, ri: b.fronts[0].s.ri, sg: b.fronts[0].sg, w: b.wall });
  }
  const pg = new Grid(40); photo.forEach((p, i) => pg.insert(i, [p.x, p.z, p.x, p.z]));
  for (const b of B) {
    if (!(b.style === STYLE.TUBE || b.style === STYLE.OLD) || b.floors > 5 || !b.fronts.length || b.cbIn) continue;
    if (b.fp && !(b.fp.wallR === 255 && b.fp.wallG === 255 && b.fp.wallB === 255)) continue;   // đã có màu ảnh
    const P = b.pts, f0 = b.fronts[0]; let fl = 0;
    for (const f of b.fronts) fl = Math.max(fl, Math.hypot(P[(f.k + 1) % P.length][0] - P[f.k][0], P[(f.k + 1) % P.length][1] - P[f.k][1]));
    if (Math.round(fl / 4.2) < 3) continue;
    const [cx, cz] = centroid(P); const vote = new Map();
    pg.query([cx - 80, cz - 80, cx + 80, cz + 80], (i) => { const p = photo[i]; if (p.ri !== f0.s.ri || p.sg !== f0.sg) return; const d = Math.hypot(p.x - cx, p.z - cz); if (d > 80) return; vote.set(p.w, (vote.get(p.w) || 0) + 1 - d / 80); });
    if (!vote.size) continue;
    let bw = -1, bv = 0; for (const [w, v] of [...vote.entries()].sort((p, q) => p[0] - q[0])) if (v > bv) { bv = v; bw = w; }
    if (bw >= 0 && bw !== b.wall) { b.wall = bw; stat('wide_wall_neighbour'); } else stat('wide_wall_same');
  }
}
lap('thuộc tính');

// ======================================================================================================
// 12. LOẠI CẠNH: TƯỜNG CHUNG (song song, ≤ 0,8 m, phủ gần trọn cạnh) → PARTY + edgeCover = tầng thấp nhất của nhà che;
//     mặt phố → FRONT; ngược hướng mặt tiền chính → BACK; còn lại SIDE
// ======================================================================================================
let nParty = 0, nFrontE = 0, nBackE = 0, nSideE = 0;
for (let bi = 0; bi < B.length; bi++) {
  const b = B[bi], P = b.pts, n = P.length;
  b.edge = new Array(n).fill(EDGE.SIDE); b.cover = new Array(n).fill(0);
  const nbs = []; grid.query([b.bb[0] - 0.9, b.bb[1] - 0.9, b.bb[2] + 0.9, b.bb[3] + 0.9], (j) => { if (j !== bi) nbs.push(j); });
  const fset = new Map(b.fronts.map((f) => [f.k, f]));
  const fn = b.fronts[0] ? [b.fronts[0].sg * b.fronts[0].s.nx, b.fronts[0].sg * b.fronts[0].s.nz] : null;   // pháp tuyến VÀO ô của mặt tiền chính
  for (let k = 0; k < n; k++) {
    const a = P[k], c = P[(k + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.05) continue;
    const ex = (c[0] - a[0]) / L, ez = (c[1] - a[1]) / L, nx = -ez, nz = ex;
    // khoảng phủ trên cạnh [0, L]
    const iv = []; let minF = Infinity;
    for (const j of nbs) {
      const Q = B[j].pts;
      for (let m = 0; m < Q.length; m++) {
        const p = Q[m], q = Q[(m + 1) % Q.length], Lq = Math.hypot(q[0] - p[0], q[1] - p[1]); if (Lq < 0.3) continue;
        const qx = (q[0] - p[0]) / Lq, qz = (q[1] - p[1]) / Lq;
        if (qx * ex + qz * ez > -0.985) continue;   // song song NGƯỢC chiều (2 nhà kề nhau)
        const dp = (p[0] - a[0]) * nx + (p[1] - a[1]) * nz, dq = (q[0] - a[0]) * nx + (q[1] - a[1]) * nz;
        if (dp < -0.25 || dq < -0.25 || dp > 0.15 || dq > 0.15) continue;   // cạnh láng giềng sát (đã khép khe ở 9b), cách ≤ 15 cm
        let t0 = (p[0] - a[0]) * ex + (p[1] - a[1]) * ez, t1 = (q[0] - a[0]) * ex + (q[1] - a[1]) * ez;
        if (t0 > t1) [t0, t1] = [t1, t0];
        t0 = Math.max(0, t0); t1 = Math.min(L, t1);
        if (t1 - t0 > 0.3) { iv.push([t0, t1]); minF = Math.min(minF, B[j].floors); }
      }
    }
    if (iv.length) {
      iv.sort((p, q) => p[0] - q[0]);
      let cov = 0, cur = null;
      for (const v of iv) { if (!cur || v[0] > cur[1]) { if (cur) cov += cur[1] - cur[0]; cur = v.slice(); } else cur[1] = Math.max(cur[1], v[1]); }
      if (cur) cov += cur[1] - cur[0];
      if (L - cov <= 0.6) { b.edge[k] = EDGE.PARTY; b.cover[k] = minF; nParty++; continue; }
    }
    if (fset.has(k)) { b.edge[k] = EDGE.FRONT; nFrontE++; continue; }
    if (fn && nx * fn[0] + nz * fn[1] > 0.7) { b.edge[k] = EDGE.BACK; nBackE++; continue; }   // ngoài-pháp-tuyến cùng chiều "vào ô" = mặt sau
    nSideE++;
  }
}
ST.edges = { party: nParty, front: nFrontE, back: nBackE, side: nSideE };
lap('loại cạnh');

// W3-B: TƯỜNG RÀO / HÀNG RÀO SẮT / RÀO TÔN mặt phố + CỔNG (bước 7) → RB_PARCELS, js/parcels.js dựng lúc chạy.
//   walls: [kind (parcels_ev.WALL), màu, x0, z0, x1, z1, …] polyline ở facadeLine + 0,3 m (mép sau vỉa hè), thứ tự bất kỳ
//   gates: [x, z, góc dọc tường (rad), bề rộng, kind, chòi gác 0/1, theo tia pano 0/1, màu như tường]
// 13b. W7-A (A4, 22/10/2026) TƯỜNG RÀO / CỔNG THEO ẢNH. (1) Nhà THẬT lùi sau vỉa hè (≥ 2 m) mà ≥ 2 VIEW ảnh thấy tường xây /
//      hàng rào sắt / cổng (openGround) ở đúng chỗ tia camera cắt mép sau vỉa hè (facadeLine + 0,3 m) trước nhà đó ⇒ dãy tường
//      dọc mặt phố trước nhà (đoạn trùng nhà khác / sát camera < 3,5 m / đã có tường bỏ) + cổng tại điểm tia 'gate' (ghi chú
//      trang trọng — quân đội, vòm lớn, trụ biểu — ⇒ cổng MONUMENT). (2) Tường rào sinh (bước 7) mà ≥ 2 view ảnh thấy NHÀ GẦN
//      (không tường/rào/cổng) đúng chỗ tia cắt tường ⇒ bỏ đoạn đó (nhà thật sát vỉa hè — pano_255 h180, pano_540 h135).
const COMPOUND_DBG = [];
if (FPD) {
  const OC = Object.fromEntries((FPD.openCols || []).map((k, i) => [k, i]));
  const OPEN = FPD.open || [];   // phản biện bản gọn D6: facade_fp cũ không có openGround ⇒ bỏ qua 13b thay vì TypeError cuối chuỗi
  const CF = Object.fromEntries(FPD.cols.map((k, i) => [k, i]));
  const KIND = FPD.enums.openKind || OPEN_KINDS;
  const T = Math.tan(((FPD.halfFov || 49.4) * Math.PI) / 180);
  const caster = makeCaster(B.map((b) => b.pts));
  const tranPhuOwner = TRAN_PHU_PARCEL ? B.indexOf(TRAN_PHU_PARCEL.body) : -1;
  // đoạn phố camera đứng: |lệch ngang| nhỏ nhất trong hành lang (t 0..1)
  const camSeg = new Map();
  const segOfCam = (pi) => {
    if (camSeg.has(pi)) return camSeg.get(pi);
    const [, px, pz] = FPD.panos[pi]; let best = null, bv = 1e9;
    segGrid.query([px - 1, pz - 1, px + 1, pz + 1], (i) => { const s = SEGS[i]; if (s.c === 'h') return; const [t, v] = segLocal(s, px, pz); if (t < -0.05 || t > 1.05 || Math.abs(v) > s.fl + 1) return; if (Math.abs(v) < bv) { bv = Math.abs(v); best = s; } });
    camSeg.set(pi, best); return best;
  };
  // điểm tia (x ảnh) cắt mép sau vỉa hè phía nó nhìn: { s, sg, u, x, z, t }
  const crossWall = (pi, h, x, tMax) => {
    const s = segOfCam(pi); if (!s) return null;
    const [, px, pz] = FPD.panos[pi];
    const a = ((h + (Math.atan((x - 0.5) * 2 * T) * 180) / Math.PI) * Math.PI) / 180, dx = Math.sin(a), dz = -Math.cos(a);
    const dn = dx * s.nx + dz * s.nz; if (Math.abs(dn) < 0.35) return null;
    const sg = dn > 0 ? 1 : -1, v0 = segLocal(s, px, pz)[1];
    const t = (sg * (s.fl + 0.3) - v0) / dn; if (t < 2 || t > tMax) return null;
    const X = px + dx * t, Z = pz + dz * t, [ts] = segLocal(s, X, Z); if (ts < 0 || ts > 1) return null;
    return { s, sg, u: X * s.ux + Z * s.uz, x: X, z: Z, t, dx, dz };
  };
  const TMAX = [24, 40, 0, 32];   // near / mid / far (bỏ) / không rõ
  // (1) tường/cổng trước nhà thật lùi
  const ev = new Map();   // `${bi}|${segIdx}|${sg}` → { bi, s, sg, views:Set, kinds:{}, gates:[], mono }
  const CIVIC_ST = new Set(['civic', 'neoclassical'].map((k) => FP_ENUMS.style.indexOf(k)));
  for (let gi = 0; gi < OPEN.length; gi++) {
    const g = OPEN[gi], kind = KIND[g[OC.kind]];
    if (kind !== 'wall_masonry' && kind !== 'fence_iron' && kind !== 'gate') continue;
    const d = g[OC.depth] < 0 ? 3 : g[OC.depth]; if (d === 2) continue;
    const m = 0.1 * (g[OC.x1] - g[OC.x0]);
    for (let k = 0; k < 5; k++) {
      const x = g[OC.x0] + m + ((g[OC.x1] - g[OC.x0] - 2 * m) * k) / 4;
      const c = crossWall(g[OC.pano], g[OC.heading], x, TMAX[d]); if (!c) continue;
      if (buildingAt(c.x, c.z) >= 0) continue;                                  // tường rơi vào nhà: nhà sát vỉa — không phải sân
      const hit = caster.cast(c.x, c.z, c.dx, c.dz, null, 30); if (!hit || hit.t < 2) continue;   // sân sâu > 30 m: chỉ gợi ý cổng (dưới)
      const b = B[hit.bi]; if (b.synth || b.cbIn || inLMc(b)) continue;
      if (DUMP && b.osmWayId === 737465374) TRAN_PHU_PARCEL_TRACE.push({
        view: FPD.panos[g[OC.pano]][0] + '_h' + g[OC.heading], kind,
        part: b.tranPhuLot === undefined ? 'body' : 'lot:' + b.tranPhuLot,
        point: [c.x, c.z], setback: hit.t, road: c.s.ri, side: c.sg });
      // Hai view của cùng khu đất không được mất ngưỡng 2 view khi trúng hai lô mới.
      const owner = b.osmWayId === 737465374 ? tranPhuOwner : hit.bi;
      const key = owner + '|' + SEGS.indexOf(c.s) + '|' + c.sg;
      let e = ev.get(key); if (!e) ev.set(key, (e = { bi: owner, s: c.s, sg: c.sg, views: new Set(), kinds: {}, gates: [], setback: [] }));
      e.views.add(g[OC.pano] * 1000 + g[OC.heading]); e.kinds[kind] = (e.kinds[kind] || 0) + 1; e.setback.push(hit.t);
      // W7 FIXER: mỗi điểm cổng giữ VIEW + cờ trang trọng của nó (cụm cổng tách riêng, trang trọng cần ≥ 2 view — dưới)
      if (kind === 'gate') { const mf = OC.mono !== undefined ? g[OC.mono] : 0; e.gates.push([c.x, c.z, g[OC.pano] * 1000 + g[OC.heading], mf === 1 || (mf === 2 && (b.civic || (b.fpr && CIVIC_ST.has(b.fpr.style)))) ? 1 : 0]); }
    }
  }
  // quan sát NHÀ có trệt 'gate' + ghi chú trang trọng (pano_153 h000 "monumental central arch … star emblem", "barracks gatehouse
  // wing") → gợi ý cổng MONUMENT ở điểm tia cắt mép sau vỉa hè (chỉ thành cổng khi có dãy tường khuôn viên đi qua ≤ 1,2 m)
  // W7 FIXER (phản biện tích hợp đợt 7): MỘT quan sát không đủ — pano_208 h127 'government office block with colonnade… entrance
  // gate' (ORNATE 'colonnade' + civic) dựng cổng portal 4,6 m trước trụ sở công an mà ảnh là trụ gạch ~2,5 m + cổng trượt. Như mọi
  // luật A4: gợi ý trang trọng chỉ thành khi CỤM điểm (≤ 8 m) có ≥ 2 VIEW khác nhau
  const monoObs = [], monoHints = [];
  for (const o of FPD.obs) {
    // Đợt 7 phần còn lại (22/10): quan sát NHÀ chỉ nhận cờ trang trọng 1 (MONO_RX quân đội/tượng đài/khải hoàn/ngôi sao); cờ 2
    // (ORNATE 'monumental/portico/colonnade') trên ghi chú NHÀ tả KIẾN TRÚC chính nhà đó, không phải cổng — pano_078 h225/h270
    // 'monumental cultural hall, tall white columns' (trệt đọc nhầm 'gate'): ảnh là hàng rào sắt + cổng vòm trắng nhỏ, hiên cột
    // nằm SAU rào ⇒ cổng portal 4,6 m bịa (lộ ra khi gợi ý cổng không còn chỉ nằm trên đoạn dài nhất). Dòng openGround 'gate' giữ cờ 2
    if (!(CF.mono !== undefined && o[CF.mono] === 1 && o[CF.ground] === FP_ENUMS.ground.indexOf('gate'))) continue;
    const c = crossWall(o[CF.pano], o[CF.heading], (o[CF.x0] + o[CF.x1]) / 2, 45); if (!c) continue;
    monoObs.push([c.x, c.z, o[CF.pano] * 1000 + o[CF.heading]]);
  }
  { const used = new Uint8Array(monoObs.length);
    for (let i = 0; i < monoObs.length; i++) {
      if (used[i]) continue;
      const cl = []; for (let j = i; j < monoObs.length; j++) if (!used[j] && Math.hypot(monoObs[j][0] - monoObs[i][0], monoObs[j][1] - monoObs[i][1]) <= 8) { used[j] = 1; cl.push(monoObs[j]); }
      if (new Set(cl.map((q) => q[2])).size < 2) { stat('compound_mono_hint_1view'); continue; }
      monoHints.push([cl.reduce((p, q) => p + q[0], 0) / cl.length, cl.reduce((p, q) => p + q[1], 0) / cl.length, 1]);
    } }
  let nRun = 0, nGate = 0, nMono = 0, lenAdd = 0;
  const hg = new Grid(16); PWALLS.segs.forEach((q, i) => hg.insert(i, [Math.min(q.a[0], q.b[0]) - 2, Math.min(q.a[1], q.b[1]) - 2, Math.max(q.a[0], q.b[0]) + 2, Math.max(q.a[1], q.b[1]) + 2]));
  const have = (x, z) => { let h = false; hg.query([x, z, x, z], (i) => { const q = PWALLS.segs[i]; if (!h && segDist(x, z, q.a[0], q.a[1], q.b[0], q.b[1]) < 1.5) h = true; }); return h; };
  for (const e of [...ev.values()].sort((p, q) => p.bi - q.bi || p.s.ri - q.s.ri || p.s.k - q.s.k || p.sg - q.sg)) {
    if (e.views.size < 2) continue;
    const sb = e.setback.slice().sort((p, q) => p - q)[e.setback.length >> 1];
    if (sb < 2 || sb > 25) continue;
    const F = frontFrame({ s: e.s, sg: e.sg });
    // Span khu đất cũ giữ tường/cổng; phép thử buildingAt bên dưới vẫn dùng lô thật.
    const P = e.bi === tranPhuOwner ? TRAN_PHU_PARCEL.original : B[e.bi].pts, us = P.map((p) => F.loc(p[0], p[1])[0]);
    const u0s = e.s.ax * e.s.ux + e.s.az * e.s.uz;
    const ua = Math.max(Math.min(...us), u0s), ub = Math.min(Math.max(...us), u0s + e.s.L);
    if (ub - ua < 3) continue;
    const kind = (e.kinds.wall_masonry || 0) > (e.kinds.fence_iron || 0) ? WALL.MASONRY : WALL.FENCE;
    const col = kind === WALL.MASONRY ? (hash32(B[e.bi].id + 'cw') % 3 === 0 ? 0 : 1) : (hash32(B[e.bi].id + 'cw') & 1);
    // mẫu 0,5 m: bỏ đoạn trong nhà / sát camera / trùng tường đã có
    let cur = null; const pieces = [];
    for (let u = ua; u <= ub + 1e-6; u += 0.5) {
      const uu = Math.min(u, ub), [x, z] = F.world(uu, 0.3);
      // phản biện bản gọn (niceToHave): miệng ngõ/lối đi OSM cắt ngang dãy tường mới ⇒ để khe (bước lấp khe đã có veto này;
      // parcels.js chỉ cắt tường theo mặt đường xe nên lối đi bộ vào khuôn viên/ngõ từng bị bít)
      const alley = alleyMouth([F.world(uu - 0.9, -0.7), F.world(uu + 0.9, -0.7), F.world(uu + 0.9, 1.3), F.world(uu - 0.9, 1.3)], e.s.ux, e.s.uz);
      if (alley) stat('compound_alley_gap_samples');
      const ok = buildingAt(x, z) < 0 && !nearCam(x, z, 3.5) && !have(x, z) && !alley;
      if (ok) { if (!cur) cur = [u, u]; else cur[1] = u; } else if (cur) { pieces.push(cur); cur = null; }
    }
    if (cur) pieces.push(cur);
    let any = false;
    const behind = new Set([e.bi]);   // W7 FIXER: MỌI nhà có mặt trước nằm sau dãy tường mới (tia vào trong mỗi 1 m, ≤ lùi + 6 m)
    for (const [a, b] of pieces) {
      if (b - a < 3) continue;
      PWALLS.add(kind, col, F.world(a, 0.3), F.world(Math.min(b, ub), 0.3), `${e.s.ri}|${e.sg}`, null, e.sg);
      any = true; lenAdd += b - a;
      for (let u = a + 0.5; u < Math.min(b, ub); u += 1) { const [x, z] = F.world(u, 0.3), h = caster.cast(x, z, F.nx, F.nz, null, sb + 6); if (h && h.t <= sb + 6) behind.add(h.bi); }
    }
    if (any) {
      nRun++;
      // W7 FIXER (phản biện tích hợp đợt 7, pano_547 h270 / pano_088 h180): nhà SAU dãy tường khuôn viên mới không giữ mặt tiền
      // cửa hàng + biển ('PHỞ BÒ'/'ĐIỆN THOẠI' sau tường 2,3 m) ⇒ USE_HOME (nếu đang bán hàng) + kiểu ô KHUÔN VIÊN (citygen rc 3 cả
      // trên dãy gộp/cạnh nâng) + trệt ảnh = NHÀ Ở, không biển, không mái hiên. LƯU Ý citygen: USE_HOME (rc 3) trên nhà ống vẫn lấy bộ GH
      // (G_SHUT0/G_GATE/G_SHUT1 CÓ dải biển — pano_547 h270 vẫn 'PHỞ BÒ' sau rào) ⇒ phải ép vân tay trệt 'home' (bộ FG6 = G_HOME0/1/2,
      // không biển); nhà chưa có vân tay nhận vân tay tối thiểu (mọi kênh 'không rõ' trừ trệt/biển/mái hiên). Trệt ảnh cổng/tường giữ
      for (const bj of [...behind].sort((p, q) => p - q)) {
        const bb = B[bj];
        stat('compound_behind');
        if (((bb.info & INFO.USE_MASK) >> INFO.USE_SHIFT) === INFO.USE_SHOP) { bb.info = (bb.info & ~INFO.USE_MASK) | (INFO.USE_HOME << INFO.USE_SHIFT); stat('compound_shop_to_home'); }
        if (!(bb.info & INFO.PK_MASK)) bb.info |= INFO.PK_COMPOUND << INFO.PK_SHIFT;
        const g0 = bb.fp ? bb.fp.ground : -1;
        if (g0 !== FPG('gate') && g0 !== FPG('wall')) {
          const base = bb.fp || { wallR: 255, wallG: 255, wallB: 255, style: -1, balcony: -1, windows: -1, roof: -1, age: -1, floors: -1, conf: 0 };
          bb.fp = { ...base, ground: FPG('home'), gsub: -1, size: FP_ENUMS.size.indexOf('none'), span: 0, awning: FP_ENUMS.awning.indexOf('none'), bgR: 255, bgG: 255, bgB: 255, fgR: 255, fgG: 255, fgB: 255 };
          stat(g0 >= 0 ? 'compound_fp_home_had' : 'compound_fp_home_new');
        }
      }
    }
    // cổng theo ảnh: gợi ý cả cho dãy tường ĐÃ CÓ từ bước 7 (pano_153: tường khuôn viên quân đội có sẵn, thiếu cổng trang trọng)
    if (!any && !e.gates.length) continue;
    // W7 FIXER: cổng theo CỤM dọc mặt phố (khe > 4 m = cổng khác) — trước đây trung bình MỌI điểm cổng ⇒ khuôn viên 2 cổng thật
    // ra 1 cổng giữa tường đặc. Cụm ≥ 2 view giữ hết; không cụm nào đủ 2 view ⇒ giữ cụm nhiều điểm nhất (như trước: 1 cổng).
    // Trang trọng: ≥ 2 view của CỤM đó gắn cờ trang trọng
    let monoE = 0;
    if (e.gates.length) {
      const G = e.gates.map(([x, z, vk, m]) => [F.loc(x, z)[0], vk, m]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const cls = []; for (const g of G) { const c = cls[cls.length - 1]; if (c && g[0] - c[c.length - 1][0] <= 4) c.push(g); else cls.push([g]); }
      let keepC = cls.filter((c) => new Set(c.map((g) => g[1])).size >= 2);
      if (!keepC.length) keepC = [cls.reduce((p, c) => (c.length > p.length ? c : p), cls[0])];
      for (const c of keepC) {
        const mono = new Set(c.filter((g) => g[2]).map((g) => g[1])).size >= 2 ? 1 : 0;
        const [hx, hz] = F.world(c.reduce((p, g) => p + g[0], 0) / c.length, 0.3);
        PWALLS.gateHints.push([hx, hz, mono]); nGate++; if (mono) { nMono++; monoE++; }
      }
      if (keepC.length > 1) stat('compound_gate_multi');
    }
    COMPOUND_DBG.push({ id: B[e.bi].id, c: centroid(P).map((v) => +v.toFixed(1)), kind, views: e.views.size, setback: +sb.toFixed(1), len: +(ub - ua).toFixed(1), gates: e.gates.length, mono: monoE,
      v: [...e.views].map((k) => FPD.panos[Math.floor(k / 1000)][0] + '_h' + String(k % 1000).padStart(3, '0')) });
  }
  for (const h of monoHints) { PWALLS.gateHints.push(h); nMono++; }
  ST.compound_runs = nRun; ST.compound_gate_hints = nGate; ST.compound_gate_mono = nMono; ST.compound_len_m = Math.round(lenAdd);
  // (2) bỏ tường rào SINH nơi ảnh thấy NHÀ gần sát vỉa hè (không tường/rào/cổng) ở ≥ 2 view
  const flush = new Map();   // chỉ số seg PWALLS → Set view
  const WALLK = new Set(['wall_masonry', 'fence_iron', 'gate', 'hoarding_tin']);
  const vOpen = new Map(); for (const g of OPEN) { const k = g[OC.pano] * 1000 + g[OC.heading]; let l = vOpen.get(k); if (!l) vOpen.set(k, (l = [])); l.push(g); }
  const STY_BLD = new Set(['tube', 'tube_old', 'colonial', 'neoclassical', 'villa', 'apartment', 'glass_office', 'hotel_tower', 'civic'].map((k) => FP_ENUMS.style.indexOf(k)));
  const nSeg0 = PWALLS.segs.length, wg = new Grid(16);
  for (let i = 0; i < nSeg0; i++) { const q = PWALLS.segs[i]; wg.insert(i, [Math.min(q.a[0], q.b[0]) - 1, Math.min(q.a[1], q.b[1]) - 1, Math.max(q.a[0], q.b[0]) + 1, Math.max(q.a[1], q.b[1]) + 1]); }
  for (const o of FPD.obs) {
    if (o[CF.depth] !== 0 || !STY_BLD.has(o[CF.style]) || o[CF.ground] === FP_ENUMS.ground.indexOf('gate') || o[CF.ground] === FP_ENUMS.ground.indexOf('wall')) continue;
    const vk = o[CF.pano] * 1000 + o[CF.heading], ops = vOpen.get(vk) || [];
    for (const x of [0.35, 0.5, 0.65].map((f) => o[CF.x0] + f * (o[CF.x1] - o[CF.x0]))) {
      if (ops.some((g) => WALLK.has(KIND[g[OC.kind]]) && x >= g[OC.x0] && x <= g[OC.x1])) continue;
      const c = crossWall(o[CF.pano], o[CF.heading], x, 24); if (!c) continue;
      wg.query([c.x - 1, c.z - 1, c.x + 1, c.z + 1], (i) => {
        const q = PWALLS.segs[i]; if (q.kind !== WALL.FENCE && q.kind !== WALL.MASONRY) return;
        if (segDist(c.x, c.z, q.a[0], q.a[1], q.b[0], q.b[1]) > 1.0) return;
        let f = flush.get(i); if (!f) flush.set(i, (f = new Set())); f.add(vk);
      });
    }
  }
  // CHỈ ĐẾM, KHÔNG BỎ (duyệt ảnh 22/10): bỏ 80 đoạn không cải thiện chính 2 ca động lực (pano_255 h180, pano_540 h135 — hàng rào
  // trong khung là đoạn khác, vẫn còn) mà làm hỏng pano_084 h135 (cổng + cửa cuốn sát hè thật ⇒ mất rào, lộ nhà biển đen): người
  // đọc ảnh tả NHÀ SAU CỔNG là "near" mà không ghi cổng ⇒ "≥ 2 view thấy nhà gần" không đủ phân biệt
  let nDrop = 0;
  for (const [, f] of flush) if (f.size >= 2) nDrop++;
  ST.compound_wall_flush_cand = nDrop;
  lap(`tường rào/cổng theo ảnh: +${nRun} dãy (${ST.compound_len_m} m), ${nGate} cổng (${nMono} trang trọng), ${nDrop} đoạn ứng viên "sát nhà" (không bỏ)`);
}
// ======================================================================================================
// 13. GHI + THỐNG KÊ   (W7 FIXER: dời xuống SAU 13b — 13b đổi info/fp nhà sau tường khuôn viên mới)
// ======================================================================================================
const out = [];
for (const b of B) {
  const flags = (b.src === 'OSM' ? FLAG.OSM : b.src === 'GG' ? FLAG.GOOGLE : b.src === 'MS' ? FLAG.MS : 0) | (b.synth ? FLAG.SYNTH : 0) |
    (b.lot ? FLAG.LOT : 0) | (b.area > 800 ? FLAG.BIG : 0) | (b.pano ? FLAG.PANO : 0) |
    // EDIT: mọi mảnh tách từ footprint gốc (b.parent: lô, khối sau, ô lưới khối dính) cũng là hình học đã sửa
    (!b.synth && (b.parent || b.clipped || b.snapped || b.lot || b.deep || b.cut || b.squared || b.grown || b.grown2 || b.notch || b.closed || b.ovcut || b.guard) ? FLAG.EDIT : 0);
  out.push({ pts: b.pts, rect: b.rect || null, edge: b.edge, cover: b.cover, floors: b.floors, style: b.style, wall: b.wall,
    roofType: b.roofType, roofColor: b.roofColor, flags, info: b.info, seed: hash32(b.id + 's') & 0xffff, fp: b.fp || null });
}
// ổn định thứ tự: theo ô 64 m rồi id → nhà gần nhau nằm gần nhau trong mảng (WP2 dựng theo ô)
const key = (b) => { const [cx, cz] = centroid(b.pts); return (Math.floor((cz + 2000) / 64) * 100 + Math.floor((cx + 2000) / 64)); };
const order2 = out.map((o, i) => [key(o), B[i].id, i]).sort((p, q) => p[0] - q[0] || (p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : 0)).map((p) => p[2]);
// E3b: RB01 ghi đa giác trước chữ nhật. Chèn bốn đa giác HD vào thứ tự ô làm
// dịch các ID nội thất trung tâm đang được content dùng. Đưa nhà phục hồi xuống
// cuối mỗi mục; chuyển đúng số chữ nhật bù từ vùng HD xuống đuôi để chỉ số các
// nhà từ sau vùng này trở đi giữ nguyên. Chỉ đổi thứ tự, không đổi geometry/seed.
const hdOutput = new Set(B.flatMap((b,i) => b.hdRestore ? [out[i]] : []));
const ordered = order2.map(i => out[i]), addedHD = ordered.filter(o => hdOutput.has(o));
const ordinary = ordered.filter(o => !hdOutput.has(o)), polyHD = addedHD.filter(o => !o.rect).length;
const balanceHD = ordinary.filter(o => {
  if (!o.rect) return false;
  const [x,z]=centroid(o.pts), dx=x-HD_A[0], dz=z-HD_A[1];
  const along=dx*HD_U[0]+dz*HD_U[1], across=dx*HD_N[0]+dz*HD_N[1];
  return along>=-20&&along<=380&&across>=-10&&across<=150;
}).slice(0,polyHD);
if (balanceHD.length !== polyHD) throw new Error('E3b: thiếu chữ nhật HD để giữ ID nội thất');
const balanceSet = new Set(balanceHD);
let outS = [...ordinary.filter(o=>!balanceSet.has(o)), ...balanceHD, ...addedHD];
// E3bF: cùng ràng buộc RB01 như D, nhưng chỉ chuyển chữ nhật trong đĩa Trần Phú.
// Giữ thứ tự các đa giác cũ và ID nội thất trung tâm khi thêm đa giác lô mặt phố.
if (TRAN_PHU_PARCEL) {
  const lotOutputs = new Set(B.flatMap((b,i) => b.tranPhuLot !== undefined ? [out[i]] : []));
  const added = outS.filter(o => lotOutputs.has(o)), old = outS.filter(o => !lotOutputs.has(o));
  const nPoly = added.filter(o => !o.rect).length;
  const balance = old.filter(o => o.rect && o.pts.every(([x,z]) => Math.hypot(x-690,z+245)<110)).slice(0,nPoly);
  if (balance.length !== nPoly) throw new Error('E3bF: thiếu chữ nhật trong đĩa để giữ ID nội thất');
  const moved = new Set(balance);
  outS = [...old.filter(o => !moved.has(o)), ...balance, ...added];
}
const bytes = encodeRB(outS);
const b64 = Buffer.from(bytes).toString('base64');
// KIỂM SAU ENCODE: giải mã lại đúng byte sẽ ghi → mọi nhà phải đơn chặt, tường-ra-ngoài, ≥ 5,9 m²; hỏng thì DỪNG, không ghi file
{
  const D = decodeRB(bytes), bad = [];
  for (let b = 0; b < D.nB; b++) {
    const P = []; for (let v = D.vStart[b]; v < D.vStart[b + 1]; v++) P.push([D.x[v], D.z[v]]);
    if (!strictSimple(P) || signedArea(P) >= 0 || absArea(P) < 5.9) bad.push([b, b < D.nPoly ? 'poly' : 'rect', JSON.stringify(P.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]))]);
  }
  if (bad.length) { console.error('LỖI: ' + bad.length + ' footprint hỏng sau encode/decode:'); for (const r of bad.slice(0, 20)) console.error('  ', ...r); process.exit(1); }
  ST.decode_check = 'ok ' + D.nB;
}
// thống kê
const cnt = (f) => { const m = {}; for (const o of outS) { const k = f(o); m[k] = (m[k] || 0) + 1; } return m; };
ST.count = outS.length; ST.rects = outS.filter((o) => o.rect).length;   // số cuối (sau các bước bỏ/cắt 9c-9d)
ST.by_src = cnt((o) => (o.flags & FLAG.SYNTH ? (o.flags & FLAG.LOT ? 'syn_gap' : 'syn_interior') : (o.flags & FLAG.OSM ? 'osm' : o.flags & FLAG.GOOGLE ? 'google' : 'ms') + (o.flags & FLAG.LOT ? '_lot' : '')));
ST.by_style = cnt((o) => Object.keys(STYLE).find((k) => STYLE[k] === o.style));
ST.by_floors = cnt((o) => (o.floors >= 7 ? '7+' : o.floors));
ST.by_roof = cnt((o) => Object.keys(ROOF).find((k) => ROOF[k] === o.roofType));
ST.by_use = cnt((o) => ['home', 'shop', 'office', 'gate'][(o.info >> 4) & 3]);
ST.pano_tagged = outS.filter((o) => o.flags & FLAG.PANO).length;
ST.mean_floors = +(outS.reduce((a, o) => a + o.floors, 0) / outS.length).toFixed(2);
const PB = PWALLS.build(PEV.gateOn);
// E3b 13b: cổng trang trọng gần tường neo phải nằm đúng đường tường đã fit.
// Chỉ đổi cổng loại 4 cách <=1 m; giữ hướng pháp tuyến cũ để cánh cổng không đảo mặt.
for (const g of PB.gates) if (g.kind === 4) {
  let best = null;
  for (const s of cbWallSegments(ROADS_DT)) {
    const t = Math.max(0, Math.min(s.L, (g.x-s.ax)*s.ux+(g.z-s.az)*s.uz));
    const x = s.ax+s.ux*t, z = s.az+s.uz*t, d = Math.hypot(g.x-x,g.z-z);
    if (d <= 1 && (!best || d < best.d)) best = { x, z, d, angle:Math.atan2(s.uz,s.ux) };
  }
  if (best) {
    g.x=best.x; g.z=best.z;
    g.ang=best.angle+(Math.cos(g.ang-best.angle)<0?Math.PI:0);
    g.ang=Math.atan2(Math.sin(g.ang),Math.cos(g.ang)); stat('anchor_gate_snap');
  }
}

const r2 = (v) => Math.round(v * 100) / 100;
const RB_PARCELS = { v: 1, walls: PB.runs.map((r) => [r.kind, r.col, ...r.pts.flat().map(r2)]), gates: PB.gates.map((g) => [r2(g.x), r2(g.z), +g.ang.toFixed(4), r2(g.w), g.kind, g.booth ? 1 : 0, g.ev ? 1 : 0, g.col]) };
{
  const lenBy = {}; for (const r of PB.runs) { let s = 0; for (let i = 0; i + 1 < r.pts.length; i++) s += Math.hypot(r.pts[i + 1][0] - r.pts[i][0], r.pts[i + 1][1] - r.pts[i][1]); lenBy[r.kind] = Math.round((lenBy[r.kind] || 0) + s); }
  ST.parcels = { runs: PB.runs.length, gates: PB.gates.length, gates_ev: PB.gates.filter((g) => g.ev).length, gates_mono: PB.gates.filter((g) => g.kind === 4).length, hints: PWALLS.hintStats || null, len_m_by_kind: lenBy, yards: PWALLS.yards.length };
}
const meta = { version: 2, generator: 'process_buildings.mjs v1 + W3-B parcels', count: outS.length, rMax: R_MAX, rSyn: R_SYN, stats: ST };
fs.writeFileSync(new URL('../js/buildings_real.js', import.meta.url),
  '// SINH TỰ ĐỘNG bởi tools/process_buildings.mjs — ĐỪNG SỬA TAY. Định dạng RB01 (+ mục chữ nhật RBR1): xem js/buildings_data.js.\n' +
  '// Nguồn: Overture Maps buildings (OpenStreetMap ODbL; Google Open Buildings CC BY 4.0/ODbL; Microsoft ML Buildings ODbL)\n' +
  '// + nhà SINH (FLAG.SYNTH) lấp khe mặt phố / lõi ô phố theo bằng chứng footprint thật + pano.\n' +
  `export const RB_META = ${JSON.stringify(meta)};\n` +
  `export const RB_B64 = "${b64}";\n` +
  `export const RB_PARCELS = ${JSON.stringify(RB_PARCELS)};\n` +
  `export const RB_PARK_KEEP = ${JSON.stringify(PARK_KEEP)};\n` +
  '// W7 FIXER: hero CỬA HÀNG của dãy gộp đã tách → lô chứa điểm tiêu [tâm lô x·10, z·10, chương trình HERO_PROG, (hero giữ: tâm cũ x·10, z·10)] — tools/gen_herokit.mjs\n' +
  `export const RB_HERO_CARRY = ${JSON.stringify(HERO_CARRY)};\n` +
  '// E3bF: carry hotel theo OSM id + program; from/to là tâm dm, không phải RB index.\n' +
  `export const RB_HERO_CARRY_OSM = ${JSON.stringify(HERO_CARRY_OSM)};\n`);
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_gap.json'), JSON.stringify(GAPDBG));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_front.json'), JSON.stringify(FRONTDBG));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_panoveto.json'), JSON.stringify(PANOVETO));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_photoveto.json'), JSON.stringify(PHOTO_VETO, null, 1));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_realveto.json'), JSON.stringify(REAL_VETO, null, 1));   // W7-A A3c
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_realveto_all.json'), JSON.stringify(REALVETO_ALL));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_split.json'), JSON.stringify(SPLITDBG));                // W7-A A1
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_compound.json'), JSON.stringify(COMPOUND_DBG, null, 1)); // W7-A A4
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_tranphu.json'), JSON.stringify({
  carve: ST.tranphu_carve, parcelHits: TRAN_PHU_PARCEL_TRACE, carry: HERO_CARRY_OSM,
  lots: TRAN_PHU_PARCEL?.lots.map(b => ({ lot: b.tranPhuLot, pts: b.pts, floors: b.floors, fp: b.fp })),
  body: TRAN_PHU_PARCEL && { pts: TRAN_PHU_PARCEL.body.pts, floors: TRAN_PHU_PARCEL.body.floors, fp: TRAN_PHU_PARCEL.body.fp }
}, null, 1));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_kiosk.json'), JSON.stringify(KIOSK_DBG));                 // W7 FIXER 11d
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_intdbg.json'), JSON.stringify(INTDBG));
if (DUMP) fs.writeFileSync(DUMP.replace(/\.json$/, '_inv.json'), JSON.stringify(INVDBG));
if (DUMP) fs.writeFileSync(DUMP, JSON.stringify(outS.map((o) => ({ p: o.pts.map(([x, z]) => [+x.toFixed(2), +z.toFixed(2)]), f: o.flags, rc: o.roofColor, rt: o.roofType,
  e: o.edge, fl: o.floors, st: o.style, w: o.wall, i: o.info }))));
console.log(JSON.stringify(ST));
console.log('nhà', outS.length, 'chữ nhật', outS.filter((o) => o.rect).length, 'bytes', bytes.length, 'b64', b64.length, ((Date.now() - T0) / 1000).toFixed(1) + 's');
