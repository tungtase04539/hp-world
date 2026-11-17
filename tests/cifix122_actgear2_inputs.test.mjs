await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const { spawnSync, execFileSync } = await import('node:child_process');
const { fileURLToPath, pathToFileURL } = await import('node:url');

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const PRIMARY = 'tests/actgear2.test.mjs';
const RODS = 'tests/actgear2_rods.test.mjs';
const INPUT = 'tests/helpers/actgear2_source.mjs';
const CONTRACT = 'E10 every pinned Git, host or box input declares its environment contract';
const ROD_INPUT = '811ae2d423b0199280664dc7951da234d2abab72:js/hobby/fish_mesh.js';

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cifix122-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(dir, file, { preload = false, pattern, reads = {}, denyGit, env = {} } = {}) {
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
  if (Object.keys(reads).length || denyGit) {
    const overlay = path.join(dir, 'overlay.mjs');
    const replacements = Object.fromEntries(Object.entries(reads).map(([file, source]) => [path.join(ROOT, file), source]));
    fs.writeFileSync(overlay, `import fs from 'node:fs';
      import cp from 'node:child_process';
      import {fileURLToPath} from 'node:url';
      import {syncBuiltinESMExports} from 'node:module';
      const replacements = ${JSON.stringify(replacements)}, denied = ${JSON.stringify(denyGit || null)};
      const read = fs.readFileSync, spawn = cp.spawnSync, exec = cp.execFileSync;
      fs.readFileSync = function(file, ...args) {
        const name = file instanceof URL ? fileURLToPath(file) : file;
        return Object.hasOwn(replacements, name) ? replacements[name] : read.call(this, file, ...args);
      };
      const blocked = (command, args) => command === 'git' && ['cat-file', 'show'].includes(args[0])
        && (denied === '*' || args.at(-1) === denied);
      cp.spawnSync = function(command, args, ...options) {
        return blocked(command, args) ? {status: 1, stdout: '', stderr: 'missing fixture input'}
          : spawn.call(this, command, args, ...options);
      };
      cp.execFileSync = function(command, args, ...options) {
        if (blocked(command, args)) throw Object.assign(new Error('unguarded missing Git input'),
          {code: 'CIFIX122_UNGUARDED_GIT_READ'});
        return exec.call(this, command, args, ...options);
      };
      syncBuiltinESMExports();`);
    args.unshift('--import', pathToFileURL(overlay).href);
  }
  if (pattern) args.push('--test-name-pattern', pattern);
  args.push(file);
  const childEnv = { ...process.env };
  delete childEnv.NODE_TEST_CONTEXT;
  delete childEnv.ACTGEAR2_SOURCE_REF;
  Object.assign(childEnv, env);
  const result = spawnSync(process.execPath, args, {
    cwd: ROOT, env: childEnv, encoding: 'utf8', timeout: 30_000, maxBuffer: 2 << 20,
  });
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
  assert.equal(result.status, missing.length ? 1 : 0, result.output);
  return missing;
}

function passed(result, count) {
  assert.equal(result.status, 0, result.output);
  assert.equal(result.events.length, count, result.output);
  assert.ok(result.events.every(e => e.type === 'test:pass'), result.output);
}

test('CIFIX122 real E10 follows both ACTGEAR2 Git readers and rejects undeclared inputs', t => {
  const dir = scratch(t);
  assert.deepEqual(census(dir), [], 'both ACTGEAR2 input contracts must close on the real census');

  const source = fs.readFileSync(path.join(ROOT, INPUT), 'utf8');
  const undeclared = source.replace(/^import \{ gitHas \} from ['"][^'"]+['"];\n/m, '');
  assert.notEqual(undeclared, source);
  assert.deepEqual(census(dir, { [INPUT]: undeclared }), [INPUT + ': pinned Git input']);

  const pin = 'abcdef12';
  const external = "execFileSync('git', " + JSON.stringify(['show', [pin, 'unrelated.js'].join(':')]) + ');';
  for (const file of [PRIMARY, RODS]) {
    assert.deepEqual(census(dir, { [file]: fs.readFileSync(path.join(ROOT, file), 'utf8') + '\n' + external }),
      [file + ': pinned Git input']);
  }
});

test('CIFIX122 all seven ACTGEAR2 assertions run in both launch modes with unchanged input selection', t => {
  const dir = scratch(t);
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8', timeout: 10_000 }).trim();
  for (const preload of [false, true]) {
    passed(run(dir, PRIMARY, { preload, denyGit: '*' }), 3);
    passed(run(dir, PRIMARY, { preload, env: { ACTGEAR2_SOURCE_REF: head } }), 3);
    passed(run(dir, RODS, { preload, env: { ACTGEAR2_SOURCE_REF: 'cifix122-missing-override' } }), 4);
  }
});

test('CIFIX122 explicitly missing ACTGEAR2 history fails every assertion without skips in either strict mode', t => {
  const dir = scratch(t);
  for (const strict of ['0', '1']) for (const ref of ['cifix122-missing-input', '0'.repeat(40)]) {
    const result = run(dir, PRIMARY, { env: { HP_TEST_STRICT: strict, ACTGEAR2_SOURCE_REF: ref } });
    assert.equal(result.status, 1, result.output);
    assert.equal(result.events.length, 3, result.output);
    for (const event of result.events) {
      assert.equal(event.type, 'test:fail', result.output);
      assert.equal(event.code, 'ERR_ASSERTION', result.output);
      assert.match(event.error, /ACTGEAR2_SOURCE_REF missing Git input:/);
      assert.ok(event.error.includes(ref), result.output);
    }
  }
});

test('CIFIX122 the exact bamboo history stays mandatory in both strict and launch modes', t => {
  const dir = scratch(t);
  for (const preload of [false, true]) for (const strict of ['0', '1']) {
    const result = run(dir, RODS, { preload, pattern: '^ACTGEAR2 rods retain', denyGit: ROD_INPUT,
      env: { HP_TEST_STRICT: strict } });
    assert.equal(result.status, 1, result.output);
    assert.equal(result.events.length, 1, result.output);
    const event = result.events[0];
    assert.equal(event.type, 'test:fail', result.output);
    assert.equal(event.code, 'ERR_ASSERTION', result.output);
    assert.match(event.error, /ACTGEAR2 Git input missing:/);
    assert.ok(event.error.includes(ROD_INPUT), result.output);
  }
});
