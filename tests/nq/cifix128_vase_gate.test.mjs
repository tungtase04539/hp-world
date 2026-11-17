await import('../net/register.mjs');
const {test} = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const {readFileSync} = await import('node:fs');
const {compileRules, checkContent, releaseText} = await import('../../tools/build_pages.mjs');

const root = new URL('../../', import.meta.url);
const file = 'js/nq/vase/overlay.js';
const source = readFileSync(new URL(file, root), 'utf8');
const rules = compileRules(JSON.parse(readFileSync(new URL('tools/pages_manifest.json', root), 'utf8')));
const errors = text => checkContent(file, releaseText(file, text).check, rules, text).errors;

test('CIFIX128 NQTT2F chips pass the unchanged CI release text gate', () => {
  assert.deepEqual(errors(source), []);
});

test('CIFIX128 restoring the NQTT2F raw-string branch reproduces all three CI witnesses', () => {
  // Restore only the historical sink in memory; never overwrite the passing module.
  const sink = /setUiText\(chip,[^;\r\n]*\);/g;
  assert.equal([...source.matchAll(sink)].length, 1);
  const historical = source.replace(sink, () =>
    "setUiText(chip,typeof text==='string'?text.replace(/(\\d) (bông)/g,'$1\u00a0$2'):text);");
  assert.deepEqual(errors(historical), [
    file + ':52:20: source-context: UI text sink: source text',
    file + ':54:41: source-context: UI text sink: source text',
    file + ':55:41: source-context: UI text sink: source text',
  ]);
});
