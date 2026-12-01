// D0-15S — Yêu cầu xoá tài khoản (DOT0_SPEC §3 D0-15): the player asks from inside the game, the owner erases from
// the admin page. Covers the request route (idempotent, per-account limit, extra body fields ignored, 401), the admin
// queue, and the erase itself (kick 9/4009, RAM chat lines never resurface, every personal table cleared, the tombstone,
// reports kept/anonymised the right way, sanction history kept, audit row without the nickname, second erase = no-op).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore, connectPlayer, guest, post, joinTicket, sleep, deviceId } from './core_util.mjs';
import { makeAccount, rawRequest, session } from './helpers/safety.mjs';
import { createChat } from '../src/chat/index.js';
import { flushRows } from '../src/game/persist.js';
import { vnDayKey } from '../../js/shared/safety.js';
import { S2C, SYS, CLOSE, CHANNEL, KICK_REASON } from '../../js/shared/protocol.js';

let s, token, base;
before(async () => {
  s = await bootCore();
  token = s.config.secrets.adminToken;
  base = s.admin;
});
after(async () => { await s.app.stop('test'); });

const bearer = () => ({ authorization: 'Bearer ' + token, 'content-type': 'application/json' });
const api = (method, p, body, headers = bearer()) => rawRequest(base + p, { method, headers, body });
const requestDeletion = (g, extra = {}) => post(s, '/v1/account/delete-request', { accessToken: g.accessToken, ...extra });
const count = async (table, where, params) => (await s.app.db.one(`SELECT count(*)::int AS n FROM ${table} WHERE ${where}`, params)).n;

// -------------------------------------------------------------------------------------------------------------------
test('chat.eraseAccount removes ONLY that account’s RAM lines (ring + pending + byRef stay coherent)', async () => {
  const chat = createChat({ db: null });
  const A = crypto.randomUUID(), B = crypto.randomUUID();
  const a1 = await chat.handle(session(A, 'BanA#0001'), CHANNEL.SAY, 'chào cả nhà');
  const b1 = await chat.handle(session(B, 'BanB#0002'), CHANNEL.SAY, 'hôm nay trời đẹp quá');
  const a2 = await chat.handle(session(A, 'BanA#0001'), CHANNEL.SAY, 'mình đi học về rồi');
  assert.equal(a1.ok, true); assert.equal(a2.ok, true); assert.equal(b1.ok, true);
  const beforeLines = chat.recent({ limit: 50 });
  assert.deepEqual(beforeLines.map((l) => l.accountId), [A, B, A]);

  const removed = chat.eraseAccount(A);
  assert.equal(removed, 2, 'two ring lines of A');
  const afterLines = chat.recent({ limit: 50 });
  assert.deepEqual(afterLines.map((l) => l.accountId), [B], 'B’s line stays');
  assert.equal(afterLines[0].ref, b1.ref, 'B keeps its msgRef');
  assert.equal(chat.stats().pending, 1, 'only B’s line is still waiting to be written');
  assert.equal(chat.eraseAccount(A), 0, 'second call is a no-op');
});

// -------------------------------------------------------------------------------------------------------------------
test('request: 200 pending + one row; extra fields are ignored and never stored; alert without a nickname', async () => {
  const g = await guest(s, 'NguoiXinXoa');
  const r1 = await requestDeletion(g);
  assert.equal(r1.status, 200, JSON.stringify(r1.body));
  assert.equal(r1.body.already, false);
  assert.deepEqual(Object.keys(r1.body.request).sort(), ['id', 'requestedAt', 'status']);
  assert.equal(Number.isInteger(r1.body.request.id), true);
  assert.equal(r1.body.request.status, 'pending');
  assert.ok(Math.abs(Date.parse(r1.body.request.requestedAt) - Date.now()) < 60_000);

  // anything else in the body (e-mail, phone, reason, nickname…) is dropped on the floor
  const r2 = await requestDeletion(g, { email: 'ai@example.com', phone: '0912345678', reason: 'lý do riêng', nickname: 'Khac' });
  assert.equal(r2.status, 200);
  assert.equal(r2.body.already, true);
  assert.equal(r2.body.request.id, r1.body.request.id, 'same pending request');
  const rows = (await s.app.db.query('SELECT * FROM deletion_requests WHERE account_id = $1', [g.account.id])).rows;
  assert.equal(rows.length, 1, 'no second row');
  assert.deepEqual(Object.keys(rows[0]).sort(), ['account_id', 'done_at', 'done_by', 'id', 'requested_at', 'status'], 'the table has no free-text column');
  assert.equal(rows[0].status, 'pending');

  const alert = s.app.get('alerts').recent().find((a) => a.kind === 'delete_request');
  assert.ok(alert, 'the owner is alerted on the FIRST request');
  assert.equal(alert.text, 'Có yêu cầu xoá tài khoản mới. Mở trang quản trị → thẻ "Xoá tài khoản" để xử lý.');
  assert.equal(alert.text.includes('NguoiXinXoa'), false, 'no nickname in the alert');

  // a bad/unknown token is 401, and nothing is written
  for (const bad of ['', 'not-a-token', undefined]) {
    const r = await post(s, '/v1/account/delete-request', { accessToken: bad });
    assert.equal(r.status, 401, JSON.stringify(bad));
    assert.equal(r.body.error, 'unauthorized');
  }
});

test('two tabs racing: one row, same id, exactly one already:false', async () => {
  const g = await guest(s, 'HaiTab');
  const [a, b] = await Promise.all([requestDeletion(g), requestDeletion(g)]);
  assert.equal(a.status, 200); assert.equal(b.status, 200);
  assert.equal(a.body.request.id, b.body.request.id);
  assert.deepEqual([a.body.already, b.body.already].sort(), [false, true]);
  assert.equal(await count('deletion_requests', 'account_id = $1', [g.account.id]), 1);
});

test('per-ACCOUNT limit: 5 calls an hour, the 6th is 429 with retryAfterS', async () => {
  const g = await guest(s, 'GuiNhieu');
  for (let i = 0; i < 5; i++) {
    const r = await requestDeletion(g);
    assert.equal(r.status, 200, `call ${i + 1}`);
  }
  const six = await requestDeletion(g);
  assert.equal(six.status, 429);
  assert.equal(six.body.error, 'rate_limited');
  assert.ok(six.body.retryAfterS > 0 && six.body.retryAfterS <= 3600);
});

test('an account that may not play (u12, or out of today’s minutes) can still ask for deletion', async () => {
  // u12: the route stores the band then refuses play — the deletion request must still work
  const kid = await guest(s, 'BeNho', { ageBand: '12-13' });
  const set = await post(s, '/v1/account/age', { accessToken: kid.accessToken, ageBand: 'u12' });
  assert.equal(set.status, 403); assert.equal(set.body.error, 'age_blocked');
  assert.equal((await joinTicket(s, kid.accessToken)).status, 403);
  const rk = await requestDeletion(kid);
  assert.equal(rk.status, 200, JSON.stringify(rk.body));

  // out of play time today (server clock, Vietnam day)
  const tired = await guest(s, 'HetGio', { ageBand: '14-15' });
  await s.app.db.query('INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, $2::date, 7200)', [tired.account.id, vnDayKey(Date.now())]);
  const j = await joinTicket(s, tired.accessToken);
  assert.equal(j.status, 403); assert.equal(j.body.error, 'playtime_over');
  const rt = await requestDeletion(tired);
  assert.equal(rt.status, 200, JSON.stringify(rt.body));
});

// -------------------------------------------------------------------------------------------------------------------
test('admin queue: default pending, oldest first, displayName/online/waitH; bad status → 400; no auth → 401/403', async () => {
  const A = await connectPlayer(s, 'DangChoi');
  const B = await guest(s, 'ChoLau');
  const ra = await requestDeletion(A.tokens);
  const rb = await requestDeletion(B);
  assert.equal(ra.status, 200); assert.equal(rb.status, 200);
  // make B's request older than 48 h so the page can paint it red
  await s.app.db.query(`UPDATE deletion_requests SET requested_at = now() - interval '50 hours' WHERE id = $1`, [rb.body.request.id]);

  const q = await api('GET', '/admin/api/deletions');
  assert.equal(q.status, 200, JSON.stringify(q.json));
  assert.ok(Number.isInteger(q.json.pending) && q.json.pending >= 2);
  const ids = q.json.requests.map((x) => x.id);
  assert.ok(ids.indexOf(rb.body.request.id) < ids.indexOf(ra.body.request.id), 'oldest first');
  const mine = q.json.requests.find((x) => x.id === ra.body.request.id);
  assert.equal(mine.accountId, A.account.id);
  assert.equal(mine.status, 'pending');
  assert.equal(mine.displayName, A.account.displayName);
  assert.equal(mine.online, true, 'a live session counts as online');
  assert.equal(mine.waitH, 0);
  assert.equal(mine.doneAt, null);
  const old = q.json.requests.find((x) => x.id === rb.body.request.id);
  assert.ok(old.waitH >= 49 && old.waitH <= 52, `waitH ${old.waitH}`);
  assert.equal(old.online, false);

  assert.equal((await api('GET', '/admin/api/deletions?status=bogus')).status, 400);
  const all = await api('GET', '/admin/api/deletions?status=all');
  assert.equal(all.status, 200);
  const allIds = all.json.requests.map((x) => x.id);
  assert.ok(allIds.includes(ra.body.request.id) && allIds.includes(rb.body.request.id));
  assert.ok(allIds.indexOf(ra.body.request.id) < allIds.indexOf(rb.body.request.id), 'all → newest first');
  const done = await api('GET', '/admin/api/deletions?status=done');
  assert.equal(done.status, 200);
  assert.ok(Array.isArray(done.json.requests));

  const noAuth = await rawRequest(base + '/admin/api/deletions', { method: 'GET', headers: {} });
  assert.ok(noAuth.status === 401 || noAuth.status === 403, String(noAuth.status));
  const noAuthErase = await rawRequest(base + '/admin/api/deletions/1/erase', { method: 'POST', headers: { 'content-type': 'application/json' }, body: {} });
  assert.ok(noAuthErase.status === 401 || noAuthErase.status === 403, String(noAuthErase.status));
});

// -------------------------------------------------------------------------------------------------------------------
// The full erase: chat line said seconds before, live socket, reports in both directions, blocks, play time, sanction.
test('erase: kick 9 + 4009, no RAM line resurfaces, personal tables gone, tombstone, reports kept, audit, idempotent', async () => {
  const G = await connectPlayer(s, 'BiXoa');
  const g = G.tokens;
  const other = await guest(s, 'NguoiBaoCao');
  const third = await guest(s, 'NguoiChungKien');
  const db = s.app.db;

  // a line said right before the erase (still in the RAM ring/pending at this point, or in an in-flight batch)
  G.c.chat('Chào mọi người, hôm nay trời đẹp');
  assert.equal((await G.c.op(S2C.CHAT)).text, 'Chào mọi người, hôm nay trời đẹp');

  await db.query('INSERT INTO playtime_daily (account_id, day, seconds) VALUES ($1, $2::date, 600) ON CONFLICT (account_id, day) DO UPDATE SET seconds = 600', [g.account.id, vnDayKey(Date.now())]);
  await db.query(`INSERT INTO social_blocks (account_id, target_id, kind) VALUES ($1, $2, 'block'), ($2, $1, 'mute')`, [g.account.id, other.account.id]);
  const T0 = new Date().toISOString();
  const json = (v) => JSON.stringify(v);
  // the report G sent about another player: its context holds G's own line (who 'reporter') + the target's line
  const byG = await db.one(`INSERT INTO reports (source, reporter_id, reporter_name, target_id, target_name, reason, context, reporter_ip)
      VALUES ('player', $1, $2, $3, $4, 1, $5::jsonb, '203.0.113.9') RETURNING id`,
    [g.account.id, g.account.displayName, other.account.id, other.account.displayName, json([
      { ref: 7, at: T0, name: other.account.displayName, accountId: other.account.id, text: 'xin chào', who: 'target', mark: true },
      { ref: 9, at: T0, name: g.account.displayName, accountId: g.account.id, text: 'câu của G', raw: 'cau cua G', reasons: ['flag'], who: 'reporter' },
    ])]);
  // a report between two OTHER players where G's line is only a bystander
  const bystander = await db.one(`INSERT INTO reports (source, reporter_id, reporter_name, target_id, target_name, reason, context)
      VALUES ('player', $1, $2, $3, $4, 2, $5::jsonb) RETURNING id`,
    [other.account.id, other.account.displayName, third.account.id, third.account.displayName, json([
      { ref: 10, at: T0, name: third.account.displayName, accountId: third.account.id, text: 'câu của người bị báo cáo', who: 'target' },
      { ref: 11, at: T0, name: g.account.displayName, accountId: g.account.id, text: 'G nói xen vào' },
    ])]);
  // the report ABOUT G is the other player's safety record: it must stay exactly as it is
  const aboutG = await db.one(`INSERT INTO reports (source, reporter_id, reporter_name, target_id, target_name, reason, context)
      VALUES ('player', $1, $2, $3, $4, 2, $5::jsonb) RETURNING id`,
    [other.account.id, other.account.displayName, g.account.id, g.account.displayName, json([
      { ref: 8, at: T0, name: g.account.displayName, accountId: g.account.id, text: 'câu bị báo cáo', who: 'target', mark: true },
    ])]);
  // a filter report about G built from G's OWN blocked line (address / self-harm): its snapshot is personal data.
  // Đợt 1 (spec §0 luật 11 + quyết định chủ dự án 3): a filter report that is still OPEN is held as evidence (see
  // erase_hold.test.js) — this Đợt 0 case is the already-handled ('dismissed') report, which is still purged.
  const filterG = await db.one(`INSERT INTO reports (source, target_id, target_name, reason, detail, context, status)
      VALUES ('filter', $1, $2, 0, 'self_harm,address', $3::jsonb, 'dismissed') RETURNING id`,
    [g.account.id, g.account.displayName, json([
      { ref: 12, at: T0, name: g.account.displayName, accountId: g.account.id, text: 'nhà mình ở số 1 đường ABC', action: 'block' },
    ])]);
  await db.query(`INSERT INTO sanctions (account_id, kind, until, reason, source) VALUES ($1, 'mute', now() + interval '1 hour', 'thử', 'admin')`, [g.account.id]);

  const req = await requestDeletion(g);
  assert.equal(req.status, 200, JSON.stringify(req.body));
  const reqId = req.body.request.id;

  const r = await api('POST', `/admin/api/deletions/${reqId}/erase`, {});
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.ok, true);
  assert.equal(r.json.already, false);
  assert.equal(r.json.accountId, g.account.id);
  const e = r.json.erased;
  assert.deepEqual(Object.keys(e).sort(), ['blocks', 'character', 'chatLog', 'contextRedacted', 'filterReportsCleared',
    'identities', 'playtimeDays', 'refreshTokens', 'reportsAsReporter']);
  assert.equal(e.character, 1);
  assert.ok(e.identities >= 1, 'device identity removed');
  assert.ok(e.refreshTokens >= 1, 'refresh tokens removed');
  assert.equal(e.playtimeDays, 1);
  assert.equal(e.blocks, 2, 'both directions');
  assert.equal(e.reportsAsReporter, 1);
  assert.equal(e.contextRedacted, 2, 'the report G sent + the bystander report');
  assert.equal(e.filterReportsCleared, 1, 'the filter report about G');

  // 1) the live socket: SYS KICK(arg 9) then CLOSE.KICKED (4009); no limbo / resume
  const kick = await G.c.wait((m) => m.op === S2C.SYSTEM && m.code === SYS.KICK, 3000);
  assert.equal(kick.arg, KICK_REASON.ACCOUNT_DELETED);
  const closed = await Promise.race([G.c.closedP, sleep(3000).then(() => ({ code: 'timeout' }))]);
  assert.equal(closed.code, CLOSE.KICKED);

  // 2) the line said just before the erase does not come back after the chat flush timer ran
  await sleep(1500);
  assert.equal(await count('chat_log', 'account_id = $1', [g.account.id]), 0);

  // 3) every personal table is empty; the rows of the OTHER account are untouched
  assert.equal(await count('playtime_daily', 'account_id = $1', [g.account.id]), 0);
  assert.equal(await count('identities', 'account_id = $1', [g.account.id]), 0);
  assert.equal(await count('refresh_tokens', 'account_id = $1', [g.account.id]), 0);
  assert.equal(await count('characters', 'account_id = $1', [g.account.id]), 0);
  assert.equal(await count('social_blocks', 'account_id = $1 OR target_id = $1', [g.account.id]), 0);
  assert.ok(await count('characters', 'account_id = $1', [other.account.id]) === 1, 'the other player’s character stays');
  assert.ok(await count('identities', 'account_id = $1', [other.account.id]) >= 1);

  // 4) tombstone: no personal column left, birth_year never written
  const tomb = await db.one('SELECT * FROM accounts WHERE id = $1', [g.account.id]);
  assert.equal(tomb.status, 'deleted');
  assert.ok(tomb.deleted_at);
  assert.equal(tomb.recovery_hash, null);
  assert.equal(tomb.age_band, null);
  assert.equal(tomb.age_set_at, null);
  assert.equal(tomb.last_seen, null);
  assert.equal(Number(tomb.play_seconds), 0);
  assert.equal(tomb.invite_id, null);
  assert.equal(tomb.birth_year, null);
  assert.equal(tomb.verified_phone_at, null);
  assert.equal(tomb.locale, 'vi');

  // 5) reports: the one ABOUT G is untouched (evidence for others); in the ones G SENT or merely appears in, every
  //    line of G is redacted; a filter report about G loses its snapshot and nickname entirely (D0-15 decisions 1-2)
  const keptAbout = await db.one('SELECT * FROM reports WHERE id = $1', [aboutG.id]);
  assert.ok(keptAbout, 'report about the erased account is kept');
  assert.equal(keptAbout.target_id, g.account.id);
  assert.equal(keptAbout.target_name, g.account.displayName);
  assert.equal(keptAbout.context.length, 1, 'its context is kept (retention §0.1 applies later)');
  assert.equal(keptAbout.reporter_id, other.account.id);
  assert.deepEqual(keptAbout.context[0], {
    ref: 8, at: T0, name: g.account.displayName, accountId: g.account.id, text: 'câu bị báo cáo', who: 'target', mark: true,
  }, 'the target’s own report context is unchanged');
  const redactedEl = (el) => {
    assert.equal(el.erased, true);
    assert.equal(el.name, 'người chơi đã xoá');
    assert.equal(el.text, '[đã xoá]');
    assert.equal(Object.hasOwn(el, 'accountId'), false, 'the account id is gone');
    assert.equal(Object.hasOwn(el, 'raw'), false, 'the raw text is gone');
    assert.equal(Object.hasOwn(el, 'reasons'), false);
  };
  const keptBy = await db.one('SELECT * FROM reports WHERE id = $1', [byG.id]);
  assert.ok(keptBy, 'report the erased account sent is kept too');
  assert.equal(keptBy.reporter_id, null);
  assert.equal(keptBy.reporter_name, null);
  assert.equal(keptBy.reporter_ip, null);
  assert.equal(keptBy.target_id, other.account.id);
  assert.equal(keptBy.context.length, 2, 'order and length are unchanged — the evidence order must survive');
  assert.equal(keptBy.context[0].accountId, other.account.id, 'the other player’s line is untouched');
  assert.equal(keptBy.context[0].text, 'xin chào');
  redactedEl(keptBy.context[1]);
  assert.equal(keptBy.context[1].who, 'reporter', 'who/ref/at/action/mark are kept');
  assert.equal(keptBy.context[1].ref, 9);
  assert.equal(keptBy.context[1].at, T0);
  const keptBystander = await db.one('SELECT * FROM reports WHERE id = $1', [bystander.id]);
  assert.ok(keptBystander, 'a report between two other players is kept');
  assert.equal(keptBystander.context[0].accountId, third.account.id, 'the target line stays');
  redactedEl(keptBystander.context[1]);
  // no context of those reports names the erased account any more
  for (const id of [byG.id, bystander.id]) {
    const left = await db.one(`SELECT count(*)::int AS n FROM reports r WHERE r.id = $1
      AND EXISTS (SELECT 1 FROM jsonb_array_elements(r.context) e WHERE e->>'accountId' = $2)`, [id, g.account.id]);
    assert.equal(left.n, 0, `report ${id} still names the erased account in its context`);
  }
  const keptFilter = await db.one('SELECT * FROM reports WHERE id = $1', [filterG.id]);
  assert.ok(keptFilter, 'the filter report row is kept for the record');
  assert.deepEqual(keptFilter.context, [], 'the filter snapshot (address / self-harm line) is cleared');
  assert.equal(keptFilter.target_name, null, 'the nickname is gone');
  assert.ok(keptFilter.purged_at, 'purged_at is stamped');

  // 6) the sanction history stays
  assert.equal(await count('sanctions', 'account_id = $1', [g.account.id]), 1);

  // 7) the request is done (kept as a tombstone row), the audit names the request but never the nickname
  const dr = await db.one('SELECT * FROM deletion_requests WHERE id = $1', [reqId]);
  assert.equal(dr.status, 'done');
  assert.ok(dr.done_at);
  assert.equal(dr.done_by, 'token');
  const audit = await db.one(`SELECT action, target, detail FROM admin_audit WHERE action = 'account_erase' AND target = $1`, [g.account.id]);
  assert.ok(audit, 'account_erase is audited');
  assert.deepEqual(audit.detail, { requestId: reqId, already: false });
  assert.equal(JSON.stringify(audit.detail).includes('BiXoa'), false, 'no nickname in the audit');

  // the admin list shows the done request, without a display name any more
  const doneRow = (await api('GET', '/admin/api/deletions?status=done')).json.requests.find((x) => x.id === reqId);
  assert.ok(doneRow, 'the request is in the done list');
  assert.equal(doneRow.status, 'done');
  assert.equal(doneRow.displayName, null, 'the character is gone');
  assert.equal(doneRow.doneBy, 'token');
  assert.ok(doneRow.doneAt);
  assert.equal(doneRow.online, false);

  // 8) the old credentials are all refused with 401 (not 403 banned); /v1/account/age too
  const join = await joinTicket(s, g.accessToken);
  assert.equal(join.status, 401); assert.equal(join.body.error, 'unauthorized');
  const refresh = await post(s, '/v1/auth/refresh', { refreshToken: g.refreshToken });
  assert.equal(refresh.status, 401); assert.equal(refresh.body.error, 'unauthorized');
  const recover = await post(s, '/v1/auth/recover', { code: g.recoveryCode, deviceId: deviceId() });
  assert.equal(recover.status, 401); assert.equal(recover.body.error, 'recovery_invalid');
  const age = await post(s, '/v1/account/age', { accessToken: g.accessToken, ageBand: '18+' });
  assert.equal(age.status, 401); assert.equal(age.body.error, 'unauthorized');
  const again = await requestDeletion(g);
  assert.equal(again.status, 401); assert.equal(again.body.error, 'unauthorized');

  // 9) play time never comes back through a later persistence flush
  await s.app.get('sessions').flush();
  assert.equal(await count('playtime_daily', 'account_id = $1', [g.account.id]), 0);

  // 10) erasing again: already: true, every step a no-op, no FK breakage, reports still there
  const r2 = await api('POST', `/admin/api/deletions/${reqId}/erase`, {});
  assert.equal(r2.status, 200);
  assert.equal(r2.json.already, true);
  assert.deepEqual(r2.json.erased, {
    blocks: 0, chatLog: 0, playtimeDays: 0, refreshTokens: 0, identities: 0, character: 0,
    reportsAsReporter: 0, contextRedacted: 0, filterReportsCleared: 0,
  });
  assert.ok(await db.one('SELECT id FROM reports WHERE id = $1', [aboutG.id]));
  assert.ok(await db.one('SELECT id FROM reports WHERE id = $1', [byG.id]));
  assert.ok(await db.one('SELECT id FROM reports WHERE id = $1', [filterG.id]));
  const audit2 = await db.one(`SELECT detail FROM admin_audit WHERE action = 'account_erase' AND target = $1 ORDER BY id DESC LIMIT 1`, [g.account.id]);
  assert.deepEqual(audit2.detail, { requestId: reqId, already: true });

  // 11) bad request ids
  for (const bad of ['abc', '0', '-1', '1.5']) {
    const b = await api('POST', `/admin/api/deletions/${bad}/erase`, {});
    assert.equal(b.status, 400, bad);
    assert.equal(b.json.error, 'bad_request');
  }
  const ghost = await api('POST', '/admin/api/deletions/999999/erase', {});
  assert.equal(ghost.status, 404);
  assert.equal(ghost.json.error, 'not_found');
});

// -------------------------------------------------------------------------------------------------------------------
test('persist.flushRows ignores an erased (tombstone) account — a retried row cannot restore play time', async () => {
  const id = await makeAccount(s.app.db, 'BiaMo#0999');
  // makeAccount gives 3600 s of lifetime play; the tombstone always has 0
  await s.app.db.query(`UPDATE accounts SET status = 'deleted', play_seconds = 0, last_seen = NULL WHERE id = $1`, [id]);
  await flushRows(s.app.db, [{ accountId: id, play: 30 }]);
  assert.equal(await count('playtime_daily', 'account_id = $1', [id]), 0);
  const row = await s.app.db.one('SELECT play_seconds, last_seen FROM accounts WHERE id = $1', [id]);
  assert.equal(Number(row.play_seconds), 0);
  assert.equal(row.last_seen, null);
});
