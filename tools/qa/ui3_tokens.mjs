// UI3 foundation browser evidence. Own loopback servers and one Chrome at a time.
// node tools/qa/ui3_tokens.mjs [external output directory]
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { openGame } from './launch.mjs';
import { PW_URL } from './pw.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const design = 'C:/Users/Admin/hp-world-work/design';
const out = process.argv[2] || 'C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens';
const pages = 'C:/Users/Admin/hp-world-work/phaseD/ui3/c-tokens/pages';
const perfOnly = process.argv.includes('--perf-only');
const mobileOnly = process.argv.includes('--mobile-only');
fs.mkdirSync(out, { recursive: true });
const baseRevision = execFileSync('git', ['rev-parse', 'tonghop'], { cwd: root, encoding: 'utf8' }).trim();
const baseline = new Map(['index.html', 'js/main.js'].map(name => [name, execFileSync('git', ['show', `${baseRevision}:${name}`], { cwd: root })]));
const mime = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const blobs = { e268b8ebb2c5a4d71e621709130e0a44: 'hudDay.jpg', ec0e2f6aff5f7b4d96afe035f23db954: 'hudNight.jpg', c2ac607396db0668d8d78b35994998a6: 'hudPhone.jpg', dc4d7e49603545320eaa1db05d16eae6: 'logoF3.webp', '171743c52d0161ca24e857f9787992e9': 'wallA.jpg', '9c804c54595eb9dea64b834a3f4fbc8e': 'wallB.jpg' };
function serve(port, base = false) {
  const server = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${port}`).pathname).replace(/^\//, '') || 'index.html';
    if (name.startsWith('_blob/') && blobs[name.slice(6)]) {
      const file = path.join(design, 'v3/img', blobs[name.slice(6)]);
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] }).end(fs.readFileSync(file)); return;
    }
    const external = name.startsWith('__design/');
    const directory = path.resolve(external ? design : root);
    const file = path.resolve(directory, external ? name.slice(9) : name);
    if (!file.startsWith(directory + path.sep)) { res.writeHead(403).end(); return; }
    try {
      const fallback = path.resolve(pages, name);
      const data = base && baseline.has(name) ? baseline.get(name) : fs.existsSync(file) ? fs.readFileSync(file)
        : fs.existsSync(fallback) ? fs.readFileSync(fallback) : gunzipSync(fs.readFileSync(fallback + '.gz'));
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(data);
    } catch { res.writeHead(404).end(); }
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}

const servers = [await serve(15000), await serve(15001, true)];
const results = { baseRevision, gallery: [], game: [], perf: [], errors: [] };
try {
  // Gallery only: same real Chrome/lock policy, no WebGL device detection.
  if (!perfOnly && !mobileOnly) {
  const release = await acquireGpu('C-TOKENS gallery');
  const { chromium } = await import(PW_URL);
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--use-angle=d3d11', '--enable-gpu', ...gpuChromeArgs()] });
  try {
    for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport, hasTouch: viewport.width === 390, serviceWorkers: 'block' });
      const page = await context.newPage();
      await page.route('https://fonts.googleapis.com/**', route => route.abort());
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }] });
      page.on('pageerror', error => results.errors.push(error.message));
      for (const theme of ['day', 'night']) {
        await page.goto(`http://127.0.0.1:15000/qa/ui3-gallery.html?theme=${theme}`);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(650);
        const sizes = await page.evaluate(() => {
          const rect = s => { const r = document.querySelector(s).getBoundingClientRect(); return { width: r.width, height: r.height }; };
          return { theme: document.documentElement.dataset.theme, hero: rect('.u3-button-hero'), frequent: rect('.u3-button-secondary'), compact: rect('.u3-button-compact'), tab: rect('.u3-tab'), toggle: rect('.u3-toggle-track'), overflow: document.documentElement.scrollWidth > innerWidth,
            outside: [...document.querySelectorAll('main *')].filter(el => el.getBoundingClientRect().right > innerWidth).map(el => ({ tag: el.tagName, cls: el.className, right: el.getBoundingClientRect().right })) };
        });
        assert.equal(sizes.theme, theme); assert.equal(sizes.hero.height, 56); assert.equal(sizes.frequent.height, 48); assert.equal(sizes.compact.height, 44); assert.equal(sizes.toggle.width, 52); assert.equal(sizes.toggle.height, 32); assert.equal(sizes.overflow, false, JSON.stringify(sizes.outside));
        await page.locator('#tour-tab').focus(); await page.keyboard.press('ArrowRight');
        assert.equal(await page.locator('#daily-tab').getAttribute('aria-selected'), 'true');
        await page.keyboard.press('Home');
        const shot = `gallery-${theme}-${viewport.width}.png`;
        await page.screenshot({ path: path.join(out, shot), fullPage: true });
        for (const tier of [1, 3]) {
          const computed = await page.evaluate(tier => {
            hp3dTheme.setGameClock(12, tier);
            const pill = document.querySelector('.u3-hud-pill');
            return { glass: document.documentElement.dataset.glass, filter: getComputedStyle(pill).backdropFilter, reduced: matchMedia('(prefers-reduced-transparency: reduce)').matches };
          }, tier);
          assert.equal(computed.glass, tier === 1 || computed.reduced ? 'solid' : 'blur');
          assert.equal(computed.filter === 'none', tier === 1 || computed.reduced);
        }
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const duration = await page.locator('.u3-button').first().evaluate(el => getComputedStyle(el).transitionDuration);
        assert.equal(duration, '0s');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        results.gallery.push({ viewport, theme, shot, sizes, keyboard: 'pass', glass: 'pass', reducedMotion: 'pass' });
      }
      // Approved component preview, served verbatim for side-by-side inspection.
      await page.goto('http://127.0.0.1:15000/__design/v3/ds/components/Button/preview.html', { waitUntil: 'domcontentloaded' });
      // DS previews are hosted by a canvas which normally injects the tokens.
      await page.addStyleTag({ url: 'http://127.0.0.1:15000/css/ui3/tokens.css' });
      await page.addStyleTag({ url: 'http://127.0.0.1:15000/css/brand_fonts.css' });
      await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 3000))]));
      await page.screenshot({ path: path.join(out, `reference-button-${viewport.width}.png`), fullPage: true });
      for (const theme of ['day', 'night']) {
        const artboard = viewport.width === 390 ? `HUD-Mobile-Portrait-${theme === 'day' ? 'Day' : 'Night'}` : `HUD-PC-${theme === 'day' ? 'Day' : 'Night'}`;
        await page.goto(`http://127.0.0.1:15000/__design/v3/canvas/${artboard}.dc.html`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(out, `reference-hud-${theme}-${viewport.width}.png`) });
      }
      await context.close();
    }
  } finally { await browser.close(); release(); }
  }

  // Real game at both viewports / hours. Clock freezing is an explicit visual QA fixture.
  if (!mobileOnly) for (const tier of [1, 3]) {
    for (const base of [true, false]) {
      const game = await openGame({ port: base ? 15001 : 15000, quality: tier === 1 ? 'lite' : 'full', blockServiceWorkers: true,
        extra: `&qaTier=${tier}&time=12&timefreeze=1&assetsrc=pages${perfOnly ? '&perfstatic=1&weather=clear' : ''}`, captureNetwork: true, seed: 1828 });
      try {
        assert.ok(game.hpReadyMs, 'real game ready');
        await game.pg.waitForTimeout(2500);
        for (const viewport of perfOnly ? [] : [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
          await game.pg.setViewportSize(viewport);
          for (const [theme, hour] of [['day', 12], ['night', 22]]) {
            await game.pg.evaluate(hour => { window.__hp.setTime(hour / 24); window.hp3dTheme?.setMode('auto'); }, hour);
            await game.pg.waitForTimeout(1200);
            const state = await game.pg.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu, clock: __hp.dayNight.clockString, theme: document.documentElement.dataset.theme,
              hud: getComputedStyle(document.getElementById('hud')).display }));
            if (!base) assert.equal(state.theme, theme);
            const shot = `game-${base ? 'base' : 'new'}-tier${tier}-${theme}-${viewport.width}.png`;
            await game.pg.screenshot({ path: path.join(out, shot) });
            results.game.push({ base, viewport, theme, shot, ...state });
          }
        }
        await game.pg.setViewportSize({ width: 1280, height: 720 });
        await game.pg.evaluate(() => __hp.setTime(.5));
        // Existing shoot.mjs frame measurement, with the same 90-frame window.
        const perf = await game.pg.evaluate(async () => {
          const ts = []; let last = performance.now();
          for (let i = 0; i < 360; i++) { await new Promise(requestAnimationFrame); const n = performance.now(); ts.push(n - last); last = n; }
          ts.sort((a, b) => a - b);
          const r = __hp.renderer; r.info.autoReset = false; r.info.reset();
          await new Promise(requestAnimationFrame);
          const calls = r.info.render.calls, tris = r.info.render.triangles; r.info.autoReset = true;
          return { fps: 1000 / (ts.reduce((a, b) => a + b, 0) / ts.length), p50: ts[180], p95: ts[342], tier: __hp.tier, gpu: __hp.gpu, calls, tris };
        });
        results.perf.push({ base, ...perf });
        results.errors.push(...game.errors);
        fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
      } finally { await game.close(); }
    }
  }
  if (mobileOnly) {
    const game = await openGame({ port: 15000, quality: 'lite', mobile: true, viewport: { width: 390, height: 844 },
      extra: '&qaTier=1&time=12&timefreeze=1&assetsrc=pages', blockServiceWorkers: true, seed: 1828 });
    try {
      assert.ok(game.hpReadyMs);
      if (await game.pg.locator('#rotateDismiss').isVisible()) await game.pg.locator('#rotateDismiss').click();
      for (const [theme, hour] of [['day', 12], ['night', 22]]) {
        await game.pg.evaluate(hour => { __hp.setTime(hour / 24); hp3dTheme.setMode('auto'); }, hour);
        await game.pg.waitForTimeout(1500);
        const state = await game.pg.evaluate(() => ({ theme: document.documentElement.dataset.theme, tier: __hp.tier, gpu: __hp.gpu, touch: navigator.maxTouchPoints }));
        assert.equal(state.theme, theme); assert.ok(state.touch > 0);
        const shot = `game-new-tier1-${theme}-390.png`;
        await game.pg.screenshot({ path: path.join(out, shot) });
        results.game.push({ viewport: { width: 390, height: 844 }, ...state, shot });
      }
      results.errors.push(...game.errors);
    } finally { await game.close(); }
  }
} finally {
  for (const server of servers) await new Promise(resolve => server.close(resolve));
  fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify(results, null, 2));
}
console.log(JSON.stringify(results, null, 2));
