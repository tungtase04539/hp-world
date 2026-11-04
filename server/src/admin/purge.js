const BATCH_SIZE = 100;
const FIRST_MS = 60_000;
const INTERVAL_MS = 24 * 60 * 60 * 1000;

export async function purgeTombstones({ db, days, log }) {
  const counts = { accounts: 0, reports: 0, sanctions: 0, requests: 0 };
  if (!Number.isInteger(days) || days <= 0) return counts;
  const result = await db.tx(async (q) => {
    const candidates = (await q.query(`SELECT a.id FROM accounts a
      WHERE a.status = 'deleted' AND a.deleted_at < now() - $1 * interval '1 day'
        AND NOT EXISTS (SELECT 1 FROM reports r WHERE r.status = 'open' AND (r.target_id = a.id OR r.reporter_id = a.id))
        AND NOT EXISTS (SELECT 1 FROM sanctions s WHERE s.account_id = a.id AND s.kind IN ('mute','shadow','ban')
          AND s.revoked_at IS NULL AND (s.until IS NULL OR s.until > now()))
        AND NOT EXISTS (SELECT 1 FROM auth_deletions d WHERE d.account_id = a.id)
      ORDER BY a.deleted_at LIMIT $2 FOR UPDATE SKIP LOCKED`, [days, BATCH_SIZE])).rows;
    for (const candidate of candidates) {
      await q.query('SELECT id FROM reports WHERE target_id = $1 OR reporter_id = $1 ORDER BY id FOR UPDATE', [candidate.id]);
      await q.query('SELECT id FROM sanctions WHERE account_id = $1 ORDER BY id FOR UPDATE', [candidate.id]);
      const hold = await q.one(`SELECT EXISTS (
        SELECT 1 FROM reports WHERE status = 'open' AND (target_id = $1 OR reporter_id = $1)
      ) OR EXISTS (
        SELECT 1 FROM sanctions WHERE account_id = $1 AND kind IN ('mute','shadow','ban')
          AND revoked_at IS NULL AND (until IS NULL OR until > now())
      ) OR EXISTS (
        SELECT 1 FROM auth_deletions WHERE account_id = $1
      ) AS held`, [candidate.id]);
      if (hold.held) continue;
      const parties = (await q.query('SELECT id FROM game.party WHERE leader_id = $1 ORDER BY id FOR UPDATE', [candidate.id])).rows;
      await q.query('DELETE FROM game.party_invite WHERE from_id = $1 OR to_id = $1', [candidate.id]);
      for (const party of parties) {
        const successor = await q.one(`SELECT m.account_id FROM game.party_member m
          JOIN accounts a ON a.id = m.account_id
          WHERE m.party_id = $1 AND m.account_id <> $2 AND a.status <> 'deleted'
          ORDER BY m.joined_at, m.account_id LIMIT 1`, [party.id, candidate.id]);
        if (successor) await q.query('UPDATE game.party SET leader_id = $2 WHERE id = $1', [party.id, successor.account_id]);
        else await q.query('DELETE FROM game.party WHERE id = $1', [party.id]);
      }
      counts.sanctions += (await q.query('DELETE FROM sanctions WHERE account_id = $1', [candidate.id])).rowCount;
      counts.reports += (await q.query('DELETE FROM reports WHERE target_id = $1', [candidate.id])).rowCount;
      await q.query('UPDATE reports SET reporter_id = NULL WHERE reporter_id = $1', [candidate.id]);
      counts.requests += (await q.query('DELETE FROM deletion_requests WHERE account_id = $1', [candidate.id])).rowCount;
      counts.accounts += (await q.query(`DELETE FROM accounts WHERE id = $1 AND status = 'deleted'`, [candidate.id])).rowCount;
    }
    return counts;
  });
  log?.info('tombstone purge', result);
  return result;
}

export function registerPurge(app) {
  const days = app.config.retention?.tombstoneDays ?? 0;
  if (!days) return;
  const log = app.log.child({ mod: 'tombstone_purge' });
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try { await purgeTombstones({ db: app.db, days, log }); }
    catch { log.warn('tombstone purge failed', { failures: 1 }); }
    finally { running = false; }
  };
  app.bus.on('start', () => {
    app.timers.after(FIRST_MS, run);
    app.timers.every(INTERVAL_MS, 'tombstone_purge', run);
  });
}
