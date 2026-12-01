await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, selectFiles, parseSignBaseline, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {createSourceModules, publicPlacesFromSources} = await import('../../tools/source_text_context.mjs');

const root = new URL('../../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const target = fs.readFileSync(new URL('./rgclean3g_slice.test.mjs', import.meta.url), 'utf8');
const names = new Set(['baselineErrors', 'sorted', 'exactMultiset', 'DISPATCH_ERRORS', 'assertDispatchDelta']);
const definitions = parse(target).body.filter(node =>
  node.type === 'FunctionDeclaration' && names.has(node.id.name)
  || node.type === 'VariableDeclaration' && node.declarations.some(declaration => names.has(declaration.id.name)));
assert.equal(definitions.length, names.size, 'exercise the existing oracle and its unchanged dispatch fixture');
const {assertDispatchDelta, DISPATCH_ERRORS, baselineErrors} = Function('assert',
  definitions.map(node => target.slice(node.start, node.end)).join('\n')
  + '\nreturn {assertDispatchDelta, DISPATCH_ERRORS, baselineErrors};')(assert);

const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces = publicPlacesFromSources({
  landmarkSigns: read('tools/pano_loop/sign_generic.mjs'),
  landmarks: read('js/landmarks.js'),
  soIndex: read('content/v2/so_index.json'),
});
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'],
  {cwd: root, encoding: 'utf8', timeout: 20000, maxBuffer: 8 * 1024 * 1024}).trim().split('\n');
const paths = selectFiles([...new Set(files)], rules).files.filter(file => /\.(?:m?js|html)$/.test(file));
function configured(override = {}) {
  return {...rules, sourceModules: createSourceModules({
    list: () => paths,
    read: file => Object.hasOwn(override, file) ? override[file] : read(file),
  })};
}
function errorsFor(file, source = read(file), context = currentRules) {
  return checkContent(file, releaseText(file, source).check, context, source).errors;
}
const currentRules = configured();
const owners = [...new Set([...DISPATCH_ERRORS.map(error => error.split(':')[0]), 'js/world_labels.js', 'js/lm/kit.js'])];
const actual = owners.flatMap(file => errorsFor(file));
const file = 'js/lm/general_compound.js';
const withoutOwned = DISPATCH_ERRORS.filter(error => !baselineErrors.includes(error) && !error.startsWith('js/facade_atlas.js:'));

test('CIFIX99 current-tree diagnostics pass the existing RGCLEAN3g oracle', t => {
  assert.deepEqual(actual, [], 'all reviewed siblings and facade occurrences are now clear');
  assert.equal(actual.filter(error => error.startsWith(file + ':')).length, 0);
  assert.equal(actual.filter(error => error === 'js/facade_atlas.js:1207:26: source-context: Unresolved member t').length, 0);
  assertDispatchDelta(actual);
  t.diagnostic(JSON.stringify({dispatch: DISPATCH_ERRORS.length, current: actual.length}));
});

test('CIFIX99 each completed sibling migration can clear its dispatch rows', () => {
  const siblings = ['js/jobs4/transport/route_sheet.js', 'js/life2.js', 'js/lm/buudien.js', 'js/lm/bvviettiep.js', 'js/lm/rap78.js'];
  for (const sibling of siblings) {
    assert.deepEqual(errorsFor(sibling), [], sibling + ' is clear under the real release checker');
    const remaining = withoutOwned.filter(error => !error.startsWith(sibling + ':'));
    assert.ok(remaining.length < withoutOwned.length, sibling + ' had dispatch findings');
    assertDispatchDelta(remaining);
  }
  assertDispatchDelta(withoutOwned.filter(error => !siblings.some(sibling => error.startsWith(sibling + ':'))));
});

test('CIFIX99 oracle rejects new, changed, relocated and excess duplicate diagnostics', () => {
  const fixture = withoutOwned;
  assert.ok(fixture.length > 0, 'retain nonempty frozen controls after the real census clears');
  assertDispatchDelta(fixture);
  for (let index = 0; index < fixture.length; index++) {
    for (const replacement of [fixture[index] + ' changed reason', fixture[index].replace(/:(\d+):/, (_, line) => ':' + (Number(line) + 1) + ':')]) {
      const changed = fixture.slice();
      changed[index] = replacement;
      assert.throws(() => assertDispatchDelta(changed), {code: 'ERR_ASSERTION'});
    }
    const allowed = withoutOwned.filter(error => error === fixture[index]).length;
    assert.throws(() => assertDispatchDelta([...fixture, ...Array(allowed + 1).fill(fixture[index])]), {code: 'ERR_ASSERTION'});
  }
  const restoredFacade = DISPATCH_ERRORS.filter(error => error.startsWith('js/facade_atlas.js:'));
  for (const extra of [...baselineErrors, ...restoredFacade, 'js/new.js:1:1: source-context: New row']) {
    assert.throws(() => assertDispatchDelta([...fixture, extra]), {code: 'ERR_ASSERTION'});
  }
});

test('CIFIX99 real release checking and the oracle reject restored raw compound lettering', () => {
  const source = read(file);
  const sink = "drawUiText(g, contentText(GENERAL_LABELS, [titleIds.get(p.text), 'title'], 'vi'),";
  assert.equal(source.split(sink).length, 2, 'restore exactly the owned compound expression');
  for (const replacement of ['g.fillText(p.text,', 'g.strokeText(p.text,']) {
    const changed = source.replace(sink, replacement);
    const errors = errorsFor(file, changed, configured({[file]: changed}));
    assert.ok(errors.some(error => error.endsWith('source-context: Unresolved member text')));
    assert.throws(() => assertDispatchDelta([...actual, ...errors]), {code: 'ERR_ASSERTION'});
  }
});
