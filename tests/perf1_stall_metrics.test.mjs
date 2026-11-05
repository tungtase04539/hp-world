import test from 'node:test';
import assert from 'node:assert/strict';
import { summarize, idleBursts, signTest, blockingProgramWait, programSummary, PROGRAM_APIS, instrumentMain, browserProbe } from '../tools/qa/j3_stall_probe.mjs';
import { hostStateLabel } from '../tools/qa/perf1_hoststate.mjs';
import { stallGate } from '../tools/qa/perf1_stall_gate.mjs';
import fs from 'node:fs';
import vm from 'node:vm';

test('PERF1 histogram boundaries, quantiles, strict stall thresholds and first-frame CPU bound', () => {
  const values = [16, 17, 25, 33, 50, 100, 250, 500, 501];
  const result = summarize(values.map(dt => ({ dt, renderMs: 1, calls: 1 })));
  assert.deepEqual(Object.values(result.histogram), [1, 1, 1, 1, 1, 1, 2, 1]);
  assert.equal(result.p50, 50); assert.equal(result.p999, 501);
  assert.equal(result.stalls50, 4); assert.equal(result.stalls100, 3); assert.equal(result.stalls250, 2);
  assert.equal(summarize([{ dt: null, cpu: 480, renderMs: 475 }]).stalls250, 1);
});

function series({ render = 7, pulse = false, dt = 16.6667 } = {}) {
  return Array.from({ length: 6001 }, (_, i) => ({ start: i * 10, scenario: 'idle', renderMs: pulse && i % 95 === 0 ? 35 : render, dt: pulse && i % 95 === 0 ? 38 : dt }));
}
test('PERF1 detects a 950 ms pulse, its IQR, band share and autocorrelation', () => {
  const p = idleBursts(series({ pulse: true }));
  assert.equal(p.periodic, true); assert.equal(p.medianBurstIntervalMs, 950);
  assert.equal(p.intervalIqrMs, 0); assert.equal(p.bandShare, 1);
  assert.equal(p.dominantLagMs, 950); assert.ok(p.coefficient > .99);
});
test('PERF1 quiet and TIER3 constant 17 ms render are not false periodic bursts', () => {
  assert.equal(idleBursts(series()).periodic, false);
  const tier3 = idleBursts(series({ render: 17, dt: 20 }));
  assert.equal(tier3.threshold, 23.799999999999997); assert.equal(tier3.bursts, 0);
  assert.equal(idleBursts(series({ render: 17, dt: 33.3333 })).periodic, false);
});
test('PERF1 bursts use a strict 200 ms gap and either render or dt', () => {
  const frames = series();
  for (const i of [1600, 1620, 1641]) frames[i].dt = 40;
  assert.equal(idleBursts(frames).bursts, 2);
});

test('PERF1 relative threshold uses the whole run, with bursts limited to steady idle', () => {
  const idle = series({ render: 10 });
  for (let i = 1600; i < 6000; i += 95) idle[i].renderMs = 22;
  const route = Array.from({ length: 7000 }, (_, i) => ({ start: 60010 + i * 10,
    scenario: 'route', renderMs: 20, dt: 20 }));
  assert.equal(idleBursts(idle).periodic, true);
  const result = idleBursts([...idle, ...route]);
  assert.equal(result.threshold, 28);
  assert.equal(result.bursts, 0);
});
test('PERF1 host labelling excludes changes and missing observations', () => {
  const p = { screensavers: [] }, s = { screensavers: [{ pid: 1 }] };
  assert.equal(hostStateLabel([p, p]), 'P'); assert.equal(hostStateLabel([s, s]), 'S');
  assert.equal(hostStateLabel([p, s, p]), 'mixed'); assert.equal(hostStateLabel([]), 'unknown');
});
test('PERF1 exact one-sided sign test removes ties', () => {
  assert.deepEqual(signTest([-1, -2, -3, -4, -5, 0]), { n: 5, wins: 5, ties: 1, pDecreaseOneSided: 1 / 32 });
  assert.equal(signTest([-1, -1, -1, -1, 1]).pDecreaseOneSided, 6 / 32);
  assert.equal(signTest([0, 0]).pDecreaseOneSided, 1);
});
test('PERF1 sums every introspection API, including waits with shader error checks off', () => {
  const frame = { api: Object.fromEntries(PROGRAM_APIS.map(name => [name, { ms: 6 }])) };
  assert.equal(blockingProgramWait(frame), 60);
  const row = { done: true, validHost: true, frames: [{ ...frame, i: 0, dt: 61, renderMs: 60 }] };
  assert.equal(stallGate(row).pass, false);
  row.frames[0].api = { getActiveUniform: { ms: 51 } }; assert.equal(stallGate(row).pass, false);
});
test('PERF1 observes the first started frame and safely ignores armed pre-Start phases', () => {
  let now = 100;
  const context = { window: {}, performance: { now: () => now, measure() {}, clearMeasures() {} }, PerformanceObserver: class { observe() {} }, Set, Error };
  context.window.setInterval = () => {};
  vm.runInNewContext(`(${browserProbe.toString()})({variant:'base',deepGl:false})`, context);
  const s = context.window.__j3;
  s.active = true; s.begin(100, false); s.phaseStart('render'); s.phaseEnd('render'); s.end();
  assert.equal(s.frames.length, 0);
  context.window.__hp = { renderer: { info: { programs: [], memory: {} } }, pState: { pos: { x: 0, z: 0 } } };
  s.startedAt = now; s.last = now; s.scenario = 'idle'; s.begin(100, true); now = 580; s.end();
  assert.equal(s.frames.length, 1); assert.equal(s.frames[0].dt, 480);
});

test('PERF1 retains async GL work between frames and excludes pre-Start warm-up work', () => {
  let now = 100;
  class GL {
    getActiveUniform() { now += 70; }
    linkProgram() { now += 3; }
    deleteProgram() { now += 1; }
  }
  const context = { window: { WebGL2RenderingContext: GL, setInterval() {} },
    performance: { now: () => now, measure() {}, clearMeasures() {} },
    PerformanceObserver: class { observe() {} } };
  vm.runInNewContext(`(${browserProbe.toString()})({variant:'base',deepGl:false})`, context);
  const s = context.window.__j3, gl = new GL();
  context.window.__hp = { renderer: { info: { programs: [], memory: {} } }, pState: { pos: { x: 0, z: 0 } } };
  s.active = true; gl.getActiveUniform();
  assert.equal(s.api.getActiveUniform, undefined);
  s.startedAt = now; s.last = now; s.scenario = 'idle';
  gl.getActiveUniform();
  s.begin(now, true); now += 10; s.end();
  assert.equal(s.frames[0].dt, 80);
  assert.equal(blockingProgramWait(s.frames[0]), 70);
  gl.linkProgram(); gl.deleteProgram();
  s.begin(now, true); now += 10; s.end();
  assert.equal(blockingProgramWait(s.frames[1]), 3);
  const summary = programSummary(s.frames);
  assert.equal(summary.summedWaitMs, 73);
  assert.equal(summary.links, 1);
  assert.equal(summary.releases.length, 1, 'same-frame replacement must not hide a release');
  assert.equal(summary.releases[0].frame, 1);
  assert.equal(summary.releases[0].count, 1);
  assert.equal(s.programLinks[0].frame, 1);
});
test('PERF1 main anchors match current source exactly once', () => {
  const anchors = []; instrumentMain(fs.readFileSync(new URL('../js/main.js', import.meta.url), 'utf8'), anchors);
  assert.ok(anchors.length >= 19);
});
