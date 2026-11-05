// Mandatory browser entry: CHROME_PATH must identify an installed Chrome/Chromium.
// Usage: node tools/qa/g9_phone.mjs [evidence-directory]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';

const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
export function requireChromePath() {
  const chrome = process.env.CHROME_PATH?.trim();
  if (!chrome) throw Error('G9 phone smoke requires CHROME_PATH pointing to an installed Chrome/Chromium executable.');
  if (!path.isAbsolute(chrome) || !fs.statSync(chrome, {throwIfNoEntry: false})?.isFile()) {
    throw Error('G9 phone smoke: CHROME_PATH must be an absolute path to a Chrome/Chromium executable.');
  }
  fs.accessSync(chrome, fs.constants.X_OK);
  return chrome;
}

// Audit every rendered text node in the app, including scroll content and disabled
// controls. Composite ancestor backgrounds/opacity before calculating WCAG contrast.
function contrastAudit() {
  const rgba = value => {const n = value.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n[3] ?? 1];};
  const over = (a, b) => {
    const alpha = a[3] + b[3] * (1 - a[3]);
    return [...a.slice(0, 3).map((v, i) => alpha ? (v * a[3] + b[i] * b[3] * (1 - a[3])) / alpha : 0), alpha];
  };
  const luminance = rgb => rgb.slice(0, 3).reduce((sum, value, i) => {
    value /= 255;
    return sum + (value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722][i];
  }, 0);
  const samples = [];
  for (const el of document.querySelectorAll('#phone *')) {
    const text = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (!text || !el.checkVisibility({opacityProperty: true, visibilityProperty: true})) continue;
    let foreground = rgba(getComputedStyle(el).color), background = [0, 0, 0, 0];
    for (let node = el; node; node = node.parentElement) {
      const css = getComputedStyle(node), layer = rgba(css.backgroundColor);
      foreground = over(foreground, layer); background = over(background, layer);
      foreground[3] *= Number(css.opacity); background[3] *= Number(css.opacity);
    }
    const fg = luminance(over(foreground, [255, 255, 255, 1])), bg = luminance(over(background, [255, 255, 255, 1]));
    samples.push({text, disabled: el.matches(':disabled'), ratio: (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05)});
  }
  return {checked: samples.length, min: Math.min(...samples.map(s => s.ratio)), failures: samples.filter(s => s.ratio < 4.5), samples};
}

export async function runPhoneSmoke({out = process.env.G9_PHONE_OUT || path.join(os.tmpdir(), 'hp-qa/g9-phone')} = {}) {
  const executablePath = requireChromePath(); // Before module resolution, server allocation or a skip path.
  const {PW_URL} = await import('./pw.mjs');
  const {chromium} = await import(PW_URL);
  fs.mkdirSync(out, {recursive: true});
  const report = {status: 'RUNNING', chrome: executablePath, records: []};
  const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
  const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp'};
  const server = http.createServer((req, res) => {
    try {
      const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname));
      if (!file.startsWith(root + path.sep)) throw Error('path');
      const bytes = fs.readFileSync(file);
      res.writeHead(200, {'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store'}).end(bytes);
    } catch {res.writeHead(404).end();}
  });
  let browser;
  try {
    await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
    // DOM-only smoke; disabling GPU keeps this independent of the hardware gate.
    browser = await chromium.launch({executablePath, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu']});
    report.browser = await browser.version(); save();
    for (const width of [390, 960]) for (const lang of ['vi', 'en']) for (const theme of ['day', 'night']) {
      const name = `${width}-${lang}-${theme}`;
      const row = {name, viewport: {width, height: 540}, lang, theme, status: 'RUNNING', contrast: [], pageErrors: [], consoleErrors: [], requests: []};
      report.records.push(row); save();
      const context = await browser.newContext({viewport: row.viewport, deviceScaleFactor: 1, reducedMotion: 'reduce', serviceWorkers: 'block'});
      try {
        const page = await context.newPage(); page.setDefaultTimeout(15000);
        page.on('pageerror', e => row.pageErrors.push(e.stack || e.message));
        page.on('console', m => {if (m.type() === 'error') row.consoleErrors.push(m.text());});
        page.on('requestfailed', req => row.requests.push({path: new URL(req.url()).pathname, error: req.failure()?.errorText}));
        page.on('response', res => {if (res.status() >= 400) row.requests.push({path: new URL(res.url()).pathname, status: res.status()});});
        const snapshot = async state => {
          const audit = await page.evaluate(contrastAudit); row.contrast.push({state, ...audit}); save();
          assert.ok(audit.checked > 0, `${name}/${state}: nonempty contrast audit`);
          assert.deepEqual(audit.failures, [], `${name}/${state}: contrast >= 4.5`);
        };
        await page.goto(`http://127.0.0.1:${server.address().port}/tools/qa/g9_phone.html?lang=${lang}&theme=${theme}`);
        await page.waitForFunction(() => window.g9Phone && document.querySelector('.pc-fleet button:not(:disabled)'));
        await page.evaluate(() => document.fonts.ready);
        const vi = lang === 'vi';
        await snapshot('unlicensed');
        await page.getByRole('button', {name: vi ? /^Mua giấy phép/ : /^Buy licence/}).click();
        await page.getByText(vi ? 'Đã có giấy phép đội xe' : 'Fleet licensed', {exact: true}).waitFor();
        await page.getByRole('button', {name: vi ? 'Mở 4 ô' : 'Open 4 slots', exact: true}).click();
        await page.waitForFunction(() => window.g9Phone.fleet.state().slots === 4);
        await snapshot('licensed');
        await page.locator('.pc-fleet article').first().getByRole('button').click();
        await page.getByRole('button', {name: vi ? 'Xếp vào ô' : 'Assign to slot', exact: true}).waitFor();
        await snapshot('stored');
        await page.getByRole('button', {name: vi ? 'Xếp vào ô' : 'Assign to slot', exact: true}).click();
        await page.getByRole('button', {name: vi ? /^Nâng tầng/ : /^Upgrade tier/}).click();
        await page.getByRole('button', {name: vi ? /^Thuê lái 24 giờ/ : /^Hire driver for 24 hours/}).click();
        await page.getByRole('button', {name: vi ? 'Cho lái nghỉ' : 'Release driver', exact: true}).waitFor();
        await snapshot('hired');
        await page.evaluate(() => window.g9Phone.advance(12 * 3600000));
        await page.getByRole('button', {name: vi ? 'Tải lại' : 'Refresh', exact: true}).click();
        const before = await page.evaluate(() => window.g9Phone.fleet.state());
        assert.ok(before.till > 0, `${name}: driver accrues money`);
        await page.getByRole('button', {name: vi ? 'Thu tiền' : 'Collect', exact: true}).click();
        await page.waitForFunction(() => window.g9Phone.fleet.state().till === 0);
        const final = await page.evaluate(() => ({state: window.g9Phone.fleet.state(), persistent: window.g9Phone.store.status().persistent}));
        assert.equal(final.state.balance, before.balance + before.till);
        assert.equal(final.state.vehicles[0].tier, 1); assert.equal(final.state.vehicles[0].slot, 1);
        assert.equal(final.persistent, true);
        await snapshot('collected');
        await page.locator('#phoneScreen').evaluate(el => {el.scrollTop = 0;});
        row.screenshot = name + '.png'; await page.screenshot({path: path.join(out, row.screenshot)});
        assert.deepEqual(row.pageErrors, []); assert.deepEqual(row.consoleErrors, []); assert.deepEqual(row.requests, []);
        await page.evaluate(() => window.g9Phone.dispose());
        assert.equal(await page.locator('.pc-fleet').count(), 0);
        row.status = 'PASS'; save();
        console.log(`${name}: PASS, contrast min ${Math.min(...row.contrast.map(a => a.min)).toFixed(3)}`);
      } catch (error) {row.status = 'FAIL'; row.error = error.message; save(); throw error;}
      finally {await context.close();}
    }
    assert.equal(report.records.length, 8);
    report.status = 'PASS'; save(); return report;
  } catch (error) {report.status = 'FAIL'; report.error = error.message; save(); throw error;}
  finally {try {await browser?.close();} finally {if (server.listening) await new Promise(resolve => server.close(resolve));}}
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {await runPhoneSmoke({out: process.argv[2] || undefined});}
  catch (error) {console.error(error.message); process.exitCode = 1;}
}
