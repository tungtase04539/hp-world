import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createHash, randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import * as transport from '../src/game/jobs4/transport.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createServices, ORDER_TTL_MS} from '../src/game/services.js';
import {createPassive} from '../src/game/passive.js';
import {createRide} from '../src/social/ride.js';
import {createI1AlightObserver} from '../src/game/v2/integration/providers.js';
import {ledger} from '../src/game/quest3_store.js';
import {shiftPay, dailyCap} from '../../js/shared/v2/econ.js';
import {jobWeather} from '../../js/shared/v2/jobs/weather_ctx.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createSoloTransportPolicies} from '../../js/v2/solo/transport.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {CAPS, ACTION_RESULT} from '../../js/shared/protocol.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {loadTables} from '../../tests/v2/harness.mjs';

// Owned, inline fixtures: no uploaded input, external recording or fake provider.
const tables = loadTables(undefined, ['economy', 'jobs', 'ranks', 'shops', 'fleet']);
const start = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
const accountAge = 96 * 3600000;
let db;
before(async () => { db = await createDb({driver: 'pglite', pgliteDir: 'memory'}); await migrate(db); });
after(async () => db?.close());

function roadFixture() {
  const table = structuredClone(loadTables(undefined, ['jobs_transport']).jobs_transport);
  table.roads.selectionComponent = 'main';
  table.roads.segments = [{id: 90001, oneway: 0, selectable: true, componentIds: ['main', 'main'], points: [[0, 0], [0, 4000]]}];
  const anchor = (id, z) => ({id, x: 0, z, zone: 'k1', selectable: true, name: {vi: id, en: id},
    access: {roadId: 90001, segmentIndex: 0, t: z / 4000, x: 0, z, componentId: 'main', distanceM: 0}});
  table.anchors.pickups = [anchor('pickup.nx99', 0)];
  table.anchors.stops = [anchor('stop.nx99', 2000)];
  table.anchors.fronts = [];
  return table;
}

async function setup(t, {kind = 'car', alightOf} = {}) {
  let at = start;
  const ids = [];
  for (let i = 0; i < 2; i++) {
    const id = (await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id", [new Date(start - accountAge)])).id;
    ids.push(id);
    await db.tx(q => ledger(q, id, 'seed:' + id, 'fixture', 1000000));
    await db.query("INSERT INTO identities(account_id,provider,subject) VALUES($1,'device',$2)", [id, 'nx99:' + id]);
  }
  const [buyer, seller] = ids;
  const session = (accountId, netId, state) => ({accountId, state: 'active', conn: {}, ageBand: '18+', caps: CAPS.RIDE,
    entity: {netId, x: 0, z: 0, state, mode: state & 7, channel: 1}, lastAcceptT: at, channel: 1});
  const passenger = session(buyer, 1, 0), driver = session(seller, 2, kind === 'car' ? 68 : 4);
  const sessions = {byAccount: new Map([[buyer, passenger], [seller, driver]]),
    byNetId: id => [...sessions.byAccount.values()].find(s => s.entity.netId === id)};
  const social = {sessions: () => sessions, blocked: () => false, send() {}}, friends = {isFriend: () => true};
  const now = () => at, ride = createRide({social, friends, now}), table = roadFixture();
  const observer = createI1AlightObserver({ride: () => ride, sessions: () => sessions, now});
  t.after(observer.dispose);
  const ports = {transportTable: table, sessions, ride, now, alightOf: alightOf ?? observer.alightOf};
  const provider = transport.createRideProvider(ports), events = [];
  const svc = createServices({db, tables, now, passive: createPassive({tables, now}), ledger, sessions, social, friends,
    authority: {context: () => ({canPlay: true})}, trust: {level: () => 1}, bus: {emit: (k, p) => events.push([k, p])}});
  svc.registerProvider('ride', provider);
  const move = (z, elapsed = 250000) => { at += elapsed; for (const s of [driver, passenger]) { s.entity.z = z; s.lastAcceptT = at; } };
  const input = () => ({kind: 'ride', sellerId: seller, target: {anchorId: 'stop.nx99'}, requestId: randomUUID()});
  const seat = async () => { assert.equal(await ride.ask(passenger, {target: 2}), ACTION_RESULT.OK); observer.sample(); };
  const alight = () => { assert.equal(ride.leave(passenger, {target: 0}), ACTION_RESULT.OK); observer.sample(); };
  return {buyer, seller, passenger, driver, sessions, ride, observer, provider, ports, svc, table, events, now, move, input, seat, alight};
}

const orderRow = id => db.one('SELECT * FROM v2_service_order WHERE id=$1', [id]);
const taskRow = (f, id) => db.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2', [f.seller, id]);
const verify = async (f, order) => db.tx(q => f.provider.verify(q, order));
const moneyRows = f => db.query("SELECT source,amount,idempotency_key FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) AND source<>'fixture' ORDER BY id", [[f.buyer, f.seller]]).then(r => r.rows);
const npc = (quality, seconds, {minutes = 0, earned = 0} = {}) => shiftPay(tables.economy, {rank: 'hoc_viec', seconds, quality,
  minutesWorkedToday: minutes, earnedToday: earned, dailyCap: dailyCap(tables.economy, accountAge), modifiers: [], groupRealPlayers: 1, afkMs: 0});

async function storedTask(f, {id = 'j4:' + randomUUID(), account = f.seller, jobId = 'taxi', finishedAt = f.now() - 1,
  quality = 1.2, status = 'done', valid = true, flags = [], result = {}} = {}) {
  const evidence = {taskId: id, jobId, finished: true, revision: 2, valid, quality, flags: [], verifiedMinutes: 5,
    money: 0, jobXp: 0, replay: false, ...result};
  const acceptedAt = (finishedAt ?? f.now()) - 300000;
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s,
    accepted_at,finished_at,quality,valid,flags,result,from_ms,to_ms,active_seconds)
    VALUES($1,$2,$3,'hoc_viec','1','{}',$4,$5,1,$6,$7,$8,$9,$10,$11,$12,$13,300)`,
  [account, id, jobId, status, new Date(f.now() + 1200000), new Date(acceptedAt), finishedAt === null ? null : new Date(finishedAt),
    Number.isFinite(quality) ? quality : null, valid, JSON.stringify(flags), JSON.stringify(evidence), acceptedAt, finishedAt]);
  return id;
}

// Real G5 passenger telemetry, including jitter and finite reaction times. A
// smooth taxi that alights after ETA has components 1.25/1.25/1 => quality 1.2.
function recording(task, {late = true, invalid = false} = {}) {
  const events = [], steps = [1003, 1081, 947, 1039];
  let at = 0, z = 0, x = 0, i = 0;
  const tel = (nextZ = z, v = 0, nextX = x) => {
    const dt = steps[i++ % steps.length]; at += dt; z = nextZ; x = nextX;
    events.push({kind: 'tel', atMs: at, payload: {x, z, v, h: 0}, reactionMs: dt});
  };
  const rest = until => { while (at < until) tel(); };
  const beat = (kind, payload) => { events.push({kind, atMs: at + 431, payload, reactionMs: 421}); tel(); };
  const hand = (item, action) => beat('hand', {targetId: task.passengerId, item, action});
  rest(2000);
  if (task.jobId === 'xe_om') { hand('helmet', 'give'); if (task.weather.rain) hand('poncho', 'give'); }
  hand('passenger', 'board');
  if (task.jobId === 'taxi') beat('meter', {on: true});
  const speed = task.jobId === 'taxi' ? 10 : 9, ramp = speed / 2, length = task.destination.z, duration = length / speed + ramp, began = at;
  while (at < began + duration * 1000) {
    const s = Math.min(duration, (at - began + steps[i % steps.length]) / 1000);
    const d = s < ramp ? s * s : s > duration - ramp ? length - (duration - s) ** 2 : speed * (s - ramp / 2);
    tel(d, Math.max(0, Math.min(2 * s, speed, 2 * (duration - s))), Math.max(0, Math.min(1, d / 4, (length - d) / 4)));
  }
  tel(length, 0, 0); tel();
  if (late) rest(task.etaS * 1000 + 5000);
  if (task.jobId === 'taxi') beat('meter', {on: false});
  hand('passenger', 'alight'); tel();
  rest(Math.max(at + 2000, (task.minDurationS ?? 0) * 1000 + 3000));
  if (invalid) events.find(e => e.kind === 'hand').payload.targetId = 'wrong-passenger';
  return events;
}

async function finishedDriver(f, {jobId = 'taxi', late = true, invalid = false} = {}) {
  const W = jobWeather({kind: 'showers'}), ctx = {canPlay: true, age: '18+', accountCreatedAt: start - accountAge,
    position: {x: 0, z: 0}, initialObservation: {atMs: 0, x: 0, z: 0, v: 0, h: 0}, vehicle: {kind: jobId === 'taxi' ? 'car' : 'motorbike'},
    weather: W, playedMinutesToday: 0, jobIdleMs: 0};
  const options = {tables, fleetTables: tables, transportTable: f.table, potholeRadiusM: .6, weatherOf: () => W};
  const bundle = transport.createTransportServer(options), plugin = bundle.plugins.find(p => p.id === jobId);
  let seed = 1, task;
  do { task = plugin.makeTask(seed++, 'hoc_viec', ctx); } while (jobId === 'taxi' && task.want !== 'smooth' && seed < 100);
  seed--;
  assert.equal(task.jobId, jobId, JSON.stringify(task));
  assert.ok(jobId !== 'taxi' || task.want === 'smooth');
  const id = 'j4:' + randomUUID();
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,expires_at,min_duration_s)
    VALUES($1,$2,$3,'hoc_viec',$4,$5,'offered',$6,$7)`,
  [f.seller, id, jobId, String(seed), JSON.stringify(task), new Date(f.now() + 600000), plugin.minDurationS(task)]);
  const jobs = createJobs4({db, tables, plugins: [plugin], policies: {[jobId]: bundle.policies[jobId]}, now: f.now,
    authority: {context: () => ctx}, playtime: {usedTodayS: () => 0}});
  const store = createLocalSoloStore({storage: null}), wallet = createSoloWallet({store, tables, now: f.now});
  wallet.credit('seed', 1000000, 'fixture');
  const policies = createSoloTransportPolicies({...options, plugins: [plugin], wallet});
  const solo = createSoloJobs4({store, wallet, tables, plugins: [plugin], policies, now: f.now, rng: () => seed / 2 ** 32});
  const offered = solo.offers('solo', ctx).find(o => o.jobId === jobId);
  assert.deepEqual(offered.task, task);
  await jobs.accept(f.seller, {taskId: id, reqId: 1}, ctx);
  solo.accept('solo', {taskId: offered.taskId, reqId: 1}, ctx);
  const acceptedAt = f.now(), events = recording(task, {late, invalid});
  f.move(0, Math.ceil(events.at(-1).atMs) + 1);
  ctx.position = {x: 0, z: 2000};
  const result = await jobs.finish(f.seller, {taskId: id, reqId: 2, events}, ctx);
  // Align the fixture database's SQL wall clock with the injected game clock.
  await db.query("UPDATE wallet_ledger SET created_at=$2 WHERE account_id=$1 AND source='job4_wage'", [f.seller, new Date(f.now())]);
  const twin = solo.finish('solo', {taskId: offered.taskId, reqId: 2, events}, ctx);
  for (const key of ['valid', 'quality', 'money', 'jobXp', 'verifiedMinutes']) assert.equal(twin[key], result[key], key);
  assert.equal((await jobs.finish(f.seller, {taskId: id, reqId: 2, events}, ctx)).replay, true);
  assert.equal(solo.finish('solo', {taskId: offered.taskId, reqId: 2, events}, ctx).replay, true);
  assert.equal((await taskRow(f, id)).status, 'done');
  return {id, result, twin, acceptedAt, finishedAt: f.now()};
}

test('NX99 A1: real G5/G2 finished 1.2, solo twin, real ride/alight and real G11 later-interval wage', async t => {
  const f = await setup(t), g5 = await finishedDriver(f);
  assert.equal(g5.result.valid, true); assert.equal(g5.result.quality, 1.2);
  f.move(0, 1000);
  const before = JSON.stringify(await taskRow(f, g5.id));
  const xpBefore = (await db.query('SELECT * FROM v2_job_xp WHERE account_id=$1', [f.seller])).rows;
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000); f.alight();
  const row = await orderRow(o.id), checked = await verify(f, row), r = await f.svc.complete(f.buyer, {orderId: o.id});
  const rows = await moneyRows(f), expected = Math.floor(npc(1.2, 250, {minutes: g5.result.verifiedMinutes, earned: g5.result.money}) * 1.1);
  t.diagnostic('NX99_FINANCE ' + JSON.stringify({g5: g5.result, verification: checked, receipt: r, ledger: rows,
    intervals: {g5: [g5.acceptedAt, g5.finishedAt], g11: [o.createdAt, o.createdAt + r.seconds * 1000]}, expected}));
  assert.ok(g5.finishedAt < o.createdAt); assert.equal(r.seconds, 250);
  assert.equal(JSON.stringify(await taskRow(f, g5.id)), before, 'ride cannot consume, mutate or repay the G5 task');
  assert.deepEqual((await db.query('SELECT * FROM v2_job_xp WHERE account_id=$1', [f.seller])).rows, xpBefore);
  assert.equal(rows.filter(x => x.source === 'job4_wage').length, 1);
  assert.equal(rows.find(x => x.source === 'job4_wage').amount, g5.result.money);
  assert.equal(rows.filter(x => x.source === 'svc_wage').length, 1);
  assert.equal(checked.quality, 1.2, 'base verifies quality 1; finished score must reach real G11');
  assert.equal(r.sellerGets, expected); assert.equal(r.buyerPays, 19000);
  assert.equal(row.quote_details.qualityTaskId, g5.id);
  assert.equal(typeof row.quote_details.qualityTaskFingerprint, 'string');
});

for (const [quality, clamped] of [[1.3, 1.25], [.5, .8], [1.23456, 1.23456]]) test(`NX99 stored score ${quality}: result precision, clamp ${clamped}, then real G11 +10%`, async t => {
  const f = await setup(t), id = await storedTask(f, {quality});
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000);
  const checked = await verify(f, await orderRow(o.id)), r = await f.svc.complete(f.buyer, {orderId: o.id});
  assert.equal(checked.quality, clamped); assert.equal(r.sellerGets, Math.floor(npc(clamped, 250, {minutes: 5}) * 1.1));
  assert.equal((await taskRow(f, id)).result.quality, quality);
  t.diagnostic('NX99_CLAMP ' + JSON.stringify({raw: quality, column: Number((await taskRow(f, id)).quality),
    verified: checked.quality, sellerGets: r.sellerGets, buyerPays: r.buyerPays}));
  if (quality === 1.23456) assert.notEqual(Number((await taskRow(f, id)).quality), quality, 'SQL numeric column rounds');
});

for (const kind of ['car', 'motorbike']) test(`NX99 ${kind} newest valid matching task wins over highest score; equal-time task_id sorts ascending`, async t => {
  const f = await setup(t, {kind}), at = f.now(), jobId = kind === 'car' ? 'taxi' : 'xe_om';
  const [first, second] = ['j4:' + randomUUID(), 'j4:' + randomUUID()].sort();
  await storedTask(f, {jobId, quality: 1.25, finishedAt: at - 100});
  // Reverse insertion order proves the tie-break is independent of insertion.
  await storedTask(f, {jobId, id: second, quality: 1.2, finishedAt: at - 10});
  const id = await storedTask(f, {jobId, id: first, quality: .9, finishedAt: at - 10});
  await storedTask(f, {jobId, quality: 1.25, finishedAt: at - 1, valid: false});
  await storedTask(f, {quality: 1.25, finishedAt: at, jobId: kind === 'car' ? 'xe_om' : 'taxi'});
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000);
  const row = await orderRow(o.id); assert.equal(row.quote_details.qualityTaskId, id);
  assert.equal((await verify(f, row)).quality, .9);
});

for (const [delta, bound] of [[-ORDER_TTL_MS, true], [-ORDER_TTL_MS + 1, true], [0, true], [-ORDER_TTL_MS - 1, false], [1, false], [ORDER_TTL_MS, false]]) test(`NX99 quote freshness ${delta}ms inclusive=${bound}`, async t => {
  const f = await setup(t), id = await storedTask(f, {finishedAt: f.now() + delta});
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000);
  const row = await orderRow(o.id); assert.equal(row.quote_details.qualityTaskId, bound ? id : undefined);
  assert.equal((await verify(f, row)).quality, bound ? 1.2 : 1);
  t.diagnostic('NX99_FALLBACK ' + JSON.stringify({case: delta, reason: bound ? 'bound' : delta > 0 ? 'future' : 'stale', publicReason: false}));
});

const invalidCases = [
  ['foreign_seller', f => ({account: f.buyer})], ['wrong_job', () => ({jobId: 'xe_om'})],
  ['not_done', () => ({status: 'expired'})], ['column_invalid', () => ({valid: false, result: {valid: true}})],
  ['result_invalid', () => ({result: {valid: false}})], ['unfinished', () => ({result: {finished: false}})],
  ['substituted_id', () => ({result: {taskId: 'j4:' + randomUUID()}})], ['result_job', () => ({result: {jobId: 'xe_om'}})],
  ['afk_column', () => ({flags: ['afk']})], ['afk_result', () => ({result: {flags: ['afk']}})],
  ['nonnumeric', () => ({result: {quality: '1.2'}})], ['null_score', () => ({result: {quality: null}})],
  ['missing_flags', () => ({result: {flags: null}})], ['bad_flags', () => ({result: {flags: [1]}})],
  ['bad_column_flags', () => ({flags: [1]})], ['missing_finished_at', () => ({finishedAt: null})],
  ['cancelled_task', () => ({status: 'cancelled'})], ['offered_task', () => ({status: 'offered'})],
];
for (const [reason, fields] of invalidCases) test(`NX99 unbound ${reason} falls back without public fields`, async t => {
  const f = await setup(t); await storedTask(f, fields(f));
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000);
  const row = await orderRow(o.id); assert.equal(Object.hasOwn(row.quote_details, 'qualityTaskId'), false);
  assert.deepEqual(await verify(f, row), {seconds: 250, quality: 1, routeVerified: true});
  t.diagnostic('NX99_FALLBACK ' + JSON.stringify({reason, publicReason: false}));
});

for (const change of ['result', 'non_score_result', 'missing_task', 'seller', 'job', 'time', 'microsecond', 'status', 'valid', 'afk',
  'missing_finished_at', 'missing_result', 'invalid_result', 'unfinished_result', 'result_task_id', 'afk_result', 'cancelled_task',
  'missing_fingerprint', 'missing_id'])
  test(`NX99 bound evidence ${change}: refuse without fallback or any settlement`, async t => {
    const f = await setup(t), id = await storedTask(f);
    const o = await f.svc.start(f.buyer, f.input());
    if (change === 'result') await db.query("UPDATE v2_jobs4_task SET result=jsonb_set(result,'{quality}','1.25') WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'non_score_result') await db.query("UPDATE v2_jobs4_task SET result=jsonb_set(result,'{money}','7') WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'missing_task') await db.query('DELETE FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2', [f.seller, id]);
    if (change === 'seller') await db.query('UPDATE v2_jobs4_task SET account_id=$3 WHERE account_id=$1 AND task_id=$2', [f.seller, id, f.buyer]);
    if (change === 'job') await db.query("UPDATE v2_jobs4_task SET job_id='xe_om' WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'time') await db.query("UPDATE v2_jobs4_task SET finished_at=finished_at-interval '1 millisecond' WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'microsecond') await db.query("UPDATE v2_jobs4_task SET finished_at=finished_at-interval '1 microsecond' WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'status') await db.query("UPDATE v2_jobs4_task SET status='expired' WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'valid') await db.query('UPDATE v2_jobs4_task SET valid=false WHERE account_id=$1 AND task_id=$2', [f.seller, id]);
    if (change === 'afk') await db.query("UPDATE v2_jobs4_task SET flags='[\"afk\"]' WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'missing_finished_at') await db.query('UPDATE v2_jobs4_task SET finished_at=NULL WHERE account_id=$1 AND task_id=$2', [f.seller, id]);
    if (change === 'missing_result') await db.query('UPDATE v2_jobs4_task SET result=NULL WHERE account_id=$1 AND task_id=$2', [f.seller, id]);
    if (change === 'invalid_result') await db.query("UPDATE v2_jobs4_task SET result=jsonb_set(result,'{valid}','false') WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'unfinished_result') await db.query("UPDATE v2_jobs4_task SET result=jsonb_set(result,'{finished}','false') WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'result_task_id') await db.query("UPDATE v2_jobs4_task SET result=jsonb_set(result,'{taskId}','\"j4:00000000-0000-4000-8000-000000000000\"') WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'afk_result') await db.query("UPDATE v2_jobs4_task SET result=jsonb_set(result,'{flags}','[\"afk\"]') WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'cancelled_task') await db.query("UPDATE v2_jobs4_task SET status='cancelled' WHERE account_id=$1 AND task_id=$2", [f.seller, id]);
    if (change === 'missing_fingerprint') await db.query("UPDATE v2_service_order SET quote_details=quote_details-'qualityTaskFingerprint' WHERE id=$1", [o.id]);
    if (change === 'missing_id') await db.query("UPDATE v2_service_order SET quote_details=quote_details-'qualityTaskId' WHERE id=$1", [o.id]);
    // A newer valid task must never replace the original binding.
    await storedTask(f, {finishedAt: f.now()});
    await f.seat(); f.move(2000);
    await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
    assert.deepEqual(await moneyRows(f), []);
    assert.equal((await orderRow(o.id)).status, 'open');
    assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_log WHERE order_id=$1', [o.id])).n, 0);
  });

test('NX99 newest unusable result is skipped; quote reads leave tasks and orders unchanged', async t => {
  const f = await setup(t), id = await storedTask(f, {finishedAt: f.now() - 100, quality: .95});
  await storedTask(f, {finishedAt: f.now() - 1, result: {flags: ['afk']}});
  await storedTask(f, {finishedAt: f.now() + 1, quality: 1.25});
  const before = JSON.stringify((await db.query('SELECT * FROM v2_jobs4_task WHERE account_id=$1 ORDER BY task_id', [f.seller])).rows);
  const quote = await f.svc.quote(f.buyer, f.input()); assert.equal(quote.details.qualityTaskId, id);
  assert.equal(JSON.stringify((await db.query('SELECT * FROM v2_jobs4_task WHERE account_id=$1 ORDER BY task_id', [f.seller])).rows), before);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_order WHERE seller_id=$1', [f.seller])).n, 0);
});

test('NX99 bound score survives real G11 rollback, then retries exactly once', async t => {
  const f = await setup(t), id = await storedTask(f), before = JSON.stringify(await taskRow(f, id));
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000);
  await db.exec("CREATE FUNCTION pg_temp.nx99_refuse() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.source='svc_buy' THEN RAISE EXCEPTION 'nx99_rollback'; END IF; RETURN NEW; END $$; CREATE TRIGGER nx99_refuse BEFORE INSERT ON wallet_ledger FOR EACH ROW EXECUTE FUNCTION pg_temp.nx99_refuse();");
  try { await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /nx99_rollback/); }
  finally { await db.exec('DROP TRIGGER nx99_refuse ON wallet_ledger'); }
  assert.deepEqual(await moneyRows(f), []); assert.equal((await orderRow(o.id)).status, 'open');
  assert.equal(JSON.stringify(await taskRow(f, id)), before);
  assert.equal((await f.svc.complete(f.buyer, {orderId: o.id})).sellerGets, Math.floor(npc(1.2, 250, {minutes: 5}) * 1.1));
  assert.equal((await moneyRows(f)).filter(r => r.source === 'svc_wage').length, 1);
});

test('NX99 bound score keeps exact ten-second alight and 2500ms session freshness endpoints', async t => {
  const f = await setup(t); await storedTask(f); const o = await f.svc.start(f.buyer, f.input());
  await f.seat(); f.move(2000); f.alight(); f.move(2000, 10000);
  f.passenger.lastAcceptT -= 2500;
  assert.deepEqual(await verify(f, await orderRow(o.id)), {seconds: 250, quality: 1.2, routeVerified: true});
  assert.equal((await f.svc.complete(f.buyer, {orderId: o.id})).seconds, 250);
});

test('NX99 one task binds one open/done ride, second ride quality 1, pair cap and concurrent/replay pay once', async t => {
  const f = await setup(t), id = await storedTask(f);
  let earned = 0;
  for (let i = 0; i < 3; i++) {
    f.move(0, 1000); const o = await f.svc.start(f.buyer, f.input()), row = await orderRow(o.id);
    assert.equal(row.quote_details.qualityTaskId, i === 0 ? id : undefined);
    const otherQuote = await db.tx(q => f.provider.quote(q, {...f.input(), buyerId: f.buyer, now: f.now()}));
    assert.equal(otherQuote.details.qualityTaskId, undefined, 'open order reserves the score');
    await f.seat(); f.move(2000);
    assert.equal((await verify(f, row)).quality, i === 0 ? 1.2 : 1);
    const replies = await Promise.all(Array.from({length: 6}, () => f.svc.complete(f.buyer, {orderId: o.id})));
    assert.equal(replies.filter(r => !r.replay).length, 1);
    const r = replies.find(r => !r.replay);
    assert.equal(r.sellerGets, Math.floor(npc(i === 0 ? 1.2 : 1, 250, {minutes: 5 + i * 250 / 60, earned}) * 1.1));
    earned += r.sellerGets;
    assert.equal((await f.svc.complete(f.seller, {orderId: o.id})).replay, true);
    assert.equal((await moneyRows(f)).filter(x => x.source === 'svc_wage').length, i + 1);
    f.alight();
  }
  f.move(0, 1000); assert.equal((await f.svc.quote(f.buyer, f.input())).blocked, 'pair_cap');
  await assert.rejects(f.svc.start(f.buyer, f.input()), /pair_cap/);
  assert.equal((await taskRow(f, id)).result.quality, 1.2);
});

test('NX99 concurrent starts replay one binding and reject another open order', async t => {
  const f = await setup(t), id = await storedTask(f), request = f.input();
  const starts = await Promise.all([f.svc.start(f.buyer, request), f.svc.start(f.buyer, request)]);
  assert.equal(starts[0].id, starts[1].id);
  assert.equal(starts[1].replay, true);
  assert.equal((await orderRow(starts[0].id)).quote_details.qualityTaskId, id);
  assert.equal((await db.one('SELECT count(*)::int n FROM v2_service_order WHERE seller_id=$1', [f.seller])).n, 1);
  await assert.rejects(f.svc.start(f.buyer, f.input()), /order_open/);
});

test('NX99 verification refuses another done order binding the same score', async t => {
  const f = await setup(t); await storedTask(f);
  const first = await f.svc.start(f.buyer, f.input());
  await f.svc.cancel(f.buyer, {orderId: first.id});
  const second = await f.svc.start(f.buyer, f.input());
  await db.query("UPDATE v2_service_order SET status='done' WHERE id=$1", [first.id]);
  await f.seat(); f.move(2000);
  await assert.rejects(f.svc.complete(f.buyer, {orderId: second.id}), /ride_unverified/);
  assert.deepEqual(await moneyRows(f), []);
  assert.equal((await orderRow(second.id)).status, 'open');
});

for (const status of ['cancelled', 'expired']) test(`NX99 ${status} order releases quality binding`, async t => {
  const f = await setup(t), id = await storedTask(f), o = await f.svc.start(f.buyer, f.input());
  if (status === 'cancelled') await f.svc.cancel(f.buyer, {orderId: o.id});
  else await db.query("UPDATE v2_service_order SET status='expired' WHERE id=$1", [o.id]);
  const next = await f.svc.start(f.buyer, f.input());
  assert.equal((await orderRow(next.id)).quote_details.qualityTaskId, id);
});

test('NX99 motorbike binds xe_om only with real seated membership', async t => {
  const f = await setup(t, {kind: 'motorbike'});
  await storedTask(f, {jobId: 'taxi', finishedAt: f.now()});
  const id = await storedTask(f, {jobId: 'xe_om'}), o = await f.svc.start(f.buyer, f.input());
  await f.seat(); f.move(2000);
  const row = await orderRow(o.id); assert.equal(row.quote_details.qualityTaskId, id); assert.equal(row.job_id, 'xe_om');
  assert.equal((await verify(f, row)).quality, 1.2);
});

for (const jobId of ['taxi', 'xe_om', 'boc_xep', 'giao_hang']) test(`NX99 any accepted ${jobId} task stays unavailable at quote and verification`, async t => {
  const f = await setup(t); await storedTask(f);
  const o = await f.svc.start(f.buyer, f.input());
  await storedTask(f, {status: 'accepted', jobId});
  assert.equal(await db.tx(q => f.provider.available(q, {sellerId: f.seller, now: f.now()})), false);
  assert.equal((await f.svc.quote(f.buyer, f.input())).blocked, 'seller_busy');
  await f.seat(); f.move(2000);
  await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
});

test('NX99 no-task quote, verification, receipt and persisted state retain literal base bytes', async t => {
  const f = await setup(t), quote = await f.svc.quote(f.buyer, f.input());
  const {driverToken, passengerToken} = quote.details;
  const details = {jobId: 'taxi', start: {x: 0, z: 0}, at: f.now(), destination: {id: 'stop.nx99', x: 0, z: 2000},
    plannedDistanceM: 2000, channel: 1, vehicleKind: 'car', driverToken, passengerToken};
  assert.equal(JSON.stringify(quote), JSON.stringify({price: 19000, pairLeft: 3, blocked: null, details}));
  const o = await f.svc.start(f.buyer, f.input()); await f.seat(); f.move(2000);
  const checked = await verify(f, await orderRow(o.id));
  assert.equal(JSON.stringify(checked), '{"seconds":250,"quality":1,"routeVerified":true}');
  const receipt = await f.svc.complete(f.buyer, {orderId: o.id});
  const row = await orderRow(o.id), log = await db.one('SELECT * FROM v2_service_log WHERE order_id=$1', [o.id]);
  const rows = await moneyRows(f);
  const view = {quote: {...quote, details: {...quote.details, driverToken: '<driver>', passengerToken: '<passenger>'}}, checked,
    receipt: {...receipt, orderId: '<order>'}, details: {...row.quote_details, driverToken: '<driver>', passengerToken: '<passenger>'},
    state: {status: row.status, seconds: log.seconds, counted: log.counted, buyer_paid: log.buyer_paid, seller_got: log.seller_got,
      ledger: rows.map(r => ({...r, idempotency_key: r.idempotency_key.replace(o.id, '<order>')})),
      tasks: (await db.query('SELECT * FROM v2_jobs4_task WHERE account_id=$1', [f.seller])).rows,
      xp: (await db.query('SELECT * FROM v2_job_xp WHERE account_id=$1', [f.seller])).rows}};
  t.diagnostic('NX99_NO_TASK ' + JSON.stringify(view));
  // Port the noibo durable-state golden check using the branch fixture's
  // normalized identities. Both hashes were confirmed on unchanged noibo.
  assert.equal(createHash('sha256').update(JSON.stringify(view)).digest('hex'),
    'b1a5a446cf9cfc0044218951666d6d434d9984132a789e960983cb299b253d2e');
  assert.equal(receipt.sellerGets, Math.floor(npc(1, 250) * 1.1));
  assert.equal(rows.length, 2); assert.deepEqual(view.state.tasks, []); assert.deepEqual(view.state.xp, []);
  assert.equal(Object.keys(receipt).some(k => /quality|fallback|task/i.test(k)), false);
  // Compare every field of the affected durable rows in BASE/final evidence,
  // normalizing only generated identities, sequence IDs and SQL wall clocks.
  const aliases = [[f.buyer, '<buyer>'], [f.seller, '<seller>'], [o.id, '<order>'],
    [row.start_request, '<start-request>'], [driverToken, '<driver>'], [passengerToken, '<passenger>']];
  const normalize = value => {
    if (value instanceof Date) return value.getTime() > start + 86400000 ? '<sql-clock>' : value.toISOString();
    if (typeof value === 'string') return aliases.reduce((s, [from, to]) => s.replaceAll(from, to), value);
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalize(v)]));
    return value;
  };
  const wallets = {};
  for (const [name, account] of [['buyer', f.buyer], ['seller', f.seller]]) {
    wallets[name] = (await db.query('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id', [account])).rows
      .map((r, i) => ({...r, id: `<${name}-ledger-${i}>`}));
  }
  const passive = {};
  for (const name of ['v2_passive_day', 'v2_till', 'v2_passive_credit']) {
    passive[name] = normalize((await db.query(`SELECT * FROM ${name} WHERE account_id=ANY($1::uuid[])`, [[f.buyer, f.seller]])).rows)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  const state = normalize({order: row, log, wallets, passive, tasks: view.state.tasks, xp: view.state.xp, events: f.events});
  t.diagnostic('NX99_NO_TASK_STATE ' + JSON.stringify(state));
  assert.equal(createHash('sha256').update(JSON.stringify(state)).digest('hex'),
    '307261a32c288da089e8ac3531af11e7aeb7e90b3581c19844ede8ace8570a33');
  assert.equal(wallets.buyer.at(-1).balance, 981000); assert.equal(wallets.seller.at(-1).balance, 1014895);
});

test('NX99 order quoted without a task never retrofits a later finished score', async t => {
  const f = await setup(t), o = await f.svc.start(f.buyer, f.input());
  await storedTask(f, {finishedAt: f.now() + 1}); await f.seat(); f.move(2000);
  assert.deepEqual(await verify(f, await orderRow(o.id)), {seconds: 250, quality: 1, routeVerified: true});
  assert.equal((await f.svc.complete(f.buyer, {orderId: o.id})).sellerGets, Math.floor(npc(1, 250, {minutes: 5}) * 1.1));
});

for (const mode of ['unseated', 'reconnect', 'driver_reconnect', 'restart', 'channel', 'stale', 'alight_expired', 'alight_without_new_state', 'too_fast', 'short', 'destination', 'vehicle'])
  test(`NX99 bound quality preserves ${mode} refusal`, async t => {
    const f = await setup(t); await storedTask(f); const o = await f.svc.start(f.buyer, f.input());
    if (mode !== 'unseated') await f.seat();
    if (mode === 'alight_without_new_state') f.alight();
    f.move(mode === 'short' ? 100 : mode === 'destination' ? 1800 : 2000, mode === 'too_fast' ? 1000 : 250000);
    if (mode === 'alight_expired') { f.alight(); f.move(2000, 10001); }
    if (mode === 'reconnect') f.sessions.byAccount.set(f.buyer, {...f.passenger});
    if (mode === 'driver_reconnect') f.sessions.byAccount.set(f.seller, {...f.driver});
    if (mode === 'channel') f.passenger.channel = 2;
    if (mode === 'stale') f.passenger.lastAcceptT -= 2501;
    if (mode === 'vehicle') f.driver.entity.state = 4;
    if (mode === 'restart') {
      const row = await orderRow(o.id);
      await assert.rejects(db.tx(q => transport.createRideProvider(f.ports).verify(q, row)), /ride_unverified/);
    }
    else await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
    assert.deepEqual(await moneyRows(f), []);
  });

for (const mode of ['future', 'before_quote', 'wrong_driver', 'wrong_passenger'])
  test(`NX99 bound score refuses alight evidence ${mode}`, async t => {
    let evidence;
    const f = await setup(t, {alightOf: () => evidence}); await storedTask(f);
    const o = await f.svc.start(f.buyer, f.input());
    await f.seat(); f.move(2000); f.alight();
    evidence = {driver: mode === 'wrong_driver' ? {} : f.driver, passenger: mode === 'wrong_passenger' ? {} : f.passenger,
      at: mode === 'future' ? f.now() + 1 : mode === 'before_quote' ? o.createdAt - 1 : f.now(),
      position: {x: 0, z: 2000}};
    await assert.rejects(f.svc.complete(f.buyer, {orderId: o.id}), /ride_unverified/);
    assert.deepEqual(await moneyRows(f), []);
  });

for (const [jobId, late, invalid, expected] of [['taxi', false, false, 1.25], ['xe_om', false, false, 1.25], ['taxi', true, true, 0]])
  test(`NX99 shared G5 scorer and solo/jobs4 stored twin ${jobId}/${late}/${invalid}`, async t => {
    const f = await setup(t), done = await finishedDriver(f, {jobId, late, invalid});
    assert.equal(done.result.quality, expected); assert.equal(done.result.valid, !invalid);
    const row = await taskRow(f, done.id);
    assert.equal(row.result.quality, done.twin.quality); assert.equal(Number(row.quality), expected);
    if (invalid) assert.equal(done.result.money, 0);
  });

for (const quality of [1.2, 1.3, .5, 1.23456]) test(`NX99 solo stored score ${quality} replays without wage, XP or state changes`, async t => {
  const f = await setup(t), id = await storedTask(f, {quality}), row = await taskRow(f, id);
  const {plugins} = transport.createTransportServer({tables, fleetTables: tables, transportTable: f.table});
  const store = createLocalSoloStore({storage: null}), wallet = createSoloWallet({store, tables, now: f.now});
  const policies = createSoloTransportPolicies({wallet, tables, fleetTables: tables, transportTable: f.table, plugins});
  const solo = createSoloJobs4({store, wallet, tables, plugins, policies, now: f.now, rng: () => .5});
  store.set('v2.jobs4.account.solo', {tasks: [{taskId: id, jobId: row.job_id, status: 'done',
    finishedAt: row.finished_at.getTime(), result: row.result}], xp: {}, serial: 1});
  const before = JSON.stringify(solo.state('solo'));
  assert.deepEqual(solo.finish('solo', {taskId: id, reqId: 2, events: []}, {canPlay: true, age: '18+'}), {...row.result, replay: true});
  assert.equal(JSON.stringify(solo.state('solo')), before);
  assert.equal(solo.state('solo').pendingWallet, 0);
});

test('NX99 publishes the private integration marker and preserves provider interface', () => {
  assert.equal(transport.G11_RIDE_TASK_QUALITY_V1, 'g11.ride-task-quality.v1');
  assert.deepEqual(Object.keys(transport.createRideProvider({transportTable: roadFixture(), now: () => start})),
    ['available', 'jobId', 'quote', 'verify', 'deliver']);
});
