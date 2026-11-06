import test from 'node:test';
import assert from 'node:assert/strict';
import { ledgerLimit } from '../../js/shared/v2/econ.js';
import { validateRuleTable } from '../../js/shared/v2/index.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { loadTables, createMemorySoloStore } from './harness.mjs';

const { economy } = loadTables(undefined, ['economy']);

function wallet() {
  const clone = structuredClone(economy);
  clone.startMoney = 5_000_000;
  return createSoloWallet({ store: createMemorySoloStore(), tables: { economy: clone }, now: () => 1_794_009_600_000 });
}

test('G0d ledgerLimit adds the 2,000,000 furniture debit limit and preserves existing limits', () => {
  assert.equal(ledgerLimit(economy, 'furniture_buy'), 2_000_000);
  assert.equal(ledgerLimit(economy, 'house_buy'), 50_000_000);
  assert.equal(ledgerLimit(economy, 'some_kind'), 1_500_000);
});

test('G0d furniture kind validates through the existing economy schema', () => {
  assert.equal(validateRuleTable('economy', economy), true);
});

test('G0d solo furniture debit accepts 2,000,000 and rejects 2,000,001', () => {
  const solo = wallet();
  const debit = solo.debit('k1', 2_000_000, 'furniture_buy');
  assert.equal(debit.ok, true);
  assert.equal(debit.balance, 3_000_000);
  assert.equal(solo.debit('k2', 2_000_001, 'furniture_buy').code, 'over_limit');
  assert.equal(solo.balance(), 3_000_000);
});

test('G0d solo furniture credit is rejected as wrong_direction', () => {
  const solo = wallet();
  assert.equal(solo.credit('k3', 1, 'furniture_buy').code, 'wrong_direction');
  assert.equal(solo.balance(), 5_000_000);
});
