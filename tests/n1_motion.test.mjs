import test from 'node:test';
import assert from 'node:assert/strict';
import { n1Clip, n1Interval } from '../js/n1_motion.js';

test('locomotion thresholds retain state around walk/run boundaries', () => {
  assert.equal(n1Clip({ speed: 0 }), 'Idle');
  assert.equal(n1Clip({ speed: 0.12 }), 'Idle');
  assert.equal(n1Clip({ speed: 0.12, previous: 'Walk' }), 'Walk');
  assert.equal(n1Clip({ speed: 1.5 }), 'Walk');
  assert.equal(n1Clip({ speed: 3 }), 'Walk');
  assert.equal(n1Clip({ speed: 3, previous: 'Run' }), 'Walk');
  assert.equal(n1Clip({ speed: 4, previous: 'Run' }), 'Run');
  assert.equal(n1Clip({ speed: 4 }), 'Walk');
  assert.equal(n1Clip({ speed: 7 }), 'Run');
});
test('seating wins over stale speed; movement wins over stationary gestures', () => {
  assert.equal(n1Clip({ seated: true, speed: 5, phone: true, wave: true }), 'Sit');
  assert.equal(n1Clip({ speed: 1, phone: true, wave: true }), 'Walk');
  assert.equal(n1Clip({ phone: true, wave: true }), 'Wave');
  assert.equal(n1Clip({ phone: true }), 'Phone');
  assert.equal(n1Clip({ speed: NaN }), 'Idle');
  assert.equal(n1Clip({ speed: Infinity }), 'Idle');
});
test('distant updates are sparse, tier-aware and safe for local actors', () => {
  assert.equal(n1Interval(0, 1), 0);
  assert.equal(n1Interval(NaN, 3), 0);
  assert.equal(n1Interval(20, 1), 1 / 15);
  assert.equal(n1Interval(20, 3), 1 / 30);
  assert.equal(n1Interval(40, 3), 1 / 10);
  assert.equal(n1Interval(80, 1), 1 / 5);
});
