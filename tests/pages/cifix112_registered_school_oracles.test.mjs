await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {spawnSync} = await import('node:child_process');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');
const {checkContent, releaseText} = await import('../../tools/build_pages.mjs');
const {stageRules} = await import('./rgclean3_shared.mjs');
const {contentTable, contentText, uiPlain} = await import('../../js/shared/ui_text.js');

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const file = 'js/lm/thcsnq.js', source = read(file), rules = stageRules(read, root);
const labels = contentTable(JSON.parse(read('content/lm/thcsnq_signs.json')), 'content/lm/thcsnq_signs.json');
const fullName = uiPlain(contentText(labels, 'full'));
const errors = text => checkContent(file, releaseText(file, text).check, rules, text).errors;

// Replay the real test callbacks. The release checker and bounded child remain
// real; corrupt only their results to prove the original refusal controls hold.
function callback(path, accepts) {
  const text = read(path), matches = [];
  walk(parse(text), node => {
    if (node.type === 'CallExpression' && node.callee.name === 'test' && accepts(node.arguments[0])) {
      matches.push(text.slice(node.arguments[1].start, node.arguments[1].end));
    }
  });
  assert.equal(matches.length, 1, path);
  return matches[0];
}
const schoolCallback = callback('tests/pages/cifix102_school_metadata.test.mjs',
  name => name.value?.startsWith('CIFIX102 release gate'));
const schoolGuard = Function('assert', 'walk', 'parse', 'source', 'fullName', 'errors', 'file',
  'return (' + schoolCallback + ')();');
const replaySchool = (check = errors) => schoolGuard(assert, walk, parse, source, fullName, check, file);

test('CIFIX112 school oracle accepts the registered name and exercises the real unregistered-name refusal', () => {
  const checked = [];
  replaySchool(text => { checked.push(text); return errors(text); });
  assert.ok(checked.some(text => text.includes(JSON.stringify(fullName)) && errors(text).length === 0),
    'the exact public-school registration is exercised');
  assert.ok(checked.some(text => errors(text).some(error => error.startsWith(file + ': 1 '))),
    'an unregistered raw metadata name still reaches the real release guard');
  walk(parse(source), node => {
    if (node.type === 'Literal') assert.notEqual(node.value, fullName, 'production metadata keeps the registered content source');
  });
});

test('CIFIX112 school oracle still rejects a permissive checker and malformed findings', () => {
  for (const check of [() => [], () => ['js/other.js: 1 unregistered name'], () => ['wrong finding', 'extra finding']]) {
    assert.throws(() => replaySchool(check), {code: 'ERR_ASSERTION'});
  }
});

const target = 'tests/pages/rgclean3dfu_oracles.test.mjs';
const memoryCallback = callback('tests/pages/cifix104_rgclean3dfu_memory.test.mjs', name =>
  name.type === 'TemplateLiteral' && name.quasis[0].value.cooked.startsWith('CIFIX104 all RGCLEAN3dFU'));
const memoryGuard = Function('assert', 'spawnSync', 'process', 'root', 'target', 'preload',
  'return (' + memoryCallback + ')();');

for (const preload of [false, true]) {
  test(`CIFIX112 memory oracle runs every current control within 256 MiB and rejects corrupt summaries (${preload ? 'preload' : 'plain'})`, () => {
    let healthy;
    const replay = spawn => memoryGuard(assert, spawn, process, root, target, preload);
    replay((command, args, options) => {
      assert.equal(command, process.execPath);
      assert.ok(args.includes('--max-old-space-size=256'));
      assert.equal(args.at(-1), target);
      assert.equal(args.includes('--import'), preload);
      assert.equal(options.timeout, 120000);
      assert.equal(options.maxBuffer, 2 * 1024 * 1024);
      assert.equal(options.env.NODE_TEST_CONTEXT, undefined);
      healthy = spawnSync(command, args, options);
      return healthy;
    });
    const changed = (key, value) => ({...healthy, stdout: healthy.stdout.replace(new RegExp('^# ' + key + ' \\d+$', 'm'), '# ' + key + ' ' + value)});
    for (const result of [
      {...healthy, error: new Error('child failed')}, {...healthy, status: 1},
      changed('tests', 5), changed('tests', 7), changed('pass', 5),
      changed('fail', 1), changed('cancelled', 1), changed('skipped', 1),
      {...healthy, stdout: healthy.stdout.replace(/^# tests \d+\n/m, '')},
    ]) {
      assert.throws(() => replay(() => result), {code: 'ERR_ASSERTION'});
    }
  });
}
