// Tombstone purge. Retention is deliberately disabled until the owner chooses a period.

const quote = (s) => `"${String(s).replaceAll('"', '""')}"`;

async function accountForeignKeys(q, schema) {
  const r = await q.query(`
    SELECT ns.nspname AS child_schema, child.relname AS child_table, att.attname AS child_column
      FROM pg_constraint c
      JOIN pg_class child ON child.oid = c.conrelid
      JOIN pg_namespace ns ON ns.oid = child.relnamespace
      JOIN pg_class parent ON parent.oid = c.confrelid
      JOIN pg_namespace pns ON pns.oid = parent.relnamespace
      JOIN LATERAL unnest(c.conkey) AS k(attnum) ON true
      JOIN pg_attribute att ON att.attrelid = child.oid AND att.attnum = k.attnum
     WHERE c.contype = 'f' AND pns.nspname = $1 AND parent.relname = 'accounts'
       AND NOT (ns.nspname = $1 AND child.relname = 'accounts')
     ORDER BY ns.nspname, child.relname, att.attname`, [schema]);
  return r.rows;
}

async function purgeOne(q, schema, id, fks) {
  const counts = { reports: 0, sanctions: 0, deletionRequests: 0, dependent: 0 };
  for (const [table, where, key] of [
    ['reports', '(target_id = $1 OR reporter_id = $1)', 'reports'],
    ['sanctions', 'account_id = $1', 'sanctions'],
    ['deletion_requests', 'account_id = $1', 'deletionRequests'],
  ]) {
    const r = await q.query(`DELETE FROM ${quote(schema)}.${quote(table)} WHERE ${where}`, [id]);
    counts[key] += Number(r.rowCount) || 0;
  }
  for (const fk of fks) {
    if (fk.child_table === 'reports' || fk.child_table === 'sanctions' || fk.child_table === 'deletion_requests') continue;
    const table = `${quote(fk.child_schema)}.${quote(fk.child_table)}`;
    const r = await q.query(`DELETE FROM ${table} WHERE ${quote(fk.child_column)} = $1`, [id]);
    counts.dependent += Number(r.rowCount) || 0;
  }
  const account = await q.query(`DELETE FROM ${quote(schema)}.${quote('accounts')} WHERE id = $1`, [id]);
  counts.dependent += Number(account.rowCount) || 0;
  return counts;
}

export async function purgeTombstones(app) {
  const days = Number(app.config?.retention?.tombstoneDays) || 0;
  if (days <= 0) return { candidates: 0, purged: 0, reports: 0, sanctions: 0, deletionRequests: 0, dependent: 0, skippedHolds: 0 };
  const schema = app.config?.db?.schema === 'game' ? 'game' : 'public';
  const result = { candidates: 0, purged: 0, reports: 0, sanctions: 0, deletionRequests: 0, dependent: 0, skippedHolds: 0 };
  await app.db.tx(async (q) => {
    const fks = await accountForeignKeys(q, schema);
    const candidates = await q.query(`
      SELECT a.id
        FROM ${quote(schema)}.${quote('accounts')} a
       WHERE a.status = 'deleted'
         AND a.deleted_at IS NOT NULL
         AND a.deleted_at < now() - ($1::integer * interval '1 day')
         AND NOT EXISTS (SELECT 1 FROM ${quote(schema)}.${quote('reports')} r WHERE r.target_id = a.id AND r.status = 'open')
         AND NOT EXISTS (SELECT 1 FROM ${quote(schema)}.${quote('sanctions')} s
                           WHERE s.account_id = a.id AND s.revoked_at IS NULL AND s.starts_at <= now()
                             AND (s.until IS NULL OR s.until > now()))`, [days]);
    result.candidates = candidates.rows.length;
    // Every candidate is rechecked under the account lock before its dependent rows are removed.
    for (const row of candidates.rows) {
      const locked = await q.one(`SELECT id FROM ${quote(schema)}.${quote('accounts')} WHERE id=$1 FOR UPDATE`, [row.id]);
      if (!locked) continue;
      const hold = await q.one(`SELECT 1 FROM ${quote(schema)}.${quote('reports')} WHERE target_id=$1 AND status='open'
        UNION ALL SELECT 1 FROM ${quote(schema)}.${quote('sanctions')}
          WHERE account_id=$1 AND revoked_at IS NULL AND starts_at <= now() AND (until IS NULL OR until > now()) LIMIT 1`, [row.id]);
      if (hold) { result.skippedHolds++; continue; }
      const out = await purgeOne(q, schema, row.id, fks);
      result.purged++;
      for (const k of ['reports', 'sanctions', 'deletionRequests', 'dependent']) result[k] += out[k];
    }
  });
  app.log?.info?.('tombstone purge complete', result);
  return result;
}

export function register(app) {
  const service = { run: () => purgeTombstones(app) };
  app.provide('tombstonePurge', service);
  app.bus.on('start', () => {
    if ((Number(app.config.retention?.tombstoneDays) || 0) <= 0) return;
    void service.run().catch((e) => app.log?.error?.('tombstone purge failed', { err: e }));
    app.timers.every(6 * 3600 * 1000, 'tombstone_purge', () => service.run());
  });
}
