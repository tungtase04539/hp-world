#!/usr/bin/env node
// tools/promo/capture.mjs — QUAY TRAILER OFFLINE, TẤT ĐỊNH THEO BƯỚC THỜI GIAN (PROMO1). Chạy trên Mac Studio (Chrome thật +
// Metal), KHÔNG chạy trên laptop Windows (GPU dành cho việc khác — công cụ từ chối trừ khi --allow-windows).
//
//   node tools/qa/gpulock.mjs run -- node tools/promo/capture.mjs --build <dist> --out <thư mục> [tuỳ chọn]
//     --build <dir>        bản dựng: dist của `node tools/deploy_pages.mjs --dry-run --out <dir>` hoặc cây nguồn (mặc định: gốc repo)
//     --shots <file.json>  danh sách cảnh (mặc định tools/promo/shots.json)        --only s01_…,s05_…   chỉ các cảnh này
//     --size 1920x1080|3840x2160|1080x1920 (mặc định 1920x1080)                   --fps 60 (24–60)
//     --quality 1|2|3      ép TIER cho mọi cảnh (mặc định: tier ghi trong từng cảnh, thường 3)
//     --codec h264|prores  (mặc định h264 CRF 14 yuv420p; prores = 422 HQ .mov)   --crf 14
//     --supersample 1|1.5|2  vẽ canvas lớn hơn rồi thu nhỏ lanczos (khử răng cưa; chỉ cảnh capture "canvas")
//     --draft              nửa độ phân giải, 30 fps, mỗi cảnh 3 s (đầu/giữa/cuối, tốc độ thật) — để duyệt nhanh
//     --out <dir>          mỗi cảnh: <id>.mp4|.mov + <id>.json (sidecar). Chạy lại = bỏ qua cảnh đã xong cùng cấu hình (--force quay lại)
//     --seed 20261120      hạt giống Math.random + rung tay              --server <url>  máy chủ game cục bộ cho cảnh deps "server"
//     --max-frames 720     trần cứng số khung/cảnh                       --settle-timeout 180 (s thật chờ asset/LOD mỗi cảnh)
//     --ignore-clearance   vẫn quay khi đường máy chạm nhà/cây/đất (mặc định: bỏ cảnh, ghi <id>.clearance.json)
//     --strict-setup       coi bước chuẩn bị hỏng (móc QA thiếu) là lỗi cảnh (mặc định: quay phương án dự phòng, ghi "degraded")
//     --headed             mở cửa sổ Chrome (mặc định headless)          --native-timers  không ảo hoá setTimeout/setInterval
//     --aspect 3x4|16x9    (chỉ với tệp PHIM có khoá "film", vd film_tri_an_30s.json) chọn tỉ lệ; --size khi đó = cỡ master thay thế, vd 1620x2160
//     --dpr 1|2            DPR của viewport cho cảnh canvas (phim mặc định theo film.dpr; canvas luôn đúng cỡ xuất)
//     --without tribute-dressing  bỏ các cảnh needs:[…] khi bản dựng chưa có trang trí tri ân 20/11
//     --ignore-lighting    không bỏ cảnh khi hệ số đêm (__hp.dayNight.night) lệch expect.night của cảnh (chỉ ghi cảnh báo)
//     --allow-external     không chặn yêu cầu ra ngoài 127.0.0.1         --dry-run        chỉ kiểm shots + in kế hoạch, KHÔNG mở trình duyệt
// Cách điều khiển đồng hồ / chụp khung / chờ ổn định: xem tools/promo/README.md và đầu tệp clock.mjs, runtime.mjs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { installPromoClock, nextMark } from './clock.mjs';
import { validateShotList, validateFilm, filmShotSize, loadShots, outputPlan, framePlan, shotUrl, shotStorage, configHash, parseSize, NEEDS } from './shots.mjs';
import { buildFfmpegArgs, openEncoder, extOf, pngSize, looksBlank, CODECS } from './ffmpeg.mjs';
import { startStaticServer, detectBuild } from './server.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..');
export const FIXED_EPOCH_MS = Date.UTC(2026, 10, 19, 23, 40);   // 20/11/2026 06:40 giờ Việt Nam (trước mọi buổi lễ thật: pha lễ do cờ nq2011ceremony quyết định) — Date ảo lúc nạp trang, cảnh không cần máy chủ

// Freeze simulation before the first game frame, while real loading timers keep running.
// This capture-only module is inserted into the served HTML, never the packaged build.
export function bootstrapHtml(html) {
  const marker = /(<script\b[^>]*type\s*=\s*["']?importmap["']?[^>]*>[\s\S]*?<\/script>)/i;
  if (!marker.test(html)) throw new Error('Capture bootstrap: missing import map');
  return html.replace(marker, '$1' + `<script type="module">
import { Timer } from '/lib/three.module.js';
const original = Timer.prototype.getDelta;
Timer.prototype.getDelta = function () {
  const c = globalThis.__promoClock;
  return c ? (c.simDt ?? 0) : original.call(this);
};
globalThis.__promoBootFrozen = true;
</script>`);
}

export function parseArgs(argv) {
  const o = { build: REPO, shots: path.join(HERE, 'shots.json'), only: null, size: '1920x1080', fps: 60, quality: null, codec: 'h264', crf: 14, supersample: 1,
    draft: false, out: null, seed: 20261120, server: null, maxFrames: 720, settleTimeout: 180, ignoreClearance: false, strictSetup: false, headed: false,
    nativeTimers: false, allowExternal: false, ignoreLighting: false, dryRun: false, force: false, allowWindows: false, without: [], aspect: null, dpr: null, sizeSet: false,
    offlineNoLock: false, range: null, pngFrames: [], preset: 'slow' };
  const flags = { '--draft': 'draft', '--ignore-clearance': 'ignoreClearance', '--strict-setup': 'strictSetup', '--headed': 'headed', '--native-timers': 'nativeTimers',
    '--allow-external': 'allowExternal', '--ignore-lighting': 'ignoreLighting', '--dry-run': 'dryRun', '--force': 'force', '--allow-windows': 'allowWindows', '--offline-no-lock': 'offlineNoLock' };
  const values = { '--build': 'build', '--shots': 'shots', '--only': 'only', '--size': 'size', '--fps': 'fps', '--quality': 'quality', '--codec': 'codec', '--crf': 'crf',
    '--supersample': 'supersample', '--out': 'out', '--seed': 'seed', '--server': 'server', '--max-frames': 'maxFrames', '--settle-timeout': 'settleTimeout', '--without': 'without', '--aspect': 'aspect', '--dpr': 'dpr',
    '--range': 'range', '--png-frames': 'pngFrames', '--preset': 'preset' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (flags[a]) o[flags[a]] = true;
    else if (values[a]) { if (i + 1 >= argv.length) throw new RangeError(`${a} cần giá trị`); o[values[a]] = argv[++i]; if (a === '--size') o.sizeSet = true; }
    else throw new RangeError(`tham số không biết: ${a}`);
  }
  for (const k of ['fps', 'crf', 'supersample', 'seed', 'maxFrames', 'settleTimeout']) { o[k] = Number(o[k]); if (!Number.isFinite(o[k])) throw new RangeError(`--${k} phải là số`); }
  if (o.quality !== null) { o.quality = Number(o.quality); if (![1, 2, 3].includes(o.quality)) throw new RangeError('--quality phải là 1, 2 hoặc 3 (TIER)'); }
  if (!CODECS.includes(o.codec)) throw new RangeError('--codec h264|prores');
  if (o.dpr !== null) { o.dpr = Number(o.dpr); if (![1, 2].includes(o.dpr)) throw new RangeError('--dpr 1|2'); }
  if (o.aspect !== null && !/^\d+x\d+$/.test(o.aspect)) throw new RangeError('--aspect dạng 3x4, 16x9');
  parseSize(o.size);
  if (!(o.fps >= 24 && o.fps <= 60)) throw new RangeError('--fps 24–60');
  if (!(o.maxFrames >= 30 && o.maxFrames <= 3600)) throw new RangeError('--max-frames 30–3600');
  if (typeof o.without === 'string') { o.without = o.without.split(',').map((s) => s.trim()).filter(Boolean); for (const n of o.without) if (!NEEDS.includes(n)) throw new RangeError(`--without: không biết "${n}" (${NEEDS.join('|')})`); }
  if (o.only) o.only = String(o.only).split(',').map((s) => s.trim()).filter(Boolean);
  if (o.range !== null) { o.range = String(o.range).split(':').map(Number); if (o.range.length !== 2 || !o.range.every(Number.isInteger) || o.range[0] < 0 || o.range[1] <= o.range[0]) throw new RangeError('--range start:end (exclusive)'); }
  if (typeof o.pngFrames === 'string') { o.pngFrames = o.pngFrames.split(',').map(Number); if (!o.pngFrames.every((n) => Number.isInteger(n) && n >= 0)) throw new RangeError('--png-frames needs nonnegative frame numbers'); }
  if (!['ultrafast', 'fast', 'medium', 'slow'].includes(o.preset)) throw new RangeError('--preset ultrafast|fast|medium|slow');
  if (o.server && !/^(https?|wss?):\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/.test(o.server)) throw new RangeError('--server chỉ nhận máy chủ game trên 127.0.0.1/localhost');
  if (!o.dryRun && !o.out) throw new RangeError('thiếu --out <thư mục>');
  o.build = path.resolve(o.build); o.shots = path.resolve(o.shots); if (o.out) o.out = path.resolve(o.out);
  return o;
}

export function chromeArgs(platform, size) {
  return [platform === 'darwin' ? '--use-angle=metal' : platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=default', '--enable-gpu', '--ignore-gpu-blocklist',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--force-color-profile=srgb',
    '--mute-audio', '--no-first-run', '--hide-scrollbars', `--window-size=${size.width},${size.height}`];
}

// Kế hoạch cho 1 cảnh (thuần): kích thước, khung, URL, tham số ffmpeg, khoá cấu hình.
export function planShot(shot, o, { origin = 'http://127.0.0.1:0', build = { kind: 'dist', sha: null } } = {}) {
  const s = o.quality ? { ...shot, tier: o.quality } : shot;
  const film = o.film || null;                                       // phim: cỡ riêng từng cảnh, quay ĐỦ mọi khung kể cả bản nháp (để ghép thử)
  const out = outputPlan({ size: film ? film.size(s) : o.size, fps: film ? film.fps : o.fps, draft: o.draft, supersample: o.supersample, capture: s.capture, dpr: s.capture === 'canvas' && !o.draft ? (o.dpr ?? (film ? film.dpr : 1)) : 1 });
  const frames = framePlan(s.duration, out.fps, { draft: o.draft && !film, maxFrames: o.maxFrames });
  if (o.range) {
    if (o.range[1] > frames.total) throw new RangeError('--range exceeds shot');
    frames.windows = [o.range.slice()]; frames.total = o.range[1]; frames.recorded = o.range[1] - o.range[0];
    frames.record = (i) => i >= o.range[0] && i < o.range[1];
  }
  const online = s.deps.includes('server');
  const file = o.out ? path.join(o.out, `${s.id}.${extOf(o.codec)}`) : `${s.id}.${extOf(o.codec)}`;
  const ffmpeg = buildFfmpegArgs({ fps: out.fps, width: out.width, height: out.height, inWidth: out.canvas[0], inHeight: out.canvas[1], codec: o.codec, crf: o.crf, out: file });
  const core = configHash(['capture.mjs', 'runtime.mjs', 'clock.mjs', 'camera.mjs', 'ffmpeg.mjs'].map((name) => fs.readFileSync(path.join(HERE, name), 'utf8')));
  const key = configHash({ core, shot: s, out, windows: frames.windows, codec: o.codec, crf: o.crf, preset: o.preset, pngFrames: o.pngFrames, seed: o.seed, build: build.sha, timers: !o.nativeTimers });
  return { shot: s, out, frames, online, file, ffmpeg, key, url: shotUrl(origin, s, { build: build.kind, server: o.server }), warmFrames: Math.round((s.warm ?? 3) * out.fps),
    seed: (o.seed ^ hash32(s.id)) >>> 0 };
}
export function hash32(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

class ShotError extends Error { constructor(kind, message, extra) { super(message); this.kind = kind; this.extra = extra; } }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

async function enterGame(page, errors) {
  const t0 = Date.now();
  let seenErr = 0;
  for (;;) {
    if (await page.evaluate(() => !!(window.__hp && window.__hp.teleport)).catch(() => false)) break;
    if (!seenErr && errors.some((e) => e.startsWith('pageerror'))) seenErr = Date.now();
    if (seenErr && Date.now() - seenErr > 20000) throw new ShotError('boot', 'pageerror khi dựng thế giới, không có window.__hp: ' + errors.slice(-3).join(' | '));
    if (Date.now() - t0 > 300000) throw new ShotError('boot', 'window.__hp không xuất hiện sau 300 s');
    await sleep(500);
  }
  await page.waitForFunction(() => { const b = document.getElementById('startBtn'); return !b || !b.classList.contains('loading'); }, null, { timeout: 180000, polling: 250 });
  await page.evaluate(async () => {
    try { await window.__hp.player?.ready; } catch (e) { /* nhân vật dự phòng */ }
    for (const d of document.querySelectorAll('dialog.demo-dialog[open]')) d.close();
    document.getElementById('rotateDismiss')?.click();
    document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
    const solo = document.querySelector('#mpSolo');
    if (solo && !solo.disabled && solo.offsetWidth) solo.click(); else document.getElementById('startBtn')?.click();
  });
  await page.waitForFunction(() => { const t = document.getElementById('titleScreen'); return !t || t.classList.contains('hidden') || getComputedStyle(t).display === 'none'; }, null, { timeout: 120000, polling: 250 });
  return Date.now() - t0;
}

async function runShot(browser, plan, o, ctx) {
  const { shot, out, frames } = plan;
  const side = { id: shot.id, title: shot.title, status: 'failed', key: plan.key, file: path.basename(plan.file), size: [out.width, out.height], canvas: out.canvas, fps: out.fps,
    frames: frames.recorded, replayFrames: frames.total, filmFrames: shot.frames || null, layout: shot.layout || null, recorded: 0, windows: frames.windows, draft: o.draft, codec: o.codec, seed: plan.seed, build: ctx.build, capture: out.capture, url: plan.url.replace(/^http:\/\/[^/]+/, ''),
    tier: null, gpu: null, needs: shot.needs || [], started: new Date().toISOString(), errors: [] };
  const partial = plan.file.replace(/(\.\w+)$/, '.partial$1');
  let context = null, encoder = null;
  const errors = [];
  try {
    context = await browser.newContext({ viewport: out.viewport, deviceScaleFactor: out.dsf, serviceWorkers: 'block', locale: 'vi-VN' });
    await context.addInitScript(installPromoClock, { epochMs: plan.online ? null : FIXED_EPOCH_MS, seed: plan.seed, timers: !o.nativeTimers, forceVisible: true, cssAnimations: out.capture === 'page' });
    await context.addInitScript((entries) => { try { for (const [k, v] of entries) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); } catch (e) { /* about:blank */ } }, Object.entries(shotStorage(shot, plan.online ? Date.now() : FIXED_EPOCH_MS)));
    const page = await context.newPage();
    page.setDefaultTimeout(120000);
    page.on('pageerror', (e) => errors.push('pageerror: ' + String(e.message).slice(0, 300)));
    page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text().slice(0, 300)); });
    page.on('crash', () => errors.push('crash: trang bị sập'));
    if (!o.allowExternal) await page.route('**/*', (route) => {
      const u = new URL(route.request().url());
      if (['127.0.0.1', 'localhost'].includes(u.hostname) || ['data:', 'blob:'].includes(u.protocol)) return route.continue();
      side.blocked = (side.blocked || 0) + 1;
      return route.abort();
    });
    // Multiplayer spawn correction needs native simulation during connection.
    if (!plan.online) await page.route('**/index.html*', (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: bootstrapHtml(fs.readFileSync(path.join(o.build, 'index.html'), 'utf8')) }));
    log(`[${shot.id}] nạp ${plan.url}`);
    await page.goto(plan.url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    side.bootMs = await enterGame(page, errors);
    side.bootFrozen = await page.evaluate(() => globalThis.__promoBootFrozen === true);
    if (!plan.online && !side.bootFrozen) throw new ShotError('clock', 'Simulation bootstrap did not run before game boot');
    await page.evaluate(async () => { const m = await import('/__promo/runtime.mjs'); m.install(window); });
    const P = (fn, arg) => page.evaluate(fn, arg);
    const begun = await P(([s, opt]) => window.__promo.begin(s, opt), [shot, { pixelRatio: out.pixelRatio, seed: plan.seed, fps: out.fps, expectCanvas: out.canvas, duration: shot.duration, maxQuality: true }]);
    side.light = begun.light;
    side.tier = begun.info.tier; side.gpu = begun.info.gpu; side.setup = begun.setup; side.surface = begun.surface; side.quality = begun.info.quality; side.pixelRatio = begun.info.pixelRatio; side.dpr = begun.info.dpr;
    const lim = begun.info.quality || {};
    if (lim.maxRenderbuffer && Math.max(...out.canvas) > Math.min(lim.maxRenderbuffer, lim.maxTexture || Infinity)) throw new ShotError('canvas', `canvas ${out.canvas.join('×')} vượt giới hạn GPU ${lim.maxRenderbuffer} — dùng cỡ master nhỏ hơn (vd --size 1620x2160)`);
    if (shot.tier >= 2 && lim.antialias === false) throw new ShotError('quality', 'khử răng cưa (MSAA) không bật ở TIER này');
    if (!begun.info.gpu || /SwiftShader|llvmpipe|Software|Basic Render/i.test(begun.info.gpu)) throw new ShotError('gpu', `WebGL không chạy trên GPU thật: "${begun.info.gpu}"`);
    if (begun.info.tier !== shot.tier) throw new ShotError('tier', `TIER thực ${begun.info.tier} ≠ yêu cầu ${shot.tier}`);
    if (!begun.canvasOk) throw new ShotError('canvas', `canvas ${begun.canvas.join('×')} ≠ dự kiến ${out.canvas.join('×')} (pixelRatio/viewport)`);
    if (begun.failed) {
      side.degraded = begun.setup.filter((r) => !r.ok).map((r) => `${r.do}: ${r.error}`);
      log(`[${shot.id}] CHUẨN BỊ HỎNG ${begun.failed} bước → ${o.strictSetup ? 'bỏ cảnh' : 'quay phương án dự phòng'}: ${side.degraded.join(' | ')}`);
      if (o.strictSetup) throw new ShotError('setup', side.degraded.join(' | '));
    }
    // 1) kiểm đường máy trước khi quay
    const clr = await P((c) => window.__promo.precheck(c), shot.clearance ? { skip: shot.clearance.skip } : {});
    side.clearance = { ok: clr.ok, stats: clr.stats, violations: clr.violations.length, warnings: clr.warnings };
    if (!clr.ok) {
      fs.writeFileSync(path.join(o.out, `${shot.id}.clearance.json`), JSON.stringify(clr, null, 2) + '\n');
      if (!o.ignoreClearance) throw new ShotError('clearance', `đường máy chạm ${clr.violations.map((v) => `${v.kind}@${v.t}s`).slice(0, 6).join(', ')} — xem ${shot.id}.clearance.json`);
    }
    // 2) vào chế độ bước; HOLD: mô phỏng đứng, đi trước dọc đường máy cho asset/LOD/shader nạp xong
    const eng = await P((f) => window.__promo.engage(f), out.fps);
    side.timerPatched = eng.timerPatched;
    const step = async (kind, i, capture, tOverride) => {
      const r = await P(([k, n, c, t]) => window.__promo.frame(k, n, c, t), [kind, i, capture, tOverride ?? null]);
      if (r.cw !== out.canvas[0] || r.ch !== out.canvas[1] || Math.abs(r.pr - out.pixelRatio) > 1e-6) throw new ShotError('dynres', `độ phân giải bị đổi giữa chừng ở khung ${kind} ${i}: canvas ${r.cw}×${r.ch} pr ${r.pr} (dự kiến ${out.canvas.join('×')} pr ${out.pixelRatio}) — có bộ dynamic resolution/autoQuality đang chạy`);
      if (r.lost) throw new ShotError('context-lost', `MẤT NGỮ CẢNH WebGL ở khung ${kind} ${i} — bỏ cảnh (giảm --supersample / --size, đóng ứng dụng GPU khác)`);
      return r;
    };
    const stops = []; for (let t = 0; t <= shot.duration + 1e-6; t += 1) stops.push(Math.min(t, shot.duration)); stops.push(0);
    const PER = 20, tSettle = Date.now();
    let j = 0, stableCycles = 0, lastSig = '', missed = 0, settled = false, probe = null;
    while (Date.now() - tSettle < o.settleTimeout * 1000) {
      const r = await step('hold', j, null, stops[Math.floor(j / PER) % stops.length]);
      missed = r.rendered ? 0 : missed + 1;
      if (missed > 5) throw new ShotError('no-render', 'game không vẽ khung nào khi đồng hồ bước (frameDue/trang dừng?)');
      j++;
      if (j % (PER * stops.length) === 0) {
        probe = await P(() => window.__promo.probe());
        const sig = `${probe.tex}/${probe.geo}/${probe.prog}`, quiet = probe.busy !== true && !probe.lmPending && probe.n1 !== false;
        stableCycles = quiet && sig === lastSig ? stableCycles + 1 : 0; lastSig = sig;
        if (stableCycles >= 2) { settled = true; break; }
      }
    }
    for (let k = 0; k < 30; k++) await step('hold', j++, null, 0);
    side.settle = { frames: j, ms: Date.now() - tSettle, settled, probe };
    if (!settled) log(`[${shot.id}] CẢNH BÁO: chưa ổn định sau ${o.settleTimeout} s (asset còn nạp?) — vẫn quay`);
    // 3) mốc cố định + gieo lại → WARM (mô phỏng chạy, không ghi) → RECORD
    const st = await P(() => window.__promoClock.state());
    side.clock = await P(([m, seed]) => window.__promo.rebase(m, seed), [{ perfMs: nextMark(st.perf, 3600000), wallMs: plan.online ? null : nextMark(st.wall, 600000) }, plan.seed]);
    for (let k = 0; k < plan.warmFrames; k++) await step('warm', k, null);
    fs.mkdirSync(o.out, { recursive: true });
    encoder = openEncoder(buildFfmpegArgs({ fps: out.fps, width: out.width, height: out.height, inWidth: out.canvas[0], inHeight: out.canvas[1], codec: o.codec, crf: o.crf, preset: o.preset, out: partial }));
    const cdp = out.capture === 'page' ? await context.newCDPSession(page) : null;
    const tRec = Date.now();
    let blank = 0;
    const wantNight = shot.expect ? shot.expect.night : null;
    const lightCheck = (i, night, range, where) => { if (!wantNight || night == null) return; side.light[where] = +night.toFixed(3); if (night < range[0] - 1e-6 || night > range[1] + 1e-6) { const msg = `ánh sáng sai giờ ở ${where} cảnh (khung ${i}): night = ${night.toFixed(3)}, cần ${range[0]}–${range[1]}`; if (o.ignoreLighting) { (side.warnings = side.warnings || []).push(msg); } else throw new ShotError('lighting', msg + ' — kiểm timeRel / đồng hồ game (hoặc --ignore-lighting)'); } };
    for (let i = 0; i < frames.total; i++) {
      if (ctx.stop.requested) throw new ShotError('interrupted', 'dừng theo yêu cầu (SIGINT)');
      const rec = frames.record(i), r = await step('record', i, rec && out.capture === 'canvas' ? 'canvas' : null);
      if (!r.rendered) throw new ShotError('no-render', `khung ${i} không được vẽ`);
      if (i === 0) lightCheck(i, r.night, wantNight && wantNight[0], 'nightStart');
      else if (i === Math.round(shot.duration * out.fps) - 1) lightCheck(i, r.night, wantNight && wantNight[1], 'nightEnd');
      if (!rec) continue;
      let b64 = r.png;
      if (cdp) { await P(() => window.__promo.presented()); b64 = (await cdp.send('Page.captureScreenshot', { format: 'png', optimizeForSpeed: true })).data; }
      const buf = Buffer.from(b64, 'base64'), dim = pngSize(buf);
      if (o.pngFrames.includes(i)) fs.writeFileSync(path.join(o.out, `${shot.id}.${String(i).padStart(5, '0')}.png`), buf);
      if (dim.width !== out.canvas[0] || dim.height !== out.canvas[1]) throw new ShotError('canvas', `khung ${i}: ${dim.width}×${dim.height} ≠ ${out.canvas.join('×')}`);
      if (looksBlank(buf, dim.width, dim.height)) { blank++; if (side.recorded < 3) throw new ShotError('blank', `khung ${i} trống (${buf.length} byte) — đọc canvas không lấy được ảnh`); }
      await encoder.write(buf);
      side.recorded++;
      if (side.recorded % 60 === 0) log(`[${shot.id}] ${side.recorded}/${frames.recorded} khung · ${((Date.now() - tRec) / side.recorded).toFixed(0)} ms/khung`);
    }
    await encoder.finish(); encoder = null;
    fs.renameSync(partial, plan.file);
    const ended = await P(() => window.__promo.end());
    side.activity = ended.activity;
    side.runtimeLog = ended.log; side.clockErrors = ended.clockErrors; side.blank = blank;
    side.recordMs = Date.now() - tRec; side.bytes = fs.statSync(plan.file).size;
    side.status = side.degraded ? 'degraded' : 'done';
  } catch (e) {
    side.status = e.kind === 'interrupted' ? 'interrupted' : 'failed';
    side.error = { kind: e.kind || 'error', message: String(e.message || e).slice(0, 1000) };
    log(`[${shot.id}] LỖI (${side.error.kind}): ${side.error.message}`);
    if (encoder) await encoder.abort();
    try { fs.rmSync(partial, { force: true }); } catch (err) { /* không có tệp tạm */ }
  } finally {
    side.errors = errors.slice(0, 50);
    side.finished = new Date().toISOString();
    if (context) await context.close().catch(() => {});
  }
  return side;
}

export async function main(argv = process.argv.slice(2)) {
  const o = parseArgs(argv);
  const doc = loadShots(o.shots), v = doc.film ? validateFilm(doc) : validateShotList(doc);
  if (!v.ok) { console.error('shots.json KHÔNG HỢP LỆ:\n  ' + v.errors.join('\n  ')); return 2; }
  let shots = doc.shots;
  if (doc.film) {                                                       // phim: --aspect chọn tỉ lệ, --size (nếu có) = cỡ master thay thế (chỉ nhỏ hơn)
    const aspect = o.aspect || Object.keys(doc.film.aspects)[0];
    if (!doc.film.aspects[aspect]) { console.error(`--aspect: phim chỉ có ${Object.keys(doc.film.aspects).join(', ')}`); return 2; }
    const master = o.sizeSet ? o.size : null;
    o.film = { aspect, fps: doc.film.fps, dpr: doc.film.dpr || 1, size: (s) => filmShotSize(doc, doc.shots.find((x) => x.id === s.id), aspect, master) };
    o.size = master || doc.film.aspects[aspect]; o.maxFrames = Math.max(o.maxFrames, 12 * doc.film.fps);
    shots = shots.map((s) => { const alt = s.alt && s.alt[aspect]; const crowd = s.crowd && s.crowd.roster ? { ...s.crowd, rosterRows: doc.film.rosters[s.crowd.roster] } : s.crowd; return { ...s, ...(alt || {}), ...(crowd ? { crowd } : {}) }; });
  }
  if (o.only) { const miss = o.only.filter((id) => !shots.some((s) => s.id === id)); if (miss.length) { console.error('--only: không có cảnh ' + miss.join(', ')); return 2; } shots = shots.filter((s) => o.only.includes(s.id)); }
  if (o.without.length) { const cut = shots.filter((s) => (s.needs || []).some((n) => o.without.includes(n))); shots = shots.filter((s) => !cut.includes(s)); console.error(`--without ${o.without.join(',')}: bỏ ${cut.length} cảnh (${cut.map((s) => s.id).join(', ')})`); }
  const needy = shots.filter((s) => (s.needs || []).length);
  if (needy.length) console.error(`CHÚ Ý: ${needy.length} cảnh cần bản dựng có ${[...new Set(needy.flatMap((s) => s.needs))].join(', ')} — kiểm --build đúng bản (hoặc --without ${NEEDS[0]} để bỏ qua).`);
  const build = detectBuild(o.build);
  if (!build.sha) { try { build.sha = execFileSync('git', ['-C', build.root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(); } catch (e) { build.sha = 'unknown'; } }
  if (o.dryRun) {
    const plans = shots.map((s) => planShot(s, o, { build }));
    console.log(JSON.stringify({ build, shots: plans.map((p) => ({ id: p.shot.id, needs: p.shot.needs || [], tier: p.shot.tier, size: [p.out.width, p.out.height], canvas: p.out.canvas, fps: p.out.fps, frames: p.frames.total, recorded: p.frames.recorded,
      warmFrames: p.warmFrames, capture: p.out.capture, online: p.online, url: p.url.replace(/^http:\/\/[^/]+/, ''), key: p.key, ffmpeg: 'ffmpeg ' + p.ffmpeg.join(' ') })) }, null, 2));
    return 0;
  }
  if (process.platform === 'win32' && !o.allowWindows) { console.error('Từ chối mở Chrome GPU trên Windows (laptop dành GPU cho việc khác). Chạy trên Mac Studio, hoặc thêm --allow-windows nếu chủ dự án cho phép.'); return 2; }
  fs.mkdirSync(o.out, { recursive: true });
  const online = shots.filter((s) => s.deps.includes('server'));
  if (online.length && !o.server) log(`CHÚ Ý: ${online.length} cảnh cần máy chủ game (--server) — sẽ chạy một mình theo fallback ghi trong shots.json`);
  const { PW_URL } = await import('../qa/pw.mjs');
  const { chromium } = await import(PW_URL);
  const { acquireGpu, gpuChromeArgs } = await import('../qa/gpulock.mjs');
  const stop = { requested: false };
  const onSig = () => { stop.requested = true; log('nhận tín hiệu dừng — kết thúc sau khung hiện tại'); };
  process.on('SIGINT', onSig); process.on('SIGTERM', onSig);
  let server = null, browser = null, release = null;
  const results = [];
  try {
    server = await startStaticServer({ root: build.root });
    if (!o.offlineNoLock) release = await acquireGpu(`promo capture ${shots.length} cảnh`);
    const exe = process.env.CHROME_PATH || null, vp = parseSize(o.size);
    browser = await chromium.launch({ ...(exe ? { executablePath: exe } : { channel: 'chrome' }), headless: !o.headed, timeout: 180000, args: [...gpuChromeArgs(), ...chromeArgs(process.platform, vp)] });
    log(`bản dựng ${build.kind} ${build.sha} · ${server.origin} · ${shots.length} cảnh · ${o.draft ? 'NHÁP' : 'CHÍNH'} ${o.size}@${o.draft ? 30 : o.fps}`);
    for (const shot of shots) {
      if (stop.requested) break;
      const plan = planShot(shot, o, { origin: server.origin, build });
      const sideFile = path.join(o.out, `${shot.id}.json`);
      if (!o.force) { try { const old = JSON.parse(fs.readFileSync(sideFile, 'utf8')); if (['done', 'degraded'].includes(old.status) && old.key === plan.key && fs.existsSync(plan.file)) { log(`[${shot.id}] đã xong (cùng cấu hình) — bỏ qua`); results.push(old); continue; } } catch (e) { /* chưa quay */ } }
      const side = await runShot(browser, plan, o, { build: { kind: build.kind, sha: build.sha }, stop });
      side.host = { platform: process.platform, arch: process.arch, node: process.version, cpus: os.cpus().length };
      fs.writeFileSync(sideFile, JSON.stringify(side, null, 2) + '\n');
      results.push(side);
      log(`[${shot.id}] ${side.status.toUpperCase()}${side.recorded ? ` · ${side.recorded} khung · ${(side.bytes / 1e6 || 0).toFixed(1)} MB` : ''}`);
    }
  } finally {
    process.off('SIGINT', onSig); process.off('SIGTERM', onSig);
    if (browser) await browser.close().catch(() => {});
    if (server) await server.close().catch(() => {});
    if (release) release();
  }
  const sum = { build, draft: o.draft, size: o.size, total: shots.length, done: results.filter((r) => r.status === 'done').length, degraded: results.filter((r) => r.status === 'degraded').map((r) => r.id),
    failed: results.filter((r) => !['done', 'degraded'].includes(r.status)).map((r) => ({ id: r.id, error: r.error })), notRun: shots.length - results.length };
  fs.writeFileSync(path.join(o.out, 'capture-summary.json'), JSON.stringify(sum, null, 2) + '\n');
  log(`XONG: ${sum.done} đạt, ${sum.degraded.length} dự phòng, ${sum.failed.length} lỗi, ${sum.notRun} chưa chạy → ${o.out}`);
  return sum.failed.length || sum.notRun ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // Browser/server/encoder cleanup has completed; ambient Node preloads can retain handles.
  main().then((code) => { process.exit(code); }, (e) => { console.error(e.stack || e); process.exit(1); });
}
