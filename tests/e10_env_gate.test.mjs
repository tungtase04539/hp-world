import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { envSkip, gitHas, STRICT } from './helpers/env_gate.mjs';

test('E10 ENV gate names each missing input and its owner', () => {
  assert.equal(typeof STRICT, 'boolean');
  assert.equal(envSkip('sample', { missing: ['one', 'two'], owner: 'E10', hint: 'supply both' }),
    STRICT ? false : 'ENV sample: missing one, two — supply both (owner E10; HP_TEST_STRICT=1 runs it anyway)');
  assert.equal(envSkip('sample', { missing: [], owner: 'E10', hint: 'supply both' }), false);
});

test('E10 STRICT runs a test even when its external inputs are missing', () => {
  const url = new URL('./helpers/env_gate.mjs', import.meta.url).href;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { envSkip, STRICT } from ${JSON.stringify(url)}; console.log(JSON.stringify([STRICT, envSkip('sample', {missing:['one'], owner:'E10', hint:'supply it'})]));`],
  { env: { ...process.env, HP_TEST_STRICT: '1' }, encoding: 'utf8', timeout: 10000 });
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stdout.trim(), '[true,false]');
});

test('E10 gitHas checks existing and absent objects without stderr noise', () => {
  assert.equal(gitHas('HEAD'), true);
  assert.equal(gitHas('0'.repeat(40)), false);
  assert.equal(gitHas('HEAD', '/directory-that-does-not-exist-e10'), false);
  const url = new URL('./helpers/env_gate.mjs', import.meta.url).href;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e',
    `import { gitHas } from ${JSON.stringify(url)}; console.log(JSON.stringify([gitHas('HEAD'), gitHas('0'.repeat(40))]));`],
  { encoding: 'utf8', timeout: 10000 });
  assert.equal(child.status, 0);
  assert.equal(child.stdout.trim(), '[true,false]');
  assert.equal(child.stderr, '');
});

test('E10 preload supplies the browser location contract for PGlite', async () => {
  await import('./net/register.mjs');
  assert.equal(globalThis.location.pathname, '/');
  assert.equal(globalThis.location.search, '');
  assert.equal(globalThis.location.hostname, 'localhost');
  assert.equal(globalThis.location.href, 'http://localhost/');
  assert.equal(globalThis.location.origin, 'http://localhost');
});
