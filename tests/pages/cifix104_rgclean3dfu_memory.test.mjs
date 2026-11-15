await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {spawnSync} = await import('node:child_process');

const root = new URL('../../', import.meta.url);
const target = 'tests/pages/rgclean3dfu_oracles.test.mjs';

// Oracle mutation controls should replay diagnostic inputs, without retaining
// another whole shipped-module graph. Keep the budget in the child so a
// regression cannot consume the shared host's available memory.
for (const preload of [false, true]) {
  test(`CIFIX104 all RGCLEAN3dFU oracle controls fit a 256 MiB heap (${preload ? 'preload' : 'plain'})`, () => {
    const env = {...process.env};
    delete env.NODE_TEST_CONTEXT;
    const result = spawnSync(process.execPath, [
      '--max-old-space-size=256',
      ...(preload ? ['--import', './tests/net/register.mjs'] : []),
      '--test', '--test-concurrency=1', '--test-reporter=tap', target,
    ], {cwd: root, env, encoding: 'utf8', timeout: 120000, maxBuffer: 2 * 1024 * 1024});
    assert.equal(result.error, undefined, result.error?.message);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    // RGCLEAN2bFU adds the sixth control for the reviewed school manifest include.
    for (const summary of ['tests 6', 'pass 6', 'fail 0', 'cancelled 0', 'skipped 0']) {
      assert.match(result.stdout, new RegExp('^# ' + summary + '$', 'm'));
    }
  });
}
