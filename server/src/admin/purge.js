// Owner-approved retention: 30 days by default, 0 disables. All timestamps use the DB clock.
const emptyCounts = () => ({ candidates: 0, purged: 0, reportsDeleted: 0, reportsDetached: 0,
  sanctionsDetached: 0, deletionRequestsDetached: 0, skippedHolds: 0 });
const BATCH_SIZE = 100;

// The same conservative period applies after deletion AND after each report closes. An undated closed report
// cannot prove its retention expired. Instantaneous warn/kick entries are history, not permanent sanctions.
function eligible(schema) {
  return `a.status = 'deleted' AND a.deleted_at < now() - ($1::integer * interval '1 day')
    AND NOT EXISTS (SELECT 1 FROM ${schema}.reports r
      WHERE (r.target_id = a.id OR r.reporter_id = a.id)
        AND (r.status = 'open' OR r.resolved_at IS NULL OR r.resolved_at >= now() - ($1::integer * interval '1 day')))
    AND NOT EXISTS (SELECT 1 FROM ${schema}.sanctions s
      WHERE s.account_id = a.id AND s.kind IN ('ban','mute','shadow') AND s.revoked_at IS NULL
        AND (s.until IS NULL OR s.until > now()))`;
}

export async function purgeTombstones(app) {
  const result = emptyCounts(), days = Number(app.config?.retention?.tombstoneDays);
  if (!Number.isInteger(days) || days <= 0 || days > 36500) return result;
  const schema = app.config?.db?.schema === 'game' ? 'game' : 'public';
  const condition = eligible(schema);
  let more;
  do {
    const batch = await app.db.tx(async q => {
      const counts = emptyCounts();
      // The parent lock blocks new referencing rows. SKIP LOCKED lets another process finish its own batch.
      const candidates = await q.query(`SELECT a.id FROM ${schema}.accounts a WHERE ${condition}
        ORDER BY a.deleted_at, a.id LIMIT ${BATCH_SIZE} FOR UPDATE OF a SKIP LOCKED`, [days]);
      counts.candidates = candidates.rows.length;
      for (const { id } of candidates.rows) {
        // Existing report/sanction updates need not lock their account FK. Lock these too, then recheck using a
        // fresh READ COMMITTED snapshot so a reopened report or extended sanction cannot be deleted underneath it.
        await q.query(`SELECT id FROM ${schema}.reports WHERE target_id=$1 OR reporter_id=$1 ORDER BY id FOR UPDATE`, [id]);
        await q.query(`SELECT id FROM ${schema}.sanctions WHERE account_id=$1 ORDER BY id FOR UPDATE`, [id]);
        if (!await q.one(`SELECT a.id FROM ${schema}.accounts a WHERE a.id=$2 AND ${condition}`, [days, id])) {
          counts.skippedHolds++;
          continue;
        }
        // Match migration 143: remove closed reports ABOUT this account, preserve reports it FILED.
        counts.reportsDeleted += (await q.query(`DELETE FROM ${schema}.reports WHERE target_id=$1 AND status<>'open'`, [id])).rowCount;
        // reporter_id has SET NULL in both schemas. Clear identifying fields too (public has no 143 trigger).
        counts.reportsDetached += (await q.query(`UPDATE ${schema}.reports
          SET reporter_id=NULL,reporter_name=NULL,reporter_ip=NULL WHERE reporter_id=$1`, [id])).rowCount;
        // Migration 196 deliberately keeps these anonymous audit rows. Count the detachments, then let the
        // account's FK SET NULL actions preserve both history and the erasure completion stamps.
        const detached = await q.one(`SELECT
          (SELECT count(*) FROM ${schema}.sanctions WHERE account_id=$1) AS sanctions,
          (SELECT count(*) FROM ${schema}.deletion_requests WHERE account_id=$1) AS requests`, [id]);
        counts.sanctionsDetached += Number(detached.sanctions);
        counts.deletionRequestsDetached += Number(detached.requests);
        // The schema owns the rest: CASCADE clears owned rows (including indirect/cross-schema children), while
        // SET NULL preserves another player's data. Never turn every account FK into a blanket DELETE.
        counts.purged += (await q.query(`DELETE FROM ${schema}.accounts WHERE id=$1`, [id])).rowCount;
      }
      return counts;
    });
    for (const key of Object.keys(result)) result[key] += batch[key];
    more = batch.candidates === BATCH_SIZE && batch.purged > 0;
  } while (more);
  app.log?.info?.('tombstone purge complete', result);
  return result;
}

export function register(app) {
  let running = null;
  const service = { run() {
    if (!running) running = purgeTombstones(app).finally(() => { running = null; });
    return running;
  } };
  app.provide('tombstonePurge', service);
  const scheduled = () => service.run().catch(() => {
    // PostgreSQL errors can contain account ids, names or row contents. Scheduled jobs log counts only.
    app.log?.error?.('tombstone purge failed', { failures: 1 });
  });
  app.bus.on('start', () => {
    if (!(app.config.retention?.tombstoneDays > 0)) return;
    app.timers.every(6 * 3600 * 1000, 'tombstone_purge', scheduled);
    return scheduled();
  });
}
