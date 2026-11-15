await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, parseSignBaseline, signFindings, releaseText} = await import('../../tools/build_pages.mjs');
const {publicPlacesFromSources} = await import('../../tools/source_text_context.mjs');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const file = 'js/interior/special/chosat.js';
const tablePath = 'content/v2/ui/interior_labels.json';
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');
const source = read(file), table = JSON.parse(read(tablePath));
const POLICY = JSON.parse(read('tests/pages/fixtures/czp2/rg2_policy.json'));
const MANIFEST = JSON.parse(read('tools/pages_manifest.json'));
const target = read('tests/pages/rg2_release_policy.test.mjs'), callbacks = [];
walk(parse(target), node => {
  if (node.type === 'CallExpression' && node.callee.name === 'test'
      && node.arguments[0]?.left?.value === 'RG2FFU exact reviewed market/street sign rows: ') {
    callbacks.push(target.slice(node.arguments[1].start, node.arguments[1].end));
  }
});
assert.equal(callbacks.length, 1, 'exercise the existing policy assertion');
const oracle = Function('assert', 'fs', 'path', 'ROOT', 'POLICY', 'MANIFEST', 'file', 'counts',
  'compileRules', 'parseSignBaseline', 'publicPlacesFromSources', 'signFindings', 'releaseText',
  'return (' + callbacks[0] + ')();');

function replay(value = table, text = source, policy = POLICY) {
  const input = {readFileSync(name, encoding) {
    assert.equal(encoding, 'utf8');
    if (name === path.join(ROOT, tablePath)) return JSON.stringify(value);
    if (name === path.join(ROOT, file)) return text;
    return fs.readFileSync(name, encoding);
  }};
  return oracle(assert, input, path, ROOT, policy, MANIFEST, file, {generic: 14},
    compileRules, parseSignBaseline, publicPlacesFromSources, signFindings, releaseText);
}

test('RGCLEAN3kFU the real RG2 policy accepts the registered market captions', () => {
  replay();
});

const market = Object.keys(table.market).map(key => ['market', key]);
const points = Object.keys(table.points).map(key => ['points', key]);
for (const [name, pairs] of [
  ['market cells', market.flatMap((a, i) => market.slice(i + 1).map(b => [a, b]))],
  ['wayfinding points', points.flatMap((a, i) => points.slice(i + 1).map(b => [a, b]))],
  ['market and wayfinding sections', market.flatMap(a => points.map(b => [a, b]))],
]) test('RGCLEAN3kFU the real RG2 policy rejects caption swaps between ' + name, () => {
  for (const [[a, x], [b, y]] of pairs) {
    const changed = structuredClone(table);
    [changed[a][x], changed[b][y]] = [changed[b][y], changed[a][x]];
    assert.throws(() => replay(changed), {code: 'ERR_ASSERTION'}, `${a}.${x} / ${b}.${y}`);
  }
});

test('RGCLEAN3kFU all fourteen captions still reject missing, duplicate and unpaired rows', () => {
  for (const [section, key] of [...market, ...points]) {
    for (const mutate of [
      value => { delete value[section][key]; },
      value => { value[section].duplicate = {...value[section][key]}; },
      value => { value[section][key].vi = ''; },
      value => { delete value[section][key].en; },
      value => { value[section][key].en = ' '; },
    ]) {
      const changed = structuredClone(table); mutate(changed);
      assert.throws(() => replay(changed), {code: 'ERR_ASSERTION'}, `${section}.${key}`);
    }
  }
});

test('RGCLEAN3kFU reviewed counts, classes, reasons and the fresh-sign gate remain enforced', () => {
  for (const mutate of [
    value => { value.signs = value.signs.filter(row => row.file !== file); },
    value => { value.signs.find(row => row.file === file).class = 'public-place'; },
    value => { value.signs.find(row => row.file === file).reason = ' '; },
  ]) {
    const changed = structuredClone(POLICY); mutate(changed);
    assert.throws(() => replay(table, source, changed), {code: 'ERR_ASSERTION'});
  }
  assert.throws(() => replay(table, source + '\nconst rogue = document.createElement("canvas").getContext("2d");rogue.fillText("UNREVIEWED MARKET CAPTION",0,0);'), {code: 'ERR_ASSERTION'});
});
