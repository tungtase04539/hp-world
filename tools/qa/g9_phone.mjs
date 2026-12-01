// One browser entry for the Fleet state journey and production phone shell/replay.
// CHROME_PATH must identify an installed Chrome/Chromium.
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


async function waitForFleet(page,lang){
 try{
  await page.getByRole('heading',{name:lang==='vi'?'Đội xe':'Fleet',level:2,exact:true}).waitFor();
  await page.waitForFunction(()=>window.g9Phone && document.querySelector('[data-app=fleet] [data-i1-key=refresh]') && !document.querySelector('[data-app=fleet] [data-component=SkeletonRows]'));
  const errors=page.locator('[data-app=fleet] [data-error]');const error=await errors.count()?await errors.first().getAttribute('data-error'):null;
  assert.equal(error,null,'Fleet initialization must succeed');
 }catch(error){throw Error('Fleet mount incomplete: '+JSON.stringify(await page.evaluate(()=>({text:document.querySelector('#phoneScreen')?.innerText,errors:[...document.querySelectorAll('[data-error]')].map(e=>e.dataset.error),flag:window.g9Phone?.game?.v2?.getV2Enabled?.()}))),{cause:error});}
}

export async function runPhoneSmoke({out = process.env.G9_PHONE_OUT || path.join(os.tmpdir(), 'hp-qa/g9-phone')} = {}) {
  const executablePath = requireChromePath(); // Before module resolution, server allocation or a skip path.
  const {PW_URL} = await import('./pw.mjs');
  const {chromium} = await import(PW_URL);
  fs.mkdirSync(out, {recursive: true});
  const report = {status: 'RUNNING', chrome: executablePath, records: [], shell: {
    method: 'Production phone shell, SoloStore, wallet and Fleet rules; injected QA identity/clock; no live fleet endpoint or GPU claim',
    rows: [], frames: [], errors: [], requests: [],
  }};
  const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(report, null, 2) + '\n');
  const types = {'.mjs': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.webp': 'image/webp'};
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
          const audit = await page.evaluate(contrastAudit);const targets=await page.locator('[data-app=fleet] button,[data-app=fleet] select').evaluateAll(elements=>elements.map(el=>({name:el.getAttribute('aria-label')||el.textContent.trim(),disabled:el.disabled,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));
          (row.targets??=[]).push({state,targets});assert.deepEqual(targets.filter(t=>t.width<44||t.height<44),[],`${name}/${state}: 44px targets`);row.contrast.push({state, ...audit}); save();
          assert.ok(audit.checked > 0, `${name}/${state}: nonempty contrast audit`);
          assert.deepEqual(audit.failures, [], `${name}/${state}: contrast >= 4.5`);
        };
        await page.goto(`http://127.0.0.1:${server.address().port}/tests/v2/fixtures/nx08/fleet.html?v2=1&lang=${lang}&theme=${theme}`);
        await waitForFleet(page,lang);
        row.heading=await page.locator('[data-app=fleet]').getByRole('heading',{name:lang==='vi'?'Đội xe':'Fleet',exact:true}).innerText();
        row.beforeScreenshot=name+'-before.png';await page.screenshot({path:path.join(out,row.beforeScreenshot)});
        await page.evaluate(() => document.fonts.ready);
        const vi = lang === 'vi';
        await snapshot('unlicensed');
        await page.getByRole('button', {name: vi ? /^Mua giấy phép/ : /^Buy licence/}).click();
        await page.waitForFunction(() => window.g9Phone.fleet.state().licensed && !!document.querySelector('[data-i1-key=level-up]'));
        assert.match(await page.locator('[data-app=fleet]').innerText(),vi?/Đã có giấy phép đội xe/:/Fleet licensed/);
        await page.getByRole('button', {name: vi ? 'Mở 4 ô' : 'Open 4 slots', exact: true}).click();
        await page.waitForFunction(() => window.g9Phone.fleet.state().slots === 4);
        await snapshot('licensed');
        await page.locator('[data-i1-key="buy:motorbike"]').click();
        await page.getByRole('button', {name: vi ? 'Xếp vào ô' : 'Assign to slot', exact: true}).waitFor();
        await snapshot('stored');
        await page.getByRole('button', {name: vi ? 'Xếp vào ô' : 'Assign to slot', exact: true}).click();
        await page.getByRole('button', {name: vi ? /^Nâng tầng/ : /^Upgrade tier/}).click();
        await page.getByRole('button', {name: vi ? /^Thuê lái 24 giờ/ : /^Hire driver for 24 hours/}).click();
        await page.getByRole('button', {name: vi ? 'Cho lái nghỉ' : 'Release driver', exact: true}).waitFor();
        await snapshot('hired');
        await page.evaluate(() => window.g9Phone.advance(12 * 3600000));
        await page.getByRole('button', {name: vi ? 'Tải lại' : 'Refresh', exact: true}).click();
        await page.waitForFunction(()=>document.querySelector('[data-app=fleet]')?.getAttribute('aria-busy')==='false');
        const before = await page.evaluate(() => window.g9Phone.fleet.state());
        assert.ok(before.till > 0, `${name}: driver accrues money`);
        row.collectLabel=vi?'Thu két':'Collect';
        await page.getByRole('button', {name: row.collectLabel, exact: true}).click();
        await page.waitForFunction(() => window.g9Phone.fleet.state().till === 0);
        const final = await page.evaluate(() => ({state: window.g9Phone.fleet.state(), persistent: window.g9Phone.store.status().persistent}));
        row.effects={beforeCollect:before,afterCollect:final};
        assert.equal(final.state.balance, before.balance + before.till);
        assert.equal(final.state.vehicles[0].tier, 1); assert.equal(final.state.vehicles[0].slot, 1);
        assert.equal(final.persistent, true);
        assert.equal(await page.locator('[data-component=TillWidget]').getByRole('button',{name:vi?'Két trống':'Till empty',exact:true}).isDisabled(),true);
        await snapshot('collected');
        await page.locator('#phoneScreen').evaluate(el => {el.scrollTop = 0;});
        row.layout = await page.locator('#phone').evaluate(el => {
          const {x, y, width, height} = el.getBoundingClientRect();
          return {x, y, width, height, centreX: x + width / 2};
        });
        assert.ok(Math.abs(row.layout.centreX - width / 2) <= 1, `${name}: phone fixture is centred`);
        assert.equal(row.layout.width, 390, `${name}: phone width is preserved`);
        row.screenshot = name + '.png'; await page.screenshot({path: path.join(out, row.screenshot)});
        if (width === 960 && lang === 'vi' && theme === 'day') {
          try {await capturePopulatedDesktop({page, out, report, save});}
          catch (error) {report.populatedDesktop.status = 'FAIL'; report.populatedDesktop.error = error.message; throw error;}
        }
        assert.deepEqual(row.pageErrors, []); assert.deepEqual(row.consoleErrors, []); assert.deepEqual(row.requests, []);
        await page.evaluate(() => window.g9Phone.dispose());
        assert.equal(await page.locator('[data-app=fleet]').count(), 0);
        row.status = 'PASS'; save();
        console.log(`${name}: PASS, contrast min ${Math.min(...row.contrast.map(a => a.min)).toFixed(3)}`);
      } catch (error) {row.status = 'FAIL'; row.error = error.message; save(); throw error;}
      finally {await context.close();}
    }
    assert.equal(report.records.length, 8);
    await runShellSmoke({browser, base: `http://127.0.0.1:${server.address().port}`, out: path.join(out, 'shell'), report: report.shell, save});
    report.status = 'PASS'; save(); return report;
  } catch (error) {report.status = 'FAIL'; report.error = error.message; save(); throw error;}
  finally {try {await browser?.close();} finally {server.closeAllConnections();if (server.listening) await new Promise(resolve => server.close(resolve));}}
}

// Reuse the completed licence/slots/buy/hire/collect journey, then populate the
// desktop list through the app controls. Keep the original eight frames intact.
async function capturePopulatedDesktop({page, out, report, save}) {
  const row = report.populatedDesktop = {name: '960x720-vi-day-populated',
    viewport: {width: 960, height: 720}, lang: 'vi', theme: 'day', status: 'RUNNING'};
  save();
  await page.setViewportSize(row.viewport);
  for (const kind of ['car', 'small_truck']) {
    const before = await page.evaluate(() => window.g9Phone.fleet.state());
    const index = before.catalog.findIndex(item => item.id === kind);
    assert.ok(index >= 0, `populated desktop: ${kind} in catalog`);
    await page.locator(`[data-i1-key="buy:${kind}"]`).click();
    await page.waitForFunction(count => window.g9Phone.fleet.state().vehicles.length === count, before.vehicles.length + 1);
    if (kind === 'car') {
      await page.locator('[data-vehicle-id]').last().getByRole('button', {name: 'Xếp vào ô', exact: true}).click();
      await page.waitForFunction(() => window.g9Phone.fleet.state().vehicles[1].slot === 2);
    }
  }
  await page.waitForFunction(() => document.querySelectorAll('[data-app=fleet] [data-component=TillWidget],[data-app=fleet] [data-vehicle-id],[data-app=fleet] .i1-phone-panel').length === 8);
  const state = await page.evaluate(() => window.g9Phone.fleet.state());
  row.slots = state.slots;
  assert.equal(row.slots, 4, 'populated desktop follows the slot unlock');
  assert.equal(state.vehicles.length, 3);
  row.contrast = await page.evaluate(contrastAudit);
  assert.ok(row.contrast.checked > 0);
  assert.deepEqual(row.contrast.failures, [], 'populated desktop: contrast >= 4.5');
  const screen = page.locator('#phoneScreen');
  await screen.evaluate(el => {el.scrollTop = 0;});
  row.top = await page.evaluate(auditDesktopScroll);
  await screen.evaluate(el => {el.scrollTop = el.scrollHeight;});
  row.bottom = await page.evaluate(auditDesktopScroll);
  save();
  assert.equal(row.top.cards, 8, 'populated desktop: till, three owned and four buy cards');
  assert.equal(row.top.owned, 3); assert.equal(row.top.buy, 4);
  for (const edge of [row.top, row.bottom]) {
    for (const bounds of [edge.phone, edge.shell, edge.header, edge.screen]) {
      assert.ok(bounds.top >= 0 && bounds.bottom <= row.viewport.height, 'populated desktop: shell/header/screen stay inside viewport');
    }
    assert.ok(Math.abs(edge.phone.x + edge.phone.width / 2 - row.viewport.width / 2) <= 1);
    assert.equal(edge.phone.width, 390);
    assert.ok(edge.header.top >= edge.shell.top && edge.header.bottom <= edge.screen.top + 1, 'populated desktop: header stays above scroll content');
    assert.ok(edge.screen.top >= edge.shell.top && edge.screen.bottom <= edge.shell.bottom, 'populated desktop: screen stays inside shell');
    assert.equal(edge.shellScrollTop, 0, 'only phoneScreen scrolls');
    assert.deepEqual(edge.documentScroll, {x: 0, y: 0, top: 0, height: row.viewport.height}, 'populated desktop: document does not scroll');
    assert.ok(['auto', 'scroll'].includes(edge.overflowY));
  }
  for (const key of ['phone', 'shell', 'header', 'screen']) assert.deepEqual(row.bottom[key], row.top[key], `populated desktop: ${key} stays fixed while scrolling`);
  assert.equal(row.top.scrollTop, 0);
  assert.ok(row.top.scrollHeight > row.top.clientHeight, 'populated desktop: list needs internal scrolling');
  assert.ok(row.bottom.scrollTop > 0 && Math.abs(row.bottom.scrollTop - (row.bottom.scrollHeight - row.bottom.clientHeight)) <= 1, 'populated desktop: reach the scroll end');
  assert.ok(row.top.firstCard.top >= row.top.screen.top && row.top.firstCard.bottom <= row.top.screen.bottom, 'populated desktop: first card is reachable');
  assert.ok(row.bottom.lastCard.top >= row.bottom.screen.top && row.bottom.lastCard.bottom <= row.bottom.screen.bottom, 'populated desktop: last card is reachable');
  assert.equal(row.bottom.lastButtonHit, true, 'populated desktop: last buy button is not clipped or covered');
  await screen.evaluate(el => {el.scrollTop = 0;});
  row.screenshot = row.name + '.png';
  await page.screenshot({path: path.join(out, row.screenshot)});
  row.status = 'PASS'; save();
}

function auditDesktopScroll() {
  const phone = document.querySelector('#phone'), shell = phone.querySelector('.phoneShell');
  const screen = phone.querySelector('#phoneScreen'), cards = screen.querySelectorAll('[data-component=TillWidget],[data-vehicle-id],.i1-phone-panel');
  const rect = el => {const {x, top, bottom, width, height} = el.getBoundingClientRect(); return {x, top, bottom, width, height};};
  const button = cards[cards.length - 1].querySelector('button'), bounds = button.getBoundingClientRect();
  return {phone: rect(phone), shell: rect(shell), header: rect(phone.querySelector('.phoneAppHeader')), screen: rect(screen),
    cards: cards.length, owned: screen.querySelectorAll('[data-vehicle-id]').length, buy: screen.querySelectorAll('.i1-phone-panel').length,
    firstCard: rect(cards[0]), lastCard: rect(cards[cards.length - 1]),
    lastButtonHit: button.contains(document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2)),
    overflowY: getComputedStyle(screen).overflowY, scrollTop: screen.scrollTop, scrollHeight: screen.scrollHeight, clientHeight: screen.clientHeight,
    shellScrollTop: shell.scrollTop, documentScroll: {x: scrollX, y: scrollY, top: document.scrollingElement.scrollTop, height: document.scrollingElement.scrollHeight}};
}

// The noibo shell suite shares this runner's browser and evidence summary.
async function runShellSmoke({browser, base, out, report, save}) {
  fs.mkdirSync(out, {recursive: true});
  report.viewport = {width: 390, height: 540};
  try {
    for (const lang of ['vi','en']) {
      const context = await browser.newContext({viewport:report.viewport, deviceScaleFactor:1, isMobile:true, hasTouch:true, serviceWorkers:'block', reducedMotion:'reduce'});
      const page = await context.newPage();
      page.on('pageerror', error => report.errors.push(String(error)));
      page.on('console', msg => { if (msg.type() === 'error') report.errors.push(msg.text()); });
      page.on('requestfailed', req => report.requests.push({url:req.url(), error:req.failure()?.errorText}));
      page.on('response', res => { if (res.status() >= 400) report.requests.push({url:res.url(), status:res.status()}); });
      try {
        await page.goto(`${base}/tests/v2/fixtures/nx08/fleet.html?v2=1&shell=1&lang=${lang}`);
        await waitForFleet(page,lang);
        await page.waitForFunction(() => document.querySelectorAll('[data-app=fleet] .i1-phone-panel').length === 4);
        await page.evaluate(async lang => { document.documentElement.lang = lang; g9Phone.close(); g9Phone.open(); await document.fonts.ready; }, lang);
        await page.locator('[data-i1-key="buy:small_truck"]').waitFor();
        for (const theme of ['day','night']) {
          await page.evaluate(theme => hp3dTheme.setMode(theme), theme);
          for (const detent of ['half','full']) {
            // owner 21/11: bỏ nấc liếc. The grab handle toggles the two heights.
            if (await page.locator('#phone').getAttribute('data-detent') !== detent) await page.locator('#phoneTrayHandle').click();
            const state = await page.evaluate(auditFleetPhone);
            state.contrast=await page.evaluate(contrastAudit);
            assert.ok(state.contrast.checked>0);assert.deepEqual(state.contrast.failures,[],`${lang}/${theme}/${detent}: contrast including disabled controls`);
            report.rows.push({lang,theme,detent,...state}); save();
            assert.equal(state.theme, theme); assert.equal(state.detent, detent); assert.equal(state.layout, 'portrait');
            assert.equal(state.phoneBackground[3], 1, 'phone shell provides an opaque background');
            assert.deepEqual(state.overflow, [], `${lang}/${theme}/${detent}: horizontal overflow`);
            assert.equal(state.heading,lang==='vi'?'Đội xe':'Fleet');assert.equal(state.headingLines,1,'shell heading stays on one line');
            assert.equal(state.cards, 8, 'till, three owned vehicles and four buy cards');
            assert.ok(state.wallet && state.till,'wallet and shared till component are rendered');
            assert.deepEqual(state.smallButtons, [], '44px touch targets');
            assert.equal(state.metadata.length, 3);
            assert.ok(state.metadata[0].text.includes(lang === 'vi' ? 'Lái xe đến' : 'Driver until'));
            assert.ok(state.metadata.every(row=>row.text.trim()),'vehicle metadata has text');
            for (const section of ['overview','till','vehicle','buy']) assert.ok(state.colours.some(row => row.section === section), `audit ${section} text`);
            for (const row of state.colours) assert.ok(row.ratio >= 4.5, `${lang}/${theme}/${detent}: ${row.text} contrast ${row.ratio.toFixed(2)} on ${row.background}`);
            if (out) {
              // Scroll the real screen so every list is reviewable in each detent.
              for (const [section, selector] of [['till','[data-component=TillWidget]'],['vehicles','[data-vehicle-id]'],['buy','.i1-phone-panel']]) {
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
                const frame = `${lang}-${theme}-${detent}-${section}.png`;
                await page.screenshot({path:path.join(out, frame)});
                report.frames.push(frame); save();
              }
            }
          }
        }
        // A lost response must survive unmount and retry with the same request,
        // without charging/upgrading twice. This also exercises shell cleanup.
        await page.evaluate(() => { hp3dTheme.setMode('day'); g9Phone.loseNextResponse(); });
        const upgrade = page.locator('[data-vehicle-id]').first().getByRole('button', {name:lang === 'vi' ? /^Nâng tầng/ : /^Upgrade tier/});
        await upgrade.click();
        await page.locator('[data-app=fleet] [data-error]').waitFor();
        assert.match(await page.locator('[data-app=fleet] [role=alert]').innerText(),lang==='vi'?/Chưa tải được đội xe/:/Could not load your fleet/);
        const before = await page.evaluate(() => ({state:g9Phone.state(), request:g9Phone.lastRequest()}));
        assert.equal(before.state.vehicles[0].tier, 1);
        await page.evaluate(() => { g9Phone.close(); g9Phone.open(); });
        await waitForFleet(page,lang);
        await page.getByRole('button', {name:lang === 'vi' ? 'Thử lại giao dịch đang chờ' : 'Retry pending transaction',exact:true}).click();
        await page.waitForFunction(() => document.querySelector('[data-app=fleet] [role=status]')?.textContent === 'Đã lưu.' || document.querySelector('[data-app=fleet] [role=status]')?.textContent === 'Saved.');
        const after = await page.evaluate(() => ({state:g9Phone.state(), request:g9Phone.lastRequest()}));
        assert.deepEqual(after, before, 'replay keeps the original request, wallet and tier');
        (report.replays??=[]).push({lang,before,after});
        await page.evaluate(() => g9Phone.close());
        assert.equal(await page.locator('[data-app=fleet]').count(), 0, 'unmount removes the app');
      } finally { await context.close(); }
    }
    assert.equal(report.rows.length, 8);
    assert.equal(report.frames.length, 24);
    assert.deepEqual(report.errors, []); assert.deepEqual(report.requests, []);
    report.ok = true;
  } catch (error) {report.failure = String(error); throw error;}
  finally {save();}
}

// Serialized by Playwright; all colour inputs come from computed production CSS.
function auditFleetPhone() {
  const phone = document.querySelector('#phone'), shell = phone.querySelector('.phoneShell');
  const screen = phone.querySelector('#phoneScreen'), app = screen.querySelector('[data-app=fleet]');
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
    const section = el.closest('[data-component=TillWidget]') ? 'till' : el.closest('[data-vehicle-id]') ? 'vehicle' : el.closest('.i1-phone-panel') ? 'buy' : 'overview';
    return {section, text:el.textContent.trim(), colour:style.color, background:bg.slice(0,3), ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
  });
  const overflow = [screen,app,...app.querySelectorAll('[data-component],.i1-phone-panel,[data-vehicle-id]')].filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className || el.id);
  const smallButtons = [...app.querySelectorAll('button,select')].filter(el => { const r=el.getBoundingClientRect(); return r.width<44 || r.height<44; }).map(el => el.textContent);
  const metadata = [...app.querySelectorAll('[data-vehicle-id]')].map(el=>[...el.querySelectorAll('p')].find(p=>/Lái xe đến|Driver until/.test(p.textContent))??el.querySelector('p')).map(el => ({text:el.textContent,size:parseFloat(getComputedStyle(el).fontSize),colour:getComputedStyle(el).color}));
  const heading=phone.querySelector('#phoneTitle'),range=document.createRange();range.selectNodeContents(heading);
  return {heading:heading.textContent,headingLines:new Set([...range.getClientRects()].map(r=>r.y)).size,theme:document.documentElement.dataset.theme, layout:phone.dataset.phoneLayout, detent:phone.dataset.detent,
    phoneBackground, cards:app.querySelectorAll('[data-component=TillWidget],[data-vehicle-id],.i1-phone-panel').length, wallet:/Tiền trong ví|Wallet/.test(app.textContent),till:!!app.querySelector('[data-component=TillWidget]'),
    bodySize:parseFloat(getComputedStyle(app).fontSize), headingColour:getComputedStyle(app.querySelector('h4')).color,
    metadata, overflow, smallButtons, colours};
}


if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {await runPhoneSmoke({out: process.argv[2] || undefined});}
  catch (error) {console.error(error.message); process.exitCode = 1;}
}
