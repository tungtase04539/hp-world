await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');

const testUrl = new URL('./doson_rg2ffufu_boot.test.mjs', import.meta.url);
const source = readFileSync(testUrl, 'utf8');
const marker = "test('RG2FFUFU reviewed live world bytes match the boot fixture without a Do Son module edge', () => {";
const start = source.indexOf(marker);
assert.ok(start >= 0, 'the existing live boot guard must remain present');
const end = source.indexOf('\n});', start + marker.length);
assert.ok(end > start, 'the existing live boot guard must remain complete');
// Preserve every assertion; only inject the module URL into the isolated callback.
const guard = new Function('assert', 'readFileSync', 'createHash', 'testUrl',
  source.slice(start + marker.length, end).replaceAll('import.meta.url', 'testUrl'));
const paths = ['js/main.js', 'js/world.js'];
const bytes = Object.fromEntries(paths.map(file => [file, readFileSync(new URL('../' + file, testUrl))]));
const pinsUrl = new URL('./fixtures/doson_m1c/live_pins.json', testUrl);
const livePins = JSON.parse(readFileSync(pinsUrl, 'utf8'));
const hash = value => createHash('sha256').update(value).digest('hex');
// These calculated pins are used only to reach the negative controls below.
const matchingPins = Object.fromEntries(paths.map(file => [file, hash(bytes[file])]));

function run(pins, overrides = {}) {
  const files = new Map(paths.map(file => [new URL('../' + file, testUrl).href, overrides[file] ?? bytes[file]]));
  files.set(pinsUrl.href, Buffer.from(JSON.stringify(pins)));
  const read = (url, encoding) => {
    assert.ok(files.has(url.href), 'unexpected guard read: ' + url.href);
    const value = files.get(url.href);
    return encoding ? value.toString(encoding) : value;
  };
  return guard(assert, read, createHash, testUrl);
}

test('CIFIX80 the unchanged live boot guard accepts the real reviewed fixture', () => {
  run(livePins);
});

test('CIFIX80 live boot guard rejects changed bytes, missing pins and historical pins for either file', () => {
  const historical = JSON.parse(readFileSync(new URL('./fixtures/doson_m1c/boot_hashes.json', testUrl), 'utf8'));
  run(matchingPins);
  for (const file of paths) {
    const rejectsPin = error => error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual' &&
      error.message.includes(file === 'js/main.js' ? 'live main.js pin' : 'reviewed live-world pin');
    const changed = Buffer.concat([bytes[file], Buffer.from('\n// CIFIX80 unexpected live byte\n')]);
    assert.throws(() => run(matchingPins, {[file]: changed}), rejectsPin, file + ': changed bytes');
    const missing = {...matchingPins}; delete missing[file];
    assert.throws(() => run(missing), rejectsPin, file + ': missing pin');
    assert.throws(() => run({...matchingPins, [file]: '0'.repeat(64)}), rejectsPin, file + ': corrupt pin');
    assert.throws(() => run({...matchingPins, [file]: historical[file]}), rejectsPin, file + ': historical pin');
  }
  run(matchingPins);
});

test('CIFIX80 matching live hashes still reject static and dynamic Do Son world edges', () => {
  for (const module of ['doson.js', 'doson_loader.js']) {
    for (const edge of [`import './${module}';`, `void import('./${module}');`]) {
      const world = Buffer.concat([bytes['js/world.js'], Buffer.from('\n' + edge + '\n')]);
      assert.throws(() => run({...matchingPins, 'js/world.js': hash(world)}, {'js/world.js': world}),
        error => error.code === 'ERR_ASSERTION' && error.operator === 'doesNotMatch' &&
          error.message.includes('must not admit a Do Son runtime or loader edge'), edge);
    }
  }
  run(matchingPins);
});
