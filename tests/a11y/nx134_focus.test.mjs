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
    assert.equal(result.code, 2, result.output);
    assert.equal(result.signal, null, 'CLI handles the signal and writes its coverage result');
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
