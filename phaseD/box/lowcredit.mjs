import * as HPW from '../env.mjs';
// lowcredit.mjs — sàn tiền apinew (07/11/2026, chủ dự án "bào 9Router"; tiền apinew còn ~7 giờ lúc 22:08).
// Số dư < FLOOR ⇒ không mở hộp mới ở đâu cả (DRAIN laptop + PAUSE "lowusd" trên 2 VPS + queue2/PAUSE): hộp đang chạy chạy xong bằng
// phần tiền còn lại thay vì chết giữa chừng; overflow luật 3 chuyển việc sẵn sàng sang làn host 9Router. Số dư ≥ RESUME (sau khi nạp) ⇒ gỡ,
// CHỈ gỡ cờ có nội dung "lowusd" (không đụng cờ "maint" của maintwatch). Số dư = dòng cuối "BOXQ_START … usd=N" hoặc
// "APINEW_TOPUP|APINEW_LOW … remaining=N" (như fillq). Chạy nền: node lowcredit.mjs
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, K = `${HPW.HPW_SSH_KEY}`;
const FLOOR = Number(process.env.FLOOR || 1000), RESUME = Number(process.env.RESUME || 1500), Q = '/srv/hp/work/phaseD/box/queue';
const LANES = [{ name: 'vps1', dir: `${PD}/box/queue-vps`, ssh: ['-p', '26266', 'root@103.161.17.27'] }, { name: 'vps2', dir: `${PD}/box/queue-vps2`, ssh: ['-p', '6032', 'root@160.22.106.84'] }];
const Q2 = `${PD}/box/queue2`, hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const log = (s) => fs.appendFileSync(L, `${s} ${hm()}\n`);
const ssh = (l, cmd) => execFileSync('ssh', ['-i', K, '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', ...l.ssh, cmd], { encoding: 'utf8', windowsHide: true, timeout: 60000 });
export const balance = (text) => {
  let usd = null;
  for (const line of text.split('\n')) {
    const m = line.match(/^BOXQ_START .*\busd=(\d+(?:\.\d+)?)/) || line.match(/^APINEW_(?:TOPUP|LOW)\b.*\bremaining=(\d+(?:\.\d+)?)/);
    if (m) usd = Number(m[1]);
  }
  return usd;
};
const set = (on) => {
  for (const l of LANES) {
    const d = `${l.dir}/DRAIN`;
    if (on && !fs.existsSync(d)) fs.writeFileSync(d, 'lowusd\n');
    if (!on && rd(d).startsWith('lowusd')) fs.unlinkSync(d);
    try { ssh(l, on ? `[ -e ${Q}/PAUSE ] || echo lowusd > ${Q}/PAUSE` : `grep -q '^lowusd' ${Q}/PAUSE 2>/dev/null && rm -f ${Q}/PAUSE; true`); } catch { log(`STALL lowcredit: không ssh được ${l.name}`); }
  }
  if (on && !fs.existsSync(`${Q2}/PAUSE`)) fs.writeFileSync(`${Q2}/PAUSE`, 'lowusd\n');
  if (!on && rd(`${Q2}/PAUSE`).startsWith('lowusd')) fs.unlinkSync(`${Q2}/PAUSE`);
};
if (process.argv[1] && process.argv[1].endsWith('lowcredit.mjs')) {
  let active = rd(`${Q2}/PAUSE`).startsWith('lowusd');
  for (;;) {
    const usd = balance(rd(L));
    if (usd !== null && !active && usd < FLOOR) { active = true; log(`APINEW_FLOOR on: còn ${usd} USD < ${FLOOR} — ngừng mở hộp mới (hộp đang chạy chạy xong), việc sẵn sàng tràn sang 9Router (lowcredit)`); }
    else if (usd !== null && active && usd >= RESUME) { set(false); active = false; log(`APINEW_FLOOR off: còn ${usd} USD ≥ ${RESUME} — mở hộp lại (lowcredit)`); }
    if (active) set(true);   // đặt lại mỗi vòng: maintwatch gỡ cờ "maint" sau bảo trì thì VPS1 vẫn không mở hộp khi tiền thấp
    await new Promise((r) => setTimeout(r, 300000));
  }
}
