import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WEATHER_DATA } from '../../js/gfx/weather/weather_data.js';
import { planThunderCues } from '../../js/weather_audio/thunder_cues.js';

// This file also runs in the selector's plain-node "other" group.
await import('../net/register.mjs');
const { lightningSchedule, thunderDelayS } = await import('../../js/gfx/weather/lightning.js');

const origin = Object.freeze({ x: 0, z: 0 });
const storm = { listener: origin, state: 'thunderstorm', precipitation: 0.6 };
const strike = (timeS = 5, distanceM = 3430, azimuth = 0) => ({ timeS, distanceM, azimuth });
const plan = (schedule, options = {}) => planThunderCues({ ...storm, schedule, ...options });
const near = (actual, expected, tolerance = 1e-9) => {
  assert.ok(Number.isFinite(actual), `finite value required, got ${actual}`);
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected} +/- ${tolerance}`);
};
function freezeDeep(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeDeep(child);
    Object.freeze(value);
  }
  return value;
}
function assertFiniteCues(cues) {
  for (const cue of cues) {
    assert.deepEqual(Object.keys(cue).sort(), ['atS', 'gainDb', 'id']);
    assert.equal(cue.id, 'ambience-thunder');
    assert.ok(Number.isFinite(cue.atS) && cue.atS >= 0);
    assert.ok(Number.isFinite(cue.gainDb) && cue.gainDb <= 0);
  }
}

test('NX136: 3430 m at 5 s produces ambience-thunder at 15 real seconds', t => {
  const cues = plan([strike()]);
  assert.equal(cues.length, 1);
  assertFiniteCues(cues);
  near(cues[0].atS, 15, 0.020);
  near(cues[0].atS, 5 + thunderDelayS(3430));
  t.diagnostic('NX136_DELAY ' + JSON.stringify(cues[0]));
});

test('NX136: relative distance gain has no boost and uses the authored near distance', t => {
  assert.equal(WEATHER_DATA.lightning.bolt.distanceM[0], 1500);
  const rows = [0, Number.MIN_VALUE, 750, 1500, 3000, 6000].map(distanceM => ({
    distanceM, ...plan([strike(0, distanceM)])[0],
  }));
  for (const row of rows) assertFiniteCues([{ atS: row.atS, gainDb: row.gainDb, id: row.id }]);
  for (const row of rows.slice(0, 4)) assert.equal(row.gainDb, 0);
  near(rows[4].gainDb, -6.020599913279624, 0.01);
  near(rows[5].gainDb, -12.0412, 0.01);
  assert.ok(rows[5].gainDb < rows[4].gainDb && rows[4].gainDb < rows[3].gainDb);
  t.diagnostic('NX136_GAIN_FIXTURES ' + JSON.stringify(rows));
});

test('NX136: every nonstorm state and precipitation below .6 produce an empty plan', () => {
  assert.equal(WEATHER_DATA.lightning.minIntensity, 0.6);
  for (const state of Object.keys(WEATHER_DATA.weather).filter(state => state !== 'thunderstorm')) {
    assert.deepEqual(plan([strike()], { state }), [], state);
  }
  for (const state of ['', 'unknown', undefined, null, NaN, Infinity, -Infinity, 1, true, {}, []]) {
    assert.deepEqual(plan([strike()], { state }), []);
  }
  for (const precipitation of [0.59, 0, -1, undefined, null, NaN, Infinity, -Infinity, '0.6', true, {}, []]) {
    assert.deepEqual(plan([strike()], { precipitation }), []);
  }
  assert.equal(plan([strike()], { precipitation: 0.6 }).length, 1);
  assert.equal(plan([strike()], { precipitation: 1 }).length, 1);
});

test('NX136: invalid top-level input, listener or anchor is safe and produces no cues', () => {
  for (const input of [undefined, null, false, 0, NaN, Infinity, '', 'thunderstorm', [], {}]) {
    assert.deepEqual(planThunderCues(input), []);
  }
  const invalidPoints = [undefined, null, false, 0, '0,0', [], {}, { x: 0 }, { z: 0 },
    { x: NaN, z: 0 }, { x: 0, z: Infinity }, { x: -Infinity, z: 0 }, { x: '0', z: 0 }];
  for (const listener of invalidPoints) assert.deepEqual(plan([strike()], { listener }), []);
  for (const anchor of invalidPoints.filter(point => point !== undefined)) {
    assert.deepEqual(plan([strike()], { anchor }), []);
  }
  assert.deepEqual(plan([strike()], { anchor: undefined }), plan([strike()]));
  assert.deepEqual(plan([strike()], { listener: { x: 0, z: 0, y: NaN } }), plan([strike()]));
});

test('NX136: missing, empty and non-array schedules return an empty plan', () => {
  for (const schedule of [undefined, null, [], {}, '', 'schedule', 1, new Set([strike()])]) {
    assert.deepEqual(plan(schedule), []);
  }
});

test('NX136: visual pulses and height do not multiply or delay thunder', () => {
  const row = freezeDeep({ ...strike(), heightM: 1500, durationS: 0.5,
    pulses: [{ startS: 0, durationS: 0.06 }, { startS: 0.12, durationS: 0.08 },
      { startS: 0.3, durationS: 0.07 }, { startS: 0.43, durationS: 0.07 }] });
  const expected = plan([strike()]);
  assert.equal(expected.length, 1);
  assert.deepEqual(plan([row]), expected);
  for (const heightM of [0, 900, 1e9, NaN, Infinity, undefined]) {
    assert.deepEqual(plan([{ ...row, heightM }]), expected);
  }
});

test('NX136: default viewer anchoring preserves the exact authored radial distance', () => {
  for (const listener of [origin, { x: 123456, z: -654321 },
    { x: Number.MAX_VALUE, z: -Number.MAX_VALUE }]) {
    for (const azimuth of [0, 0.73, Math.PI / 2, -Math.PI, Number.MAX_VALUE]) {
      const row = strike(5, 3430, azimuth);
      const cue = plan([row], { listener })[0];
      near(cue.atS, row.timeS + thunderDelayS(row.distanceM));
      assert.deepEqual(cue, plan([row])[0]);
    }
  }
});

test('NX136: a fixed anchor uses sin(azimuth) for x and minus cos(azimuth) for z', () => {
  const anchor = { x: 100, z: 200 };
  for (const [azimuth, listener] of [
    [0, { x: 100, z: -1515 }], [Math.PI / 2, { x: 1815, z: 200 }],
    [Math.PI, { x: 100, z: 1915 }], [-Math.PI / 2, { x: -1615, z: 200 }],
  ]) {
    const row = strike(5, 3430, azimuth);
    const initial = plan([row], { anchor, listener: anchor })[0];
    const closer = plan([row], { anchor, listener })[0];
    near(initial.atS, 15);
    near(closer.atS, 10);
    assert.ok(closer.atS < initial.atS);
    assert.ok(closer.gainDb > initial.gainDb);
  }
  const farther = plan([strike()], { anchor: origin, listener: { x: 0, z: 3430 } })[0];
  near(farther.atS, 25);
});

test('NX136: shared translation and horizontal geometry preserve the fixed-anchor plan', () => {
  const row = strike(5, 1029);
  const initial = plan([row], { anchor: origin, listener: { x: 1372, z: 0 } });
  const translated = plan([row], { anchor: { x: 12345, z: -54321 },
    listener: { x: 13717, z: -54321 } });
  assert.deepEqual(translated, initial);
  near(initial[0].atS, 10); // horizontal 3-4-5 triangle: distance = 1715 m.
  near(initial[0].gainDb, -1.163586177244388, 0.01);
  assert.ok(initial[0].gainDb < plan([row])[0].gainDb);
});

test('NX136: zero distance at a fixed source is finite, immediate and never boosted', () => {
  const cues = plan([strike()], { anchor: origin, listener: { x: 0, z: -3430 } });
  assert.deepEqual(cues, [{ atS: 5, gainDb: 0, id: 'ambience-thunder' }]);
  assertFiniteCues(cues);
});

test('NX136: chronological pending slot skips overlap without extending the accepted delay', t => {
  const schedule = freezeDeep([
    strike(15, 343), strike(5, 3430), strike(6, 20000), strike(15, 686),
    strike(14.9999, 0), strike(16, 343), strike(17, 0), strike(17, 343), strike(17, 0),
  ]);
  const cues = plan(schedule);
  assertFiniteCues(cues);
  assert.deepEqual(cues.map(cue => cue.atS), [15, 16, 17, 17, 18]);
  near(cues[0].gainDb, -7.184012465374406, 0.01);
  for (const cue of cues.slice(1)) assert.equal(cue.gainDb, 0);
  t.diagnostic('NX136_PENDING ' + JSON.stringify({ input: schedule, cues }));
});

test('NX136: equal-time strikes retain original-index priority and equality releases the slot', () => {
  assert.deepEqual(plan([strike(0, 3430), strike(0, 343), strike(10, 343)]).map(cue => cue.atS), [10, 11]);
  assert.deepEqual(plan([strike(0, 343), strike(0, 3430), strike(1, 0), strike(1, 343)])
    .map(cue => cue.atS), [1, 1, 2]);
});

test('NX136: malformed strikes are skipped while valid neighbours and negative azimuth survive', () => {
  const malformed = [null, undefined, false, 1, 'strike', [], {}, { timeS: 0 },
    { timeS: 0, distanceM: 343 }, { timeS: 0, azimuth: 0 }];
  for (const field of ['timeS', 'distanceM', 'azimuth']) {
    for (const value of [undefined, null, NaN, Infinity, -Infinity, '1', true, 1n, Symbol('invalid')]) {
      malformed.push({ ...strike(), [field]: value });
    }
  }
  malformed.push(strike(-1), strike(0, -1));
  const schedule = freezeDeep([strike(20, 343, -Math.PI), ...malformed, strike(0, 343)]);
  const cues = plan(schedule);
  assert.deepEqual(cues, [
    { atS: 1, gainDb: 0, id: 'ambience-thunder' },
    { atS: 21, gainDb: 0, id: 'ambience-thunder' },
  ]);
  assertFiniteCues(cues);
});

test('NX136: finite inputs that overflow geometry or arrival never emit nonfinite cues or take the slot', () => {
  const max = Number.MAX_VALUE;
  const cues = plan([strike(max, max), strike(max, 0), strike(0, 343)]);
  assert.deepEqual(cues, [
    { atS: 1, gainDb: 0, id: 'ambience-thunder' },
    { atS: max, gainDb: 0, id: 'ambience-thunder' },
  ]);
  assertFiniteCues(cues);
  assert.deepEqual(plan([strike()], { anchor: { x: max, z: 0 }, listener: { x: -max, z: 0 } }), []);
  assert.deepEqual(plan([strike(0, 0)], { anchor: { x: max, z: max }, listener: origin }), []);
  assert.deepEqual(plan([strike(0, max, Math.PI / 2)], { anchor: { x: max, z: 0 } }), []);
  const huge = plan([strike(0, max)]);
  assert.equal(huge.length, 1);
  assertFiniteCues(huge);
});

test('NX136: frozen inputs stay unchanged and repeated plans have no hidden pending state', () => {
  const input = freezeDeep({ ...storm, listener: { x: 50, z: 100 }, anchor: { x: 50, z: 100 },
    schedule: [strike(30, 1500), { ...strike(), pulses: [{ startS: 0, durationS: 0.08 }] }] });
  const before = structuredClone(input);
  const expected = planThunderCues(input);
  assert.equal(expected.length, 2);
  for (let i = 0; i < 3; i++) {
    assert.deepEqual(planThunderCues({ ...input, state: 'clear' }), []);
    assert.deepEqual(planThunderCues({ ...input, precipitation: 0.59 }), []);
    assert.deepEqual(planThunderCues(input), expected);
  }
  assert.deepEqual(input, before);
  expected[0].atS = -123;
  assert.ok(planThunderCues(input)[0].atS >= 0);
});

test('NX136: actual lightningSchedule adapter is deterministic and drops no authored strikes', t => {
  const options = { seed: 19, revision: 37, durationS: 600 };
  const schedule = freezeDeep(lightningSchedule(options));
  const before = structuredClone(schedule);
  assert.ok(schedule.length > 0);
  assert.deepEqual(schedule, lightningSchedule(options));
  assert.ok(WEATHER_DATA.lightning.intervalS[0] > thunderDelayS(WEATHER_DATA.lightning.bolt.distanceM[1]));
  const cues = plan(schedule, { listener: { x: 412, z: -985 } });
  assert.equal(cues.length, schedule.length);
  assertFiniteCues(cues);
  const trace = schedule.map((row, index) => {
    const expectedAtS = row.timeS + thunderDelayS(row.distanceM);
    near(cues[index].atS, expectedAtS, 1e-9);
    return { timeS: row.timeS, distanceM: row.distanceM, pulseCount: row.pulses.length,
      atS: cues[index].atS, gainDb: cues[index].gainDb, expectedAtS, errorS: cues[index].atS - expectedAtS };
  });
  assert.deepEqual(plan(schedule, { listener: { x: 412, z: -985 } }), cues);
  assert.deepEqual(schedule, before);
  t.diagnostic('NX136_REAL_TRACE ' + JSON.stringify({ ...options, strikes: schedule.length, cues: cues.length, trace }));
});

test('NX136: the sole production import is WEATHER_DATA and the planner has no runtime side effects', () => {
  const source = readFileSync(new URL('../../js/weather_audio/thunder_cues.js', import.meta.url), 'utf8');
  const imports = [...source.matchAll(/\bimport\s+(?:[^;'"\n]*?\sfrom\s*)?['"]([^'"]+)['"]/g)]
    .map(match => match[1]);
  assert.deepEqual(imports, ['../gfx/weather/weather_data.js']);
  assert.match(source, /import\s*\{\s*WEATHER_DATA\s*\}\s*from\s*['"]\.\.\/gfx\/weather\/weather_data\.js['"]/);
  assert.doesNotMatch(source, /\bimport\s*\(|\bexport\b[^;]*\bfrom\s*['"]|\brequire\s*\(/);
  assert.doesNotMatch(source, /\b(?:globalThis|window|document|localStorage|sessionStorage|AudioContext|webkitAudioContext|setTimeout|setInterval|requestAnimationFrame|Date|performance)\b/);
  assert.doesNotMatch(source, /\bMath\s*\.\s*random\b|\bfetch\s*\(/);
});
