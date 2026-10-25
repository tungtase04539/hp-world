#!/usr/bin/env node
// cx_pacer.mjs — điều tốc luồng 9Router (chủ dự án 25/10: "đảm bảo luôn tối ưu được hết quota tuần"; "nhiều quota thì đẩy nhanh, ít thì đẩy chậm,
// quan trọng là chất lượng"). KHÔNG đổi model; chỉ đặt số việc song song cx_cap trong C:/Users/Admin/.codex-hp/lanes.json, mỗi 10 phút:
//   tốc độ đốt mục tiêu (% tuần/giờ) = Σ(% tuần còn lại) / số giờ tới lúc làm mới  → dùng HẾT hạn mức tuần đúng lúc làm mới, không cạn sớm;
//   tốc độ đốt mỗi việc (% tuần / việc·giờ) ước từ lịch sử thật (mặc định 2,0); cap_tuần = mục tiêu / đốt_mỗi_việc;
//   cap_5h = Σ(% hạn mức 5h còn lại của tài khoản khoẻ) / 40 (tránh chạm trần 5h giữa lượt); còn > dự trữ 20% ⇒ cx_cap = cap_5h (đẩy nhanh), dưới dự trữ ⇒ min(cap_tuần×1,15, cap_5h).
// Chạy: node tools/ai/cx_pacer.mjs [--once]   (nhật ký C:/Users/Admin/hp-world-work/openai/cx_pacer.jsonl)
import fs from 'fs';
import { execFileSync } from 'child_process';
import { cxQuota } from './cx_quota.mjs';
const LANES = 'C:/Users/Admin/.codex-hp/lanes.json', LOG = 'C:/Users/Admin/hp-world-work/openai/cx_pacer.jsonl';
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
const cxRunning = () => { try { return execFileSync('powershell', ['-NoProfile', '-Command',
  "@(Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'oa_codex[.]mjs' -and $_.CommandLine -match '--model cx/' }).Count"], { encoding: 'utf8', windowsHide: true }).trim() * 1 || 0; } catch { return 0; } };
const tms = (x) => (x == null ? null : typeof x === 'number' ? (x < 1e12 ? x * 1000 : x) : Date.parse(x));
async function tick() {
  const q = await cxQuota(true); const now = Date.now(); const run = cxRunning();
  const ok = q.accounts.filter((a) => !a.err);
  const wLeft = ok.reduce((t, a) => t + Math.max(0, 100 - (a.w ?? 0)), 0);
  const hrs = ok.map((a) => tms(a.wReset)).filter(Boolean).map((t) => Math.max(1, (t - now) / 3600e3));
  const hoursToReset = hrs.length ? hrs.reduce((a, b) => a + b, 0) / hrs.length : 72;
  const target = wLeft / hoursToReset;                                   // % tuần / giờ cần đốt để dùng hết đúng hạn
  const hist = fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n').slice(-12).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean) : [];
  let burn = 2.0;                                                          // % tuần / (việc·giờ) — ước từ ~1–2 giờ gần nhất
  const old = hist.find((h) => now - h.t > 50 * 60e3 && now - h.t < 150 * 60e3);
  if (old) { const wUsedNow = ok.reduce((t, a) => t + (a.w ?? 0), 0); const dUsed = wUsedNow - old.wUsed; const dh = (now - old.t) / 3600e3; const avgRun = (old.run + run) / 2;
    if (dUsed > 0 && avgRun > 0.5) burn = Math.min(20, Math.max(0.3, dUsed / dh / avgRun)); }
  const L = readJ(LANES, {}); const max = L.cx_max || 12;
  const capWeek = target / burn, cap5h = Math.round(q.sessionLeft / (wLeft > 0.2 * 100 * ok.length ? 25 : 40));
  // Đang có việc gấp (demo): khi % tuần còn lại > mức dự trữ (20% tổng của mọi tài khoản) thì chạy NHANH theo trần 5h; xuống dưới dự trữ thì chuyển sang
  // nhịp đều để còn hạn mức tới lúc làm mới (liền mạch). Như vậy không bỏ phí hạn mức tuần mà cũng không cạn giữa tuần.
  const reserve = 0.2 * 100 * ok.length;
  const capRaw = wLeft > reserve ? cap5h : Math.min(capWeek * 1.15, cap5h);
  const cap = q.healthy === 0 ? 0 : Math.max(1, Math.min(max, Math.round(capRaw)));
  L.cx_cap = cap; L.cx_cap_at = new Date(now).toISOString(); fs.writeFileSync(LANES, JSON.stringify(L, null, 1));
  const rec = { t: now, mode: wLeft > reserve ? 'push' : 'even', run, wUsed: ok.reduce((t, a) => t + (a.w ?? 0), 0), wLeft, hoursToReset: +hoursToReset.toFixed(1), target: +target.toFixed(2), burn: +burn.toFixed(2), capWeek: +capWeek.toFixed(1), cap5h, cap, healthy: q.healthy, n: q.accounts.length };
  fs.appendFileSync(LOG, JSON.stringify(rec) + '\n'); console.log(JSON.stringify(rec));
}
if (process.argv.includes('--once')) await tick();
else for (;;) { try { await tick(); } catch (e) { console.error('pacer:', e.message); } await new Promise((r) => setTimeout(r, 10 * 60e3)); }
