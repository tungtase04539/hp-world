// build_batch.mjs — dựng coords.js cho lượt chụp kế tiếp (06/11/2026): gộp các bộ waypoint, bỏ waypoint đã có pano ĐỦ góc, đặt số đánh tiếp.
// Đọc mọi manifest*.json trong Downloads/hp-streetview: pano nào có đủ N_HEAD tệp ảnh ⇒ panoId vào HP_SKIP_PANOS và waypoint gốc (reqLat/reqLng)
// bị loại. Ảnh CHỈ đối chiếu nội bộ (luật bản quyền chủ dự án).
//   node tools/streetview-capture/build_batch.mjs <offset> <ghi chú> <coords nguồn …>   (ghi đè tools/streetview-capture/coords.js)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), DL = 'C:/Users/Admin/Downloads/hp-streetview', N_HEAD = 8;
const [offArg, note, ...srcs] = process.argv.slice(2);
const offset = Number(offArg); if (!(offset >= 0) || !srcs.length) { console.error('node build_batch.mjs <offset> <ghi chú> <coords nguồn …>'); process.exit(2); }
const load = (f) => JSON.parse(fs.readFileSync(path.resolve(HERE, f), 'utf8').match(/window\.HP_WAYPOINTS\s*=\s*(\[[\s\S]*?\]);/)[1]);
const files = fs.readdirSync(DL).filter((f) => /^pano_\d+_h\d+_p-?\d+\.jpg$/.test(f)), cnt = new Map();
for (const f of files) { const i = +f.match(/^pano_(\d+)/)[1]; cnt.set(i, (cnt.get(i) || 0) + 1); }
const man = fs.readdirSync(DL).filter((f) => /^manifest.*\.json$/.test(f)).flatMap((f) => JSON.parse(fs.readFileSync(`${DL}/${f}`, 'utf8')));
const full = man.filter((m) => (cnt.get(+m.file.match(/^pano_(\d+)/)[1]) || 0) >= N_HEAD);
const doneReq = new Set(full.map((m) => `${m.reqLat},${m.reqLng}`)), skip = [...new Set(full.map((m) => m.panoId))];
const maxIdx = Math.max(0, ...cnt.keys());
if (offset < maxIdx) { console.error(`offset ${offset} < số pano lớn nhất đã có (${maxIdx}) ⇒ sẽ đè ảnh; chọn offset ≥ ${maxIdx}`); process.exit(1); }
const seen = new Set(), wps = [];
for (const f of srcs) for (const w of load(f)) { const k = `${w.lat},${w.lng}`; if (seen.has(k) || doneReq.has(k)) continue; seen.add(k); wps.push(w); }
fs.writeFileSync(path.join(HERE, 'coords.js'), `// ${new Date().toISOString().slice(0, 10)} — ${note}: ${wps.length} waypoint từ ${srcs.join(' + ')} (đã loại waypoint có pano đủ ${N_HEAD} góc).\n// HP_SKIP_PANOS = ${skip.length} pano đã chụp đủ; HP_OFFSET = ${offset} ⇒ ảnh pano_${offset + 1}…, manifest_from${offset + 1}.json. Ảnh CHỈ đối chiếu nội bộ.\nwindow.HP_OFFSET = ${offset};\nwindow.HP_SKIP_PANOS = ${JSON.stringify(skip)};\nwindow.HP_WAYPOINTS = ${JSON.stringify(wps)};\n`);
console.log(`coords.js: ${wps.length} waypoint, bỏ qua ${skip.length} pano, offset ${offset} (pano lớn nhất hiện có ${maxIdx})`);
