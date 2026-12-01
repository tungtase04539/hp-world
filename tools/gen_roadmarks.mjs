// tools/gen_roadmarks.mjs — BẰNG CHỨNG vạch kẻ đường / zebra / đèn tín hiệu → js/roadmarks.js (SINH TỰ ĐỘNG, đừng sửa tay).
// Chạy từ gốc repo: `node tools/gen_roadmarks.mjs`. 3 nguồn:
//  (1) ROAD_MARK_EVIDENCE — mô tả chữ 551 pano (audit/audit_enriched.json): tim vàng/đôi/trắng, có zebra, có đèn tín hiệu.
//  (2) ROAD_MARK_LABELS (Đợt 3 W3-D) — nhãn NHÌN ẢNH pano thật theo trục đường (tools/pano_loop/mark_labels.json;
//      mục `noZebra` = pano ảnh KHÔNG có vạch qua đường dù chữ có → bỏ cờ ZEBRA của (1)):
//      Y tim vàng đứt | D vàng đôi | W vạch trắng (không vàng) | N KHÔNG vạch tim → bằng chứng ÂM (mặc định theo cấp đường
//      từng vẽ tim vàng cả phố ngõ hẹp Hạ Lý/Dư Hàng/Mê Linh… — AUDIT3 MARK).
//  (3) OSM_SIGNALS / OSM_CROSSINGS (Đợt 3 W3-D) — node highway=traffic_signals, highway=crossing/crossing=*, way
//      footway=crossing (tools/osm_crossings.json, fetch_osm.sh mục 13; gitignored). Thiếu file thô → GIỮ mảng OSM của
//      js/roadmarks.js hiện có (tất định, không mất dữ liệu khi chạy lại ở máy chưa tải OSM).
// js/roadnet.js: tim đường theo (2) > (1) > mặc định cấp; zebra/đèn ở nút giao CHỈ khi có (3) hoặc bằng chứng pano (1).
import fs from 'fs';
import { ROADS_DT } from '../js/mapdata.js';
import { ROAD_W } from '../js/xsection.js';

const A = JSON.parse(fs.readFileSync('audit/audit_enriched.json', 'utf8'));
const FIELDS = ['summary', 'area', 'sidewalk', 'vehicles', 'street_furniture', 'street_furniture_note', 'special', 'banners'];
const F = { YELLOW: 1, DOUBLE_YELLOW: 2, WHITE_CENTER: 4, ZEBRA: 8, SIGNAL: 16 };
const FAR = /(^|[\s(])xa($|[\s),])|cuối phố|đằng xa/;   // "xa" là TỪ riêng (không khớp "xanh")
const out = [];
const cnt = { y: 0, dy: 0, w: 0, z: 0, s: 0, noZ: 0 };
// bằng chứng ÂM zebra nhìn ảnh (mark_labels.json noZebra): chữ 'Vạch qua đường' chung chung của 4 pano liền nhau Hoàng Diệu
// 015-018 (ảnh không có vạch) từng dựng 4 vạch giữa khối ma ngay dưới camera (phản biện W3-D vòng 2)
const NOZ = new Set(Object.keys(JSON.parse(fs.readFileSync('tools/pano_loop/mark_labels.json', 'utf8')).noZebra || {}));
for (const p of A) {
  if (!Number.isFinite(p.X) || !Number.isFinite(p.Z)) continue;
  const txt = FIELDS.map((k) => (typeof p[k] === 'string' ? p[k] : JSON.stringify(p[k] || ''))).join(' | ').toLowerCase();
  let f = 0;
  if (/vàng đôi|đôi vàng|tim vàng đôi|vạch vàng đôi/.test(txt)) { f |= F.DOUBLE_YELLOW; cnt.dy++; }
  else if (/tim (đường )?(kẻ |sơn )?vàng|vạch (kẻ |sơn )?(tim )?(đường )?vàng|kẻ vàng|vạch tim vàng|hai chiều vạch vàng/.test(txt)) { f |= F.YELLOW; cnt.y++; }
  else if (/tim (đường )?(kẻ |sơn )?trắng|vạch tim trắng|vạch phân làn/.test(txt)) { f |= F.WHITE_CENTER; cnt.w++; }
  // zebra / đèn: xét TỪNG MỆNH ĐỀ; mệnh đề tả vật ở XA ("phía xa", "(xa)", "cuối phố", "ngã tư xa") KHÔNG tính (W3-D: bằng chứng
  // gắn cho nút ≤ 45 m quanh camera — pano_394 "đèn tín hiệu phía cuối phố" từng dựng đèn ma ở nút cạnh pano_496, 083 "(xa)")
  const near = (re) => txt.split(/[|;,."\[\]]/).some((c) => re.test(c) && !FAR.test(c));
  // biển báo người đi bộ (W.224/R.423 xanh) đứng TẠI vạch sang đường (pano_077/320/349 HVT: ảnh đều có zebra)
  if (near(/vạch (sang|qua) đường|zebra|vạch dành cho người đi bộ|vạch người đi bộ|biển (báo )?người đi bộ/)) {
    if (NOZ.has(p.id)) cnt.noZ++; else { f |= F.ZEBRA; cnt.z++; }
  }
  if (near(/đèn tín hiệu|đèn giao thông|đèn đếm ngược|đồng hồ đếm ngược/)) { f |= F.SIGNAL; cnt.s++; }
  if (f) out.push([Math.round(p.X * 10) / 10, Math.round(p.Z * 10) / 10, f]);
}

// ---- (1b) VẬT LIỆU VỈA HÈ theo chữ mô tả pano (audit_enriched.sidewalk) → lớp texture roadtex.js:
// 2 gạch/bê tông xám · 3 caro đỏ-xám (gạch đỏ xen xám — dạng phổ biến nhất ở lõi: Hồng Bàng, Thế Lữ, Trần Hưng Đạo…)
// · 4 gạch đỏ liền · 5 gạch tự chèn/lục giác XÁM. Mệnh đề ĐẦU TIÊN có vật liệu thắng (thường là phía chính của ảnh);
// bỏ mệnh đề bó vỉa/viền/bồn cây ("bó vỉa gạch đỏ" không phải mặt lát). AUDIT3 PAVE: SIDEWALK_BY_ROAD (khoá theo index
// way, không có generator) lệch chữ mô tả ở ~45% pano (111 pano "caro đỏ-xám" đang vẽ gạch xám, Mê Linh/Tô Hiệu/Hồ Sen
// xám đang vẽ đỏ) → roadnet.js lấy bằng chứng gần nhất trên CÙNG way (≤ 120 m), SIDEWALK_BY_ROAD chỉ còn là dự phòng.
function paveClass(t0) {
  let t = (t0 || '').toLowerCase();
  t = t.replace(/(bó vỉa|viền|bồn cây|bồn gốc)[^,.;()]*/g, ' ');
  for (const s of t.split(/[;.]/).map((q) => q.trim()).filter(Boolean)) {
    if (/^(sân|quảng trường)|trước cổng/.test(s)) continue;   // sân/cổng/quảng trường ≠ vỉa hè phố (pano_167 sân trường đỏ → cả Lê Lợi)
    const red = /đỏ|terracotta|hồng|đất nung|nâu/.test(s), grey = /xám|ghi/.test(s), conc = /bê tông|xi măng|đá tấm|granite/.test(s);
    const mix = /caro|ô cờ|bàn cờ|kẻ ô|xen kẽ|xen|pha|phối/.test(s), hex = /lục giác|con sâu|tự chèn|block/.test(s);
    if (red && (grey || mix)) return 3;
    if (red) return 4;
    if (hex) return 5;
    if (grey || conc) return 2;
  }
  return 0;
}
// ---- (1c) VỈA HÈ PHÍA CÔNG VIÊN (phản biện W3-D vòng 2): chữ pano hay tả RIÊNG mặt lát phía vườn hoa ("…caro đỏ-xám …;
// phần công viên lát gạch xám" — 222/223/225/226 Tố Hữu) → lớp riêng cho ô vỉa hè giáp đa giác PARKS (roadnet.js). Bản cũ
// lấy mệnh đề đầu cho CẢ 2 bên → bờ vườn Tố Hữu thành caro đỏ (ảnh: đá xám). "cả hai bên" (400 Trần Phú) → như lớp chính;
// mệnh đề tả hè DỌC/VEN/QUANH công viên (040, 152, 195, 543, 544) → lớp của chính mệnh đề đó. Không có → 0 (roadnet giữ
// mặc định của way cho phía vườn, không lấy chữ của phía nhà).
const PARKREF = /(phía|phần|bên|dọc|ven|quanh|mép)( theo)?( mép)?( dải)? (công viên|vườn hoa|vườn|quảng trường)/;
function matClass(s) {
  const red = /đỏ|terracotta|hồng|đất nung|nâu/.test(s), grey = /xám|ghi/.test(s), conc = /bê tông|xi măng|đá tấm|granite/.test(s);
  const mix = /caro|ô cờ|bàn cờ|kẻ ô|xen kẽ|xen|pha|phối/.test(s), hex = /lục giác|con sâu|tự chèn|block/.test(s);
  if (red && (grey || mix)) return 3;
  if (red) return 4;
  if (hex) return 5;
  if (grey || conc) return 2;
  if (/caro|ô cờ|bàn cờ/.test(s)) return 3;   // "gạch caro" trơn ở Hải Phòng = caro đỏ-xám
  return 0;
}
function parkPaveClass(t0, main) {
  const t = (t0 || '').toLowerCase().replace(/(bó vỉa|viền|bồn cây|bồn gốc)[^,.;()]*/g, ' ');
  for (const s of t.split(/[;.]/).map((q) => q.trim()).filter(Boolean)) if (PARKREF.test(s)) { const c = matClass(s); if (c) return c; }
  return /(vỉa hè|hè)[^;.]*hai bên/.test(t) && !/không có vỉa hè/.test(t) ? main : 0;   // 'hai bên là lan can' (cầu vượt) không tính
}
const pave = [];
const pc = { 2: 0, 3: 0, 4: 0, 5: 0 }, ppc = { 2: 0, 3: 0, 4: 0, 5: 0 };
// nhãn NHÌN ẢNH vật liệu vỉa hè (mark_labels.json pave: id → [lớp, ghi chú]) thắng chữ mô tả (478 'block xám-đỏ', 150 'caro … con sâu': ảnh xám)
const PAVE_LBL = JSON.parse(fs.readFileSync('tools/pano_loop/mark_labels.json', 'utf8')).pave || {};
for (const p of A) {
  if (!Number.isFinite(p.X) || !Number.isFinite(p.Z)) continue;
  const c = PAVE_LBL[p.id] ? PAVE_LBL[p.id][0] : paveClass(p.sidewalk); if (!c) continue;
  const k = parkPaveClass(p.sidewalk, c);
  pave.push([Math.round(p.X * 10) / 10, Math.round(p.Z * 10) / 10, c, k]); pc[c]++; if (k) ppc[k]++;
}

// ---- (2) nhãn nhìn ảnh ----
const LBL = { Y: 1, D: 2, W: 4, N: 32 };
const POS = Object.fromEntries(JSON.parse(fs.readFileSync('tools/pano_loop/list_full_551.json', 'utf8')).map((e) => [e.id, [e.X, e.Z]]));
const ML = JSON.parse(fs.readFileSync('tools/pano_loop/mark_labels.json', 'utf8')).labels;
const labelBy = new Map();   // pano → [X, Z, mã]; (2b) ghi đè bằng bản có mép/mờ
const lc = { Y: 0, D: 0, W: 0, N: 0 };
for (const id of Object.keys(ML).sort()) {
  const p = POS[id], code = LBL[ML[id]];
  if (!p || !code) { console.warn('bỏ nhãn', id, ML[id]); continue; }
  labelBy.set(id, [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, code, 1]); lc[ML[id]]++;
}

// ---- (2b) Đợt 6 W6-B: ĐỌC ẢNH THẬT mọi pano (audit/pano_marks_v1/_index.json — tools/ai/ds_pano_marks.mjs, DeepSeek vision,
// ≤ 2 view/pano dọc trục way gần nhất, ảnh nửa dưới viewer). Kiểm trên 40 pano có nhãn người: tim khớp 0,80 (lệch còn lại phần
// lớn là tim vàng MỜ mà nhãn người ghi N — pano_257/381 ảnh có vạch đứt mờ). Nhãn người (2) THẮNG phần tim; phần mép + mờ luôn
// lấy từ ảnh. Mã nhãn mở rộng: 64 CÓ vạch mép (≥ 1/2 số bên nhìn thấy có), 256 tim MỜ (đa số view thấy tim nói mờ).
// KHÔNG có bit "không mép": model SÓT vạch mép nhiều (Opus xem 5 view phố s 'không mép': 4 có vạch mép trắng sát bó vỉa —
// pano_004/225/230 h…) ⇒ chỉ tin bằng chứng DƯƠNG; còn lại mép theo cấp như cũ (p, s lòng ≥ 8 m).
const MK_IX = fs.existsSync('audit/pano_marks_v1/_index.json') ? JSON.parse(fs.readFileSync('audit/pano_marks_v1/_index.json', 'utf8')) : null;
// 'yellow_solid' (1 vạch vàng liền) → Y, KHÔNG phải vàng đôi: trên nhãn người 'yellow_solid' đúng D 0/3 (W 2, Y 1); Opus xem
// pano_409/411 (way s): vàng đứt — 411 đọc 'yellow_solid' từng kẻ vàng đôi cả đoạn. 'double_yellow' đúng D 5/6. Riêng cấp p → D (dưới).
const CMAP = { none: 'N', yellow_dashed: 'Y', yellow_solid: 'Y', double_yellow: 'D', yellow_solid_dashed: 'D', white_dashed: 'W', white_solid: 'W' };
const pcnt = { Y: 0, D: 0, W: 0, N: 0, edge: 0, faded: 0, human: 0 };
const byClass = {};   // thống kê toàn thành phố theo cấp way (+ lòng ≥ 8 m) → mặc định cho phố KHÔNG có nhãn trong tầm
if (MK_IX) {
  const views = new Map();   // pano → các view (đọc thô) để tính 'mờ' theo đa số
  for (const p of MK_IX.panos) {
    if (!p.nVis || !p.centre || !p.way) continue;
    const pos = POS[p.pano]; if (!pos) continue;
    const human = ML[p.pano] && LBL[ML[p.pano]] ? ML[p.pano] : null;
    // phố cấp p (trục chính) 'yellow_solid' → vàng đôi (D) như luật cũ: game không có vạch vàng LIỀN đơn, liền gần đôi hơn đứt
    const cc = human || (p.centre === 'yellow_solid' && p.way.c === 'p' ? 'D' : CMAP[p.centre]); if (!cc) continue;
    let code = LBL[cc];
    if (p.edge !== null && p.edge >= 0.5) { code |= 64; pcnt.edge++; }
    if (cc !== 'N' && p.fadedFrac >= 0.5) { code |= 256; pcnt.faded++; }
    if (human) pcnt.human++; else pcnt[cc]++;
    labelBy.set(p.pano, [Math.round(pos[0] * 10) / 10, Math.round(pos[1] * 10) / 10, code, human ? 1 : 0]);
    const r = ROADS_DT[p.way.wi]; if (!r) continue;
    const wide = (r.w || ROAD_W[r.c] || 0) >= 8 ? 1 : 0, k = r.c + wide;
    const B = (byClass[k] ||= { n: 0, Y: 0, D: 0, W: 0, N: 0, edge: 0, edgeN: 0, faded: 0 });
    B.n++; B[cc]++; if (p.edge !== null) { B.edgeN++; if (p.edge >= 0.5) B.edge++; } if (code & 256) B.faded++;
  }
}
// mặc định theo cấp: tim = mã phổ biến nhất của lớp (cấp + lòng ≥ 8 m). `edge` = tỉ lệ pano model thấy vạch mép — CHỈ để tham
// khảo (model sót mép, xem trên), roadnet KHÔNG dùng. Lớp < 8 pano → giữ mặc định cũ của roadnet (null).
const labels = [...labelBy.keys()].sort().map((id) => labelBy.get(id));
const markDefault = {};
for (const [k, B] of Object.entries(byClass).sort()) {
  if (B.n < 8) { markDefault[k] = null; continue; }
  const top = ['N', 'Y', 'W', 'D'].sort((a, b) => B[b] - B[a])[0];
  markDefault[k] = { c: LBL[top], edge: B.edgeN ? +(B.edge / B.edgeN).toFixed(2) : 0, n: B.n,
    share: Object.fromEntries(['Y', 'D', 'W', 'N'].map((q) => [q, +(B[q] / B.n).toFixed(2)])) };
}

// ---- (3) OSM tín hiệu / vạch qua đường ----
const LON0 = 106.68182, LAT0 = 20.85750;   // = tools/process_osm.mjs (gốc Nhà hát lớn)
const UX = 111320 * Math.cos(LAT0 * Math.PI / 180), UZ = 110540;
const toXZ = (lon, lat) => [(lon - LON0) * UX, -(lat - LAT0) * UZ];
const r1 = (v) => Math.round(v * 10) / 10;
let osmSig = null, osmX = null;
if (fs.existsSync('tools/osm_crossings.json')) {
  const E = JSON.parse(fs.readFileSync('tools/osm_crossings.json', 'utf8')).elements;
  const sig = [], xs = [];
  const near = (L, p, r) => L.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < r);
  // thứ tự tất định: theo id OSM
  for (const e of E.slice().sort((a, b) => (a.type + a.id).localeCompare(b.type + b.id))) {
    const t = e.tags || {};
    if (e.type === 'node') {
      const p = toXZ(e.lon, e.lat).map(r1);
      if (t.highway === 'traffic_signals' || t.crossing === 'traffic_signals') { if (!near(sig, p, 3)) sig.push(p); }
      if (t.highway === 'crossing' || (t.crossing && t.crossing !== 'no' && t.crossing !== 'unmarked')) { if (!near(xs, p, 2)) xs.push(p); }
    } else if (e.type === 'way' && e.geometry && e.geometry.length >= 2 && t.crossing !== 'unmarked') {
      // way footway=crossing: vạch nằm giữa 2 đầu (băng qua lòng đường)
      const a = toXZ(e.geometry[0].lon, e.geometry[0].lat), b = toXZ(e.geometry[e.geometry.length - 1].lon, e.geometry[e.geometry.length - 1].lat);
      const p = [r1((a[0] + b[0]) / 2), r1((a[1] + b[1]) / 2)];
      if (!near(xs, p, 2)) xs.push(p);
    }
  }
  const inR = (p) => Math.hypot(p[0], p[1]) < 2300;
  osmSig = sig.filter(inR).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  osmX = xs.filter(inR).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
} else {
  const old = fs.existsSync('js/roadmarks.js') ? fs.readFileSync('js/roadmarks.js', 'utf8') : '';
  const grab = (name) => { const m = old.match(new RegExp('export const ' + name + ' = (\\[.*\\]);')); return m ? JSON.parse(m[1]) : []; };
  osmSig = grab('OSM_SIGNALS'); osmX = grab('OSM_CROSSINGS');
  console.warn('THIẾU tools/osm_crossings.json (fetch_osm.sh mục 13) — giữ mảng OSM cũ:', osmSig.length, osmX.length);
}

// Owner 13/11/2026, Nhà hát lớn: Đinh Tiên Hoàng × Trần Hưng Đạo; Hoàng Văn Thụ × Phan Bội Châu; Đinh Tiên Hoàng × Phan Chu Trinh. Not OSM.
const OWNER_SIGNALS = [[41,59],[-39.2,-4.2],[36.3,-101.9]];

const src = `// SINH TỰ ĐỘNG bởi tools/gen_roadmarks.mjs — ĐỪNG SỬA TAY.
// ROAD_MARK_EVIDENCE [X, Z, cờ] (chữ mô tả pano): 1 tim vàng đứt, 2 tim vàng đôi, 4 tim trắng, 8 có vạch qua đường, 16 có đèn tín hiệu.
export const ROAD_MARK_EVIDENCE = ${JSON.stringify(out)};
// ROAD_MARK_LABELS [X, Z, mã, người] (NHÌN ẢNH pano thật: tools/pano_loop/mark_labels.json + audit/pano_marks_v1 đọc ảnh mọi pano): tim
// 1 vàng đứt, 2 vàng đôi, 4 vạch trắng, 32 KHÔNG vạch tim; | 64 CÓ vạch mép (ảnh), 256 tim mờ; người = 1 nếu tim do người gắn nhãn.
export const ROAD_MARK_LABELS = ${JSON.stringify(labels)};
// ROAD_MARK_DEFAULT {cấp + (lòng ≥ 8 m ? 1 : 0): {c: mã tim phổ biến nhất, edge: tỉ lệ pano model thấy mép (tham khảo), n, share}} — thống kê
// đọc ảnh toàn thành phố, dùng cho phố KHÔNG có nhãn ảnh trong tầm; null = ít mẫu (< 8) → roadnet giữ mặc định cũ.
export const ROAD_MARK_DEFAULT = ${JSON.stringify(markDefault)};
// ROAD_PAVE_EVIDENCE [X, Z, lớp, lớp phía công viên] vật liệu vỉa hè từ chữ pano: 2 gạch/bê tông xám, 3 caro đỏ-xám, 4 gạch đỏ, 5 tự chèn/lục giác xám; lớp phía công viên 0 = chữ không tả.
export const ROAD_PAVE_EVIDENCE = ${JSON.stringify(pave)};
// OSM_SIGNALS [x, z] node đèn tín hiệu; OSM_CROSSINGS [x, z] vạch qua đường (node crossing / giữa way footway=crossing). Toạ độ game (m).
export const OSM_SIGNALS = ${JSON.stringify(osmSig)};
// Owner 13/11/2026, Nhà hát lớn: Đinh Tiên Hoàng × Trần Hưng Đạo; Hoàng Văn Thụ × Phan Bội Châu; Đinh Tiên Hoàng × Phan Chu Trinh. Not OSM.
export const OWNER_SIGNALS = ${JSON.stringify(OWNER_SIGNALS)};
Object.defineProperty(OSM_SIGNALS,'owner',{value:OWNER_SIGNALS});
export const OSM_CROSSINGS = ${JSON.stringify(osmX)};
`;
fs.writeFileSync('js/roadmarks.js', src);
console.log('roadmarks:', out.length, 'pano có bằng chứng chữ', cnt, '| vỉa hè', pave.length, pc, 'phía công viên', ppc, '| nhãn người', lc, '| nhãn ảnh (người + đọc ảnh)', labels.length, pcnt, '| OSM tín hiệu', osmSig.length, 'vạch qua đường', osmX.length);
console.log('mặc định theo cấp:', JSON.stringify(markDefault));
