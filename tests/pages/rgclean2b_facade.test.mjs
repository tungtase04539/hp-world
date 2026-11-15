await import('../net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {compileRules, selectFiles, parseSignBaseline, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {createSourceModules, publicPlacesFromSources, classifySourceText} = await import('../../tools/source_text_context.mjs');
const {scanBrandText} = await import('../../tools/ci_brand_grep.mjs');
const {BRAND_WATCH} = await import('../../js/brands.js');

const root = new URL('../../', import.meta.url);
const file = 'js/facade_atlas.js';
const BASE = '3ad3d62c2538ee458ea8c27da36eab16e9995805';
const read = p => fs.readFileSync(new URL(p, root), 'utf8');
const source = read(file);
const git = args => execFileSync('git', args, {cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024});
const original = git(['show', BASE + ':' + file]);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const paths = new Set(selectFiles(git(['ls-files']).trim().split('\n'), compileRules(manifest)).files.filter(p => /\.(?:m?js|html)$/.test(p)));
function rulesFor(input) {
  const rules = compileRules(manifest);
  rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
  rules.publicPlaces = publicPlacesFromSources({landmarkSigns: read('tools/pano_loop/sign_generic.mjs'), landmarks: read('js/landmarks.js'), soIndex: read('content/v2/so_index.json')});
  rules.sourceModules = createSourceModules({list: () => paths, read: p => paths.has(p) ? p === file ? input : read(p) : null});
  return rules;
}
const errorsFor = input => checkContent(file, releaseText(file, input).check, rulesFor(input), input).errors;
const DISPATCH_ERRORS = [
  'js/facade_atlas.js:417:16: source-context: Unresolved member t',
  'js/facade_atlas.js:417:64: source-context: Unresolved member t',
  'js/facade_atlas.js:1207:26: source-context: Unresolved member t',
  'js/facade_atlas.js:1207:26: source-context: Unresolved member t',
];

test('RGCLEAN2b the whole facade passes the real release gate with build source modules', () => {
  assert.deepEqual(checkContent(file, releaseText(file, source).check, rulesFor(source), source).errors, []);
});

test('RGCLEAN2b restoring the old vertical flow restores all four refusals, including both duplicate sinks', () => {
  const begin = '// ---- BIỂN DỌC', end = '// ---- BIỂN QUẢNG CÁO TRÊN MÁI';
  const segment = input => input.slice(input.indexOf(begin), input.indexOf(end));
  const restored = source.replace(segment(source), segment(original));
  assert.equal(restored, original, 'the only runtime repair is the finite vertical row construction');
  assert.deepEqual(errorsFor(restored), DISPATCH_ERRORS, 'complete diagnostics, with original positions and duplicate multiplicity');
  const context = classifySourceText({path: file, source: restored, publicPlaces: rulesFor(restored).publicPlaces, modules: rulesFor(restored).sourceModules});
  assert.deepEqual(context.errors, []);
  assert.deepEqual(context.signs.filter(s => s.unknown).map(s => ({expression: restored.slice(s.start, s.end), reason: s.reason})), [
    {expression: 'L.t', reason: 'Unresolved member t'},
    {expression: 'L.t', reason: 'Unresolved member t'},
    {expression: 'L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))', reason: 'Unresolved member t'},
    {expression: 'L.map((ch, i) => ({ t: ch, size: sz, y: 0.07 + ((i + 0.5) * 0.86) / L.length }))', reason: 'Unresolved member t'},
  ]);
});

test('RGCLEAN2b fill, stroke and row inputs still refuse unknown text', () => {
  for (const [from, to] of [
    ['g.fillText(L.t,', 'g.fillText(untrustedLine,'],
    ['g.strokeText(L.t,', 'g.strokeText(untrustedLine,'],
    ["{ t: 'ĐANG THI CÔNG',", '{ t: untrustedGlyph,'],
  ]) {
    assert.ok(source.includes(from), from);
    const errors = errorsFor(source.replace(from, to));
    assert.ok(errors.length > 0, 'unproved text cannot pass: ' + from);
    assert.match(errors.join('\n'), /source-context:/);
  }
});

test('RGCLEAN2b finite rows and both paint operations still refuse brands', () => {
  const brand = BRAND_WATCH.find(t => /^[A-Z]{4,}$/.test(t));
  assert.ok(brand);
  for (const [from, to] of [
    ["const WORDS = ['CÀ PHÊ'", "const WORDS = ['" + brand + "'"],
    ['g.fillText(L.t,', 'g.fillText(' + JSON.stringify(brand) + ','],
    ['g.strokeText(L.t,', 'g.strokeText(' + JSON.stringify(brand) + ','],
  ]) {
    assert.ok(source.includes(from));
    const mutated = source.replace(from, to);
    const errors = errorsFor(mutated);
    assert.ok(errors.length > 0, 'brand member cannot pass the release gate: ' + from);
    assert.ok(errors.join('\n').includes(brand), 'the actual painted brand is diagnosed');
    assert.ok(scanBrandText(file, mutated).hits.length > 0, 'the unchanged brand gate also rejects the full label');
  }
});

// BASE is an independent immutable oracle. The recorder checks API arguments and
// atlas/fallback determinism; the job's separate CPU-canvas witness checks actual
// rasterized glyph buffers. No font rasterization claim is made by this recorder.
async function capture(input, mode) {
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  const calls = [];
  let canvas = 0;
  class RecordingCanvas {
    constructor(width, height) { this.width = width; this.height = height; this.id = canvas++; }
    getContext() {
      const state = {}, cv = this;
      return new Proxy({}, {
        set(_target, k, value) { state[k] = value; return true; },
        get(_target, k) {
          if (k in state) return state[k];
          return (...args) => {
            calls.push({canvas: cv.id, width: cv.width, height: cv.height, call: k, args, state: {...state}});
            if (k === 'getImageData') return {data: new Uint8ClampedArray(args[2] * args[3] * 4)};
          };
        },
      });
    }
  }
  try {
    Object.defineProperty(globalThis, 'document', {configurable: true, writable: true, value: mode === 'none' ? undefined : {createElement: () => new RecordingCanvas(0, 0)}});
    Object.defineProperty(globalThis, 'OffscreenCanvas', {configurable: true, writable: true, value: mode === 'offscreen' ? RecordingCanvas : undefined});
    const {buildFacadeAtlas} = await import('data:text/javascript;base64,' + Buffer.from(input).toString('base64'));
    const results = [];
    for (const [size, opts] of [[512, {}], [512, {}], [1024, {}], [512, {layoutOnly: true}], [512, {}]]) {
      const value = buildFacadeAtlas(size, opts);
      results.push({size, opts, height: value.height, mods: value.mods, MOD: value.MOD, sha256: value.data ? hash(value.data) : null});
    }
    return {calls, results};
  } finally {
    for (const key of ['document', 'OffscreenCanvas']) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else delete globalThis[key];
    }
  }
}

test('RGCLEAN2b every caller preserves text, spaces, Unicode, paint order, font, layout and repaint/fallback bytes', async () => {
  for (const mode of ['offscreen', 'dom', 'none']) {
    const before = await capture(original, mode), after = await capture(source, mode);
    assert.deepEqual(after, before, mode + ': complete BASE trace and atlas bytes');
    assert.equal(after.results[3].sha256, null, 'layout-only never allocates pixels');
    assert.deepEqual(after.results[0], after.results[1], 'repeat uses the same RNG and layout');
    assert.deepEqual(after.results[0], after.results[4], 'repaint after layout-only resets all state');
    for (const op of after.calls) if (op.call === 'fillText' || op.call === 'strokeText') {
      assert.equal(typeof op.args[0], 'string');
      assert.doesNotMatch(op.args[0], /\d{4}\.\d{3}\.\d{3}|(?:LH|ĐT|SĐT)\s*:/u);
    }
  }
});

