// api/join.js — OWNER: S2. POST /v1/join {accessToken, proto, tier, worldVersion?}
//   → 200 {wsUrl, ticket, ticketExpiresIn: 60, spawnHint: {x, z, yaw, id}, proto, serverTime}
//   → 200 {queue: {position, etaS, retryAfterS}}   when the server is at capacity (or degrade L4): poll again later
//   → 409 {error: 'proto_mismatch', serverProto} · 401 unauthorized (also an erased account, status = 'deleted') ·
//     403 banned · 403 age_blocked · 403 playtime_over {retryAfterS, resetAt} · 429 rate_limited
// Age (Đợt 0, DOT0_SPEC §2.6): the band is read from the DB row, never from the token or the client. 'u12' may not
// enter the world; an undeclared band (NULL, legacy account) may play under the restricted defaults of later WPs.
// Order: proto → token → banned → age_blocked → playtime_over (D0-4) → queue.
// playtime_over (D0-4): under-18 (NULL included) who used up today's budget; retryAfterS = seconds to 00:00 VN and
// resetAt = that instant as ISO (always 17:00:00.000Z — Vietnam is UTC+7 all year). Adults skip the lookup.
// The ticket (HMAC, 60 s, single use — game/tickets.js) goes in the FIRST WebSocket message (HELLO), never in the URL.
// A ticket reserves a capacity slot until it is used or expires. An account that already has a live or resumable
// session always gets a ticket (the new connection replaces the old one: one session per account).
//
// Service 'tickets': the ticketer {issue, verify, consume, sweep} used by game/gateway.js.
import { PROTO_VERSION, API_ERR } from '../../../js/shared/protocol.js';
import { canPlay, isMinor, msUntilVnMidnight } from '../../../js/shared/safety.js';
import { httpError } from '../http/router.js';
import { createTicketer } from '../game/tickets.js';
import { chooseSpawn } from '../game/spawn.js';
import { AUTH_ERR } from './auth.js';

export function register(app) {
  const tickets = createTicketer({ key: app.config.secrets.ticketHmacKey });
  app.provide('tickets', tickets);
  const m = app.metrics.counter('join_total', 'POST /v1/join results');
  const rl = () => app.get('ratelimit');

  app.http.post('/v1/join', async (req) => {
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
    if (!canPlay(row.age_band)) { m.inc(1, { r: 'age' }); throw httpError(403, API_ERR.AGE_BLOCKED); }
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
    const q = app.get('queue').request(accountId, { hasSession: !!live });
    if (!q.ok) {
      m.inc(1, { r: 'queued' });
      return { queue: { position: q.position, etaS: q.etaS, retryAfterS: q.retryAfterS } };
    }
    const tier = Number.isInteger(b.tier) && b.tier >= 0 && b.tier <= 255 ? b.tier : 0;
    const t = tickets.issue(accountId, tier);
    if (!live) app.get('queue').reserve(t.nonce, accountId, t.exp);
    const sp = live
      ? { x: live.entity.x, z: live.entity.z, yaw: live.entity.yaw, id: 'resume' }
      : chooseSpawn(sessions.world, row.pos_x == null ? null : { x: row.pos_x, z: row.pos_z, yaw: row.yaw });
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
