import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import queueSchedule from './fixtures/nx80/ld_queue_server.json' with { type: 'json' };
import frontageSchedule from './fixtures/nx80/ld_queue_frontage.json' with { type: 'json' };
import { runFile, assertPassed, inventory, outputRoot, deadline } from './fixtures/nx80/runner.mjs';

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
  const out = outputRoot();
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
}

test('queue consumer cleans interrupted client setup and runs a fresh fixture', async () => {
  await interruptThenFresh(queueSchedule.file, queueSchedule.interrupt);
});

test('frontage consumer cleans interrupted lease setup and runs a fresh fixture', async () => {
  await interruptThenFresh(frontageSchedule.file, frontageSchedule.interrupt);
});

test('owned runner rejects substantive assertion, early exit, absent result and late nonzero exit', async () => {
  const out = outputRoot();
  for (const mode of ['assertion', 'early-exit', 'without-result', 'late-nonzero']) {
    const result = await runFile('tests/fixtures/nx80/negative-child.mjs', { out, label: mode, extraEnv: { NX80_NEGATIVE: mode }, expected: ['NX80 child assertion control'], timeoutMs: 10000 });
    assert.equal(result.ok, false, mode);
    assert.throws(() => assertPassed(result), mode);
    assert.equal(result.timedOut, false, mode);
    assert.deepEqual(result.forced, [], mode);
    if (mode === 'assertion') assert.ok(result.events.some(e => e.type === 'test:fail' && JSON.stringify(e).includes('NX80 substantive assertion')));
    if (mode === 'late-nonzero') assert.ok(result.exit !== 0 && result.events.some(e => e.type === 'test:pass' && e.data.name === 'NX80 child assertion control'));
    assert.ok(result.lifecycle.some(e => e.event === 'close'), mode);
  }
});

test('real disposable frontage service preserves owner refusal and exact lease expiry', async () => {
  const result = await runFile('tests/fixtures/nx80/expiry.mjs', { out: outputRoot(), label: 'expiry', expected: ['fixture-local lease clock preserves exact production boundaries'] });
  assertPassed(result);
});
