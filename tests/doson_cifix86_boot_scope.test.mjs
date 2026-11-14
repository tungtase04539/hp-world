await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {runGuard, live} = await import('./fixtures/doson_m1c/boot_guard.mjs');

const world = live['js/world.js'].toString('utf8');
const begin = '  // ---------- ĐỒ SƠN: bãi tắm + Bến Nghiêng + biệt thự Bảo Đại ----------\n';
const end = '  // ---------- HẢI ĐĂNG HÒN DẤU ----------\n';
const rejects = (pattern, operator) => error => error.code === 'ERR_ASSERTION' &&
  (!operator || error.operator === operator) && pattern.test(error.message);

test('CIFIX86 real reviewed pins accept the current boot sources', () => {
  runGuard();
});

test('CIFIX86 independent main and plaza edits do not invalidate the Do Son byte proof', () => {
  for (const files of [['js/main.js'], ['js/world.js'], ['js/main.js', 'js/world.js']]) {
    // Add valid independent code without pinning any other feature's spelling,
    // material values or implementation in this regression.
    const changes = Object.fromEntries(files.map(file => [file,
      Buffer.concat([live[file], Buffer.from('\nexport const cifix86IndependentFeature = true;\n')]),
    ]));
    runGuard({live: changes});
  }
});

test('CIFIX86 live legacy code and outlying Do Son statements remain byte protected', () => {
  const shore = 'findShore(LM.doson[0], LM.doson[1], 700)';
  const gulls = 'gullFlock(LM.doson[0] + 180, LM.doson[1] + 60, 5);';
  assert.equal(world.split(shore).length, 2);
  assert.equal(world.split(gulls).length, 2);
  for (const changed of [world.replace(shore, shore.replace('700', '701')),
    world.replace(gulls, gulls.replace('180', '181')), world.replace(gulls, '')]) {
    assert.throws(() => runGuard({live: {'js/world.js': changed}}),
      rejects(/live Do Son legacy bytes/, 'deepStrictEqual'));
  }
  runGuard();
});

test('CIFIX86 missing, repeated and reversed legacy markers fail closed', () => {
  const reversed = world.replace(begin, '__CIFIX86_BEGIN__').replace(end, begin).replace('__CIFIX86_BEGIN__', end);
  for (const changed of [world.replace(begin, ''), world.replace(end, ''),
    world + begin, world + end, reversed]) {
    assert.throws(() => runGuard({live: {'js/world.js': changed}}), rejects(/Do Son legacy/));
  }
});

test('CIFIX86 both live boot files reject static and dynamic Do Son module edges', () => {
  for (const file of ['js/main.js', 'js/world.js']) {
    for (const module of ['doson.js', 'doson_loader.js']) {
      for (const edge of [`import './${module}';`, `void import('./${module}');`]) {
        const changed = Buffer.concat([live[file], Buffer.from('\n' + edge + '\n')]);
        assert.throws(() => runGuard({live: {[file]: changed}}), error =>
          rejects(/must not admit a Do Son runtime or loader edge/, 'doesNotMatch')(error) && error.message.includes(file));
      }
    }
  }
  runGuard();
});

test('CIFIX86 missing reviewed Git history cannot bypass the boot proof', () => {
  assert.throws(() => runGuard({history: false}), rejects(/requires local reviewed history/));
});
