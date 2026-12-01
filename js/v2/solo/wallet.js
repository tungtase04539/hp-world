import * as contracts from '../../shared/v2/index.js';
import {freezeData, ledgerLimit, ruleError} from '../../shared/v2/econ.js';

const internals = new WeakMap();
const internalKinds = new Set(['solo_merge', 'legacy_fold', 'solo_pending']);
const validKey = key => typeof key === 'string' && key.length > 0 && key.length <= 128 && !/[\x00-\x1f\x7f-\x9f]/.test(key);
const validAmount = amount => Number.isSafeInteger(amount) && amount > 0;
// A decimal string is used only when accumulated pending value exceeds exact JSON integers.
const jsonMoney = value => value <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(value) : String(value);
const resultOf = (record, replay = false) => freezeData({
  ok: true, key: record.key, kind: record.kind, amount: record.amount,
  balance: record.balance, pendingCredit: record.pendingCredit, replay,
});

export function createSoloWallet({store, tables, now = Date.now}) {
  if (contracts.assertSoloStore(store) !== true) throw new TypeError('invalid_solo_store');
  if (typeof contracts.validateRuleTable === 'function' && contracts.validateRuleTable('economy', tables?.economy) !== true) {
    throw new TypeError('invalid_economy_table');
  }
  const economy = freezeData(structuredClone(tables.economy));
  const state = () => store.get('v2.wallet') ?? {
    v: 1, balance: economy.startMoney, pendingCredit: 0, receipts: {}, order: [],
  };
  const recordChange = (s, record) => {
    Object.defineProperty(s.receipts, record.key, {value: record, writable: true, enumerable: true, configurable: true});
    s.order.push(record.key);
    // Keep the newest thousand PLUS older purchases, refunds and merge evidence.
    const old = s.order.slice(0, -1000);
    for (const key of old) {
      if (!key.startsWith('merge:') && !Object.hasOwn(economy.ledger.kinds, s.receipts[key].kind)) delete s.receipts[key];
    }
    s.order = s.order.filter(key => Object.hasOwn(s.receipts, key));
    store.set('v2.wallet', s);
    return resultOf(record);
  };
  const apply = (operation, internal = false) => store.tx(() => {
    const {key, amount, kind, direction, opts = {}} = operation;
    if (!validKey(key)) return ruleError('invalid_key');
    if (!internal && internalKinds.has(kind)) return ruleError('invalid_kind');
    const s = state();
    if (Object.hasOwn(s.receipts, key)) return resultOf(s.receipts[key], true);
    if (internal && kind === 'solo_merge') {
      const total = BigInt(operation.balance) + BigInt(operation.pendingCredit), cap = BigInt(economy.walletCap);
      const bounded = total < 0n ? 0n : total;
      s.balance = Number(bounded > cap ? cap : bounded);
      s.pendingCredit = jsonMoney(bounded - BigInt(s.balance));
      return recordChange(s, {
        key, kind, amount: s.balance, direction: 'merge', at: now(), balance: s.balance,
        pendingCredit: s.pendingCredit, inputs: operation.inputs, recovered: operation.recovered === true,
      });
    }
    if (!validAmount(amount) && !(internal && direction === 'debit' && amount === 0 && opts.clamped)) return ruleError('invalid_amount');
    if (typeof kind !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(kind)) return ruleError('invalid_kind');
    if (!internal) {
      if (amount > ledgerLimit(economy, kind)) return ruleError('over_limit');
      const policy = Object.hasOwn(economy.ledger.kinds, kind) ? economy.ledger.kinds[kind] : null;
      if (policy && policy.direction !== direction) return ruleError('wrong_direction');
      if (kind === 'front_refund') {
        if (!validKey(opts?.ref)) return ruleError('refund_mismatch');
        const purchase = s.receipts[opts.ref];
        if (!purchase || purchase.kind !== 'front_buy' || purchase.direction !== 'debit' || purchase.amount !== amount ||
            Object.values(s.receipts).some(r => r.kind === kind && r.ref === opts.ref)) return ruleError('refund_mismatch');
      }
    }
    let pending = BigInt(s.pendingCredit);
    if (direction === 'debit') {
      if (amount > s.balance) return ruleError('insufficient_funds');
      s.balance -= amount;
    } else {
      pending += BigInt(amount);
    }
    const room = BigInt(economy.walletCap - s.balance), settled = pending < room ? pending : room;
    s.balance += Number(settled);
    s.pendingCredit = jsonMoney(pending - settled);
    const record = {key, kind, amount, direction, at: now(), balance: s.balance, pendingCredit: s.pendingCredit};
    if (kind === 'front_refund') record.ref = opts.ref;
    if (opts?.clamped) record.clamped = true;
    return recordChange(s, record);
  });
  const wallet = Object.freeze({
    balance: () => state().balance,
    credit: (key, amount, kind = 'solo_credit', opts = {}) => apply({key, amount, kind, opts, direction: 'credit'}),
    debit: (key, amount, kind = 'solo_debit', opts = {}) => apply({key, amount, kind, opts, direction: 'debit'}),
    receipt(key) {
      const s = state();
      return freezeData(Object.hasOwn(s.receipts, key) ? s.receipts[key] : null);
    },
    history(limit = 50) {
      const s = state(), count = Number.isSafeInteger(limit) && limit > 0 ? limit : 0;
      return freezeData(count ? s.order.slice(-count).reverse().map(key => s.receipts[key]) : []);
    },
    pendingCredit: () => state().pendingCredit,
  });
  internals.set(wallet, operation => {
    if (!operation || !internalKinds.has(operation.kind)) return ruleError('invalid_kind');
    return apply(operation, true);
  });
  return wallet;
}

// Migration/bridge boundary, deliberately absent from the public wallet object.
export function applyInternal(wallet, operation) {
  const apply = internals.get(wallet);
  if (!apply) throw new TypeError('invalid_solo_wallet');
  return apply(operation);
}
