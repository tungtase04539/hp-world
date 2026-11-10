import * as HPW from '../env.mjs';
// maintwatch.mjs — xả và trả lại một làn VPS quanh giờ bảo trì của nhà cung cấp (06/11/2026: BKNS báo VPS1 103.161.17.27 khởi động lại
// 23:30 07/11 → 01:30 08/11 giờ VN). Chạy nền: node maintwatch.mjs --lane vps1 --drain 2026-11-07T19:20:00+07:00 --start 2026-11-07T23:30:00+07:00
//   --end 2026-11-08T01:30:00+07:00
// 1) tới --drain: tạo <queue-vps>/DRAIN (overflow coi làn là đầy, chuyển việc sẵn sàng sang VPS2) + PAUSE trên VPS (nội dung "maint") ⇒ không mở
//    hộp mới; việc đã chạy (TIMEOUT ≤ 240 phút) kịp xong trước --start.
// 2) 15 phút trước --start: còn hộp đang chạy ⇒ STALL maint (hộp sẽ chết khi máy khởi động lại — xếp lại sau).
// 3) sau --end: mỗi 5 phút kiểm ssh + hp-boxq/docker active; đạt ⇒ gỡ PAUSE (chỉ khi nội dung "maint") + DRAIN, ghi MAINT_DONE.
//    Tới --end + 60 phút mà chưa đạt ⇒ STALL maint (bộ đánh thức bắt). Mọi dòng ghi vào final_gate.log.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, K = `${HPW.HPW_SSH_KEY}`;
const LANES = { vps1: { dir: `${PD}/box/queue-vps`, ssh: ['-p', '26266', 'root@103.161.17.27'] }, vps2: { dir: `${PD}/box/queue-vps2`, ssh: ['-p', '6032', 'root@160.22.106.84'] } };
const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const name = arg('lane'), lane = LANES[name], T = { drain: Date.parse(arg('drain')), start: Date.parse(arg('start')), end: Date.parse(arg('end')) };
if (!lane || Object.values(T).some((x) => !(x > 0)) || !(T.drain < T.start && T.start < T.end)) { console.error('cần --lane vps1|vps2 --drain --start --end (ISO có +07:00)'); process.exit(2); }
const hm = () => new Date().toTimeString().slice(0, 5), log = (s) => fs.appendFileSync(L, `${s} ${hm()} (maintwatch)\n`);
const ssh = (cmd) => execFileSync('ssh', ['-i', K, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', ...lane.ssh, cmd], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
const sleepUntil = async (t) => { while (Date.now() < t) await new Promise((r) => setTimeout(r, Math.min(60000, t - Date.now()))); };
const Q = '/srv/hp/work/phaseD/box/queue';
log(`MAINT_ARMED ${name} xả ${arg('drain')} bảo trì ${arg('start')} → ${arg('end')}`);

await sleepUntil(T.drain);
fs.writeFileSync(`${lane.dir}/DRAIN`, `maint ${arg('start')} → ${arg('end')}\n`);
for (let i = 0; i < 10; i++) { try { ssh(`[ -e ${Q}/PAUSE ] || echo maint > ${Q}/PAUSE; cat ${Q}/PAUSE`); break; } catch { await new Promise((r) => setTimeout(r, 60000)); } }
log(`MAINT_DRAIN ${name}: DRAIN + PAUSE (không mở hộp mới; việc sẵn sàng chuyển sang làn khác)`);

await sleepUntil(T.start - 15 * 60000);
try { const run = ssh(`cd ${Q} && ls *.running 2>/dev/null; true`).trim(); if (run) log(`STALL maint ${name}: còn hộp đang chạy lúc sắp khởi động lại: ${run.replace(/\s+/g, ' ')} (sẽ chết — box/requeue.sh sau bảo trì)`); } catch { log(`STALL maint ${name}: không ssh được lúc kiểm trước bảo trì`); }

await sleepUntil(T.end);
const deadline = T.end + 60 * 60000;
for (;;) {
  let ok = false, why = '';
  try {
    const out = ssh('systemctl is-active hp-boxq docker | tr "\\n" " "; cut -d. -f1 /proc/uptime').trim();
    const up = Number(out.split(/\s+/).pop()), act = /^active active/.test(out), rebooted = up < (Date.now() - (T.drain || T.start)) / 1000;   // 08/11: VPS1 khởi động lại 23:18 trước giờ báo 23:30 ⇒ tính từ lúc xả
    // chỉ trả làn khi máy ĐÃ khởi động lại (nhà cung cấp trễ giờ thì mở sớm là hộp mới chết giữa chừng); quá hạn mà chưa thấy ⇒ trả làn + STALL
    ok = act && (rebooted || Date.now() > deadline);
    why = `${out} (uptime ${Math.round(up / 60)} phút${rebooted ? ', đã khởi động lại' : ', CHƯA thấy khởi động lại'})`;
    if (ok && !rebooted) log(`STALL maint ${name}: tới hạn mà chưa thấy khởi động lại — trả làn, kiểm lại lịch của nhà cung cấp`);
  } catch (e) { why = `ssh lỗi: ${String(e.message).slice(0, 80)}`; }
  if (ok) {
    try { ssh(`[ "$(cat ${Q}/PAUSE 2>/dev/null)" = maint ] && rm -f ${Q}/PAUSE; true`); } catch {}
    try { fs.rmSync(`${lane.dir}/DRAIN`, { force: true }); } catch {}
    log(`MAINT_DONE ${name}: ${why} — gỡ PAUSE + DRAIN, làn chạy lại`); break;
  }
  if (Date.now() > deadline) { log(`STALL maint ${name}: chưa trở lại sau bảo trì: ${why}`); break; }
  await new Promise((r) => setTimeout(r, 5 * 60000));
}
