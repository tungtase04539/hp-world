#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { acquireGpu, gpuChromeArgs } from './gpulock.mjs';
import { PW_URL } from './pw.mjs';

const args = process.argv.slice(2), arg = (key, fallback) => { const i = args.indexOf(`--${key}`); return i < 0 ? fallback : args[i + 1]; };
const jobs = [...new Set(arg('jobs', 'musician').split(','))];
if (jobs.some(j => !['musician', 'photo', 'guide', 'mechanic', 'market', 'fishing'].includes(j))) throw Error('--jobs musician|photo,guide|mechanic,market|fishing');
const review = args.includes('--review');
const out = path.resolve(arg('out', review ? `jobs-out/G6aFUFU/owner-${new Date().toISOString().replace(/[:.]/g, '-')}` : '/work/evidence/g6a/shots'));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
if (review) { await reviewMusician(); process.exit(process.exitCode || 0); }
fs.mkdirSync(out, { recursive: true });
const save = (name, data) => fs.writeFileSync(path.join(out, name), JSON.stringify(data, null, 2) + '\n');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const listener = net.createServer(); await new Promise(resolve => listener.listen(0, '127.0.0.1', resolve));
const cdpPort = listener.address().port; await new Promise(resolve => listener.close(resolve));
const helperLog = fs.openSync(path.join(out, 'game-shot.log'), 'w');
const helper = spawn(process.execPath, ['/opt/box/game-shot.mjs', '--root', root, '--name', 'g6-stage', '--out', path.join(out, 'box'),
  '--path', `/tools/qa/g6_stage.html?jobs=${jobs.join(',')}&clock=manual&box=1`, '--w', '390', '--h', '844', '--start', 'off', '--title-shot', 'off',
  '--shots', '1', '--frames', '0', '--settle-s', '0', '--ready-timeout-s', '240', '--timeout-s', '300', '--chrome-arg', `--remote-debugging-port=${cdpPort}`],
{ cwd: root, stdio: ['ignore', helperLog, helperLog] });
const helperDone = new Promise(resolve => helper.once('exit', (code, signal) => resolve({ code, signal })));
const result = { jobs, browserOwner: '/opt/box/game-shot.mjs', sessions: [], layouts: [], budgets: {}, feedback: {}, cleanup: [], errors: [], screenshots: [], pass: false };
let browser, page, cdp;
async function touch(selector) {
  const box = await page.locator(selector).boundingBox(); assert.ok(box, `missing touch control: ${selector}`);
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function drive(action) {
  if (action.type === 'key') await page.keyboard.press(action.code);
  else if (action.type === 'keyDown') await page.keyboard.down(action.code);
  else if (action.type === 'keyUp') await page.keyboard.up(action.code);
  else if (action.type === 'tap') await touch(action.selector);
  else if (['pointerDown', 'pointerUp', 'pointerMove'].includes(action.type)) {
    const b = action.selector ? await page.locator(action.selector).boundingBox() : null;
    const point = b ? { x: b.x + b.width * (action.position?.[0] ?? .5), y: b.y + b.height * (action.position?.[1] ?? .5) } : null;
    if (action.pointer === 'touch') {
      if (action.type !== 'pointerUp') assert.ok(point, 'touch pointer needs a visible selector');
      await cdp.send('Input.dispatchTouchEvent', { type: action.type === 'pointerDown' ? 'touchStart' : action.type === 'pointerUp' ? 'touchEnd' : 'touchMove', touchPoints: point && action.type !== 'pointerUp' ? [point] : [] });
    } else {
      if (point) await page.mouse.move(point.x, point.y);
      if (action.type === 'pointerDown') await page.mouse.down(); else if (action.type === 'pointerUp') await page.mouse.up();
    }
  }
  else if (action.type === 'input') { await page.locator(action.selector).fill(String(action.value)); await page.locator(action.selector).press('Tab'); }
  else if (action.type === 'select') await page.locator(action.selector).selectOption(String(action.value));
  else if (action.type === 'drag') {
    const b = await page.locator(action.selector).boundingBox(); assert.ok(b);
    const from = { x: b.x + b.width * action.from[0], y: b.y + b.height * action.from[1] }, to = { x: b.x + b.width * action.to[0], y: b.y + b.height * action.to[1] };
    if (action.pointer === 'touch') {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (to.x - from.x) * i / 8, y: from.y + (to.y - from.y) * i / 8 }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps: 8 }); await page.mouse.up(); }
  } else throw Error(`unsupported QA action: ${action.type}`);
  if (action.waitForLogCount !== undefined) {
    assert.ok(Number.isSafeInteger(action.waitForLogCount) && action.waitForLogCount >= 0, 'invalid expected UI log count');
    // In particular, let photo encoding/other async handlers record their
    // snapshot before moving the injected task clock to the next instruction.
    await page.waitForFunction(n => __g6Stage.getState().session.log.length >= n, action.waitForLogCount, { timeout: 60000 });
  }
}
async function screenshot(name) { await page.screenshot({ path: path.join(out, name), timeout: 60000 }); result.screenshots.push(name); }
async function geometry() {
  return page.evaluate(() => {
    const viewport = { width: innerWidth, height: innerHeight };
    const targets = [...document.querySelectorAll('#stage button')].filter(e => !e.hidden && getComputedStyle(e).display !== 'none').map(e => { const b = e.getBoundingClientRect(); return { action: e.dataset.serviceAction, primary: e.classList.contains('g6-action') || e.dataset.servicePrimary === 'true', x: b.x, y: b.y, width: b.width, height: b.height, disabled: e.disabled }; });
    const errors = [];
    for (const t of targets) {
      const minimum = t.primary ? 48 : 44;
      if (t.width + .1 < minimum || t.height + .1 < minimum) errors.push(`small target ${t.action}`);
      if (t.x < -.1 || t.y < -.1 || t.x + t.width > innerWidth + .1 || t.y + t.height > innerHeight + .1) errors.push(`offscreen ${t.action}`);
    }
    for (let i = 0; i < targets.length; i++) for (let j = i + 1; j < targets.length; j++) {
      const a = targets[i], b = targets[j], dx = Math.max(a.x - b.x - b.width, b.x - a.x - a.width, 0), dy = Math.max(a.y - b.y - b.height, b.y - a.y - a.height, 0);
      if (dx < 7.9 && dy < 7.9) errors.push(`target gap ${a.action}/${b.action}`);
    }
    return { viewport, targets, errors, horizontalOverflow: document.documentElement.scrollWidth > innerWidth };
  });
}
try {
  let endpoint;
  for (let i = 0; i < 300; i++) {
    try { endpoint = await (await fetch(`http://127.0.0.1:${cdpPort}/json/version`)).json(); if (endpoint.webSocketDebuggerUrl) break; } catch {}
    if (helper.exitCode !== null) throw Error('game-shot exited before CDP readiness');
    await delay(100);
  }
  assert.ok(endpoint?.webSocketDebuggerUrl, 'Chromium CDP did not become ready');
  const { chromium } = await import(process.env.PW_PATH || '/usr/local/lib/node_modules/playwright-core/index.mjs');
  browser = await chromium.connectOverCDP(`http://127.0.0.1:${cdpPort}`);
  result.chromium = browser.version();
  for (let i = 0; i < 300; i++) {
    page = browser.contexts()[0]?.pages().find(p => p.url().includes('g6_stage.html'));
    if (page) break; await delay(100);
  }
  assert.ok(page, 'game-shot stage page missing');
  page.on('pageerror', e => result.errors.push(String(e.message)));
  page.on('response', r => { if (r.status() >= 400) result.errors.push(`${r.status()} ${r.url()}`); });
  await page.waitForFunction(() => window.__g6Stage, null, { timeout: 60000 });
  const ready = await page.evaluate(() => ({ ready: __g6Stage.ready, error: __g6Stage.error })); assert.equal(ready.ready, true, ready.error);
  cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  for (const job of jobs) {
    for (const input of ['keyboard', 'touch']) {
      await page.setViewportSize(input === 'keyboard' ? { width: 1280, height: 720 } : { width: 390, height: 844 });
      await page.evaluate(({ job, input }) => __g6Stage.mountJob(job, { mode: input }), { job, input });
      const plan = await page.evaluate(input => __g6Stage.plan(input), input);
      assert.ok(Array.isArray(plan) && plan.length >= 2, `${job}: no complete UI plan`);
      for (const action of plan) {
        assert.ok(Number.isFinite(action.atMs), 'plan needs task-relative milliseconds');
        if (Number.isFinite(action.cueAtMs)) await page.evaluate(ms => { if (ms > __g6Stage.getState().nowMs) __g6Stage.advanceTo(ms); }, action.cueAtMs);
        await page.evaluate(ms => __g6Stage.advanceTo(ms), action.atMs); await drive(action);
      }
      const state = await page.evaluate(() => __g6Stage.getState());
      assert.equal(state.session.finished, true, `${job}/${input}: UI did not finish`);
      assert.equal(state.session.score.valid, true); assert.ok(Number.isFinite(state.session.score.quality));
      assert.ok(state.session.inputs.every(i => i.source.trusted));
      assert.ok(state.session.log.at(-1).atMs >= state.task.minimumDurationMs, 'run must reach the real scheduled minimum');
      result.sessions.push({ job, input, eventCount: state.session.log.length, durationMs: state.session.log.at(-1).atMs, logBytes: state.session.logBytes, score: state.session.score, actualTrustedInputs: state.session.inputs.length });
      result.cleanup.push(await page.evaluate(() => __g6Stage.dispose()));
      const count = state.session.log.length;
      await page.keyboard.press('KeyF');
      assert.equal((await page.evaluate(() => __g6Stage.getState())).session.log.length, count, 'disposed listener recorded input');
      await page.evaluate(job => __g6Stage.mountJob(job, { mode: 'cancel' }), job);
      if (input === 'keyboard') await page.keyboard.press('Escape'); else await touch('[data-service-action="cancel"]');
      assert.equal((await page.evaluate(() => __g6Stage.getState())).session.cancelled, true);
      result.cleanup.push(await page.evaluate(() => __g6Stage.dispose()));
    }
    await page.evaluate(job => __g6Stage.mountJob(job, { mode: 'layout' }), job);
    result.budgets[job] = await page.evaluate(() => __g6Stage.budgetSnapshot());
    assert.ok(result.budgets[job].every(b => b.withinBudget));
    const preview = await page.evaluate(() => __g6Stage.plan('touch')[0]);
    await page.evaluate(ms => __g6Stage.advanceTo(ms), preview.atMs);
    for (const [name, width, height] of [['pc', 1280, 720], ['portrait', 390, 844], ['landscape', 844, 390]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => __g6Stage.advanceTo(__g6Stage.getState().nowMs));
      const layout = await geometry(); result.layouts.push({ job, name, ...layout });
      assert.deepEqual(layout.errors, [], `${job}/${name}`); assert.equal(layout.horizontalOverflow, false);
      await screenshot(`${job}-${name}.png`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const before = await page.locator('[data-service-action="lane-0"]').boundingBox().catch(() => null);
    if (before) {
      await touch('[data-service-action="left-handed"]');
      const after = await page.locator('[data-service-action="lane-0"]').boundingBox(); assert.ok(after.x > before.x, 'left-handed controls did not mirror');
    } else await touch('[data-service-action="left-handed"]');
    // Show an actual graded state before checking it without colour.
    const feedbackPlan = await page.evaluate(() => __g6Stage.plan('touch'));
    for (const action of feedbackPlan) {
      if (Number.isFinite(action.cueAtMs)) await page.evaluate(ms => { if (ms > __g6Stage.getState().nowMs) __g6Stage.advanceTo(ms); }, action.cueAtMs);
      await page.evaluate(ms => __g6Stage.advanceTo(ms), action.atMs); await drive(action);
      if (await page.locator('.g6-feedback-word').textContent()) break;
    }
    result.feedback[job] = await page.evaluate(() => ({ word: document.querySelector('.g6-feedback-word')?.textContent, shape: document.querySelector('.g6-feedback-shape')?.dataset.shape }));
    assert.ok(result.feedback[job].word && result.feedback[job].shape, 'feedback must use a word and shape');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.evaluate(() => { __g6Stage.setSettings({ reducedMotion: true }); document.documentElement.style.filter = 'grayscale(1)'; });
    await screenshot(`${job}-gray-reduced.png`);
    await page.evaluate(() => { document.documentElement.style.filter = ''; });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => __g6Stage.dispose());
  }
  // Exercise the shared hold port through actual touch controls, in both modes.
  await page.evaluate(() => __g6Stage.holdProbe());
  const selector = '[data-service-action="hold-probe"]', b = await page.locator(selector).boundingBox(), point = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
  await page.evaluate(() => __g6Stage.advanceTo(400));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch('[data-service-action="tap-to-hold"]');
  await page.evaluate(() => __g6Stage.advanceTo(600)); await touch(selector);
  await page.evaluate(() => __g6Stage.advanceTo(1000)); await touch(selector);
  result.holdRecords = await page.evaluate(() => __g6Stage.holdRecords());
  assert.deepEqual(result.holdRecords.map(e => e.kind), ['press', 'release', 'press', 'release']);
  assert.deepEqual(result.holdRecords.map(e => e.atMs), [0, 400, 600, 1000]);
  result.cleanup.push(await page.evaluate(() => __g6Stage.dispose()));
  // Port behavior for later mounts; this is distinct from their UI wiring proof.
  await page.evaluate(job => __g6Stage.mountJob(job, { mode: 'port-contract' }), jobs[0]);
  result.portContract = await page.evaluate(async () => {
    const ports = __g6Stage.getPorts(), initial = ports.camera.read();
    ports.scene.set({ origin: { x: 0, y: 0, z: 0 }, actors: [{ id: 'probe-subject', kind: 'npc', position: { x: 1, y: 1, z: 0 }, size: { x: 1, y: 2, z: 1 } }] });
    ports.camera.setPose({ position: { x: 2, y: 0, z: 0 }, camera: { x: 3, y: 2, z: 8, qx: 0, qy: 0, qz: 0, qw: 1, fov: 50 }, landmarkId: 'opera', tags: ['stage-placeholder'] });
    const pending = ports.camera.capture();
    __g6Stage.advanceTo(100); // encoding must retain the earlier snapshot
    const captured = await pending, snapshot = ports.scene.inspect(), second = await ports.camera.capture();
    return { initial, actual: ports.camera.read(), rendered: snapshot, captured: { elapsedMs: ports.clock.captureToElapsedMs(captured.capturedAtMs), position: captured.position, camera: captured.camera, photoId: captured.photoId, bytes: captured.blob.size }, secondId: second.photoId };
  });
  assert.equal(result.portContract.captured.elapsedMs, 0, 'capture must snapshot metadata before encoding');
  assert.equal(result.portContract.captured.position.x, 2); assert.equal(result.portContract.captured.camera.x, 3);
  assert.equal(result.portContract.rendered.actors[0].position.x, 1);
  assert.equal(result.portContract.rendered.camera.x, 3);
  assert.ok(result.portContract.captured.bytes > 0); assert.notEqual(result.portContract.captured.photoId, result.portContract.secondId);
  result.cleanup.push(await page.evaluate(() => __g6Stage.dispose()));
  assert.deepEqual(await page.evaluate(() => __g6Stage.getPorts().camera.read()), result.portContract.initial, 'camera port must restore on dispose');
  await page.evaluate(job => __g6Stage.mountJob(job, { mode: 'box-snapshot' }), jobs[0]);
  const first = await page.evaluate(() => __g6Stage.plan('touch')[0]);
  await page.evaluate(ms => __g6Stage.advanceTo(ms), first.atMs); await drive(first);
  save('actual-inputs.json', await page.evaluate(() => __g6Stage.exportEvidence()));
  const errors = await page.evaluate(() => __g6Stage.exportEvidence().errors); assert.deepEqual(errors, []);
  await page.evaluate(() => __g6Stage.releaseBoxHarness());
  result.helper = await helperDone;
  assert.equal(result.helper.code, 0, 'game-shot helper failed; inspect box/g6-stage/summary.json');
  const boxSummary = JSON.parse(fs.readFileSync(path.join(out, 'box/g6-stage/summary.json'), 'utf8'));
  assert.equal(boxSummary.pass, true); result.boxAdapter = { pass: boxSummary.pass, tier: boxSummary.tier, gpu: boxSummary.gpu, note: 'QA stage adapter only, not game boot' };
  assert.deepEqual(result.errors, []); result.pass = true;
} catch (error) {
  result.errors.push(String(error.stack || error));
  if (page) {
    try { save('failed-actual-inputs.json', await page.evaluate(() => __g6Stage?.exportEvidence?.())); } catch {}
    try { await screenshot('failed.png'); } catch {}
  }
  helper.kill('SIGTERM'); await helperDone;
} finally {
  fs.closeSync(helperLog); save('summary.json', result);
  // The helper owns/closed the one browser; no second launcher is used here.
  if (browser?.isConnected()) await browser.close();
}
console.log(JSON.stringify({ pass: result.pass, jobs, sessions: result.sessions, errors: result.errors, out }, null, 2));
process.exitCode = result.pass ? 0 : 1;

// Fresh, portable owner review. Defaults to real hardware and never silently
// falls back to software. The existing helper-driven functional run stays above.
// node tools/qa/gpulock.mjs run -- node tools/qa/g6_shots.mjs --review --gpu --out <NEW-directory>
async function reviewMusician() {
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.mkdirSync(out); // Refuse reuse, including a directory containing old PNGs.
  const legacySummary = path.join(root, 'jobs-out/G6aFUFU/owner/summary.json');
  const summary = { job: 'G6aFUFU follow-up', baseline: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(),
    startedAt: new Date().toISOString(), scope: 'isolated G6 QA stage with G14 kit double; no world or performance claim',
    hardwareRequested: !args.includes('--software'), hardwareProof: false, motionCheckRequested: args.includes('--motion-check'), pass: false, status: 'running',
    legacyOwnerSummaryRemoved: fs.existsSync(legacySummary), sourceHashes: {}, shots: [], reducedMotion: [], errors: [] };
  fs.rmSync(legacySummary, { force: true });
  const hash = bytes => createHash('sha256').update(bytes).digest('hex');
  for (const file of ['tools/qa/g6_shots.mjs', 'tools/qa/g6_stage.html', 'css/v2/service.css', 'js/jobs4/service/musician.js', 'js/jobs4/service/frame.js', 'js/shared/v2/jobs/service/musician.js']) {
    summary.sourceHashes[file] = hash(fs.readFileSync(path.join(root, file)));
  }
  const save = () => fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
  const hardware = info => Boolean(info.available && info.unmasked &&
    !/swiftshader|llvmpipe|lavapipe|software|basic render|\bwarp\b|virgl|virtualbox|vmware|parallels/i.test(info.renderer) &&
    /nvidia|geforce|radeon|\bamd\b|\bati\b|intel|apple|adreno|mali|powervr/i.test(info.renderer));
  const rendererInfo = () => {
    const canvas = document.querySelector('canvas') || document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return { available: false, unmasked: false, renderer: 'WebGL2 unavailable' };
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return { available: true, unmasked: Boolean(debug), renderer: gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
      vendor: gl.getParameter(debug ? debug.UNMASKED_VENDOR_WEBGL : gl.VENDOR), version: gl.getParameter(gl.VERSION) };
  };
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp' };
  let browser, server, release, phase = 'hardware-probe';
  save();
  try {
    assert.deepEqual(jobs, ['musician'], '--review is for musician only');
    assert.ok(!(args.includes('--gpu') && args.includes('--software')), 'choose --gpu or --software');
    release = await acquireGpu('G6aFUFU owner review');
    const moduleURL = PW_URL.startsWith('file:') ? PW_URL : pathToFileURL(path.resolve(PW_URL)).href;
    const { chromium } = await import(moduleURL);
    const chromeArgs = ['--no-sandbox', '--disable-dev-shm-usage', ...gpuChromeArgs()];
    if (!summary.hardwareRequested) chromeArgs.push('--use-angle=swiftshader', '--enable-unsafe-swiftshader');
    else if (process.platform === 'win32') chromeArgs.push('--use-angle=d3d11');
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, headless: true, args: chromeArgs });
    summary.chromium = browser.version(); summary.chromeArgs = chromeArgs;
    const probeContext = await browser.newContext({ serviceWorkers: 'block' });
    const probe = await probeContext.newPage();
    summary.probe = await probe.evaluate(rendererInfo);
    summary.hardwareProof = hardware(summary.probe); save();
    await probeContext.close();
    assert.ok(!summary.hardwareRequested || summary.hardwareProof, `Real GPU not verified: ${summary.probe.renderer}`);

    server = createServer(async (req, res) => {
      try {
        const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
        if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
        const bytes = await fs.promises.readFile(file);
        res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' }).end(bytes);
      } catch { res.writeHead(404).end(); }
    });
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const url = `http://127.0.0.1:${server.address().port}/tools/qa/g6_stage.html?jobs=musician&clock=manual`;
    for (const [device, width, height] of [['phone', 390, 844], ['pc', 1280, 720]]) {
      for (const theme of ['day', 'night']) {
        phase = `${device}-${theme}`;
        const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: device === 'phone', isMobile: device === 'phone', serviceWorkers: 'block', reducedMotion: 'no-preference' });
        try {
          const page = await context.newPage();
          page.on('pageerror', error => summary.errors.push({ phase, type: 'pageerror', message: error.message }));
          page.on('console', message => { if (message.type() === 'error') summary.errors.push({ phase, type: 'console', message: message.text() }); });
          page.on('requestfailed', request => summary.errors.push({ phase, type: 'requestfailed', url: request.url(), message: request.failure()?.errorText }));
          page.on('response', response => { if (response.status() >= 400) summary.errors.push({ phase, type: 'http', status: response.status(), url: response.url() }); });
          await page.goto(url, { waitUntil: 'networkidle' });
          await page.waitForFunction(() => window.__g6Stage, null, { timeout: 60000 });
          assert.equal(await page.evaluate(() => __g6Stage.ready), true, await page.evaluate(() => __g6Stage.error));
          await page.evaluate(async theme => { document.documentElement.dataset.theme = theme; await document.fonts.ready; }, theme);
          const gpu = await page.evaluate(rendererInfo);
          summary.hardwareProof = summary.hardwareProof && hardware(gpu);
          assert.ok(!summary.hardwareRequested || hardware(gpu), `Stage GPU not verified: ${gpu.renderer}`);
          const settle = () => page.evaluate(async () => {
            // Let styles create their transitions before awaiting their finish,
            // then allow the completed pose to reach the compositor.
            await new Promise(resolve => requestAnimationFrame(resolve));
            await Promise.all(document.getAnimations().map(a => a.finished.catch(() => {})));
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          });
          async function show(state, settings = {}) {
            await page.evaluate(settings => __g6Stage.mountJob('musician', { mode: 'owner-review', settings }), settings);
            let input = null;
            if (state !== 'rest') {
              const action = await page.evaluate(code => __g6Stage.plan('keyboard').find(a => a.code === code), state);
              assert.ok(action, `missing ${state} cue`);
              await page.evaluate(action => { __g6Stage.advanceTo(action.cueAtMs); __g6Stage.advanceTo(action.atMs); }, action);
              await page.keyboard.press(state);
              input = await page.evaluate(() => __g6Stage.getState().session.inputs[0]);
              assert.equal(input?.source.trusted, true, 'pose needs real browser input');
              assert.equal(input.source.code, state);
              assert.equal(await page.locator('.g6-feedback-word').textContent(), 'Chuẩn!');
            }
            await settle();
            return input;
          }
          let normalRest;
          for (const state of ['rest', 'KeyF', 'KeyJ']) {
            const input = await show(state);
            const geometry = await page.evaluate(() => {
              const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
              const figure = rect('.g6-musician-figure'), artist = rect('.g6-musician-body'), label = rect('.g6-provisional'), toast = rect('.g6-feedback');
              const overlaps = (a, b) => Math.min(a.right, b.right) > Math.max(a.x, b.x) && Math.min(a.bottom, b.bottom) > Math.max(a.y, b.y);
              return { figure, artist, label, toast, toastTop: getComputedStyle(document.querySelector('.g6-feedback')).top,
                toastText: document.querySelector('.g6-feedback-word').textContent, toastOverlapsLabel: overlaps(toast, label),
                pose: document.querySelector('.g6-musician-figure').dataset.pose, horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
                targets: [...document.querySelectorAll('#stage button')].filter(el => getComputedStyle(el).display !== 'none').map(el => ({ action: el.dataset.serviceAction, primary: el.classList.contains('g6-action'), ...rect(`[data-service-action="${el.dataset.serviceAction}"]`) })) };
            });
            const name = `${phase}-${state}.png`;
            await page.screenshot({ path: path.join(out, name), timeout: 60000 });
            const crop = await page.locator('.g6-musician-figure').screenshot({ timeout: 60000 });
            summary.shots.push({ name, device, theme, state, gpu, input, geometry, artistPngSha256: hash(crop) }); save();
            if (state === 'rest') { normalRest = crop; fs.writeFileSync(path.join(out, `${phase}-artist-rest.png`), crop); }
            assert.equal(geometry.pose, state === 'rest' ? 'rest' : state === 'KeyF' ? 'left' : 'right');
            assert.ok(geometry.artist.height >= 160, `${phase}/${state}: artist ${geometry.artist.height}px < 160px`);
            assert.equal(geometry.horizontalOverflow, false);
            if (state !== 'rest') {
              assert.equal(geometry.toastOverlapsLabel, false, `${phase}/${state}: toast overlaps provisional label`);
              if (device === 'pc') assert.equal(geometry.toastTop, '72px');
              assert.notEqual(hash(crop), hash(normalRest), 'input pose must visibly change the artist');
            }
            for (const target of geometry.targets) {
              const minimum = target.primary ? 48 : 44;
              assert.ok(target.width >= minimum && target.height >= minimum, `small target: ${target.action}`);
              assert.ok(target.x >= 0 && target.y >= 0 && target.right <= width && target.bottom <= height, `offscreen target: ${target.action}`);
            }
            if (state !== 'rest') {
              await page.evaluate(() => __g6Stage.advanceTo(__g6Stage.getState().nowMs + 321)); await settle();
              assert.equal(await page.locator('.g6-musician-figure').getAttribute('data-pose'), 'rest');
              const restored = await page.locator('.g6-musician-figure').screenshot();
              Object.assign(summary.shots.at(-1), { restoredPngSha256: hash(restored), restoredPixelsEqual: hash(restored) === hash(normalRest) }); save();
              if (hash(restored) !== hash(normalRest)) fs.writeFileSync(path.join(out, `${phase}-${state}-restore-difference.png`), restored);
              if (summary.motionCheckRequested) assert.equal(hash(restored), hash(normalRest), 'artist must return to identical rest pixels');
            }
          }
          for (const source of summary.motionCheckRequested ? ['setting', 'os', 'both'] : []) {
            await page.emulateMedia({ reducedMotion: source === 'setting' ? 'no-preference' : 'reduce' });
            const hashes = {};
            for (const state of ['rest', 'KeyF', 'KeyJ']) {
              await show(state, { reducedMotion: source !== 'os' });
              const crop = await page.locator('.g6-musician-figure').screenshot({ timeout: 60000 });
              hashes[state] = hash(crop);
              if (source === 'both' && state === 'rest') fs.writeFileSync(path.join(out, `${phase}-reduced.png`), crop);
              if (hashes[state] !== hash(normalRest)) {
                fs.writeFileSync(path.join(out, `${phase}-${source}-${state}-reduced-failed.png`), crop);
                summary.reducedFailure = await page.evaluate(() => [...document.querySelectorAll('.g6-musician-figure, .g6-musician-figure g')].map(el => ({ class: el.getAttribute('class'), transform: getComputedStyle(el).transform, rect: el.getBoundingClientRect().toJSON() })));
                save();
              }
              assert.equal(hashes[state], hash(normalRest), `${phase}/${source}/${state}: reduced motion changed rest pixels`);
            }
            summary.reducedMotion.push({ device, theme, source, hashes, identicalToRest: true });
          }
          const stageErrors = await page.evaluate(() => __g6Stage.exportEvidence().errors);
          assert.deepEqual(stageErrors, []);
          await page.evaluate(() => __g6Stage.dispose()); save();
        } finally { await context.close(); }
      }
    }
    assert.equal(summary.shots.length, 12);
    assert.deepEqual(summary.errors, []);
    summary.pass = true; summary.status = 'complete';
  } catch (error) {
    summary.errors.push({ phase, type: 'review', message: String(error.stack || error) });
    summary.status = phase === 'hardware-probe' && summary.hardwareRequested && !summary.hardwareProof ? 'blocked' : 'failed';
  } finally {
    try { await browser?.close(); } catch (error) { summary.errors.push({ phase: 'cleanup', message: String(error) }); summary.pass = false; }
    if (server?.listening) await new Promise(resolve => server.close(resolve));
    release?.(); summary.finishedAt = new Date().toISOString(); save();
  }
  console.log(JSON.stringify({ out, pass: summary.pass, hardwareProof: summary.hardwareProof, shots: summary.shots.length, errors: summary.errors }, null, 2));
  process.exitCode = summary.pass ? 0 : 1;
}
