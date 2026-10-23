// tools/lm_survey.mjs — KHẢO SÁT 6 địa danh ĐỢT 2 (thay GLB Meshy bằng js/lm/): số đo khung GLB thật + footprint + hướng mặt + pano
// đối chiếu tốt nhất + mô tả kiến trúc ngắn → <out>.json + <out>.md (ngoài repo: ảnh pano chỉ đối chiếu nội bộ).
// Không cần GPU: khung GLB đọc từ kết quả tools/qa/lm_fitdump.mjs (--fit).
// usage: node --import ./tests/net/register.mjs tools/lm_survey.mjs --fit lm_fit.json --out C:/…/lm2_survey [--max 10] [--min 6]
// Hệ toạ độ: x đông, z NAM (KNOWLEDGE §3); hướng la bàn = độ theo chiều kim đồng hồ từ BẮC; view pano {X,Z,h} = tools/qa/shoot.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const { LM, LM_FACE, LM_SIZE } = await import('../js/mapdata.js');
const { LM_POLY, LM_CENTROID } = await import('../js/landmark_polys.js');
const { obbOf } = await import('../js/lm/index.js');
const FIT = JSON.parse(fs.readFileSync(opt('fit'), 'utf8')).items;
const OUT = opt('out', 'lm2_survey'), MAX = +opt('max', 10), MIN = +opt('min', 6);
// pano (audit/ — chỉ đối chiếu nội bộ, không phát hành; lấy từ checkout chính nếu worktree bỏ audit/)
const AUD = [path.join(ROOT, 'audit'), 'C:/Users/Admin/hp-world/audit'].find((d) => fs.existsSync(path.join(d, 'pano_index.json')));
const PANOS = ['pano_index.json', 'pano_index2.json'].flatMap((f) => JSON.parse(fs.readFileSync(path.join(AUD, f), 'utf8')));
const REAL = path.join(AUD, '550_pano_dai_trung_tam_hai_phong');

// mô tả kiến trúc NGẮN (đọc từ pano + ghi chú world.js; builder PHẢI kiểm lại bằng pano trước khi dựng)
const INFO = {
  nhatho: { title: 'Nhà thờ chính tòa', glb: 'assets/nhatho.glb', front: '-x', arch: 'Gothic Pháp cuối TK XIX (dựng 1880–1891; trùng tu lớn): 1 tháp chuông giữa mặt tiền (đầu NAM gian giữa — pano_255) mái chóp nhọn + thánh giá, cửa chính vòm nhọn, cửa hoa hồng trên cửa chính, gian giữa dài ~45 m rộng ~17 m mái dốc, tường hai bên có trụ chống + cửa sổ vòm nhọn kính màu; tường vữa màu xám đá/ghi (đối chiếu pano). world.js: θ 87,5°, tháp ở đầu −X của GLB.' },
  buudien: { title: 'Bưu điện trung tâm', glb: 'assets/buudien.glb', arch: 'Thuộc địa Pháp đầu TK XX ở góc 2 phố (góc vát tây-nam): tháp đồng hồ ở góc vát (mặt +Z GLB, pano_220 h045 thấy chính diện), 2 cánh chạy dọc 2 phố — cánh vòm gạch đỏ (mặt +X GLB, pano_362 h315), tường vàng, phào trắng, mái ngói/mansard, cửa vòm tầng trệt. 2 tầng cao ~20 m.' },
  ga: { title: 'Ga Hải Phòng', glb: 'assets/ga.glb', arch: 'Nhà ga Pháp 1902: dải dài 118 m dọc ray (sảnh giữa 26 × 20,5 m nhô 2 phía + cánh tây 58 m + cánh đông 34 m, sâu 12 m), mặt tiền quay TÂY-BẮC ra quảng trường ga / Lương Khánh Thiện; sảnh giữa có đầu hồi/tháp đồng hồ + biển GA HẢI PHÒNG, hai cánh hành lang vòm (arcade) mái ngói; tường vàng phào trắng. GLB chỉ phủ sảnh (38 m), cánh = khối thủ tục lm_station_wings.' },
  chuahang: { title: 'Chùa Dư Hàng', glb: 'assets/chuahang.glb', noPano: 'KHÔNG có pano nào trong 200 m (bộ 551 pano chỉ phủ trung tâm; gần nhất pano_248 cách 200 m) — cần ảnh chủ dự án tự chụp / Wikimedia CC để đọc số; tạm dùng số khuôn viên OSM + GLB cũ (?lmproc=off).', arch: 'Chùa Bắc Bộ cổ (Phúc Lâm tự): khuôn viên 74 × 61 m, lối vào mặt TÂY (phố Chùa Hàng); tam quan + GÁC CHUÔNG 3 tầng mái đao cong (= GLB, ~16 m vuông, cao ~11,5 m), sân + cây cổ thụ, chính điện chồng diêm 2 tầng mái, hậu cung, 2 dãy nhà tổ/nhà khách; tường gỗ son/vàng đất, mái ngói mũi hài nâu, bờ nóc đắp vữa. Phần ngoài GLB đang là khối thủ tục lm_chuahang.' },
  nhnn: { title: 'Ngân hàng Nhà nước', glb: 'assets/nhnn.glb', arch: 'Tân cổ điển Pháp (ngân hàng Đông Dương cũ) ốp đá granite: khối đối xứng ~59 × 50 m, sảnh chính có hàng CỘT ĐÔI + trán tường/attic, cửa sổ cao khung đá, gờ phào nặng, mái bằng có lan can/attic; màu đá xám-hồng (đối chiếu pano). world.js: θ −64°, mặt tiền sx/sy 1,10.' },
  nhahat: { title: 'Nhà hát lớn', glb: 'assets/nhahat.glb', arch: 'Nhà hát Pháp 1904–1912, mặt tiền quay NAM ra quảng trường: sảnh giữa có hàng cột + ban công, attic có CHÂN DUNG BÁC (ảnh chuẩn chủ dự án giữ — §5.6) + băng rôn chữ chuẩn (js/opera_banners*, tools/opera_banners/), 2 cánh thấp hai bên, mái vòm/mansard, tường vàng kem phào trắng; mặt tiền GLB bè ngang 40 m, đỉnh ~17 m; phần SAU footprint = khối thủ tục lm_opera_rear (sân khấu + phòng ban, 2 tầng cao vàng kem — pano_052/053 h270) + bệ lm_opera_plinth + 3 bậc lm_opera_steps.' },
};
const r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
const compass = (dx, dz) => ((Math.atan2(dx, -dz) * 180 / Math.PI) + 360) % 360;
const CARD = ['B', 'ĐB', 'Đ', 'ĐN', 'N', 'TN', 'T', 'TB'];
const card = (deg) => CARD[Math.round(deg / 45) % 8];
const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
const segD = (x, z, P) => { let d = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1e-9; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / L2; t = Math.max(0, Math.min(1, t)); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return d; };
const angD = (a, b) => { let d = ((a - b) % 360 + 540) % 360 - 180; return d; };

const res = { generated: new Date().toISOString(), note: 'Ảnh pano chỉ ĐỐI CHIẾU NỘI BỘ (audit/, không phát hành, không làm texture). Kiểm mô tả bằng pano trước khi dựng.', items: {} };
for (const [name, I] of Object.entries(INFO)) {
  const F = FIT[name] || {}, f = F.fit, key = F.key;
  const P = LM_POLY[key], c = LM_CENTROID[key] || LM[key], o = obbOf(P);
  // khung GLB: gốc (cx,cz), θ: local +Z → (sinθ, cosθ) (mặt tiền GLB), local +X → (cosθ, −sinθ)
  const th = f.th, cs = Math.cos(th), sn = Math.sin(th);
  const toL = ([x, z]) => { const dx = x - f.cx, dz = z - f.cz; return [r2(dx * cs - dz * sn), r2(dx * sn + dz * cs)]; };
  // trục MẶT TIỀN thật của GLB trong khung local (mặc định +z; nhà thờ: tháp ở đầu −X — world.js) → góc quay thêm quanh y
  const fa = { '+z': 0, '-x': 90, '+x': -90, '-z': 180 }[I.front || '+z'];
  const faceGLB = (compass(sn, cs) + fa + 360) % 360, faceLM = LM_FACE[key] ? compass(LM_FACE[key][0], LM_FACE[key][1]) : null;
  // pano ứng viên
  const cands = [];
  for (const p of PANOS) {
    const dEdge = inPoly(p.X, p.Z, P) ? 0 : segD(p.X, p.Z, P), dC = Math.hypot(p.X - c[0], p.Z - c[1]);
    if (dEdge < 4 || dEdge > 140) continue;
    const b = compass(c[0] - p.X, c[1] - p.Z), h = (Math.round(b / 45) * 45) % 360;
    const file = `${p.id}_h${String(h).padStart(3, '0')}_p0.jpg`;
    if (!fs.existsSync(path.join(REAL, file))) continue;
    // góc nhìn phủ footprint (so với hướng h): game FOV ngang ≈ 98,7° (±49°)
    let lo = 1e9, hi = -1e9; for (const [x, z] of P) { const d = angD(compass(x - p.X, z - p.Z), h); lo = Math.min(lo, d); hi = Math.max(hi, d); }
    const span = hi - lo, inFov = Math.max(0, Math.min(hi, 49) - Math.max(lo, -49)) / Math.max(1, span);
    // phía công trình nhìn thấy (trong khung GLB: góc từ tâm tới pano, 0 = mặt tiền GLB)
    const [lx, lz] = toL([p.X, p.Z]), side = ((Math.atan2(lx, lz) * 180 / Math.PI) + 360) % 360;
    const sd = (side + fa + 360) % 360, sideName = sd < 35 || sd > 325 ? 'chính diện' : sd < 145 ? 'phải' : sd < 215 ? 'sau' : 'trái';
    const score = Math.min(span, 70) / 70 * 0.45 + inFov * 0.3 + (dEdge >= 12 && dEdge <= 90 ? 0.25 : 0.25 * Math.max(0, 1 - Math.abs(dEdge - 50) / 90));
    cands.push({ id: `${p.id}_h${String(h).padStart(3, '0')}`, pano: p.id, X: p.X, Z: p.Z, h, dist: r1(dEdge), distC: r1(dC), span: r1(span), inFov: r2(inFov), sideDeg: Math.round(sd), side: sideName, date: p.date, score: r2(score) });
  }
  cands.sort((a, b) => b.score - a.score);
  const pick = [];
  for (const q of cands) {   // đa dạng góc: cách view đã chọn ≥ 25° quanh công trình (trừ khi chưa đủ MIN)
    if (pick.length >= MAX) break;
    if (pick.some((s) => Math.abs(angD(s.sideDeg, q.sideDeg)) < 25 || s.pano === q.pano)) continue;
    pick.push(q);
  }
  for (const q of cands) { if (pick.length >= MIN) break; if (!pick.includes(q) && !pick.some((s) => s.pano === q.pano)) pick.push(q); }
  res.items[name] = {
    key, title: I.title, glb: I.glb, module: `js/lm/${name}.js`, registry: `js/lm/registry.js LM_MODULES.${name}`,
    glbFront: I.front || '+z', noPano: I.noPano || null,
    glbFit: f, glbBox: F.local ? { w: F.local.w, h: F.local.h, d: F.local.d, note: 'mét, khung GLB (x ngang mặt tiền, z sâu, +z = mặt tiền GLB), đo trong game ?lmproc=off' } : null,
    glbBBoxWorld: F.bboxWorld, glbTris: F.tris,
    faceGLB: { deg: Math.round(faceGLB), card: card(faceGLB) }, faceLM: faceLM == null ? null : { deg: Math.round(faceLM), card: card(faceLM), vec: LM_FACE[key] },
    lmSize: LM_SIZE[key] || null, centroid: c, obb: { cx: r2(o.cx), cz: r2(o.cz), long: r1(o.hu * 2), short: r1(o.hv * 2), longAxis: [r2(o.ux), r2(o.uz)], longDeg: Math.round(compass(o.ux, o.uz)) % 180 },
    poly: P, polyInGLBFrame: P.map(toL),
    arch: I.arch, panos: pick, panoCandidates: cands.length,
  };
}
fs.writeFileSync(OUT + '.json', JSON.stringify(res, null, 1));
// ---- bản đọc nhanh .md ----
const L = ['# Khảo sát địa danh ĐỢT 2 — thay GLB Meshy bằng js/lm/ (LMPROC)', '', `Sinh ${res.generated} bởi tools/lm_survey.mjs (khung GLB: tools/qa/lm_fitdump.mjs, game ?lmproc=off). ${res.note}`, '',
  'Toạ độ: x đông, z NAM; hướng = độ la bàn từ BẮC theo chiều kim đồng hồ. Khung GLB: gốc (cx,cz), local +Z → (sinθ, cosθ) = mặt tiền GLB (dùng `k.frame(cx, cz, th)` để dựng cùng khung với GLB cũ).',
  'Chụp so 3 phía: `node tools/qa/lm_compare.mjs --port <P> --name <tên> --survey ' + path.basename(OUT) + '.json --out <dir>` (GLB cũ | thủ tục | ảnh thật).', ''];
for (const [n, it] of Object.entries(res.items)) {
  L.push(`## ${it.title} — \`${n}\` (key \`${it.key}\`, ${it.glb})`, '', it.arch, '');
  if (it.glbFit) L.push(`- **Khung GLB** (LM_FIT): θ = ${it.glbFit.th} rad, scale ${it.glbFit.sx} × ${it.glbFit.sy} × ${it.glbFit.sz}, tâm (${r2(it.glbFit.cx)}, ${r2(it.glbFit.cz)}); hộp thật ${it.glbBox.w} × ${it.glbBox.h} × ${it.glbBox.d} m (ngang × cao × sâu), ${it.glbTris} tam giác.`);
  L.push(`- **Mặt tiền GLB** (trục local ${it.glbFront}) quay ${it.faceGLB.deg}° (${it.faceGLB.card}); LM_FACE ${it.faceLM ? it.faceLM.deg + '° (' + it.faceLM.card + ')' : '—'}; LM_SIZE ${it.lmSize ? it.lmSize.join(' × ') : '—'} m.`);
  L.push(`- **Footprint** LM_POLY.${it.key}: ${it.poly.length} đỉnh, OBB ${it.obb.long} × ${it.obb.short} m (trục dài ${it.obb.longDeg}°), tâm (${it.obb.cx}, ${it.obb.cz}).`);
  L.push(`  - đỉnh trong khung GLB: ${JSON.stringify(it.polyInGLBFrame)}`);
  if (it.noPano) L.push(`- **Pano**: ${it.noPano}`);
  L.push(`- **Pano** (${it.panos.length}/${it.panoCandidates} ứng viên; real = audit/550_pano_dai_trung_tam_hai_phong/<id>_p0.jpg):`, '', '| view | X, Z | cách mép | phủ góc | phía | ngày |', '|---|---|---|---|---|---|');
  for (const p of it.panos) L.push(`| ${p.id} | ${p.X}, ${p.Z} | ${p.dist} m | ${p.span}° (${Math.round(p.inFov * 100)} % trong khung) | ${p.side} (${p.sideDeg}°) | ${p.date || ''} |`);
  L.push('');
}
fs.writeFileSync(OUT + '.md', L.join('\n'));
console.log('ghi', OUT + '.json', OUT + '.md', Object.entries(res.items).map(([n, it]) => `${n}:${it.panos.length}`).join(' '));
