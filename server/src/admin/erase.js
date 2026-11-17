// admin/erase.js — Đợt 0 D0-15S (DOT0_SPEC §3 D0-15): erase one account's personal data at the owner's click.
//
//   eraseAccount(app, accountId, { actor = 'owner' }) → {chatLog, playtimeDays, refreshTokens, identities, blocks,
//                                                       character, reportsAsReporter, contextRedacted, filterReportsCleared}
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
//      lose the reporter's identity, every CHAT LINE it wrote inside a report context is redacted to an anonymous
//      placeholder (D0-15: the child's own words must not survive inside the reports it sent or appears in), and the
//      filter's automatic reports about it are cleared. The deletion_requests row keeps only the tombstone id + stamps.
//      Đợt 1 (§0 luật 11, owner decision 3): an OPEN report about the account is a legal hold — the report (nickname +
//      context, filter reports included) and the chat_log rows it points at survive; a closed report is purged as above.
//   5. the anonymising statements run ONCE MORE in a short second transaction (a report INSERT that was in flight
//      during step 4 may have committed after it) and the account is kicked once more (a session that slipped into the
//      window between step 1 and the tombstone must leave too). Both are idempotent.
// Idempotent: the second run deletes/updates nothing, touches no FK and answers the same counts (all zero).
import { KICK_REASON } from '../../../js/shared/protocol.js';

// reports the account SENT about others are kept (their safety record for the OTHER player); the reporter's identity
// and everything it wrote in the snapshot context go. `who`, `ref`, `at`, `action`, `mark` stay so the evidence order
// of a report is unchanged.
const REPORTER_SQL = `UPDATE reports SET reporter_id = NULL, reporter_name = NULL, reporter_ip = NULL WHERE reporter_id = $1`;
const CONTEXT_SQL = `UPDATE reports r SET context = COALESCE((
    SELECT jsonb_agg(
      CASE WHEN e.value->>'accountId' = $1::text THEN
        (e.value - 'name' - 'accountId' - 'raw' - 'reasons')
          || jsonb_build_object('name', 'người chơi đã xoá', 'text', '[đã xoá]', 'erased', true)
      ELSE e.value END
      ORDER BY e.ordinality)
    FROM jsonb_array_elements(r.context) WITH ORDINALITY AS e(value, ordinality)
  ), '[]'::jsonb)
  WHERE r.target_id IS DISTINCT FROM $2::uuid
    AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.context) AS x(elem) WHERE x.elem->>'accountId' = $1::text)`;
// the filter's own reports are built from the account's blocked lines (address, school, phone, self-harm): those
// lines are the child's personal data, so the whole snapshot and the nickname go (D0-15 decision) — EXCEPT while the
// report is still OPEN: then it is evidence of a grooming attempt (e.g. a personal-info DM) and the legal hold of
// §0 luật 11 keeps it exactly as it is.
const FILTER_SQL = `UPDATE reports SET context = '[]'::jsonb, target_name = NULL, purged_at = COALESCE(purged_at, now())
  WHERE target_id = $1 AND source = 'filter' AND status <> 'open'
    AND (target_name IS NOT NULL OR context <> '[]'::jsonb OR purged_at IS NULL)`;
// the same hold covers the raw chat_log: a row the open report cites as its chat_ref, or that appears as a `ref` in
// its context snapshot, is kept; every other row of the account goes (§0 luật 11). `->>` keeps numeric refs comparable
// with the bigint column as text.
const CHATLOG_SQL = `DELETE FROM chat_log c WHERE c.account_id = $1 AND NOT EXISTS (
    SELECT 1 FROM reports r
    WHERE r.target_id = $1 AND r.status = 'open'
      AND (r.chat_ref = c.ref
        OR EXISTS (SELECT 1 FROM jsonb_array_elements(r.context) e WHERE e->>'ref' = c.ref::text)))`;

// The idempotent anonymising half of the erase; used by the main transaction and again right after it (in-flight rows).
async function anonymiseReports(q, accountId, out) {
  const rep = await q.query(REPORTER_SQL, [accountId]);
  const ctx = await q.query(CONTEXT_SQL, [accountId, accountId]);
  const fil = await q.query(FILTER_SQL, [accountId]);
  out.reportsAsReporter = (out.reportsAsReporter || 0) + (Number(rep.rowCount) || 0);
  out.contextRedacted = (out.contextRedacted || 0) + (Number(ctx.rowCount) || 0);
  out.filterReportsCleared = (out.filterReportsCleared || 0) + (Number(fil.rowCount) || 0);
  return out;
}

export async function eraseAccount(app, accountId, { actor = 'owner' } = {}) {
  if (app.has('demoFeedback')) await app.get('demoFeedback').erase(accountId);
  const sessions = app.has('sessions') ? app.get('sessions') : null;
  const chat = app.has('chat') ? app.get('chat') : null;

  // 1) the player leaves the city now — live or waiting-to-resume, same path
  try { if (sessions) sessions.kick(accountId, KICK_REASON.ACCOUNT_DELETED); } catch { /* no live session */ }

  // 2) RAM first (see header)
  try { if (chat && typeof chat.eraseAccount === 'function') chat.eraseAccount(accountId); } catch { /* ignore */ }

  // 3) writes already in flight land BEFORE the transaction deletes/zeroes them
  try { if (sessions) await sessions.flush(); } catch { /* a failed write must not block the erase */ }
  try { if (chat) await chat.flush(); } catch { /* idem */ }
  // Đợt 1 (spec §0 luật 11): the tombstone row stays, so FK CASCADE never fires — end every friendship through the
  // friends service first (both caches + EVENT FRIEND REMOVED to a live friend); the transaction below is the backstop.
  try {
    const fr = app.has('friends') ? app.get('friends') : null;
    if (fr) for (const f of await fr.list(accountId)) await fr.remove(accountId, f.friendId);
  } catch (e) { app.log?.warn?.('erase: friends cleanup failed', { err: e.message }); }

  // 4) one transaction, fixed statement order (social_blocks → chat_log → playtime_daily → refresh_tokens →
  //    identities → account_badges → characters → reports as reporter → filter reports → accounts tombstone →
  //    deletion_requests)
  const out = await app.db.tx(async (q) => {
    // Match LD-LIFE1 HTTP writers before taking account/FK locks.
    if(app.has('life'))await q.query('SELECT pg_advisory_xact_lock($1)',[72420160]);
    // Revoke the D9 projection in this transaction. Auth cascade must happen LAST,
    // through D14's durable outbox, after clubs/party/evidence have been cleaned.
    if (app.config?.db?.schema === 'game' && app.has('supabaseIdentity'))
      await app.get('supabaseIdentity').prepareErase(q,accountId);
    // D3 generation triggers update accounts after deleting projection rows.
    // Take the account lock first, matching quest/job writers, to avoid inversion.
    await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE', [accountId]);
    await q.query('DELETE FROM match4v4_profile WHERE account_id=$1',[accountId]);
    await q.query('DELETE FROM match4v4_praise WHERE from_account=$1 OR to_account=$1',[accountId]);
    await q.query('UPDATE match4v4_players SET account_id=NULL,net=\'{}\' WHERE account_id=$1',[accountId]);
    if (app.config?.db?.schema === 'game' || app.config?.storage?.driver === 'supabase') await q.query('DELETE FROM private_images WHERE account_id=$1', [accountId]);
    if(app.has('clubs'))await app.get('clubs').erase(q,accountId);
    if(app.has('life'))await app.get('life').erase(q,accountId);
    if(app.has('shuttle'))await app.get('shuttle').erase(q,accountId);
    if(app.has('homes'))await app.get('homes').erase(q,accountId);
    if(app.has('talents'))await app.get('talents').erase(q,accountId);
    const o = {};
    o.blocks = Number((await q.query('DELETE FROM social_blocks WHERE account_id = $1 OR target_id = $1', [accountId])).rowCount) || 0;
    o.chatLog = Number((await q.query(CHATLOG_SQL, [accountId])).rowCount) || 0;
    o.playtimeDays = Number((await q.query('DELETE FROM playtime_daily WHERE account_id = $1', [accountId])).rowCount) || 0;
    o.refreshTokens = Number((await q.query('DELETE FROM refresh_tokens WHERE account_id = $1', [accountId])).rowCount) || 0;
    o.identities = Number((await q.query('DELETE FROM identities WHERE account_id = $1', [accountId])).rowCount) || 0;
    // Đợt 2 D2-9 (§0.4): the tombstone row stays, so CASCADE never fires — account_badges is deleted by hand (the
    // answer shape is unchanged; badges are decoration, not an erase statistic).
    await q.query('DELETE FROM account_badges WHERE account_id = $1', [accountId]);
    // D11 rows are personal data. Tombstoning accounts does not fire FK cascades.
    await q.query('DELETE FROM game.party_chat WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.player_photo WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.profile WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.mail_receipt WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.platform_grant WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.push_subscription WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.settings WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.referral WHERE invitee_id=$1 OR inviter_id=$1', [accountId]);
    await q.query('DELETE FROM game.race_flag WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM game.party_reward WHERE account_id=$1', [accountId]);
    await q.query(`UPDATE game.party_reward_event e SET shares=(
      SELECT COALESCE(jsonb_agg(x.value ORDER BY x.ord),'[]'::jsonb)
      FROM jsonb_array_elements(e.shares) WITH ORDINALITY AS x(value,ord)
      WHERE x.value->>'id'<>$1::text)
      WHERE e.shares @> jsonb_build_array(jsonb_build_object('id',$1::text))`,[accountId]);
    await q.query(`UPDATE game.mail_campaign m SET audience=jsonb_set(audience,'{ids}',(
      SELECT COALESCE(jsonb_agg(x.value),'[]'::jsonb) FROM jsonb_array_elements(m.audience->'ids') x(value)
      WHERE x.value<>to_jsonb($1::text))) WHERE audience->>'kind'='accounts' AND audience->'ids' @> jsonb_build_array($1::text)`,[accountId]);
    await q.query('DELETE FROM game.party_invite WHERE from_id=$1 OR to_id=$1', [accountId]);
    const membership=await q.one('SELECT party_id FROM game.party_member WHERE account_id=$1', [accountId]);
    if (membership) {
      await q.query('DELETE FROM game.party_member WHERE account_id=$1', [accountId]);
      const successor=await q.one('SELECT account_id FROM game.party_member WHERE party_id=$1 ORDER BY joined_at LIMIT 1', [membership.party_id]);
      if (successor) await q.query('UPDATE game.party SET leader_id=$2 WHERE id=$1 AND leader_id=$3', [membership.party_id,successor.account_id,accountId]);
      else await q.query('DELETE FROM game.party WHERE id=$1', [membership.party_id]);
    }
    // Đợt 3: accounts keeps its tombstone, so FK CASCADE does not run. Every personal row is removed
    // here in the same transaction; economy_daily is anonymous and has no account identifier.
    await q.query('DELETE FROM quest_progress WHERE account_id = $1', [accountId]);
    await q.query('DELETE FROM job_contracts WHERE account_id = $1', [accountId]);
    await q.query('DELETE FROM job_levels WHERE account_id = $1', [accountId]);
    for (const table of ['economy_items','economy_vehicles','economy_wheels','economy_daily_free','economy_receipts','economy_spins','economy_titles']) await q.query(`DELETE FROM ${table} WHERE account_id=$1`, [accountId]);
    await q.query('DELETE FROM wallet_ledger WHERE account_id = $1', [accountId]);
    await q.query('DELETE FROM onboarding WHERE account_id = $1', [accountId]);
    await q.query('DELETE FROM passport_stamps WHERE account_id = $1', [accountId]);
    await q.query('DELETE FROM nq_flower_gifts WHERE account_id=$1', [accountId]);
    await q.query('DELETE FROM account_entitlements WHERE account_id = $1', [accountId]);
    o.character = Number((await q.query('DELETE FROM characters WHERE account_id = $1', [accountId])).rowCount) || 0;
    // Đợt 1: friendships, hand-over codes, meet links (not counted — the erase answer shape is fixed)
    await q.query('DELETE FROM friends WHERE account_id = $1 OR friend_id = $1', [accountId]);
    await q.query('DELETE FROM friend_codes WHERE account_id = $1', [accountId]);
    await q.query('UPDATE friend_codes SET used_by = NULL WHERE used_by = $1', [accountId]);
    await q.query('DELETE FROM meet_links WHERE account_id = $1', [accountId]);
    // reports the account sent about others are kept; the reporter's identity (and its chat lines in every report
    // snapshot that is not ABOUT the account itself) is removed here
    await anonymiseReports(q, accountId, o);
    // tombstone + every personal column back to NULL/default. birth_year is NEVER written with a value (§0.7).
    await q.query(`UPDATE accounts SET status = 'deleted', deleted_at = COALESCE(deleted_at, now()), recovery_hash = NULL,
        age_band = NULL, age_set_at = NULL, last_seen = NULL, play_seconds = 0, invite_id = NULL, birth_year = NULL,
        verified_phone_at = NULL, locale = 'vi', google_linked_at = NULL, trust_since = NULL, trust_cap = NULL, trust_l1_at = NULL, trust_l2_at = NULL, trust_free_at = NULL,
        idle_seconds = 0, last_play_at = NULL, friend_seq = 0, show_area = true, show_online = true, tea_invites = true,
        badges_imported_at = NULL WHERE id = $1`, [accountId]);
    if (app.config?.db?.schema === 'game') await q.query('INSERT INTO auth_deletions(account_id) VALUES($1) ON CONFLICT DO NOTHING',[accountId]);
    if (app.has('anticheat')) await app.get('anticheat').erase(q, accountId);
    await q.query(`UPDATE deletion_requests SET status = 'done', done_at = now(), done_by = $2
        WHERE account_id = $1 AND status = 'pending'`, [accountId, actor]);
    return o;
  });

  // 5) an in-flight report may have committed between the statement above and COMMIT: run the anonymising statements
  //    once more (all idempotent) and kick again (a session may have joined while the tombstone was being written).
  try { await app.db.tx((q) => anonymiseReports(q, accountId, out)); } catch (e) { app.log?.warn?.('erase second pass failed', { err: e.message }); }
  try { if (sessions) sessions.kick(accountId, KICK_REASON.ACCOUNT_DELETED); } catch { /* already gone */ }
  if (app.has('demoFeedback')) {
    await app.get('demoFeedback').erase(accountId);
    await app.db.query('DELETE FROM demo_consent WHERE account_id=$1',[accountId]);
  }
  try { app.bus?.emit?.('account:deleted', { accountId }); } catch { /* a listener error never fails the erase */ }
  if (app.config?.db?.schema !== 'game' && app.has('supabaseIdentity')) await app.get('supabaseIdentity').erase(accountId);
  return out;
}
