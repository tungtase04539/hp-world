// D6 browser smoke + network measurements. Uses configurable D6_PORT (default 9821), closes it in finally.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { chromium, devices } from 'playwright-core';
import { gpuChromeArgs } from './gpulock.mjs';

const root = resolve(import.meta.dirname, '../..');
const port = Number(process.env.D6_PORT || 9821);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.avif': 'image/avif', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
let cacheFixtureHits = 0;
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, `http://127.0.0.1:${port}`).pathname);
    if (pathname === '/d6-test.glb') { cacheFixtureHits++; res.writeHead(200, { 'Content-Type': 'model/gltf-binary', 'Cache-Control': 'no-store' }); res.end('d6-cache-fixture'); return; }
    const path = resolve(root, '.' + pathname);
    if (path !== root && !path.startsWith(root + sep)) throw new Error('Forbidden');
    const file = (await stat(path)).isDirectory() ? resolve(path, 'index.html') : path;
    const bytes = await readFile(file);
    res.writeHead(200, { 'Content-Type': (mime[extname(file)] || 'application/octet-stream') + (['.html', '.js', '.mjs', '.css', '.json', '.svg'].includes(extname(file)) ? '; charset=utf-8' : ''), 'Content-Length': bytes.length });
    res.end(bytes);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((ok, fail) => server.once('error', fail).listen(port, '127.0.0.1', ok));
let browser;
const results = [];
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs()] });
  for (const profile of (process.argv.includes('--cache') ? [
    { name: 'cache', context: { viewport: { width: 800, height: 600 } }, down: 50e6 / 8, latency: 20, cpu: 1 },
  ] : process.argv.includes('--shadows') ? [
    { name: 'shadow-restore', context: { viewport: { width: 1365, height: 768 } }, down: 50e6 / 8, latency: 20, cpu: 1 },
  ] : process.argv.includes('--phone') ? [
    { name: 'phone-controls', context: devices['Pixel 5'], down: 50e6 / 8, latency: 20, cpu: 1 },
  ] : process.argv.includes('--game') ? [
    { name: 'desktop-cable-game', context: { viewport: { width: 1365, height: 768 } }, down: 50e6 / 8, latency: 20, cpu: 1 },
    { name: 'android-4g-game', context: devices['Pixel 5'], down: 4e6 / 8, latency: 150, cpu: 4 },
  ] : [
    { name: 'desktop-cable', context: { viewport: { width: 1365, height: 768 } }, down: 50e6 / 8, latency: 20, cpu: 1 },
    { name: 'android-4g', context: devices['Pixel 5'], down: 4e6 / 8, latency: 150, cpu: 4 },
    { name: 'iphone-viewport-4g', context: devices['iPhone 13'], down: 4e6 / 8, latency: 150, cpu: 4 },
  ])) {
    const context = await browser.newContext({ ...profile.context, serviceWorkers: 'allow' });
    if (process.argv.includes('--phone')) await context.addInitScript(() => localStorage.setItem('hp3d.appearance.v1', JSON.stringify({ gender: 'male' })));
    if (process.argv.includes('--shadows')) await context.addInitScript(() => localStorage.setItem('hp3d.graphics.v1', JSON.stringify({ shadows: false })));
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: profile.latency, downloadThroughput: profile.down, uploadThroughput: profile.down / 3 });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu });
    let bytes = 0, requests = 0;
    cdp.on('Network.loadingFinished', e => { bytes += e.encodedDataLength || 0; requests++; });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message.slice(0, 180)));
    const start = Date.now();
    await page.goto(`http://127.0.0.1:${port}/${process.argv.includes('--game') || process.argv.includes('--phone') || process.argv.includes('--shadows') ? process.argv.includes('--shadows') ? '?qa=1' : '?qa=1&quality=lite' : ''}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (process.argv.includes('--cache')) {
      const cache = await page.evaluate(async () => {
        await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
        const url = '/d6-test.glb?v=abcdef0';
        const first = await (await fetch(url)).text();
        const storage = await caches.open('hpworld-heavy-v3');
        for (let i = 0; i < 30 && !(await storage.match(url)); i++) await new Promise(resolve => setTimeout(resolve, 50));
        const second = await (await fetch(url)).text();
        return { controlled: !!navigator.serviceWorker.controller, first, second, caches: await caches.keys() };
      });
      if (!cache.controlled || cache.first !== 'd6-cache-fixture' || cache.second !== cache.first || !cache.caches.includes('hpworld-heavy-v3') || cacheFixtureHits !== 1) throw new Error('cache regression: ' + JSON.stringify({ cache, cacheFixtureHits }));
      results.push({ profile: profile.name, ...cache, serverHits: cacheFixtureHits, errors });
      await context.close();
      continue;
    }
    if (process.argv.includes('--game') || process.argv.includes('--phone') || process.argv.includes('--shadows')) {
      let ready = false;
      try { await page.waitForFunction(() => !document.getElementById('startBtn')?.classList.contains('loading'), null, { timeout: 120000 }); ready = true; } catch { /* report timeout as partial result */ }
      if (process.argv.includes('--shadows') && !ready) throw new Error('shadow restore: world did not finish booting');
      if (process.argv.includes('--shadows') && ready) {
        const shadow = await page.evaluate(() => {
          const hp = window.__hp;
          const count = (root) => { let n = 0; root.traverse(o => { if (o.isMesh && o.castShadow) n++; }); return n; };
          const before = { tier: hp.tier, gpu: hp.gpu, enabled: hp.renderer.shadowMap.enabled, worldCasters: count(hp.scene), playerCasters: count(hp.player.group) };
          document.querySelector('[data-graphics="shadows"]').checked = true;
          document.querySelector('[data-graphics="shadows"]').dispatchEvent(new Event('change', { bubbles: true }));
          const after = { enabled: hp.renderer.shadowMap.enabled, worldCasters: count(hp.scene), playerCasters: count(hp.player.group) };
          return { before, after };
        });
        if (errors.length || shadow.before.tier < 2 || shadow.before.enabled || !shadow.after.enabled || shadow.after.worldCasters <= shadow.after.playerCasters || shadow.after.playerCasters === 0 || shadow.before.worldCasters !== shadow.after.worldCasters) throw new Error('shadow restore regression: ' + JSON.stringify({ shadow, errors }));
        results.push({ profile: profile.name, ready, shadow, errors: errors.slice(0, 5) });
      } else if (process.argv.includes('--phone') && ready) {
        await page.evaluate(() => {
          document.querySelector('#appearanceChoice [data-gender="male"]')?.click();
          document.getElementById('startBtn').click();
        });
        await page.waitForFunction(() => document.getElementById('titleScreen').classList.contains('hidden'), null, { timeout: 10000 });
        const phone = page.locator('#devicePhoneButton');
        await phone.waitFor({ timeout: 5000 });
        await page.evaluate(() => document.querySelectorAll('dialog.demo-dialog[open]').forEach(d => d.close()));
        const dismiss = page.locator('#rotateDismiss');
        if (await dismiss.isVisible()) await dismiss.click();
        await phone.click();
        const dialogOpen = await page.locator('#devicePhoneDialog').evaluate(el => el.open);
        const actionCount = await page.locator('#devicePhoneDialog .device-phone-actions button').count();
        const solo = await page.evaluate(async () => (await import('/js/solo.js')).PUBLIC_SOLO);
        assert.equal(dialogOpen, true);
        assert.equal(actionCount, solo ? 4 : 5);
        assert.equal(await page.getByRole('button', { name: /Feedback/ }).count(), solo ? 0 : 1);
        await page.locator('#devicePhoneDialog .device-phone-actions button').last().click();
        await page.setViewportSize({ width: 844, height: 390 });
        const landscape = await phone.evaluate(el => { const r = el.getBoundingClientRect(); return { width: innerWidth, height: innerHeight, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight }; });
        results.push({ profile: profile.name, ready, dialogOpen, actionCount, landscape, elapsedMs: Date.now() - start, errors: errors.slice(0, 5) });
      } else results.push({ profile: profile.name, ready, elapsedMs: Date.now() - start, bytes, requests, errors: errors.slice(0, 5), boot: await page.locator('#bootTxt').textContent().catch(() => null), preload: await page.locator('#preloadTxt').textContent().catch(() => null) });
      await context.close();
      continue;
    }
    await page.waitForFunction(() => document.querySelector('[data-brand="intro"]')?.textContent?.length > 0);
    const brandMs = Date.now() - start;
    await page.evaluate(() => document.getElementById('settingsDialog').showModal());
    const controls = await page.locator('#graphicsSettings [data-graphics]').count();
    await page.locator('[data-graphics="battery"]').check();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('hp3d.graphics.v1')).battery);
    await page.locator('#settingsClose').click();
    const webgl = await page.evaluate(() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      return gl ? { api: gl instanceof WebGL2RenderingContext ? 'WebGL2' : 'WebGL1', renderer: String(gl.getParameter(gl.RENDERER)) } : null;
    });
    const device = await page.evaluate(async () => { const d = await import('/js/device.js'); return { tier: d.TIER, gpu: d.GPU_NAME, touch: d.HAS_TOUCH }; });
    results.push({ profile: profile.name, brandMs, bytes, requests, controls, stored, webgl, device, errors, viewport: await page.evaluate(() => ({ width: innerWidth, height: innerHeight, safeTop: getComputedStyle(document.documentElement).getPropertyValue('--sa-top') })) });
    await context.close();
  }
  for (const r of results) { assert.equal(r.errors.length, 0, JSON.stringify(r)); if ('ready' in r) assert.ok(r.ready, JSON.stringify(r)); }
  process.stdout.write(JSON.stringify(results, null, 2) + '\n');
} finally {
  await browser?.close();
  await new Promise(resolve => server.close(resolve));
}
