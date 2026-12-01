// D2-3 — Google link/login/unlink + recovery rotate (DOT2_SPEC §0.1, §2.8, §2.10).
// The signature step is injected (no network): `googleVerify` from bootTestServer opts; aud/iss/exp/sub are still
// checked on the payload. Covered: disabled → 404 + options null; link/login lifecycle (age band follows the account);
// only the peppered hash is stored (no raw sub, email NULL); already/conflict/already_linked; aud (string + array),
// iss, exp (with 60 s skew), sub; unlink; login never creates; banned; tombstone; race of two links → one 200 one 409;
// rotate (old code dies, 3/day); rate limits (link 10/h, login device 10/h) and a 401 that a 429 must not mask.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { post, guest, deviceId } from './core_util.mjs';
import { eraseAccount } from '../src/admin/erase.js';

const ACCOUNT_KEYS = ['ageBand', 'discriminator', 'displayName', 'id', 'kind', 'nickname'];
const subOf = () => 'sub-' + crypto.randomBytes(8).toString('hex');
const payload = (sub, over = {}) => ({ sub, aud: 'test-client', iss: 'accounts.google.com', exp: Math.floor(Date.now() / 1000) + 300, ...over });

async function boot(over = {}) {
  const payloads = new Map();
  const googleVerify = async (tok) => payloads.get(tok) ?? null;
  const s = await bootTestServer({ INVITE_REQUIRED: 'false', GOOGLE_CLIENT_ID: 'test-client', ...over }, { googleVerify });
  return { s, payloads };
}
const link = (s, accessToken, idToken) => post(s, '/v1/auth/google/link', { accessToken, idToken });
const login = (s, idToken, dev) => post(s, '/v1/auth/google/login', { idToken, deviceId: dev });
const unlink = (s, accessToken) => post(s, '/v1/auth/google/unlink', { accessToken });
const rotate = (s, accessToken) => post(s, '/v1/auth/recovery/rotate', { accessToken });

test('Google off (default): every Google route 404 google_disabled (before any token check) and options says null', async () => {
  const { s } = await boot({ GOOGLE_CLIENT_ID: '' });
  try {
    const o = await getJson(s.game + '/v1/auth/options');
    assert.equal(o.status, 200); assert.deepEqual(o.body, { google: null });
    for (const r of [
      await link(s, 'not-a-token', 'tok'),
      await login(s, 'tok', deviceId()),
      await unlink(s, 'not-a-token'),
    ]) {
      assert.equal(r.status, 404, JSON.stringify(r.body)); assert.equal(r.body.error, 'google_disabled');
    }
  } finally { await s.app.stop(); }
});

test('options reports the configured client id; link + login: same account, age band follows, only a hash is stored', async () => {
  const { s, payloads } = await boot();
  try {
    assert.deepEqual((await getJson(s.game + '/v1/auth/options')).body, { google: 'test-client' });
    const a = await guest(s, 'GoogleA', { ageBand: '16-17' });
    const sub = subOf();
    payloads.set('tok-a', payload(sub));
    let r = await link(s, a.accessToken, 'tok-a');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body, { linked: true });
    const row = await s.app.db.one(`SELECT subject, email FROM identities WHERE provider = 'google'`);
    const expected = 'g1:' + crypto.createHmac('sha256', s.config.secrets.recoveryPepper).update('google:' + sub).digest('base64url');
    assert.equal(row.subject, expected);
    assert.equal(row.email, null);
    // no raw sub anywhere in the table (subject or email), never an email column value
    assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM identities WHERE subject LIKE $1`, ['%' + sub + '%'])).n, 0);
    assert.ok((await s.app.db.one('SELECT google_linked_at FROM accounts WHERE id = $1', [a.account.id])).google_linked_at instanceof Date);

    // login on a fresh device → the SAME account, same band, device identity attached, full session shape
    const dev = deviceId();
    const li = await login(s, 'tok-a', dev);
    assert.equal(li.status, 200, JSON.stringify(li.body));
    assert.equal(li.body.account.id, a.account.id);
    assert.equal(li.body.account.ageBand, '16-17');
    assert.deepEqual(Object.keys(li.body.account).sort(), ACCOUNT_KEYS);
    assert.equal(typeof li.body.accessToken, 'string');
    assert.equal(typeof li.body.refreshToken, 'string');
    assert.equal(li.body.accessExpiresIn, 15 * 60);
    assert.ok(li.body.refreshExpiresAt);
    assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM identities WHERE provider = 'device' AND subject = $1 AND account_id = $2`, [dev, a.account.id])).n, 1);
    // the session is a real one: its refresh token rotates like any other
    const rf = await post(s, '/v1/auth/refresh', { refreshToken: li.body.refreshToken });
    assert.equal(rf.status, 200, JSON.stringify(rf.body));
    assert.equal(rf.body.account.id, a.account.id);

    // same token again for the same account → already: true (not a conflict)
    r = await link(s, a.accessToken, 'tok-a');
    assert.equal(r.status, 200); assert.deepEqual(r.body, { linked: true, already: true });
  } finally { await s.app.stop(); }
});

test('login never creates an account and an unlinked sub answers 404 google_not_linked', async () => {
  const { s, payloads } = await boot();
  try {
    const n0 = (await s.app.db.one('SELECT count(*)::int AS n FROM accounts')).n;
    payloads.set('tok-unknown', payload(subOf()));
    const r = await login(s, 'tok-unknown', deviceId());
    assert.equal(r.status, 404); assert.equal(r.body.error, 'google_not_linked');
    assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM accounts')).n, n0);
  } finally { await s.app.stop(); }
});

test('conflicts: another account for the same sub → 409 google_conflict; a second sub for a linked account → 409 google_already_linked', async () => {
  const { s, payloads } = await boot();
  try {
    const a = await guest(s, 'ConfA');
    const b = await guest(s, 'ConfB');
    const sub = subOf();
    payloads.set('tok-1', payload(sub));
    payloads.set('tok-2', payload(subOf()));
    assert.equal((await link(s, a.accessToken, 'tok-1')).status, 200);
    let r = await link(s, b.accessToken, 'tok-1');
    assert.equal(r.status, 409); assert.equal(r.body.error, 'google_conflict');
    r = await link(s, a.accessToken, 'tok-2');
    assert.equal(r.status, 409); assert.equal(r.body.error, 'google_already_linked');
    // neither failed attempt changed anything
    assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM identities WHERE provider = 'google'`)).n, 1);
  } finally { await s.app.stop(); }
});

test('ID-token claims: aud string/array, iss, exp (60 s skew), sub; malformed idToken → 400', async () => {
  const { s, payloads } = await boot();
  try {
    const sub = subOf();
    payloads.set('ok', payload(sub));
    payloads.set('aud-arr', payload(subOf(), { aud: ['other', 'test-client'] }));
    payloads.set('aud-arr-bad', payload(subOf(), { aud: ['other'] }));
    payloads.set('aud-bad', payload(subOf(), { aud: 'other-client' }));
    payloads.set('iss-bad', payload(subOf(), { iss: 'evil.example' }));
    payloads.set('exp-old', payload(subOf(), { exp: Math.floor(Date.now() / 1000) - 120 }));
    payloads.set('exp-skew', payload(subOf(), { exp: Math.floor(Date.now() / 1000) - 30 }));
    payloads.set('no-sub', payload(undefined));
    payloads.set('long-sub', payload('x'.repeat(256)));
    const cases = [
      ['aud-bad', 401, 'google_bad_token'], ['aud-arr-bad', 401, 'google_bad_token'], ['iss-bad', 401, 'google_bad_token'],
      ['exp-old', 401, 'google_bad_token'], ['no-sub', 401, 'google_bad_token'], ['long-sub', 401, 'google_bad_token'],
      ['not-in-map', 401, 'google_bad_token'],
    ];
    for (const [tok, status, code] of cases) {
      const a = await guest(s, 'Claim' + tok.replace(/[^a-z]/gi, '').slice(0, 8));
      const r = await link(s, a.accessToken, tok);
      assert.equal(r.status, status, tok + ' ' + JSON.stringify(r.body));
      assert.equal(r.body.error, code, tok);
    }
    // an array aud that contains the client id is valid
    let a = await guest(s, 'ClaimArrOk');
    assert.equal((await link(s, a.accessToken, 'aud-arr')).status, 200);
    // exp within the 60 s skew is still valid
    a = await guest(s, 'ClaimSkew');
    assert.equal((await link(s, a.accessToken, 'exp-skew')).status, 200);
    // malformed idToken → 400 bad_request (no verifier call needed)
    a = await guest(s, 'ClaimShape');
    for (const bad of [123, null, '', 'x'.repeat(4097)]) {
      const r = await link(s, a.accessToken, bad);
      assert.equal(r.status, 400, String(bad).slice(0, 10)); assert.equal(r.body.error, 'bad_request');
    }
  } finally { await s.app.stop(); }
});

test('verifier errors: a network failure → 503 unavailable (never valid), other throws → 401 google_bad_token', async () => {
  const net = new TypeError('fetch failed'); net.code = 'ERR_JWKS_TIMEOUT';
  const s = await bootTestServer({ INVITE_REQUIRED: 'false', GOOGLE_CLIENT_ID: 'test-client' }, {
    googleVerify: async (tok) => {
      if (tok === 'net') throw net;
      if (tok === 'boom') throw new Error('bad signature');
      return null;
    },
  });
  try {
    const a = await guest(s, 'VerErr');
    let r = await link(s, a.accessToken, 'net');
    assert.equal(r.status, 503); assert.deepEqual(r.body, { error: 'unavailable' });
    r = await link(s, a.accessToken, 'boom');
    assert.equal(r.status, 401); assert.equal(r.body.error, 'google_bad_token');
  } finally { await s.app.stop(); }
});

test('banned → 403; tombstone → 404 on login and 401 on link/unlink/rotate', async () => {
  const { s, payloads } = await boot();
  try {
    const a = await guest(s, 'BanMe');
    payloads.set('tok-a', payload(subOf()));
    assert.equal((await link(s, a.accessToken, 'tok-a')).status, 200);
    await s.app.db.query(`UPDATE accounts SET status = 'banned' WHERE id = $1`, [a.account.id]);
    let r = await login(s, 'tok-a', deviceId());
    assert.equal(r.status, 403); assert.equal(r.body.error, 'banned');

    const b = await guest(s, 'Tomb');
    payloads.set('tok-b', payload(subOf()));
    assert.equal((await link(s, b.accessToken, 'tok-b')).status, 200);
    await s.app.db.query(`UPDATE accounts SET status = 'deleted' WHERE id = $1`, [b.account.id]);
    r = await login(s, 'tok-b', deviceId());
    assert.equal(r.status, 404); assert.equal(r.body.error, 'google_not_linked');
    r = await link(s, b.accessToken, 'tok-b');
    assert.equal(r.status, 401); assert.equal(r.body.error, 'unauthorized');
    r = await unlink(s, b.accessToken);
    assert.equal(r.status, 401);
    r = await rotate(s, b.accessToken);
    assert.equal(r.status, 401);
  } finally { await s.app.stop(); }
});

test('unlink → {linked:false}; the same Google login then answers 404; erase clears the link row and column', async () => {
  const { s, payloads } = await boot();
  try {
    const a = await guest(s, 'UnlinkA');
    payloads.set('tok-a', payload(subOf()));
    assert.equal((await link(s, a.accessToken, 'tok-a')).status, 200);
    const r = await unlink(s, a.accessToken);
    assert.equal(r.status, 200); assert.deepEqual(r.body, { linked: false });
    assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM identities WHERE provider = 'google' AND account_id = $1`, [a.account.id])).n, 0);
    assert.equal((await s.app.db.one('SELECT google_linked_at FROM accounts WHERE id = $1', [a.account.id])).google_linked_at, null);
    const li = await login(s, 'tok-a', deviceId());
    assert.equal(li.status, 404); assert.equal(li.body.error, 'google_not_linked');

    // link once more, then the owner's erase: identity gone and the tombstone keeps no Google column value
    assert.equal((await link(s, a.accessToken, 'tok-a')).status, 200);
    await eraseAccount(s.app, a.account.id);
    assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM identities WHERE account_id = $1 AND provider = 'google'`, [a.account.id])).n, 0);
    assert.equal((await s.app.db.one('SELECT google_linked_at FROM accounts WHERE id = $1', [a.account.id])).google_linked_at, null);
  } finally { await s.app.stop(); }
});

test('race: two accounts link the same sub at once → exactly one 200, one 409 google_conflict', async () => {
  const { s, payloads } = await boot();
  try {
    const a = await guest(s, 'RaceA');
    const b = await guest(s, 'RaceB');
    payloads.set('tok-race', payload(subOf()));
    const [ra, rb] = await Promise.all([link(s, a.accessToken, 'tok-race'), link(s, b.accessToken, 'tok-race')]);
    const statuses = [ra.status, rb.status].sort((x, y) => x - y);
    assert.deepEqual(statuses, [200, 409]);
    const loser = ra.status === 409 ? ra : rb;
    assert.equal(loser.body.error, 'google_conflict');
    assert.equal((await s.app.db.one(`SELECT count(*)::int AS n FROM identities WHERE provider = 'google'`)).n, 1);
  } finally { await s.app.stop(); }
});

test('recovery rotate: new code works, the old one dies at once, 3/day then 429', async () => {
  const { s } = await boot();
  try {
    const a = await guest(s, 'RotateA');
    const r1 = await rotate(s, a.accessToken);
    assert.equal(r1.status, 200, JSON.stringify(r1.body));
    assert.match(r1.body.recoveryCode, /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    let rec = await post(s, '/v1/auth/recover', { code: r1.body.recoveryCode, deviceId: deviceId() });
    assert.equal(rec.status, 200, JSON.stringify(rec.body));
    assert.equal(rec.body.account.id, a.account.id);
    rec = await post(s, '/v1/auth/recover', { code: a.recoveryCode, deviceId: deviceId() });
    assert.equal(rec.status, 401); assert.equal(rec.body.error, 'recovery_invalid');
    // 2nd and 3rd rotations are allowed; the 4th in a day is limited
    assert.equal((await rotate(s, a.accessToken)).status, 200);
    assert.equal((await rotate(s, a.accessToken)).status, 200);
    const r4 = await rotate(s, a.accessToken);
    assert.equal(r4.status, 429); assert.equal(r4.body.error, 'rate_limited');
    assert.equal(typeof r4.body.retryAfterS, 'number');
  } finally { await s.app.stop(); }
});

test('link is limited per account (10/h) and a 429 never masks a 401', async () => {
  const { s, payloads } = await boot();
  try {
    const a = await guest(s, 'LimitA');
    payloads.set('tok-a', payload(subOf()));
    for (let i = 0; i < 10; i++) {
      const r = await link(s, a.accessToken, 'tok-a');
      assert.equal(r.status, 200, 'call ' + i + ' ' + JSON.stringify(r.body));
    }
    const r11 = await link(s, a.accessToken, 'tok-a');
    assert.equal(r11.status, 429); assert.equal(r11.body.error, 'rate_limited');
    const bad = await link(s, 'not-a-token', 'tok-a');
    assert.equal(bad.status, 401); assert.equal(bad.body.error, 'unauthorized');
  } finally { await s.app.stop(); }
});

test('login is limited per device (10/h); a bad device id is 400 device_invalid', async () => {
  const { s, payloads } = await boot();
  try {
    const a = await guest(s, 'LimitLogin');
    payloads.set('tok-a', payload(subOf()));
    assert.equal((await link(s, a.accessToken, 'tok-a')).status, 200);
    for (const bad of [undefined, '', 'short', 'has space!', 'x'.repeat(65)]) {
      const r = await login(s, 'tok-a', bad);
      assert.equal(r.status, 400); assert.equal(r.body.error, 'device_invalid');
    }
    const dev = deviceId();
    for (let i = 0; i < 10; i++) assert.equal((await login(s, 'tok-a', dev)).status, 200, 'login ' + i);
    const r11 = await login(s, 'tok-a', dev);
    assert.equal(r11.status, 429); assert.equal(r11.body.error, 'rate_limited');
  } finally { await s.app.stop(); }
});

test('recovery rotate is limited per account (3/day); a bad token is 401, not 429', async () => {
  const { s } = await boot();
  try {
    const a = await guest(s, 'RotLimit');
    for (let i = 0; i < 3; i++) assert.equal((await rotate(s, a.accessToken)).status, 200);
    assert.equal((await rotate(s, a.accessToken)).status, 429);
    const bad = await rotate(s, 'not-a-token');
    assert.equal(bad.status, 401); assert.equal(bad.body.error, 'unauthorized');
  } finally { await s.app.stop(); }
});
