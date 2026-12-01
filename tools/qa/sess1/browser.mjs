// Run with tools/qa/gpulock.mjs run -- node tools/qa/sess1/browser.mjs <evidence-dir> [--base].
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { guest } from '../../../server/test/core_util.mjs';
import { bootTestServer } from '../../../server/test/helpers/client.mjs';
import { PW_URL } from '../pw.mjs';
const { chromium } = await import(PW_URL);
const root = fileURLToPath(new URL('../../../', import.meta.url)), out = path.resolve(process.argv[2]);
const base = process.argv.includes('--base'), label = base ? 'before' : 'after';
const sourceFiles = new Set(['js/net/session.js', 'js/net/net.js', 'js/ui3/update_notice.js', 'js/entry.js']);
fs.mkdirSync(out, { recursive: true });
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sess1-browser-'));
const core = await bootTestServer({ INVITE_REQUIRED: 'false', DATA_DIR: temp });
let hold = false, held = null, version = 0, fallback = false, requests = 0, reuses = 0;
const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/seed') {
      const body = await guest(core, 'Binh'); response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(body)); return;
    }
    if (url.pathname === '/version.json') { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify({ sha: (++version < 2 ? 'a' : 'b').repeat(40) })); return; }
    if (url.pathname.startsWith('/api/')) {
      const route = url.pathname.slice(4), chunks = []; for await (const chunk of request) chunks.push(chunk);
      if (route === '/v1/join' && fallback) { response.writeHead(503, { 'content-type': 'application/json' }); response.end('{"error":"unavailable"}'); return; }
      if (route === '/v1/auth/refresh') requests++;
      const result = await fetch(core.game + route, { method: request.method, headers: { 'content-type': 'application/json' }, ...(request.method !== 'GET' ? { body: Buffer.concat(chunks) } : {}) });
      const body = await result.text();
      if (route === '/v1/auth/refresh' && result.status === 401 && JSON.parse(body).error === 'refresh_reused') reuses++;
      const send = () => { if (!response.destroyed) { response.writeHead(result.status, { 'content-type': 'application/json' }); response.end(body); } };
      if (hold && route === '/v1/auth/refresh') { hold = false; held = { send, drop: () => response.destroy() }; } else send();
      return;
    }
    if (url.pathname === '/favicon.ico') { response.writeHead(204); response.end(); return; }
    const relative = url.pathname === '/' ? 'tools/qa/sess1/browser.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.resolve(root, relative);
    if (!file.startsWith(root) || !/^(?:js|lib|content|css|assets|tools\/qa\/sess1)\//.test(relative)) { response.writeHead(404); response.end(); return; }
    const bytes = base && sourceFiles.has(relative)
      ? execFileSync('git', ['show', '168f87c1f039cb636d25ac9610764a0e0a279aed:' + relative], { cwd: root, timeout: 15000 }) : fs.readFileSync(file);
    const type = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }[path.extname(file)] || 'application/octet-stream';
    response.writeHead(200, { 'content-type': type }); response.end(bytes);
  } catch { response.writeHead(500); response.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port, errors = [], result = { base, scenarios: {}, pageErrors: errors };
let browser;
const waitHeld = async () => { for (let i = 0; i < 500 && !held; i++) await new Promise(resolve => setTimeout(resolve, 10)); assert.ok(held, 'local rotation reached delayed response'); };
try {
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true,
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  async function context() {
    const context = await browser.newContext({ viewport: { width: 1050, height: 700 }, serviceWorkers: 'block' });
    await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
    return context;
  }
  async function page(context, kind = 'session') {
    const page = await context.newPage();
    await page.goto(origin + '/?qa=1&updateNoticePollMs=250&case=' + kind);
    await page.waitForFunction(() => window.ready, null, { timeout: 20000 });
    result.renderer ??= await page.evaluate(() => window.renderer);
    assert.match(result.renderer, /Metal|Apple/); assert.doesNotMatch(result.renderer, /SwiftShader/i);
    return page;
  }
  const concurrent = await context(), a = await page(concurrent), b = await page(concurrent);
  const start = requests; hold = true; held = null;
  const first = a.evaluate(() => window.session.refresh().then(r => ({ ok: r.ok, error: r.error })));
  await waitHeld();
  const second = b.evaluate(() => window.session.refresh().then(r => ({ ok: r.ok, error: r.error })));
  await new Promise(resolve => setTimeout(resolve, 100)); held.send(); held = null;
  const values = await Promise.all([first, second]); assert.ok(values.every(value => value.ok));
  result.scenarios.twoTabs = { requests: requests - start, ok: true };
  if (!base) assert.equal(requests - start, 1);
  await concurrent.close();

  const navigation = await context(), nav = await page(navigation); hold = true; held = null;
  const pending = nav.evaluate(() => window.session.refresh()).catch(() => null);
  await waitHeld(); await nav.reload(); await nav.waitForFunction(() => window.ready);
  held.drop(); held = null; await pending;
  await core.app.db.query("UPDATE refresh_tokens SET revoked_at=now()-interval '61 seconds' WHERE revoked_at IS NOT NULL");
  const previousReuses = reuses;
  const resumed = await nav.evaluate(() => window.session.refresh().then(r => ({ ok: r.ok, error: r.error })));
  result.scenarios.reloadLostResponse = { revocations: reuses - previousReuses, result: resumed };
  assert.equal(reuses - previousReuses, base ? 1 : 0);
  await navigation.close();

  const update = await context(); version = 0;
  const u = await page(update); await u.waitForSelector('[data-update-reload]', { state: 'visible' });
  hold = true; held = null; let navigations = 0; u.on('framenavigated', frame => { if (frame === u.mainFrame()) navigations++; });
  const rotation = u.evaluate(() => window.session.refresh()).catch(() => null); await waitHeld();
  await u.click('[data-update-reload]'); await new Promise(resolve => setTimeout(resolve, 150));
  result.scenarios.updateReload = { navigationsBeforeReply: navigations };
  if (!base) assert.equal(navigations, 0);
  held.send(); held = null; await rotation;
  await u.waitForFunction(() => window.ready); await new Promise(resolve => setTimeout(resolve, 150));
  result.scenarios.updateReload.pendingAfterReload = await u.evaluate(() => window.hasPending());
  if (!base) assert.equal(result.scenarios.updateReload.pendingAfterReload, false);
  await update.close();

  const online = await context(), o = await page(online), oldRequests = requests;
  await online.setOffline(true);
  const offline = await o.evaluate(() => window.session.refresh().then(r => ({ ok: r.ok, error: r.error })));
  await online.setOffline(false);
  const returned = await o.evaluate(() => window.session.refresh().then(r => ({ ok: r.ok, error: r.error })));
  result.scenarios.offlineOnline = { offline: offline.error, recovered: returned.ok, requests: requests - oldRequests };
  assert.equal(returned.ok, true); await online.close();

  fallback = true;
  const notice = await context(), n = await page(notice, 'fallback');
  await n.click('#startBtn'); await n.waitForFunction(() => window.net?.qa?.status().conn === 'lost');
  await new Promise(resolve => setTimeout(resolve, 150));
  result.scenarios.fallback = { noticeVisible: await n.locator('#toast').isVisible(), connection: await n.evaluate(() => window.net.qa.status().conn) };
  assert.equal(result.scenarios.fallback.noticeVisible, !base);
  await n.screenshot({ path: path.join(out, label + '-fallback-desktop.png') });
  await n.setViewportSize({ width: 390, height: 844 }); await n.screenshot({ path: path.join(out, label + '-fallback-mobile.png') });
  await notice.close(); assert.deepEqual(errors, []);
} finally {
  held?.drop(); await browser?.close(); server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); await core.app.stop();
  fs.rmSync(temp, { recursive: true, force: true });
  fs.writeFileSync(path.join(out, label + '-browser.json'), JSON.stringify(result, null, 2));
}
console.log(JSON.stringify(result));
