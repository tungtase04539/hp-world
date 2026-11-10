import * as HPW from './env.mjs';
// dailyretro.mjs — rút kinh nghiệm HẰNG NGÀY (05/11/2026, chủ dự án: "từng ngày rút kinh nghiệm để có quy trình tốt nhất theo tiêu chí":
// tốc độ, chất lượng, tiết kiệm token Claude, model phù hợp). 23:30 mỗi ngày gom số liệu vào phaseD/retro/<ngày>.md rồi ghi
// "RETRO_READY <ngày>" vào final_gate.log — bộ nghe của Claude thức dậy, đọc tệp, chỉnh quy trình, ghi bài học vào KNOWLEDGE.md §8e.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, OUT = `${PD}/retro`;
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const day = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const run = (args) => { try { return execFileSync('node', args, { encoding: 'utf8', windowsHide: true, timeout: 120000 }); } catch (e) { return `lỗi: ${e.message}`; } };
fs.mkdirSync(OUT, { recursive: true });
// 05/11 (bài học: khởi động lại 23:20 ⇒ "gộp 0, STALL 0" vì mốc đầu ngày chỉ nằm trong bộ nhớ): mốc lưu ở retro/.off sau mỗi lần tổng kết;
// chưa có tệp ⇒ tìm chỗ qua nửa đêm gần nhất trong log (giờ HH:MM tụt > 12 giờ giữa hai dòng liền nhau).
const dayStart = (log) => {
  let pos = 0, prev = null, at = 0;
  for (const line of log.split('\n')) {
    const m = line.match(/ (\d\d):(\d\d)(?: \(\S+\))?\s*$/) || line.match(/ (\d\d):(\d\d) /);
    if (m) { const t = +m[1] * 60 + +m[2]; if (prev !== null && prev - t > 720) at = pos; prev = t; }
    pos += line.length + 1;
  }
  return at;
};
let off = Number(rd(`${OUT}/.off`).trim()) || dayStart(rd(L));
for (;;) {
  const now = new Date();
  if (now.getHours() === 23 && now.getMinutes() >= 30 && !fs.existsSync(`${OUT}/${day()}.md`)) {
    const log = rd(L), today = log.slice(off);
    const count = (re) => (today.match(re) || []).length;
    const stalls = (today.match(/^STALL .*$/gm) || []).map((l) => l.replace(/ \d\d:\d\d \(\w+\)$/, '')).slice(-40);
    const md = [`# Rút kinh nghiệm ${day()}`, '',
      '## Số đếm trong ngày',
      `- gộp vào noibo: ${count(/^NOIBO_MERGED /gm)} · lượt hộp xong: ${count(/^BOXQ_DONE /gm)} · việc host xong: ${count(/^HOSTQ_DONE /gm)}`,
      `- hỏng môi trường (rc≥2): ${count(/^(BOXQ|HOSTQ)_DONE \S+ rc=([2-9]|\d\d)/gm)} · vòng sửa mở: ${count(/^QUEUED .*F\b|VPS2?_SENT 09[a-z]?-\S+F\.job/gm)} · bị loại: ${count(/REJECT/gm)}`,
      `- dòng STALL: ${stalls.length} · DEPS_OK: ${count(/^DEPS_OK /gm)} · twin: ${count(/^TWIN_/gm)}`, '',
      '## Thời gian từng khâu (từ 04/11)', '```', run([`${PD}/flowstats.mjs`]).trim(), '```', '',
      '## Model', (today.match(/^MODEL_STATS .*$/gm) || []).slice(-1)[0] || '(chưa có)', '',
      // 05/11: hiệu quả PRIMER — mốc trước PRIMER (62 lượt 04–05/11): 29 lệnh trước lần sửa đầu, 10,7 tr token vào, 102 phút (trung vị)
      '## Mức dùng máy (mẫu 15 phút)', '```', run([`${PD}/utilstats.mjs`, '--day', day()]).trim(), '```', '',
      '## PRIMER (đầu lượt hộp)', '```', run([`${PD}/primerstats.mjs`, '--since', '2026-11-04']).trim(), '```', '',
      '## Chi phí', (today.match(/^COST .*$/gm) || []).slice(-1)[0] || '(chưa có dòng COST)', '',
      '## Sự cố "kẹt" trong ngày', ...stalls.map((s) => `- ${s}`), '',
      '## Việc của Claude khi đọc tệp này',
      '- Mỗi sự cố/lỗi lặp: sửa gốc + tự phát hiện + một mục KNOWLEDGE.md §8e (cùng commit).',
      '- So tiêu chí: tốc độ (thời gian mở hộp → gộp, chờ), chất lượng (gộp ngay, vòng sửa, bị loại), token Claude (get_usage), model (MODEL_STATS), chi phí (COST).',
      '- Chỉnh MỘT–BA điểm quy trình có lợi nhất; báo chủ dự án ngắn: đã học gì, đã đổi gì, ngày mai đo gì.'].join('\n');
    fs.writeFileSync(`${OUT}/${day()}.md`, md);
    fs.appendFileSync(L, `RETRO_READY ${day()} ${OUT}/${day()}.md\n`);
    off = log.length; fs.writeFileSync(`${OUT}/.off`, String(off));
  }
  await new Promise((r) => setTimeout(r, 300000));
}
