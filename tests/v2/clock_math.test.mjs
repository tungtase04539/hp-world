import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS, gameTime, gameHourFloat, realMsUntilGameHour, vnDay, isDayPlayed } from '../../js/shared/v2/clock.js';
const hour = GAME_DAY_S * 1000 / 24, at = h => V2_CLOCK_EPOCH_MS + h * hour;
test('linear drifting clock, epoch, half days and calendar boundaries', () => {
  assert.equal(GAME_DAY_S, 7175);
  assert.equal(hour / 1000, GAME_DAY_S / 24);
  assert.equal(gameHourFloat(V2_CLOCK_EPOCH_MS), 0);
  assert.equal(gameTime(at(24)).day, 1);
  assert.equal(gameTime(at(-1)).day, -1);
  for(let h=0;h<24;h++) {
    const t=gameTime(at(h+.01));
    assert.equal(t.hour,h);
    assert.equal(t.phase,h>=6&&h<18?'day':'night');
    assert.equal(t.nightShift,h>=22||h<6);
    assert.equal(t.golden,h===6||h===17);
  }
  assert.equal(12 * hour, 3587500);
  assert.ok(Math.abs(gameHourFloat(at(0)+86400000)-1.0035)<.01);
  assert.equal(vnDay(Date.UTC(2026,10,1,16,59,59)), '2026-11-01');
  assert.equal(vnDay(V2_CLOCK_EPOCH_MS), '2026-11-02');
  assert.ok(Math.abs(realMsUntilGameHour(at(23),1)-2*hour)<.001);
  assert.equal(realMsUntilGameHour(at(0),0),0);
  assert.equal(isDayPlayed(9.999),false); assert.equal(isDayPlayed(10),true);
});
test('invalid clock input returns typed errors or zero', () => {
  for(const bad of [NaN, Infinity, null, 'today', 1e30]) {
    assert.equal(gameTime(bad).ok,false); assert.equal(vnDay(bad).ok,false);
    assert.equal(gameHourFloat(bad),0); assert.equal(realMsUntilGameHour(bad,6),0);
  }
});
