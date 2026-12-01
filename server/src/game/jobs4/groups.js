import { randomUUID } from 'node:crypto';
import { roleShares, groupOutcome, trustedContext } from '../../../../js/shared/v2/jobs/host.js';
import { jobRankState } from '../../../../js/shared/v2/jobs/rank.js';
import { lockAccounts, expireTasks, assertWorkSlot, applyAcceptPolicy, seedLegacyXp, eligibleContext, allowedNow, fail, validateIntent } from './task.js';
import { serverSeed, issueTask, offerView } from './offers.js';
import { verifyTask } from './verify.js';
import { settlementContext, payTask, emitCompletion } from './pay.js';

const uuid = s => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const membersOf = async (q, id) => (await q.query('SELECT * FROM v2_jobs4_group_member WHERE group_id=$1 ORDER BY account_id', [id])).rows;
const activeGroup = async (q, account, at) => q.one(`SELECT g.id FROM v2_jobs4_group g JOIN v2_jobs4_group_member m ON m.group_id=g.id
  WHERE m.account_id=$1 AND g.status IN ('open','running') AND g.expires_at>$2`, [account, new Date(at)]);
const device = async (engine, account) => {
  const value = await engine.authority.deviceIdOf?.(account);
  return typeof value === 'string' && value.length > 0 && value.length <= 256 ? value : null;
};
function present(engine, leader, account) {
  const actor = engine.authority.sessionOf?.(leader), other = engine.authority.sessionOf?.(account);
  return !!actor?.entity && !!other?.entity && actor.channel === other.channel &&
    [actor.entity.x, actor.entity.z, other.entity.x, other.entity.z].every(Number.isFinite) &&
    Math.hypot(actor.entity.x - other.entity.x, actor.entity.z - other.entity.z) <= 40;
}
async function memberEligible(q, engine, group, account) {
  if (!await q.one('SELECT 1 FROM game.party_member WHERE account_id=$1 AND party_id=$2', [account, group.party_id])) fail('not_in_party');
  if (!present(engine, group.leader_id, account)) fail('not_present');
}
// All group mutations lock accounts first in the same global order. Membership
// may change while waiting for those locks: compare again, then let callers retry.
async function groupTx(engine, groupId, account, work) {
  if (!uuid(groupId)) fail('bad_request', 400);
  const snapshot = await engine.db.one('SELECT * FROM v2_jobs4_group WHERE id=$1', [groupId]);
  if (!snapshot) fail('group_unavailable', 404);
  const before = await membersOf(engine.db, groupId);
  const ids = [...new Set([snapshot.leader_id, account, ...before.map(m => m.account_id)])].sort();
  return engine.db.tx(async q => {
    await lockAccounts(q, ids);
    const group = await q.one('SELECT * FROM v2_jobs4_group WHERE id=$1 FOR UPDATE', [groupId]);
    const members = await membersOf(q, groupId);
    if (!group || members.some(m => !ids.includes(m.account_id))) fail('stale_revision', 409);
    return work(q, group, members);
  });
}
export function createGroups(engine) {
  async function create(account, body, input) {
    validateIntent(body, ['jobId','role','reqId']);
    await eligibleContext(engine, account, input);
    const plugin = engine.host.plugin(body.jobId), selected = plugin?.groupRoles ?? plugin?.roles, at = engine.now();
    if (!Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length || selected.some(id => !plugin.roles.includes(id))) fail('bad_request', 400);
    const roles = roleShares({...plugin, roles: selected});
    if (!Array.isArray(roles) || !roles.some(r => r.id === body.role)) fail('bad_request', 400);
    const deviceKey = await device(engine, account);
    return engine.db.tx(async q => {
      await lockAccounts(q, [account]);
      const party = await q.one('SELECT p.id FROM game.party p JOIN game.party_member m ON m.party_id=p.id WHERE p.leader_id=$1 AND m.account_id=$1', [account]);
      if (!party) fail('not_party_leader');
      if (!present(engine, account, account)) fail('not_present');
      const existing = await activeGroup(q, account, at);
      if (existing) fail('group_active', 409);
      const id = randomUUID();
      await q.query('INSERT INTO v2_jobs4_group(id,leader_id,job_id,party_id,roles,seed,created_at,expires_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
      [id, account, body.jobId, party.id, JSON.stringify(roles), String(serverSeed()), new Date(at), new Date(at + 10 * 60000)]);
      await q.query('INSERT INTO v2_jobs4_group_member(group_id,account_id,role,device_key) VALUES($1,$2,$3,$4)', [id, account, body.role, deviceKey]);
      return {groupId: id, status: 'open', roles};
    });
  }
  async function join(account, body, input) {
    validateIntent(body, ['groupId','role','reqId']); await eligibleContext(engine, account, input);
    const deviceKey = await device(engine, account), at = engine.now();
    return groupTx(engine, body.groupId, account, async (q, group, members) => {
      if (group.status !== 'open' || new Date(group.expires_at).getTime() <= at) fail('group_unavailable');
      await memberEligible(q, engine, group, account);
      if (!group.roles.some(r => r.id === body.role)) fail('bad_request', 400);
      const prior = members.find(m => m.account_id === account);
      if (prior) { if (prior.role !== body.role) fail('role_taken', 409); return {groupId: group.id, joined: true}; }
      if (members.some(m => m.role === body.role) || await activeGroup(q, account, at)) fail('role_taken', 409);
      await q.query('INSERT INTO v2_jobs4_group_member(group_id,account_id,role,device_key) VALUES($1,$2,$3,$4)', [group.id, account, body.role, deviceKey]);
      return {groupId: group.id, joined: true};
    });
  }
  async function leave(account, body) {
    validateIntent(body, ['groupId','reqId']);
    return groupTx(engine, body.groupId, account, async (q, group, members) => {
      if (!members.some(m => m.account_id === account)) return {groupId: group.id, left: true};
      if (group.status !== 'open') fail('group_started', 409);
      if (group.leader_id === account) {
        await q.query("UPDATE v2_jobs4_group SET status='cancelled' WHERE id=$1", [group.id]);
        await q.query('DELETE FROM v2_jobs4_group_member WHERE group_id=$1', [group.id]);
      } else await q.query('DELETE FROM v2_jobs4_group_member WHERE group_id=$1 AND account_id=$2', [group.id, account]);
      return {groupId: group.id, left: true};
    });
  }
  async function start(account, body, input) {
    validateIntent(body, ['groupId','reqId']);
    const leaderCtx = await eligibleContext(engine, account, input);
    // Resolve authority/playtime outside a DB transaction (their implementations
    // may use db directly). No untrusted member context is accepted in the body.
    const roster = uuid(body.groupId) ? await membersOf(engine.db, body.groupId) : [];
    const contexts = new Map([[account, leaderCtx]]);
    for (const member of roster) if (member.account_id !== account) contexts.set(member.account_id, await eligibleContext(engine, member.account_id));
    const at = engine.now();
    return groupTx(engine, body.groupId, account, async (q, group, members) => {
      if (group.leader_id !== account) fail('not_party_leader');
      if (group.status === 'running') return {groupId: group.id, status: group.status, roles: group.roles,
        tasks: (await q.query('SELECT * FROM v2_jobs4_task WHERE group_id=$1 ORDER BY account_id', [group.id])).rows.map(r => ({accountId: r.account_id, ...offerView(r)}))};
      if (group.status !== 'open' || new Date(group.expires_at).getTime() <= at) fail('group_unavailable');
      const tasks = [];
      const roles = group.roles.map(r => ({...r, npc: !members.some(m => m.role === r.id)}));
      for (const member of members) {
        const id = member.account_id, ctx = contexts.get(id);
        if (!ctx) fail('stale_revision', 409);
        await memberEligible(q, engine, group, id);
        await expireTasks(q, id, at); await assertWorkSlot(q, id, at);
        const xp = await seedLegacyXp(q, id, group.job_id, engine.tables, at);
        const {rank} = jobRankState(engine.tables, {jobId: group.job_id, xp: Number(xp.xp), hasVenue: ctx.venues?.includes(group.job_id) === true});
        if (!allowedNow(engine, group.job_id, rank, at)) fail('not_eligible');
        await q.query("UPDATE v2_jobs4_task SET status='cancelled',revision=revision+1 WHERE account_id=$1 AND job_id=$2 AND status='offered'", [id, group.job_id]);
        const taskCtx = engine.host.plugin(group.job_id)?.groupRoles ? {...ctx, groupRoles: roles} : ctx;
        const offer = await issueTask(engine, q, id, group.job_id, rank, taskCtx, at, {id: group.id, role: member.role, seed: Number(group.seed)});
        if (offer.ok === false) fail(offer.code ?? 'not_eligible');
        await applyAcceptPolicy(engine, q, {account: id, taskId: offer.taskId, jobId: group.job_id, rank, role: member.role,
          groupId: group.id, reqId: body.reqId, acceptedAt: at, expiresAt: at + 20 * 60000, task: offer.task, ctx: trustedContext(ctx)});
        await q.query("UPDATE v2_jobs4_task SET status='accepted',accepted_at=$3,expires_at=$4,played_minutes_start=$5,revision=revision+1 WHERE account_id=$1 AND task_id=$2", [id, offer.taskId, new Date(at), new Date(at + 20 * 60000), ctx.playedMinutesToday]);
        await q.query('UPDATE v2_jobs4_group_member SET task_id=$3 WHERE group_id=$1 AND account_id=$2', [group.id, id, offer.taskId]);
        tasks.push({accountId: id, ...offer, status: 'accepted', acceptedAt: at, expiresAt: at + 20 * 60000});
      }
      await q.query("UPDATE v2_jobs4_group SET status='running',roles=$2,expires_at=$3 WHERE id=$1", [group.id, JSON.stringify(roles), new Date(at + 20 * 60000)]);
      return {groupId: group.id, status: 'running', roles, tasks};
    });
  }
  async function finish(account, body, ctx, groupId) {
    const at = engine.now(), completed = [];
    const response = await groupTx(engine, groupId, account, async (q, group, members) => {
      if (!members.some(m => m.account_id === account && m.task_id === body.taskId)) fail('not_eligible');
      const row = await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2 FOR UPDATE', [account, body.taskId]);
      if (row.status === 'done') return {...row.result, replay: true};
      if (group.status !== 'running' || row.status !== 'accepted') fail('not_eligible');
      if (!row.submitted_at && new Date(group.expires_at).getTime() > at) {
        const proof = verifyTask(engine.host, engine.tables, row, body.events, ctx, at);
        await q.query(`UPDATE v2_jobs4_task SET submitted_at=$3,evaluation=$4,settlement_context=$5,events_hash=$6,finish_req_id=$7
          WHERE account_id=$1 AND task_id=$2`, [account, body.taskId, new Date(at), JSON.stringify(proof), JSON.stringify(settlementContext(ctx, at)), proof.eventsHash, body.reqId]);
      }
      const tasks = (await q.query('SELECT * FROM v2_jobs4_task WHERE group_id=$1 ORDER BY account_id FOR UPDATE', [group.id])).rows;
      if (tasks.some(t => !t.submitted_at) && new Date(group.expires_at).getTime() > at) return {taskId: row.task_id, groupId, pending: true};
      const absent = t => ({evaluation: {valid: false, quality: 0, flags: ['group_timeout'], verifiedMinutes: 0}, afkMs: 0,
        fromMs: new Date(t.accepted_at).getTime(), toMs: at, eventsHash: null});
      const outcome = groupOutcome(engine.tables, {roles: group.roles, members: members.map(m => ({accountId: m.account_id, role: m.role,
        deviceId: m.device_key, evaluation: tasks.find(t => t.account_id === m.account_id)?.evaluation?.evaluation ?? absent(row).evaluation}))});
      for (const task of tasks) {
        const proof = task.evaluation ?? absent(task), context = task.settlement_context ?? settlementContext(ctx, at);
        const options = outcome.payments.find(p => p.accountId === task.account_id);
        const result = await payTask(engine, q, task, proof, context, at, options);
        completed.push({accountId: task.account_id, result});
      }
      await q.query("UPDATE v2_jobs4_group SET status='done',quality=$2 WHERE id=$1", [group.id, outcome.quality]);
      return completed.find(r => r.accountId === account).result;
    });
    for (const entry of completed) emitCompletion(engine.bus, entry.accountId, entry.result);
    return response;
  }
  async function expire(account) {
    const row = await engine.db.one(`SELECT t.task_id,t.group_id FROM v2_jobs4_task t JOIN v2_jobs4_group g ON g.id=t.group_id
      WHERE t.account_id=$1 AND t.status='accepted' AND g.status='running' AND g.expires_at<=$2 LIMIT 1`, [account, new Date(engine.now())]);
    // Only already-submitted work can earn anything during lazy expiry.
    if (row) await finish(account, {taskId: row.task_id, reqId: 0, events: []}, {}, row.group_id);
  }
  return Object.freeze({create, join, leave, start, finish, expire});
}
