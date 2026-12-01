import * as HPW from './env.mjs';
// primerstats.mjs — đo hiệu quả PRIMER (05/11/2026, chủ dự án: "cải tiến hàng ngày"). Với mỗi lượt hộp đã kéo về (hp-world-work/box/<giờ>-<tag>/):
//   primer   = in/task.md mở đầu bằng lời nhắc PRIMER (box_codex primerNote) — in/ do máy chủ viết (tin được)
//   orient   = số lệnh shell tác tử chạy TRƯỚC lần sửa tệp đầu tiên (out/codex.jsonl — dữ liệu relay: chỉ đọc chữ, không chạy, không giải nén)
//   inTokM   = token đầu vào (triệu) của lượt, từ dòng "usage" cuối; min = phút từ "[box …] start" tới dòng box.log cuối
// In bảng theo nhóm có/không PRIMER (trung vị). dailyretro.mjs gọi: node primerstats.mjs --since <YYYY-MM-DD>
import fs from 'node:fs';
const BOX = `${HPW.HPW_WORK}/box`;
const since = (process.argv[process.argv.indexOf('--since') + 1] || '2026-11-05').slice(0, 10);
const rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const med = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const secs = (t) => { const [h, m, s] = t.split(':').map(Number); return h * 3600 + m * 60 + s; };
const rows = [];
for (const d of fs.readdirSync(BOX).filter((x) => /^\d{4}-\d\d-\d\dT/.test(x) && x.slice(0, 10) >= since).sort()) {
  const task = rd(`${BOX}/${d}/in/task.md`), jl = rd(`${BOX}/${d}/out/codex.jsonl`), bl = rd(`${BOX}/${d}/out/box.log`);
  if (!task || !jl) continue;
  let orient = 0, edited = false, inTok = 0;
  for (const line of jl.split('\n')) {
    if (!line.startsWith('{')) continue;
    let e; try { e = JSON.parse(line); } catch { continue; }
    const it = e.item && e.type === 'item.started' ? e.item.type : null;
    if (!edited && it === 'command_execution') orient++;
    if (e.item && e.item.type === 'file_change') edited = true;
    if (e.usage && Number.isFinite(e.usage.input_tokens)) inTok = Math.max(inTok, e.usage.input_tokens);
  }
  const ts = [...bl.matchAll(/^\[box (\d\d:\d\d:\d\d)\]/gm)].map((m) => secs(m[1]));
  const min = ts.length > 1 ? Math.round(((ts[ts.length - 1] - ts[0] + 86400) % 86400) / 60) : null;
  rows.push({ run: d.replace(/^\S+?Z-/, ''), primer: task.startsWith('BEFORE ANYTHING ELSE: read /work/attach/primer/'), orient: edited ? orient : null, inTokM: inTok / 1e6, min });
}
const grp = (p) => rows.filter((r) => r.primer === p);
const line = (name, g) => `${name.padEnd(10)} lượt=${String(g.length).padStart(3)}  lệnh-trước-sửa(trung vị)=${med(g.map((r) => r.orient).filter((x) => x !== null)) ?? '-'}  token-vào(tr, trung vị)=${(med(g.map((r) => r.inTokM).filter(Boolean)) ?? 0).toFixed(1)}  phút(trung vị)=${med(g.map((r) => r.min).filter((x) => x !== null)) ?? '-'}`;
console.log(line('PRIMER', grp(true)));
console.log(line('không', grp(false)));
for (const r of rows.filter((x) => x.primer)) console.log(`  ${r.run}: lệnh-trước-sửa=${r.orient ?? '-'} token=${r.inTokM.toFixed(1)}tr phút=${r.min ?? '-'}`);
