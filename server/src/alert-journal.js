import path from 'node:path';
import crypto from 'node:crypto';
import { alertDefinition, safeNote } from './alert-catalog.js';
import { opsEvent, appendOpsEvent, readOpsEvents } from './ops-journal.js';
// SESS1: a stable event identity joins the request route, collector and durable spool.
export function deletionAlertId(id) {
  const hash = crypto.createHash('md5').update('delete_request:' + id).digest('hex');
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-${hash.slice(12,16)}-${hash.slice(16,20)}-${hash.slice(20)}`;
}
export const publicAlert = row => ({
  id: Number(row.id), kind: row.kind, severity: row.severity, text: row.text,
  suggestion: alertDefinition(row.kind)[2], at: row.last_at, firstAt: row.first_at, lastAt: row.last_at,
  repeatCount: Number(row.repeat_count), status: row.status, note: row.note,
  acknowledgedAt: row.acknowledged_at, acknowledgedBy: row.acknowledged_by,
  resolvedAt: row.resolved_at, resolvedBy: row.resolved_by, outageFrom: row.outage_from, outageTo: row.outage_to,
});
export function createAlertJournal({ db, config, log }) {
  const extra = config?.extra || {};
  const hostFile = config?.alertJournal?.opsLog || extra.OPS_ALERT_LOG || path.join(config?.dataDir || '.', 'ops-alerts.jsonl');
  // Legacy unit fixtures use env=test without an isolated data directory. Production always spools.
  const spool = db && (config?.alertJournal?.durableSpool ?? (config?.env !== 'test' || extra.ALERT_DURABLE_SPOOL === 'true'))
    ? path.join(config?.dataDir || '.', 'alert-spool.jsonl') : null;
  let queue = Promise.resolve();
  const serial = work => {
    const task = queue.then(work); queue = task.catch(() => {}); return task;
  };
  async function store(event) {
    const [severity, text] = alertDefinition(event.kind);
    // One row per kind/hour; repeated reports never create one row per player.
    // Recovered intervals have a distinct key so different outages stay distinguishable.
    const key = event.from ? `${event.kind}:${event.from}` : `${event.kind}:${event.at.slice(0, 13)}`;
    const fingerprint = crypto.createHash('sha256').update(key).digest('hex');
    return db.tx(async q => {
      const imported = await q.one('INSERT INTO admin_alert_sources(source_id) VALUES($1) ON CONFLICT DO NOTHING RETURNING source_id', [event.id]);
      if (!imported) return false;
      const row = await q.one(`INSERT INTO admin_alerts(fingerprint,kind,severity,text,first_at,last_at,outage_from,outage_to)
        VALUES($1,$2,$3,$4,$5,$5,$6,$7) ON CONFLICT(fingerprint) DO UPDATE SET
        first_at=LEAST(admin_alerts.first_at,EXCLUDED.first_at), last_at=GREATEST(admin_alerts.last_at,EXCLUDED.last_at),
        repeat_count=admin_alerts.repeat_count+1,
        status=CASE WHEN admin_alerts.status='resolved' THEN 'open' ELSE admin_alerts.status END,
        acknowledged_at=CASE WHEN admin_alerts.status='resolved' THEN NULL ELSE admin_alerts.acknowledged_at END,
        acknowledged_by=CASE WHEN admin_alerts.status='resolved' THEN NULL ELSE admin_alerts.acknowledged_by END,
        resolved_at=NULL,resolved_by=NULL RETURNING id`, [fingerprint, event.kind, severity, text, event.at, event.from, event.to]);
      await q.query('UPDATE admin_alert_sources SET alert_id=$2 WHERE source_id=$1', [event.id, row.id]);
      if (event.to && event.kind.endsWith('_recovered')) {
        await q.query('UPDATE admin_alerts SET outage_to=$1 WHERE kind=$2 AND outage_from=$3',
          [event.to, event.kind.replace('_recovered', '_down'), event.from]);
      }
      return true;
    });
  }
  const importFiles = async () => {
    if (!db) return;
    for (const file of [...new Set([hostFile, spool].filter(Boolean))]) {
      const events = readOpsEvents(file);
      if (!events.length) continue;
      const seen = new Set((await db.query('SELECT source_id FROM admin_alert_sources WHERE source_id=ANY($1::text[])', [events.map(x => x.id)])).rows.map(x => x.source_id));
      for (const event of events) if (!seen.has(event.id)) { await store(event); seen.add(event.id); }
    }
  };
  return {
    flush: () => queue,
    importEvents: () => serial(importFiles),
    async record(kind, at = Date.now(), eventId) {
      const event = opsEvent(kind, { at, ...(eventId ? { id: eventId } : {}) });
      if (spool) appendOpsEvent(spool, event);
      if (!db) return;
      try { return await serial(() => store(event)); }
      catch (e) { if (!spool) throw e; log?.warn('Alert saved to local spool; database unavailable'); }
    },
    async list({ severity, status, from, to, limit = 100, before } = {}) {
      if (!db) return { rows: [], counts: {}, nextBefore: null };
      return serial(async () => {
        await importFiles();
        const where = [], args = [];
        for (const [column, value] of [['severity', severity], ['status', status]]) if (value) { args.push(value); where.push(`${column}=$${args.length}`); }
        if (from) { args.push(from); where.push(`last_at >= $${args.length}::timestamptz`); }
        if (to) { args.push(to); where.push(`last_at < $${args.length}::timestamptz`); }
        if (before) { args.push(before); where.push(`id < $${args.length}::bigint`); }
        args.push(limit);
        const rows = (await db.query(`SELECT * FROM admin_alerts ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY id DESC LIMIT $${args.length}`, args)).rows;
        const counts = { info: 0, warning: 0, critical: 0 };
        for (const row of (await db.query("SELECT severity,count(*)::int AS n FROM admin_alerts WHERE status='open' GROUP BY severity")).rows) counts[row.severity] = row.n;
        return { rows: rows.map(publicAlert), counts, nextBefore: rows.length === limit ? rows.at(-1).id : null };
      });
    },
    async update(id, status, note, actor) {
      if (!db || !/^[1-9]\d{0,14}$/.test(String(id))) return null;
      return serial(async () => {
        const row = await db.tx(async q => {
          const updated = await q.one(`UPDATE admin_alerts SET status=$1,note=$2,
            acknowledged_at=CASE WHEN $1='open' THEN NULL ELSE COALESCE(acknowledged_at,now()) END,
            acknowledged_by=CASE WHEN $1='open' THEN NULL ELSE COALESCE(acknowledged_by,$3) END,
            resolved_at=CASE WHEN $1='resolved' THEN COALESCE(resolved_at,now()) ELSE NULL END,
            resolved_by=CASE WHEN $1='resolved' THEN COALESCE(resolved_by,$3) ELSE NULL END
            WHERE id=$4 RETURNING *`, [status, safeNote(note) || null, actor, id]);
          if (updated) await q.query('INSERT INTO admin_audit(actor,action,target,detail) VALUES($1,$2,$3,$4)',
            [actor, 'alert_' + status, String(id), JSON.stringify({ note: updated.note })]);
          return updated;
        });
        return row ? publicAlert(row) : null;
      });
    },
  };
}
