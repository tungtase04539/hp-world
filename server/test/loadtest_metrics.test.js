import test from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics } from '../src/metrics.js';
import { parseProm } from '../bots/lib/metrics.mjs';

test('load drill: exported p95 distinguishes the tail from median and p99', () => {
  const metrics = createMetrics({ processMetrics: false });
  const h = metrics.histogram('drill_ms');
  assert.equal(parseProm(metrics.render()).hp_drill_ms_p95, 0);
  for (let i = 1; i <= 100; i++) h.observe(i);
  const m = parseProm(metrics.render());
  assert.equal(m.hp_drill_ms_p50, 50);
  assert.equal(m.hp_drill_ms_p95, 95);
  assert.equal(m.hp_drill_ms_p99, 99);
  assert.equal(m.hp_drill_ms_count, 100);
});
