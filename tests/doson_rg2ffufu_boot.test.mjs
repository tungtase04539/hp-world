await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');

test('RG2FFUFU reviewed live world bytes match the boot fixture without a Do Son module edge', () => {
  const world = readFileSync(new URL('../js/world.js', import.meta.url));
  const main = readFileSync(new URL('../js/main.js', import.meta.url));
  const pins = JSON.parse(readFileSync(new URL('./fixtures/doson_m1c/live_pins.json', import.meta.url), 'utf8'));
  assert.equal(createHash('sha256').update(main).digest('hex'), pins['js/main.js'], 'live main.js pin');
  assert.equal(createHash('sha256').update(world).digest('hex'), pins['js/world.js'],
    'the reviewed live-world pin must not retain the pre-school/plaza/text bytes');
  assert.doesNotMatch(world.toString('utf8'), /doson(?:_loader)?\.js/,
    'repinning independent world work must not admit a Do Son runtime or loader edge');
});
