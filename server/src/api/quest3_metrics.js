// Admin-only aggregate views. No account identifiers, routes, photos or chat
// leave this module; account tables are used only inside SQL aggregates.
import { httpError } from '../http/router.js';

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
export async function quest3DailyMetrics(db, day) {
  if (!dayPattern.test(day) || !Number.isFinite(Date.parse(`${day}T00:00:00Z`)) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) throw httpError(400, 'bad_request');
  const [economy, tutorial, skips, jobs, firstJobs, stamps, passports] = await Promise.all([
    db.query(`SELECT job_id,flow,source,transactions,total_amount FROM economy_daily WHERE day=$1::date ORDER BY job_id,flow,source`, [day]),
    db.query(`SELECT step,finished,count(*)::int AS players,
      count(*) FILTER (WHERE NOT finished AND updated_at < now()-interval '24 hours')::int AS stuck
      FROM onboarding GROUP BY step,finished ORDER BY step,finished`),
    db.query(`SELECT s.step,count(*)::int AS players FROM onboarding o CROSS JOIN generate_series(0,13) s(step)
      WHERE (o.skipped & (1 << s.step)) <> 0 GROUP BY s.step ORDER BY s.step`),
    db.query(`SELECT job_id,status,count(*)::int AS contracts FROM job_contracts
      WHERE (COALESCE(finished_at,accepted_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date
      GROUP BY job_id,status ORDER BY job_id,status`, [day]),
    db.query(`SELECT job_id,count(*)::int AS players FROM (
      SELECT DISTINCT ON (account_id) job_id,accepted_at FROM job_contracts WHERE accepted_at IS NOT NULL
      ORDER BY account_id,accepted_at,id) first_job
      WHERE (accepted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date GROUP BY job_id ORDER BY job_id`, [day]),
    db.query(`SELECT landmark_id,count(*)::int AS stamps FROM passport_stamps
      WHERE (stamped_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date GROUP BY landmark_id ORDER BY landmark_id`, [day]),
    db.one(`SELECT count(*)::int AS complete FROM (SELECT account_id FROM passport_stamps GROUP BY account_id HAVING count(*)=14) complete_passports`),
  ]);
  const money = economy.rows.map(r => ({ ...r, total_amount: Number(r.total_amount) }));
  return {
    day, timezone: 'Asia/Ho_Chi_Minh',
    tutorial: { scope: 'current_all_accounts', enrolled: tutorial.rows.reduce((n, r) => n + r.players, 0),
      steps: tutorial.rows, skippedSteps: skips.rows, stuckDefinition: 'unfinished_without_update_24h',
      enteredToday: null, completedIn20To30Minutes: null,
      unavailable: ['tutorial_entry_timestamp', 'tutorial_completion_duration'] },
    jobs: jobs.rows, firstJobs: firstJobs.rows, economy: money,
    grossWages: money.filter(r => r.source === 'job_gross').reduce((n, r) => n + r.total_amount, 0),
    sinks: money.filter(r => r.flow === 'expense').reduce((n, r) => n + r.total_amount, 0),
    stamps: stamps.rows, completePassports: passports.complete,
  };
}

export async function purgeQuest3Metrics(db, nowMs = Date.now()) {
  const cutoff = new Date(nowMs + 7 * 3600000 - 180 * 86400000).toISOString().slice(0, 10);
  return (await db.query('DELETE FROM economy_daily WHERE day < $1::date', [cutoff])).rowCount;
}

export function register(app) {
  app.bus?.on('start', () => {
    app.timers?.every(6 * 3600000, 'quest3_metrics_purge', () => purgeQuest3Metrics(app.db, app.nowMs?.() ?? Date.now()));
  });
  app.provide('quest3Metrics', { daily: day => quest3DailyMetrics(app.db, day), purge: () => purgeQuest3Metrics(app.db, app.nowMs?.() ?? Date.now()) });
  app.admin.get('/admin/api/quest3/metrics', async req => {
    const day = req.queryObj.day ?? new Date((app.nowMs?.() ?? Date.now()) + 7 * 3600000).toISOString().slice(0, 10);
    return quest3DailyMetrics(app.db, day);
  }, { auth: 'admin' });
}
