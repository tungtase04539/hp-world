// tools/qa/pages_net.mjs — GHI MỌI REQUEST của game theo nguồn GLB (js/assets.js ASSET_SRC) — dùng để (1) đo TẬP TỆP CHẠY THẬT
// cho tools/pages_manifest.json, (2) chứng minh chế độ Cloudflare Pages KHÔNG gọi cdn.jsdelivr.net / raw.githubusercontent.com
// còn chế độ mirror GitHub thì vẫn gọi. Một Chrome mỗi lượt, dưới khoá GPU (tools/qa/gpulock.mjs; HPW_GPU=dgpu|igpu).
//   python -m http.server <port>   (ở thư mục bản dựng, vd. C:/Users/Admin/hp-world-work/pages/dist)
//   node tools/qa/pages_net.mjs --port 8471 --runs pages:full,pages:lite,cdn:full,pages:mobile,pages:full:server --out <x.json>
// Lượt = <assetsrc>:<quality|mobile>[:server]. assetsrc: pages | cdn | local (?assetsrc= chỉ có tác dụng trên localhost).
// :server thêm ?server=ws://127.0.0.1:<cổng đóng>/play → nạp js/net/*, js/ui/chat.js (không có máy chủ thật: lỗi kết nối
// WebSocket là CHỜ ĐỢI, không tính là lỗi JS). Service Worker bị chặn để mọi fetch (kể cả trong Worker) đi qua mạng và được ghi.
import { PW_URL } from './pw.mjs';
import fs from 'fs';
import path from 'path';
import { args } from './launch.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';

const A = args();
const PORT = +A.get('port', 8471);
const RUNS = A.get('runs', 'pages:full,cdn:full').split(',');
const SETTLE = +A.get('settle', '12000');
const OUT = A.get('out', 'C:/Users/Admin/hp-world-work/pages/qa/pages_net.json');
const DEAD_WS = A.get('deadws', 'ws://127.0.0.1:9/play');
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const { chromium } = await import(PW_URL);
const CDN = /(^|\.)(cdn\.jsdelivr\.net|raw\.githubusercontent\.com)$/;

const results = [];
for (const run of RUNS) {
  const [src, q, srv] = run.split(':');
  const mobile = q === 'mobile';
  const rel = await acquireGpu(`pages_net :${PORT} ${run}`);
  const br = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  const res = { run, src, quality: q, server: !!srv, same: {}, external: {}, cdnRequests: 0, failed: [], errors: [], wsErrors: 0 };
  try {
    const ctx = await br.newContext(mobile ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, serviceWorkers: 'block' }
      : { viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    const pg = await ctx.newPage();
    const onReq = (r) => {
      let u; try { u = new URL(r.url()); } catch (e) { return; }
      if (!/^https?:|^wss?:/.test(u.protocol)) return;
      if (u.hostname === '127.0.0.1' && +u.port === PORT) { const k = u.pathname.replace(/^\//, '') || 'index.html'; res.same[k] = (res.same[k] || 0) + 1; }
      else { res.external[u.host] = (res.external[u.host] || 0) + 1; if (CDN.test(u.hostname)) res.cdnRequests++; }
    };
    ctx.on('request', onReq);
    ctx.on('requestfailed', (r) => res.failed.push(r.url().slice(0, 160) + ' ' + (r.failure() || {}).errorText));
    ctx.on('response', (r) => { if (r.status() >= 400) res.failed.push(r.status() + ' ' + r.url().slice(0, 160)); });
    pg.on('pageerror', (e) => res.errors.push('pageerror: ' + e.message));
    pg.on('console', (m) => {
      if (m.type() !== 'error') return;
      const t = m.text();
      if (srv && /WebSocket|ERR_CONNECTION_REFUSED|Failed to load resource|net::ERR_/i.test(t)) { res.wsErrors++; return; }
      res.errors.push('console: ' + t.slice(0, 300));
    });
    const qs = new URLSearchParams();
    if (!mobile) qs.set('quality', q);
    qs.set('qa', '1');
    if (src !== 'local') qs.set('assetsrc', src);
    if (srv) qs.set('server', DEAD_WS);
    const t0 = Date.now();
    await pg.goto(`http://127.0.0.1:${PORT}/index.html?${qs}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    let ready = false;
    for (let i = 0; i < 600 && !ready; i++) { ready = await pg.evaluate(() => !!(window.__hp && window.__hp.teleport)).catch(() => false); if (!ready) await pg.waitForTimeout(500); }
    res.hpReadyMs = ready ? Date.now() - t0 : 0;
    if (!ready) res.errors.push('TIMEOUT: không có window.__hp');
    if (ready) {
      await pg.evaluate(() => { const b = document.getElementById('startBtn'); if (b) b.click(); }).catch(() => {});
      await pg.waitForTimeout(SETTLE);
      Object.assign(res, await pg.evaluate(async () => {
        const a = await import('./js/assets.js');
        const log = (a.assetFetchLog && a.assetFetchLog()) || [];
        return { assetSrc: a.ASSET_SRC, tier: window.__hp.tier, gpu: window.__hp.gpu,
          glbFetched: log.map((x) => ({ url: x.url, bytes: x.bytes, error: x.error })) };
      }).catch((e) => ({ evalError: String(e) })));
    }
  } finally { await br.close().catch(() => {}); rel(); }
  res.sameFiles = Object.keys(res.same).sort();
  delete res.same;
  console.log(`${run}: ASSET_SRC=${res.assetSrc} tier=${res.tier} · ${res.sameFiles.length} tệp cùng origin · CDN ${res.cdnRequests} · ngoài ${JSON.stringify(res.external)} · lỗi JS ${res.errors.length} · hỏng ${res.failed.length}${srv ? ` · ws lỗi (chờ đợi) ${res.wsErrors}` : ''}`);
  results.push(res);
}
fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
const union = [...new Set(results.flatMap((r) => r.sameFiles))].sort();
console.log(`\nHợp các tệp cùng origin (${union.length}):\n  ` + union.join('\n  '));
console.log(`\n→ ${OUT}`);
