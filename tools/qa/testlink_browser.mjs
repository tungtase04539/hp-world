import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import { PW_URL } from './pw.mjs';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
const out = process.env.TESTLINK_OUT || 'C:/Users/Admin/hp-world-work/phaseD/rel/testlink-evidence';
fs.mkdirSync(out, { recursive: true });
const software = process.env.TESTLINK_SOFTWARE === '1';
const result = { started: new Date().toISOString(), realGuestEntry: true, graphics: software ? 'SwiftShader CPU (functional only)' : 'GPU under gpulock', clients: [] };
const release = software ? () => {} : await acquireGpu('hp-testlink three real guest browsers');
let browser;
const pages = [];
const save = () => fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify(result, null, 2));
try {
  const { chromium } = await import(PW_URL);
  browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: [...(software ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs()]), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
  for (let i = 0; i < 3; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
    const p = await context.newPage(); pages.push(p);
    const row = { client: i + 1, errors: [], forbiddenRequests: [], httpErrors: [] }; result.clients.push(row);
    p.on('pageerror', e => row.errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') row.errors.push(m.text().slice(0, 200)); });
    p.on('request', r => { if (new URL(r.url()).hostname.endsWith('.supabase.co')) row.forbiddenRequests.push(new URL(r.url()).pathname); });
    p.on('response', r => { if (r.status() >= 400) row.httpErrors.push({ path: new URL(r.url()).pathname, status: r.status() }); });
    await p.goto('http://127.0.0.1:12040/?quality=lite&assetsrc=pages&server=ws%3A%2F%2F127.0.0.1%3A12041', { timeout: 120000 });
    await p.locator('#brandPlay').click();
    const suffix = Array.from({ length: 6 }, () => String.fromCharCode(97 + Math.floor(Math.random() * 26))).join('');
    await p.locator('.pc-entry input[name=nickname]').fill('Khach ' + suffix);
    await p.locator('.pc-entry input[name=year]').fill('1990');
    await p.locator('.pc-entry input[name=terms]').check();
    await p.locator('.pc-entry button[type=submit]').click();
    console.log('Submitted guest ' + (i + 1));
    await p.waitForFunction(() => !!window.__hp, null, { timeout: 120000 });
    await p.evaluate(() => { document.querySelector('#appearanceChoice [data-gender=male]')?.click(); document.querySelector('#startBtn')?.click(); });
    await p.waitForFunction(() => window.__hp?.net?.status().conn === 'live', null, { timeout: 60000 });
    console.log('Live guest ' + (i + 1));
    Object.assign(row, await p.evaluate(() => ({ tier: __hp.tier, gpu: __hp.gpu, status: __hp.net.status() })));
    await p.screenshot({ path: path.join(out, `guest-${i + 1}.png`) }); save();
  }
  for (let i = 0; i < pages.length; i++) {
    await pages[i].waitForFunction(() => __hp.net.players().length >= 2, null, { timeout: 30000 });
    result.clients[i].peers = await pages[i].evaluate(() => __hp.net.players().length);
  }
  assert.equal(await pages[0].evaluate(() => __hp.net.say('Xin chào!')), true);
  for (const p of pages.slice(1)) await p.waitForFunction(() => __hp.net.chatLines().some(l => l.text.includes('Xin chào!')), null, { timeout: 15000 });
  result.nearbyChat = { sent: true, receivers: 2 };
  for (const [i, p] of pages.entries()) {
    await p.evaluate(async () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); (await import('./js/phone/registry.js')).openPhone('map'); });
    await p.waitForFunction(() => document.querySelector('#phone')?.classList.contains('open') || document.querySelector('#phone')?.getAttribute('aria-hidden') === 'false' || document.querySelector('#phone')?.offsetHeight > 100);
    result.clients[i].phone = true;
    await p.screenshot({ path: path.join(out, `phone-${i + 1}.png`) });
  }
  await pages[0].reload();
  await pages[0].locator('#brandPlay').click();
  await pages[0].waitForFunction(() => !!window.__hp, null, { timeout: 120000 });
  await pages[0].evaluate(() => document.querySelector('#startBtn')?.click());
  await pages[0].waitForFunction(() => window.__hp?.net?.status().conn === 'live', null, { timeout: 60000 });
  result.reloadGuest = true;
  for (const row of result.clients) { assert.deepEqual(row.errors, []); assert.deepEqual(row.forbiddenRequests, []); }
  result.status = 'PASS';
} catch (e) {
  result.status = 'FAIL'; result.failure = e.stack; process.exitCode = 1;
  for (const [i, p] of pages.entries()) {
    result.clients[i].body = await p.locator('body').innerText().catch(() => '');
    await p.screenshot({ path: path.join(out, `failure-${i + 1}.png`) }).catch(() => {});
  }
} finally { save(); await browser?.close(); release(); }
console.log(JSON.stringify(result));
