// Functional browser probe: actual net/session/worker + disposable in-memory game server.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { startServer } from '../../server/src/main.js';
import { testConfig } from '../../server/test/helpers/client.mjs';
import { guest } from '../../server/test/core_util.mjs';
import { nullLogger } from '../../server/src/log.js';
import { PW_URL } from './pw.mjs';
import { gpuChromeArgs } from './gpulock.mjs';
import { KICK_REASON } from '../../js/shared/protocol.js';
import { readAsset } from './ld_queue_assets.mjs';

const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const out = process.env.LD_QUEUE_EVIDENCE || 'C:/Users/Admin/hp-world-work/phaseD/ld/evidence-queue';
await fs.mkdir(out, { recursive: true });
const origin = 'http://127.0.0.1:9940', api = 'http://127.0.0.1:9941';
const results = { scope: 'functional, no performance certification', steps: [], jsErrors: [], resourceErrors: [] };
const { chromium } = await import(PW_URL);
let app, browser, staticServer;
let cleaning;
function cleanup() {
  return cleaning ||= (async () => {
    await browser?.close();
    if (staticServer) await new Promise(r => staticServer.close(r));
    await app?.stop();
    await fs.writeFile(path.join(out, 'browser.json'), JSON.stringify(results, null, 2));
  })();
}
for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { cleanup().finally(() => process.exit(130)); });
const html = `<!doctype html><html lang="vi"><meta charset="utf-8"><link rel="stylesheet" href="/css/style.css"><link rel="stylesheet" href="/css/uikit.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script><body><section id="titleScreen"><button id="startBtn">Vào phố</button></section><div id="topRight"><button id="btnMoto"></button></div><div id="hud"></div><script type="module">
import {createNet} from '/js/net/net.js'; import {t,tf,onLangChange,setLang} from '/js/i18n.js';
window.queueNet=createNet({cfg:{http:'${api}',origin:'${api}',ws:'ws://127.0.0.1:9941/play',label:'local queue QA',untrusted:false},tier:0,i18n:{t,tf,onLangChange},ui:{toast(){},banner(){},registerModal(){},isAnyModalOpen(){return false}},input:{input:{isTouch:false},releaseKeys(){},onChatKey(){}}}); window.queueLang=setLang;
</script></body></html>`;
const mime = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.html': 'text/html', '.wasm': 'application/wasm' };
async function serve(req, res) {
  if (req.url === '/ld-queue') { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(html); return; }
  try {
    const name = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, origin).pathname));
    if (!name.startsWith(root + path.sep)) throw Error('outside');
    let bytes;
    try { bytes = await fs.readFile(name); }
    catch (e) {
      const relative = path.relative(root, name);
      if (!/^assets(?:_lite)?[\\/]/.test(relative)) throw e;
      bytes = await readAsset(path.join(out, 'pages', relative));
    }
    res.setHeader('content-type', mime[path.extname(name)] || 'application/octet-stream'); res.end(bytes);
  } catch { res.statusCode = 404; res.end(); }
}
async function step(name, fn) { await fn(); results.steps.push(name); console.log('PASS', name); }
try {
  const config = testConfig({ CAPACITY: '2', INVITE_REQUIRED: 'false', ALLOWED_ORIGINS: origin, GAME_PORT: '9941', PUBLIC_WS_URL: 'ws://127.0.0.1:9941/play', TRANSPORT: 'ws' });
  app = await startServer({ config, log: nullLogger, ports: { game: 9941, admin: 9942 } });
  staticServer = http.createServer((req, res) => { serve(req, res).catch(() => { res.statusCode = 500; res.end(); }); });
  await new Promise((resolve, reject) => { staticServer.once('error', reject); staticServer.listen(9940, '127.0.0.1', resolve); });
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
    args: ['--use-angle=d3d11', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', ...gpuChromeArgs()] });
  const clients = [];
  for (const nickname of ['QueueAlpha', 'QueueBravo', 'QueueCharlie']) {
    const auth = await guest({ game: api }, nickname);
    const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
    await ctx.addInitScript(({ api, auth }) => { if (!localStorage.getItem('hp3d.mp.v1')) localStorage.setItem('hp3d.mp.v1', JSON.stringify({ [api]: { refreshToken: auth.refreshToken, account: auth.account } })); }, { api, auth });
    const page = await ctx.newPage(); page.on('pageerror', e => results.jsErrors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') results.resourceErrors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) results.resourceErrors.push(r.status() + ' ' + r.url()); });
    await page.goto(origin + '/ld-queue'); await page.waitForFunction(() => window.queueNet);
    await page.click('#startBtn');
    clients.push({ ctx, page, auth });
  }
  const [a, b, c] = clients;
  await step('two live clients and third queued at capacity 2', async () => {
    await a.page.waitForFunction(() => queueNet.conn === 'live');
    await b.page.waitForFunction(() => queueNet.conn === 'live');
    await c.page.waitForFunction(() => queueNet.conn === 'queue');
    assert.match(await c.page.locator('#mpAdmission').innerText(), /ước lượng/);
    assert.equal(app.get('sessions').load(), 2);
    await c.page.screenshot({ path: path.join(out, 'queue-vi.png') });
    await c.page.evaluate(() => queueLang('en'));
    // The action relabels immediately; the estimate refreshes on the next poll.
    await c.page.waitForFunction(() => document.querySelector('#mpAdmission').textContent.includes('ETA is an estimate'), null, { timeout: 12000 });
    await c.page.screenshot({ path: path.join(out, 'queue-en.png') });
  });
  await step('queued client stops via keyboard, stays local, then re-enters FIFO', async () => {
    await c.page.focus('#mpLeaveQueue'); await c.page.keyboard.press('Enter');
    await c.page.waitForFunction(() => queueNet.mode === 'solo');
    assert.equal(await c.page.evaluate(() => queueNet.conn), 'off');
    await c.page.screenshot({ path: path.join(out, 'queue-local.png') });
    // QA-only rejoin is an existing hook; normal game entry is still the title action.
    await c.ctx.close();
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    // Refresh was rotated by session; keep the actually persisted store.
    const auth = await guest({ game: api }, 'QueueDelta');
    await ctx.addInitScript(({ api, auth }) => localStorage.setItem('hp3d.mp.v1', JSON.stringify({ [api]: { refreshToken: auth.refreshToken, account: auth.account } })), { api, auth });
    c.ctx = ctx; c.auth = auth; c.page = await ctx.newPage(); c.page.on('pageerror', e => results.jsErrors.push(e.message));
    await c.page.goto(origin + '/ld-queue'); await c.page.waitForFunction(() => window.queueNet); await c.page.tap('#startBtn');
    await c.page.waitForFunction(() => queueNet.conn === 'queue');
    await c.page.screenshot({ path: path.join(out, 'queue-touch.png') });
  });
  await step('disconnect/reconnect retains session ahead of waiters; no duplicate account', async () => {
    const previous = app.get('sessions').get(a.auth.account.id);
    const netId = previous.netId;
    await a.ctx.setOffline(true); previous.conn.close(1012, 'local QA reconnect');
    await a.page.waitForFunction(() => queueNet.conn !== 'live');
    await a.ctx.setOffline(false);
    await a.page.waitForFunction(() => queueNet.conn === 'live', null, { timeout: 20000 });
    assert.equal(app.get('sessions').get(a.auth.account.id).netId, netId);
    assert.equal(app.get('sessions').load(), 2);
    const tab = await a.ctx.newPage(); tab.on('pageerror', e => results.jsErrors.push(e.message));
    await tab.goto(origin + '/ld-queue'); await tab.waitForFunction(() => window.queueNet); await tab.click('#startBtn');
    await tab.waitForFunction(() => queueNet.conn === 'live');
    assert.equal(app.get('sessions').load(), 2);
    await tab.close();
  });
  await step('departing session frees a slot, stopped queue lease expires, next client is admitted', async () => {
    // Stop has no cancellation endpoint: abandoned entry expires after the existing 30s lease.
    app.get('sessions').kick(b.auth.account.id, KICK_REASON.ADMIN);
    await c.page.waitForFunction(() => queueNet.conn === 'live', null, { timeout: 45000 });
    assert.ok(app.get('queue').stats().load + app.get('queue').stats().reserved <= 2);
    await c.page.screenshot({ path: path.join(out, 'queue-admitted.png') });
  });
  assert.deepEqual(results.jsErrors, []);
} catch (e) { results.error = e.stack; process.exitCode = 1; console.error(e); }
finally {
  await cleanup();
}
