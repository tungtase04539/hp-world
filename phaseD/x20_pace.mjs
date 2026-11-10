import * as HPW from './env.mjs';
// x20_pace.mjs — bộ điều tốc làn x20 (05/11/2026, chủ dự án: "dùng cho vừa đủ hết 100 % hạn mức tuần, tiết kiệm, không ultra").
// Mỗi 10 phút đọc rate_limits.primary (used_percent, window_minutes, resets_at) trong phiên Codex MỚI NHẤT của C:/Users/Admin/.codex-x20,
// so với đường thẳng tới lúc reset (target = phần thời gian đã trôi của cửa sổ × 100) rồi ghi trần số việc x20 chạy cùng lúc vào
// phaseD/x20_pace.json — oa_codex_retry (nhánh DIRECT) đọc tệp này trước khi mở lượt mới:
//   used > target + 3        ⇒ cap 0 (tiêu nhanh hơn kế hoạch: không mở lượt mới; lượt đang chạy vẫn chạy)
//   target − used ≥ 15       ⇒ cap 3;  ≥ 6 ⇒ cap 2;  còn lại ⇒ cap 1
// Ghi final_gate.log khi cap đổi (X20_PACE) và một lần mỗi 6 giờ khi đang chậm ≥ 15 điểm (X20_BEHIND = cần đổ thêm việc x20).
// Chạy nền: node x20_pace.mjs
import fs from 'node:fs'; import path from 'node:path';
const HOME = `${HPW.HPW_CODEX_X20}/sessions`, PD = HPW.HPW_PD, OUT = `${PD}/x20_pace.json`, L = `${PD}/final_gate.log`;
const hm = () => new Date().toTimeString().slice(0, 5);
const newest = () => { // tệp rollout mới nhất (sessions/YYYY/MM/DD/*.jsonl)
  let best = null;
  const walk = (d, depth) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name);
    if (e.isDirectory() && depth < 3) walk(p, depth + 1); else if (e.isFile() && e.name.endsWith('.jsonl')) { const m = fs.statSync(p).mtimeMs; if (!best || m > best.m) best = { p, m }; } } };
  try { walk(HOME, 0); } catch {} return best && best.p;
};
const limits = () => { // rate_limits mới nhất có primary (đọc phần đuôi tệp)
  const f = newest(); if (!f) return null;
  const s = fs.readFileSync(f, 'utf8').slice(-400000), all = [...s.matchAll(/"primary":\{"used_percent":([0-9.]+),"window_minutes":(\d+),"resets_at":(\d+)\}/g)];
  const m = all.pop(); return m ? { used: +m[1], win: +m[2], resets: +m[3] * 1000 } : null;
};
let lastCap = null, lastBehindLog = 0;
for (;;) {
  try {
    const r = limits();
    if (r) {
      const start = r.resets - r.win * 60000, target = Math.max(0, Math.min(100, ((Date.now() - start) / (r.win * 60000)) * 100)), behind = target - r.used;
      const base = r.used > target + 3 ? 0 : behind >= 15 ? 3 : behind >= 6 ? 2 : 1;
      // 05/11: phaseD/x20_override.json {cap, until, ahead, why} — dồn việc sang x20 khi làn khác chết (9Router cạn tuần): trần ≥ cap tới `until`,
      // nhưng chỉ khi chưa vượt đường thẳng quá `ahead` điểm (mặc định 25) — phần dùng trước sẽ được bộ điều tốc trừ lại (cap 0) về cuối tuần.
      let ov = null; try { ov = JSON.parse(fs.readFileSync(`${PD}/x20_override.json`, 'utf8')); } catch {}
      const ovOn = !!ov && Date.now() < Date.parse(ov.until) && r.used < target + (ov.ahead ?? 25);
      const cap = ovOn ? Math.max(base, ov.cap) : base;
      fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), used: r.used, target: +target.toFixed(1), cap, resets_at: new Date(r.resets).toISOString(), ...(ovOn ? { override: ov.why } : {}) }));
      if (cap !== lastCap) { fs.appendFileSync(L, `X20_PACE cap=${cap} used=${r.used}% target=${target.toFixed(1)}% ${hm()}\n`); lastCap = cap; }
      if (behind >= 15 && Date.now() - lastBehindLog > 6 * 3600e3) { fs.appendFileSync(L, `X20_BEHIND used=${r.used}% target=${target.toFixed(1)}% — đổ thêm việc x20 ${hm()}\n`); lastBehindLog = Date.now(); }
    }
  } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
  await new Promise((res) => setTimeout(res, 600000));
}
