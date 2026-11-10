import * as HPW from './env.mjs';
// costwatch.mjs — so giá mỗi giờ-việc apinew ↔ "x20 mua 85 USD cho vào 9Router" bằng SỐ ĐO THẬT (05/11/2026, chủ dự án:
// "nhớ để ý theo dõi xem mua gói x20 200$ chỉ với 85$ cho vào 9Router có rẻ hơn mua ở apinew không").
// Mỗi 30 phút: (1) tổng số dư apinew (apinew_pool.mjs) + số hộp đang chạy (queue2 + queue-vps + queue-vps2 *.running) ⇒ USD/hộp-giờ;
// (2) used_percent tuần của x20 (phaseD/x20_pace.json) + số lượt x20 đang chạy (phaseD/x20_runs/*.run) ⇒ %/giờ-việc.
// Mỗi 6 giờ ghi "COST …" vào final_gate.log; khi x20@85$ RẺ HƠN apinew (theo trung bình 24 giờ) ghi "COST_FLIP …" (bộ nghe của Claude thức).
// Giá giả định (sửa trong costwatch.json nếu chủ dự án báo khác): apinew 100 đ / 1 USD tín dụng (01/11), x20 85 USD × 26.300 đ / tháng.
import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const PD = HPW.HPW_PD, L = `${PD}/final_gate.log`, ST = `${PD}/costwatch.json`;
const hm = () => new Date().toTimeString().slice(0, 5), rd = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
let s = {}; try { s = JSON.parse(rd(ST)); } catch {}
s.dong_per_apinew_usd ??= 100; s.x20_usd_month ??= 85; s.vnd_per_usd ??= 26300; s.samples ??= [];
const boxes = () => ['box/queue2', 'box/queue-vps', 'box/queue-vps2'].reduce((n, d) => { try { return n + fs.readdirSync(`${PD}/${d}`).filter((f) => f.endsWith('.running')).length; } catch { return n; } }, 0);
const x20jobs = () => { try { return fs.readdirSync(`${PD}/x20_runs`).length; } catch { return 0; } };
const balance = () => { try { const o = execFileSync('node', ['--import', `file:///${HPW.HPW_WORK}/astra-cmp/pin.mjs`, `${HPW.HPW_WORK}/astra-cmp/apinew_pool.mjs`], { encoding: 'utf8', windowsHide: true, timeout: 120000 });
  const v = [...o.matchAll(/"remaining":([0-9.]+)/g)].map((m) => +m[1]); return v.length ? v.reduce((a, b) => a + b, 0) : null; } catch { return null; } };
let lastLog = 0, flipped = false;
for (;;) {
  try {
    let pace = {}; try { pace = JSON.parse(rd(`${PD}/x20_pace.json`)); } catch {}
    s.samples.push({ t: Date.now(), bal: balance(), boxes: boxes(), x20used: typeof pace.used === 'number' ? pace.used : null, x20jobs: x20jobs() });
    s.samples = s.samples.filter((x) => Date.now() - x.t < 48 * 3600e3);
    // trung bình 24 giờ: apinew = Σ giảm số dư (bỏ các bước TĂNG = nạp tiền) / Σ hộp-giờ; x20 = Σ tăng used% (bỏ bước GIẢM = reset tuần) / Σ giờ-việc x20
    const w = s.samples.filter((x) => Date.now() - x.t < 24 * 3600e3);
    let spent = 0, boxH = 0, used = 0, x20H = 0;
    for (let i = 1; i < w.length; i++) {
      const a = w[i - 1], b = w[i], h = (b.t - a.t) / 3600e3; if (h <= 0 || h > 2) continue;
      if (a.bal != null && b.bal != null && b.bal <= a.bal) { spent += a.bal - b.bal; boxH += h * (a.boxes + b.boxes) / 2; }
      if (a.x20used != null && b.x20used != null && b.x20used >= a.x20used) { used += b.x20used - a.x20used; x20H += h * (a.x20jobs + b.x20jobs) / 2; }
    }
    const apinewDong = boxH > 1 ? (spent / boxH) * s.dong_per_apinew_usd : null;   // đ / giờ-việc
    const dongPerPct = (s.x20_usd_month * s.vnd_per_usd) / (30.4 / 7) / 100;     // đ cho 1 % hạn mức tuần
    const x20Dong = x20H > 1 && used > 0 ? (used / x20H) * dongPerPct : null;
    s.last = { at: new Date().toISOString(), apinew_usd_per_box_h: boxH > 1 ? +(spent / boxH).toFixed(1) : null, apinew_dong_per_job_h: apinewDong && Math.round(apinewDong),
      x20_pct_per_job_h: x20H > 1 ? +(used / x20H).toFixed(2) : null, x20_85usd_dong_per_job_h: x20Dong && Math.round(x20Dong), box_h_24: +boxH.toFixed(1), x20_h_24: +x20H.toFixed(1) };
    fs.writeFileSync(ST, JSON.stringify(s));
    if (apinewDong && x20Dong) {
      if (Date.now() - lastLog > 6 * 3600e3) { fs.appendFileSync(L, `COST ${hm()} apinew ≈ ${Math.round(apinewDong)} đ/giờ-việc (${s.last.apinew_usd_per_box_h} USD/hộp-giờ) | x20 mua 85 USD ≈ ${Math.round(x20Dong)} đ/giờ-việc (${s.last.x20_pct_per_job_h} %/giờ-việc) | 24 giờ: ${s.last.box_h_24} hộp-giờ, ${s.last.x20_h_24} giờ-việc x20\n`); lastLog = Date.now(); }
      if (x20Dong < apinewDong && !flipped) { fs.appendFileSync(L, `COST_FLIP ${hm()} x20 mua 85 USD (${Math.round(x20Dong)} đ) nay RẺ HƠN apinew (${Math.round(apinewDong)} đ) mỗi giờ-việc — báo chủ dự án\n`); flipped = true; }
      if (x20Dong >= apinewDong) flipped = false;
    }
  } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
  await new Promise((r) => setTimeout(r, 1800000));
}
