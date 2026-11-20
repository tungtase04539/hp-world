import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { fixtures } from '../entry1_browser.mjs';
import { acquireGpu, gpuChromeArgs } from '../gpulock.mjs';
import { PW_URL } from '../pw.mjs';

const { chromium } = await import(PW_URL);
const root = path.resolve(process.argv[2] || 'E/dist');
const phase = process.argv[3] || 'after';
const out = '/Users/macstudio/hp-world-work/jobs-out/YEAR_SHARED';
fs.mkdirSync(out, { recursive: true });
const expected = phase === 'after';
const rows = [];
const release = await acquireGpu('YEAR1 packaged entry before/after', 1200000);
let browser, server;
async function startDist() {
  const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
  const listener = http.createServer((req, res) => {
    const name = decodeURIComponent(new URL(req.url, 'http://local').pathname).slice(1) || 'index.html';
    if (name === 'favicon.ico') { res.writeHead(204).end(); return; }
    const file = path.resolve(root, name);
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
  return { origin: 'http://127.0.0.1:' + listener.address().port, close: async () => { listener.closeAllConnections(); await new Promise(resolve => listener.close(resolve)); } };
}
try {
  server = await startDist();
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true, timeout: 60000, args: [...gpuChromeArgs(), '--enable-gpu'],
  });
  for (const flow of process.argv.includes('--offline-only') ? [] : ['legacy', 'v2']) for (const lang of ['vi', 'en']) for (const viewport of [{ width: 360, height: 740 }, { width: 430, height: 932 }, { width: 1280, height: 720 }]) {
    const label = `${phase}-${flow}-${lang}-${viewport.width}x${viewport.height}`;
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: viewport.width < 700, hasTouch: viewport.width < 700, serviceWorkers: 'block' });
    const page = await context.newPage(), errors = [], held = [];
    try {
      page.setDefaultTimeout(20000);
      page.on('pageerror', e => errors.push(e.message));
      await context.addInitScript(() => localStorage.setItem('hp3d.ui3.theme', 'day'));
      const log = await fixtures(page, { captchaMs: 20 });
      // Keep the real entry over the landing page while the world is loading.
      // Registration/SDK/challenge replies are local fixtures; no public service is contacted.
      await context.route('**/js/main.js', route => new Promise(resolve => held.push(() => route.abort().catch(() => {}).finally(resolve))));
      await page.goto(server.origin + `/index.html?quality=lite&assetsrc=pages&entry2=${flow === 'v2' ? 1 : 0}&lang=${lang}&server=` + encodeURIComponent(server.origin), { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForFunction(() => typeof document.querySelector('#brandPlay')?.onclick === 'function');
      await page.locator('#brandPlay').click();
      const panel = flow === 'legacy' ? '#outEntry' : '#entryV2';
      await page.locator(panel).waitFor({ state: 'visible' });
      if (flow === 'v2') await page.waitForFunction(() => document.querySelector('#entryV2')?.dataset.state === 'building+form');
      await page.evaluate(() => document.fonts.ready);
      const gpu = await page.evaluate(() => {
        const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2');
        if (!gl) return null;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const renderer = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
        gl.getExtension('WEBGL_lose_context')?.loseContext(); return renderer;
      });
      assert.match(gpu || '', /Apple|Metal/i); assert.doesNotMatch(gpu, /SwiftShader|llvmpipe|software/i);
      const year = page.locator(flow === 'legacy' ? '#outEntry [name=year]' : '#entryV2Year');
      const name = page.locator(flow === 'legacy' ? '#outEntry [name=nickname]' : '#entryV2Name');
      const play = page.locator(flow === 'legacy' ? '#outEntry [type=submit]' : '#entryV2Play');
      const error = page.locator(flow === 'legacy' ? '#out-year-error' : '#entryV2YearError');
      const photo = async suffix => {
        const file = path.join(out, label + suffix + '.jpg');
        await page.screenshot({ path: file, type: 'jpeg', quality: 85 });
        assert.ok(fs.statSync(file).size <= 2 * 1024 * 1024); return path.basename(file);
      };
      const initial = await photo('');
      let consentPhoto;
      if (expected && flow === 'legacy') {
        await page.locator('.out-year-consent').scrollIntoViewIfNeeded();
        consentPhoto = await photo('-consent');
        await page.locator(panel).evaluate(n => { n.scrollTop = 0; });
      }
      const geometry = await page.locator(panel).evaluate(n => {
        const field = n.querySelector('[name=year]'), r = field.getBoundingClientRect();
        const example = n.querySelector('#out-year-example,#entryV2YearExample');
        return { field: { left: r.left, right: r.right, top: r.top, bottom: r.bottom },
          overflow: n.scrollWidth > n.clientWidth, exampleVisible: !!example && getComputedStyle(example).display !== 'none',
          label: field.getAttribute('aria-label'), placeholder: field.getAttribute('placeholder') };
      });
      if (expected) {
        assert.equal(geometry.overflow, false, label + ' horizontal overflow');
        assert.ok(geometry.field.left >= 0 && geometry.field.right <= viewport.width);
        assert.equal(geometry.exampleVisible, true);
      }
      await name.fill('Minh Cảng');
      if (flow === 'legacy') await page.locator('#outEntry [name=terms]').check();
      await year.fill('17'); await play.click();
      const message = await error.textContent();
      const focused = await year.evaluate(n => document.activeElement === n);
      if (expected) {
        assert.equal(message, lang === 'vi' ? 'Bạn hãy nhập NĂM SINH (ví dụ 2005), không phải tuổi.' : 'Please enter the YEAR you were born (e.g. 2005), not your age.');
        assert.equal(focused, true, label + ' correction focus');
        await name.click(); await play.click();
        assert.equal(await year.evaluate(n => document.activeElement === n), true, label + ' repeated correction focus');
      } else assert.doesNotMatch(message, /không phải tuổi|not your age/);
      assert.equal(await name.inputValue(), 'Minh Cảng');
      assert.equal(log.requests.filter(r => r.path.endsWith('/supabase/session')).length, 0, 'invalid age sends nothing');
      const hint = await photo('-17');
      await year.fill('2015'); await play.click();
      assert.match(await error.textContent(), lang === 'vi' ? /16 tuổi/ : /16\+/);
      assert.equal(log.requests.filter(r => r.path.endsWith('/supabase/session')).length, 0);
      await year.fill('2005'); await play.click();
      if (flow === 'legacy') await page.locator('#outEntry').waitFor({ state: 'detached' });
      else await page.waitForFunction(() => window.__hpEntry?.phase === 'waiting-build');
      const requests = log.requests.filter(r => r.path.endsWith('/supabase/session'));
      assert.equal(requests.length, 1); assert.equal(requests[0].declaration.birthYear, 2005);
      const next = await photo('-2005');
      assert.deepEqual(errors, [], label + ' page errors');
      rows.push({ label, gpu, viewport, lang, flow, geometry, message, focused, declaration: requests[0].declaration,
        screenshots: [initial, hint, next, ...(consentPhoto ? [consentPhoto] : [])], pageErrors: errors });
      fs.writeFileSync(path.join(out, phase + '-receipts.json'), JSON.stringify(rows, null, 2) + '\n');
      console.log('PASS ' + label);
    } finally {
      await context.close(); await Promise.allSettled(held.map(done => done()));
    }
  }
  // The real server=off path uses the same field/guard and advances without identity calls.
  if (expected) {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    try {
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await fixtures(page);
      await page.goto(server.origin + '/index.html?quality=lite&entry2=1&server=off', { waitUntil: 'domcontentloaded' });
      await page.evaluate(async () => {
        window.__year1Offline = { entered: false };
        document.addEventListener('phocang:entered', () => { window.__year1Offline.entered = true; });
        const { openEntry } = await import('./js/entry_v2.js');
        openEntry({ lang: 'vi', startBuild() {} });
      });
      await page.waitForFunction(() => window.__hpEntry?.state === 'solo');
      await page.locator('#entryV2Year').fill('17'); await page.locator('#entryV2Play').click();
      assert.match(await page.locator('#entryV2YearError').textContent(), /không phải tuổi/);
      await page.screenshot({ path: path.join(out, 'after-v2-server-off-17.jpg'), type: 'jpeg', quality: 85 });
      await page.locator('#entryV2Year').fill('2005'); await page.locator('#entryV2Play').click();
      await page.waitForFunction(() => window.__year1Offline.entered && window.__hpEntry?.phase === 'waiting-build');
      await page.screenshot({ path: path.join(out, 'after-v2-server-off-2005.jpg'), type: 'jpeg', quality: 85 });
      assert.deepEqual(errors, []);
      fs.writeFileSync(path.join(out, 'server-off.json'), JSON.stringify({ ...await page.evaluate(() => window.__year1Offline), pageErrors: errors }, null, 2) + '\n');
    } finally { await context.close(); }
  }
} finally {
  await browser?.close(); await server?.close(); release();
}
