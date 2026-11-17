await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { startServer, fixtures } = await import('../tools/qa/entry1_browser.mjs');
const { acquireGpu, gpuChromeArgs } = await import('../tools/qa/gpulock.mjs');
const { PW_URL } = await import('../tools/qa/pw.mjs');
const { chromium } = await import(PW_URL);

function contrast(foreground, background) {
  const luminance = value => {
    const rgb = value.match(/[\d.]+/g).map(Number);
    assert.equal(rgb.length, 3, 'the measured phone card has an opaque background');
    return rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
      .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
  };
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
}

test('ENTRYFIX1FU phone name errors wrap, stay unclipped and keep Play visible in VI/EN', { timeout: 240000 }, async t => {
  // Native Metal for the Mac review; Linux CI only checks DOM layout on its
  // explicit software backend and makes no native-GPU appearance claim.
  const native = process.platform === 'darwin';
  const release = native ? await acquireGpu('ENTRYFIX1FU phone name layout', 180000) : () => {};
  let browser, server;
  const heldBuilds = [];
  try {
    server = await startServer(process.env.ENTRY1_NAME_SOURCE_ROOT ? { serveRoot: process.env.ENTRY1_NAME_SOURCE_ROOT } : {});
    browser = await chromium.launch({
      executablePath: process.env.CHROME_PATH || (native ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : '/usr/bin/chromium'),
      headless: true, timeout: 60000,
      args: native ? [...gpuChromeArgs(), '--enable-gpu'] : ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    for (const theme of ['day', 'night']) for (const lang of ['vi', 'en']) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3,
        isMobile: true, hasTouch: true, serviceWorkers: 'block' });
      try {
        await context.addInitScript(theme => localStorage.setItem('hp3d.ui3.theme', theme), theme);
        const page = await context.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await fixtures(page);
        // Inspect the real card while its city is building. The route is held,
        // not replaced with a synthetic card, and is aborted during teardown.
        await context.route('**/js/main.js', route => new Promise(resolve => {
          heldBuilds.push(() => route.abort().catch(() => {}).finally(resolve));
        }));
        let reason = 'taken';
        await context.route('**/v1/auth/supabase/session', route => route.fulfill({
          status: reason === 'taken' ? 409 : 400, contentType: 'application/json',
          body: JSON.stringify({ error: reason === 'taken' ? 'nick_taken' : 'nickname_invalid',
            reason: reason === 'forbidden' ? 'profanity' : reason === 'other' ? 'future-reason' : reason }),
        }));
        await page.goto(server.origin + '/index.html?quality=lite&entry2=1&lang=' + lang + '&server=' + encodeURIComponent(server.origin),
          { waitUntil: 'domcontentloaded', timeout: 60000 });
        await page.waitForFunction(() => typeof document.querySelector('#brandPlay')?.onclick === 'function');
        await page.locator('#brandPlay').click();
        await page.waitForFunction(() => document.querySelector('#entryV2')?.dataset.state === 'building+form');
        await page.locator('#entryV2Year').fill('2000');
        await page.evaluate(() => document.fonts.ready);
        for (reason of ['taken', 'length', 'chars', 'forbidden', 'other']) {
          await page.locator('#entryV2Name').fill('Minh Cảng');
          await page.locator('#entryV2Play').click();
          await page.waitForFunction(() => document.querySelector('#entryV2Name')?.getAttribute('aria-invalid') === 'true');
          const m = await page.evaluate(async () => {
            await document.fonts.ready;
            const error = document.querySelector('#entryV2NameError'), card = document.querySelector('#entryV2 .entry-card');
            const rect = node => { const r = node.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }; };
            const range = document.createRange(); range.selectNodeContents(error);
            const device = await import('./js/device.js');
            return { text: error.textContent, lines: [...range.getClientRects()].map(r => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom })),
              error: rect(error), card: rect(card), play: rect(document.querySelector('#entryV2Play')),
              height: innerHeight, width: innerWidth, dpr: devicePixelRatio, color: getComputedStyle(error).color,
              background: getComputedStyle(card).backgroundColor, scroll: card.scrollHeight - card.clientHeight,
              fontReady: document.fonts.check('12px "Be Vietnam Pro"'), tier: device.TIER, gpu: device.GPU_NAME };
          });
          await t.test(`${theme}/${lang}/${reason}`, () => {
            assert.equal(m.width, 390); assert.equal(m.height, 844); assert.equal(m.dpr, 3);
            assert.equal(m.fontReady, true); assert.ok(m.text.length > 0);
            if (native) { assert.match(m.gpu, /Metal.*Apple|Apple.*Metal/); assert.doesNotMatch(m.gpu, /swiftshader|llvmpipe|software/i); }
            if (reason === 'length' || reason === 'forbidden') {
              assert.ok(m.lines.length >= 2 && m.lines.length <= 3, `${reason}: expected 2–3 lines, got ${m.lines.length}`);
            }
            if (reason === 'forbidden') assert.match(m.text, /không phù hợp|inappropriate/);
            if (reason === 'length') assert.match(m.text, /3.*16/);
            if (reason !== 'taken') assert.doesNotMatch(m.text, /có người dùng|name is taken/i);
            for (const line of m.lines) {
              assert.ok(line.left >= m.error.left && line.right <= m.error.right + 1, 'no horizontal text clipping');
              assert.ok(line.top >= m.error.top && line.bottom <= m.error.bottom + 1, 'no vertical text clipping');
            }
            assert.ok(m.card.top >= 0 && m.card.bottom <= m.height + 1, 'whole card stays on screen');
            assert.ok(m.play.top >= m.error.bottom && m.play.bottom <= m.height, 'Play stays visible below the error');
            assert.ok(m.scroll <= 1, 'no card scrolling required');
            assert.ok(contrast(m.color, m.background) >= 4.5, 'WCAG normal text contrast >= 4.5:1');
          });
        }
        assert.deepEqual(errors, [], `${theme}/${lang}: no page errors`);
      } finally { await context.close(); }
    }
  } finally {
    for (const done of heldBuilds) done();
    await browser?.close(); await server?.close(); release();
  }
});
