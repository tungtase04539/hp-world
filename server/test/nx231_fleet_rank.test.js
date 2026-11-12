import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createFleet, fleetLedgerKey} from '../src/game/fleet.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createTransportServer} from '../src/game/jobs4/transport.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {fixture as transportFixture, tables as transportTables, fleetTables as transportFleetTables} from '../../tests/v2/helpers/g5g_fixture.mjs';
import {owner, snapshot, rankTrace, unchangedProgress, START, BALANCE, tables} from './fixtures/nx231/fleet_rank.js';

test('NX231 persisted transport progression drives the real fleet licence journey', async t => {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  try {
    await migrate(db);
    const cases = [
      {name: 'v2-only level 10 unlocks state, licence purchase and replay', v2: [['xe_om', 10]], rank: 10},
      ...['giao_hang', 'taxi', 'xe_tai'].map(job => ({
        name: `v2-only ${job} level 10 qualifies without a legacy row`, v2: [[job, 10]], rank: 10,
      })),
      {name: 'v2-only level 9 refuses without debit', v2: [['taxi', 9]], rank: 9},
      {name: 'food and service level 10 do not qualify',
        v2: [['phu_bep', 10], ['huong_dan', 10], ['chup_anh', 10]], legacy: [['quancoc', 10], ['guide', 10]], rank: 0},
      {name: 'legacy-only transport level 10 remains eligible without XP seeding', legacy: [['xeom', 10]], rank: 10},
      {name: 'v2 level 9 overrides stale legacy alias level 10', v2: [['xe_om', 9]], legacy: [['xeom', 10]], rank: 9},
      {name: 'a present v2 level 1 also overrides stale legacy level 10', v2: [['xe_om', 1]], legacy: [['xeom', 10]], rank: 1},
      {name: 'v2 level 9 overrides legacy level 10 under the identical job ID', v2: [['taxi', 9]], legacy: [['taxi', 10]], rank: 9},
      {name: 'v2 level 10 overrides legacy level 9', v2: [['xe_om', 10]], legacy: [['xeom', 9]], rank: 10},
      {name: 'another legacy transport job independently qualifies',
        v2: [['xe_om', 9]], legacy: [['xeom', 10], ['taxi', 10]], rank: 10},
      {name: 'another v2 transport job independently qualifies',
        v2: [['xe_om', 9], ['giao_hang', 10]], legacy: [['xeom', 10]], rank: 10},
      {name: 'legacy xeom still qualifies beside v2 taxi level 4', v2: [['taxi', 4]], legacy: [['xeom', 10]], rank: 10},
      {name: 'persisted v2 legacy IDs still use the shared alias rules', v2: [['xeom', 10]], rank: 10},
      {name: 'a v2 legacy ID also takes precedence for its canonical job',
        v2: [['xeom', 9]], legacy: [['xeom', 10]], rank: 9},
      {name: 'malformed canonical IDs and unknown persisted jobs do not qualify',
        v2: [['taxi_', 10], ['xe_om_', 10], ['unknown_transport', 10], ['constructor', 10]], rank: 0},
      {name: 'an account with no job rows stays ineligible and does not seed XP', rank: 0},
    ];
    for (const spec of cases) await t.test(spec.name, async t => {
      const f = await owner(db, spec), before = await snapshot(db, f.account);
      const intent = {action: 'licence', requestId: 'NX231_Licence_A'};
      t.diagnostic(JSON.stringify({phase: 'before', rows: before}));
      const state = await f.fleet.state(f.account), afterState = await snapshot(db, f.account);
      t.diagnostic(JSON.stringify({phase: 'after_state', rows: afterState}));
      // Keep this gameplay assertion before SQL tracing: the base must fail on eligibility.
      assert.equal(state.licenceEligible, spec.rank >= 10, 'persisted transport level controls licence eligibility');
      assert.equal(state.transportLevel, spec.rank);
      assert.equal(state.licensed, false);
      assert.equal(state.licencePrice, 1000000);
      assert.equal(state.balance, BALANCE);
      assert.deepEqual(afterState, before, 'state leaves wallet, receipts and both XP tables unchanged');
      const stateTrace = rankTrace(f);
      if (spec.rank < 10) {
        await assert.rejects(f.fleet.transact(f.account, intent), {message: 'licence_rank_required', status: 403});
        const purchaseTrace = rankTrace(f), afterRefusal = await snapshot(db, f.account);
        assert.equal(purchaseTrace.committed, false);
        assert.deepEqual(afterRefusal, before, 'a refused licence leaves no debit or receipt');
        assert.deepEqual(f.events, []);
        t.diagnostic(JSON.stringify({phase: 'refused', stateTrace, purchaseTrace, rows: afterRefusal}));
        return;
      }
      // No fleet venue or ownership is installed; the grant is the actual purchase.
      const grant = await f.fleet.transact(f.account, intent), purchaseTrace = rankTrace(f);
      assert.equal(grant.ok, true);
      assert.equal(grant.action, 'licence');
      assert.equal(grant.requestId, intent.requestId);
      assert.equal(grant.vehicleId, 'fleet');
      assert.equal(grant.amount, -1000000);
      assert.equal(grant.state.licensed, true);
      assert.equal(grant.state.licensedAt, START);
      assert.equal(grant.state.licenceEligible, true);
      assert.equal(grant.state.transportLevel, spec.rank);
      assert.equal(grant.state.balance, BALANCE - tables.fleet.licencePrice);
      assert.equal(grant.state.revision, 1);
      const afterPurchase = await snapshot(db, f.account);
      unchangedProgress(before, afterPurchase);
      assert.equal(afterPurchase.wallet.length, before.wallet.length + 1);
      const debit = afterPurchase.wallet.at(-1);
      assert.equal(debit.idempotency_key, fleetLedgerKey(f.account, intent.requestId));
      assert.equal(debit.source, 'fleet_buy');
      assert.equal(debit.amount, -1000000);
      assert.equal(debit.balance, 4000000);
      assert.equal(debit.balance_version, 2);
      assert.equal(afterPurchase.receipts.length, 1);
      assert.equal(afterPurchase.receipts[0].request_id, intent.requestId);
      assert.deepEqual(afterPurchase.receipts[0].intent, intent);
      assert.deepEqual(afterPurchase.receipts[0].result, grant);
      const reloaded = createFleet(f.options);
      for (const replay of await Promise.all(Array.from({length: 4}, () => reloaded.transact(f.account, intent)))) {
        assert.deepEqual(replay, grant);
      }
      const replayTrace = rankTrace(f, 0), afterReplay = await snapshot(db, f.account);
      assert.deepEqual(afterReplay, afterPurchase, 'replay debits and stores the receipt exactly once');
      assert.deepEqual(f.events, [{kind: 'v2.fleet.changed', payload: {accountId: f.account, vehicleId: 'fleet', revision: 1}}]);
      assert.deepEqual(await reloaded.state(f.account), grant.state, 'state and the purchase expose the same licence rank');
      rankTrace(f);
      await assert.rejects(reloaded.transact(f.account, {...intent, requestId: 'NX231_Licence_B'}),
        {message: 'already_licensed', status: 409});
      assert.deepEqual(await snapshot(db, f.account), afterPurchase);
      t.diagnostic(JSON.stringify({phase: 'purchased', stateTrace, purchaseTrace, rows: afterPurchase}));
      t.diagnostic(JSON.stringify({phase: 'replayed', replayTrace, rows: afterReplay}));
    });

    await t.test('state and purchase re-read current XP; replay survives a later rank change', async t => {
      const f = await owner(db, {v2: [['taxi', 10]], legacy: [['taxi', 10]]});
      assert.equal((await f.fleet.state(f.account)).licenceEligible, true);
      await db.query("UPDATE v2_job_xp SET level=9,xp=900 WHERE account_id=$1 AND job_id='taxi'", [f.account]);
      const before = await snapshot(db, f.account), intent = {action: 'licence', requestId: 'NX231_Current_Rank'};
      await assert.rejects(f.fleet.transact(f.account, intent), {message: 'licence_rank_required', status: 403});
      assert.deepEqual(await snapshot(db, f.account), before);
      rankTrace(f);
      assert.equal((await f.fleet.state(f.account)).transportLevel, 9);
      await db.query("UPDATE v2_job_xp SET level=10,xp=1000 WHERE account_id=$1 AND job_id='taxi'", [f.account]);
      const current = await snapshot(db, f.account), grant = await f.fleet.transact(f.account, intent);
      assert.equal(grant.state.transportLevel, 10);
      unchangedProgress(current, await snapshot(db, f.account));
      await db.query("UPDATE v2_job_xp SET level=9,xp=900 WHERE account_id=$1 AND job_id='taxi'", [f.account]);
      const afterChange = await snapshot(db, f.account);
      assert.deepEqual(await createFleet(f.options).transact(f.account, intent), grant);
      rankTrace(f, 0);
      assert.deepEqual(await snapshot(db, f.account), afterChange);
      assert.equal((await f.fleet.state(f.account)).transportLevel, 9);
      assert.equal((await f.fleet.state(f.account)).licensed, true);
      t.diagnostic(JSON.stringify({phase: 'rank_changed_after_grant', rows: afterChange}));
    });

    await t.test('real offers seed current rows before a late legacy licence fixture', async t => {
      const f = await owner(db, {v2: [['taxi', 4]]}), at = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
      await db.query('UPDATE accounts SET created_at=$2 WHERE id=$1', [f.account, new Date(at - 96 * 3600000)]);
      await db.query("UPDATE v2_job_xp SET xp=800 WHERE account_id=$1 AND job_id='taxi'", [f.account]);
      const ports = transportFixture(), bundle = createTransportServer({tables: transportTables,
        fleetTables: transportFleetTables, transportTable: ports.table, ...ports.ports});
      const ctx = {...ports.ctx, canPlay: true, age: '18+', accountCreatedAt: at - 96 * 3600000,
        playedMinutesToday: 0, jobIdleMs: 0, vehicle: {kind: 'car', owned: true}};
      const jobs = createJobs4({db, tables: transportTables, plugins: bundle.plugins, policies: bundle.policies, now: () => at,
        authority: {context: () => ctx, sessionOf: () => ({entity: {x: 0, z: 0}, channel: 1}), deviceIdOf: id => id},
        playtime: {usedTodayS: () => 0}});
      const denied = (await jobs.offers(f.account, ctx)).find(offer => offer.jobId === 'taxi');
      assert.equal(denied.available, false);
      assert.equal(denied.reason, 'vehicle_required');
      await db.query("INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,'xeom',100,10)", [f.account]);
      const before = await snapshot(db, f.account), seeded = before.v2.find(row => row.job_id === 'xe_om');
      assert.equal(seeded.level, 1);
      assert.equal(seeded.xp, 0);
      assert.equal(seeded.seeded_from_legacy, false);
      const view = await f.fleet.state(f.account);
      assert.equal(view.transportLevel, 4, 'present current rows win, including rows seeded by real offers');
      assert.equal(view.licenceEligible, false);
      rankTrace(f);
      await assert.rejects(f.fleet.transact(f.account, {action: 'licence', requestId: 'NX231_Late_Legacy'}),
        {message: 'licence_rank_required', status: 403});
      rankTrace(f);
      assert.deepEqual(await snapshot(db, f.account), before);
      t.diagnostic(JSON.stringify({phase: 'real_offer_seed_precedence', rows: before}));
    });

    await t.test('rank claims and malformed IDs cannot bypass persisted rows or account locks', async () => {
      const f = await owner(db), before = await snapshot(db, f.account);
      for (const claim of ['transportLevel', 'level', 'rank', 'licenceEligible']) await assert.rejects(
        f.fleet.transact(f.account, {action: 'licence', requestId: 'NX231_Spoof_Rank', [claim]: 10}),
        {message: 'bad_request', status: 400});
      assert.equal(f.traces.length, 0, 'invalid intent is rejected before a transaction');
      for (const jobId of ['Taxi', 'taxi ', 'taxi\n', '__proto__']) await assert.rejects(
        db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,1000,10)', [f.account, jobId]), /check constraint/);
      assert.deepEqual(await snapshot(db, f.account), before);
      await db.query("UPDATE accounts SET status='banned' WHERE id=$1", [f.account]);
      await assert.rejects(f.fleet.state(f.account), {message: 'not_eligible', status: 403});
      rankTrace(f, 0);
      await assert.rejects(f.fleet.transact(f.account, {action: 'licence', requestId: 'NX231_Banned_User'}),
        {message: 'not_eligible', status: 403});
      rankTrace(f, 0);
      assert.deepEqual(await snapshot(db, f.account), before);
    });
  } finally {
    await db.close();
  }
});
