import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlaytime } from '../src/game/playtime.js';
import { vnDayKey, msUntilVnMidnight } from '../../js/shared/safety.js';

const NOON = Date.parse('2026-11-17T05:00:00Z');
const MIDNIGHT = Date.parse('2026-11-17T17:00:00Z');
const observed = promise => promise.then(
  value => ({ ok: true, value }),
  error => ({ ok: false, error }),
);
const rejectedWith = (outcome, error) => {
  assert.equal(outcome.ok, false, 'an unavailable read must reject, never admit or return zero');
  assert.equal(outcome.error, error, 'preserve the original database error');
};
function barrier() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const request = (playtime, accountId, i) => i % 2
  ? playtime.blocked(accountId, '16-17')
  : playtime.usedTodayS(accountId);
function assertBudget(outcomes, now = NOON) {
  for (const [i, outcome] of outcomes.entries()) {
    assert.deepEqual(outcome, { ok: true, value: i % 2
      ? { blocked: true, retryAfterS: Math.ceil(msUntilVnMidnight(now) / 1000) }
      : 3600 });
  }
}

for (const mode of ['synchronous throw', 'asynchronous rejection']) {
  test(`G1 ${mode}: both APIs fail closed, then recover the persisted 3600s (primary BASE-red for synchronous throw)`, async () => {
    const unavailable = new Error(`synthetic ${mode}`);
    const accountId = 'minor-recovery';
    let reads = 0;
    const playtime = createPlaytime({ now: () => NOON, db: {
      one(_sql, params) {
        assert.deepEqual(params, [accountId, '2026-11-17']);
        reads++;
        if (reads === 1) {
          if (mode === 'synchronous throw') throw unavailable;
          return Promise.reject(unavailable);
        }
        return { seconds: 3600 };
      },
    } });
    const first = playtime.usedTodayS(accountId);
    const unavailableCheck = observed(playtime.blocked(accountId, '16-17'));
    await assert.rejects(first, error => error === unavailable);
    rejectedWith(await unavailableCheck, unavailable);
    assert.equal(reads, 1, 'both unavailable APIs shared exactly one failed read');

    // This must not create a record after a failed preload.
    playtime.accrue(accountId, vnDayKey(NOON), 9);
    // Observe the second rejection explicitly: BASE fails the recovery assertion below.
    const recovery = await observed(playtime.usedTodayS(accountId));
    assert.deepEqual(recovery, { ok: true, value: 3600 }, 'recovery must re-read the full persisted minor budget');
    assert.deepEqual(await playtime.blocked(accountId, '16-17'), {
      blocked: true, retryAfterS: Math.ceil(msUntilVnMidnight(NOON) / 1000),
    });
    assert.equal(await playtime.usedTodayS(accountId), 3600);
    assert.equal(reads, 2, 'one failed read plus one successful read, then cached success');
  });
}

test('G2 synchronous failure: eight callers share the error and eight retries share the recovery flight', async () => {
  const unavailable = new Error('synthetic synchronous outage');
  const recovery = barrier(), recoveryStarted = barrier();
  const pending = [];
  let reads = 0;
  const playtime = createPlaytime({ now: () => NOON, db: {
    one() {
      reads++;
      if (reads === 1) throw unavailable;
      recoveryStarted.resolve();
      return recovery.promise;
    },
  } });
  const batch = () => Array.from({ length: 8 }, (_, i) => {
    const outcome = observed(request(playtime, 'minor-concurrent-sync', i));
    pending.push(outcome);
    return outcome;
  });
  try {
    const failed = await Promise.all(batch());
    failed.forEach(outcome => rejectedWith(outcome, unavailable));
    assert.equal(reads, 1, 'all eight callers share one synchronous database failure');
    const retries = batch();
    await Promise.race([recoveryStarted.promise, Promise.all(retries)]);
    assert.equal(reads, 2, 'retries publish exactly one replacement read');
    const followers = batch();
    recovery.resolve({ seconds: 3600 });
    assertBudget(await Promise.all(retries));
    assertBudget(await Promise.all(followers));
    assertBudget(await Promise.all(batch()));
    assert.equal(reads, 2, 'follow-on callers and repeated success cannot cause an extra read');
  } finally {
    recovery.resolve({ seconds: 3600 });
    await Promise.all(pending);
  }
});

test('G2 barriers: eight readers/error, eight early retries, late followers and an independent second account', async () => {
  const failed = barrier(), failedStarted = barrier();
  const recovery = barrier(), recoveryStarted = barrier();
  const unavailable = new Error('synthetic delayed outage');
  const queries = [];
  const pending = [];
  let accountReads = 0, retries;
  const playtime = createPlaytime({ now: () => NOON, db: {
    one(_sql, params) {
      queries.push([...params]);
      if (params[0] === 'independent') return { seconds: 41 };
      accountReads++;
      if (accountReads === 1) {
        failedStarted.resolve();
        return failed.promise;
      }
      recoveryStarted.resolve();
      return recovery.promise;
    },
  } });
  const batch = () => Array.from({ length: 8 }, (_, i) => {
    const outcome = observed(request(playtime, 'minor-concurrent-async', i));
    pending.push(outcome);
    return outcome;
  });
  const first = Array.from({ length: 8 }, (_, i) => {
    const outcome = request(playtime, 'minor-concurrent-async', i).then(
      value => ({ ok: true, value }),
      error => {
        // Retry before the other old-flight callers have all unwound.
        retries ??= batch();
        return { ok: false, error };
      },
    );
    pending.push(outcome);
    return outcome;
  });
  try {
    await failedStarted.promise;
    assert.equal(accountReads, 1, 'eight simultaneous readers wait on one controlled read');
    assert.equal(await playtime.usedTodayS('independent'), 41, 'another account progresses during the outage');
    failed.reject(unavailable);
    await Promise.race([recoveryStarted.promise, Promise.all(first)]);
    (await Promise.all(first)).forEach(outcome => rejectedWith(outcome, unavailable));
    assert.equal(accountReads, 2, 'the first failure handler starts one shared recovery read');

    // Old rejection handlers have now settled while the replacement is still pending.
    const followers = batch();
    assert.equal(await playtime.usedTodayS('independent'), 41, 'another account also progresses during recovery');
    assert.equal(accountReads, 2, 'old-flight cleanup must not remove the pending replacement');
    recovery.resolve({ seconds: 3600 });
    assertBudget(await Promise.all(retries));
    assertBudget(await Promise.all(followers));
    assertBudget(await Promise.all(batch()));
    assert.deepEqual(queries, [
      ['minor-concurrent-async', '2026-11-17'],
      ['independent', '2026-11-17'],
      ['minor-concurrent-async', '2026-11-17'],
    ], 'one failed and one recovery read for A, one independent cached read for B');
  } finally {
    failed.resolve({ seconds: 3600 });
    recovery.resolve({ seconds: 3600 });
    await Promise.all(pending);
  }
});

for (const oldFails of [false, true]) {
  test(`G3 Vietnam midnight: pending old-day ${oldFails ? 'rejection then recovery' : 'success'} rechecks today and shares one query per day`, async () => {
    let now = MIDNIGHT - 1000;
    const oldRead = barrier(), oldStarted = barrier();
    const todayRead = barrier(), todayStarted = barrier();
    const unavailable = new Error('synthetic old-day failure');
    const queries = [];
    const pending = [];
    const playtime = createPlaytime({ now: () => now, db: {
      one(_sql, params) {
        queries.push([...params]);
        if (params[1] === '2026-11-17') {
          oldStarted.resolve();
          return oldRead.promise;
        }
        todayStarted.resolve();
        return todayRead.promise;
      },
    } });
    const watch = promise => { const outcome = observed(promise); pending.push(outcome); return outcome; };
    try {
      const yesterdayCaller = watch(playtime.usedTodayS('midnight'));
      await oldStarted.promise;
      now = MIDNIGHT;
      assert.equal(vnDayKey(now), '2026-11-18');
      const waitingToday = watch(playtime.usedTodayS('midnight'));
      assert.equal(queries.length, 1, 'today waits for the account flight already in progress');
      let currentCallers;
      if (oldFails) {
        oldRead.reject(unavailable);
        rejectedWith(await yesterdayCaller, unavailable);
        rejectedWith(await waitingToday, unavailable);
        currentCallers = [watch(playtime.usedTodayS('midnight')), watch(playtime.usedTodayS('midnight'))];
      } else {
        oldRead.resolve({ seconds: 3599 });
        currentCallers = [yesterdayCaller, waitingToday];
      }
      await Promise.race([todayStarted.promise, Promise.all(currentCallers)]);
      assert.deepEqual(queries, [['midnight', '2026-11-17'], ['midnight', '2026-11-18']]);
      const currentCheck = watch(playtime.blocked('midnight', '16-17'));
      todayRead.resolve({ seconds: 3600 });
      assert.deepEqual(await Promise.all(currentCallers), [
        { ok: true, value: 3600 }, { ok: true, value: 3600 },
      ], 'both current callers return today\'s persisted seconds, never yesterday\'s');
      assert.deepEqual(await currentCheck, { ok: true, value: { blocked: true, retryAfterS: 86400 } });
      assert.equal(await playtime.usedTodayS('midnight'), 3600);
      assert.equal(queries.length, 2, 'settled old-flight cleanup cannot erase the shared new-day flight');
    } finally {
      oldRead.resolve({ seconds: 3599 });
      todayRead.resolve({ seconds: 3600 });
      await Promise.all(pending);
    }
  });
}

test('cached recovery preserves fractional accrual, adult/unknown bands and enforcement-off counting', async () => {
  for (const playtimeEnforce of [true, false]) {
    let reads = 0;
    const playtime = createPlaytime({ now: () => NOON, safety: { playtimeEnforce }, db: {
      one() { reads++; return { seconds: 3600 }; },
    } });
    assert.equal(await playtime.usedTodayS('policy'), 3600);
    assert.deepEqual(await playtime.blocked('policy', '18+'), { blocked: false, retryAfterS: 0 });
    for (const band of ['12-13', '14-15', '16-17', null, undefined, 'unknown']) {
      assert.equal((await playtime.blocked('policy', band)).blocked, playtimeEnforce);
    }
    playtime.accrue('policy', vnDayKey(NOON), 0.75);
    assert.equal(await playtime.usedTodayS('policy'), 3600);
    playtime.accrue('policy', vnDayKey(NOON), 0.5);
    assert.equal(await playtime.usedTodayS('policy'), 3601, 'fractional intervals survive repeated cache reads');
    assert.equal(reads, 1, 'successful cache reuse must not reset accrued seconds');
  }
});
