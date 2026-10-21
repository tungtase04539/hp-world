// admin/erase.js — Đợt 0 D0-15S (DOT0_SPEC §3 D0-15): erase one account's personal data at the owner's click.
//
//   eraseAccount(app, accountId, { actor = 'owner' }) → {chatLog, playtimeDays, refreshTokens, identities, blocks,
//                                                       character, reportsAsReporter}   (rows deleted / updated)
//
// The order IS the correctness:
//   1. kick a live OR limbo session (SYS KICK(ACCOUNT_DELETED=9) + CLOSE.KICKED 4009, no limbo, no resume). Its final
//      persistence row (position + play time) is queued by the session manager.
//   2. chat.eraseAccount(): RAM lines of the account leave ring/byRef/pending BEFORE anything is written, so a line said
//      seconds before the erase can never reach chat_log afterwards.
//   3. await the writes already in flight (sessions.flush() chains after the kick's write; chat.flush() lands a batch
//      that had left `pending` before step 2) so the transaction below sees and removes them. A write error never
//      blocks the erase.
//   4. ONE db.tx: only personal data goes. NEVER `DELETE FROM accounts`: reports.target_id is ON DELETE CASCADE, so
//      deleting the row would also delete the reports OTHER players filed about this account (their safety record).
//      The account stays as a tombstone (status = 'deleted'), reports about it and sanctions are kept, reports it sent
//      lose the reporter's identity, and the deletion_requests row keeps only the tombstone id + timestamps.
// Idempotent: the second run deletes/updates nothing, touches no FK and answers the same counts (all zero).
import { KICK_REASON } from '../../../js/shared/protocol.js';

export async function eraseAccount(app, accountId, { actor = 'owner' } = {}) {
  const sessions = app.has('sessions') ? app.get('sessions') : null;
  const chat = app.has('chat') ? app.get('chat') : null;

  // 1) the player leaves the city now — live or waiting-to-resume, same path
  try { if (sessions) sessions.kick(accountId, KICK_REASON.ACCOUNT_DELETED); } catch { /* no live session */ }

  // 2) RAM first (see header)
  try { if (chat && typeof chat.eraseAccount === 'function') chat.eraseAccount(accountId); } catch { /* ignore */ }

  // 3) writes already in flight land BEFORE the transaction deletes/zeroes them
  try { if (sessions) await sessions.flush(); } catch { /* a failed write must not block the erase */ }
  try { if (chat) await chat.flush(); } catch { /* idem */ }

  // 4) one transaction, fixed statement order (social_blocks → chat_log → playtime_daily → refresh_tokens →
  //    identities → characters → reports as reporter → accounts tombstone → deletion_requests)
  return app.db.tx(async (q) => {
    const out = {};
    out.blocks = Number((await q.query('DELETE FROM social_blocks WHERE account_id = $1 OR target_id = $1', [accountId])).rowCount) || 0;
    out.chatLog = Number((await q.query('DELETE FROM chat_log WHERE account_id = $1', [accountId])).rowCount) || 0;
    out.playtimeDays = Number((await q.query('DELETE FROM playtime_daily WHERE account_id = $1', [accountId])).rowCount) || 0;
    out.refreshTokens = Number((await q.query('DELETE FROM refresh_tokens WHERE account_id = $1', [accountId])).rowCount) || 0;
    out.identities = Number((await q.query('DELETE FROM identities WHERE account_id = $1', [accountId])).rowCount) || 0;
    out.character = Number((await q.query('DELETE FROM characters WHERE account_id = $1', [accountId])).rowCount) || 0;
    // reports the account SENT about others are kept; only the reporter's identity is removed (context follows §0.1)
    out.reportsAsReporter = Number((await q.query(
      'UPDATE reports SET reporter_id = NULL, reporter_name = NULL, reporter_ip = NULL WHERE reporter_id = $1', [accountId])).rowCount) || 0;
    // tombstone + every personal column back to NULL/default. birth_year is NEVER written with a value (§0.7).
    await q.query(`UPDATE accounts SET status = 'deleted', deleted_at = COALESCE(deleted_at, now()), recovery_hash = NULL,
        age_band = NULL, age_set_at = NULL, last_seen = NULL, play_seconds = 0, invite_id = NULL, birth_year = NULL,
        verified_phone_at = NULL, locale = 'vi' WHERE id = $1`, [accountId]);
    await q.query(`UPDATE deletion_requests SET status = 'done', done_at = now(), done_by = $2
        WHERE account_id = $1 AND status = 'pending'`, [accountId, actor]);
    return out;
  });
}
