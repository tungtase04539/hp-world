await import('../net/register.mjs');

const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {spawnSync} = await import('node:child_process');
const {fileURLToPath} = await import('node:url');

const root = fileURLToPath(new URL('../../', import.meta.url));
const worldURL = new URL('../../js/world.js', import.meta.url).href;
const cases = [
  ['tests/schools/sc07_integration.test.mjs', 8, 'SC07 flag-off source identity and zero new text or brand findings'],
  ['tests/schools/sc07r_legacy.test.mjs', 13, 'SC07R filters lightboxes by world centre and keeps text scans empty'],
];

// Override only the tests' source read. Execute the original test files and all
// their behavioural assertions; never edit the live world or its runtime load.
function run(file, mutation = null) {
  const pre = mutation === null ? [] : ['--import', 'data:text/javascript,' + encodeURIComponent(`
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import {syncBuiltinESMExports} from 'node:module';
    const original = fs.readFileSync;
    fs.readFileSync = function(file, ...options) {
      const source = original.call(this, file, ...options);
      if (!(file instanceof URL) || file.href !== ${JSON.stringify(worldURL)}) return source;
      if (${JSON.stringify(mutation)} === 'independent') {
        return source + '\\nconst cifix81IndependentWorldFixture = 1;\\n';
      }
      if (${JSON.stringify(mutation)} === 'unmarked') {
        return source + '\\nfunction cifix81UnmarkedSchoolFixture() { initSchools({}); }\\n';
      }
      let index = 0, changed = 0;
      const result = source.replace(/^[ \\t]*\\/\\/ SCHOOLS2011:begin (?:flag|claim|init|legacy)\\n[\\s\\S]*?^[ \\t]*\\/\\/ SCHOOLS2011:end\\n/gm, block => {
        if (index++ !== ${JSON.stringify(mutation)}) return block;
        changed++;
        return block.replace(/(^[ \\t]*\\/\\/ SCHOOLS2011:end\\n)/m, '// CIFIX81 unexpected school source edit\\n$1');
      });
      assert.equal(changed, 1, 'mutated exactly one school block');
      return result;
    };
    syncBuiltinESMExports();
  `)];
  const env = {...process.env};
  delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, [...pre, '--test', '--test-concurrency=1', '--test-reporter=tap', file],
    {cwd: root, env, encoding: 'utf8', timeout: 30000, maxBuffer: 4 * 1024 * 1024});
  assert.ifError(result.error);
  assert.equal(result.signal, null, file + ' exited normally');
  return {...result, output: result.stdout + result.stderr};
}

for (const [file, count, identityTest] of cases) {
  test('CIFIX81 current world passes the complete ' + file, () => {
    const result = run(file);
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, new RegExp('^# pass ' + count + '$', 'm'));
    assert.match(result.output, /^# fail 0$/m);
    assert.match(result.output, /^# skipped 0$/m);
  });

  test('CIFIX81 independent world changes preserve ' + file, () => {
    const result = run(file, 'independent');
    assert.equal(result.status, 0, result.output);
    assert.match(result.output, new RegExp('^# pass ' + count + '$', 'm'));
    assert.match(result.output, /^# fail 0$/m);
  });

  test('CIFIX81 unmarked school hooks are rejected by ' + file, () => {
    const result = run(file, 'unmarked');
    assert.equal(result.status, 1, result.output);
    assert.ok(result.output.includes('not ok ' + count + ' - ' + identityTest), result.output);
    assert.match(result.output, /^# fail 1$/m);
    assert.match(result.output, new RegExp('^# pass ' + (count - 1) + '$', 'm'));
    assert.match(result.output, /code: 'ERR_ASSERTION'/);
    assert.match(result.output, /^# skipped 0$/m);
  });

  test('CIFIX81 every school block remains byte-pinned in ' + file, () => {
    for (let block = 0; block < 5; block++) {
      const result = run(file, block);
      assert.equal(result.status, 1, 'block ' + block + ': ' + result.output);
      assert.ok(result.output.includes('not ok ' + count + ' - ' + identityTest), result.output);
      assert.match(result.output, /^# fail 1$/m);
      assert.match(result.output, new RegExp('^# pass ' + (count - 1) + '$', 'm'));
      assert.match(result.output, /code: 'ERR_ASSERTION'/);
      assert.match(result.output, /^# skipped 0$/m);
    }
  });
}
