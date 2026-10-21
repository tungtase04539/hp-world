// ds_offpeak.mjs — chạy việc DeepSeek KHỐI LƯỢNG LỚN chỉ trong giờ THẤP ĐIỂM (giá 1/2).
// Chủ dự án 21/10/2026: "hẹn giờ thấp điểm tối ưu token DeepSeek, cái gì làm trước làm sau cho hợp lí, tối ưu tiền".
// Giờ CAO ĐIỂM DeepSeek (api-docs.deepseek.com, đọc 18/10/2026): 01:00–04:00 và 06:00–10:00 UTC, thứ Hai–thứ Sáu
//   (= 08:00–11:00 và 13:00–17:00 giờ Việt Nam). Mọi giờ khác + cuối tuần là thấp điểm. (Ngày lễ TQ cũng thấp điểm — bỏ qua.)
// Dùng:
//   node tools/ai/ds_offpeak.mjs status                    → JSON {peak, now, nextOffPeak, nextPeak}
//   node tools/ai/ds_offpeak.mjs run -- <lệnh> [tham số]   → chờ thấp điểm, chạy lệnh; tới giờ cao điểm thì DỪNG lệnh và chạy
//                                                            LẠI ở khung thấp điểm sau (lệnh PHẢI resumable: bỏ qua việc đã xong)
//   import { isPeak, nextOffPeak, waitOffPeak } from './ds_offpeak.mjs'
// Việc nhỏ, tương tác (một vài lời gọi) không cần chờ. Việc lớn (ước tính > ~$1 ở giá cao điểm) PHẢI qua đây.
import { spawn } from 'child_process';
import path from 'path';

const PEAK = [[1, 4], [6, 10]];   // giờ UTC [bắt đầu, kết thúc)
export function isPeak(d = new Date()) {
  const wd = d.getUTCDay(), h = d.getUTCHours();
  return wd >= 1 && wd <= 5 && PEAK.some(([a, b]) => h >= a && h < b);
}
function scan(d, wantPeak) {   // phút đầu tiên (từ d) có isPeak === wantPeak
  const t = new Date(d); t.setUTCSeconds(30, 0);
  for (let i = 0; i < 8 * 24 * 60; i++) { if (isPeak(t) === wantPeak) return t; t.setUTCMinutes(t.getUTCMinutes() + 1); }
  return null;
}
export const nextOffPeak = (d = new Date()) => (isPeak(d) ? scan(d, false) : d);
export const nextPeak = (d = new Date()) => scan(d, true);
export async function waitOffPeak(log = console.error) {
  while (isPeak()) {
    const t = nextOffPeak(); log(`[offpeak] đang giờ cao điểm — chờ tới ${t.toISOString()}`);
    await new Promise((r) => setTimeout(r, Math.min(10 * 60 * 1000, Math.max(5000, t - Date.now()))));
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const cmd = process.argv[2];
  if (cmd === 'status') {
    const now = new Date();
    console.log(JSON.stringify({ now: now.toISOString(), peak: isPeak(now), nextOffPeak: nextOffPeak(now).toISOString(), nextPeak: nextPeak(now)?.toISOString() }));
  } else if (cmd === 'run') {
    const i = process.argv.indexOf('--');
    if (i < 0) { console.error('usage: node tools/ai/ds_offpeak.mjs run -- <cmd> [args]'); process.exit(2); }
    const [exe, ...args] = process.argv.slice(i + 1);
    for (;;) {
      await waitOffPeak();
      const stopAt = nextPeak();
      console.error(`[offpeak] chạy tới ${stopAt ? stopAt.toISOString() : '∞'}: ${exe} ${args.join(' ').slice(0, 120)}`);
      const child = spawn(exe, args, { stdio: 'inherit', shell: process.platform === 'win32' });
      const code = await new Promise((res) => {
        const timer = stopAt ? setTimeout(() => { console.error('[offpeak] sắp giờ cao điểm — dừng, sẽ chạy tiếp ở khung thấp điểm sau'); child.kill(); res('paused'); }, Math.max(0, stopAt - Date.now() - 30 * 1000)) : null;
        child.on('exit', (c) => { if (timer) clearTimeout(timer); res(c ?? 1); });
      });
      if (code !== 'paused') process.exit(code);
      await new Promise((r) => setTimeout(r, 60 * 1000));
    }
  } else { console.error('usage: status | run -- <cmd>'); process.exit(2); }
}
