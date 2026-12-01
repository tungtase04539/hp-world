import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { createSoloWorld } from '../../js/v2/solo/world.js';
import { GAME_DAY_S, V2_CLOCK_EPOCH_MS as EPOCH } from '../../js/shared/v2/clock.js';
import { relLevel, discountPct } from '../../js/shared/v2/npc80/rel.js';

const YEN = 'npc.n21_chi_yen', HONG = 'npc.n12_chi_hong';
const TEA = 'obj.tambac-tea', VENDING = 'obj.vending.k2.01';
const read = name => JSON.parse(fs.readFileSync(new URL(`../../content/v2/${name}.json`, import.meta.url)));
function vendorFixture(objects) {
  const rows = [{ objectId: TEA, npcId: YEN, workAnchor: YEN + '.a0' },
    { objectId: VENDING, npcId: HONG, workAnchor: HONG + '.a0' }];
  const records = [YEN, HONG].map(id => ({ id, schedule: [{ from: 0, to: 24, activity: 'work' }] }));
  const anchors = { points: {}, npcs: {} }, paths = { walkSpeed: 1, rideSpeed: 3, routes: {}, npcBlocks: {} };
  for (const id of [YEN, HONG]) {
    const anchor = id + '.a0', route = anchor + '>' + anchor;
    anchors.points[anchor] = { x: 0, z: 0, face: 0 };
    anchors.npcs[id] = { blocks: [{ dry: anchor, wet: anchor }] };
    paths.routes[route] = { points: [[0, 0]], cum: [0], length: 0 };
    paths.npcBlocks[id] = { dry: [route] };
  }
  return { vendorMap: { version: 1, schema: 'npc-vendor-map/1', rows }, records, anchors, paths, objects };
}
function fixture(options = {}) {
  const tables = Object.fromEntries(['transit', 'transit_geo', 'world_v2', 'objects', 'events', 'economy', 'needs'].map(n => [n, read(n)]));
  const store = options.store ?? createLocalSoloStore({ storage: null });
  let at = EPOCH + GAME_DAY_S * 1000 * 10 / 24, account = 'solo';
  const wallet = createSoloWallet({ store, tables, now: () => at }), effects = [];
  const vendorData = Object.hasOwn(options, 'vendorData') ? options.vendorData : vendorFixture(tables.objects);
  let pos = tables.transit_geo.objects.find(o => o.id === TEA).interaction;
  const world = createSoloWorld({ tables, store, wallet: options.walletWrap?.(wallet) ?? wallet, nowMs: () => at, player: { pos: () => pos },
    npcAccount: () => account, vendorData, emit: (...args) => effects.push(args), ...options });
  const points = (value, who = account, npcId = YEN) => store.set('npc80:' + who, { state: { npcs: { [npcId]: { points: value } } } });
  return { world, tables, store, wallet, vendorData, effects, points, setNow: value => at = value,
    setAccount: value => account = value, put: id => pos = tables.transit_geo.objects.find(o => o.id === id).interaction };
}
const tea = reqId => ({ objectId: TEA, reqId });

test('NX96 solo real store/wallet: 60 points and stationary work debit tea 2850', async () => {
  const f = fixture();
  f.points(60);
  const before = f.wallet.balance(), result = await f.world.buy('tea', tea('nx96_red_tea'));
  assert.equal(result.ok, true);
  assert.equal(before - f.wallet.balance(), 2850, 'Quen tea must debit 2850, base debits 3000');
  assert.equal(f.wallet.history()[0].amount, 2850);
  assert.equal(f.effects[0][1].amount, 2850);
});

test('NX96 solo thresholds/vending/account isolation/unmapped vendors and immutable receipt handoff', async () => {
  const f = fixture();
  for (const points of [0, 59, 60, 140, 260]) {
    f.points(points);
    const before = f.wallet.balance(), body = tea('threshold_' + points), result = await f.world.buy('tea', body);
    const expected = Math.floor(3000 * (100 - discountPct(relLevel(points))) / 100);
    assert.equal(before - f.wallet.balance(), expected);
    assert.equal(result.vendorId, YEN); assert.equal(result.chargedPrice, expected);
    const saved = f.store.get('v2.world.receipts')[`w15:tea:${TEA}:${body.reqId}`];
    assert.deepEqual(Object.keys(saved).sort(), ['i', 'd', 'r', 'vendorId', 'at', 'itemId', 'chargedPrice', 'version'].sort());
    assert.equal(saved.version, 'npc-vendor/1'); assert.equal(saved.itemId, 'tea');
    assert.equal(saved.at, Math.floor(EPOCH + GAME_DAY_S * 1000 * 10 / 24));
    assert.equal(saved.vendorId, YEN); assert.equal(saved.chargedPrice, expected);
    assert.equal(f.effects.at(-1)[1].amount, expected);
    assert.equal(f.store.get('npc80:solo').state.npcs[YEN].points, points, 'purchase never awards relationship gain');
  }
  f.points(60, 'solo', HONG); f.put(VENDING);
  assert.equal((await f.world.buy('vending', { objectId: VENDING, itemId: 'tea', reqId: 'vending_tea' })).chargedPrice, 9500);
  f.setAccount('other'); f.points(59, 'other', HONG);
  assert.equal((await f.world.buy('vending', { objectId: VENDING, itemId: 'tea', reqId: 'vending_other' })).chargedPrice, 10000);
  f.put(TEA); f.setAccount('solo'); f.points(260);
  const unmapped = f.tables.objects.positions.find(o => o.kind === 'tea_stall' && ![TEA, 'obj.buudien-tea', 'obj.chosat-tea', 'obj.ga-tea'].includes(o.id)).id;
  f.put(unmapped);
  const result = await f.world.buy('tea', { objectId: unmapped, reqId: 'unmapped_tea' });
  assert.equal(result.chargedPrice, 3000); assert.equal(result.vendorId, null);
});

test('NX96 solo asleep/moving/invalid-map states cannot receive a relationship discount', async () => {
  for (const mode of ['sleep', 'moving', 'invalid']) {
    const tables = { objects: read('objects') }, data = vendorFixture(tables.objects);
    if (mode === 'sleep') data.records.forEach(r => r.schedule[0].activity = 'sleep');
    if (mode === 'moving') for (const route of Object.values(data.paths.routes)) {
      route.length = GAME_DAY_S * 100; route.points = [[0, 0], [1, 1]]; route.cum = [0, route.length];
    }
    if (mode === 'invalid') data.vendorMap.rows[0].workAnchor = 'not_an_anchor';
    const f = fixture({ vendorData: data }); f.points(260);
    const result = await f.world.buy('tea', tea('full_' + mode));
    assert.equal(result.chargedPrice, 3000, mode); assert.equal(result.vendorId, null, mode);
  }
});

test('NX96 solo concurrent duplicates debit once, competing discounted funds serialize, refusals roll back without gains', async () => {
  const f = fixture(); f.points(60);
  const body = tea('concurrent_same'), before = f.wallet.balance();
  const results = await Promise.all(Array.from({ length: 4 }, () => f.world.buy('tea', body)));
  assert.equal(results.filter(r => !r.replay).length, 1);
  assert.equal(before - f.wallet.balance(), 2850); assert.equal(f.effects.length, 1);
  assert.equal(f.wallet.history().length, 1);
  const funds = fixture(); funds.points(60);
  assert.equal(funds.wallet.debit('fixture:funds', funds.wallet.balance() - 2850).ok, true);
  const competing = await Promise.all(['competing_a', 'competing_b'].map(reqId => funds.world.buy('tea', tea(reqId))));
  assert.equal(competing.filter(r => r.ok).length, 1);
  assert.equal(competing.find(r => !r.ok).code, 'insufficient_funds');
  assert.equal(funds.wallet.balance(), 0); assert.equal(funds.effects.length, 1);
  const rolled = fixture({ walletWrap: wallet => ({ ...wallet, debit(...args) {
    assert.equal(wallet.debit(...args).ok, true); return { ok: false, code: 'forced_refusal' };
  } }) });
  rolled.points(60); const balance = rolled.wallet.balance(), npc = rolled.store.get('npc80:solo');
  assert.equal((await rolled.world.buy('tea', tea('rollback_discount'))).code, 'forced_refusal');
  assert.equal(rolled.wallet.balance(), balance); assert.equal(rolled.wallet.history().length, 0);
  assert.equal(rolled.store.get('v2.world.receipts'), undefined); assert.deepEqual(rolled.store.get('npc80:solo'), npc);
  assert.equal(rolled.effects.length, 0);
});

test('NX96 solo replays pin vendor/price/time through changed shifts, accounts, content, wallet and restart', async () => {
  const data = new Map(), storage = { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const f = fixture({ store: createLocalSoloStore({ storage }) }); f.points(60);
  const body = tea('immutable_discount'), first = await f.world.buy('tea', body);
  const before = f.store.get('v2.world.receipts'), balance = f.wallet.balance();
  f.points(0); f.setAccount('other'); f.setNow(EPOCH + GAME_DAY_S * 1000 * 50);
  f.put(VENDING); f.tables.objects.rows.find(r => r.id === 'tea_stall').price = 9999;
  assert.deepEqual(await f.world.buy('tea', body), { ...first, replay: true });
  assert.equal(f.wallet.balance(), balance); assert.deepEqual(f.store.get('v2.world.receipts'), before); assert.equal(f.effects.length, 1);
  let loads = 0;
  const reload = fixture({ store: createLocalSoloStore({ storage }), vendorData: undefined,
    nowMs: () => { throw Error('replay clock must not run'); }, fetch: () => { loads++; throw Error('offline'); } });
  assert.deepEqual(await reload.world.buy('tea', body), { ...first, replay: true });
  assert.equal(loads, 0); assert.deepEqual(reload.store.get('v2.world.receipts'), before);
  assert.equal(reload.wallet.balance(), balance); assert.equal(reload.effects.length, 0);
});

test('NX96 legacy full and discounted solo receipts replay without IO or guessed vendor backfill', async () => {
  for (const [kind, objectId, amounts] of [['tea', TEA, [3000, 2850]], ['vending', VENDING, [10000, 9500]]]) {
   for (const amount of amounts) {
    let loads = 0;
    const f = fixture({ vendorData: undefined, fetch: () => { loads++; throw Error('offline'); } });
    const body = { objectId, reqId: 'legacy_' + amount, itemId: 'tea' }, key = `w15:${kind}:${objectId}:${body.reqId}`;
    const r = { ok: true, balance: 100000 - amount, replay: false };
    const receipt = { i: JSON.stringify({ kind, ...body }), d: null, r };
    f.store.set('v2.world.receipts', { [key]: receipt });
    const balance = f.wallet.balance();
    assert.deepEqual(await f.world.buy(kind, body), { ...r, replay: true });
    assert.equal(f.wallet.balance(), balance); assert.equal(loads, 0); assert.equal(f.effects.length, 0);
    assert.deepEqual(f.store.get('v2.world.receipts')[key], receipt);
   }
  }
});

test('NX96 solo rejects client pricing/account claims and cross-item price-union collisions', async () => {
  const f = fixture(); f.points(260);
  for (const patch of [{ vendorId: YEN }, { points: 260 }, { accountId: 'other' }, { amount: 1 }, { at: EPOCH }])
    assert.equal((await f.world.buy('tea', { ...tea('spoof_claim'), ...patch })).code, 'invalid_request');
  assert.equal(f.wallet.history().length, 0); assert.equal(f.effects.length, 0);
  f.points(60, 'solo', HONG); f.put(VENDING);
  const body = { objectId: VENDING, reqId: 'union_replay', itemId: 'tea' };
  const first = await f.world.buy('vending', body);
  assert.equal(first.chargedPrice, 9500);
  assert.equal((await f.world.buy('vending', { ...body, itemId: 'water' })).code, 'request_conflict');
  f.tables.world_v2.vending.find(i => i.id === 'water').price = 9500;
  assert.equal((await f.world.buy('vending', { ...body, reqId: 'union_fresh' })).code, 'ambiguous_item');
  assert.deepEqual(await f.world.buy('vending', body), { ...first, replay: true });
  assert.equal(f.effects.length, 1);
});

test('NX96 solo loader failure retries; fetch/await stay outside synchronous transactions and no pre-load points are captured', async () => {
  const base = createLocalSoloStore({ storage: null }); let depth = 0, loads = 0, fail = true, release;
  const gate = new Promise(resolve => release = resolve);
  const store = { get: base.get, set: base.set, tx(fn) { return base.tx(() => {
    depth++; try { const result = fn(store); assert.equal(typeof result?.then, 'undefined'); return result; } finally { depth--; }
  }); } };
  const fetch = async (url, options) => {
    assert.equal(depth, 0, 'fetch must never run inside store.tx'); assert.ok(options.signal);
    loads++;
    if (fail) throw Error('fixture_offline');
    if (String(url).endsWith('npc_vendors.json')) await gate;
    return new Response(await fs.promises.readFile(url));
  };
  const f = fixture({ store, vendorData: undefined, fetch });
  f.points(60, 'solo'); f.points(0, 'other');
  const first = await f.world.buy('tea', tea('loader_failed'));
  assert.equal(first.chargedPrice, 3000); assert.equal(first.vendorId, null);
  fail = false;
  const pending = f.world.buy('tea', tea('loader_retry'));
  f.setAccount('other'); f.setNow(EPOCH + 3 * GAME_DAY_S * 1000 / 24); release();
  const second = await pending;
  assert.equal(second.chargedPrice, 3000, 'uses other account points read after await');
  assert.equal(second.vendorId, YEN, 'uses first instant at hour 10, before await');
  const count = loads; f.setAccount('solo'); f.setNow(EPOCH + 10 * GAME_DAY_S * 1000 / 24);
  const third = await f.world.buy('tea', tea('loader_cached'));
  assert.equal(third.chargedPrice, 2850); assert.equal(third.vendorId, YEN); assert.equal(loads, count);
  const mapLoads = f.store.get('v2.world.receipts');
  assert.equal(mapLoads[`w15:tea:${TEA}:loader_retry`].at, Math.floor(EPOCH + 10 * GAME_DAY_S * 1000 / 24));
});

test('NX96 hung local content load aborts at documented five-second deadline and next purchase retries', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let hung = true, calls = 0; const signals = [];
  const f = fixture({ vendorData: undefined, fetch: async (url, options) => {
    calls++; signals.push(options.signal);
    if (hung) return new Promise(() => {}); // deliberately ignores AbortSignal
    return new Response(await fs.promises.readFile(url));
  } });
  f.points(60);
  const pending = f.world.buy('tea', tea('loader_timeout'));
  t.mock.timers.tick(5000);
  const first = await pending;
  assert.equal(first.chargedPrice, 3000); assert.equal(first.vendorId, null); assert.ok(signals.every(s => s.aborted));
  const before = calls; hung = false;
  assert.equal((await f.world.buy('tea', tea('timeout_retry'))).chargedPrice, 2850);
  assert.ok(calls > before);
});

test('NX96 solo real production schedules and default npcAccount stay off shift at hour 3', async () => {
  const f = fixture({ vendorData: undefined, npcAccount: undefined, fetch: async url => new Response(await fs.promises.readFile(url)) });
  f.points(260); f.setNow(EPOCH + GAME_DAY_S * 1000 * 3 / 24);
  const result = await f.world.buy('tea', tea('production_sleep'));
  assert.equal(result.chargedPrice, 3000); assert.equal(result.vendorId, null);
});

test('NX96 solo receipt-write failure rolls back the real wallet debit and metadata together', async () => {
  const base = createLocalSoloStore({ storage: null });
  const store = { get: base.get, tx: base.tx, set(key, value) {
    if (key === 'v2.world.receipts') throw Error('receipt_write_failed');
    return base.set(key, value);
  } };
  const f = fixture({ store }); f.points(60);
  const before = f.wallet.balance();
  assert.equal((await f.world.buy('tea', tea('receipt_rollback'))).code, 'world_transaction_failed');
  assert.equal(f.wallet.balance(), before); assert.equal(f.wallet.history().length, 0);
  assert.equal(f.store.get('v2.world.receipts'), undefined); assert.equal(f.effects.length, 0);
});
