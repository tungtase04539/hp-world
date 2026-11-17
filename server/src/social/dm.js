// social/dm.js — OWNER: D1-12. Tin riêng (DOT1_SPEC §0.1 "Tin riêng (DM)", §2.8 "Kênh DM").
//
// The SERVER is the referee: a private message is only delivered when the friendship still exists in the RAM cache
// (friends.byFno/fnoOf — a block removes the friendship, so a blocked pair reads 0 at once), both accounts still hold
// level ≥ 1 on the CURRENT data, the friend's connection completed the CAPS handshake and the friend did not hide
// their online state. Free text is a second, narrower gate: the sender needs caps.freeDm AND the pair must be on the
// same side of 18 (canFreeDm) — an 18+ ↔ under-18 pair is always preset phrases only, even when the friendship came
// from a hand-over code (§0.1).
//
// Delivery is deliberately NOT the D1-7 default: a DM has two different S2C lines with two different `from` values —
// the recipient reads channel DM (3) with the fno THEY use for the sender, the sender reads a copy on DM_SELF (5) with
// the fno the sender uses for the recipient. A shadow-muted sender only ever gets that self copy (§2.8). Channel 3/5
// never reaches a connection without CAPS, so a takeover by an old client makes the line OFFLINE rather than leaking
// a private message into whatever UI that client draws (§0.5).
//
// Nothing is stored here: the line lives in chat_log through chat.handle (channel 3, to_account, x = z = NULL — §0.1
// rule 11) and the report evidence path is D1-7's (chat.report with targetNetId 0 + chatRef).
import { Writer, encodeChatS } from '../../../js/shared/codec.js';
import { ACTION, ACTION_RESULT, CHANNEL, CHAT_CODE } from '../../../js/shared/protocol.js';
import { canDm, canFreeDm } from '../../../js/shared/trust.js';
import { presetId } from '../../../js/shared/quickchat.js';

const MAX_FNO = 65535;

export function register(app, social) {
  const log = app.log.child({ mod: 'dm' });
  const w = new Writer(1024);                 // one Writer per module: encode → send → re-encode (§ codec)

  const friendsSvc = () => (app.has('friends') ? app.get('friends') : null);
  const trustSvc = () => (app.has('trust') ? app.get('trust') : null);
  const chatSvc = () => (app.has('chat') ? app.get('chat') : null);

  // A missing trust object = level 0 = closed. The band always comes from the session (read from the DB at admit).
  const levelOf = (s) => {
    const n = Number(s && s.trust && s.trust.level);
    return Number.isFinite(n) && n > 0 ? n : 0;
  };
  const capOn = (s, name) => !!(s && s.trust && s.trust.caps && s.trust.caps[name] === true);
  const bandOf = (s) => (s ? s.ageBand ?? null : null);
  const fnoOr0 = (friends, accountId, friendId) => {
    try { return Number(friends.fnoOf(accountId, friendId)) || 0; } catch { return 0; }
  };

  // ---- ACTION DM_OPEN (target = fno of MY friend list) --------------------------------------------------------------
  // Only answers "is this fno one of my friends" — never the friend's online state or age (§2.8). The chosen account
  // is kept ON the session object (s.dmTo) and re-checked on every line, so a removal/block applies immediately.
  social.onAction(ACTION.DM_OPEN, (s, msg) => {
    if (!s || s.state === 'closed') return ACTION_RESULT.INVALID;
    // Opus: §0.1 "Công tắc từng tính năng" — SOCIAL_DM tắt → ACTION tương ứng (DM_OPEN) trả DENIED.
    const trust = trustSvc();
    if (!trust || typeof trust.switch !== 'function' || trust.switch('dm') !== true) return ACTION_RESULT.DENIED;
    const friends = friendsSvc();
    if (!friends || typeof friends.byFno !== 'function') return ACTION_RESULT.INVALID;
    const fno = Number(msg && msg.target);
    if (!Number.isInteger(fno) || fno < 1 || fno > MAX_FNO) return ACTION_RESULT.INVALID;
    const f = friends.byFno(s.accountId, fno);
    if (!f || !f.friendId || f.friendId === s.accountId) return ACTION_RESULT.INVALID;
    s.dmTo = f.friendId;
    return ACTION_RESULT.OK;
  });

  // ---- CHANNEL.DM route (§2.8 order: switch → friend → online → canDm → free text) ----------------------------------
  const dmRoute = {
    route(s, { isPreset } = {}) {
      // 1) the owner's per-feature switch; a missing/broken trust service = off (fail closed).
      const trust = trustSvc();
      if (!trust || typeof trust.switch !== 'function' || trust.switch('dm') !== true) {
        return { ok: false, code: CHAT_CODE.CHANNEL };
      }
      // 2) a friend must have been picked with DM_OPEN AND the friendship must still exist (block → removed).
      const friends = friendsSvc();
      const to = s && s.dmTo;
      if (!friends || !to || typeof friends.fnoOf !== 'function') return { ok: false, code: CHAT_CODE.NOT_FRIEND };
      const fno = fnoOr0(friends, s.accountId, to);
      if (!fno) return { ok: false, code: CHAT_CODE.NOT_FRIEND };
      // session objects (not ids) so the in-RAM block sets count too — a block whose DB write failed or is still in
      // flight lives only there (vòng sửa 1)
      const r = social.sessionOf(to);
      if (social.blocked(s, r || to)) return { ok: false, code: CHAT_CODE.NOT_FRIEND };
      // 3) the recipient must be online in a real session, on a CAPS connection, and not hiding their online state.
      if (!r || !social.capsOn(r)) return { ok: false, code: CHAT_CODE.OFFLINE };
      // The reverse friend cache is loaded on admit; an offline friend still answers OFFLINE.
      if (!fnoOr0(friends, to, s.accountId)) return { ok: false, code: CHAT_CODE.NOT_FRIEND };
      let prefs = null;
      try { prefs = friends.prefsOf(to); } catch { prefs = null; }
      if (!prefs || prefs.showOnline !== true) return { ok: false, code: CHAT_CODE.OFFLINE };
      if (r.inMatch4v4) return { ok: false, code: CHAT_CODE.CHANNEL };
      // 4) BOTH sides on the current data (§2.8: a sanction or a lower age band applies at the next line). The trust
      //    service evaluates from its cached inputs and emits EVENT TRUST only when something changed.
      if (typeof trust.evaluate === 'function') {
        try { trust.evaluate(s); trust.evaluate(r); } catch (e) { log.warn('dm: re-evaluating trust failed', { err: e.message }); }
      }
      // A sanction on the FRIEND that landed between the trust refresh and this line still bites at once: an active
      // mute/shadow means their level is 0 (not "clean"), so the pair may not talk. The sender is not extra-checked
      // here: the trust ladder above already drops a sanctioned sender (→ DM_DENIED), and chat.handle keeps its own
      // visible MUTED gate for a mute (§2.8).
      const chat = chatSvc();
      if (chat && typeof chat.sanctionOf === 'function') {
        let sn = null;
        try { sn = chat.sanctionOf(to); } catch { sn = null; }
        if (sn && (sn.mute !== 0 || sn.shadow !== 0)) return { ok: false, code: CHAT_CODE.DM_DENIED };
      }
      const via = (friends.byFno(s.accountId, fno) || {}).via;
      if (!capOn(s, 'dm') || !canDm({ band: bandOf(s), level: levelOf(s) }, { band: bandOf(r), level: levelOf(r) }, via)) {
        return { ok: false, code: CHAT_CODE.DM_DENIED };
      }
      // 5) free text needs the sender's own free-DM grant; 6) and the pair must be on the same side of 18.
      if (isPreset !== true) {
        if (!capOn(s, 'freeDm')) return { ok: false, code: CHAT_CODE.PRESET_ONLY };
        if (!canFreeDm(bandOf(s), bandOf(r))) return { ok: false, code: CHAT_CODE.DM_DENIED };
      }
      return { ok: true, to, recipients: [r, s], ctx: { toAccount: to, x: null, z: null } };
    },

    // Two different lines with two different `from` values (§2.8). Runs after an await, so everything is re-resolved:
    // the recipient may be gone, blocked, out of CAPS, or no longer a friend by now.
    deliver(s, rt, { text, shadow, ref } = {}) {
      const friends = friendsSvc();
      const to = (rt && rt.to) || (s && s.dmTo);
      if (!s || s.inMatch4v4 || !to || !friends || typeof friends.fnoOf !== 'function' || s.state !== 'active' || !s.conn || !social.capsOn(s)) return 0;
      const msgRef = Number(ref) >>> 0;
      const out = typeof text === 'string' ? text : String(text ?? '');
      // No copy may escape from a stale route across the chat.handle await.
      // Reuse the live route gates before emitting even DM_SELF (activity privacy).
      if (s.state !== 'active' || !social.capsOn(s) || s.dmTo !== to) return 0;
      const fresh = dmRoute.route(s, { isPreset: presetId(out) > 0 });
      if (!fresh.ok || fresh.to !== to) return 0;
      const recipient = social.sessionOf(to);
      if (!recipient || recipient.state !== 'active') return 0;
      if (presetId(out) === 0 && !capOn(recipient, 'readFree')) return 0;
      let n = 0;
      // The sender's own copy (channel 5). from = the fno I use for the recipient; no fno (friendship gone) = silence.
      const selfFno = fnoOr0(friends, s.accountId, to);
      if (selfFno && social.capsOn(s)) {
        social.send(s, encodeChatS(w, selfFno, CHANNEL.DM_SELF, msgRef, out));
        n++;
      }
      if (shadow) return n;                      // shadow-muted: the friend must never see the line
      // The recipient's copy (channel 3): re-check the session, CAPS, both block directions and the free-text filter.
      const r = social.sessionOf(to);
      if (!r || !social.capsOn(r)) return n;
      if (social.blocked(s, r)) return n;
      const isPreset = presetId(out) > 0;
      if (!isPreset && !(r.trust && r.trust.caps && r.trust.caps.readFree === true)) return n;
      const back = fnoOr0(friends, to, s.accountId);
      if (!back) return n;
      social.send(r, encodeChatS(w, back, CHANNEL.DM, msgRef, out));
      n++;
      return n;
    },
  };
  social.onChannel(CHANNEL.DM, dmRoute);
}
