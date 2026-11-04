import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fork } from 'node:child_process';
import { PW_URL } from './pw.mjs';
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-anticheat-admin-'));
const out = process.env.ANTICHEAT_ADMIN_OUT || 'C:/Users/Admin/hp-world-work/phaseD/qa/anticheat-admin';
fs.mkdirSync(out, { recursive: true });
const token = crypto.randomBytes(24).toString('hex'), errors = [];
const child = fork(new URL('./anticheat_admin_server.mjs', import.meta.url), [], { silent: true, windowsHide: true });
let browser, checks = 0;
const message = expected => new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(Error('Fixture response timeout')), 30000);
  const listener = value => { if (value.type === expected || value.type === 'failed') { clearTimeout(timeout); child.off('message', listener); value.type === 'failed' ? reject(Error(value.error)) : resolve(value); } };
  child.on('message', listener);
});
try {
  const ready = message('ready');
  child.send({ type: 'start', overrides: { DATA_DIR: scratch, ADMIN_TOKEN: token } });
  const fixture = await ready, admin = 'http://127.0.0.1:12461';
  const denied = await fetch(admin + '/admin/api/anticheat/suspects'); assert.equal(denied.status, 401); checks++;
  const { chromium } = await import(PW_URL);
  const box = process.env.ANTICHEAT_BOX === '1' || (process.env.CHROME_PATH && !/^[A-Za-z]:/.test(process.env.CHROME_PATH));
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: box ? ['--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage'] : ['--disable-gpu', '--hpw-slot=igpu'], ...(box ? { chromiumSandbox: false } : {}) });
  const context = await browser.newContext({ viewport: box ? { width: 960, height: 540 } : { width: 1440, height: 1100 }, serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  const page = await context.newPage(); page.on('pageerror', error => errors.push(error.message));
  await page.goto(admin + '/admin'); await page.locator('#tokenInput').fill(token); await page.locator('#loginForm button').click();
  await page.locator('[data-tab="anticheat"]').click();
  await page.locator('#anticheatList .prow').first().click();
  const deadline = Date.now()+10000;
  while (!(await page.locator('#anticheatTrailStatus').innerText()).includes('40 mẫu')) { assert.ok(Date.now()<deadline,'historical trace load timeout'); await new Promise(resolve=>setTimeout(resolve,50)); }
  assert.match(await page.locator('#anticheatDetail').innerText(), /hack/); checks++;
  assert.match(await page.locator('#anticheatTimeline').innerText(), /quest3:claim/); checks++;
  assert.match(await page.locator('#anticheatTimeline').innerText(), /speed/); checks++;
  assert.equal(await page.locator('#anticheatMap').evaluate(canvas => {
    const bytes = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    let blue = 0; for (let i=0;i<bytes.length;i+=4) if(bytes[i]===72&&bytes[i+1]===186&&bytes[i+2]===255)blue++;
    return blue>10;
  }), true); checks++;
  const range = await page.evaluate(async id => (await fetch('/admin/api/anticheat/accounts/'+id+'/trail?from=2000-01-01&to=2026-01-01')).status, fixture.id);
  assert.equal(range,400); checks++;
  await page.screenshot({ path: path.join(out,'admin-trail.png'), fullPage: true });
  page.once('dialog', dialog => dialog.accept());
  const sanction = page.waitForResponse(r => r.url().endsWith('/sanction') && r.request().method()==='POST');
  await page.getByRole('button', { name: 'Cấm 7 ngày', exact: true }).click(); assert.equal((await sanction).status(),200); checks++;
  const inspected = message('inspected'); child.send({ type:'inspect' }); const state = await inspected;
  assert.ok(state.sanctions.some(s=>s.kind==='ban')); assert.ok(state.audit.some(a=>a.action==='anticheat_sanction')); checks+=2;
  await page.route('**/admin/api/anticheat/suspects?*',async route=>{
    const response=await route.fetch(), data=await response.json();
    await route.fulfill({response,json:{...data,enabled:false}});
  });
  await page.locator('#anticheatRefresh').click();
  await page.getByText('Đang tắt thu thập; vẫn có thể xem bằng chứng đã lưu.',{exact:true}).waitFor();
  assert.equal(await page.locator('#anticheatList .prow').count(),1);checks++;
  assert.deepEqual(errors,[]); checks++;
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({status:'PASS',checks,errors,scope:'Real Chrome/admin API, synthetic local evidence, durable gzip history, authenticated sanction/audit. No live Supabase.'},null,2));
  console.log(JSON.stringify({status:'PASS',checks,errors}));
} catch(error) { fs.writeFileSync(path.join(out,'result.json'),JSON.stringify({status:'FAIL',error:error.stack,checks,errors},null,2)); throw error; }
finally {
  await browser?.close();
  if(child.exitCode===null) await new Promise(resolve=>{const timeout=setTimeout(()=>child.kill(),10000);child.once('exit',()=>{clearTimeout(timeout);resolve();});child.send({type:'stop'});});
  assert.equal(path.dirname(scratch),os.tmpdir()); fs.rmSync(scratch,{recursive:true,force:true});
}
