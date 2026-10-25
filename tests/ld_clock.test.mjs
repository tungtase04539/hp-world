import test from 'node:test';
import assert from 'node:assert/strict';
import { vnDayT, vnHour, loadTimeMode, saveTimeMode } from '../js/game_time.js';
import { ClockSync } from '../js/shared/clock.js';
import { createWeatherSchedule } from '../js/weather.js';

test('Vietnam clock follows UTC+7 at four daylight boundaries', () => {
  for (const hour of [0, 6, 12, 18]) {
    const utc = Date.UTC(2026, 9, 25, hour - 7);
    assert.equal(vnHour(utc), hour);
    assert.equal(vnDayT(utc), hour / 24);
  }
});

test('time mode defaults to Vietnam and can switch during a session', () => {
  const saved = globalThis.localStorage, win = globalThis.window;
  const values = new Map(), events = [];
  globalThis.localStorage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  globalThis.window = { dispatchEvent: event => events.push(event.detail) };
  try {
    assert.equal(loadTimeMode(), 'vietnam');
    saveTimeMode('fast'); assert.equal(loadTimeMode(), 'fast');
    saveTimeMode('vietnam'); assert.equal(loadTimeMode(), 'vietnam');
    assert.deepEqual(events, ['fast', 'vietnam']);
  } finally { globalThis.localStorage = saved; globalThis.window = win; }
});

test('two clients with different local clocks resolve the same server hour', () => {
  const server = Date.UTC(2026, 9, 25, 11); // 18:00 in Vietnam
  const a = new ClockSync(), b = new ClockSync();
  a.addSample(server - 120_000, server, server - 120_000);
  b.addSample(server + 300_000, server, server + 300_000);
  assert.equal(vnHour(a.serverNow(server - 120_000)), 18);
  assert.equal(vnHour(b.serverNow(server + 300_000)), 18);
});

test('weather schedule uses the same Vietnam hour in real-time mode', () => {
  const schedule = createWeatherSchedule({ timeMode: 'vietnam' });
  assert.equal(schedule.hourAt(Date.UTC(2026, 9, 25, 23)), 6);
  assert.equal(schedule.hourAt(Date.UTC(2026, 9, 25, 5)), 12);
});
