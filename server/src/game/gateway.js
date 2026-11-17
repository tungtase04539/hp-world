import { validatedN1Flags } from '../../../js/shared/n1.js';
import { vnHour } from '../../../js/game_time.js';
// game/gateway.js — OWNER: S2. WebSocket endpoint /play (ARCH §6.2, SPEC §3.1):
//   open → (≤ 10 s) HELLO{ticket | resumeToken} → one session per account (the old socket gets SYSTEM
//   DUPLICATE_SESSION + close 4002) → WELCOME + WORLD → READY → snapshots start with a keyframe.
//   Resume within 60 s (HELLO_FLAG.RESUME + the 16-byte token from WELCOME): same netId/state, SYSTEM RESUMED, keyframe
//   immediately (no READY needed). Proto mismatch → SYSTEM RELOAD + close 4004. Bad / expired / replayed ticket →
//   SYSTEM AUTH_FAILED(reason) + close 4001. Banned → SYSTEM BANNED + close 4003.
//   Đợt 0: the age band and the daily play-time budget are read from the DB row (never the ticket/JWT): 'u12' (a
//   ticket asked before the account lowered itself) → SYSTEM KICK(ADMIN) + close 4009; over the daily limit →
//   SYSTEM KICK(PLAYTIME) + close 4009, no session created. The live session stores the band in s.ageBand, which
//   game/playtime.js re-reads every second (a lowering applies at once). R-1: after the last await before the
//   takeover/create branch the account is read ONE more time — an erase or age change committed meanwhile answers
//   SYSTEM KICK(ACCOUNT_DELETED)/KICK(ADMIN) + 4009 instead of starting a session from stale data.
//   D0-5: the session's chat mode ('preset' | 'free') is computed at admit from the DB (band, accounts.created_at,
//   play_seconds, newest un-revoked mute/shadow/ban) with the shared chatModeFor(); EVENT CHAT_MODE goes out once
//   after READY / RESUMED and again whenever it changes (each chat line, a 10 s sweep, the sanction and age buses).
//   STATE → validation (game/validate.js) → accepted pose / CORRECT / kick. ACTION: MOUNT/DISMOUNT/CALL_MOTO/
//   BLOCK_PLAYER/UNBLOCK_PLAYER/EMOTE (EVENT ACTION_RESULT [reqId, ACTION_RESULT]). CHAT → chat.handle() → SAY within
//   40 m (shadow-mute → sender only; recipients' block lists respected). REPORT → chat.report(). PING → PONG.
//   Per-session token buckets (RATE); 10 malformed messages → close 1008; sustained rate abuse → close 4006.
//   Per-IP: new connections and pre-HELLO sockets are capped leniently (CGNAT); loopback/private IPs are exempt.
//
// Service 'gateway' (tests / bench): { handlers: {open, message, close}, stats() }
import { Writer, decodeC2S, encodePong, encodeSystem, encodeWelcome, encodeWorld, encodeCorrect, encodeEvent, encodeChatS } from '../../../js/shared/codec.js';
import { C2S, SYS, CLOSE, OP_NAMES, PROTO_VERSION, HELLO_FLAG, AUTH_REASON, KICK_REASON, CORRECT_REASON, ACTION, EVENT, CHAT_CODE, REPORT_CODE, CHANNEL, ACTION_RESULT, SANCTION_KIND, CHAT_MODE, CAPS, CHANNEL_REASON } from '../../../js/shared/protocol.js';
import { RATE, NET, CHAT, MODE, LAND_H, SFLAG, vmodeOf, seatFlags } from '../../../js/shared/constants.js';
import { vmaxOf, clampY, isMountedMode, landOk, inStandZone } from '../../../js/shared/move.js';
import { TokenBucket, isExemptIp, ipKey } from './ratelimit.js';
import { vehicleAllowed, MV_NAMES, VAL } from './validate.js';
import { loadPlayer } from './persist.js';
import { chooseQuest3Spawn } from './spawn.js';
import { registerChannels } from './channels.js';
import { performTutorial3 } from './tutorial3_world.js';
import { createQuest3Store } from './quest3_store.js';
import { createTutorial3Ride } from './tutorial3_ride.js';
import { canPlay, chatModeFor } from '../../../js/shared/safety.js';
import { presetId } from '../../../js/shared/quickchat.js';
import { followVerdict } from '../../../js/shared/channels.js';
import { parseBool } from './v2/registry.js';
import { V2_PUSH_EVENT } from '../../../js/shared/v2/push_wire.js';
const ACTION_NAMES = Object.fromEntries(Object.entries(ACTION).map(([name, value]) => [value, name.toLowerCase()]));

// EVENT ACTION_RESULT args[1] — the constant lives in js/shared/protocol.js since the integration (re-exported here)
export { ACTION_RESULT };
export const GW = Object.freeze({
  PRE_AUTH_PER_IP: 64,          // sockets that have not sent HELLO yet, per IP (exempt: loopback/private)
  PRE_AUTH_TOTAL: 5000,
  READY_TIMEOUT_MS: 180000,     // WELCOME → READY (world build on a slow phone takes 17–35 s)
  PRE_AUTH_PINGS: 3000,         // PINGs allowed before HELLO (then close 1008)
  BAN_FOREVER: 0xffffffff,
  CHAT_SUPPORT_PER_S: 1 / 5,
  CHAT_SUPPORT_BURST: 2,
});

export function register(app) {
  const log = app.log.child({ mod: 'gateway' });
  const { config, metrics } = app;
  const v2Enabled = (config.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) === true;
  const canAdmitBand = band => canPlay(band) && (!config.demo?.public || ['16-17', '18+'].includes(band));
  // Đợt 2 D2-7: the 'channels' service lives here (this module owns the connection lifecycle that assigns channels);
  // main.js keeps its fixed feature list, so the service is created from this register().
  registerChannels(app);
  const channelsSvc = () => (app.has('channels') ? app.get('channels') : null);
  const w = new Writer(2048);
  const pool = {};
  const pending = new Set();
  const preAuthByIp = new Map();
  let msgRef = (Math.random() * 1e6) >>> 0;

  const msgIn = metrics.counter('ws_play_messages_in_total', 'messages received on /play');
  const bytesIn = metrics.counter('ws_play_bytes_in_total', 'bytes received on /play');
  const bytesOut = metrics.counter('ws_play_bytes_out_total', 'bytes sent on /play');
  const decErr = metrics.counter('ws_play_decode_errors_total', 'malformed messages on /play');
  const mHello = metrics.counter('hello_total', 'HELLO results');
  const mViol = metrics.counter('violations_total', 'movement violations by reason');
  const mCorrect = metrics.counter('corrections_total', 'CORRECT messages by reason');
  const mKick = metrics.counter('kicks_total', 'sessions kicked by reason');
  const mRate = metrics.counter('rate_dropped_total', 'messages dropped by per-session rate limits');
  const mChat = metrics.counter('chat_delivered_total', 'SAY chat deliveries (recipients)');
  const mYClamp = metrics.counter('y_clamped_total', 'accepted STATEs whose height was clamped (hover / sink)');

  let S, V, Q, R, T, W;   // services, resolved on 'start' (registered after this module or before)
  const resolve = () => {
    S = app.get('sessions'); V = app.get('validate'); Q = app.get('queue'); R = app.get('resume'); T = app.get('tickets'); W = app.get('worldclock');
  };
  const chat = () => app.get('chat');
  // D1-7: every social use is guarded — a trimmed feature list (unit tests) has no 'social' service.
  const social = () => (app.has('social') ? app.get('social') : null);
  const questWorld = () => app.has('quest3World') ? app.get('quest3World') : null;
  const questEnabled = () => config.quest3?.enabled === true && app.has('quest3');
  const ridingTutorial = s => app.has('tutorial3Ride') && app.get('tutorial3Ride').active(s);
  // A live session and the validated world service are the only sources of quest facts.
  // Missing map/action adapters fail closed until the D3-10 integration supplies them.
  app.provide('quest3Authority', {
    async context(accountId, opts) {
      const s = S?.byAccount.get(accountId);
      if (!s || s.state !== 'active' || !s.entity || !s.conn) return null;
      const blocked = app.has('playtime') ? await app.get('playtime').blocked(accountId, s.ageBand) : { blocked: false };
      const world = questWorld();
      const facts = world?.verifiedContext?.(s) ?? {};
      return { canPlay: !blocked.blocked, dailyLimitReached: blocked.blocked, age: s.ageBand,
        sessionId: s.id, gameHour: W?.activityHour ? W.activityHour(now()) : vnHour(now()), position: { x: s.entity.x, z: s.entity.z },
        accountCreatedAt: s.accountCreatedMs || now(), jobIdleMs: now() - (s.questJobActionAt ?? 0) < 5000 ? s.questJobIdleMs : now() - s.lastActiveMs,
        cameraYaw: facts.cameraYaw,
        vehicle: s.entity.mode, orders: facts.orders, pickups: facts.pickups,
        nextCheckpoint: facts.nextCheckpoint, dialogueNode: facts.dialogueNode,
        venues: await (await import('./v2/venues.js')).readVenues(opts?.q ?? app.db, accountId),
        questSupported: q => world?.supportsQuest?.(q) === true,
        features: { QUEST3_ENABLED: true, QUEST3_XE2_BIKE_SEAT_READY: config.quest3?.xe2BikeSeatReady === true,
          QUEST3_XE2_CAR_SEAT_READY: config.quest3?.xe2CarSeatReady === true, QUEST3_DOSON_READY: config.quest3?.dosonReady === true },
        perform: async (intent, tutorial, story) => ridingTutorial(s) ? null : intent.kind === 'tutorial' ? performTutorial3(s, intent, tutorial, world, now(), {
          seated: !!s.bench, emoting: !!s.emote?.lastAt && now() - s.emote.lastAt < 5000,
          stationStamped: tutorial?.step === 'T13' && !!(await app.db.one("SELECT 1 FROM passport_stamps WHERE account_id=$1 AND landmark_id='station'", [accountId])),
        }) : world?.perform?.(s, intent, story) ?? null };
    },
    resolveTarget: (target, ctx) => questWorld()?.resolveTarget?.(target, ctx) ?? null,
    planJob: (account, request) => questWorld()?.planJob?.(account, request) ?? null,
    verifyJob: (account, contract, ctx) => questWorld()?.verifyJob?.(account, contract, ctx) ?? null,
  });
  app.provide('tutorial3Ride', createTutorial3Ride({
    sessionOf: account => S?.byAccount.get(account),
    state: (account, ctx) => app.get('quest3').state(account, ctx),
    resolveTarget: target => questWorld()?.resolveTarget?.(target), now: () => now(),
    move(s, point) {
      const e = s.entity;
      e.setPose(point.x, point.z, clampY(point.x, point.z, e.y, MODE.WALK), e.yaw, 0, MODE.WALK, 0);
      S.world.relocate(e); s.dirty = true; s._activeAt = { x: e.x, z: e.z };
      sendCorrect(s, CORRECT_REASON.SERVER_MOVE);
      // Evidence adapters discard their records on the correction epoch.
    },
  }));
  // D11: server-authoritative move for a consented friend/party visit. The correction resets client prediction.
  app.provide('platformTeleport', {
    move(s, target) {
      const e=s.entity, p=target.entity;
      e.setPose(p.x+1.5,p.z,clampY(p.x+1.5,p.z,e.y,MODE.WALK),e.yaw,0,MODE.WALK,0);
      S.world.relocate(e); s.dirty=true; s._activeAt={x:e.x,z:e.z};
      sendCorrect(s,CORRECT_REASON.SERVER_MOVE);
    },
  });
  // LT4V4: same correction path as platformTeleport, validated on-foot target.
  app.provide('serverMove', {
    move(s, {x,z,yaw}) {
      const e=s?.entity;
      if(!e||![MODE.WALK,MODE.RUN].includes(e.mode)||e.vehicleRef||!Number.isFinite(x)||!Number.isFinite(z)||!landOk(x,z)||inStandZone(x,z))return false;
      e.setPose(x,z,clampY(x,z,e.y,MODE.WALK),Number.isFinite(yaw)?yaw:e.yaw,0,MODE.WALK,0);
      S.world.relocate(e);s.dirty=true;s._activeAt={x:e.x,z:e.z};sendCorrect(s,CORRECT_REASON.SERVER_MOVE);return true;
    },
  });
  async function observeQuestEvent(s, event) {
    if (!questEnabled() || !event || event.accountId !== s.accountId) return;
    const ctx = await app.get('quest3Authority').context(s.accountId);
    if (!ctx?.canPlay) return;
    const state = await app.get('quest3').observe(s.accountId, event, ctx);
    if (s.conn && (s.caps & CAPS.QUEST3)) send(s.conn, encodeEvent(w, EVENT.QUEST_DELTA, [Math.min(0x7fffffff, state.revision)]));
  }
  // S3 temporary / permanent bans (sanctions table, cached in the chat service) → seconds left, 0 = not banned
  const banSecondsLeft = (accountId) => {
    const c = app.has('chat') ? chat() : null;
    if (!c || typeof c.isBanned !== 'function' || !c.isBanned(accountId)) return 0;
    const until = typeof c.sanctionOf === 'function' ? c.sanctionOf(accountId).ban : null;
    return until ? Math.max(1, Math.min(GW.BAN_FOREVER - 1, Math.ceil((until - Date.now()) / 1000))) : GW.BAN_FOREVER;
  };
  const send = (conn, bytes) => { bytesOut.inc(bytes.length); return conn.send(bytes); };
  const now = () => app.nowMs();

  // ---- Đợt 0 D0-5 — the interim chat gate (§2.2, §2.7) ----------------------------------------------------------
  // The server decides who may type free text; the client only displays it. chatModeFor() is the shared policy —
  // this file only feeds it the session's state from the DB (never from the ticket/JWT/client) and sends the event.
  //   quiet  the socket is not READY yet (fresh HELLO / takeover): store the mode, send nothing.
  //   force  READY / RESUMED: a new client knows nothing, so it always gets one CHAT_MODE event.
  function refreshChatMode(s, { force = false, quiet = false, forceTrust = false } = {}) {
    // D1-6b: the trust service owns the ladder. evaluate() stores session.trust and sends EVENT TRUST (CAPS only) /
    // EVENT CHAT_MODE on change; `quiet` (not READY yet) stores without sending. Without the service the Đợt 0 gate
    // below runs unchanged (unit tests / a trimmed feature list).
    if (app.has('trust')) {
      try { return app.get('trust').evaluate(s, now(), { force, quiet, forceTrust }); }
      catch (e) { log.warn('trust evaluate failed — keeping the previous mode', { err: e.message }); return s.trust; }
    }
    // D0-13: the owner's runtime switch (admin page) overrides the frozen config value. Anything unexpected in that
    // service means "closed": an unknown switch state must never open free text (§0.1 fail-closed).
    let freeTextEnabled = false;
    try { freeTextEnabled = app.has('safetySwitch') ? app.get('safetySwitch').chatFreeText() : config.safety.chatFreeText; }
    catch (e) { log.warn('safety switch threw — keeping chat preset-only', { err: e.message }); }
    const r = chatModeFor({
      band: s.ageBand ?? null,
      accountCreatedMs: s.accountCreatedMs,
      playSeconds: s.playSeconds,
      lastSanctionMs: s.lastSanctionMs,
      freeTextEnabled,
      minPlayS: config.safety.chatFreeMinPlayS,
      minAccountAgeS: config.safety.chatFreeMinAccountAgeS,
      cleanDays: config.safety.chatFreeCleanDays,
    }, Date.now());
    const mode = r.mode === CHAT_MODE.FREE ? 'free' : 'preset';
    const changed = mode !== s.chatMode || r.reason !== s.chatReason;
    s.chatMode = mode;
    if (quiet) return r;
    if ((changed || force) && s.conn) {
      s.chatReason = r.reason;
      // args [CHAT_MODE, CHAT_MODE_REASON, waitMin (0 = not applicable)] — i32 on the wire
      send(s.conn, encodeEvent(w, EVENT.CHAT_MODE, [r.mode, r.reason, Math.ceil(r.waitS / 60)]));
    }
    return r;
  }
  // Newest mute/shadow/ban that has not been revoked (kick / warn are history only, §0.1). A DB failure must never
  // start a session with an unknown sanction state — the caller reacts like a failed loadPlayer.
  async function latestSanctionMs(accountId) {
    const row = await app.db.one(`SELECT max(starts_at) AS at FROM sanctions WHERE account_id = $1 AND revoked_at IS NULL
      AND kind IN ('mute','shadow','ban')`, [accountId]);
    const t = row && row.at ? new Date(row.at).getTime() : 0;
    return Number.isFinite(t) ? t : 0;
  }

  function bad(conn) {
    decErr.inc();
    if (conn.data?.session && app.has('anticheat')) app.get('anticheat').recordViolation(conn.data.session, 'payload_invalid', { reason: 'decode' });
    if (++conn.data.bad >= RATE.BAD_MSG_CLOSE) conn.close(CLOSE.POLICY, 'malformed');
  }
  function rateDrop(conn, s) {
    mRate.inc();
    if (app.has('anticheat')) app.get('anticheat').recordViolation(s, 'rate_limit', { reason: 'token_bucket' });
    const t = performance.now();
    if (t - s.rateDropT > 10000) { s.rateDropT = t; s.rateDrops = 0; }
    if (++s.rateDrops > 500) {
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(2)));
      mKick.inc(1, { reason: 'rate' });
      conn.data.kicked = true;
      conn.close(CLOSE.RATE, 'rate');
      S.end(s, 'rate');
    }
  }
  function authFail(conn, reason) {
    mHello.inc(1, { r: 'auth_' + reason });
    send(conn, encodeSystem(w, SYS.AUTH_FAILED, reason));
    conn.close(CLOSE.AUTH, 'auth');
  }
  const preAuthDone = (conn) => {
    if (!pending.delete(conn)) return;
    const k = conn.data.ipk;
    if (k) { const n = (preAuthByIp.get(k) || 1) - 1; if (n <= 0) preAuthByIp.delete(k); else preAuthByIp.set(k, n); }
  };

  // ---- session attach (fresh / takeover / resume) -------------------------------------------------------------------
  function attach(conn, s, { resumed }) {
    // §2.8: CAPS belongs to the CONNECTION — every attach (fresh join, takeover, RESUME) starts with none until the
    // new client sends ACTION CAPS again. Nothing social may be sent before that handshake.
    // D1-7: compute `takeover` BEFORE the branch below changes the entity flags (AWAY): social handlers need to know
    // whether this attach replaced a live avatar or created/resumed one.
    const takeover = !resumed && !!(s.entity && s.entity.inWorld);
    s.caps = 0;
    preAuthDone(conn);
    conn.data.session = s; conn.data.st = 'session';
    s.conn = conn; s.ip = conn.ip; s.connectedAt = now();
    const e = s.entity;
    const token = R.issue(s);
    const t = now();
    send(conn, encodeWelcome(w, {
      netId: e.netId, serverTime: t, tickHz: config.tickHz, snapHz: config.snapHz, dayEpoch: W.dayEpoch,
      dayLength: W.dayLength, resumeToken: token, weather: W.weather(t), spawn: { x: e.x, z: e.z, yaw: e.yaw },
    }));
    send(conn, encodeWorld(w, W.world(t)));
    if (resumed) {
      // the client keeps its world AND its clock: the validator is kept as it is (time base, 1 s window, forgiveness,
      // pending CORRECT). Re-learning the time base on every RESUME opened a free clock-dilation window per reconnect
      // (fixer round 1, NET-1). A CORRECT lost with the dying socket is re-sent right after RESUMED (NET-2).
      s.lastSeq = -1;
      // NAMES queued on the dying socket may never have arrived: the resume keyframe re-enters every visible slot, so
      // forgetting what was "sent" re-queues each name once (~30 B per visible player, NET-10)
      if (s.aoi) { s.aoi.namesSent.clear(); s.aoi.pendingNames.length = 0; }
      send(conn, encodeSystem(w, SYS.RESUMED, e.netId));
      S.activate(s);
      refreshChatMode(s, { force: true });     // §2.7: one CHAT_MODE after RESUMED too (the client may be a new page)
      if (s.v.pending) sendCorrect(s, CORRECT_REASON.SERVER_MOVE, false);
      mHello.inc(1, { r: 'resumed' });
    } else {
      s.state = 'welcomed';
      s.welcomedAt = t;
      S.resetView(s);
      s.corrEpoch = 0; s.lastSeq = -1;
      // a takeover starts exactly at the live avatar: no first-sample bonus (15 m + 1 s per takeover was a speed boost
      // when repeated, NET-1); a fresh spawn keeps it (spawn jitter)
      s.v.reset(e.x, e.z, e.mode, t, !e.inWorld);
      if (e.inWorld) {   // takeover of a live avatar: AWAY until the new client is READY
        S.unsetActive(s);
        if (!(e.flags & SFLAG.AWAY)) { e.flags |= SFLAG.AWAY; e.requant(); }
      }
    }
    // D1-7: the session is attached (fresh / takeover / RESUME) and before the first keyframe — the social WPs
    // (friends, bench, dm, emote) build their per-session state here. They run behind the service's try/catch.
    const soc = social();
    if (soc) soc.admit(s, { resumed, takeover });
  }

  async function hello(conn, m) {
    const proto = m.proto, flags = m.flags, ticket = m.ticket, rt = m.resumeToken, tier = m.tier, wv = m.worldVersion;
    if (proto !== PROTO_VERSION) {
      mHello.inc(1, { r: 'proto' });
      send(conn, encodeSystem(w, SYS.RELOAD, PROTO_VERSION));
      conn.close(CLOSE.PROTO, 'proto');
      return;
    }
    if (flags & HELLO_FLAG.RESUME) {
      const s = R.take(rt);
      if (s && s.state !== 'closed') {
        const resumeToken = s.resumeToken;
        // RESUME counts against the same per-account HELLO budget as a ticket HELLO (reconnect loops, NET-1)
        if (!app.get('ratelimit').http.helloAccount.take(s.accountId)) {
          send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
          conn.close(CLOSE.RATE, 'rate');
          mHello.inc(1, { r: 'rate' });
          return;
        }
        // Đợt 0 D0-4: the grace timer normally ends an over-budget session, but a session that dropped into limbo
        // during the grace must not resume (same reaction: SYSTEM KICK(PLAYTIME) + 4009, the session ends for good).
        let pt;
        try { pt = await app.get('playtime').blocked(s.accountId, s.ageBand ?? null); } catch (e) {
          log.error('resume: play-time check failed', { err: e });
          send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
          conn.close(CLOSE.GOING_AWAY, 'db');
          return;
        }
        if (conn.closed) return;
        // The budget read can yield to a kick, limbo expiry or a newer attach.
        // A consumed token authorizes only this still-managed session generation.
        if (S.get(s.accountId) !== s || !S.canResume(s) || s.resumeToken !== resumeToken) {
          authFail(conn, AUTH_REASON.BAD_RESUME);
          return;
        }
        if (pt.blocked) {
          mHello.inc(1, { r: 'playtime' });
          send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.PLAYTIME));
          conn.data.kicked = true;
          conn.close(CLOSE.KICKED, 'playtime');
          S.kick(s, KICK_REASON.PLAYTIME);   // no limbo, resume token revoked, final row saved
          return;
        }
        if (s.conn && s.conn !== conn) {     // half-open old socket: replace it
          const old = s.conn;
          S.unsetActive(s);
          old.data.session = null; old.data.kicked = true;
          if (app.has('anticheat')) app.get('anticheat').recordViolation(s, 'multiple_connection', { reason: 'resume_replace' });
          old.send(encodeSystem(w, SYS.DUPLICATE_SESSION, 0));
          old.close(CLOSE.DUPLICATE, 'duplicate');
        }
        s.tier = tier; s.worldVersion = wv;
        attach(conn, s, { resumed: true });
        return;
      }
      if (!ticket) { authFail(conn, AUTH_REASON.BAD_RESUME); return; }
    }
    const v = T.verify(ticket);
    if (!v.ok) { authFail(conn, v.reason); return; }
    if (!T.consume(v.nonce, v.exp)) { authFail(conn, AUTH_REASON.REUSED); return; }
    // the ticket's capacity reservation is held until the session exists (or the HELLO fails). Releasing it before the
    // async player load let /v1/join hand out tickets beyond the cap in the meantime (integration stress run: 2,000
    // bots → 10 SYSTEM SERVER_FULL at HELLO for holders of valid tickets).
    try { await admit(conn, v, tier, wv); } finally { Q.release(v.nonce); }
  }

  async function admit(conn, v, tier, wv) {
    const lim = app.get('ratelimit').http.helloAccount;
    if (!lim.take(v.accountId)) {
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
      conn.close(CLOSE.RATE, 'rate');
      mHello.inc(1, { r: 'rate' });
      return;
    }
    let p;
    try { p = await loadPlayer(app.db, v.accountId); } catch (e) {
      log.error('hello: loading the player failed', { err: e });
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
      conn.close(CLOSE.GOING_AWAY, 'db');
      return;
    }
    if (conn.closed) return;
    if (!p) { authFail(conn, AUTH_REASON.BAD_TICKET); return; }
    // Đợt 0 D0-15S: a tombstone is gone for the player. This check MUST come before the character test — the erase
    // deleted the character row, so a HELLO with a ticket issued before the erase would otherwise answer AUTH_FAILED
    // (or BANNED) instead of SYSTEM KICK(ACCOUNT_DELETED) + 4009 (§0.1, D0-15).
    if (p.account.status === 'deleted') {
      mHello.inc(1, { r: 'deleted' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ACCOUNT_DELETED));
      conn.data.kicked = true;
      conn.close(CLOSE.KICKED, 'deleted');
      return;
    }
    if (!p.character) { authFail(conn, AUTH_REASON.BAD_TICKET); return; }
    const banLeft = banSecondsLeft(v.accountId);
    if (p.account.status !== 'active' || banLeft) {
      mHello.inc(1, { r: 'banned' });
      send(conn, encodeSystem(w, SYS.BANNED, banLeft || GW.BAN_FOREVER));
      conn.close(CLOSE.BANNED, 'banned');
      return;
    }
    // Đợt 0 age gate: the band comes from the DB row, never the ticket or the JWT. A ticket asked before the account
    // lowered itself to 'u12' still lives 60 s → refuse it here exactly like auth.js does for a live session.
    const band = p.account.age_band ?? null;
    if (!canAdmitBand(band)) {
      mHello.inc(1, { r: 'age' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ADMIN));
      conn.data.kicked = true;
      conn.close(CLOSE.KICKED, 'kicked');
      return;
    }
    // Đợt 0 D0-4: the daily play-time budget. Awaiting blocked() also loads the account's counter before the session
    // starts counting. Checked BEFORE the takeover/create branch: a ticket asked before the limit ("HELLO with a
    // ticket asked before") gets SYSTEM KICK(PLAYTIME) + 4009 and no session is created.
    let pt;
    try { pt = await app.get('playtime').blocked(v.accountId, band); } catch (e) {
      log.error('hello: play-time check failed', { err: e });
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
      conn.close(CLOSE.GOING_AWAY, 'db');
      return;
    }
    if (conn.closed) return;
    if (pt.blocked) {
      mHello.inc(1, { r: 'playtime' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.PLAYTIME));
      conn.data.kicked = true;
      conn.close(CLOSE.KICKED, 'playtime');
      return;
    }
    // Chat-gate sanctions are read by the final locked statement below, before
    // any attach/takeover. An earlier copy was always overwritten by that result.
    // D1-6b: trust inputs are read (and an inactivity reset of ≥ TRUST_INACTIVE_DAYS applied) BEFORE the final fresh
    // re-read — and before this session's persist can stamp last_play_at. Any DB error ends the HELLO like a failed
    // loadPlayer: a session must never start on unknown trust inputs (§0.1 fail closed).
    let trustInputs = null;
    if (app.has('trust')) {
      try { trustInputs = await app.get('trust').inputs(v.accountId, { resetInactive: true }); } catch (e) {
        log.error('hello: loading the trust inputs failed', { err: e });
        send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
        conn.close(CLOSE.GOING_AWAY, 'db');
        return;
      }
      if (conn.closed) return;
    }
    // R-1: everything above may have waited on the DB (loadPlayer → playtime.blocked → trust.inputs). The owner's
    // erase (and POST /v1/account/age) commit in between, so the row read at the start can be stale by now: a session
    // created here would show an erased account in the city, or one that has just declared 'u12', under the old rules.
    // ONE last read after the last await decides; from here to S.create/attach there is no await (except the optional
    // play-time re-check of a band that changed), so nothing can commit in between.
    let fresh;
    try {
      fresh = await app.db.one('SELECT status, age_band FROM accounts WHERE id = $1', [v.accountId]);
    } catch (e) {
      log.error('hello: re-reading the account failed', { err: e });
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
      conn.close(CLOSE.GOING_AWAY, 'db');
      return;
    }
    if (conn.closed) return;
    if (!fresh || fresh.status === 'deleted') {
      mHello.inc(1, { r: 'deleted' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ACCOUNT_DELETED));
      conn.data.kicked = true;
      conn.close(CLOSE.KICKED, 'deleted');
      return;
    }
    if (fresh.status !== 'active' || banLeft) {
      mHello.inc(1, { r: 'banned' });
      send(conn, encodeSystem(w, SYS.BANNED, banLeft || GW.BAN_FOREVER));
      conn.close(CLOSE.BANNED, 'banned');
      return;
    }
    // The FRESH band is the one the session runs with (a lowering between loadPlayer and here applies at once).
    let freshBand = fresh.age_band ?? null;
    if (!canAdmitBand(freshBand)) {
      mHello.inc(1, { r: 'age' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ADMIN));
      conn.data.kicked = true;
      conn.close(CLOSE.KICKED, 'kicked');
      return;
    }
    if (freshBand !== band) {
      // The play-time answer above was computed for the old band (e.g. 18+ = no limit). Ask again for the fresh one:
      // an account that lowered itself to a minor band must not enter with a full budget it no longer has.
      try { pt = await app.get('playtime').blocked(v.accountId, freshBand); } catch (e) {
        log.error('hello: play-time re-check failed', { err: e });
        send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
        conn.close(CLOSE.GOING_AWAY, 'db');
        return;
      }
      if (conn.closed) return;
      if (pt.blocked) {
        mHello.inc(1, { r: 'playtime' });
        send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.PLAYTIME));
        conn.data.kicked = true;
        conn.close(CLOSE.KICKED, 'playtime');
        return;
      }
    }
    // The fresh-band budget check above can itself yield. Take one final row
    // lock and read the sanction state together immediately before creating or
    // attaching the session. Erase, age lowering, or a ban that commits during
    // that await must never be followed by WELCOME from the earlier snapshot.
    let finalFresh, finalBanLeft, finalSanctionMs = 0;
    // J2F review (31/10): keep the row lock and the sanction read as TWO statements
    // in one transaction. A single SELECT (CTE ... FOR UPDATE + sanctions aggregate)
    // keeps its pre-wait snapshot for the sanctions table: a ban whose INSERT holds
    // the FK KEY SHARE lock commits during the wait and is missed (PostgreSQL 17
    // repro: server/test/j2_hello_final_lock_pg.test.js). Do not merge them.
    const readFinalAccount = () => app.db.tx(async q => {
      const row = await q.one('SELECT status, age_band FROM accounts WHERE id = $1 FOR UPDATE', [v.accountId]);
      const sanction = await q.one(`SELECT max(until) FILTER (WHERE kind = 'ban') AS ban_until,
          bool_or(kind = 'ban' AND until IS NULL) AS permanent_ban,
          max(starts_at) AS starts_at FROM sanctions
        WHERE account_id = $1 AND revoked_at IS NULL AND kind IN ('mute','shadow','ban')`, [v.accountId]);
      const until = sanction?.ban_until ? new Date(sanction.ban_until).getTime() : 0;
      const startsAt = sanction?.starts_at ? new Date(sanction.starts_at).getTime() : 0;
      const clockNow = now();
      return { row, sanctionMs: Number.isFinite(startsAt) ? startsAt : 0,
        ban: sanction?.permanent_ban ? GW.BAN_FOREVER
          : Number.isFinite(until) && until > clockNow ? Math.max(1, Math.min(GW.BAN_FOREVER, Math.ceil((until - clockNow) / 1000))) : 0 };
    });
    try {
      ({ row: finalFresh, ban: finalBanLeft, sanctionMs: finalSanctionMs } = await readFinalAccount());
    } catch (e) {
      log.error('hello: final account check failed', { err: e });
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
      conn.close(CLOSE.GOING_AWAY, 'db');
      return;
    }
    if (conn.closed) return;
    // A lower age band may have committed after the preceding fresh read. It
    // needs its own budget decision; repeat the locked final read until the
    // band is stable (age declarations are monotonic and bounded).
    for (let attempt = 0; finalFresh && finalFresh.status === 'active' &&
         (finalFresh.age_band ?? null) !== freshBand && attempt < 4; attempt++) {
      freshBand = finalFresh.age_band ?? null;
      if (!canAdmitBand(freshBand)) {
        mHello.inc(1, { r: 'age' });
        send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ADMIN));
        conn.data.kicked = true; conn.close(CLOSE.KICKED, 'kicked');
        return;
      }
      let finalPt;
      try { finalPt = await app.get('playtime').blocked(v.accountId, freshBand); } catch (e) {
        log.error('hello: final play-time check failed', { err: e });
        send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
        conn.close(CLOSE.GOING_AWAY, 'db');
        return;
      }
      if (conn.closed) return;
      if (finalPt.blocked) {
        mHello.inc(1, { r: 'playtime' });
        send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.PLAYTIME));
        conn.data.kicked = true; conn.close(CLOSE.KICKED, 'playtime');
        return;
      }
      try {
        ({ row: finalFresh, ban: finalBanLeft, sanctionMs: finalSanctionMs } = await readFinalAccount());
      } catch (e) {
        log.error('hello: final account check failed', { err: e });
        send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
        conn.close(CLOSE.GOING_AWAY, 'db');
        return;
      }
      if (conn.closed) return;
    }
    // Resolve terminal account states before comparing age bands. Erasure clears
    // age_band as part of tombstoning, so a deleted account must receive the
    // deletion kick rather than the generic age-change backoff.
    if (!finalFresh || finalFresh.status === 'deleted') {
      mHello.inc(1, { r: 'deleted' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ACCOUNT_DELETED));
      conn.data.kicked = true; conn.close(CLOSE.KICKED, 'deleted');
      return;
    }
    if (finalFresh.status !== 'active' || finalBanLeft) {
      mHello.inc(1, { r: 'banned' });
      send(conn, encodeSystem(w, SYS.BANNED, finalBanLeft || GW.BAN_FOREVER));
      conn.close(CLOSE.BANNED, 'banned');
      return;
    }
    if ((finalFresh.age_band ?? null) !== freshBand) {
      // More changes than the finite age ladder can safely reconcile: fail
      // closed instead of attaching with an unverified policy band.
      send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(1)));
      conn.close(CLOSE.GOING_AWAY, 'age changed');
      return;
    }
    freshBand = finalFresh.age_band ?? null;
    const lastSanctionMs = finalSanctionMs;
    if (!canAdmitBand(finalFresh.age_band ?? null)) {
      mHello.inc(1, { r: 'age' });
      send(conn, encodeSystem(w, SYS.KICK, KICK_REASON.ADMIN));
      conn.data.kicked = true; conn.close(CLOSE.KICKED, 'kicked');
      return;
    }
    // NaN (an unparseable created_at) is left as is on purpose: chatModeFor treats it as "created just now" → preset.
    const accountCreatedMs = p.account.created_at != null ? new Date(p.account.created_at).getTime() : NaN;
    // Đợt 2 D2-7: the one-use intent /v1/join wrote for this account (meet link / #khu= place). Read AFTER the last
    // await and BEFORE any other await — the channel decision below must not race another join's intent. A takeover
    // keeps the live session's channel, so its intent is simply consumed and dropped.
    const chSvc = channelsSvc();
    const joinIntent = chSvc ? chSvc.takeJoin(v.accountId) : null;
    let s = S.get(v.accountId);
    if (s) {
      // one session per account: the newest connection wins, the avatar (netId, position) is kept
      if (s.conn && s.conn !== conn) {
        const old = s.conn;
        S.unsetActive(s);
        s.conn = null;
        old.data.session = null; old.data.kicked = true;
        if (app.has('anticheat')) app.get('anticheat').recordViolation(s, 'multiple_connection', { reason: 'takeover' });
        old.send(encodeSystem(w, SYS.DUPLICATE_SESSION, 0));
        old.close(CLOSE.DUPLICATE, 'duplicate');
      }
      R.revoke(s);
      s.tier = tier; s.worldVersion = wv;
      s.ageBand = freshBand;                  // a new join reads the band again ("effective at the next join")
      s.accountCreatedMs = accountCreatedMs;
      s.lastSanctionMs = lastSanctionMs;
      // D1-6b: rebind the trust inputs to the LIVE play-seconds baseline (a takeover keeps the newer s.playSeconds).
      if (trustInputs) app.get('trust').bind(s, trustInputs);
      // a takeover keeps the live playSeconds (the newer value). Quiet: the new socket is not READY yet — the READY
      // handler sends the one CHAT_MODE event a new client needs.
      refreshChatMode(s, { quiet: true });
      mHello.inc(1, { r: 'takeover' });
      attach(conn, s, { resumed: false });
      return;
    }
    if (S.load() >= Q.capacity) {
      mHello.inc(1, { r: 'full' });
      send(conn, encodeSystem(w, SYS.SERVER_FULL, 30));
      conn.close(CLOSE.FULL, 'full');
      return;
    }
    s = S.create(v.accountId);
    s.ageBand = freshBand;                    // read by game/playtime.js every tick; null = legacy/undeclared
    const c = p.character;
    s.characterId = c.id; s.nickname = c.nickname; s.displayName = c.displayName; s.kind = p.account.kind;
    s.rpRevision = c.rpRevision;
    s.playSeconds = p.account.play_seconds; s.tier = tier; s.worldVersion = wv;
    s.accountCreatedMs = accountCreatedMs;
    s.lastSanctionMs = lastSanctionMs;
    // D1-6b: inputs read before the fresh re-read; the band used for the level is the FRESH one (s.ageBand below).
    if (trustInputs) app.get('trust').bind(s, trustInputs);
    refreshChatMode(s, { quiet: true });       // the READY handler sends the event (§2.7)
    s.v = V.createValidator();
    const e = s.entity;
    e.name = c.displayName;
    if (c.appearance && c.appearance.length === 8) e.appearance.set(c.appearance);
    // §2.5 / D2-10: a position /v1/join just chose and wrote (meet link / #khu= place) is never relocated — the joiner
    // must land where the link points even next to a wall.
    const relocateR = joinIntent && joinIntent.kind ? 0 : (Number.isFinite(config.relocateRadiusM) ? config.relocateRadiusM : 60);
    const sp = chooseQuest3Spawn(S.world, c.x == null ? null : { x: c.x, z: c.z, yaw: c.yaw },
      {x:15,z:80,reachable:true,public:true}, config.quest3?.enabled === true, Math.random, undefined, relocateR);
    // Đợt 2 D2-7: a FRESH session gets its channel now — synchronously, right after the last await and before its first
    // snapshot. RESUME and takeover keep the channel of the session object that survived.
    if (chSvc) chSvc.assignFresh(s, sp.x, sp.z, joinIntent);
    else { s.channel = 1; s.channelReason = CHANNEL_REASON.JOIN; e.channel = 1; }
    e.setPose(sp.x, sp.z, sp.id === 'saved' && Number.isFinite(c.y) ? clampY(sp.x, sp.z, c.y, MODE.WALK) : LAND_H, sp.yaw, 0, MODE.WALK, 0);
    mHello.inc(1, { r: 'ok' });
    attach(conn, s, { resumed: false });
  }

  // ---- in-game messages ---------------------------------------------------------------------------------------------
  function sendCorrect(s, reason, bump = true) {
    const e = s.entity;
    if (bump) s.corrEpoch = (s.corrEpoch + 1) & 255;
    send(s.conn, encodeCorrect(w, e.x, e.z, e.y, e.yaw, s.corrEpoch, reason));
    if (bump) s.v.corrected(e.x, e.z, e.mode, now());
    mCorrect.inc(1, { reason: String(reason) });
  }

  function onState(conn, s, m) {
    if (s.state !== 'active') return;
    if (!s.bState.take(performance.now())) { rateDrop(conn, s); return; }
    s.lastSeq = m.seq;
    const t = now();
    if (m.corrEpoch !== s.corrEpoch) {
      const a = s.v.onStale(t);
      if (a === 'resend') sendCorrect(s, CORRECT_REASON.SERVER_MOVE, false);
      else if (a === 'kick') { mKick.inc(1, { reason: 'ignored_correct' }); S.kick(s, KICK_REASON.CHEAT); }
      return;
    }
    // The scene is a presentation adapter: only origin heartbeats enter movement validation.
    // An abandoned scene releases automatically without moving or granting evidence.
    if (ridingTutorial(s) && (m.mode !== MODE.WALK || Math.hypot(m.x - s.tutorial3Ride.from.x, m.z - s.tutorial3Ride.from.z) > 0.5)) return;
    // XE V2: the vehicle kind rides in mode + SFLAG.CARGO (car = MOTO|8, bicycle = CYCLO|8) — validation and the speed
    // cap work on that "vmode"; the entity still stores the 3-bit mode + flags (old clients see a moto / cyclo)
    const mode = vmodeOf(m.state ?? m.mode);
    const ref = (m.vehicleRef || 0) & 0xffff;
    // MOVE-BUSY-MOUNT-MODE-POINT: a shared vehicle ref held by ANOTHER session makes the claim fail. The honest client
    // mounts optimistically (pState.mounted is set before ACTION MOUNT is sent), so its immediate mount STATE and the
    // cadence STATES until the BUSY reply arrives all carry CYCLO/BOAT/shared MOTO + that ref. Drop them instead of
    // scoring MV.MODE (+1 point each → CORRECT/kick after a few honest E presses): nothing is recorded, the entity and
    // the window keep their last accepted pose, so the distance budget is still judged from there with real time.
    // The grace is started by the ACTION MOUNT → BUSY reply (below) and lasts BUSY_GRACE_MS; the first failed claim in
    // a STATE may start it too (an ACTION that never arrived), once. Repeated STATEs never extend it; a BUSY can refresh
    // only a nearly-expired grace and at most once per BUSY_START_MIN_MS, so a client that keeps spoofing a busy ref
    // (with or without ACTION MOUNT spam, up to the 5/s action bucket) is scored as before once the grace/cap runs out.
    if (ref && mode !== MODE.PILLION && isMountedMode(mode)) {
      const holder = V.vehicles.holder(ref);
      if (holder && holder !== s) {
        if (s.busyRef === undefined) {   // no ACTION BUSY was ever seen: the first failed claim may start the grace
          s.busyRef = ref; s.busyStartT = t; s.busyUntil = t + VAL.BUSY_GRACE_MS; s.busyDrops = 0;
        }
        if (s.busyRef === ref && t < s.busyUntil) {
          if (s.busyDrops < VAL.BUSY_DROP_MAX) {
            s.busyDrops++;
            // remember the drop for the dismount that follows (at most one mount-change allowance per episode)
            s.busyDropRef = ref; s.busyDropAt = t;
            return;
          }
          // past the episode cap: score the spoofed sample exactly as today (MV.MODE)
        }
        // no grace for this ref (or it has expired): score it exactly as today too
      }
    }
    // the client force-dismounts beside the vehicle after BUSY (≤ 5 m from its last accepted walking position, so with
    // no recorded CYCLO sample it would look like a WALK step of up to 5 m). Judge the next on-foot STATE as the mount
    // change it visually was: MOUNT_SLACK_M once and a window boundary for later samples; the 4 s window still reaches
    // back across it with MOUNT_SLACK_MAX, exactly like a real WALK↔vehicle change.
    let mountChange = false;
    if (!isMountedMode(mode) && s.busyDropRef && t - s.busyDropAt <= VAL.BUSY_MOUNT_GRANT_MS) {
      mountChange = true;
      s.busyDropRef = 0; s.busyDropAt = 0;
    }
    const vOk = vehicleAllowed(V.vehicles, S.world, s, mode, ref, t);
    const r = s.v.onState(m.clientMs, m.x, m.z, mode, t, vOk, mountChange);
    if (r.accepted) {
      const e = s.entity;
      // §0.1 anti-farming: an accepted STATE counts as activity once the avatar has moved > 0.5 m from the last
      // activity anchor. Comparing single 15 Hz samples would never reach 0.5 m at walking speed, while a player
      // standing still (or a bot replaying one pose) keeps the anchor in place and therefore still counts as idle.
      if (!s._activeAt) s._activeAt = { x: e.x, z: e.z };
      const moved = (m.x - s._activeAt.x) ** 2 + (m.z - s._activeAt.z) ** 2 > 0.25;
      let spd = Math.sqrt(m.vx * m.vx + m.vz * m.vz);
      const cap = vmaxOf(mode) * 1.25;
      if (spd > cap) spd = cap;
      const y = clampY(m.x, m.z, m.y, mode);
      if (y !== m.y) mYClamp.inc();
      // XE V2: a passenger's CARGO/HORN bits carry the SEAT the server gave (others snap the avatar onto that seat)
      let flags = validatedN1Flags(mode, m.flags);
      if (mode === MODE.PILLION) flags = (flags & ~(SFLAG.CARGO | SFLAG.HORN)) | (s.ride ? seatFlags(s.ride.seat) : 0);
      e.setPose(m.x, m.z, y, m.yaw, spd, mode, flags);
      S.world.relocate(e);
      if (moved) { s.lastActiveMs = t; s._activeAt.x = m.x; s._activeAt.z = m.z; S.recordActivity?.(s, t); }
      s.dirty = true;
      s.lastAcceptT = t;
      if (app.has('anticheat')) app.get('anticheat').recordPosition(s, { at: t, x: e.x, z: e.z, mode: e.mode, speed: spd, zone: e.cell });
      if(!ridingTutorial(s)&&app.has('talentGroupWorld'))app.get('talentGroupWorld').observeState(s);
      // D1-7: after every ACCEPTED STATE (entity already updated) — the emote-loop and bench walk-away checks listen
      // here. The service skips the fan-out entirely while no WP registered a state handler.
      const soc = social();
      if (soc) soc.state(s);
      if (!ridingTutorial(s) && questEnabled() && questWorld()?.eventsForState) {
        Promise.resolve(questWorld().eventsForState(s)).then(events => {
          for (const event of Array.isArray(events) ? events : []) observeQuestEvent(s, event).catch(() => {});
        }).catch(() => {});
      }
      return;
    }
    mViol.inc(1, { reason: MV_NAMES[r.violation] || String(r.violation) });
    if (app.has('anticheat')) app.get('anticheat').recordViolation(s, MV_NAMES[r.violation] || String(r.violation), {
      reason: MV_NAMES[r.violation] || String(r.violation), fromX: s.entity.x, fromZ: s.entity.z, toX: m.x, toZ: m.z,
      claimedSpeed: Math.hypot(m.vx,m.vz), limit: s.v.mc.lastLimit, distance: s.v.mc.lastDist, dtS: s.v.mc.lastDt,
      points: s.v.points, epoch: s.corrEpoch, mode: m.mode, hard: r.hard, sequence: m.seq,
    });
    if (r.kick) {
      mKick.inc(1, { reason: 'cheat' });
      log.info('kicked for movement violations', { account: s.accountId, netId: s.netId, reason: MV_NAMES[r.violation] });
      S.kick(s, KICK_REASON.CHEAT);
      return;
    }
    if (r.correct) {
      logCorrect(s, r, m, t);
      sendCorrect(s, r.correct);
    } else if (log.isLevel('debug')) logCorrect(s, r, m, t, 'violation');   // LOG_LEVEL=debug: every rejected STATE
  }
  // Validator log (owner runbook: "who got pulled back and why"): one line per CORRECT with what the window saw. Honest
  // players should produce none; a cheater is kicked after a handful, so the volume is bounded — still capped per
  // session so a reconnect loop cannot flood the disk.
  // The debug 'violation' line (every rejected STATE at LOG_LEVEL=debug) has its OWN counter and cap: sharing the
  // CORRECT quota let 40 sparse rejects silence every later CORRECT line of that session, which is exactly the mode
  // used to diagnose pull-backs (GW-CORRECT-LOG-QUOTA-SHARED).
  const CORRECT_LOG_MAX = 40;
  const VIOLATION_LOG_MAX = 40;
  function logCorrect(s, r, m, t, msg = 'correct') {
    const isViolation = msg !== 'correct';
    const key = isViolation ? 'violLogN' : 'corrLogN';
    const n = (s[key] = (s[key] || 0) + 1);
    if (n > (isViolation ? VIOLATION_LOG_MAX : CORRECT_LOG_MAX)) return;
    const mc = s.v.mc, e = s.entity;
    const rd = (v) => Math.round(v * 100) / 100;
    (msg === 'correct' ? log.info : log.debug)(msg, {
      netId: s.netId, account: s.accountId, reason: MV_NAMES[r.violation] || r.violation, hard: r.hard,
      mode: m.mode, prevMode: mc.lastMode, dist: rd(mc.lastDist), limit: rd(mc.lastLimit), win: mc.lastWin, spanMs: rd(mc.lastSpan),
      dtS: rd(mc.lastDt), points: rd(s.v.points), lead: rd(mc.base - (mc.lastServerMs - mc.clientT)), clamped: rd(mc.clientT - mc.effT),
      from: [rd(e.x), rd(e.z)], to: [rd(m.x), rd(m.z)], spd: rd(Math.hypot(m.vx, m.vz)), n,
    });
  }

  function emitActionResult(s, reqId, code, action) {
    if (app.has('anticheat') && code === ACTION_RESULT.OK) app.get('anticheat').recordAction(s, ACTION_NAMES[action?.type] || String(action?.type || 'unknown'), code, { requestId: reqId, objectId: action?.target == null ? null : String(action.target), zone: String(s.entity?.cell ?? '') });
    if (app.has('anticheat') && code === ACTION_RESULT.INVALID) app.get('anticheat').recordViolation(s, 'action_invalid', { reason: String(code) });
    if (app.has('anticheat') && code === ACTION_RESULT.RATE) app.get('anticheat').recordViolation(s, 'rate_limit', { reason: 'action' });
    if (s.conn) send(s.conn, encodeEvent(w, EVENT.ACTION_RESULT, [reqId, code]));
  }
  // D1-7: a social handler's answer is the ACTION_RESULT code. A throw / rejection / non-integer answer fails closed
  // (INVALID); the reply is skipped if the session lost its connection meanwhile.
  function runSocialAction(s, m, fn) {
    Promise.resolve().then(() => fn(s, m)).then(
      (code) => { if (s.conn) emitActionResult(s, m.reqId, Number.isInteger(code) ? code : ACTION_RESULT.INVALID, m); },
      (e) => { log.warn('social action failed', { type: m.type, err: e.message }); if (s.conn) emitActionResult(s, m.reqId, ACTION_RESULT.INVALID, m); });
  }
  const socialHandlerFor = (type) => { const soc = social(); return soc ? soc.handlerFor(type) : null; };
  function onAction(conn, s, m) {
    // Capture this request, including across async handlers; a later request on
    // the same session must never change the action attached to this result.
    const actionResult = (session, reqId, code) => emitActionResult(session, reqId, code, m);
    if (s.state !== 'active') return;
    if (!s.bAction.take(performance.now())) { rateDrop(conn, s); return; }
    if (m.type === ACTION.JOB_INTENT) { s.questJobIdleMs = now() - s.lastActiveMs; s.questJobActionAt = now(); }
    s.lastActiveMs = now();            // §0.1: any ACTION keeps the anti-farming idle window open
    S.recordActivity?.(s, s.lastActiveMs);
    const V2 = V.vehicles;
    const chSvc = channelsSvc();       // Đợt 2: CAPS/FOLLOW/CHANNEL_MOVE read the channel service
    switch (m.type) {
      // D1-6b / §2.8: capability handshake. The bit belongs to this CONNECTION (attach resets it); from here the
      // server may send the social events (TRUST now, FRIEND/BENCH by the later WPs through the bus).
      case ACTION.CAPS: {
        if (!(m.arg & CAPS.SOCIAL1)) { actionResult(s, m.reqId, ACTION_RESULT.INVALID); return; }
        s.caps = (m.arg >>> 0) & (CAPS.SOCIAL1 | CAPS.SNAP2 | CAPS.CHANNELS | CAPS.RIDE | (questEnabled() ? CAPS.QUEST3 : 0) | (v2Enabled ? CAPS.V2 : 0) | (app.has('match4v4') ? CAPS.M4 : 0));
        actionResult(s, m.reqId, ACTION_RESULT.OK);
        if (s.caps & CAPS.QUEST3) {
          const capsConn = s.conn;
          createQuest3Store(app.db).grantStartMoney(s.accountId).then(async () => {
            if (s.conn !== capsConn || !(s.caps & CAPS.QUEST3)) return;
            const ctx = await app.get('quest3Authority').context(s.accountId);
            if (!ctx?.canPlay) return;
            const state = await app.get('quest3').state(s.accountId, ctx);
            // A legacy server may ACK unknown bits; only this event enables the new client.
            send(capsConn, encodeEvent(w, EVENT.QUEST_CAPS, [1, Math.min(0x7fffffff, state.revision)]));
          }).catch(() => { /* quest service is optional; world play continues */ });
        }
        refreshChatMode(s, { forceTrust: true });   // the current level, even if it did not change since admit
        // §2.2: only a connection that says it understands channels learns its channel (reason = the LAST change: the
        // admit reason on a fresh join, the stored one after RESUME, FOLLOW/MOVE after a move).
        if ((s.caps & CAPS.CHANNELS) && chSvc) {
          send(s.conn, encodeEvent(w, EVENT.CHANNEL, [chSvc.channelOf(s), chSvc.openCount(), chSvc.reasonOf(s)]));
        }
        // friends.onCaps then answers FRIEND CHANNEL for every online friend that shows online (§2.2).
        app.bus.emit('social:caps', { session: s });
        return;
      }
      case ACTION.QUEST_INTENT: case ACTION.JOB_INTENT: {
        if (!(s.caps & CAPS.QUEST3) || !questEnabled()) { actionResult(s, m.reqId, ACTION_RESULT.UNSUPPORTED); return; }
        const world = questWorld();
        const handle = world?.resolveHandle?.(s, m.target >>> 0, m.type);
        const target = typeof handle === 'string' ? handle : handle?.targetId;
        if (!target || typeof target !== 'string') { actionResult(s, m.reqId, ACTION_RESULT.INVALID); return; }
        Promise.resolve().then(async () => {
          const ctx = await app.get('quest3Authority').context(s.accountId);
          if (!ctx?.canPlay) return ACTION_RESULT.DENIED;
          if (m.type === ACTION.JOB_INTENT) {
            if (!app.has('jobs3')) return ACTION_RESULT.UNSUPPORTED;
            const jobs = app.get('jobs3');
            const r = m.arg === 1 ? await jobs.accept(s.accountId, target, m.reqId, ctx) : m.arg === 2 ? await jobs.finish(s.accountId, target, m.reqId, ctx) : null;
            if (!r) return ACTION_RESULT.INVALID;
            if (s.conn && (s.caps & CAPS.QUEST3)) send(s.conn, encodeEvent(w, EVENT.JOB_DELTA, [Math.min(0x7fffffff, r.revision | 0)]));
          } else {
            if (!app.has('quest3')) return ACTION_RESULT.UNSUPPORTED;
            const kinds = { 1: 'start', 2: 'claim', 3: 'skip', 4: 'skipAll', 5: 'talk', 6: 'read', 7: 'photo', 8: 'choice' };
            if (!kinds[m.arg]) return ACTION_RESULT.INVALID;
            const engine = app.get('quest3'), state = await engine.state(s.accountId, ctx);
            const intent = { reqId: m.reqId, kind: kinds[m.arg], targetId: target, sessionRevision: state.revision };
            if (m.arg === 8) {
              if (!handle || typeof handle !== 'object' || typeof handle.optionId !== 'string') return ACTION_RESULT.INVALID;
              intent.optionId = handle.optionId;
            }
            const r = await engine.command(s.accountId, intent, ctx);
            if (s.conn && (s.caps & CAPS.QUEST3)) send(s.conn, encodeEvent(w, EVENT.QUEST_DELTA, [Math.min(0x7fffffff, r.revision)]));
          }
          return ACTION_RESULT.OK;
        }).then(code => { if (s.conn) actionResult(s, m.reqId, code); }, () => { if (s.conn) actionResult(s, m.reqId, ACTION_RESULT.DENIED); });
        return;
      }
      case ACTION.MOUNT: {
        const ref = m.target & 0xffff;
        if (!ref) { actionResult(s, m.reqId, ACTION_RESULT.INVALID); return; }
        const claimed = V2.claim(s, ref);
        if (!claimed) {
          // BUSY starts the drop grace for the STATEs the optimistic client already has in flight (onState). A BUSY
          // may refresh only a nearly-expired grace (an honest E press lands a little under 1/s), at most once per
          // BUSY_START_MIN_MS — otherwise a spoofer spamming ACTION MOUNT (5/s action bucket) would never run out of
          // grace. Dropped STATEs never extend it: at most BUSY_DROP_MAX per episode, the rest are scored as before.
          const t = now();
          if (t >= (s.busyUntil || 0) - VAL.BUSY_RENEW_MS && t - (s.busyStartT || 0) >= VAL.BUSY_START_MIN_MS) {
            s.busyRef = ref; s.busyStartT = t; s.busyUntil = t + VAL.BUSY_GRACE_MS; s.busyDrops = 0;
          }
        }
        actionResult(s, m.reqId, claimed ? ACTION_RESULT.OK : ACTION_RESULT.BUSY);
        return;
      }
      case ACTION.DISMOUNT: V2.release(s); actionResult(s, m.reqId, ACTION_RESULT.OK); return;
      case ACTION.CALL_MOTO: actionResult(s, m.reqId, ACTION_RESULT.OK); return;
      // ---- Đợt 2 D2-7: "Theo bạn" (§0.1) — target = fno of MY friend list, never a netId/account id ---------------
      // One DENIED code for every refusal (not a friend / offline / hidden / blocked): the answer must not reveal
      // which one it was. followVerdict() fixes the order DENIED → RATE → ALREADY. Position is kept (no teleport).
      case ACTION.FOLLOW: {
        const soc = social();
        if (!chSvc || !soc || !app.has('friends')) { actionResult(s, m.reqId, ACTION_RESULT.DENIED); return; }
        const t = now();
        // the gap since the PREVIOUS ATTEMPT (failed ones count too); the first attempt has no gap to respect
        const sinceLastMs = Number.isFinite(s.followAt) ? t - s.followAt : 10_000;
        s.followAt = t;
        const friends = app.get('friends');
        const fno = m.target >>> 0;
        const rec = friends.byFno(s.accountId, fno);        // RAM cache not loaded → null → not a friend (fail closed)
        const friendId = rec ? rec.friendId : null;
        const fs = friendId ? soc.sessionOf(friendId) : null;
        const code = followVerdict({
          friends: !!rec,
          online: !!fs,
          showOnline: !!fs && friends.prefsOf(friendId).showOnline === true,
          blocked: fs ? soc.blocked(s, fs) !== false : true,
          sameChannel: !!fs && chSvc.channelOf(fs) === chSvc.channelOf(s),
          sinceLastMs,
        });
        if (code !== ACTION_RESULT.OK) { actionResult(s, m.reqId, code); return; }
        // §0.1: bypasses CHANNEL_SOFT_CAP / the hot cell, but never the total CAPACITY (same rule as CHANNEL_MOVE)
        if (S.load() >= Q.capacity) { actionResult(s, m.reqId, ACTION_RESULT.DENIED); return; }
        chSvc.move(s, chSvc.channelOf(fs), CHANNEL_REASON.FOLLOW);
        actionResult(s, m.reqId, ACTION_RESULT.OK);
        return;
      }
      // §0.1 "Tự đổi kênh": only back to channel 1 (arg must be 1). Free channel hopping is an easy way to follow
      // someone (a child included) who left, so it does not exist.
      case ACTION.CHANNEL_MOVE: {
        if (!chSvc) { actionResult(s, m.reqId, ACTION_RESULT.DENIED); return; }
        if ((m.arg >>> 0) !== 1) { actionResult(s, m.reqId, ACTION_RESULT.DENIED); return; }
        if (chSvc.channelOf(s) === 1) { actionResult(s, m.reqId, ACTION_RESULT.ALREADY); return; }
        if (S.load() >= Q.capacity) { actionResult(s, m.reqId, ACTION_RESULT.DENIED); return; }
        chSvc.move(s, 1, CHANNEL_REASON.MOVE);
        actionResult(s, m.reqId, ACTION_RESULT.OK);
        return;
      }
      // D1-7: EMOTE is dispatched to the social router; with no handler registered the Đợt 0 answer (OK) stands.
      case ACTION.EMOTE: {
        const fn = socialHandlerFor(m.type);
        if (!fn) { actionResult(s, m.reqId, ACTION_RESULT.OK); return; }
        runSocialAction(s, m, fn);
        return;
      }
      // D0-7 — player-to-player trade is off (Điều 57 Nghị định 147). DENIED (not UNSUPPORTED) tells an honest client
      // the action exists but is switched off; with TRADE_P2P=true there is still no implementation → UNSUPPORTED.
      case ACTION.GIVE: actionResult(s, m.reqId, config.safety.tradeP2P ? ACTION_RESULT.UNSUPPORTED : ACTION_RESULT.DENIED); return;
      case ACTION.BLOCK_PLAYER: case ACTION.UNBLOCK_PLAYER: {
        const target = S.world.accountOf(m.target & 0xffff);
        if (!target || target === s.accountId) { actionResult(s, m.reqId, ACTION_RESULT.INVALID); return; }
        const block = m.type === ACTION.BLOCK_PLAYER;
        // the in-RAM set applies at once (and is the fallback without a persistent block API); S3's chat.setBlock
        // persists it (social_blocks): arg = 1 → one-way 'mute', otherwise a two-way 'block'
        if (!s.blocked) s.blocked = new Set();
        if (block) s.blocked.add(target); else s.blocked.delete(target);
        const c = chat();
        if (typeof c.setBlock === 'function') {
          Promise.resolve(c.setBlock(s.accountId, target, block, m.arg === 1 ? 'mute' : 'block')).then(
            (r) => { if (s.conn) actionResult(s, m.reqId, r && r.ok === false ? ACTION_RESULT.DENIED : ACTION_RESULT.OK); },
            (e) => { log.warn('block failed', { err: e }); if (s.conn) actionResult(s, m.reqId, ACTION_RESULT.DENIED); });
          return;
        }
        actionResult(s, m.reqId, ACTION_RESULT.OK);
        return;
      }
      default: {
        // D1-7: every ACTION type ≥ 18 (CAPS is handled above) goes through the social router (tea, dm, sit, outfit,
        // prop …). No handler → UNSUPPORTED, exactly like Đợt 0.
        if (m.type >= 18) {
          const fn = socialHandlerFor(m.type);
          if (fn) { runSocialAction(s, m, fn); return; }
        }
        actionResult(s, m.reqId, ACTION_RESULT.UNSUPPORTED);
      }
    }
  }

  function isBlocked(recipient, sender) {
    if (recipient.blocked && recipient.blocked.has(sender.accountId)) return true;
    const c = chat();
    const b = typeof c.blocks === 'function' ? c.blocks(recipient.accountId) : null;
    return !!(b && b.has(sender.accountId));
  }
  // §2.8 / D1-7: the free-text receive filter, computed ONCE per line (presetId is not cheap enough per recipient).
  // Independent of CAPS: a session that may not READ free text only ever receives the 44 preset phrases. A bare
  // session object with no `trust` (old unit tests) keeps Đợt 0 behaviour and receives everything.
  const mayReceive = (r, s, isPreset) => r === s || isPreset || !r.trust || !!(r.trust.caps && r.trust.caps.readFree);
  // SAY: everyone active within CHAT.RADIUS (sender included, so it learns msgRef); shadow → sender only
  function deliverSay(s, channel, text, shadow, ref) {
    if ((s.entity.homeUntil || 0) > Date.now()) return 0;
    const bytes = encodeChatS(w, s.entity.netId, channel, ref, text);
    if (shadow) { send(s.conn, bytes); return 1; }
    const isPreset = presetId(text) > 0;
    let n = 0;
    const e = s.entity;
    // Đợt 2: only the sender's channel is walked — SAY never crosses a channel boundary (§0.1 "Kênh")
    S.world.forNear(e.x, e.z, CHAT.RADIUS, (o) => {
      const r = o.session;
      if (!r || !r.conn || r.state !== 'active' || r.inMatch4v4) return false;
      if ((r.entity.homeUntil || 0) > Date.now()) return false;
      if (r !== s && isBlocked(r, s)) return false;
      if (!mayReceive(r, s, isPreset)) return false;
      send(r.conn, bytes); n++;
      return false;
    }, e.cell >= 0 ? e.cell : undefined, e.channel ?? 1);
    mChat.inc(n);
    return n;
  }
  // D1-7 — the default delivery for a routed channel (BENCH/DM): the channel's own `deliver` wins when a WP
  // registered one; this fallback applies the SAME receive filter plus the CAPS rule (§0.5: never send channel 3/4/5
  // to a connection that has not completed the handshake) and the block lists of both sides.
  function deliverChannel(s, ch, rt, text, shadow, ref) {
    const isPreset = presetId(text) > 0;
    const list = rt && Array.isArray(rt.recipients) ? rt.recipients : [];
    const fromOf = (r) => (rt && typeof rt.from === 'function' ? rt.from(r) : s.entity.netId) & 0xffff;
    let n = 0;
    for (const r of list) {
      if (!r || !r.conn || r.state !== 'active') continue;
      if (r.inMatch4v4 && ch !== CHANNEL.PARTY && ch !== CHANNEL.SYSTEM) continue;
      if (((Number(r.caps) || 0) & CAPS.SOCIAL1) === 0) continue;
      if (shadow && r !== s) continue;
      if (r !== s && (isBlocked(r, s) || isBlocked(s, r))) continue;
      if (!mayReceive(r, s, isPreset)) continue;
      send(r.conn, encodeChatS(w, fromOf(r), ch, ref, text));
      n++;
    }
    mChat.inc(n);
    return n;
  }
  async function onChat(conn, s, m) {
    if (s.state !== 'active') return;
    s.lastActiveMs = now();            // §0.1: any CHAT keeps the anti-farming idle window open
    const channel = m.channel, text = m.text;
    if (!s.bChat.take(performance.now())) {
      rateDrop(conn, s);
      const retryAfterMs = s.bChat.retryAfterMs(performance.now());
      // Ordinary drops must not exhaust the distress budget. Only candidates from
      // the shared vocabulary may spend a token and enter the full filter/report path.
      try {
        if (chat().maySelfHarm(text)) {
          if (channel === CHANNEL.PARTY) {
            const res = chat().handleRejected(s, channel, text, CHAT_CODE.RATE, retryAfterMs);
            if (res?.support) send(conn, encodeEvent(w, EVENT.SUPPORT_LINE, []));
          } else {
            const safety = s.bChatSupport ||= new TokenBucket(GW.CHAT_SUPPORT_PER_S, GW.CHAT_SUPPORT_BURST);
            if (safety.take(performance.now())) {
              const res = chat().handleRateLimited(s, channel, text, retryAfterMs);
              if (res?.support) send(conn, encodeEvent(w, EVENT.SUPPORT_LINE, []));
            }
          }
        }
      } catch (e) { log.error('chat rate support failed', { err: e }); }
      send(conn, encodeEvent(w, EVENT.CHAT_REJECTED, [CHAT_CODE.RATE, retryAfterMs]));
      return;
    }
    // D0-5: judge every line on the CURRENT state — play seconds grow every second, a mute may have just landed. The
    // mode event (only when something changed) goes out before the chat reply; chat.handle() then applies the gate.
    refreshChatMode(s, {});
    // D1-7 routing: SAY keeps the Đợt 0 path. BENCH/DM need the CAPS handshake AND a registered route; the route
    // answers BEFORE chat.handle, so a refused channel costs no rate token and writes no chat_log row.
    const soc = social();
    let ch = channel, ctx = null, rt = null;
    if (s.inMatch4v4 && channel === CHANNEL.SAY) {
      if (chat().handleRejected(s,channel,text,CHAT_CODE.CHANNEL)?.support) send(conn,encodeEvent(w,EVENT.SUPPORT_LINE,[]));
      send(conn,encodeEvent(w,EVENT.CHAT_REJECTED,[CHAT_CODE.CHANNEL,0])); return;
    }
    if (channel === CHANNEL.BENCH || channel === CHANNEL.DM || channel === CHANNEL.PARTY) {
      const route = soc && soc.capsOn(s) ? soc.routeFor(channel) : null;
      if (!route) {
        send(conn, encodeEvent(w, EVENT.CHAT_REJECTED, [CHAT_CODE.CHANNEL, 0]));
        return;
      }
      try { rt = await route(s, { text, isPreset: presetId(text) > 0 }); } catch (e) {
        log.warn('social chat route failed', { channel, err: e.message });
        rt = null;
      }
      if (s.state !== 'active' || !s.conn) return;
      if (!rt || !rt.ok) {
        if (chat().handleRejected(s,channel,text,rt?.code ?? CHAT_CODE.CHANNEL)?.support) send(s.conn,encodeEvent(w,EVENT.SUPPORT_LINE,[]));
        send(s.conn, encodeEvent(w, EVENT.CHAT_REJECTED, [rt && Number.isInteger(rt.code) ? rt.code : CHAT_CODE.CHANNEL, 0]));
        return;
      }
      ctx = rt.ctx || null;
    } else if (channel !== CHANNEL.SAY) {
      send(conn, encodeEvent(w, EVENT.CHAT_REJECTED, [CHAT_CODE.CHANNEL, 0]));
      return;
    }
    let res;
    try { res = await chat().handle(s, ch, text, ctx); } catch (e) { log.error('chat.handle threw', { err: e }); return; }
    if (s.state !== 'active' || !s.conn) return;
    if (!res || !res.ok) {
      // a blocked line can still carry self-harm words: the support line comes first (SO-3)
      if (res && res.support) send(s.conn, encodeEvent(w, EVENT.SUPPORT_LINE, []));
      send(s.conn, encodeEvent(w, EVENT.CHAT_REJECTED, [res?.code ?? CHAT_CODE.BLOCKED, res?.retryAfterMs | 0]));
      return;
    }
    // msgRef: S3's chat log reference (REPORT.chatRef points back to it); own counter only if the service has none
    const ref = res.ref > 0 ? res.ref >>> 0 : (msgRef = (msgRef + 1) >>> 0);
    s.lastMsgRef = ref;
    const out = res.deliverText ?? text;
    const custom = ch !== CHANNEL.SAY ? soc && soc.deliverFor(ch) : null;
    let n;
    if (ch === CHANNEL.SAY) n = deliverSay(s, CHANNEL.SAY, out, !!res.shadow, ref);
    else if (custom) {
      // a WP's own delivery owns the channel's extra rules (DM self-copy, bench seating); it must still honour CAPS.
      try { n = Number(await custom(s, rt, { text: out, shadow: !!res.shadow, ref })) || 0; }
      catch (e) { log.warn('social chat deliver failed', { channel: ch, err: e.message }); n = 0; }
      mChat.inc(n);
    } else n = deliverChannel(s, ch, rt, out, !!res.shadow, ref);
    if (res.support) send(s.conn, encodeEvent(w, EVENT.SUPPORT_LINE, []));
    app.bus.emit('chat:message', {
      session: s, channel: ch, text: out, shadow: !!res.shadow, flagged: !!res.flagged, msgRef: ref,
      x: ctx ? (ctx.x ?? null) : s.entity.x, z: ctx ? (ctx.z ?? null) : s.entity.z,
      recipients: n, at: Date.now(),
    });
  }
  async function onReport(conn, s, m) {
    if (s.state !== 'active') return;
    const chSvc = channelsSvc();       // Đợt 2: a report by netId only exists inside the reporter's channel
    const rep = (code) => { if (s.conn) send(s.conn, encodeEvent(w, EVENT.REPORT_RESULT, [code])); };
    if (!s.bReport.take(performance.now())) { rep(REPORT_CODE.RATE); return; }
    // D1-7: a DM/bench report has no netId (the other person may be nowhere near). targetNetId 0 + chatRef lets the
    // chat service resolve the target from the line — only for somebody who was part of that line (§2.8).
    const target = m.targetNetId ? S.world.accountOf(m.targetNetId) : null;
    if (m.targetNetId && !target) { rep(REPORT_CODE.UNKNOWN_TARGET); return; }
    if (target && target === s.accountId) { rep(REPORT_CODE.SELF); return; }
    // §0.1 "Kênh": a by-netId report only exists inside the reporter's channel — current entity or the `recent` record
    // of somebody who just left. Another channel's netId answers UNKNOWN_TARGET exactly like a stale one.
    if (m.targetNetId && chSvc && S.world.channelOf(m.targetNetId) !== chSvc.channelOf(s)) {
      rep(REPORT_CODE.UNKNOWN_TARGET); return;
    }
    const reason = m.reason, ref = m.chatRef;
    try {
      const r = await chat().report(s, target || null, reason, ref);
      rep(r && Number.isInteger(r.code) ? r.code : REPORT_CODE.OK);
    } catch (e) { log.error('chat.report threw', { err: e }); }
  }

  // ---- socket handlers ----------------------------------------------------------------------------------------------
  const livePerIp = new Map();
  const handlers = {
    open(conn) {
      const liveKey = ipKey(conn.ip, 48);
      if (!isExemptIp(conn.ip)) livePerIp.set(liveKey, (livePerIp.get(liveKey) || 0) + 1);
      conn._opsIp = isExemptIp(conn.ip) ? null : liveKey;
      // pre-auth sockets per /48 for IPv6 (one host with a free /48 must not get 65k keys; SEC-7)
      const ipk = isExemptIp(conn.ip) ? '' : ipKey(conn.ip, 48);
      conn.data = { st: 'hello', bad: 0, t: now(), session: null, kicked: false, ipk, pings: 0 };
      if (ipk) {
        const n = (preAuthByIp.get(ipk) || 0) + 1;
        preAuthByIp.set(ipk, n);
        pending.add(conn);
        if (n > GW.PRE_AUTH_PER_IP) { send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(2))); conn.close(CLOSE.RATE, 'rate'); return; }
      } else pending.add(conn);
      if (pending.size > GW.PRE_AUTH_TOTAL) { send(conn, encodeSystem(w, SYS.BACKOFF, R.backoffMs(3))); conn.close(CLOSE.FULL, 'busy'); return; }
      app.bus.emit('conn:open', { conn });
    },
    message(conn, bytes, isBinary) {
      bytesIn.inc(bytes.length);
      const d = conn.data;
      // Voice JSON shares this socket's server-authenticated session; binary protocol retains its 512-byte limit.
      if (!isBinary && d.session && app.has('voice') && bytes.length <= 16384) {
        try {
          const text = typeof bytes === 'string' ? bytes : new TextDecoder().decode(bytes);
          const m = JSON.parse(text);
          if (typeof m?.type === 'string' && m.type.startsWith('voice.')) {
            Promise.resolve(app.get('voice').handle(d.session, m)).catch(() => {});
            return;
          }
        } catch { /* ordinary malformed-message policy below */ }
      }
      if (bytes.length > NET.MAX_C2S_BYTES) { conn.close(1009, 'message too large'); return; }
      const m = isBinary ? decodeC2S(bytes, pool) : null;
      if (!m || m.err) { bad(conn); return; }
      msgIn.inc(1, { op: OP_NAMES[m.op] });
      const s = d.session;
      switch (m.op) {
        case C2S.PING:
          // before HELLO (clock sync while the world loads, loopback RTT tools): no token bucket, but the socket is
          // closed after PRE_AUTH_PINGS and anyway by the 10 s HELLO timeout; in a session: RATE.PING bucket
          if (!s) {
            if (++d.pings > GW.PRE_AUTH_PINGS) { conn.close(CLOSE.POLICY, 'ping flood'); return; }
            send(conn, encodePong(w, m.clientTime, now()));
          } else if (s.bPing.take(performance.now())) send(conn, encodePong(w, m.clientTime, now()));
          else rateDrop(conn, s);
          return;
        case C2S.HELLO:
          if (d.st !== 'hello') { bad(conn); return; }
          d.st = 'auth';
          hello(conn, m).catch((e) => { log.error('hello failed', { err: e }); conn.close(CLOSE.GOING_AWAY, 'error'); });
          return;
        default: break;
      }
      // in-game messages before HELLO: the socket is closed at once (fixer round 1, SEC-7 — a pre-auth socket is only
      // allowed to PING and send HELLO, so it cannot sit in the pre-auth pool doing anything else)
      if (!s) { if (d.st === 'hello') { decErr.inc(); conn.close(CLOSE.POLICY, 'hello first'); } return; }
      switch (m.op) {
        case C2S.READY: {
          // Đợt 0 D0-5: a brand-new client knows nothing about its chat mode → always one CHAT_MODE event after READY
          // (§2.7). A repeated READY on an already active session must not repeat it.
          const first = s.state === 'welcomed';
          if (first) S.activate(s);
          if (first) refreshChatMode(s, { force: true });
          return;
        }
        case C2S.STATE: onState(conn, s, m); return;
        case C2S.MATCH_INPUT:
          if (app.has('match4v4') && (s.caps & CAPS.M4)) app.get('match4v4').input(s, {...m}, now());
          return;
        case C2S.ACTION:
          // decodeC2S(pool) reuses one object per opcode. ACTION handlers may retain the
          // message across awaits (quest/social routes), so hand them a snapshot before
          // the next websocket frame can overwrite the pooled object.
          onAction(conn, s, { ...m });
          return;
        case C2S.CHAT: onChat(conn, s, m).catch((e) => log.error('chat failed', { err: e })); return;
        case C2S.REPORT: onReport(conn, s, m).catch((e) => log.error('report failed', { err: e })); return;
        default: bad(conn);
      }
    },
    close(conn, code) {
      if (conn._opsIp) { const n = (livePerIp.get(conn._opsIp) || 1) - 1; if (n) livePerIp.set(conn._opsIp, n); else livePerIp.delete(conn._opsIp); conn._opsIp = null; }
      preAuthDone(conn);
      const d = conn.data;
      const s = d && d.session;
      if (s && s.conn === conn && !d.kicked && s.state !== 'closed') S.toLimbo(s);
      if (s && app.has('quest3')) app.get('quest3').flush(s.accountId).catch(e => log.error('quest flush failed', { err: e.message }));
      app.bus.emit('conn:close', { conn, code });
    },
  };
  app.ws.route('/play', handlers);
  app.ws.guard((info) => {
    if (info.path !== '/play' || isExemptIp(info.ip)) return null;
    if ((livePerIp.get(ipKey(info.ip, 48)) || 0) >= (app.config.demo?.wsPerIp || 64)) return { status: 429, reason: 'connections per IP limit' };
    return app.get('ratelimit').http.wsNewIp.take(ipKey(info.ip)) ? null : { status: 429, reason: 'too many connections' };
  });

  app.provide('gateway', {
    handlers,
    stats: () => ({ pending: pending.size, preAuthIps: preAuthByIp.size }),
    deliverSay: (s, text) => deliverSay(s, CHANNEL.SAY, text, false, (msgRef = (msgRef + 1) >>> 0)),
  });

  app.bus.on('start', () => {
    resolve();
    // HELLO timeout, READY timeout
    app.timers.every(1000, 'gateway_sweep', () => {
      const t = now();
      for (const c of pending) {
        if (c.data.st === 'hello' && t - c.data.t > NET.HELLO_TIMEOUT_S * 1000) {
          send(c, encodeSystem(w, SYS.AUTH_FAILED, AUTH_REASON.NO_HELLO));
          c.close(CLOSE.HELLO_TIMEOUT, 'hello timeout');
          preAuthDone(c);
        }
      }
      for (const s of S.byAccount.values()) {
        if (s.state === 'welcomed' && s.conn && t - s.welcomedAt > GW.READY_TIMEOUT_MS) {
          s.conn.close(CLOSE.HELLO_TIMEOUT, 'ready timeout');
        }
      }
      // Đợt 0 D0-5: re-evaluate the chat gate at least every 10 s for live sessions (§2.7 requires ≤ 60 s). The event
      // goes out only on a real change, so a session that crosses CHAT_FREE_MIN_PLAY_S opens free text by itself.
      for (const s of S.active) {
        if (!s.conn) continue;
        if (t - (s.chatModeAt || 0) < 10_000) continue;
        s.chatModeAt = t;
        refreshChatMode(s, {});
      }
    });
  });
  // sanctions from the moderation side (S3, SERVER.md §3.3 item 5): kick → SYSTEM KICK(ADMIN) + close 4009;
  // ban → SYSTEM BANNED(seconds) + close 4003; mute → EVENT SANCTION [MUTE, seconds] (revoked → seconds 0);
  // warn → EVENT SANCTION [WARN, 0]; shadow → nothing (a shadow mute is never revealed)
  app.bus.on('sanction', ({ accountId, kind, until, seconds, revoked } = {}) => {
    if (!S || !accountId) return;
    let left;
    if (Number.isFinite(seconds) && seconds >= 0) left = Math.min(GW.BAN_FOREVER, Math.round(seconds));
    else left = until ? Math.max(0, Math.round((new Date(until).getTime() - Date.now()) / 1000)) : GW.BAN_FOREVER;
    const s = S.get(accountId);
    if (!s) return;
    if (kind === 'kick' || kind === 'ban') {
      if (revoked) return;
      if (kind === 'ban' && s.conn) s.conn.send(encodeSystem(w, SYS.BANNED, left || GW.BAN_FOREVER));
      S.kick(s, KICK_REASON.ADMIN, kind === 'ban' ? CLOSE.BANNED : CLOSE.KICKED);
    } else if (kind === 'mute' && s.conn) {
      send(s.conn, encodeEvent(w, EVENT.SANCTION, [SANCTION_KIND.MUTE, revoked ? 0 : Math.min(left, 0x7fffffff)]));
    } else if (kind === 'warn' && s.conn && !revoked) {
      send(s.conn, encodeEvent(w, EVENT.SANCTION, [SANCTION_KIND.WARN, 0]));
    }
    // Đợt 0 D0-5: a mute / shadow / ban starts the clean window of the chat gate (§2.2 step 4); the SANCTION event
    // above always goes out first. Revoking does not clear the gate blindly — another live sanction may remain — so
    // the newest un-revoked one is read again; on a DB error the old value is kept (stays preset).
    if (kind === 'mute' || kind === 'shadow' || kind === 'ban') {
      if (!revoked) {
        s.lastSanctionMs = Date.now();
        refreshChatMode(s, {});
      } else {
        latestSanctionMs(s.accountId).then((at) => {
          if (S.get(s.accountId) !== s || s.state === 'closed') return;
          s.lastSanctionMs = at;
          refreshChatMode(s, {});
        }, (e) => log.warn('chat mode: sanction reload failed — keeping the old state', { err: e.message }));
      }
    }
  });
  // D0-5: a lowering through POST /v1/account/age applies to the live chat gate at once (api/auth.js already updated
  // live.ageBand and emitted this). Raising a band can never happen through that route.
  app.bus.on('account:age_band', ({ accountId } = {}) => {
    if (!S || !accountId) return;
    const s = S.get(accountId);
    if (s) refreshChatMode(s, {});
  });
  // D0-13: the owner flipped "Gõ chữ tự do" on the admin page — every live player learns the new mode AT ONCE (the
  // 10 s sweep would get there too, but a switch-off must close the gate immediately, not seconds later).
  app.bus.on('safety:switch', () => {
    if (!S) return;
    for (const s of S.active) if (s.conn) refreshChatMode(s, {});
  });
  // owner broadcast (admin page) → S2C CHAT on the SYSTEM channel from netId 0; restart notice → SYSTEM RESTART_IN
  app.bus.on('admin:broadcast', ({ text, ref } = {}) => { if (S && text) S.broadcastChat(text, CHANNEL.SYSTEM, ref >>> 0); });
  app.bus.on('admin:restart', ({ seconds } = {}) => { if (S) S.broadcastSystem(SYS.RESTART_IN, Math.max(0, Math.round(Number(seconds) || 0))); });
  if (v2Enabled) app.bus.on(V2_PUSH_EVENT, message => {
    try {
      const { target, type, args, caps } = message || {};
      if (!S || caps !== CAPS.V2 || !Number.isInteger(type) || type < EVENT.V2_SHIFT_DONE || type > EVENT.V2_REP_CHANGED || !Array.isArray(args) || args.length > 8 || !Array.from(args).every(n => Number.isInteger(n) && n >= -0x80000000 && n <= 0x7fffffff)) return;
      if (!target || Object.keys(target).length !== 1) return;
      const account = Object.hasOwn(target, 'accountId') && typeof target.accountId === 'string';
      if (!account && !(Object.hasOwn(target, 'area') && typeof target.area === 'string' && /^K[1-8]$/.test(target.area))) return;
      for (const s of account ? [S.get(target.accountId)] : S.byAccount.values()) {
        // K1–K8 is authority-owned; an unassigned area fails closed.
        if (s?.conn && s.state === 'active' && (s.caps & CAPS.V2) && (account || s.area === target.area)) send(s.conn, encodeEvent(w, type, args));
      }
    } catch (e) { try { log.warn('v2 push dropped', { err: e.message }); } catch {} }
  });
  // shutdown: tell clients to come back after a short randomised backoff
  app.onStop(() => {
    if (!S) return;
    for (const s of S.byAccount.values()) if (s.conn) s.conn.send(encodeSystem(w, SYS.BACKOFF, R.backoffMs(0)));
  });
}
