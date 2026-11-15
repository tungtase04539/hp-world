await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {parse, walk} = await import('../../tools/gfx/patch_audit.mjs');

// Replay the existing memory gate, including its assertions and child options.
// The separate gate runs the real oracle process under its bounded heap.
const source = readFileSync(new URL('./cifix104_rgclean3dfu_memory.test.mjs', import.meta.url), 'utf8');
const callbacks = [];
walk(parse(source), node => {
  if (node.type === 'CallExpression' && node.callee.name === 'test') callbacks.push(node.arguments[1]);
});
assert.equal(callbacks.length, 1, 'one gate callback reused for plain and preload');
const callback = source.slice(callbacks[0].start, callbacks[0].end);
const run = Function('assert', 'spawnSync', 'process', 'root', 'target', 'preload', `return (${callback})();`);
const root = new URL('../../', import.meta.url);
const target = 'tests/pages/rgclean3dfu_oracles.test.mjs';
// RGCLEAN2bFU added the sixth, exact school-include mutation control.
const complete = 'TAP version 13\n1..6\n# tests 6\n# pass 6\n# fail 0\n# cancelled 0\n# skipped 0\n';

function replay(preload, result = {}) {
  let calls = 0;
  const child = (command, args, options) => {
    calls++;
    assert.equal(command, process.execPath);
    assert.deepEqual(args, [
      '--max-old-space-size=256',
      ...(preload ? ['--import', './tests/net/register.mjs'] : []),
      '--test', '--test-concurrency=1', '--test-reporter=tap', target,
    ]);
    assert.equal(options.cwd, root);
    assert.equal(options.timeout, 120000);
    assert.equal(options.maxBuffer, 2 * 1024 * 1024);
    assert.equal(options.encoding, 'utf8');
    assert.deepEqual(options.env, {CIFIX114_SENTINEL: 'preserved'});
    return {status: 0, stdout: complete, stderr: '', ...result};
  };
  run(assert, child, {execPath: process.execPath, env: {
    NODE_TEST_CONTEXT: 'child-v8', CIFIX114_SENTINEL: 'preserved',
  }}, root, target, preload);
  assert.equal(calls, 1, 'run the bounded child exactly once');
}

test('CIFIX114 memory gate accepts all six approved oracle controls in both modes', () => {
  for (const preload of [false, true]) replay(preload);
});

test('CIFIX114 memory gate rejects missing controls, failures, skips, cancellations and child errors', () => {
  const incomplete = complete.replaceAll('1..6', '1..5').replaceAll('tests 6', 'tests 5').replaceAll('pass 6', 'pass 5');
  const unexpected = complete.replaceAll('1..6', '1..7').replaceAll('tests 6', 'tests 7').replaceAll('pass 6', 'pass 7');
  const rejected = [
    {stdout: incomplete}, {stdout: unexpected},
    ...['pass 6', 'fail 0', 'cancelled 0', 'skipped 0'].map(summary => ({
      stdout: complete.replace(summary, summary === 'pass 6' ? 'pass 5' : summary.replace('0', '1')),
    })),
    {stdout: complete.replace('# tests 6\n', '')},
    {status: 1}, {status: null}, {error: new Error('child deadline exceeded')},
  ];
  for (const preload of [false, true]) for (const result of rejected) {
    assert.throws(() => replay(preload, result), {code: 'ERR_ASSERTION'});
  }
});
