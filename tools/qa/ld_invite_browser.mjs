import assert from 'node:assert/strict';
import fs from 'node:fs';
const { chromium } = await import((await import('./pw.mjs')).PW_URL);
import { gpuChromeArgs } from './gpulock.mjs';

const port = Number(process.env.LD_INVITE_PORT || 9950);
const out = process.env.LD_INVITE_OUT || 'C:/Users/Admin/hp-world-work/phaseD/ld/evidence-invite';
const builtSolo = process.env.LD_INVITE_DIST === '1';
fs.mkdirSync(out, { recursive:true });
const browser = await chromium.launch({ executablePath:process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true, args:['--use-angle=d3d11','--enable-gpu',...gpuChromeArgs()] });
const results = [];
try {
  for (const width of [1366,390]) for (const solo of builtSolo ? [true] : [true,false]) {
    const ctx = await browser.newContext({viewport:{width,height:width===390?844:768},hasTouch:width===390,isMobile:width===390});
    if (solo) await ctx.addInitScript(() => localStorage.setItem('hp3d.server','ws://127.0.0.1:9959'));
    const page = await ctx.newPage(), errors=[], backend=[];
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', req => { if (/127\.0\.0\.1:9959|\/v1\/|\/auth\/v1\//.test(req.url())) backend.push(req.url()); });
    page.on('websocket', socket => backend.push(socket.url()));
    if (solo && !builtSolo) await page.route('**/js/site_mode.js', route => route.fulfill({contentType:'text/javascript',body:'export const PUBLIC_SOLO_SITE = true;'}));
    if (solo && width===1366) await page.route('**/js/bootguard.js', route => route.fulfill({contentType:'text/javascript',body:'// Game import held for front-door hook smoke.'}));
    const url = `http://127.0.0.1:${port}/index.html?quality=lite&server=ws%3A%2F%2F127.0.0.1%3A9959`;
    await page.goto(url, {waitUntil:'networkidle'});
    await page.locator('#brandPlay').waitFor();
    const vi = await page.locator('[data-brand="intro"]').innerText();
    assert.match(vi, solo ? /một người chơi/ : /đăng nhập/);
    assert.ok(await page.locator('#brandPlay').isVisible());
    assert.equal(await page.locator('#brandGoogle').count(), solo?0:1);
    await page.screenshot({path:`${out}/${builtSolo?'built-solo':solo?'solo':'online'}-${width}-vi.png`});
    await page.locator('#brandLang').click();
    const en = await page.locator('[data-brand="intro"]').innerText();
    assert.match(en, solo ? /one player/ : /Sign in/);
    assert.equal(await page.locator('html').getAttribute('lang'),'en');
    await page.screenshot({path:`${out}/${builtSolo?'built-solo':solo?'solo':'online'}-${width}-en.png`});
    if (solo) {
      await page.locator('#brandPlay').click();
      assert.equal(await page.locator('#brandAge').evaluate(el=>el.open),true);
      await page.locator('#brandYear').fill('2011');
      await page.locator('#brandAgeForm button[type="submit"]').click();
      assert.match(await page.locator('#brandAgeError').innerText(), /16/);
      assert.equal(backend.length,0,'public solo tried backend/WS');
      if (width===1366) {
        await page.evaluate(() => {
          window.__inviteEntered=0; window.__inviteStarted=0;
          document.addEventListener('phocang:entered', () => window.__inviteEntered++);
          document.getElementById('startBtn').addEventListener('click', () => window.__inviteStarted++);
        });
        await page.locator('#brandYear').fill('2000');
        await page.locator('#brandAgeForm button[type="submit"]').click();
        await page.waitForFunction(() => window.__inviteEntered===1);
        await page.evaluate(() => window.dispatchEvent(new Event('hp3d:boot-ready')));
        assert.equal(await page.evaluate(() => window.__inviteStarted),1);
      }
    } else {
      await page.locator('#brandPlay').click();
      await page.waitForTimeout(800);
      // No identity service is running in this local fixture. D9 is invoked,
      // then the existing offline fallback opens the birth-year dialog.
      assert.ok(backend.length > 0, 'online CTA did not try the local identity service');
      assert.equal(await page.locator('#brandAge').evaluate(el=>el.open),true);
    }
    assert.deepEqual(errors,[]);
    results.push({mode:solo?'public-solo':'online',width,vi,en,jsErrors:errors.length,backendRequests:backend.length});
    await ctx.close();
  }
} finally { await browser.close(); }
fs.writeFileSync(`${out}/${builtSolo?'browser-built-solo':'browser'}.json`, JSON.stringify(results,null,2));
console.log(JSON.stringify(results));
