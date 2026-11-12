import { randomUUID, randomBytes } from 'node:crypto';
import { jobRankState, jobOfferable, shiftModifiers } from '../../../../js/shared/v2/jobs/rank.js';
import { gameTime } from '../../../../js/shared/v2/clock.js';
import { lockAccounts, expireTasks, seedLegacyXp, allowedNow } from './task.js';
import { freezeData } from '../../../../js/shared/v2/econ.js';
import { trustedContext } from '../../../../js/shared/v2/jobs/host.js';

export const serverSeed = () => randomBytes(4).readUInt32LE(0);
export function offerView(row, extra = {}) {
  return {jobId: row.job_id, taskId: row.task_id, rank: row.rank, seed: Number(row.seed), task: row.task,
    minDurationS: Number(row.min_duration_s), roles: extra.roles ?? [], status: row.status,
    expiresAt: new Date(row.expires_at).getTime(), acceptedAt: row.accepted_at ? new Date(row.accepted_at).getTime() : null,
    modifiers: row.modifiers, available: true, groupId: row.group_id, role: row.role, ...extra};
}
export async function issueTask(engine, q, account, jobId, rank, ctx, at, group = null) {
  const seed = group?.seed ?? serverSeed();
  const time = gameTime(at);
  const hook = engine.policies?.[jobId]?.offerContext;
  let extra = {};
  if (hook) {
    try {
      extra = await hook(q, freezeData({account, jobId, rank, role: group?.role ?? null, groupId: group?.id ?? null, at, ctx: trustedContext(ctx)}));
    } catch (error) {
      if (typeof error?.status !== 'number') throw error;
      return {ok: false, code: typeof error.message === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(error.message) ? error.message : 'offer_context_unavailable'};
    }
    try {
      if (!extra || typeof extra !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(extra))) return {ok: false, code: 'offer_context_invalid'};
      if (new TextEncoder().encode(JSON.stringify(extra)).length > 8192) return {ok: false, code: 'offer_context_invalid'};
      extra = structuredClone(extra);
    } catch { return {ok: false, code: 'offer_context_invalid'}; }
  }
  const {gameHour: ignoredHour, role: ignoredRole, groupId: ignoredGroup, ...rest} = extra;
  const offer = engine.host.makeOffer({jobId, seed, rank, ctx: {...ctx, ...rest, gameHour: time.hour + time.minute / 60,
    ...(group ? {role: group.role, groupId: group.id} : {})}});
  if (offer.ok === false) return offer;
  const modifiers = shiftModifiers(engine.tables, {jobId, gameHour: time.hour + time.minute / 60, weather: ctx.weather, streetEvents: ctx.streetEvents});
  const row = await q.one(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,role,group_id,seed,task,expires_at,min_duration_s,modifiers)
    VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`, [account, 'j4:' + randomUUID(), jobId, rank,
    group?.role ?? null, group?.id ?? null, String(seed), JSON.stringify(offer.task), new Date(at + 10 * 60000), offer.minDurationS, JSON.stringify(modifiers)]);
  return offerView(row, {roles: offer.roles});
}
export async function listOffers(engine, account, ctx = {}) {
  const at = engine.now();
  return engine.db.tx(async q => {
    await lockAccounts(q, [account]); await expireTasks(q, account, at);
    const live = (await q.query("SELECT * FROM v2_jobs4_task WHERE account_id=$1 AND status IN ('offered','accepted') ORDER BY task_id", [account])).rows;
    const out = [];
    for (const job of engine.tables.jobs.rows) {
      const xp = await seedLegacyXp(q, account, job.id, engine.tables, at);
      const rank = jobRankState(engine.tables, {jobId: job.id, xp: Number(xp.xp), hasVenue: ctx.venues?.includes(job.id) === true});
      const candidates = live.filter(r => r.job_id === job.id), plugin = engine.host.plugin(job.id);
      // Booked terms and group reservations survive rank changes. Stable task
      // order also lets historical duplicates converge on one current offer.
      const existing = candidates.find(r => r.status === 'accepted') ?? candidates.find(r => r.group_id) ??
        candidates.find(r => r.rank === rank.rank);
      const retired = candidates.filter(r => r.status === 'offered' && !r.group_id && r !== existing);
      if (retired.length) await q.query(`UPDATE v2_jobs4_task SET status='expired',revision=revision+1
        WHERE account_id=$1 AND job_id=$2 AND group_id IS NULL AND status='offered' AND task_id=ANY($3::text[])`,
      [account, job.id, retired.map(r => r.task_id)]);
      let reason = !jobOfferable(engine.tables, {jobId: job.id, flags: engine.flags}) ? 'sea_closed' :
        !allowedNow(engine, job.id, rank.rank, at) ? 'shift_closed' : !plugin ? 'plugin_unavailable' : null;
      if (existing?.status === 'accepted') reason = null;
      if (reason) { out.push({jobId: job.id, name: job.name, ...rank, available: false, reason}); continue; }
      const offer = existing ? offerView(existing, {roles: plugin?.roles ?? []}) : await issueTask(engine, q, account, job.id, rank.rank, ctx, at);
      if (offer.ok === false) { out.push({jobId: job.id, name: job.name, ...rank, available: false, reason: offer.code}); continue; }
      out.push({...offer, name: job.name, level: rank.level, xp: rank.xp, nextXp: rank.nextXp, progress: rank.progress});
    }
    return out;
  });
}
