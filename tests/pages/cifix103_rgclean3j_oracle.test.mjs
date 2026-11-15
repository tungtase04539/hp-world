await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');

// Execute the original guards, with isolated checker results. The full slice
// separately runs the real checker over every shipped source in both trees.
const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('./rgclean3j_slice.test.mjs', import.meta.url), 'utf8');
const ast = parse(source), nodes = [];
function visit(node) {
  if (!node?.type) return;
  nodes.push(node);
  for (const [key, child] of Object.entries(node)) {
    if (key === 'loc') continue;
    if (Array.isArray(child)) child.forEach(visit);
    else if (child?.type) visit(child);
  }
}
visit(ast);
const text = node => source.slice(node.start, node.end);
const declaration = name => nodes.find(node => node.type === 'VariableDeclarator' && node.id.name === name);
const dispatch = JSON.parse(text(declaration('BASE_ERRORS').init));
const own = declaration('OWN_ROW').init.value;
const expected = dispatch.filter(row => row !== own);
const sameRows = Function('assert', 'expected', 'return ' + text(declaration('sameRows').init))(assert, expected);
const censusFunction = nodes.find(node => node.type === 'FunctionDeclaration' && node.id.name === 'sameCensus');
const sameCensus = censusFunction && Function('assert', 'OWN_ROW', text(censusFunction) + '; return sameCensus;')(assert, own);
function testCall(prefix) {
  const matches = nodes.filter(node => node.type === 'CallExpression' && node.callee.name === 'test' &&
    node.arguments[0]?.value?.startsWith(prefix));
  assert.equal(matches.length, 1, prefix);
  return matches[0].arguments[1];
}
const censusCallback = testCall('RGCLEAN3j full shipped');
const facade = dispatch.filter(row => row.startsWith('js/facade_atlas.js:'));
// An unrelated refusal must be preserved, not approved or hidden by this slice.
const inherited = 'js/unrelated.js:17:3: source-context: inherited sibling refusal';
const current = [...facade, inherited], before = [...current, own];
function replay(actual, legacy = before) {
  const selected = new Set([...actual, ...legacy].map(row => row.split(':')[0]));
  return Function('assert', 'selected', 'check', 'sameRows', 'BASE_ERRORS', 'OWN_ROW', 'collectCensus', 'sameCensus',
    'return (' + text(censusCallback) + ')();')(
    assert, selected, file => actual.filter(row => row.startsWith(file + ':')), sameRows, dispatch, own,
    mode => mode === 'legacy' ? legacy : actual, sameCensus,
  );
}

test('CIFIX103 real whole-family guard preserves sibling findings while removing exactly the frozen UBND occurrence', () => {
  replay(current);
  const duplicates = [...current, inherited];
  replay(duplicates, [...duplicates, own]);
  assert.equal(facade.length, 4, 'both historical duplicate facade occurrences remain in the fixture');
});

test('CIFIX103 real census rejects missing, added, duplicate, moved and changed findings and an invalid legacy witness', () => {
  for (let index = 0; index < current.length; index++) {
    const missing = current.slice(); missing.splice(index, 1);
    const changed = current.slice(); changed[index] += ' changed reason';
    const moved = current.slice(); moved[index] = moved[index].replace(/:\d+:/, ':999:');
    for (const rows of [missing, changed, moved, [...current, current[index]]]) {
      assert.throws(() => replay(rows), {code: 'ERR_ASSERTION'}, JSON.stringify(rows));
    }
  }
  assert.throws(() => replay([...current, own]), {code: 'ERR_ASSERTION'});
  assert.throws(() => replay([...current, 'js/new.js:1:1: source-context: new refusal']), {code: 'ERR_ASSERTION'});
  assert.throws(() => replay(current, current), {code: 'ERR_ASSERTION'}, 'missing owned legacy occurrence');
  assert.throws(() => replay(current, [...before, own]), {code: 'ERR_ASSERTION'}, 'duplicate owned legacy occurrence');
});

const pins = Function('return (' + text(declaration('DISPATCH_UNCHANGED').init) + ');')();
const protectedCallback = testCall('RGCLEAN3j shared kit');
const guards = protectedCallback.body.body.filter(node =>
  node.type === 'ForOfStatement' && text(node).includes('Object.entries(DISPATCH_UNCHANGED)') ||
  node.type === 'ExpressionStatement' && text(node).includes("check('js/lm/school_kit.js')"));
assert.equal(guards.length, 2, 'execute both the original protected-source and school diagnostic guards');
const guard = Function('assert', 'DISPATCH_UNCHANGED', 'sha', 'read', 'check', 'BASE_ERRORS', guards.map(text).join('\n'));
const read = file => readFileSync(new URL(file, root), 'utf8');
const sha = value => createHash('sha256').update(value).digest('hex');
function checkPins(input = read, errors = []) {
  guard(assert, pins, sha, input, () => errors, dispatch);
}

test('CIFIX103 real protected-source guards accept the merged schools and still reject every pin or campus-input regression', () => {
  checkPins();
  for (const file of Object.keys(pins)) {
    assert.throws(() => checkPins(path => read(path) + (path === file ? '\n// changed protected source' : '')),
      {code: 'ERR_ASSERTION'}, file);
  }
  for (const row of dispatch.filter(row => row.startsWith('js/lm/school_kit.js:'))) {
    assert.throws(() => checkPins(read, [row]), {code: 'ERR_ASSERTION'}, row);
  }
});
