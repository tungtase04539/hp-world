import test from 'node:test';
import assert from 'node:assert/strict';

// Written before the harness. The negative-control command deliberately asks
// this clean-run assertion to reject an injected fault on unchanged production.
const seed = 0x1405eed;
const options = { seed, evidenceDir: process.env.NX140_EVIDENCE_DIR };

test('NX140 observes a swallowed synchronous handler throw', { timeout: 90000 }, async () => {
  const { runGatewaySequenceFuzz } = await import('./helpers/nx140_seq_fuzz.mjs');
  const r = await runGatewaySequenceFuzz({ ...options, inject: 'throw' });
  assert.equal(r.ok, false);
  assert.equal(r.child.exitCode, 1);
  assert.equal(r.child.signal, null);
  assert.equal(r.faults.handlerThrows, 1);
  assert.equal(r.faults.unhandledRejections, 0);
  assert.ok(r.faults.markers.includes('NX140_INJECTED_THROW'));
  assert.equal(r.minimizedReplay.verified, true);
  assert.equal(r.minimizedReplay.frames.length, 1);
  assert.equal(r.cleanup.dbClosed, true);
  assert.equal(r.cleanup.connections, 0);
});

test('NX140 observes an asynchronous handler rejection', { timeout: 90000 }, async () => {
  const { runGatewaySequenceFuzz } = await import('./helpers/nx140_seq_fuzz.mjs');
  const r = await runGatewaySequenceFuzz({ ...options, inject: 'reject' });
  assert.equal(r.ok, false);
  assert.equal(r.child.exitCode, 1);
  assert.equal(r.child.signal, null);
  assert.equal(r.faults.handlerThrows, 0);
  assert.equal(r.faults.unhandledRejections, 1);
  assert.ok(r.faults.markers.includes('NX140_INJECTED_REJECTION'));
  assert.equal(r.minimizedReplay.verified, true);
  assert.equal(r.minimizedReplay.frames.length, 1);
  assert.equal(r.cleanup.dbClosed, true);
  assert.equal(r.cleanup.connections, 0);
});

test('NX140 seeded valid sequences preserve policies, canary and cleaned memory', { timeout: 180000 }, async () => {
  const { runGatewaySequenceFuzz } = await import('./helpers/nx140_seq_fuzz.mjs');
  const r = await runGatewaySequenceFuzz({
    ...options, inject: process.env.NX140_NEGATIVE_CONTROL || undefined,
  });
  assert.equal(r.ok, true, JSON.stringify({ failure: r.failure?.code, caseName: r.failure?.caseName,
    faults: r.faults, child: r.child, evidence: r.evidenceDirectory }));
  assert.equal(r.child.exitCode, 0);
  assert.equal(r.child.signal, null);
  assert.equal(r.child.stderrBytes, 0);
  assert.equal(r.frames.generated, r.frames.decoded);
  assert.ok(r.frames.generated > 1000);
  assert.ok(r.frames.maxBytes <= r.bounds.payloadBytes);
  assert.ok(r.maxClients <= 4);
  assert.equal(r.memory.cleaned.length, 4); // warmup, then three equal batches
  assert.equal(r.memory.gcPolicy, 'explicit GC after warmup and each cleaned batch');
  assert.ok(r.memory.maxRssBytes <= 1024 * 1024 * 1024);
  assert.ok(r.memory.osMaxRssBytes <= 1024 * 1024 * 1024);
  assert.ok(r.memory.retainedHeapGrowthBytes <= 64 * 1024 * 1024);
  assert.ok(r.memory.cleaned.every(s => s.sessions === 1 && s.connections === 1));
  assert.equal(r.canary.failures, 0);
  assert.ok(r.canary.pongs > 10);
  assert.equal(r.canary.actionAcks, 24);
  assert.ok(r.operations.caseFramesByBatch.every(n => n === r.operations.caseFramesByBatch[0]));
  for (const name of r.bounds.families) {
    const cases = r.cases.filter(c => c.name === name && c.ok);
    assert.equal(cases.length, 4, name);
    assert.ok(cases.every(c => c.frames.length === cases[0].frames.length), name + ' fixed batch size');
    const opcodes = c => c.frames.map(index => r.trace[index].op);
    for (const c of cases.slice(1)) assert.deepEqual(opcodes(c), opcodes(cases[0]), name + ' seeded replay order');
  }
  assert.equal(r.cleanup.dbClosed, true);
  assert.equal(r.cleanup.connections, 0);
  assert.equal(r.cleanup.sessions, 0);
  assert.equal(r.cleanup.timers, 0);
});
