#!/usr/bin/env node
// One complete fresh original is credited from each regression invocation.
// Negative-control invocations never count toward successful original runs.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import {
  ROOT, ORIGINAL, ORACLE, ORACLE_NAME, REGRESSION, REGRESSION_NAMES,
  runFile, requireComplete, beginContender, cgroup, parentAborted,
} from './g5e_authority.mjs';

const option = name => {
  const at = process.argv.indexOf(name);
  assert.ok(at >= 0 && process.argv[at + 1], 'required option ' + name);
  return process.argv[at + 1];
};
const isolated = Number(option('--isolated')), contended = Number(option('--contended'));
assert.equal(isolated, 10, 'the required matrix has ten isolated runs');
assert.equal(contended, 10, 'the required matrix has ten contention runs');
const out = path.resolve(option('--out'));
assert.equal(out.startsWith(ROOT), false, 'raw evidence must stay outside the repository');
fs.mkdirSync(path.dirname(out), { recursive: true });
const runRoot = path.join(path.dirname(out), 'matrix');
assert.equal(fs.existsSync(runRoot), false, 'do not merge revisions or retry an existing matrix');
fs.mkdirSync(runRoot);
const fixtureDir = 'tests/v2/fixtures/nx81';
const files = [ORIGINAL, REGRESSION, ORACLE,
  ...fs.readdirSync(path.join(ROOT, fixtureDir)).filter(name => name.endsWith('.mjs')).sort().map(name => fixtureDir + '/' + name)];
const hashes = () => Object.fromEntries(files.map(file => [file,
  createHash('sha256').update(fs.readFileSync(path.join(ROOT, file))).digest('hex')]));
const frozen = hashes();
const digest = createHash('sha256').update(JSON.stringify(frozen)).digest('hex');
const data = { frozenAt: new Date().toISOString(), digest, hashes: frozen, node: process.version,
  required: { [ORIGINAL]: { isolated, contended }, [REGRESSION]: { isolated, contended } },
  contention: 'one 16 MiB owned IPC-barrier fixture plus one heavy consumer at a time',
  cgroupBefore: cgroup(), rows: [], complete: false };
fs.writeFileSync(path.join(path.dirname(out), 'frozen.json'), JSON.stringify(data, null, 2) + '\n');
const persist = () => fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
persist();

function readResults(dir) {
  const rows = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) rows.push(...readResults(file));
    else if (entry.name === 'result.json') rows.push(JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return rows;
}

matrix: for (const [mode, count] of [['isolated', isolated], ['contended', contended]]) {
  for (let iteration = 1; iteration <= count; iteration++) {
    assert.deepEqual(hashes(), frozen, 'frozen source bytes changed; discard this matrix');
    const dir = path.join(runRoot, mode + '-' + String(iteration).padStart(2, '0'));
    fs.mkdirSync(dir);
    let barrier, release, regression, original, failure = null;
    const before = cgroup(), started = performance.now();
    try {
      if (mode === 'contended') barrier = await beginContender();
      regression = await runFile({ file: REGRESSION, label: mode + '-' + iteration,
        evidenceDir: dir, extraEnv: { NX81_EVIDENCE_DIR: dir }, observe: false, deadlineMs: 300000 });
      requireComplete(regression, REGRESSION_NAMES);
      const candidates = readResults(dir).filter(result => result.file === ORIGINAL && result.label === 'complete-after-cancel');
      assert.equal(candidates.length, 1, 'one complete original per regression');
      [original] = candidates;
      requireComplete(original, [ORACLE_NAME]);
      assert.deepEqual(hashes(), frozen, 'source changed during a matrix row');
    } catch (error) { failure = String(error.stack || error); }
    finally {
      if (barrier) {
        try { release = await barrier.release(); }
        catch (error) { failure = (failure || '') + '\n' + String(error.stack || error); }
      }
    }
    const credit = result => result ? { file: result.file, command: result.command, code: result.code,
      signal: result.signal, durationMs: result.durationMs, inventory: result.inventory,
      pids: result.pids, events: result.events, evidence: result.evidence,
      scratch: result.scratch, forcedCleanup: result.forcedCleanup, leaks: result.leaks,
      treeRssPeak: result.treeRssPeak, cgroupCurrentPeak: result.cgroupCurrentPeak } : null;
    data.rows.push({ mode, iteration, digest, durationMs: performance.now() - started,
      pass: !failure, failure, regression: credit(regression), original: credit(original),
      barrier: barrier ? { pid: barrier.pid, ready: barrier.ready, command: barrier.command, release } : null,
      cgroupBefore: before, cgroupAfter: cgroup() });
    persist();
    console.log(JSON.stringify({ mode, iteration, digest, pass: !failure,
      originalTests: original?.inventory.tests, regressionTests: regression?.inventory.tests,
      durationMs: data.rows.at(-1).durationMs, failure }));
    if (parentAborted()) break matrix;
  }
}
data.cgroupAfter = cgroup();
data.complete = data.rows.length === isolated + contended;
data.counts = Object.fromEntries([ORIGINAL, REGRESSION].map(file => [file,
  Object.fromEntries(['isolated', 'contended'].map(mode => [mode,
    data.rows.filter(row => row.mode === mode && row.pass && (file === ORIGINAL ? row.original : row.regression)).length]))]));
persist();
assert.equal(data.complete, true);
assert.equal(data.rows.filter(row => !row.pass).length, 0, 'all matrix rows must pass without retries');
for (const counts of Object.values(data.counts)) assert.deepEqual(counts, { isolated: 10, contended: 10 });
