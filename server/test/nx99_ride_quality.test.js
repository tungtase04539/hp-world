import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import crypto, {randomUUID} from 'node:crypto';
import {syncBuiltinESMExports} from 'node:module';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import * as transport from '../src/game/jobs4/transport.js';
import {createServices, ORDER_TTL_MS} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {ledger} from '../src/game/quest3_store.js';
import {shiftPay, dailyCap} from '../../js/shared/v2/econ.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createJobHost} from '../../js/shared/v2/jobs/host.js';
import {createTransportPlugins} from '../../js/shared/v2/jobs/transport/index.js';
import {createSoloTransportPolicies} from '../../js/v2/solo/transport.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createI1AlightObserver} from '../src/game/v2/integration/providers.js';

const {createRideProvider, createTransportServer} = transport;
const START = Date.parse('2026-11-07T08:00:00Z');
const tables = loadTables();
let db;
before(async () => { db = await createDb({driver: 'pglite', pgliteDir: 'memory'}); await migrate(db); });
after(async () => db?.close());

// Owned, synthetic geometry. No uploaded fixtures or host paths are needed.
function transportFixture() {
  const table = structuredClone(loadTables(undefined, ['jobs_transport']).jobs_transport);
  table.roads.selectionComponent = 'main';
  table.roads.segments = [{id: 90001, oneway: 0, selectable: true, componentIds: ['main', 'main'], points: [[0, 0], [0, 4000]]}];
  const anchor = (id, z) => ({id, x: 0, z, zone: 'k1', selectable: true, name: {vi: id, en: id},
    access: {roadId: 90001, segmentIndex: 0, t: z / 4000, x: 0, z, componentId: 'main', distanceM: 0}});
  table.anchors.pickups = [anchor('pickup.fixture', 0)];
  table.anchors.stops = [anchor('stop.fixture', 2000)];
  table.anchors.fronts = [];
  return table;
}

async function setup({kind = 'car', ids, realAlight = false} = {}) {
  let at = START, alight = null;
  const accounts = [];
  for (let i = 0; i < 2; i++) {
    const id = ids?.[i] ?? randomUUID();
    await db.query("INSERT INTO accounts(id,age_band,created_at) VALUES($1,'18+',$2)", [id, new Date(START - 96 * 3600000)]);
    await db.tx(q => ledger(q, id, 'seed:' + id, 'fixture', 1000000));
    await db.query("UPDATE wallet_ledger SET created_at=$2 WHERE account_id=$1", [id, new Date(START - 96 * 3600000)]);
    await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)", [id, 'device:' + id]);
    accounts.push(id);
  }
  const [buyer, seller] = accounts;
  const passenger = {accountId: buyer, state: 'active', entity: {x: 0, z: 0, state: 7}, lastAcceptT: at, channel: 1};
  const driver = {accountId: seller, state: 'active', entity: {x: 0, z: 0, state: kind === 'car' ? 68 : 4}, lastAcceptT: at, channel: 1};
  const sessions = new Map([[buyer, passenger], [seller, driver]]);
  const cars = new Map([[driver, {vm: kind === 'car' ? 12 : 4, seats: [passenger, null, null]}]]);
  const observer = realAlight ? createI1AlightObserver({ride: () => ({cars}), sessions: () => ({byAccount: sessions}), now: () => at}) : null;
  const ports = {transportTable: transportFixture(), sessions, ride: {cars}, now: () => at, alightOf: observer?.alightOf ?? (() => alight)};
  const provider = createRideProvider(ports), passive = createPassive({tables, now: () => at});
  const svc = createServices({db, tables, now: () => at, passive, ledger, sessions,
    social: {blocked: () => false}, friends: {isFriend: () => true}, trust: {level: () => 1},
    authority: {context: () => ({canPlay: true})}});
  svc.registerProvider('ride', provider);
  const move = (z, elapsed = 250000) => { at += elapsed; for (const s of [driver, passenger]) { s.entity.z = z; s.lastAcceptT = at; } };
  return {buyer, seller, driver, passenger, sessions, cars, provider, ports, svc, move, now: () => at,
    observeAlight: () => observer?.sample(),
    jobId: kind === 'car' ? 'taxi' : 'xe_om', setAlight: value => { alight = value; },
    input: () => ({kind: 'ride', sellerId: seller, target: {anchorId: 'stop.fixture'}, requestId: randomUUID()})};
}

async function seedTask(f, {quality = 1.2, finishedAt = f.now() - 1000, taskId = 'j4:' + randomUUID(),
  account = f.seller, jobId = f.jobId, status = 'done', valid = true, flags = [], result = {}, historicalPay = false} = {}) {
  const seconds = 180, acceptedAt = finishedAt - seconds * 1000;
  const money = shiftPay(tables.economy, {rank: 'hoc_viec', seconds, quality, earnedToday: 0,
    minutesWorkedToday: 0, dailyCap: dailyCap(tables.economy, 96 * 3600000)});
  const evidence = {taskId, jobId, finished: true, valid, quality, flags, verifiedMinutes: seconds / 60,
    money, jobXp: 0, revision: 2, replay: false, ...result};
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,quality,valid,flags,
      accepted_at,finished_at,expires_at,min_duration_s,active_seconds,from_ms,to_ms,wage,result)
    VALUES($1,$2,$3,'hoc_viec','42','{}',$4,$5,$6,$7,$8,$9,$10,1,$11,$12,$13,$14,$15)`,
  [account, taskId, jobId, status, Number.isFinite(quality) ? quality : null, valid, JSON.stringify(flags),
    new Date(acceptedAt), finishedAt === null ? null : new Date(finishedAt), new Date(f.now() + ORDER_TTL_MS),
    seconds, acceptedAt, finishedAt, money, JSON.stringify(evidence)]);
  if (historicalPay) {
    await db.tx(q => ledger(q, account, 'job4:' + taskId, 'job4_wage', money, jobId, 'income'));
    await db.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1', ['job4:' + taskId, new Date(finishedAt)]);
  }
  return {taskId, evidence, seconds, money, acceptedAt, finishedAt};
}
const orderRow = id => db.one('SELECT * FROM v2_service_order WHERE id=$1', [id]);
const taskRow = taskId => db.one('SELECT * FROM v2_jobs4_task WHERE task_id=$1', [taskId]);
const wageRows = account => db.query("SELECT source,idempotency_key,amount,created_at FROM wallet_ledger WHERE account_id=$1 AND source IN ('job4_wage','svc_wage') ORDER BY id", [account]).then(r => r.rows);
const npcWage = (seconds, quality, minutesWorkedToday = 3, earnedToday = 0) => shiftPay(tables.economy,
  {rank: 'hoc_viec', seconds, quality, minutesWorkedToday, earnedToday, dailyCap: dailyCap(tables.economy, 96 * 3600000)});

for (const alighted of [false, true]) test(`NX99 finished score 1.2 pays real G11 with ${alighted ? 'trusted alight' : 'ride membership'}`, async t => {
  const f = await setup({realAlight: alighted}), task = await seedTask(f, {historicalPay: true});
  const before = JSON.stringify(await taskRow(task.taskId));
  const o = await f.svc.start(f.buyer, f.input());
  f.observeAlight();
  f.move(2000, alighted ? 240000 : 250000);
  if (alighted) {
    f.cars.get(f.driver).seats = [null, null, null];
    f.observeAlight();
    f.move(2000, 10000);
  }
  const boundOrder = await orderRow(o.id);
  const verified = await db.tx(q => f.provider.verify(q, boundOrder));
  const receipt = await f.svc.complete(f.buyer, {orderId: o.id});
  const expected = Math.floor(npcWage(receipt.seconds, 1.2, 3, task.money) * 1.1);
  const buyerLedger = (await db.query("SELECT source,idempotency_key,amount,created_at FROM wallet_ledger WHERE account_id=$1 AND source='svc_buy' ORDER BY id", [f.buyer])).rows;
  t.diagnostic('NX99_FINANCE ' + JSON.stringify({quality: verified.quality, expectedQuality: 1.2,
    g5: {from: task.acceptedAt, to: task.finishedAt, seconds: task.seconds, wage: task.money},
    g11: {from: o.createdAt, to: o.createdAt + receipt.seconds * 1000, seconds: receipt.seconds, wage: receipt.sellerGets, expected},
    ledger: await wageRows(f.seller), buyerLedger}));
  assert.equal(receipt.counted, true);
  assert.equal(receipt.sellerGets, expected);
  assert.equal(verified.quality, 1.2);
  assert.equal((await orderRow(o.id)).quote_details.qualityTaskId, task.taskId);
  assert.equal(JSON.stringify(await taskRow(task.taskId)), before);
  assert.ok(task.finishedAt <= o.createdAt);
  assert.equal(receipt.seconds, alighted ? 240 : 250);
  assert.equal((await wageRows(f.seller)).length, 2);
  assert.deepEqual(buyerLedger.map(row => row.amount), [-19000]);
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [f.seller])).balance,
    1000000 + task.money + receipt.sellerGets);
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [f.buyer])).balance, 981000);
});

const SCORE_CASES = [
  {name: 'finished_1.2', score: 1.2, quality: 1.2},
  {name: 'upper_clamp', score: 1.3, quality: 1.25},
  {name: 'lower_clamp', score: 0.5, quality: 0.8},
  {name: 'result_precision', score: 1.234567, quality: 1.234567},
];
for (const c of SCORE_CASES) test(`NX99 ${c.name}: stored result quality reaches real G11 before its +10% bonus`, async t => {
  const f = await setup(), task = await seedTask(f, {quality: c.score});
  if (c.name === 'result_precision') assert.notEqual(Number((await taskRow(task.taskId)).quality), c.score);
  const o = await f.svc.start(f.buyer, f.input()); f.move(2000);
  const row = await orderRow(o.id), verified = await db.tx(q => f.provider.verify(q, row));
  const r = await f.svc.complete(f.buyer, {orderId: o.id});
  assert.equal(verified.quality, c.quality);
  assert.equal(r.sellerGets, Math.floor(npcWage(r.seconds, c.quality) * 1.1));
  assert.equal(r.buyerPays, 19000);
  assert.equal('quality' in r, false);
  t.diagnostic('NX99_SCORE ' + JSON.stringify({...c, wage: r.sellerGets, buyer: r.buyerPays}));
});

for (const kind of ['car', 'motorbike']) test(`NX99 ${kind} chooses newest valid matching task, never highest score`, async () => {
  const f = await setup({kind});
  await seedTask(f, {quality: 1.25, finishedAt: f.now() - 4000});
  const chosen = await seedTask(f, {quality: 0.9, finishedAt: f.now() - 3000});
  await seedTask(f, {quality: 1.24, finishedAt: f.now() - 2000, jobId: kind === 'car' ? 'xe_om' : 'taxi'});
  await seedTask(f, {quality: 1.23, finishedAt: f.now() - 1000, result: {valid: false}});
  await seedTask(f, {finishedAt: f.now(), result: {taskId: 'j4:' + randomUUID()}});
  const o = await f.svc.start(f.buyer, f.input());
  assert.equal((await orderRow(o.id)).quote_details.qualityTaskId, chosen.taskId);
  f.move(2000);
  const r = await f.svc.complete(f.buyer, {orderId: o.id});
  assert.equal(r.sellerGets, Math.floor(npcWage(r.seconds, 0.9, 12) * 1.1));
});

test('NX99 equal finished_at sorts task_id ascending, independent of insertion order and quality', async () => {
  const f = await setup(), first = 'j4:00000000-0000-4000-8000-000000000001';
  await seedTask(f, {taskId: 'j4:00000000-0000-4000-8000-000000000002', quality: 1.25});
  await seedTask(f, {taskId: first, quality: 0.9});
  assert.equal((await f.svc.quote(f.buyer, f.input())).details.qualityTaskId, first);
});

for (const [name, offset, bound] of [
  ['old_endpoint', -ORDER_TTL_MS, true], ['new_endpoint', 0, true], ['inside', -ORDER_TTL_MS + 1, true],
  ['one_ms_old', -ORDER_TTL_MS - 1, false], ['one_ms_future', 1, false], ['future', ORDER_TTL_MS, false],
]) test(`NX99 freshness ${name} is measured at quote time`, async t => {
  const f = await setup(), task = await seedTask(f, {finishedAt: f.now() + offset});
  const o = await f.svc.start(f.buyer, f.input()), row = await orderRow(o.id);
  assert.equal(row.quote_details.qualityTaskId, bound ? task.taskId : undefined);
  f.move(2000);
  const verified = await db.tx(q => f.provider.verify(q, row));
  assert.equal(verified.quality, bound ? 1.2 : 1);
  const r = await f.svc.complete(f.buyer, {orderId: o.id});
  assert.equal(r.sellerGets, Math.floor(npcWage(r.seconds, bound ? 1.2 : 1) * 1.1));
  if (!bound) t.diagnostic('NX99_FALLBACK ' + name + ': no_recent_valid_unused_matching_finished_task');
});

for (const [name, options] of [
  ['wrong_seller', f => ({account: f.buyer})], ['wrong_job', () => ({jobId: 'xe_om'})],
  ['unfinished', () => ({result: {finished: false}})], ['invalid_scorer', () => ({result: {valid: false}})],
  ['invalid_column', () => ({valid: false, result: {valid: true}})], ['afk_column', () => ({flags: ['afk'], result: {flags: []}})],
  ['afk_result', () => ({result: {flags: ['afk']}})], ['missing_flags', () => ({result: {flags: null}})],
  ['wrong_result_task_id', () => ({result: {taskId: 'j4:' + randomUUID()}})],
  ['wrong_result_job_id', () => ({result: {jobId: 'xe_om'}})], ['null_quality', () => ({result: {quality: null}})],
  ['string_quality', () => ({result: {quality: '1.2'}})], ['missing_finished_at', () => ({finishedAt: null})],
  ['cancelled_task', () => ({status: 'cancelled'})], ['offered_task', () => ({status: 'offered'})],
]) test(`NX99 quote ignores ${name} evidence and preserves fallback shape`, async t => {
  const f = await setup(); await seedTask(f, options(f));
  const o = await f.svc.start(f.buyer, f.input()), row = await orderRow(o.id);
  assert.equal('qualityTaskId' in row.quote_details, false);
  assert.equal('qualityTaskFingerprint' in row.quote_details, false);
  f.move(2000);
  assert.equal((await db.tx(q => f.provider.verify(q, row))).quality, 1);
  assert.equal((await f.svc.complete(f.buyer, {orderId: o.id})).counted, true);
  t.diagnostic('NX99_FALLBACK ' + name + ': no_recent_valid_unused_matching_finished_task');
});

const CHANGE_CASES = [
  ['result_score', "UPDATE v2_jobs4_task SET result=jsonb_set(result,'{quality}','1.21') WHERE task_id=$1"],
  ['other_result_field', "UPDATE v2_jobs4_task SET result=result||'{\"money\":1}'::jsonb WHERE task_id=$1"],
  ['foreign_account', 'UPDATE v2_jobs4_task SET account_id=$2 WHERE task_id=$1'],
  ['wrong_job', "UPDATE v2_jobs4_task SET job_id='xe_om' WHERE task_id=$1"],
  ['changed_finished_at', "UPDATE v2_jobs4_task SET finished_at=finished_at-interval '1 millisecond' WHERE task_id=$1"],
  ['missing_finished_at', 'UPDATE v2_jobs4_task SET finished_at=NULL WHERE task_id=$1'],
  ['missing_result', 'UPDATE v2_jobs4_task SET result=NULL WHERE task_id=$1'],
  ['invalid_column', 'UPDATE v2_jobs4_task SET valid=false WHERE task_id=$1'],
  ['invalid_result', "UPDATE v2_jobs4_task SET result=jsonb_set(result,'{valid}','false') WHERE task_id=$1"],
  ['unfinished_result', "UPDATE v2_jobs4_task SET result=jsonb_set(result,'{finished}','false') WHERE task_id=$1"],
  ['changed_task_id_in_result', "UPDATE v2_jobs4_task SET result=jsonb_set(result,'{taskId}','\"j4:00000000-0000-4000-8000-000000000000\"') WHERE task_id=$1"],
  ['afk_column', "UPDATE v2_jobs4_task SET flags='[\"afk\"]' WHERE task_id=$1"],
  ['afk_result', "UPDATE v2_jobs4_task SET result=jsonb_set(result,'{flags}','[\"afk\"]') WHERE task_id=$1"],
  ['cancelled_task', "UPDATE v2_jobs4_task SET status='cancelled' WHERE task_id=$1"],
  ['missing_task', 'DELETE FROM v2_jobs4_task WHERE task_id=$1'],
];
for (const [name, sql] of CHANGE_CASES) test(`NX99 bound ${name} fails closed with no fallback or money`, async () => {
  const f = await setup(), task = await seedTask(f);
  const o = await f.svc.start(f.buyer, f.input());
  // A newer, valid, unbound task must never substitute for the bound one.
  await seedTask(f, {finishedAt: f.now(), quality: 1.25});
  await db.query(sql, sql.includes('$2') ? [task.taskId, f.buyer] : [task.taskId]); f.move(2000);
  await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
  assert.equal((await orderRow(o.id)).status, 'open');
  assert.equal((await wageRows(f.seller)).length, 0);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1', [o.id])).n, 0);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='svc_buy'", [f.buyer])).n, 0);
});

for (const field of ['qualityTaskId', 'qualityTaskFingerprint']) test(`NX99 missing bound ${field} refuses instead of reverting to quality 1`, async () => {
  const f = await setup(); await seedTask(f);
  const o = await f.svc.start(f.buyer, f.input());
  await db.query('UPDATE v2_service_order SET quote_details=quote_details-$2 WHERE id=$1', [o.id, field]);
  f.move(2000); await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
});

test('NX99 open/done binding is exclusive; second ride on the score stays quality 1; G11 owns cap/replay', async t => {
  const f = await setup(), task = await seedTask(f), before = JSON.stringify(await taskRow(task.taskId));
  const request = f.input(), starts = await Promise.all([f.svc.start(f.buyer, request), f.svc.start(f.buyer, request)]);
  assert.equal(starts[0].id, starts[1].id); assert.equal(starts[1].replay, true);
  assert.equal((await orderRow(starts[0].id)).quote_details.qualityTaskId, task.taskId);
  const whileOpen = await db.tx(q => f.provider.quote(q, {buyerId: f.buyer, sellerId: f.seller, target: request.target, now: f.now()}));
  assert.equal('qualityTaskId' in whileOpen.details, false);
  await assert.rejects(f.svc.start(f.buyer, f.input()), /order_open/);
  for (let i = 0; i < 3; i++) {
    const o = i === 0 ? starts[0] : await f.svc.start(f.buyer, f.input());
    const row = await orderRow(o.id);
    assert.equal(row.quote_details.qualityTaskId, i === 0 ? task.taskId : undefined);
    f.move(2000);
    const r = await Promise.all([f.svc.complete(f.buyer, {orderId: o.id}), f.svc.complete(f.seller, {orderId: o.id})]);
    assert.equal(r[0].counted, true); assert.equal(r[1].replay, true);
    assert.equal(r[0].sellerGets, Math.floor(npcWage(r[0].seconds, i === 0 ? 1.2 : 1, 3 + i * 250 / 60, r[0].earnedToday) * 1.1));
    assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1', ['svc_wage:' + o.id])).n, 1);
    assert.equal((await db.one('SELECT count(*)::int n FROM wallet_ledger WHERE idempotency_key=$1', ['svc_buy:' + o.id])).n, 1);
    f.move(0, 1);
  }
  assert.equal((await f.svc.quote(f.buyer, f.input())).blocked, 'pair_cap');
  await assert.rejects(f.svc.start(f.buyer, f.input()), /pair_cap/);
  assert.equal(JSON.stringify(await taskRow(task.taskId)), before);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_job_xp WHERE account_id=$1', [f.seller])).n, 0);
  t.diagnostic('NX99_FALLBACK second_ride: score_already_bound; 3 counted rides, 3 svc_wage rows, each replay once');
});

test('NX99 cancellation releases only the order binding; verify refuses a score bound by another open/done order', async () => {
  const f = await setup(), task = await seedTask(f), first = await f.svc.start(f.buyer, f.input());
  await f.svc.cancel(f.buyer, {orderId: first.id});
  const second = await f.svc.start(f.buyer, f.input());
  assert.equal((await orderRow(second.id)).quote_details.qualityTaskId, task.taskId);
  await db.query("UPDATE v2_service_order SET status='done' WHERE id=$1", [first.id]);
  f.move(2000); await assert.rejects(f.svc.complete(f.buyer, {orderId: second.id}), /ride_unverified/);
});

for (const jobId of ['taxi', 'xe_om', 'boc_xep']) test(`NX99 ANY accepted ${jobId} task still makes seller unavailable`, async () => {
  const f = await setup(); await seedTask(f); await seedTask(f, {jobId, status: 'accepted'});
  assert.equal(await db.tx(q => f.provider.available(q, {sellerId: f.seller, now: f.now()})), false);
  assert.equal((await f.svc.quote(f.buyer, f.input())).blocked, 'seller_busy');
  await assert.rejects(f.svc.start(f.buyer, f.input()), /seller_busy/);
});

test('NX99 a task accepted after the quality binding also prevents ride settlement', async () => {
  const f = await setup(); await seedTask(f);
  const o = await f.svc.start(f.buyer, f.input()); await seedTask(f, {jobId: 'boc_xep', status: 'accepted'});
  f.move(2000); await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
});

test('NX99 no-task order never gains quality from a task finished after quote', async t => {
  const f = await setup(), o = await f.svc.start(f.buyer, f.input()), original = await orderRow(o.id);
  f.move(0, 1); await seedTask(f, {quality: 1.25, finishedAt: f.now()}); f.move(2000);
  assert.equal((await db.tx(q => f.provider.verify(q, original))).quality, 1);
  const r = await f.svc.complete(f.buyer, {orderId: o.id});
  assert.equal(r.sellerGets, Math.floor(npcWage(r.seconds, 1) * 1.1));
  assert.equal(JSON.stringify((await orderRow(o.id)).quote_details), JSON.stringify(original.quote_details));
  t.diagnostic('NX99_FALLBACK no_task_at_quote: later_finished_task_not_retrofitted');
});

for (const mode of ['short', 'too_fast', 'destination', 'unseated', 'driver_reconnect', 'passenger_reconnect', 'restart',
  'stale', 'channel', 'vehicle_changed', 'alight_expired', 'alight_future', 'alight_before_quote', 'alight_wrong_driver', 'alight_wrong_passenger']) {
  test(`NX99 scored ride preserves ${mode} rejection and pays nothing`, async () => {
    const f = await setup(); await seedTask(f); const o = await f.svc.start(f.buyer, f.input());
    f.move(mode === 'short' ? 100 : mode === 'destination' ? 1800 : 2000, mode === 'too_fast' ? 1000 : 250000);
    if (mode === 'unseated' || mode.startsWith('alight_')) f.cars.get(f.driver).seats = [null, null, null];
    if (mode.startsWith('alight_')) f.setAlight({driver: mode === 'alight_wrong_driver' ? {} : f.driver,
      passenger: mode === 'alight_wrong_passenger' ? {} : f.passenger,
      at: mode === 'alight_future' ? f.now() + 1 : mode === 'alight_before_quote' ? o.createdAt - 1 :
        mode === 'alight_expired' ? f.now() - 10001 : f.now(),
      position: {x: 0, z: 2000}});
    if (mode === 'driver_reconnect') f.sessions.set(f.seller, {...f.driver});
    if (mode === 'passenger_reconnect') f.sessions.set(f.buyer, {...f.passenger});
    if (mode === 'stale') f.passenger.lastAcceptT -= 2501;
    if (mode === 'channel') f.passenger.channel = 2;
    if (mode === 'vehicle_changed') f.driver.entity.state = 4;
    if (mode === 'restart') {
      const row = await orderRow(o.id);
      await assert.rejects(db.tx(q => createRideProvider(f.ports).verify(q, row)), /ride_unverified/);
    } else await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
    assert.equal((await wageRows(f.seller)).length, 0);
  });
}

test('NX99 publishes only the agreed marker and keeps the provider interface unchanged', () => {
  assert.equal(transport.G11_RIDE_TASK_QUALITY_V1, 'g11.ride-task-quality.v1');
  assert.deepEqual(Object.keys(createRideProvider({transportTable: transportFixture(), now: () => START})),
    ['available', 'jobId', 'quote', 'verify', 'deliver']);
});

function scorerPorts(table) {
  return {jobs: tables.jobs, potholeRadiusM: 0.6, loadingDurationS: 8,
    port: {gate: {id: 'gate', x: 0, z: 0, h: 0},
      bays: Array.from({length: 6}, (_, i) => ({id: 'bay' + i, x: 0, z: 1998.5, h: 0, width: 3.2})),
      docks: Array.from({length: 2}, (_, i) => ({id: 'dock' + i, x: 0, z: 2000, h: 0, width: 2.6})),
      loading: {id: 'load', x: 0, z: 0, h: 0, durationS: 8}}};
}

// Real G5 event envelopes with acceleration ramps and non-periodic telemetry.
// The late taxi waits at its destination with the meter on until ETA + 5 s.
function passengerRecording(task, late) {
  const events = [], steps = [1003, 1081, 947, 1039];
  let at = 0, z = task.initialObservation.z, x = 0, i = 0;
  const tel = (nextZ = z, v = 0, nextX = x) => {
    const dt = steps[i++ % steps.length]; at += dt; z = nextZ; x = nextX;
    events.push({kind: 'tel', atMs: at, reactionMs: dt, payload: {x, z, v, h: 0}});
  };
  const rest = until => { while (at < until) tel(); };
  const beat = (kind, payload) => { events.push({kind, atMs: at + 431, reactionMs: 421, payload}); tel(); };
  const hand = (item, action) => beat('hand', {targetId: task.passengerId, item, action});
  rest(2000);
  if (task.jobId === 'xe_om') hand('helmet', 'give');
  hand('passenger', 'board');
  if (task.jobId === 'taxi') beat('meter', {on: true});
  const from = z, length = task.destination.z - z, speed = task.jobId === 'taxi' ? 10 : 9;
  const start = at, ramp = speed / 2, duration = length / speed + ramp;
  while (at < start + duration * 1000) {
    const s = Math.min(duration, (at - start + steps[i % steps.length]) / 1000);
    const d = s < ramp ? s * s : s > duration - ramp ? length - (duration - s) ** 2 : speed * (s - ramp / 2);
    tel(from + d, Math.max(0, Math.min(2 * s, speed, 2 * (duration - s))), Math.max(0, Math.min(1, d / 4, (length - d) / 4)));
  }
  tel(task.destination.z, 0, 0); tel();
  if (late) rest(task.etaS * 1000 + 5000);
  if (task.jobId === 'taxi') beat('meter', {on: false});
  hand('passenger', 'alight'); tel(); rest(at + 2000);
  return events;
}

for (const [jobId, late, expected] of [['taxi', false, 1.25], ['taxi', true, 1.2], ['xe_om', false, 1.25]]) {
  test(`NX99 solo twin real shared G5 scorer and G2 ${jobId} ${late ? 'late' : 'timely'} task then a disjoint G11 ride`, async t => {
    const f = await setup({kind: jobId === 'taxi' ? 'car' : 'motorbike'}), table = transportFixture(), ports = scorerPorts(table);
    const bundle = createTransportServer({tables, fleetTables: tables, transportTable: table, ...ports});
    const host = createJobHost({tables, plugins: bundle.plugins});
    const ctx = {canPlay: true, age: '18+', accountCreatedAt: START - 96 * 3600000, playedMinutesToday: 0,
      jobIdleMs: 0, position: {x: 0, z: 0}, initialObservation: {atMs: 0, x: 0, z: 0, v: 0, h: 0},
      vehicle: {kind: jobId === 'taxi' ? 'car' : 'motorbike'}, weather: {rain: false}};
    let offer;
    for (let seed = 1; seed <= 20; seed++) {
      const candidate = host.makeOffer({jobId, rank: 'hoc_viec', seed, ctx});
      assert.equal(candidate.ok === false, false, JSON.stringify(candidate));
      if (jobId !== 'taxi' || candidate.task.want === 'smooth') { offer = candidate; break; }
    }
    assert.ok(offer);
    const events = passengerRecording(offer.task, late), elapsedMs = Math.ceil(events.at(-1).atMs) + 1;
    const finishedAt = START - 1000, acceptedAt = finishedAt - elapsedMs, taskId = 'j4:' + randomUUID();
    ctx.position = {x: 0, z: 2000};
    const evaluation = host.evaluate({jobId, task: offer.task, events, elapsedS: elapsedMs / 1000, afkMs: 0, ctx});
    assert.equal(evaluation.valid, true, JSON.stringify(evaluation)); assert.equal(evaluation.quality, expected);
    await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,accepted_at,expires_at,min_duration_s)
      VALUES($1,$2,$3,'hoc_viec',$4,$5,'accepted',$6,$7,$8)`,
    [f.seller, taskId, jobId, String(offer.seed), JSON.stringify(offer.task), new Date(acceptedAt), new Date(START + ORDER_TTL_MS), offer.minDurationS]);
    const jobs = createJobs4({db, tables, ...bundle, now: () => finishedAt, authority: {context: () => ctx}, playtime: {usedTodayS: () => 0}});
    const store = createLocalSoloStore({storage: null}), wallet = createSoloWallet({store, tables, now: () => finishedAt});
    const policies = createSoloTransportPolicies({wallet, tables, fleetTables: tables, transportTable: table, plugins: bundle.plugins});
    const solo = createSoloJobs4({store, tables, plugins: bundle.plugins, policies, now: () => finishedAt, rng: () => 0.5});
    store.set('v2.jobs4.account.solo', {tasks: [{...offer, taskId, status: 'accepted', acceptedAt,
      expiresAt: START + ORDER_TTL_MS, revision: 0, modifiers: [], playedMinutesAtStart: 0}], xp: {}, serial: 1});
    const body = {taskId, reqId: 2, events}, online = await jobs.finish(f.seller, body, ctx), offline = solo.finish('solo', body, ctx);
    for (const key of ['valid', 'quality', 'money', 'jobXp', 'verifiedMinutes']) assert.equal(offline[key], online[key], key);
    assert.equal(online.quality, expected); assert.ok(online.money > 0); assert.ok(online.jobXp > 0);
    assert.equal((await jobs.finish(f.seller, body, ctx)).replay, true); assert.equal(solo.finish('solo', body, ctx).replay, true);
    assert.equal(store.get('v2.jobs4.pendingWallet'), online.money);
    assert.equal((await wageRows(f.seller)).length, 1);
    // Align the test ledger's wall-time default with its injected historical clock.
    await db.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1', ['job4:' + taskId, new Date(finishedAt)]);
    const beforeTask = JSON.stringify(await taskRow(taskId)), beforeSolo = JSON.stringify(store.get('v2.jobs4.account.solo'));
    const beforeXp = JSON.stringify((await db.query('SELECT * FROM v2_job_xp WHERE account_id=$1 ORDER BY job_id', [f.seller])).rows);
    const o = await f.svc.start(f.buyer, f.input()); assert.equal((await orderRow(o.id)).quote_details.qualityTaskId, taskId);
    f.move(2000); const receipt = await f.svc.complete(f.buyer, {orderId: o.id});
    assert.equal(receipt.seconds, 250);
    assert.equal(receipt.sellerGets, Math.floor(npcWage(250, expected, online.verifiedMinutes, online.money) * 1.1));
    assert.equal(JSON.stringify(await taskRow(taskId)), beforeTask);
    assert.equal(JSON.stringify(store.get('v2.jobs4.account.solo')), beforeSolo);
    assert.equal(JSON.stringify((await db.query('SELECT * FROM v2_job_xp WHERE account_id=$1 ORDER BY job_id', [f.seller])).rows), beforeXp);
    assert.equal(store.get('v2.jobs4.pendingWallet'), online.money);
    assert.equal((await wageRows(f.seller)).length, 2);
    t.diagnostic('NX99_SOLO_TWIN ' + JSON.stringify({jobId, late, quality: online.quality,
      g5: {from: acceptedAt, to: finishedAt, seconds: elapsedMs / 1000, money: online.money, xp: online.jobXp},
      g11: {from: o.createdAt, to: f.now(), seconds: receipt.seconds, money: receipt.sellerGets}, ledger: await wageRows(f.seller)}));
  });
}

for (const c of SCORE_CASES) test(`NX99 solo twin stored-score fixture ${c.name} replays unchanged with no extra wage or XP`, async () => {
  const f = await setup(), task = await seedTask(f, {quality: c.score});
  const table = transportFixture(), plugins = createTransportPlugins(table, scorerPorts(table));
  const store = createLocalSoloStore({storage: null}), wallet = createSoloWallet({store, tables, now: f.now});
  const policies = createSoloTransportPolicies({wallet, tables, fleetTables: tables, transportTable: table, plugins});
  const solo = createSoloJobs4({store, tables, plugins, policies, now: f.now, rng: () => 0.5});
  store.set('v2.jobs4.account.solo', {tasks: [{taskId: task.taskId, jobId: f.jobId, status: 'done',
    finishedAt: task.finishedAt, result: task.evidence}], xp: {}, serial: 1});
  const before = JSON.stringify(solo.state('solo'));
  assert.deepEqual(solo.finish('solo', {taskId: task.taskId, reqId: 2, events: []}, {canPlay: true, age: '18+'}), {...task.evidence, replay: true});
  assert.equal(JSON.stringify(solo.state('solo')), before);
  assert.equal(solo.state('solo').pendingWallet, 0);
});

// Exact business bytes captured with the real provider and G11 at admitted
// ad37da55eb9216e1214e1d3bed643e2f106bee81. Only UUID generation is deterministic.
// Inline so merged tests need neither attachments nor historical Git objects.
const BASE_NO_TASK_BYTES = "{\"quote\":{\"price\":19000,\"pairLeft\":3,\"blocked\":null,\"details\":{\"jobId\":\"taxi\",\"start\":{\"x\":0,\"z\":0},\"at\":1794038400000,\"destination\":{\"id\":\"stop.fixture\",\"x\":0,\"z\":2000},\"plannedDistanceM\":2000,\"channel\":1,\"vehicleKind\":\"car\",\"driverToken\":\"00000000-0000-4000-8000-000000000002\",\"passengerToken\":\"00000000-0000-4000-8000-000000000003\"}},\"started\":{\"id\":\"00000000-0000-4000-8000-000000000993\",\"kind\":\"ride\",\"buyerId\":\"00000000-0000-4000-8000-000000000991\",\"sellerId\":\"00000000-0000-4000-8000-000000000992\",\"jobId\":\"taxi\",\"status\":\"open\",\"price\":19000,\"quotedPrice\":19000,\"priceFactor\":1,\"target\":{\"anchorId\":\"stop.fixture\"},\"createdAt\":1794038400000,\"expiresAt\":1794040200000,\"replay\":false},\"verified\":{\"seconds\":250,\"quality\":1,\"routeVerified\":true},\"receipt\":{\"orderId\":\"00000000-0000-4000-8000-000000000993\",\"kind\":\"ride\",\"buyerPays\":19000,\"sellerGets\":14895,\"intoTill\":0,\"buyerEffect\":true,\"counted\":true,\"seconds\":250,\"earnedToday\":0,\"repEligible\":true,\"replay\":false},\"orders\":[{\"id\":\"00000000-0000-4000-8000-000000000993\",\"buyer_id\":\"00000000-0000-4000-8000-000000000991\",\"seller_id\":\"00000000-0000-4000-8000-000000000992\",\"kind\":\"ride\",\"job_id\":\"taxi\",\"status\":\"done\",\"quoted_price\":19000,\"price_factor\":\"1.000\",\"target\":{\"anchorId\":\"stop.fixture\"},\"quote_details\":{\"at\":1794038400000,\"jobId\":\"taxi\",\"start\":{\"x\":0,\"z\":0},\"channel\":1,\"destination\":{\"x\":0,\"z\":2000,\"id\":\"stop.fixture\"},\"driverToken\":\"00000000-0000-4000-8000-000000000002\",\"vehicleKind\":\"car\",\"passengerToken\":\"00000000-0000-4000-8000-000000000003\",\"plannedDistanceM\":2000},\"start_request\":\"00000000-0000-4000-8000-000000000004\",\"created_at\":\"2026-11-07T08:00:00.000Z\",\"expires_at\":\"2026-11-07T08:30:00.000Z\",\"completed_at\":\"2026-11-07T08:04:10.000Z\"}],\"logs\":[{\"order_id\":\"00000000-0000-4000-8000-000000000993\",\"buyer_id\":\"00000000-0000-4000-8000-000000000991\",\"seller_id\":\"00000000-0000-4000-8000-000000000992\",\"kind\":\"ride\",\"vn_day\":\"2026-11-07\",\"counted\":true,\"buyer_paid\":19000,\"seller_got\":14895,\"into_till\":0,\"seconds\":250,\"lease_from\":null,\"lease_until\":null,\"receipt\":{\"kind\":\"ride\",\"replay\":false,\"counted\":true,\"orderId\":\"00000000-0000-4000-8000-000000000993\",\"seconds\":250,\"intoTill\":0,\"buyerPays\":19000,\"sellerGets\":14895,\"buyerEffect\":true,\"earnedToday\":0,\"repEligible\":true},\"created_at\":\"2026-11-07T08:04:10.000Z\"}],\"money\":[{\"account_id\":\"00000000-0000-4000-8000-000000000991\",\"idempotency_key\":\"seed:00000000-0000-4000-8000-000000000991\",\"source\":\"fixture\",\"amount\":1000000,\"balance\":1000000,\"balance_version\":1,\"created_at\":\"2026-11-03T08:00:00.000Z\"},{\"account_id\":\"00000000-0000-4000-8000-000000000991\",\"idempotency_key\":\"svc_buy:00000000-0000-4000-8000-000000000993\",\"source\":\"svc_buy\",\"amount\":-19000,\"balance\":981000,\"balance_version\":2,\"created_at\":\"2026-11-07T08:04:10.000Z\"},{\"account_id\":\"00000000-0000-4000-8000-000000000992\",\"idempotency_key\":\"seed:00000000-0000-4000-8000-000000000992\",\"source\":\"fixture\",\"amount\":1000000,\"balance\":1000000,\"balance_version\":1,\"created_at\":\"2026-11-03T08:00:00.000Z\"},{\"account_id\":\"00000000-0000-4000-8000-000000000992\",\"idempotency_key\":\"svc_wage:00000000-0000-4000-8000-000000000993\",\"source\":\"svc_wage\",\"amount\":14895,\"balance\":1014895,\"balance_version\":2,\"created_at\":\"2026-11-07T08:04:10.000Z\"}]}";

test('NX99 no-task quote, verify, receipt and persisted business state are byte-identical to admitted base', async t => {
  const ids = ['00000000-0000-4000-8000-000000000991', '00000000-0000-4000-8000-000000000992'];
  const orderId = '00000000-0000-4000-8000-000000000993';
  const original = crypto.randomUUID;
  try {
    await db.exec(`ALTER TABLE v2_service_order ALTER COLUMN id SET DEFAULT '${orderId}'::uuid`);
    let serial = 0;
    crypto.randomUUID = () => `00000000-0000-4000-8000-${String(++serial).padStart(12, '0')}`;
    syncBuiltinESMExports();
    const f = await setup({ids}), quote = await f.svc.quote(f.buyer, f.input());
    const started = await f.svc.start(f.buyer, f.input());
    f.move(2000);
    const row = await orderRow(started.id), verified = await db.tx(q => f.provider.verify(q, row));
    const receipt = await f.svc.complete(f.buyer, {orderId: started.id});
    const orders = (await db.query('SELECT * FROM v2_service_order WHERE id=$1', [started.id])).rows;
    const logs = (await db.query('SELECT * FROM v2_service_log WHERE order_id=$1', [started.id])).rows;
    const money = (await db.query('SELECT account_id,idempotency_key,source,amount,balance,balance_version,created_at FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) ORDER BY account_id,idempotency_key', [ids])).rows;
    const actual = JSON.stringify({quote, started, verified, receipt, orders, logs, money});
    assert.equal(actual, BASE_NO_TASK_BYTES);
    assert.equal('qualityTaskId' in quote.details, false);
    assert.equal('quality' in receipt, false);
    assert.equal(verified.quality, 1);
    await db.query('DELETE FROM accounts WHERE id=ANY($1::uuid[])', [ids]);
    t.diagnostic('NX99_NO_TASK_BYTES ' + Buffer.byteLength(actual) + ' equal=true; deterministic UUIDs only, no output field normalization');
  } finally {
    crypto.randomUUID = original; syncBuiltinESMExports();
    await db.exec('ALTER TABLE v2_service_order ALTER COLUMN id SET DEFAULT gen_random_uuid()');
  }
});
