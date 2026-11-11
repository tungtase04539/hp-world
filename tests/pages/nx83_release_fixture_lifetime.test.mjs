import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {runTest, originals, probe, probeNames} from './fixtures/nx83/nx83_lifetime.mjs';

const E = process.env.NX83_EVIDENCE_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'nx83-evidence-'));
const mode = process.env.NX83_RUN_MODE || 'isolated';
const child = (file, names, name, options = {}) => runTest(file, names, {evidence: path.join(E, name), mode, ...options});

test('NX83 complete original consumers retain scratch until delayed Git completion and isolate fixture settings', async () => {
  const rows = [];
  // A fresh process and the entire inventory, preserving each file's own scheduling.
  // Deliberately inherited signing/index settings must not alter fixture commits.
  for (const [file, names] of Object.entries(originals)) rows.push(await child(file, names, path.basename(file), {hostile: true, gate: true,
    env: {NODE_TEST_CONTEXT: 'child-v8', NODE_TEST_NAME_PATTERN: 'never-select-this', NODE_OPTIONS: '--nx83-invalid-option'}}));
  fs.mkdirSync(E, {recursive: true}); fs.writeFileSync(path.join(E, 'originals-complete.json'), JSON.stringify(rows, null, 2) + '\n');
  for (const row of rows) {
    assert.equal(row.ok, true, JSON.stringify(row, null, 2));
    assert.ok(row.gateSeen);
    assert.equal(row.splitSeen, true);
    const {snapshots} = JSON.parse(fs.readFileSync(path.join(E, path.basename(row.file), 'lifetime.json'), 'utf8'));
    const append = snapshots.find(e => e.event === 'split-observed');
    assert.equal(append.incomplete, true);
    assert.equal(append.writerAlive, true);
    assert.equal(row.leaks.length, 0);
    assert.ok(row.roots.length > 0);
    const fixtureGit = JSON.parse('[' + fs.readFileSync(path.join(E, path.basename(row.file), 'events.jsonl'), 'utf8').trim().split('\n').join(',') + ']')
      .filter(e => e.type === 'git-start' && e.fixture && e.setup);
    assert.ok(fixtureGit.length > 0);
    assert.ok(fixtureGit.every(e => Number.isFinite(e.timeout) && e.timeout > 0 && e.timeout <= 30_000), 'every local fixture Git command is bounded');
    for (const e of fixtureGit) for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE']) assert.equal(e.gitEnv[key], null, key);
    for (const e of fixtureGit) assert.equal(e.gitEnv.GIT_CONFIG_NOSYSTEM, '1');
    for (const e of fixtureGit) for (const key of ['GIT_CONFIG_GLOBAL', 'GIT_CONFIG_SYSTEM']) assert.equal(e.gitEnv[key], os.devNull, key);
  }
});

test('NX83 independent real build outputs clean success, refusal and error siblings', async () => {
  const row = await child(probe, probeNames, 'outputs', {gate: true});
  assert.equal(row.ok, true, JSON.stringify(row, null, 2));
  assert.equal(row.roots.length, 2);
  const releases = row.outputs.filter(file => file.endsWith('/release'));
  assert.equal(new Set(releases).size, 2);
  assert.notEqual(path.dirname(releases[0]), path.dirname(releases[1]));
  assert.equal(row.leaks.length, 0);
});

test('NX83 child assertion, early exit, absent result and late nonzero all fail the parent', async () => {
  for (const control of ['assertion', 'early-exit', 'no-result', 'late-exit', 'torn-events']) {
    const row = await child(probe, probeNames, control, {control});
    assert.equal(row.ok, false, control + ' must fail the supervising parent');
    assert.equal(row.leaks.length, 0);
    assert.equal(row.abortReason, undefined, 'negative control must finish without a timeout');
    assert.equal(row.forced, false);
    assert.ok(!fs.existsSync(row.owned));
    if (control === 'assertion') assert.match(fs.readFileSync(row.tapFile, 'utf8'), /negative control: real plan has zero errors/);
    if (control === 'early-exit') assert.match(fs.readFileSync(row.tapFile, 'utf8'), /exitCode: 7/);
    if (control === 'no-result') {
      assert.equal(row.code, 0);
      assert.equal(row.inventory.names.some(n => n.name === probeNames[0].name), false);
    }
    if (control === 'late-exit') {
      assert.notEqual(row.code, 0);
      assert.equal(row.inventory.names[0].name, probeNames[0].name);
      assert.equal(row.inventory.names[0].status, 'ok');
      assert.match(fs.readFileSync(row.tapFile, 'utf8'), /exitCode: 9/);
    }
    if (control === 'torn-events') assert.ok(row.issues.some(issue => /NX83 (?:incomplete|invalid) event record/.test(issue)), 'closed malformed evidence must fail, even after successful assertions');
  }
});

test('NX83 interruption fails the owned child and reaps descendants before scratch deletion', async () => {
  const file = 'tests/pages/rel1_headers.test.mjs';
  const row = await child(file, originals[file], 'interruption', {gate: true, interrupt: true});
  assert.equal(row.ok, false, 'an interrupted partial original never counts as a passing run');
  assert.equal(row.abortReason, 'controlled interruption');
  assert.equal(row.gateSeen, true);
  assert.equal(row.leaks.length, 0);
  const {snapshots} = JSON.parse(fs.readFileSync(path.join(E, 'interruption/lifetime.json'), 'utf8'));
  const barrier = snapshots.find(e => e.event === 'barrier-observed');
  assert.equal(barrier.inputExists, true);
  assert.equal(barrier.helperAlive, true);
  assert.ok(snapshots.findIndex(e => e.event === 'runner-close') < snapshots.findIndex(e => e.event === 'cleanup-start'));
  assert.ok(!fs.existsSync(row.owned));
});
