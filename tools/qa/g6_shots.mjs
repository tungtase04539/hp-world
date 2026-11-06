#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const args = process.argv.slice(2), arg = (key, fallback) => { const i = args.indexOf(`--${key}`); return i < 0 ? fallback : args[i + 1]; };
const jobs = [...new Set(arg('jobs', 'musician').split(','))];
if (jobs.some(j => !['musician', 'photo', 'guide', 'mechanic', 'market', 'fishing'].includes(j))) throw Error('--jobs musician|photo,guide|mechanic,market|fishing');
const out = path.resolve(arg('out', '/work/evidence/g6a/shots'));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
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
