const validTitle = id => typeof id === 'string' && id.length <= 64 && /^title_[a-z0-9_]+$/.test(id);

/** The caller owns the transaction. The entitlement primary key arbitrates races. */
export async function grantTitle(q, accountId, titleId) {
  if (!validTitle(titleId)) throw new TypeError('invalid_title');
  const result = await q.query(`INSERT INTO account_entitlements(account_id,item_id,quantity)
    VALUES($1,$2,1) ON CONFLICT (account_id,item_id) DO NOTHING RETURNING item_id`, [accountId, titleId]);
  return {granted: result.rows.length > 0};
}

export async function listTitles(q, accountId) {
  // Escape the underscore: titlex_* is not a title entitlement.
  return (await q.query("SELECT item_id,quantity FROM account_entitlements WHERE account_id=$1 AND item_id LIKE 'title\\_%' ORDER BY item_id", [accountId])).rows;
}
