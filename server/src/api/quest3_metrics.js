// Admin-only aggregate views. No account identifiers, routes, photos or chat
// leave this module; account tables are used only inside SQL aggregates.
import { httpError } from '../http/router.js';

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
function validateMetricsDay(day) {
  if (!dayPattern.test(day) || !Number.isFinite(Date.parse(`${day}T00:00:00Z`)) || new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day) throw httpError(400, 'bad_request');
}

export async function quest3DailyMetrics(db, day) {
  validateMetricsDay(day);
  return db.tx(async q => {
    await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    return readDailyMetrics(q, day);
  });
}

async function readDailyMetrics(q, day) {
  // Reconstruct state at that Vietnam day's end (or now for today).
  // History belongs to onboarding so existing account erasure removes it as well.
  const historical = `WITH cutoff AS (SELECT LEAST(now(), ($1::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS at),
    states AS (SELECT last.value, (last.value->>'at')::timestamptz AS changed_at FROM onboarding o
      CROSS JOIN cutoff CROSS JOIN LATERAL (
        SELECT value FROM jsonb_array_elements(o.history) WITH ORDINALITY AS e(value,n)
        WHERE (value->>'at')::timestamptz < cutoff.at ORDER BY n DESC LIMIT 1
      ) last)`;
  const [economy, tutorial, skips, timing, jobs, firstJobs, stamps, passports] = await Promise.all([
    q.query(`SELECT job_id,flow,source,transactions,total_amount FROM economy_daily WHERE day=$1::date ORDER BY job_id,flow,source`, [day]),
    q.query(`${historical} SELECT (value->>'step')::int AS step,(value->>'finished')::boolean AS finished,
      count(*)::int AS players,count(*) FILTER (WHERE NOT (value->>'finished')::boolean
        AND changed_at <= (SELECT at FROM cutoff)-interval '24 hours')::int AS stuck
      FROM states GROUP BY step,finished ORDER BY step,finished`, [day]),
    q.query(`${historical} SELECT s.step,count(*)::int AS players FROM states
      CROSS JOIN generate_series(0,13) s(step)
      WHERE ((value->>'skipped')::int & (1 << s.step)) <> 0 GROUP BY s.step ORDER BY s.step`, [day]),
    q.one(`SELECT count(*) FILTER (WHERE (started_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date)::int AS entered,
      count(*) FILTER (WHERE (completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date)::int AS completed,
      count(*) FILTER (WHERE (completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date
        AND started_at IS NOT NULL AND skipped=0 AND completed_at-started_at BETWEEN interval '20 minutes' AND interval '30 minutes')::int AS in_window,
      count(*) FILTER (WHERE started_at IS NULL)::int AS legacy_unknown FROM onboarding`, [day]),
    q.query(`SELECT job_id,status,count(*)::int AS contracts FROM job_contracts
      WHERE (COALESCE(finished_at,accepted_at) AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date
      GROUP BY job_id,status ORDER BY job_id,status`, [day]),
    q.query(`SELECT job_id,count(*)::int AS players FROM (
      SELECT DISTINCT ON (account_id) job_id,accepted_at FROM job_contracts WHERE accepted_at IS NOT NULL
      ORDER BY account_id,accepted_at,id) first_job
      WHERE (accepted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date GROUP BY job_id ORDER BY job_id`, [day]),
    q.query(`SELECT landmark_id,count(*)::int AS stamps FROM passport_stamps
      WHERE (stamped_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date=$1::date GROUP BY landmark_id ORDER BY landmark_id`, [day]),
    q.one(`SELECT count(*)::int AS complete FROM (SELECT account_id FROM passport_stamps GROUP BY account_id HAVING count(*)=14) complete_passports`),
  ]);
  const money = economy.rows.map(r => ({ ...r, total_amount: Number(r.total_amount) }));
  return {
    day, timezone: 'Asia/Ho_Chi_Minh',
    tutorial: { scope: 'as_of_day_end', enrolled: tutorial.rows.reduce((n, r) => n + r.players, 0),
      steps: tutorial.rows, skippedSteps: skips.rows, stuckDefinition: 'unfinished_without_transition_24h_as_of_day_end',
      enteredToday: timing.entered, completedToday: timing.completed, completedIn20To30Minutes: timing.in_window,
      durationDefinition: 'server_elapsed_20_to_30_minutes_without_skips_including_disconnects',
      legacyUnknownEntry: timing.legacy_unknown, unavailable: [] },
    jobs: jobs.rows, firstJobs: firstJobs.rows, economy: money,
    grossWages: money.filter(r => r.source === 'job_gross').reduce((n, r) => n + r.total_amount, 0),
    sinks: money.filter(r => r.flow === 'expense').reduce((n, r) => n + r.total_amount, 0),
    stamps: stamps.rows, completePassports: passports.complete,
  };
}

export async function quest3MetricsHistory(db, day, days = 7) {
  if (!Number.isSafeInteger(days) || days < 1 || days > 31) throw httpError(400, 'bad_request');
  validateMetricsDay(day);
  return db.tx(async q => {
    await q.exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
    const history = [await readDailyMetrics(q, day)];
    for (let i = 1; i < days; i++) {
      const previous = new Date(Date.parse(`${day}T00:00:00Z`) - i * 86400000).toISOString().slice(0, 10);
      history.push(await readDailyMetrics(q, previous));
    }
    return history.reverse();
  });
}

export async function purgeQuest3Metrics(db, nowMs = Date.now()) {
  const cutoff = new Date(nowMs + 7 * 3600000 - 180 * 86400000).toISOString().slice(0, 10);
  return (await db.query('DELETE FROM economy_daily WHERE day < $1::date', [cutoff])).rowCount;
}

export function register(app) {
  app.bus?.on('start', () => {
    app.timers?.every(6 * 3600000, 'quest3_metrics_purge', () => purgeQuest3Metrics(app.db, app.nowMs?.() ?? Date.now()));
  });
  const service = {
    daily: day => quest3DailyMetrics(app.db, day),
    history: (day, days) => quest3MetricsHistory(app.db, day, days),
    purge: () => purgeQuest3Metrics(app.db, app.nowMs?.() ?? Date.now()),
    async read(query) {
      const day = query.day ?? new Date((app.nowMs?.() ?? Date.now()) + 7 * 3600000).toISOString().slice(0, 10);
      if (query.days !== undefined) return { history: await service.history(day, Number(query.days)) };
      return service.daily(day);
    },
  };
  app.provide('quest3Metrics', service);
  // Also supports trimmed feature configurations without the admin UI router.
  app.admin.get('/admin/api/quest3/metrics', req => service.read(req.queryObj), { auth: 'admin' });
}
