import test from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { ledger } from '../src/game/quest3_store.js';
import { register as registerV2 } from '../src/game/v2/registry.js';

async function enableV2(enabled) {
  const stops = [];
  await registerV2({ config: { v2: { enabled } }, provide() {}, onStop: f => stops.push(f) }, { send() {} });
  return () => { for (const f of stops) f(); };
}

async function funded(db, balance = 100_000_000) {
  const id = (await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
  await db.query("INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version) VALUES($1,$2,'fixture',1,$3,1)", [id, 'seed:' + id, balance]);
  return id;
}

function walletCall(db, id, key, kind, amount, flow = 'expense', reference = null) {
  return db.tx(async q => {
    await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [id]);
    return ledger(q, id, key, kind, amount, 'none', flow, reference);
  });
}

test('G0d disabled furniture_buy keeps the 1,500,000 debit boundary', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const stop = await enableV2(false);
  try {
    await migrate(db);
    const id = await funded(db);
    assert.equal((await walletCall(db, id, 'g0d:disabled:edge', 'furniture_buy', -1_500_000)).balance, 98_500_000);
    await assert.rejects(walletCall(db, id, 'g0d:disabled:over', 'furniture_buy', -1_500_001), /bad_amount/);
    await assert.rejects(walletCall(db, id, 'g0d:disabled:two', 'furniture_buy', -2_000_000), /bad_amount/);
  } finally {
    stop();
    await db.close();
  }
});

test('G0d enabled furniture_buy debits 2,000,000 once with strict replay and wallet bounds', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const stop = await enableV2(true);
  try {
    await migrate(db);
    const id = await funded(db, 5_000_000), key = 'g0d:enabled:two';
    const debit = await walletCall(db, id, key, 'furniture_buy', -2_000_000);
    assert.equal(debit.already, false);
    assert.equal(debit.balance, 3_000_000, 'exactly 2,000,000 is debited');
    const replay = await walletCall(db, id, key, 'furniture_buy', -2_000_000);
    assert.equal(replay.already, true);
    assert.equal(replay.balance, 3_000_000);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE idempotency_key=$1', [key])).n, 1);
    await assert.rejects(walletCall(db, id, key, 'furniture_buy', -1_999_999), /idempotency_conflict/);
    await assert.rejects(walletCall(db, id, 'g0d:enabled:over', 'furniture_buy', -2_000_001), /bad_amount/);
    await assert.rejects(walletCall(db, id, 'g0d:enabled:credit-over', 'furniture_buy', 1_500_001, 'grant'), /bad_amount/);
    assert.equal((await walletCall(db, id, 'g0d:enabled:credit', 'furniture_buy', 1, 'grant')).balance, 3_000_001);
    const short = await funded(db, 1_999_999), shortKey = 'g0d:enabled:short';
    await assert.rejects(walletCall(db, short, shortKey, 'furniture_buy', -2_000_000), /insufficient_funds/);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE idempotency_key=$1', [shortKey])).n, 0);
  } finally {
    stop();
    await db.close();
  }
});

test('G0d stop restores the legacy debit limit after furniture policy caching', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  try {
    await migrate(db);
    const id = await funded(db), stop = await enableV2(true);
    try {
      assert.equal((await walletCall(db, id, 'g0d:cache', 'furniture_buy', -1_500_000)).already, false);
    } finally {
      stop();
    }
    await assert.rejects(walletCall(db, id, 'g0d:stopped:over', 'furniture_buy', -1_500_001), /bad_amount/);
  } finally {
    await db.close();
  }
});

test('G0d preserves the four 50,000,000 buy debits and front_refund direction', async () => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  const stop = await enableV2(true);
  try {
    await migrate(db);
    for (const kind of ['house_buy', 'front_buy', 'shop_upgrade', 'fleet_buy']) {
      const id = await funded(db, 50_000_000);
      assert.equal((await walletCall(db, id, 'g0d:regression:' + kind, kind, -50_000_000)).balance, 0);
    }
    const id = await funded(db);
    await assert.rejects(walletCall(db, id, 'g0d:refund:debit', 'front_refund', -1), /refund_mismatch/);
  } finally {
    stop();
    await db.close();
  }
});
