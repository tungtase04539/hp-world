import assert from 'node:assert/strict';
import {ledger} from '../../../src/game/quest3_store.js';
import {ledgerLimit} from '../../../../js/shared/v2/econ.js';
import {vnDay} from '../../../../js/shared/v2/clock.js';

// Test-only earned-income fixture. The writer owns balances, versions and policy;
// only the receipt timestamp is injected, just as in services.js writeMoney().
export async function seedEarnedToday(db, {accountId, earnedToday, tables, clock, prefix, jobId}) {
  const at = clock(), limit = ledgerLimit(tables.economy, 'job_wage');
  assert.ok(Number.isSafeInteger(at), 'NX10 invalid clock');
  assert.ok(Number.isSafeInteger(earnedToday) && earnedToday >= 0 && earnedToday <= tables.economy.walletCap,
    'NX10 invalid total');
  assert.ok(Number.isSafeInteger(limit) && limit > 0, 'NX10 invalid ledger limit');
  assert.match(prefix, /^[a-z0-9_.:-]{1,140}$/);
  assert.match(jobId, /^[a-z0-9_.]{1,96}$/);
  const amounts = [];
  for (let remaining = earnedToday; remaining > 0;) {
    const amount = Math.min(limit, remaining);
    amounts.push(amount); remaining -= amount;
  }
  const keys = amounts.map((_, index) => `${prefix}:${jobId}:${vnDay(at)}:${index + 1}`);
  for (const key of keys) assert.match(key, /^[a-z0-9_.:-]{1,160}$/);
  return db.tx(async q => {
    const account = await q.one('SELECT created_at FROM accounts WHERE id=$1 FOR UPDATE', [accountId]);
    assert.ok(account && new Date(account.created_at).getTime() <= at, 'NX10 seller created after clock');
    const existing = (await q.query(`SELECT * FROM wallet_ledger
      WHERE left(idempotency_key,length($1))=$1 ORDER BY id`, [prefix + ':'])).rows;
    assert.ok(existing.length === 0 || existing.length === keys.length, 'NX10 incomplete/conflicting fixture');
    const replay = existing.length > 0;
    let previous = await q.one(`SELECT balance,balance_version FROM wallet_ledger
      WHERE account_id=$1 AND ($2::bigint IS NULL OR id<$2) ORDER BY id DESC LIMIT 1`,
      [accountId, replay ? existing[0].id : null]) || {balance: 0, balance_version: 0};
    const before = {...previous}, rows = [];
    for (const [index, amount] of amounts.entries()) {
      const key = keys[index];
      if (replay) {
        assert.equal(existing[index].idempotency_key, key, 'NX10 chunk key conflict');
        assert.equal(existing[index].account_id, accountId, 'NX10 chunk account conflict');
        assert.equal(existing[index].source, 'job_wage', 'NX10 chunk source conflict');
        assert.equal(existing[index].amount, amount, 'NX10 chunk amount conflict');
        assert.equal(new Date(existing[index].created_at).getTime(), at, 'NX10 chunk timestamp conflict');
      }
      const written = await ledger(q, accountId, key, 'job_wage', amount, jobId, 'income');
      assert.equal(written.already, replay, 'NX10 unexpected ledger replay');
      if (!replay) await q.query(`UPDATE wallet_ledger SET created_at=$3
        WHERE account_id=$1 AND idempotency_key=$2`, [accountId, key, new Date(at)]);
      const row = await q.one('SELECT * FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2', [accountId, key]);
      assert.equal(new Date(row.created_at).getTime(), at, 'NX10 stored timestamp');
      assert.equal(row.balance, previous.balance + amount, 'NX10 balance chain');
      assert.equal(row.balance_version, previous.balance_version + 1, 'NX10 version chain');
      rows.push(row); previous = row;
    }
    assert.equal(rows.reduce((sum, row) => sum + row.amount, 0), earnedToday, 'NX10 exact total');
    // economy_daily is deliberately still assigned by database now(), not at.
    const aggregateDay = (await q.one("SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day")).day;
    return {at, day: vnDay(at), aggregateDay, total: earnedToday, limit, before,
      after: {balance: previous.balance, balance_version: previous.balance_version}, rows, replay};
  });
}
