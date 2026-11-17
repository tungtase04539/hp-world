import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {initSolo} from '../../js/v2/solo/index.js';
import {createLegacyBridge} from '../../js/v2/solo/migrate.js';
import {readSoloFunds, createSoloShop, attachSoloFunds} from '../../js/interior/solo-shop.js';
import {createSoloLife, attachSoloLifeWallet} from '../../js/life_solo.js';
import {createTutorialSolo} from '../../js/quest3_solo_tutorial.js';
import {DRINKS} from '../../js/shared/life.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {createMemorySoloStore, loadTables} from './harness.mjs';

const tables = loadTables(), docKey = 'hp3d.v2.solo.v1', quanKey = 'hp3d.quan.solo.v1';
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const detach = () => { attachSoloFunds(null); attachSoloLifeWallet(null); };
test.beforeEach(detach);
test.afterEach(() => {
  detach();
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage); else delete globalThis.localStorage;
});
function fake(entries = {}, data = new Map(Object.entries(entries))) {
  const writes = [], attempts = [];
  return {data, writes, attempts, failDoc: false, failQuan: false,
    getItem: k => data.get(k) ?? null,
    setItem(k, v) {
      attempts.push([k, v]);
      if ((this.failDoc && k === docKey) || (this.failQuan && k === quanKey)) throw new DOMException('full', 'QuotaExceededError');
      writes.push([k, v]); data.set(k, String(v));
    },
  };
}
function entries(q = 400000, quan = 90000, life = 100000) {
  const storage = fake(), tutorial = createTutorialSolo({storage});
  tutorial.save({...tutorial.state, wallet: q});
  return {[quanKey]: JSON.stringify({balance: quan, food: {kept: 1}, stall: {ingredients: 2}}),
    'hp3d.quest3.v1': storage.getItem('hp3d.quest3.v1'),
    'hp3d.life.solo.v1': JSON.stringify({version: 1, balance: life, rooms: {}, progress: {}, awards: {}, receipts: {}}),
  };
}
async function setup(initial = entries()) {
  const storage = fake(initial); globalThis.localStorage = storage;
  const instance = await initSolo({storage, tables, now: () => 42});
  assert.equal(instance.ok, true); assert.equal(instance.attached, true);
  return {storage, ...instance};
}
const updateQuan = (storage, fn) => { const q = JSON.parse(storage.getItem(quanKey)); fn(q); storage.setItem(quanKey, JSON.stringify(q)); };
const point = {id: 'cafe-test', kind: 'cafe', x: 0, z: 0};

test('G20 init exposes the owner formula to the actual HUD/phone funds path and registry', async () => {
  const storage = fake(entries()), registry = createV2Registry(); globalThis.localStorage = storage;
  const result = await initSolo({storage, tables, registry, now: () => 42});
  assert.equal(result.ok, true); assert.equal(result.wallet.balance(), 340000); assert.equal(readSoloFunds().balance, 340000);
  assert.equal(registry.solo('wallet').wallet, result.wallet); assert.equal(registry.solo('wallet').store, result.store);
  assert.ok(Object.isFrozen(result)); assert.ok(Object.isFrozen(result.status().plan));
  assert.equal(result.status().plan.dryRun, true); assert.deepEqual(result.status().plan.result, result.status().migration.result);
});

test('G20 unchanged HUD cadence reads 60 times with zero writes and zero new store parses; init is idempotent', async () => {
  const storage = fake(entries()); globalThis.localStorage = storage;
  const [first, concurrent] = await Promise.all([initSolo({storage, tables}), initSolo({storage, tables})]);
  assert.equal(first, concurrent); const parses = first.store.status().parses; storage.writes.length = 0;
  for (let i = 0; i < 60; i++) assert.equal(readSoloFunds().balance, first.wallet.balance());
  assert.equal(storage.writes.length, 0); assert.equal(first.store.status().parses, parses);
  assert.equal(await initSolo({storage, tables}), first); assert.equal(storage.writes.length, 0);
  const nextStorage = fake({}, storage.data); globalThis.localStorage = nextStorage;
  assert.notEqual(await initSolo({storage: nextStorage, tables}), first); assert.equal(nextStorage.writes.length, 0);
});

test('G20 shop purchases and interior/tour/phone legacy write patterns fold exactly once, preserving fields', async () => {
  const {storage, wallet} = await setup(entries(400000, 900000));
  let expected = wallet.balance(); const shop = createSoloShop();
  const bought = await shop.economy('POST', {action: 'buy', item: 'n2_phuong_do'});
  assert.equal(bought.ok, true); expected -= 600000;
  assert.equal(readSoloFunds().balance, expected); assert.equal(wallet.balance(), expected);
  await shop.economy('POST', {action: 'buy', item: 'n2_phuong_do'}); assert.equal(readSoloFunds().balance, expected);
  // interior/index.js:60: read funds, write raw quan food, read latest funds, write its new balance.
  const s = {balance: readSoloFunds().balance}; s.balance -= 2500;
  updateQuan(storage, q => { q.food.sample = (q.food.sample || 0) + 1; });
  const latest = readSoloFunds(); latest.balance = s.balance; storage.setItem(quanKey, JSON.stringify(latest));
  expected -= 2500; assert.equal(readSoloFunds().balance, expected); assert.equal(readSoloFunds().food.sample, 1);
  // tour-breakfast.js:22: whole funds object, payment receipt and debit together.
  const funds = readSoloFunds(); funds.tourBreakfast = {receipt: {price: 4500, invited: false}}; funds.balance -= 4500;
  storage.setItem(quanKey, JSON.stringify(funds)); expected -= 4500;
  assert.equal(readSoloFunds().balance, expected); assert.equal(readSoloFunds().tourBreakfast.receipt.price, 4500);
  // phone/quan.js readSolo/writeSolo: rent, ingredients and an NPC sale.
  for (const delta of [-5000, -500, 1200]) {
    updateQuan(storage, q => { q.balance += delta; q.phoneMetadata = 'kept'; }); expected += delta;
    assert.equal(readSoloFunds().balance, expected); assert.equal(wallet.balance(), expected);
    assert.equal(readSoloFunds().balance, expected);
  }
  assert.equal(readSoloFunds().food.kept, 1); assert.equal(readSoloFunds().phoneMetadata, 'kept');
});

test('G20 quest/life increases fold once, resets/corruption never debit, and retirement persists', async () => {
  const {storage, wallet, bridge, store} = await setup(); const initial = wallet.balance();
  const tutorial = createTutorialSolo({storage}); tutorial.save({...tutorial.state, wallet: tutorial.state.wallet + 30000});
  bridge.sync(); bridge.sync(); assert.equal(wallet.balance(), initial + 30000);
  tutorial.save({...tutorial.state, wallet: 100}); bridge.sync(); assert.equal(wallet.balance(), initial + 30000);
  assert.deepEqual(bridge.status().ignoredDecrease.quest, {from: 430000, to: 100, at: 42});
  tutorial.save({...tutorial.state, wallet: 107}); bridge.sync(); assert.equal(wallet.balance(), initial + 30007);
  const life = JSON.parse(storage.getItem('hp3d.life.solo.v1')); life.balance += 33;
  storage.setItem('hp3d.life.solo.v1', JSON.stringify(life)); bridge.sync(); bridge.sync(); assert.equal(wallet.balance(), initial + 30040);
  life.balance = 0; storage.setItem('hp3d.life.solo.v1', JSON.stringify(life)); bridge.sync(); assert.equal(wallet.balance(), initial + 30040);
  const lastSeen = store.get('v2.legacy').lastSeen; storage.setItem('hp3d.quest3.v1', 'corrupt'); bridge.sync();
  assert.deepEqual(store.get('v2.legacy').lastSeen, lastSeen);
  assert.equal(bridge.retire('quest').ok, true); const before = wallet.balance();
  tutorial.save({...tutorial.state, wallet: 999999});
  const reloaded = createLegacyBridge({storage, store, wallet, now: () => 43}); reloaded.sync();
  assert.equal(reloaded.status().retired.quest, true); assert.equal(wallet.balance(), before);
  storage.writes.length = 0; bridge.retire('quest'); assert.equal(storage.writes.length, 0);
});

test('G20 life instances read the attachment lazily; drinks/replays use one wallet without changing legacy balance', async () => {
  const storage = fake(entries()); globalThis.localStorage = storage;
  const life = createSoloLife({storage, now: () => 1234, hour: () => 6, position: () => ({x: 0, z: 0})});
  const {wallet} = await initSolo({storage, tables}), initial = wallet.balance(), price = DRINKS.find(d => d.id === 'tea').price;
  await life.command({action: 'join', requestId: 'join'}, point);
  const first = await life.command({action: 'drink', requestId: 'drink', item: 'tea'}, point);
  assert.equal(first.ok, true); assert.equal(first.balance, initial - price); assert.equal(first.progress.drink.balance, wallet.balance());
  assert.equal(JSON.parse(storage.getItem('hp3d.life.solo.v1')).balance, 100000);
  await life.command({action: 'drink', requestId: 'drink', item: 'tea'}, point); assert.equal(wallet.balance(), initial - price);
  const reloadLife = createSoloLife({storage, hour: () => 6, position: () => ({x: 0, z: 0})});
  await reloadLife.command({action: 'drink', requestId: 'drink', item: 'tea'}, point); assert.equal(wallet.balance(), initial - price);
  wallet.credit('other', 1); const replay = await life.command({action: 'drink', requestId: 'drink', item: 'tea'}, point);
  assert.equal(replay.balance, wallet.balance());
  wallet.debit('empty', wallet.balance());
  const refused = await life.command({action: 'drink', requestId: 'short', item: 'tea'}, point);
  assert.equal(refused.error, 'insufficient_funds'); assert.equal(wallet.receipt('life:short'), null); assert.equal(wallet.balance(), 0);
});

test('G20 missing/invalid quan mirrors never mint legacy balances; stale debits clamp to the current wallet', async () => {
  const {storage, wallet, bridge} = await setup(); const initial = wallet.balance();
  for (const bad of [{balance: initial + 100}, {balance: initial + 100, v2w: {m: -1, s: 0}}, {balance: -1, v2w: {m: initial, s: 0}}, {balance: 0.5}]) {
    storage.setItem(quanKey, JSON.stringify({...bad, kept: true})); bridge.sync();
    assert.equal(wallet.balance(), initial); assert.equal(readSoloFunds().balance, initial); assert.equal(readSoloFunds().kept, true);
  }
  wallet.debit('spend-concurrently', wallet.balance() - 100);
  updateQuan(storage, q => { q.balance = 0; }); bridge.sync();
  assert.equal(wallet.balance(), 0); const fold = wallet.history().find(r => r.kind === 'legacy_fold');
  assert.equal(fold.clamped, true); assert.equal(fold.amount, 100);
});

test('G20 a crash after durable fold but before quan write replays safely on reload', async () => {
  const {storage, wallet, bridge} = await setup(); const initial = wallet.balance();
  updateQuan(storage, q => { q.balance -= 7; }); storage.failQuan = true;
  bridge.sync(); assert.equal(wallet.balance(), initial - 7); assert.equal(bridge.status().lastError, 'quan_mirror_write_failed');
  assert.equal(JSON.parse(storage.getItem(quanKey)).v2w.s, 0);
  const nextStorage = fake({}, storage.data); globalThis.localStorage = nextStorage;
  const next = await initSolo({storage: nextStorage, tables});
  assert.equal(next.wallet.balance(), initial - 7); assert.equal(readSoloFunds().balance, initial - 7);
  next.bridge.sync(); assert.equal(next.wallet.balance(), initial - 7);
  assert.equal(next.wallet.receipt('fold:quan:0').amount, 7);
});

test('G20 storage losing persistence mid-session rolls back to the durable wallet on reload, never doubles folds', async () => {
  for (const delta of [-10, 10]) {
    detach(); const {storage, store, wallet, bridge} = await setup(); const initial = wallet.balance();
    updateQuan(storage, q => { q.balance += delta; }); storage.failDoc = true;
    bridge.sync(); assert.equal(store.status().persistent, false); assert.equal(wallet.balance(), initial + delta);
    assert.equal(readSoloFunds().balance, initial + delta);
    assert.equal(JSON.parse(storage.getItem(docKey)).data['v2.wallet'].balance, initial);
    const nextStorage = fake({}, storage.data); globalThis.localStorage = nextStorage;
    const next = await initSolo({storage: nextStorage, tables});
    assert.equal(next.wallet.balance(), initial); assert.equal(readSoloFunds().balance, initial);
    next.bridge.sync(); assert.equal(next.wallet.balance(), initial);
  }
});

test('G20 jobs4 pending earnings, including a pile above the public limit, drain once atomically', async () => {
  const {storage, store, wallet, bridge} = await setup(); let expected = wallet.balance();
  for (const pending of [tables.economy.ledger.defaultCredit * 2 + 1, {amount: 23}]) {
    const amount = typeof pending === 'number' ? pending : pending.amount;
    store.set('v2.jobs4.pendingWallet', pending); storage.writes.length = 0;
    bridge.sync(); expected += amount; assert.equal(wallet.balance(), expected);
    assert.deepEqual(store.get('v2.jobs4.pendingWallet'), typeof pending === 'number' ? 0 : {amount: 0});
    assert.equal(storage.writes.filter(([k]) => k === docKey).length, 1);
    const before = storage.writes.length; bridge.sync(); assert.equal(wallet.balance(), expected); assert.equal(storage.writes.length, before);
  }
  assert.equal(wallet.receipt('pending:jobs4:1').kind, 'solo_pending'); assert.ok(wallet.receipt('pending:jobs4:2'));
});

test('G20 blocked storage and quota at merge leave legacy paths unattached and untouched, memory wallet still works', async () => {
  const initial = entries(), quota = fake(initial); quota.failDoc = true;
  const blockedRead = {getItem() { throw Error('blocked'); }, setItem() { throw Error('must not write'); }};
  for (const storage of [null, blockedRead, quota]) {
    detach(); const result = await initSolo({storage, tables});
    assert.equal(result.ok, true); assert.equal(result.attached, false); assert.equal(result.store.status().persistent, false);
    const before = result.wallet.balance(); assert.equal(result.wallet.credit('memory', 1).ok, true); assert.equal(result.wallet.balance(), before + 1);
  }
  assert.deepEqual(Object.fromEntries(quota.data), initial); assert.equal(quota.writes.length, 0);
  globalThis.localStorage = quota; assert.equal(readSoloFunds().balance, 90000);
  const life = createSoloLife({storage: quota, hour: () => 6, position: () => ({x: 0, z: 0})});
  await life.command({action: 'join', requestId: 'j'}, point);
  const drink = await life.command({action: 'drink', requestId: 'd', item: 'tea'}, point); assert.equal(drink.balance, 97000);
  Object.defineProperty(globalThis, 'localStorage', {configurable: true, get() { throw Error('blocked getter'); }});
  const getterBlocked = await initSolo({tables}); assert.equal(getterBlocked.attached, false); assert.equal(getterBlocked.wallet.credit('m', 1).ok, true);
});

test('G20 invalid/failing table load writes nothing, lazy URL is relative to the module, registry errors are reported', async () => {
  const storage = fake({[docKey]: 'corrupt'}); globalThis.localStorage = storage;
  const invalid = await initSolo({storage, tables: {economy: {}}});
  assert.equal(invalid.ok, false); assert.equal(invalid.code, 'invalid_economy_table'); assert.equal(storage.writes.length, 0);
  const fetchDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'fetch');
  try {
    let fetched;
    globalThis.fetch = async url => { fetched = url; return {ok: true, json: async () => tables.economy}; };
    const loaded = await initSolo({storage: fake()}); assert.equal(loaded.ok, true); assert.match(fetched.pathname, /\/content\/v2\/economy\.json$/);
    globalThis.fetch = async () => { throw Error('offline'); };
    const failStorage = fake(), failed = await initSolo({storage: failStorage});
    assert.equal(failed.code, 'economy_load_failed'); assert.equal(failStorage.writes.length, 0);
    globalThis.fetch = async () => ({ok: true, json: async () => ({})});
    const badStorage = fake(); assert.equal((await initSolo({storage: badStorage})).code, 'invalid_economy_table'); assert.equal(badStorage.writes.length, 0);
  } finally { if (fetchDescriptor) Object.defineProperty(globalThis, 'fetch', fetchDescriptor); else delete globalThis.fetch; }
  const registry = createV2Registry(); registry.registerSolo('wallet', {store: createMemorySoloStore()});
  const result = await initSolo({storage: fake(), tables, registry});
  assert.equal(result.ok, false); assert.equal(result.status().registrationError.code, 'solo_feature_registered');
});

test('G20 importing four modules touches no browser globals or timers', () => {
  const urls = ['store', 'wallet', 'migrate', 'index'].map(n => new URL(`../../js/v2/solo/${n}.js`, import.meta.url).href);
  const script = `for(const k of ['window','document','location','localStorage','fetch','setTimeout','setInterval'])Object.defineProperty(globalThis,k,{get(){throw Error('import touched '+k)},configurable:true});for(const url of ${JSON.stringify(urls)})await import(url);`;
  assert.doesNotThrow(() => execFileSync(process.execPath, ['--input-type=module', '-e', script], {stdio: 'pipe'}));
});

// GOLDEN_BASE plus WALLETFIX1's required durable soloSeed; all balances and other storage bytes stay pinned.
const GOLDEN = {
  "funds": {
    "balance": 300000,
    "soloSeed": {"version":1,"returning":true,"balance":900000}
  },
  "storage": {
    "hp3d.economy.solo.v1": "{\"items\":[\"n2_phuong_do\"],\"equipped\":32}",
    "hp3d.interior.solo.v1": "{\"balance\":900000,\"items\":{}}",
    "hp3d.life.solo.v1": "{\"version\":1,\"balance\":97000,\"rooms\":{\"cafe-test\":{\"joined\":true,\"game\":null,\"hits\":0}},\"progress\":{\"drink\":{\"item\":\"tea\",\"balance\":97000,\"at\":1234}},\"awards\":{\"cafe_regular\":1},\"receipts\":{\"join\":{\"ok\":true,\"serverAt\":1234,\"hour\":6,\"point\":\"cafe-test\",\"players\":1,\"you\":0,\"seat\":0,\"game\":null,\"hits\":0,\"progress\":{},\"balance\":100000,\"achievements\":[]},\"tea\":{\"ok\":true,\"serverAt\":1234,\"hour\":6,\"point\":\"cafe-test\",\"players\":1,\"you\":0,\"seat\":0,\"game\":null,\"hits\":0,\"progress\":{\"drink\":{\"item\":\"tea\",\"balance\":97000,\"at\":1234}},\"balance\":97000,\"achievements\":[{\"achievement\":\"cafe_regular\",\"value\":1}]}}}",
    "hp3d.quan.solo.v1": "{\"balance\":300000,\"soloSeed\":{\"version\":1,\"returning\":true,\"balance\":900000}}"
  }
};
test('G20 flag-off golden: the same life/shop/funds script preserves exact base storage strings', async () => {
  const storage = fake({'hp3d.interior.solo.v1': '{"balance":900000,"items":{}}'}); globalThis.localStorage = storage;
  const life = createSoloLife({storage, now: () => 1234, hour: () => 6, position: () => ({x: 0, z: 0})});
  await life.command({action: 'join', requestId: 'join'}, point);
  await life.command({action: 'drink', requestId: 'tea', item: 'tea'}, point);
  await life.command({action: 'drink', requestId: 'tea', item: 'tea'}, point);
  const shop = createSoloShop(); await shop.economy('GET');
  await shop.economy('POST', {action: 'buy', item: 'n2_phuong_do'});
  await shop.economy('POST', {action: 'equip', item: 'n2_phuong_do'});
  await shop.economy('POST', {action: 'buy', item: 'n2_phuong_do'});
  assert.deepEqual({funds: readSoloFunds(), storage: Object.fromEntries([...storage.data].sort())}, GOLDEN);
});
