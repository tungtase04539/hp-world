// tools/qa/audit_views.mjs — sinh views JSON cho tools/qa/shoot.mjs --views: 4 hướng 0/90/180/270 (mặc định) hoặc 8 hướng
// 0/45/…/315 (--headings 8) mỗi pano, CÙNG quy ước camera với lượt chấm 480 pano (views_audit480): đứng ĐÚNG vị trí xe
// Street View (X, Z từ audit/pano_index.json + pano_index2.json), kind 'pano' (shoot.mjs: teleport(X, Z, −h·π/180, pitch 0,02,
// dist 0,1)), id `<pano>_h<HHH>` (khớp tên ảnh thật `<pano>_h<HHH>_p0.jpg`). Chụp ở --w 1280 --h 634 (FOV dọc 60° ≈ ngang 98,6°
// ≈ FOV ngang ảnh Street View 1912 px, f ≈ 831 px; tools/qa/pano_pair.py cắt dải dọc tương ứng).
// usage: node tools/qa/audit_views.mjs <out.json> [--headings 4|8] [--only-real] <id …|ids.json|all>
//        id: 331 | pano_331 | 'ids.json' = mảng id | all = mọi pano CÓ ẢNH THẬT trong audit/550_pano_dai_trung_tam_hai_phong
//        --only-real: chỉ giữ view có file ảnh thật (luôn bật với "all")
//        → in số view; id không có trong 2 chỉ mục → lỗi. View xếp theo pano (các hướng liền nhau, trường `pos`) để
//        shoot.mjs settle dài 1 lần/vị trí, các hướng sau chỉ chờ ngắn.
import fs from 'fs';
import path from 'path';
const argv = process.argv.slice(2);
const out = argv[0];
const rest = [];
let NH = 4, onlyReal = false;
for (let i = 1; i < argv.length; i++) {
  if (argv[i] === '--headings') NH = +argv[++i];
  else if (argv[i] === '--only-real') onlyReal = true;
  else rest.push(argv[i]);
}
if (!out || !rest.length || ![4, 8].includes(NH)) { console.error('usage: node tools/qa/audit_views.mjs <out.json> [--headings 4|8] [--only-real] <id …|ids.json|all>'); process.exit(1); }
const REAL = new URL('../../audit/550_pano_dai_trung_tam_hai_phong/', import.meta.url);
const realFiles = new Set(fs.readdirSync(REAL).filter((f) => /^pano_\d+_h\d{3}_p0\.jpg$/.test(f)));   // bỏ .crdownload, README, manifest
const HEADS = NH === 8 ? [0, 45, 90, 135, 180, 225, 270, 315] : [0, 90, 180, 270];
let ids;
if (rest.length === 1 && rest[0] === 'all') {
  ids = [...new Set([...realFiles].map((f) => f.replace(/_h\d{3}_p0\.jpg$/, '')))].sort();
  onlyReal = true;
} else {
  ids = rest.flatMap((a) => (a.endsWith('.json') ? JSON.parse(fs.readFileSync(a, 'utf8')) : [a]))
    .map((a) => (String(a).startsWith('pano_') ? String(a) : 'pano_' + String(a).padStart(3, '0')));
}
// 551 pano = audit/pano_index.json (420, đợt 1) + audit/pano_index2.json (131, đợt 2)
const IDX = new Map(['pano_index.json', 'pano_index2.json'].flatMap((f) => JSON.parse(fs.readFileSync(new URL('../../audit/' + f, import.meta.url), 'utf8'))).map((p) => [p.id, p]));
const V = [];
let skipped = 0;
for (const id of ids) {
  const p = IDX.get(id); if (!p) { console.error('không có trong audit/pano_index*.json:', id); process.exit(1); }
  for (const h of HEADS) {
    const hh = String(h).padStart(3, '0');
    if (onlyReal && !realFiles.has(`${id}_h${hh}_p0.jpg`)) { skipped++; continue; }
    V.push({ id: `${id}_h${hh}`, kind: 'pano', X: p.X, Z: p.Z, h, pos: id });
  }
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(out, JSON.stringify(V, null, 1));
fs.writeFileSync(out.replace(/\.json$/, '') + '_ids.json', JSON.stringify(ids));
console.log(`${V.length} view (${ids.length} pano × ${NH} hướng${skipped ? `, bỏ ${skipped} view không có ảnh thật` : ''}) → ${out} (+ danh sách id: ${out.replace(/\.json$/, '')}_ids.json)`);
