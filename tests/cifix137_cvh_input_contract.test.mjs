await import('./net/register.mjs');
import { gitHas } from './helpers/env_gate.mjs';
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');
const { spawnSync, execFileSync } = await import('node:child_process');
const { fileURLToPath, pathToFileURL } = await import('node:url');

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CVH = 'tests/cvhflag1_runtime.test.mjs';
const CENSUS = 'tests/e10_hermetic_census.test.mjs';
const CONTRACT = 'E10 every pinned Git, host or box input declares its environment contract';
const BYTE_CHECK = 'CVHFLAG1: only exact release-1 CVH bodies and the flag change production bytes';

function scratch(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cifix137-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function cvhSource() {
  const ref = process.env.CIFIX137_SOURCE_REF;
  if (!ref) return fs.readFileSync(path.join(ROOT, CVH), 'utf8');
  assert.match(ref, /^[0-9a-f]{7,40}$/i, 'CIFIX137_SOURCE_REF must be an immutable local Git ref');
  const spec = ref + ':' + CVH;
  assert.ok(gitHas(spec, ROOT), 'CIFIX137_SOURCE_REF missing Git input: ' + spec);
  return execFileSync('git', ['show', spec], { cwd: ROOT, encoding: 'utf8', timeout: 10_000 });
}

function run(dir, file, { preload, reads = {}, pattern } = {}) {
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
      import {fileURLToPath} from 'node:url';
      import {syncBuiltinESMExports} from 'node:module';
      const replacements = ${JSON.stringify(replacements)}, read = fs.readFileSync;
      fs.readFileSync = function(file, ...args) {
        const name = file instanceof URL ? fileURLToPath(file) : file;
        return Object.hasOwn(replacements, name) ? replacements[name] : read.call(this, file, ...args);
      };
      syncBuiltinESMExports();`);
    args.unshift('--import', pathToFileURL(overlay).href);
  }
  if (pattern) args.push('--test-name-pattern', pattern);
  args.push(file);
  const env = { ...process.env };
  for (const key of ['NODE_TEST_CONTEXT', 'CVHFLAG1_BASE', 'CVHFLAG1_STATE']) delete env[key];
  const child = spawnSync(process.execPath, args, { cwd: ROOT, env,
    encoding: 'utf8', timeout: 30_000, maxBuffer: 4 << 20 });
  const output = child.stdout + child.stderr;
  assert.ifError(child.error);
  assert.equal(child.signal, null, output);
  const events = child.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
  assert.ok(events.length, output);
  assert.ok(events.every(event => !event.skip && !event.todo), output);
  return { status: child.status, events, output };
}

function census(dir, options) {
  const result = run(dir, CENSUS, options);
  assert.equal(result.events.length, 3, result.output);
  assert.deepEqual(result.events.filter(event => event.type === 'test:fail' && event.name !== CONTRACT), [], result.output);
  const contracts = result.events.filter(event => event.name === CONTRACT);
  assert.equal(contracts.length, 1, result.output);
  return { ...result, contract: contracts[0] };
}

test('CIFIX137 CVH declares its historical Git input to the real E10 census in both launch modes', t => {
  const dir = scratch(t), source = cvhSource();
  for (const preload of [false, true]) {
    const result = census(dir, { preload, reads: { [CVH]: source } });
    assert.equal(result.status, 0, result.output);
    assert.equal(result.contract.type, 'test:pass', result.output);
  }
});

test('CIFIX137 real E10 rejects removal of the CVH input declaration in both launch modes', t => {
  const dir = scratch(t), source = fs.readFileSync(path.join(ROOT, CVH), 'utf8');
  const undeclared = source.replace(/^import \{ envSkip, gitHas \} from ['"][^'"]+['"];\n/m, '');
  assert.notEqual(undeclared, source, 'remove the real CVH declaration');
  for (const preload of [false, true]) {
    const result = census(dir, { preload, reads: { [CVH]: undeclared } });
    assert.equal(result.status, 1, result.output);
    assert.equal(result.contract.type, 'test:fail', result.output);
    assert.deepEqual(result.contract.actual, [CVH + ': pinned Git input'], result.output);
  }
});

test('CIFIX137 the original CVH byte assertion runs and rejects unrelated world drift in both launch modes', t => {
  const dir = scratch(t), world = fs.readFileSync(path.join(ROOT, 'js/world.js'), 'utf8');
  for (const preload of [false, true]) {
    const options = { preload, pattern: '^' + BYTE_CHECK + '$' };
    const good = run(dir, CVH, options);
    assert.equal(good.status, 0, good.output);
    assert.deepEqual(good.events, [{ type: 'test:pass', name: BYTE_CHECK, skip: false, todo: false }]);
    const bad = run(dir, CVH, { ...options, reads: { 'js/world.js': world + '\n// CIFIX137 unrelated world drift\n' } });
    assert.equal(bad.status, 1, bad.output);
    assert.equal(bad.events.length, 1, bad.output);
    assert.equal(bad.events[0].name, BYTE_CHECK);
    assert.equal(bad.events[0].type, 'test:fail', bad.output);
    assert.equal(bad.events[0].code, 'ERR_ASSERTION', bad.output);
    assert.match(bad.events[0].error, /all outside-CVH bytes unchanged: js\/world\.js/);
  }
});
