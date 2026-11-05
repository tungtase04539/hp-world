// Isolated production Fleet app + phone shell. No WebGL/performance claim.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {PW_URL} from './pw.mjs';

export async function runFleetPhoneSmoke({out} = {}) {
  const root = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
  const types = {'.html':'text/html; charset=utf-8', '.js':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.woff2':'font/woff2', '.webp':'image/webp'};
  const server = http.createServer((req, res) => {
    try {
      const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
      if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) throw Error('path');
      res.writeHead(200, {'content-type':types[path.extname(file)] ?? 'application/octet-stream'});
      res.end(fs.readFileSync(file));
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  if (out) fs.mkdirSync(out, {recursive:true});
  const report = {method:'Production phone shell, SoloStore, wallet and Fleet rules; injected QA identity/clock; no live fleet endpoint or GPU claim', rows:[], errors:[], requests:[]};
  const save = () => { if (out) fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(report, null, 2)); };
  let browser;
  try {
    const {chromium} = await import(PW_URL);
    browser = await chromium.launch({executablePath:process.env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/chromium'),
      args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--disable-webgl']});
    for (const lang of ['vi','en']) {
      const context = await browser.newContext({viewport:{width:390,height:844}, deviceScaleFactor:1, isMobile:true, hasTouch:true, serviceWorkers:'block', reducedMotion:'reduce'});
      const page = await context.newPage();
      page.on('pageerror', error => report.errors.push(String(error)));
      page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text()); });
      page.on('requestfailed', req => report.requests.push({url:req.url(), error:req.failure()?.errorText}));
      page.on('response', res => { if (res.status() >= 400) report.requests.push({url:res.url(), status:res.status()}); });
      try {
        await page.goto(`http://127.0.0.1:${server.address().port}/tests/v2/fixtures/g9_phone.html?v2=1`);
        await page.waitForFunction(() => window.g9Phone && document.querySelectorAll('.a4-fleet-buy').length === 4);
        await page.evaluate(async lang => { document.documentElement.lang = lang; g9Phone.close(); g9Phone.open(); await document.fonts.ready; }, lang);
        await page.locator('.a4-fleet-buy').last().waitFor();
        for (const theme of ['day','night']) {
          await page.evaluate(theme => hp3dTheme.setMode(theme), theme);
          for (const detent of ['half','full']) {
            await page.locator(`#phoneDetents [data-detent=${detent}]`).click();
            const state = await page.evaluate(auditFleetPhone);
            report.rows.push({lang,theme,detent,...state}); save();
            assert.equal(state.theme, theme); assert.equal(state.detent, detent); assert.equal(state.layout, 'portrait');
            assert.equal(state.phoneBackground[3], 1, 'phone shell provides an opaque background');
            assert.deepEqual(state.overflow, [], `${lang}/${theme}/${detent}: horizontal overflow`);
            assert.equal(state.cards, 8, 'till, three owned vehicles and four buy cards');
            assert.equal(state.stats, 4, 'wallet, till, passive cap and earned values');
            assert.deepEqual(state.smallButtons, [], '44px touch targets');
            assert.equal(state.metadata.length, 3);
            assert.ok(state.metadata[0].text.includes(lang === 'vi' ? 'Lái xe đến' : 'Driver until'));
            assert.ok(state.metadata[0].size < state.bodySize, 'slot/driver line is smaller than body copy');
            assert.notEqual(state.metadata[0].colour, state.headingColour, 'metadata uses the muted ink token');
            for (const section of ['overview','till','vehicle','buy']) assert.ok(state.colours.some(row => row.section === section), `audit ${section} text`);
            for (const row of state.colours) assert.ok(row.ratio >= 4.5, `${lang}/${theme}/${detent}: ${row.text} contrast ${row.ratio.toFixed(2)} on ${row.background}`);
            if (out) {
              // Scroll the real screen so every list is reviewable in each detent.
              for (const [section, selector] of [['till','.a4-fleet-till'],['vehicles','.a4-fleet-vehicle'],['buy','.a4-fleet-buy']]) {
                await page.locator(selector).first().evaluate(el => {
                  const screen = document.querySelector('#phoneScreen');
                  screen.scrollTop += el.getBoundingClientRect().top - screen.getBoundingClientRect().top;
                });
                const chrome = await page.evaluate(() => ({
                  title:document.querySelector('#phoneTitle').getBoundingClientRect().top,
                  footer:document.querySelector('.phoneTrayFooter').getBoundingClientRect().bottom,
                  phone:document.querySelector('#phone').getBoundingClientRect().top,
                  height:innerHeight,
                }));
                assert.ok(chrome.title >= chrome.phone && chrome.footer <= chrome.height + 1, 'app scrolling preserves phone chrome');
                await page.screenshot({path:path.join(out, `${lang}-${theme}-${detent}-${section}.png`)});
              }
            }
          }
        }
        // A lost response must survive unmount and retry with the same request,
        // without charging/upgrading twice. This also exercises shell cleanup.
        await page.evaluate(() => { hp3dTheme.setMode('day'); g9Phone.loseNextResponse(); });
        const upgrade = page.locator('.a4-fleet-vehicle').first().getByRole('button', {name:lang === 'vi' ? /Nâng tầng/ : /Upgrade tier/});
        await upgrade.click();
        await page.waitForFunction(() => document.querySelector('.u3-apps4-fleet [role=status]')?.textContent.includes('thử lại') || document.querySelector('.u3-apps4-fleet [role=status]')?.textContent.includes('retry'));
        const before = await page.evaluate(() => ({state:g9Phone.state(), request:g9Phone.lastRequest()}));
        assert.equal(before.state.vehicles[0].tier, 1);
        await page.evaluate(() => { g9Phone.close(); g9Phone.open(); });
        await page.getByRole('button', {name:lang === 'vi' ? 'Thử lại giao dịch đang chờ' : 'Retry pending transaction'}).click();
        await page.waitForFunction(() => document.querySelector('.u3-apps4-fleet [role=status]')?.textContent === 'Đã lưu.' || document.querySelector('.u3-apps4-fleet [role=status]')?.textContent === 'Saved.');
        const after = await page.evaluate(() => ({state:g9Phone.state(), request:g9Phone.lastRequest()}));
        assert.deepEqual(after, before, 'replay keeps the original request, wallet and tier');
        await page.evaluate(() => g9Phone.close());
        assert.equal(await page.locator('.u3-apps4-fleet').count(), 0, 'unmount removes the app');
      } finally { await context.close(); }
    }
    assert.deepEqual(report.errors, []); assert.deepEqual(report.requests, []);
    report.ok = true; return report;
  } catch (error) { report.failure = String(error); throw error; }
  finally { save(); await browser?.close(); await new Promise(resolve => server.close(resolve)); }
}

// Serialized by Playwright; all colour inputs come from computed production CSS.
function auditFleetPhone() {
  const phone = document.querySelector('#phone'), shell = phone.querySelector('.phoneShell');
  const screen = phone.querySelector('#phoneScreen'), app = screen.querySelector('.u3-apps4-fleet');
  const rgba = value => {
    const components = value.match(/[\d.]+/g).map(Number);
    return [...components.slice(0, 3), components[3] ?? 1];
  };
  const over = (fg, bg) => {
    const alpha = fg[3] + bg[3] * (1 - fg[3]);
    return [...fg.slice(0,3).map((v,i) => (v * fg[3] + bg[i] * bg[3] * (1 - fg[3])) / alpha), alpha];
  };
  const luminance = rgb => rgb.slice(0,3).map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum,v,i) => sum + v * [.2126,.7152,.0722][i], 0);
  const phoneBackground = rgba(getComputedStyle(shell).backgroundColor);
  const colours = [...app.querySelectorAll('*')].filter(el => [...el.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())).map(el => {
    const ancestors = []; for (let n = el; n && n !== shell; n = n.parentElement) ancestors.unshift(n);
    let bg = phoneBackground;
    for (const node of ancestors) bg = over(rgba(getComputedStyle(node).backgroundColor), bg);
    const style = getComputedStyle(el), fg = over(rgba(style.color), bg);
    const a = luminance(fg), b = luminance(bg);
    const section = el.closest('.a4-fleet-till') ? 'till' : el.closest('.a4-fleet-vehicle') ? 'vehicle' : el.closest('.a4-fleet-buy') ? 'buy' : 'overview';
    return {section, text:el.textContent.trim(), colour:style.color, background:bg.slice(0,3), ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
  });
  const overflow = [screen,app,...app.querySelectorAll('.pc-card,.a4-fleet-stat,.a4-fleet-meta')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.id);
  const smallButtons = [...app.querySelectorAll('button,select')].filter(el => { const r=el.getBoundingClientRect(); return r.width<44 || r.height<44; }).map(el => el.textContent);
  const metadata = [...app.querySelectorAll('.a4-fleet-meta')].map(el => ({text:el.textContent,size:parseFloat(getComputedStyle(el).fontSize),colour:getComputedStyle(el).color}));
  return {theme:document.documentElement.dataset.theme, layout:phone.dataset.phoneLayout, detent:phone.dataset.detent,
    phoneBackground, cards:app.querySelectorAll('.pc-card').length, stats:app.querySelectorAll('.a4-fleet-stat').length,
    bodySize:parseFloat(getComputedStyle(app).fontSize), headingColour:getComputedStyle(app.querySelector('h4')).color,
    metadata, overflow, smallButtons, colours};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = await runFleetPhoneSmoke({out:process.argv[2] ?? 'jobs-out/G9FU/phone'});
  console.log(`Fleet phone: ${report.rows.length} theme/language/detent cases; no JS or request errors`);
}
