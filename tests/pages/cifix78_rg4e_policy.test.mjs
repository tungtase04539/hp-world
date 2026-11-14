await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {parse} = await import('../../tools/gfx/patch_audit.mjs');
const {compileRules, checkContent, releaseText, signFindings} = await import('../../tools/build_pages.mjs');
const {gate, read, owned} = await import('./fixtures/rg4e/gate.mjs');

const {stageExpected,stageErrors}=await import('./rgclean3_shared.mjs');
const results = gate();
const before = JSON.parse(read('tests/pages/fixtures/rg4e/findings_base.json'));
const manifest = JSON.parse(read('tools/pages_manifest.json'));
const world = 'js/v2/world_meshes.js';
const source = read(world);

// Exercise the original assertion verbatim, including its complete multiset and
// per-file checks. Mutations below affect only isolated inputs in memory.
const oracleSource = read('tests/pages/rg4e_ui_text.test.mjs');
const calls = parse(oracleSource).body.map(node => node.expression).filter(node =>
  node?.type === 'CallExpression' && node.callee.name === 'test' &&
  node.arguments[0]?.value?.startsWith('RG4e residuals are exactly '));
assert.equal(calls.length, 1, 'Find exactly one RG4e residual oracle');
const callback = calls[0].arguments[1];
const oracle = Function('assert', 'before', 'results', 'stageExpected', 'stageErrors', 'read', 'owned',
  '"use strict"; return (' + oracleSource.slice(callback.start, callback.end) + ')();');
const replay = input => oracle(assert, before, input, stageExpected, stageErrors, read, owned);
const worldErrors = (text, rules = compileRules(manifest)) =>
  checkContent(world, releaseText(world, text).check, rules, text).errors;

test('CIFIX78 RG4e accepts the reviewed RG2 policy with the deferred diagnostics intact', () => {
  replay(results);
});

test('CIFIX78 RG4e rejects missing, duplicate, changed and additional residuals', () => {
  for (const [file, errors] of Object.entries(results)) {
    const missingFile=structuredClone(results);delete missingFile[file];
    assert.throws(()=>replay(missingFile),{code:'ERR_ASSERTION'},'Missing file '+file);
    for (let index = 0; index < errors.length; index++) {
      for (const mutate of [
        list => list.splice(index, 1),
        list => list.push(list[index]),
        list => { list[index] += ' changed reason'; },
      ]) {
        const input = structuredClone(results);
        mutate(input[file]);
        assert.throws(() => replay(input), {code: 'ERR_ASSERTION'}, file + ':' + index);
      }
    }
    if (!errors.length) {
      const input = structuredClone(results);
      input[file].push(file + ':1:1: source-context: Unresolved binding externalText');
      assert.throws(() => replay(input), {code: 'ERR_ASSERTION'}, file);
    }
  }
  assert.throws(()=>replay({...results,'js/unlisted.js':[]}),{code:'ERR_ASSERTION'},'Additional file');
});

test('CIFIX78 withdrawing either or both RG2 approvals is refused by the gate and RG4e oracle', () => {
  assert.deepEqual(worldErrors(source), []);
  for (const omitted of [['NƯỚC MÁT'], ['VÉ ĐÒ'], ['NƯỚC MÁT', 'VÉ ĐÒ']]) {
    const rules = compileRules({...manifest,
      signTextAllowed: manifest.signTextAllowed.filter(text => !omitted.includes(text)),
    });
    const findings = signFindings(world, source, rules, releaseText(world, source).check);
    assert.deepEqual(findings, {known: [], fresh: omitted});
    const errors = worldErrors(source, rules);
    assert.equal(errors.length, 1);
    for (const text of omitted) assert.ok(errors[0].includes("'" + text + "'"));
    assert.throws(() => replay({...results, [world]: errors}), {code: 'ERR_ASSERTION'}, omitted.join(', '));
  }
});

test('CIFIX78 RG2 approvals still reject an unreviewed word and an unproven canvas source', () => {
  for (const [from, to, diagnostic] of [
    ["'NƯỚC MÁT'", "'QUẦY CHƯA DUYỆT'", 'QUẦY CHƯA DUYỆT'],
    ['o.fillText(words[key],', 'o.fillText(externalText,', 'source-context:'],
  ]) {
    assert.ok(source.includes(from));
    const errors = worldErrors(source.replace(from, to));
    assert.ok(errors.some(error => error.includes(diagnostic)), errors.join('\n'));
    assert.throws(() => replay({...results, [world]: errors}), {code: 'ERR_ASSERTION'}, diagnostic);
  }
});
