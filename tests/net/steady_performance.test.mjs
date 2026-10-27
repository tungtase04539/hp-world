import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Session } from 'node:inspector/promises';
import * as THREE from 'three';
import { createNameTags } from '../../js/net/nametags.js';
import { compileSteady, frameAllocations, measureCpu } from './helpers/steady_performance.mjs';

test('steady compilation verifies a completed optimized tier before any measurement', () => {
  const values = new Float64Array(8);
  function work() { for (let i = 0; i < values.length; i++) values[i] += Math.sqrt(i + 0.5); }
  for (let i = 0; i < 100; i++) work();
  assert.ok(compileSteady(work, work) & 64);
  assert.ok(values.every(Number.isFinite));
});

test('CPU measurement excludes a real scheduler wait, while retaining its wall time', () => {
  const wait = new Int32Array(new SharedArrayBuffer(4));
  const measured = measureCpu(() => Atomics.wait(wait, 0, 0, 200));
  assert.equal(measured.value, 'timed-out');
  assert.ok(measured.wallUs >= 180_000);
  assert.ok(measured.us < measured.wallUs / 2, JSON.stringify(measured));
});

test('CPU measurement still rejects genuinely expensive work at the unchanged query budget', () => {
  const measured = measureCpu(() => {
    const start = process.threadCpuUsage();
    let elapsed;
    do { elapsed = process.threadCpuUsage(start); } while (elapsed.user + elapsed.system < 100_000);
  }, 10_000);
  assert.ok(measured.us > 2, `expensive loop must exceed 2 us: ${JSON.stringify(measured)}`);
});

test('heap accounting still detects real allocations in nametag code above both original budgets', async () => {
  const tags = createNameTags({ scene: new THREE.Scene() });
  const inspector = new Session();
  inspector.connect();
  try {
    await inspector.post('HeapProfiler.enable');
    await inspector.post('HeapProfiler.startSampling', { samplingInterval: 64, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    // A new identity must allocate an actual production record. This negative
    // control prevents JIT synchronization or the profile filter hiding a leak.
    for (let i = 0; i < 600; i++) tags.emote(1_000_000 + i, 'wave', 1000);
    const { profile } = await inspector.post('HeapProfiler.stopSampling');
    const allocation = frameAllocations(profile, 600);
    assert.ok(allocation.nt > 16 && allocation.tot > 64, JSON.stringify(allocation));
  } finally {
    inspector.disconnect();
    tags.dispose();
  }
});
