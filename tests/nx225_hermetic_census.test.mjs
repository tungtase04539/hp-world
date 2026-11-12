import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const E10_CONTRACT = 'E10 every pinned Git, host or box input declares its environment contract';
const NX20_CENSUS = 'NX20 real E10 census has zero owned misses and no added misses';
const HOST_EVIDENCE = 'host-evidence: small CPU Blender fixture and both actual twice-built bodies';
const INPUTS = ['out/MANIFEST.json', 'out-repeat/MANIFEST.json',
  'source/n1/assets/N1_Nam.glb', 'source/n1/assets/N1_Nu.glb'];

function run(file, { pattern, env = {} } = {}) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'nx225-reporter-'));
  const reporter = path.join(temporary, 'reporter.mjs');
  fs.writeFileSync(reporter, `export default async function* (events) {
    for await (const e of events) if (['test:pass', 'test:fail'].includes(e.type))
      yield JSON.stringify({type: e.type, name: e.data.name, skip: e.data.skip || false,
        todo: e.data.todo || false, actual: e.data.details?.error?.cause?.actual,
        error: e.data.details?.error?.cause?.message, code: e.data.details?.error?.cause?.code}) + '\\n';
  }`);
  const childEnv = { ...process.env, HP_TEST_STRICT: '0' };
  for (const key of ['NODE_TEST_CONTEXT', 'NPC5_HOST', 'NPC5_E', 'NPC5_BLENDER']) delete childEnv[key];
  Object.assign(childEnv, env);
  try {
    const result = spawnSync(process.execPath, ['--test', '--test-reporter', pathToFileURL(reporter).href,
      ...(pattern ? ['--test-name-pattern', pattern] : []), file],
    { cwd: ROOT, env: childEnv, encoding: 'utf8', timeout: 60_000 });
    const output = result.stdout + result.stderr;
    assert.equal(result.error, undefined, output);
    assert.equal(result.signal, null, output);
    const events = result.stdout.trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    return { status: result.status, events, output };
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

function named(result, name, t) {
  const matches = result.events.filter(event => event.name === name);
  assert.equal(matches.length, 1, result.output);
  t.diagnostic(JSON.stringify({ status: result.status, ...matches[0] }));
  return matches[0];
}

function passed(result, name, t) {
  const event = named(result, name, t);
  assert.equal(result.status, 0, result.output);
  assert.equal(event.type, 'test:pass', result.output);
  assert.equal(event.skip, false, result.output);
  assert.equal(event.todo, false, result.output);
  assert.deepEqual(result.events.filter(entry => entry.type === 'test:fail'), [], result.output);
}

function missingEvidence(t, extra = {}) {
  const evidence = fs.mkdtempSync(path.join(os.tmpdir(), 'nx225-evidence-'));
  t.after(() => fs.rmSync(evidence, { recursive: true, force: true }));
  const blender = path.join(evidence, 'absent-blender');
  return { missing: [...INPUTS.map(file => path.join(evidence, file)), blender],
    env: { NPC5_HOST: '1', NPC5_E: evidence, NPC5_BLENDER: blender, ...extra } };
}

test('NX225 real E10 census passes every assertion with an empty missing list', t => {
  const result = run('tests/e10_hermetic_census.test.mjs');
  passed(result, E10_CONTRACT, t);
  assert.ok(result.events.length >= 3, result.output);
  for (const event of result.events) {
    assert.equal(event.type, 'test:pass', result.output);
    assert.equal(event.skip, false, result.output);
    assert.equal(event.todo, false, result.output);
  }
});

test('NX225 real NX20 census passes by test name', t => {
  const result = run('tests/nx20_hermetic_inputs.test.mjs', { pattern: 'NX20 real E10 census' });
  passed(result, NX20_CENSUS, t);
});

test('NX225 non-strict host evidence names all missing inputs in its environment skip', t => {
  const { env, missing } = missingEvidence(t, { HP_TEST_STRICT: '0' });
  const result = run('tests/npc5/nk1b.test.mjs', { pattern: 'host-evidence', env });
  const event = named(result, HOST_EVIDENCE, t);
  assert.equal(result.status, 0, result.output);
  assert.equal(event.type, 'test:pass', result.output);
  assert.equal(typeof event.skip, 'string', result.output);
  assert.match(event.skip, /ENV NK1b host evidence/);
  for (const input of missing) assert.ok(event.skip.includes(input), input + ': ' + event.skip);
  assert.deepEqual(result.events.filter(entry => entry.type === 'test:fail'), [], result.output);
});

test('NX225 strict host evidence runs and fails on the absent manifest', t => {
  const { env, missing } = missingEvidence(t, { HP_TEST_STRICT: '1' });
  const result = run('tests/npc5/nk1b.test.mjs', { pattern: 'host-evidence', env });
  const event = named(result, HOST_EVIDENCE, t);
  assert.equal(result.status, 1, result.output);
  assert.equal(event.type, 'test:fail', result.output);
  assert.equal(event.skip, false, result.output);
  assert.equal(event.code, 'ENOENT', result.output);
  assert.ok(event.error.includes(missing[0]), result.output);
  assert.deepEqual(result.events.filter(entry => entry.type === 'test:fail').map(entry => entry.name), [HOST_EVIDENCE]);
});

test('NX225 host evidence retains the original unset opt-in skip', t => {
  const { env } = missingEvidence(t, { HP_TEST_STRICT: '1' });
  delete env.NPC5_HOST;
  const result = run('tests/npc5/nk1b.test.mjs', { pattern: 'host-evidence', env });
  const event = named(result, HOST_EVIDENCE, t);
  assert.equal(result.status, 0, result.output);
  assert.equal(event.type, 'test:pass', result.output);
  assert.equal(event.skip, 'NPC5_HOST unset: host-only evidence', result.output);
  assert.deepEqual(result.events.filter(entry => entry.type === 'test:fail'), [], result.output);
});
