import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createSoloWallet, applyInternal} from '../../js/v2/solo/wallet.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createMemorySoloStore, loadTables, seededRandom} from './harness.mjs';

const tables = loadTables();
const make = (rules = tables, store = createMemorySoloStore()) => ({store, wallet: createSoloWallet({store, tables: rules, now: () => 42})});
const seed = (wallet, balance, pendingCredit = 0) => applyInternal(wallet, {
  key: 'merge:test', kind: 'solo_merge', balance, pendingCredit, inputs: {},
});

test('G20 wallet validates data, keys/amounts/kinds and exact G0 limits without writing refusals', () => {
  assert.throws(() => make({economy: {}}), {message: 'invalid_economy_table'});
  assert.throws(() => createSoloWallet({store: {}, tables}), {message: 'invalid_solo_store'});
  const {store, wallet} = make(); assert.ok(Object.isFrozen(wallet)); assert.equal(store.get('v2.wallet'), undefined);
  for (const key of ['', 'x'.repeat(129), 'bad\nkey', 'bad\x7f', null]) assert.equal(wallet.credit(key, 1).code, 'invalid_key');
  for (const n of [0, -1, 1.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1]) assert.equal(wallet.credit('bad', n).code, 'invalid_amount');
  for (const kind of ['', 'A', 'a'.repeat(49), 'a-b', 'legacy_fold', 'solo_merge', 'solo_pending']) {
    assert.equal(wallet.credit('bad', 1, kind).code, 'invalid_kind'); assert.equal(wallet.debit('bad', 1, kind).code, 'invalid_kind');
  }
  assert.equal(wallet.credit('limit', tables.economy.ledger.defaultCredit + 1).code, 'over_limit');
  assert.equal(wallet.credit('wrong', 1, 'front_buy').code, 'wrong_direction');
  assert.equal(wallet.debit('wrong', 1, 'front_refund').code, 'wrong_direction');
  assert.equal(store.get('v2.wallet'), undefined);
  seed(wallet, tables.economy.walletCap);
  const amount = tables.economy.ledger.kinds.house_buy.limit;
  assert.equal(amount, 50000000); assert.equal(wallet.debit('house', amount, 'house_buy').ok, true);
  assert.equal(wallet.debit('large', amount + 1, 'house_buy').code, 'over_limit');
});

test('G20 receipts replay the original result even with a different amount/kind; insufficient funds can be retried', () => {
  const {wallet} = make(); const first = wallet.credit('__proto__', 5);
  assert.ok(Object.isFrozen(first)); assert.deepEqual(wallet.credit('__proto__', -99, 'a_changed_kind'), {...first, replay: true});
  assert.equal(wallet.balance(), tables.economy.startMoney + 5);
  assert.equal(wallet.debit('retry', wallet.balance() + 1).code, 'insufficient_funds');
  assert.equal(wallet.receipt('retry'), null);
  wallet.credit('funds', 2);
  assert.equal(wallet.debit('retry', tables.economy.startMoney + 6).ok, true);
  assert.equal(wallet.balance(), 1); assert.ok(Object.isFrozen(wallet.receipt('retry')));
  assert.equal(wallet.debit('short', 2).code, 'insufficient_funds'); assert.equal(wallet.balance(), 1);
  // G10 receives only this structural interface and gets an all-or-nothing typed error.
  const needsWallet = {balance: wallet.balance, debit: wallet.debit};
  assert.equal(needsWallet.debit('needs', 2).code, 'insufficient_funds');
  assert.equal(needsWallet.debit('needs', 1).ok, true); assert.equal(needsWallet.balance(), 0);
});

test('G20 front refunds require the original debit, exact amount and one refund per reference', () => {
  const {wallet} = make(); seed(wallet, tables.economy.walletCap);
  const amount = tables.economy.ledger.kinds.front_buy.limit;
  assert.equal(wallet.debit('purchase', amount, 'front_buy').ok, true);
  for (const [key, n, ref] of [['missing', amount, 'unknown'], ['different', amount - 1, 'purchase'], ['absent', amount, undefined]]) {
    assert.equal(wallet.credit(key, n, 'front_refund', {ref}).code, 'refund_mismatch'); assert.equal(wallet.receipt(key), null);
  }
  assert.equal(wallet.credit('refund', amount, 'front_refund', {ref: 'purchase'}).ok, true);
  assert.equal(wallet.credit('refund', 1).replay, true);
  assert.equal(wallet.credit('again', amount, 'front_refund', {ref: 'purchase'}).code, 'refund_mismatch');
  wallet.credit('small', 5); wallet.debit('ordinary', 1);
  assert.equal(wallet.credit('not-front', 1, 'front_refund', {ref: 'ordinary'}).code, 'refund_mismatch');
  wallet.debit('undefined', 1, 'front_buy'); wallet.debit('7', 1, 'front_buy');
  assert.equal(wallet.credit('missing-ref-collision', 1, 'front_refund').code, 'refund_mismatch');
  assert.equal(wallet.credit('numeric-ref-collision', 1, 'front_refund', {ref: 7}).code, 'refund_mismatch');
  assert.equal(wallet.credit('null-opts', 1, 'front_refund', null).code, 'refund_mismatch');
  assert.equal(wallet.credit('missing-ref-collision', 1, 'front_refund', {ref: 'undefined'}).ok, true);
});

test('G20 cap retains pending value and settles it as later debits make room, including a capped refund', () => {
  const {wallet} = make(); seed(wallet, tables.economy.walletCap - 2);
  const result = wallet.credit('overflow', 5);
  assert.equal(result.balance, tables.economy.walletCap); assert.equal(result.pendingCredit, 3);
  wallet.debit('room', 2); assert.equal(wallet.balance(), tables.economy.walletCap); assert.equal(wallet.pendingCredit(), 1);
  wallet.debit('more-room', 2); assert.equal(wallet.balance(), tables.economy.walletCap - 1); assert.equal(wallet.pendingCredit(), 0);
  wallet.debit('front', 10, 'front_buy'); wallet.credit('fill', 11);
  wallet.credit('refund', 10, 'front_refund', {ref: 'front'}); assert.equal(wallet.pendingCredit(), 10);
});

test('G20 seeded 500-operation accounting conserves all credits/debits and pending money after merge', () => {
  const {wallet} = make(), random = seededRandom(20261105), cap = tables.economy.walletCap;
  seed(wallet, cap - 1000);
  let total = BigInt(cap - 1000), modelBalance = cap - 1000, modelPending = 0;
  const successes = [];
  for (let i = 0; i < 500; i++) {
    const mode = Math.floor(random() * 6), amount = 1 + Math.floor(random() * 20000), key = 'random:' + i;
    const before = wallet.balance(), pendingBefore = wallet.pendingCredit();
    let result;
    if (mode === 0 && successes.length) {
      const old = successes[Math.floor(random() * successes.length)]; result = wallet.credit(old, amount);
      assert.equal(result.replay, true);
    } else if (mode === 1) {
      result = wallet.credit(key, tables.economy.ledger.defaultCredit + 1); assert.equal(result.code, 'over_limit');
    } else if (mode === 2) {
      result = wallet.debit(key, tables.economy.ledger.kinds.house_buy.limit, 'house_buy');
      if (modelBalance >= tables.economy.ledger.kinds.house_buy.limit) {
        total -= BigInt(tables.economy.ledger.kinds.house_buy.limit); modelBalance -= tables.economy.ledger.kinds.house_buy.limit;
      }
    } else if (mode === 3) {
      result = wallet.debit(key, amount);
      if (amount <= modelBalance) { total -= BigInt(amount); modelBalance -= amount; }
    } else {
      result = wallet.credit(key, amount); total += BigInt(amount); modelPending += amount;
    }
    const settled = Math.min(cap - modelBalance, modelPending); modelBalance += settled; modelPending -= settled;
    assert.equal(wallet.balance(), modelBalance); assert.equal(wallet.pendingCredit(), modelPending);
    assert.equal(BigInt(wallet.balance()) + BigInt(wallet.pendingCredit()), total);
    assert.ok(Number.isSafeInteger(wallet.balance()) && wallet.balance() >= 0 && wallet.balance() <= cap);
    if (result.ok && !result.replay) successes.push(key);
    else { assert.equal(wallet.balance(), before); assert.equal(wallet.pendingCredit(), pendingBefore); }
    if (!result.ok) assert.equal(wallet.receipt(key), null);
  }
  const receipts = wallet.history(1000);
  const delta = receipts.filter(r => r.direction !== 'merge').reduce((sum, r) => sum + BigInt(r.amount) * (r.direction === 'debit' ? -1n : 1n), 0n);
  assert.equal(BigInt(cap - 1000) + delta, total);
});

test('G20 receipt retention protects G0 kinds and merges while evicting old ordinary receipts', () => {
  const {wallet} = make(); seed(wallet, tables.economy.startMoney);
  wallet.debit('protected', 1, 'front_buy'); wallet.credit('refund', 1, 'front_refund', {ref: 'protected'});
  for (let i = 0; i < 1020; i++) wallet.credit('fifo:' + i, 1);
  assert.equal(wallet.receipt('fifo:0'), null); assert.equal(wallet.history(5000).length, 1003);
  assert.ok(wallet.receipt('protected')); assert.ok(wallet.receipt('refund')); assert.ok(wallet.receipt('merge:test'));
  assert.equal(wallet.credit('duplicate-refund', 1, 'front_refund', {ref: 'protected'}).code, 'refund_mismatch');
});

test('G20 all policy numbers flow from G0 tables; production has no copied caps/limits/defaults', () => {
  const changed = structuredClone(tables); changed.economy.startMoney *= 2; changed.economy.ledger.defaultCredit = 7;
  const {wallet} = make(changed);
  assert.equal(wallet.balance(), tables.economy.startMoney * 2); assert.equal(wallet.credit('limit', 8).code, 'over_limit');
  assert.equal(wallet.credit('limit', 7).ok, true);
  for (const name of ['store', 'wallet', 'migrate', 'index']) {
    const url = new URL(`../../js/v2/solo/${name}.js`, import.meta.url);
    let source = fs.readFileSync(url, 'utf8');
    assert.doesNotMatch(source, /2000000000|2_000_000_000|1500000|50000000/);
    source = source.replace(/export const LEGACY_WALLETS\s*=\s*freezeData\([\s\S]*?\n\}\);/, '');
    assert.doesNotMatch(source, /150000|100000/);
  }
});

test('G20 internal transfers also cap and preserve every excess unit', () => {
  const {wallet} = make(), cap = tables.economy.walletCap;
  seed(wallet, cap + 7, 3); assert.equal(wallet.balance(), cap); assert.equal(wallet.pendingCredit(), 10);
  const result = applyInternal(wallet, {key: 'pending:test', kind: 'solo_pending', amount: cap, direction: 'credit'});
  assert.equal(result.ok, true); assert.equal(result.pendingCredit, cap + 10);
  wallet.debit('room', 1); assert.equal(wallet.balance(), cap); assert.equal(wallet.pendingCredit(), cap + 9);
});

test('G20 refused operations perform zero durable writes and successful changes use one tx', () => {
  let writes = 0, raw = null;
  const store = createLocalSoloStore({storage: {getItem: () => raw, setItem(k, v) { writes++; raw = v; }}}), {wallet} = make(tables, store);
  wallet.debit('short', tables.economy.startMoney + 1); assert.equal(writes, 0);
  wallet.credit('credit', 1); assert.equal(writes, 1);
  wallet.credit('credit', 2); assert.equal(writes, 1);
});
