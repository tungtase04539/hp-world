import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createNeeds, subscribeNeedsDrinks } from '../src/game/needs.js';
import { register, loadNeedsTables, needsSessionSnapshot } from '../src/api/needs.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS } from '../../js/shared/v2/clock.js';
import { initialNeeds } from '../../js/shared/v2/needs/daily_costs.js';
import { tables as baseTables, memoryPersistence } from '../../tests/v2/fixtures/g10_memory.mjs';

const tables = loadNeedsTables();
const atHour = hour => V2_CLOCK_EPOCH_MS + hour / 24 * GAME_DAY_S * 1000;
let db;
before(async () => { db = await createDb({ driver: 'pglite', pgliteDir: 'memory' }); await migrate(db); }, { timeout: 120_000 });
after(async () => { await db?.close(); });

async function fixture(t, { weather, hour = 12, bench = false } = {}) {
  const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  let at = atHour(hour);
  const timers = [], stops = [], warnings = [], bus = createV2Bus();
  const session = { state: 'active', conn: {}, bench, entity: { mode: 0, spd: 0 }, lastActiveMs: at, lastAcceptT: at };
  const services = new Map([['sessions', { byAccount: new Map([[id, session]]) }], ['v2bus', bus],
    ['playtime', { usedTodayS: async () => 0 }]]);
  const app = { db, config: { v2: { enabled: true } }, nowMs: () => at,
    get: key => { assert.ok(services.has(key), `unexpected service ${key}`); return services.get(key); },
    provide: (key, value) => services.set(key, value), onStop: fn => stops.push(fn),
    log: { warn: (...args) => warnings.push(args) }, http: { post() {} },
    timers: { every(ms, name, fn) { timers.push({ ms, name, fn }); return () => {}; } },
  };
  const registered = register(app, { tables, weather });
  t.after(async () => { for (const stop of stops.reverse()) await stop(); });
  await registered.needs.state(id);
  await db.query('UPDATE v2_needs SET energy=0 WHERE account_id=$1', [id]);
  return { ...registered, id, app, bus, session, timers, warnings, now: () => at,
    advance: ms => { at += ms; }, observe: () => { for (const timer of timers) timer.fn(); } };
}

test('NX216 server: register rainy bench recovers exactly less than dry over equal observed time', async t => {
  const dry = await fixture(t, { bench: true, weather: { snapshot: () => ({ weather: { kind: 'clear' } }) } });
  const rain = await fixture(t, { bench: true, weather: { sample: () => ({ state: 'showers' }) } });
  dry.advance(60_000); rain.advance(60_000);
  const a = await dry.needs.state(dry.id), b = await rain.needs.state(rain.id);
  assert.equal(a.suc, 5); assert.equal(b.suc, 4); assert.equal(b.suc, a.suc * .8);
  assert.equal(a.bungNo, b.bungNo);
  assert.deepEqual(Object.keys(b).sort(), ['buffUntil', 'bungNo', 'effects', 'suc']);
  const saved = await db.one('SELECT * FROM v2_needs WHERE account_id=$1', [rain.id]);
  assert.equal(Object.hasOwn(saved, 'rain'), false); assert.equal(Object.hasOwn(saved, 'sunny'), false);
  assert.deepEqual(Object.keys(needsSessionSnapshot(rain.app, rain.id)).sort(),
    ['bench', 'jobIdleMs', 'lastActiveMs', 'online', 'speed', 'vehicle']);
});

test('NX216 server: timer enriches rain samples and dedupes on weather changes alone', async t => {
  let kind = 'clear';
  const f = await fixture(t, { bench: true, weather: { snapshot: () => ({ weather: { kind } }) } });
  f.advance(30_000); kind = 'drizzle';
  const originalTx = db.tx;
  db.tx = () => assert.fail('observer must remain RAM-only');
  try { f.observe(); } finally { db.tx = originalTx; }
  f.advance(30_000);
  assert.equal((await f.needs.state(f.id)).suc, 4.5, 'first dry half plus rainy half');
  f.advance(30_000); kind = 'clear'; f.observe();
  f.advance(30_000);
  assert.equal((await f.needs.state(f.id)).suc, 9, 'rain ends at its observed sample');
  assert.deepEqual(f.warnings, []);
});

test('NX216 server: sunny versus night tea flows through the committed drink subscription', async t => {
  for (const [hour, kind, expected] of [[12, 'clear', 22.5], [0, 'clear', 15], [12, 'cloudy', 15], [12, 'unknown', 15]]) {
    const f = await fixture(t, { hour, weather: { sample: () => ({ kind }) } });
    const event = { accountId: f.id, pointId: 'cafe', itemId: 'tea', amount: 0, requestId: 'weather_tea' };
    assert.equal(f.bus.emit('v2.legacy.life.drink', event), true);
    await f.drinks.drain();
    assert.equal((await f.needs.state(f.id)).suc, expected, `${kind} at ${hour}`);
    const receipt = await db.one('SELECT intent,result FROM v2_needs_receipts WHERE account_id=$1', [f.id]);
    assert.deepEqual(receipt.intent, { action: 'consume', kind: 'drink', id: 'tea', tasty: false });
    assert.equal(receipt.result.suc, expected);
    assert.equal(f.bus.emit('v2.legacy.life.drink', event), true); await f.drinks.drain();
    assert.equal((await f.needs.state(f.id)).suc, expected, 'weather is not a replay intent field');
    assert.deepEqual(f.warnings, []);
  }
});

test('NX216 server: unresolved and failing weather samplers retain base bench and tea', async t => {
  for (const weather of [{ snapshot: () => ({ weather: { kind: null, rain: false }, state: null }) },
    { sample: () => null }, { sample: () => { throw Error('unbound'); } }]) {
    const f = await fixture(t, { bench: true, weather });
    f.advance(60_000);
    assert.equal((await f.needs.state(f.id)).suc, tables.needs.energyPerMinute.bench);
    await db.query('UPDATE v2_needs SET energy=0,evaluated_ms=$2 WHERE account_id=$1', [f.id, f.now()]);
    const value = await db.tx(q => f.needs.consumeTx(q, f.id, { kind: 'drink', id: 'tea', key: 'base', sunny: true }));
    assert.equal(value.suc, tables.needs.teaEnergy);
    assert.deepEqual(f.warnings, []);
  }
});

test('NX216 server: effect reads sunny from that context, ignores client flags and preserves receipt intent', async t => {
  const p = memoryPersistence(); let at = atHour(12), sunny = false, rain = true, reads = 0;
  const fixedTables = { ...baseTables, needs: { ...baseTables.needs, weather: {
    rainBenchEnergyMul: .8, sunnyTeaEnergyMul: 1.5, sunnyKinds: ['clear'], sunnyHours: [6, 18], status: 'PROPOSAL',
  } } };
  p.db.data.needs.set('a', { ...initialNeeds(fixedTables.needs, at), energy: 0, mode: 'bench' });
  const needs = createNeeds({ ...p, tables: fixedTables, now: () => at,
    context: () => { reads++; return { online: true, bench: true, rain, sunny }; } });
  t.after(() => needs.stop());
  await needs.state('a'); at += 60_000;
  assert.equal((await needs.state('a')).suc, 4);
  p.db.data.needs.get('a').energy = 0; p.db.data.needs.get('a').at = at;
  sunny = true; const count = reads;
  const effect = { kind: 'drink', id: 'tra_da', key: 'effect', sunny: false };
  const first = await p.db.tx(q => needs.consumeTx(q, 'a', effect));
  assert.equal(reads, count + 1, 'one context read belongs to the effect');
  assert.equal(first.suc, 22.5);
  sunny = false; rain = false;
  assert.deepEqual(await p.db.tx(q => needs.consumeTx(q, 'a', { ...effect, sunny: true })), first);
  assert.deepEqual(p.db.data.receipts.get('a:effect').intent, { action: 'consume', kind: 'drink', id: 'tra_da', tasty: false });
  assert.deepEqual(Object.keys(p.db.data.needs.get('a')).sort(), Object.keys(initialNeeds(fixedTables.needs, at)).sort());
  const bus = createV2Bus(), link = subscribeNeedsDrinks({ bus, needs, db: p.db });
  t.after(() => link.stop());
  assert.equal(bus.emit('v2.legacy.life.drink', { accountId: 'a', pointId: 'cafe', itemId: 'tea', amount: 0, requestId: 'night' }), true);
  await link.drain();
  assert.equal((await needs.state('a')).suc, 22.5 + fixedTables.needs.teaEnergy);
});
