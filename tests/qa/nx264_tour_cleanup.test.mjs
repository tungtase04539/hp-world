import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { register } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parse, walk } from '../../tools/gfx/patch_audit.mjs';
import { PW_URL } from '../../tools/qa/pw.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const hash = value => createHash('sha256').update(value).digest('hex');
const evidenceRoot = process.env.NX264_EVIDENCE_DIR || path.join(os.tmpdir(), 'nx264-tour-cleanup');
fs.mkdirSync(evidenceRoot, { recursive: true });
const OUT = fs.mkdtempSync(path.join(evidenceRoot, 'run-'));
const save = (file, value) => fs.writeFileSync(path.join(OUT, file), JSON.stringify(value, null, 2) + '\n');

async function bounded(operation, ms, label) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(label + ' deadline')), ms);
    })]);
  } finally { clearTimeout(timer); }
}

async function fixture(page, kind = 'visible') {
  await page.setContent(`<!doctype html><html lang="en"><meta charset="utf-8">
    <style>body { margin: 0; background: #dce8ec; font: 20px sans-serif; }
    main { margin: 150px; padding: 80px; background: #567888; color: white; }
    #resident-coach { position: fixed; top: 20px; left: 20px; padding: 24px;
      background: #ffecb5; border: 2px solid #654; }
    button { padding: 12px; margin-left: 20px; }</style>
    <main>Owned tour fixture</main><div id="hud">HUD</div>
    <div class="v2-origin-layer">Origin fixture</div>
    <script>
      window.fixture = { clicks: 0, paused: false, pauseEvents: 0, trusted: [], mounts: 0 };
      document.addEventListener('nx264:paused', () => window.fixture.pauseEvents++);
      window.mountBanner = kind => {
        document.getElementById('resident-coach')?.remove();
        if (kind === 'absent') return;
        const card = document.createElement('aside'); card.id = 'resident-coach';
        card.textContent = 'Resident lesson'; card.hidden = kind === 'hidden';
        if (kind === 'css-hidden') card.style.display = 'none';
        if (kind !== 'missing') {
          const later = document.createElement('button'); later.dataset.coach = 'resident.later';
          later.textContent = 'Later'; later.disabled = kind === 'disabled';
          later.addEventListener('click', event => {
            window.fixture.clicks++; window.fixture.trusted.push(event.isTrusted);
            if (kind === 'refuse') return;
            window.fixture.paused = true;
            document.dispatchEvent(new CustomEvent('nx264:paused'));
            if (kind === 'delayed') setTimeout(() => { card.hidden = true; }, 100);
            else card.hidden = true;
          });
          card.append(later);
        }
        document.body.append(card); window.fixture.mounts++;
      };
    </script></html>`, { timeout: 5000 });
  await page.evaluate(kind => window.mountBanner(kind), kind);
}

async function state(page) {
  const values = await page.evaluate(() => ({ ...window.fixture }));
  return { ...values, visible: await page.locator('#resident-coach').isVisible() };
}

function observedPage(page, calls) {
  const wrap = locator => new Proxy(locator, { get(target, key) {
    if (key === 'locator') return (...args) => wrap(target.locator(...args));
    if (key === 'click' || key === 'waitFor') return (...args) => {
      calls[key]++; return target[key](...args);
    };
    const value = Reflect.get(target, key);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  return { locator: selector => wrap(page.locator(selector)) };
}

function stepPage(page) {
  const wrap = locator => new Proxy(locator, { get(target, key) {
    if (key === 'locator') return (...args) => wrap(target.locator(...args));
    const value = Reflect.get(target, key);
    return typeof value === 'function'
      ? (...args) => bounded(value.apply(target, args), 5000, 'locator ' + String(key)) : value;
  } });
  return new Proxy(page, { get(target, key) {
    if (key === 'locator') return (...args) => wrap(target.locator(...args));
    if (key === 'evaluate' || key === 'addStyleTag') return (...args) =>
      bounded(target[key](...args), 5000, 'page ' + String(key));
    const value = Reflect.get(target, key);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
}

test('NX264: existing tour performs the real Later action before every capture', { timeout: 150000 }, async t => {
  const { chromium } = await import(PW_URL);
  let server, browser;
  const session = { launches: 0, closed: false, software: true };
  const abort = () => { if (server) void bounded(server.kill(), 5000, 'abort owned Chromium').catch(() => {}); };
  t.signal.addEventListener('abort', abort, { once: true });
  try {
    server = await chromium.launchServer({
      ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}),
      headless: true, port: 0, timeout: 20000,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    });
    session.launches++;
    browser = await chromium.connect(server.wsEndpoint(), { timeout: 10000 });
    const context = await bounded(browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' }), 5000, 'context open');
    const page = stepPage(await bounded(context.newPage(), 5000, 'page open'));
    page.setDefaultTimeout(3000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));

    // Match the shared-launch consumer: the replacement exports only these four names.
    const adapter = path.join(OUT, 'launch-adapter.mjs');
    fs.writeFileSync(adapter, `export const openGame = async () => globalThis.__nx264OpenGame();
      export function args(a = process.argv.slice(2)) { return {
        get: (k,d) => { const i=a.indexOf('--'+k); return i<0?d:a[i+1]; }, has: k => a.includes('--'+k) }; }
      export const defaultOut = () => ${JSON.stringify(OUT)};
      export const mapdata = async () => ({ EXTRAS: { square: [0,0] }, LM: { opera: [0,0] } });\n`);
    const loader = path.join(OUT, 'launch-loader.mjs');
    fs.writeFileSync(loader, `export async function resolve(s,c,n) {
      const r=await n(s,c); return r.url===${JSON.stringify(new URL('../../tools/qa/launch.mjs', import.meta.url).href)}
        ? {url:${JSON.stringify(pathToFileURL(adapter).href)},shortCircuit:true} : r; }\n`);
    register(pathToFileURL(loader), import.meta.url);

    let sequence = 0;
    async function tour(mode) {
      const out = path.join(OUT, 'tour-' + mode);
      fs.mkdirSync(out, { recursive: true });
      await fixture(page, mode === 'refuse' ? 'refuse' : mode === 'missing' ? 'missing' : 'visible');
      await page.screenshot({ path: path.join(out, 'before.png'), timeout: 5000 });
      const trace = { mode, opens: 0, closes: 0, cleanUI: 0, captures: [], styles: [], waits: [] };
      const pg = new Proxy(page, { get(target, key) {
        if (key === 'evaluate') return async (fn, arg) => {
          const source = String(fn);
          if (source.includes('const { LANDMARKS }')) return [{ name: 'owned_landmark', x: 0, z: 0,
            yaw: 0, pitch: 0, dist: .1, tod: .38, d: 45, clear: true, side: 4,
            lens: 0, occ: 0, up: false, nTrees: 0, first: {}, tested: 1 }];
          if (source.includes('EXTRAS.square')) return [0, 0];
          if (source.includes('LM.opera')) return [0, 0];
          if (source.includes('hp.teleport')) return undefined;
          return target.evaluate(fn, arg);
        };
        if (key === 'waitForTimeout') return async ms => {
          trace.waits.push(ms);
          // Mount after cleanUI and after settling, including the final aerial shot.
          if (trace.cleanUI && mode === 'late') await target.evaluate(() => window.mountBanner('visible'));
        };
        if (key === 'addStyleTag') return async options => {
          trace.styles.push(options.content); return target.addStyleTag(options);
        };
        if (key === 'screenshot') return async options => {
          trace.captures.push({ file: path.basename(options.path), ...await state(target) });
          if (mode === 'screenshot-error') throw new Error('owned screenshot failure');
          return target.screenshot({ ...options, timeout: 5000 });
        };
        const value = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      } });
      const g = { pg, hpReadyMs: 1, errors: [], async cleanUI() {
        trace.cleanUI++;
        await page.evaluate(() => {
          for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
          for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls']) {
            const el = document.getElementById(id); if (el) el.style.display = 'none';
          }
        });
        if (mode === 'already-clean') await page.locator('[data-coach="resident.later"]').click({ timeout: 2000 });
      }, async close() { trace.closes++; } };
      globalThis.__nx264OpenGame = () => { trace.opens++; return g; };
      const argv = process.argv, exit = process.exit, sentinel = new Error('NX264_TOOL_EXIT');
      let status = null, error;
      process.argv = [process.execPath, path.join(ROOT, 'tools/tour.mjs'), '--out', out, '--wait', '0'];
      process.exit = code => { status = code; throw sentinel; };
      try { await import(new URL('../../tools/tour.mjs', import.meta.url).href + '?nx264=' + sequence++); }
      catch (caught) { if (caught !== sentinel) { status = 1; error = caught; trace.error = caught.stack; } }
      finally {
        process.argv = argv; process.exit = exit; delete globalThis.__nx264OpenGame;
        trace.status = status;
        fs.writeFileSync(path.join(out, 'trace.json'), JSON.stringify(trace, null, 2) + '\n');
        await page.screenshot({ path: path.join(out, 'after.png'), timeout: 5000 });
      }
      return { out, trace, status, error };
    }

    // This must fail behaviorally on the unchanged tour, before importing any new helper.
    const initial = await tour('late');
    save('source.json', { tour: hash(fs.readFileSync(path.join(ROOT, 'tools/tour.mjs'))) });
    assert.equal(initial.status, 0, initial.error?.stack);
    assert.equal(initial.trace.captures.length, 5, 'all landmark, traffic, night and aerial captures ran');
    assert.ok(initial.trace.captures.every((shot, i) => !shot.visible && shot.paused &&
      shot.clicks === i + 1 && shot.pauseEvents === i + 1 && shot.trusted.every(Boolean)),
    'NX264_TOUR_LATER_BEFORE_CAPTURE: every screenshot must follow a trusted Later click and paused event');
    assert.equal(initial.trace.opens, 1); assert.equal(initial.trace.closes, 1);
    assert.equal(initial.trace.cleanUI, 1);
    assert.deepEqual(initial.trace.styles, ['.v2-origin-layer { display: none !important; }']);
    assert.deepEqual(initial.trace.captures.map(s => s.file), ['tour-owned_landmark.png',
      'tour-traffic_junction.png', 'tour-traffic_square.png', 'tour-night_opera.png', 'tour-aerial_center.png']);
    const rows = JSON.parse(fs.readFileSync(path.join(initial.out, 'tour-ui-cleanup.json')));
    assert.equal(rows.length, initial.trace.captures.length);
    for (const [i, row] of rows.entries()) {
      assert.equal(row.file, initial.trace.captures[i].file);
      assert.equal(row.shot, row.file.slice(5, -4));
      assert.equal(row.observed, 'visible'); assert.equal(row.attemptedClick, true);
      assert.equal(row.success, true); assert.equal(row.captured, true);
      const png = fs.readFileSync(path.join(initial.out, row.file));
      assert.equal(png.readUInt32BE(16), 1280); assert.equal(png.readUInt32BE(20), 720);
    }

    const { dismissTourCoach } = await import('../../tools/qa/tour_cleanup.mjs');
    for (const kind of ['absent', 'hidden', 'css-hidden', 'visible', 'delayed']) {
      await t.test('helper: ' + kind, async () => {
        await fixture(page, kind);
        await page.screenshot({ path: path.join(OUT, kind + '-before.png'), timeout: 5000 });
        const calls = { click: 0, waitFor: 0 };
        const result = await dismissTourCoach(observedPage(page, calls));
        const current = await state(page);
        const noop = ['absent', 'hidden', 'css-hidden'].includes(kind);
        assert.equal(result.observed, kind === 'absent' ? 'absent' : noop ? 'hidden' : 'visible');
        assert.equal(result.outcome, noop ? 'noop' : 'dismissed');
        assert.equal(result.attemptedClick, !noop); assert.equal(result.success, true);
        assert.equal(calls.click, noop ? 0 : 1); assert.equal(calls.waitFor, noop ? 0 : 1);
        assert.equal(current.clicks, noop ? 0 : 1); assert.equal(current.pauseEvents, noop ? 0 : 1);
        assert.equal(current.paused, !noop); assert.equal(current.visible, false);
        assert.ok(current.trusted.every(Boolean));
        save(kind + '.json', { result, current, calls });
        await page.screenshot({ path: path.join(OUT, kind + '-after.png'), timeout: 5000 });
      });
    }

    await t.test('helper: late mount after an absent check', async () => {
      await fixture(page, 'absent');
      const first = await dismissTourCoach(page);
      assert.equal(first.outcome, 'noop');
      await page.evaluate(() => new Promise(resolve => setTimeout(() => { window.mountBanner('visible'); resolve(); }, 20)));
      await page.screenshot({ path: path.join(OUT, 'late-before.png'), timeout: 5000 });
      const result = await dismissTourCoach(page), current = await state(page);
      assert.equal(result.outcome, 'dismissed'); assert.equal(current.clicks, 1);
      assert.equal(current.pauseEvents, 1); assert.equal(current.paused, true); assert.equal(current.visible, false);
      save('late.json', { first, result, current });
      await page.screenshot({ path: path.join(OUT, 'late-after.png'), timeout: 5000 });
    });

    for (const kind of ['missing', 'disabled', 'refuse']) {
      await t.test('helper rejects: ' + kind, async () => {
        await fixture(page, kind);
        await page.screenshot({ path: path.join(OUT, kind + '-before.png'), timeout: 5000 });
        const start = Date.now();
        let failure;
        await assert.rejects(() => dismissTourCoach(page), error => {
          failure = { message: error.message, cleanup: error.cleanup };
          assert.match(error.message, /resident-coach/);
          assert.match(error.message, /resident\.later/);
          assert.equal(error.cleanup.observed, 'visible');
          assert.equal(error.cleanup.attemptedClick, kind === 'refuse');
          assert.equal(error.cleanup.success, false);
          return true;
        });
        assert.ok(Date.now() - start < 7000, 'rejection has a bounded deadline');
        const current = await state(page);
        assert.equal(current.clicks, kind === 'refuse' ? 1 : 0);
        assert.equal(current.pauseEvents, 0); assert.equal(current.paused, false); assert.equal(current.visible, true);
        save(kind + '.json', { failure, current });
        await page.screenshot({ path: path.join(OUT, kind + '-after.png'), timeout: 5000 });
      });
    }

    for (const mode of ['missing', 'refuse', 'screenshot-error', 'already-clean']) {
      await t.test('tour lifecycle and evidence: ' + mode, async () => {
        const result = await tour(mode);
        assert.equal(result.trace.opens, 1); assert.equal(result.trace.closes, 1, 'finally closes the existing game once');
        const evidence = JSON.parse(fs.readFileSync(path.join(result.out, 'tour-ui-cleanup.json')));
        if (mode === 'already-clean') {
          assert.equal(result.status, 0); assert.equal(evidence.length, 5);
          assert.ok(evidence.every(row => row.observed === 'hidden' && row.outcome === 'noop' &&
            !row.attemptedClick && row.success && row.captured));
          assert.ok(result.trace.captures.every(shot => shot.clicks === 1 && !shot.visible));
        } else {
          assert.equal(result.status, 1); assert.equal(evidence.length, 1);
          assert.equal(evidence[0].file, 'tour-owned_landmark.png');
          assert.equal(evidence[0].observed, 'visible'); assert.equal(evidence[0].success, false);
          assert.equal(evidence[0].attemptedClick, mode !== 'missing'); assert.equal(evidence[0].captured, false);
          assert.match(evidence[0].diagnostic, mode === 'screenshot-error' ? /owned screenshot failure/ : /resident-coach/);
          assert.equal(result.trace.captures.length, mode === 'screenshot-error' ? 1 : 0);
          assert.equal(fs.existsSync(path.join(result.out, 'tour-owned_landmark.png')), false);
          assert.match(result.error.message, /tour-owned_landmark\.png/);
        }
      });
    }

    await t.test('source contracts: selector arrow and shared-launch exports stay compatible', () => {
      const tourSource = fs.readFileSync(path.join(ROOT, 'tools/tour.mjs'), 'utf8');
      const helperSource = fs.readFileSync(path.join(ROOT, 'tools/qa/tour_cleanup.mjs'), 'utf8');
      const selectors = [], launchImports = [], screenshots = [], helperCalls = [];
      walk(parse(tourSource), node => {
        if (node.type === 'AssignmentExpression' && node.left.name === 'stops' && node.right.type === 'AwaitExpression') selectors.push(node);
        if (node.type === 'ImportDeclaration' && node.source.value === './qa/launch.mjs') launchImports.push(node);
        if (node.type === 'CallExpression' && node.callee.property?.name === 'screenshot') screenshots.push(node);
        if (node.type === 'CallExpression' && node.callee.name === 'dismissTourCoach') helperCalls.push(node);
      });
      assert.equal(selectors.length, 1, 'x0a must find exactly one stops = await assignment');
      const arrow = selectors[0].right.argument.arguments[0];
      assert.equal(arrow.type, 'ArrowFunctionExpression');
      assert.equal(hash(tourSource.slice(arrow.start, arrow.end)), 'a64b90c502d16620ecd8df6f1cdf4b14add678d9014b8244dce90a9c3d36c036', 'camera selector stays byte-identical');
      assert.equal(launchImports.length, 1);
      assert.ok(launchImports[0].specifiers.every(s => s.type === 'ImportSpecifier' &&
        ['openGame', 'args', 'defaultOut', 'mapdata'].includes(s.imported.name)));
      assert.doesNotMatch(helperSource, /launch\.mjs/);
      assert.match(helperSource, /export async function dismissTourCoach\b/);
      assert.equal(typeof dismissTourCoach, 'function');
      assert.match(tourSource, /await g\.cleanUI\(\)/);
      assert.equal(screenshots.length, 1, 'all captures share the guarded screenshot function');
      assert.equal(helperCalls.length, 1); assert.ok(helperCalls[0].start < screenshots[0].start);
      assert.match(tourSource, /await captureTourShot\(s\.name\)/);
      assert.match(tourSource, /await captureTourShot\('aerial_center'\)/);
    });
    assert.deepEqual(pageErrors, []);
  } finally {
    try { if (browser) await bounded(browser.close(), 5000, 'browser close'); }
    finally {
      if (server) {
        try { await bounded(server.close(), 5000, 'owned Chromium close'); }
        finally {
          if (server.process().exitCode === null && server.process().signalCode === null) await bounded(server.kill(), 5000, 'owned Chromium kill');
          session.closed = server.process().exitCode !== null || server.process().signalCode !== null;
        }
      }
      save('session.json', session);
      console.log('NX264_EVIDENCE ' + OUT);
      t.signal.removeEventListener('abort', abort);
    }
  }
  assert.equal(session.launches, 1); assert.equal(session.closed, true);
});
