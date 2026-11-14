await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const { spawnSync, execFileSync } = await import('node:child_process');
const { fileURLToPath, pathToFileURL } = await import('node:url');

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const QUALITY = 'tests/nqo/nqocq3_quality.test.mjs';
const INPUT = 'tests/nqo/nqocq3_preview_input.mjs';
const DRAW = 'tests/gfx_gfx2fixa_draw.test.mjs';
const CONTRACT = 'E10 every pinned Git, host or box input declares its environment contract';
const IDENTITY = 'NQOCQ3 identity-mask program preserves data despite the game unlit exposure multiplier';

function scratch(t) {
  const parent = path.join(ROOT, 'jobs-out');
  fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(path.join(parent, 'cifix94-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(dir, file, { pattern, reads = {}, env = {}, preload = false } = {}) {
  const reporter = path.join(dir, 'reporter.mjs');
  fs.writeFileSync(reporter, `export default async function* (events) {
    for await (const e of events) if (['test:pass', 'test:fail'].includes(e.type)) {
      const d = e.data, error = d.details?.error?.cause;
      yield JSON.stringify({type: e.type, name: d.name, skip: d.skip || false,
        todo: d.todo || false, actual: error?.actual, code: error?.code,
        error: error?.message}) + '\\n';
    }
  }`);
  const args = ['--test', '--test-concurrency=1', '--test-reporter', pathToFileURL(reporter).href];
  if (preload) args.unshift('--import', './tests/net/register.mjs');
  if (Object.keys(reads).length) {
    const overlay = path.join(dir, 'overlay.mjs');
    const replacements = Object.fromEntries(Object.entries(reads).map(([file, source]) => [path.join(ROOT, file), source]));
    fs.writeFileSync(overlay, `import fs from 'node:fs';
      import {syncBuiltinESMExports} from 'node:module';
      const replacements = ${JSON.stringify(replacements)}, read = fs.readFileSync;
      fs.readFileSync = function(file, ...args) {
        return Object.hasOwn(replacements, file) ? replacements[file] : read.call(this, file, ...args);
      };
      syncBuiltinESMExports();`);
    args.unshift('--import', pathToFileURL(overlay).href);
  }
  if (pattern) args.push('--test-name-pattern', pattern);
  args.push(file);
  const childEnv = { ...process.env, ...env };
  delete childEnv.NODE_TEST_CONTEXT;
  delete childEnv.NQOCQ3_TEST_BASE;
  Object.assign(childEnv, env);
  const result = spawnSync(process.execPath, args, { cwd: ROOT, env: childEnv, encoding: 'utf8', timeout: 30_000 });
  const output = result.stdout + result.stderr;
  assert.ifError(result.error);
  assert.equal(result.signal, null, output);
  const events = result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  assert.ok(events.length, output);
  assert.ok(events.every(e => !e.skip && !e.todo), output);
  return { status: result.status, events, output };
}

function census(dir, reads) {
  const result = run(dir, 'tests/e10_hermetic_census.test.mjs', { reads });
  assert.equal(result.events.length, 3, result.output);
  assert.deepEqual(result.events.filter(e => e.type === 'test:fail' && e.name !== CONTRACT), [], result.output);
  const contracts = result.events.filter(e => e.name === CONTRACT);
  assert.equal(contracts.length, 1, result.output);
  const missing = contracts[0].type === 'test:fail' ? contracts[0].actual : [];
  assert.ok(Array.isArray(missing), result.output);
  return missing;
}

test('CIFIX94 real E10 follows the NQOCQ3 Git contract and rejects undeclared inputs', t => {
  const dir = scratch(t);
  assert.deepEqual(census(dir), [], 'NQOCQ3 must declare its optional historical Git input');

  const source = fs.readFileSync(path.join(ROOT, INPUT), 'utf8');
  const undeclared = source.replace(/^import \{ gitHas \} from ['"][^'"]+['"];\n/m, '');
  assert.notEqual(undeclared, source);
  assert.deepEqual(census(dir, { [INPUT]: undeclared }), [INPUT + ': pinned Git input']);

  const pin = 'abcdef12';
  const external = "execFileSync('git', " + JSON.stringify(['show', [pin, 'unrelated.js'].join(':')]) + ');';
  assert.deepEqual(census(dir, { [QUALITY]: fs.readFileSync(path.join(ROOT, QUALITY), 'utf8') + '\n' + external }),
    [QUALITY + ': pinned Git input']);

  const draw = fs.readFileSync(path.join(ROOT, DRAW), 'utf8');
  const drawUndeclared = draw.replace(/^import \{pathHas\} from ['"][^'"]+['"];\n/m, '');
  assert.notEqual(drawUndeclared, draw);
  assert.deepEqual(census(dir, { [DRAW]: drawUndeclared }), [DRAW + ': host path']);
});

test('CIFIX94 all nine NQOCQ3 quality assertions run with local inputs in both launch modes', t => {
  const dir = scratch(t);
  for (const preload of [false, true]) {
    const result = run(dir, QUALITY, { preload });
    assert.equal(result.status, 0, result.output);
    assert.equal(result.events.length, 9, result.output);
    assert.ok(result.events.every(e => e.type === 'test:pass'), result.output);
  }
});

test('CIFIX94 explicit Git inputs fail closed and preserve the historical quality assertion', t => {
  const dir = scratch(t);
  const base = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 }).trim();
  for (const strict of ['0', '1']) {
    for (const input of ['invalid-ref', '0'.repeat(40)]) {
      const result = run(dir, QUALITY, { pattern: '^NQOCQ3 identity-mask',
        env: { HP_TEST_STRICT: strict, NQOCQ3_TEST_BASE: input } });
      assert.equal(result.status, 1, result.output);
      assert.equal(result.events.length, 1, result.output);
      assert.equal(result.events[0].name, IDENTITY);
      assert.equal(result.events[0].type, 'test:fail', result.output);
      assert.equal(result.events[0].code, 'ERR_ASSERTION', result.output);
      assert.match(result.events[0].error, /NQOCQ3_TEST_BASE/);
    }
    const historical = run(dir, QUALITY, { pattern: '^NQOCQ3 identity-mask',
      env: { HP_TEST_STRICT: strict, NQOCQ3_TEST_BASE: base } });
    assert.equal(historical.status, 1, historical.output);
    assert.equal(historical.events.length, 1, historical.output);
    assert.equal(historical.events[0].code, 'ERR_ASSERTION', historical.output);
    assert.match(historical.events[0].error, /mask values must survive the game display multiplier/);
  }
});
