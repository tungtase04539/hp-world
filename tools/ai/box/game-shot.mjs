// /opt/box/game-shot.mjs — chạy GAME trong Chromium headless (render CPU SwiftShader) TRONG hộp hp-box:2: tải trang, chờ game sẵn
// sàng, gom lỗi JS / request hỏng, chụp N ảnh nhỏ + JSON tóm tắt vào /work/evidence/shots/<name>/ (bằng chứng được mang ra khỏi hộp).
// KHÔNG đo hiệu năng: SwiftShader chạy WebGL trên CPU, thời gian khung (s/khung) chỉ để biết phải chờ bao lâu — FPS thật đo trên máy chủ.
//
//   node /opt/box/game-shot.mjs [--root /work/repo] [--path "/index.html?quality=lite"] [--name day] [--time 10|21|21:30|0.85]
//        [--shots 2] [--every-s 5] [--w 640 --h 360] [--settle-s 20] [--teleport x,z[,yaw,pitch,dist]] [--hud on|off]
//        [--start on|off] [--title-shot on|off] [--font-check] [--qa on|off] [--frames 4] [--out /work/evidence/shots]
//        [--port 0] [--ready-timeout-s 900] [--timeout-s 1800] [--gender male|female] [--chrome-arg <cờ>]…
//
// Tham số URL của game (đặt trong --path): quality=lite|full|auto (lite = assets_lite/, tier ≤ 1), time=14.5|14:30|0.6 (+ timefreeze=1 giữ
// nguyên giờ), qa=1 (tự thêm: mở __hp.teleport/net trên localhost), aq=0 (tắt autoQuality), assetsrc=pages|cdn (giả lập nguồn GLB khác),
// labels=0, wet=1; vị trí xuất phát: hash #khu=<id> (js/shared/spawns.js), không hash + hồ sơ Chrome mới = điểm giữa (quảng trường Nhà hát lớn).
// Vị trí tuỳ ý: --teleport x,z[,yaw,pitch,dist] gọi __hp.teleport sau khi vào game (toạ độ mét thế giới, như tools/qa/shoot.mjs).
// Vào game: chờ thế giới dựng xong (#startBtn hết loading), chọn nhân vật (--gender, UI v3 bắt buộc), bấm "Chơi một mình" (#mpSolo, nếu có —
// hộp không có máy chủ game) hoặc #startBtn; đã vào = #titleScreen có class hidden (main.js startGame).
// Mã thoát: 0 = đạt (đã vào game, 0 pageerror, 0 request JS/GLB cùng origin hỏng, 0 GLB mà lần tải cuối trong __hp.assetFetchLog() lỗi, mọi ảnh không trống), 1 = trượt, 2 = tham số sai, 3 = quá giờ.
import http from 'http';
import fs from 'fs';
import path from 'path';

const A = process.argv.slice(2);
const arg = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 && i + 1 < A.length ? A[i + 1] : d; };
const args = (k) => A.flatMap((a, i) => (a === '--' + k && i + 1 < A.length ? [A[i + 1]] : []));
const on = (k, d) => { const v = arg(k, d); return v === 'on' || v === '1' || v === 'true'; };
const bad = (m) => { console.error(`game-shot: ${m}`); process.exit(2); };

const ROOT = path.resolve(arg('root', fs.existsSync('/work/repo/index.html') ? '/work/repo' : process.cwd()));
const NAME = arg('name', 'shot');
if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,47}$/.test(NAME)) bad('--name chỉ gồm [A-Za-z0-9._-]');
let PATHQ = arg('path', '/index.html?quality=lite');
if (!PATHQ.startsWith('/')) bad('--path phải bắt đầu bằng /');
const OUT = path.join(arg('out', '/work/evidence/shots'), NAME);
const W = +arg('w', '640'), H = +arg('h', '360');
if (!(W >= 160 && W <= 1920 && H >= 120 && H <= 1080)) bad('--w 160..1920, --h 120..1080');
const SHOTS = +arg('shots', '2'), EVERY = +arg('every-s', '5') * 1000, SETTLE = +arg('settle-s', '20') * 1000, FRAMES = +arg('frames', '4');
if (!(SHOTS >= 0 && SHOTS <= 20)) bad('--shots 0..20');
const READY_MS = +arg('ready-timeout-s', '900') * 1000, TOTAL_MS = +arg('timeout-s', '1800') * 1000;
if (!(READY_MS > 0 && TOTAL_MS > 0 && TOTAL_MS <= 4 * 3600e3)) bad('--ready-timeout-s/--timeout-s lạ (tổng ≤ 4 giờ)');
const TIME = arg('time', null);
let TIME_FRAC = null;
if (TIME != null) {
  if (/^\d{1,2}:\d{2}$/.test(TIME)) { const [h, m] = TIME.split(':').map(Number); TIME_FRAC = (h + m / 60) / 24; }
  else if (Number.isFinite(+TIME)) TIME_FRAC = +TIME < 1 ? +TIME : +TIME / 24;
  else bad('--time: giờ (21, 21:30) hoặc phần của ngày (<1)');
  TIME_FRAC = ((TIME_FRAC % 1) + 1) % 1;
}
// time=H:MM luôn rõ nghĩa: game hiểu số < 1 là PHẦN của ngày (0:30 ⇒ '0.500' = 12:00 — vá #9).
function timeParam(frac) { let mins = Math.round((((frac % 1) + 1) % 1) * 1440) % 1440; return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`; }
const TP = arg('teleport', null) ? arg('teleport').split(',').map(Number) : null;
if (TP && (TP.length < 2 || TP.some((x) => !Number.isFinite(x)))) bad('--teleport x,z[,yaw,pitch,dist]');
const GENDER = arg('gender', 'male');
if (!/^(male|female)$/.test(GENDER)) bad('--gender male|female');
const CHROME = process.env.CHROME_PATH || '/usr/bin/chromium';
const PW = process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs';

// ---------- máy chủ tĩnh 127.0.0.1 ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.wasm': 'application/wasm', '.png': 'image/png',
  '.ktx2': 'image/ktx2', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.gif': 'image/gif', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.gz': 'application/gzip', '.bin': 'application/octet-stream', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.csv': 'text/csv; charset=utf-8' };
const served = { ok: 0, notFound: [], bytes: 0 };
function serve(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  const rel = path.posix.normalize(p).replace(/^\/+/, '');
  if (rel.split('/').includes('..') || p.includes('\0')) { res.writeHead(403).end(); return; }
  let f = path.join(ROOT, rel);
  if (f !== ROOT && !f.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(f, (e, st) => {
    if (!e && st.isDirectory()) { f = path.join(f, 'index.html'); try { st = fs.statSync(f); } catch (e2) { e = e2; } }
    if (e || !st.isFile()) { if (served.notFound.length < 200) served.notFound.push(p); res.writeHead(404, { 'Content-Type': 'text/plain' }).end('404'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
    served.ok++; served.bytes += st.size;
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(f).on('error', () => res.destroy()).pipe(res);
  });
}

// ---------- chạy ----------
fs.mkdirSync(OUT, { recursive: true });
const T0 = Date.now();
const S = { name: NAME, root: ROOT, url: null, viewport: { w: W, h: H }, time: TIME, teleport: TP, chromium: null, startedAt: new Date().toISOString(),
  hpReadyMs: 0, worldReadyMs: 0, entry: null, startReadyMs: 0, secPerFrame: null, frameMs: [], tier: null, gpu: null, webgl2: null, shots: [], title: null, fontCheck: null,
  pageerrors: [], consoleErrors: [], consoleWarnings: 0, failedRequests: [], httpErrors: [], sameOriginFailed: { js: [], glb: [], other: [] },
  assetFetch: null, served, phase: 'start', fatal: null, pass: false, wallS: 0,
  note: 'SwiftShader = WebGL trên CPU: thời gian/khung KHÔNG phải số đo hiệu năng; FPS thật chỉ đo trên máy chủ (GPU thật).' };
const save = () => { S.wallS = +((Date.now() - T0) / 1000).toFixed(1); fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(S, null, 1)); };
let browser = null, server = null;
const finish = async (code) => {
  save();
  await Promise.race([browser ? browser.close().catch(() => {}) : null, new Promise((r) => setTimeout(r, 15000))]);
  if (server) server.close();
  console.log(JSON.stringify({ name: NAME, pass: S.pass, fatal: S.fatal, hpReadyMs: S.hpReadyMs, worldReadyMs: S.worldReadyMs, entry: S.entry, startReadyMs: S.startReadyMs, secPerFrame: S.secPerFrame,
    pageerrors: S.pageerrors.length, consoleErrors: S.consoleErrors.length, assetFetch: S.assetFetch && { urls: S.assetFetch.urls, failed: S.assetFetch.failedCount, error: S.assetFetch.error }, sameOriginFailed: Object.fromEntries(Object.entries(S.sameOriginFailed).map(([k, v]) => [k, v.length])),
    shots: S.shots.map((s) => [s.file, s.stats && s.stats.std]), out: OUT, wallS: S.wallS }));
  process.exit(code);
};
const watchdog = setTimeout(() => { S.fatal = `timeout ${TOTAL_MS / 1000} s ở bước ${S.phase}`; finish(3); }, TOTAL_MS);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (p, ms, what) => Promise.race([p, sleep(ms).then(() => { throw new Error(`timeout ${what} ${ms / 1000} s`); })]);

async function pixelStats(page, file) {
  const b64 = fs.readFileSync(file).toString('base64');
  return page.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0, s = 0, s2 = 0; const cols = new Set();
    for (let i = 0; i < d.length; i += 4 * 3) { const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; s += y; s2 += y * y; n++; if (cols.size < 20000) cols.add(((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)); }
    const m = s / n; return { w: c.width, h: c.height, mean: +m.toFixed(1), std: +Math.sqrt(Math.max(0, s2 / n - m * m)).toFixed(1), colors: cols.size };
  }, b64);
}
const isBlank = (st) => !st || st.std < 4 || st.colors < 16;

try {
  server = http.createServer(serve);
  await new Promise((r, j) => { server.once('error', j); server.listen(+arg('port', '0'), '127.0.0.1', r); });
  const port = server.address().port;
  const qs = new URLSearchParams(PATHQ.includes('?') ? PATHQ.slice(PATHQ.indexOf('?') + 1).split('#')[0] : '');
  const extra = [];
  if (on('qa', 'on') && !qs.has('qa')) extra.push('qa=1');
  if (TIME_FRAC != null && !qs.has('time')) extra.push(`time=${timeParam(TIME_FRAC)}`, 'timefreeze=1');
  if (extra.length) { const [pq, hash] = PATHQ.split('#'); PATHQ = pq + (pq.includes('?') ? (pq.endsWith('?') ? '' : '&') : '?') + extra.join('&') + (hash != null ? '#' + hash : ''); }
  S.url = `http://127.0.0.1:${port}${PATHQ}`;
  const origin = `http://127.0.0.1:${port}`;

  S.phase = 'launch';
  const { chromium } = await import(PW);
  // --no-sandbox: chính container là sandbox (cap-drop ALL + no-new-privileges ⇒ sandbox namespace của Chrome không dựng được).
  browser = await chromium.launch({ executablePath: CHROME, headless: true, chromiumSandbox: false, timeout: 180000,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-networking',
      '--disable-component-update', '--no-first-run', '--disable-sync', '--disable-features=Translate,MediaRouter,OptimizationHints', '--mute-audio',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', ...args('chrome-arg')] });
  S.chromium = browser.version();
  // serviceWorkers 'block': game đăng ký sw.js (127.0.0.1 là origin an toàn) và nó cache MỌI GLB; context Playwright không lưu đĩa nên
  // Cache Storage nằm trong RAM của trình duyệt ⇒ mỗi GLB 3 bản (tmpfs + SW + bộ đệm render) trong hộp có trần RAM (vá #7).
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, serviceWorkers: 'block' });
  const pg = await ctx.newPage();
  const sameOrigin = (u) => u.startsWith(origin + '/');
  const kind = (u) => { const p = u.split(/[?#]/)[0].toLowerCase(); return /\.(m?js)$/.test(p) ? 'js' : p.endsWith('.glb') ? 'glb' : 'other'; };
  const noteFail = (u, why) => { if (sameOrigin(u)) { const k = S.sameOriginFailed[kind(u)]; if (k.length < 100) k.push(`${u.slice(origin.length)} ${why}`); } };
  pg.on('pageerror', (e) => { if (S.pageerrors.length < 100) S.pageerrors.push(String(e.message || e).slice(0, 400)); });
  pg.on('console', (m) => { if (m.type() === 'error') { if (S.consoleErrors.length < 100) S.consoleErrors.push(m.text().slice(0, 300)); } else if (m.type() === 'warning') S.consoleWarnings++; });
  pg.on('requestfailed', (r) => { const why = (r.failure() && r.failure().errorText) || 'failed'; if (S.failedRequests.length < 100) S.failedRequests.push(`${r.resourceType()} ${r.url().slice(0, 200)} ${why}`); if (!/ERR_ABORTED/.test(why)) noteFail(r.url(), why); });
  pg.on('response', (r) => { if (r.status() >= 400) { if (S.httpErrors.length < 100) S.httpErrors.push(`${r.status()} ${r.url().slice(0, 200)}`); noteFail(r.url(), String(r.status())); } });

  S.phase = 'goto';
  await pg.goto(S.url, { waitUntil: 'domcontentloaded', timeout: Math.min(READY_MS, 300000) });
  S.phase = 'wait __hp';
  let tErr = 0;
  while (Date.now() - T0 < READY_MS) {
    if (await pg.evaluate(() => !!(window.__hp && window.__hp.teleport)).catch(() => false)) { S.hpReadyMs = Date.now() - T0; break; }
    if (!tErr && S.pageerrors.length) tErr = Date.now();
    if (tErr && Date.now() - tErr > 90000) { S.fatal = 'pageerror khi dựng thế giới, không có window.__hp sau 90 s'; break; }
    await sleep(1000);
  }
  if (!S.hpReadyMs && !S.fatal) S.fatal = `window.__hp không xuất hiện sau ${READY_MS / 1000} s`;
  save();
  if (!S.fatal) {
    // Thế giới dựng xong = nút Bắt đầu hết 'loading' (js/boot.js) — màn tiêu đề lúc này hiện "100%".
    S.phase = 'wait world';
    while (Date.now() - T0 < READY_MS) {
      if (await pg.evaluate(() => { const b = document.getElementById('startBtn'); return !b || !b.classList.contains('loading'); }).catch(() => false)) { S.worldReadyMs = Date.now() - T0; break; }
      await sleep(1000);
    }
    if (!S.worldReadyMs) S.fatal = `nút Bắt đầu vẫn 'loading' sau ${READY_MS / 1000} s`;
  }
  if (!S.fatal) {
    if (on('title-shot', 'on')) {
      S.phase = 'title shot';
      const f = path.join(OUT, 'title.png'); const t = Date.now();
      await pg.screenshot({ path: f, timeout: 300000 }).then(() => { S.title = { file: f, ms: Date.now() - t }; }, (e) => { S.title = { error: String(e.message).slice(0, 200) }; });
    }
    if (on('start', 'on')) {
      // Vào game: trong hộp KHÔNG có máy chủ game ⇒ ưu tiên nút "Chơi một mình" (#mpSolo, js/net/net.js); bấm #startBtn khi
      // chưa có tài khoản sẽ mở luồng tạo tài khoản online. Đã vào = #titleScreen có class 'hidden' (main.js).
      S.phase = 'start';
      // (không dùng offsetParent: nút trong khung position:fixed có offsetParent null dù đang hiện)
      const btnState = () => pg.evaluate(() => Object.fromEntries(['mpSolo', 'startBtn'].map((id) => { const el = document.getElementById(id);
        return [id, el ? { hidden: el.classList.contains('hidden') || getComputedStyle(el).display === 'none', disabled: !!el.disabled, text: (el.textContent || '').trim().slice(0, 40) } : null]; }))).catch(() => null);
      S.entryState = await btnState();
      S.entry = await pg.evaluate((gender) => {
        const ok = (el) => el && !el.disabled && !el.classList.contains('hidden') && getComputedStyle(el).display !== 'none';
        // UI v3: phải chọn nhân vật (Nam/Nữ, js/ui/appearance.js ensureChosen) trước khi vào
        const g = document.querySelector(`#appearanceChoice button[data-gender="${gender}"]`); if (g) g.click();
        const s = document.getElementById('mpSolo'); if (ok(s)) { s.click(); return 'mpSolo'; }
        const b = document.getElementById('startBtn'); if (ok(b)) { b.click(); return 'startBtn'; }
        return 'none';
      }, GENDER).catch((e) => `error ${String(e.message).slice(0, 100)}`);
      save();
      const entered = () => pg.evaluate(() => { const t = document.getElementById('titleScreen'); return !t || t.classList.contains('hidden'); }).catch(() => false);
      const deadline = Date.now() + Math.min(600000, Math.max(120000, READY_MS - (Date.now() - T0)));
      let retried = false; const t1 = Date.now();
      while (Date.now() < deadline) {
        if (await entered()) { S.startReadyMs = Date.now() - T0; break; }
        if (!retried && Date.now() - t1 > 90000) { retried = true; S.entryRetry = await pg.evaluate(() => { const b = document.getElementById('startBtn'); if (b) b.click(); return !!b; }).catch(() => false); }
        await sleep(1000);
      }
      if (!S.startReadyMs) {
        // chẩn đoán: ảnh màn kẹt + các nút/hộp thoại đang hiện
        S.stuck = { buttons: await btnState(), dialogs: await pg.evaluate(() => [...document.querySelectorAll('[role=dialog],dialog[open],#mpErr')].map((d) => (d.textContent || '').trim().slice(0, 160)).filter(Boolean).slice(0, 5)).catch(() => null) };
        await pg.screenshot({ path: path.join(OUT, 'stuck.png'), timeout: 300000 }).catch(() => {});
        S.fatal = `chưa vào được game (màn tiêu đề vẫn hiện) sau khi bấm ${S.entry}`;
      }
    }
  }
  if (!S.fatal) {
    S.phase = 'setup';
    await pg.evaluate(({ tf, tp, hud }) => {
      const hp = window.__hp;
      if (hp.pinQuality) hp.pinQuality(true);
      if (tf != null && hp.setTime) hp.setTime(tf);
      if (tp) hp.teleport(tp[0], tp[1], tp[2] ?? 0, tp[3] ?? 0.1, tp[4] ?? 8);
      if (!hud) for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'gpuWarn']) { const el = document.getElementById(id); if (el) el.style.display = 'none'; }
    }, { tf: TIME_FRAC, tp: TP, hud: on('hud', 'on') }).catch((e) => S.pageerrors.push('setup: ' + String(e.message).slice(0, 200)));
    Object.assign(S, await pg.evaluate(() => { const hp = window.__hp; return { tier: hp.tier ?? null, gpu: hp.gpu ?? null, webgl2: hp.renderer && hp.renderer.capabilities ? hp.renderer.capabilities.isWebGL2 : null }; }).catch(() => ({})));
    S.phase = 'settle'; save();
    await sleep(SETTLE);
    if (FRAMES > 0) {
      S.phase = 'frames';
      // khoảng đầu tiên chỉ là phần khung dở ⇒ đo n+1 rAF, bỏ khoảng đầu
      S.frameMs = await withTimeout(pg.evaluate(async (n) => { const ts = []; await new Promise((r) => requestAnimationFrame(r)); let last = performance.now(); for (let i = 0; i < n; i++) { await new Promise((r) => requestAnimationFrame(r)); const t = performance.now(); ts.push(+(t - last).toFixed(0)); last = t; } return ts; }, FRAMES), 600000, 'đo khung').catch((e) => { S.consoleErrors.push(String(e.message)); return []; });
      // trung bình (không trung vị): game xen khung nặng/nhẹ (đo 31/10: 3,3 s / 3,2 s / 0,15 s) — trung bình mới phản ánh nhịp thật
      if (S.frameMs.length) S.secPerFrame = +(S.frameMs.reduce((a, b) => a + b, 0) / S.frameMs.length / 1000).toFixed(2);
    }
    for (let i = 0; i < SHOTS; i++) {
      S.phase = `shot ${i + 1}/${SHOTS}`;
      if (i) await sleep(EVERY);
      const f = path.join(OUT, `${String(i + 1).padStart(2, '0')}.png`); const t = Date.now();
      try { await pg.screenshot({ path: f, timeout: 300000 }); S.shots.push({ file: f, ms: Date.now() - t, atS: +((Date.now() - T0) / 1000).toFixed(1) }); }
      catch (e) { S.shots.push({ file: f, error: String(e.message).slice(0, 200) }); }
      save();
    }
  }
  S.phase = 'stats';
  const sp = await ctx.newPage();
  for (const s of [S.title, ...S.shots]) if (s && s.file && fs.existsSync(s.file)) s.stats = await withTimeout(pixelStats(sp, s.file), 120000, 'thống kê ảnh').catch((e) => ({ error: String(e.message).slice(0, 120) }));
  if (A.includes('--font-check')) {
    S.phase = 'font check';
    const fc = await ctx.newPage();
    await fc.setViewportSize({ width: W, height: Math.max(H, 240) });
    const txt = 'Hải Phòng — Nhà hát lớn · Đường Điện Biên Phủ · Không dùng · Cầu Hoàng Văn Thụ · ỗ ữ ặ ẩ ợ ự ỹ';
    const fontFile = fs.existsSync(path.join(ROOT, 'assets/fonts/be-vietnam-pro-vietnamese-500-normal.woff2')) ? `${origin}/assets/fonts/be-vietnam-pro-vietnamese-500-normal.woff2` : null;
    await fc.setContent(`<style>body{margin:8px;background:#fff;color:#000;font-size:20px}${fontFile ? `@font-face{font-family:BVP;src:url(${fontFile}) format('woff2')}` : ''}</style>
      <div style="font-family:sans-serif">sans: ${txt}</div><div style="font-family:serif">serif: ${txt}</div><div style="font-family:monospace">mono: ${txt}</div>
      ${fontFile ? `<div style="font-family:BVP">Be Vietnam Pro: ${txt}</div>` : ''}`);
    await fc.evaluate(() => document.fonts.ready).catch(() => {});
    const f = path.join(OUT, 'fontcheck.png'); await fc.screenshot({ path: f, timeout: 120000 }).catch(() => {});
    S.fontCheck = { file: f, text: txt, webfont: !!fontFile };
  }
  S.served = served;
  // GLB do game tự bỏ cuộc (fetchWithIdleTimeout huỷ sau 60 s im lặng ⇒ cũng là ERR_ABORTED, bị bỏ qua ở trên): đọc nhật ký tải của game,
  // URL nào mà lần ghi CUỐI có error ⇒ trượt (huỷ rồi tải lại xong thì vẫn đạt). Base không có __hp.assetFetchLog ⇒ bỏ qua (null).
  S.assetFetch = await pg.evaluate(() => { const hp = window.__hp; if (!hp || typeof hp.assetFetchLog !== 'function') return null;
    const last = new Map(); for (const e of hp.assetFetchLog() || []) if (e && e.url) last.set(String(e.url), e);
    const failed = [...last.entries()].filter(([, e]) => e.error).map(([u, e]) => `${u.slice(0, 160)} ${String(e.error).slice(0, 80)}`);
    return { entries: (hp.assetFetchLog() || []).length, urls: last.size, failed: failed.slice(0, 100), failedCount: failed.length }; }).catch((e) => ({ error: String(e.message).slice(0, 200) }));
  const okShots = S.shots.length === SHOTS && S.shots.every((s) => s.stats && !s.stats.error && !isBlank(s.stats));
  S.pass = !S.fatal && !!S.hpReadyMs && S.pageerrors.length === 0 && S.sameOriginFailed.js.length === 0 && S.sameOriginFailed.glb.length === 0 && okShots &&
    !(S.assetFetch && (S.assetFetch.error || S.assetFetch.failedCount > 0));
  S.phase = 'done';
  clearTimeout(watchdog);
  await finish(S.pass ? 0 : 1);
} catch (e) {
  S.fatal = `${S.phase}: ${String(e && (e.stack || e.message) || e).slice(0, 600)}`;
  clearTimeout(watchdog);
  await finish(1);
}
