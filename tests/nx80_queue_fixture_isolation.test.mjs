import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import queueSchedule from './fixtures/nx80/ld_queue_server.json' with { type: 'json' };
import frontageSchedule from './fixtures/nx80/ld_queue_frontage.json' with { type: 'json' };
import { runFile, assertPassed, inventory, outputRoot, deadline } from './fixtures/nx80/runner.mjs';
import { processTree, cgroup, until, childEnv } from './fixtures/nx80/runner.mjs';
import { fixtureMemory } from './fixtures/nx80/memory.mjs';

async function withOutput(action) {
  const out = outputRoot();
  const result = await action(out);
  // Expected negative controls are evidence only if their enclosing test fails.
  fs.rmSync(out, { recursive: true, force: true });
  return result;
}

async function assertStopped(result, { interrupted = false } = {}) {
  const boot = result.trace.find(e => e.event === 'boot-ready');
  assert.ok(boot, 'real helper reached readiness');
  assert.equal(boot.driver, 'pglite');
  assert.equal(boot.directory, 'memory');
  assert.deepEqual(boot.counts, { accounts: 0, clubs: 0 });
  assert.equal(boot.previousIdentity.identity, null);
  assert.equal(boot.queue.reserved, 0);
  assert.equal(boot.queue.queued, 0);
  assert.ok(boot.ports.game > 0 && boot.ports.admin > 0);
  assert.notEqual(boot.ports.game, boot.ports.admin);
  const start = result.trace.find(e => e.event === 'stop-start');
  const end = result.trace.find(e => e.event === 'stop-complete');
  assert.ok(start && end, 'stop started and completed');
  assert.equal(end.connections, 0);
  assert.equal(end.timers, 0);
  assert.equal(end.sessionsStopped, true);
  assert.ok(end.clients.every(c => c.readyState === 3 && c.closed), 'all actual client close events completed');
  assert.ok(result.lifecycle.some(e => e.event === 'close'), 'child close reaped');
  for (const port of Object.values(boot.ports)) {
    await deadline(new Promise((resolve, reject) => {
      const socket = net.connect({ host: '127.0.0.1', port });
      socket.once('connect', () => { socket.destroy(); reject(new Error(`old port ${port} still listens`)); });
      socket.once('error', error => error.code === 'ECONNREFUSED' ? resolve() : reject(error));
      socket.setTimeout(1000, () => { socket.destroy(); reject(new Error('old port probe timed out')); });
    }), 'old listener closed', 2000);
  }
  if (interrupted) assert.ok(start.clients.length > 0, 'interruption happened after real client creation');
  return { boot, start, end };
}
async function interruptThenFresh(file, phase) {
  return withOutput(async out => {
    const broken = await runFile(file, { out, label: 'interrupted', extraEnv: { NX80_INTERRUPT: phase } });
    const fresh = await runFile(file, { out, label: 'fresh' });
    assertPassed(fresh);
    assert.equal(broken.exit, 1, 'setup exception is a real failing child');
    assert.equal(broken.signal, null);
    assert.equal(broken.timedOut, false);
    assert.deepEqual(broken.errors, ['child exit/signal', 'incomplete/failing TAP counts', 'failing/skipped TAP', 'incomplete worker results'], 'only the expected setup exception may fail the child');
    assert.deepEqual(broken.forced, []);
    const failures = broken.events.filter(e => e.type === 'test:fail');
    assert.ok(failures.some(e => JSON.stringify(e).includes(`NX80_SETUP_INTERRUPTED_${phase}`)), 'setup exception remains visible');
    assert.deepEqual(broken.names, inventory[file], 'interrupted consumer kept full named inventory');
    assert.equal(broken.counts.tests, 1);
    assert.equal(broken.counts.fail, 1);
    assert.equal(broken.counts.skipped, 0);
    const old = await assertStopped(broken, { interrupted: true });
    const next = await assertStopped(fresh);
    assert.notEqual(next.boot.dbIdentity.id, old.boot.dbIdentity.id, 'fresh disposable database identity');
    assert.deepEqual(next.boot.counts, { accounts: 0, clubs: 0 }, 'no inherited account or lease rows');
    assert.ok(old.end.clients.every(c => c.readyState === 3 && c.closed), 'interrupted setup leaves no socket after completed stop');
  });
}

test('queue consumer cleans interrupted client setup and runs a fresh fixture', async () => {
  await interruptThenFresh(queueSchedule.file, queueSchedule.interrupt);
});

test('frontage consumer cleans interrupted lease setup and runs a fresh fixture', async () => {
  await interruptThenFresh(frontageSchedule.file, frontageSchedule.interrupt);
});

test('owned runner rejects substantive assertion, early exit, absent result and late nonzero exit', async () => {
  await withOutput(async out => {
    for (const mode of ['assertion', 'early-exit', 'without-result', 'late-nonzero']) {
      const result = await runFile('tests/fixtures/nx80/negative-child.mjs', { out, label: mode, extraEnv: { NX80_NEGATIVE: mode }, expected: ['NX80 child assertion control'], timeoutMs: 10000 });
      assert.equal(result.ok, false, mode);
      assert.throws(() => assertPassed(result), mode);
      assert.equal(result.timedOut, false, mode);
      assert.deepEqual(result.forced, [], mode);
      assert.equal(result.classification, 'assertion', mode);
      assert.deepEqual(result.diagnostics.tapTail, fs.readFileSync(result.paths.tap, 'utf8').trimEnd().split('\n').slice(-60), 'exact final 60 TAP lines');
      if (mode === 'assertion') assert.ok(result.events.some(e => e.type === 'test:fail' && JSON.stringify(e).includes('NX80 substantive assertion')));
      if (mode === 'late-nonzero') assert.ok(result.exit !== 0 && result.events.some(e => e.type === 'test:pass' && e.data.name === 'NX80 child assertion control'));
      assert.ok(result.lifecycle.some(e => e.event === 'close'), mode);
    }
  });
});

test('real disposable frontage service preserves owner refusal and exact lease expiry', async () => {
  const result = await runFile('tests/fixtures/nx80/expiry.mjs', { out: outputRoot(), label: 'expiry', expected: ['fixture-local lease clock preserves exact production boundaries'] });
  assertPassed(result);
});

test('killed fresh queue child reports resource diagnostics, reaps descendants and permits the next fresh fixture', async () => {
  await withOutput(async out => {
    const killed = await runFile(queueSchedule.file, { out, label: 'killed-fresh', extraEnv: { NX80_NEGATIVE: 'resource-kill' } });
    // Run the next real consumer even when the preceding diagnostic is wrong.
    const fresh = await runFile(queueSchedule.file, { out, label: 'after-kill' });
    assert.ok(killed.trace.some(e => e.event === 'boot-ready'), 'kill follows actual server readiness');
    const control = killed.trace.find(e => e.event === 'kill-ready');
    assert.ok(control?.descendant > 0, 'owned descendant reached the fault barrier');
    assert.equal(killed.classification, 'resource_kill', 'SIGKILL has a specific failure classification');
    assert.equal(killed.timedOut, false);
    assert.equal(killed.cancelled, false);
    assert.equal(killed.diagnostics.signal, 'SIGKILL');
    assert.ok(killed.diagnostics.failingSubtests.includes(inventory[queueSchedule.file][0]));
    assert.ok(killed.diagnostics.tapTail.length > 0 && killed.diagnostics.tapTail.length <= 60);
    assert.ok(killed.diagnostics.tapTail.some(line => line.includes('NX80_RESOURCE_KILL')));
    assert.ok(killed.diagnostics.rssPeak > 0);
    if (process.platform === 'darwin') {
      assert.equal(killed.memoryEvidence, 'unavailable-on-darwin');
      assert.equal(killed.memoryEventsDelta, null);
      assert.equal(killed.memoryCurrentPeak, null);
      for (const field of ['memory.current', 'memory.peak', 'memory.max', 'memory.events']) {
        assert.equal(killed.cgroupBefore[field], null, field);
        assert.equal(killed.cgroupAfter[field], null, field);
      }
    }
    assert.throws(() => assertPassed(killed), error => {
      for (const text of ['resource_kill', inventory[queueSchedule.file][0], 'SIGKILL', 'peak RSS=', 'memory.events delta=', 'last 60 TAP lines:', 'NX80_RESOURCE_KILL']) assert.ok(error.message.includes(text), text);
      return true;
    });
    assert.ok(killed.ownedPids.includes(control.descendant), 'survivor ownership was observed');
    assert.deepEqual(killed.remainingAfterCleanup, [], 'no owned survivor after the killed leader');
    assert.equal(fs.existsSync(killed.scratch), false, 'failed run scratch removed');
    assert.ok(fs.existsSync(killed.paths.tap), 'failure evidence stays inside its unique root');
    assert.ok(killed.paths.tap.startsWith(killed.runRoot + path.sep));
    assertPassed(fresh);
    await assertStopped(fresh);
    assert.equal(fs.existsSync(fresh.runRoot), false, 'successful run root removed');
  });
});

test('concurrent runner invocations own separate evidence and temporary roots and remove successful output', async () => {
  const roots = [outputRoot(), outputRoot()];
  const results = await Promise.all(roots.map(out => runFile('tests/fixtures/nx80/negative-child.mjs', { out, label: 'same-label', expected: ['NX80 child assertion control'], timeoutMs: 10000 })));
  for (const result of results) {
    assertPassed(result);
    assert.equal(result.trace.find(e => e.event === 'process-start').tmpdir, result.scratch, 'child uses its own scratch');
    assert.notEqual(result.scratch, result.evidenceRoot);
    assert.equal(fs.existsSync(result.runRoot), false);
  }
  assert.notEqual(results[0].scratch, results[1].scratch);
  assert.notEqual(results[0].evidenceRoot, results[1].evidenceRoot);
  for (const out of roots) {
    if (process.env.NX80_EVIDENCE) assert.equal(path.dirname(out), process.env.NX80_EVIDENCE);
    else assert.equal(path.dirname(out), os.tmpdir(), 'no shared fixed-name evidence parent');
    assert.equal(fs.existsSync(out), false, 'empty owned output root removed');
  }
});

test('runner cancellation and deadline reap children and remove owned temporary output', async () => {
  await withOutput(async out => {
    const controller = new AbortController();
    const pending = runFile('tests/fixtures/nx80/negative-child.mjs', { out, label: 'cancel', extraEnv: { NX80_NEGATIVE: 'wait' }, expected: ['NX80 child assertion control'], timeoutMs: 10000, signal: controller.signal });
    let cancelled;
    try {
      await until(() => fs.readdirSync(out).some(name => {
        const trace = path.join(out, name, 'evidence', 'trace.jsonl');
        return fs.existsSync(trace) && fs.readFileSync(trace, 'utf8').includes('cancel-ready');
      }), 'child cancellation readiness', 10000);
    } finally {
      controller.abort();
      cancelled = await deadline(pending, 'cancelled child reaped', 10000);
    }
    assert.equal(cancelled.cancelled, true);
    assert.equal(cancelled.classification, 'timeout');
    assert.deepEqual(cancelled.remainingAfterCleanup, []);
    assert.equal(fs.existsSync(cancelled.runRoot), false, 'cancellation retains no run directory');
    const timed = await runFile('tests/fixtures/nx80/negative-child.mjs', { out, label: 'deadline', extraEnv: { NX80_NEGATIVE: 'wait' }, expected: ['NX80 child assertion control'], timeoutMs: 1000 });
    assert.equal(timed.timedOut, true);
    assert.equal(timed.classification, 'timeout');
    assert.deepEqual(timed.remainingAfterCleanup, []);
    assert.equal(fs.existsSync(timed.scratch), false);
  });
});

test('process evidence includes owned descendants and explicit darwin memory unavailability', async () => {
  const child = spawn(process.execPath, ['tests/fixtures/nx80/negative-child.mjs'], { env: childEnv({ NX80_NEGATIVE: 'owned-survivor' }), detached: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'] });
  const closed = new Promise(resolve => child.once('close', (exit, signal) => resolve({ exit, signal })));
  try {
    await deadline(new Promise((resolve, reject) => { child.once('message', resolve); child.once('error', reject); }), 'process evidence child readiness', 5000);
    const members = processTree(process.pid);
    assert.ok(Array.isArray(members), 'native process-tree evidence is available');
    const owned = members.find(p => p.pid === child.pid);
    assert.ok(owned && owned.parent === process.pid && owned.group === child.pid && owned.rss > 0 && owned.start && owned.state, 'complete descendant identity and RSS');
    const memory = cgroup();
    if (process.platform === 'darwin') {
      assert.equal(memory.memoryEvidence, 'unavailable-on-darwin');
      for (const field of ['memory.current', 'memory.peak', 'memory.max', 'memory.events']) assert.equal(memory[field], null, field);
    } else {
      for (const field of ['memory.current', 'memory.peak', 'memory.max', 'memory.events']) assert.ok(Object.hasOwn(memory, field), field);
    }
  } finally {
    child.kill('SIGKILL');
    await deadline(closed, 'process evidence child reap', 3000);
  }
  assert.ok(!processTree(process.pid).some(p => p.pid === child.pid), 'reaped descendant absent from native evidence');
});

 test('fixture memory sums owned RSS and admits cgroup accounting only for a sole tenant', () => {
  const members = [{ pid: 10, rss: 2048 }, { pid: 11, rss: 4096 }];
  assert.deepEqual(fixtureMemory(members, [10, 11], '9000'), { rss: 6144, cgroupShared: false, cgroupSoleTenantCurrent: 9000 });
  for (const pids of [[10, 11, 12], [], [0], null]) {
    assert.deepEqual(fixtureMemory(members, pids, String(8 * 1024 ** 3)), { rss: 6144, cgroupShared: true, cgroupSoleTenantCurrent: null });
  }
  assert.equal(fixtureMemory([{ pid: 10, rss: 6656 * 1024 * 1024 + 1 }], [10, 12], '0').rss, 6656 * 1024 * 1024 + 1, 'sharing cannot erase a real tree overbudget sample');
 });
