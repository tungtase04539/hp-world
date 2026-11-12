// api/badges.js — OWNER: D2-9 (DOT2_SPEC §0.1 "Huy hiệu từ tiến trình cũ", §2.6, §2.8, §2.10).
//   POST /v1/account/badges/import  Authorization: Bearer <access JWT>, body {progress} (≤ 8 KB)
//        → 200 {badges: [id…], imported: true}
//        · 400 bad_progress (progress missing / not a plain object) · 401 unauthorized (bad token or tombstone)
//        · 403 forbidden (owner switched BADGES_IMPORT off) · 409 badges_done (already imported) · 413 body > 8 KB
//   GET  /v1/account/badges         → 200 {badges: [{id, at}], importedAt: iso|null} · 401
//
// Decoration only (§0.1): hp3d.progress.v1 is untrusted, so badges are DERIVED by the pure badgesFromProgress() with
// every count clamped, and they grant nothing (no money, no items, no trust, no byte on the name tag). The one-shot
// guard is ONE `UPDATE … WHERE badges_imported_at IS NULL RETURNING id` in the same transaction as the INSERTs, so two
// racing imports answer one 200 and one 409. An empty badge list still counts as imported. A tombstoned account
// (status 'deleted', §2.8) is answered 401 like a missing token, even while its access token is still valid.
// The owner's runtime BADGES_IMPORT switch is read through the 'safetySwitch' service; a throwing switch = CLOSED.
import crypto from 'node:crypto';
import { jwtVerify } from 'jose';
import { API_ERR } from '../../../js/shared/protocol.js';
import { BADGES, badgesFromProgress } from '../../../js/shared/badges.js';
import { httpError } from '../http/router.js';
import { gateActor } from '../http/actor_gate.js';
import { isUuid } from '../chat/util.js';

export const BADGES_API = Object.freeze({
  BODY_LIMIT: 8 * 1024,   // §2.8: the progress blob body is capped at 8 KB (413 above it)
});

const RANK = new Map(BADGES.map((b, i) => [b.id, i]));

export function register(app) {
  const log = app.log.child({ mod: 'badges' });
  const { db } = app;
  const m = app.metrics.counter('badges_api_total', 'badge API results');

  // Verified with the auth service when present; otherwise jose against the server's own Ed25519 key (same fallback as
  // api/moderation.js). Returns the account id or throws 401.
  let pub = null;
  const publicKey = () => {
    if (!pub) {
      const priv = crypto.createPrivateKey({ key: Buffer.from(app.config.secrets.jwtPrivateKey, 'base64'), format: 'der', type: 'pkcs8' });
      pub = crypto.createPublicKey(priv);
    }
    return pub;
  };
  async function accountOf(req) {
    const h = req.headers.authorization || '';
    const tok = h.startsWith('Bearer ') ? h.slice(7).trim() : '';
    if (!tok || tok.length > 4096) throw httpError(401, API_ERR.UNAUTHORIZED);
    let id = null;
    if (app.has('auth') && typeof app.get('auth').verifyAccess === 'function') {
      const r = await app.get('auth').verifyAccess(tok).catch(() => null);
      id = r?.sub || r?.accountId || null;
    } else {
      try {
        const { payload } = await jwtVerify(tok, publicKey(), { algorithms: ['EdDSA'] });
        id = payload.sub;
      } catch { id = null; }
    }
    if (!isUuid(id)) throw httpError(401, API_ERR.UNAUTHORIZED);
    await gateActor(app, id);
    return id;
  }

  const limit = (name, accountId) => {
    const rl = app.has('ratelimit') ? app.get('ratelimit') : null;
    if (typeof rl?.checkHttp !== 'function') throw httpError(503, 'service_unavailable');
    const limited = rl.checkHttp(name, accountId);
    if (limited) throw httpError(429, API_ERR.RATE_LIMITED, { retryAfterS: limited.retryAfterS });
  };

  // BADGES_IMPORT (§2.7): startup value in config.badgesImport; the admin page overrides it at runtime. A missing
  // service falls back to config; a throwing one keeps the import CLOSED (fail closed, §0.2).
  const importOn = () => {
    try {
      const sw = app.has('safetySwitch') ? app.get('safetySwitch') : null;
      if (sw && typeof sw.badgesImport === 'function') return sw.badgesImport() === true;
    } catch (e) {
      log.warn('badges switch threw — import refused', { err: e.message });
      return false;
    }
    return app.config.badgesImport === true;
  };

  // ---- POST /v1/account/badges/import ----------------------------------------------------------------------------
  app.http.post('/v1/account/badges/import', async (req) => {
    const accountId = await accountOf(req);
    limit('platformWrite', accountId);
    if (!importOn()) { m.inc(1, { r: 'import_off' }); throw httpError(403, API_ERR.FORBIDDEN); }
    const body = req.json && typeof req.json === 'object' && !Array.isArray(req.json) ? req.json : null;
    const progress = body ? body.progress : undefined;
    if (!progress || typeof progress !== 'object' || Array.isArray(progress)) {
      m.inc(1, { r: 'import_bad_progress' });
      throw httpError(400, API_ERR.BAD_PROGRESS);
    }
    const ids = badgesFromProgress(progress);   // pure, clamped, never throws (§2.6)
    const imported = await db.tx(async (q) => {
      // ONE statement decides the winner: the row lock re-checks badges_imported_at on COMMIT, so a racing request
      // sees NULL only if it won; the loser rolls back and answers 409 (never a partial set).
      const won = await q.one(`UPDATE accounts SET badges_imported_at = now()
          WHERE id = $1 AND badges_imported_at IS NULL RETURNING id`, [accountId]);
      if (!won) throw httpError(409, API_ERR.BADGES_DONE);
      if (ids.length) await q.query('INSERT INTO account_badges (account_id, badge) SELECT $1::uuid, unnest($2::text[])', [accountId, ids]);
      return true;
    });
    m.inc(1, { r: 'import_ok' });
    log.info('progress badges imported', { account: accountId, n: ids.length });
    return { badges: ids, imported };
  }, { bodyLimit: BADGES_API.BODY_LIMIT });

  // ---- GET /v1/account/badges -------------------------------------------------------------------------------------
  app.http.get('/v1/account/badges', async (req) => {
    const accountId = await accountOf(req);
    limit('platformRead', accountId);
    const rows = (await db.query('SELECT badge, at FROM account_badges WHERE account_id = $1', [accountId])).rows
      .slice()
      .sort((a, b) => (RANK.get(a.badge) ?? BADGES.length) - (RANK.get(b.badge) ?? BADGES.length));
    const acc = await db.one('SELECT badges_imported_at FROM accounts WHERE id = $1', [accountId]);
    m.inc(1, { r: 'read_ok' });
    return {
      badges: rows.map((r) => ({ id: r.badge, at: new Date(r.at).toISOString() })),
      importedAt: acc?.badges_imported_at ? new Date(acc.badges_imported_at).toISOString() : null,
    };
  });
}
