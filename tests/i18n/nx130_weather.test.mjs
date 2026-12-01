import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import * as weather from '../../js/weather.js';
import * as gameClock from '../../js/shared/v2/clock.js';

const THREE = await import('three');
const { createWeather } = await import('../../js/weatherfx.js');
const { STATES, weatherLabel, createWeatherSchedule, WEATHER_EPOCH } = weather;
const expected = {
  vi: { clear: { day: 'Nắng', night: 'Trời quang' }, cloudy: 'Nhiều mây', overcast: 'Âm u',
    drizzle: 'Mưa phùn / nồm', showers: 'Mưa rào', thunderstorm: 'Dông', fog: 'Sương sớm',
    cold: 'Gió mùa lạnh', humid: 'Nóng oi' },
  en: { clear: { day: 'Sunny', night: 'Clear skies' }, cloudy: 'Cloudy', overcast: 'Overcast',
    drizzle: 'Drizzle / damp', showers: 'Showers', thunderstorm: 'Thunderstorm', fog: 'Morning mist',
    cold: 'Cold monsoon wind', humid: 'Hot and humid' },
};
const text = (state, hour, language) => state === 'clear'
  ? expected[language].clear[hour < 6 || hour >= 18 ? 'night' : 'day']
  : expected[language][state];
const withoutLabel = ({ label, ...sample }) => sample;

function globals(values, run) {
  const saved = new Map(Object.keys(values).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  try {
    for (const [key, value] of Object.entries(values)) {
      Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    }
    return run();
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}
const rootLanguage = (language, run) => globals({ document: { documentElement: { lang: language } } }, run);

test('existing weatherLabel translates all nine states before importing the new table', async () => {
  const hours = [5.999, 6, 17.999, 18];
  const actual = rootLanguage('en', () => hours.map(hour => STATES.map(state => weatherLabel(state, hour))));
  assert.deepEqual(actual, hours.map(hour => STATES.map(state => text(state, hour, 'en'))),
    'the existing API must return English labels, not untranslated Vietnamese');

  // Base fails above on real labels, so a missing new module is never the red signal.
  const { WEATHER_LABELS, weatherText } = await import('../../js/i18n_weather.js');
  assert.equal(typeof weatherText, 'function');
  assert.deepEqual(WEATHER_LABELS, expected);
  assert.deepEqual(Object.keys(WEATHER_LABELS).sort(), ['en', 'vi']);
  assert.ok(Object.isFrozen(WEATHER_LABELS));
  for (const language of ['vi', 'en']) {
    assert.deepEqual(Object.keys(WEATHER_LABELS[language]).sort(), [...STATES].sort());
    assert.ok(Object.isFrozen(WEATHER_LABELS[language]));
    assert.ok(Object.isFrozen(WEATHER_LABELS[language].clear));
    for (const hour of hours) for (const state of STATES) {
      const label = weatherText(state, hour, language);
      assert.equal(label, text(state, hour, language));
      assert.equal(typeof label, 'string');
      assert.ok(label.trim().length > 0);
      if (language === 'en') assert.match(label, /^[\x20-\x7e]+$/, `${state}: English must have no Vietnamese diacritics`);
    }
  }
  assert.throws(() => { WEATHER_LABELS.en.cloudy = 'changed'; }, TypeError);
  assert.throws(() => { WEATHER_LABELS.vi.clear.day = 'changed'; }, TypeError);
  const unknowns = ['hail', '', null, undefined, 0, false, Object.freeze({ state: 'unknown' })];
  for (const language of ['vi', 'en', 'fr', '', 'EN', 'en-US', 'constructor', null, undefined]) {
    for (const state of unknowns) assert.equal(weatherText(state, 12, language), state);
    for (const state of STATES) assert.equal(weatherText(state, 12, language), text(state, 12, language === 'en' ? 'en' : 'vi'));
  }
  globals({ document: null, window: null, localStorage: null }, () => {
    Object.defineProperty(globalThis, 'document', { configurable: true, get() { throw Error('pure helper read document'); } });
    Object.defineProperty(globalThis, 'window', { configurable: true, get() { throw Error('pure helper read window'); } });
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw Error('pure helper read storage'); } });
    assert.equal(weatherText('clear', 18, 'en'), 'Clear skies');
    assert.equal(weatherText('drizzle', 12, 'vi'), 'Mưa phùn / nồm');
  });
});

test('the wrapper keeps exact Vietnamese copy and the existing clear day/night boundaries', () => {
  for (const language of ['vi', 'en']) rootLanguage(language, () => {
    for (const hour of [-1, 0, 5.999, 6, 17.999, 18, 24]) {
      for (const state of STATES) assert.equal(weatherLabel(state, hour), text(state, hour, language));
    }
  });
});

test('the wrapper reads the current root language and preserves unknown inputs and VI fallbacks', () => {
  rootLanguage('en', () => {
    const root = document.documentElement;
    for (const language of ['en', 'vi', 'en']) {
      root.lang = language;
      for (const state of STATES) assert.equal(weatherLabel(state, 12), text(state, 12, language));
    }
  });
  for (const language of ['fr', '', 'EN', 'en-US', 'constructor', null, undefined]) rootLanguage(language, () => {
    for (const state of STATES) assert.equal(weatherLabel(state, 12), text(state, 12, 'vi'));
  });
  for (const language of ['vi', 'en']) rootLanguage(language, () => {
    for (const state of ['hail', '', undefined, null, 0, false]) assert.equal(weatherLabel(state, 12), state);
  });
  for (const document of [undefined, null, {}, { documentElement: null }]) {
    globals({ document }, () => assert.equal(weatherLabel('clear', 12), 'Nắng'));
  }
});

test('one existing schedule switches en -> vi -> en without a reload or non-label changes', () => {
  rootLanguage('en', () => {
    const schedule = createWeatherSchedule();
    const at = WEATHER_EPOCH + 1234567;
    let original;
    for (const language of ['en', 'vi', 'en']) {
      document.documentElement.lang = language;
      const sample = schedule.sample(at);
      assert.equal(sample.label, text(sample.state, sample.hour, language));
      original ??= withoutLabel(sample);
      assert.deepEqual(withoutLabel(sample), original);
    }
  });
});

test('the real weatherfx update re-labels every forced state at display hours and on language switches', () => {
  const scene = new THREE.Scene();
  const dayNight = { mode: 'fast', hours: 12, night: 0, syncTo() {}, setWeather(sample) { this.sample = sample; } };
  const clock = { now: WEATHER_EPOCH + 1234567, dayEpoch: WEATHER_EPOCH, dayLength: 1440, key: 'solo' };
  const shared = [weather.WEATHER_WET_U, weather.WEATHER_SURFACE_U.time,
    weather.WEATHER_SURFACE_U.rain, weather.WEATHER_SURFACE_U.night];
  const saved = shared.map(uniform => uniform.value);
  globals({ document: { documentElement: { lang: 'en' } }, window: new EventTarget(),
    location: { hostname: 'localhost', search: '?qa=1&time=12' } }, () => {
    const api = createWeather(scene, {}, dayNight, { online: false, weatherClock: () => clock });
    try {
      for (const state of STATES) {
        assert.equal(api.force(state, true), true);
        for (const hour of [5.999, 6, 17.999, 18]) {
          dayNight.hours = hour;
          let original;
          for (const language of ['en', 'vi', 'en']) {
            document.documentElement.lang = language;
            const sample = api.update();
            assert.equal(sample.label, text(state, hour, language));
            assert.equal(api.current.label, sample.label);
            assert.equal(api.rendered.label, sample.label);
            assert.equal(dayNight.sample.label, sample.label);
            original ??= withoutLabel(sample);
            assert.deepEqual(withoutLabel(sample), original);
          }
        }
      }
    } finally {
      api.dispose();
      shared.forEach((uniform, i) => { uniform.value = saved[i]; });
    }
  });
});

test('a cold server import has no document/window and retains all original Vietnamese results', () => {
  const moduleURL = new URL('../../js/weather.js', import.meta.url).href;
  const script = `
    import assert from 'node:assert/strict';
    delete globalThis.document; delete globalThis.window; delete globalThis.location;
    const weather = await import(${JSON.stringify(moduleURL)});
    assert.equal('document' in globalThis, false);
    assert.equal('window' in globalThis, false);
    const expected = ${JSON.stringify(expected.vi)};
    for (const hour of [5.999, 6, 17.999, 18]) for (const state of weather.STATES) {
      const label = state === 'clear' ? expected.clear[hour < 6 || hour >= 18 ? 'night' : 'day'] : expected[state];
      assert.equal(weather.weatherLabel(state, hour), label);
    }
    const sample = weather.createWeatherSchedule().sample(weather.WEATHER_EPOCH);
    assert.equal(sample.label, weather.weatherLabel(sample.state, sample.hour));
    Object.defineProperty(globalThis, 'document', { configurable: true, get() { throw Error('import read document'); } });
    await import(${JSON.stringify(moduleURL + '?nx130-inert')});
    console.log('SERVER_IMPORT_INERT VI_PARITY PASS');
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '--eval', script], {
    encoding: 'utf8', timeout: 20000, maxBuffer: 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'SERVER_IMPORT_INERT VI_PARITY PASS');
});

function captureSchedules(language) {
  const cases = [];
  for (const month of [0, 2, 6, 9]) for (const timeMode of ['fast', 'vietnam', 'pho']) {
    for (const seed of [0, 0x48505735, 0xffffffff]) {
      const epoch = Date.UTC(2026, month, 15);
      const options = { seed, epoch, dayEpoch: epoch + 123456, dayLength: 1440, timeMode };
      const schedule = createWeatherSchedule({ ...options, gameClock });
      const offsets = [0, .01, 10000, 44999, 45000, 59999, 60000, 89999, 90000,
        300000, 700000, 3600000, 21600000, 86400000, 259200000, 60000, 864000000];
      const samples = offsets.map(offset => {
        const sample = schedule.sample(epoch + offset);
        assert.equal(sample.label, text(sample.state, sample.hour, language));
        return withoutLabel(sample);
      });
      cases.push({ options, samples, events: structuredClone(schedule.events) });
    }
  }
  return { states: STATES, presets: weather.PRESETS, seasons: weather.SEASONS,
    holds: weather.HOLDS, version: weather.WEATHER_VERSION, seed: weather.WEATHER_SEED,
    epoch: WEATHER_EPOCH, cases };
}

test('all non-label schedule fields and constants match the base across fixed seeds, clocks and seasons', () => {
  // SHA-256 of the complete non-label JSON captured from dispatch base before runtime edits.
  const baseSHA = '86dc2822631d005f69593fca9b34f9e90b99bc0e0c41a4fa1d203902771d35e1';
  for (const language of ['en', 'vi']) rootLanguage(language, () => {
    const snapshot = captureSchedules(language);
    assert.equal(snapshot.cases.length, 36);
    assert.deepEqual([...new Set(snapshot.cases.flatMap(row => row.samples.map(sample => sample.state)))].sort(), [...STATES].sort());
    assert.equal(createHash('sha256').update(JSON.stringify(snapshot)).digest('hex'), baseSHA);
  });
});
