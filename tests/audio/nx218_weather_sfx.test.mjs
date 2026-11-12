import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

// Register the repository's engine loader before importing the actual schedule.
await import('../net/register.mjs');
const { lightningSchedule } = await import('../../js/gfx/weather/lightning.js');
const { planThunderCues } = await import('../../js/weather_audio/thunder_cues.js');
const { WEATHER_DATA } = await import('../../js/gfx/weather/weather_data.js');
const { WEATHER_SFX_VERSION, GUST_MIN_WIND, gustSchedule, createWeatherSfx, installWeatherSfx }
  = await import('../../js/audio/weather_sfx.js');

const START = 1_800_000_000_000;
const revision = 37;
const storm = { revision, state: 'thunderstorm', precipitation: 1, wind: .8, transitionStart: START };
const plan = (rev = revision, durationS = 600, seed = 0) => planThunderCues({
  schedule: lightningSchedule({ seed, revision: rev, durationS }),
  listener: { x: 0, z: 0 }, state: 'thunderstorm', precipitation: 1,
});
const near = (actual, expected, tolerance = 1e-9) => assert.ok(Number.isFinite(actual)
  && Math.abs(actual - expected) <= tolerance, `${actual} != ${expected} +/- ${tolerance}`);

function harness(weather = storm, options = {}) {
  let nowMs = START;
  const calls = [];
  const fx = createWeatherSfx({ audio: { event(...args) { calls.push({ args, nowMs }); } }, ...options });
  return {
    fx, calls,
    atS(seconds, sample = weather) { nowMs = START + seconds * 1000; fx.update(sample, nowMs); },
  };
}
function drive(h, fromS, toS, sample) {
  for (let ms = fromS * 1000; ms <= toS * 1000; ms += 16) h.atS(ms / 1000, sample);
  h.atS(toS, sample);
}
const events = (h, name) => h.calls.filter(call => call.args[0] === name);
function assertTimes(calls, times, anchorS = 0) {
  assert.equal(calls.length, times.length);
  for (let i = 0; i < calls.length; i++) {
    assert.equal(calls[i].args.length, 1, 'weather cues have no position or gain argument');
    const errorMs = calls[i].nowMs - START - (anchorS + times[i]) * 1000;
    assert.ok(errorMs >= -.001 && errorMs <= 50, `cue ${i} timing error ${errorMs} ms`);
  }
}

test('NX218: seed 0 emits every real planned thunder cue once over 600 seconds and records the trace', () => {
  const cues = plan();
  assert.ok(cues.length > 0 && cues.at(-1).atS <= 600, 'fixture revision includes its entire plan within 600 s');
  const h = harness();
  drive(h, 0, 600);
  assertTimes(events(h, 'weather.lightning'), cues.map(cue => cue.atS));
  const gusts = gustSchedule({ seed: 0, revision, wind: storm.wind, durationS: 600 });
  assertTimes(events(h, 'weather.gust'), gusts.map(cue => cue.timeS));
  assert.deepEqual(h.fx.info(), {
    revision, fired: { thunder: cues.length, gust: gusts.length }, dropped: 0, lastGainDb: cues.at(-1).gainDb,
  });
  h.atS(600);
  assert.equal(h.calls.length, cues.length + gusts.length);
  const snapshot = h.fx.info(); snapshot.fired.thunder = -1;
  assert.equal(h.fx.info().fired.thunder, cues.length, 'info returns a snapshot');
  if (process.env.OUT) {
    const thunderCalls = events(h, 'weather.lightning'), gustCalls = events(h, 'weather.gust');
    const trace = { seed: 0, revision, durationS: 600,
      cues: cues.map((cue, i) => ({ atS: cue.atS, firedAtS: (thunderCalls[i].nowMs - START) / 1000,
        errMs: thunderCalls[i].nowMs - START - cue.atS * 1000, gainDb: cue.gainDb })),
      gusts: gusts.map((cue, i) => ({ atS: cue.timeS, firedAtS: (gustCalls[i].nowMs - START) / 1000,
        errMs: gustCalls[i].nowMs - START - cue.timeS * 1000 })),
    };
    writeFileSync(resolve(process.env.OUT, 'thunder_trace.json'), JSON.stringify(trace, null, 2) + '\n');
  }
});

test('NX218: inactive states and subthreshold rain emit no thunder; the authored minimum is inclusive', () => {
  for (const [state, precipitation] of [['clear', 1], ['showers', 1], ['thunderstorm', .59]]) {
    const h = harness({ ...storm, state, precipitation, wind: 0 });
    drive(h, 0, 600);
    assert.deepEqual(h.calls, [], `${state} at ${precipitation}`);
  }
  const h = harness({ ...storm, precipitation: WEATHER_DATA.lightning.minIntensity, wind: 0 });
  drive(h, 0, 600);
  assertTimes(h.calls, plan().map(cue => cue.atS));
  const clear = harness({ ...storm, state: 'clear', wind: 1 });
  drive(clear, 0, 600);
  assert.deepEqual(clear.calls, [], 'inactive states also suppress gusts');
});

test('NX218: changing revision mid-delay cancels the old plan and resets all counters', () => {
  const oldStrikes = lightningSchedule({ seed: 0, revision, durationS: 600 });
  const changeS = oldStrikes[1].timeS;
  assert.ok(changeS < plan()[1].atS);
  const h = harness({ ...storm, wind: 0 });
  drive(h, 0, Math.floor(changeS));
  assert.equal(h.fx.info().fired.thunder, 1);
  assert.equal(h.fx.info().lastGainDb, plan()[0].gainDb);
  const oldCount = h.calls.length;
  const next = { ...storm, revision: revision + 1, transitionStart: START + changeS * 1000, wind: 0 };
  h.atS(changeS, next);
  assert.deepEqual(h.fx.info(), { revision: next.revision, fired: { thunder: 0, gust: 0 }, dropped: 0, lastGainDb: null });
  drive(h, changeS + .016, changeS + 600, next);
  const expected = plan(next.revision).filter(cue => cue.atS <= 600);
  const newCalls = h.calls.slice(oldCount);
  assertTimes(newCalls, expected.map(cue => cue.atS), changeS);
  assert.ok(newCalls.every(call => call.nowMs > START + (changeS + expected[0].atS - .05) * 1000));
});

test('NX218: joining at 300 seconds and a 30 second clock jump drop stale thunder instead of replaying it', () => {
  const cues = plan(), h = harness({ ...storm, wind: 0 });
  h.atS(300);
  const past = cues.filter(cue => cue.atS <= 300);
  assert.equal(h.fx.info().dropped, past.filter(cue => 300 - cue.atS > 1).length);
  assert.equal(h.calls.length, past.filter(cue => 300 - cue.atS <= 1).length);
  assert.ok(h.calls.length <= 1);
  const before = h.fx.info(); h.atS(300); assert.deepEqual(h.fx.info(), before);

  const jump = harness({ ...storm, wind: 0 });
  const fromS = cues[1].atS - 15, toS = fromS + 30;
  drive(jump, 0, Math.floor(fromS)); jump.atS(fromS);
  const oldCount = jump.calls.length;
  jump.atS(toS);
  const observed = cues.filter(cue => cue.atS > fromS && cue.atS <= toS);
  assert.ok(observed.some(cue => toS - cue.atS > 1));
  assert.equal(jump.fx.info().dropped, observed.filter(cue => toS - cue.atS > 1).length);
  assert.equal(jump.calls.length - oldCount, observed.filter(cue => toS - cue.atS <= 1).length);
  assert.ok(jump.calls.length - oldCount <= 1);
});

test('NX218: catch-up boundary, backwards clocks, deactivation and disposal never replay a cue', () => {
  const cue = plan()[0], sample = { ...storm, wind: 0 };
  const recent = harness(sample); recent.atS(cue.atS + .5);
  assert.equal(recent.calls.length, 1);
  assert.equal(recent.fx.info().dropped, 0);
  const stale = harness(sample, { catchUpS: .25 }); stale.atS(cue.atS + .5);
  assert.equal(stale.calls.length, 0); assert.equal(stale.fx.info().dropped, 1);
  const boundary = harness(sample, { catchUpS: .5 }); boundary.atS(cue.atS + .5);
  assert.equal(boundary.calls.length, 1, 'exact catchUpS is still eligible');
  recent.atS(cue.atS - 1); recent.atS(cue.atS + .5);
  assert.equal(recent.calls.length, 1);
  const second = plan()[1]; recent.atS(second.atS - .1);
  recent.atS(second.atS + .01, { ...sample, precipitation: .59 });
  recent.atS(second.atS + .02);
  assert.equal(recent.calls.length, 1, 'inactive windows do not become a backlog');
  recent.fx.dispose(); recent.fx.dispose(); const info = recent.fx.info();
  recent.atS(600); assert.deepEqual(recent.fx.info(), info); assert.equal(recent.calls.length, 1);
});

test('NX218: schedule growth beyond 600 seconds stays on the real lightning prefix', () => {
  for (const seed of [0, 19]) {
    const h = harness({ ...storm, wind: 0 }, { seed });
    drive(h, 0, 1320);
    assertTimes(h.calls, plan(revision, 1440, seed).filter(cue => cue.atS <= 1320).map(cue => cue.atS));
    assert.equal(h.fx.info().dropped, 0);
  }
});

test('NX218: gusts are salted, deterministic, prefix stable and obey the wind interval and jitter', () => {
  assert.equal(GUST_MIN_WIND, .45);
  const original = Math.random; Math.random = () => { throw Error('unexpected random draw'); };
  try {
    for (const wind of [0, .449, undefined, NaN, Infinity]) assert.deepEqual(gustSchedule({ wind, durationS: 600 }), []);
    const input = Object.freeze({ seed: 0, revision, wind: .8, durationS: 600 });
    const rows = gustSchedule(input);
    assert.ok(rows.length > 0 && rows[0].timeS >= 3);
    assert.deepEqual(rows, gustSchedule(input));
    assert.deepEqual(rows, gustSchedule({ ...input, durationS: 1200 }).filter(row => row.timeS <= 600));
    assert.notDeepEqual(rows, gustSchedule({ ...input, seed: 1 }));
    assert.notDeepEqual(rows, gustSchedule({ ...input, revision: revision + 1 }));
    assert.notDeepEqual(rows, gustSchedule({ ...input, wind: .65 }));
    assert.notDeepEqual(rows, lightningSchedule(input).map(row => ({ timeS: row.timeS })));
    for (const wind of [.45, .5, .65, .8, 1]) {
      const intervalS = 40 + (12 - 40) * (wind - .45) / .55;
      let previous = 0;
      for (const row of gustSchedule({ wind, durationS: 1200 })) {
        assert.deepEqual(Object.keys(row), ['timeS']);
        assert.ok(row.timeS - previous >= intervalS * .7 - 1e-9);
        assert.ok(row.timeS - previous <= intervalS * 1.3 + 1e-9);
        previous = row.timeS;
      }
    }
    for (const [state, wind] of [['showers', .5], ['cold', .65], ['thunderstorm', .8]]) {
      const sample = { ...storm, state, wind, precipitation: 0 }, h = harness(sample);
      drive(h, 0, 600);
      assertTimes(h.calls, gustSchedule({ revision, wind, durationS: 600 }).map(row => row.timeS));
      assert.ok(h.calls.every(call => call.args[0] === 'weather.gust'));
    }
  } finally { Math.random = original; }
});

test('NX218: gusts use the current wind sample, drop stale arrivals and reset on revision change', () => {
  const h = harness({ ...storm, state: 'cold', precipitation: 0, wind: .65 });
  const first = gustSchedule({ revision, wind: .65, durationS: 600 })[0].timeS;
  h.atS(first + .016); assert.equal(h.calls.length, 1);
  const quiet = { ...storm, state: 'cold', precipitation: 0, wind: .44 };
  drive(h, first + .032, 300, quiet); assert.equal(h.calls.length, 1);
  const windy = { ...quiet, wind: .8 }, before = h.calls.length;
  const future = gustSchedule({ revision, wind: .8, durationS: 600 }).find(row => row.timeS > 300);
  drive(h, 300, future.timeS + .032, windy);
  assert.equal(h.calls.length, before + 1); near((h.calls.at(-1).nowMs - START) / 1000, future.timeS, .05);
  const joined = harness({ ...windy }); joined.atS(300);
  const past = gustSchedule({ revision, wind: .8, durationS: 600 }).filter(row => row.timeS <= 300);
  assert.equal(joined.fx.info().dropped, past.filter(row => 300 - row.timeS > 1).length);
  assert.ok(joined.calls.length <= 1);
  joined.atS(301, { ...quiet, revision: revision + 1, transitionStart: START + 301000 });
  assert.deepEqual(joined.fx.info(), { revision: revision + 1, fired: { thunder: 0, gust: 0 }, dropped: 0, lastGainDb: null });
});

test('NX218: installer is inert without RAF and uses the sample UTC clock before Date.now', () => {
  const noRaf = installWeatherSfx({ audio: { event() { assert.fail('audio while inert'); } }, raf: null,
    getWeather() { assert.fail('sample while inert'); } });
  noRaf.dispose(); noRaf.dispose();
  const callbacks = new Map(), cancelled = [], calls = []; let handle = 0, sample = { ...storm, wind: 0, now: START };
  const oldHp = Object.getOwnPropertyDescriptor(globalThis, '__hp');
  const oldNow = Date.now;
  globalThis.__hp = { weather: { get rendered() { return sample; } } };
  const run = () => { const [id, callback] = callbacks.entries().next().value; callbacks.delete(id); callback(123); };
  try {
    Date.now = () => { throw Error('finite sample.now must win'); };
    const installed = installWeatherSfx({ audio: { event(...args) { calls.push(args); } },
      raf(callback) { callbacks.set(++handle, callback); return handle; },
      caf(id) { cancelled.push(id); callbacks.delete(id); },
    });
    assert.equal(callbacks.size, 1); assert.equal(calls.length, 0);
    run(); sample = { ...sample, now: START + plan()[0].atS * 1000 }; run();
    assert.deepEqual(calls, [['weather.lightning']]);
    sample = { ...sample, now: NaN }; Date.now = () => START + plan()[1].atS * 1000;
    run(); assert.deepEqual(calls, [['weather.lightning'], ['weather.lightning']]);
    const queued = [...callbacks.values()][0]; installed.dispose(); installed.dispose();
    assert.equal(callbacks.size, 0); assert.deepEqual(cancelled, [handle]);
    queued(456); assert.equal(callbacks.size, 0); assert.equal(calls.length, 2);
  } finally {
    Date.now = oldNow;
    if (oldHp) Object.defineProperty(globalThis, '__hp', oldHp); else delete globalThis.__hp;
  }
});

test('NX218: importing the adapter has no random, timer, listener, AudioContext or global effects', () => {
  // As in XB4d, load the vendored engine before guarding our module. Engine
  // initialization owns UUID draws and precedes this adapter in the game boot.
  const code = `
    import assert from 'node:assert/strict';
    await import('./tests/net/register.mjs');
    await import('three');
    // Node lazily initializes its dispatcher globals when Headers is accessed.
    // Initialize that host dependency before measuring adapter global writes.
    new Headers();
    const touched = [];
    const trap = name => () => { touched.push(name); throw Error(name + ' during adapter import'); };
    Math.random = trap('Math.random');
    globalThis.crypto.getRandomValues = trap('crypto.getRandomValues');
    for (const name of ['setTimeout','setInterval','setImmediate','requestAnimationFrame','addEventListener','AudioContext','webkitAudioContext','fetch']) globalThis[name] = trap(name);
    const before = Object.getOwnPropertyDescriptors(globalThis);
    const api = await import('./js/audio/weather_sfx.js');
    assert.equal(api.WEATHER_SFX_VERSION, 'weather-sfx/1');
    const after = Object.getOwnPropertyDescriptors(globalThis);
    assert.deepEqual(Reflect.ownKeys(after), Reflect.ownKeys(before));
    for (const name of Reflect.ownKeys(before)) for (const field of ['value','get','set','writable','enumerable','configurable']) {
      assert.ok(Object.is(after[name][field], before[name][field]), String(name) + '.' + field + ' changed');
    }
    assert.deepEqual(touched, []);
    api.createWeatherSfx({audio:{event:trap('audio.event')}}).dispose();
    console.log('NX218_IMPORT_EFFECTS 0');
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
    cwd: new URL('../../', import.meta.url), encoding: 'utf8', timeout: 15000,
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /NX218_IMPORT_EFFECTS 0/);
});

test('NX218: audio_game adds exactly one import and one install; the rest matches the base hash', () => {
  const source = readFileSync(new URL('../../js/audio_game.js', import.meta.url), 'utf8');
  const fixture = JSON.parse(readFileSync(new URL('../fixtures/nx218/audio_game_base.json', import.meta.url), 'utf8'));
  const added = ["import { installWeatherSfx } from './audio/weather_sfx.js';", 'installWeatherSfx({audio});'];
  for (const line of added) assert.equal(source.split('\n').filter(row => row === line).length, 1, line);
  const original = source.split('\n').filter(line => !added.includes(line)).join('\n');
  assert.equal(createHash('sha256').update(original).digest('hex'), fixture.sha256);
});

test('NX218: every Provides signature is present and the exported API is usable', () => {
  const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
  const source = read('js/audio/weather_sfx.js');
  for (const regex of [
    /export const WEATHER_SFX_VERSION\s*=\s*['"]weather-sfx\/1['"]/, /export function createWeatherSfx\b/,
    /export function installWeatherSfx\b/, /export function gustSchedule\b/, /planThunderCues/,
  ]) assert.match(source, regex);
  assert.match(read('js/audio_game.js'), /installWeatherSfx\(/);
  assert.match(read('tests/fixtures/nx218/event_coverage.json'), /"allowlist"/);
  assert.equal(WEATHER_SFX_VERSION, 'weather-sfx/1');
  for (const fn of [createWeatherSfx, installWeatherSfx, gustSchedule]) assert.equal(typeof fn, 'function');
});
