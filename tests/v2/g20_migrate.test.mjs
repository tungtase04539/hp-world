import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {LEGACY_WALLETS, readLegacyWallets, mergeWallets, runSoloMigrations} from '../../js/v2/solo/migrate.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createTutorialSolo} from '../../js/quest3_solo_tutorial.js';
import {readSoloFunds} from '../../js/interior/solo-shop.js';
import {loadTables} from './harness.mjs';

const tables = loadTables(), docKey = 'hp3d.v2.solo.v1';
const fake = (entries = {}) => {
  const data = new Map(Object.entries(entries)), writes = [], reads = [];
  return {data, writes, reads, getItem(k) { reads.push(k); return data.get(k) ?? null; }, setItem(k, v) { writes.push([k, v]); data.set(k, String(v)); }};
};
function quest(wallet, patch = {}) {
  const payload = JSON.stringify({version: 1, onboarding: {}, entitlements: [], quests: {}, wallet, ...patch});
  let n = 2166136261; for (let i = 0; i < payload.length; i++) n = Math.imul(n ^ payload.charCodeAt(i), 16777619);
  return JSON.stringify({version: 1, payload, checksum: (n >>> 0).toString(16).padStart(8, '0')});
}
const saves = (q, quan, life) => ({
  [LEGACY_WALLETS.quest.key]: quest(q), [LEGACY_WALLETS.quan.key]: JSON.stringify({balance: quan, food: {x: 2}}),
  [LEGACY_WALLETS.life.key]: JSON.stringify({version: 1, balance: life, progress: {kept: true}}),
});
const apply = storage => {
  const store = createLocalSoloStore({storage}), output = runSoloMigrations({storage, store, tables, now: () => 42});
  return {store, output, wallet: createSoloWallet({store, tables})};
};

test('G20 owner formula grid, capped overflow, fallback and corrupt/invalid legacy values', () => {
  const cases = [
    ['fresh', {}, tables.economy.startMoney, 0],
    ['owner example', saves(400000, 90000, 100000), 340000, 0],
    ['all low', saves(0, 0, 0), 0, 0],
    ['interior fallback', {'hp3d.interior.solo.v1': '{"balance":90000}'}, 90000, 0],
    ['corrupt quest', {...saves(400000, 90000, 100000), 'hp3d.quest3.v1': 'corrupt'}, 90000, 0],
    ['invalid quan', saves(150000, -1, 100000), tables.economy.startMoney, 0],
    ['above cap', saves(tables.economy.walletCap, 150001, 100000), tables.economy.walletCap, 1],
  ];
  for (const [name, entries, balance, pendingCredit] of cases) {
    const storage = fake(entries), inputs = readLegacyWallets(storage);
    assert.deepEqual(mergeWallets(tables, inputs), {balance, pendingCredit}, name);
    const {wallet} = apply(storage); assert.equal(wallet.balance(), balance, name); assert.equal(wallet.pendingCredit(), pendingCredit, name);
  }
  const extreme = fake(saves(Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER));
  const merged = mergeWallets(tables, readLegacyWallets(extreme));
  assert.equal(BigInt(merged.balance) + BigInt(merged.pendingCredit), BigInt(tables.economy.startMoney) + 3n * BigInt(Number.MAX_SAFE_INTEGER) - 400000n);
});

test('G20 legacy readers agree with the actual quest and shop oracles on the fixture grid', () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    // No bridge is attached: exercise the real base read path.
    const badChecksum = JSON.parse(quest(400000)); badChecksum.checksum = 'wrong';
    for (const raw of [null, quest(400000), JSON.stringify(badChecksum), quest(-1), quest(1, {entitlements: null}), quest(1, {version: 2}), quest(1, {onboarding: null}), 'bad', '', JSON.stringify({version: 2})]) {
      const storage = fake(raw === null ? {} : {'hp3d.quest3.v1': raw});
      assert.equal(readLegacyWallets(storage).quest.value, createTutorialSolo({storage}).state.wallet);
      assert.equal(storage.writes.length, 0);
    }
    // An envelope with the entitlements property actually absent also fails the oracle.
    const absentArray = quest(400000, {entitlements: undefined});
    assert.equal(readLegacyWallets(fake({'hp3d.quest3.v1': absentArray})).quest.value,
      createTutorialSolo({storage: fake({'hp3d.quest3.v1': absentArray})}).state.wallet);
    for (const entries of [{}, {'hp3d.quan.solo.v1': '{"balance":12}'}, {'hp3d.quan.solo.v1': '{"balance":0}'},
      {'hp3d.interior.solo.v1': '{"balance":33}'}, {'hp3d.quan.solo.v1': '{"balance":null}', 'hp3d.interior.solo.v1': '{"balance":20}'},
      {'hp3d.quan.solo.v1': 'bad', 'hp3d.interior.solo.v1': '{"balance":44}'}]) {
      const storage = fake(entries); globalThis.localStorage = storage;
      // WALLETFIX1: V2's historical subtraction stays 150000; a fresh flag-off wallet starts at 40000.
      const fresh = Object.keys(entries).length === 0;
      assert.equal(readLegacyWallets(storage).quan.value, fresh ? LEGACY_WALLETS.quan.default : readSoloFunds().balance);
      if (fresh) assert.equal(readSoloFunds().balance, 40000);
    }
    for (const balance of [-1, 1.5, '20', Number.MAX_SAFE_INTEGER + 1]) {
      const read = readLegacyWallets(fake({'hp3d.quan.solo.v1': JSON.stringify({balance})}));
      assert.deepEqual(read.quan, {value: LEGACY_WALLETS.quan.default, from: 'invalid'});
    }
  } finally { if (old) Object.defineProperty(globalThis, 'localStorage', old); else delete globalThis.localStorage; }
});

test('G20 dry run has the full plan and zero writes; apply is one doc write plus mirror, rerun writes nothing', () => {
  const entries = saves(400000, 90000, 100000), storage = fake(entries), store = createLocalSoloStore({storage});
  const dry = runSoloMigrations({storage, store, tables, now: () => 42, dryRun: true});
  assert.equal(storage.writes.length, 0); assert.equal(store.get('v2.wallet'), undefined);
  assert.deepEqual(dry.result, {balance: 340000, pendingCredit: 0}); assert.equal(dry.inputs.quest.from, 'save');
  assert.deepEqual(dry.changes, ['v2.wallet', 'v2.legacy', 'v2.migrations.wallet.v1']);
  assert.deepEqual(dry.keys, [docKey, LEGACY_WALLETS.quan.key]);
  const result = runSoloMigrations({storage, store, tables, now: () => 42});
  assert.deepEqual(result.result, dry.result); assert.equal(result.persisted, true); assert.equal(storage.writes.length, 2);
  assert.deepEqual(storage.writes.map(([key]) => key), [docKey, LEGACY_WALLETS.quan.key]);
  const meta = store.get('v2.legacy'); assert.deepEqual(meta.lastSeen, {quest: 400000, life: 100000}); assert.equal(meta.quanSeq, 0);
  const wallet = createSoloWallet({store, tables}), receipt = wallet.receipt('merge:wallet.v1');
  assert.deepEqual(receipt.inputs, dry.inputs); assert.equal(receipt.at, 42);
  const before = Object.fromEntries(storage.data); storage.writes.length = 0;
  const second = runSoloMigrations({storage, store, tables});
  assert.deepEqual(second.changes, []); assert.equal(storage.writes.length, 0); assert.deepEqual(Object.fromEntries(storage.data), before);
  const laterBoot = createLocalSoloStore({storage}); runSoloMigrations({storage, store: laterBoot, tables});
  assert.equal(storage.writes.length, 0);
  for (const [key, raw] of Object.entries(entries)) {
    if (key !== LEGACY_WALLETS.quan.key) assert.equal(storage.getItem(key), raw);
  }
  assert.deepEqual(JSON.parse(storage.getItem(LEGACY_WALLETS.quan.key)), {balance: 340000, food: {x: 2}, v2w: {m: 340000, s: 0}});
  assert.ok(!storage.reads.includes('hp3d.progress.v1'));
});

test('G20 absent quan is created with only balance/mirror; a failed merge never writes any legacy key', () => {
  const fresh = fake(); apply(fresh);
  assert.deepEqual(JSON.parse(fresh.getItem(LEGACY_WALLETS.quan.key)), {balance: tables.economy.startMoney, v2w: {m: tables.economy.startMoney, s: 0}});
  const entries = saves(400000, 90000, 100000), storage = fake(entries), set = storage.setItem;
  let fail = true;
  storage.setItem = function(k, v) { if (k === docKey && fail) throw new DOMException('quota', 'QuotaExceededError'); set.call(this, k, v); };
  const first = apply(storage); assert.equal(first.output.persisted, false); assert.equal(first.wallet.balance(), 340000);
  assert.equal(storage.writes.length, 0); assert.deepEqual(Object.fromEntries(storage.data), entries);
  fail = false; const second = apply(storage); assert.equal(second.wallet.balance(), 340000);
  assert.equal(second.output.persisted, true); assert.equal(storage.writes.length, 2);
  assert.equal(apply(storage).wallet.balance(), 340000); assert.equal(storage.writes.length, 2);
});

test('G20 recovery after document loss/corruption uses quan alone and never counts quest/life twice', () => {
  for (const corrupt of [false, true]) {
    const storage = fake(saves(400000, 90000, 200000)), first = apply(storage);
    first.wallet.credit('earned-after-merge', 55);
    // Bridge mirrors would carry this current wallet value at the crash boundary.
    const q = JSON.parse(storage.getItem(LEGACY_WALLETS.quan.key)); q.balance = first.wallet.balance(); q.v2w.m = q.balance;
    storage.data.set(LEGACY_WALLETS.quan.key, JSON.stringify(q));
    if (corrupt) storage.data.set(docKey, 'broken document'); else storage.data.delete(docKey);
    const recovered = apply(storage);
    assert.equal(recovered.output.recovered, true); assert.equal(recovered.wallet.balance(), first.wallet.balance());
    assert.equal(recovered.wallet.receipt('merge:wallet.v1').recovered, true);
    assert.deepEqual(recovered.store.get('v2.legacy').lastSeen, {quest: 400000, life: 200000});
    if (corrupt) assert.equal(storage.getItem(docKey + '.bak'), 'broken document');
  }
});

test('G20 packages can add synchronous transactional steps, planned first and run once', () => {
  const storage = fake(), store = createLocalSoloStore({storage});
  const steps = [{id: 'example.v1', run(ctx) { ctx.store.set('v2.example.migrated', {n: 1}); return {copied: true}; }}];
  const dry = runSoloMigrations({storage, store, tables, dryRun: true, steps});
  assert.ok(dry.changes.includes('v2.example.migrated')); assert.equal(storage.writes.length, 0);
  runSoloMigrations({storage, store, tables, steps}); assert.deepEqual(store.get('v2.example.migrated'), {n: 1});
  assert.deepEqual(store.get('v2.migrations.example.v1').result, {copied: true}); storage.writes.length = 0;
  runSoloMigrations({storage, store, tables, steps}); assert.equal(storage.writes.length, 0);
  assert.throws(() => runSoloMigrations({storage, store, tables, steps: [{id: 'async.v1', run: async ctx => ctx.store.set('bad', 1)}]}), /synchronous_transaction_required/);
  assert.equal(store.get('bad'), undefined); assert.equal(storage.writes.length, 0);
});

test('G20 legacy subtraction defaults match their defining source expressions; leading grant is table data', () => {
  const read = path => fs.readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
  const anchors = {
    quest: read('js/quest3_solo_tutorial.js').match(/const fresh\s*=[\s\S]*?wallet:\s*(\d+)/),
    quan: read('js/interior/solo-shop.js').match(/balance:read\('hp3d\.interior\.solo\.v1',\{\}\)\.balance\?\?\(returning\?(\d+):40000\)/),
    life: read('js/life_solo.js').match(/state=\{version:1,balance:(\d+)/),
  };
  for (const [key, match] of Object.entries(anchors)) { assert.ok(match, key); assert.equal(Number(match[1]), LEGACY_WALLETS[key].default); }
  assert.ok(Object.isFrozen(LEGACY_WALLETS.quest));
  const changed = structuredClone(tables); changed.economy.startMoney *= 2;
  assert.equal(mergeWallets(changed, readLegacyWallets(fake())).balance, changed.economy.startMoney);
});
