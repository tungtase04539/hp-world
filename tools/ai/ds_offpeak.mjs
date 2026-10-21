// ds_offpeak.mjs — chạy việc DeepSeek KHỐI LƯỢNG LỚN chỉ trong giờ THẤP ĐIỂM (giá 1/2).
// Chủ dự án 21/10/2026: "hẹn giờ thấp điểm tối ưu token DeepSeek, cái gì làm trước làm sau cho hợp lí, tối ưu tiền".
// Giờ CAO ĐIỂM DeepSeek (api-docs.deepseek.com, đọc 18/10/2026): 01:00–04:00 và 06:00–10:00 UTC, thứ Hai–thứ Sáu
//   (= 08:00–11:00 và 13:00–17:00 giờ Việt Nam). Mọi giờ khác + cuối tuần là thấp điểm. (Ngày lễ TQ cũng thấp điểm — bỏ qua.)
// Dùng:
//   node tools/ai/ds_offpeak.mjs status                    → JSON {peak, now, nextOffPeak, nextPeak}
//   node tools/ai/ds_offpeak.mjs ready [N]                 → exit 0 nếu gọi được ngay và còn ≥ N phút tới cao điểm, không thì 1
//   node tools/ai/ds_offpeak.mjs run -- <lệnh> [tham số]   → chờ thấp điểm, chạy lệnh; tới giờ cao điểm thì DỪNG lệnh và chạy
//                                                            LẠI ở khung thấp điểm sau (lệnh PHẢI resumable: bỏ qua việc đã xong)
//   import { isPeak, nextOffPeak, waitOffPeak } from './ds_offpeak.mjs'
// Từ 21/10/2026 MỌI lời gọi DeepSeek tự chờ thấp điểm (ds_min.chat, ds_cc). Việc lớn, dài (> ~$1) vẫn chạy qua `run` để tự
// DỪNG trước giờ cao điểm và chạy tiếp khung sau (lời gọi đang dở lúc sang cao điểm vẫn tính giá cao điểm).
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
// Số ms phải chờ để được gọi DeepSeek lúc d: 0 nếu đang thấp điểm VÀ còn ≥ minRunMin phút tới cao điểm kế tiếp.
export function offPeakDelay(d = new Date(), minRunMin = 0) {
  let t = new Date(d);
  for (let i = 0; i < 4; i++) {
    if (isPeak(t)) { t = nextOffPeak(t); continue; }
    const p = nextPeak(t);
    if (minRunMin > 0 && p && p - t < minRunMin * 60 * 1000) { t = nextOffPeak(p); continue; }
    return Math.max(0, t - d);
  }
  return Math.max(0, t - d);
}
// Chờ tới khi được gọi. Các lời gọi song song dùng chung một lần chờ (không in log 64 lần).
// Chủ dự án 21/10/2026: MỌI việc DeepSeek (kể cả nhỏ) chỉ chạy giờ thấp điểm — Claude và chủ dự án chờ được.
// Ngoại lệ duy nhất: chủ dự án tự đặt HPW_DS_ALLOW_PEAK=1. Claude/tác tử KHÔNG tự đặt biến này.
export const peakAllowed = () => process.env.HPW_DS_ALLOW_PEAK === '1';
const waiting = new Map();
export function waitOffPeak(log = console.error, minRunMin = 0) {
  if (peakAllowed() || offPeakDelay(new Date(), minRunMin) === 0) return Promise.resolve();
  if (!waiting.has(minRunMin)) waiting.set(minRunMin, (async () => {
    let ms;
    while ((ms = offPeakDelay(new Date(), minRunMin)) > 0) {
      log(`[offpeak] DeepSeek chỉ chạy giờ thấp điểm — chờ tới ${new Date(Date.now() + ms).toISOString()}`);
      await new Promise((r) => setTimeout(r, Math.min(10 * 60 * 1000, Math.max(5000, ms))));
    }
    waiting.delete(minRunMin);
  })());
  return waiting.get(minRunMin);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'))) {
  const cmd = process.argv[2];
  if (cmd === 'status') {
    const now = new Date();
    console.log(JSON.stringify({ now: now.toISOString(), peak: isPeak(now), nextOffPeak: nextOffPeak(now).toISOString(), nextPeak: nextPeak(now)?.toISOString() }));
  } else if (cmd === 'ready') {
    // exit 0 nếu được gọi DeepSeek ngay VÀ còn ≥ N phút tới cao điểm kế tiếp (vòng chờ rẻ: until node … ready 40; do sleep 60; done)
    const n = Number(process.argv[3] || 0);
    const ms = offPeakDelay(new Date(), n);
    console.log(JSON.stringify({ ready: peakAllowed() || ms === 0, waitMin: Math.ceil(ms / 60000) }));
    process.exit(peakAllowed() || ms === 0 ? 0 : 1);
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
