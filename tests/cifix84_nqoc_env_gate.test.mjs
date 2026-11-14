await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const path = await import('node:path');
const { spawnSync } = await import('node:child_process');
const { fileURLToPath, pathToFileURL } = await import('node:url');

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CONTRACT = 'E10 every pinned Git, host or box input declares its environment contract';
const NQOC = 'tests/nqo/nqoc_build.test.mjs';
const GATE = 'tests/nqo/gltfpack_env.mjs';
const BUNDLES = [
  'NQOC produces two byte-identical sorted ustar bundles',
  'NQOC verifies digest, exact inventory, names, maps and canonical joints',
  'NQOC standalone verifier rejects missing/extra/misnamed tar members',
  'NQOC tar rejects extended headers, nonzero mtime and trailing bytes',
];

function scratch(t) {
  const parent = path.join(ROOT, 'jobs-out');
  fs.mkdirSync(parent, { recursive: true });
  const dir = fs.mkdtempSync(path.join(parent, 'cifix84-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function run(dir, file, { pattern, reads = {}, env = {} } = {}) {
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
  if (Object.keys(reads).length) {
    const preload = path.join(dir, 'preload.mjs');
    const replacements = Object.fromEntries(Object.entries(reads).map(([file, source]) => [path.join(ROOT, file), source]));
    fs.writeFileSync(preload, `import fs from 'node:fs';
      import {syncBuiltinESMExports} from 'node:module';
      const replacements = ${JSON.stringify(replacements)}, read = fs.readFileSync;
      fs.readFileSync = function(file, ...args) {
        return Object.hasOwn(replacements, file) ? replacements[file] : read.call(this, file, ...args);
      };
      syncBuiltinESMExports();`);
    args.unshift('--import', pathToFileURL(preload).href);
  }
  if (pattern) args.push('--test-name-pattern', pattern);
  args.push(file);
  const childEnv = { ...process.env, ...env };
  delete childEnv.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, args, { cwd: ROOT, env: childEnv, encoding: 'utf8', timeout: 30_000 });
  const output = result.stdout + result.stderr;
  assert.ifError(result.error);
  assert.equal(result.signal, null, output);
  const events = result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  assert.ok(events.length, output);
  assert.ok(events.every(e => !e.todo), output);
  return { status: result.status, events, output };
}

function census(dir, reads) {
  const result = run(dir, 'tests/e10_hermetic_census.test.mjs', { reads });
  assert.equal(result.events.length, 3, result.output);
  assert.ok(result.events.every(e => !e.skip), result.output);
  assert.deepEqual(result.events.filter(e => e.type === 'test:fail' && e.name !== CONTRACT), [], result.output);
  const contracts = result.events.filter(e => e.name === CONTRACT);
  assert.equal(contracts.length, 1, result.output);
  return { ...result, contract: contracts[0] };
}

test('CIFIX84 real E10 follows the NQOC gate and still rejects undeclared inputs', t => {
  const dir = scratch(t), good = census(dir);
  assert.equal(good.status, 0, good.output);
  assert.equal(good.contract.type, 'test:pass', good.output);

  // Remove only the declaration through a read overlay; E10 must scan the helper.
  const source = fs.readFileSync(path.join(ROOT, GATE), 'utf8');
  const undeclared = source.replace(/^import \{ envSkip \} from ['"][^'"]+['"];\n/m, '');
  assert.notEqual(undeclared, source);
  const missing = census(dir, { [GATE]: undeclared });
  assert.equal(missing.status, 1, missing.output);
  assert.deepEqual(missing.contract.actual, [GATE + ': box default path'], missing.output);

  // An unrelated external input in the test itself must remain an error.
  const external = path.posix.join('/', 'work', 'attach', 'cifix84', 'unrelated');
  const injected = census(dir, { [NQOC]: fs.readFileSync(path.join(ROOT, NQOC), 'utf8') + '\n' + JSON.stringify(external) + ';\n' });
  assert.equal(injected.status, 1, injected.output);
  assert.deepEqual(injected.contract.actual, [NQOC + ': box default path'], injected.output);
});

test('CIFIX84 NQOC keeps all four missing-packer skips and strict-mode failures', t => {
  const dir = scratch(t), packer = path.join(dir, 'missing-packer', 'library.js');
  for (const strict of ['0', '1']) {
    const result = run(dir, NQOC, { pattern: '^NQOC (produces two|verifies digest|standalone verifier|tar rejects)',
      env: { GLTFPACK_MODULE: packer, HP_TEST_STRICT: strict } });
    assert.deepEqual(result.events.map(e => e.name), BUNDLES, result.output);
    assert.equal(result.status, strict === '1' ? 1 : 0, result.output);
    for (const event of result.events) {
      if (strict === '0') {
        assert.equal(event.type, 'test:pass', result.output);
        assert.match(event.skip, /ENV NQOC_GLTFPACK/);
        assert.ok(event.skip.includes(packer), result.output);
        assert.match(event.skip, /owner NQOC/);
      } else {
        assert.equal(event.type, 'test:fail', result.output);
        assert.equal(event.skip, false, result.output);
        assert.equal(event.code, 'ERR_MODULE_NOT_FOUND', result.output);
        assert.ok(event.error.includes(packer), result.output);
      }
    }
  }
});
