await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { pathToFileURL } = await import('node:url');
const path = await import('node:path');
const root = process.env.GPUHELP1_ROOT || process.cwd();
const { desktopEnvironment, classifyGpu, targetFrameMs, frameSample, probeGpu, reminderState, helpBlocked } = await import(pathToFileURL(path.join(root, 'js/ui3/gpu_help.js')));
const { helpPlan, GPU_HELP_COPY } = await import(pathToFileURL(path.join(root, 'js/ui3/gpu_help_copy.js')));
const windows = { desktop: true, os: 'windows' };
const table = {
  software: ['Google SwiftShader', 'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'Mesa/X.org llvmpipe (LLVM 12.0.0, 128 bits)', 'Microsoft Basic Render Driver', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Microsoft, Direct3D11 WARP, D3D11)', 'Software Rasterizer', 'Mesa OffScreen', 'softpipe', 'SwANGLE'],
  integrated: ['Intel(R) UHD Graphics 620', 'ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel(R) Iris(R) Xe Graphics', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'Intel(R) HD Graphics 4000', 'Intel(R) HD Graphics 520', 'Intel Iris Plus Graphics 640', 'AMD Radeon(TM) Graphics', 'AMD Radeon Graphics', 'AMD Radeon(TM) 890M Graphics', 'AMD Radeon(TM) 780M', 'AMD Radeon Vega 8 Graphics', 'Intel(R) UHD Graphics 770'],
  ok: ['Apple M1', 'Apple M2 Pro', 'Apple M3 Max', 'Apple M4', 'Apple GPU', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'NVIDIA GeForce RTX 4060 Laptop GPU', 'NVIDIA GeForce GTX 1650', 'NVIDIA Quadro P2000', 'AMD Radeon RX 6600', 'AMD Radeon RX 7900 XTX', 'AMD Radeon Pro 5500M', 'AMD Radeon VII', 'Intel(R) Arc(TM) A770 Graphics', 'Intel Arc B580', 'Intel(R) Arc(TM) Graphics', 'WebKit WebGL', 'ANGLE', '', 'Mali-G78'],
};
test('GPUHELP1: 44 renderer examples separate software, slow Windows integrated and working hardware', () => {
  for (const [kind, rows] of Object.entries(table)) for (const renderer of rows) {
    assert.equal(classifyGpu({ renderer, environment: windows, frameMs: 55 }), kind, renderer);
    if (kind === 'integrated') {
      assert.equal(classifyGpu({ renderer, environment: windows, frameMs: 16.7 }), 'ok', renderer + ' runs well');
      for (const os of ['macos', 'linux', 'chromeos']) assert.equal(classifyGpu({ renderer, environment: { ...windows, os }, frameMs: 55 }), 'ok', os);
    }
  }
});
test('a major-caveat rejection is corroboration, never proof of a missing discrete card', () => {
  assert.equal(classifyGpu({ renderer: 'WebKit WebGL', caveat: true, environment: windows }), 'software');
  assert.equal(classifyGpu({ renderer: '', available: false, caveat: true, environment: windows }), 'ok');
  assert.equal(classifyGpu({ renderer: 'Apple M2', caveat: true, environment: windows, frameMs: 100 }), 'ok');
  assert.equal(classifyGpu({ renderer: 'Intel UHD 620', environment: windows }), 'ok');
  assert.equal(classifyGpu({ renderer: 'Intel UHD 620', environment: windows, frameMs: 35, targetMs: targetFrameMs(1) }), 'ok');
  assert.equal(targetFrameMs(3, { battery: true }), 1000 / 30);
  assert.equal(targetFrameMs(2, { fps: '30' }), 1000 / 30);
});
test('platform/browser matrix routes to the correct settings and at most three steps', () => {
  const systems = { windows: 'Windows NT 10.0; Win64; x64', macos: 'Macintosh; Intel Mac OS X 10_15_7', linux: 'X11; Linux x86_64', chromeos: 'X11; CrOS x86_64 14541.0.0' };
  const browsers = { chrome: 'Chrome/145.0.0.0 Safari/537.36', coccoc: 'Chrome/145.0.0.0 Safari/537.36 coc_coc_browser/124.0', edge: 'Chrome/145.0.0.0 Safari/537.36 Edg/145.0', opera: 'Chrome/145.0.0.0 Safari/537.36 OPR/120.0', firefox: 'Gecko/20100101 Firefox/145.0', safari: 'Version/18.0 Safari/605.1.15' };
  for (const [os, system] of Object.entries(systems)) for (const [browser, agent] of Object.entries(browsers)) {
    const env = desktopEnvironment({ userAgent: `Mozilla/5.0 (${system}) ${agent}` });
    assert.deepEqual(env, { desktop: true, os, browser });
    const plan = helpPlan('software', env); assert.ok(plan.steps.length <= 3);
    if (browser === 'edge') { assert.equal(plan.address, 'edge://settings/system'); assert.equal(plan.steps[2], 'edgeRestart'); }
    if (browser === 'firefox') assert.equal(plan.address, 'about:preferences');
    if (['chrome', 'opera', 'coccoc'].includes(browser)) assert.equal(plan.address, 'chrome://settings/system');
    if (browser === 'safari' && os === 'macos') assert.deepEqual(plan.steps, ['safariAuto', 'safariCare']);
    assert.equal(!!helpPlan('integrated', env).windows, os === 'windows');
  }
  for (const values of Object.values(GPU_HELP_COPY)) { assert.equal(values.length, 2); for (const value of values) { assert.ok(value.trim()); assert.doesNotMatch(value, /\bgame\b/i); } }
});
test('never on mobile/tablet UA or touch-only devices, including desktop-mode tablets', () => {
  for (const data of [
    { userAgent: 'Mozilla Android 14 Chrome/140.0' }, { userAgent: 'Mozilla iPhone OS 18 Mobile Safari/605' },
    { userAgent: 'Mozilla iPad OS 18 Safari/605' }, { userAgent: 'Mozilla Macintosh Safari/605', maxTouchPoints: 5 },
    { userAgent: 'Windows NT 10.0 Chrome/145', coarse: true, fine: false, maxTouchPoints: 10 },
    { userAgent: 'Linux Chrome/145', mobile: true },
  ]) {
    const environment = desktopEnvironment(data); assert.equal(environment.desktop, false);
    assert.equal(classifyGpu({ environment, renderer: 'SwiftShader', frameMs: 100 }), 'ok');
  }
  assert.equal(desktopEnvironment({ userAgent: 'Windows NT 10.0 Chrome/145', maxTouchPoints: 10, coarse: true, fine: true }).desktop, true);
});
test('samples two seconds of rendered-frame wall time and resets after background/dialog pauses', () => {
  const sample = frameSample(); assert.equal(sample(0), null);
  for (let t = 20; t < 2000; t += 20) assert.equal(sample(t), null);
  assert.equal(sample(2000), 20);
  assert.equal(sample(3000, true), null); assert.equal(sample(5000), null);
  assert.equal(sample(6000), null); assert.equal(sample(7000), 1000);
  for (const key of ['hidden', 'modal', 'photo', 'cinematic', 'dialog']) assert.equal(helpBlocked({ [key]: true }), true);
  assert.equal(helpBlocked(), false);
});
const storage = () => { const m = new Map(); return { getItem: k => m.get(k), setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
test('once per session, quiet across sessions, and explicit recheck overrides both exactly once', () => {
  const s = storage(), l = storage(), a = reminderState(s, l);
  assert.equal(a.shouldShow('ok', true), false); assert.equal(a.shouldShow('software', false), false);
  assert.equal(a.shouldShow('software', true), true); a.shown(); assert.equal(a.shouldShow('software', true), false);
  assert.equal(reminderState(s, l).shouldShow('integrated', true), false);
  a.dismiss(true); assert.equal(reminderState(storage(), l).shouldShow('software', true), false);
  a.checkAgain(); const b = reminderState(s, l); assert.equal(b.recheck, true); assert.equal(b.shouldShow('ok', true), true);
  b.shown(); assert.equal(reminderState(s, l).recheck, false); assert.equal(b.shouldShow('software', true), false);
});
test('storage disabled still allows dismissal and never throws', () => {
  const broken = new Proxy({}, { get() { throw Error('denied'); } });
  const a = reminderState(broken, broken); assert.equal(a.shouldShow('software', true), true);
  a.shown(); a.dismiss(true); assert.equal(a.shouldShow('software', true), false); a.checkAgain(); assert.equal(a.recheck, true);
});
test('probe reads the active renderer but strict caveat testing only touches a temporary canvas and releases it', () => {
  let lost = 0, options;
  const gl = { RENDERER: 1, getParameter: () => 'Intel UHD 620', getExtension: () => null };
  const strict = { getExtension: () => ({ loseContext: () => lost++ }) };
  const doc = { createElement: tag => { assert.equal(tag, 'canvas'); return { getContext: (_type, opts) => { options = opts; return strict; } }; } };
  assert.deepEqual(probeGpu(doc, gl), { renderer: 'Intel UHD 620', available: true, caveat: false });
  assert.equal(options.failIfMajorPerformanceCaveat, true); assert.equal(options.powerPreference, 'high-performance'); assert.equal(lost, 1);
  const blocked = { createElement: () => ({ getContext: () => null }) };
  assert.equal(probeGpu(blocked, gl).caveat, true);
});
