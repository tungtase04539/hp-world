import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createJobs3 } from '../src/game/jobs3.js';

const balance = { version: 1, salaries: { shipper: { 1: 40000 }, guide: { 1: 40000 } }, costs: { shipper: 1000, guide: 0 } };
const authority = {
  planJob: async () => ({ route: [{ x: 0, z: 0, reachable: true, public: true }], routeDistanceM: 0 }),
  verifyJob: async () => ({ verified: true, afkMs: 0 }),
};
const playable = { canPlay: true };

async function setup(t) {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close());
  await migrate(db);
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const jobs = createJobs3({ db, config: { enabled: true }, balance, authority });
  const offer = async id => (await jobs.offers(account, playable)).find(j => j.jobId === id);
  return { db, account, jobs, offer };
}

test('expired accepted work frees the account lock without disturbing live work', async t => {
  const { db, account, jobs, offer } = await setup(t);
  const shipper = await offer('shipper');
  const guide = await offer('guide');
  await jobs.accept(account, shipper.offerId, 1, playable);
  await assert.rejects(jobs.accept(account, guide.offerId, 2, playable), /not_eligible/);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [shipper.offerId])).status, 'accepted');
  await db.query("UPDATE job_contracts SET expires_at=now()-interval '1 second' WHERE offer_id=$1", [shipper.offerId]);
  await jobs.offers(account, playable);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [shipper.offerId])).status, 'expired');
  await assert.rejects(jobs.accept(account, shipper.offerId, 3, playable), /not_eligible/);
  await jobs.accept(account, guide.offerId, 4, playable);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [guide.offerId])).status, 'accepted');
  const fresh = await offer('shipper');
  await assert.rejects(jobs.accept(account, fresh.offerId, 5, playable), /not_eligible/);
  await db.query("UPDATE job_contracts SET expires_at=now()-interval '1 second' WHERE offer_id=$1", [guide.offerId]);
  await jobs.accept(account, fresh.offerId, 6, playable);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [fresh.offerId])).status, 'accepted');
});

test('finish commits wallet, XP, gross faucet and cost sink exactly once', async t => {
  const { db, account, jobs, offer } = await setup(t);
  const shipper = await offer('shipper');
  await jobs.accept(account, shipper.offerId, 1, playable);
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1", [shipper.offerId]);
  const [first, second] = await Promise.allSettled([
    jobs.finish(account, shipper.offerId, 2, playable),
    jobs.finish(account, shipper.offerId, 3, playable),
  ]);
  assert.equal([first, second].filter(r => r.status === 'fulfilled' && !r.value.replay).length, 1);
  assert.equal((await jobs.finish(account, shipper.offerId, 4, playable)).replay, true);
  assert.equal((await db.one('SELECT count(*)::int AS n,sum(amount)::int AS amount FROM wallet_ledger WHERE account_id=$1', [account])).n, 1);
  assert.equal((await db.one('SELECT sum(amount)::int AS amount FROM wallet_ledger WHERE account_id=$1', [account])).amount, 39000);
  assert.equal((await db.one("SELECT xp FROM job_levels WHERE account_id=$1 AND job_id='shipper'", [account])).xp, 40);
  const rows = (await db.query("SELECT flow,source,transactions,total_amount FROM economy_daily WHERE job_id='shipper' ORDER BY flow,source")).rows;
  assert.deepEqual(rows.filter(r => r.transactions > 0).map(r => [r.flow, r.source, r.transactions, Number(r.total_amount)]), [
    ['expense', 'job_cost', 1, 1000], ['income', 'job_gross', 1, 40000],
  ]);
  assert.equal(rows.find(r => r.source === 'job_wage')?.transactions ?? 0, 0);
});

test('aggregate failure rolls back contract, wallet and XP together', async t => {
  const { db, account, jobs, offer } = await setup(t);
  const shipper = await offer('shipper');
  await jobs.accept(account, shipper.offerId, 1, playable);
  await db.query("UPDATE job_contracts SET accepted_at=now()-interval '2 minutes' WHERE offer_id=$1", [shipper.offerId]);
  const failingDb = { ...db, tx: work => db.tx(q => work({
    ...q,
    query: (sql, params) => {
      if (params?.[2] === 'job_gross') throw new Error('aggregate_unavailable');
      return q.query(sql, params);
    },
  })) };
  const failingJobs = createJobs3({ db: failingDb, config: { enabled: true }, balance, authority });
  await assert.rejects(failingJobs.finish(account, shipper.offerId, 2, playable), /aggregate_unavailable/);
  assert.equal((await db.one('SELECT status FROM job_contracts WHERE offer_id=$1', [shipper.offerId])).status, 'accepted');
  assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [account])).n, 0);
  assert.equal((await db.one('SELECT count(*)::int AS n FROM job_levels WHERE account_id=$1', [account])).n, 0);
  assert.equal((await db.one("SELECT count(*)::int AS n FROM economy_daily WHERE job_id='shipper'", [])).n, 0);
  assert.equal((await jobs.finish(account, shipper.offerId, 3, playable)).finished, true);
});
