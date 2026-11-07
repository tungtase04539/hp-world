import test from 'node:test';
import assert from 'node:assert/strict';
import { startProbeServer, launchProbeBrowser, layouts, orders, trackAnchors, measureFrame, assertFrameGeometry } from '../../tools/qa/qaf2_service_frame.mjs';

// Actual DOM, createV2Kit and CSS. No structural kit double is integration proof.
test('QAF2 real-kit service frame composition and update lifecycle', { timeout: 180000 }, async t => {
  const server = await startProbeServer({ root: new URL('../..', import.meta.url).pathname, sourceRef: process.env.QAF2_SOURCE_REF });
  let browser;
  try {
    browser = await launchProbeBrowser();
    for (const layout of layouts) for (const order of orders) await t.test(`${layout.width}x${layout.height} / ${order}`, async () => {
      const context = await browser.newContext({ viewport: layout, deviceScaleFactor: 1, serviceWorkers: 'block' });
      try {
        const page = await context.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
        page.on('requestfailed', e => errors.push(e.url()));
        await page.goto(`${server.origin}/__qaf2/frame.html?order=${order}`, { waitUntil: 'networkidle' });
        await page.waitForFunction(() => window.__qaf2);
        await page.evaluate(() => document.fonts.ready);
        assert.equal(await page.evaluate(() => window.__qaf2.portsCorrect), true, 'camera/scene receive the owned body');
        await trackAnchors(page);
        const first = await measureFrame(page); assertFrameGeometry(first);
        const hrefs = first.stylesheetOrder.map(h => new URL(h).pathname);
        assert.equal(hrefs.indexOf('/css/v2/service.css') < hrefs.indexOf('/css/v2/kit.css'), order === 'service-before-kit');
        await page.keyboard.press('Space');
        assert.deepEqual(await page.evaluate(() => [window.__qaf2.calls.press, window.__qaf2.calls.release]), [1, 1]);
        const duration = await page.evaluate(() => window.__qaf2.task.durationMs);
        for (const [ms, quality] of [[2000, 1], [duration - 5000, 1.25]]) {
          await page.evaluate(({ ms, quality }) => window.__qaf2.update(ms, quality), { ms, quality });
          const updated = await measureFrame(page); assertFrameGeometry(updated);
          assert.equal(Number(updated.qualityValue), quality);
          assert.notEqual(updated.text.timer, first.text.timer, 'timer reflects the supplied clock');
          for (const anchor of ['quality', 'timer']) {
            assert.deepEqual(updated.rects[anchor], first.rects[anchor], `${anchor} rect stays stable through score/urgent updates`);
          }
        }
        assert.deepEqual(await page.evaluate(() => [window.__qaf2.calls.cameraUpdate, window.__qaf2.calls.sceneUpdate]), [2, 2]);
        await page.locator('[data-service-slot="leave"]').click();
        const cleanup = await page.evaluate(() => window.__qaf2.dispose());
        assert.deepEqual(cleanup.a, { ok: true, errors: [] }); assert.deepEqual(cleanup.b, cleanup.a);
        assert.equal(cleanup.children, 0); assert.equal(cleanup.calls.cancel, 1);
        assert.deepEqual([cleanup.calls.cameraDispose, cleanup.calls.sceneDispose, cleanup.calls.sfxDispose], [1, 1, 1]);
        await page.keyboard.press('Space');
        assert.deepEqual(await page.evaluate(() => [window.__qaf2.calls.press, window.__qaf2.calls.release]), [1, 1], 'input listeners removed');
        assert.deepEqual(errors, []);
      } finally { await context.close(); }
    });
    assert.deepEqual(server.failures, []);
  } finally { await browser?.close(); await server.close(); }
});
