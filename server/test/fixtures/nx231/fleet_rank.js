import assert from 'node:assert/strict';
import {createFleet, loadFleetTables} from '../../../src/game/fleet.js';

export const START = Date.UTC(2026, 10, 12, 4);
export const BALANCE = 5000000;
export const tables = loadFleetTables();

export async function owner(db, {v2 = [], legacy = []} = {}) {
  const {id: account} = await db.one("INSERT INTO accounts(age_band,status) VALUES('18+','active') RETURNING id");
  await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
    VALUES($1,$2,'fixture',$3,$3,1)`, [account, 'nx231:' + account, BALANCE]);
  for (const [jobId, level] of v2) await db.query(`INSERT INTO v2_job_xp(account_id,job_id,xp,level)
    VALUES($1,$2,$3,$4)`, [account, jobId, level * 100, level]);
  for (const [jobId, level] of legacy) await db.query(`INSERT INTO job_levels(account_id,job_id,xp,level)
    VALUES($1,$2,$3,$4)`, [account, jobId, level * 100, level]);

  const traces = [], events = [];
  const transactionDb = {
    async tx(work) {
      const trace = {queries: [], committed: false, active: true};
      traces.push(trace);
      try {
        const result = await db.tx(q => work({...q, ...Object.fromEntries(['one', 'query', 'exec'].map(method =>
          [method, async (sql, args) => {
            trace.queries.push({method, sql, args});
            return q[method](sql, args);
          }]))}));
        trace.committed = true;
        return result;
      } finally {
        trace.active = false;
      }
    },
    query() { assert.fail('fleet must query through its account transaction'); },
    one() { assert.fail('fleet must read through its account transaction'); },
  };
  const options = {db: transactionDb, tables, now: () => START, bus: {emit(kind, payload) {
    assert.equal(traces.at(-1).active, false, 'facts publish after the account transaction');
    events.push({kind, payload});
  }}};
  return {account, options, fleet: createFleet(options), traces, events};
}

export async function snapshot(db, account) {
  const rows = async sql => (await db.query(sql, [account])).rows;
  return {
    wallet: await rows('SELECT * FROM wallet_ledger WHERE account_id=$1 ORDER BY id'),
    receipts: await rows('SELECT * FROM v2_fleet_receipts WHERE account_id=$1 ORDER BY request_id'),
    v2: await rows('SELECT * FROM v2_job_xp WHERE account_id=$1 ORDER BY job_id'),
    legacy: await rows('SELECT * FROM job_levels WHERE account_id=$1 ORDER BY job_id'),
  };
}

export function rankTrace(f, expected = 1) {
  const trace = f.traces.at(-1);
  const ranks = trace.queries.filter(({sql}) => /\b(?:v2_job_xp|job_levels)\b/.test(sql));
  assert.equal(ranks.length, expected, 'one rank read per call; receipt replay needs none');
  assert.match(trace.queries[0].sql, /SELECT id FROM accounts .*FOR UPDATE/);
  for (const {method, sql, args} of ranks) {
    assert.equal(method, 'query');
    assert.match(sql, /^\s*SELECT\b/);
    assert.match(sql, /\bFROM v2_job_xp\b/);
    assert.match(sql, /\bFROM job_levels\b/);
    assert.deepEqual(args, [f.account]);
  }
  return {queries: trace.queries.length, rankQueries: ranks.length, committed: trace.committed,
    rankSql: ranks.map(row => row.sql)};
}

export function unchangedProgress(before, after) {
  assert.deepEqual(after.v2, before.v2, 'fleet must not seed or update v2 XP');
  assert.deepEqual(after.legacy, before.legacy, 'fleet must not update legacy XP');
}
