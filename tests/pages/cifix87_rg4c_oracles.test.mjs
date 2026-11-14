await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const {fileURLToPath} = await import('node:url');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {classifySourceText} = await import('../../tools/source_text_context.mjs');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const p = 'js/act3d/textures.js';
const source = fs.readFileSync(path.join(ROOT, p), 'utf8');
const target = fs.readFileSync(new URL('./txp2b_rewrites.test.mjs', import.meta.url), 'utf8');
const rules = compileRules(JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/pages_manifest.json'), 'utf8')));
const ast = parse(target), callbacks = [];
walk(ast, node => {
  if (node.type !== 'CallExpression' || node.callee.name !== 'test') return;
  const name = node.arguments[0]?.value ?? node.arguments[0]?.left?.value;
  if (name === 'TXP2bFU textures census has zero source-context errors' || name === 'TXP2b release text: ') {
    callbacks.push(node.arguments[1]);
  }
});
assert.equal(callbacks.length, 2, 'exercise both existing texture assertions');
// Load the old exception too when running this regression against the pinned base.
const helper = ast.body.filter(node => node.type === 'FunctionDeclaration' && node.id.name === 'withoutRg4cErrors')
  .map(node => target.slice(node.start, node.end)).join('\n');
const oracles = callbacks.map(node => Function('assert', 'snapshot', 'fs', 'path', 'p', 'checkContent',
  'releaseText', 'parse', 'walk', helper + '\nreturn (' + target.slice(node.start, node.end) + ')();'));

function errorsFor(text) {
  const context = classifySourceText({path: p, source: text});
  const census = [...context.errors, ...context.signs.filter(sign => sign.unknown)]
    .map(finding => `${p}:${finding.line}:${finding.column}: source-context: ${finding.reason}`);
  const release = checkContent(p, releaseText(p, text).check, rules, text).errors;
  assert.deepEqual(release, census, 'both real classifier paths must see the same findings');
  return census;
}

function replay(oracle, text, errors) {
  const fixtureFs = {readFileSync(file, encoding) {
    assert.equal(file, path.join(ROOT, p));
    assert.equal(encoding, 'utf8');
    return text;
  }};
  return oracle(assert, () => ({repo: ROOT, plan: {errors, rules}}), fixtureFs, path, p,
    checkContent, releaseText, parse, walk);
}

const oldSinks = [
  ['slip fill', 'drawUiText(ctx, t, 0, 0, Infinity)', 'ctx.fillText(word, 0, 0)'],
  ['word forwarder', 'drawEffectWord(t,style,scale)', 'drawEffectWord(word,style,scale)'],
  ['banner fill', 'drawUiText(ctx, t, 0, 0, W-70*scale)', 'ctx.fillText(word,0,0,W-70*scale)'],
];
function replaceOnce(text, before, after) {
  assert.equal(text.split(before).length, 2, 'restore exactly one historical RG4c site');
  return text.replace(before, after);
}
// Restore the complete pre-RG4c signatures and flow, so word remains a bound
// parameter and the forwarder still leads to the real raw canvas sink.
let legacy = source;
for (const [before, after] of [
  ['export function drawEffectWord(t, style, scale = 1)', 'export function drawEffectWord(word, style, scale = 1)'],
  ['ctx.measureText(uiPlain(t))', 'ctx.measureText(word)'],
  ['export function wordTexture(t,style,tier)', 'export function wordTexture(word,style,tier)'],
  ["'word:'+uiPlain(t)", "'word:'+word"],
  ...oldSinks.map(([, before, after]) => [before, after]),
]) legacy = replaceOnce(legacy, before, after);

function assertRefused(text, count) {
  const errors = errorsFor(text);
  assert.equal(errors.length, count);
  for (const error of errors) assert.match(error, /source-context: Unresolved binding word$/);
  for (const oracle of oracles) {
    assert.throws(() => replay(oracle, text, errors), {code: 'ERR_ASSERTION'},
      'RG4c completed: neither texture assertion may defer the old raw word sinks');
  }
}

test('CIFIX87 both texture assertions accept the completed RG4c UiText flow', () => {
  const errors = errorsFor(source);
  assert.deepEqual(errors, []);
  for (const oracle of oracles) replay(oracle, source, errors);
});

for (const [name, omitted, count] of [
  ['slip fill', [1, 2], 1],
  ['slip fill and word forwarder', [2], 2],
  ['banner fill', [0, 1], 1],
]) test('CIFIX87 both texture assertions reject the historical ' + name, () => {
  let changed = legacy;
  for (const index of omitted) changed = replaceOnce(changed, oldSinks[index][2], 'void 0');
  assertRefused(changed, count);
});

test('CIFIX87 both texture assertions reject all three old sinks after relocation', () => {
  assertRefused(legacy, 3);
  assertRefused('\n\n' + legacy.split('\n').map(line => '   ' + line).join('\n'), 3);
});
