await import('./net/register.mjs');
const { test } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const fs = await import('node:fs');
const path = await import('node:path');
const { pathToFileURL } = await import('node:url');
const { El } = await import('./net/dom_stub.mjs');
const root = process.env.GPUHELP2_ROOT || process.cwd();
const load = file => import(pathToFileURL(path.join(root, file)));
const gpu = await load('js/ui3/gpu_help.js');
const boot = await load('js/boot_dialog.js');
const blockModule = await load('js/ui3/gpu_help_block.js').catch(() => ({}));
const { GPU_HELP_COPY, helpPlan } = await load('js/ui3/gpu_help_copy.js');
const ua = {
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/145.0 Safari/537.36',
  edge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/145.0 Safari/537.36 Edg/145.0',
  firefox: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Gecko/20100101 Firefox/145.0',
  safari: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15',
};
const env = browser => gpu.desktopEnvironment({ userAgent: ua[browser] });
function documentFor(lang = 'vi') {
  const doc = { documentElement: { lang }, activeElement: null, createElement(tag) {
    const node = new El(tag); node.isConnected = true; node.focus = () => { doc.activeElement = node; };
    node.getClientRects = () => [{}]; return node;
  } };
  doc.body = doc.createElement('body'); return doc;
}
const event = (node, type, extra = {}) => { for (const fn of node._listeners.get(type) || []) fn({ stopPropagation() {}, preventDefault() {}, ...extra }); };
const settle = () => new Promise(resolve => setImmediate(resolve));
const mount = (...args) => { assert.equal(typeof blockModule.mountGpuCheck, 'function', 'GPUHELP2 shared block exists'); return blockModule.mountGpuCheck(...args); };

test('GPUHELP2 browser plans show live result first, manual GPU address and enable instructions in both languages', () => {
  for (const lang of ['vi', 'en']) for (const browser of Object.keys(ua)) {
    const doc = documentFor(lang), environment = env(browser);
    const block = mount(doc.body, { doc, environment, open: true, detect: () => ({ available: true, renderer: 'Intel UHD 620', environment }) });
    const body = block.querySelector('.gpu-check-body');
    assert.match(body.children[0].textContent, /Intel UHD 620/);
    const codes = block.querySelectorAll('code').map(x => x.textContent);
    assert.deepEqual(codes, browser === 'safari' ? [] : browser === 'firefox' ? ['about:support', 'about:preferences'] : [browser === 'edge' ? 'edge://gpu' : 'chrome://gpu', browser === 'edge' ? 'edge://settings/system' : 'chrome://settings/system']);
    for (const code of block.querySelectorAll('code')) assert.equal(code.tabIndex, 0);
    for (const link of block.querySelectorAll('a')) assert.doesNotMatch(link.href || '', /^(chrome|edge|about):/);
    assert.match(block.textContent, browser === 'safari' ? /Safari/ : browser === 'firefox' ? /Compositing/ : /Graphics Feature Status/);
    assert.match(block.textContent, browser === 'safari' ? /macOS/ : /Performance|System/);
    if (browser !== 'safari') assert.match(block.textContent, /High performance/);
    assert.match(block.textContent, lang === 'vi' ? /người quản lý máy/ : /computer administrator/);
  }
});
test('GPUHELP2 suppresses the entire block and boot fallback on phones, tablets and touch-only environments', () => {
  for (const values of [{ userAgent: 'Android 14 Chrome/145' }, { userAgent: 'iPhone Mobile Safari/605' }, { userAgent: 'iPad Safari/605' }, { userAgent: ua.safari, maxTouchPoints: 5 }, { userAgent: ua.chrome, maxTouchPoints: 10, coarse: true, fine: false }, { userAgent: ua.chrome, mobile: true }]) {
    const doc = documentFor(), environment = gpu.desktopEnvironment(values);
    assert.equal(mount(doc.body, { doc, environment }), null); assert.equal(doc.body.children.length, 0);
    assert.equal(typeof boot.mountBootGpuCheck, 'function');
    assert.equal(boot.mountBootGpuCheck(doc.body, { doc, environment }), null);
  }
  assert.equal(gpu.desktopEnvironment({ userAgent: ua.chrome, maxTouchPoints: 10, coarse: true, fine: true }).desktop, true);
});
test('GPUHELP2 hardware/software/unknown wording is honest and recheck runs detection again without navigation', () => {
  assert.equal(typeof blockModule.liveGpuText, 'function');
  const environment = env('chrome');
  for (const lang of ['vi', 'en']) {
    const results = [
      { available: true, renderer: 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', environment },
      { available: true, renderer: 'Google SwiftShader', environment },
      { available: false, renderer: 'Apple M2', environment },
      { available: true, renderer: 'WebKit WebGL', environment },
    ];
    const words = results.map(r => blockModule.liveGpuText(r, lang));
    assert.match(words[0], lang === 'vi' ? /đang dùng GPU: Apple M2$/ : /using the GPU: Apple M2$/);
    assert.match(words[1], lang === 'vi' ? /bằng phần mềm \(chưa dùng GPU\)/ : /in software \(not using the GPU\)/);
    for (const word of words.slice(2)) assert.match(word, lang === 'vi' ? /^Chưa xác định/ : /^Could not determine/);
    let calls = 0; const doc = documentFor(lang);
    const block = mount(doc.body, { doc, environment, open: true, detect: () => results[calls++] });
    assert.equal(calls, 1);
    block.querySelectorAll('button').find(x => x.textContent === GPU_HELP_COPY.checkAgain[lang === 'en' ? 1 : 0]).onclick();
    assert.equal(calls, 2); assert.equal(block.querySelector('.gpu-check-result').textContent, words[1]);
    const details = block.querySelector('details');
    let stopped = false; event(details, 'keydown', { key: 'Tab', stopPropagation() { stopped = true; } });
    assert.equal(stopped, false, 'Tab reaches the enclosing boot-dialog focus loop');
    event(details, 'keydown', { key: 'Escape' });
    assert.equal(details.open, false); assert.equal(doc.activeElement, block.querySelector('summary'));
  }
});
test('GPUHELP2 standalone probe uses WebGL2 only, detects software and releases its own contexts', () => {
  let lost = 0; const types = [];
  const gl = { RENDERER: 1, getParameter: () => 'SwiftShader', getExtension: name => name === 'WEBGL_lose_context' ? { loseContext() { lost++; } } : null };
  const doc = { createElement: () => ({ getContext(type, options) { types.push(type); return options.failIfMajorPerformanceCaveat ? null : gl; } }) };
  const result = gpu.probeGpu(doc);
  assert.equal(result.available, true); assert.equal(result.renderer, 'SwiftShader'); assert.equal(lost, 1);
  assert.deepEqual(types, ['webgl2', 'webgl2']);
  assert.equal(gpu.probeGpu({ createElement: () => ({ getContext: () => null }) }).available, false);
});
test('GPUHELP2 boot fallback stays readable and keyboard-operable when the lazy module fails', async () => {
  assert.equal(typeof boot.mountBootGpuCheck, 'function');
  for (const lang of ['vi', 'en']) for (const browser of Object.keys(ua)) {
    let loads = 0; const doc = documentFor(lang);
    const block = boot.mountBootGpuCheck(doc.body, { doc, environment: env(browser), load: () => { loads++; return Promise.reject(Error('offline')); } });
    const details = block.querySelector('details'); details.open = true; event(details, 'toggle'); await settle();
    assert.equal(loads, 1); assert.equal(doc.body.children[0], block);
    assert.match(block.textContent, lang === 'vi' ? /Chưa xác định được GPU/ : /Could not determine GPU/);
    assert.match(block.textContent, browser === 'safari' ? /macOS/ : /Hardware accelerated/);
    const copy = block.querySelectorAll('button').find(x => x.textContent === (lang === 'vi' ? 'Sao chép' : 'Copy'));
    if (copy) { await copy.onclick(); assert.match(block.textContent, lang === 'vi' ? /sao chép thủ công/ : /copy it manually/); }
    block.querySelectorAll('button').at(-1).onclick(); await settle(); assert.equal(loads, 2);
    event(details, 'keydown', { key: 'Escape' }); assert.equal(details.open, false); assert.equal(doc.activeElement, block.querySelector('summary'));
  }
});
test('GPUHELP2 new copy is paired, mirrored in i18n, and contains no forbidden Vietnamese term', () => {
  for (const [key, values] of Object.entries(GPU_HELP_COPY)) { assert.equal(values.length, 2, key); assert.ok(values.every(x => typeof x === 'string' && x.trim()), key); assert.doesNotMatch(values[0], /\bgame\b/i); }
  const i18n = fs.readFileSync(path.join(root, 'js/i18n.js'), 'utf8');
  for (const key of ['gpuCheckLead', 'gpuCheckLabel', 'gpuCheckAction']) assert.equal((i18n.match(new RegExp(key + ':', 'g')) || []).length, 2);
  assert.equal(fs.readFileSync(path.join(root, 'js/main.js'), 'utf8').split('\n').length - 1, 1798);
  assert.equal(helpPlan('check', env('edge')).address, 'edge://gpu');
});
for (const [file, pattern] of [
    ['js/boot_dialog.js', /mountBootGpuCheck\(card\)/],
    ['js/brand.js', /bootRecovery\.lite\)import\('\.\/ui3\/gpu_help_block\.js'\).*mountGpuAction\(notice\)/],
    ['js/graphics_settings.js', /mountGpuCheck\(host\)/],
    ['js/phone/settings4.js', /mountGpuCheck\(graphics\)/],
    ['js/ui3/gpu_help_card.js', /mountGpuCheck\(card/],
    ['js/ui3/gpu_help_guide.js', /caseCBody[\s\S]*mountGpuCheck\(card/],
]) test('GPUHELP2 desktop help integration: ' + file, () => {
  assert.match(fs.readFileSync(path.join(root, file), 'utf8'), pattern, file);
});
test('GPUHELP2 both slow-load guide answers link to the existing GPU section', () => {
  const guide = fs.readFileSync(path.join(root, 'js/guide.js'), 'utf8');
  assert.equal((guide.match(/mountGpuGuideLink\(p,lang\)/g) || []).length, 2);
});
