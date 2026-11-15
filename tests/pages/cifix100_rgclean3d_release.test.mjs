await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {execFileSync} = await import('node:child_process');
const {compileRules, selectFiles, parseSignBaseline, checkContent, releaseText, checkRefs} = await import('../../tools/build_pages.mjs');
const {createSourceModules, publicPlacesFromSources} = await import('../../tools/source_text_context.mjs');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {default: signs} = await import('../../content/lm/thcsnq_signs.json', {with: {type: 'json'}});

const root = new URL('../../', import.meta.url), owner = 'js/lm/thcsnq.js';
const read = file => fs.readFileSync(new URL(file, root), 'utf8');
const source = read(owner);
const rules = compileRules(JSON.parse(read('tools/pages_manifest.json')));
rules.signBaseline = parseSignBaseline(JSON.parse(read('tools/pages_sign_baseline.json')));
rules.publicPlaces = publicPlacesFromSources({
  landmarkSigns: read('tools/pano_loop/sign_generic.mjs'),
  landmarks: read('js/landmarks.js'),
  soIndex: read('content/v2/so_index.json'),
});
const tracked = execFileSync('git', ['ls-files'], {cwd: root, encoding: 'utf8', timeout: 20000, maxBuffer: 8 << 20}).trim().split('\n');
const selected = new Set(selectFiles(tracked, rules).files);
const shipped = new Set([...selected].filter(file => /\.(?:m?js|html)$/.test(file)));
function configured(input = source) {
  return {...rules, sourceModules: createSourceModules({
    list: () => shipped,
    read: file => shipped.has(file) ? file === owner ? input : read(file) : null,
  })};
}
const errors = (input = source) => checkContent(owner, releaseText(owner, input).check, configured(input), input).errors;

test('CIFIX100 shipped school metadata adds no diagnostic to the RGCLEAN3d release census', () => {
  assert.ok(shipped.has(owner));
  assert.deepEqual(errors(), []);
});

test('CIFIX100 serializable school title still matches the actual painted public name', async () => {
  const {schoolSnapshot, assertSigns} = await import('../../tools/qa/thcsnq2.mjs');
  const snapshot = await schoolSnapshot();
  assertSigns(snapshot);
  assert.equal(snapshot.info.signText, signs.full);
  assert.equal(JSON.parse(JSON.stringify(snapshot.info)).signText, signs.full);
  assert.ok(snapshot.canvases.some(canvas => canvas.operations.some(op => op.op === 'fillText' && op.args[0] === snapshot.info.signText)));
});

test('CIFIX100 school metadata imports resolve within the unchanged release manifest', () => {
  const entry = 'cifix100-entry.html';
  const files = new Map([[entry, '<script type="module" src="./' + owner + '"></script>'], [owner, releaseText(owner, source).out]]);
  assert.deepEqual(checkRefs(files, new Set([...selected, entry])).missing, []);
});

test('CIFIX100 the unchanged release checker rejects restoring the raw metadata title', () => {
  const values = [];
  walk(parse(source), node => {
    if (node.type === 'Property' && !node.computed && node.key.name === 'signText') values.push(node.value);
  });
  assert.equal(values.length, 1, 'restore the one production metadata field');
  const value = values[0];
  const raw = source.slice(0, value.start) + JSON.stringify(signs.full) + source.slice(value.end);
  const findings = errors(raw);
  assert.equal(findings.length, 1);
  assert.ok(findings[0].startsWith(owner + ':'));
  assert.ok(findings[0].includes(signs.full));
});
