// social/emote.js — OWNER: D1-8. Cử chỉ + nhập vai phía máy chủ (DOT1_SPEC §2.8 "Cử chỉ", "Nhập vai"; WP D1-8).
//
// Three ACTION handlers (EMOTE 10, OUTFIT 24, PROP 25), the 10-minute RAM evidence ring read by chat.report through
// `app.has('emote')` (`recentFor`, D1-7 calls it) and `play()` — the no-gate broadcast D1-9 uses for the iced-tea
// "cheers" emote (22) when a tea invite is accepted.
//
// Everything is judged from the SERVER's entity state, never from the client's word:
//   • EMOTE id 0..24 only; the mode table (js/shared/emotes.js) decides; ≥ 1,5 s between accepted emotes; delivery to
//     every ACTIVE session within 40 m (sender included), blocks respected, a shadow-muted sender is the only
//     recipient of their own emotes (a plain mute never blocks an emote — emotes carry no text).
//   • A looping emote is remembered on the session; the server stops it (EVENT EMOTE [netId, 0]) when the avatar
//     moved > 0,5 m, changed mode, or stood within 1 m of a NON-friend continuously for > 10 s (§0.1 "Cử chỉ").
//   • OUTFIT/PROP ids 0..12 (0 is valid), one SHARED 2 s gate; EVENT LOOK goes to every active session within
//     AOI.RADIUS_MAX including the sender — blocks and shadow never hide a look (the bytes are on the avatar anyway).
//   • characters.rp_outfit / rp_prop are written at most once per 5 s per account (trailing timer) and once on session
//     end; b4/b7 of the appearance are overridden at admit from the stored ids (persist.loadPlayer does that before the
//     gateway copies the bytes into the entity — see the WP notes), so an old random byte never becomes a costume.
//
// Cost: one encode per broadcast, one AOI walk per call; no DB on the emote path (the evidence ring is RAM only).
import { Writer, encodeEvent } from '../../../js/shared/codec.js';
import { ACTION, ACTION_RESULT, EVENT } from '../../../js/shared/protocol.js';
import { AOI } from '../../../js/shared/constants.js';
import { EMOTE_RADIUS, EMOTE_MIN_GAP_MS, emoteById, emoteAllowed } from '../../../js/shared/emotes.js';
import { RP_MIN_GAP_MS, outfitById, propById, withRoleplay, roleplayOf } from '../../../js/shared/roleplay.js';
import { saveRoleplay } from '../game/persist.js';

const TRAIL_MS = 10 * 60_000;      // §0.1: the emote memory lasts 10 minutes
const TRAIL_MAX = 20_000;          // hard RAM cap (ring buffer; old entries are dropped lazily)
const TRAIL_KEEP = 40;             // recentFor returns at most this many items (context material)
const NEAR_M = 2;                  // "nearest other player within 2 m" recorded with an emote / a trail sample
const SAMPLE_GAP_MS = 5000;        // one ≤ 2 m trail sample per session per 5 s
const LOOP_NEAR_M = 1;             // a looping emote stops near a non-friend …
const LOOP_NEAR_MS = 10_000;       // … after 10 s of continuous proximity
const LOOP_MOVE_M2 = 0.25;         // 0,5 m squared
const PERSIST_DELAY_MS = 5000;     // trailing write: a change reaches characters.rp_* within 5 s
// Vòng sửa 1: after the server stops a loop next to a stranger, loops are refused (RATE) for 60 s while a non-friend is
// still within 1 m; re-sending / stop-and-restart at the same spot keeps the stranger clock; a 1 s timer sweep checks
// every running loop, so a client that sends no STATE (or a stranger who walks up) is still judged.
const LOOP_BLOCK_MS = 60_000;
const LOOP_SWEEP_MS = 1000;

const roundD = (d) => (typeof d === 'number' && Number.isFinite(d) ? Math.round(d * 10) / 10 : null);

export function createEmote({ app, social, log = null }) {
  const now = () => (typeof app.nowMs === 'function' ? app.nowMs() : Date.now());
  const w = new Writer(64);
  // Đợt 2: every radius walk below is scoped to the acting session's channel (session objects of old tests → 1).
  const chanOf = (s) => { const k = Number(s && s.channel); return Number.isInteger(k) && k >= 1 ? k : 1; };

  // ---- evidence ring (RAM only, §0.1 rule 11) ---------------------------------------------------------------------
  // Entries ascend by `at`. An emote entry is {at, accountId, x, z, emoteId, nearAccountId, d}; a "stays ≤ 2 m"
  // sample has no emoteId and no coordinates. recentFor() never exposes x/z or account ids to the owner's page.
  const ring = new Array(TRAIL_MAX);
  let ringHead = 0, ringLen = 0;

  function pushTrail(entry) {
    const cut = entry.at - TRAIL_MS;
    while (ringLen && ring[ringHead].at < cut) {
      ring[ringHead] = undefined;
      ringHead = (ringHead + 1) % TRAIL_MAX;
      ringLen--;
    }
    if (ringLen === TRAIL_MAX) {          // full: overwrite the oldest
      ring[ringHead] = undefined;
      ringHead = (ringHead + 1) % TRAIL_MAX;
      ringLen--;
    }
    ring[(ringHead + ringLen) % TRAIL_MAX] = entry;
    ringLen++;
  }

  // The emotes of `targetAccountId` in the window + the ≤ 2 m trail samples where `nearAccountId` was the neighbour.
  // Newest TRAIL_KEEP items, oldest first; d in metres rounded to 0,1 — never coordinates, never account ids.
  function recentFor(targetAccountId, nearAccountId, sinceMs) {
    if (!targetAccountId) return [];
    const since = Number(sinceMs);
    const cut = Number.isFinite(since) ? since : now() - TRAIL_MS;
    const out = [];
    for (let k = ringLen - 1; k >= 0 && out.length < TRAIL_KEEP; k--) {
      const e = ring[(ringHead + k) % TRAIL_MAX];
      if (!e) continue;
      if (e.at < cut) break;               // ascending: everything older is out of the window too
      if (e.accountId !== targetAccountId) continue;
      if (e.emoteId !== undefined) out.push({ at: e.at, emoteId: e.emoteId, d: roundD(e.d) });
      else if (nearAccountId && e.nearAccountId === nearAccountId) out.push({ at: e.at, d: roundD(e.d) });
    }
    out.reverse();                          // oldest first
    return out;
  }

  // ---- per-session state (kept ON the session object so nothing leaks after it is dropped) ------------------------
  function emoteState(s) {
    if (!s.emote) s.emote = { loopId: 0, loopX: 0, loopZ: 0, loopMode: -1, loopSince: 0, strangerSince: 0, lastAt: 0, loopEndAt: 0, loopBlockedUntil: 0 };
    return s.emote;
  }
  function roleplayState(s) {
    if (!s.rp) {
      const rp = roleplayOf(s.entity?.appearance);
      s.rp = { outfit: rp.outfit, prop: rp.prop, lastAt: 0, timer: null };
    }
    return s.rp;
  }

  // ---- delivery helpers -------------------------------------------------------------------------------------------
  function shadowOf(accountId) {
    try {
      const c = app.has('chat') ? app.get('chat') : null;
      if (!c || typeof c.sanctionOf !== 'function') return false;
      const san = c.sanctionOf(accountId);
      return !!san && san.shadow !== 0;
    } catch { return false; }
  }

  // One encode, one AOI walk (§0.1 ngân sách: ≤ 0,05 ms per emote). The sender is included so their own client and
  // the old clients' SFLAG.EMOTE path agree; blocks apply between different sessions; a shadow-muted sender reaches
  // only their own connection.
  function sendEmote(s, id) {
    const e = s.entity;
    if (!e) return;
    const bytes = encodeEvent(w, EVENT.EMOTE, [e.netId, id]);
    const shadow = shadowOf(s.accountId);
    social.sessionsNear(e.x, e.z, EMOTE_RADIUS, (r) => {
      if (r !== s) {
        if (shadow) return;
        if (social.blocked(s, r)) return;
      }
      social.send(r, bytes);
    }, chanOf(s));
  }

  // The nearest OTHER active session within `radius`, or null. {accountId, d}.
  function nearestOther(s, radius) {
    const e = s.entity;
    if (!e) return null;
    let best = null, best2 = radius * radius;
    social.sessionsNear(e.x, e.z, radius, (r) => {
      if (r === s || !r.entity) return;
      const dx = r.entity.x - e.x, dz = r.entity.z - e.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= best2) { best2 = d2; best = r; }
    }, chanOf(s));
    return best ? { accountId: best.accountId, d: Math.sqrt(best2) } : null;
  }

  // A friend check for the looping-emote safety rule. Missing service / a throwing one = stranger (fail closed).
  function isFriend(a, b) {
    if (!a || !b || a === b) return false;
    try {
      const f = app.has('friends') ? app.get('friends') : null;
      return !!(f && typeof f.fnoOf === 'function' && f.fnoOf(a, b) > 0);
    } catch { return false; }
  }

  // ---- emote state machine ----------------------------------------------------------------------------------------
  // A new accepted emote replaces any running loop (one-shots included). The evidence ring records the emote and the
  // nearest other player within 2 m (null when alone) — RAM only, never a DB row.
  const loopers = new Set();        // sessions with a loop running (the 1 s sweep walks only these)

  function strangerNear(s) {
    const e = s.entity;
    let stranger = false;
    social.sessionsNear(e.x, e.z, LOOP_NEAR_M, (r) => {
      if (r !== s && !isFriend(s.accountId, r.accountId)) stranger = true;
    }, chanOf(s));
    return stranger;
  }
  function endLoop(st, t) {
    if (st.loopId) st.loopEndAt = t;
    st.loopId = 0;
  }
  // §0.1: a loop running ≤ 1 m from a NON-friend for more than 10 s is stopped by the server (missing friends service
  // = stranger, fail closed); the stop opens a 60 s refusal window.
  function checkLoop(s, t) {
    const st = s.emote;
    if (!st || !st.loopId || !s.entity) { loopers.delete(s); return; }
    if (strangerNear(s)) {
      if (!st.strangerSince) st.strangerSince = t;
      else if (t - st.strangerSince > LOOP_NEAR_MS) { st.loopBlockedUntil = t + LOOP_BLOCK_MS; stopEmote(s); }
    } else st.strangerSince = 0;
  }

  function acceptEmote(s, id, t) {
    const e = s.entity;
    const st = emoteState(s);
    st.lastAt = t;
    const em = emoteById(id);
    if (em && em.loop) {
      // the stranger clock survives a re-send / stop-and-restart at the same spot within 10 s
      const dx = e.x - st.loopX, dz = e.z - st.loopZ;
      const same = st.strangerSince && dx * dx + dz * dz <= LOOP_MOVE_M2 && (st.loopId || t - (st.loopEndAt || 0) <= LOOP_NEAR_MS);
      st.loopId = id; st.loopX = e.x; st.loopZ = e.z; st.loopMode = e.mode; st.loopSince = t;
      if (!same) st.strangerSince = 0;
      loopers.add(s);
    } else {
      endLoop(st, t);
      loopers.delete(s);
    }
    const near = nearestOther(s, NEAR_M);
    pushTrail({
      at: t, accountId: s.accountId, x: e.x, z: e.z, emoteId: id,
      nearAccountId: near ? near.accountId : null, d: near ? near.d : null,
    });
    sendEmote(s, id);
  }

  function stopEmote(s) {
    const st = emoteState(s);
    endLoop(st, now());
    loopers.delete(s);
    sendEmote(s, 0);
  }

  // ACTION EMOTE arg: 0 stop / 1..24 play. Order: range → mode → 1,5 s gate → accept + broadcast.
  function onEmote(s, msg) {
    if (!s || !s.entity) return ACTION_RESULT.INVALID;
    const id = msg ? msg.arg : undefined;
    if (!Number.isInteger(id) || id < 0 || id > 24) return ACTION_RESULT.INVALID;
    const t = now();
    if (id === 0) { stopEmote(s); return ACTION_RESULT.OK; }          // stop: no mode check, no 1,5 s gate
    if (!emoteAllowed(id, s.entity.mode)) return ACTION_RESULT.INVALID;
    if (id === 22 && !nearestOther(s, NEAR_M)) return ACTION_RESULT.INVALID; // D11: tea cheers needs another avatar within 2 m
    const st = emoteState(s);
    if (t - (st.lastAt || 0) < EMOTE_MIN_GAP_MS) return ACTION_RESULT.RATE;
    const em = emoteById(id);
    if (em && em.loop && t < (st.loopBlockedUntil || 0) && strangerNear(s)) return ACTION_RESULT.RATE;
    acceptEmote(s, id, t);
    return ACTION_RESULT.OK;
  }

  // D1-9 calls this for the tea "cheers" emote: exactly an accepted EMOTE (40 m, blocks, shadow, evidence) but with
  // NO 1,5 s gate and NO mode check — the server (not the player) triggers it.
  function play(session, emoteId) {
    if (!session || !session.entity) return false;
    const id = Number(emoteId);
    if (!Number.isInteger(id) || id < 1 || id > 24) return false;
    acceptEmote(session, id, now());
    return true;
  }

  // ---- role play (outfit / held prop) -----------------------------------------------------------------------------
  function sendLook(s) {
    const e = s.entity;
    const b = e.appearance;
    const lo = (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) | 0;
    const hi = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) | 0;
    const bytes = encodeEvent(w, EVENT.LOOK, [e.netId, lo, hi]);
    social.sessionsNear(e.x, e.z, AOI.RADIUS_MAX, (r) => social.send(r, bytes), chanOf(s));
  }

  // Coalesced write: at most one UPDATE per 5 s per account. The first change schedules a trailing timer that carries
  // the NEWEST values; a change on a session that is ending is written by onLeave() and again on server stop.
  const pending = new Map();       // accountId → {outfit, prop}
  const writes = new Set();        // in-flight saveRoleplay promises
  const after = (ms, fn) => (app.timers && typeof app.timers.after === 'function' ? app.timers.after(ms, fn) : setTimeout(fn, ms));

  function flushAccount(accountId) {
    const v = pending.get(accountId);
    if (!v) return Promise.resolve(true);
    pending.delete(accountId);
    const p = Promise.resolve()
      .then(() => saveRoleplay(app.db, accountId, v.outfit, v.prop, v.revision))
      .then(() => true, (e) => {
        log?.warn?.('saveRoleplay failed', { accountId, err: e.message });
        if (!pending.has(accountId)) pending.set(accountId, v);   // retry on the next flush / server stop
        return false;
      });
    writes.add(p);
    p.then(() => writes.delete(p), () => writes.delete(p));
    return p;
  }

  function queuePersist(s, outfit, prop) {
    pending.set(s.accountId, { outfit, prop, revision: s.rpRevision ?? 0 });
    const rp = s.rp;
    if (!rp || rp.timer) return;     // a scheduled write will carry the newest values
    rp.timer = after(PERSIST_DELAY_MS, () => {
      if (s.rp) s.rp.timer = null;
      flushAccount(s.accountId);
    });
  }

  function onRoleplay(s, msg) {
    if (!s || !s.entity) return ACTION_RESULT.INVALID;
    const isOutfit = msg && msg.type === ACTION.OUTFIT;
    const id = msg ? msg.arg : undefined;
    if (isOutfit ? !outfitById(id) : !propById(id)) return ACTION_RESULT.INVALID;   // id 0 IS valid
    if (isOutfit && id >= 32) return ACTION_RESULT.DENIED; // Paid outfits use transactional economy API only.
    const rp = roleplayState(s);
    const t = now();
    if (t - (rp.lastAt || 0) < RP_MIN_GAP_MS) return ACTION_RESULT.RATE;            // one gate for both actions
    if (isOutfit && rp.outfit >= 32) return ACTION_RESULT.DENIED; // Unequip in wallet first.
    rp.lastAt = t;
    const outfit = isOutfit ? id : rp.outfit;
    const prop = isOutfit ? rp.prop : id;
    rp.outfit = outfit; rp.prop = prop;
    s.entity.appearance.set(withRoleplay(s.entity.appearance, outfit, prop));       // keep the other 6 bytes
    queuePersist(s, outfit, prop);
    sendLook(s);
    return ACTION_RESULT.OK;
  }

  // ---- lifecycle --------------------------------------------------------------------------------------------------
  // Fresh admit only: the entity already carries the bytes persist.loadPlayer built (b4/b7 from rp_outfit/rp_prop).
  // Belt and braces: an invalid b4/b7 left by anything else is zeroed here BEFORE the first keyframe. Takeover and
  // RESUME keep the live entity AND this session's state (the session object survives both).
  function onAdmit(s, info = {}) {
    if (!s || !s.entity) return;
    const e = s.entity;
    if (!info.resumed && !info.takeover) {
      const rp = roleplayOf(e.appearance);
      if (e.appearance[4] !== rp.outfit || e.appearance[7] !== rp.prop) {
        e.appearance.set(withRoleplay(e.appearance, rp.outfit, rp.prop));
      }
      s.rp = { outfit: rp.outfit, prop: rp.prop, lastAt: 0, timer: null };
      s.emote = { loopId: 0, loopX: 0, loopZ: 0, loopMode: -1, loopSince: 0, strangerSince: 0, lastAt: 0 };
      s.emoteSampleAt = 0;
    } else if (!s.rp) {
      const rp = roleplayOf(e.appearance);
      s.rp = { outfit: rp.outfit, prop: rp.prop, lastAt: 0, timer: null };
    }
  }

  // After every ACCEPTED STATE. Cheap early-outs first: no loop and a recent sample → one time check and a compare.
  function onState(s) {
    const t = now();
    const st = s.emote;
    if (st && st.loopId) {
      const e = s.entity;
      if (!e) return;
      const dx = e.x - st.loopX, dz = e.z - st.loopZ;
      if (dx * dx + dz * dz > LOOP_MOVE_M2 || e.mode !== st.loopMode) {
        stopEmote(s);                                        // moved > 0,5 m or changed mode
      } else checkLoop(s, t);
    }
    // "Stays ≤ 2 m around" trail: at most one sample per session per 5 s (this is the first thing every STATE pays).
    if (t - (s.emoteSampleAt || 0) < SAMPLE_GAP_MS) return;
    s.emoteSampleAt = t;
    const near = nearestOther(s, NEAR_M);
    if (near) pushTrail({ at: t, accountId: s.accountId, nearAccountId: near.accountId, d: near.d });
  }

  // Session ENDED for good (not a mere disconnect into limbo): write a pending wardrobe change right away.
  function onLeave(s) {
    if (!s) return;
    if (s.rp && s.rp.timer) {
      try { s.rp.timer(); } catch { /* already fired */ }
      s.rp.timer = null;
    }
    if (s.accountId) flushAccount(s.accountId);
    loopers.delete(s);
    s.emote = null;
    s.emoteSampleAt = 0;
  }

  // Shutdown: the trailing timer dies with the timer table, so flush everything still pending (DB is still open here).
  async function flushAll() {
    await Promise.all([...pending.keys()].map((id) => flushAccount(id)));
    await Promise.all([...writes]);
  }

  // The 1 s timer: judge every running loop even when its owner sends no STATE.
  function sweepLoops() {
    const t = now();
    for (const s of [...loopers]) {
      if (s.state !== 'active' || !s.entity) { loopers.delete(s); continue; }
      checkLoop(s, t);
    }
  }
  // After CAPS OK: the player's OWN look (b4/b7 restored from characters.rp_*) so the client shows the stored outfit
  // on its own avatar too (vòng sửa 1 — before, only OTHER players ever saw it after a reload).
  function lookSelf(s) {
    if (!s || !s.entity || !s.entity.appearance) return;
    const b = s.entity.appearance;
    const lo = (b[0] | (b[1] << 8) | (b[2] << 16) | (b[3] << 24)) | 0;
    const hi = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) | 0;
    social.send(s, encodeEvent(w, EVENT.LOOK, [s.entity.netId, lo, hi]));
  }

  // Đợt 2 D2-7: a channel change stops a looping emote (§3 D2-7 "dừng cử chỉ lặp"). Called while the session is still
  // on the OLD channel so the stop reaches the people who saw the loop.
  function stopLoop(s) {
    if (s && s.emote && s.emote.loopId) stopEmote(s);
  }

  return {
    committedOutfit(s, outfit, revision) {
      if (!s?.entity) return;
      if (Number(revision ?? 0) < Number(s.rpRevision ?? 0)) return;
      const rp = roleplayState(s);
      rp.outfit = outfit;
      s.rpRevision = Number(revision ?? s.rpRevision ?? 0);
      pending.delete(s.accountId);
      s.entity.appearance.set(withRoleplay(s.entity.appearance, outfit, rp.prop));
      sendLook(s);
    },
    recentFor,
    sweepLoops,
    lookSelf,
    play,
    stopLoop,
    handleEmote: onEmote,
    handleRoleplay: onRoleplay,
    onAdmit,
    onState,
    onLeave,
    flushAll,
  };
}

export function register(app, social) {
  const log = app.log && typeof app.log.child === 'function' ? app.log.child({ mod: 'emote' }) : (app.log || null);
  const svc = createEmote({ app, social, log });
  // chat.report resolves this through app.has('emote') — the name and both methods are the D1-7/D1-9 contract.
  app.provide('emote', svc);
  social.onAction(ACTION.EMOTE, (s, m) => svc.handleEmote(s, m));
  social.onAction(ACTION.OUTFIT, (s, m) => svc.handleRoleplay(s, m));
  social.onAction(ACTION.PROP, (s, m) => svc.handleRoleplay(s, m));
  social.onAdmit(svc.onAdmit);
  social.onState(svc.onState);
  social.onLeave(svc.onLeave);
  if (typeof social.onCaps === 'function') social.onCaps((s) => svc.lookSelf(s));
  if (app.bus && typeof app.bus.on === 'function') {
    app.bus.on('start', () => {
      if (app.timers && typeof app.timers.every === 'function') app.timers.every(LOOP_SWEEP_MS, 'emote_loop_sweep', () => svc.sweepLoops());
    });
    // D2-7: standing up / stopping a loop are part of a channel move, emitted while the entity is still in the old grid.
    app.bus.on('channel:before_move', ({ session } = {}) => { try { svc.stopLoop(session); } catch { /* never block a move */ } });
  }
  if (typeof app.onStop === 'function') app.onStop(() => svc.flushAll());
}
