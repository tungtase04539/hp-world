import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate, listMigrations} from '../src/db/migrate.js';
import {createShop4, loadShop4Tables} from '../src/game/shop4.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {register as registerV2} from '../src/game/v2/registry.js';
import {createRouter} from '../src/http/router.js';
import {register as registerLimits} from '../src/game/ratelimit.js';
import {register as registerShop} from '../src/api/shop4.js';
import {createShop4Reclaim} from '../src/game/shop4_reclaim.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {fakeCounter} from '../../tests/v2/fixtures/g8_server.mjs';

const repUrl = new URL('../src/game/v2/player_rep.js', import.meta.url);
const featureUrl = new URL('../src/game/v2/features/player_rep.js', import.meta.url);
const world = JSON.parse(fs.readFileSync(new URL('../../content/v2/shop_world.json', import.meta.url), 'utf8'));
const front = world.frontLots.find(l => l.id === 'lot.k3.f01');
const front2 = world.frontLots.find(l => l.id === 'lot.k3.f02');
const k2 = world.frontLots.find(l => l.id === 'lot.k2.f01');
const stall = loadShop4Tables().shops.lots[0];
const empty = {schema: 'player-rep/1', total: 0, zones: {}};
async function ledgerModule() {
  assert.ok(fs.existsSync(repUrl), 'NX169 missing online player reputation ledger');
  return import(repUrl);
}
async function featureModule() {
  assert.ok(fs.existsSync(featureUrl), 'NX169 missing player reputation feature');
  return import(featureUrl);
}

async function fixture(t, {enabled = true, playerRep, ...options} = {}) {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  t.after(() => db.close());
  await migrate(db);
  const stops = [];
  await registerV2({provide() {}, onStop: fn => stops.push(fn)}, {enabled: true, features: []});
  t.after(() => stops.reverse().forEach(fn => fn()));
  let at = Date.UTC(2026, 10, 6, 5);
  const tables = loadShop4Tables();
  tables.shops.lots = [front, front2, k2, stall].map(l => ({id: l.id, kind: l.kind ?? 'front', zone: l.zone}));
  const positions = new Map(), events = [], bus = createV2Bus();
  bus.on('v2.rep.changed', payload => events.push(payload));
  const rep = enabled ? (await ledgerModule()).createPlayerRep({db, bus}) : null;
  const shop = createShop4({db, tables, now: () => at, bus, adapter: fakeCounter,
    position: async id => positions.get(id) ?? null, soState: async () => ({learned: true}),
    ...(enabled ? {playerRep: playerRep ? playerRep(rep) : rep} : {}), ...options});
  async function account() {
    const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
    await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',100000000,100000000,1)", [id, 'fixture:' + id]);
    await db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'quancoc',7,0)", [id]);
    return id;
  }
  const body = (kind, args = {}) => ({kind, requestId: randomUUID(), ...args});
  const cmd = (id, kind, args = {}) => shop.command(id, body(kind, args));
  const enter = (id, lot) => positions.set(id, {at, room: 'shop4:' + lot.id});
  const advance = ms => at += ms;
  async function open(id, lot = front, stock = 0) {
    await cmd(id, 'claim', {lotId: lot.id, hold: lot.kind === 'stall' ? 'rent' : 'buy'});
    await cmd(id, 'menu', {lotId: lot.id, shopType: 'tra_da', price: 3000});
    if (stock) await cmd(id, 'restock', {lotId: lot.id, quantity: stock});
    await cmd(id, 'open', {lotId: lot.id});
    enter(id, lot);
  }
  async function start(id, lot = front) { enter(id, lot); return cmd(id, 'counter_start', {lotId: lot.id}); }
  async function ready(shifts) {
    for (let i = 0; i < 8; i++) {
      advance(30000);
      for (const [id, shift, lot = front] of shifts) {
        enter(id, lot);
        await cmd(id, 'counter_heartbeat', {shiftId: shift.shiftId});
      }
    }
  }
  const finishBody = shift => body('counter_submit', {shiftId: shift.shiftId, events: [{atMs: 240000}]});
  async function shift(id, lot = front) {
    const started = await start(id, lot);
    await ready([[id, started, lot]]);
    const request = finishBody(started);
    return {started, request, result: await shop.command(id, request)};
  }
  const lotState = async lot => (await db.one('SELECT data FROM v2_shop4_holders WHERE lot_id=$1', [lot.id]))?.data;
  const rows = async id => (await db.query('SELECT * FROM v2_player_rep_ledger WHERE account_id=$1 ORDER BY receipt_key', [id])).rows;
  const read = id => rep.read(db, id);
  const money = async id => (await db.query('SELECT source,amount,balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id', [id])).rows;
  return {db, rep, shop, tables, bus, events, account, body, cmd, enter, advance, open, start, ready, shift, finishBody, lotState, rows, read, money, now: () => at, positions};
}

test('NX169 three k3 counter shifts use the computed lot deltas, replay adds zero, events validate', async t => {
  await ledgerModule();
  const f = await fixture(t), id = await f.account();
  assert.deepEqual(await f.read(id), empty);
  await f.open(id);
  let sum = 0, gain;
  for (let i = 0; i < 3; i++) {
    const before = (await f.lotState(front)).reputation ?? 0;
    const {started, request, result} = await f.shift(id);
    const delta = (await f.lotState(front)).reputation - before;
    assert.ok(delta > 0);
    assert.equal(delta, result.reputation);
    gain ??= delta;
    assert.equal(delta, gain);
    sum += delta;
    assert.deepEqual(await f.read(id), {schema: empty.schema, total: sum, zones: {k3: sum}});
    assert.deepEqual(await f.shop.command(id, request), result);
    assert.equal((await f.read(id)).total, sum);
    assert.equal(f.events.length, i + 1);
    const row = (await f.rows(id)).find(r => r.receipt_key === 'shop4_counter:' + started.shiftId);
    assert.equal(row.delta, delta);
    assert.equal(row.zone, 'k3');
    assert.equal(row.lot_id, front.id);
    assert.ok(row.at instanceof Date);
    assert.deepEqual(f.events.at(-1), {accountId: id, zone: 'k3', total: sum});
    assert.equal(validateBusEvent('v2.rep.changed', f.events.at(-1)), true);
  }
  assert.equal(sum, 3 * gain);
  assert.equal((await f.rows(id)).length, 3);
  await assert.rejects(f.cmd(id, 'counter_submit', {shiftId: 'missing', events: [{atMs: 240000}]}));
  assert.equal(f.events.length, 3);
});

test('NX169 passive NPC delta counts once per original interval receipt, including capped till', async t => {
  await ledgerModule();
  const f = await fixture(t), id = await f.account();
  await f.open(id, front, 100);
  const before = (await f.lotState(front)).reputation ?? 0;
  f.advance(600000);
  await f.shop.tick();
  const after = (await f.lotState(front)).reputation;
  assert.ok(after > before);
  assert.deepEqual(await f.read(id), {schema: empty.schema, total: after - before, zones: {k3: after - before}});
  const first = await f.rows(id), n = f.events.length;
  assert.ok(first.length > 0);
  assert.equal(first.reduce((a, r) => a + r.delta, 0), after - before);
  const moneyKeys = (await f.db.query("SELECT key FROM v2_passive_credit WHERE account_id=$1", [id])).rows;
  for (const row of first) {
    assert.match(row.receipt_key, /^shop4_passive:lot\.k3\.f01:\d+:\d+:\d+$/);
    assert.ok(moneyKeys.some(m => m.key === row.receipt_key));
    const duplicate = await f.db.tx(q => f.rep.record(q, {accountId: id, receiptKey: row.receipt_key, lotId: row.lot_id, zone: row.zone, delta: row.delta}));
    assert.equal(duplicate.inserted, false);
    duplicate.afterCommit();
  }
  await f.shop.tick();
  assert.deepEqual(await f.rows(id), first);
  assert.equal(f.events.length, n);
  // The existing shop rule can consume stock and gain reputation with no till room.
  await f.db.query('UPDATE v2_passive_day SET earned=$2 WHERE account_id=$1', [id, f.tables.shops.passiveTotal]);
  const repBeforeCap = (await f.lotState(front)).reputation;
  const tillBeforeCap = (await f.db.one('SELECT till FROM v2_shop4_holders WHERE lot_id=$1', [front.id])).till;
  f.advance(300000);
  await f.shop.tick();
  const repAfterCap = (await f.lotState(front)).reputation;
  assert.ok(repAfterCap > repBeforeCap);
  assert.equal((await f.db.one('SELECT till FROM v2_shop4_holders WHERE lot_id=$1', [front.id])).till, tillBeforeCap);
  assert.equal((await f.read(id)).total, repAfterCap - before);
  assert.equal(f.events.length, (await f.rows(id)).length);
  assert.ok(f.events.every(payload => validateBusEvent('v2.rep.changed', payload) === true));
});

test('NX169 release, another holder, a k2 front and cho_sat preserve the player history verbatim', async t => {
  await ledgerModule();
  const f = await fixture(t), id = await f.account(), nextHolder = await f.account();
  await f.open(id);
  const first = (await f.shift(id)).result.reputation;
  await f.cmd(id, 'release', {lotId: front.id});
  assert.deepEqual(await f.read(id), {schema: empty.schema, total: first, zones: {k3: first}});
  await f.open(nextHolder);
  await f.shift(nextHolder);
  assert.equal((await f.read(id)).total, first);
  await f.open(id, k2);
  const second = (await f.shift(id, k2)).result.reputation;
  await f.open(id, stall);
  const third = (await f.shift(id, stall)).result.reputation;
  assert.deepEqual(await f.read(id), {schema: empty.schema, total: first + second + third, zones: {k3: first, k2: second, cho_sat: third}});
  assert.equal((await f.rows(id)).find(r => r.lot_id === stall.id).zone, 'cho_sat');
  const snapshot = await f.read(id);
  f.advance(15 * 86400000);
  await createShop4Reclaim({shop: f.shop}).run();
  assert.equal(await f.db.one('SELECT lot_id FROM v2_shop4_holders WHERE account_id=$1', [id]), null);
  assert.deepEqual(await f.read(id), snapshot);
});

test('NX169 concurrent finishes of two legal distinct shifts count and emit once each', async t => {
  await ledgerModule();
  const f = await fixture(t), a = await f.account(), b = await f.account();
  await f.open(a, front); await f.open(b, front2);
  const x = await f.start(a, front), y = await f.start(b, front2);
  assert.notEqual(x.shiftId, y.shiftId);
  await f.ready([[a, x, front], [b, y, front2]]);
  const requests = [f.finishBody(x), f.finishBody(y)];
  const results = await Promise.all([f.shop.command(a, requests[0]), f.shop.command(b, requests[1])]);
  assert.ok(results.every(r => r.reputation > 0));
  await Promise.all([f.shop.command(a, requests[0]), f.shop.command(b, requests[1])]);
  assert.equal((await f.read(a)).total + (await f.read(b)).total, results.reduce((sum, r) => sum + r.reputation, 0));
  assert.equal((await f.rows(a)).length, 1); assert.equal((await f.rows(b)).length, 1);
  assert.equal(f.events.length, 2);
});

test('NX169 SUM ledger constraints, account isolation, concurrent receipts and after-commit delivery', async t => {
  await ledgerModule();
  const f = await fixture(t), id = await f.account(), other = await f.account();
  const entry = {accountId: id, receiptKey: 'shop4_counter:test', lotId: front.id, zone: 'cho_sat', delta: 7};
  let receipt;
  await f.db.tx(async q => {
    receipt = await f.rep.record(q, entry);
    assert.equal(receipt.inserted, true);
    assert.equal(f.events.length, 0, 'never emit inside the transaction');
    assert.deepEqual(await f.rep.read(q, id), {schema: empty.schema, total: 7, zones: {cho_sat: 7}});
  });
  receipt.afterCommit(); receipt.afterCommit();
  assert.deepEqual(f.events, [{accountId: id, zone: 'cho_sat', total: 7}]);
  await assert.rejects(f.db.tx(async q => {
    await f.rep.record(q, {...entry, receiptKey: 'rollback'});
    throw Error('rollback');
  }), /rollback/);
  assert.equal(f.events.length, 1);
  assert.equal((await f.rows(id)).length, 1);
  for (const delta of [0, -1, 1.5, NaN, Infinity, '2']) {
    const no = await f.db.tx(q => f.rep.record(q, {...entry, receiptKey: 'invalid', delta}));
    assert.equal(no.inserted, false); no.afterCommit();
  }
  const receipts = await Promise.all(['a', 'b', 'a'].map(receiptKey => f.db.tx(q => f.rep.record(q, {...entry, receiptKey, zone: 'k2', delta: 3}))));
  receipts.forEach(r => r.afterCommit());
  assert.equal(receipts.filter(r => r.inserted).length, 2);
  assert.equal(f.events.length, 3);
  assert.deepEqual(f.events.map(e => e.total).sort((a, b) => a - b), [7, 10, 13]);
  assert.deepEqual(await f.read(id), {schema: empty.schema, total: 13, zones: {cho_sat: 7, k2: 6}});
  const theirs = await f.db.tx(q => f.rep.record(q, {...entry, accountId: other}));
  theirs.afterCommit();
  assert.equal((await f.read(other)).total, 7);
  for (const delta of [0, -1]) await assert.rejects(f.db.query('INSERT INTO v2_player_rep_ledger(account_id,receipt_key,lot_id,zone,delta) VALUES($1,$2,$3,$4,$5)', [id, 'sql-invalid', front.id, 'k3', delta]), /check constraint/);
  await assert.rejects(f.db.query('INSERT INTO v2_player_rep_ledger(account_id,receipt_key,lot_id,zone,delta) VALUES($1,$2,$3,$4,1)', [id, entry.receiptKey, front.id, 'k3']), /duplicate key/);
  await assert.rejects(f.db.query('INSERT INTO v2_player_rep_ledger(account_id,receipt_key,lot_id,zone,delta) VALUES($1,$2,$3,$4,1)', [randomUUID(), 'missing-account', front.id, 'k3']), /foreign key/);
  await f.db.query('DELETE FROM accounts WHERE id=$1', [other]);
  assert.deepEqual(await f.rows(other), []);
  assert.deepEqual(await f.read(other), empty);
  assert.equal((await f.read(id)).total, 13);
  const rerun = await migrate(f.db);
  assert.deepEqual(rerun.applied, []);
  assert.equal(rerun.current, Math.max(...listMigrations().map(m => m.version)));
  assert.ok(await f.db.one("SELECT 1 FROM pg_class WHERE relname='v2_player_rep_ledger' AND relrowsecurity"));
});

test('NX169 a ledger error rolls back counter money, lot state and shift receipt together', async t => {
  await ledgerModule();
  const f = await fixture(t, {playerRep: rep => ({async record(...args) {
    const result = await rep.record(...args);
    if (args[1].delta > 0) throw Error('injected ledger error');
    return result;
  }})});
  const id = await f.account(); await f.open(id);
  const s = await f.start(id); await f.ready([[id, s]]);
  const beforeLot = await f.lotState(front), beforeMoney = await f.money(id);
  await assert.rejects(f.shop.command(id, f.finishBody(s)), /injected ledger error/);
  assert.deepEqual(await f.lotState(front), beforeLot);
  assert.deepEqual(await f.money(id), beforeMoney);
  assert.equal((await f.db.one('SELECT finished FROM v2_shop4_shifts WHERE shift_id=$1', [s.shiftId])).finished, false);
  assert.deepEqual(await f.rows(id), []);
  assert.deepEqual(f.events, []);
});

test('NX169 feature off preserves the base shop money rows and lot behavior', async t => {
  const f = await fixture(t, {enabled: false}), id = await f.account();
  await f.open(id);
  await f.shift(id);
  await f.cmd(id, 'release', {lotId: front.id});
  const snapshot = {money: await f.money(id), holder: await f.lotState(front)};
  // Captured on unchanged pinned-base production; printed in base-red.tap.
  t.diagnostic('NX169_OFF_SNAPSHOT ' + JSON.stringify(snapshot));
  assert.equal(snapshot.holder, undefined);
  assert.deepEqual(snapshot.money, [
    {source: 'fixture', amount: 100000000, balance: 100000000},
    {source: 'front_buy', amount: -30000000, balance: 70000000},
    {source: 'shop4_open_day', amount: -25000, balance: 69975000},
    {source: 'shop4_counter', amount: 25333, balance: 70000333},
    {source: 'front_refund', amount: 30000000, balance: 100000333},
  ]);
  if (fs.existsSync(repUrl)) {
    const mod = await ledgerModule();
    assert.deepEqual(await mod.createPlayerRep({db: f.db, bus: f.bus}).read(f.db, id), empty);
    assert.deepEqual(f.events, []);
  }
});

function host(db) {
  const services = new Map(), stops = [], http = createRouter();
  const app = {db, http, config: {v2: {enabled: true}}, has: name => services.has(name), get: name => services.get(name),
    provide: (name, value) => {assert.ok(!services.has(name)); services.set(name, value);}, onStop: fn => stops.push(fn),
    bus: {on() {}}, log: {warn() {}}};
  registerLimits(app);
  services.set('auth', {verifyAccess: async token => ({sub: token})});
  services.set('quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: false})});
  async function get(path, id) {
    let result; const [pathname, query = ''] = path.split('?');
    await http.handle({method: 'GET', path: pathname, query, headers: id ? {authorization: 'Bearer ' + id} : {}}, {
      sent: false, send(status, headers, data) {this.sent = true; result = {status, headers, body: JSON.parse(data || 'null')};},
    });
    return result;
  }
  return {app, services, stops, get};
}

test('NX169 discovered feature provides live shop injection, authenticated private API and named read limiter', async t => {
  const {register} = await featureModule();
  const f = await fixture(t, {enabled: false}), id = await f.account(), other = await f.account();
  const h = host(f.db), bus = createV2Bus(), events = [];
  bus.on('v2.rep.changed', e => events.push(e));
  await register(h.app, {enabled: true, bus});
  t.after(() => h.stops.reverse().forEach(fn => fn()));
  assert.ok(h.services.has('playerRep'));
  assert.equal((await h.get('/v1/rep/player')).status, 401);
  assert.equal((await h.get('/v1/rep/player', 'bad-subject')).status, 401);
  assert.equal((await h.get('/v1/rep/player', randomUUID())).status, 403);
  // The unmodified shop API creates Shop4 without a playerRep option.
  await registerShop(h.app, {enabled: true, bus, tables: f.tables, adapter: fakeCounter, now: f.now,
    position: async accountId => f.positions.get(accountId), soState: async () => ({learned: true})});
  const shop = h.services.get('shop4');
  await f.open(id);
  const started = await shop.command(id, f.body('counter_start', {lotId: front.id}));
  await f.ready([[id, started]]);
  const counter = await shop.command(id, f.finishBody(started));
  assert.ok(counter.reputation > 0);
  assert.equal(events.length, 1, 'unmodified shop API resolves the feature service');
  // A direct record also uses the same service and explicit post-commit callback.
  const receipt = await f.db.tx(q => h.services.get('playerRep').record(q, {accountId: id, receiptKey: 'api-source', lotId: front.id, zone: 'cho_sat', delta: 9}));
  assert.equal(events.length, 1); receipt.afterCommit();
  const result = await h.get('/v1/rep/player', id);
  assert.equal(result.status, 200);
  assert.deepEqual(result.body, {schema: empty.schema, total: 9 + counter.reputation, zones: {cho_sat: 9, k3: counter.reputation}});
  assert.equal(result.headers['cache-control'], 'private, no-store');
  assert.deepEqual((await h.get('/v1/rep/player', other)).body, empty);
  assert.equal((await h.get('/v1/rep/player?accountId=' + id, other)).status, 400);
  h.services.set('quest3Authority', {context: async () => ({canPlay: false})});
  assert.equal((await h.get('/v1/rep/player', id)).status, 403);
  h.services.set('quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: true})});
  assert.equal((await h.get('/v1/rep/player', id)).status, 403);
  h.services.delete('quest3Authority');
  assert.equal((await h.get('/v1/rep/player', id)).status, 403);
  h.services.set('quest3Authority', {context: async () => ({canPlay: true})});
  await f.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1", [id]);
  assert.equal((await h.get('/v1/rep/player', id)).status, 403);
  await f.db.query("UPDATE accounts SET age_band='18+',status='banned' WHERE id=$1", [id]);
  assert.equal((await h.get('/v1/rep/player', id)).status, 403);
  const limiter = h.services.get('ratelimit'), checks = [];
  const original = limiter.checkHttp.bind(limiter);
  const limitedAt = Date.now();
  limiter.checkHttp = (...args) => {checks.push(args); return original(...args, {now: limitedAt});};
  while (limiter.http.platformRead.take(other, limitedAt)) {}
  assert.equal((await h.get('/v1/rep/player', other)).status, 429);
  assert.deepEqual(checks.map(args => args.slice(0, 2)), [['platformRead', other]]);
  assert.ok(shop);
});

test('NX169 disabled feature touches no host services', async () => {
  const {register} = await featureModule();
  await register(new Proxy({}, {get() {throw Error('disabled feature touched host');}}), {enabled: false});
});
