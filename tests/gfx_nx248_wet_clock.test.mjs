import test from 'node:test';
import assert from 'node:assert/strict';
import { createWetState } from '../js/gfx/weather/wetness.js';
import { createWetInput, setXb4WetState, bindWetMaterial } from '../js/gfx/surfaces/wet_input.js';
import { WEATHER_WET_U, WEATHER_SURFACE_U } from '../js/weather.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-12,
  `${actual} != ${expected}`);
const factories = [
  { name: 'XB4', create: createWetState, full: wet => wet.update(0, { state: 'showers', wetness: 1, rain: 1 }) },
  { name: 'legacy', create: createWetInput, full: wet => wet.update(480, { wetness: 1, rain: 1 }) },
];

function withInputs(run) {
  const wet = Object.getOwnPropertyDescriptor(WEATHER_WET_U, 'value');
  const rain = Object.getOwnPropertyDescriptor(WEATHER_SURFACE_U.rain, 'value');
  setXb4WetState(null);
  try {
    WEATHER_WET_U.value = 0;
    WEATHER_SURFACE_U.rain.value = 0;
    return run();
  } finally {
    setXb4WetState(null);
    Object.defineProperty(WEATHER_WET_U, 'value', wet);
    Object.defineProperty(WEATHER_SURFACE_U.rain, 'value', rain);
  }
}

function sample(wet, wetness, rain, state = rain >= .5 ? 'showers' : rain >= .1 ? 'drizzle' : 'clear') {
  WEATHER_WET_U.value = wetness;
  WEATHER_SURFACE_U.rain.value = rain;
  wet.setSample?.({ state, wetness, precipitation: rain });
}

function fullThenDry(factory) {
  const wet = factory.create();
  factory.full(wet);
  sample(wet, 0, 0, 'clear');
  return wet;
}

function uniforms(wet) {
  return Object.fromEntries(Object.entries(wet.uniforms ?? {}).map(([key, uniform]) => [key, uniform.value]));
}

// Keep this first: the base counts the interval from 1005 to 1010 twice.
for (const factory of factories) {
  test(`NX248 ${factory.name}: rollback and repeated recovery never drain twice`, () => withInputs(() => {
    const wet = fullThenDry(factory);
    close(wet.stepAt(1000).puddleFill, 1);
    close(wet.stepAt(1010).puddleFill, 1 - 10 / 1500);
    const saved = wet.state();
    wet.stepAt(1005);
    wet.stepAt(1010);
    assert.deepEqual(wet.state(), saved, 'revisiting 1010 must not integrate the same five seconds again');
    const table = [
      [1010, 10], [-100, 10], [1012, 12], [1011, 12], [1025.5, 25.5], [1025.5, 25.5],
    ];
    for (const [time, elapsed] of table) close(wet.stepAt(time).puddleFill, 1 - elapsed / 1500);
  }));
}

for (const factory of factories) {
  test(`NX248 ${factory.name}: first finite timestamp is a zero-second baseline`, () => withInputs(() => {
    for (const start of [-1000, 0, 1000]) {
      const wet = factory.create();
      sample(wet, 0, 1);
      close(wet.stepAt(start).puddleFill, 0);
      close(wet.stepAt(start).puddleFill, 0);
      close(wet.stepAt(start - 5).puddleFill, 0);
      close(wet.stepAt(start + 240).puddleFill, .5);
    }
  }));

  test(`NX248 ${factory.name}: invalid timestamps reject before sampling or mutation`, () => withInputs(() => {
    const wet = fullThenDry(factory);
    wet.stepAt(1000);
    wet.stepAt(1010);
    const before = wet.state(), uniformValues = uniforms(wet), uniformObject = wet.uniforms;
    const refs = Object.entries(wet.uniforms ?? {});
    let reads = 0;
    const read = value => { reads++; return value; };
    if (wet.setSample) wet.setSample({
      get wetness() { return read(.75); },
      get precipitation() { return read(0); },
      get state() { return read('clear'); },
    });
    else {
      Object.defineProperty(WEATHER_WET_U, 'value', { configurable: true, get: () => read(.75) });
      Object.defineProperty(WEATHER_SURFACE_U.rain, 'value', { configurable: true, get: () => read(0) });
    }
    for (const time of [NaN, Infinity, -Infinity]) {
      assert.throws(() => wet.stepAt(time), RangeError);
      assert.equal(reads, 0, 'invalid time must not read a sample');
      assert.deepEqual(wet.state(), before);
      assert.deepEqual(uniforms(wet), uniformValues);
      assert.equal(wet.uniforms, uniformObject);
      for (const [key, ref] of refs) assert.equal(wet.uniforms[key], ref);
    }
    close(wet.stepAt(1020).puddleFill, 1 - 20 / 1500);
    assert.equal(wet.state().wetness, .75, 'rejection retains the pending sample');
    assert.ok(reads > 0);
  }));

  test(`NX248 ${factory.name}: invalid time cannot boot or establish a baseline`, () => withInputs(() => {
    for (const time of [NaN, Infinity, -Infinity]) {
      const wet = factory.create(), before = wet.state(), beforeUniforms = uniforms(wet);
      sample(wet, 0, 1);
      assert.throws(() => wet.stepAt(time), RangeError);
      assert.deepEqual(wet.state(), before);
      assert.deepEqual(uniforms(wet), beforeUniforms);
      close(wet.stepAt(1000).puddleFill, 0);
      close(wet.stepAt(1240).puddleFill, .5);
    }
  }));

  test(`NX248 ${factory.name}: long positive pauses retain real-second fill and drain`, () => withInputs(() => {
    const wet = factory.create();
    sample(wet, 0, 1);
    close(wet.stepAt(1000).puddleFill, 0);
    close(wet.stepAt(1240).puddleFill, .5);
    close(wet.stepAt(1480).puddleFill, 1);
    sample(wet, .2, 0);
    close(wet.stepAt(2230).puddleFill, .5);
    close(wet.stepAt(2980).puddleFill, 0);
    sample(wet, .8, .28);
    close(wet.stepAt(3730).puddleFill, .175);
    close(wet.stepAt(4480).puddleFill, .35);
    close(wet.stepAt(100000).puddleFill, .35);
    sample(wet, 1, 1);
    close(wet.stepAt(200000).puddleFill, 1);
    sample(wet, 0, 0);
    close(wet.stepAt(300000).puddleFill, 0);
  }));

  test(`NX248 ${factory.name}: drizzle drains toward its cap after rain`, () => withInputs(() => {
    const wet = fullThenDry(factory);
    sample(wet, .8, .28);
    close(wet.stepAt(1000).puddleFill, 1);
    close(wet.stepAt(1750).puddleFill, .5);
    close(wet.stepAt(2500).puddleFill, .35);
    close(wet.stepAt(2000).puddleFill, .35);
    close(wet.stepAt(2500).puddleFill, .35);
    close(wet.stepAt(100000).puddleFill, .35);
  }));

  test(`NX248 ${factory.name}: explicit updates keep the timestamp high-water mark`, () => withInputs(() => {
    const wet = fullThenDry(factory);
    close(wet.stepAt(1000).puddleFill, 1);
    close(wet.stepAt(1010).puddleFill, 1 - 10 / 1500);
    close(wet.update(30).puddleFill, 1 - 40 / 1500);
    close(wet.stepAt(1005).puddleFill, 1 - 40 / 1500);
    close(wet.stepAt(1010).puddleFill, 1 - 40 / 1500);
    close(wet.stepAt(1020).puddleFill, 1 - 50 / 1500);
    const fresh = fullThenDry(factory);
    close(fresh.update(30).puddleFill, 1 - 30 / 1500);
    close(fresh.stepAt(5000).puddleFill, 1 - 30 / 1500);
    close(fresh.stepAt(5010).puddleFill, 1 - 40 / 1500);
  }));

  test(`NX248 ${factory.name}: direct invalid or negative dt remains zero elapsed`, () => withInputs(() => {
    const wet = fullThenDry(factory);
    wet.stepAt(1000);
    for (const dt of [NaN, Infinity, -Infinity, -10]) {
      sample(wet, .6, 0);
      assert.doesNotThrow(() => wet.update(dt));
      close(wet.state().puddleFill, 1);
      assert.equal(wet.state().wetness, .6);
    }
    close(wet.stepAt(1010).puddleFill, 1 - 10 / 1500);
  }));

  test(`NX248 ${factory.name}: non-finite weather inputs become zero without poisoning state`, () => withInputs(() => {
    const invalid = [NaN, Infinity, -Infinity, undefined, null, '0.7'];
    for (const value of invalid) for (const field of ['wetness', 'rain']) {
      const wet = fullThenDry(factory);
      const wetness = field === 'wetness' ? value : .6, rain = field === 'rain' ? value : 1;
      sample(wet, wetness, rain, 'showers');
      const result = wet.update(0);
      assert.equal(result[field], 0);
      assert.equal(result[field === 'wetness' ? 'rain' : 'wetness'], field === 'wetness' ? 1 : .6);
      for (const n of Object.values(result)) assert.ok(Number.isFinite(n));
      for (const n of Object.values(uniforms(wet))) assert.ok(Number.isFinite(n));
      sample(wet, 0, 0, 'clear');
      close(wet.update(750).puddleFill, .5);
    }
  }));

  test(`NX248 ${factory.name}: finite weather values retain clamping and thresholds`, () => withInputs(() => {
    for (const value of [-1, 0, .099, .1, .28, .499, .5, .85, 1, 2, Number.MAX_VALUE]) {
      const wet = factory.create(), expected = Math.max(0, Math.min(1, value));
      sample(wet, value, value);
      const state = wet.update(0);
      assert.equal(state.wetness, expected);
      assert.equal(state.rain, expected);
    }
    for (const [rain, expected] of [[.099, 0], [.1, .112], [.499, .112], [.5, 1]]) {
      const wet = factory.create();
      sample(wet, 0, rain);
      wet.stepAt(0);
      close(wet.stepAt(480).puddleFill, expected);
    }
  }));
}

test('NX248 XB4 preserves boot fill, humid sheen, state fields and uniform identities', () => withInputs(() => {
  const wet = createWetState(), uniformObject = wet.uniforms, refs = Object.entries(wet.uniforms);
  wet.setSample({ state: 'showers', wetness: .6, precipitation: .85 });
  assert.deepEqual(wet.stepAt(1000), { wetness: .6, rain: .85, puddleFill: .6, sheen: 0 });
  wet.setSample({ state: 'humid', wetness: .15, precipitation: 0 });
  close(wet.stepAt(1000).sheen, .15);
  for (const weight of [0, .25, 1, 2, NaN, Infinity, -Infinity]) {
    wet.update(0, { state: 'humid', wetness: .15, precipitation: 0, humidWeight: weight });
    close(wet.sheen, .15 * (Number.isFinite(weight) ? Math.max(0, Math.min(1, weight)) : 0));
  }
  wet.update(0, { state: 'showers', wetness: .3, precipitation: NaN, rain: 1 });
  assert.equal(wet.rain, 0, 'non-finite precipitation does not fall through to rain');
  wet.update(0, { state: 'showers', wetness: .3, precipitation: null, rain: .85 });
  assert.equal(wet.rain, .85, 'null precipitation retains the existing rain alias');
  assert.deepEqual(Object.keys(wet.state()), ['wetness', 'rain', 'puddleFill', 'sheen']);
  assert.equal(wet.uniforms, uniformObject);
  for (const [key, ref] of refs) assert.equal(wet.uniforms[key], ref);
  assert.deepEqual(uniforms(wet), {
    gfx4d_wetness: wet.wetness, gfx4d_rain: wet.rain, gfx4d_puddleFill: wet.puddleFill, gfx4d_sheen: wet.sheen,
  });
}));

test('NX248 legacy explicit weather inputs use the same finite clamp', () => withInputs(() => {
  const wet = createWetInput();
  for (const value of [NaN, Infinity, -Infinity, undefined, null, '0.7']) {
    assert.deepEqual(wet.update(0, { wetness: value, rain: value }), { wetness: 0, rain: 0, puddleFill: 0 });
  }
  assert.deepEqual(Object.keys(wet.state()), ['wetness', 'rain', 'puddleFill']);
}));

test('NX248 binding is a read-only global seam and keeps delegated timestamps through unbinding', () => withInputs(() => {
  const wet = createWetState(), a = createWetInput(), b = createWetInput();
  a.update(480, { wetness: 1, rain: 1 });
  b.update(480, { wetness: 1, rain: 1 });
  a.stepAt(1000);
  wet.update(0, { state: 'clear', wetness: 0, rain: 0 });
  let integrations = 0;
  const update = wet.update;
  wet.update = (...args) => { integrations++; return update(...args); };
  setXb4WetState(wet);
  try {
    const rendered = wet.update(240, { state: 'showers', wetness: 1, rain: 1 });
    const reads = [a.stepAt(1010), b.stepAt(1010), a.stepAt(1005), a.stepAt(1010), a.stepAt(1040), b.stepAt(1040)];
    const forbidden = { get wetness() { throw Error('delegated input read'); }, get rain() { throw Error('delegated input read'); } };
    reads.push(a.update(480, forbidden), b.update(Infinity, forbidden));
    for (const result of reads) assert.deepEqual(result, rendered);
    for (const input of [a, b]) for (const time of [NaN, Infinity, -Infinity]) {
      assert.throws(() => input.stepAt(time), RangeError);
      assert.deepEqual(input.state(), rendered);
    }
    assert.equal(integrations, 1);
    assert.deepEqual(wet.state(), rendered);
    setXb4WetState(null);
    close(a.stepAt(1040).puddleFill, 1);
    close(b.stepAt(1040).puddleFill, 1);
    close(a.stepAt(1050).puddleFill, 1 - 10 / 1500);
    close(b.stepAt(1050).puddleFill, 1 - 10 / 1500);
    const replacement = { state: () => ({ wetness: .2, rain: 0, puddleFill: .25, sheen: .15 }) };
    setXb4WetState(replacement);
    assert.deepEqual(a.state(), replacement.state());
    assert.deepEqual(b.stepAt(1060), replacement.state());
    setXb4WetState(false);
    close(b.stepAt(1060).puddleFill, 1 - 10 / 1500);
    assert.equal(integrations, 1);
  } finally {
    setXb4WetState(null);
    wet.update = update;
  }
}));

test('NX248 two material hooks at one timestamp read one rendered XB4 update', () => withInputs(() => {
  const wet = createWetState(), originalPerformance = Object.getOwnPropertyDescriptor(globalThis, 'performance');
  const ownWindow = !globalThis.window;
  if (ownWindow) globalThis.window = {};
  const oldHp = globalThis.window.__hp;
  let now = 1000000, integrations = 0, beforeCalls = 0;
  const update = wet.update;
  wet.update = (...args) => { integrations++; return update(...args); };
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: { now: () => now } });
  globalThis.window.__hp = { gfx: {} };
  setXb4WetState(wet);
  try {
    const before = function (token) { assert.equal(this.token, token); beforeCalls++; };
    const a = { token: 'a', onBeforeRender: before }, b = { token: 'b', onBeforeRender: before };
    const ua = bindWetMaterial(a, 'T1'), ub = bindWetMaterial(b, 'T3');
    const refs = [...Object.entries(ua), ...Object.entries(ub)];
    assert.equal(ua.uSurfaceWetness, WEATHER_WET_U);
    assert.equal(ub.uSurfaceRain, WEATHER_SURFACE_U.rain);
    const rendered = wet.update(0, { state: 'showers', wetness: .5, rain: 1 });
    a.onBeforeRender('a'); b.onBeforeRender('b');
    assert.equal(integrations, 1);
    assert.equal(ua.uSurfaceFill.value, rendered.puddleFill);
    assert.equal(ub.uSurfaceFill.value, rendered.puddleFill);
    now += 10000;
    wet.update(10, { state: 'clear', wetness: 0, rain: 0 });
    a.onBeforeRender('a'); b.onBeforeRender('b');
    assert.equal(integrations, 2);
    assert.equal(ua.uSurfaceFill.value, wet.puddleFill);
    assert.equal(ub.uSurfaceFill.value, wet.puddleFill);
    const saved = wet.state(), fillA = ua.uSurfaceFill.value, fillB = ub.uSurfaceFill.value;
    now = Infinity;
    assert.throws(() => a.onBeforeRender('a'), RangeError);
    assert.throws(() => b.onBeforeRender('b'), RangeError);
    assert.deepEqual(wet.state(), saved);
    assert.equal(ua.uSurfaceFill.value, fillA);
    assert.equal(ub.uSurfaceFill.value, fillB);
    assert.equal(integrations, 2);
    now = 1010000;
    setXb4WetState(null);
    a.onBeforeRender('a'); b.onBeforeRender('b');
    assert.equal(ua.uSurfaceFill.value, 0);
    assert.equal(ub.uSurfaceFill.value, 0);
    for (const [key, ref] of refs) assert.ok(ua[key] === ref || ub[key] === ref);
    assert.equal(beforeCalls, 8);
  } finally {
    setXb4WetState(null);
    wet.update = update;
    Object.defineProperty(globalThis, 'performance', originalPerformance);
    globalThis.window.__hp = oldHp;
    if (ownWindow) delete globalThis.window;
  }
}));
