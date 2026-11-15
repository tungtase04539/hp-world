await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {createHash} = await import('node:crypto');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');

// Execute the existing assertions themselves, with isolated checker/read inputs.
// The expensive whole-family checker remains covered by the original suite.
const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('./rgclean3b_slice.test.mjs', import.meta.url), 'utf8');
const ast = parse(source);
const declaration = name => {
  const node = ast.body.find(node => node.type === 'VariableDeclaration' &&
    node.declarations.some(item => item.id.name === name));
  assert.ok(node, name);
  return node;
};
const literal = name => {
  const node = declaration(name).declarations.find(item => item.id.name === name).init;
  return JSON.parse(source.slice(node.start, node.end));
};
const callback = prefix => {
  const nodes = ast.body.map(node => node.expression).filter(node =>
    node?.type === 'CallExpression' && node.callee.name === 'test' &&
    node.arguments[0]?.value?.startsWith(prefix));
  assert.equal(nodes.length, 1, prefix);
  const node = nodes[0].arguments[1];
  return source.slice(node.start, node.end);
};
const dispatch = literal('DISPATCH_ROWS');
const dispatchErrors = literal('DISPATCH_ERRORS');
const errorFor = row => `${row.file}:${row.line}:${row.column}: source-context: ${row.reason}`;
const facade = dispatch.filter(row => row.file === 'js/facade_atlas.js');
assert.equal(facade.length, 4);
const inheritedError = 'js/lm/thcsnq.js: 1 chữ MỚI giống chữ biển hiệu nhưng KHÔNG phải từ chung: \'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN\' — biển hiệu chỉ dùng TỪ CHUNG theo loại (tools/pano_loop/sign_generic.mjs), không tên cửa hàng/người thật. Nếu là từ chung/khẩu hiệu/địa danh công cộng: thêm vào tools/pages_manifest.json "signTextAllowed".';
let input = {rows: [], errors: []};
const paths = new Set([...dispatch.map(row => row.file), 'js/shared/ui_text.js', 'js/lm/thcsnq.js']);
const scope = Function('assert', 'DISPATCH_ROWS', 'DISPATCH_ERRORS', 'paths', 'read',
  'errorsFor', 'rowsFor', 'rules',
  source.slice(declaration('OWN').start, declaration('paths').start) +
  '\nreturn {expectedRows, expectedErrors, assertRows, census: ' +
  callback('RGCLEAN3b whole shipped family') + '};')(
  assert, dispatch, dispatchErrors, paths, file => file,
  file => input.errors.filter(row => row.startsWith(file + ':')),
  file => input.rows.filter(row => row.file === file), Object.freeze({}),
);
function replay(rows, errors = [...rows.map(errorFor), inheritedError]) {
  input = {rows, errors};
  try { scope.census(); } finally { input = {rows: [], errors: []}; }
}

test('CIFIX101 real whole-family oracle accepts exactly the reviewed merged residual', () => {
  replay(facade);
  assert.equal(dispatch.length, 37, 'historical ledger stays intact');
  assert.deepEqual(scope.expectedRows, facade);
  assert.deepEqual(scope.expectedErrors.slice().sort(), [...facade.map(errorFor), inheritedError].sort());
});

test('CIFIX101 real oracle rejects restoration of every owned or reviewed sibling occurrence', () => {
  const cleared = dispatch.filter(row => row.file !== 'js/facade_atlas.js');
  assert.equal(cleared.length, 33);
  for (const row of cleared) {
    assert.throws(() => replay([...facade, row]), {code: 'ERR_ASSERTION'}, errorFor(row));
    assert.throws(() => scope.assertRows([...facade, row]), {code: 'ERR_ASSERTION'}, errorFor(row));
  }
});

test('CIFIX101 real oracle preserves coordinates, spans, reasons and duplicate multiplicity', () => {
  const mutations = [
    rows => rows.push({...rows[0], file: 'js/shared/ui_text.js'}),
    rows => rows.push({...rows[0], line: 999}),
  ];
  for (let i = 0; i < facade.length; i++) {
    mutations.push(rows => rows.splice(i, 1), rows => rows.push({...rows[i]}));
    for (const field of ['line', 'column', 'start', 'end', 'occurrence']) {
      mutations.push(rows => { rows[i][field]++; });
    }
    for (const field of ['expression', 'reason']) {
      mutations.push(rows => { rows[i][field] += ' changed'; });
    }
  }
  for (const mutate of mutations) {
    const rows = structuredClone(facade); mutate(rows);
    assert.throws(() => replay(rows), {code: 'ERR_ASSERTION'}, JSON.stringify(rows));
    assert.throws(() => scope.assertRows(rows), {code: 'ERR_ASSERTION'});
  }
  assert.throws(() => replay(facade, [...facade.map(errorFor), inheritedError,
    'js/shared/ui_text.js:1:1: unexpected release error']), {code: 'ERR_ASSERTION'});
  for (const errors of [facade.map(errorFor),
    [...facade.map(errorFor), inheritedError, inheritedError],
    [...facade.map(errorFor), inheritedError + ' changed']]) {
    assert.throws(() => replay(facade, errors), {code: 'ERR_ASSERTION'}, 'inherited refusal stays exact');
  }
});

const historicalBase = 'c189e81ceb28a6e4f6498526b72524ed6d7530d2';
const git = args => execFileSync('git', args, {
  cwd: root, encoding: 'utf8', timeout: 30000, maxBuffer: 32 * 1024 * 1024,
});
const historicalTree = git(['ls-tree', '-r', '--name-only', historicalBase]).trim().split('\n');
const historicalPins = historicalTree.filter(file =>
  file.includes('baseline') || file.startsWith('tests/i18n/fixtures/nx128_service/'));
const currentPins = git(['ls-files', '*baseline*', 'tests/i18n/fixtures/nx128_service/*']).trim().split('\n');
const future = 'tests/lm/cifix101_future_baseline.mjs';
const read = file => readFileSync(new URL(file, root), 'utf8');
const oldCache = new Map();
const old = file => {
  if (!oldCache.has(file)) oldCache.set(file, git(['show', historicalBase + ':' + file]));
  return oldCache.get(file);
};
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const protection = Function('execFileSync', 'root', 'BASE', 'read', 'old', 'sha', 'assert', 'OWN',
  'return (' + callback('RGCLEAN3b protection pins') + ');');
function protect({readInput = read, oldInput = old, includeLater = false} = {}) {
  return protection((_command, args) => {
    if (args[0] === 'ls-files') return (includeLater ? [...currentPins, future] : historicalPins).join('\n') + '\n';
    if (args[0] === 'ls-tree') {
      assert.ok(args.includes(historicalBase), 'inventory must use historical dispatch');
      return historicalTree.join('\n') + '\n';
    }
    assert.fail('unexpected inventory command: ' + JSON.stringify(args));
  }, root, historicalBase, readInput, oldInput, sha, assert,
  ['js/jobs4/port/pilot.js', 'js/jobs4/port/pilot_props.js'])();
}

test('CIFIX101 real protection oracle scopes inventory to dispatch and allows later baselines', () => {
  assert.equal(historicalPins.length, 30);
  assert.ok(!historicalTree.includes(future));
  assert.ok(!historicalTree.includes('tests/lm/cifix93_baseline.mjs'));
  const later = new Set([...currentPins.filter(file => !historicalTree.includes(file)), future]);
  protect({
    includeLater: true,
    readInput: file => { assert.ok(!later.has(file), file); return read(file); },
    oldInput: file => { assert.ok(!later.has(file), file); return old(file); },
  });
});

test('CIFIX101 real protection oracle still rejects every changed or missing historical pin', () => {
  const protectedFiles = [...new Set([...historicalPins,
    'tools/build_pages.mjs', 'tools/source_text_context.mjs', 'tools/ci_brand_grep.mjs',
    'js/shared/ui_text.js', 'tools/pages_manifest.json', 'tools/i18n_content_allow.json',
    'js/nq/flag.js', 'js/schools/flag.js', 'js/v2/flag.js',
  ])];
  for (const file of protectedFiles) {
    assert.throws(() => protect({readInput: path => read(path) + (path === file ? '\n' : '')}),
      {code: 'ERR_ASSERTION'}, file);
    assert.throws(() => protect({readInput: path => {
      if (path === file) throw new Error('missing current pin: ' + path);
      return read(path);
    }}), /missing current pin/, file);
    assert.throws(() => protect({oldInput: path => {
      if (path === file) throw new Error('missing historical blob: ' + path);
      return old(path);
    }}), /missing historical blob/, file);
  }
  assert.throws(() => protect({readInput: file => {
    const bytes = read(file);
    if (file !== 'tests/fixtures/SENS1_preservation.json') return bytes;
    const fixture = JSON.parse(bytes); fixture.cifix101Unexpected = true;
    return JSON.stringify(fixture);
  }}), {code: 'ERR_ASSERTION'}, 'nonowned SENS1 fields remain protected');
});

test('CIFIX101 real protection oracle accepts only the two exact reviewed SENS1 pin transitions', () => {
  const file = 'tests/fixtures/SENS1_preservation.json';
  const original = JSON.parse(old(file));
  const current = JSON.parse(read(file));
  for (const owner of ['js/citygen.js', 'js/landmarks.js']) {
    for (const pin of [original.files[owner], '0'.repeat(64)]) {
      const changed = structuredClone(current); changed.files[owner] = pin;
      assert.throws(() => protect({readInput: path => path === file ? JSON.stringify(changed) : read(path)}),
        {code: 'ERR_ASSERTION'}, owner + ': ' + pin);
    }
  }
  protect();
});
