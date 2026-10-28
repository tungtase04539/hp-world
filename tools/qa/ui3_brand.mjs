// Local-only brand capture. Port range reserved for C-BRAND: 15060-15079.
// --og: render docs/brand/og.html in Chrome and record its bytes.
// --evidence: capture the real landing/title/game at both target viewport sizes.
// UI3_BRAND_PREVIEW_DEPS=1 permits read-only sibling core files before integration;
// final evidence must omit it and use the merged release build.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { PW_URL } from './pw.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
import { openGame } from './launch.mjs';
const repo = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const root = path.resolve(process.env.UI3_BRAND_ROOT || repo);
const design = 'C:/Users/Admin/hp-world-work/design';
const out = process.env.UI3_BRAND_OUT || 'C:/Users/Admin/hp-world-work/phaseD/ui3/c-brand';
const port = Number(process.env.UI3_BRAND_PORT || 15060);
assert.ok(port >= 15060 && port <= 15079);
fs.mkdirSync(out, { recursive: true });
const preview = process.env.UI3_BRAND_PREVIEW_DEPS === '1';
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.gz': 'application/octet-stream' };
const missing = [];
const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`);
  let relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  if (relative.endsWith('/')) relative += 'index.html';
  let file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  if (relative === '__brand-source/heroDay.jpg') file = path.join(design, 'v3/img/heroDay.jpg');
  if (relative.startsWith('__brand-design/')) file = path.join(design, 'v3/img', path.basename(relative));
  if (relative === 'docs/brand/og.html') file = path.join(repo, relative);
  if (!fs.existsSync(file) && preview) {
    for (const sibling of ['u3-tokens', 'u3-fonts']) {
      const candidate = path.resolve(repo, '..', sibling, relative);
      if (fs.existsSync(candidate)) { file = candidate; break; }
    }
    if (!fs.existsSync(file) && process.env.UI3_BRAND_ASSET_ROOT) {
      const assetRoot = path.resolve(process.env.UI3_BRAND_ASSET_ROOT);
      const candidate = path.resolve(assetRoot, relative);
      if (candidate.startsWith(assetRoot + path.sep) && fs.existsSync(candidate)) file = candidate;
    }
  }
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { missing.push(url.pathname); res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
const base = `http://127.0.0.1:${port}`;
try {
  if (process.argv.includes('--pages')) {
    assert.equal(preview, false, 'Page audit must use a complete built artifact');
    const release = await acquireGpu('C-BRAND page metadata audit');
    let browser;
    try {
      const { chromium } = await import(PW_URL);
      browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: gpuChromeArgs() });
      const rows = [], errors = [];
      for (const mobile of [false, true]) {
        const page = await browser.newPage({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 }, hasTouch: mobile });
        page.on('pageerror', e => errors.push(e.message));
        page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()}: ${new URL(r.url()).pathname}`); });
        for (const file of ['index.html', 'terms.html', 'privacy.html', 'download.html', 'cam-nang/', '404.html']) {
          await page.goto(`${base}/${file}`, { waitUntil: 'networkidle' });
          await page.evaluate(() => document.fonts.ready);
          const row = await page.evaluate(() => ({ title: document.title,
            icons: [...document.querySelectorAll('link[rel="icon"],link[rel="apple-touch-icon"]')].map(e => ({ href: e.getAttribute('href'), absolute: e.href })),
            manifest: document.querySelector('link[rel="manifest"]')?.href,
            og: document.querySelector('meta[property="og:image"]')?.content,
            text: document.querySelector('.u3-brand-name')?.textContent,
            image: document.querySelector('.u3-brand-lockup>img')?.getAttribute('src'),
            font: getComputedStyle(document.querySelector('.u3-brand-name')).fontFamily,
          }));
          assert.match(row.title, /Phố Cảng/); assert.equal(row.text, 'Phố Cảng');
          assert.match(row.font, /Baloo 2/); assert.match(row.image, /mark-128.webp/);
          assert.equal(row.icons.length, 5); assert.ok(row.manifest); assert.match(row.og, /assets\/brand\/og.jpg$/);
          for (const icon of row.icons) assert.equal((await page.request.get(icon.absolute)).status(), 200);
          const manifest = await (await page.request.get(row.manifest)).json();
          for (const icon of manifest.icons) assert.equal((await page.request.get(new URL(icon.src, row.manifest).href)).status(), 200);
          if (mobile && file !== 'index.html') {
            const anchor = page.locator('a:has(.u3-brand-name)').first();
            const box = await anchor.boundingBox(); assert.ok(box.width >= 44 && box.height >= 44, `${file}: brand link touch target ${JSON.stringify(box)}`);
            await anchor.focus(); assert.equal(await anchor.evaluate(el => el === document.activeElement), true);
          }
          rows.push({ mobile, file, ...row });
        }
        await page.close();
      }
      fs.writeFileSync(path.join(out, 'page-audit.json'), JSON.stringify({ root, rows, errors, missing }, null, 2));
      assert.deepEqual(errors, []); assert.deepEqual(missing, []);
      console.log('Page audit: 6 pages x PC/touch, 5 icon links + all manifest icons, keyboard/touch targets, 0 JS/HTTP errors');
    } finally { await browser?.close(); release(); }
  }
  if (process.argv.includes('--perf')) {
    const dest = path.join(out, `perf-${process.env.UI3_BRAND_PERF_LABEL || 'candidate'}.json`);
    const log = fs.openSync(dest.replace(/\.json$/, '.log'), 'w');
    try {
      const code = await new Promise((resolve, reject) => {
        const child = spawn(process.execPath, ['tools/perf.mjs', '--port', String(port), '--quality', 'full', '--idle-max', '10', '--seed', '314159', '--json', dest], {
          cwd: repo, windowsHide: true, stdio: ['ignore', log, log],
          env: { ...process.env, HPW_QA_EXTRA: '&server=off&assetsrc=pages&time=12:00&timefreeze=1&qaTier=1' },
        });
        child.once('error', reject); child.once('exit', resolve);
      });
      assert.equal(code, 0, `perf failed; see ${dest.replace(/\.json$/, '.log')}`);
      console.log(`Performance captured: ${dest}`);
    } finally { fs.closeSync(log); }
  }
  if (process.argv.includes('--og')) {
    const release = await acquireGpu('C-BRAND OG HTML capture');
    let browser;
    try {
      const { chromium } = await import(PW_URL);
      browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: gpuChromeArgs() });
      const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
      await page.goto(`${base}/docs/brand/og.html`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.evaluate(() => document.fonts.check('800 40px "Baloo 2"')));
      await page.screenshot({ path: path.join(repo, 'assets/brand/og.jpg'), type: 'jpeg', quality: 90 });
      fs.copyFileSync(path.join(repo, 'assets/brand/og.jpg'), path.join(out, 'og.jpg'));
      const recordPath = path.join(repo, 'docs/brand/ui3-f3-provenance.json');
      const record = JSON.parse(fs.readFileSync(recordPath, 'utf8'));
      const bytes = fs.readFileSync(path.join(repo, 'assets/brand/og.jpg'));
      record.derivatives = record.derivatives.filter(e => e.path !== 'assets/brand/og.jpg');
      record.derivatives.push({ path: 'assets/brand/og.jpg', bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
        method: 'Chrome screenshot of docs/brand/og.html, HTML text, self-hosted Baloo 2 and Be Vietnam Pro, heroDay + F3, 1200x630',
        inputs: [
          { path: 'docs/brand/og.html', sha256: createHash('sha256').update(fs.readFileSync(path.join(repo, 'docs/brand/og.html'))).digest('hex') },
          { path: 'design/v3/img/heroDay.jpg', sha256: createHash('sha256').update(fs.readFileSync(path.join(design, 'v3/img/heroDay.jpg'))).digest('hex') },
          { path: 'assets/brand/mark-256.webp', sha256: createHash('sha256').update(fs.readFileSync(path.join(repo, 'assets/brand/mark-256.webp'))).digest('hex') },
        ] });
      fs.writeFileSync(recordPath, JSON.stringify(record, null, 2) + '\n');
      assert.deepEqual(missing, []);
      console.log('OG: 1200x630, HTML text, fonts loaded, 0 missing resources');
    } finally { await browser?.close(); release(); }
  }
  if (process.argv.includes('--evidence') || process.argv.includes('--preview')) {
    if (process.argv.includes('--evidence')) assert.equal(preview, false, 'Final evidence cannot borrow unmerged dependencies');
    const results = [];
    for (const mobile of [false, true]) {
      const viewport = mobile ? { width: 390, height: 844 } : { width: 1280, height: 720 };
      const g = await openGame({ port, viewport, mobile, quality: 'lite', start: false,
        extra: '&server=off&time=12:00&timefreeze=1' + (root === repo || preview ? '' : '&assetsrc=pages'), captureNetwork: true, blockServiceWorkers: true });
      try {
        assert.ok(g.hpReadyMs, 'actual game must initialise');
        const page = g.pg;
        await page.evaluate(() => document.fonts.ready);
        const reference = await g.ctx.newPage({ viewport: { width: 1280, height: 800 } });
        await reference.setViewportSize({ width: 1280, height: 800 });
        // Keep the reference in the same origin, otherwise self-hosted fonts
        // requested from about:blank fail CORS and silently fall back.
        await reference.goto(`${base}/docs/brand/og.html`);
        const blobs = {
          dc4d7e49603545320eaa1db05d16eae6: 'logoF3.webp', '8ead81bbf4fe5e39b0645f3645b0b6e0': 'logoF1.webp', '48399c4df96a2e251572f5d36397e344': 'logoF2.webp',
          '171743c52d0161ca24e857f9787992e9': 'wallA.jpg', '9c804c54595eb9dea64b834a3f4fbc8e': 'wallB.jpg',
        };
        if (!mobile) for (const name of ['Main', 'Brand-System']) {
          let html = fs.readFileSync(path.join(design, `v3/canvas/${name}.dc.html`), 'utf8')
            .replace(/<script[^>]*src="\.\/support.js"[^>]*><\/script>/g, '')
            .replace(/<link[^>]*fonts.googleapis.com[^>]*>/g, `<link rel="stylesheet" href="${base}/css/ui3/fonts.css">`);
          for (const [id, file] of Object.entries(blobs)) html = html.replaceAll(`/_blob/${id}`, `${base}/__brand-design/${file}`);
          await reference.setContent(html, { waitUntil: 'networkidle' });
          await reference.evaluate(() => document.fonts.ready);
          await reference.screenshot({ path: path.join(out, `reference-${name}.png`), scale: 'css' });
        }
        await reference.close();
        for (const theme of ['day', 'night']) {
          await page.evaluate(theme => {
            for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
            window.__hp.setTime(theme === 'day' ? .5 : .9);
            document.documentElement.dataset.theme = theme;
          }, theme);
          await page.waitForTimeout(1200);
          await page.screenshot({ path: path.join(out, `game-title-${mobile ? 'phone' : 'pc'}-${theme}.png`), scale: 'css' });
          await page.locator('#titleScreen .u3-brand-lockup').screenshot({ path: path.join(out, `lockup-${mobile ? 'phone' : 'pc'}-${theme}.png`), scale: 'css' });
          const brand = await page.locator('#titleScreen .u3-brand-lockup').evaluate(el => ({
            text: el.textContent, image: el.querySelector('img').getAttribute('src'),
            font: getComputedStyle(el.querySelector('.u3-brand-name')).fontFamily,
            color: getComputedStyle(el.querySelector('.u3-brand-name')).color,
            background: getComputedStyle(el).backgroundImage,
            width: el.getBoundingClientRect().width,
          }));
          assert.match(brand.text, /Phố Cảng/); assert.match(brand.image, /mark-128.webp/);
          assert.match(brand.font, /Baloo 2/); assert.equal(brand.background, 'none');
          const contrast = await page.locator('#titleScreen .u3-brand-lockup').evaluate(el => {
            const rgb = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
            const lum = value => rgb(value).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
            const bg = lum(getComputedStyle(el).backgroundColor);
            return [...el.querySelectorAll('.u3-brand-name,.u3-brand-name>span')].map(node => {
              const fg = lum(getComputedStyle(node).color);
              return (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
            });
          });
          assert.ok(contrast.every(r => r >= 4.5), `wordmark contrast: ${contrast}`);
          results.push({ viewport, theme, brand, contrast, tier: g.tier, gpu: g.gpu });
        }
        // Exercise the original start control and confirm the actual world still renders.
        await page.evaluate(() => {
          document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
          document.getElementById('startBtn')?.click();
        });
        await page.waitForFunction(() => document.getElementById('titleScreen').classList.contains('hidden'));
        for (const theme of ['day', 'night']) {
          await page.evaluate(theme => { window.__hp.setTime(theme === 'day' ? .5 : .9); document.documentElement.dataset.theme = theme; }, theme);
          await page.waitForTimeout(1500);
          await page.screenshot({ path: path.join(out, `playing-${mobile ? 'phone' : 'pc'}-${theme}.png`), scale: 'css' });
        }
        const landing = await g.ctx.newPage();
        await landing.goto(base, { waitUntil: 'networkidle' });
        await landing.evaluate(() => document.fonts.ready);
        for (const theme of ['day', 'night']) {
          await landing.evaluate(theme => document.documentElement.dataset.theme = theme, theme);
          await landing.screenshot({ path: path.join(out, `landing-${mobile ? 'phone' : 'pc'}-${theme}.png`), scale: 'css' });
        }
        await landing.close();
        assert.deepEqual(g.errors, []);
        assert.deepEqual(g.failedResponses, []);
      } finally { await g.close(); }
    }
    fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify({ root, preview, results, missing }, null, 2));
    assert.deepEqual(missing, []);
    console.log(`Brand game evidence (${preview ? 'PREVIEW DEPENDENCIES' : 'built artifact'}): PC/phone day/night, real world initialised, start exercised, 0 JS/HTTP errors`);
  }
} finally { await new Promise(resolve => server.close(resolve)); }
