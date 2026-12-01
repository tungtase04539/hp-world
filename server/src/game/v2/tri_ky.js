import {triKyAwards} from '../../../../js/shared/v2/npc80/tri_ky.js';
import {grantTitle, listTitles} from './titles.js';
import {httpError} from '../../http/router.js';

/** The caller owns one account transaction. The account lock serializes reads;
 * NX172's entitlement primary key also arbitrates grants from other packages.
 * Relationship rows are read-only, including their counters and timestamps.
 */
export async function readTriKy(q, accountId) {
  if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [accountId])) throw httpError(403, 'not_eligible');
  const rows = (await q.query('SELECT npc_id,points FROM v2_npc_rel WHERE account_id=$1 ORDER BY npc_id', [accountId])).rows;
  const awards = triKyAwards(rows), held = new Set((await listTitles(q, accountId)).map(row => row.item_id));
  for (const titleId of awards) if (!held.has(titleId)) await grantTitle(q, accountId, titleId);
  return {titles: awards.map(titleId => ({npcId: 'npc.' + titleId.slice('title_tri_ky_'.length), titleId}))};
}
