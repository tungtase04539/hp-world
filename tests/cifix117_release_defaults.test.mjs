await import('./net/register.mjs');
import { gitHas } from './helpers/env_gate.mjs';
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const { execFileSync, spawnSync } = await import('node:child_process');
const { createHash } = await import('node:crypto');
const { registerHooks } = await import('node:module');
const { fileURLToPath } = await import('node:url');
const { runInNewContext } = await import('node:vm');
const { nqEnabled, nqSyncEnabled, NQ_DEFAULT, NQ_SYNC_DEFAULT } = await import('../js/nq/flag.js');
const { schoolsEnabled, SCHOOLS_DEFAULT } = await import('../js/schools/flag.js');
const { V2_DEFAULT, v2Requested } = await import('../js/v2/flag.js');
const { readSavedNqLook, nqCostumeKey } = await import('../js/shared/nq_looks.js');

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const git = args => {
  if (args[0] === 'show') assert.ok(gitHas(args[1]), 'CIFIX117 requires immutable Git input ' + args[1] + '; no skip');
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', timeout: 10000, maxBuffer: 1 << 20 });
};
function between(source, begin, end) {
  const start = source.indexOf(begin), finish = source.indexOf(end, start);
  assert.ok(start >= 0 && finish > start, 'locate the existing oracle');
  return source.slice(start + begin.length, finish);
}

test('CIFIX117 retains the approved release defaults and explicit kill switches', () => {
  // Owner release commit 1995c369, approved by merge bd485478: only NQ and schools flip.
  assert.deepEqual([NQ_DEFAULT, SCHOOLS_DEFAULT, NQ_SYNC_DEFAULT, V2_DEFAULT], [true, true, false, false]);
  assert.equal(nqEnabled(''), true);
  assert.equal(schoolsEnabled(''), true);
  assert.equal(nqSyncEnabled(''), false);
  assert.equal(nqEnabled('?nq2011=0'), false);
  assert.equal(schoolsEnabled('?schools2011=0'), false);
  assert.equal(nqSyncEnabled('?nq2011=1&nq2011sync=1'), true);
  assert.equal(nqSyncEnabled('?nq2011=0&nq2011sync=1'), false);
});

test('CIFIX117 the real world fixture pins the historical OFF context before module evaluation', async () => {
  const worldURL = new URL('../js/world.js?centralstrip-world', import.meta.url).href;
  // Replace only the expensive world boundary. Execute the actual fixture setup;
  // centralstrip_integration and cifix105_oracles independently build both real tiers.
  const hook = registerHooks({ load(url, context, next) {
    if (url !== worldURL) return next(url, context);
    return { format: 'module', shortCircuit: true, source:
      'const atImport = location.search; export function buildWorld() { return { atImport, atBuild: location.search }; }' };
  } });
  const saved = Object.fromEntries(['location', 'fetch', 'localStorage', 'matchMedia'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const createElementNS = Object.getOwnPropertyDescriptor(document, 'createElementNS');
  try {
    globalThis.location = { ...globalThis.location, search: '?schools2011=1&nq2011=1&nq2011=1&nq2011sync=1&v2=1&sentinel=kept' };
    const { fullWorld } = await import('../tools/qa/centralstrip/world_fixture.mjs');
    const { world } = await fullWorld();
    for (const search of [world.atImport, world.atBuild]) {
      const query = new URLSearchParams(search);
      for (const key of ['schools2011', 'nq2011', 'nq2011sync', 'v2']) assert.deepEqual(query.getAll(key), ['0'], key);
      assert.equal(query.get('sentinel'), 'kept');
      assert.deepEqual([schoolsEnabled(search), nqEnabled(search), nqSyncEnabled(search), v2Requested(search)], [false, false, false, false]);
    }
  } finally {
    hook.deregister();
    for (const [key, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
    if (createElementNS) Object.defineProperty(document, 'createElementNS', createElementNS);
    else delete document.createElementNS;
  }
});

test('CIFIX117 replays the real boot oracle against release defaults and rejects bypasses', async () => {
  const source = read('tests/doson_cifix85_nq_boot.test.mjs');
  const body = between(source, 'async function reviewedPreload(source, livePins) {', "\ntest('CIFIX85");
  const check = new Function('assert', 'runInNewContext', 'readSavedNqLook', 'nqCostumeKey', 'nqEnabled',
    'return async function(source, livePins) {' + body)(assert, runInNewContext, readSavedNqLook, nqCostumeKey, nqEnabled);
  const main = read('js/main.js');
  await check(main, {});
  for (const replacement of ['s.on', 'nqEnabled(location.search)']) {
    const changed = main.replace('nqEnabled(location.search) && s.on', replacement);
    assert.notEqual(changed, main);
    await assert.rejects(check(changed, {}), { code: 'ERR_ASSERTION' });
  }
  const withoutOverride = main.replace('override: _nqOverride', 'override: null');
  assert.notEqual(withoutOverride, main);
  await assert.rejects(check(withoutOverride, {}), { code: 'ERR_ASSERTION' });
});

test('CIFIX117 replays the campus default and SC07 oracle and rejects every default rollback', () => {
  const source = read('tests/pages/rgclean3h_slice.test.mjs');
  const body = between(source, "test('RGCLEAN3hF preserves export defaults and all FIVE frozen SC07 source blocks',()=>{", '\n});');
  const check = new Function('assert', 'read', 'createHash', body);
  check(assert, read, createHash);
  for (const [file, name, value] of [
    ['js/nq/flag.js', 'NQ_DEFAULT', true], ['js/nq/flag.js', 'NQ_SYNC_DEFAULT', false],
    ['js/schools/flag.js', 'SCHOOLS_DEFAULT', true], ['js/v2/flag.js', 'V2_DEFAULT', false],
  ]) {
    const changed = read(file).replace(`export const ${name} = ${value};`, `export const ${name} = ${!value};`);
    assert.notEqual(changed, read(file));
    assert.throws(() => check(assert, p => p === file ? changed : read(p), createHash), { code: 'ERR_ASSERTION' }, name);
  }
  const changedWorld = read('js/world.js').replace('// SCHOOLS2011:begin init', '// SCHOOLS2011:begin init\n// unapproved drift');
  assert.notEqual(changedWorld, read('js/world.js'));
  assert.throws(() => check(assert, p => p === 'js/world.js' ? changedWorld : read(p), createHash), { code: 'ERR_ASSERTION' });
});

test('CIFIX117 replays the street-event release fixture without changing its historical committed input', () => {
  const source = read('tests/pages/rgclean3m_slice.test.mjs');
  const base = source.match(/const BASE='([0-9a-f]{40})';/)[1];
  const start = "for(const p of ['js/nq/flag.js','js/schools/flag.js','js/v2/flag.js']){";
  const body = start + between(source, start, "  const pin='tests/v2/v2def_flag.test.mjs'");
  const run = disk => {
    const receipts = new Map();
    new Function('assert', 'disk', 'original', 'git', 'put', body)(assert, disk,
      file => git(['show', base + ':' + file]), git, (file, text) => receipts.set(file, text));
    return receipts;
  };
  const receipts = run(read);
  assert.equal(receipts.size, 3);
  for (const [file, name] of [['js/nq/flag.js', 'NQ_DEFAULT'], ['js/schools/flag.js', 'SCHOOLS_DEFAULT'], ['js/v2/flag.js', 'V2_DEFAULT']]) {
    assert.match(receipts.get(file), new RegExp('^export const ' + name + ' = true;$', 'm'));
    assert.throws(() => run(p => p === file ? read(p) + '\n// unapproved drift\n' : read(p)), { code: 'ERR_ASSERTION' }, file);
    const changed = read(file).replace(new RegExp('(export const ' + name + ' = )(true|false);'), (_, prefix, value) => prefix + (value === 'true' ? 'false' : 'true') + ';');
    assert.notEqual(changed, read(file));
    assert.throws(() => run(p => p === file ? changed : read(p)), { code: 'ERR_ASSERTION' }, name);
  }
  assert.match(receipts.get('js/nq/flag.js'), /^export const NQ_SYNC_DEFAULT = false;$/m);
});

test('CIFIX117 the complete campus oracle releases the legacy graph under a 1536 MiB heap', () => {
  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ['--max-old-space-size=1536', '--test', '--test-concurrency=1',
    '--test-reporter=tap', 'tests/pages/rgclean3h_slice.test.mjs'],
  { cwd: ROOT, env, encoding: 'utf8', timeout: 600000, maxBuffer: 8 << 20 });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  for (const [key, expected] of [['tests', 7], ['pass', 7], ['fail', 0], ['cancelled', 0], ['skipped', 0], ['todo', 0]]) {
    assert.match(result.stdout, new RegExp('^# ' + key + ' ' + expected + '$', 'm'), 'complete campus gate: ' + key);
  }
});
