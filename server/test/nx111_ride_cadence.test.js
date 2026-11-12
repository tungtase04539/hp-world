import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('NX111 delayed movement does not bank travel time across stationary WS heartbeats', {timeout: 285000}, async t => {
  const {runSocialScenario} = await import('../bots/v2_scen_social.mjs');
  const root = process.env.OUT ?? os.tmpdir();
  await fs.mkdir(root, {recursive: true});
  const dir = await fs.mkdtemp(path.join(root, 'nx111-cadence-'));
  const setTimeout = globalThis.setTimeout;
  let delayed = 0;
  // Delay one movement tick, leaving the real server, WS heartbeats, validator
  // and clocks running. The next position must not spend this stationary time.
  t.mock.method(globalThis, 'setTimeout', (callback, ms, ...args) => {
    if (!delayed && ms === 100 && /\bat runRide\b/.test(new Error().stack ?? '')) {
      delayed++;
      return setTimeout(callback, 4000, ...args);
    }
    return setTimeout(callback, ms, ...args);
  });
  const summary = await runSocialScenario({seed: 111, runId: 'nx111_cadence',
    out: path.join(dir, 'ride.jsonl'), only: ['rental', 'ride'], signal: t.signal});
  assert.equal(delayed, 1, 'the controller must encounter the delayed movement tick');
  assert.equal(summary.status, 'GO', JSON.stringify(summary.failures));
  assert.equal(summary.ride.completed, 3);
  assert.equal(summary.ride.capRefusal, 'pair_cap');
  assert.equal(summary.ride.wireCorrections, 0);
  assert.equal(summary.ride.decodeErrors, 0);
  assert.equal(summary.controls.independence, 'PASS');
  assert.equal(summary.capture.reconciliationOk, true);
  assert.equal(summary.capture.unexpectedErrors, 0);
  assert.equal(summary.shutdown, 'PASS');
  for (const cell of summary.ride.cells) {
    assert.equal(cell.seated, true);
    assert.equal(cell.counted, true);
    assert.ok(cell.travelledM >= Math.max(150, .6 * cell.plannedM));
    assert.ok(cell.destinationErrorM <= 40);
    assert.ok(cell.minStateSpacingMs >= 45);
    assert.ok(cell.freshDriverMs <= 2500 && cell.freshPassengerMs <= 2500);
  }
});
