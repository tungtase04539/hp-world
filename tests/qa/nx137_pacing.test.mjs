// Pure Node controls; no browser, host APIs, attachments, environment or fixtures.
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePacing, classifyDisplay, analyzeGpuContention } from '../../tools/qa/mac/frame_pacing.mjs';

const trace = (hz, requestedFps = hz, effectiveCap = hz, battery = false) => ({
  intervalsMs: Array(600).fill(1000 / hz), requestedFps, effectiveCap, battery, scaleSamples: [],
});
const state = (tMs, more = {}) => ({ tMs, scale: .65, floor: .65, cap: 60, profile: 'T2M',
  settingsEvent: false, overBudget: true, cpuBound: false, ...more });
const withStates = samples => analyzePacing({ ...trace(60), scaleSamples: samples });
const demotion = (at = 10000, mutate = x => x) => Array.from({ length: at / 1000 + 1 }, (_, i) =>
  mutate(state(i * 1000, { profile: i * 1000 === at ? 'T1' : 'T2M' }), i));
const rejects = (result, reason) => { assert.equal(result.ok, false); assert.ok(result.reasons.includes(reason), JSON.stringify(result.reasons)); };

// The original NYDd dispatch lacked this implementation; NYDdc's base includes it.
test('40 and 45 fps cannot pass a requested/effective 60 cadence assertion', () => {
  for (const hz of [40, 45]) rejects(analyzePacing(trace(hz, 60, 60)), 'cadence_rate_outside_tolerance');
});
test('stable 30, 60 and 120 fps are accepted at their own caps', () => {
  for (const hz of [30, 60, 120]) {
    const result = analyzePacing(trace(hz));
    assert.equal(result.ok, true, JSON.stringify(result.reasons));
    assert.equal(result.count, 600); assert.equal(result.p50Ms, 1000 / hz); assert.equal(result.p95Ms, 1000 / hz);
    assert.ok(Math.abs(result.durationMs - 600000 / hz) < 1e-6);
  }
});
test('fps=30, battery=30, and the T1 requested120/effective60 pairing pass', () => {
  for (const input of [trace(30, '30', 30), trace(30, 60, 30, true), trace(30, 30, 30, true),
    trace(30, 'auto', 30, true), trace(30, 120, 30, true), trace(60, 120, 60), trace(60, '120', 60), trace(60, 'auto', 60)])
    assert.equal(analyzePacing(input).ok, true);
});
test('effective cap is distinct from request and must agree with the settings policy', () => {
  rejects(analyzePacing(trace(60, 120, 120)), 'cadence_rate_outside_tolerance');
  rejects(analyzePacing(trace(120, 120, 60)), 'cadence_rate_outside_tolerance');
  for (const input of [trace(30, 60, 30), trace(60, 30, 60), trace(60, 60, 60, true), trace(120, 'auto', 120)])
    rejects(analyzePacing(input), 'requested_effective_cap_mismatch');
});
test('empty, malformed, non-finite and non-positive intervals fail without throwing', () => {
  for (const intervalsMs of [[], null, undefined, '16.667', [NaN], [Infinity], [-Infinity], [0], [-1], [16.667, NaN], Array(3)])
    assert.equal(analyzePacing({ ...trace(60), intervalsMs }).ok, false);
  assert.equal(analyzePacing().ok, false); assert.equal(analyzePacing(null).ok, false);
  rejects(analyzePacing({ ...trace(60), intervalsMs: [Number.MAX_VALUE, Number.MAX_VALUE] }), 'invalid_duration');
});
test('malformed requested, effective and battery values do not receive defaults that pass', () => {
  for (const requestedFps of [undefined, null, 0, 45, NaN, '60fps', '']) rejects(analyzePacing({ ...trace(60), requestedFps }), 'invalid_requested_fps');
  for (const effectiveCap of [undefined, null, '60', 45, NaN]) rejects(analyzePacing({ ...trace(60), effectiveCap }), 'invalid_effective_cap');
  rejects(analyzePacing({ ...trace(60), battery: 'false' }), 'invalid_battery');
});
test('average fps alone cannot conceal a bad cadence distribution', () => {
  const input = { ...trace(60), intervalsMs: Array.from({ length: 600 }, (_, i) => (i % 2 ? 1.6 : .4) * 1000 / 60) };
  const result = analyzePacing(input);
  assert.ok(Math.abs(result.observedFps - 60) < 1e-6);
  rejects(result, 'cadence_p95_outside_tolerance');
});
test('small timestamp jitter passes the documented engineering tolerance', () => {
  const result = analyzePacing({ ...trace(60), intervalsMs: Array.from({ length: 600 }, (_, i) => 1000 / 60 + (i % 2 ? .2 : -.2)) });
  assert.equal(result.ok, true); assert.equal(result.tolerance.rateRelative, .05);
  assert.equal(result.tolerance.demotionHoldMs, 10000);
});
test('raw histogram bins preserve every valid interval, including long stalls', () => {
  const result = analyzePacing({ ...trace(60), intervalsMs: [16, 16.49, 16.5, 99.9, 100, 1000] });
  assert.equal(result.histogram.binWidthMs, .5);
  assert.deepEqual(result.histogram.bins, [{ loMs: 16, hiMs: 16.5, count: 2 }, { loMs: 16.5, hiMs: 17, count: 1 }, { loMs: 99.5, hiMs: 100, count: 1 }]);
  assert.deepEqual(result.histogram.overflow, { loMs: 100, count: 2 });
  assert.equal(result.histogram.bins.reduce((sum, bin) => sum + bin.count, result.histogram.overflow.count), result.validCount);
  assert.equal(result.p95Ms, 1000);
});
test('cap changes require a preceding or same-time settings event', () => {
  rejects(withStates([state(0), state(1000, { cap: 30 })]), 'cap_change_without_settings_event');
  assert.equal(withStates([state(0), state(1000, { cap: 30, settingsEvent: true })]).ok, true);
  assert.equal(withStates([state(0), state(500, { settingsEvent: true }), state(1000, { cap: 30 })]).ok, true);
  assert.equal(withStates([state(0), state(1000, { cap: 30 }), state(1000, { cap: 30, settingsEvent: true })]).ok, true);
});
test('a later settings event cannot retroactively authorize an earlier cap change', () => {
  rejects(withStates([state(0), state(1000, { cap: 30 }), state(1001, { cap: 30, settingsEvent: true })]), 'cap_change_without_settings_event');
});
test('a consumed or stale event cannot authorize a second cap change', () => {
  rejects(withStates([state(0), state(1000, { cap: 30, settingsEvent: true }), state(2000, { cap: 60 })]), 'cap_change_without_settings_event');
  rejects(withStates([state(0, { settingsEvent: true }), state(1000), state(2000, { cap: 30 })]), 'cap_change_without_settings_event');
  assert.equal(withStates([state(0), state(1000, { cap: 30, settingsEvent: true }), state(2000, { cap: 60, settingsEvent: true })]).ok, true);
});
test('T2M demotion at nine seconds fails, and exactly ten continuous seconds passes', () => {
  rejects(withStates(demotion(9000)), 't2m_demotion_before_continuous_floor_hold');
  const result = withStates(demotion());
  assert.equal(result.ok, true); assert.equal(result.scale.demotions, 1);
});
test('CPU-bound, unknown CPU, below-budget and above-floor samples interrupt the hold', () => {
  for (const interruption of [{ cpuBound: true }, { cpuBound: null }, { overBudget: false }, { scale: .7 }])
    rejects(withStates(demotion(10000, (row, i) => i === 5 ? { ...row, ...interruption } : row)), 't2m_demotion_before_continuous_floor_hold');
  rejects(withStates(demotion(10000, row => ({ ...row, cpuBound: true }))), 't2m_demotion_before_continuous_floor_hold');
});
test('the continuous hold restarts after an interruption and may then reach ten seconds', () => {
  const rows = Array.from({ length: 16 }, (_, i) => state(i * 1000, { overBudget: i !== 4, profile: i === 15 ? 'T1' : 'T2M' }));
  assert.equal(withStates(rows).ok, true);
});
test('missing observations, clock reversal and invalid scale data cannot prove a hold', () => {
  rejects(withStates([state(0), state(10000, { profile: 'T1' })]), 't2m_demotion_before_continuous_floor_hold');
  rejects(withStates([state(1000), state(0)]), 'scale_time_out_of_order');
  for (const bad of [{ scale: NaN }, { floor: null }, { scale: .6 }, { cap: 45 }, { profile: 'unknown' }, { tMs: -1 }, { cpuBound: 1 }])
    rejects(withStates([state(0, bad)]), 'invalid_scale_sample');
  rejects(analyzePacing({ ...trace(60), scaleSamples: null }), 'invalid_scale_samples');
});
test('a timer starting in T1 does not establish a T2M floor hold', () => {
  const rows = [state(0, { profile: 'T1' }), state(9000), state(10000, { profile: 'T1' })];
  rejects(withStates(rows), 't2m_demotion_before_continuous_floor_hold');
});
test('input is unchanged and analysis is deterministic', () => {
  const input = trace(60); input.scaleSamples = demotion();
  Object.freeze(input.intervalsMs); for (const sample of input.scaleSamples) Object.freeze(sample);
  Object.freeze(input.scaleSamples); Object.freeze(input);
  const a = analyzePacing(input), b = analyzePacing(input);
  assert.deepEqual(a, b); assert.equal(input.scaleSamples.at(-1).profile, 'T1');
});

const display = (hz, more = {}) => ({ SPDisplaysDataType: [{ spdisplays_ndrvs: [{ _name: 'test display', spdisplays_online: 'spdisplays_yes',
  spdisplays_asleep: 'spdisplays_no', spdisplays_main: 'spdisplays_yes', _spdisplays_resolution: `1920 x 1080 @ ${hz}Hz`, ...more }] }] });
const raf = hz => ({ intervalsMs: Array(Math.round(hz * 10)).fill(1000 / hz), durationMs: 10000, foreground: true });
test('no display, offline display and asleep display cannot pass preflight', () => {
  for (const systemProfiler of [null, {}, { SPDisplaysDataType: {} }, display(60, { spdisplays_online: 'spdisplays_no' }), display(120, { spdisplays_asleep: 'spdisplays_yes' })]) {
    const result = classifyDisplay({ systemProfiler, raf: raf(120) });
    assert.equal(result.ok, false); assert.ok(result.reasons.includes('no_active_display'));
  }
});
test('system profiler without the headed foreground probe is not a measured display', () => {
  const result = classifyDisplay({ systemProfiler: display(120) });
  assert.equal(result.ok, false); assert.equal(result.display120, 'UNMEASURED_HARDWARE');
});
test('the 60 Hz lane leaves 120 hardware explicitly unmeasured', () => {
  const result = classifyDisplay({ systemProfiler: display(60), raf: raf(60) });
  assert.equal(result.ok, true); assert.equal(result.mode, 'active_60_hz');
  assert.equal(result.display120, 'UNMEASURED_HARDWARE');
});
test('at least 119 Hz in both profiler and foreground rAF is required for the 120 lane', () => {
  const result = classifyDisplay({ systemProfiler: display(120), raf: raf(120) });
  assert.equal(result.ok, true); assert.equal(result.display120, 'MEASURED_HARDWARE');
  assert.equal(classifyDisplay({ systemProfiler: display(120), raf: raf(60) }).ok, false);
  assert.equal(classifyDisplay({ systemProfiler: display(60), raf: raf(120) }).ok, false);
  assert.equal(classifyDisplay({ systemProfiler: display(100), raf: raf(100) }).ok, false);
});
test('headless, background, short or malformed rAF cannot prove display pacing', () => {
  for (const probe of [{ ...raf(120), foreground: false }, { ...raf(120), foreground: 'true' }, { ...raf(120), durationMs: undefined },
    { ...raf(120), durationMs: 9999 }, { ...raf(120), intervalsMs: [] }, { ...raf(120), intervalsMs: 'bad' }, { ...raf(120), intervalsMs: [NaN] }, { ...raf(120), intervalsMs: [1000 / 120] }]) {
    const result = classifyDisplay({ systemProfiler: display(120), raf: probe });
    assert.equal(result.ok, false); assert.equal(result.display120, 'UNMEASURED_HARDWARE'); assert.equal(result.refreshHz, null);
  }
});
test('a fast rAF median with substantial stalls does not qualify the high refresh lane', () => {
  const probe = raf(120); probe.intervalsMs.push(1000, 1000);
  assert.equal(classifyDisplay({ systemProfiler: display(120), raf: probe }).ok, false);
});

test('NYDdc: a claimed ten-second probe cannot contain fifty seconds of intervals', () => {
  const probe = { ...raf(120), intervalsMs: Array(6000).fill(1000 / 120) };
  const result = classifyDisplay({ systemProfiler: display(120), raf: probe });
  assert.equal(result.ok, false);
  assert.ok(result.reasons.includes('invalid_foreground_raf_probe'));
  assert.equal(result.display120, 'UNMEASURED_HARDWARE');
});

const slots = ['apple-gpu.lock', 'apple-gpu.lock-2', 'apple-gpu.lock-3'];
const leaseStates = states => states.map((state, i) => ({ slot: slots[i], state }));
test('the own inherited GPU slot is excluded and both siblings must be known idle', () => {
  const result = analyzeGpuContention({ ownSlot: slots[0], slots: leaseStates(['busy', 'idle', 'idle']) });
  assert.equal(result.gpuContention, false); assert.equal(result.state, 'uncontended');
  assert.equal(analyzeGpuContention({ ownSlot: slots[0], slots: leaseStates(['idle', 'busy', 'idle']) }).gpuContention, true);
});
test('missing or unreadable owner state is unknown, never idle', () => {
  for (const input of [{}, { ownSlot: slots[0], slots: [] }, { ownSlot: slots[0], slots: null }, { ownSlot: slots[0], slots: leaseStates(['own_excluded', 'unknown', 'idle']) },
    { ownSlot: null, slots: leaseStates(['idle', 'idle', 'idle']) },
    { ownSlot: slots[0], slots: [{ slot: slots[0], state: 'own_excluded' }, { slot: slots[1], state: 'idle' }, { slot: slots[1], state: 'idle' }] }]) {
    const result = analyzeGpuContention(input);
    assert.equal(result.gpuContention, null); assert.equal(result.state, 'unknown');
  }
});
test('a known busy sibling remains contention even if another sibling is unknown', () => {
  const result = analyzeGpuContention({ ownSlot: slots[0], slots: leaseStates(['own_excluded', 'unknown', 'busy']) });
  assert.equal(result.gpuContention, true); assert.equal(result.state, 'contended');
});
