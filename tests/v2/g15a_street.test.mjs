import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { activeEvents, zoneEventsForDay, eventModifiers } from '../../js/shared/v2/events.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as E } from '../../js/shared/v2/clock.js';
const events = JSON.parse(fs.readFileSync(new URL('../../content/v2/events.json', import.meta.url)));
const economy = JSON.parse(fs.readFileSync(new URL('../../content/v2/economy.json', import.meta.url)));
const tables = { events, world_v2: { streetSeed: 'v2-street-events' } };
test('G15a exact G0 occurrences, affinities, durations and modifiers, one shared seed', async () => {
  const { streetEventsAt, streetScheduleForDay, streetModifiers } = await import('../../js/shared/v2/world/street.js');
  assert.equal(events.rows.length, 12); assert.equal(economy.modifierCap, .35);
  assert.ok(Object.isFrozen(streetEventsAt));
  for (let day = -2; day <= 8; day++) for (let z = 1; z <= 8; z++) {
    const zone = `K${z}`, schedule = streetScheduleForDay(tables, zone, day);
    assert.deepEqual(schedule, zoneEventsForDay(events, zone, day, 'v2-street-events'));
    assert.ok(schedule.length >= 1 && schedule.length <= 2);
    for (const e of schedule) {
      assert.ok(e.durationGameHours >= 1 && e.durationGameHours <= 3);
      assert.ok(events.rows.find(r => r.id === e.type).zoneWeights[zone] > 0);
      for (const hour of [e.startHour, e.endHour - .01, e.endHour]) {
        const now = Math.ceil(E + (day + hour / 24) * GAME_DAY_S * 1000);
        const actual = streetEventsAt(tables, zone, now);
        assert.deepEqual(actual, activeEvents(events, zone, now, 'v2-street-events'));
        assert.ok(Object.isFrozen(actual) && actual.every(Object.isFrozen));
        for (const job of ['boc_xep', 'xe_om', 'sua_xe']) assert.deepEqual(streetModifiers(tables, actual, job), eventModifiers(events, actual, job));
      }
    }
  }
  assert.deepEqual(events.rows.find(r => r.id === 'tau_vao').jobModifiers.map(m => m.add), [.2, .2, .2]);
  assert.ok(events.rows.filter(r => r.id !== 'tau_vao').flatMap(r => r.jobModifiers).every(m => m.add === .1));
  for (const bad of [NaN, Infinity, E + .5, -1, 8e15]) assert.equal(streetEventsAt(tables, 'K1', bad).ok, false);
  assert.equal(streetEventsAt(tables, 'k1', E).ok, false);
  assert.equal(streetEventsAt({ ...tables, world_v2: { streetSeed: 'other' } }, 'K1', E).ok, false);
});
