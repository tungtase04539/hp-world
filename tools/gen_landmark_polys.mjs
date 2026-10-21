// gen_landmark_polys.mjs — xuất ĐA GIÁC footprint OSM THẬT của các địa danh (LM_POLY) + tâm diện tích (LM_CENTROID)
// → js/landmark_polys.js. Bổ trợ mapdata.js (LM là trung bình đỉnh, lệch tới 22 m) mà KHÔNG chạm 21 export cũ.
// Chạy: node tools/gen_landmark_polys.mjs  (cần tools/osm_lm_geom.json, osm_lm2_geom.json, osm_lm3_geom.json, osm_lm4_geom.json,
// osm_school_geom.json, osm_buildings.json — tải bằng bash tools/fetch_osm.sh)
// LM_PARTS (21/10/2026, BV Hữu nghị Việt Tiệp): khối nhà OSM THẬT bên trong khuôn viên địa danh, dựng thủ tục TỪNG KHỐI
// (world.js khối 'bvviettiep') — mỗi phần tử {id, b: thẻ building, n: name OSM | '', pts}.
import fs from 'fs';
const LON0 = 106.68182, LAT0 = 20.85750, UX = 111320 * Math.cos((LAT0 * Math.PI) / 180), UZ = 110574;
const toXZ = (lon, lat) => [(lon - LON0) * UX, -(lat - LAT0) * UZ];
const load = (f) => { const j = JSON.parse(fs.readFileSync(new URL('./' + f, import.meta.url), 'utf8')); return j.elements || j; };
const geom = {};
for (const f of ['osm_lm_geom.json', 'osm_lm2_geom.json', 'osm_lm3_geom.json', 'osm_school_geom.json']) for (const e of load(f)) if (e.geometry) geom[e.id] = e;
// osm_lm4_geom.json (fetch_osm.sh mục 7d): khuôn viên BV Hữu nghị Việt Tiệp — tệp vắng thì CẢNH BÁO (mất bvviettiep, khoá khác giữ nguyên)
try { for (const e of load('osm_lm4_geom.json')) if (e.geometry) geom[e.id] = e; } catch { console.warn('THIẾU tools/osm_lm4_geom.json (bash tools/fetch_osm.sh mục 7d) → bỏ bvviettiep'); }
for (const e of load('osm_buildings.json')) if (e.id === 241081956 || e.id === 240463140) geom[e.id] = e;
const KEYS = { opera: 242055606, quanhoa: 242169916, square: 242169920, cathedral: 174683856, postoffice: 242226546, museum: 1049831208,
  market: 1175766946, ubnd: 1124706318, rap78: 868234608, dinhhk: 240394078, chuahang: 236830096, dentamky: 961921403, nhnn: 242192606,
  thptnq: 242169921, thcsnq: 240463141, thcstp: 1120513525, station_bldg: 241081956, trienlam: 240463140,
  // 'viettiep' = CUNG VĂN HOÁ LAO ĐỘNG Hữu nghị Việt Tiệp (53 Lạch Tray, way ngoài relation 19780771) — KHÔNG phải bệnh viện
  viettiep: 961958396,
  // 'bvviettiep' = BỆNH VIỆN Hữu nghị Việt Tiệp (số 1 phố Nhà Thương, Lê Chân): HỢP của way amenity=hospital 240457737 và bãi xe
  // rợp cây phía bắc (way amenity=parking 241801953 — chung 4 nút/3 cạnh với khuôn viên; thẻ removed:amenity=prison: nền trại giam cũ)
  bvviettiep: [240457737, 241801953] };
// khoá có LM_PARTS (nhà OSM có tâm diện tích trong đa giác — dựng thủ tục từng khối ở world.js)
const PART_KEYS = ['bvviettiep'];
// LM_LOTS: bãi đỗ xe bên trong khuôn viên (way amenity=parking riêng) — world.js xếp hàng xe đỗ + lưới cây bóng mát trong đó
const LOT_IDS = { bvviettiep: [241801953] };

// HỢP các way kín chung CẠNH (cùng nút OSM): bỏ cạnh xuất hiện 2 chiều ngược nhau, nối phần còn lại thành 1 vòng.
// Trả mảng [lon, lat] (vòng mở) hoặc null nếu không thành đúng 1 vòng đơn.
function unionWays(ws) {
  const ll = new Map(), edges = new Map();
  const sArea = (ids) => { let A = 0; for (let i = 0; i < ids.length; i++) { const a = ll.get(ids[i]), b = ll.get(ids[(i + 1) % ids.length]); A += a[0] * b[1] - b[0] * a[1]; } return A; };
  let sg0 = 0;
  for (const e of ws) {
    if (!e.nodes || e.nodes.length !== e.geometry.length) return null;
    const ids = e.nodes.slice(); e.nodes.forEach((n, i) => ll.set(n, [e.geometry[i].lon, e.geometry[i].lat]));
    if (ids[0] === ids.at(-1)) ids.pop();
    const sg = Math.sign(sArea(ids)); if (!sg0) sg0 = sg; else if (sg !== sg0) ids.reverse();
    for (let i = 0; i < ids.length; i++) {
      const u = ids[i], v = ids[(i + 1) % ids.length];
      if (edges.has(v + '>' + u)) edges.delete(v + '>' + u); else edges.set(u + '>' + v, [u, v]);
    }
  }
  const next = new Map();
  for (const [u, v] of edges.values()) { if (next.has(u)) return null; next.set(u, v); }
  // bắt đầu ở nút đầu tiên của way thứ nhất còn trên biên (ổn định giữa các lần chạy)
  const start = ws[0].nodes.find((n) => next.has(n)), out = [];
  for (let u = start; ;) { out.push(ll.get(u)); u = next.get(u); if (u === undefined) return null; if (u === start) break; if (out.length > next.size) return null; }
  return out.length === next.size ? out : null;
}

const POLY = {}, CEN = {};
for (const [k, id] of Object.entries(KEYS)) {
  let ring;
  if (Array.isArray(id)) {
    const ws = id.map((i) => geom[i]); if (ws.some((w) => !w)) { console.warn('thiếu', k, id); continue; }
    ring = unionWays(ws); if (!ring) { console.warn('không ghép được 1 vòng', k, id); continue; }
  } else {
    const e = geom[id]; if (!e) { console.warn('thiếu', k, id); continue; }
    ring = e.geometry.map((g) => [g.lon, g.lat]);
  }
  const pts = ring.map(([lon, lat]) => toXZ(lon, lat).map((v) => Math.round(v * 10) / 10));
  if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
  let A = 0, cx = 0, cz = 0;
  for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; const c = x1 * z2 - x2 * z1; A += c; cx += (x1 + x2) * c; cz += (z1 + z2) * c; }
  A /= 2; POLY[k] = pts; CEN[k] = [Math.round((cx / (6 * A)) * 10) / 10, Math.round((cz / (6 * A)) * 10) / 10];
}

// LM_PARTS: nhà OSM (osm_buildings.json) có TÂM DIỆN TÍCH trong đa giác khuôn viên — sắp theo id (ổn định giữa các lần tải)
const pipXZ = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const PARTS = {};
const BLD = PART_KEYS.some((k) => POLY[k]) ? load('osm_buildings.json') : [];
for (const k of PART_KEYS) {
  const P = POLY[k]; if (!P) continue;
  const list = [];
  for (const e of BLD) {
    if (e.type !== 'way' || !e.geometry || !e.tags || !e.tags.building) continue;
    const pts = e.geometry.map((g) => toXZ(g.lon, g.lat).map((v) => Math.round(v * 10) / 10));
    if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
    if (pts.length < 3) continue;
    let A = 0, cx = 0, cz = 0;
    for (let i = 0; i < pts.length; i++) { const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length]; const c = x1 * z2 - x2 * z1; A += c; cx += (x1 + x2) * c; cz += (z1 + z2) * c; }
    if (Math.abs(A) < 1e-6 || !pipXZ(P, cx / (3 * A), cz / (3 * A))) continue;
    list.push({ id: e.id, b: e.tags.building, n: e.tags.name || '', pts });
  }
  list.sort((a, b) => a.id - b.id);
  PARTS[k] = list;
}

const LOTS = {};
for (const [k, ids] of Object.entries(LOT_IDS)) {
  if (!POLY[k]) continue;
  LOTS[k] = ids.filter((i) => geom[i]).map((i) => {
    const pts = geom[i].geometry.map((g) => toXZ(g.lon, g.lat).map((v) => Math.round(v * 10) / 10));
    if (pts.length > 1 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]) pts.pop();
    return pts;
  });
}

fs.writeFileSync(new URL('../js/landmark_polys.js', import.meta.url),
  '// SINH TỰ ĐỘNG bởi tools/gen_landmark_polys.mjs — ĐỪNG SỬA TAY. Footprint OSM thật của địa danh (toạ độ game, mét).\n' +
  '// LM_CENTROID = tâm DIỆN TÍCH (mapdata.LM là trung bình đỉnh, lệch tới 22 m — giữ LM cũ cho mọi thứ đã hiệu chỉnh theo nó).\n' +
  `export const LM_POLY = ${JSON.stringify(POLY)};\nexport const LM_CENTROID = ${JSON.stringify(CEN)};\n` +
  '// LM_PARTS: khối nhà OSM thật trong khuôn viên (tâm diện tích trong LM_POLY[k]) — {id, b: building, n: name, pts}\n' +
  `export const LM_PARTS = ${JSON.stringify(PARTS)};\n` +
  '// LM_LOTS: vòng bãi đỗ xe (amenity=parking) trong khuôn viên địa danh\n' +
  `export const LM_LOTS = ${JSON.stringify(LOTS)};\n`);
console.log(Object.keys(POLY).length, 'polys', JSON.stringify(CEN), '| parts', JSON.stringify(Object.fromEntries(Object.entries(PARTS).map(([k, v]) => [k, v.length]))));
