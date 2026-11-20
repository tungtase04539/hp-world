// GPUHELP2 packaged UI proof. Run only under tools/qa/gpulock.mjs run --.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { PW_URL } from '../pw.mjs';
import { gpuChromeArgs } from '../gpulock.mjs';

const root = process.cwd(), out = process.env.GPUHELP2_OUT || path.join(root, 'E', 'captures');
const smoke = process.argv.includes('--smoke'), software = process.argv.includes('--software');
const mode = software ? 'software' : 'hardware';
fs.mkdirSync(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost'), parts = decodeURIComponent(url.pathname).split('/');
  const snapshot = parts[1] === 'before' ? 'before' : 'after';
  const base = path.join(root, 'E', snapshot === 'before' ? 'dist-base' : 'dist');
  const rel = parts.slice(2).join('/') || 'index.html', file = path.resolve(base, rel.endsWith('/') ? rel + 'index.html' : rel);
  if (!file.startsWith(base + path.sep)) { res.writeHead(403).end(); return; }
  if (rel.startsWith('__evidence__/GPUHELP2-') && path.basename(rel) === rel.slice('__evidence__/'.length)) {
    try { res.writeHead(200, { 'Content-Type': 'image/jpeg' }); res.end(fs.readFileSync(path.join(out, path.basename(rel)))); } catch { res.writeHead(404).end(); }
    return;
  }
  try { const data = fs.readFileSync(smoke && rel === 'css/ui3/components.css' ? path.join(root, rel) : file); res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(data); }
  catch { res.writeHead(404).end('missing local fixture'); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const { chromium } = await import(PW_URL);
const report = { mode, softwarePurpose: software ? 'Forced SwiftShader only to verify software wording; no hardware-performance claim.' : null,
  commit: JSON.parse(fs.readFileSync(path.join(root, 'E/dist/version.json'), 'utf8')).sha,
  smokeWorkingCss: smoke,
  boundary: 'Packaged production UI on a local server; boot/recovery states are seeded and production mount functions are invoked without loading the city world.', shots: [], errors: [], consoleErrors: [], blockedRequests: [] };
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
    args: software ? ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader=false', ...gpuChromeArgs()] });
  for (const snapshot of smoke ? ['after'] : ['before', 'after']) for (const width of smoke ? [1280] : [1280, 1920]) for (const lang of smoke ? ['vi'] : ['vi', 'en']) {
    const height = width === 1280 ? 720 : 1080, theme = width === 1280 ? 'day' : 'night';
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith(origin + '/') || /^(data|blob):/.test(url)) return route.continue();
      report.blockedRequests.push(new URL(url).origin); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"status":"ok"}' });
    });
    await context.addInitScript(({ lang, theme }) => {
      localStorage.setItem('hp3d.lang', lang); localStorage.setItem('hp3d.ui3.theme', theme);
      sessionStorage.setItem('hp3d.booting.v1', JSON.stringify({ at: Date.now() - 1000 }));
      sessionStorage.setItem('hp3d.boots', JSON.stringify([Date.now() - 2000]));
    }, { lang, theme });
    const page = await context.newPage(); page.setDefaultTimeout(20000);
    const errors = []; page.on('pageerror', e => { errors.push(e.message); report.errors.push({ snapshot, width, lang, error: e.message }); });
    page.on('console', m => { if (m.type() === 'error') report.consoleErrors.push({ snapshot, width, lang, error: m.text().slice(0, 180) }); });
    const base = origin + '/' + snapshot + '/';
    const shot = async (name, extra = {}) => {
      await page.evaluate(() => document.fonts.ready);
      const filename = `GPUHELP2-${mode}-${snapshot}-${width}x${height}-${lang}-${name}.jpg`;
      await page.screenshot({ path: path.join(out, filename), type: 'jpeg', quality: 80 });
      assert.ok(fs.statSync(path.join(out, filename)).size <= 2 * 1024 * 1024, filename);
      report.shots.push({ file: filename, snapshot, width, height, lang, theme, pageErrors: errors.length, ...extra });
    };
    await page.goto(base + '?lang=' + lang, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(({ lang, theme }) => { document.documentElement.lang = lang; document.documentElement.dataset.theme = theme; }, { lang, theme });
    await page.waitForSelector('#bootRecoveryNotice');
    await shot('recovery-notice');
    if (snapshot === 'after') {
      await page.locator('#bootRecoveryNotice .gpu-check-action').click();
      await shot('recovery-card');
      await page.keyboard.press('Escape'); await page.waitForSelector('#gpuCheckDialog', { state: 'detached' });
    }
    await page.evaluate(() => document.getElementById('bootRecoveryNotice')?.remove());
    await page.evaluate(() => { localStorage.removeItem('hp3d.quality'); const url = new URL(location.href); url.searchParams.delete('quality'); history.replaceState(null, '', url); });
    for (const reason of ['loop', 'failure']) {
      await page.evaluate(async reason => { (await import('./js/boot_dialog.js')).showLoopDialog(reason); }, reason);
      await shot('boot-' + reason + '-closed');
      if (snapshot === 'after') {
        await page.locator('#bootLoopDialog .u3-gpu-check > details > summary').click();
        await page.waitForSelector('#bootLoopDialog .gpu-check-result');
        const result = await page.locator('#bootLoopDialog .gpu-check-result').innerText();
        assert.match(result, software ? /phần mềm|in software/ : /đang dùng GPU|using the GPU/);
        const rect = await page.locator('#bootLoopDialog > div').boundingBox(); assert.ok(rect.y >= 0 && rect.y + rect.height <= height, 'boot dialog fits');
        await shot('boot-' + reason, { result });
        await page.locator('#bootLoopDialog .gpu-check-body').evaluate(el => { el.scrollTop = el.scrollHeight; });
        await shot('boot-' + reason + '-enable');
        await page.locator('#bootLoopDialog .gpu-check-body').evaluate(el => { el.scrollTop = 0; });
        await page.locator('#bootLoopDialog .gpu-check-body > button').first().click();
        await shot('boot-' + reason + '-recheck');
        await page.locator('#bootLoopDialog .gpu-check-body > button').last().focus();
        await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'bootLoopRetry', 'boot focus wraps after help controls');
      }
      await page.evaluate(() => document.getElementById('bootLoopDialog').remove());
    }
    await page.evaluate(() => document.getElementById('settingsDialog').showModal());
    await shot('quality-choice');
    if (snapshot === 'after') {
      await page.locator('#graphicsSettings .u3-gpu-check > details > summary').click();
      await shot('quality-check');
      await page.locator('#graphicsSettings .gpu-check-body').evaluate(el => { el.scrollTop = el.scrollHeight; });
      await shot('quality-enable');
    }
    await page.evaluate(() => { document.getElementById('settingsDialog').close(); const title = document.getElementById('titleScreen'); title.inert = false; title.classList.remove('hidden'); title.style.display = ''; document.getElementById('welcome')?.classList.add('hidden'); document.querySelector('.out-load-options').open = true; });
    await shot('loading-quality');
    if (snapshot === 'after') { await page.locator('.out-load-options .u3-gpu-check > details > summary').click(); await shot('loading-check'); }
    await page.evaluate(() => document.getElementById('titleScreen').classList.add('hidden'));
    // Render the production in-app settings component in its ordinary phone shell, using local context only.
    await page.evaluate(async lang => {
      let phone = document.getElementById('phone');
      if (!phone) { phone = document.createElement('section'); phone.id = 'phone'; document.body.append(phone); }
      phone.hidden = false; phone.classList.remove('hidden'); phone.style.cssText = 'display:block;position:fixed;inset:16px auto 16px 16px;width:420px;z-index:2000;overflow:auto;background:var(--card);color:var(--ink)';
      const target = document.createElement('div'); target.className = 'phoneShell'; phone.replaceChildren(target);
      (await import('./js/phone/settings4.js')).mountSettings(target, { lang, solo: true, game: {}, openApp() {} });
    }, lang);
    await page.locator('#phone').evaluate(el => { el.scrollTop = 0; });
    if (snapshot === 'after') await page.locator('#phone .u3-gpu-check').scrollIntoViewIfNeeded();
    await shot('phone-settings-desktop');
    if (snapshot === 'after') { await page.locator('#phone .u3-gpu-check > details > summary').click(); await shot('phone-settings-check'); }
    await page.evaluate(async () => {
      (await import('./js/phone/settings4.js')).unmountSettings(); document.getElementById('phone').remove();
      const { mountGpuHelp } = await import('./js/ui3/gpu_help_card.js');
      const { reminderState, desktopEnvironment } = await import('./js/ui3/gpu_help.js');
      const environment = desktopEnvironment({ userAgent: navigator.userAgent, platform: navigator.platform });
      mountGpuHelp({ result: { kind: 'ok', recheck: true, available: false, renderer: '', environment }, state: reminderState(), record() {}, onClose() {} });
    });
    await page.locator('#gpuHelp').evaluate(el => { el.scrollTop = el.scrollHeight; });
    await shot('advisory-lite', { seededState: 'GPUHELP1 recheck could not obtain a context; explicit GPUHELP2 check uses the real current GPU.' });
    if (snapshot === 'after') {
      await page.locator('#gpuHelp .u3-gpu-check > details > summary').click();
      await page.locator('#gpuHelp .gpu-check-result').scrollIntoViewIfNeeded(); await shot('advisory-check');
    }
    await page.goto(base + 'cam-nang/?lang=' + lang, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(theme => { document.documentElement.dataset.theme = theme; }, theme);
    await page.locator('#controls').scrollIntoViewIfNeeded(); await shot('guide-controls');
    await page.locator('#faq > details').nth(3).evaluate(el => { el.open = true; el.scrollIntoView({ block: 'center' }); }); await shot('guide-faq');
    await page.locator('#tang-toc-do-hoa').evaluate(el => el.lastElementChild.scrollIntoView({ block: 'center' })); await shot('performance-hint');
    if (snapshot === 'after') {
      await page.locator('#tang-toc-do-hoa .u3-gpu-check > details > summary').click(); await shot('performance-check');
      await page.locator('#tang-toc-do-hoa .gpu-check-body').evaluate(el => { el.scrollTop = el.scrollHeight; }); await shot('performance-enable');
    }
    await context.close();
  }
  if (!smoke) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
    await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"status":"ok"}' }));
    await context.route('**/js/ui3/gpu_help_block.js', route => route.fulfill({ status: 200, contentType: 'text/javascript', body: "throw new Error('GPUHELP2 deliberate lazy-module failure');" }));
    const page = await context.newPage(); page.on('pageerror', error => report.errors.push({ lazyFailure: true, error: error.message }));
    await page.goto(origin + '/after/?lang=vi', { waitUntil: 'networkidle' });
    await page.evaluate(async () => (await import('./js/boot_dialog.js')).showLoopDialog('failure'));
    await page.locator('#bootLoopDialog summary').click();
    assert.equal(await page.locator('#bootLoopDialog .gpu-check-result').count(), 0);
    assert.match(await page.locator('#bootLoopDialog').innerText(), /Chưa xác định được GPU/);
    const filename = `GPUHELP2-${mode}-after-lazy-failure-1280x720-vi.jpg`;
    await page.screenshot({ path: path.join(out, filename), type: 'jpeg', quality: 80 }); report.shots.push({ file: filename, deliberateLazyFailure: true });
    await context.close();
  }
  if (!smoke) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/145.0 Mobile Safari/537.36', serviceWorkers: 'block' });
    await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"status":"ok"}' }));
    const page = await context.newPage(); page.on('pageerror', error => report.errors.push({ phone: true, error: error.message }));
    await page.goto(origin + '/after/?lang=vi', { waitUntil: 'networkidle' });
    await page.evaluate(async () => (await import('./js/boot_dialog.js')).showLoopDialog('failure'));
    assert.equal(await page.locator('.u3-gpu-check,.gpu-check-action').count(), 0);
    const filename = `GPUHELP2-${mode}-after-phone-390x844-vi.jpg`;
    await page.screenshot({ path: path.join(out, filename), type: 'jpeg', quality: 80 }); report.shots.push({ file: filename, phone: true, blockAbsent: true });
    await context.close();
  }
  if (!smoke) for (const width of [1280, 1920]) for (const lang of ['vi', 'en']) {
    const height = width === 1280 ? 720 : 1080;
    const pairs = [['boot-loop-closed','boot-loop'],['boot-failure-closed','boot-failure'],['recovery-notice','recovery-card'],['quality-choice','quality-check'],['loading-quality','loading-check'],['phone-settings-desktop','phone-settings-check'],['advisory-lite','advisory-check'],['guide-controls','guide-controls'],['guide-faq','guide-faq'],['performance-hint','performance-check']];
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.setContent('<!doctype html><style>body{margin:20px;font:18px Georgia;background:#fff;color:#17232b}h1{font-size:25px}main{display:grid;grid-template-columns:1fr 1fr;gap:16px}figure{margin:0}img{width:100%;display:block}figcaption{padding:8px 0}</style>' +
      `<h1>GPUHELP2 | ${mode === 'hardware' ? 'Real GPU / Metal' : 'FORCED SOFTWARE: wording proof only'} | ${width} x ${height} | ${lang.toUpperCase()}</h1><p>Before: aa66c308. After: packaged worktree. 0 page errors. Local production UI with seeded recovery states.</p><main>` +
      pairs.flatMap(([before, after]) => [['before', before], ['after', after]]).map(([snapshot, name]) => {
        const file = `GPUHELP2-${mode}-${snapshot}-${width}x${height}-${lang}-${name}.jpg`;
        return `<figure><img src="${origin}/after/__evidence__/${file}"><figcaption>${snapshot.toUpperCase()} - ${name}</figcaption></figure>`;
      }).join('') + '</main>');
    await page.locator('img').evaluateAll(images => Promise.all(images.map(img => img.decode())));
    const file = `GPUHELP2-sheet-${mode}-${width}x${height}-${lang}.jpg`;
    await page.screenshot({ path: path.join(out, file), fullPage: true, type: 'jpeg', quality: 70 });
    assert.ok(fs.statSync(path.join(out, file)).size <= 2 * 1024 * 1024, file);
    report.shots.push({ file, sheet: true }); await page.close();
  }
  assert.deepEqual(report.errors, [], 'no page errors');
} finally {
  await browser?.close(); await new Promise(resolve => server.close(resolve));
  report.blockedRequests = [...new Set(report.blockedRequests)];
  fs.writeFileSync(path.join(out, `GPUHELP2-${mode}${smoke ? '-smoke' : ''}.json`), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ mode, shots: report.shots.length, pageErrors: report.errors.length, consoleErrors: report.consoleErrors.length }));
}
