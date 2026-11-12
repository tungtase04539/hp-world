import { readStreetHelpSuccess } from '../street_help.js';

export const source = 'street_events';

export async function list(q, accountId, ctx) {
  const limit = ctx.limit ?? 128;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 128) throw new TypeError('npc_street_events_limit');
  // Refusals have no completion key; successes can use another request ID.
  // Exclude both before bounding the page so archived work cannot starve it.
  const rows = (await q.query(`SELECT h.help_id::text AS "completionId" FROM v2_street_help h
    WHERE h.account_id=$1 AND h.status='succeeded'
      AND h.completed_at IS NOT NULL AND h.proof_hash IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM v2_npc_rel_receipts r WHERE r.account_id=h.account_id AND
        (r.completion_key='street_events:'||h.help_id::text OR
         r.request_id=md5('npc-facts/1:'||h.account_id::text||':street_events:'||h.help_id::text)::uuid))
    ORDER BY h.help_id ASC LIMIT $2`, [accountId, limit])).rows;
  return rows.map(row => row.completionId);
}

export async function resolve(q, accountId, completionId, ctx) {
  const row = await readStreetHelpSuccess(q, accountId, completionId);
  if (!row || !ctx.records.some(record => record.id === row.leadNpcId)) return null;
  return { kind: 'event', npcId: row.leadNpcId, completionId: row.helpId };
}
