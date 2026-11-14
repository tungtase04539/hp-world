await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFile } = await import('node:fs/promises');
const { dormantPair } = await import('./fixtures/trjamfix2/dormancy.mjs');

test('900 second moving repair-negative is exactly the frozen BASE state and RNG sequence', { timeout: 180_000 }, async () => {
  const expected = JSON.parse(await readFile(new URL('./fixtures/trjamfix2/dormancy-pins.json', import.meta.url)));
  const tier = String(process.env.HP_TIER || 3), result = await dormantPair();
  console.log('TRJAMFIX2_DORMANCY ' + JSON.stringify({ tier, ...result }));
  assert.deepEqual(result, expected[tier], 'all 18000 state, buffer and RNG observations match BASE');
});
