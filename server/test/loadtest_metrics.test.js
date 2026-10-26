import test from 'node:test';
import assert from 'node:assert/strict';
import { createMetrics } from '../src/metrics.js';
import { parseProm } from '../bots/lib/metrics.mjs';
import { assessLoadStage } from '../bots/lib/load-gates.mjs';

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

const healthyTickStage = () => ({ n: 200, started: 0, exitCode: 0,
  samples: Array.from({ length: 45 }, (_,i) => ({ at: 70000+i*6500,
    m: { hp_ccu: 200, hp_sim_tick_ms_p99: 19.52, hp_degrade_level: 0 } })),
  report: { acceptance: [] },
});
test('load drill: a good tick cannot admit the next stage after event-loop failure', () => {
  const stage = healthyTickStage();
  assert.equal(assessLoadStage(stage).overloaded, false);
  stage.report.acceptance.push({ name: 'event-loop p99 (max)', value: 163.58, limit: '< 20 ms', result: 'FAIL' });
  assert.equal(assessLoadStage(stage).overloaded, true);
  assert.equal(assessLoadStage(stage).acceptanceFailures[0].name, 'event-loop p99 (max)');
});
test('load drill: zero or incomplete bot results are never counted as capacity', () => {
  const stage = healthyTickStage();
  delete stage.report;
  assert.equal(assessLoadStage(stage).overloaded, true);
  stage.report = { acceptance: [] };
  for (const sample of stage.samples) sample.m.hp_ccu = 0;
  assert.equal(assessLoadStage(stage).overloaded, true);
});
