// NQV5FIX 19/11/2026 (NQVERIFY5 M1): khi .woff2 lỗi, bảng đen lớp học phải vẽ chữ bằng font dự phòng ngay,
// chỉ cảnh báo MỘT lần dù có hai bảng, và vẽ lại bằng font thật khi vòng thử lại chung tải lại được face.
// Regression gốc của job nghiệm thu: jobs-out/NQVERIFY5/mac/evidence/E/blackboard_fallback.test.mjs
// (bỏ ghim byte base; nhánh "packaged release" chạy trên đầu ra nén releaseText của tools/build_pages.mjs).
await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const {pathToFileURL} = await import('node:url');
const {releaseText} = await import('../../tools/build_pages.mjs');

const root = new URL('../../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
// Release-minified blackboard.js + font_guard.js; other relative imports point at the source tree.
function packaged() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nqv5fix-'));
  const write = (file, rewrite) => {
    let out = releaseText(file, read(file)).out;
    out = out.replace(/(\bfrom\s*|\bimport\s*\(\s*)(["'])(\.{1,2}\/[^"']+)\2/g, (all, head, quote, spec) =>
      head + quote + (rewrite(spec) ?? new URL(spec, new URL(file, root)).href) + quote);
    const target = path.join(dir, file);
    fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, out);
    return pathToFileURL(target).href;
  };
  const guard = write('js/shared/font_guard.js', () => null);
  return {url: write('js/nq/tex/blackboard.js', spec => spec === '../../shared/font_guard.js' ? guard : null), dir};
}
const packed = packaged();
test.after(() => fs.rmSync(packed.dir, {recursive: true, force: true}));

const settle = async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve)); };
function harness(load) {
  const draws = [], warnings = [], prior = {document: globalThis.document, warn: console.warn};
  const ctx = {font: '', fillStyle: '', fillRect() {}, clearRect() {}, save() {}, restore() {}, scale() {},
    measureText: t => ({width: String(t).length * 6}), fillText: (...args) => draws.push({text: String(args[0]), font: ctx.font})};
  const fonts = {load, added: [], add(face) { this.added.push(face); }};
  globalThis.document = {fonts, createElement: () => ({width: 0, height: 0, getContext: () => ctx})};
  console.warn = (...args) => warnings.push(args);
  return {draws, warnings, fonts, restore() { globalThis.document = prior.document; console.warn = prior.warn; }};
}
const fail = () => Promise.reject(new Error('NQVERIFY5 simulated woff2 network failure'));

for (const [label, url] of [['source', new URL('../../js/nq/tex/blackboard.js', import.meta.url).href], ['packaged release', packed.url]]) {
  const {createBlackboard} = await import(url);

  test(`NQV5FIX ${label}: control with a resolved font paints the heading`, async () => {
    const h = harness(() => Promise.resolve([]));
    let board;
    try { board = createBlackboard({tier: 1, lang: 'vi'}); await board.ready; board.update([]); assert.ok(h.draws.length > 0); assert.equal(h.warnings.length, 0); }
    finally { board?.dispose(); h.restore(); }
  });

  test(`NQV5FIX ${label}: failed font still paints the blackboard heading (NQVERIFY5 M1)`, async () => {
    const h = harness(fail);
    let board;
    try {
      board = createBlackboard({tier: 1, lang: 'vi'}); await board.ready;
      assert.ok(h.draws.length > 0, 'fallback heading painted as soon as ready resolves');
      h.draws.length = 0; board.update([]);
      assert.equal(h.warnings.length, 1);
      assert.ok(h.draws.length > 0, 'fallback must draw the heading after ready; resolving ready with a blank board is insufficient');
    } finally { board?.dispose(); h.restore(); }
  });

  test(`NQV5FIX ${label}: two blackboards on a failed face warn once (dedupe by tag)`, async () => {
    const h = harness(fail);
    const boards = [];
    try {
      boards.push(createBlackboard({tier: 1, lang: 'vi'}), createBlackboard({tier: 2, lang: 'en'}));
      await Promise.all(boards.map(b => b.ready));
      assert.equal(h.warnings.length, 1);
      assert.match(String(h.warnings[0][0]), /\[font\] nq blackboard/);
      assert.ok(h.draws.length > 0);
    } finally { for (const b of boards) b.dispose(); h.restore(); }
  });

  test(`NQV5FIX ${label}: late recovery repaints with the reloaded face, once, and stops retrying`, async () => {
    const h = harness(fail), css = read('css/ui3/fonts.css'), timers = [];
    const prior = {fetch: globalThis.fetch, FontFace: globalThis.FontFace, setTimeout: globalThis.setTimeout};
    let online = false;
    globalThis.fetch = async () => online ? {ok: true, text: async () => css} : Promise.reject(new Error('offline'));
    globalThis.FontFace = class { constructor(family, src, d) { Object.assign(this, {family, src, d}); } async load() { return this; } };
    globalThis.setTimeout = (fn, ms) => { timers.push({fn, ms}); return {unref() {}}; };
    let board;
    try {
      board = createBlackboard({tier: 1, lang: 'vi'}); await board.ready; board.update([]);
      assert.ok(h.draws.length > 0, 'fallback painted while offline');
      assert.deepEqual(timers.map(t => t.ms), [5000]);
      timers.shift().fn(); await settle();
      assert.equal(h.fonts.added.length, 0, 'still offline: nothing reloaded');
      assert.deepEqual(timers.map(t => t.ms), [15000]);
      online = true; h.draws.length = 0;
      timers.shift().fn(); await settle();
      assert.ok(h.fonts.added.length >= 1 && h.fonts.added.every(f => f.family === 'Be Vietnam Pro' && f.d.weight === '400'), 'Be Vietnam Pro 400 faces reloaded into the set');
      assert.ok(h.draws.length > 0 && h.draws.every(d => d.font.includes('"Be Vietnam Pro"')), 'repainted with the real face stack');
      assert.equal(timers.length, 0, 'no retry after success');
      assert.equal(h.warnings.length, 1, 'no extra warning on recovery');
      h.draws.length = 0; board.update([]); assert.ok(h.draws.length > 0);
    } finally {
      board?.dispose(); h.restore();
      globalThis.fetch = prior.fetch; globalThis.setTimeout = prior.setTimeout;
      if (prior.FontFace === undefined) delete globalThis.FontFace; else globalThis.FontFace = prior.FontFace;
    }
  });
}

// The other NQ canvas consumers share kit.fontReady(repaint): one warning, then one repaint per consumer on recovery.
test('NQV5FIX kit fontReady(repaint): fallback first, repaint every consumer once the shared retry reloads the faces', async () => {
  const kit = await import('../../js/nq/kit.js');
  const h = harness(fail), css = read('css/ui3/fonts.css'), timers = [];
  const prior = {fetch: globalThis.fetch, FontFace: globalThis.FontFace, setTimeout: globalThis.setTimeout};
  globalThis.fetch = async () => ({ok: true, text: async () => css});
  globalThis.FontFace = class { constructor(family, src, d) { Object.assign(this, {family, src, d}); } async load() { return this; } };
  globalThis.setTimeout = (fn, ms) => { timers.push({fn, ms}); return {unref() {}}; };
  const repaints = [0, 0];
  try {
    await kit.fontReady(() => repaints[0]++); await kit.fontReady(() => repaints[1]++);
    assert.equal(h.warnings.length, 1); assert.match(String(h.warnings[0][0]), /\[font\] nq:/);
    assert.deepEqual(repaints, [0, 0]);
    timers.shift().fn(); await settle();
    assert.deepEqual(repaints, [1, 1]);
    assert.deepEqual([...new Set(h.fonts.added.map(f => f.family + ' ' + f.d.weight))].sort(), ['Baloo 2 700', 'Be Vietnam Pro 400', 'Saira Condensed 600']);
    assert.equal(timers.length, 0);
  } finally {
    h.restore(); globalThis.fetch = prior.fetch; globalThis.setTimeout = prior.setTimeout;
    if (prior.FontFace === undefined) delete globalThis.FontFace; else globalThis.FontFace = prior.FontFace;
  }
});
