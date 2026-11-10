import * as HPW from './env.mjs';
// utilstats.mjs — tóm tắt phaseD/util.log (mẫu 15 phút của stallwatch) cho dailyretro (05/11/2026).
// In: % ô hộp đang dùng (VPS1+VPS2+laptop, tổng 19 ô) trung bình trong ngày; số giờ "rảnh" (< 60 %) chia theo nguyên nhân:
//   thiếu việc (ready=0: chờ phụ thuộc/đặc tả) hoặc lỗi xếp lịch (ready>0: có việc sẵn mà ô trống).
import fs from 'node:fs';
const day = (process.argv[process.argv.indexOf('--day') + 1] || new Date().toISOString()).slice(0, 10);
const rows = (() => { try { return fs.readFileSync(`${HPW.HPW_WORK}/phaseD/util.log`, 'utf8').split('\n'); } catch { return []; } })()
  .map((l) => l.match(/^UTIL (\S+) vps1=(\d+)\/(\d+) vps2=(\d+)\/(\d+) lap=(\d+)\/(\d+) host=(-?\d+)\/(\d+) x20=(\d+) ready=(\d+)/)).filter(Boolean)
  .filter((m) => m[1].startsWith(day));
if (!rows.length) { console.log('(chưa có mẫu)'); process.exit(0); }
let sum = 0, idleStarved = 0, idleSched = 0;
for (const m of rows) {
  const used = +m[2] + +m[4] + +m[6], cap = +m[3] + +m[5] + +m[7], u = used / cap; sum += u;
  if (u < 0.6) { if (+m[11] > 0) idleSched++; else idleStarved++; }
}
const h = (n) => (n * 0.25).toFixed(2);
console.log(`mẫu=${rows.length} · ô hộp dùng TB=${Math.round((100 * sum) / rows.length)} % · rảnh (<60 %): thiếu việc ${h(idleStarved)} giờ, lỗi xếp lịch ${h(idleSched)} giờ`);
console.log(`mẫu cuối: ${rows[rows.length - 1][0]}`);
