// D1-25 — Trang quản trị Đợt 1 (DOT1_SPEC D1-25): cột "Mức tin cậy" ở danh sách người chơi, khối xã hội ở trang
// người chơi (trần mức, số bạn + số bạn dưới 16, cờ người lớn, lời mời bị ma trận chặn, link hẹn KHÔNG toạ độ),
// bảng tổng (van tải kiểm duyệt + 5 công tắc tính năng đổi lúc chạy). The server remains the referee: every number
// here is recomputed from the DB + the server clock, and the meet-link id is exactly the 12 lowercase hex handed out
// by /v1/meet/mine (a shorter prefix must never revoke anything).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore, connectPlayer } from './core_util.mjs';
import { makeAccount, rawRequest } from './helpers/safety.mjs';
import { S2C, EVENT, ACTION, ACTION_RESULT, CAPS, CHAT_MODE, CHAT_MODE_REASON } from '../../js/shared/protocol.js';

let s, token, base, db;
before(async () => {
  s = await bootCore();
  token = s.config.secrets.adminToken;
  base = s.admin;
  db = s.app.db;
});
after(async () => { await s.app.stop('test'); });

const bearer = () => ({ authorization: 'Bearer ' + token, 'content-type': 'application/json' });
const api = (method, p, body, headers = bearer()) => rawRequest(base + p, { method, headers, body });
const sha = (x) => crypto.createHash('sha256').update(x).digest();

test('login, then the overview card: five switches, backlog with its config max, minor flags and matrix counts', async () => {
  const login = await rawRequest(base + '/admin/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: { token } });
  assert.equal(login.status, 200);
  assert.ok(login.json.csrf);

  // a report pair WITH evidence counts once; a duplicate pair does not count twice
  const reporter = await makeAccount(db, 'BaoCao#0701');
  const target = await makeAccount(db, 'BiBao#0702');
  await db.query(`INSERT INTO reports (source, reporter_id, reporter_name, target_id, reason, evidence) VALUES
    ('player', $1, 'BaoCao#0701', $2, 2, true), ('player', $1, 'BaoCao#0701', $2, 2, true)`, [reporter, target]);

  const g = await api('GET', '/admin/api/social');
  assert.equal(g.status, 200);
  assert.deepEqual(Object.keys(g.json.switches).sort(), ['benchChat', 'codes', 'dm', 'meetLinks', 'tea']);
  assert.equal(g.json.switches.tea, true);
  assert.equal(g.json.switches.meetLinks, true);
  assert.equal(g.json.backlog.max, s.config.trust.backlogOpenMax);
  assert.equal(g.json.backlog.open, 1, 'distinct (reporter, target) pairs with evidence, not raw rows');
  assert.equal(g.json.backlog.over, false);
  assert.ok(Array.isArray(g.json.minorFlags));
  assert.ok(Array.isArray(g.json.teaMatrix));
});

test('a switch turns off/on at runtime: trust.switch reflects it, admin_audit gets the row, bad input changes nothing', async () => {
  const off = await api('POST', '/admin/api/social/switch', { name: 'tea', on: false });
  assert.equal(off.status, 200, off.text);
  assert.equal(off.json.ok, true);
  assert.equal(off.json.switches.tea, false);
  assert.equal(s.app.get('trust').switch('tea'), false, 'the friends/bench modules read the live value');

  const row = await db.one(`SELECT actor, action, target, detail FROM admin_audit WHERE action = 'trust_switch' ORDER BY id DESC LIMIT 1`);
  assert.equal(row.actor, 'token');
  assert.equal(row.target, 'tea');
  assert.deepEqual(row.detail, { on: false });

  for (const bad of [{ name: 'khong_ton_tai', on: true }, { name: 'tea', on: 1 }, { name: 'tea' }, { on: true }, {}]) {
    const r = await api('POST', '/admin/api/social/switch', bad);
    assert.equal(r.status, 400, JSON.stringify(bad));
    assert.equal(r.json.error, 'bad_request');
  }
  assert.equal(s.app.get('trust').switch('tea'), false, 'the rejected calls changed nothing');
  assert.equal((await api('GET', '/admin/api/social')).json.switches.tea, false);

  const on = await api('POST', '/admin/api/social/switch', { name: 'tea', on: true });
  assert.equal(on.status, 200);
  assert.equal(on.json.switches.tea, true);
  assert.equal(s.app.get('trust').switch('tea'), true);
  const auditOn = await db.one(`SELECT detail FROM admin_audit WHERE action = 'trust_switch' ORDER BY id DESC LIMIT 1`);
  assert.deepEqual(auditOn.detail, { on: true });
});

test('trust cap: set → audit + accounts.trust_cap + bus; detail/list show the held-down level; clear; bad values', async () => {
  const id = await makeAccount(db, 'TranMuc#0711');
  await db.query(`UPDATE accounts SET age_band = '18+' WHERE id = $1`, [id]);

  // under bootCore()'s zero thresholds a fresh 18+ account is level 2 (free text open)
  const before = await api('GET', '/admin/api/players/' + id);
  assert.equal(before.status, 200);
  assert.ok(before.json.social, 'the player page carries a social block');
  assert.deepEqual({ level: before.json.social.trust.level, reason: before.json.social.trust.reason, cap: before.json.social.trust.cap },
    { level: 2, reason: CHAT_MODE_REASON.NONE, cap: null });
  assert.equal(typeof before.json.social.friends, 'number');
  assert.equal(typeof before.json.social.friendsU16, 'number');
  assert.equal(before.json.social.minorFlag, false);
  assert.equal(before.json.social.teaMatrixBlockedToday, 0);
  assert.deepEqual(before.json.social.meetLinks, []);

  const seen = [];
  const off = s.app.bus.on('trust:cap', (p) => seen.push(p.accountId));
  const set = await api('POST', `/admin/api/players/${id}/trust-cap`, { cap: 1 });
  off();
  assert.equal(set.status, 200, set.text);
  assert.deepEqual(set.json, { ok: true, trustCap: 1 });
  assert.deepEqual(seen, [id], 'the bus event names the account (trust.js reloads a live session at once)');
  assert.equal(Number((await db.one('SELECT trust_cap FROM accounts WHERE id = $1', [id])).trust_cap), 1);
  const audit = await db.one(`SELECT action, target, detail FROM admin_audit WHERE action = 'trust_cap' ORDER BY id DESC LIMIT 1`);
  assert.equal(audit.target, id);
  assert.deepEqual(audit.detail, { from: null, to: 1 });

  // the cap HOLDS the computed level 2 down to 1 and the reason explains why (§0.1 OWNER_CAP)
  const held = await api('GET', '/admin/api/players/' + id);
  assert.equal(held.json.social.trust.level, 1);
  assert.equal(held.json.social.trust.reason, CHAT_MODE_REASON.OWNER_CAP);
  assert.equal(held.json.social.trust.cap, 1);
  const list = await api('GET', '/admin/api/players?q=' + encodeURIComponent('TranMuc#0711'));
  const row = list.json.players.find((p) => p.id === id);
  assert.ok(row, 'the player is in the list');
  assert.deepEqual(row.trust, { level: 1, reason: CHAT_MODE_REASON.OWNER_CAP });

  // clearing goes back to no cap and the computed level
  const clear = await api('POST', `/admin/api/players/${id}/trust-cap`, { cap: null });
  assert.equal(clear.status, 200);
  assert.deepEqual(clear.json, { ok: true, trustCap: null });
  assert.equal((await db.one('SELECT trust_cap FROM accounts WHERE id = $1', [id])).trust_cap, null);
  assert.equal((await api('GET', '/admin/api/players/' + id)).json.social.trust.level, 2);
  const clearAudit = await db.one(`SELECT detail FROM admin_audit WHERE action = 'trust_cap' ORDER BY id DESC LIMIT 1`);
  assert.deepEqual(clearAudit.detail, { from: 1, to: null });

  for (const cap of [3, -1, 1.5, '1', true, {}, [1]]) {
    const r = await api('POST', `/admin/api/players/${id}/trust-cap`, { cap });
    assert.equal(r.status, 400, JSON.stringify(cap));
    assert.equal(r.json.error, 'bad_request');
  }
  assert.equal((await api('POST', `/admin/api/players/${id}/trust-cap`, {})).status, 400);
  assert.equal((await api('POST', '/admin/api/players/not-a-uuid/trust-cap', { cap: 1 })).status, 400);
  assert.equal((await api('POST', `/admin/api/players/${crypto.randomUUID()}/trust-cap`, { cap: 1 })).status, 404);
  assert.equal((await db.one('SELECT trust_cap FROM accounts WHERE id = $1', [id])).trust_cap, null, 'no failed call wrote a cap');
});

test('player page social block: counts only (never the list), minor flag, matrix count, meet links WITHOUT x/z', async () => {
  const adult = await makeAccount(db, 'NguoiLon#0721');
  await db.query(`UPDATE accounts SET age_band = '18+' WHERE id = $1`, [adult]);
  const minors = [];
  for (let i = 0; i < 3; i++) {
    const m = await makeAccount(db, `BeNho${i}#072${2 + i}`);
    await db.query(`UPDATE accounts SET age_band = '14-15' WHERE id = $1`, [m]);
    minors.push(m);
  }
  let fno = 1;
  for (const m of minors) {
    await db.query(`INSERT INTO friends (account_id, friend_id, fno, via) VALUES ($1, $2, $3, 'code')`, [adult, m, fno++]);
  }
  const peer = await makeAccount(db, 'BanLon#0729');
  await db.query(`UPDATE accounts SET age_band = '18+' WHERE id = $1`, [peer]);
  await db.query(`INSERT INTO friends (account_id, friend_id, fno, via) VALUES ($1, $2, $3, 'tea')`, [adult, peer, fno++]);

  const hExact = sha('meet-exact');
  const hArea = sha('meet-area');
  const hRevoked = sha('meet-revoked');
  const hExpired = sha('meet-expired');
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, x, z, expires_at)
    VALUES ($1, $2, 'exact', 'opera', 12.5, -40, now() + interval '1 hour')`, [hExact, adult]);
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, expires_at)
    VALUES ($1, $2, 'area', 'bigc', now() + interval '2 days')`, [hArea, adult]);
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, x, z, expires_at, revoked_at)
    VALUES ($1, $2, 'exact', 'opera', 1, 2, now() + interval '1 hour', now())`, [hRevoked, adult]);
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, expires_at)
    VALUES ($1, $2, 'area', 'opera', now() - interval '1 hour')`, [hExpired, adult]);

  const det = await api('GET', '/admin/api/players/' + adult);
  assert.equal(det.status, 200);
  const so = det.json.social;
  assert.equal(so.friends, 4);
  assert.equal(so.friendsU16, 3);
  assert.equal(so.minorFlag, true, '18+ with three under-16 friends raises the flag (same rule as friends.minorFriendFlags)');
  assert.equal(so.teaMatrixBlockedToday, 0);
  assert.equal(typeof so.friends, 'number', 'counts only — no friend list is returned');
  assert.equal(so.friendsList, undefined);
  assert.equal(so.friendIds, undefined);

  assert.equal(so.meetLinks.length, 2, 'revoked + expired links are not "open"');
  const exact = so.meetLinks.find((l) => l.kind === 'exact');
  const area = so.meetLinks.find((l) => l.kind === 'area');
  assert.ok(exact && area);
  assert.equal(exact.place, 'opera');
  assert.equal(area.place, 'bigc');
  assert.equal(exact.id, hExact.toString('hex').slice(0, 12));
  assert.equal(area.id, hArea.toString('hex').slice(0, 12));
  assert.ok(exact.expiresAt && new Date(exact.expiresAt).getTime() > Date.now());
  for (const l of so.meetLinks) {
    assert.deepEqual(Object.keys(l).sort(), ['expiresAt', 'id', 'kind', 'place'], 'no x/z (or anything else) leaks');
    assert.ok(!('x' in l) && !('z' in l));
  }
  // A timestamp can contain "12.5" without disclosing the coordinate 12.5.
  // Inspect JSON fields, retaining the exact per-link field whitelist above.
  assert.doesNotMatch(JSON.stringify(so), /"(?:x|z)"\s*:/, 'the exact link coordinates never reach the page');

  // the overview raises the same flag for the adult
  const overview = await api('GET', '/admin/api/social');
  const flag = overview.json.minorFlags.find((x) => x.accountId === adult);
  assert.ok(flag, 'minorFlags lists the adult');
  assert.equal(Number(flag.n), 3);
  assert.equal(flag.displayName, 'NguoiLon#0721');
});

test('meet revoke: a 1- or 11-char prefix (or uppercase) revokes NOTHING; exactly the 12 hex revokes once', async () => {
  const owner = await makeAccount(db, 'ChuLink#0731');
  await db.query(`UPDATE accounts SET age_band = '18+' WHERE id = $1`, [owner]);
  const hash = sha('revoke-exactly-once');
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, x, z, expires_at)
    VALUES ($1, $2, 'exact', 'opera', 1.25, 2.5, now() + interval '1 hour')`, [hash, owner]);
  const id12 = hash.toString('hex').slice(0, 12);
  const revokedAt = async () => (await db.one('SELECT revoked_at FROM meet_links WHERE code_hash = $1', [hash])).revoked_at;

  for (const bad of [id12.slice(0, 1), id12.slice(0, 11), id12.toUpperCase(), id12 + 'a', 'zzzzzzzzzzzz', '']) {
    const r = await api('POST', `/admin/api/players/${owner}/meet/${encodeURIComponent(bad)}/revoke`, {});
    assert.equal(r.status, 404, JSON.stringify(bad));
    assert.equal(r.json.error, 'not_found');
    assert.equal(await revokedAt(), null, 'a malformed/short id still revokes nothing');
  }

  const ok = await api('POST', `/admin/api/players/${owner}/meet/${id12}/revoke`, {});
  assert.equal(ok.status, 200, ok.text);
  assert.deepEqual(ok.json, { ok: true });
  assert.ok(await revokedAt(), 'the full id revokes the link');
  const audit = await db.one(`SELECT action, target, detail FROM admin_audit WHERE action = 'meet_revoke' ORDER BY id DESC LIMIT 1`);
  assert.equal(audit.target, owner);
  assert.deepEqual(audit.detail, { link: id12 });
  assert.equal((await api('GET', '/admin/api/players/' + owner)).json.social.meetLinks.length, 0);

  // already revoked → gone; a link of ANOTHER account cannot be revoked through this account's URL
  assert.equal((await api('POST', `/admin/api/players/${owner}/meet/${id12}/revoke`, {})).status, 404);
  const other = await makeAccount(db, 'ChuKhac#0732');
  const otherHash = sha('other-person-link');
  await db.query(`INSERT INTO meet_links (code_hash, account_id, kind, place, expires_at)
    VALUES ($1, $2, 'area', 'opera', now() + interval '1 hour')`, [otherHash, other]);
  assert.equal((await api('POST', `/admin/api/players/${owner}/meet/${otherHash.toString('hex').slice(0, 12)}/revoke`, {})).status, 404);
  assert.equal((await db.one('SELECT revoked_at FROM meet_links WHERE code_hash = $1', [otherHash])).revoked_at, null);
  assert.equal((await api('POST', `/admin/api/players/not-a-uuid/meet/${id12}/revoke`, {})).status, 400);
});

test('trust cap reaches a LIVE session at once with EVENT TRUST and the list reads the session level', async () => {
  const A = await connectPlayer(s, 'DangChoi');
  const mode = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.CHAT_MODE, 5000);
  assert.deepEqual(mode.args.slice(0, 2), [CHAT_MODE.FREE, CHAT_MODE_REASON.NONE], 'bootCore thresholds → level 2');

  A.c.action(1, ACTION.CAPS, 0, CAPS.SOCIAL1);
  assert.equal((await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.ACTION_RESULT, 5000)).args[1], ACTION_RESULT.OK);
  const tr0 = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.TRUST, 5000);
  assert.equal(tr0.args[0], 2);

  const list = await api('GET', '/admin/api/players?q=' + encodeURIComponent('DangChoi'));
  assert.deepEqual(list.json.players.find((p) => p.id === A.account.id).trust, { level: 2, reason: CHAT_MODE_REASON.NONE });

  const set = await api('POST', `/admin/api/players/${A.account.id}/trust-cap`, { cap: 1 });
  assert.equal(set.status, 200);
  const tr1 = await A.c.wait((m) => m.op === S2C.EVENT && m.type === EVENT.TRUST && m.args[0] === 1, 5000);
  assert.equal(tr1.args[5], CHAT_MODE_REASON.OWNER_CAP);
  assert.equal(s.app.get('sessions').get(A.account.id).trust.level, 1, 'the live session carries the capped level');
  const list2 = await api('GET', '/admin/api/players?q=' + encodeURIComponent('DangChoi'));
  assert.deepEqual(list2.json.players.find((p) => p.id === A.account.id).trust, { level: 1, reason: CHAT_MODE_REASON.OWNER_CAP });
  await api('POST', `/admin/api/players/${A.account.id}/trust-cap`, { cap: null });
});

test('every new route refuses a request without the admin session (401/403 like the rest of /admin)', async () => {
  const id = crypto.randomUUID();
  const anon = { 'content-type': 'application/json' };
  const cases = [
    ['GET', '/admin/api/social', undefined],
    ['POST', '/admin/api/social/switch', { name: 'tea', on: false }],
    ['POST', `/admin/api/players/${id}/trust-cap`, { cap: 1 }],
    ['POST', `/admin/api/players/${id}/meet/${'0123456789ab'}/revoke`, {}],
  ];
  for (const [method, p, b] of cases) {
    const r = await rawRequest(base + p, { method, headers: anon, body: b });
    assert.ok(r.status === 401 || r.status === 403, `${method} ${p} → ${r.status}`);
  }
});
