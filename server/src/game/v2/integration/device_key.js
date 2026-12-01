// Use shop4's latest non-revoked refresh-token device, with its SHA-256 key.
// Both Postgres and PGlite provide sha256(bytea); raw device IDs stay in SQL.
export async function readDeviceKey(q, accountId) {
  const row = await q.one(`SELECT CASE WHEN device_id <> ''
    THEN encode(sha256(convert_to(device_id, 'UTF8')), 'hex') END AS device_key
    FROM refresh_tokens WHERE account_id=$1 AND revoked_at IS NULL
    ORDER BY created_at DESC LIMIT 1`, [accountId]);
  return row?.device_key ?? null;
}
