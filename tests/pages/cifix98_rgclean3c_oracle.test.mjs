await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');

// Replay the real census callback and residual assertion, without registering
// the expensive whole-file suite a second time. Only checker inputs are fake.
const target = readFileSync(new URL('./rgclean3c_slice.test.mjs', import.meta.url), 'utf8');
const ast = parse(target);
const calls = ast.body.map(node => node.expression).filter(node =>
  node?.type === 'CallExpression' && node.callee.name === 'test');
const census = calls.filter(node => node.arguments[0]?.value?.startsWith('RGCLEAN3c whole shipped family'));
assert.equal(census.length, 1, 'exactly one original whole-family oracle');
const dispatch = ast.body.find(node => node.type === 'VariableDeclaration' &&
  node.declarations[0]?.id.name === 'DISPATCH_ERRORS');
assert.ok(dispatch);
const callback = census[0].arguments[1];
const sorted = rows => rows.slice().sort();
let input = [];
const owner = 'js/jobs4/transport/route_sheet.js';
const rules = Object.freeze({});
const scope = Function('assert', 'sorted', 'owner', 'source', 'configuredRules', 'errorsFor',
  'shipped', 'read', 'checkContent', 'releaseText',
  target.slice(dispatch.start, census[0].start) + '\nreturn {dispatch: DISPATCH_ERRORS, expected: expectedResidual, residual: assertResidual, census: ' +
  target.slice(callback.start, callback.end) + '};')(
  assert, sorted, owner, owner, rules,
  () => input.filter(row => row.startsWith(owner + ':')),
  // Include every historical owner and a clean shipped source, so new errors
  // are checked even when that source had no frozen diagnostic.
  [...new Set(JSON.parse(target.slice(dispatch.declarations[0].init.start,
    dispatch.declarations[0].init.end)).map(row => row.split(':')[0])), 'js/shared/ui_text.js'],
  file => file,
  file => ({errors: input.filter(row => row.startsWith(file + ':'))}),
  (file, source) => ({check: source}),
);
const facade = [
  'js/facade_atlas.js:417:16: source-context: Unresolved member t',
  'js/facade_atlas.js:417:64: source-context: Unresolved member t',
  'js/facade_atlas.js:1207:26: source-context: Unresolved member t',
  'js/facade_atlas.js:1207:26: source-context: Unresolved member t',
];
function replay(rows) {
  input = rows;
  try { scope.census(); } finally { input = []; }
}

test('CIFIX98 real RGCLEAN3c census accepts all reviewed merged cleanups with zero facade occurrences', () => {
  replay([]);
  assert.deepEqual(scope.expected, []);
  assert.equal(scope.dispatch.length, 37, 'historical dispatch remains intact');
});

test('CIFIX98 real census rejects restoration of every reviewed cleanup, including the owned ordinal', () => {
  const cleared = scope.dispatch;
  assert.equal(cleared.length, 37, '33 sibling occurrences plus the four RGCLEAN2b facade occurrences');
  for (const row of cleared) {
    assert.throws(() => replay([row]), {code: 'ERR_ASSERTION'}, row);
    assert.throws(() => scope.residual([row]), {code: 'ERR_ASSERTION'}, row);
  }
});

test('CIFIX98 real census and residual assertion reject restored, changed, duplicate and new findings', () => {
  replay(scope.expected);scope.residual(scope.expected);
  const badRows = [
    ['js/shared/ui_text.js:1:1: source-context: Unresolved binding unexpected'],
    ['js/facade_atlas.js:999:1: source-context: Unresolved member t'],
    facade,
  ];
  for (let i = 0; i < facade.length; i++) {
    const missing = facade.slice(); missing.splice(i, 1);
    const reason = facade.slice(); reason[i] += ' changed reason';
    const coordinate = facade.slice(); coordinate[i] = coordinate[i].replace(/:\d+:/, ':999:');
    badRows.push(missing, reason, coordinate, [...facade, facade[i]]);
  }
  for (const rows of badRows) {
    assert.throws(() => replay(rows), {code: 'ERR_ASSERTION'}, JSON.stringify(rows));
    assert.throws(() => scope.residual(rows), {code: 'ERR_ASSERTION'}, JSON.stringify(rows));
  }
});
