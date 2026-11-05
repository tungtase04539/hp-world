import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../js/map2/index.js', import.meta.url), 'utf8');
function body(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.ok(start >= 0, `missing boot-safe function ${name}`);
  const rest = source.slice(start), next = rest.slice(1).search(/\n(?:export )?(?:function |const |let )/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}
function fixture() {
  const state = {mini: {}, open: false, provider() { throw new ReferenceError("Cannot access 'pState' before initialization"); }};
  const pos = () => state.provider();
  let refreshes = 0;
  const deps = {state, pos, drawLarge() { if (state.open) pos(); }, drawCanvas() { throw new Error('premature minimap draw'); },
    refreshPalette() { refreshes++; }, labelMetrics: new Map([['old', {}]]),
    document: {documentElement: {dataset: {theme: 'night', pcColor: 'red-green'}}}};
  const sync = Function(...Object.keys(deps), body('syncMapPalette') + ';return syncMapPalette;')(...Object.values(deps));
  return {sync, ...deps, refreshes: () => refreshes};
}

test('F1b palette sync is safe before pState initialization with a live minimap', () => {
  const f = fixture();
  assert.doesNotThrow(f.sync);
  assert.equal(f.refreshes(), 1);
  assert.equal(f.state.night, true);
  assert.equal(f.state.colorVision, 'red-green');
  assert.equal(f.labelMetrics.size, 0);
  for (const [mode, expected] of [['blue-yellow', 'blue-yellow'], ['normal', null], ['invalid', null], [undefined, null]]) {
    f.document.documentElement.dataset.pcColor = mode;
    f.sync();
    assert.equal(f.state.colorVision, expected);
  }
});

test('F1b initMinimap and palette sync never call position or the provider synchronously', () => {
  for (const name of ['initMinimap', 'syncMapPalette']) {
    assert.doesNotMatch(body(name), /\bpos\(\)|\bprovider\s*(\?\.)?\(|drawCanvas\(/, name);
  }
  const sync = body('syncMapPalette');
  assert.doesNotMatch(sync, /getComputedStyle|addEventListener/);
  assert.equal((source.match(/function syncMapPalette\(/g) || []).length, 1);
});

test('F1b buildUI syncs theme and drawMinimap detects all dataset colour writers', () => {
  const build = body('buildUI'), draw = body('drawMinimap');
  assert.match(build, /syncMapPalette\(\)/);
  assert.match(build, /window\.addEventListener\(['"]hp3d:theme-change['"],\s*syncMapPalette\)/);
  assert.match(draw, /document\.documentElement\.dataset\.pcColor\s*\|\|\s*['"]normal['"]/);
  assert.match(draw, /if\s*\([^\n]+\)\s*syncMapPalette\(\)/);
  assert.ok(draw.indexOf('syncMapPalette()') < draw.indexOf('pos()'), 'mode check precedes drawing');
});
