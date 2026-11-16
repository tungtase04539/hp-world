// tools/qa/launch.mjs — khởi động game trong Chrome headless HỆ THỐNG (GPU thật qua ANGLE d3d11) cho các tool kiểm thử
// (diag/tour/perf/mobile). Cùng quy ước với tools/qa/shoot.mjs: server tĩnh `python -m http.server <port>` ở gốc
// repo/worktree, playwright-core nạp qua tools/qa/pw.mjs (PW_PATH → tools/qa/node_modules; cài: cd tools/qa && npm ci).
// Dùng: const g = await openGame({ port, quality, viewport, mobile, pin, chromeArgs }); … await g.close();   (pin: khoá autoQuality, mặc định bật)
// HPW_QA_EXTRA (env, vd. '&assetsrc=pages'): nối thêm vào URL của MỌI công cụ dùng openGame — kiểm bản dựng Cloudflare Pages
// (tools/build_pages.mjs) ở chế độ nguồn GLB Pages trên localhost mà không sửa từng công cụ (KNOWLEDGE §9).
// URL có &qa=1 (trừ khi qa: false — tools/qa/mp_qagate.mjs) (js/qagate.js: __hp.net + __hp.teleport khi online chỉ cho localhost / ?qa=1).
// openGame tự giữ KHOÁ GPU toàn máy tới g.close() — LUÔN gọi g.close() (kể cả khi lỗi) để nhả khoá sớm.
//   g.pg (Page) · g.errors (lỗi JS) · g.hpReadyMs (window.__hp có) · g.startReadyMs (nút Bắt đầu mở, js/boot.js)
import { PW_URL } from './pw.mjs';
import os from 'os';
import path from 'path';
const PW = PW_URL;
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';

export function args(argv = process.argv.slice(2)) {
  const get = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
  return { get, has: (k) => argv.includes('--' + k) };
}
export const defaultOut = (name) => path.join(os.tmpdir(), 'hp-qa', name);

export async function openGame({ port = 8177, host = '127.0.0.1', quality = 'full', viewport = { width: 1280, height: 720 },
  mobile = false, start = true, extra = '', pin = true, chromeArgs = [], qa = true, publicEntry = false,
  seed = null, initialStorage = null, captureNetwork = false, software = false, beforeLaunch = null, beforeNavigate = null,
  blockServiceWorkers = false, deviceScaleFactor = mobile ? 2 : 1 } = {}) {
  const { chromium } = await import(PW);
  // KHOÁ GPU TOÀN MÁY (tools/qa/gpulock.mjs — SPEC Đợt 3 §2.0: nhiều Chrome GPU song song từng làm máy BSOD 0x133).
  // Giữ tới g.close() (hoặc tới khi tiến trình thoát). Chạy dưới `gpulock.mjs run --` thì tái nhập, không chờ.
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs');   // HPW_GPU=dgpu → RTX 4060 (khoá riêng)
  // Same explicit CPU fallback as shoot.mjs --swiftshader: no hardware driver/lock.
  const releaseGpu = software ? () => {} : await acquireGpu(`launch :${port} ${quality || ''}${mobile ? ' mobile' : ''}`);
  // Optional caller resource checks run after the GPU reservation, before any
  // Chrome/world allocations. A rejected check never leaves the GPU reserved.
  if (beforeLaunch) {
    try { await beforeLaunch(); } catch (error) { releaseGpu(); throw error; }
  }
  const br = await chromium.launch({
    executablePath: CHROME, headless: true,
    args: [...(software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false', ...gpuChromeArgs()]),
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
      ...chromeArgs],   // vd. ['--disable-gpu-vsync', '--disable-frame-rate-limit'] → fps không kẹp 60 (đo A/B MP-2)
  });
  const ctx = await br.newContext(mobile
    ? { viewport, hasTouch: true, isMobile: true, deviceScaleFactor, ...(blockServiceWorkers?{serviceWorkers:'block'}:{}) }
    : { viewport, deviceScaleFactor, ...(blockServiceWorkers?{serviceWorkers:'block'}:{}) });
  // Optional repeatable QA randomness, before any world/client modules execute.
  if (Number.isInteger(seed)) await ctx.addInitScript(value => {
    let state = value >>> 0;
    Math.random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296; };
  }, seed);
  // QA restore of an actual saved journey; data only, before game modules run.
  if (initialStorage !== null) {
    if (typeof initialStorage !== 'object' || Array.isArray(initialStorage) ||
        Object.entries(initialStorage).some(([key, value]) => typeof key !== 'string' || typeof value !== 'string')) {
      await br.close(); releaseGpu(); throw new TypeError('initialStorage must contain string values');
    }
    await ctx.addInitScript(entries => {
      for (const [key, value] of entries) if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }, Object.entries(initialStorage));
  }
  const pg = await ctx.newPage();
  const networkRequests = [], networkFailures = [], webSockets = [], failedResponses = [];
  pg.on('response', response => {
    if (response.status() < 400) return;
    const url = new URL(response.url());
    // Record no query strings, headers or bodies: evidence must not retain tokens.
    const entry={status: response.status(), path: url.pathname};failedResponses.push(entry);
    if(url.pathname.startsWith('/v1/'))response.json().then(body=>{
      const code=body?.code??body?.error;
      if(typeof code==='string'&&/^[a-z0-9_]{1,80}$/.test(code))entry.code=code;
    }).catch(()=>{});
  });

  if (captureNetwork) {
    pg.on('request', request => networkRequests.push(request.url()));
    pg.on('requestfailed', request => networkFailures.push({url:request.url(),error:request.failure()?.errorText??''}));
    pg.on('websocket', socket => webSockets.push(socket.url()));
  }
  const errors = [];
  pg.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  if(beforeNavigate)await beforeNavigate(pg);
  const t0 = Date.now();
  const q = quality ? `?quality=${quality}` : '?';
  await pg.goto(`http://${host}:${port}/index.html${q}${qa ? '&qa=1' : ''}${extra}${process.env.HPW_QA_EXTRA || ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  if (publicEntry === 'entry2-callback' && !qa) return { br, ctx, pg, errors, networkRequests, networkFailures, webSockets, failedResponses, t0, hpReadyMs: 0, startReadyMs: 0, close: async () => { try { await br.close(); } finally { releaseGpu(); } } };
  if (publicEntry && !qa) {
    await pg.waitForFunction(() => typeof document.getElementById('brandPlay')?.onclick === 'function', { timeout: 30000 });
    await pg.locator('#brandPlay').click();
    if (publicEntry === 'entry2') return { br, ctx, pg, errors, networkRequests, networkFailures, webSockets, failedResponses, t0, hpReadyMs: 0, startReadyMs: 0, close: async () => { try { await br.close(); } finally { releaseGpu(); } } };
    await pg.locator('#brandYear').fill('1990');
    await pg.locator('#brandAgeForm button[type="submit"]').click();
  }
  let hpReadyMs = 0, startReadyMs = 0, tErr = 0, aborted = false;
  for (let i = 0; i < 600; i++) {
    if (await pg.evaluate(() => !!(window.__hp && window.__hp.teleport)).catch(() => false)) { hpReadyMs = Date.now() - t0; break; }
    // pageerror khi dựng thế giới: có thể KHÔNG chết (lỗi phụ) → chờ thêm 20 s; vẫn chưa có __hp thì bỏ (khỏi giữ khoá GPU 300 s)
    if (!tErr && errors.some((e) => e.startsWith('pageerror'))) tErr = Date.now();
    if (tErr && Date.now() - tErr > 20000) { aborted = true; break; }
    await pg.waitForTimeout(500);
  }
  if (!hpReadyMs) errors.push(aborted ? `ABORT: pageerror khi dựng thế giới, không có window.__hp sau ${((Date.now() - t0) / 1000).toFixed(0)} s` : 'TIMEOUT: window.__hp không xuất hiện sau 300 s');
  if (start && hpReadyMs) {
    await pg.evaluate(() => {
      for (const dialog of document.querySelectorAll('dialog.demo-dialog[open]')) dialog.close();
      // Fresh QA contexts choose an appearance through the same entry control as a player.
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
      const b = document.getElementById('startBtn'); if (b) b.click();
    }).catch(() => {});
    for (let i = 0; i < 400; i++) {
      const ok = await pg.evaluate(() => { const b = document.getElementById('startBtn'); return !b || !b.classList.contains('loading'); }).catch(() => false);
      if (ok) { startReadyMs = Date.now() - t0; break; }
      await pg.waitForTimeout(250);
    }
  }
  // khoá autoQuality (như shoot.mjs): máy bận làm fps headless tụt → nấc 3 sương gần → ảnh/số đo không so được
  if (pin && hpReadyMs) await pg.evaluate(() => window.__hp.pinQuality && window.__hp.pinQuality(true)).catch(() => {});
  const info = hpReadyMs ? await pg.evaluate(() => ({ tier: window.__hp.tier, gpu: window.__hp.gpu })).catch(() => ({})) : {};
  return {
    br, ctx, pg, errors, networkRequests, networkFailures, webSockets, failedResponses, t0, hpReadyMs, startReadyMs, ...info,

    // ẩn HUD/hội thoại/toast để ảnh sạch (giống shoot.mjs)
    async cleanUI() {
      await pg.evaluate(() => {
        for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
        const toolbar = document.getElementById('demoToolbar'); if (toolbar) toolbar.hidden = true;
        for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls']) {
          const el = document.getElementById(id); if (el) el.style.display = 'none';
        }
      }).catch(() => {});
    },
    close: async () => { try { await br.close(); } finally { releaseGpu(); } },
  };
}

// Đọc mapdata.js trong node (LM/LM_FACE/EXTRAS…) — toạ độ địa danh THẬT thay cho bảng số 1:10 cũ đã lỗi thời.
export async function mapdata() {
  const url = new URL('../../js/mapdata.js', import.meta.url);
  return import(url.href);
}
