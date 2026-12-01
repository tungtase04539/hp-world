import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ORIGINAL, ORACLE_NAME, REGRESSION_NAMES, runFile, requireComplete, cleanEnvironment,
} from './fixtures/nx81/g5e_authority.mjs';

const report = (t, result) => t.diagnostic(JSON.stringify({
  file: result.file, label: result.label, code: result.code, signal: result.signal,
  durationMs: result.durationMs, inventory: result.inventory, events: result.events,
  pids: result.pids, treeRssPeak: result.treeRssPeak, cgroupCurrentPeak: result.cgroupCurrentPeak,
  forcedCleanup: result.forcedCleanup, leaks: result.leaks, evidence: result.evidence,
}));

function rejected(result) {
  assert.equal(result.file, ORIGINAL);
  assert.equal(result.timedOut, false, 'a deadline is not the expected negative control');
  assert.equal(result.forcedCleanup, false, 'negative control must close and reap itself');
  assert.deepEqual(result.leaks, []);
  assert.throws(() => requireComplete(result, [ORACLE_NAME]), { name: 'AssertionError' });
}

test(REGRESSION_NAMES[0], { timeout: 270000 }, async t => {
  const cancelled = await runFile({ cancelAtAllocation: true, label: 'controlled-cancellation' });
  report(t, cancelled);
  assert.ok(cancelled.cancellation, 'observe the real worker and its live allocation before cancellation');
  assert.equal(cancelled.cancellation.barrier, 'original oracle started; worker RSS >= 256 MiB');
  assert.equal(cancelled.code, 1);
  assert.equal(cancelled.signal, null);
  assert.match(cancelled.stdout, /signal: 'SIGTERM'/);
  rejected(cancelled);

  const poison = { NODE_TEST_CONTEXT: 'invalid-inherited-context', NODE_TEST_NAME_PATTERN: '^nothing$',
    NODE_TEST_SKIP_PATTERN: '.*', NODE_OPTIONS: '--test-name-pattern=^nothing$', TEST_FILTER: '^nothing$' };
  const sanitized = cleanEnvironment(poison);
  assert.deepEqual(sanitized, {});
  const complete = await runFile({ label: 'complete-after-cancel', extraEnv: poison });
  report(t, complete);
  requireComplete(complete, [ORACLE_NAME]);
  const started = complete.workers.filter(event => event.event === 'test-start' && event.name === ORACLE_NAME);
  const ended = complete.workers.filter(event => event.event === 'test-end' && event.name === ORACLE_NAME);
  assert.equal(started.length, 1);
  assert.equal(ended.length, 1);
  assert.notEqual(started[0].pid, cancelled.cancellation.pid, 'second invocation uses a fresh worker');
  const ready = complete.workers.find(event => event.event === 'preload' && event.pid === started[0].pid);
  assert.equal(ready.context, 'child-v8');
  assert.equal(ready.execArgv.some(arg => /test-(?:name-pattern|skip-pattern|only|shard)/.test(arg)), false);
  assert.ok(complete.workers.some(event => event.event === 'exit' && event.pid === started[0].pid && event.code === 0));
});

test(REGRESSION_NAMES[1], { timeout: 240000 }, async t => {
  const result = await runFile({ mode: 'assertion' });
  report(t, result);
  rejected(result);
  assert.equal(result.code, 1);
  assert.ok(result.inventory.passedNames.includes(ORACLE_NAME), 'the complete original passes before the added negative assertion');
  assert.match(result.stdout, /NX81 negative control: completed authority inventory must fail this assertion/);
  assert.ok(result.workers.some(event => event.event === 'negative-assertion' && event.ended.includes(ORACLE_NAME)));
});

test(REGRESSION_NAMES[2], { timeout: 240000 }, async t => {
  const result = await runFile({ mode: 'early-exit' });
  report(t, result);
  rejected(result);
  assert.equal(result.code, 1);
  assert.match(result.stdout, /exitCode: 23/);
  assert.equal(result.workers.some(event => event.event === 'test-start' && event.name === ORACLE_NAME), false);
  assert.ok(result.workers.some(event => event.event === 'before'));
});

test(REGRESSION_NAMES[3], { timeout: 240000 }, async t => {
  const result = await runFile({ mode: 'empty-exit' });
  report(t, result);
  rejected(result);
  assert.equal(result.inventory.passedNames.includes(ORACLE_NAME), false);
  assert.ok(result.workers.some(event => event.event === 'exit' && event.code === 0));
  assert.equal(result.workers.some(event => event.event === 'test-start' && event.name === ORACLE_NAME), false);
});

test(REGRESSION_NAMES[4], { timeout: 240000 }, async t => {
  const result = await runFile({ mode: 'late-exit' });
  report(t, result);
  rejected(result);
  assert.equal(result.code, 1);
  assert.ok(result.inventory.passedNames.includes(ORACLE_NAME), 'the original oracle result must arrive before late failure');
  assert.match(result.stdout, /exitCode: 23/);
  assert.ok(result.workers.some(event => event.event === 'late-nonzero' && event.ended.includes(ORACLE_NAME)));
  assert.ok(result.workers.some(event => event.event === 'exit' && event.code === 23));
});
