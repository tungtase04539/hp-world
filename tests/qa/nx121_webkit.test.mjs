import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { collectWebKitErrors, buildCaseURL, validatePair, classifyContention,
  canReclaimSafari, requestPath, overlayHTML, assessMatrix, inheritedSlotCount, webKitFixture, validateSourceChanges, validateDesktopState, parseWebContentProcesses, pageRuntimeSource } from '../../tools/qa/mac/webkit_matrix.mjs';

const BASE = 'a240d000a5c1c6a82e3d403c1ed4917a7cdb2189';
const event = { eventId: 'webkit-fixture-1', type: 'error', message: 'NX121_WEBKIT_ONLY', browser: 'Safari' };
const desktop = { screenLockKeyPresent: false, consoleLocked: false, displayError: 0, displays: [{ online: true, active: true, asleep: false }] };

test('NX121 desktop admission rejects locked, sleeping and unavailable host state', () => {
  assert.deepEqual(validateDesktopState(desktop), []);
  for (const state of [null, {}, { ...desktop, consoleLocked: true }, { ...desktop, screenLockKeyPresent: true },
    { ...desktop, displayError: 1 }, { ...desktop, displays: [] }, { ...desktop, displays: [{ online: true, active: true, asleep: true }] },
    { ...desktop, displays: [{ online: true, active: false, asleep: false }] }]) assert.ok(validateDesktopState(state).length);
});

test('NX121 RSS candidates preserve long WebContent executable names and exclude other browser processes', () => {
  const executable = '/System/Library/Frameworks/WebKit.framework/Versions/A/XPCServices/com.apple.WebKit.WebContent.xpc/Contents/MacOS/com.apple.WebKit.WebContent';
  assert.deepEqual(parseWebContentProcesses(`  12 1 ${executable}\n13 1 Safari Web Content\n14 1 /Applications/Safari.app/Contents/MacOS/Safari\n15 1 com.apple.WebKit.GPU\ninvalid\n0 1 Safari Web Content\n`),
    [{ pid: 12, ppid: 1, executable }, { pid: 13, ppid: 1, executable: 'Safari Web Content' }]);
  assert.deepEqual(parseWebContentProcesses(''), []);
});

test('NX121 rerun uses the pinned dispatch source and rejects historical source metadata', () => {
  const matrix = validMatrix();
  assert.equal(assessMatrix(matrix).ok, true, assessMatrix(matrix).failures.join('\n'));
  matrix.sourceSha = '786ed481ea842c8ca14ea1290909c1f0adc53393';
  assert.ok(assessMatrix(matrix).failures.includes('matrix source SHA is not dispatch base'));
});

test('NX121 committed tooling can rerun while every measured source remains pinned', () => {
  const owned = ['tools/qa/mac/webkit_matrix.mjs', 'tests/qa/nx121_webkit.test.mjs', 'docs/NX121_REPORT.md'];
  assert.deepEqual(validateSourceChanges(true, []), []);
  assert.deepEqual(validateSourceChanges(true, owned), []);
  assert.ok(validateSourceChanges(false, owned).length);
  assert.ok(validateSourceChanges(true, [...owned, 'js/main.js']).length);
  assert.ok(validateSourceChanges(true, [...owned, 'lib/three.module.js']).length);
  assert.ok(validateSourceChanges(true, null).length);
});

test('NX121 attached regression: one WebKit error; deduplicate only the same eventId', () => {
  assert.equal(collectWebKitErrors([event]).length, 1);
  const rows = collectWebKitErrors([event, { ...event, observer: 'console' }]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].observations.length, 2);
  assert.equal(collectWebKitErrors([event, { ...event, eventId: 'webkit-fixture-2' }]).length, 2);
  assert.equal(collectWebKitErrors([{ ...event, eventId: 0 }, { ...event, eventId: 0, observer: 'console' }]).length, 1);
  assert.equal(collectWebKitErrors([{ ...event, eventId: 0 }, { ...event, eventId: '0' }]).length, 2);
  assert.deepEqual(collectWebKitErrors([]), []);
});

test('NX121 no-ID errors stay distinct, including the exact same object', () => {
  const row = { type: 'error', message: 'same text', browser: 'Safari' };
  assert.equal(collectWebKitErrors([row, { ...row }, row, { ...row, eventId: '' }]).length, 4);
  assert.equal(collectWebKitErrors([{ ...row, eventId: '1' }, { ...row, eventId: '2' }]).length, 2);
});

test('NX121 collector preserves first details and subsequent observations without mutating inputs', () => {
  const input = Object.freeze([Object.freeze(event), Object.freeze({ ...event, stack: 'second observation' })]);
  const rows = collectWebKitErrors(input);
  assert.equal(rows[0].observations[1].stack, 'second observation');
  assert.equal(input[0].observations, undefined);
  assert.throws(() => collectWebKitErrors(null), TypeError);
  assert.equal(collectWebKitErrors([null, 'bad', [], { type: 'log' }, { type: 'shader-compile', failed: false }]).length, 0);
  assert.equal(collectWebKitErrors([{ type: 'error', message: 'still an explicit error', failed: false }]).length, 1);
});

test('NX121 every error observer and shader failure participates in the verdict', () => {
  const types = ['error', 'unhandledrejection', 'console.error', 'worker-error', 'worker-message-error', 'shader-compile', 'shader-link', 'program-error'];
  assert.equal(collectWebKitErrors(types.map((type, i) => ({ type, message: 'same', eventId: String(i) }))).length, types.length);
});

test('NX121 URL builder pins the tier/profile pair and all fixed environment gates', () => {
  for (const [profile, tier] of [['T0', 0], ['T1', 1], ['T2M', 2], ['T2', 2], ['T3', 3]]) {
    assert.equal(buildCaseURL(8121, { profile }), `http://127.0.0.1:8121/index.html?qa=1&gfx2=core&qaTier=${tier}&qaProfile=${profile}&v2=1&server=off&time=10:00&timefreeze=1&weather=clear`);
  }
  for (const v2 of [0, 1]) {
    const lite = new URL(buildCaseURL(8121, { profile: 'LITE', drive: true, v2 }));
    assert.equal(lite.searchParams.get('gfx2'), '0');
    assert.equal(lite.searchParams.get('qaTier'), '1');
    assert.equal(lite.searchParams.get('quality'), 'lite');
    assert.equal(lite.searchParams.has('qaProfile'), false);
    const t1 = new URL(buildCaseURL(8121, { profile: 'T1', drive: true, v2 }));
    assert.equal(t1.searchParams.get('qaProfile'), 'T1');
    assert.equal(t1.searchParams.get('quality'), 'lite');
  }
  for (const port of [0, -1, 65536, '8121', NaN]) assert.throws(() => buildCaseURL(port));
  assert.throws(() => buildCaseURL(8121, { profile: 'fake' }));
  assert.throws(() => buildCaseURL(8121, { v2: '1' }));
});

test('NX121 qaProfile alone cannot satisfy geometry tier; LITE never needs a pipeline', () => {
  assert.deepEqual(validatePair({ profile: 'T2M' }, { tier: 2, gpu: 'Apple GPU', profile: 'T2M', core: true }), []);
  assert.ok(validatePair({ profile: 'T2M' }, { tier: 1, gpu: 'Apple GPU', profile: 'T2M', core: true }).length);
  assert.deepEqual(validatePair({ profile: 'LITE' }, { tier: 1, gpu: 'Apple GPU', profile: null, core: false }), []);
  assert.ok(validatePair({ profile: 'T1' }, { tier: 1, gpu: 'SwiftShader', profile: 'T1', core: true }).length);
  assert.ok(validatePair({ profile: 'LITE' }, { tier: 1, gpu: 'Apple GPU', profile: 'T1', core: true }).length);
});

test('NX121 contention excludes our inherited slot and never calls missing state idle', () => {
  const rows = [{ dir: '/locks/one', state: 'live', pid: 12, token: 'one' }, { dir: '/locks/two', state: 'unknown', reason: 'missing' }];
  assert.equal(classifyContention(rows, '/locks/one').gpuContention, 'unknown');
  assert.equal(classifyContention(rows, '/locks/two').gpuContention, 'contended');
  assert.equal(classifyContention([{ dir: '/locks/two', state: 'dead' }], '/locks/one').gpuContention, 'uncontended');
  assert.equal(classifyContention([], '/locks/one').gpuContention, 'unknown');
  assert.equal(classifyContention(rows, '/locks/one').observations[0].reason, 'missing');
});

test('NX121 higher inherited GPU slots remain nested even when the child count is absent', () => {
  assert.equal(inheritedSlotCount('/locks/apple-gpu.lock-5', undefined), 5);
  assert.equal(inheritedSlotCount('/locks/apple-gpu.lock-5/child/child', '3'), 5);
  assert.equal(inheritedSlotCount('/locks/apple-gpu.lock', '8'), 8);
  assert.equal(inheritedSlotCount('/locks/apple-gpu.lock-2', undefined), 3);
  assert.throws(() => inheritedSlotCount('/locks/unrelated', 3));
  assert.throws(() => inheritedSlotCount('/locks/apple-gpu.lock-17', 3));
});

test('NX121 lock reclaim requires confirmed dead owner/driver/children and matching re-read token', () => {
  const owner = { pid: 12, token: 'owned', pids: [13], at: '1900-01-01' };
  const dead = { pids: { 12: 'dead', 13: 'dead' }, children: 'dead' };
  assert.equal(canReclaimSafari(owner, { ...owner }, dead), true);
  assert.equal(canReclaimSafari(owner, { ...owner, token: 'replacement' }, dead), false);
  assert.equal(canReclaimSafari(owner, owner, { ...dead, pids: { 12: 'live', 13: 'dead' } }), false);
  assert.equal(canReclaimSafari(owner, owner, { ...dead, pids: { 12: 'dead', 13: 'live' } }), false);
  assert.equal(canReclaimSafari(owner, owner, { ...dead, children: 'live' }), false);
  assert.equal(canReclaimSafari(owner, owner, { ...dead, children: 'unknown' }), false);
  assert.equal(canReclaimSafari(owner, owner, { ...dead, pids: { 12: 'dead' } }), false);
  assert.equal(canReclaimSafari(null, null, dead), false);
  assert.equal(canReclaimSafari(owner, { ...owner, pids: {} }, dead), false);
  assert.equal(canReclaimSafari(owner, owner, null), false);
});

test('NX121 static path parser rejects traversal and only strips query bytes', () => {
  assert.equal(requestPath('/assets/n1.glb?v=pin'), 'assets/n1.glb');
  assert.equal(requestPath('/'), 'index.html');
  for (const raw of ['/../x', '/a/%2e%2e/x', '/a/./x', '/a%5cx', '/%00x', '/bad%XX', 'relative']) assert.throws(() => requestPath(raw), raw);
});

test('NX121 observer overlay is immediately after head, preserving every other byte', () => {
  const html = '<!doctype html>\n<html><head lang="en">\n<meta charset="utf-8"><script>game()</script></head><body>control</body></html>';
  const actual = overlayHTML(html, { scope: 'fixture', runId: '</script><x>', seed: 1 });
  assert.match(actual, /<head lang="en">\n<script data-nx121-observers>/);
  assert.equal(actual.replace(/\n<script data-nx121-observers>[\s\S]*?<\/script>/, ''), html);
  assert.equal(actual.includes('"runId":"</script>'), false);
  assert.throws(() => overlayHTML('<html></html>', {}));
});

test('NX121 self-made fixture schedules one throw only for native Safari; clean control schedules none', () => {
  for (const [throwing, userAgent, count] of [[true, 'AppleWebKit Safari', 1], [false, 'AppleWebKit Safari', 0], [true, 'AppleWebKit Chrome Safari', 0]]) {
    const scheduled = [], window = {}, realm = vm.createContext({ window, navigator: { userAgent }, setTimeout: fn => scheduled.push(fn) });
    vm.runInContext(webKitFixture(throwing).match(/<script>([\s\S]*?)<\/script>/)[1], realm);
    assert.equal(scheduled.length, count);
    assert.equal(window.__fixtureLoaded, true);
    for (const fn of scheduled) assert.throws(fn, { message: 'NX121_WEBKIT_ONLY' });
  }
});

// Execute the real injected observer in an isolated JS realm with self-made event
// sources. This tests observer ordering/identity without Safari, Playwright or IO.
function observerRealm() {
  class Target {
    listeners = new Map();
    addEventListener(name, fn) { const set = this.listeners.get(name) || new Set(); set.add(fn); this.listeners.set(name, set); }
    removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn); }
    dispatch(name, event) { for (const fn of this.listeners.get(name) || []) fn(event); }
  }
  const window = new Target();
  window.Worker = class Worker extends Target { terminate() { this.terminated = true; } };
  window.WebGLRenderingContext = class GL {
    COMPILE_STATUS = 1; LINK_STATUS = 2;
    compileShader(shader) { shader.compiled = shader.valid === true; }
    linkProgram(program) { program.linked = program.valid === true; }
    getShaderParameter(shader) { return shader.compiled; }
    getProgramParameter(program) { return program.linked; }
    getShaderInfoLog(shader) { return shader.log || ''; }
    getProgramInfoLog(program) { return program.log || ''; }
    getShaderSource() { return 'self-made shader source'; }
    isContextLost() { return false; }
  };
  window.WebGL2RenderingContext = class GL2 extends window.WebGLRenderingContext {};
  const realm = vm.createContext({ window, console: { error() {} }, performance: { now: () => 42 }, queueMicrotask });
  const html = overlayHTML('<html><head></head><body></body></html>', { scope: 'fixture', runId: 'realm', seed: 1 });
  vm.runInContext(html.match(/<script data-nx121-observers>([\s\S]*?)<\/script>/)[1], realm);
  return { window, realm };
}

test('NX121 actual observer sends one error row when window and console observe one Error', () => {
  const { window, realm } = observerRealm();
  vm.runInContext('globalThis.exampleError = new Error("one throw"); window.dispatch("error", {error: exampleError,message: exampleError.message});console.error(exampleError);', realm);
  const result = window.__nx121Observers.drain();
  assert.equal(result.events.length, 2);
  assert.equal(collectWebKitErrors(result.events).length, 1);
  vm.runInContext('window.dispatch("error", {error:new Error("one throw"),message:"one throw"});', realm);
  assert.equal(collectWebKitErrors(window.__nx121Observers.drain().events).length, 1);
  window.__nx121Observers.stop();
  assert.equal([...window.listeners.values()].every(set => set.size === 0), true);
});

test('NX121 real Worker observer and unhandledrejection remain distinct from window errors', () => {
  const { window, realm } = observerRealm();
  vm.runInContext('const worker = new window.Worker("self-made");worker.dispatch("error",{message:"worker failure"});window.dispatch("unhandledrejection",{reason:new Error("promise failure")});', realm);
  const rows = collectWebKitErrors(window.__nx121Observers.drain().events);
  assert.equal(rows.length, 2);
  assert.deepEqual(Array.from(rows, row => row.type), ['worker-error', 'unhandledrejection']);
});

test('NX121 observer preserves repeated throws/logs of the same Error object', async () => {
  const { window, realm } = observerRealm();
  vm.runInContext('globalThis.reused = new Error("same object");window.dispatch("error", {error:reused,message:reused.message});console.error(reused);window.dispatch("error", {error:reused,message:reused.message});console.error(reused);', realm);
  const rows = collectWebKitErrors(window.__nx121Observers.drain().events);
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map(row => row.observations.length), [2, 2]);
  await Promise.resolve();
  vm.runInContext('console.error(reused);console.error(reused);', realm);
  assert.equal(collectWebKitErrors(window.__nx121Observers.drain().events).length, 2);
});

test('NX121 shader diagnostics retain compile/link failures and successful warnings without double wrapping inherited APIs', () => {
  const { window } = observerRealm(), gl = new window.WebGL2RenderingContext();
  gl.compileShader({ valid: false, log: 'self-made compile diagnostic' });
  gl.linkProgram({ valid: false, log: 'self-made link diagnostic' });
  gl.compileShader({ valid: true, log: 'self-made warning' });
  const raw = window.__nx121Observers.drain().events, errors = collectWebKitErrors(raw);
  assert.equal(raw.length, 3);
  assert.equal(errors.length, 2);
  assert.deepEqual(errors.map(row => row.type), ['shader-compile', 'shader-link']);
  assert.equal(errors[0].shaderSource, 'self-made shader source');
  assert.equal(raw[2].type, 'shader-diagnostic');
  window.__nx121Observers.stop();
});

function validMatrix() {
  const machine = { platform: 'darwin', arch: 'arm64' }, browser = { name: 'safari', native: true, capabilities: { browserVersion: 'fixture-version' } }, configs = {};
  const runs = [['T0', 0], ['T1', 1], ['T2M', 2], ['T2', 2], ['T3', 3], ['LITE-v2-0', 1], ['LITE-v2-1', 1], ['T1-v2-0', 1], ['T1-v2-1', 1]].map(([id, tier]) => {
    const drive = id.includes('-v2-'), profile = id.startsWith('LITE') ? 'LITE' : id.split('-')[0], v2 = id.endsWith('-0') ? 0 : 1;
    const effective = profile === 'LITE' ? null : { profile, scale: 1, frameCap: 60 };
    const actual = { tier, gpu: 'Apple GPU', profile: profile === 'LITE' ? null : profile, core: profile !== 'LITE', effective };
    configs[id] = { sourceSha: BASE, seed: 1210314159, viewport: { width: 1280, height: 720 }, dpr: 2, weather: 'clear', time: '10:00', timefreeze: true,
      storage: 'fresh owned storage', route: 'resolved route', url: buildCaseURL(8121, { profile, drive, v2 }) };
    const entry = v2 === 1 ? { ready: true, origin: 'sinh_vien', uiClosed: true, storyClosed: true } : { ready: true, origin: null, reason: 'v2 disabled' };
    const sample = { ...actual, desktop, entry, sourceSha: BASE, configId: id, machine, browser, screenshot: 'self-made.png', heapBytes: null,
      heapReason: 'performance.memory unavailable', webContentRSS: { metric: 'RSS', unit: 'KiB', provenance: 'ps', rows: [], reason: 'unavailable' },
      position: { x: 1, y: 2, z: 3 }, gpuContention: 'unknown', gpuObservations: [], foreground: true, viewport: { width: 1280, height: 720 }, dpr: 2, scheduleLagMs: 0,
      errors: [], renderer: { render: { calls: 100 }, memory: { geometries: 5, textures: 2 }, programs: [] }, stats: { cap: 60 },
      effectiveScale: effective?.scale ?? null, effectiveCap: 60, statsCapReason: profile === 'LITE' ? 'core disabled; default 60' : 'pipeline callback' };
    return { id, profile, v2, drive, sourceSha: BASE, attempts: [{ index: 0, complete: true, actual, ready: { titleHidden: true, frameContext: true, v2Enabled: v2 === 1, entry },
      storage: { localStorageKeys: 0, sessionStorageKeys: 0, remainingDatabases: 0, cacheKeys: [], serviceWorkers: 0 },
      durationMs: drive ? 600000 : 180000, frameCount: 100, traceFile: 'self-made.jsonl', frameP50: 16, frameP95: 18,
      rawEvents: [], contention: [{ gpuContention: 'unknown' }], statsCrossCheck: { n: 100, frameP50: 16, frameP95: 18 },
      route: Array.from({ length: 7 }, (_, i) => ({ id: 'C' + (i + 1), camera: { x: 1, z: 2, yaw: 0, height: 1.6 }, groundY: 2, dwellSeconds: 180 / 7, conditionsUsed: { time: '10:00', weather: 'clear' } })),
      drive: { mounted: true, distanceMeters: 500 }, samples: drive ? Array.from({ length: 11 }, (_, i) => ({ ...sample, scheduledSeconds: i * 60 })) : Array.from({ length: 7 }, (_, i) => ({ ...sample, scheduledSeconds: i * 180 / 7 })) }] };
  });
  return { sourceSha: BASE, desktop, machine, browser, dpr: 2, fixtures: { throw: { source: 'self-made', nativeWebKit: true, userAgent: 'AppleWebKit Safari', rawEvents: [event] }, clean: { source: 'self-made', nativeWebKit: true, userAgent: 'AppleWebKit Safari', rawEvents: [] } },
    runs, configs, nyda: { completed: true }, cleanup: { sessionDeleted: true, driverStopped: true, safariLockReleased: true, serverClosed: true, gpuReleased: true } };
}

test('NX121 strict analyzer accepts a complete control while preserving unknown contention labels', () => {
  const result = assessMatrix(validMatrix());
  assert.equal(result.ok, true, result.failures.join('\n'));
  assert.deepEqual(result.uncontendedPerformanceClaims, []);
});

test('NX121 analyzer rejects errors, gaps, invented heaps, wrong profile, source, storage context and cleanup', () => {
  const mutations = [
    m => { m.fixtures.throw.rawEvents = []; },
    m => { m.fixtures.clean.rawEvents.push(event); },
    m => { m.runs[0].attempts[0].rawEvents.push(event); },
    m => { m.runs[5].attempts[0].samples.pop(); },
    m => { m.runs[6].attempts[0].samples[5].scheduledSeconds = 299; },
    m => { m.runs[5].attempts[0].samples[0].heapBytes = 123; },
    m => { m.runs[5].attempts[0].samples[0].heapReason = null; },
    m => { m.runs[5].attempts[0].samples[0].webContentRSS.unit = 'bytes'; },
    m => { m.runs[0].attempts[0].actual.tier = 3; },
    m => { m.runs[0].attempts[0].samples[0].profile = 'T1'; },
    m => { m.runs[0].attempts[0].ready.v2Enabled = false; },
    m => { m.runs[0].attempts[0].ready.entry = { ready: false, origin: null, uiClosed: false, storyClosed: false }; },
    m => { m.runs[0].attempts[0].samples[0].entry = { ready: true, origin: 'sinh_vien', uiClosed: false, storyClosed: true }; },
    m => { m.runs[0].attempts[0].samples[0].sourceSha = 'wrong'; },
    m => { m.runs[0].attempts[0].samples[0].dpr = 1; },
    m => { m.runs[0].attempts[0].samples[0].foreground = false; },
    m => { m.runs[0].attempts[0].frameCount = 0; },
    m => { m.runs[0].attempts[0].overflow = 1; },
    m => { m.runs[0].attempts[0].route.pop(); },
    m => { m.runs[0].attempts[0].samples.pop(); },
    m => { m.desktop = null; },
    m => { m.runs[0].attempts[0].samples[0].desktop = { ...desktop, consoleLocked: true }; },
    m => { m.cleanup.safariLockReleased = false; },
    m => { m.nyda.completed = false; },
    m => { m.runs[5].attempts[0].samples[0].scheduleLagMs = 2001; },
    m => { m.runs[5].attempts[0].drive.distanceMeters = 0; },
    m => { m.configs.T0.seed = null; },
    m => { m.configs.T0.url = m.configs.T0.url.replace('qaTier=0', 'qaTier=3'); },
    m => { m.runs[0].attempts[0].storage.remainingDatabases = 1; },
    m => { m.runs[0].attempts[0].samples[0].effective.frameCap = 120; },
    m => { m.runs[5].attempts[0].samples[0].effective = { profile: 'T1' }; },
    m => { m.runs[0].attempts[0].statsCrossCheck = null; },
    m => { m.runs[0].attempts[0].samples[0].renderer = null; },
    m => { m.runs[0].attempts[0].samples[0].webContentRSS.rows = [{ pid: -1, rssKiB: null, reason: 'no pid' }]; },
  ];
  for (const [index, mutate] of mutations.entries()) {
    const matrix = validMatrix(); mutate(matrix);
    assert.equal(assessMatrix(matrix).ok, false, `mutation ${index} was accepted`);
  }
});

test('NX121 analyzer requires exactly one contention rerun and keeps both traces', () => {
  const matrix = validMatrix(), run = matrix.runs[0];
  run.attempts[0].contention = [{ gpuContention: 'contended', observations: [{ pid: 20, token: 'other' }] }];
  assert.equal(assessMatrix(matrix).ok, false);
  run.attempts.push({ ...run.attempts[0], index: 1, traceFile: 'rerun.jsonl', samples: [...run.attempts[0].samples] });
  assert.equal(assessMatrix(matrix).ok, true);
  assert.deepEqual(assessMatrix(matrix).uncontendedPerformanceClaims, []);
  run.attempts[1].contention = [{ gpuContention: 'uncontended' }];
  assert.equal(assessMatrix(matrix).uncontendedPerformanceClaims.length, 1);
  run.attempts.push({ ...run.attempts[1], index: 2 });
  assert.equal(assessMatrix(matrix).ok, false);
});

test('NX121 malformed or missing native evidence fails closed', () => {
  for (const value of [null, {}, { runs: {} }, { runs: [null] }, { runs: 'invalid' }]) assert.equal(assessMatrix(value).ok, false);
  const matrix = validMatrix(); matrix.runs[0].attempts[0].rawEvents = {};
  assert.equal(assessMatrix(matrix).ok, false);
});

test('NX121 invalid native evidence cannot yield an uncontended performance claim', () => {
  const matrix = validMatrix();
  matrix.runs[0].attempts[0].contention = [{ gpuContention: 'uncontended' }];
  assert.equal(assessMatrix(matrix).uncontendedPerformanceClaims.length, 1);
  matrix.runs[0].attempts[0].rawEvents.push(event);
  assert.equal(assessMatrix(matrix).ok, false);
  assert.deepEqual(assessMatrix(matrix).uncontendedPerformanceClaims, []);
});

test('NX121 native readiness waits for saved origin and closes ch0 through its existing control', async () => {
  const listeners = new Map(), actions = [];
  let chosen = null, pickerVisible = true, saving = false, storyVisible = false;
  const story = { get hidden() { return !storyVisible; }, getClientRects: () => storyVisible ? [{}] : [],
    querySelector: () => ({ click() { actions.push('ch0.close'); storyVisible = false; } }) };
  const picker = { getClientRects: () => pickerVisible ? [{}] : [], querySelector(selector) {
    if (selector.includes('data-origin')) return { disabled: false, click() { actions.push('card'); } };
    return { get disabled() { return saving; }, click() { actions.push('Start'); saving = true; } };
  } };
  const stats = { active: false, sample: () => ({}), diagnostics: () => ({}), stop() {} };
  const hp = { teleport() {}, renderer: { info: { programs: [], render: { calls: 1 }, memory: {} } },
    gfx: { stats, flags: { on: true }, pipeline: { describe: () => ({ profile: 'T1', scale: 1, frameCap: 60 }) } },
    pState: { pos: { x: 0, y: 0, z: 0 } }, camera: { position: { x: 0, y: 1.6, z: 0 } }, vehicle: () => null };
  const modules = {
    '/js/gamehooks.js': { on(name, fn) { listeners.set(name, fn); return () => listeners.delete(name); } },
    '/js/gfx/bench_route.js': { resolveRoute: () => [] }, '/js/terrain.js': { groundHeight: () => 0 },
    '/js/mapdata.js': { STREETS: [], ROADS_DT: [] },
    '/js/v2/registry.js': { getV2Enabled: () => true, whenV2Ready: async () => ({ enabled: true }) },
  };
  const window = { __hp: hp, __nx121Observers: { emit() {} } };
  const document = { visibilityState: 'visible', hasFocus: () => true,
    querySelector: () => pickerVisible ? picker : null,
    getElementById: id => id === 'titleScreen' ? { classList: { contains: () => true } } : id === 'v2-story-scene' ? story : null };
  // Replace only module loading with self-contained fixtures; exercise the real
  // serialized runtime and its DOM control/async readiness logic unchanged.
  const source = pageRuntimeSource().replace(/await import\('([^']+)'\)/g, (_, name) => `modules[${JSON.stringify(name)}]`);
  const realm = vm.createContext({ window, document, modules, performance: { now: () => 42 },
    navigator: { userAgent: 'AppleWebKit Safari' }, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 });
  await vm.runInContext(`(${source})({profile:'T1',v2:1,drive:false,durationMs:180000})`, realm);
  listeners.get('frame')(0, 0, { v2Origin: { state: () => ({ origin: chosen }) } });
  assert.equal(window.__nx121.snapshot().entry.ready, false);
  assert.equal((await window.__nx121.ready()).ready, false);
  assert.equal((await window.__nx121.ready()).ready, false);
  assert.deepEqual(actions, ['card', 'Start']);
  chosen = 'sinh_vien'; pickerVisible = false; storyVisible = true;
  const ready = await window.__nx121.ready();
  assert.equal(ready.ready, true);
  assert.equal(ready.entry.uiClosed, true);
  assert.equal(ready.entry.storyClosed, true);
  assert.deepEqual(actions, ['card', 'Start', 'ch0.close']);
});

test('NX121 runtime uses existing stats, frame hooks, route modules and matching ownership cleanup', () => {
  const source = fs.readFileSync(new URL('../../tools/qa/mac/webkit_matrix.mjs', import.meta.url), 'utf8');
  assert.match(source, /hooks\.on\('frame'/);
  assert.match(source, /state\.frames\.push\(\[now/);
  assert.match(source, /const now = performance\.now\(\)/);
  assert.match(source, /stats\.start\(\{ capacity: 16384, cap: core \? \(\) => hp\.gfx\.pipeline\.describe\(\)\.frameCap : \(\) => 60/);
  assert.match(source, /await import\('\/js\/gfx\/bench_route\.js'\)/);
  assert.doesNotMatch(source, /createStats\s*\(/);
  assert.doesNotMatch(source, /tell application.*quit|safariSmoke\(/);
  assert.match(source, /import\.meta\.url === pathToFileURL\(process\.argv\[1\]\)\.href/);
});
