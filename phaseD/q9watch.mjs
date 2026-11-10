import * as HPW from './env.mjs';
// q9watch.mjs — canh hạn mức 9Router và TỰ bật/tắt làn cx (05/11/2026 viết lại).
// Bài học 05/11 23:50: bản cũ chỉ báo khi tổng tuần < 50 điểm hoặc "mọi tài khoản hết 5h và lần hồi > 90 phút" — nhưng một tài khoản hết TUẦN
// mà sắp hồi 5h vẫn được tính là "sắp dùng được" ⇒ không báo; 6 việc đặc tả + 2 việc công cụ chờ vô hạn ~40 phút.
// Giờ: tài khoản "dùng được" = không limitReached, 5h < 98 %, tuần < 98 %. Lần hồi sớm nhất chỉ xét tài khoản còn tuần (< 98 %).
//   - không còn tài khoản dùng được ⇒ lanes.json cx_off=true + "9ROUTER_OUT …" vào final_gate.log (hostq tự chuyển việc cx/* sang x20,
//     overflow không tràn sang host; bộ nghe thất bại của Claude thức dậy vì dòng STALL đi kèm).
//   - có lại ≥ 1 tài khoản dùng được ⇒ cx_off=false + "9ROUTER_BACK …".
// Không in email/token. Chạy nền: node q9watch.mjs
import fs from 'node:fs';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, LANES = `${HPW.HPW_CODEX_CX}/lanes.json`;
const hm = () => new Date().toTimeString().slice(0, 5);
const setOff = (off, why) => {
  let j = {}; try { j = JSON.parse(fs.readFileSync(LANES, 'utf8')); } catch {}
  if (j.cx_off === off) return false;
  j.cx_off = off; j.cx_off_why = why; fs.writeFileSync(`${LANES}.tmp`, JSON.stringify(j, null, 1)); fs.renameSync(`${LANES}.tmp`, LANES); return true;
};
export const judge = (A, now = Date.now()) => {
  const wk = (a) => (a.weekly ? +a.weekly.used : 0), ses = (a) => (a.session ? +a.session.used : 0);
  // trễ (hysteresis): tài khoản còn < 10 điểm tuần coi như hết — tránh bật lại làn rồi cạn giữa chừng (việc kẹt lại)
  // 07/11 (§8e #59): tài khoản KHÔNG có số liệu session/weekly (null) không phải "dùng được" — 4/9 như vậy làm làn bật mà việc treo (A20, A22)
  const usable = A.filter((a) => a.session && a.weekly && a.session.used != null && a.weekly.used != null && !a.limitReached && ses(a) < 95 && wk(a) < 90);
  const weeklyOk = A.filter((a) => wk(a) < 90);
  const backAt = Math.min(...weeklyOk.map((a) => Date.parse((a.session && a.session.resetAt) || 0)).filter((t) => t > now),
    ...A.filter((a) => wk(a) >= 90).map((a) => Date.parse((a.weekly && a.weekly.resetAt) || 0)).filter((t) => t > now));
  const wkLeft = A.reduce((s, a) => s + Math.max(0, 100 - wk(a)), 0);
  return { usable: usable.length, usableWk: usable.reduce((s, a) => s + Math.max(0, 100 - wk(a)), 0), total: A.length, wkLeft, backInMin: Number.isFinite(backAt) ? Math.round((backAt - now) / 60000) : null };
};
if (process.argv[1] && process.argv[1].endsWith('q9watch.mjs')) for (;;) {
  try {
    const j = await (await fetch('http://localhost:20127/api/hp/quota?force=1', { signal: AbortSignal.timeout(30000) })).json();
    const r = judge(j.accounts || []);
    if (r.usable < 3 || r.usableWk < 150) {   // 07/11 §8e #58: dưới ngưỡng ⇒ tắt (trước: chỉ khi 0 tài khoản)
      if (setOff(true, `${hm()} hết tài khoản dùng được`)) fs.appendFileSync(L, `9ROUTER_OUT ${hm()} 0/${r.total} tài khoản dùng được, tuần còn ${r.wkLeft} điểm, hồi sớm nhất ~${r.backInMin ?? '?'} phút — cx_off=true, việc cx/* chạy x20 (q9watch)\nSTALL 9router: hết hạn mức, đã tự chuyển sang x20 ${hm()} (q9watch)\n`);
    // 07/11 (§8e #58): bật lại khi mới 1/9 tài khoản (04:12) ⇒ A20 treo 3,4 giờ ở làn 9Router. Chỉ bật lại khi ≥ 3 tài khoản + ≥ 150 điểm tuần.
    } else if (r.usable >= 3 && r.usableWk >= 150 && setOff(false, `${hm()} có ${r.usable} tài khoản`)) fs.appendFileSync(L, `9ROUTER_BACK ${hm()} ${r.usable}/${r.total} tài khoản dùng được, tuần còn ${r.wkLeft} điểm — cx_off=false (q9watch)\n`);
  } catch (e) { /* 9Router tạm sập: hp-ensure tự dựng lại */ }
  await new Promise((res) => setTimeout(res, 300000));
}
