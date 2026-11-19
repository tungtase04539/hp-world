await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {stageRules} = await import('./rgclean3_shared.mjs');
const {contentTable, contentText, uiPlain} = await import('../../js/shared/ui_text.js');

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const file = 'js/lm/thcsnq.js', source = read(file), rules = stageRules(read, root);
const labels = contentTable(JSON.parse(read('content/lm/thcsnq_signs.json')), 'content/lm/thcsnq_signs.json');
const fullName = uiPlain(contentText(labels, 'full'));
const errors = text => checkContent(file, releaseText(file, text).check, rules, text).errors;

test('CIFIX102 school metadata passes the real shipped release text gate', () => {
  assert.deepEqual(errors(source), []);
});

test('CIFIX102 release gate accepts the registered name and rejects an unregistered metadata label', () => {
  const properties = [];
  walk(parse(source), node => {
    if (node.type === 'Property' && node.key.name === 'signText') properties.push(node.value);
  });
  assert.equal(properties.length, 1, 'mutate the actual returned metadata field');
  const value = properties[0];
  const raw = name => source.slice(0, value.start) + JSON.stringify(name) + source.slice(value.end);
  // RGFIXTHCS registers this exact public-school name through LANDMARK_SIGNS.
  assert.deepEqual(errors(raw(fullName)), []);
  const unregisteredName = fullName + ' CHƯA ĐĂNG KÝ';
  const findings = errors(raw(unregisteredName));
  assert.equal(findings.length, 1);
  assert.ok(findings[0].startsWith(file + ': 1 '));
  assert.ok(findings[0].includes("'" + unregisteredName + "'"));
});

test('CIFIX102 real school build keeps serializable metadata equal to its painted gate label', async () => {
  const {schoolSnapshot} = await import('../../tools/qa/thcsnq2.mjs');
  const snapshot = await schoolSnapshot();
  assert.equal(snapshot.info.signText, fullName);
  assert.equal(typeof snapshot.info.signText, 'string');
  assert.deepEqual(snapshot.info, JSON.parse(JSON.stringify(snapshot.info)));
  const painted = snapshot.canvases.flatMap(canvas => canvas.operations)
    .filter(operation => operation.op === 'fillText').map(operation => operation.args[0]);
  assert.ok(painted.includes(fullName), 'metadata names the full label actually painted by the school atlas');
  // NQTRIBUTE1: tribute_* rows belong to the separate event atlas, not the permanent signs.
  assert.deepEqual([...new Set(painted)].sort(), ['upper','name','full'].map(key => uiPlain(contentText(labels, key))).sort());
});
