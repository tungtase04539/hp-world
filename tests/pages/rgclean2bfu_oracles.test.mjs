await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');
const {isAllowedSignText, genericSign} = await import('../../tools/pano_loop/sign_generic.mjs');
const {nqEnabled, nqSyncEnabled} = await import('../../js/nq/flag.js');
const {schoolsEnabled} = await import('../../js/schools/flag.js');
const {v2Requested} = await import('../../js/v2/flag.js');
const {compileRules, selectFiles} = await import('../../tools/build_pages.mjs');

// Exercise the production census callback with its own frozen ledger. Checker
// inputs alone are injected, so an empty current tree cannot erase the controls.
const source = readFileSync(new URL('./rgclean3d_slice.test.mjs', import.meta.url), 'utf8');
const ast = parse(source);
const names = new Set(['DISPATCH_ERRORS', 'OWN_ROW', 'MERGED_ROWS', 'expectedCensus', 'assertRows']);
const definitions = ast.body.filter(node =>
  node.type === 'FunctionDeclaration' && names.has(node.id.name)
  || node.type === 'VariableDeclaration' && node.declarations.some(d => names.has(d.id.name)));
assert.equal(definitions.length, names.size);
const census = ast.body.map(n => n.expression).find(n => n?.type === 'CallExpression'
  && n.callee.name === 'test' && n.arguments[0]?.value?.startsWith('RGCLEAN3d full dispatch multiset'));
assert.ok(census);
let input = [];
const callback = census.arguments[1];
const scope = Function('assert', 'paths', 'read', 'checkContent', 'releaseText', 'configuredRules',
  definitions.map(n => source.slice(n.start, n.end)).join('\n')
  + '\nreturn {expected: expectedCensus(), dispatch: DISPATCH_ERRORS, census: '
  + source.slice(callback.start, callback.end) + '};')(
  assert,
  ['js/facade_atlas.js', 'js/new.js', 'js/life2.js', 'js/jobs4/transport/route_sheet.js',
    'js/lm/buudien.js', 'js/cellsink.js', 'js/interior/special/chosat.js',
    'js/interior/special/kit.js', 'js/interior/special/nhahat.js',
    'js/jobs4/port/pilot.js', 'js/jobs4/port/pilot_props.js', 'js/lm/bvviettiep.js',
    'js/lm/general_compound.js', 'js/lm/rap78.js', 'js/lm/school_kit.js',
    'js/lm/ubnd.js', 'js/ui/tour-postcard.js', 'js/v2/street_events.js'],
  file => file,
  file => ({errors: input.filter(row => row.startsWith(file + ':'))}),
  (file, text) => ({check: text}), {},
);
function replay(rows) {
  input = rows;
  try { scope.census(); } finally { input = []; }
}
const facade = scope.dispatch.filter(row => row.startsWith('js/facade_atlas.js:'));

test('RGCLEAN2bFU real census accepts zero facade findings and the frozen nonfacade fixture', () => {
  assert.equal(facade.length, 4, 'historical evidence, including both 1207:26 occurrences, stays intact');
  assert.ok(scope.expected.length > 0, 'mutation controls use a nonempty frozen fixture');
  assert.deepEqual(scope.expected.filter(row => row.startsWith('js/facade_atlas.js:')), []);
  replay([]);
  replay(scope.expected);
});

test('RGCLEAN2bFU real census refuses each restored facade occurrence and the complete old multiset', () => {
  const fixture = scope.expected.filter(row => !row.startsWith('js/facade_atlas.js:'));
  for (const restored of [...facade.map(row => [row]), facade]) {
    for (const cleanups of [[], fixture]) {
      assert.throws(() => replay([...cleanups, ...restored]), {code: 'ERR_ASSERTION'});
    }
  }
});

test('RGCLEAN2bFU frozen nonfacade controls still reject changed, moved and excess duplicate rows', () => {
  replay(scope.expected);
  for (let i = 0; i < scope.expected.length; i++) {
    const changed = scope.expected.slice(); changed[i] += ' changed reason';
    const moved = scope.expected.slice(); moved[i] = moved[i].replace(/:\d+:\d+:/, ':9999:1:');
    for (const bad of [changed, moved, [...scope.expected, scope.expected[i]]]) {
      assert.throws(() => replay(bad), {code: 'ERR_ASSERTION'});
    }
  }
});

test('RGCLEAN2bFU the exact iconic school name is registered without admitting business names', () => {
  const name = 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN';
  assert.equal(isAllowedSignText(name), true);
  assert.equal(genericSign(name), name);
  for (const business of ['PHỞ QUANG TRUNG', name + ' SHOP']) {
    assert.equal(isAllowedSignText(business), false);
    assert.notEqual(genericSign(business), business);
  }
});

test('RGCLEAN2bFU Pages ships the registered school JSON through an exact include', () => {
  const manifest = JSON.parse(readFileSync(new URL('../../tools/pages_manifest.json', import.meta.url), 'utf8'));
  const file = 'content/lm/thcsnq_signs.json';
  assert.deepEqual(selectFiles([file, 'content/lm/unreviewed.json'], compileRules(manifest)).files, [file]);
});

test('RGCLEAN2bFU OFF and rehearsal queries enable the intended features with sync OFF', () => {
  if (process.env.RGCLEAN2BFU_FLAGS) {
    const on = process.env.RGCLEAN2BFU_FLAGS === 'on', search = globalThis.location?.search;
    assert.deepEqual([nqEnabled(search), schoolsEnabled(search), v2Requested(), nqSyncEnabled(search)], [on, on, on, false]);
  }
  for (const enabled of [false, true]) {
    const search = `?nq2011=${Number(enabled)}&schools2011=${Number(enabled)}&v2=${Number(enabled)}&nq2011sync=0`;
    assert.equal(nqEnabled(search), enabled);
    assert.equal(schoolsEnabled(search), enabled);
    assert.equal(v2Requested(search), enabled);
    assert.equal(nqSyncEnabled(search), false);
  }
});
