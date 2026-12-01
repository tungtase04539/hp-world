await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, checkContent, releaseText} = await import('../../tools/build_pages.mjs');

const root = fileURLToPath(new URL('../../', import.meta.url));
const p = 'js/act3d/textures.js';
const source = fs.readFileSync(path.join(root, p), 'utf8');
const rules = compileRules(JSON.parse(fs.readFileSync(path.join(root, 'tools/pages_manifest.json'), 'utf8')));
const target = fs.readFileSync(new URL('./txp2b_rewrites.test.mjs', import.meta.url), 'utf8');
const ast = parse(target), callbacks = [];
walk(ast, node => {
  if (node.type !== 'CallExpression' || node.callee.name !== 'test') return;
  const name = node.arguments[0]?.value ?? node.arguments[0]?.left?.value;
  if (name === 'TXP2bFU textures census has zero source-context errors' || name === 'TXP2b release text: ') {
    callbacks.push(node.arguments[1]);
  }
});
assert.equal(callbacks.length, 2, 'exercise the existing census and release assertions');
// Include the current exception if present; RG4c can remove it together with its
// call sites without changing this regression's acceptance policy.
const helper = ast.body.filter(node => node.type === 'FunctionDeclaration' && node.id.name === 'withoutRg4cErrors')
  .map(node => target.slice(node.start, node.end)).join('\n');
const oracles = callbacks.map(node => Function('assert', 'snapshot', 'fs', 'path', 'p', 'checkContent',
  'releaseText', 'parse', 'walk', helper + '\nreturn (' + target.slice(node.start, node.end) + ')();'));

function errorsFor(text) {
  return checkContent(p, releaseText(p, text).check, rules, text).errors;
}
function replay(oracle, text, errors) {
  const fixtureFs = {readFileSync(file, encoding) {
    assert.equal(file, path.join(root, p));
    assert.equal(encoding, 'utf8');
    return text;
  }};
  return oracle(assert, () => ({repo: root, plan: {errors, rules}}), fixtureFs, path, p,
    checkContent, releaseText, parse, walk);
}

test('CIFIX82 current texture release and census accept the registered Han labels', () => {
  const errors = errorsFor(source);
  for (const oracle of oracles) replay(oracle, source, errors);
});

for (const [name, before, after] of [
  ['stroke', 'drawUiText(ctx, t, c, y, undefined, {stroke:true})', 'ctx.strokeText(GLYPHS[opts.piece], c, y)'],
  ['fill', 'drawUiText(ctx, t, c, y)', 'ctx.fillText(GLYPHS[opts.piece], c, y)'],
]) test('CIFIX82 both texture assertions reject the historical computed Han ' + name, () => {
  assert.equal(source.split(before).length, 2, 'mutate exactly one Han sink');
  const changed = source.replace(before, after), errors = errorsFor(changed);
  assert.ok(errors.some(error => error.includes('source-context: Computed member in text flow')),
    'the real release classifier must detect the reintroduced glyph flow');
  for (const oracle of oracles) {
    assert.throws(() => replay(oracle, changed, errors), {code: 'ERR_ASSERTION'});
  }
});
