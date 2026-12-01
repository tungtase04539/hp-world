import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import os from 'node:os';
import { envSkip } from '../helpers/env_gate.mjs';
// Deliberately unconditional: a missing scanner must fail, including ordinary CI.
import { auditPhoneFocus, startOwnedServer, resolveBrowserEnvironment, closeByKeyboard } from '../../tools/qa/a11y_focus.mjs';

const repo = fileURLToPath(new URL('../../', import.meta.url));
const evidence = process.env.NX134_EVIDENCE_DIR || path.join(os.tmpdir(), `nx134-${process.pid}`);
let environment, environmentError;
try { environment = await resolveBrowserEnvironment(); } catch (error) { environmentError = error; }
const skip = envSkip('NX134 browser', {
  missing: environmentError ? [environmentError.message] : [], owner: 'NX134',
  hint: 'provide installed playwright-core via PW_PATH and an existing Chromium binary via CHROME_PATH',
});

async function fixture(name, run) {
  assert.ifError(environmentError);
  const server = await startOwnedServer({ port: 0 });
  let browser;
  try {
    browser = await environment.chromium.launch({
      executablePath: environment.chromePath, headless: true, timeout: 20000,
      args: ['--disable-gpu'],
    });
    const page = await browser.newPage({ viewport: { width: 1000, height: 760 } });
    page.setDefaultTimeout(5000);
    await page.goto(`${server.origin}/tests/a11y/fixtures/nx134/${name}.html`, { timeout: 15000 });
    await run(page, server);
  } finally {
    await browser?.close();
    await server.close();
  }
}

function scan(page, name, options = {}) {
  return auditPhoneFocus(page, {
    root: '#fixture', app: name, route: name, tab: null, state: 'initial', lang: 'en',
    screenshotsDir: path.join(evidence, name), maxSteps: 80, timeoutMs: 45000, ...options,
  });
}

test('NX134 real scanner finds exactly one unnamed control and one inescapable trap', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-bad', async page => {
    const result = await scan(page, 'bad');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type).sort(), ['focus-trap', 'unnamed-control']);
    assert.equal(new Set(result.findings.map(f => f.id)).size, 2);
    const unnamed = result.findings.find(f => f.type === 'unnamed-control');
    assert.equal(unnamed.selector, '#unnamed');
    assert.equal(unnamed.role, 'button');
    assert.equal(unnamed.axName, '');
    assert.ok(unnamed.backendDOMNodeId > 0);
    const trap = result.findings.find(f => f.type === 'focus-trap');
    assert.ok(trap.evidence.excluded.includes('#unnamed'));
    assert.equal(trap.evidence.escape.released, false);
    assert.ok(result.traces.some(t => t.key === 'Tab'));
    assert.ok(result.traces.some(t => t.key === 'Shift+Tab'));
    assert.ok(result.traces.some(t => t.key === 'Escape'));
    assert.equal(result.counts.controls, 3);
    assert.equal(result.counts.findings, 2);
    console.log('NX134_BAD', JSON.stringify(result));
  });
});

test('NX134 targeted replay retains complete AX/trap checks and measures the requested focus control', { skip, timeout: 120000 }, async () => {
  await fixture('fixture-bad', async page => {
    const result = await scan(page, 'replay-bad', { focusSelectors: ['#unnamed'] });
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type).sort(), ['focus-trap','unnamed-control']);
    assert.equal(result.controls.length, 3);
    assert.deepEqual(result.focus.map(f => f.selector), ['#unnamed']);
    assert.equal(result.focusScope.mode, 'targeted-replay');
    assert.ok(result.traces.some(t => t.phase === 'reverse' && t.key === 'Shift+Tab'));
  });
  await fixture('fixture-invisible', async page => {
    const result = await scan(page, 'replay-invisible', { focusSelectors: ['#no-focus'] });
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type), ['invisible-focus']);
    assert.equal(result.findings[0].evidence.method, 'pixels');
  });
});

test('NX134 labels, hidden/disabled controls, escapable wrap and non-outline focus are valid', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-good', async page => {
    assert.equal(await page.locator('html').getAttribute('data-module-ready'), 'yes');
    const result = await scan(page, 'good');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.equal(result.controls.find(c => c.selector === '#labelled').axName, 'Written label');
    assert.equal(result.controls.find(c => c.selector === '#referenced').axName, 'Referenced name');
    assert.equal(result.controls.find(c => c.selector === '#image').axName, 'Local shape');
    assert.equal(result.controls.find(c => c.selector === '#aria-widget').role, 'button');
    assert.equal(result.controls.find(c => c.selector === '#aria-widget').axName, 'Named widget');
    assert.ok(!result.controls.some(c => ['#disabled', '#fieldset-disabled', '#closed-detail', '#hidden', '#inert', '#aria-hidden'].includes(c.selector)));
    assert.ok(result.focus.some(f => f.selector === '#background' && f.method === 'style' && f.visible));
    console.log('NX134_GOOD', JSON.stringify(result));
  });
});

test('NX134 a keyboard-reachable Close can release a cycle even when Escape is consumed', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-close', async page => {
    const result = await scan(page, 'close');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.equal(result.release.escape.released, false);
    assert.equal(result.release.close.find(c => c.selector === '#close').released, true);
    assert.ok(result.traces.some(t => t.key === 'Enter' && t.before === '#close'));
    assert.equal(await page.locator('#launcher').evaluate(el => el === document.activeElement), true);
    console.log('NX134_CLOSE', JSON.stringify(result));
  });
});

test('NX134 full modal Tab wrap is legitimate and Escape restores its launcher', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-wrap', async page => {
    const result = await scan(page, 'wrap');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.ok(result.keyboard.forward.cycle.includes('#first'));
    assert.ok(result.keyboard.forward.cycle.includes('#last'));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#fixture').isVisible(), false);
    assert.equal(await page.locator('#launcher').evaluate(el => el === document.activeElement), true);
  });
});

test('NX134 native modal background is implicitly inert and Escape releases it', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-native', async page => {
    const result = await scan(page, 'native');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.ok(!result.controls.some(c => c.selector === '#launcher'));
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#modal').isVisible(), false);
    await page.waitForFunction(() => document.activeElement.id === 'launcher', null, { timeout: 3000 });
    assert.equal(await page.locator('#launcher').evaluate(el => el === document.activeElement), true);
  });
});

test('NX134 Escape blur is insufficient when excluded controls remain keyboard-unreachable', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-blur-trap', async page => {
    const result = await scan(page, 'blur-trap');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type), ['focus-trap']);
    assert.equal(result.release.escape.after, 'body');
    assert.equal(result.release.escape.released, false);
    assert.ok(result.traces.some(t => t.phase === 'release-probe'));
    assert.ok(result.findings[0].evidence.excluded.includes('#outside'));
    console.log('NX134_BLUR_TRAP', JSON.stringify(result));
  });
});

test('NX134 unchanged computed styles use pixel evidence including focus-within proxy', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-pixel', async page => {
    const result = await scan(page, 'pixel');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.ok(result.focus.some(f => f.selector === '#pixel' && f.method === 'pixels' && f.visible && f.proxy));
    assert.ok(result.focus.some(f => f.selector === '#pseudo' && f.method === 'pixels' && f.visible));
    assert.equal(result.pixelWork.baselineFrames, 2, 'two controls share one stable blurred baseline');
    assert.equal(result.pixelWork.captures, 4, 'batch avoids two redundant baseline captures');
    console.log('NX134_PIXEL', JSON.stringify(result));
  });
});

test('NX134 separate invisible-focus fixture produces exactly one defect', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-invisible', async page => {
    const result = await scan(page, 'invisible');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type), ['invisible-focus']);
    assert.equal(result.findings[0].selector, '#no-focus');
    assert.equal(result.findings[0].evidence.method, 'pixels');
    assert.equal(result.findings[0].evidence.changedPixels, 0);
    console.log('NX134_INVISIBLE', JSON.stringify(result));
  });
});

test('NX134 unrelated animated parents are not treated as focus-within proxies', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-unrelated-animation', async page => {
    const result = await scan(page, 'unrelated-animation');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type), ['invisible-focus']);
    assert.equal(result.findings[0].selector, '#quiet');
    assert.equal(result.findings[0].evidence.proxy, false);
    assert.equal(result.findings[0].evidence.baselineChangedPixels, 0);
  });
});

test('NX134 a settling pixel baseline is recaptured without hiding a real invisible focus', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-settling-pixels', async page => {
    const context = page.context(), create = context.newCDPSession.bind(context);
    let repaint = true;
    context.newCDPSession = async target => {
      const session = await create(target), send = session.send.bind(session);
      session.send = async (method, params) => {
        const response = await send(method, params);
        if (method === 'Page.captureScreenshot' && repaint) {
          repaint = false;
          await page.locator('#paint').evaluate(el => { el.style.backgroundColor = 'silver'; });
        }
        return response;
      };
      return session;
    };
    const result = await scan(page, 'settling-pixels');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => f.type), ['invisible-focus']);
    assert.equal(result.focus[0].baselineChangedPixels, 0);
    assert.equal(result.pixelWork.baselineFrames, 4);
  });
});

test('NX134 holding the 3D backdrop preserves real CSS focus and other UI animation callbacks', { skip, timeout: 60000 }, async () => {
  const { installBackdropHold } = await import('../../tools/qa/a11y_focus.mjs');
  assert.equal(typeof installBackdropHold, 'function');
  await fixture('fixture-backdrop', async page => {
    await installBackdropHold(page, '/tests/a11y/fixtures/nx134/backdrop.mjs');
    await page.reload();
    await page.waitForFunction(() => window.worldFrames > 1);
    const before = await page.evaluate(() => {
      const before = { world: worldFrames, ui: uiFrames };
      window.__nx134Backdrop.hold(); return before;
    });
    await page.waitForFunction(n => uiFrames > n+2, before.ui, { timeout: 3000 });
    assert.equal(await page.evaluate(() => worldFrames), before.world, 'only the world callback is held');
    await page.evaluate(() => window.__nx134Backdrop.resume());
    const result = await scan(page, 'backdrop');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings.map(f => [f.type,f.selector]), [['invisible-focus','#quiet']]);
    assert.ok(result.focus.some(f => f.selector === '#visible' && f.visible && f.method === 'pixels'));
    assert.equal(result.backdrop.held, true);
    assert.ok(await page.evaluate(n => uiFrames > n, before.ui), 'UI RAF callbacks continue');
    const after = await page.evaluate(() => worldFrames);
    await page.waitForFunction(n => worldFrames > n, after, { timeout: 3000 });
    const partial = await scan(page, 'backdrop-limited', { maxSteps: 1 });
    assert.equal(partial.status, 'PARTIAL');
    const afterError = await page.evaluate(() => worldFrames);
    await page.waitForFunction(n => worldFrames > n, afterError, { timeout: 3000 });
  });
});

test('NX134 transparent native controls retain AX names and use their painted label proxy', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-transparent-control', async page => {
    const result = await scan(page, 'transparent-control');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.equal(result.controls.length, 1);
    assert.equal(result.controls[0].axName, 'Named check');
    assert.deepEqual(result.findings, []);
    assert.equal(result.focus[0].method, 'pixels');
    assert.equal(result.focus[0].proxy, true);
    assert.equal(result.focus[0].visible, true);
  });
});

test('NX134 blocked focus measurement is unresolved coverage, never an invisible-focus defect', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-blocked', async page => {
    const result = await scan(page, 'blocked');
    assert.equal(result.status, 'PARTIAL');
    assert.ok(result.coverage.some(c => c.code === 'focus-unmeasurable' && c.selector === '#covered'));
    assert.ok(!result.findings.some(f => f.type === 'invisible-focus'));
  });
});

test('NX134 paint-order hit tests allow pointer passthrough controls and retain real passthrough blockers', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-pointer-pass', async page => {
    const result = await scan(page, 'pointer-pass');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.equal(result.focus[0].visible, true);
    assert.match(result.focus[0].hitTest, /DOMSnapshot/);
  });
  await fixture('fixture-pointer-cover', async page => {
    const result = await scan(page, 'pointer-cover');
    assert.equal(result.status, 'PARTIAL');
    assert.ok(result.coverage.some(c => c.selector === '#covered' && c.code === 'focus-unmeasurable'));
    assert.deepEqual(result.findings, []);
  });
});

test('NX134 phone scroll container compensates header clipping and skips zero/hidden/inert controls', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-scroll', async page => {
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await page.locator('#phoneScreen').evaluate(el => { el.scrollTop = 60; });
    const result = await scan(page, 'scroll');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.deepEqual(result.controls.map(c => c.selector).sort(), ['#back', '#bottom', '#top']);
    assert.ok(result.focus.some(f => f.selector === '#top' && f.visible));
    assert.ok(result.focus.some(f => f.selector === '#bottom' && f.visible));
    assert.equal(await page.locator('.phoneShell').evaluate(el => el.scrollTop), 0);
    assert.equal(await page.evaluate(() => scrollY), 0);
  });
});

test('NX134 an expired notification is rechecked as hidden instead of an unvisited tab stop', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-transient', async page => {
    const result = await scan(page, 'transient');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.ok(result.controls.some(c => c.selector === '#notice'));
    assert.ok(result.coverage.some(c => c.selector === '#notice' && c.code === 'control-became-hidden' && c.status === 'explained'));
    assert.ok(result.focus.some(f => f.selector === '#last' && f.visible));
  });
});

test('NX134 cancelling a key-binding capture continues the keyboard audit through later controls', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-key-capture', async page => {
    const result = await scan(page, 'key-capture');
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.equal(result.focus.length, 4);
    assert.ok(result.focus.some(f => f.selector === '#last' && f.visible));
    assert.ok(result.traces.some(t => t.phase === 'key-capture-exit' && t.key === 'Escape'));
    assert.ok(result.coverage.some(c => c.code === 'keyboard-capture-exit' && c.selector === '#capture-two'));
  });
});

test('NX134 sweep bounds a stuck state, relaunches after page/browser close and resumes every unscanned fixture', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-good', async (initial, server) => {
    const { runStateQueue } = await import('../../tools/qa/a11y_focus.mjs');
    assert.equal(typeof runStateQueue, 'function');
    let browser = initial.context().browser();
    let page = initial, recoveries = 0;
    const attempts = new Map(), completed = [];
    let sweep;
    try { sweep = await runStateQueue({
      plans: ['first', 'stuck', 'page-closed', 'browser-closed', 'last'].map(state => ({ state })),
      stateTimeoutMs: 800, timeoutMs: 12000,
      scan: async plan => {
        attempts.set(plan.state, (attempts.get(plan.state) || 0) + 1);
        if (plan.state === 'stuck' && attempts.get(plan.state) === 1)
          await page.evaluate(() => new Promise(() => {}));
        if (plan.state === 'page-closed' && attempts.get(plan.state) === 1) await page.close();
        if (plan.state === 'browser-closed' && attempts.get(plan.state) === 1) await browser.close();
        await page.goto(`${server.origin}/tests/a11y/fixtures/nx134/fixture-good.html`, { timeout: 3000 });
        return { status: 'COMPLETE', state: plan.state };
      },
      recover: async () => {
        recoveries++;
        await browser.close();
        browser = await environment.chromium.launch({ executablePath: environment.chromePath, headless: true,
          timeout: 20000, args: ['--disable-gpu'] });
        page = await browser.newPage();
      },
      onComplete: async (plan, value) => completed.push([plan.state, value.status]),
    }); } finally { await browser.close(); }
    assert.deepEqual(completed, ['first', 'stuck', 'page-closed', 'browser-closed', 'last'].map(state => [state, 'COMPLETE']));
    assert.equal(recoveries, 3);
    assert.deepEqual([...attempts], [['first', 1], ['stuck', 2], ['page-closed', 2], ['browser-closed', 2], ['last', 1]]);
    assert.equal(sweep.pending.length, 0);
    assert.equal(sweep.failures.length, 0);
    assert.ok(sweep.events.some(e => e.code === 'state-deadline'));
    assert.ok(sweep.events.some(e => e.code === 'page-closed'));
  });
});

test('NX134 sweep deadline records every pending state instead of silently omitting coverage', { timeout: 10000 }, async () => {
  const { runStateQueue } = await import('../../tools/qa/a11y_focus.mjs');
  assert.equal(typeof runStateQueue, 'function');
  const sweep = await runStateQueue({
    plans: [{ state: 'slow' }, { state: 'next' }], timeoutMs: 80, stateTimeoutMs: 500,
    scan: () => new Promise(() => {}), recover: async () => {},
  });
  assert.deepEqual(sweep.pending.map(p => p.state), ['slow', 'next']);
  assert.equal(sweep.complete.length, 0);
  assert.equal(sweep.failures[0].code, 'sweep-deadline');
  const failed = await runStateQueue({
    plans: [{ state: 'closed' }, { state: 'next' }], timeoutMs: 1000, stateTimeoutMs: 500,
    scan: async plan => { if (plan.state === 'closed') throw Error('Target page, context or browser has been closed'); return {}; },
    recover: async () => {},
  });
  assert.equal(failed.events.length, 2);
  assert.equal(failed.failures[0].state, 'closed');
  assert.equal(failed.failures[0].code, 'page-closed');
  assert.deepEqual(failed.complete.map(p => p.state), ['next']);
  assert.deepEqual(failed.pending, []);
});

test('NX134 close verification skips an inactive phone and detects a real restoration failure', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-close-state', async page => {
    const result = { findings: [], coverage: [], restoration: [] };
    const context = { app: 'close-state', route: 'close-state', state: 'initial', tab: null, lang: 'en' };
    await closeByKeyboard(page, result, context);
    assert.deepEqual(result.findings, [], 'an inactive phone cannot fail a close that was never executed');
    assert.equal(result.restoration[0].executed, false);
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    assert.equal(await page.locator('#phone').isVisible(), true);
    await closeByKeyboard(page, result, context);
    assert.deepEqual(result.findings.map(f => f.type), ['focus-restore']);
    assert.ok(result.findings[0].keys.includes('Escape'));
    assert.equal(result.findings[0].axName, 'Launcher');
    assert.equal(result.findings[0].checker.exitCode, 1);
  });
});

test('NX134 camera handoff audits the live surface and respects native radio Tab groups', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-handoff', async page => {
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter');
    assert.equal(await page.locator('#phone').isVisible(), false);
    assert.equal(await page.locator('.u3-photo4').isVisible(), true);
    const result = await scan(page, 'handoff', { root: '.u3-photo4:not([hidden])' });
    assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
    assert.deepEqual(result.findings, []);
    assert.equal(result.controls.find(c => c.selector === '#soft').tabStop, false);
    assert.equal(result.controls.find(c => c.selector === '#soft').axName, 'Soft filter');
    const close = { findings: [], coverage: [], restoration: [] };
    await closeByKeyboard(page, close, { app: 'handoff', route: 'photo', state: 'initial', lang: 'en', tab: null }, 'Close', {
      root: '.u3-photo4:not([hidden])', closeSelector: '.u3-photo4 [data-coach="photo.back"]',
    });
    assert.deepEqual(close.findings, []);
    assert.deepEqual(close.coverage, []);
    assert.equal(close.restoration[0].executed, true);
    assert.equal(close.restoration[0].focused, '#phoneLauncher');
    assert.equal(await page.evaluate(() => window.captures), 0);
    const unseen = { findings: [], coverage: [], restoration: [] };
    await closeByKeyboard(page, unseen, { app: 'hidden-owner', route: 'photo', state: 'initial', lang: 'en', tab: null }, 'Escape', {
      root: '#unseen-owner:not([hidden])', presence: true,
    });
    assert.equal(unseen.restoration[0].executed, true);
    assert.ok(unseen.restoration[0].traces.some(t => t.key === 'Escape'));
    assert.equal(await page.locator('#unseen-owner:not([hidden])').count(), 0);
  });
});

test('NX134 photo selectors and finding IDs survive unrelated body sections', { skip, timeout: 60000 }, async () => {
  await fixture('fixture-stable-photo', async page => {
    const options = { root: '.u3-photo4:not([hidden])' };
    const first = await scan(page, 'stable-photo', options);
    await page.evaluate(() => { const section=document.createElement('section'); section.textContent='Another unrelated section'; document.body.prepend(section); });
    const second = await scan(page, 'stable-photo', options);
    for (const result of [first,second]) {
      assert.equal(result.status, 'COMPLETE', JSON.stringify(result.coverage));
      assert.deepEqual(result.findings.map(f => f.type), ['invisible-focus']);
      assert.equal(result.findings[0].selector, '.u3-photo4:not([hidden]) > button');
    }
    assert.equal(first.findings[0].id, second.findings[0].id);
  });
});

test('NX134 owned loopback server rejects remote/traversal and never reuses occupied ports', { timeout: 20000 }, async () => {
  await assert.rejects(startOwnedServer({ host: '0.0.0.0', port: 0 }), /127\.0\.0\.1|loopback/);
  const server = await startOwnedServer({ port: 0 });
  try {
    await assert.rejects(startOwnedServer({ port: server.port }), /EADDRINUSE/);
    const response = await fetch(`${server.origin}/%2e%2e%2fCLAUDE.md`);
    assert.equal(response.status, 403);
    const authHome = await fetch(`${server.origin}/.ssh/config`);
    assert.equal(authHome.status, 403);
    const module = await fetch(`${server.origin}/tests/a11y/fixtures/nx134/ready.mjs`);
    assert.equal(module.status, 200);
    assert.match(module.headers.get('content-type'), /javascript/);
    for (const name of ['/css/ui3/tokens.css','/css/phone.css']) {
      const style = await fetch(server.origin + name);
      assert.equal(style.status, 200, 'production stylesheet must be served: '+name);
      assert.match(style.headers.get('content-type'), /text\/css/);
    }
  } finally { await server.close(); }
});

function cli(args, directory, onStart, envOverrides = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['tools/qa/a11y_focus.mjs', ...args, '--out', directory], {
      cwd: repo, env: { ...process.env, PW_PATH: process.env.PW_PATH, CHROME_PATH: process.env.CHROME_PATH, ...envOverrides },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let output = '';
    child.stdout.on('data', b => { output += b; }); child.stderr.on('data', b => { output += b; });
    const timer = setTimeout(() => { child.kill('SIGTERM'); reject(Error('CLI exceeded 45 seconds')); }, 45000);
    if (onStart) onStart(child);
    child.on('error', e => { clearTimeout(timer); reject(e); });
    child.on('exit', (code, signal) => { clearTimeout(timer); resolve({ code, signal, output }); });
  });
}

test('NX134 CLI owns its fixture server and implements exits 0/1/2', { skip, timeout: 150000 }, async () => {
  assert.ifError(environmentError);
  await mkdir(evidence, { recursive: true });
  for (const [name, expected] of [['fixture-good', 0], ['fixture-bad', 1], ['missing', 2]]) {
    const out = path.join(evidence, `cli-${name}`);
    const r = await cli(['--fixture', `http://127.0.0.1:0/tests/a11y/fixtures/nx134/${name}.html`], out);
    assert.equal(r.code, expected, r.output);
    const result = JSON.parse(await readFile(path.join(out, 'audit.json'), 'utf8'));
    assert.equal(result.exitCode, expected);
    assert.equal(result.status, expected === 2 ? 'PARTIAL' : 'COMPLETE');
    assert.ok(existsSync(path.join(out, 'audit.md')));
    console.log('NX134_CLI', JSON.stringify({ name, ...r }));
    if (name === 'fixture-bad') {
      const id = result.findings.find(f => f.type === 'unnamed-control').id;
      const strictOut = path.join(evidence, 'cli-strict');
      const check = await cli(['--fixture', 'http://127.0.0.1:0/tests/a11y/fixtures/nx134/fixture-bad.html', '--check', id], strictOut);
      assert.equal(check.code, 1, check.output);
      const strict = JSON.parse(await readFile(path.join(strictOut, 'audit.json'), 'utf8'));
      assert.deepEqual(strict.checker, { id, reproduced: true, exitCode: 1 });
      assert.equal(strict.scope, 'targeted-reproducer');
      assert.equal(strict.states[0].focusScope.mode, 'targeted-replay');
      const missing = await cli(['--fixture', 'http://127.0.0.1:0/tests/a11y/fixtures/nx134/fixture-good.html', '--check', id], path.join(evidence, 'cli-strict-missing'));
      assert.equal(missing.code, 2, missing.output);
    }
  }
  const remote = await cli(['--fixture', 'https://example.invalid/fixture.html'], path.join(evidence, 'cli-remote'));
  assert.equal(remote.code, 2, remote.output);
});

test('NX134 CLI names a missing playwright-core dependency as harness coverage', { timeout: 15000 }, async () => {
  const out = path.join(evidence, 'cli-missing-dependency');
  const result = await cli(['--fixture', 'http://127.0.0.1:0/tests/a11y/fixtures/nx134/fixture-good.html'], out,
    undefined, { PW_PATH: '/missing/nx134-playwright.mjs' });
  assert.equal(result.code, 2, result.output);
  const audit = JSON.parse(await readFile(path.join(out, 'audit.json'), 'utf8'));
  assert.equal(audit.status, 'PARTIAL');
  assert.match(audit.coverage[0].message, /missing playwright-core/);
});

test('NX134 CLI signal cleanup releases its owned loopback listener', { skip, timeout: 30000 }, async () => {
  assert.ifError(environmentError);
  const reservation = await startOwnedServer({ port: 0 });
  const { port, origin } = reservation; await reservation.close();
  let child;
  const running = cli(['--fixture', `${origin}/tests/a11y/fixtures/nx134/fixture-good.html`],
    path.join(evidence, 'cli-signal'), process => { child = process; });
  let listening = false;
  try {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline && !listening) {
      listening = await fetch(`${origin}/tests/a11y/fixtures/nx134/fixture-good.html`, {
        method: 'HEAD', signal: AbortSignal.timeout(200),
      }).then(r => r.ok, () => false);
      if (!listening) await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.equal(listening, true, 'CLI must own its server before interruption');
    assert.equal(child.kill('SIGTERM'), true);
    const result = await running;
    if (process.platform === 'win32' && result.code === null) {
      assert.equal(result.signal, 'SIGTERM', result.output);
    } else {
      assert.equal(result.code, 2, result.output);
      assert.equal(result.signal, null, 'CLI handles the signal and writes its coverage result');
    }
  } finally { if (child?.exitCode === null) child.kill('SIGTERM'); await running.catch(() => {}); }
  const released = await startOwnedServer({ port }); await released.close();
});

test('NX134 import has no browser or server side effects', { timeout: 10000 }, async () => {
  const child = spawn(process.execPath, ['--input-type=module', '-e',
    'await import("./tools/qa/a11y_focus.mjs"); console.log("import-safe")'], {
    cwd: repo, env: { ...process.env, PW_PATH: '/missing/nx134-playwright.mjs', CHROME_PATH: '/missing/nx134-chromium' },
    stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  child.stdout.on('data', b => { output += b; }); child.stderr.on('data', b => { output += b; });
  const code = await new Promise((resolve, reject) => { child.on('exit', resolve); child.on('error', reject); });
  assert.equal(code, 0, output); assert.equal(output.trim(), 'import-safe');
});
