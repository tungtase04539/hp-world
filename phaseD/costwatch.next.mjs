import * as HPW from './env.mjs';
// costwatch.mjs — so giá mỗi giờ-việc apinew ↔ "x20 mua 85 USD cho vào 9Router" bằng SỐ ĐO THẬT (05/11/2026, chủ dự án:
// "nhớ để ý theo dõi xem mua gói x20 200$ chỉ với 85$ cho vào 9Router có rẻ hơn mua ở apinew không").
// Mỗi 30 phút: (1) tổng số dư apinew (apinew_pool.mjs) + số hộp đang chạy (queue2 + queue-vps + queue-vps2 *.running) ⇒ USD/hộp-giờ;
// (2) used_percent tuần của x20 (phaseD/x20_pace.json) + số lượt x20 đang chạy (phaseD/x20_runs/*.run) ⇒ %/giờ-việc.
// Mỗi 6 giờ ghi "COST …" vào final_gate.log; khi x20@85$ RẺ HƠN apinew (theo trung bình 24 giờ) ghi "COST_FLIP …" (bộ nghe của Claude thức).
// Giá giả định (sửa trong costwatch.json nếu chủ dự án báo khác): apinew 100 đ / 1 USD tín dụng (01/11), x20 85 USD × 26.300 đ / tháng.
import {costMetrics} from './cost_metrics.mjs';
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
    s.last = costMetrics(s.samples);
    fs.writeFileSync(ST, JSON.stringify(s));
    // No COST_FLIP from a shared wallet or subscription-equivalent estimate.
    if (Date.now() - lastLog > 6 * 3600e3) {
      fs.appendFileSync(L, `COST_INFO ${hm()} credit_per_box_h=${s.last.apinew_credit_per_box_h ?? 'UNKNOWN'} x20_pct_per_job_h=${s.last.x20_pct_per_job_h ?? 'UNKNOWN'} attributable=false route_eligible=false missing=${s.last.missing_intervals} utc=${new Date().toISOString()}\n`);
      lastLog=Date.now();
    }
  } catch (e) { console.log(`${hm()} lỗi: ${e.message}`); }
  await new Promise((r) => setTimeout(r, 1800000));
}
