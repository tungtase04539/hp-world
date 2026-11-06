import { createJobHost } from '../../../../js/shared/v2/jobs/host.js';
import { dailyCap } from '../../../../js/shared/v2/econ.js';
import { listOffers } from './offers.js';
import { acceptTask, eligibleContext, lockAccounts, expireTasks, validateIntent, seedLegacyXp, fail } from './task.js';
import { verifyTask } from './verify.js';
import { history, settlementContext, payTask, emitCompletion } from './pay.js';
import { createGroups } from './groups.js';

// Caller supplies a transaction and has already locked the account row.
// G21 can reuse this lazy, conflict-safe seed for each LEGACY_MAPS.jobs target.
export async function seedLegacyXpSql(q, accountId, jobId, tables, nowMs) {
  return seedLegacyXp(q, accountId, jobId, tables, nowMs);
}
export function createJobs4({db, tables, plugins = [], authority = {}, playtime = {}, bus, now = Date.now, flags = {}} = {}) {
  if (!db?.tx || typeof now !== 'function') throw TypeError('jobs4_dependencies');
  const clock = () => Math.floor(now());
  const engine = {db, tables, host: createJobHost({tables, plugins}), authority, playtime, bus, now: clock, flags};
  const groups = createGroups(engine);
  async function finish(account, body, input) {
    validateIntent(body, ['taskId','reqId','events']);
    const ctx = await eligibleContext(engine, account, input), at = clock();
    const lookup = await db.one('SELECT group_id FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2', [account, body.taskId]);
    if (lookup?.group_id) return groups.finish(account, body, ctx, lookup.group_id);
    const result = await db.tx(async q => {
      await lockAccounts(q, [account]); await expireTasks(q, account, at);
      const row = await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2 FOR UPDATE', [account, body.taskId]);
      if (!row) fail('not_eligible');
      if (row.status === 'done') return {...row.result, replay: true};
      if (row.status !== 'accepted' || row.group_id) fail('not_eligible');
      const proof = verifyTask(engine.host, tables, row, body.events, ctx, at);
      await q.query('UPDATE v2_jobs4_task SET finish_req_id=$3 WHERE account_id=$1 AND task_id=$2', [account, body.taskId, body.reqId]);
      return payTask(engine, q, row, proof, settlementContext(ctx, at), at);
    });
    emitCompletion(bus, account, result);
    return result;
  }
  async function state(account, ctx = {}) {
    await groups.expire(account);
    return db.tx(async q => {
      await lockAccounts(q, [account]); await expireTasks(q, account, clock());
      const jobs = [];
      for (const row of tables.jobs.rows) jobs.push({jobId: row.id, ...await seedLegacyXp(q, account, row.id, tables, clock())});
      const h = await history(q, account, null, clock()), context = settlementContext(ctx, clock());
      const tasks = (await q.query('SELECT task_id AS "taskId",job_id AS "jobId",status,result,group_id AS "groupId" FROM v2_jobs4_task WHERE account_id=$1 ORDER BY expires_at DESC LIMIT 50', [account])).rows;
      return {jobs, tasks, earnedToday: h.earnedToday, dailyCap: dailyCap(tables.economy, context.accountAgeMs)};
    });
  }
  return Object.freeze({offers: async (account, ctx) => { await groups.expire(account); return listOffers(engine, account, ctx); },
    accept: async (account, body, ctx) => { await groups.expire(account); return acceptTask(engine, account, body, ctx); }, finish, state,
    group: Object.freeze({create: groups.create, join: groups.join, leave: groups.leave, start: groups.start})});
}
