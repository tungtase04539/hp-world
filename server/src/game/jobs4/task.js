import { LEGACY_MAPS, validId } from '../../../../js/shared/v2/ids.js';
import { jobRankState, jobOfferable, shiftWindowOpen, shiftModifiers } from '../../../../js/shared/v2/jobs/rank.js';
import { gameTime } from '../../../../js/shared/v2/clock.js';
import { isMinor } from '../../../../js/shared/safety.js';
import { freezeData } from '../../../../js/shared/v2/econ.js';
import { trustedContext } from '../../../../js/shared/v2/jobs/host.js';

export const fail = (message, status = 403) => { throw Object.assign(new Error(message), {status}); };
export function validateIntent(body, keys) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).sort().join(',') !== [...keys].sort().join(',') ||
      !Number.isSafeInteger(body.reqId) || body.reqId < 0 || body.reqId > 65535 ||
      keys.includes('taskId') && (typeof body.taskId !== 'string' || !/^j4:[0-9a-f-]{36}$/.test(body.taskId))) fail('bad_request', 400);
}
export async function lockAccounts(q, accounts) {
  for (const account of [...new Set(accounts)].sort()) {
    if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account])) fail('not_eligible');
  }
}
export async function expireTasks(q, account, at) {
  await q.query("UPDATE v2_jobs4_task SET status='expired',revision=revision+1 WHERE account_id=$1 AND group_id IS NULL AND status IN ('offered','accepted') AND expires_at<=$2", [account, new Date(at)]);
}
export async function seedLegacyXp(q, account, jobId, tables, at) {
  if (!validId('job', jobId) || !tables.jobs.rows.some(r => r.id === jobId)) fail('bad_request', 400);
  const legacyId = Object.entries(LEGACY_MAPS.jobs).find(([, id]) => id === jobId)?.[0];
  const legacy = legacyId ? await q.one('SELECT xp FROM job_levels WHERE account_id=$1 AND job_id=$2', [account, legacyId]) : null;
  const xp = Number(legacy?.xp ?? 0), {level} = jobRankState(tables, {jobId, xp});
  await q.query(`INSERT INTO v2_job_xp(account_id,job_id,xp,level,seeded_from_legacy,updated_at)
    VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(account_id,job_id) DO NOTHING`, [account, jobId, xp, level, !!legacy, new Date(at)]);
  return q.one('SELECT xp,level,seeded_from_legacy FROM v2_job_xp WHERE account_id=$1 AND job_id=$2', [account, jobId]);
}
export async function eligibleContext(engine, account, input) {
  const ctx = input ?? await engine.authority.context?.(account);
  if (ctx?.canPlay !== true || ctx.dailyLimitReached === true || ctx.age === 'u12') fail('not_eligible');
  const seconds = await engine.playtime.usedTodayS?.(account);
  // Missing playtime cannot authorize an under-age account's paid shift.
  if (isMinor(ctx.age) && (!Number.isFinite(seconds) || seconds < 0 || seconds / 60 >= engine.tables.economy.u18.dailyLimitMinutes)) fail('not_eligible');
  return {...ctx, playedMinutesToday: Number.isFinite(seconds) && seconds >= 0 ? seconds / 60 : 0};
}
export function allowedNow(engine, jobId, rank, at) {
  const time = gameTime(at);
  return jobOfferable(engine.tables, {jobId, flags: engine.flags}) && shiftWindowOpen(engine.tables, {jobId, rank, gameHour: time.hour + time.minute / 60});
}
export async function assertWorkSlot(q, account, at) {
  if (await q.one("SELECT 1 FROM v2_jobs4_task WHERE account_id=$1 AND status='accepted'", [account]) ||
      await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>$2", [account, new Date(at)])) fail('not_eligible');
}
export async function applyAcceptPolicy(engine, q, input) {
  const hook = engine.policies?.[input.jobId]?.accept;
  if (hook) await hook(q, freezeData(structuredClone(input)));
}
export async function acceptTask(engine, account, body, ctx) {
  validateIntent(body, ['taskId','reqId']);
  const context = await eligibleContext(engine, account, ctx);
  const at = engine.now();
  return engine.db.tx(async q => {
    await lockAccounts(q, [account]); await expireTasks(q, account, at);
    const row = await q.one('SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND task_id=$2 FOR UPDATE', [account, body.taskId]);
    if (!row || row.group_id || new Date(row.expires_at).getTime() <= at || !allowedNow(engine, row.job_id, row.rank, at)) fail('not_eligible');
    if (row.status === 'accepted') return {taskId: body.taskId, accepted: true, revision: Number(row.revision), acceptedAt: new Date(row.accepted_at).getTime()};
    if (row.status !== 'offered') fail('not_eligible');
    await assertWorkSlot(q, account, at);
    await applyAcceptPolicy(engine, q, {account, taskId: body.taskId, jobId: row.job_id, rank: row.rank,
      role: row.role ?? engine.host.plugin(row.job_id).roles[0], groupId: row.group_id ?? null, reqId: body.reqId ?? null,
      acceptedAt: at, expiresAt: at + 20 * 60000, task: row.task, ctx: trustedContext(context)});
    const time = gameTime(at), modifiers = shiftModifiers(engine.tables, {jobId: row.job_id, gameHour: time.hour + time.minute / 60, weather: context.weather, streetEvents: context.streetEvents});
    const updated = await q.one(`UPDATE v2_jobs4_task SET status='accepted',accepted_at=$3,expires_at=$4,
      accept_req_id=$5,modifiers=$6,played_minutes_start=$7,revision=revision+1 WHERE account_id=$1 AND task_id=$2 RETURNING revision`,
    [account, body.taskId, new Date(at), new Date(at + 20 * 60000), body.reqId, JSON.stringify(modifiers), context.playedMinutesToday]);
    return {taskId: body.taskId, accepted: true, revision: Number(updated.revision), acceptedAt: at};
  });
}
