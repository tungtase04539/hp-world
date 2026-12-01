import { supabaseUser, reconcileSupabaseAccounts, checkLoadTest } from './supabase_user.js';
import { deletionAlertId } from '../alert-journal.js'; // SESS1
// api/auth.js — OWNER: S2. Guest accounts with invite codes, refresh-token rotation, recovery codes (SPEC §3.1),
// plus the self-declared age band (Đợt 0 / DOT0_SPEC §2.6, D0-3).
//   POST /v1/auth/guest   {nickname, deviceId, inviteCode, appearance?, ageBand} → 200 {accessToken, accessExpiresIn,
//                         refreshToken, refreshExpiresAt, recoveryCode, account}
//   POST /v1/auth/refresh {refreshToken}                    → 200 {accessToken, accessExpiresIn, refreshToken, refreshExpiresAt, account}
//   POST /v1/auth/recover {code, deviceId}                  → 200 {accessToken, accessExpiresIn, refreshToken, refreshExpiresAt, account}
//   POST /v1/account/age  {accessToken, ageBand}            → 200 {account} · 400 bad_age_band · 401 unauthorized ·
//                         403 age_change_denied (raise after a declaration) · 403 age_blocked (u12: stored, then refused)
//   POST /v1/account/delete-request {accessToken}           → 200 {request: {id, status, requestedAt}, already} ·
//                         401 unauthorized · 429 rate_limited {retryAfterS}   (Đợt 0 D0-15S: only a request — the owner
//                         erases from the admin page; every other body field is ignored, never stored or logged)
//   POST /v1/auth/recovery/rotate {accessToken}             → 200 {recoveryCode} (12 ký tự, mã cũ hết hiệu lực NGAY
//                         trong cùng câu UPDATE) · 401 unauthorized (bia mộ = không tồn tại) · 429 (3/ngày/tài khoản)
//   account = {id, kind, nickname, discriminator, displayName, ageBand}      displayName = "Nick#1234"
// Errors: JSON {error: code}: 400 bad_request | device_invalid | nickname_invalid {reason} | age_band_required |
//   bad_age_band ; 403 invite_required | invite_invalid | banned | age_blocked | age_change_denied ; 401 unauthorized |
//   refresh_reused | recovery_invalid ; 409 refresh_race | nickname_taken ; 429 rate_limited {retryAfterS}.
// Age band: NEW guests must declare one (5 exact bands of js/shared/safety.js); 'u12' is refused before anything is
// created. Only the BAND is stored (accounts.age_band + age_set_at) — never a birth date/year. A player may only keep
// or LOWER the band; raising needs the owner's admin page. The band is read from the DB at every decision, never from
// the JWT (see issueAccess: the token carries no age claim).
//
// Tokens
// - Access: JWT EdDSA (Ed25519 key config.secrets.jwtPrivateKey, header kid = jwtKid), 15 min, iss 'hp-world',
//   aud 'hp-world-play', sub = account id, claims dn (display name), k (kind).
// - Refresh: 256-bit random (base64url, 43 chars), only sha256 stored, rotated on every use (rotated_from chain),
//   180 days. Re-using a rotated token revokes every refresh token of the account (theft signal), except within
//   REFRESH_RACE_S of the rotation (double-submit) → 409 refresh_race. A successful rotation also draws from a
//   per-account limiter (LIMITS.refreshAccount), so a chain cannot mint new token hashes (and new limiter buckets)
//   without bound. Revoked rows are purged after REUSE_RETENTION_DAYS (the window in which reuse is still detected).
// - Recovery code: 12 chars from an unambiguous alphabet (no I L O 0 1), shown ONCE as XXXX-XXXX-XXXX, only
//   HMAC-SHA256(RECOVERY_PEPPER, normalised code) stored (accounts.recovery_hash, recovery_hash_v = 2). The pepper is a
//   secret in server/.env, never in the DB, so a leaked dump alone cannot be brute-forced offline (fixer round 1,
//   SEC-5). Legacy v1 rows (plain sha256) are upgraded on their next successful recovery. It stays valid (it is the key
//   to the account on a new device).
// - Invite codes (closed test): sha256 of the normalised code in invites.code_hash; each use decrements uses_left
//   atomically inside the account-creation transaction. Helpers for the admin page (S3): generateInviteCode,
//   normalizeCode, hashCode, createInviteBatch.
// Google link = GĐ2: identities.provider 'google' is ready; linkIdentity() is the "link, never merge" extension point
// (no route yet). "Link, never merge" keeps the same accounts.id, so the age band, play time and sanction history
// follow the account unchanged when a Google identity is attached (D0-3).
//
// Service 'auth': { issueAccess(account) → Promise<string>, verifyAccess(token) → Promise<claims | null>,
//                   verifyActive(token) → claims or HTTP 401/403, revoke(accountId) → void,
//                   newRefresh(q, accountId, deviceId) → {refreshToken, refreshExpiresAt},
//                   session(account, refresh) → {accessToken, accessExpiresIn, refreshToken, refreshExpiresAt, account},
//                   publicJwk() → JWK of the verification key, createInviteBatch(opts) }
import crypto from 'node:crypto';
import { SignJWT, jwtVerify, exportJWK } from 'jose';
import { API_ERR, KICK_REASON } from '../../../js/shared/protocol.js';
import { AGE_BANDS, isAgeBand, canPlay } from '../../../js/shared/safety.js';
import { normalize as normalizeText, checkNickname } from '../../../js/shared/textfilter.js';
import { httpError } from '../http/router.js';

export const AUTH = Object.freeze({
  ISS: 'hp-world',
  AUD: 'hp-world-play',
  ACCESS_S: 15 * 60,
  REFRESH_DAYS: 180,
  REFRESH_RACE_S: 30,
  REUSE_RETENTION_DAYS: 14,       // rotated/revoked rows kept this long for reuse detection, then purged
  CODE_ALPHABET: 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
  RECOVERY_LEN: 12,
  INVITE_LEN: 10,
});
export const AUTH_ERR = Object.freeze({
  DEVICE_INVALID: 'device_invalid', BANNED: 'banned', REFRESH_REUSED: 'refresh_reused', REFRESH_RACE: 'refresh_race',
  RECOVERY_INVALID: 'recovery_invalid', NICK_TAKEN: 'nickname_taken',
});

const DEVICE_RE = /^[A-Za-z0-9_-]{8,64}$/;
const sha256 = (s) => crypto.createHash('sha256').update(s).digest();

export function randomCode(len, alphabet = AUTH.CODE_ALPHABET) {
  let s = '';
  for (let i = 0; i < len; i++) s += alphabet[crypto.randomInt(alphabet.length)];
  return s;
}
// uppercase, drop everything but letters/digits (spaces, dashes, dots typed by people)
export function normalizeCode(code) {
  return String(code ?? '').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
export const hashCode = (code) => sha256(normalizeCode(code));
export const formatCode = (c, group = 4) => c.match(new RegExp(`.{1,${group}}`, 'g')).join('-');
export const generateInviteCode = () => formatCode(randomCode(AUTH.INVITE_LEN), 5);
export const generateRecoveryCode = () => formatCode(randomCode(AUTH.RECOVERY_LEN), 4);
export const hashToken = (t) => sha256(String(t));
// peppered recovery-code hash (v2)
export const recoveryHasher = (pepper) => (code) => crypto.createHmac('sha256', String(pepper)).update(normalizeCode(code)).digest();

// Create `count` invite codes. Returns the PLAIN codes (show once; only hashes are stored).
export async function createInviteBatch(db, { count = 1, uses = 1, expiresAt = null, batch = null, note = null, createdBy = 'admin' } = {}) {
  const n = Math.max(1, Math.min(1000, count | 0));
  const u = Math.max(1, Math.min(100000, uses | 0));
  const codes = [];
  for (let i = 0; i < n; i++) codes.push(generateInviteCode());
  await db.tx(async (q) => {
    for (const c of codes) {
      await q.query(`INSERT INTO invites (code_hash, batch, uses_left, uses_total, expires_at, created_by, note) VALUES ($1, $2, $3, $3, $4, $5, $6)`,
        [hashCode(c), batch, u, expiresAt, createdBy, note]);
    }
  });
  return codes;
}

// GĐ2 extension point ("link, never merge"): attach provider/subject to accountId. Returns {ok} or {ok: false,
// conflictAccountId} when the identity already belongs to another account (the UI asks which progress to keep).
// D0-3 note: because a link never merges accounts, accounts.id (and therefore age_band, play time and the sanction
// history) stays exactly the same when a Google identity is attached — no age question is asked again.
export async function linkIdentity(db, accountId, provider, subject, email = null) {
  const cur = await db.one('SELECT account_id FROM identities WHERE provider = $1 AND subject = $2', [provider, subject]);
  if (cur && cur.account_id !== accountId) return { ok: false, conflictAccountId: cur.account_id };
  if (!cur) await db.query('INSERT INTO identities (provider, subject, account_id, email) VALUES ($1, $2, $3, $4)', [provider, subject, accountId, email]);
  return { ok: true };
}

function accountJson(r) {
  return {
    id: r.id, kind: r.kind, nickname: r.nickname, discriminator: r.discriminator, displayName: r.display_name,
    ageBand: r.age_band ?? null,   // NULL = legacy account that never declared a band (treated as a minor)
  };
}

export function createAuth({ config, db, now = () => performance.now() }) {
  const priv = crypto.createPrivateKey({ key: Buffer.from(config.secrets.jwtPrivateKey, 'base64'), format: 'der', type: 'pkcs8' });
  const pub = crypto.createPublicKey(priv);
  const kid = config.secrets.jwtKid;

  // Per-instance status only: active rows live for a fixed second from read completion.
  // Monotonic time and insertion order let lazy expiry stop at the first live entry.
  const TTL_MS = 1000, MAX_STATUS = 4096;
  const active = new Map(), pending = new Map();
  const expire = at => {
    for (const [id, entry] of active) {
      if (entry.expiresAt > at) break;
      active.delete(id);
    }
  };
  const revoke = id => {
    active.delete(id);
    const slot = pending.get(id);
    // Keep the generation only while readers exist; no tombstone table grows on revoke.
    if (slot) slot.generation = {};
  };
  const startRead = (id, slot) => {
    const read = { generation: slot.generation, done: false };
    slot.read = read;
    read.promise = Promise.resolve().then(() => db.one('SELECT status FROM accounts WHERE id = $1', [id])).then(row => {
      read.status = row?.status ?? null;
      read.expiresAt = now() + TTL_MS;
      if (read.status === 'active' && read.generation === slot.generation) {
        expire(read.expiresAt - TTL_MS);
        active.delete(id);
        if (active.size >= MAX_STATUS) active.delete(active.keys().next().value);
        active.set(id, { expiresAt: read.expiresAt });
      }
    }).finally(() => { read.done = true; });
    return read;
  };

  const issueAccess = (acc) => new SignJWT({ dn: acc.displayName || acc.display_name || '', k: acc.kind || 'guest' })
    .setProtectedHeader({ alg: 'EdDSA', kid, typ: 'JWT' })
    .setSubject(acc.id).setIssuer(AUTH.ISS).setAudience(AUTH.AUD)
    .setIssuedAt().setExpirationTime(`${AUTH.ACCESS_S}s`)
    .sign(priv);
  const claimsFor = (claims, status, activeOnly) => {
    if (claims && status === 'active') return claims;
    if (claims && status === 'banned') {
      if (activeOnly) throw httpError(403, AUTH_ERR.BANNED);
      return claims; // Identity/recovery/deletion rights are independent of permission to play.
    }
    if (activeOnly) throw httpError(401, 'unauthorized');
    return null;
  };
  const verify = async (token, activeOnly) => {
    if (typeof token !== 'string' || token.length > 2048) return claimsFor(null, null, activeOnly);
    let claims;
    try {
      const { payload, protectedHeader } = await jwtVerify(token, pub, { issuer: AUTH.ISS, audience: AUTH.AUD, algorithms: ['EdDSA'] });
      if (protectedHeader.kid === kid && typeof payload.sub === 'string') claims = payload;
    } catch { /* Only JWT validation failures become unauthorized; DB failures must propagate. */ }
    if (!claims) return claimsFor(null, null, activeOnly);
    const id = claims.sub;
    expire(now());
    if (active.has(id)) return claims;
    let slot = pending.get(id);
    if (!slot) {
      // Bound distinct pending subjects too; overload fails closed, without an uncached DB flood.
      if (pending.size >= MAX_STATUS) throw httpError(503, 'service_unavailable');
      slot = { generation: {}, users: 0, read: null };
      pending.set(id, slot);
    }
    slot.users++;
    try {
      // Settled non-active results are never reused by a new caller.
      let read = !slot.read || slot.read.done ? startRead(id, slot) : slot.read;
      for (;;) {
        await read.promise; // Always the pool's db.one, before any caller transaction.
        if (read.generation !== slot.generation || read.status === 'active' && now() >= read.expiresAt) {
          read = slot.read !== read && !slot.read.done ? slot.read : startRead(id, slot);
          continue;
        }
        // No await between the generation check and returning claims. Keep the slot until
        // every reader finishes, including when its cache entry was evicted meanwhile.
        return claimsFor(claims, read.status, activeOnly);
      }
    } finally {
      if (--slot.users === 0) pending.delete(id);
    }
  };
  const verifyAccess = token => verify(token, false);
  const verifyActive = token => verify(token, true);
  // new refresh token for an account (inside a transaction q or on db)
  const newRefresh = async (q, accountId, deviceId, rotatedFrom = null) => {
    const token = crypto.randomBytes(32).toString('base64url');
    const exp = new Date(Date.now() + (config.db.schema === 'game' ? 1 : AUTH.REFRESH_DAYS) * 86400 * 1000);
    await q.query(`INSERT INTO refresh_tokens (account_id, token_hash, device_id, expires_at, rotated_from) VALUES ($1, $2, $3, $4, $5)`,
      [accountId, hashToken(token), deviceId, exp, rotatedFrom]);
    return { refreshToken: token, refreshExpiresAt: exp.toISOString() };
  };
  const session = async (acc, refresh) => ({
    accessToken: await issueAccess(acc), accessExpiresIn: AUTH.ACCESS_S, ...refresh, account: accountJson(acc),
  });
  return { issueAccess, verifyAccess, verifyActive, revoke, newRefresh, session, pub, kid, publicJwk: async () => ({ ...(await exportJWK(pub)), kid, alg: 'EdDSA', use: 'sig' }) };
}

// Housekeeping for refresh_tokens (the hourly 'refresh_purge' timer below):
// - expired rows: kept 7 days past expiry (the old rule), then deleted;
// - revoked rows (rotated away, or revoked by reuse detection): kept REUSE_RETENTION_DAYS so presenting an old token
//   still answers refresh_reused and revokes the account's live tokens, then deleted. Deleting a rotated row also sets
//   its successor's rotated_from to NULL (FK ON DELETE SET NULL); that edge only matters while the old row exists, so
//   the successor (which may still be the live token) is unaffected.
export async function purgeRefreshTokens(db) {
  // DB clock on both arms (revoked_at is written with the DB's now())
  const r = await db.query(`DELETE FROM refresh_tokens WHERE expires_at < now() - interval '7 days'
      OR revoked_at < now() - ($1::integer * interval '1 day')`, [AUTH.REUSE_RETENTION_DAYS]);
  return r.rowCount;
}

export function register(app, { now } = {}) {
  const log = app.log.child({ mod: 'auth' });
  const { config, db } = app;
  if (config.db.schema === 'game') app.timers.every(2000, 'supabase_account_reconcile', () => reconcileSupabaseAccounts(app));
  const auth = createAuth({ config, db, now });
  const m = app.metrics.counter('auth_total', 'auth API results');
  const rl = () => app.get('ratelimit');
  app.provide('auth', {
    issueAccess: auth.issueAccess, verifyAccess: auth.verifyAccess, newRefresh: auth.newRefresh, session: auth.session,
    verifyActive: auth.verifyActive, revoke: auth.revoke,
    publicJwk: auth.publicJwk, createInviteBatch: (o) => createInviteBatch(db, o),
  });
  const offDeleted = app.bus.on('account:deleted', e => auth.revoke(e.accountId));
  app.onStop?.(() => offDeleted?.());

  const ipLimit = (name) => (req) => rl().checkHttp(name, req.ip, { ip: true });
  const limit = (name, key) => {
    const r = rl().checkHttp(name, key);
    if (r) throw httpError(429, API_ERR.RATE_LIMITED, { retryAfterS: r.retryAfterS });
  };
  const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);
  const newRefresh = auth.newRefresh;
  const recoveryHash = recoveryHasher(config.secrets.recoveryPepper);

  // ---- POST /v1/auth/guest ----------------------------------------------------------------------------------------
  app.http.post('/v1/auth/guest', async (req) => {
    if (app.has('supabaseIdentity') && app.get('supabaseIdentity').enabled) throw httpError(409, 'supabase_required');
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    checkLoadTest(b, process.env.NODE_ENV === 'production' ? 'production' : config.env);
    const supabase = config.db.schema === 'game' ? await supabaseUser(config, b.supabaseAccessToken) : null;
    if (supabase) {
      const existing = await db.one(`SELECT a.*, c.nickname, c.discriminator, c.display_name FROM accounts a LEFT JOIN characters c ON c.account_id=a.id WHERE a.id=$1`, [supabase.id]);
      if (existing) {
        if (existing.status !== 'active' || !canPlay(existing.age_band)) throw httpError(403, 'banned');
        const refresh = await db.tx(q => auth.newRefresh(q, existing.id, null));
        return auth.session(existing, refresh);
      }
    }
    const creationLimit = config.db.schema === 'game' ? ipLimit('guestIp')(req) : null;
    if (creationLimit) throw httpError(429, API_ERR.RATE_LIMITED, { retryAfterS: creationLimit.retryAfterS });
    if (app.has('operations')) await app.get('operations').registration(req, b);
    const nickRaw = str(b.nickname, 64);
    const deviceId = str(b.deviceId, 64);
    const invite = b.inviteCode == null ? '' : str(b.inviteCode, 64);
    if (nickRaw === null || invite === null) { m.inc(1, { r: 'guest_bad' }); throw httpError(400, API_ERR.BAD_REQUEST); }
    if (!deviceId || !DEVICE_RE.test(deviceId)) { m.inc(1, { r: 'guest_bad' }); throw httpError(400, AUTH_ERR.DEVICE_INVALID); }
    // Age band FIRST (DOT0_SPEC §2.6): before the device limiter, the nickname/invite checks and the DB transaction,
    // so a refused declaration creates nothing and never spends an invite code.
    const ageBand = b.ageBand;
    if (ageBand === undefined || ageBand === null) { m.inc(1, { r: 'guest_age_required' }); throw httpError(400, API_ERR.AGE_BAND_REQUIRED); }
    if (typeof ageBand !== 'string' || !isAgeBand(ageBand)) { m.inc(1, { r: 'guest_age_bad' }); throw httpError(400, API_ERR.BAD_AGE_BAND); }
    if (!canPlay(ageBand)) { m.inc(1, { r: 'guest_age_blocked' }); throw httpError(403, API_ERR.AGE_BLOCKED); }
    // Nickname check (pure, no DB) BEFORE the device limiter: a name refused by the filter must not spend the device's
    // guest token (burst 5, 1 per 12 min) — the limiter is taken right before the DB transaction instead.
    const nickname = normalizeText(nickRaw);
    const chat = app.has('chat') ? app.get('chat') : null;
    const nc = chat ? chat.nicknameCheck(nickname) : checkNickname(nickname);
    if (!nc || !nc.ok) { m.inc(1, { r: 'guest_nick' }); throw httpError(400, API_ERR.NICK_INVALID, { reason: nc?.reason || 'invalid' }); }
    let appearance = null;
    if (typeof b.appearance === 'string' && /^[0-9a-fA-F]{16}$/.test(b.appearance)) appearance = Buffer.from(b.appearance, 'hex');
    if (!appearance) appearance = crypto.randomBytes(8);
    const code = config.demo?.public ? '' : normalizeCode(invite);
    if (!config.demo?.public && config.inviteRequired && !code) { m.inc(1, { r: 'guest_noinvite' }); throw httpError(403, API_ERR.INVITE_REQUIRED); }
    limit('guestDevice', deviceId);
    const recovery = generateRecoveryCode();

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const out = await db.tx(async (q) => {
          if (app.has('operations')) await app.get('operations').quota(q, req.ip);
          let inviteId = null;
          if (code) {
            const inv = await q.one(`UPDATE invites SET uses_left = uses_left - 1
                WHERE code_hash = $1 AND uses_left > 0 AND (expires_at IS NULL OR expires_at > now()) RETURNING id`, [hashCode(code)]);
            if (!inv) throw httpError(403, API_ERR.INVITE_INVALID);
            inviteId = inv.id;
          }
          // Only the age BAND is stored; every other field of the body (birthYear, phone, …) is ignored, never logged.
          const acc = await q.one(`INSERT INTO accounts (id, kind, invite_id, recovery_hash, recovery_hash_v, last_seen, age_band, age_set_at)
              VALUES ($4, 'guest', $1, $2, 2, now(), $3, now())
              RETURNING id, kind, age_band`, [inviteId, recoveryHash(recovery), ageBand, supabase?.id || crypto.randomUUID()]);
          await q.query(`INSERT INTO identities (provider, subject, account_id) VALUES ('device', $1, $2) ON CONFLICT DO NOTHING`, [deviceId, acc.id]);
          const taken = await q.query('SELECT discriminator FROM characters WHERE lower(nickname) = lower($1)', [nickname]);
          if (taken.rows.length >= 10000) throw httpError(409, AUTH_ERR.NICK_TAKEN);
          const used = new Set(taken.rows.map((r) => r.discriminator));
          let d;
          do { d = crypto.randomInt(10000); } while (used.has(d));
          const dn = `${nickname}#${String(d).padStart(4, '0')}`;
          await q.query(`INSERT INTO characters (account_id, nickname, discriminator, display_name, appearance) VALUES ($1, $2, $3, $4, $5)`,
            [acc.id, nickname, d, dn, appearance]);
          const refresh = await newRefresh(q, acc.id, deviceId);
          return { acc: { id: acc.id, kind: acc.kind, nickname, discriminator: d, display_name: dn, displayName: dn, age_band: acc.age_band }, refresh };
        });
        m.inc(1, { r: 'guest_ok' });
        log.info('guest account created', { account: out.acc.id, name: out.acc.display_name });
        return { ...(await auth.session(out.acc, out.refresh)), recoveryCode: recovery };
      } catch (e) {
        if (e && e.status) { m.inc(1, { r: 'guest_' + e.code }); throw e; }
        if (e && e.code === '23505' && attempt < 4) continue;    // unique race (name#discriminator) → retry
        throw e;
      }
    }
    throw httpError(409, AUTH_ERR.NICK_TAKEN);
  }, { rateLimit: config.db.schema === 'game' ? ipLimit('refreshIp') : ipLimit('guestIp') });

  // ---- POST /v1/auth/refresh --------------------------------------------------------------------------------------
  app.http.post('/v1/auth/refresh', async (req) => {
    checkLoadTest(req.json || {}, process.env.NODE_ENV === 'production' ? 'production' : config.env);
    const tok = str(req.json?.refreshToken, 128);
    if (!tok) throw httpError(400, API_ERR.BAD_REQUEST);
    const h = hashToken(tok);
    limit('refreshToken', h.toString('hex'));
    const row = await db.one(`SELECT rt.id, rt.account_id, rt.device_id, rt.expires_at, rt.revoked_at, a.status, a.kind, a.age_band,
          c.nickname, c.discriminator, c.display_name,
          EXISTS (SELECT 1 FROM refresh_tokens x WHERE x.rotated_from = rt.id) AS rotated
        FROM refresh_tokens rt JOIN accounts a ON a.id = rt.account_id LEFT JOIN characters c ON c.account_id = a.id
        WHERE rt.token_hash = $1`, [h]);
    if (!row) { m.inc(1, { r: 'refresh_unknown' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    if (row.revoked_at && !row.rotated) { m.inc(1, { r: 'refresh_revoked' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    if (row.revoked_at) {
      if (Date.now() - new Date(row.revoked_at).getTime() < AUTH.REFRESH_RACE_S * 1000) { m.inc(1, { r: 'refresh_race' }); throw httpError(409, AUTH_ERR.REFRESH_RACE); }
      await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE account_id = $1 AND revoked_at IS NULL', [row.account_id]);
      m.inc(1, { r: 'refresh_reused' });
      log.warn('refresh token reuse: all sessions of the account revoked', { account: row.account_id });
      throw httpError(401, AUTH_ERR.REFRESH_REUSED);
    }
    if (new Date(row.expires_at).getTime() <= Date.now()) { m.inc(1, { r: 'refresh_expired' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    if (config.db.schema === 'game') {
      const identity = await supabaseUser(config, req.json?.supabaseAccessToken, { fresh: true });
      if (identity.id !== row.account_id) throw httpError(401, API_ERR.UNAUTHORIZED);
    }
    if (row.status !== 'active') { m.inc(1, { r: 'refresh_banned' }); throw httpError(403, AUTH_ERR.BANNED); }
    // Per ACCOUNT, after every rejection path above: a chain presenting its newly returned token each time would
    // otherwise get a fresh refreshToken bucket every call. A 429 must not rotate or consume the presented token — the
    // client retries the same token once the bucket refills. Reuse detection is never masked by this limit.
    limit('refreshAccount', row.account_id);
    const out = await db.tx(async (q) => {
      // Always lock account before token. Provider verification stays outside q; local truth must be read again
      // under these locks, including the fields returned in the session and the token's device/rotation edge.
      const refreshAccount = await q.one(`SELECT a.id, a.status, a.kind, a.age_band,
          c.nickname, c.discriminator, c.display_name
        FROM accounts a LEFT JOIN characters c ON c.account_id = a.id WHERE a.id = $1 FOR UPDATE OF a`, [row.account_id]);
      if (!refreshAccount || refreshAccount.status === 'deleted') { m.inc(1, { r: 'refresh_unknown' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
      if (refreshAccount.status !== 'active') { m.inc(1, { r: 'refresh_banned' }); throw httpError(403, AUTH_ERR.BANNED); }
      const refreshRow = await q.one(`SELECT rt.id, rt.account_id, rt.device_id, rt.revoked_at,
          EXISTS (SELECT 1 FROM refresh_tokens x WHERE x.rotated_from = rt.id) AS rotated
        FROM refresh_tokens rt WHERE rt.id = $1 AND rt.account_id = $2 AND rt.token_hash = $3 FOR UPDATE OF rt`, [row.id, refreshAccount.id, h]);
      if (!refreshRow) { m.inc(1, { r: 'refresh_unknown' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
      if (refreshRow.revoked_at && !refreshRow.rotated) { m.inc(1, { r: 'refresh_revoked' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
      // The upfront check handles old-token reuse. A rotation that won while this request waited is a double submit.
      if (refreshRow.revoked_at) { m.inc(1, { r: 'refresh_race' }); throw httpError(409, AUTH_ERR.REFRESH_RACE); }
      // clock_timestamp() observes expiry even after a lock wait; now() would still be the transaction start time.
      const upd = await q.query(`UPDATE refresh_tokens SET revoked_at = clock_timestamp()
        WHERE id = $1 AND revoked_at IS NULL AND expires_at > clock_timestamp() RETURNING id`, [refreshRow.id]);
      if (!upd.rows.length) { m.inc(1, { r: 'refresh_expired' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
      const refresh = await newRefresh(q, refreshAccount.id, refreshRow.device_id, refreshRow.id);
      await q.query('UPDATE accounts SET last_seen = now() WHERE id = $1', [refreshAccount.id]);
      return { account: refreshAccount, refresh };
    });
    m.inc(1, { r: 'refresh_ok' });
    return auth.session(out.account, out.refresh);
  }, { rateLimit: ipLimit('refreshIp') });

  // ---- POST /v1/auth/recover --------------------------------------------------------------------------------------
  app.http.post('/v1/auth/recover', async (req) => {
    const code = normalizeCode(str(req.json?.code, 64) || '');
    const deviceId = str(req.json?.deviceId, 64);
    if (!deviceId || !DEVICE_RE.test(deviceId)) throw httpError(400, AUTH_ERR.DEVICE_INVALID);
    // malformed codes are refused before any accounting; the server-wide counter only ALERTS (fixer round 1, SEC-4: a
    // refusing global bucket let ~10 addresses lock every player out of recovery). Per IP (/48) + per device hold.
    if (code.length !== AUTH.RECOVERY_LEN || /[^A-Z0-9]/.test(code)) { m.inc(1, { r: 'recover_bad' }); throw httpError(401, AUTH_ERR.RECOVERY_INVALID); }
    limit('recoverDevice', deviceId);
    if (rl().checkHttp('recoverGlobal', 'all')) {
      m.inc(1, { r: 'recover_flood' });
      if (app.has('alerts')) app.get('alerts').send('recover_flood', 'Có rất nhiều lần thử mã khôi phục sai trong giờ qua (có thể bị dò mã). Máy chủ vẫn chạy bình thường.').catch(() => {});
    }
    const hv2 = recoveryHash(code), hv1 = hashCode(code);
    const row = await db.one(`SELECT a.id, a.kind, a.status, a.recovery_hash_v, a.age_band, c.nickname, c.discriminator, c.display_name
        FROM accounts a LEFT JOIN characters c ON c.account_id = a.id
        WHERE a.recovery_hash = $1 OR (a.recovery_hash = $2 AND a.recovery_hash_v = 1)`, [hv2, hv1]);
    if (!row) { m.inc(1, { r: 'recover_bad' }); throw httpError(401, AUTH_ERR.RECOVERY_INVALID); }
    if (config.db.schema === 'game') {
      const identity=await supabaseUser(config,req.json?.supabaseAccessToken,{fresh:true});
      if(identity.id!==row.id)throw httpError(401,API_ERR.UNAUTHORIZED);
    }
    // legacy unpeppered hash → upgrade on the first successful use
    if (row.recovery_hash_v === 1) await db.query('UPDATE accounts SET recovery_hash = $2, recovery_hash_v = 2 WHERE id = $1', [row.id, hv2]);
    delete row.recovery_hash_v;
    if (row.status !== 'active') throw httpError(403, AUTH_ERR.BANNED);
    const refresh = await db.tx(async (q) => {
      await q.query(`INSERT INTO identities (provider, subject, account_id) VALUES ('device', $1, $2) ON CONFLICT DO NOTHING`, [deviceId, row.id]);
      await q.query('UPDATE accounts SET last_seen = now() WHERE id = $1', [row.id]);
      return newRefresh(q, row.id, deviceId);
    });
    m.inc(1, { r: 'recover_ok' });
    log.info('account recovered with recovery code', { account: row.id });
    return auth.session({ ...row, displayName: row.display_name }, refresh);
  }, { rateLimit: ipLimit('recoverIp') });

  // ---- POST /v1/auth/recovery/rotate — new recovery code, old one dies now (Đợt 2 D2-3) ---------------------------
  // Token → tombstone (401) → per-account limit (429) → ONE statement writes the new hash, so there is never an instant
  // where both codes work. A banned account may still rotate: it still owns the account (the owner's sanctions decide
  // play, not the recovery key).
  app.http.post('/v1/auth/recovery/rotate', async (req) => {
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const claims = await auth.verifyAccess(b.accessToken);
    if (!claims) { m.inc(1, { r: 'rotate_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    const cur = await db.one('SELECT status FROM accounts WHERE id = $1', [claims.sub]);
    if (!cur || cur.status === 'deleted') { m.inc(1, { r: 'rotate_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    limit('recoveryRotateAccount', claims.sub);
    const recovery = generateRecoveryCode();
    const r = await db.one(`UPDATE accounts SET recovery_hash = $2, recovery_hash_v = 2
        WHERE id = $1 AND status <> 'deleted' RETURNING id`, [claims.sub, recoveryHash(recovery)]);
    if (!r) { m.inc(1, { r: 'rotate_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    m.inc(1, { r: 'rotate_ok' });
    log.info('recovery code rotated', { account: claims.sub });
    return { recoveryCode: recovery };
  });

  // ---- POST /v1/account/age — self-declared age band (Đợt 0, DOT0_SPEC §2.6) --------------------------------------
  // A legacy account (age_band NULL) may declare a band once; afterwards it may only keep or LOWER it (raising needs
  // the owner's admin page). Check and write are ONE statement, so two tabs racing can never raise the band: each
  // statement compares its new band with the row version it locks. The change applies to a running session at the next
  // join, except a lowering, which applies immediately; declaring 'u12' ends the session (existing wire codes only).
  app.http.post('/v1/account/age', async (req) => {
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const ageBand = b.ageBand;
    if (typeof ageBand !== 'string' || !isAgeBand(ageBand)) { m.inc(1, { r: 'age_bad' }); throw httpError(400, API_ERR.BAD_AGE_BAND); }
    const claims = await auth.verifyAccess(b.accessToken);
    if (!claims) { m.inc(1, { r: 'age_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    const accountId = claims.sub;
    limit('ageAccount', accountId);
    // `prev` is the row version read when the UPDATE starts (old band, for the session logic). array_position($3, …) is
    // the index in AGE_BANDS (youngest → oldest), so "new <= old" means same band or a lowering; NULL (never declared)
    // allows any band. The condition reads a.age_band — the row the UPDATE locks and re-checks under contention — so
    // two racing lowerings can never raise the stored band.
    const r = await db.one(`UPDATE accounts a SET age_band = $2, age_set_at = now()
          FROM (SELECT id, age_band FROM accounts WHERE id = $1) prev
         WHERE a.id = prev.id AND a.status = 'active'
           AND (a.age_band IS NULL OR array_position($3::text[], $2) <= array_position($3::text[], a.age_band))
        RETURNING a.id, a.kind, a.age_band, prev.age_band AS old_band`, [accountId, ageBand, AGE_BANDS]);
    if (!r) {
      // Nothing was written. Read the row once only to choose the right error. An erased account (tombstone,
      // status = 'deleted', D0-15S) is gone for the player: 401 like a missing row — a banned account stays 403.
      const cur = await db.one('SELECT status FROM accounts WHERE id = $1', [accountId]);
      if (!cur || cur.status === 'deleted') { m.inc(1, { r: 'age_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
      if (cur.status !== 'active') { m.inc(1, { r: 'age_banned' }); throw httpError(403, AUTH_ERR.BANNED); }
      m.inc(1, { r: 'age_denied' });
      throw httpError(403, API_ERR.AGE_CHANGE_DENIED);
    }
    const acc = await db.one(`SELECT a.id, a.kind, a.age_band, c.nickname, c.discriminator, c.display_name
        FROM accounts a LEFT JOIN characters c ON c.account_id = a.id WHERE a.id = $1`, [accountId]);
    // A running session keeps its cached band until the next join — except a real lowering, which applies now. The
    // lookup happens AFTER the UPDATE (R-1) and kick() looks the session up again itself, so a session created by a
    // HELLO that was in flight during the UPDATE is still ended. The kick is UNCONDITIONAL: it must also fire when
    // this was the account's first declaration (old_band null), and when no session exists yet (kick → no-op; the
    // gateway's own re-check then refuses the HELLO with the stored band).
    const sessions = app.has('sessions') ? app.get('sessions') : null;
    const live = sessions ? sessions.get(accountId) : null;
    if (!canPlay(ageBand)) {
      // 'u12' IS stored (the UPDATE above already ran), then the player is refused everywhere; end any live session.
      if (sessions) sessions.kick(accountId, KICK_REASON.ADMIN);
      m.inc(1, { r: 'age_blocked' });
      throw httpError(403, API_ERR.AGE_BLOCKED);
    }
    if (live && r.old_band != null) live.ageBand = ageBand;   // read by the chat gate (D0-5)
    // D1-9 (Opus): also when OFFLINE — friends.js drops tea friendships the lowered band no longer allows.
    if (r.old_band != null && r.old_band !== ageBand) app.bus.emit('account:age_band', { accountId, band: ageBand });
    m.inc(1, { r: 'age_ok' });
    log.info('age band updated', { account: accountId, band: ageBand });
    return { account: accountJson(acc) };
  }, { rateLimit: ipLimit('refreshIp') });

  // ---- POST /v1/account/delete-request — ask the owner to erase this account (Đợt 0 D0-15S) ----------------------
  // A request only: it never deletes anything and never blocks play. Deliberately NOT behind /v1/join, so a banned,
  // under-12 or out-of-play-time account can still exercise its deletion right. Authentication, then the per-ACCOUNT
  // limiter, then one INSERT arbitrated by deletion_requests_pending_idx (two tabs racing → one row; the loser reads the
  // pending row back and answers already: true). Every body field except accessToken is ignored — never stored, never
  // logged (no e-mail, no phone, no reason).
  app.http.post('/v1/account/delete-request', async (req) => {
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const claims = await auth.verifyAccess(b.accessToken);
    if (!claims) { m.inc(1, { r: 'delreq_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    const accountId = claims.sub;
    const cur = await db.one('SELECT status FROM accounts WHERE id = $1', [accountId]);
    if (!cur || cur.status === 'deleted') { m.inc(1, { r: 'delreq_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }
    limit('deleteRequestAccount', accountId);       // after auth, before any write; an `already` call spends one too
    const ins = await db.one(`INSERT INTO deletion_requests (account_id) VALUES ($1) ON CONFLICT DO NOTHING
        RETURNING id, status, requested_at`, [accountId]);
    let row = ins;
    let already = false;
    if (!row) {
      row = await db.one(`SELECT id, status, requested_at FROM deletion_requests WHERE account_id = $1 AND status = 'pending'`, [accountId]);
      already = true;
      if (!row) { m.inc(1, { r: 'delreq_unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); }   // erased meanwhile
    }
    if (!already && app.has('alerts')) {
      // fire-and-forget: a missing/failing alert channel must never fail the request (async OR synchronous throw)
      try {
        const p = app.get('alerts').send('delete_request', 'Có yêu cầu xoá tài khoản mới. Mở trang quản trị → thẻ "Xoá tài khoản" để xử lý.', { eventId: deletionAlertId(row.id) });
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch { /* ignore */ }
    }
    m.inc(1, { r: already ? 'delreq_already' : 'delreq_ok' });
    log.info('account deletion requested', { account: accountId, already });
    return { request: { id: Number(row.id), status: row.status, requestedAt: new Date(row.requested_at).toISOString() }, already };
  }, { rateLimit: ipLimit('refreshIp') });

  // housekeeping: expired rows (kept 7 days after expiry) and revoked rows past the reuse-detection retention
  app.bus.on('start', () => {
    app.timers.every(3600 * 1000, 'refresh_purge', () => purgeRefreshTokens(db));
  });
}
