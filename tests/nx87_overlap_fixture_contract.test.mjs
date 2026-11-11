import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseAllowlist } from '../phaseD/overlap.mjs';
import {
  root, fixtures, inventory, samples, mutations, sha256,
  runOriginal, assertComplete, measured, summary,
} from './fixtures/nx87/harness.mjs';

test('captured parser data preserves provenance and all 32 include/exclude contracts', () => {
  assert.equal(samples.samples.length, 34);
  assert.equal(samples.cases.length, 32);
  assert.deepEqual(samples.cases.map((x) => x.name), inventory.expectedSpecForms);
  assert.deepEqual(mutations.map((x) => x.name), inventory.expectedSpecForms);
  const texts = new Map(samples.samples.map((sample) => [sample.name, fs.readFileSync(path.join(fixtures, 'samples', sample.name), 'utf8')]));
  const results = new Map();
  for (const sample of samples.samples) {
    const text = texts.get(sample.name);
    assert.equal(sha256(text), sample.excerptSha256, sample.name);
    assert.equal(Buffer.byteLength(text), sample.excerptBytes, sample.name);
    assert.equal(text.split('\n').length - 1, sample.sourceLines.length, sample.name);
    assert.ok(sample.sourceLines.every((line, i, all) => line > 0 && (!i || line > all[i - 1])), sample.name);
    const parsed = parseAllowlist(text, { name: sample.name, resolveSpec: (name) => texts.get(name) });
    assert.deepEqual(parsed, sample.parsed, sample.name);
    results.set(sample.name, parsed);
  }
  for (const { name, includes, excludes } of samples.cases) {
    const parsed = results.get(name);
    assert.equal(parsed.unknown, false, name);
    for (const item of includes) assert.ok(parsed.paths.includes(item), name + ' missing ' + item);
    for (const item of excludes) assert.ok(!parsed.paths.includes(item), name + ' wrongly includes ' + item);
  }
  assert.equal(results.get('INFRA_OVERLAP.md').unknown, true);
  assert.deepEqual(results.get('XB5F.md').inherited, ['XB5.md']);
});

test('original names, case table and substantive assertion source lines remain present', () => {
  const source = fs.readFileSync(path.join(root, 'phaseD/tests/overlap.test.mjs'), 'utf8');
  const table = source.slice(source.indexOf('const cases = ['), source.indexOf('for (const [file, includes, excludes] of cases)'));
  assert.equal(sha256(table), inventory.casesSha256);
  // Only new explicit scratch-root operands and the requested bounded subprocess
  // options are removed for comparison. Expected values, operators, loops and
  // negative assertions retain the exact baseline source lines.
  const normalized = source
    .replaceAll(', { pd: PD }', '')
    .replaceAll(", timeout: 5000, killSignal: 'SIGKILL'", '');
  const hashes = normalized.split(/\r?\n/).filter((line) => line.includes('assert.')).map(sha256);
  for (const expected of inventory.assertionLines) {
    const i = hashes.indexOf(expected.sha256);
    assert.ok(i >= 0, 'baseline assertion line ' + expected.line + ' must remain');
    hashes.splice(i, 1);
  }
  assert.equal(inventory.testNameHashes.length, 68);
  assert.equal(inventory.assertionLines.length, 148);
});

for (const mode of ['absent', 'misleading']) test('complete original consumer with ' + mode + ' host archives and unrelated cwd', { timeout: 20000 }, async (t) => {
  const result = await runOriginal({ mode, signal: t.signal });
  t.diagnostic(JSON.stringify(summary(result)));
  assertComplete(result);
});

test('all 32 actual spec mutations fail their relevant original assertion and restore cleanly', { timeout: 100000 }, async (t) => {
  const before = await runOriginal({ mode: 'absent', signal: t.signal });
  t.diagnostic(JSON.stringify(summary(before)));
  assertComplete(before);
  for (const mutation of mutations) await t.test('permission contract: ' + mutation.name, { timeout: 15000 }, async (child) => {
    const result = await runOriginal({ mode: 'misleading', mutation, signal: child.signal });
    child.diagnostic(JSON.stringify(summary(result)));
    assertComplete(result, { green: false });
    assert.ok(result.tap.rows.some((row) => !row.ok && row.name === mutation.expectedTest), mutation.name + ' must fail in the complete original consumer');
    assert.ok(result.stdout.includes(mutation.name));
    assert.equal(result.consumerSha256, before.consumerSha256, 'mutation changes data only');
    const original = samples.samples.find((x) => x.name === mutation.name);
    assert.equal(sha256(fs.readFileSync(path.join(fixtures, 'samples', mutation.name))), original.excerptSha256);
  });
  const after = await runOriginal({ mode: 'misleading', signal: t.signal });
  t.diagnostic(JSON.stringify(summary(after)));
  assertComplete(after);
  assert.equal(after.consumerSha256, before.consumerSha256);
});

test('missing and inherited-missing inputs fail explicitly in the complete original consumer', { timeout: 30000 }, async (t) => {
  for (const [omit, expected] of [['A1.md', 'real spec: A1.md'], ['XB5.md', 'real spec: XB5F.md']]) {
    const result = await runOriginal({ mode: 'absent', omit, signal: t.signal });
    t.diagnostic(JSON.stringify(summary(result)));
    assertComplete(result, { green: false });
    assert.ok(result.tap.rows.some((row) => !row.ok && row.name === expected));
    assert.match(result.stdout, /ENOENT/);
    assert.ok(result.stdout.includes(omit));
  }
  assert.equal(parseAllowlist(undefined).unknown, true);
  assert.equal(parseAllowlist('Allowlist as in MISSING.md', { resolveSpec: () => null }).unknown, true);
});

test('deadline and abort reap owned descendants and close supervisor handles', { timeout: 10000 }, async (t) => {
  const program = "const {spawn}=require('node:child_process'); spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{stdio:'ignore'}); console.log('NX87 cleanup probe'); setInterval(()=>{},1000);";
  for (const mode of ['deadline', 'abort']) {
    const ownedRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'nx87-cleanup-'));
    const controller = new AbortController();
    let timer;
    try {
      if (mode === 'abort') timer = setTimeout(() => controller.abort(), 300);
      const result = await measured(process.execPath, ['-e', program], {
        cwd: ownedRoot, env: process.env, ownedRoot,
        deadlineMs: mode === 'deadline' ? 300 : 3000, signal: controller.signal,
      });
      t.diagnostic(JSON.stringify({ mode, ...result }));
      assert.equal(result.requested, mode === 'deadline' ? 'deadline' : 'signal:SIGTERM');
      assert.match(result.stdout, /NX87 cleanup probe/);
      assert.ok(result.observedProcesses.length >= 2, 'probe must observe its descendant');
      assert.ok(result.reaped.length >= 2, 'subreaper must reap the probe and its descendant');
      assert.deepEqual(result.remainingProcesses, []);
    } finally {
      clearTimeout(timer);
      fs.rmSync(ownedRoot, { recursive: true, force: true });
      assert.equal(fs.existsSync(ownedRoot), false);
    }
  }
});
