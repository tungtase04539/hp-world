import { ledger } from '../quest3_store.js';
import { vnDay } from '../../../../js/shared/v2/clock.js';
import { dailyCap, freezeData } from '../../../../js/shared/v2/econ.js';
import { settle } from '../../../../js/shared/v2/jobs/host.js';
import { jobRankState } from '../../../../js/shared/v2/jobs/rank.js';
import { isMinor } from '../../../../js/shared/safety.js';
import { seedLegacyXp } from './task.js';

export const JOB_DAILY_CAP_SOURCES = Object.freeze(['job_wage', 'job4_wage', 'shop4_counter', 'svc_wage', 'talent_role_wage']);
export const JOB_DAILY_CAP_QUEST_KEY = 'quest:<accountId>:v2vp.%';
export const JOB_DAILY_CAP_CONTRACT = Object.freeze([
  'JOB_DAILY_CAP_SOURCES: ' + JOB_DAILY_CAP_SOURCES.join(', '),
  'JOB_DAILY_CAP_QUEST_KEY: ' + JOB_DAILY_CAP_QUEST_KEY,
]);
export async function history(q, account, jobId, at) {
  const start = new Date(`${vnDay(at)}T00:00:00+07:00`), end = new Date(start.getTime() + 24 * 3600000);
  const earned = await q.one(`SELECT COALESCE(sum(amount),0) AS amount FROM wallet_ledger
    WHERE account_id=$1 AND created_at >= $2 AND created_at < $3 AND amount>0
    AND (source=ANY($4::text[]) OR (source='quest' AND idempotency_key LIKE $5))`,
  [account, start, end, JOB_DAILY_CAP_SOURCES, JOB_DAILY_CAP_QUEST_KEY.replace('<accountId>', account)]);
  // Jobs3 duration is intentionally excluded; G21 retires its work engine.
  const worked = await q.one(`SELECT COALESCE(sum(active_seconds),0) AS seconds FROM v2_jobs4_task
    WHERE account_id=$1 AND job_id=$2 AND status='done' AND finished_at >= $3 AND finished_at < $4`, [account, jobId, start, end]);
  return {earnedToday: Number(earned.amount), minutesWorkedToday: Number(worked.seconds) / 60};
}
export function settlementContext(ctx, at) {
  const created = new Date(ctx.accountCreatedAt ?? at).getTime();
  return {accountAgeMs: Number.isFinite(created) ? Math.max(0, at - created) : 0,
    playedMinutesToday: ctx.playedMinutesToday, isMinor: isMinor(ctx.age)};
}
export async function payTask(engine, q, row, proof, context, at, {quality = proof.evaluation.quality, groupRealPlayers = 1, roleShare = 1} = {}) {
  const h = await history(q, row.account_id, row.job_id, at);
  const evaluation = {...proof.evaluation, quality: proof.evaluation.valid ? quality : 0};
  const paid = settle(engine.tables, {evaluation, rank: row.rank, jobId: row.job_id, modifiers: row.modifiers,
    groupRealPlayers, roleShare, afkMs: proof.afkMs, ...h, ...context,
    playedMinutesToday: Number(row.played_minutes_start), fromMs: proof.fromMs, toMs: proof.toMs});
  if (paid.money > 0) await ledger(q, row.account_id, 'job4:' + row.task_id, 'job4_wage', paid.money, row.job_id, 'income');
  const old = await seedLegacyXp(q, row.account_id, row.job_id, engine.tables, at);
  const xp = Number(old.xp) + paid.jobXp, state = jobRankState(engine.tables, {jobId: row.job_id, xp});
  await q.query('UPDATE v2_job_xp SET xp=$3,level=$4,updated_at=$5 WHERE account_id=$1 AND job_id=$2', [row.account_id, row.job_id, xp, state.level, new Date(at)]);
  const result = {taskId: row.task_id, jobId: row.job_id, finished: true, revision: Number(row.revision) + 1,
    valid: evaluation.valid, quality: evaluation.quality, flags: evaluation.flags, verifiedMinutes: evaluation.verifiedMinutes,
    money: paid.money, jobXp: paid.jobXp, talentXpMul: paid.talentXpMul, u18Active: paid.u18Active, level: state.level,
    groupId: row.group_id, dailyCap: dailyCap(engine.tables.economy, context.accountAgeMs), replay: false};
  await q.query(`UPDATE v2_jobs4_task SET status='done',quality=$3,valid=$4,flags=$5,events_hash=$6,wage=$7,xp=$8,
    finished_at=$9,revision=revision+1,result=$10,from_ms=$11,to_ms=$12,active_seconds=$13,job_xp=$8,talent_xp_mul=$14,u18_active=$15
    WHERE account_id=$1 AND task_id=$2`, [row.account_id, row.task_id, evaluation.quality, evaluation.valid, JSON.stringify(evaluation.flags),
    proof.eventsHash, paid.money, paid.jobXp, new Date(at), JSON.stringify(result), proof.fromMs, proof.toMs,
    evaluation.verifiedMinutes * 60, paid.talentXpMul, paid.u18Active]);
  return freezeData(result);
}
export function emitCompletion(bus, accountId, result) {
  if (result.valid !== true || result.replay || !result.finished) return;
  try { bus?.emit('v2.shift.done', {accountId, shiftId: result.taskId, jobId: result.jobId, quality: result.quality, valid: true, amount: result.money}); } catch {}
}
