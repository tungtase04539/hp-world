await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {runGuard, paths, reviewed, live, pins} = await import('./fixtures/doson_m1c/boot_guard.mjs');

test('CIFIX80 the boot guard accepts the real reviewed fixture', () => {
  runGuard();
});

test('CIFIX80 reviewed boot guard rejects changed snapshot bytes, missing pins and historical pins for either file', () => {
  const historical = JSON.parse(readFileSync(new URL('./fixtures/doson_m1c/boot_hashes.json', import.meta.url), 'utf8'));
  for (const file of paths) {
    const rejectsPin = error => error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual' &&
      error.message.includes(file + ': reviewed boot pin');
    const changed = Buffer.concat([reviewed[file], Buffer.from('\n// CIFIX80 unexpected reviewed byte\n')]);
    assert.throws(() => runGuard({reviewed: {[file]: changed}}), rejectsPin, file + ': changed snapshot bytes');
    const missing = {...pins}; delete missing[file];
    assert.throws(() => runGuard({pins: missing}), rejectsPin, file + ': missing pin');
    assert.throws(() => runGuard({pins: {...pins, [file]: '0'.repeat(64)}}), rejectsPin, file + ': corrupt pin');
    assert.throws(() => runGuard({pins: {...pins, [file]: historical[file]}}), rejectsPin, file + ': historical pin');
  }
  runGuard();
});

test('CIFIX80 reviewed hashes still reject static and dynamic Do Son world edges', () => {
  for (const module of ['doson.js', 'doson_loader.js']) {
    for (const edge of [`import './${module}';`, `void import('./${module}');`]) {
      const world = Buffer.concat([live['js/world.js'], Buffer.from('\n' + edge + '\n')]);
      assert.throws(() => runGuard({live: {'js/world.js': world}}),
        error => error.code === 'ERR_ASSERTION' && error.operator === 'doesNotMatch' &&
          error.message.includes('must not admit a Do Son runtime or loader edge'), edge);
    }
  }
  runGuard();
});
