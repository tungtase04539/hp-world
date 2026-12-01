await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const fs = await import('node:fs');
const {createHash} = await import('node:crypto');
const {execFileSync} = await import('node:child_process');
const {gitHas} = await import('./helpers/env_gate.mjs');

const root = new URL('../', import.meta.url);
const fixtures = new URL('./fixtures/doson_m1c/', import.meta.url);
const source = fs.readFileSync(new URL('./doson_flagoff.test.mjs', import.meta.url), 'utf8');
const marker = "test('M1c flag-off leaves boot bytes and the module import boundary intact', () => {";
const start = source.indexOf(marker);
assert.ok(start >= 0, 'the existing M1c boot/import guard must remain present');
const end = source.indexOf('\n});', start + marker.length);
assert.ok(end > start, 'the existing M1c boot/import guard must remain complete');
const guard = new Function('assert', 'fs', 'createHash', 'execFileSync', 'read', 'root', 'gitHas',
  source.slice(start + marker.length, end));

// CIFIX69's synthetic fixture cannot detect a later edit to the real JSON.
// Exercise its unchanged guard with actual Git blobs and on-disk pins instead.
function runGuard(historicalPins) {
  const reads = [];
  const read = name => {
    reads.push(name);
    return historicalPins ?? JSON.parse(fs.readFileSync(new URL(name, fixtures), 'utf8'));
  };
  guard(assert, fs, createHash, execFileSync, read, root, gitHas);
  return reads;
}

test('CIFIX79 real M1c fixture satisfies the historical byte proof independently of live pins', () => {
  assert.deepEqual(runGuard(), ['boot_hashes.json']);
});

test('CIFIX79 copying either reviewed live pin into the historical fixture is rejected', () => {
  const historical = JSON.parse(fs.readFileSync(new URL('boot_hashes.json', fixtures), 'utf8'));
  const live = JSON.parse(fs.readFileSync(new URL('live_pins.json', fixtures), 'utf8'));
  for (const file of ['js/main.js', 'js/world.js']) {
    assert.equal(typeof live[file], 'string', file + ' must retain its separate live pin');
    assert.notEqual(live[file], historical[file], file + ' has evolved since M1c');
    assert.throws(() => runGuard({...historical, [file]: live[file]}), error =>
      error.code === 'ERR_ASSERTION' && error.operator === 'strictEqual' && error.message.includes(file),
    file + ': fixture contamination must fail at the historical hash assertion');
  }
  assert.deepEqual(runGuard(), ['boot_hashes.json'], 'negative controls must leave the real fixture intact');
});
