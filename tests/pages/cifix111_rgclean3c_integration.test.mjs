await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {selectFiles, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {createSourceModules, classifySourceText} = await import('../../tools/source_text_context.mjs');
const {stageRules} = await import('./rgclean3_shared.mjs');
const {contentTable, contentText, uiPlain} = await import('../../js/shared/ui_text.js');

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const rules = stageRules(read, root);
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
  {cwd: root, encoding: 'utf8', timeout: 20000, maxBuffer: 16 << 20}).split('\0').filter(Boolean);
const shipped = selectFiles([...new Set(files)], rules).files.filter(file => /\.(?:m?js|html)$/i.test(file));
const owner = 'js/jobs4/transport/route_sheet.js', source = read(owner);
const gate = (file, text = read(file), configured = rules) =>
  checkContent(file, releaseText(file, text).check, configured, text).errors;

// Execute the original whole-family callback and ledger, rather than a copied
// acceptance policy. All sources, release checks and providers below are real.
const target = read('tests/pages/rgclean3c_slice.test.mjs'), ast = parse(target);
const census = ast.body.map(node => node.expression).filter(node =>
  node?.type === 'CallExpression' && node.callee.name === 'test'
  && node.arguments[0]?.value?.startsWith('RGCLEAN3c whole shipped family'));
assert.equal(census.length, 1, 'exactly one whole-family oracle');
const dispatch = ast.body.find(node => node.type === 'VariableDeclaration'
  && node.declarations[0]?.id.name === 'DISPATCH_ERRORS');
assert.ok(dispatch, 'retain the original dispatch evidence');
const callback = census[0].arguments[1];
const scope = Function('assert', 'sorted', 'owner', 'source', 'configuredRules', 'errorsFor',
  'shipped', 'read', 'checkContent', 'releaseText',
  target.slice(dispatch.start, census[0].start)
  + '\nreturn {dispatch: DISPATCH_ERRORS, residual: assertResidual, census: '
  + target.slice(callback.start, callback.end) + '};')(
  assert, rows => rows.slice().sort(), owner, source, rules,
  (text, configured) => gate(owner, text, configured), shipped, read, checkContent, releaseText);

function changedGate(file, text) {
  const paths = new Set(shipped);
  const configured = {...rules, sourceModules: createSourceModules({
    list: () => paths,
    read: path => paths.has(path) ? path === file ? text : read(path) : null,
  })};
  return {errors: gate(file, text, configured), configured};
}

test('CIFIX111 real whole-shipped RGCLEAN3c census accepts the already merged repairs', () => {
  scope.census();
  scope.residual([]);
  assert.equal(scope.dispatch.length, 37, 'historical ledger remains intact');
});

test('CIFIX111 real checker and census reject each restored post-office glyph pass', () => {
  const file = 'js/lm/buudien.js', original = read(file);
  assert.deepEqual(gate(file), []);
  const replacements = [
    ['drawUiText(g, glyph, 2, 4)', 'g.fillText(ch, 2, 4)'],
    ['drawUiText(g, glyph, 0, 2)', 'g.fillText(ch, 0, 2)'],
  ];
  for (const edits of [[replacements[0]], [replacements[1]], replacements]) {
    let text = original;
    for (const [from, to] of edits) {
      assert.equal(text.split(from).length, 2, 'restore exactly one authored pass');
      text = text.replace(from, to);
    }
    const {errors, configured} = changedGate(file, text);
    assert.equal(errors.length, edits.length);
    for (const error of errors) assert.match(error, /source-context: Unresolved binding ch$/);
    const context = classifySourceText({path: file, source: text,
      publicPlaces: configured.publicPlaces, modules: configured.sourceModules});
    assert.deepEqual(context.signs.filter(sign => sign.unknown)
      .map(sign => text.slice(sign.start, sign.end)), Array(edits.length).fill('ch'));
    assert.throws(() => scope.residual(errors), {code: 'ERR_ASSERTION'});
  }
});

test('CIFIX111 census rejects unreviewed metadata copy in a source absent from its dispatch ledger', () => {
  const file = 'js/lm/thcsnq.js', original = read(file);
  assert.ok(scope.dispatch.every(row => !row.startsWith(file + ':')));
  assert.deepEqual(gate(file), []);
  const labels = contentTable(JSON.parse(read('content/lm/thcsnq_signs.json')), 'content/lm/thcsnq_signs.json');
  const fullName = uiPlain(contentText(labels, 'full'));
  // RGCLEAN2bFU registered the exact iconic name as a public place. Exercise
  // new copy outside that authority, rather than requiring its approved name
  // to fail the current checker.
  const unreviewedName = fullName + ' (CIFIX111)';
  const fields = [];
  walk(parse(original), node => {
    if (node.type === 'Property' && node.key.name === 'signText') fields.push(node.value);
  });
  assert.equal(fields.length, 1, 'restore the actual metadata expression');
  const field = fields[0];
  const text = original.slice(0, field.start) + JSON.stringify(unreviewedName) + original.slice(field.end);
  const {errors} = changedGate(file, text);
  assert.equal(errors.length, 1);
  assert.ok(errors[0].startsWith(file + ':'));
  assert.ok(errors[0].includes("'" + unreviewedName + "'"));
  assert.throws(() => scope.residual(errors), {code: 'ERR_ASSERTION'});
});
