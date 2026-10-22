// social/meet.js — OWNER: D1-11. Link "gặp tôi ở đây" (§0.1, §2.5 bảng 054, §2.7).
//
// The server mints an opaque 10-character Crockford code; only sha256(normalised code) is stored, so the database can
// never be turned back into working links and the raw code is shown to its creator exactly once. Two kinds:
//   • exact — only 16-17/18+ currently in the world, TTL MEET_EXACT_TTL_S (2 h): x/z = the SERVER's entity position
//     rounded to 0.1 m. No route ever returns those coordinates; /v1/join uses them only for somebody the server
//     allows (the creator, a friend, or an age-matrix pair of 16+ players), otherwise the link is ignored completely.
//   • area — everyone, TTL MEET_AREA_TTL_S (7 d): a public place the PLAYER must choose (SPAWNS). x = z = NULL — the
//     table CHECK enforces it, so a child's link can never carry a location and the server never picks a place from
//     the creator's position.
// Routes: POST /v1/meet · GET /v1/meet/mine (registered BEFORE /:code) · POST /v1/meet/revoke · GET /v1/meet/:code
// (public, 60/h/IP). MEET_LINKS off → 404 meet_not_found on every route and /v1/join ignores `meet`.
//
// Child safety (§0.2, fail closed): the band comes from the accounts row, never from the token or the body; NULL and
// u12 behave exactly like "under 16"; the body's `kind` field is ignored; a banned/deleted creator's links answer 404
// with no explanation. Nothing here logs a raw code or a coordinate (account id + kind + place id only).
import crypto from 'node:crypto';
import { API_ERR } from '../../../js/shared/protocol.js';
import { SPAWNS, nearestSpawn } from '../../../js/shared/spawns.js';
import { readsFree, canFriendByTea } from '../../../js/shared/trust.js';
import { httpError } from '../http/router.js';
import { createKeyedLimiter, ipKey, isExemptIp } from '../game/ratelimit.js';
import { isUuid } from '../chat/util.js';
import { AUTH_ERR } from '../api/auth.js';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';   // Crockford base32: no I, L, O, U
const CODE_LEN = 10;
const CODE_RE = new RegExp(`^[${ALPHABET}]{${CODE_LEN}}$`);
const PURGE_MS = 6 * 3_600_000;    // delete links expired for more than a day, every 6 h (§2.7)
const MAX_CODE_DRAWS = 8;
const MINUTE = 60_000;

const sha256 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest();

// Uppercase, drop what people might type around a code (spaces, dashes), then apply the Crockford look-alike map.
// The generator never produces I/L/O, so the mapping can only rescue a mistyped character.
export function normalizeCode(code) {
  return String(code ?? '').slice(0, 64).normalize('NFKC').toUpperCase().replace(/[^0-9A-Z]/g, '')
    .replace(/[IL]/g, '1').replace(/O/g, '0');
}

// Ten chars, at least two digits AND two letters, so the chat filter can recognise a shared code (§0.1). Redrawn
// until it qualifies; crypto.randomInt over the whole alphabet, never Math.random.
function makeCode() {
  for (;;) {
    let s = '';
    for (let i = 0; i < CODE_LEN; i++) s += ALPHABET[crypto.randomInt(ALPHABET.length)];
    const digits = (s.match(/[0-9]/g) || []).length;
    if (digits >= 2 && CODE_LEN - digits >= 2) return s;
  }
}

const placeById = (id) => (typeof id === 'string' ? SPAWNS.find((s) => s.id === id) || null : null);
const msOf = (v) => {
  if (v instanceof Date) return v.getTime();
  if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
  if (typeof v === 'string' && v.trim() !== '') return new Date(v).getTime();
  return NaN;
};
const isoOf = (v) => { const t = msOf(v); return Number.isFinite(t) ? new Date(t).toISOString() : null; };
// the only shape a route may expose: id + human name, never x/z/yaw (spread of a SPAWNS entry would leak them)
const placeJson = (p) => ({ id: p.id, name: p.name });

export function register(app, social) {
  const log = app.log && typeof app.log.child === 'function' ? app.log.child({ mod: 'social.meet' }) : app.log;
  const cfg = app.config.social || {};
  const exactTtlS = Number(cfg.meetExactTtlS) || 7200;
  const areaTtlS = Number(cfg.meetAreaTtlS) || 604800;
  const perDay = Number(cfg.meetPerDay) || 10;
  const chat = () => (app.has('chat') ? app.get('chat') : null);

  // Live feature switch (§0.1). Missing trust service = unknown state = OFF (fail closed).
  const switchOn = () => {
    try {
      const t = app.has('trust') ? app.get('trust') : null;
      return !!(t && typeof t.switch === 'function' && t.switch('meetLinks') === true);
    } catch { return false; }
  };

  // Bearer auth exactly like api/moderation.js accountOf().
  async function accountOf(req) {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!tok || tok.length > 4096) throw httpError(401, API_ERR.UNAUTHORIZED);
    const authSvc = app.has('auth') ? app.get('auth') : null;
    if (!authSvc || typeof authSvc.verifyAccess !== 'function') throw httpError(401, API_ERR.UNAUTHORIZED);
    const r = await authSvc.verifyAccess(tok).catch(() => null);
    const id = r?.accountId || r?.sub;
    if (!isUuid(id)) throw httpError(401, API_ERR.UNAUTHORIZED);
    return id;
  }

  // per-IP limiter for the public GET (60/h). Loopback/private addresses exempt like moderation.js (§2.7).
  const pubLimiter = createKeyedLimiter({ rate: 60 / 3600, burst: 60, max: 50_000 });
  const publicRate = (req) => {
    if (isExemptIp(req.ip)) return null;
    const k = ipKey(req.ip, 64);
    return pubLimiter.take(k) ? null : { retryAfterS: Math.max(1, pubLimiter.retryAfterS(k)) };
  };
  // Vòng sửa 1: the authenticated routes are limited too — per IP (like moderation.js; loopback/private exempt) and per
  // ACCOUNT before any DB work (a link spammer past MEET_CREATE_PER_DAY no longer costs two queries per request).
  const authIpLimiter = createKeyedLimiter({ rate: 60 / 60, burst: 60, max: 50_000 });
  const authRate = (req) => {
    if (isExemptIp(req.ip)) return null;
    const k = ipKey(req.ip, 64);
    return authIpLimiter.take(k) ? null : { retryAfterS: Math.max(1, authIpLimiter.retryAfterS(k)) };
  };
  const acctLimiter = createKeyedLimiter({ rate: 30 / 60, burst: 30, max: 50_000 });
  const acctGate = (me) => { if (!acctLimiter.take(me)) throw httpError(429, API_ERR.RATE_LIMITED); };
  // A creator whose band drops under 16 (self-service POST /v1/account/age or the owner's admin age route — both emit
  // account:age_band) loses every exact link at once: the row is DELETED (the table CHECK forbids an exact row without
  // x/z), so no stored position of a now-under-16 account survives (§0 rule 11).
  app.bus.on('account:age_band', ({ accountId, band } = {}) => {
    if (!isUuid(accountId) || readsFree(band ?? null)) return;
    Promise.resolve()
      .then(() => app.db.query(`DELETE FROM meet_links WHERE account_id = $1 AND kind = 'exact'`, [accountId]))
      .then((r) => { if (r && r.rowCount) log?.info?.('exact meet links dropped after age change', { accountId, rows: r.rowCount }); })
      .catch((e) => log?.warn?.('meet age-change cleanup failed', { accountId, err: e.message }));
  });
  app.bus.on('start', () => {
    app.timers.every(MINUTE, 'meet_rl_sweep', () => { pubLimiter.sweep(); authIpLimiter.sweep(); acctLimiter.sweep(); });
    app.timers.every(PURGE_MS, 'meet_purge', async () => {
      try {
        const r = await app.db.query(`DELETE FROM meet_links WHERE expires_at < now() - interval '1 day'`);
        if (r.rowCount) log?.info?.('meet links purged', { rows: r.rowCount });
      } catch (e) { log?.warn?.('meet purge failed', { err: e.message }); }
    });
  });

  // ---- service ------------------------------------------------------------------------------------------------------
  // resolve() is what /v1/join uses. null = no usable link (unknown / expired / revoked / creator banned, deleted or
  // gone / MEET_LINKS off) → join behaves as if `meet` were absent, never as an error. For an exact link `allowed`
  // says whether THIS joiner may use the coordinates:
  //   creator · server-side friend (D1-9; missing service = not a friend) · 16+ joiner AND canFriendByTea(joinerBand,
  //   creatorBand) with both bands read from the DATABASE. Nothing comes from the client/token.
  async function resolve(code, joinerAccountId, joinerBand) {
    if (!switchOn()) return null;
    const norm = normalizeCode(code);
    if (!CODE_RE.test(norm)) return null;
    let row;
    try {
      row = await app.db.one(
        `SELECT m.account_id, m.kind, m.place, m.x, m.z, m.expires_at, m.revoked_at, a.status, a.age_band
           FROM meet_links m JOIN accounts a ON a.id = m.account_id
          WHERE m.code_hash = $1`, [sha256(norm)]);
    } catch (e) {
      log?.warn?.('meet resolve failed — ignoring the link', { err: e.message });
      return null;
    }
    if (!row || row.revoked_at) return null;
    const expMs = msOf(row.expires_at);
    if (!Number.isFinite(expMs) || expMs <= Date.now()) return null;
    if (row.status !== 'active') return null;                        // banned / deleted / erased tombstone
    const c = chat();
    if (c && typeof c.isBanned === 'function' && c.isBanned(row.account_id)) return null;
    const place = placeById(row.place);
    if (!place) return null;
    if (row.kind === 'area') {
      return { kind: 'area', place, x: null, z: null, allowed: true, creatorId: row.account_id, expiresAtMs: expMs };
    }
    if (row.kind !== 'exact') return null;
    const x = Number(row.x), z = Number(row.z);
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    let allowed = joinerAccountId === row.account_id;
    if (!allowed) {
      // Vòng sửa 1: an exact position belongs only to a 16+ creator (the band is read NOW, from the DB) and never goes
      // to somebody either side has blocked. The JOINER's persistent set is loaded now (it holds both directions:
      // whom they block/mute + who blocks them) — a not-yet-loaded set must not deny every joiner; a failed load stays
      // CLOSED (UNKNOWN set: has() = true). The creator's in-RAM set covers a block whose DB write is still in flight.
      if (!readsFree(row.age_band ?? null)) return { kind: 'exact', place, x, z, allowed: false, creatorId: row.account_id, expiresAtMs: expMs };
      let blocked = true;
      try {
        const cs = social && typeof social.sessionOf === 'function' ? social.sessionOf(row.account_id) : null;
        const ram = !!(cs && cs.blocked && typeof cs.blocked.has === 'function' && cs.blocked.has(joinerAccountId));
        const c2 = chat();
        const set = c2 && typeof c2.loadAccount === 'function' ? await c2.loadAccount(joinerAccountId) : null;
        blocked = ram || !!(set && set.has(row.account_id));
      } catch { blocked = true; }
      if (blocked) return { kind: 'exact', place, x, z, allowed: false, creatorId: row.account_id, expiresAtMs: expMs };
    }
    if (!allowed && app.has('friends')) {
      try { allowed = (await app.get('friends').isFriend(joinerAccountId, row.account_id)) === true; }
      catch { allowed = false; }                                     // friends service broken = not a friend
    }
    if (!allowed) allowed = readsFree(joinerBand) && canFriendByTea(joinerBand, row.age_band ?? null);
    return { kind: 'exact', place, x, z, allowed, creatorId: row.account_id, expiresAtMs: expMs };
  }

  const svc = { resolve };
  app.provide('meet', svc);

  // ---- POST /v1/meet ------------------------------------------------------------------------------------------------
  app.http.post('/v1/meet', async (req) => {
    if (!switchOn()) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const me = await accountOf(req);
    acctGate(me);
    const row = await app.db.one('SELECT status, age_band FROM accounts WHERE id = $1', [me]);
    if (!row) throw httpError(401, API_ERR.UNAUTHORIZED);
    if (row.status === 'deleted') throw httpError(401, API_ERR.UNAUTHORIZED);
    const c = chat();
    if (row.status !== 'active' || (c && typeof c.isBanned === 'function' && c.isBanned(me))) {
      throw httpError(403, AUTH_ERR.BANNED);
    }
    const b = req.json && typeof req.json === 'object' && !Array.isArray(req.json) ? req.json : {};
    const band = row.age_band ?? null;
    const exactOk = readsFree(band);                  // 16-17 / 18+ only; NULL and every younger band are "child"
    const hasPlace = b.place !== undefined && b.place !== null;
    const wanted = hasPlace ? placeById(b.place) : null;

    let kind, place, x = null, z = null, ttlS;
    if (!hasPlace && exactOk) {
      // exact: the creator must be IN the world; coordinates are the server's entity position, never the client's.
      const s = app.has('sessions') ? app.get('sessions').get(me) : null;
      const inWorld = s && (s.state === 'active' || s.state === 'limbo') && s.entity;
      if (!inWorld) throw httpError(409, API_ERR.NOT_IN_WORLD);
      x = Math.round(Number(s.entity.x) * 10) / 10;
      z = Math.round(Number(s.entity.z) * 10) / 10;
      if (!Number.isFinite(x) || !Number.isFinite(z)) throw httpError(409, API_ERR.NOT_IN_WORLD);
      kind = 'exact';
      ttlS = exactTtlS;
      place = SPAWNS[nearestSpawn(x, z)];             // coarse human hint only; the route never exposes it as x/z
    } else {
      // area: the player MUST choose a public place. Under 16/NULL without `place` → 400 bad_place (the server never
      // picks an area from the creator's position); `kind` in the body is ignored completely.
      if (!hasPlace) throw httpError(400, API_ERR.BAD_PLACE);
      if (!wanted) throw httpError(400, API_ERR.BAD_PLACE);
      kind = 'area';
      ttlS = areaTtlS;
      place = wanted;
    }

    // MEET_CREATE_PER_DAY links per account in the last 24 h (revoked/expired ones still count: they were created).
    const n = await app.db.one(
      `SELECT count(*)::int AS n FROM meet_links WHERE account_id = $1 AND created_at > now() - interval '24 hours'`, [me]);
    if ((Number(n?.n) || 0) >= perDay) throw httpError(429, API_ERR.RATE_LIMITED);

    let code = null, inserted = null;
    for (let i = 0; i < MAX_CODE_DRAWS && !inserted; i++) {
      code = makeCode();
      inserted = await app.db.one(
        `INSERT INTO meet_links (code_hash, account_id, kind, place, x, z, expires_at)
         VALUES ($1, $2, $3, $4, $5, $6, now() + ($7::int * interval '1 second'))
         ON CONFLICT (code_hash) DO NOTHING
         RETURNING expires_at`,
        [sha256(code), me, kind, place.id, x, z, ttlS]);
    }
    if (!inserted) throw httpError(500, API_ERR.INTERNAL);
    // no raw code and no coordinate in the log (§2.7)
    log?.info?.('meet link created', { accountId: me, kind, place: place.id });
    return {
      code,
      kind,
      place: placeJson(place),
      expiresAt: isoOf(inserted.expires_at),
      url: '#meet=' + code,
    };
  }, { rateLimit: authRate });

  // ---- GET /v1/meet/mine (MUST be registered before /v1/meet/:code) -------------------------------------------------
  app.http.get('/v1/meet/mine', async (req) => {
    if (!switchOn()) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const me = await accountOf(req);
    acctGate(me);
    const row = await app.db.one('SELECT status FROM accounts WHERE id = $1', [me]);
    if (!row || row.status === 'deleted') throw httpError(401, API_ERR.UNAUTHORIZED);
    const r = await app.db.query(
      `SELECT substring(encode(code_hash, 'hex'), 1, 12) AS id, kind, place, expires_at
         FROM meet_links
        WHERE account_id = $1 AND revoked_at IS NULL AND expires_at > now()
        ORDER BY created_at DESC`, [me]);
    return {
      links: r.rows.map((l) => {
        const p = placeById(l.place);
        return { id: l.id, kind: l.kind, place: { id: l.place, name: p ? p.name : l.place }, expiresAt: isoOf(l.expires_at) };
      }),
    };
  }, { rateLimit: authRate });

  // ---- POST /v1/meet/revoke -----------------------------------------------------------------------------------------
  app.http.post('/v1/meet/revoke', async (req) => {
    if (!switchOn()) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const me = await accountOf(req);
    acctGate(me);
    const row = await app.db.one('SELECT status FROM accounts WHERE id = $1', [me]);
    if (!row || row.status === 'deleted') throw httpError(401, API_ERR.UNAUTHORIZED);
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const id = typeof b.id === 'string' ? b.id.trim().toLowerCase() : '';
    // `id` = exactly the 12 hex chars handed out by /mine (Opus: a 1-char prefix would revoke a random own link).
    if (!/^[0-9a-f]{12}$/.test(id)) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const up = await app.db.query(
      `UPDATE meet_links SET revoked_at = now()
        WHERE account_id = $1 AND revoked_at IS NULL AND encode(code_hash, 'hex') LIKE $2 || '%'`, [me, id]);
    if (!up.rowCount) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    log?.info?.('meet link revoked', { accountId: me });
    return { ok: true };
  }, { rateLimit: authRate });

  // ---- GET /v1/meet/:code (public, no auth) -------------------------------------------------------------------------
  app.http.get('/v1/meet/:code', async (req) => {
    if (!switchOn()) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const norm = normalizeCode(req.params.code);
    if (!CODE_RE.test(norm)) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const row = await app.db.one(
      `SELECT m.account_id, m.kind, m.place, m.expires_at, m.revoked_at, a.status
         FROM meet_links m JOIN accounts a ON a.id = m.account_id
        WHERE m.code_hash = $1`, [sha256(norm)]);
    if (!row || row.revoked_at || row.status !== 'active') throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const c = chat();
    if (c && typeof c.isBanned === 'function' && c.isBanned(row.account_id)) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const expMs = msOf(row.expires_at);
    if (!Number.isFinite(expMs) || expMs <= Date.now()) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    const place = placeById(row.place);
    if (!place) throw httpError(404, API_ERR.MEET_NOT_FOUND);
    // NEVER x/z, never the creator's name — even for an exact link (§2.7).
    return { kind: row.kind, place: placeJson(place), expiresAt: new Date(expMs).toISOString() };
  }, { rateLimit: publicRate });
}
