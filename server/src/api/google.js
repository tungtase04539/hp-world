// api/google.js — OWNER: D2-3. Liên kết / đăng nhập Google (DOT2_SPEC §0.1, §2.8, §2.10).
//   GET  /v1/auth/options        → 200 {google: clientId|null}                     (luôn 200, không cần token)
//   POST /v1/auth/google/link    {accessToken, idToken} → {linked: true} (cùng sub của mình → {linked:true, already:true})
//   POST /v1/auth/google/login   {idToken, deviceId}     → như /v1/auth/recover
//   POST /v1/auth/google/unlink  {accessToken}           → {linked: false}
// Errors: 404 google_disabled (GOOGLE_CLIENT_ID rỗng — xét TRƯỚC mọi thứ) · 400 bad_request | device_invalid ·
//   401 unauthorized | google_bad_token · 403 banned · 404 google_not_linked · 409 google_conflict |
//   google_already_linked · 429 rate_limited {retryAfterS} · 503 unavailable (lỗi mạng tới JWKS).
// "Liên kết, không gộp": chỉ lưu subject = 'g1:' + base64url(HMAC-SHA256(RECOVERY_PEPPER, 'google:' + sub)); email
// LUÔN NULL; KHÔNG BAO GIỜ lưu sub thô hay ID token, cũng không ghi chúng vào nhật ký (kể cả debug).
// Google KHÔNG nâng mức tin cậy, KHÔNG chứng minh tuổi, KHÔNG đổi nhóm tuổi: login chỉ đọc age_band từ hàng accounts.
// Thứ tự cổng của link (§2.8 v2): tắt → token truy cập → giới hạn tốc độ → xác minh ID token → tra mã băm → ghi.
// Giới hạn tốc độ đứng TRƯỚC bộ xác minh để không biến máy chủ thành máy gọi Google hàng loạt; 429 không che 401.
import { registerSupabase } from './supabase.js';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { API_ERR } from '../../../js/shared/protocol.js';
import { AUTH_ERR } from './auth.js';
import { httpError } from '../http/router.js';
import { gateActor } from '../http/actor_gate.js';

const DEVICE_RE = /^[A-Za-z0-9_-]{8,64}$/;
const GOOGLE_ISS = new Set(['accounts.google.com', 'https://accounts.google.com']);
const NET_CODES = new Set(['ERR_JWKS_TIMEOUT', 'ERR_JWKS_INVALID', 'ERR_JOSE_GENERIC']);

// Chỉ lỗi mạng/không lấy được JWKS → 503; mọi lỗi khác (chữ ký, hết hạn, payload lạ) → 401.
function isNetError(e) {
  return !!e && (NET_CODES.has(e.code) || e.name === 'TypeError');
}

export { googleSubject } from './linked-identity.js';
import { googleSubject } from './linked-identity.js';

// Bộ xác minh ID token. `verify` (tuỳ chọn) chỉ thay phần KIỂM CHỮ KÝ (test tiêm vào); các kiểm aud/iss/exp/sub
// LUÔN chạy trên payload trả về, cả đường tiêm lẫn đường jose. JWKS chỉ được tạo/tải LƯỜI (không lúc khởi động,
// không khi Google đang tắt).
export function createGoogleVerifier({ clientId, jwksUrl, verify } = {}) {
  let jwks = null;
  return async function verifyGoogleIdToken(idToken) {
    let payload;
    try {
      if (typeof verify === 'function') payload = await verify(idToken);
      else {
        jwks = jwks || createRemoteJWKSet(new URL(jwksUrl));
        ({ payload } = await jwtVerify(idToken, jwks, { algorithms: ['RS256'] }));
      }
    } catch (e) {
      if (isNetError(e)) throw httpError(503, 'unavailable');
      throw httpError(401, API_ERR.GOOGLE_BAD_TOKEN);
    }
    if (!payload || typeof payload !== 'object') throw httpError(401, API_ERR.GOOGLE_BAD_TOKEN);
    const aud = payload.aud;
    const audOk = !!clientId && (aud === clientId || (Array.isArray(aud) && aud.includes(clientId)));
    const issOk = GOOGLE_ISS.has(payload.iss);
    const expOk = typeof payload.exp === 'number' && payload.exp * 1000 > Date.now() - 60000;
    const subOk = typeof payload.sub === 'string' && payload.sub.length >= 1 && payload.sub.length <= 255;
    if (!audOk || !issOk || !expOk || !subOk) throw httpError(401, API_ERR.GOOGLE_BAD_TOKEN);
    return payload;
  };
}

// Ghi liên kết trong MỘT giao dịch. Chỉ mục UNIQUE (provider, subject) và chỉ mục bộ phận (account_id) WHERE
// provider='google' làm hai yêu cầu đồng thời an toàn: kẻ thua nhận 23505 rồi đọc lại để trả 409 đúng mã.
async function linkGoogle(db, accountId, subject) {
  try {
    return await db.tx(async (q) => {
      const other = await q.one(`SELECT account_id FROM identities WHERE provider = 'google' AND subject = $1`, [subject]);
      if (other) {
        if (other.account_id !== accountId) throw httpError(409, API_ERR.GOOGLE_CONFLICT);
        return { linked: true, already: true };
      }
      const mine = await q.one(`SELECT 1 AS x FROM identities WHERE provider = 'google' AND account_id = $1`, [accountId]);
      if (mine) throw httpError(409, API_ERR.GOOGLE_ALREADY_LINKED);
      await q.query(`INSERT INTO identities (provider, subject, account_id, email) VALUES ('google', $1, $2, NULL)`, [subject, accountId]);
      await q.query('UPDATE accounts SET google_linked_at = now() WHERE id = $1', [accountId]);
      return { linked: true };
    });
  } catch (e) {
    if (!e || e.code !== '23505') throw e;
    const other = await db.one(`SELECT account_id FROM identities WHERE provider = 'google' AND subject = $1`, [subject]);
    if (other && other.account_id !== accountId) throw httpError(409, API_ERR.GOOGLE_CONFLICT);
    if (other) return { linked: true, already: true };
    throw httpError(409, API_ERR.GOOGLE_ALREADY_LINKED);
  }
}

export function register(app) {
  registerSupabase(app);
  const log = app.log.child({ mod: 'google' });
  const { config, db } = app;
  const auth = app.get('auth');
  const m = app.metrics.counter('google_total', 'Google auth API results');
  const rl = () => app.get('ratelimit');
  const verifyIdToken = createGoogleVerifier({
    clientId: config.google.clientId,
    jwksUrl: config.google.jwksUrl,
    verify: app.has('googleVerify') ? app.get('googleVerify') : undefined,
  });

  const disabled = () => { m.inc(1, { r: 'disabled' }); throw httpError(404, API_ERR.GOOGLE_DISABLED); };
  const unauthorized = () => { m.inc(1, { r: 'unauthorized' }); throw httpError(401, API_ERR.UNAUTHORIZED); };
  const limited = (lim) => { m.inc(1, { r: 'rate' }); throw httpError(429, API_ERR.RATE_LIMITED, { retryAfterS: lim.retryAfterS }); };
  const tokenCheck = async (b, { selfService = false } = {}) => {
    const claims = await auth.verifyAccess(b.accessToken);
    if (!claims) unauthorized();
    if (!selfService) return gateActor(app, claims.sub);
    // Disconnecting an identity is privacy self-service, including while banned
    // or out of playtime. It still requires verified ownership of a live row.
    const row = await db.one('SELECT status FROM accounts WHERE id = $1', [claims.sub]);
    if (!row || row.status === 'deleted') unauthorized();      // bia mộ = không tồn tại
    return { accountId: claims.sub, status: row.status };
  };
  // ID token: chuỗi 1..4096 ký tự; sai dạng là yêu cầu hỏng, không phải token Google hỏng.
  const idTokenOf = (b) => {
    const t = b.idToken;
    if (typeof t !== 'string' || t.length < 1 || t.length > 4096) { m.inc(1, { r: 'bad_request' }); throw httpError(400, API_ERR.BAD_REQUEST); }
    return t;
  };

  // ---- GET /v1/auth/options ----------------------------------------------------------------------------------------
  app.http.get('/v1/auth/options', () => ({ google: config.google.clientId || null }));

  // ---- POST /v1/auth/google/link -----------------------------------------------------------------------------------
  app.http.post('/v1/auth/google/link', async (req) => {
    if (!config.google.clientId) disabled();
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const { accountId } = await tokenCheck(b);
    const lim = rl().checkHttp('googleLinkAccount', accountId);
    if (lim) limited(lim);
    const payload = await verifyIdToken(idTokenOf(b));
    const subject = googleSubject(config.secrets.recoveryPepper, payload.sub);
    const out = await linkGoogle(db, accountId, subject);
    m.inc(1, { r: out.already ? 'link_already' : 'link_ok' });
    log.info('google_link', { account: accountId });
    return out;
  });

  // ---- POST /v1/auth/google/login ----------------------------------------------------------------------------------
  app.http.post('/v1/auth/google/login', async (req) => {
    if (!config.google.clientId) disabled();
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const deviceId = typeof b.deviceId === 'string' && b.deviceId.length <= 64 ? b.deviceId : null;
    if (!deviceId || !DEVICE_RE.test(deviceId)) { m.inc(1, { r: 'device_bad' }); throw httpError(400, AUTH_ERR.DEVICE_INVALID); }
    const limIp = rl().checkHttp('authVerifyIp', req.ip, { ip: true });
    if (limIp) limited(limIp);
    const limDev = rl().checkHttp('googleLoginDevice', deviceId);
    if (limDev) limited(limDev);
    const payload = await verifyIdToken(idTokenOf(b));
    const subject = googleSubject(config.secrets.recoveryPepper, payload.sub);
    const limSubject = rl().checkHttp('authLoginSubject', 'google:'+subject);
    if (limSubject) limited(limSubject);
    const row = await db.one(`SELECT a.id, a.kind, a.status, a.age_band, c.nickname, c.discriminator, c.display_name
        FROM identities i JOIN accounts a ON a.id = i.account_id LEFT JOIN characters c ON c.account_id = a.id
        WHERE i.provider = 'google' AND i.subject = $1`, [subject]);
    // Không có liên kết (hoặc bia mộ) → 404: đăng nhập Google KHÔNG tạo tài khoản, KHÔNG hỏi tuổi.
    if (!row || row.status === 'deleted') { m.inc(1, { r: 'not_linked' }); throw httpError(404, API_ERR.GOOGLE_NOT_LINKED); }
    const chat = app.has('chat') ? app.get('chat') : null;
    if (row.status !== 'active' || (chat && typeof chat.isBanned === 'function' && chat.isBanned(row.id))) {
      m.inc(1, { r: 'banned' }); throw httpError(403, AUTH_ERR.BANNED);
    }
    const refresh = await db.tx(async (q) => {
      await q.query(`INSERT INTO identities (provider, subject, account_id) VALUES ('device', $1, $2) ON CONFLICT DO NOTHING`, [deviceId, row.id]);
      await q.query('UPDATE accounts SET last_seen = now() WHERE id = $1', [row.id]);
      return auth.newRefresh(q, row.id, deviceId);
    });
    m.inc(1, { r: 'login_ok' });
    log.info('google_login', { account: row.id });
    return auth.session({ ...row, displayName: row.display_name }, refresh);
  });

  // ---- POST /v1/auth/google/unlink ---------------------------------------------------------------------------------
  app.http.post('/v1/auth/google/unlink', async (req) => {
    if (!config.google.clientId) disabled();
    const b = req.json && typeof req.json === 'object' ? req.json : {};
    const { accountId } = await tokenCheck(b, { selfService: true });
    const lim = rl().checkHttp('googleLinkAccount', accountId);
    if (lim) limited(lim);
    await db.tx(async (q) => {
      await q.query(`DELETE FROM identities WHERE account_id = $1 AND provider = 'google'`, [accountId]);
      await q.query('UPDATE accounts SET google_linked_at = NULL WHERE id = $1', [accountId]);
    });
    m.inc(1, { r: 'unlink_ok' });
    log.info('google_unlink', { account: accountId });
    return { linked: false };
  });
}
