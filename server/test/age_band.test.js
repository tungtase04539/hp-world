// D0-3 — nhóm tuổi phía máy chủ (DOT0_SPEC §0.1, §2.5, §2.6).
// Guest creation requires an exact age band and refuses 'u12' before the device limiter / nickname / invite / DB
// transaction (nothing is created, no invite is spent). The band — and only the band — is stored in accounts.age_band
// (birth_year stays NULL). It is returned in the account JSON of guest/refresh/recover/account-age, but never put in
// the JWT. POST /v1/account/age allows a first declaration and afterwards only the same or a LOWER band, in ONE
// atomic UPDATE (two racing tabs cannot raise it). 'u12' is stored and then refused, at the route and at /v1/join.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bootCore, post, guest, joinTicket, connectPlayer, deviceId } from './core_util.mjs';
import { createInviteBatch } from '../src/api/auth.js';
import { AGE_BANDS } from '../../js/shared/safety.js';
import { S2C, SYS, CLOSE, KICK_REASON } from '../../js/shared/protocol.js';

const ACCOUNT_KEYS = ['ageBand', 'discriminator', 'displayName', 'id', 'kind', 'nickname'];
const rank = (band) => AGE_BANDS.indexOf(band);

test('guest: ageBand required with an exact value; u12 refused before anything is created', async () => {
  const s = await bootCore({ INVITE_REQUIRED: 'true' });
  try {
    const db = s.app.db;
    const [inv] = await createInviteBatch(db, { count: 1, uses: 1, batch: 'age' });
    const dev = deviceId();
    // missing (undefined / null) → age_band_required
    for (const band of [undefined, null]) {
      const r = await post(s, '/v1/auth/guest', { nickname: 'KhongTuoi', deviceId: dev, inviteCode: inv, ageBand: band });
      assert.equal(r.status, 400, JSON.stringify(band)); assert.equal(r.body.error, 'age_band_required', JSON.stringify(band));
    }
    // wrong type / wrong spelling / case / whitespace → bad_age_band (no trim, no case-fold)
    for (const band of [17, '18', 'U12', '12_13', '', ' 18+ ', 'u12 ', '16-17 ', '12-13-14']) {
      const r = await post(s, '/v1/auth/guest', { nickname: 'KhongTuoi', deviceId: dev, inviteCode: inv, ageBand: band });
      assert.equal(r.status, 400, JSON.stringify(band)); assert.equal(r.body.error, 'bad_age_band', JSON.stringify(band));
    }
    // under 12: 403, no account, no character, the invite is NOT consumed
    let r = await post(s, '/v1/auth/guest', { nickname: 'BeNho', deviceId: dev, inviteCode: inv, ageBand: 'u12' });
    assert.equal(r.status, 403); assert.equal(r.body.error, 'age_blocked');
    assert.equal((await db.one('SELECT count(*)::int AS n FROM accounts')).n, 0);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM characters')).n, 0);
    assert.equal((await db.one('SELECT uses_left FROM invites')).uses_left, 1);
    // none of the refusals drew from the per-device limiter (5/hour): a valid guest on the same device still works
    r = await post(s, '/v1/auth/guest', { nickname: 'DuTuoi', deviceId: dev, inviteCode: inv, ageBand: '18+' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.account.ageBand, '18+');
    assert.deepEqual(Object.keys(r.body.account).sort(), ACCOUNT_KEYS);
    assert.equal((await db.one('SELECT uses_left FROM invites')).uses_left, 0);
  } finally { await s.app.stop(); }
});

test('guest: only the band is stored; returned by guest/refresh/recover; the JWT carries no age', async () => {
  const s = await bootCore();
  try {
    // extra personal fields in the body (birthYear/birthDate/phone) must be ignored, not stored, not logged
    const g = await guest(s, 'Tuoi', { ageBand: '16-17', birthYear: 2008, birthDate: '2008-01-02', phone: '0900000000' });
    assert.equal(g.account.ageBand, '16-17');
    const row = await s.app.db.one('SELECT age_band, age_set_at, birth_year FROM accounts WHERE id = $1', [g.account.id]);
    assert.equal(row.age_band, '16-17');
    assert.ok(row.age_set_at instanceof Date, 'age_set_at is written with the server clock');
    assert.equal(row.birth_year, null);
    const claims = await s.app.get('auth').verifyAccess(g.accessToken);
    assert.equal(claims.ageBand, undefined);
    assert.equal(claims.age_band, undefined);
    assert.equal(claims.age, undefined);
    const rf = await post(s, '/v1/auth/refresh', { refreshToken: g.refreshToken });
    assert.equal(rf.status, 200); assert.equal(rf.body.account.ageBand, '16-17');
    assert.deepEqual(Object.keys(rf.body.account).sort(), ACCOUNT_KEYS);
    const rc = await post(s, '/v1/auth/recover', { code: g.recoveryCode, deviceId: deviceId() });
    assert.equal(rc.status, 200); assert.equal(rc.body.account.ageBand, '16-17');
    // a legacy account (never declared) reports null, not an invented band
    await s.app.db.query('UPDATE accounts SET age_band = NULL WHERE id = $1', [g.account.id]);
    const rf2 = await post(s, '/v1/auth/refresh', { refreshToken: rf.body.refreshToken });
    assert.equal(rf2.status, 200); assert.equal(rf2.body.account.ageBand, null);
  } finally { await s.app.stop(); }
});

test('POST /v1/account/age: lower OK, raise denied, bad band 400, bad token 401, banned 403; u12 stored + 403 + join refused', async () => {
  const s = await bootCore();
  try {
    const a = await guest(s, 'DoiTuoi', { ageBand: '16-17' });
    const age = (body) => post(s, '/v1/account/age', body);
    let r = await age({ accessToken: a.accessToken, ageBand: '12-13' });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.account.ageBand, '12-13');
    assert.equal(r.body.account.nickname, 'DoiTuoi');
    assert.deepEqual(Object.keys(r.body.account).sort(), ACCOUNT_KEYS);
    // same band is allowed (no-op write, age_set_at refreshed)
    r = await age({ accessToken: a.accessToken, ageBand: '12-13' });
    assert.equal(r.status, 200);
    // raising after a declaration → 403, the stored band does not move
    r = await age({ accessToken: a.accessToken, ageBand: '18+' });
    assert.equal(r.status, 403); assert.equal(r.body.error, 'age_change_denied');
    assert.equal((await s.app.db.one('SELECT age_band FROM accounts WHERE id = $1', [a.account.id])).age_band, '12-13');
    // missing / malformed band → 400 bad_age_band (same rule as guest creation)
    for (const bad of [undefined, null, 18, '18', 'U12', '', '12_13', ' 12-13']) {
      r = await age({ accessToken: a.accessToken, ageBand: bad });
      assert.equal(r.status, 400, JSON.stringify(bad)); assert.equal(r.body.error, 'bad_age_band', JSON.stringify(bad));
    }
    // bad / missing token → 401
    r = await age({ accessToken: 'nope', ageBand: '12-13' });
    assert.equal(r.status, 401); assert.equal(r.body.error, 'unauthorized');
    r = await age({ ageBand: '12-13' });
    assert.equal(r.status, 401);
    // banned account → 403 banned, nothing written
    const ban = await guest(s, 'BiKhoa', { ageBand: '16-17' });
    await s.app.db.query(`UPDATE accounts SET status = 'banned' WHERE id = $1`, [ban.account.id]);
    r = await age({ accessToken: ban.accessToken, ageBand: '12-13' });
    assert.equal(r.status, 403); assert.equal(r.body.error, 'banned');
    assert.equal((await s.app.db.one('SELECT age_band FROM accounts WHERE id = $1', [ban.account.id])).age_band, '16-17');
    // declaring u12: the band IS stored, the response is 403, and /v1/join refuses the account
    const b = await guest(s, 'BeNho2', { ageBand: '18+' });
    r = await age({ accessToken: b.accessToken, ageBand: 'u12' });
    assert.equal(r.status, 403); assert.equal(r.body.error, 'age_blocked');
    const brow = await s.app.db.one('SELECT age_band, age_set_at FROM accounts WHERE id = $1', [b.account.id]);
    assert.equal(brow.age_band, 'u12'); assert.ok(brow.age_set_at instanceof Date);
    const j = await joinTicket(s, b.accessToken);
    assert.equal(j.status, 403); assert.equal(j.body.error, 'age_blocked');
    // a 12-13 account may still join (only u12 is refused)
    assert.equal((await joinTicket(s, a.accessToken)).status, 200);
  } finally { await s.app.stop(); }
});

test('legacy NULL band: may join, may declare once, then only lower', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'NguoiCu');
    await s.app.db.query('UPDATE accounts SET age_band = NULL, age_set_at = NULL WHERE id = $1', [g.account.id]);
    // undeclared = old account: still allowed into the world (restricted by later WPs, not blocked here)
    assert.equal((await joinTicket(s, g.accessToken)).status, 200);
    const age = (band) => post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: band });
    let r = await age('16-17');                       // first declaration: any band
    assert.equal(r.status, 200, JSON.stringify(r.body)); assert.equal(r.body.account.ageBand, '16-17');
    r = await age('18+');                             // raising is refused
    assert.equal(r.status, 403); assert.equal(r.body.error, 'age_change_denied');
    r = await age('14-15');                           // lowering is allowed
    assert.equal(r.status, 200); assert.equal(r.body.account.ageBand, '14-15');
  } finally { await s.app.stop(); }
});

test('two racing lowerings from 16-17: the final band is never higher than the lowest successful one', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'SongSong', { ageBand: '16-17' });
    const [r1, r2] = await Promise.all([
      post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: '12-13' }),
      post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: '14-15' }),
    ]);
    for (const r of [r1, r2]) assert.ok(r.status === 200 || (r.status === 403 && r.body.error === 'age_change_denied'), `${r.status} ${JSON.stringify(r.body)}`);
    assert.ok(r1.status === 200 || r2.status === 200, 'at least one lowering went through');
    const final = (await s.app.db.one('SELECT age_band FROM accounts WHERE id = $1', [g.account.id])).age_band;
    const okBands = [[r1, '12-13'], [r2, '14-15']].filter(([r]) => r.status === 200).map(([, band]) => band);
    assert.ok(rank(final) <= Math.min(...okBands.map(rank)), `final ${final} vs successful ${okBands.join(',')}`);
  } finally { await s.app.stop(); }
});

test('/v1/account/age is limited per account: 5 per hour, the 6th call → 429', async () => {
  const s = await bootCore();
  try {
    const g = await guest(s, 'GioiHan', { ageBand: '18+' });
    const statuses = [];
    for (let i = 0; i < 6; i++) {
      statuses.push((await post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: '16-17' })).status);
    }
    assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
    const r = await post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: '16-17' });
    assert.equal(r.body.error, 'rate_limited');
    assert.ok(r.body.retryAfterS >= 1);
  } finally { await s.app.stop(); }
});

test('live session: a lowering applies at once, a first declaration from NULL does not; u12 kicks with existing codes', async () => {
  const s = await bootCore();
  try {
    const { c, tokens, account } = await connectPlayer(s, 'DangChoi');
    const live = () => s.app.get('sessions').get(account.id);
    const age = (band) => post(s, '/v1/account/age', { accessToken: tokens.accessToken, ageBand: band });
    // simulate a legacy account: first declaration (NULL → 14-15) can only open things, so the running session is untouched
    await s.app.db.query('UPDATE accounts SET age_band = NULL WHERE id = $1', [account.id]);
    let r = await age('14-15');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    // D0-4: every session now carries the band it joined with (the play-time clock reads it each second). A first
    // declaration from NULL must still leave that running value alone — it only takes effect at the next join.
    assert.equal(live().ageBand, '18+');
    // a real lowering applies to the running session immediately
    r = await age('12-13');
    assert.equal(r.status, 200);
    assert.equal(live().ageBand, '12-13');
    // u12: stored, refused, and the live session is ended (SYSTEM KICK ADMIN, close 4009 — no new wire codes)
    r = await age('u12');
    assert.equal(r.status, 403); assert.equal(r.body.error, 'age_blocked');
    assert.equal((await s.app.db.one('SELECT age_band FROM accounts WHERE id = $1', [account.id])).age_band, 'u12');
    const sys = await c.op(S2C.SYSTEM);
    assert.equal(sys.code, SYS.KICK); assert.equal(sys.arg, KICK_REASON.ADMIN);
    const closed = await c.close();
    assert.equal(closed.code, CLOSE.KICKED);
  } finally { await s.app.stop(); }
});
