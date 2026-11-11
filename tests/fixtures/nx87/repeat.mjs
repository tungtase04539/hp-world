import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  root, fixtures, inventory, mutations, runOriginal, runRegression,
  assertComplete, summary, sha256,
} from './harness.mjs';

const args = process.argv.slice(2);
assert.equal(args.length, 4, 'usage: repeat.mjs --runs 20 --out /external/results.json');
assert.equal(args[0], '--runs');
assert.equal(args[2], '--out');
const runs = Number(args[1]), output = path.resolve(args[3]);
assert.ok(Number.isInteger(runs) && runs >= 20, 'at least 20 fresh-process runs are required');
assert.ok(!output.startsWith(path.resolve(root) + path.sep), 'evidence belongs outside Git');
fs.mkdirSync(path.dirname(output), { recursive: true });

const sources = [
  'phaseD/tests/overlap.test.mjs', 'phaseD/overlap.mjs', 'phaseD/env.mjs',
  'tests/nx87_overlap_fixture_contract.test.mjs',
  ...fs.readdirSync(fixtures).filter((f) => fs.statSync(path.join(fixtures, f)).isFile()).map((f) => 'tests/fixtures/nx87/' + f),
  ...fs.readdirSync(path.join(fixtures, 'samples')).map((f) => 'tests/fixtures/nx87/samples/' + f),
].sort();
const fingerprints = Object.fromEntries(sources.map((f) => [f, sha256(fs.readFileSync(path.join(root, f)))]));
const state = {
  node: process.version, requestedRunsPerFile: runs, startedUtc: new Date().toISOString(),
  fingerprint: fingerprints, records: [], complete: false, ok: false,
  limits: {
    concurrency: 1, childDeadlineMs: 120000, consumerDeadlineMs: 10000,
    measurement: 'Linux subreaper wait4 resources plus 25ms sampled descendant RSS. Sampling can miss short-lived peaks; wait4 maximum is not a simultaneous sum. All stdout, stderr and read-guard traces are retained by evidence path.',
  },
};
const save = () => fs.writeFileSync(output, JSON.stringify(state, null, 2) + '\n');
save();
let aborted = false;
const controller = new AbortController();
const abort = () => { aborted = true; controller.abort(); save(); };
process.on('SIGTERM', abort);
process.on('SIGINT', abort);
const started = performance.now();
const oldEvidence = process.env.NX87_EVIDENCE_DIR;
try {
  for (let iteration = 1; iteration <= runs && !aborted; iteration++) {
    const mode = iteration % 2 ? 'absent' : 'misleading';
    for (const kind of ['original', 'regression']) {
      if (aborted) break;
      const label = kind + '-' + String(iteration).padStart(2, '0') + '-' + mode;
      process.env.NX87_EVIDENCE_DIR = path.join(path.dirname(output), 'repeat-children', label);
      let result;
      try {
        result = kind === 'original'
          ? await runOriginal({ mode, signal: controller.signal })
          : await runRegression({ mode, signal: controller.signal });
        if (kind === 'original') assertComplete(result);
        else {
          assert.equal(result.exitCode, 0, result.stdout + result.stderr);
          assert.equal(result.signal, null);
          assert.equal(result.requested, null);
          assert.equal(result.watchdog, false);
          assert.equal(result.tap.tests, 39);
          assert.equal(result.tap.pass, 39);
          assert.equal(result.tap.fail, 0);
          assert.equal(result.tap.skipped, 0);
          assert.equal(result.tap.todo, 0);
          assert.equal(result.tap.rows.length, 39);
          assert.ok(result.tap.rows.every((row) => row.ok));
          for (const { name } of mutations) assert.ok(result.tap.rows.some((row) => row.name === 'permission contract: ' + name));
          for (const archiveMode of ['absent', 'misleading']) assert.ok(result.tap.rows.some((row) => row.name === 'complete original consumer with ' + archiveMode + ' host archives and unrelated cwd'));
          assert.equal(result.ownedRootRemoved, true);
          assert.deepEqual(result.scratchRemainder, []);
          assert.deepEqual(result.remainingProcesses, []);
        }
        for (const [file, hash] of Object.entries(fingerprints)) assert.equal(sha256(fs.readFileSync(path.join(root, file))), hash, 'sources must not change during a determinism run: ' + file);
        state.records.push({ kind, iteration, mode, ok: true, ...summary(result) });
      } catch (error) {
        state.records.push({ kind, iteration, mode, ok: false, ...(result ? summary(result) : {}), error: error.stack });
      }
      state.durationMs = performance.now() - started;
      save();
      console.log(label + ' ' + (state.records.at(-1).ok ? 'PASS' : 'FAIL'));
    }
  }
} finally {
  if (oldEvidence === undefined) delete process.env.NX87_EVIDENCE_DIR;
  else process.env.NX87_EVIDENCE_DIR = oldEvidence;
  process.removeListener('SIGTERM', abort);
  process.removeListener('SIGINT', abort);
  state.finishedUtc = new Date().toISOString();
  state.durationMs = performance.now() - started;
  state.counts = Object.fromEntries(['original', 'regression'].map((kind) => {
    const rows = state.records.filter((x) => x.kind === kind);
    return [kind, { attempted: rows.length, pass: rows.filter((x) => x.ok).length, fail: rows.filter((x) => !x.ok).length }];
  }));
  state.complete = !aborted && state.records.length === runs * 2;
  state.ok = state.complete && state.records.every((x) => x.ok);
  save();
}
assert.equal(inventory.testNameHashes.length, 68);
if (!state.ok) process.exitCode = 1;
