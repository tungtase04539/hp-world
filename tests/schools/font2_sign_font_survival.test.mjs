// FONT2 19/11/2026: khi font giao diện tiếng Việt không tải được (fonts.css hỏng/rỗng hoặc .woff2 lỗi mạng),
// thành phố KHÔNG được dừng (NQVERIFY4 H1: biển trường ném lỗi mỗi khung hình ⇒ "Chưa tải được phố").
// Quy tắc chủ dự án: tài nguyên trang trí (font, ảnh, âm thanh) không bao giờ được chặn thành phố.
// Regression gốc của job kiểm chứng độc lập: jobs-out/NQVERIFY4/mac/evidence/E/packaged_font_survival.test.mjs
// (đổi đường dẫn; nhánh "packaged dist" chạy trên đúng đầu ra nén releaseText của tools/build_pages.mjs).
await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const {pathToFileURL} = await import('node:url');
const THREE = await import('three');
const {releaseText} = await import('../../tools/build_pages.mjs');
const {contentTable} = await import('../../js/shared/ui_text.js');
const guard = await import('../../js/shared/font_guard.js');

const root = new URL('../../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');

// Release-minified copies of signs.js + font_guard.js; other relative imports point at the source tree.
function packagedSigns() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'font2-'));
  const write = (file, rewrite) => {
    let out = releaseText(file, read(file)).out;
    out = out.replace(/(\bfrom\s*|\bimport\s*\(\s*)(["'])(\.{1,2}\/[^"']+)\2/g, (all, head, quote, spec) =>
      head + quote + (rewrite(spec) ?? new URL(spec, new URL(file, root)).href) + quote);
    const target = path.join(dir, file);
    fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, out);
    return pathToFileURL(target).href;
  };
  write('js/shared/font_guard.js', () => null);
  return {url: write('js/schools/signs.js', spec => spec === '../shared/font_guard.js' ? pathToFileURL(path.join(dir, 'js/shared/font_guard.js')).href : null), dir};
}
const packed = packagedSigns();
test.after(() => fs.rmSync(packed.dir, {recursive: true, force: true}));

const NAMES = contentTable({
  A: {vi: 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN', en: ''},
  B: {vi: 'TRƯỜNG MẦM NON HOA PHƯỢNG', en: ''},
}, 'content/schools/names.json');
const goodFace = () => ({family: '"Be Vietnam Pro"', weight: '700', status: 'loaded', unicodeRange: 'U+0102-0103, U+1EA0-1EF9'});
const emptyFonts = () => ({calls: 0, async load() { this.calls++; return []; }, *[Symbol.iterator]() {}});
function fontSet(faces = []) {
  const set = new Set(faces);
  set.loads = 0; set.load = async () => { set.loads++; return [...set]; };
  return set;
}
function recordingCanvas() {
  const log = []; let font = '';
  const ctx = {
    get font() { return font; }, set font(value) { font = value; },
    fillStyle: '',
    measureText(text) { const px = Number(/([\d.]+)px/.exec(font)?.[1]); return {width: px * .55 * [...text].length, actualBoundingBoxAscent: px * .78, actualBoundingBoxDescent: px * .18}; },
    clearRect() {}, fillRect() {}, save() {}, restore() {}, scale() {},
    fillText(text, x, y) { log.push({text, font, y}); },
  };
  return {canvas: {width: 0, height: 0, getContext: () => ctx}, log};
}
function manualTimers() {
  const queue = [];
  return {queue, setTimer: (fn, ms) => { const id = {fn, ms}; queue.push(id); return id; },
    clearTimer: id => { const i = queue.indexOf(id); if (i >= 0) queue.splice(i, 1); },
    fire() { const id = queue.shift(); id?.fn(); return id?.ms; }};
}
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise(resolve => setImmediate(resolve)); };
function spyWarn() {
  const calls = [], warn = console.warn;
  console.warn = (...args) => calls.push(args);
  return {calls, restore: () => { console.warn = warn; }};
}

for (const [label, url] of [['source', new URL('../../js/schools/signs.js', import.meta.url).href], ['packaged release', packed.url]]) {
  const S = await import(url);

  test(`FONT2 ${label}: an absent font must not throw into the city frame loop (NQVERIFY4 H1)`, async () => {
    const spy = spyWarn();
    const atlas = S.createSchoolSignAtlas({tier: 1, names: {}, fontSet: emptyFonts(), createTexture: () => ({dispose() {}})});
    try {
      await settle();
      assert.doesNotThrow(() => atlas.paintPending(4, () => 0));
    } finally { atlas.dispose(); spy.restore(); }
  });

  test(`FONT2 ${label}: font failure paints readable fallback text and warns once, not per frame`, async () => {
    const spy = spyWarn(), {canvas, log} = recordingCanvas();
    const atlas = S.createSchoolSignAtlas({tier: 3, names: NAMES, fontSet: emptyFonts(), createCanvas: () => canvas,
      createTexture: c => new THREE.CanvasTexture(c), reloadFonts: async () => { throw new Error('offline'); }, retry: manualTimers()});
    try {
      atlas.acquire('A'); atlas.acquire('B');
      await settle();
      for (let frame = 0; frame < 120; frame++) assert.doesNotThrow(() => atlas.paintPending(100, () => 0));
      assert.equal(spy.calls.length, 1, 'one warning for the whole failure, not one per frame');
      assert.match(String(spy.calls[0][0]), /school signs/);
      assert.deepEqual(atlas.fontState(), {ready: false, fallback: true, failures: 1});
      assert.equal(atlas.stats().pending, 0);
      assert.ok(log.length >= 2 && log.every(row => row.font.includes('sans-serif') && !row.font.includes('Be Vietnam Pro')));
      for (const id of ['A', 'B']) assert.ok(log.map(row => row.text).join(' ').includes(NAMES[id].vi.split(' ').at(-1)), id);
    } finally { atlas.dispose(); spy.restore(); }
  });

  test(`FONT2 ${label}: a later retry repaints every entry with the real face exactly once`, async () => {
    const spy = spyWarn(), {canvas, log} = recordingCanvas(), timers = manualTimers(), set = fontSet();
    let reloads = 0;
    const atlas = S.createSchoolSignAtlas({tier: 3, names: NAMES, fontSet: set, createCanvas: () => canvas,
      createTexture: c => new THREE.CanvasTexture(c), retry: timers,
      reloadFonts: async target => { if (++reloads < 2) throw new Error('offline'); target.add(goodFace()); }});
    try {
      atlas.acquire('A'); atlas.acquire('B');
      await settle(); atlas.paintPending(100, () => 0);
      assert.equal(atlas.fontState().fallback, true);
      assert.equal(timers.fire(), 5000); await settle(); atlas.paintPending(100, () => 0);
      assert.equal(atlas.fontState().fallback, true, 'second attempt still offline');
      assert.equal(timers.fire(), 15000); await settle();
      assert.deepEqual(atlas.fontState(), {ready: true, fallback: false, failures: 2});
      assert.equal(timers.queue.length, 0, 'no retry after success');
      log.length = 0;
      assert.equal(atlas.paintPending(100, () => 0), 2);
      assert.equal(atlas.paintPending(100, () => 0), 0, 'repainted once, then idle');
      assert.ok(log.length >= 2 && log.every(row => /^700 [\d.]+px "Be Vietnam Pro"$/.test(row.font)));
      for (const id of ['A', 'B']) assert.ok(log.map(row => row.text).join(' ').includes(NAMES[id].vi.split(' ').at(-1)), id);
      assert.equal(spy.calls.length, 1);
    } finally { atlas.dispose(); spy.restore(); }
  });

  test(`FONT2 ${label}: with the font available nothing changes (no warning, no reload, no timer)`, async () => {
    const spy = spyWarn(), {canvas, log} = recordingCanvas(), timers = manualTimers();
    let reloads = 0;
    const atlas = S.createSchoolSignAtlas({tier: 3, names: NAMES, fontSet: fontSet([goodFace()]), createCanvas: () => canvas,
      createTexture: c => new THREE.CanvasTexture(c), retry: timers, reloadFonts: async () => { reloads++; }});
    try {
      atlas.acquire('A'); await settle();
      assert.equal(atlas.paintPending(100, () => 0), 1);
      assert.deepEqual([spy.calls.length, reloads, timers.queue.length], [0, 0, 0]);
      assert.deepEqual(atlas.fontState(), {ready: true, fallback: false, failures: 0});
      assert.ok(log.every(row => /^700 [\d.]+px "Be Vietnam Pro"$/.test(row.font)));
    } finally { atlas.dispose(); spy.restore(); }
  });

  test(`FONT2 ${label}: dispose stops the background retry`, async () => {
    const spy = spyWarn(), timers = manualTimers();
    const atlas = S.createSchoolSignAtlas({tier: 1, names: NAMES, fontSet: emptyFonts(), createTexture: () => ({dispose() {}}),
      retry: timers, reloadFonts: async () => { throw new Error('offline'); }});
    await settle();
    assert.equal(timers.queue.length, 1);
    atlas.dispose(); spy.restore();
    assert.equal(timers.queue.length, 0);
  });
}

test('FONT2 retry back-off is 5 s, 15 s, 60 s then every 2 min; online/visibility retry at once', async () => {
  const spy = spyWarn(), timers = manualTimers(), listeners = {};
  const win = {addEventListener: (k, f) => { listeners[k] = f; }, removeEventListener: k => { delete listeners[k]; },
    document: {visibilityState: 'visible', addEventListener: (k, f) => { listeners[k] = f; }, removeEventListener: k => { delete listeners[k]; }}};
  let attempts = 0, ready = 0, failed = 0;
  const retry = guard.retryFontLoad({attempt: async () => { if (++attempts < 8) throw new Error('offline'); return 'face'; },
    onReady: value => { ready++; assert.equal(value, 'face'); }, onFail: () => failed++, tag: 'probe', win, ...timers});
  try {
    const delays = [];
    for (let i = 0; i < 5; i++) { await settle(); delays.push(timers.fire()); }
    assert.deepEqual(delays, [5000, 15000, 60000, 120000, 120000]);
    await settle(); listeners.online(); await settle();
    assert.equal(attempts, 7); assert.equal(timers.queue.length, 1, 'the pending timer was replaced, not doubled');
    listeners.visibilitychange(); await settle();
    assert.deepEqual([attempts, ready, failed, spy.calls.length, timers.queue.length], [8, 1, 1, 1, 0]);
    assert.deepEqual(Object.keys(listeners), [], 'listeners removed after success');
  } finally { retry.stop(); spy.restore(); }
});

test('FONT2 reloadFontFaces reads source and release-minified fonts.css', async () => {
  const source = read('css/ui3/fonts.css'), minified = releaseText('css/ui3/fonts.css', source).out;
  assert.notEqual(minified, source);
  for (const css of [source, minified]) for (const [family, weight] of [['Be Vietnam Pro', 700], ['Be Vietnam Pro', 600], ['Baloo 2', 800]]) {
    const added = [];
    const faces = await guard.reloadFontFaces({family, weight, set: {add: face => added.push(face)}, cssURL: new URL('css/ui3/fonts.css', root),
      fetchImpl: async (url, init) => { assert.equal(init.cache, 'no-cache'); return {ok: true, text: async () => css}; },
      FontFaceImpl: class { constructor(f, src, d) { Object.assign(this, {family: f, src, d}); } async load() { return this; } }});
    assert.equal(faces.length, 3, `${family} ${weight}`); assert.equal(added.length, 3);
    for (const face of faces) {
      assert.equal(face.family, family); assert.equal(face.d.weight, String(weight));
      assert.match(face.src, /^url\("file:.*\/assets\/fonts\/[a-z0-9-]+\.woff2\?v=2"\)$/);
      assert.match(face.d.unicodeRange, /^U\+[0-9A-F]/i);
    }
  }
  await assert.rejects(guard.reloadFontFaces({family: 'Be Vietnam Pro', weight: 700, set: {add() {}}, fetchImpl: async () => ({ok: true, text: async () => '/* broken */'}), FontFaceImpl: class {}}), /declarations missing/);
});

test('FONT2 place signs: a failed face shows the fallback sign (still tappable), warns once, and keeps retrying', async () => {
  const api = await import('../../js/lm/place_signs.js');
  const calls = [];
  await api.placeSignFontAttempt({ready: async () => { throw new Error('net'); }, reload: async () => calls.push('reload')});
  await api.placeSignFontAttempt({ready: async () => [[], [{}]], reload: async () => calls.push('empty')});
  await api.placeSignFontAttempt({ready: async () => [[{}], [{}]], reload: async () => calls.push('never')});
  await assert.rejects(api.placeSignFontAttempt({ready: async () => { throw new Error('net'); }, reload: async () => { throw new Error('still'); }}), /still/);
  assert.deepEqual(calls, ['reload', 'empty']);

  const raw = JSON.parse(read('content/places/info.json'));
  const rows = Object.keys(raw.places).slice(0, 2).map((id, i) => ({id, position: [i * 5, 10], normal: [0, 1], y: 2.25}));
  const doc = globalThis.document, spy = spyWarn();
  doc.fonts = {load: () => Promise.reject(new Error('NetworkError')), ready: Promise.resolve()};
  const v = api.buildPlaceSignMesh(rows, 1);
  try {
    assert.equal(v.mesh.visible, false);
    await v.ready;
    assert.equal(v.mesh.visible, true, 'fallback face shown instead of hiding the signs forever');
    assert.ok(v.mesh.material.map.version > 0);
    await settle();
    assert.equal(spy.calls.length, 1); assert.match(String(spy.calls[0][0]), /place signs/);
  } finally {
    v.disposePaint(); spy.restore(); delete doc.fonts;
    v.mesh.geometry.dispose(); v.mesh.material.map.dispose(); v.mesh.material.dispose();
  }
});

test('FONT2 NQ kit fontReady resolves on a failed face and warns once', async () => {
  const kit = await import('../../js/nq/kit.js');
  const doc = globalThis.document, old = doc.fonts, spy = spyWarn();
  doc.fonts = {load: () => Promise.reject(new Error('NetworkError')), ready: Promise.resolve()};
  try {
    await kit.fontReady(); await kit.fontReady();
    assert.equal(spy.calls.length, 1);
  } finally { spy.restore(); if (old === undefined) delete doc.fonts; else doc.fonts = old; }
});

test('FONT2 board fonts resolve on a failed face, warn once and retry on the next request', async () => {
  const textures = await import('../../js/act3d/textures.js');
  const doc = globalThis.document, old = doc.fonts, spy = spyWarn();
  let loads = 0, fail = true;
  doc.fonts = {load: () => { loads++; return fail ? Promise.reject(new Error('NetworkError')) : Promise.resolve([{}]); }, addEventListener() {}};
  try {
    await textures.loadBoardFonts(); assert.equal(loads, 4);
    await textures.loadBoardFonts(); assert.equal(loads, 8, 'a failed load is not memoized');
    fail = false; await textures.loadBoardFonts(); await textures.loadBoardFonts(); assert.equal(loads, 12, 'success is memoized');
    assert.equal(spy.calls.length, 1);
  } finally { spy.restore(); if (old === undefined) delete doc.fonts; else doc.fonts = old; }
});

test('FONT2 NQ blackboard ready resolves when its face fails', async () => {
  const {createBlackboard} = await import('../../js/nq/tex/blackboard.js');
  const doc = globalThis.document, old = doc.fonts, spy = spyWarn();
  doc.fonts = {load: () => Promise.reject(new Error('NetworkError'))};
  let board;
  try {
    board = createBlackboard({tier: 1, lang: 'vi'});
    await board.ready;
    assert.equal(spy.calls.length, 1);
  } finally { board?.dispose?.(); spy.restore(); if (old === undefined) delete doc.fonts; else doc.fonts = old; }
});

// Heavy runtime modules (DOM/scene): pin that each font wait swallows a failure, on source AND release text
// (whitespace removed from both, so the same pattern reads the minified build).
test('FONT2 remaining font waits on boot/feature paths cannot reject (source and release text)', () => {
  const cases = [
    // NQV5FIX 19/11 (NQVERIFY5 M1): the catch now hands the failure to the shared recoverFaces retry (one warning per tag).
    ['js/life.js', /\.then\(redrawFaces,error=>\{redrawFaces\(\);recoverFaces\(\{/],
    ['js/v2/transit.js', /\]\)\.catch\(error=>recoverFaces\(\{set:doc\.fonts,tag:["']transit["']/],
    ['js/interior/special/index.js', /doc\.fonts\.load\(face\)\)\)\.catch\(error=>recoverFaces\(\{set:doc\.fonts,tag:["']specialinterior["']/],
    ['js/nq/classphoto/stage.js', /fontReady=Promise\.resolve\(font\(\)\)\.catch\(error=>newPromise\(resolve=>recoverFaces\(/],
    ['js/nq/rooms/corridor.js', /uiPlain\(titles\[0\]\)\)\?\.catch\(\(\)=>\{\}\)/],
  ];
  for (const [file, pattern] of cases) {
    const source = read(file);
    assert.match(source.replace(/\s+/g, ''), pattern, file + ' source');
    assert.match(releaseText(file, source).out.replace(/\s+/g, ''), pattern, file + ' release');
  }
});
