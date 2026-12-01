import { normalizeLog, logLimits, eventsHash, idleGapMs } from '../../../../js/shared/v2/jobs/score_util.js';
import { fail } from './task.js';

// This is the same evaluate call used by client/solo. Only trusted wall time
// and the stored task enter here; a submitted score is not part of the API.
export function verifyTask(host, tables, row, events, ctx, at) {
  const fromMs = new Date(row.accepted_at).getTime(), elapsedS = (at - fromMs) / 1000;
  if (!Number.isFinite(elapsedS) || elapsedS < Number(row.min_duration_s)) fail('not_eligible');
  const normalized = normalizeLog(events, logLimits(tables.jobs));
  if (!Array.isArray(normalized)) fail('bad_request', 400);
  const afkMs = Math.max(Number.isFinite(ctx.jobIdleMs) && ctx.jobIdleMs >= 0 ? ctx.jobIdleMs : 0, idleGapMs(normalized, elapsedS));
  const evaluation = host.evaluate({jobId: row.job_id, task: row.task, events, elapsedS, afkMs, ctx});
  return {evaluation, afkMs, eventsHash: eventsHash(events), fromMs, toMs: at};
}
