// Regression AUTH-REFRESH-TOKEN-GROWTH: /v1/auth/refresh used to rotate without a per-account cap and kept every
// rotated row for ~187 days, so one logged-in client could grow refresh_tokens without bound.
//  - a rotation chain draws from a per-account limiter (429 rate_limited) after all rejection paths, and a 429 does not
//    consume the presented token (the client retries the same token once the bucket refills);
//  - reuse detection (refresh_reused / refresh_race) is never masked by that limiter;
//  - the purge job removes rows revoked past AUTH.REUSE_RETENTION_DAYS but keeps recently revoked + live rows, so reuse
//    inside the retention window still revokes the account's live tokens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore, post, guest } from './core_util.mjs';
import { AUTH, hashToken, purgeRefreshTokens } from '../src/api/auth.js';

const SESSION_KEYS = ['accessToken', 'accessExpiresIn', 'refreshToken', 'refreshExpiresAt', 'account'];
// Đợt 0 (DOT0_SPEC §2.6): account JSON now includes the self-declared age band (string or null).
const ACCOUNT_KEYS = ['ageBand', 'discriminator', 'displayName', 'id', 'kind', 'nickname'];

// Timestamps for the limiter's own clock (checkHttp uses Date.now()); always increasing so successive calls really do
// simulate time passing, without sleeping 30 s in the test.
function clock() {
  let t = Date.now();
  return (seconds) => (t += seconds * 1000);
}

function checkSession(body) {
  assert.deepEqual(Object.keys(body).sort(), [...SESSION_KEYS].sort());
  assert.deepEqual(Object.keys(body.account).sort(), ACCOUNT_KEYS);
  assert.match(body.refreshToken, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(body.accessExpiresIn, AUTH.ACCESS_S);
  assert.ok(Number.isFinite(Date.parse(body.refreshExpiresAt)));
}

test('refresh: per-account limit stops unbounded rotation chains; 429 leaves the token reusable', async () => {
  const s = await bootCore();
  try {
    const a = await guest(s, 'Chuoi');
    const accountId = a.account.id;
    const advance = clock();
    const accountLimiter = () => s.app.get('ratelimit').http.refreshAccount;

    // 20 rotations in a row, each presenting the token returned by the previous success.
    let held = a.refreshToken;
    const statuses = [];
    for (let i = 0; i < 20; i++) {
      const r = await post(s, '/v1/auth/refresh', { refreshToken: held });
      statuses.push(r.status);
      if (r.status === 200) { checkSession(r.body); held = r.body.refreshToken; }
      else {
        assert.equal(r.status, 429, JSON.stringify(r.body));
        assert.equal(r.body.error, 'rate_limited');
        assert.ok(r.body.retryAfterS >= 1);
      }
    }
    // burst 5 → the first five rotate, everything after is refused by the per-account bucket (per-IP is exempt on
    // loopback and the presented token hash changes on every success).
    assert.deepEqual(statuses, [200, 200, 200, 200, 200, ...new Array(15).fill(429)]);

    // No 429 rotated or revoked anything: 6 rows total (guest + 5 rotations), exactly the held token is live.
    const counts = await s.app.db.one(`SELECT count(*)::int AS n,
        count(*) FILTER (WHERE revoked_at IS NULL)::int AS live FROM refresh_tokens WHERE account_id = $1`, [accountId]);
    assert.equal(counts.n, 6);
    assert.equal(counts.live, 1);
    const heldRow = await s.app.db.one('SELECT revoked_at FROM refresh_tokens WHERE token_hash = $1', [hashToken(held)]);
    assert.ok(heldRow);
    assert.equal(heldRow.revoked_at, null);

    // ≥ 30 s later the held token still works (the per-token bucket also refilled: 14 attempts on it were refused).
    // retryAfterS refills without spending quota; NX315b rejects take with cost 0 before any mutation.
    const key = accountId;
    assert.equal(accountLimiter().retryAfterS(key, advance(31)), 0);
    assert.equal(s.app.get('ratelimit').http.refreshToken.retryAfterS(hashToken(held).toString('hex'), advance(6)), 0);
    let r = await post(s, '/v1/auth/refresh', { refreshToken: held });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    checkSession(r.body);
    held = r.body.refreshToken;

    // Refreshes spaced ≥ 30 s apart all succeed (rate 1/30 s, one token regained per interval).
    for (let i = 0; i < 3; i++) {
      assert.equal(accountLimiter().retryAfterS(key, advance(30)), 0);
      r = await post(s, '/v1/auth/refresh', { refreshToken: held });
      assert.equal(r.status, 200, JSON.stringify(r.body));
      checkSession(r.body);
      held = r.body.refreshToken;
    }
  } finally { await s.app.stop(); }
});

test('refresh: reuse detection is not masked by an empty per-account bucket', async () => {
  const s = await bootCore();
  try {
    const b = await guest(s, 'Trom');
    const accountId = b.account.id;
    const accountLimiter = s.app.get('ratelimit').http.refreshAccount;
    const r1 = await post(s, '/v1/auth/refresh', { refreshToken: b.refreshToken });
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    const live = r1.body.refreshToken;

    // Empty the account bucket (one token was spent by the successful rotation). An honest rotation would now be
    // refused with 429, so anything but 429 below proves reuse detection runs before the limiter.
    assert.equal(accountLimiter.take(accountId, Date.now(), 4), true);
    assert.ok(accountLimiter.retryAfterS(accountId, Date.now()) > 0);

    // Double submit within REFRESH_RACE_S → 409 refresh_race, not 429.
    const race = await post(s, '/v1/auth/refresh', { refreshToken: b.refreshToken });
    assert.equal(race.status, 409); assert.equal(race.body.error, 'refresh_race');

    // Present the same rotated token after the race window: 401 refresh_reused even with an empty bucket, and every
    // live token of the account is revoked.
    await s.app.db.query('UPDATE refresh_tokens SET revoked_at = now() - interval \'60 seconds\' WHERE token_hash = $1', [hashToken(b.refreshToken)]);
    const reuse = await post(s, '/v1/auth/refresh', { refreshToken: b.refreshToken });
    assert.equal(reuse.status, 401); assert.equal(reuse.body.error, 'refresh_reused');
    const after = await s.app.db.one('SELECT count(*)::int AS live FROM refresh_tokens WHERE account_id = $1 AND revoked_at IS NULL', [accountId]);
    assert.equal(after.live, 0);
    const dead = await post(s, '/v1/auth/refresh', { refreshToken: live });
    assert.equal(dead.status, 401); assert.equal(dead.body.error, 'unauthorized');
  } finally { await s.app.stop(); }
});

test('refresh purge: deletes rows revoked 15 days ago, keeps rows revoked 1 day ago and live rows', async () => {
  const s = await bootCore();
  try {
    const c = await guest(s, 'Don');
    const db = s.app.db;
    const accountId = c.account.id;

    const r1 = await post(s, '/v1/auth/refresh', { refreshToken: c.refreshToken });
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    await db.query('UPDATE refresh_tokens SET revoked_at = now() - interval \'15 days\' WHERE token_hash = $1', [hashToken(c.refreshToken)]);

    const r2 = await post(s, '/v1/auth/refresh', { refreshToken: r1.body.refreshToken });
    assert.equal(r2.status, 200, JSON.stringify(r2.body));
    await db.query('UPDATE refresh_tokens SET revoked_at = now() - interval \'1 day\' WHERE token_hash = $1', [hashToken(r1.body.refreshToken)]);

    // an expired row (old rule: expires_at older than 7 days) must still be purged
    await db.query('INSERT INTO refresh_tokens (account_id, token_hash, expires_at) VALUES ($1, $2, now() - interval \'8 days\')',
      [accountId, crypto.randomBytes(32)]);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM refresh_tokens WHERE account_id = $1', [accountId])).n, 4);

    await purgeRefreshTokens(db);

    const rows = (await db.query('SELECT token_hash, revoked_at FROM refresh_tokens WHERE account_id = $1', [accountId])).rows;
    assert.equal(rows.length, 2);                                    // the 15-day-old rotated row and the expired row are gone
    assert.ok(rows.some((row) => Buffer.from(row.token_hash).equals(hashToken(r1.body.refreshToken))));
    assert.ok(!rows.some((row) => Buffer.from(row.token_hash).equals(hashToken(c.refreshToken))));
    const live = rows.find((row) => Buffer.from(row.token_hash).equals(hashToken(r2.body.refreshToken)));
    assert.ok(live);
    assert.equal(live.revoked_at, null);

    // Reuse inside the retention window still fires: the kept rotated row points at its successor and revokes the
    // account's live token.
    const reuse = await post(s, '/v1/auth/refresh', { refreshToken: r1.body.refreshToken });
    assert.equal(reuse.status, 401); assert.equal(reuse.body.error, 'refresh_reused');
    const n = await db.one('SELECT count(*)::int AS live FROM refresh_tokens WHERE account_id = $1 AND revoked_at IS NULL', [accountId]);
    assert.equal(n.live, 0);
    const gone = await post(s, '/v1/auth/refresh', { refreshToken: c.refreshToken });
    assert.equal(gone.status, 401);                                  // purged row → unknown token, 401 unauthorized
    assert.equal(gone.body.error, 'unauthorized');
  } finally { await s.app.stop(); }
});
