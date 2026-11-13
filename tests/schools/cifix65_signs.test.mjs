await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFile } = await import('node:fs/promises');
const { classifySourceText } = await import('../../tools/source_text_context.mjs');
const { checkContent, compileRules, parseSignBaseline, releaseText } = await import('../../tools/build_pages.mjs');

const path = 'js/schools/signs.js';
const source = await readFile(new URL('../../js/schools/signs.js', import.meta.url), 'utf8');
const rules = compileRules(JSON.parse(await readFile(new URL('../../tools/pages_manifest.json', import.meta.url), 'utf8')));
rules.signBaseline = parseSignBaseline(JSON.parse(await readFile(new URL('../../tools/pages_sign_baseline.json', import.meta.url), 'utf8')));
const classify = text => classifySourceText({ path, source: text });
const findings = text => checkContent(path, releaseText(path, text).check, rules, text).errors;

test('CIFIX65 school atlas retains provable UiText through its local paint call', () => {
  const result = classify(source);
  assert.deepEqual(result.errors, []);
  assert.ok(result.uiText.sinks.some(sink => sink.api === 'drawUiText'));
  assert.deepEqual(result.signs.filter(sign => sign.unknown), []);
  assert.deepEqual(findings(source), []);
});

test('CIFIX65 school atlas still refuses literal and unwrapped text at the same sink', () => {
  const sink = classify(source).uiText.sinks.find(sink => sink.api === 'drawUiText');
  assert.ok(sink, 'the production atlas must have an audited UI text sink');
  for (const argument of ["'SCHOOL'", 'uiPlain(entry.text)']) {
    const mutated = source.slice(0, sink.start) + `drawUiText(ctx, ${argument}, 0, 0)` + source.slice(sink.end);
    const result = classify(mutated);
    assert.deepEqual(result.errors, []);
    assert.ok(result.signs.some(sign => sign.unknown && sign.reason === 'UI text sink: source text'), argument);
    assert.ok(findings(mutated).some(error => error.includes('UI text sink: source text')), argument);
  }
});
