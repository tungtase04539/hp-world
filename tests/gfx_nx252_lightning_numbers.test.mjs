import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createLightning, lightningSchedule, luminanceProxy, thunderDelayS } from '../js/gfx/weather/lightning.js';
import { WEATHER_DATA } from '../js/gfx/weather/weather_data.js';
import { LIGHT_DATA } from '../js/gfx/light/light_data.js';

const profiles = ['T0', 'T1', 'T2M', 'T2', 'T3'];
const storm = { state: 'thunderstorm', precipitation: 1, revision: 0, transitionStart: 0 };
// Finite, committed schedule fixtures: no historical Git object or host input.
const fixtures = [
  { seed: 19, revision: 37, count: 14, bytes: 6624, sha256: '1c34187f8a714998cd5300c134c0cfa0b8bf969f7d2335ddb78d76108b0a3950' },
  { seed: 0, revision: 0, count: 14, bytes: 6446, sha256: '67f65b82bacfad2cd6f02c9eb7b1246e979137f536d24c6fe545f5dd138ff3ef' },
  { seed: 7, revision: 0, count: 13, bytes: 5826, sha256: 'e84ec248c6a89619bd3711d7cb80bf3d9d83f7b066872004cfdc8608db17b1cd' },
  { seed: 19, revision: 38, count: 14, bytes: 6014, sha256: '0d20fadd60f724c4c1578a6faef49566aceb9a255a63039478e24bf0bdb6d15e' },
  { seed: -1, revision: -1, count: 15, bytes: 6262, sha256: '7d3e4a671176f04622dd568fcc2bf8c3f5f55d65a3a81e21510c4867f9ad6cbe' },
];

function finiteResult(result, label) {
  for (const key of ['flash', 'skyAdd', 'azimuth', 'hemiMul']) {
    assert.ok(Number.isFinite(result[key]), `${label}: ${key} must be finite, got ${result[key]}`);
  }
}
function sameResult(actual, expected, label) {
  finiteResult(actual, label);
  for (const key of Object.keys(expected)) {
    if (typeof expected[key] === 'number') assert.ok(Math.abs(actual[key] - expected[key]) <= 1e-12, `${label}: ${key}`);
    else assert.equal(actual[key], expected[key], `${label}: ${key}`);
  }
}
function snapshot(fx) {
  const object = fx.object;
  return {
    info: fx.info(),
    object: object && {
      visible: object.visible, count: object.count, position: object.position.toArray(),
      quaternion: object.quaternion.toArray(), scale: object.scale.toArray(),
      matrix: object.matrix.toArray(), matrixWorld: object.matrixWorld.toArray(),
      instanceMatrix: Array.from(object.instanceMatrix.array), matrixVersion: object.instanceMatrix.version,
    },
    uniforms: Object.fromEntries(Object.entries(fx.uniforms).map(([key, uniform]) => {
      const v = uniform.value;
      return [key, v?.isTexture ? { version: v.version, width: v.image.width, height: v.image.height,
        depth: v.image.depth, data: Array.from(v.image.data) } : v?.toArray ? v.toArray() : v];
    })),
  };
}
function boundedChild(code, label) {
  const child = spawnSync(process.execPath, ['--import', new URL('./net/register.mjs', import.meta.url).href,
    '--input-type=module', '-e', code], { encoding: 'utf8', timeout: 3000, killSignal: 'SIGKILL' });
  assert.equal(child.error, undefined, `${label} must finish within 3s: ${child.error?.message}`);
  assert.equal(child.signal, null, `${label}: ${child.signal}`);
  assert.equal(child.status, 0, `${label}: ${child.stderr}\n${child.stdout}`);
  return child.stdout.trim();
}

test('NX252 lightning rejects malformed numbers without consuming a frame or changing finite schedules', async t => {
  // Keep this recovery assertion FIRST. The unchanged product fails here with
  // NaN, before any child is allowed to exercise an infinite duration.
  const first = lightningSchedule({ seed: 7, revision: 0, durationS: 100 })[0];
  const valid = { nowMs: first.timeS * 1000 + 20, weather: storm, night: 1 };
  const fx = createLightning({ profile: 'T0', seed: 7, reducedFlash: false });
  const control = createLightning({ profile: 'T0', seed: 7, reducedFlash: false });
  try {
    const before = snapshot(fx);
    const rejected = fx.update({ ...valid, nowMs: first.timeS * 1000 + 10, night: NaN });
    const after = snapshot(fx);
    const recovered = fx.update(valid), expected = control.update(valid);
    finiteResult(recovered, 'bad-night recovery');
    sameResult(recovered, expected, 'bad-night recovery');
    assert.deepEqual(after, before, 'rejected initial frame leaves all diagnostics, transforms and uniforms intact');
    assert.deepEqual(rejected, { flash: 0, skyAdd: 0, azimuth: 0, hemiMul: 1, boltVisible: false, pulseId: null });
    t.diagnostic('NX252_RECOVERY ' + JSON.stringify({ rejected, recovered, expected, before, after }));
  } finally { fx.dispose(); control.dispose(); }

  // A hard deadline belongs to the child itself, independent of the test runner.
  const moduleUrl = new URL('../js/gfx/weather/lightning.js', import.meta.url).href;
  const durationEvidence = boundedChild(`
    import assert from 'node:assert/strict';
    const { lightningSchedule } = await import(${JSON.stringify(moduleUrl)});
    let coercions = 0;
    const seed = { [Symbol.toPrimitive]() { coercions++; throw Error('RNG touched'); } };
    const invalid = [Infinity, -Infinity, NaN, -1, -Number.MIN_VALUE, null, '600', true, {}, 1n, Symbol('duration')];
    for (const durationS of invalid) assert.throws(() => lightningSchedule({ durationS, seed, revision: seed }), RangeError);
    assert.equal(coercions, 0, 'invalid durations must fail before RNG setup');
    assert.deepEqual(lightningSchedule({ durationS: 0 }), []);
    assert.deepEqual(lightningSchedule({ durationS: -0 }), []);
    assert.deepEqual(lightningSchedule(), lightningSchedule({ durationS: 600 }));
    assert.deepEqual(lightningSchedule({ durationS: undefined }), lightningSchedule());
    console.log(JSON.stringify({ rejected: invalid.length, coercions, zero: [], defaultDurationS: 600 }));
  `, 'duration controls');
  t.diagnostic('NX252_DURATION ' + durationEvidence);

  let rejectedFrames = 0, recoveryFrames = 0, fallbackCases = 0;
  const invalid = [NaN, Infinity, -Infinity, '12', false];
  const corruptions = [
    ['frame.nowMs', (frame, value) => ({ ...frame, nowMs: value })],
    // The weather clock must be checked even when frame.nowMs shadows it.
    ['weather.nowMs', (frame, value) => ({ ...frame, weather: { ...frame.weather, nowMs: value } })],
    ['night', (frame, value) => ({ ...frame, night: value })],
    ['precipitation', (frame, value) => ({ ...frame, weather: { ...frame.weather, precipitation: value } })],
    ['transitionStart', (frame, value) => ({ ...frame, weather: { ...frame.weather, transitionStart: value } })],
  ];
  for (const profile of profiles) for (const reducedFlash of [false, true]) {
    // The original failing-first sequence also runs on every other profile and mode.
    const a = createLightning({ profile, seed: 7, reducedFlash });
    const b = createLightning({ profile, seed: 7, reducedFlash });
    try {
      a.update({ ...valid, nowMs: first.timeS * 1000 + 10, night: NaN });
      sameResult(a.update(valid), b.update(valid), `${profile}/${reducedFlash}: initial recovery`);
      assert.deepEqual(snapshot(a), snapshot(b));
    } finally { a.dispose(); b.dispose(); }

    for (const [field, corrupt] of corruptions) for (const value of invalid) for (const state of ['thunderstorm', 'clear']) {
      const a = createLightning({ profile, seed: 7, reducedFlash });
      const b = createLightning({ profile, seed: 7, reducedFlash });
      const label = `${profile}/${reducedFlash}/${state}/${field}/${String(value)}`;
      try {
        const prime = { ...valid, nowMs: first.timeS * 1000 + 10 };
        const last = a.update(prime);
        sameResult(last, b.update(prime), label);
        const before = snapshot(a), uniformRefs = Object.values(a.uniforms).map(u => u.value);
        // A changed revision and distant clock would reset/extend the schedule
        // and fallback anchor if validation happened after any state mutation.
        const bad = corrupt({ nowMs: 900000, night: 1,
          weather: { state, precipitation: 1, revision: 37 },
          camera: { getWorldPosition() { assert.fail('rejected frame sampled the camera'); } } }, value);
        assert.equal(a.update(bad), last, `${label}: return the previous result by identity`);
        assert.deepEqual(snapshot(a), before, `${label}: rejection snapshot`);
        Object.values(a.uniforms).forEach((u, i) => assert.equal(u.value, uniformRefs[i]));
        rejectedFrames++;
        // Repeated valid frames exhaust the private bolt-frame counter. Matching
        // visibility and pulseId proves the rejected update consumed no counter.
        for (const offset of [20, 25, 30, 40, 190, 200, 300, 600]) {
          const next = { ...valid, nowMs: first.timeS * 1000 + offset };
          sameResult(a.update(next), b.update(next), label);
          assert.deepEqual(snapshot(a), snapshot(b), `${label}: recovery snapshot`);
          recoveryFrames++;
        }
      } finally { a.dispose(); b.dispose(); }
    }

    // Reject on a fresh instance, before a fallback anchor or clock source exists.
    for (const [field, corrupt] of corruptions) for (const value of [NaN, Infinity, -Infinity]) {
      const a = createLightning({ profile, seed: 7, reducedFlash });
      const b = createLightning({ profile, seed: 7, reducedFlash });
      try {
        const before = snapshot(a);
        a.update(corrupt({ nowMs: 900000, night: 1, weather: { state: 'thunderstorm', precipitation: 1, revision: 37 } }, value));
        assert.deepEqual(snapshot(a), before, `${profile}/${field}: initial rejection`);
        for (const nowMs of [1000, 1000 + first.timeS * 1000 + 10, 1000 + first.timeS * 1000 + 20]) {
          const frame = { nowMs, night: 1, weather: { state: 'thunderstorm', precipitation: 1, revision: 0 } };
          sameResult(a.update(frame), b.update(frame), `${profile}/${field}: fallback anchor`);
          assert.deepEqual(snapshot(a), snapshot(b));
        }
        fallbackCases++;
      } finally { a.dispose(); b.dispose(); }
    }
  }
  t.diagnostic('NX252_FRAMES ' + JSON.stringify({ profiles, modes: 2, rejectedFrames, recoveryFrames, fallbackCases }));

  // Nullish frame fields keep the existing ?? defaults. Unconsumed fields never
  // become a reason to reject a frame, and rejected frames do not read the clock.
  const savedNow = Date.now;
  try {
    let now = 1000, clockReads = 0;
    Date.now = () => { clockReads++; return now; };
    for (const profile of profiles) for (const omitted of [null, undefined]) {
      const a = createLightning({ profile, seed: 7, reducedFlash: false });
      const b = createLightning({ profile, seed: 7, reducedFlash: false });
      try {
        const before = snapshot(a), reads = clockReads;
        a.update({ night: NaN, weather: storm });
        assert.equal(clockReads, reads, 'invalid frame must not sample Date.now');
        assert.deepEqual(snapshot(a), before);
        const nullable = { nowMs: omitted, night: omitted, wind: NaN, realDt: Infinity, dt: -Infinity,
          weather: { state: 'thunderstorm', revision: 0, nowMs: omitted, transitionStart: omitted, precipitation: 1 } };
        sameResult(a.update(nullable), b.update({ night: 1,
          weather: { state: 'thunderstorm', revision: 0, precipitation: 1 } }), 'nullish initial defaults');
        assert.equal(a.info().clockSource, 'local UTC');
        now = 1000 + first.timeS * 1000 + 20;
        sameResult(a.update(nullable), b.update({ night: 1,
          weather: { state: 'thunderstorm', revision: 0, precipitation: 1 } }), 'nullish fallback anchor');
        assert.deepEqual(snapshot(a), snapshot(b));
        const fromWeather = { nowMs: omitted, night: omitted, wind: NaN, dt: NaN, realDt: NaN,
          weather: { ...storm, nowMs: valid.nowMs } };
        sameResult(a.update(fromWeather), b.update(valid), 'weather clock and ignored frame fields');
        assert.deepEqual(snapshot(a), snapshot(b));
        const noRain = { ...valid, weather: { ...storm, precipitation: omitted } };
        sameResult(a.update(noRain), b.update({ ...valid, weather: { ...storm, precipitation: 0 } }), 'nullish precipitation');
        assert.deepEqual(snapshot(a), snapshot(b));
      } finally { a.dispose(); b.dispose(); now = 1000; }
    }
    const a = createLightning(), b = createLightning({ profile: { id: 'T0' } });
    try { sameResult(a.update({ weather: null, nowMs: 1 }), b.update({ nowMs: 1 }), 'omitted weather/profile'); }
    finally { a.dispose(); b.dispose(); }
  } finally { Date.now = savedNow; }

  let scheduleCases = 0;
  for (const fixture of fixtures) {
    const { seed, revision } = fixture, options = { seed, revision, durationS: 600 };
    const schedule = lightningSchedule(options), json = JSON.stringify(schedule);
    assert.equal(schedule.length, fixture.count);
    assert.equal(Buffer.byteLength(json), fixture.bytes);
    assert.equal(createHash('sha256').update(json).digest('hex'), fixture.sha256, 'finite schedule JSON fixture');
    const longer = lightningSchedule({ ...options, durationS: 10000 });
    for (const durationS of [0, -0, Number.MIN_VALUE, 0.1, 19, 37, 100, 300, 600, 1200,
      schedule[0].timeS - 1e-9, schedule[0].timeS, schedule[0].timeS + 1e-9]) {
      const prefix = lightningSchedule({ ...options, durationS });
      assert.equal(JSON.stringify(prefix), JSON.stringify(longer.filter(row => row.timeS <= durationS)), 'duration prefix bytes');
      scheduleCases++;
    }
    assert.equal(JSON.stringify(lightningSchedule({ ...options, reducedFlash: true })), json);
    assert.equal(JSON.stringify(lightningSchedule({ seed, revision })), json);
    for (const row of schedule) {
      assert.equal(thunderDelayS(row.distanceM), row.distanceM / WEATHER_DATA.lightning.soundSpeedMs);
      assert.ok(row.pulses.length >= 2 && row.pulses.length <= 4);
      assert.ok(row.pulses.every(p => p.durationS >= .04 && p.durationS <= .09));
    }
  }
  assert.deepEqual(lightningSchedule({ seed: null, revision: null }), lightningSchedule());
  assert.deepEqual(lightningSchedule({ seed: undefined, revision: undefined, durationS: undefined }), lightningSchedule());
  t.diagnostic('NX252_SCHEDULES ' + JSON.stringify({ fixtures, scheduleCases }));

  for (const value of [NaN, Infinity, -Infinity, null, '1', false, {}, 1n, Symbol('number')]) {
    assert.throws(() => thunderDelayS(value), RangeError);
    for (const field of ['hemiMul', 'skyAdd', 'night']) assert.throws(() => luminanceProxy({ [field]: value }), RangeError);
  }
  assert.throws(() => thunderDelayS(), RangeError);
  assert.equal(luminanceProxy(), 0);
  assert.equal(luminanceProxy({ hemiMul: undefined, skyAdd: undefined, night: undefined }), 0);
  for (const distance of [-Number.MAX_VALUE, -343, -0, 0, 343, 6000, Number.MAX_VALUE]) {
    assert.equal(thunderDelayS(distance), Math.max(0, distance) / WEATHER_DATA.lightning.soundSpeedMs);
    assert.ok(Number.isFinite(thunderDelayS(distance)));
  }
  for (const night of [-10, 0, .5, 1, 10]) for (const hemiMul of [-2, 0, 1, 6]) for (const skyAdd of [-2, 0, 6]) {
    const ambient = 1 + (LIGHT_DATA.ambientAssumed.wall - 1) * Math.max(0, Math.min(1, night));
    assert.equal(luminanceProxy({ hemiMul, skyAdd, night }), ambient * Math.max(0, hemiMul - 1) + Math.max(0, skyAdd));
  }

  const importEvidence = boundedChild(`
    import assert from 'node:assert/strict';
    await import('three');
    for (const key of ['window', 'document', 'matchMedia']) Object.defineProperty(globalThis, key, {
      configurable: true, get() { throw Error(key + ' accessed'); }
    });
    const { createLightning, lightningSchedule, luminanceProxy, thunderDelayS } = await import(${JSON.stringify(moduleUrl)});
    assert.equal(lightningSchedule({ durationS: 0 }).length, 0);
    assert.equal(luminanceProxy(), 0); assert.equal(thunderDelayS(343), 1);
    for (const profile of ${JSON.stringify(profiles)}) {
      const fx = createLightning({ profile: { id: profile } });
      await fx.ready;
      assert.equal(!!fx.object, ['T2M', 'T2', 'T3'].includes(profile));
      const last = fx.update({ nowMs: 1 });
      fx.dispose(); fx.dispose();
      assert.equal(fx.update({ nowMs: Infinity }), last);
    }
    console.log(JSON.stringify({ noDOM: true, profiles: ${JSON.stringify(profiles)} }));
  `, 'no-DOM import/profile controls');
  t.diagnostic('NX252_IMPORT ' + importEvidence);
});
