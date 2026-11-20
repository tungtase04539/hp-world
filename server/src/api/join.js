// api/join.js — OWNER: S2. POST /v1/join {accessToken, proto, tier, worldVersion?, meet?, place?}
//   → 200 {wsUrl, ticket, ticketExpiresIn: 60, spawnHint: {x, z, yaw, id}, proto, serverTime}
//   → 200 {queue: {position, etaS, retryAfterS}}   when the server is at capacity (or degrade L4): poll again later
//   → 409 {error: 'proto_mismatch', serverProto} · 401 unauthorized (also an erased account, status = 'deleted') ·
//     403 banned · 403 age_blocked · 403 playtime_over {retryAfterS, resetAt} · 429 rate_limited
// Age (Đợt 0, DOT0_SPEC §2.6): the band is read from the DB row, never from the token or the client. 'u12' may not
// enter the world; an undeclared band (NULL, legacy account) may play under the restricted defaults of later WPs.
// Order: proto → token → banned → age_blocked → playtime_over (D0-4) → queue.
// Đợt 1 D1-11 (§2.7): `meet` (#meet= code) and `place` (#khu= SPAWNS id) only choose the spawn of an account with NO
// live session. A valid area link → that public place + street jitter, id 'meet'; a valid exact link → the link's
// server coordinates, id 'meet', ONLY for someone the server allows (creator · server-side friend · 16+ pair of the
// tea matrix). Anyone else gets id 'meet_ignored' and the spawn they would have had WITHOUT the link (never "near"
// it). A bad/expired link is simply absent; `place` then applies with id 'khu'. The chosen position is written to
// characters.pos_* BEFORE the ticket is issued: the gateway loads the saved position at HELLO.
// playtime_over (D0-4): under-18 (NULL included) who used up today's budget; retryAfterS = seconds to 00:00 VN and
// resetAt = that instant as ISO (always 17:00:00.000Z — Vietnam is UTC+7 all year). Adults skip the lookup.
// The ticket (HMAC, 60 s, single use — game/tickets.js) goes in the FIRST WebSocket message (HELLO), never in the URL.
// A ticket reserves a capacity slot until it is used or expires. An account that already has a live or resumable
// session always gets a ticket (the new connection replaces the old one: one session per account).
//
// Service 'tickets': the ticketer {issue, verify, consume, sweep} used by game/gateway.js.
import { PROTO_VERSION, API_ERR } from '../../../js/shared/protocol.js';
import { canPlay, isMinor, msUntilVnMidnight } from '../../../js/shared/safety.js';
import { SPAWNS, SPAWN_JITTER_M, pickSpawn, NQYARD_EVENT } from '../../../js/shared/spawns.js';
import { httpError } from '../http/router.js';
import { createTicketer } from '../game/tickets.js';
import { chooseQuest3Spawn, configureSchoolSpawn, chooseSchoolSpawn, holdSchoolSpawn } from '../game/spawn.js';
import { AUTH_ERR } from './auth.js';

const placeById = (id) => (typeof id === 'string' ? SPAWNS.find((s) => s.id === id) || null : null);
// SPAWNS entry + a small along-street jitter (same shape/rule as pickSpawn, but the place is fixed by the link).
function jitteredSpawn(s, id, world, accountId) {
  // SPAWN1: place links use the same reserved pads, never the city street jitter.
  if (s.id === 'nqyard') return {...(chooseSchoolSpawn(world, Math.random, accountId, true) || pickSpawn(world?.countNear(SPAWNS,40))), id};
  const j = (Math.random() * 2 - 1) * SPAWN_JITTER_M;
  return { x: s.x + Math.sin(s.yaw) * j, z: s.z + Math.cos(s.yaw) * j, yaw: s.yaw, id };
}

export function register(app) {
  // SPAWN1: the HTTP hint and gateway share a world-scoped policy; no global cross-server state.
  configureSchoolSpawn(app.get('sessions').world, app.config.schoolSpawn ?? NQYARD_EVENT, () => app.nowMs());
  app.http.get('/v1/spawn-policy', () => ({...app.config.schoolSpawn ?? NQYARD_EVENT}));
  const tickets = createTicketer({ key: app.config.secrets.ticketHmacKey });
  app.provide('tickets', tickets);
  const m = app.metrics.counter('join_total', 'POST /v1/join results');
  const rl = () => app.get('ratelimit');

  app.http.post('/v1/join', async (req) => {
    if (app.has('operations') && app.get('operations').active()) throw httpError(503, 'maintenance');
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    if (b.proto !== PROTO_VERSION) {
      m.inc(1, { r: 'proto' });
      throw httpError(409, API_ERR.PROTO_MISMATCH, { serverProto: PROTO_VERSION });
    }
    const claims = await app.get('auth').verifyAccess(b.accessToken);
    if (!claims) { m.inc(1, { r: 'unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    const accountId = claims.sub;
    const lim = rl().checkHttp('joinAccount', accountId);
    if (lim) { m.inc(1, { r: 'rate' }); throw httpError(429, API_ERR.RATE_LIMITED, { retryAfterS: lim.retryAfterS }); }
    const row = await app.db.one(`SELECT a.status, a.age_band, c.pos_x, c.pos_z, c.yaw FROM accounts a LEFT JOIN characters c ON c.account_id = a.id
        WHERE a.id = $1`, [accountId]);
    if (!row) { m.inc(1, { r: 'unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    // Đợt 0 D0-15S: an erased account (tombstone) is gone for the player — 401, NOT 403 banned. Checked before the ban
    // test, which would otherwise answer 403 for status <> 'active'.
    if (row.status === 'deleted') { m.inc(1, { r: 'unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    // permanent bans set accounts.status; timed bans live in S3's sanctions (cached in the chat service)
    const chat = app.has('chat') ? app.get('chat') : null;
    if (row.status !== 'active' || (chat && typeof chat.isBanned === 'function' && chat.isBanned(accountId))) {
      m.inc(1, { r: 'banned' }); throw httpError(403, AUTH_ERR.BANNED);
    }
    // Đợt 0: u12 may not enter the world (undeclared/NULL is a legacy account and may still join). The band comes from
    // the DB row above, not from the request or the JWT.
    if (!canPlay(row.age_band) || (app.config.demo?.public && !['16-17', '18+'].includes(row.age_band))) { m.inc(1, { r: 'age' }); throw httpError(403, API_ERR.AGE_BLOCKED); }
    // Đợt 0 D0-4: under-18 accounts that used up today's budget (Vietnam day) cannot join until 00:00 VN. The server
    // clock and the RAM counter/DB row decide; adults skip the lookup.
    if (isMinor(row.age_band)) {
      const b = await app.get('playtime').blocked(accountId, row.age_band);
      if (b.blocked) {
        m.inc(1, { r: 'playtime' });
        const now = Date.now();
        throw httpError(403, API_ERR.PLAYTIME_OVER, {
          retryAfterS: b.retryAfterS,
          resetAt: new Date(now + msUntilVnMidnight(now)).toISOString(),   // exactly 17:00:00.000Z
        });
      }
    }

    const sessions = app.get('sessions');
    const live = sessions.get(accountId);
    const tier = Number.isInteger(b.tier) && b.tier >= 0 && b.tier <= 255 ? b.tier : 0;

    // ---- D1-11: spawn from a meet link / a #khu= place (only for an account with NO live session) --------------------
    // A link gets the FIRST say (§2.7 "meet wins over place"). Bad/expired/unknown → as if absent (no error, never
    // id 'meet'); an exact link this joiner may not use keeps the ordinary spawn and only marks 'meet_ignored'.
    let sp;
    // Đợt 2 D2-7: the in-RAM intent for the channel decision at HELLO (§0.1 "Link hẹn + kênh"). `kind` non-empty also
    // tells the gateway that /v1/join has just written this position — it must NOT be relocated (D2-10 radius 0).
    let joinKind = '';
    let meetCreatorId = null;
    if (live) {
      sp = { x: live.entity.x, z: live.entity.z, yaw: live.entity.yaw, id: 'resume' };
    } else {
      let ignoredMeet = false;
      let persistPos = false;
      if (typeof b.meet === 'string' && b.meet.trim() !== '' && app.has('meet')) {
        const link = await app.get('meet').resolve(b.meet, accountId, row.age_band ?? null);
        if (link && link.kind === 'area') {
          sp = jitteredSpawn(link.place, 'meet', sessions.world, accountId);
          persistPos = true;
          joinKind = 'area';
        } else if (link && link.kind === 'exact' && link.allowed === true) {
          sp = { x: link.x, z: link.z, yaw: link.place.yaw, id: 'meet' };
          persistPos = true;
          joinKind = 'exact';
          meetCreatorId = typeof link.creatorId === 'string' ? link.creatorId : null;
        } else if (link && link.kind === 'exact') {
          ignoredMeet = true;                      // valid link, but not for this joiner: never move them "near" it
        }
      }
      if (!sp) {
        const pl = placeById(b.place);
        if (pl) { sp = jitteredSpawn(pl, ignoredMeet ? 'meet_ignored' : 'khu', sessions.world, accountId); persistPos = true; joinKind = 'khu'; }
      }
      if (!sp) {
        // D2-10: a saved position the city data has built over → id 'relocated' (nearest free spot, §2.5). The config
        // key lands with D2-1; read it as config.relocateRadiusM ?? 60 meanwhile (Sóng A). resume/meet/place never come here.
        const fp = app.has('footprints') ? app.get('footprints') : null;
        const station = app.has('quest3World') ? app.get('quest3World').resolveTarget({ landmarkId: 'station' }) : null;
        const normal = chooseQuest3Spawn(sessions.world, row.pos_x == null ? null : { x: row.pos_x, z: row.pos_z, yaw: row.yaw },
          station, app.config.quest3?.enabled === true, Math.random, fp, app.config.relocateRadiusM ?? 60, accountId);
        if (normal.id === 'nqyard') persistPos = true; // SPAWN1: HELLO loads exactly the reserved hint.
        sp = ignoredMeet ? { ...normal, id: 'meet_ignored' } : normal;
      }
      // The gateway loads characters.pos_* at HELLO: persist a used link/place or reserved school pad before
      // issuing the ticket. Other ordinary/ignored-link spawns retain the existing persistence rule.
      if (persistPos && Number.isFinite(sp.x) && Number.isFinite(sp.z)) {
        const releasePad=holdSchoolSpawn(sessions.world,accountId,tickets.ttlS); // SPAWN1: ticket TTL starts after this await.
        try { await app.db.query(
          `UPDATE characters SET pos_x = $1, pos_z = $2, yaw = $3, pos_y = NULL, updated_at = now() WHERE account_id = $4`,
          [sp.x, sp.z, Number.isFinite(sp.yaw) ? sp.yaw : 0, accountId]);
        } finally { releasePad(); }
      }
    }

    // Vòng sửa 1: the capacity check and the slot reservation run with NOTHING awaited in between (the meet/place
    // spawn above awaits the DB) — before, concurrent #khu=/#meet= joins all passed request() and overshot the cap.
    const q = app.get('queue').request(accountId, { hasSession: !!live });
    if (!q.ok) {
      m.inc(1, { r: 'queued' });
      return { queue: { position: q.position, etaS: q.etaS, retryAfterS: q.retryAfterS } };
    }
    // §0.1 "Link hẹn + kênh": a used exact link sends the joiner to the CREATOR's channel — read at HELLO (the creator
    // may have changed channel since). One use, in RAM, dies with the ticket TTL; area/#khu= only re-use the position.
    if (!live && joinKind && app.has('channels')) {
      try {
        app.get('channels').noteJoin(accountId, { meetCreatorId, kind: joinKind, until: app.nowMs() + tickets.ttlS * 1000 });
      } catch { /* intent missing = the ordinary pickChannel() — never fail a join for this */ }
    }
    const t = tickets.issue(accountId, tier);
    if (!live) app.get('queue').reserve(t.nonce, accountId, t.exp);
    m.inc(1, { r: 'ticket' });
    return {
      wsUrl: app.config.publicWsUrl,
      ticket: t.ticket,
      ticketExpiresIn: tickets.ttlS,
      spawnHint: { x: Math.round(sp.x * 100) / 100, z: Math.round(sp.z * 100) / 100, yaw: Math.round(sp.yaw * 1000) / 1000, id: sp.id },
      proto: PROTO_VERSION,
      serverTime: app.nowMs(),
    };
  }, { rateLimit: (req) => rl().checkHttp('joinIp', req.ip, { ip: true }) });

  app.bus.on('start', () => { app.timers.every(10000, 'tickets_sweep', () => tickets.sweep()); });
}
