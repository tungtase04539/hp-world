import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {
  FLEET_BOUNDARY_PARITY_VERSION, checkFleetBoundaryTrace,
} from '../../tools/qa/fleet_boundary_parity.mjs';

const exec = promisify(execFile);
const root = fileURLToPath(new URL('../../', import.meta.url));
// execFile's rejection keeps stdout/stderr as properties, which Node's test
// reporter otherwise omits. Await close and include the actual status/output.
async function auditChild(args, options) {
  try { return await exec(process.execPath, args, {cwd: root, ...options}); }
  catch (error) {
    assert.fail('NX162 child failure ' + JSON.stringify({exitCode: error.code ?? null,
      signal: error.signal ?? null, killed: error.killed ?? false,
      stdout: error.stdout ?? '', stderr: error.stderr ?? '', message: error.message}));
  }
}

test('NX191 NX162 failed child reports stdout, stderr and exit code', {timeout: 5000}, async () => {
  await assert.rejects(auditChild(['--input-type=module', '-e',
    "console.log('NX191 stdout'); console.error('NX191 stderr'); process.exitCode = 7;"],
  {timeout: 3000, killSignal: 'SIGKILL'}), error => {
    const detail = JSON.parse(error.message.slice('NX162 child failure '.length));
    assert.equal(detail.exitCode, 7);
    assert.equal(detail.stdout, 'NX191 stdout\n');
    assert.equal(detail.stderr, 'NX191 stderr\n');
    assert.equal(detail.signal, null);
    return true;
  });
});

test('NX162 audit contract is import-safe and validates real solo/PGlite evidence', {timeout: 110_000}, async t => {
  assert.equal(FLEET_BOUNDARY_PARITY_VERSION, 'fleet-boundary-parity/1');
  const parent = process.env.NX162_EVIDENCE_ROOT ?? os.tmpdir();
  await fs.mkdir(parent, {recursive: true});
  const owned = await fs.mkdtemp(path.join(parent, 'nx162-test-'));
  try {
    const imported = await auditChild(['--input-type=module', '-e',
      "await import('./tools/qa/fleet_boundary_parity.mjs');"], {timeout: 5000, killSignal: 'SIGKILL'});
    assert.equal(imported.stdout, '', 'import must not run the CLI or print a verdict');
    assert.deepEqual(await fs.readdir(owned), [], 'import must not create evidence');
    const source = `
      import {runFleetBoundaryAudit} from './tools/qa/fleet_boundary_parity.mjs';
      const result = await runFleetBoundaryAudit({out: process.argv[1],
        scenarioIds: ['fractional', 'expiry', 'wallet-refusal'], deadlineMs: 80000});
      console.log(JSON.stringify({exitCode: result.exitCode}));
    `;
    // 5 s import + 90 s child leaves 15 s for assertions and scratch removal
    // inside the unchanged 110 s parent; the audit owns 80 s inside the child.
    t.diagnostic(JSON.stringify({parentMs: 110000, importMs: 5000, childMs: 90000, auditMs: 80000, marginMs: 15000}));
    const child = await auditChild(['--input-type=module', '-e', source, owned], {
      cwd: root, timeout: 90_000, killSignal: 'SIGKILL', maxBuffer: 1024 * 1024,
    });
    t.diagnostic(child.stdout.trim());
    const trace = JSON.parse(await fs.readFile(path.join(owned, 'trace.json'), 'utf8'));
    assert.equal(trace.scenarios.length, 3, 'only three real scenarios belong in Node tests');
    assert.ok(trace.scenarios.every(s => s.status === 'MEASURED'), 'PGlite may not be skipped');
    const checked = checkFleetBoundaryTrace(trace);
    assert.equal(checked.valid, true, JSON.stringify(checked.errors));
    assert.deepEqual(checked.mismatches, trace.mismatches, 'offline verdict reproduces every measured mismatch');
    assert.equal(checked.exitCode, trace.exitCode);
    assert.ok(trace.comparisons.some(c => c.axis === 'A'));
    assert.ok(trace.comparisons.some(c => c.axis === 'B'));
    assert.ok(trace.comparisons.some(c => c.axis === 'C'));

    const wrongRemainder = structuredClone(trace);
    wrongRemainder.scenarios[0].runs.solo.long.checkpoints.at(-1).state.remainder++;
    const remainderCheck = checkFleetBoundaryTrace(wrongRemainder);
    assert.equal(remainderCheck.exitCode, 1, 'exact remainder corruption must fail');
    assert.ok(remainderCheck.mismatches.some(m => m.path === 'remainder' && m.left === 'solo.long'), 'report the corrupted remainder even if game parity already fails');

    const missingBoundary = structuredClone(trace);
    missingBoundary.scenarios[1].oracle.boundaries.pop();
    assert.notEqual(checkFleetBoundaryTrace(missingBoundary).exitCode, 0, 'omitted boundary must fail');

    const missingCheckpoint = structuredClone(trace);
    missingCheckpoint.scenarios[0].runs.online.split.checkpoints.pop();
    assert.ok(checkFleetBoundaryTrace(missingCheckpoint).mismatches.some(m => m.code === 'missing_checkpoint'), 'omitted checkpoint must be diagnosed');

    const duplicate = structuredClone(trace);
    duplicate.scenarios.push(structuredClone(duplicate.scenarios[0]));
    assert.equal(checkFleetBoundaryTrace(duplicate).exitCode, 2, 'duplicate scenario is malformed');

    const duplicateCheckpoint = structuredClone(trace);
    duplicateCheckpoint.scenarios[0].runs.solo.long.checkpoints.push(structuredClone(duplicateCheckpoint.scenarios[0].runs.solo.long.checkpoints[0]));
    assert.equal(checkFleetBoundaryTrace(duplicateCheckpoint).exitCode, 2, 'duplicate checkpoint is malformed');

    const malformed = structuredClone(trace);
    malformed.scenarios[0].runs.solo.long.checkpoints[0].state.wallet = '0';
    assert.equal(checkFleetBoundaryTrace(malformed).exitCode, 2, 'money must be a safe integer');

    const badSource = structuredClone(trace);
    badSource.scenarios[0].runs.solo.long.checkpoints.at(-1).credits[0].source = 123;
    assert.equal(checkFleetBoundaryTrace(badSource).exitCode, 2, 'receipt identities must be well formed');

    const badExpiry = structuredClone(trace);
    badExpiry.scenarios[0].runs.online.long.checkpoints.at(-1).raw.vehicles[0].driver_until = 'invalid-clock';
    assert.equal(checkFleetBoundaryTrace(badExpiry).exitCode, 2, 'malformed SQL clocks must not normalize to null');

    const dropped = structuredClone(trace);
    const checkpoints = dropped.scenarios[0].runs.solo.long.checkpoints;
    const last = checkpoints.at(-1);
    const interval = last.credits.find(row => row.bucket === 'fleet' && row.applied > 0);
    assert.ok(interval, 'negative control needs a real credited interval');
    last.credits = last.credits.filter(row => row.key !== interval.key);
    const rejected = checkFleetBoundaryTrace(dropped);
    assert.equal(rejected.exitCode, 1);
    assert.ok(rejected.mismatches.some(m => /missing_money|receipt|checkpoint/.test(m.code)), JSON.stringify(rejected));

    const requested = structuredClone(trace);
    const point = requested.scenarios[0].runs.solo.long.checkpoints.find(c => c.credits.some(r => r.key === interval.key));
    const document = JSON.parse(point.raw.serialized);
    document.data['v2.passive'].credits[interval.key].requested++;
    point.raw.serialized = JSON.stringify(document);
    point.credits.find(r => r.key === interval.key).requested++;
    assert.ok(checkFleetBoundaryTrace(requested).mismatches.some(m => m.code === 'requested_credit_mismatch'), 'requested credit is checked separately from applied money');

    const missingGuard = structuredClone(trace);
    delete missingGuard.scenarios[0].runs.solo.long.checkpoints.at(-1).guard;
    assert.equal(checkFleetBoundaryTrace(missingGuard).exitCode, 2, 'rollback/replay/observation guard coverage is mandatory');

    const omitted = structuredClone(trace);
    omitted.scenarios.pop();
    assert.equal(checkFleetBoundaryTrace(omitted).exitCode, 2, 'declared scenario coverage is mandatory');
    assert.equal(checkFleetBoundaryTrace(null).exitCode, 2);
  } finally {
    await fs.rm(owned, {recursive: true, force: true});
  }
});
