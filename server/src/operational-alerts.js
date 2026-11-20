import fs from 'node:fs/promises';
import { deletionAlertId } from './alert-journal.js'; // SESS1
// Read-only production collector, scheduled by alerts.register every minute.
// Individual failed probes cannot prevent the other categories from being sampled.
export function createOperationalCollector(app, { disk = () => fs.statfs(app.config.dataDir) } = {}) {
  let busy = false, lastErrors = 0;
  const send = kind => app.get('alerts').send(kind, '');
  const sum = value => Object.values(value || {}).reduce((a, b) => a + (Number(b) || 0), 0);
  return { async sample() {
    if (busy) return; busy = true;
    try {
      const db = app.db.background || app.db;
      try {
        const row = await db.one(`SELECT
          (SELECT count(*) FROM auth_deletions)+(SELECT count(*) FROM storage_deletions) AS pending,
          (SELECT count(*) FROM auth_deletions WHERE attempts>=5 OR created_at < now()-interval '5 minutes')+
          (SELECT count(*) FROM storage_deletions WHERE attempts>=5 OR created_at < now()-interval '5 minutes') AS stale,
          (SELECT count(*) FROM reports WHERE status='open') AS reports,
          (SELECT min(d.id) FROM deletion_requests d WHERE d.status='pending'
            AND NOT EXISTS (SELECT 1 FROM admin_alert_sources s WHERE s.source_id=md5('delete_request:'||d.id)::uuid::text)) AS deletion_id,
          (SELECT COALESCE(sum(bytes),0) FROM private_images)+(SELECT COALESCE(sum(bytes),0) FROM storage_deletions) AS storage_bytes,
          pg_database_size(current_database()) AS database_bytes`);
        if (Number(row.pending) >= 100 || Number(row.stale) > 0) await send('db');
        if (Number(row.reports) >= 10) await send('safety');
        if (row.deletion_id != null) await app.get('alerts').send('delete_request', '', { eventId: deletionAlertId(row.deletion_id) });
        const limit = Number(app.config.alertJournal?.storageMaxBytes) || 10 * 1024 ** 3;
        const dbLimit = Number(app.config.alertJournal?.dbMaxBytes) || 10 * 1024 ** 3;
        if (Number(row.storage_bytes) >= limit * 0.8 || Number(row.database_bytes) >= dbLimit * 0.8) await send('storage');
      } catch { await send('db'); }
      try {
        const d = await disk(), free = Number(d.bavail) * Number(d.bsize), total = Number(d.blocks) * Number(d.bsize);
        if (!total || free < 5 * 1024 ** 3 || free / total < 0.2) await send('disk');
      } catch { await send('disk'); }
      if (app.has('queue')) {
        const q = app.get('queue').stats();
        if (q.load + q.reserved >= q.capacity * 0.8 || q.queued >= 20) await send('capacity');
      }
      const m = app.metrics.snapshot();
      if (Number(m.sim_tick_ms?.p99) > 50 || sum(m.eventloop_delay_p99_ms) > 50) await send('latency');
      const errors = Object.entries(m).filter(([key]) => /(?:db_errors_total|http_.*_errors_total)$/.test(key)).reduce((n, [, v]) => n + sum(v), 0);
      if (errors - lastErrors >= 10) await send('errors'); lastErrors = errors;
      try {
        const gauges = [m.db_pool_waiting, m.db_pool_total, m.db_pool_max];
        if (gauges.every(gauge => gauge && typeof gauge === 'object' && !Array.isArray(gauge))) {
          for (const pool of ['game', 'background', 'public']) {
            const labels = `mode="pg",pool="${pool}"`;
            const [waiting, total, max] = gauges.map(gauge => Object.hasOwn(gauge, labels) ? gauge[labels] : undefined);
            if ([waiting, total, max].every(Number.isFinite) && waiting > 0 && max > 0 && total >= max) {
              await send('db_pool_saturated');
              break;
            }
          }
        }
      } catch { /* Malformed pool gauges cannot interrupt the other probes. */ }
      await app.get('alerts').ready();
    } finally { busy = false; }
  } };
}
