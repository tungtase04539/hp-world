// AUTH-REFRESH-TOKEN-GROWTH (G3): refresh rotation must not grow refresh_tokens without bound.
// (1) per-ACCOUNT limiter on POST /v1/auth/refresh (existing 429 rate_limited path), applied so that a 429 never
//     consumes / rotates the presented token and never masks reuse detection;
// (2) the auth purge job deletes rotated (revoked) rows once older than the reuse-detection retention (< 15 days),
//     keeping rows inside the retention so refresh_reused still fires; refresh_race (409 within 30 s) unchanged.
// Time: Date.now() is shifted forward (server limiter + race window use Date.now()); DB times are set with SQL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { FEATURES } from '../src/main.js';

const realNow = Date.now.bind(Date);
let offsetMs = 0;
Date.now = () => realNow() + offsetMs;

// boot with the api/auth feature seeing a timers wrapper that records its periodic jobs (purge) so the test can run them
async function boot() {
  const jobs = [];
  const features = FEATURES.map(([name, mod]) => {
    if (name !== 'api/auth') return [name, mod];
    return [name, {
      register(app) {
        const timers = Object.create(app.timers);
        timers.every = (ms, jobName, fn) => { jobs.push({ ms, name: jobName, fn }); return app.timers.every(ms, jobName, fn); };
        return mod.register(Object.create(app, { timers: { value: timers } }));
      },
    }];
  });
  const s = await bootTestServer({ INVITE_REQUIRED: 'false' }, { features });
  s.jobs = jobs;
  s.runJobs = async () => { for (const j of jobs) await j.fn(); };
  return s;
}
const post = (s, path, body) => getJson(s.game + path, { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });
async function guest(s, nickname) {
  const r = await post(s, '/v1/auth/guest', { nickname, deviceId: 'dev_' + crypto.randomBytes(8).toString('hex'), ageBand: '18+' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}
const refresh = (s, tok) => post(s, '/v1/auth/refresh', { refreshToken: tok });
const rowCount = async (s, id) => Number((await s.app.db.one('SELECT count(*)::int AS n FROM refresh_tokens WHERE account_id = $1', [id])).n);

test('refresh: per-account limit — a rapid chain gets 429 rate_limited; 31 s apart always succeeds; 429 does not burn the token', async () => {
  offsetMs = 0;
  const s = await boot();
  try {
    const a = await guest(s, 'Nhanh');
    let tok = a.refreshToken;
    let ok = 0, limited = 0;
    const t0 = realNow();
    for (let i = 0; i < 20; i++) {
      const r = await refresh(s, tok);
      if (r.status === 200) { ok++; tok = r.body.refreshToken; continue; }
      assert.equal(r.status, 429, JSON.stringify(r.body));
      assert.equal(r.body.error, 'rate_limited');
      assert.ok(Number.isFinite(r.body.retryAfterS) && r.body.retryAfterS >= 1, JSON.stringify(r.body));
      limited++;
    }
    assert.ok(realNow() - t0 < 10000, 'the 20 calls ran within 10 s');
    assert.ok(limited >= 1, `20 rapid refreshes on one account: ${ok} ok, ${limited} limited (want some 429)`);
    assert.ok(ok <= 10, `at most 10 rotations in a burst (got ${ok})`);
    // rows created by the burst stay bounded
    assert.ok(await rowCount(s, a.account.id) <= 11);
    // the token held when 429 happened is still valid later (429 neither rotated nor revoked it)
    for (let i = 0; i < 12; i++) {
      offsetMs += 31000;
      const r = await refresh(s, tok);
      assert.equal(r.status, 200, `spaced refresh #${i}: ${r.status} ${JSON.stringify(r.body)}`);
      assert.deepEqual(Object.keys(r.body).sort(), ['accessExpiresIn', 'accessToken', 'account', 'refreshExpiresAt', 'refreshToken']);
      // Đợt 0 (DOT0_SPEC §2.6): the account JSON now also carries the self-declared age band (string or null).
      assert.deepEqual(Object.keys(r.body.account).sort(), ['ageBand', 'discriminator', 'displayName', 'id', 'kind', 'nickname']);
      assert.equal(r.body.account.id, a.account.id);
      tok = r.body.refreshToken;
    }
    // another account is not affected by this account's bucket
    offsetMs += 0;
    const b = await guest(s, 'Khac');
    const rb = await refresh(s, b.refreshToken);
    assert.equal(rb.status, 200);
  } finally { await s.app.stop(); offsetMs = 0; }
});

test('refresh: reuse detection and the race window still work (also while the account is rate limited)', async () => {
  offsetMs = 0;
  const s = await boot();
  try {
    const a = await guest(s, 'Trom');
    const t0 = a.refreshToken;
    const r1 = await refresh(s, t0);
    assert.equal(r1.status, 200);
    // double submit within 30 s → 409 refresh_race, nothing revoked
    const race = await refresh(s, t0);
    assert.equal(race.status, 409); assert.equal(race.body.error, 'refresh_race');
    // exhaust the account's bucket with the live chain
    let tok = r1.body.refreshToken, limited = 0;
    for (let i = 0; i < 20; i++) {
      const r = await refresh(s, tok);
      if (r.status === 200) tok = r.body.refreshToken; else if (r.status === 429) limited++;
      else assert.fail(`unexpected ${r.status} ${JSON.stringify(r.body)}`);
    }
    assert.ok(limited >= 1, 'account bucket exhausted');
    // t0 was rotated 60 s ago → theft signal: 401 refresh_reused even though the account is rate limited
    await s.app.db.query(`UPDATE refresh_tokens SET revoked_at = now() - interval '60 seconds' WHERE account_id = $1 AND revoked_at IS NOT NULL`, [a.account.id]);
    const reuse = await refresh(s, t0);
    assert.equal(reuse.status, 401, JSON.stringify(reuse.body)); assert.equal(reuse.body.error, 'refresh_reused');
    const live = await s.app.db.one('SELECT count(*)::int AS n FROM refresh_tokens WHERE account_id = $1 AND revoked_at IS NULL', [a.account.id]);
    assert.equal(Number(live.n), 0, 'every live token of the account revoked');
    offsetMs += 120000;
    const after = await refresh(s, tok);
    assert.equal(after.status, 401);
  } finally { await s.app.stop(); offsetMs = 0; }
});

test('purge: rotated rows older than the reuse retention are deleted; rows inside it and live rows are kept', async () => {
  offsetMs = 0;
  const s = await boot();
  try {
    assert.ok(s.jobs.length >= 1, 'auth registers a periodic purge job');
    const a = await guest(s, 'Donrac');
    const toks = [a.refreshToken];
    for (let i = 0; i < 6; i++) {
      offsetMs += 31000;
      const r = await refresh(s, toks[toks.length - 1]);
      assert.equal(r.status, 200, JSON.stringify(r.body));
      toks.push(r.body.refreshToken);
    }
    const id = a.account.id;
    assert.equal(await rowCount(s, id), 7);
    // all rotated rows 15 days old, except the most recently rotated one (1 day old, inside the retention)
    await s.app.db.query(`UPDATE refresh_tokens SET revoked_at = now() - interval '15 days', created_at = now() - interval '16 days'
        WHERE account_id = $1 AND revoked_at IS NOT NULL`, [id]);
    const recent = await s.app.db.one(`SELECT max(id) AS id FROM refresh_tokens WHERE account_id = $1 AND revoked_at IS NOT NULL`, [id]);
    await s.app.db.query(`UPDATE refresh_tokens SET revoked_at = now() - interval '1 day' WHERE id = $1`, [recent.id]);
    // an unrelated account's live token must survive
    const b = await guest(s, 'Conlai');
    await s.runJobs();
    const n = await rowCount(s, id);
    assert.equal(n, 2, `after purge: live token + 1 rotated row inside the retention (got ${n})`);
    assert.equal(await rowCount(s, b.account.id), 1);
    // reuse of the token rotated 1 day ago is still detected
    const reuse = await refresh(s, toks[toks.length - 2]);
    assert.equal(reuse.status, 401); assert.equal(reuse.body.error, 'refresh_reused');
    // a purged (15-day-old rotated) token is simply unknown now
    const old = await refresh(s, toks[0]);
    assert.equal(old.status, 401);
  } finally { await s.app.stop(); offsetMs = 0; }
});
