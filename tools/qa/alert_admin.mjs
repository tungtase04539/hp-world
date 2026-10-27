// Disposable real admin browser acceptance; no inherited credentials or remote requests.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { PW_URL } from './pw.mjs';
import { fork } from 'node:child_process';
import { ALERT_CATALOG } from '../../server/src/alert-catalog.js';
import { createOutageRecorder } from '../../server/ops/alert-watchdog.mjs';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hp-alert-browser-'));
const out = process.env.ALERT_QA_OUT || 'C:/Users/Admin/hp-world-work/phaseD/qa/alert-admin-browser';
fs.mkdirSync(out, { recursive: true });
const overrides = { DATA_DIR: dir, PGLITE_DIR: path.join(dir, 'db'), ADMIN_TOKEN: crypto.randomBytes(24).toString('hex'), OPS_ALERT_LOG: path.join(dir, 'ops.jsonl') };
let s, browser;
let checks = 0;
const errors = [];
const until = async probe => { const end = Date.now() + 10000; while (!await probe()) { assert.ok(Date.now() < end, 'UI update timeout'); await new Promise(resolve => setTimeout(resolve, 50)); } };
const check = (ok, message) => { assert.ok(ok, message); checks++; };
async function startFixture(seed) {
  const child = fork(new URL('./alert_admin_server.mjs', import.meta.url), [], { silent: true, windowsHide: true });
  const stop = async () => {
    if (child.exitCode !== null) return;
    await new Promise(resolve => {
      const timeout = setTimeout(() => child.kill(), 10000);
      child.once('exit', () => { clearTimeout(timeout); resolve(); });
      child.send({ type: 'stop' });
    });
  };
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Fixture startup timed out')), 30000);
      child.once('message', message => { clearTimeout(timeout); message.type === 'ready' ? resolve() : reject(new Error('Fixture failed')); });
      child.once('error', reject);
      child.once('exit', code => { clearTimeout(timeout); reject(new Error('Fixture exited: ' + code)); });
      child.send({ type: 'start', overrides, seed });
    });
    return { admin: `http://127.0.0.1:${Number(process.env.ALERT_QA_PORT_BASE||12282)+1}`, stop };
  } catch (error) { await stop(); throw error; }
}
try {
  s = await startFixture(true);
  let clock = Date.now() - 120000;
  const recorder = createOutageRecorder(overrides.OPS_ALERT_LOG, { now: () => clock });
  recorder.observe('health', false); recorder.observe('tunnel', false);
  clock += 120000; recorder.observe('health', true); recorder.observe('tunnel', true);
  const { chromium } = await import(PW_URL);
  browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--disable-gpu', '--hpw-slot=igpu'] });
  let context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: 'Asia/Ho_Chi_Minh', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  let page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  const login = async () => {
    await page.goto(s.admin + '/admin', { waitUntil: 'domcontentloaded' });
    await page.locator('#tokenInput').fill(overrides.ADMIN_TOKEN);
    await page.locator('#loginForm button').click();
    await page.waitForSelector('#alertsOverview table');
  };
  const reload = async action => {
    const response = page.waitForResponse(r => r.url().includes('/admin/api/alerts?') && r.request().method() === 'GET');
    await action(); await response;
    await until(async () => await page.locator('#alertsOverview table').count() > 0 || (await page.locator('#alertsOverview').innerText()).includes('Chưa có cảnh báo.'));
  };
  await login();
  if(process.env.ALERT_QA_MODERATION==='1'){
    await page.locator('[data-tab=reports]').click();await page.waitForSelector('#reportList .report');
    check(await page.locator('#reportList .report').count()===3,'moderation queue seeded');
    const card=page.locator('#reportList .report').filter({has:page.locator('.meta a').filter({hasText:'TrucQA#0701'})}).first();
    check((await card.innerText()).includes('Nội dung giả lập để kiểm trực'),'server evidence rendered');
    const applied=page.waitForResponse(r=>/\/admin\/api\/reports\/\d+\/action$/.test(r.url())&&r.request().method()==='POST');
    await card.getByRole('button',{name:'Khoá chat 10 phút',exact:true}).click();check((await applied).ok(),'real moderation action');
    await page.locator('[data-tab=overview]').click();await page.locator('[data-tab=reports]').click();await page.waitForSelector('#reportList .report');
    await until(async()=>await page.locator('#reportList .report').count()<3);
    const pendingReports=page.locator('#reportList .report');
    check(await pendingReports.count()<3,'moderation action reduces pending queue');
    if(await pendingReports.count()){
      const dismissed=page.waitForResponse(r=>/\/admin\/api\/reports\/\d+\/action$/.test(r.url())&&r.request().method()==='POST');
      await pendingReports.first().getByRole('button',{name:'Bỏ qua',exact:true}).click();check((await dismissed).ok(),'dismiss report');
    } else check(true,'dismiss report (queue already empty)');
    await page.locator('#reportStatus').selectOption('actioned');await until(async()=>await page.locator('#reportList .report').count()>=1);
    await page.screenshot({path:path.join(out,'moderation.png'),fullPage:true});
    const audit=await page.evaluate(async()=>{const r=await fetch('/admin/api/audit');return {ok:r.ok,text:await r.text()};});
    check(audit.ok&&audit.text.includes('sanction'),'sanction audit exists');
    await page.locator('[data-tab=overview]').click();
  }
  for (const [kind, [, text, suggestion]] of Object.entries(ALERT_CATALOG)) {
    check(await page.locator('#alertsOverview').getByText(text, { exact: true }).count() > 0, 'visible category: ' + kind);
    check(await page.locator('#alertsOverview').getByText(suggestion, { exact: true }).count() > 0, 'visible next action: ' + kind);
  }
  check(!/PRIVATE|Alice|Bob|0901234567/.test(await page.locator('#alertsOverview').innerText()), 'no source personal text');
  check((await page.locator('#alertsCounts').innerText()).includes('Đỏ chưa xem:'), 'severity unread counts');
  check((await page.locator('#alertsOverview').innerText()).includes('Đã ngừng từ'), 'watchdog interval visible');
  check(!(await page.locator('#alertsOverview').innerText()).includes('chưa phục hồi'), 'recovery closes the original outage too');
  const backupText = ALERT_CATALOG.backup[1];
  let backup = page.locator('#alertsOverview tr').filter({ hasText: backupText });
  check(await backup.locator('td.num').innerText() === '2', 'repeats folded');
  const transition = async (button, note) => {
    const updated = page.waitForResponse(r => /\/admin\/api\/alerts\/\d+$/.test(r.url()) && r.request().method() === 'POST');
    page.once('dialog', d => d.accept(note));
    await backup.getByRole('button', { name: button, exact: true }).click();
    check((await updated).ok(), 'transition ' + button);
    await until(async () => (await page.locator('#alertsOverview').innerText()).includes(note));
  };
  await transition('Đã xem', 'Đã kiểm tra lịch');
  check((await backup.innerText()).includes('owner'), 'ack actor rendered');
  await transition('Đã xử lý', 'Đã sửa sao lưu');
  check((await backup.innerText()).includes('Đã xử lý: owner'), 'resolution actor/time rendered');
  await reload(() => page.locator('#alertsStatus').selectOption('resolved'));
  await until(async () => await page.locator('#alertsOverview tr').count() === 2);
  check(await page.locator('#alertsOverview tr').count() === 2, 'status filter');
  await reload(() => page.locator('#alertsStatus').selectOption(''));
  await reload(() => page.locator('#alertsSeverity').selectOption('warning'));
  await until(async () => !(await page.locator('#alertsOverview').innerText()).includes('CSDL hoặc'));
  check(!(await page.locator('#alertsOverview').innerText()).includes(backupText), 'severity filter');
  await reload(() => page.locator('#alertsSeverity').selectOption(''));
  await reload(() => page.locator('#alertsDay').fill('2000-01-01'));
  await until(async () => (await page.locator('#alertsOverview').innerText()).includes('Chưa có cảnh báo.'));
  check(!(await page.locator('#alertsOverview table').count()), 'day filter empty');
  await reload(() => page.locator('#alertsDay').fill(''));
  await page.waitForSelector('#alertsOverview table');
  await page.screenshot({ path: path.join(out, 'desktop.png'), fullPage: true });
  await context.close();
  await s.stop(); s = null;
  s = await startFixture(false);
  check((await fetch(s.admin + '/admin', { signal: AbortSignal.timeout(5000) })).ok, 'HTTP available after restart');
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, timezoneId: 'Asia/Ho_Chi_Minh', serviceWorkers: 'block' });
  await context.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
  page = await context.newPage(); page.on('pageerror', e => errors.push(e.message));
  await login();
  backup = page.locator('#alertsOverview tr').filter({ hasText: backupText });
  check((await backup.innerText()).includes('Đã sửa sao lưu'), 'note persists after real server/DB restart');
  check((await backup.innerText()).includes('đã xử lý'), 'status persists after restart');
  if(process.env.ALERT_QA_MODERATION==='1'){
    await page.locator('[data-tab=reports]').click();await page.locator('#reportStatus').selectOption('actioned');
    await until(async()=>await page.locator('#reportList .report').count()>=1);check(true,'moderation survives process/DB restart');
    await page.screenshot({path:path.join(out,'moderation-restart.png'),fullPage:true});await page.locator('[data-tab=overview]').click();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  check(await page.locator('#alertsCounts').isVisible(), 'mobile counts visible');
  await page.screenshot({ path: path.join(out, 'mobile.png'), fullPage: true });
  check(errors.length === 0, 'no browser JS errors');
  const report = { checks, errors, ports: [Number(process.env.ALERT_QA_PORT_BASE||12282),Number(process.env.ALERT_QA_PORT_BASE||12282)+1], categories: Object.keys(ALERT_CATALOG).length, restart: true, externalRequests: false };
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  await browser?.close(); await s?.stop(); fs.rmSync(dir, { recursive: true, force: true });
}
