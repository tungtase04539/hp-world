// ADMIN1 (chủ dự án 19/11/2026): tên Ngô Quyền hiện ngay (NQ_ID_REVIEW_HOLD mặc định tắt), trang quản trị có tab
// "Tên Ngô Quyền" (ẩn tên / cho hiện lại / khoá chat / ban).
// Part A drives the real api/nq_id.js routers with a small fixture; part B boots the real server (PGlite).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRouter } from '../src/http/router.js';
import { register as registerNqId } from '../src/api/nq_id.js';
import { bootCore, connectPlayer, guest, post, sleep } from './core_util.mjs';
import { getJson } from './helpers/client.mjs';
import { rawRequest, recordingBus } from './helpers/safety.mjs';
import { S2C, CLOSE } from '../../js/shared/protocol.js';

const NOW = Date.parse('2026-11-19T12:00:00+07:00');
const uuid = (n) => '00000000-0000-4000-8000-' + String(n).padStart(12, '0');
const TOKEN = 'admin1-fixture-token';
const RARE = { kind: 'a', khoa: '1990–1993', name: 'Vàng Thị Mỷ' };          // accepted, outside the reviewed syllables
const NEAR = { kind: 'a', khoa: '1990–1993', name: 'Nguyễn Văn Linh' };      // accepted, close to a protected person
const PLAIN = { kind: 'a', khoa: '1990–1993', name: 'Nguyễn Văn An' };

// ---- part A: api/nq_id.js on a fixture app --------------------------------------------------------------------------
function fixture({ hold, near = 8, gate = true, band = '18+' } = {}) {
  const sessions = { byAccount: new Map() };
  // everyone stands in the school yard (identities exist only inside the campus)
  for (let n = 1; n <= near; n++) sessions.byAccount.set(uuid(n), { accountId: uuid(n), netId: n, conn: {}, state: 'active', channel: 1, ageBand: band, displayName: 'NV#' + n, entity: { x: -250 + n, z: 280 } });
  const audits = [], bus = recordingBus();
  const services = { sessions, auth: { verifyAccess: async (sub) => ({ sub }) }, playtime: { blocked: async () => ({ blocked: false }) },
    chat: { isBanned: async () => false, sanctionOf: () => ({ mute: 0, shadow: 0, ban: 0, voice: 0 }) },
    social: { sessionsNear(_x, _z, _r, fn) { for (const s of sessions.byAccount.values()) fn(s); } } };
  // the admin module's gate: Bearer, or a "session" (cookie + CSRF on writes) — same contract as admin/index.js authFn
  if (gate) services.adminGate = {
    auth(req) {
      if ((req.headers.authorization || '') === 'Bearer ' + TOKEN) { req.admin = { actor: 'token' }; return true; }
      if (req.headers.cookie !== 'hp_admin=sid') return false;
      if (req.method !== 'GET' && req.headers['x-csrf-token'] !== 'csrf') return false;
      req.admin = { actor: 'owner' }; return true;
    },
    audit: async (req, action, target, detail) => { audits.push({ actor: req.admin?.actor, action, target, detail }); },
  };
  const http = createRouter(), admin = createRouter({ auth: { admin: () => false } });
  let at = NOW;
  const app = { http, admin, bus, config: { env: 'test', nqId: { enabled: true, reportN: 3, ...(hold === undefined ? {} : { reviewHold: hold }) }, secrets: { adminToken: TOKEN } },
    nowMs: () => at, db: { one: async () => ({ status: 'active', age_band: band }) }, has: (k) => k in services, get: (k) => services[k] };
  registerNqId(app);
  async function call(router, request) {
    let result;
    await router.handle({ query: '', ip: '127.0.0.1', ...request, body: async () => Buffer.from(request.raw ?? (request.json === undefined ? '' : JSON.stringify(request.json))) },
      { sent: false, aborted: false, send(status, _headers, text) { this.sent = true; result = { status, body: text ? JSON.parse(text) : null }; } });
    return result;
  }
  const req = (n, method = 'GET', json, path = '/v1/nq/id') => call(http, { path, method, json, headers: { authorization: 'Bearer ' + uuid(n), 'content-type': 'application/json' } });
  const adm = (method, path, json, headers = { authorization: 'Bearer ' + TOKEN }, extra = {}) => {
    const [p, query = ''] = path.split('?');
    return call(admin, { path: p, query, method, json, headers: { host: '127.0.0.1:9101', 'content-type': 'application/json', ...headers }, ...extra });
  };
  const list = async () => (await adm('GET', '/admin/api/nq/id/list')).body;
  const seen = async (viewer) => Object.fromEntries((await req(viewer)).body.ids.map((row) => [row.netId, row.name ?? row.given ?? null]));
  return { app, bus, audits, sessions, req, adm, list, seen, advance: (ms) => { at += ms; } };
}

test('ADMIN1 knob OFF (default): a name the policy used to hold is shown to another player in the campus at once and carries the admin flag', async () => {
  const f = fixture();
  assert.deepEqual((await f.req(1, 'POST', RARE)).body, { enabled: true, self: RARE }, 'no pending in the answer');
  assert.deepEqual((await f.req(2, 'POST', NEAR)).body, { enabled: true, self: NEAR });
  assert.deepEqual((await f.req(3, 'POST', PLAIN)).body, { enabled: true, self: PLAIN });
  assert.equal((await f.req(1)).body.pending, undefined, 'GET never tells the owner "pending"');
  assert.deepEqual(await f.seen(5), { 1: 'Vàng Thị Mỷ', 2: 'Nguyễn Văn Linh', 3: 'Nguyễn Văn An' });
  assert.deepEqual(f.app.nqIdStats(), { rows: 3, reports: 0, held: 0, pending: 0 });
  const l = await f.list();
  assert.equal(l.enabled, true); assert.equal(l.reviewHold, false); assert.equal(l.total, 3); assert.equal(l.reportN, 3);
  const row = (name) => l.rows.find((r) => r.name === name);
  assert.equal(row('Vàng Thị Mỷ').flag, 'policy'); assert.equal(row('Nguyễn Văn Linh').flag, 'reserved'); assert.equal(row('Nguyễn Văn An').flag, null);
  assert.deepEqual(l.rows.map((r) => !!r.flag), [true, true, false], 'flagged rows sort first');
  const r = row('Vàng Thị Mỷ');
  assert.deepEqual({ accountId: r.accountId, online: r.online, netId: r.netId, inCampus: r.inCampus, kind: r.kind, given: r.given, khoa: r.khoa, ageBand: r.ageBand, displayName: r.displayName,
    reporters: r.reporters, held: r.held, pending: r.pending, denied: r.denied, allowed: r.allowed, hasName: r.hasName, hidden: r.hidden, lastSeen: r.lastSeen },
  { accountId: uuid(1), online: true, netId: 1, inCampus: true, kind: 'a', given: 'Mỷ', khoa: '1990–1993', ageBand: '18+', displayName: 'NV#1',
    reporters: 0, held: false, pending: false, denied: false, allowed: false, hasName: true, hidden: false, lastSeen: NOW });
  assert.match(r.hash, /^[a-f0-9]{12}$/);
  assert.deepEqual(r.sanction, { mute: 0, shadow: 0, ban: 0, voice: 0 });
});

test('ADMIN1 knob ON: the former hold-by-default is unchanged (pending to the owner, hidden from others) and the list still shows the flag', async () => {
  const f = fixture({ hold: true });
  assert.deepEqual((await f.req(1, 'POST', RARE)).body, { enabled: true, self: RARE, pending: true });
  assert.deepEqual((await f.req(3, 'POST', PLAIN)).body, { enabled: true, self: PLAIN });
  assert.equal((await f.req(1)).body.pending, true);
  assert.deepEqual(await f.seen(5), { 1: null, 3: 'Nguyễn Văn An' }, 'held: role and cohort only');
  assert.deepEqual(f.app.nqIdStats(), { rows: 2, reports: 1, held: 0, pending: 1 });
  const l = await f.list();
  assert.equal(l.reviewHold, true);
  assert.deepEqual(l.rows.map((r) => [r.name, r.flag, r.pending, r.hidden]), [['Vàng Thị Mỷ', 'policy', true, true], ['Nguyễn Văn An', null, false, false]]);
  // the old review route still allows it
  const q = (await f.adm('GET', '/admin/api/nq/id/reports')).body.reports;
  assert.equal(q.length, 1);
  assert.equal((await f.adm('POST', '/admin/api/nq/id/review', { hash: q[0].hash, action: 'allow' })).status, 200);
  assert.equal((await f.seen(5))[1], 'Vàng Thị Mỷ');
  assert.deepEqual(f.audits, [{ actor: 'token', action: 'nq_id_review', target: uuid(1), detail: { action: 'allow', hash: q[0].hash } }]);
});

test('ADMIN1 refusals and the under-18 downgrade are untouched by the knob', async () => {
  for (const hold of [false, true]) {
    const f = fixture({ hold });
    for (const [n, name] of [[1, 'Tô Lâm'], [2, 'Admin An'], [3, 'Hồ Chí Minh'], [4, 'Lò Thị Lon']]) {
      assert.equal((await f.req(n, 'POST', { kind: 'a', khoa: '1990–1993', name })).status, 400, name);
      assert.equal((await f.req(n)).body.self, null, name);
    }
    assert.equal(f.app.nqIdStats().rows, 0);
    assert.equal((await f.list()).total, 0);
  }
  // a 16–17 former student who types a full name is stored (and listed) with the given name only
  const minor = fixture({ band: '16-17' });
  assert.deepEqual((await minor.req(1, 'POST', PLAIN)).body, { enabled: true, self: { kind: 'a', given: 'An', khoa: '1990–1993' } });
  assert.equal((await minor.seen(2))[1], 'An');
  const row = (await minor.list()).rows[0];
  assert.deepEqual([row.name, row.given, row.ageBand], [null, 'An', '16-17']);
});

test('ADMIN1 player reports still hide a name after N distinct reporters; "Cho hiện lại" shows it again and makes it immune; "Ẩn tên" hides it and refuses a resend', async () => {
  const f = fixture();
  await f.req(1, 'POST', RARE); await f.req(2, 'POST', PLAIN);
  for (const viewer of [3, 4, 5]) assert.equal((await f.req(viewer, 'POST', { netId: 1 }, '/v1/nq/id/report')).status, 200);
  assert.equal((await f.seen(6))[1], null, 'hidden after three distinct reporters');
  let l = await f.list();
  assert.deepEqual([l.rows[0].name, l.rows[0].reporters, l.rows[0].held, l.rows[0].hidden], ['Vàng Thị Mỷ', 3, true, true]);
  const hash = l.rows[0].hash;
  // a typed reason is required, and the decision is written to the audit log WITHOUT the name
  for (const bad of [{ accountId: uuid(1), hash, action: 'allow' }, { accountId: uuid(1), hash, action: 'allow', reason: '  a ' }, { accountId: uuid(1), hash, action: 'allow', reason: 'x'.repeat(201) },
    { accountId: uuid(1), hash, action: 'hide', reason: 'lý do' }, { accountId: 'abc', hash, action: 'allow', reason: 'lý do' }, { accountId: uuid(1), hash: 'zz', action: 'allow', reason: 'lý do' },
    { accountId: uuid(1), hash, action: 'allow', reason: 'lý do', extra: 1 }]) {
    assert.equal((await f.adm('POST', '/admin/api/nq/id/name', bad)).status, 400, JSON.stringify(bad));
  }
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(1), hash, action: 'allow', reason: 'x'.repeat(2000) })).status, 413, 'oversized body');
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(9), hash, action: 'allow', reason: 'không có ai' })).status, 404);
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(2), hash, action: 'deny', reason: 'sai tên' })).status, 409, 'the hash belongs to another account');
  assert.equal((await f.seen(6))[1], null); assert.deepEqual(f.audits, [], 'rejected calls decide and record nothing');
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(1), hash, action: 'allow', reason: ' tên thật, đã kiểm ' })).status, 200);
  assert.equal((await f.seen(6))[1], 'Vàng Thị Mỷ');
  f.advance(60000);
  for (const viewer of [3, 4, 5]) await f.req(viewer, 'POST', { netId: 1 }, '/v1/nq/id/report');
  assert.equal((await f.seen(6))[1], 'Vàng Thị Mỷ', 'an allowed name is immune to report-hiding');
  l = await f.list();
  assert.deepEqual([l.rows.find((r) => r.accountId === uuid(1)).allowed, l.rows.find((r) => r.accountId === uuid(1)).hidden], [true, false]);
  // deny an ordinary, never-reported name: hidden for everyone, the same account cannot send it again
  const plain = l.rows.find((r) => r.accountId === uuid(2));
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(2), hash: plain.hash, action: 'deny', reason: 'mạo danh người khác' })).status, 200);
  assert.equal((await f.seen(6))[2], null);
  assert.deepEqual((await f.req(2)).body.self, PLAIN, 'the owner of the name still sees it');
  f.advance(20000);
  assert.equal((await f.req(2, 'POST', PLAIN)).status, 400, 'a denied name cannot be sent again by that account');
  assert.equal((await f.req(7, 'POST', PLAIN)).status, 200, 'another account may carry the same name');
  l = await f.list();
  assert.deepEqual([l.rows.find((r) => r.accountId === uuid(2)).denied, l.rows.find((r) => r.accountId === uuid(2)).hidden], [true, true]);
  // a name changed since the page was loaded answers 409 and decides nothing
  assert.equal((await f.req(1, 'POST', { ...RARE, name: 'Giàng A Páo' })).status, 200);
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(1), hash, action: 'deny', reason: 'tên cũ' })).status, 409);
  assert.deepEqual(f.audits, [
    { actor: 'token', action: 'nq_id_name', target: uuid(1), detail: { action: 'allow', hash, reason: 'tên thật, đã kiểm' } },
    { actor: 'token', action: 'nq_id_name', target: uuid(2), detail: { action: 'deny', hash: plain.hash, reason: 'mạo danh người khác' } },
  ]);
  assert.ok(!JSON.stringify(f.audits).includes('Mỷ') && !JSON.stringify(f.audits).includes('Nguyễn'), 'no name text in the audit rows');
});

test('ADMIN1 nq admin routes: Bearer or login session + CSRF, behind the IP / Host / same-origin / JSON guards; no audit writer = no decision', async () => {
  const f = fixture();
  await f.req(1, 'POST', RARE);
  const hash = (await f.list()).rows[0].hash, body = { accountId: uuid(1), hash, action: 'deny', reason: 'thử quyền' };
  const session = { cookie: 'hp_admin=sid' };
  for (const path of ['/admin/api/nq/id/list', '/admin/api/nq/id/reports']) {
    assert.equal((await f.adm('GET', path, undefined, {})).status, 401, path + ' without a session or token');
    assert.equal((await f.adm('GET', path, undefined, { authorization: 'Bearer wrong' })).status, 401);
    assert.equal((await f.adm('GET', path, undefined, { cookie: 'hp_admin=other' })).status, 401);
    assert.equal((await f.adm('GET', path, undefined, session)).status, 200, path + ' with the login session');
    assert.equal((await f.adm('GET', path)).status, 200, path + ' with Bearer');
    assert.equal((await f.adm('GET', path, undefined, session, { ip: '10.0.0.5' })).body.error, 'forbidden_ip');
    assert.equal((await f.adm('GET', path, undefined, { ...session, host: 'evil.example' })).body.error, 'forbidden_host');
    assert.equal((await f.adm('GET', path, undefined, { ...session, origin: 'https://evil.example' })).body.error, 'origin_not_allowed');
    assert.equal((await f.adm('GET', path, undefined, { ...session, origin: 'null' })).body.error, 'origin_not_allowed');
  }
  for (const [path, json] of [['/admin/api/nq/id/name', body], ['/admin/api/nq/id/review', { hash, action: 'deny' }]]) {
    assert.equal((await f.adm('POST', path, json, {})).status, 401);
    assert.equal((await f.adm('POST', path, json, session)).status, 401, path + ': a session write needs the CSRF header');
    assert.equal((await f.adm('POST', path, json, { ...session, 'x-csrf-token': 'nope' })).status, 401);
    assert.equal((await f.adm('POST', path, json, { ...session, 'x-csrf-token': 'csrf', 'content-type': 'application/x-www-form-urlencoded' })).status, 415);
    assert.equal((await f.adm('POST', path, json, { ...session, 'x-csrf-token': 'csrf', origin: 'https://evil.example' })).status, 403);
    assert.equal((await f.adm('POST', path, json, { ...session, 'x-csrf-token': 'csrf' }, { ip: '172.18.0.3' })).status, 403);
  }
  assert.deepEqual(f.audits, []); assert.equal((await f.seen(2))[1], 'Vàng Thị Mỷ', 'nothing was decided by the refused calls');
  assert.equal((await f.adm('POST', '/admin/api/nq/id/name', body, { ...session, 'x-csrf-token': 'csrf', origin: 'http://127.0.0.1:9101' })).status, 200);
  assert.equal(f.audits[0].actor, 'owner'); assert.equal((await f.seen(2))[1], null);
  for (const query of ['?limit=abc', '?x=1', '?limit=-1', '?offset=1e3', '?limit=1&q=a']) assert.equal((await f.adm('GET', '/admin/api/nq/id/list' + query)).status, 400, query);
  const page = (await f.adm('GET', '/admin/api/nq/id/list?limit=1&offset=1')).body;
  assert.deepEqual([page.total, page.offset, page.rows.length], [1, 1, 0]);
  assert.equal((await f.adm('GET', '/admin/api/nq/id/list?limit=999999')).status, 200, 'the cap is applied, not an error');
  // without the admin module's gate: Bearer only, and a name decision is refused because it could not be audited
  const bare = fixture({ gate: false });
  await bare.req(1, 'POST', RARE);
  assert.equal((await bare.adm('GET', '/admin/api/nq/id/list', undefined, session)).status, 401);
  const h2 = (await bare.list()).rows[0].hash;
  assert.equal((await bare.adm('POST', '/admin/api/nq/id/name', { accountId: uuid(1), hash: h2, action: 'deny', reason: 'không có nhật ký' })).status, 503);
  assert.equal((await bare.seen(2))[1], 'Vàng Thị Mỷ');
});

test('ADMIN1 the list is bounded and paged', async () => {
  const f = fixture({ near: 0 });
  for (let n = 1; n <= 520; n++) assert.equal((await f.req(1000 + n, 'POST', n % 50 === 0 ? RARE : { kind: 's', khoa: '2024–2027', given: 'An' })).status, 200);
  const first = (await f.adm('GET', '/admin/api/nq/id/list?limit=100000')).body;
  assert.equal(first.total, 520); assert.equal(first.rows.length, 500, 'at most 500 rows per answer');
  assert.ok(first.rows.slice(0, 10).every((r) => r.flag === 'policy'), 'the ten flagged names come first');
  assert.equal(first.rows[10].flag, null);
  assert.equal((await f.adm('GET', '/admin/api/nq/id/list?limit=200&offset=400')).body.rows.length, 120);
  assert.equal((await f.adm('GET', '/admin/api/nq/id/list')).body.rows.length, 200, 'default page');
});

test('ADMIN1 a ban removes the identity from the RAM store at once; other sanctions and a revoked ban do not', async () => {
  const f = fixture();
  await f.req(1, 'POST', RARE); await f.req(2, 'POST', PLAIN); await f.req(3, 'POST', NEAR);
  for (const viewer of [4, 5]) await f.req(viewer, 'POST', { netId: 1 }, '/v1/nq/id/report');
  for (const kind of ['mute', 'voice', 'shadow', 'kick', 'warn']) f.bus.emit('sanction', { accountId: uuid(1), kind });
  f.bus.emit('sanction', { accountId: uuid(1), kind: 'ban', revoked: true });
  assert.equal((await f.list()).total, 3, 'only a new ban removes a name');
  f.bus.emit('sanction', { accountId: uuid(1), kind: 'ban', until: NOW + 7 * 86400000, seconds: 7 * 86400 });
  const l = await f.list();
  assert.deepEqual(l.rows.map((r) => r.accountId).sort(), [uuid(2), uuid(3)]);
  assert.deepEqual(await f.seen(6), { 2: 'Nguyễn Văn An', 3: 'Nguyễn Văn Linh' }, 'the banned account is no longer sent to the others at all');
  assert.equal((await f.req(1)).body.self, null);
  assert.deepEqual(f.app.nqIdStats(), { rows: 2, reports: 0, held: 0, pending: 0 }, 'its report entry went with it');
  f.bus.emit('sanction', { accountId: uuid(99), kind: 'ban' });   // unknown account: nothing happens
  assert.equal((await f.list()).total, 2);
});

// ---- part B: the real server ----------------------------------------------------------------------------------------
let s, db, base, host, token, sid, csrf;
before(async () => {
  s = await bootCore({ NQ_ID_ENABLED: 'true' });
  db = s.app.db; base = s.admin; host = `127.0.0.1:${s.app.ports.admin}`; token = s.config.secrets.adminToken;
  const login = await rawRequest(base + '/admin/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: { token } });
  assert.equal(login.status, 200);
  sid = login.headers['set-cookie'][0].split(';')[0]; csrf = login.json.csrf;
});
after(async () => { await s.app.stop('test'); });
// the page's own way in: login cookie, plus the CSRF header on writes
const page = (method, p, body) => rawRequest(base + p, { method, headers: { cookie: sid, 'content-type': 'application/json', ...(method === 'GET' ? {} : { 'x-csrf-token': csrf }) }, body });
async function inCampus(nickname, x) {
  const auth = await guest(s, nickname);
  await db.query('UPDATE characters SET pos_x = $2, pos_z = 285 WHERE account_id = $1', [auth.account.id, x]);
  const p = await connectPlayer(s, nickname, { auth });
  await p.c.op(S2C.SNAPSHOT, 5000);
  return { ...p, auth, id: auth.account.id, headers: { authorization: 'Bearer ' + auth.accessToken } };
}

test('ADMIN1 real server: NQ_ID_REVIEW_HOLD defaults to false and the knob is read from the environment', async () => {
  assert.equal(s.config.nqId.reviewHold, false);
  const { testConfig } = await import('./helpers/client.mjs');
  assert.equal(testConfig({ NQ_ID_REVIEW_HOLD: 'true' }).nqId.reviewHold, true);
  assert.equal(testConfig({}).nqId.reviewHold, false);
});

test('ADMIN1 real admin port: the nq routes take the page session (cookie + CSRF) and Bearer, and keep every guard', async () => {
  for (const p of ['/admin/api/nq/id/list', '/admin/api/nq/id/reports']) {
    assert.equal((await rawRequest(base + p)).status, 401);
    assert.equal((await rawRequest(base + p, { headers: { cookie: 'hp_admin=' + 'x'.repeat(43) } })).status, 401);
    assert.equal((await rawRequest(base + p, { headers: { authorization: 'Bearer ' + token } })).status, 200);
    const viaSession = await page('GET', p);
    assert.equal(viaSession.status, 200);
    assert.match(viaSession.headers['content-security-policy'], /default-src 'self'/);
    assert.equal(viaSession.headers['cache-control'], 'no-store');
    assert.equal((await rawRequest(base + p, { headers: { cookie: sid, host: 'evil.example' } })).status, 403);
    assert.equal((await rawRequest(base + p, { headers: { cookie: sid, origin: 'https://evil.example' } })).status, 403);
  }
  const body = { accountId: uuid(1), hash: 'a'.repeat(12), action: 'deny', reason: 'thử quyền' };
  const ck = { cookie: sid, 'content-type': 'application/json' };
  assert.equal((await rawRequest(base + '/admin/api/nq/id/name', { method: 'POST', headers: { 'content-type': 'application/json' }, body })).status, 401);
  assert.equal((await rawRequest(base + '/admin/api/nq/id/name', { method: 'POST', headers: ck, body })).status, 401, 'cookie without CSRF');
  assert.equal((await rawRequest(base + '/admin/api/nq/id/name', { method: 'POST', headers: { ...ck, 'x-csrf-token': csrf, 'content-type': 'text/plain' }, body })).status, 415);
  assert.equal((await rawRequest(base + '/admin/api/nq/id/name', { method: 'POST', headers: { ...ck, 'x-csrf-token': csrf, origin: 'https://evil.example' }, body })).status, 403);
  assert.equal((await rawRequest(base + '/admin/api/nq/id/name', { method: 'POST', headers: { ...ck, 'x-csrf-token': csrf, host: 'evil.example' }, body })).status, 403);
  assert.equal((await page('POST', '/admin/api/nq/id/name', body)).status, 404, 'authenticated: the unknown account is the only thing wrong');
  assert.equal((await rawRequest(base + '/admin/api/nq/id/name', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body })).status, 404);
  assert.equal((await db.one(`SELECT count(*)::int AS n FROM admin_audit WHERE action = 'nq_id_name'`)).n, 0);
  // the page files carry the new tab and never an inline handler (CSP: script-src 'self')
  const html = (await rawRequest(base + '/admin')).text, js = (await rawRequest(base + '/admin/static/admin.js')).text;
  assert.ok(/data-tab="nqnames"[^>]*>Tên Ngô Quyền</.test(html) && html.includes('id="tab-nqnames"'), 'the tab is on the page');
  assert.equal(/\son[a-z]+\s*=/i.test(html), false, 'no inline event handler');
  assert.equal(/<script(?![^>]*\ssrc=)/i.test(html), false, 'no inline script');
  assert.ok(js.includes('/admin/api/nq/id/list'));
  // executable lines only (the file's comments name innerHTML to forbid it)
  const code = js.split(String.fromCharCode(10)).filter((line) => !line.trim().startsWith('//')).join(String.fromCharCode(10));
  assert.equal(/innerHTML|insertAdjacentHTML|document[.]write|[^a-zA-Z]eval[(]/.test(code), false, 'player text is only ever a text node');
});

test('ADMIN1 real server: a flagged name is visible at once, "Ẩn tên" hides it with an audit row, and a 7-day ban kicks the online player with the BANNED code and drops the name', async () => {
  const a = await inCampus('TenLa', -227), b = await inCampus('NguoiXem', -230);
  try {
    assert.deepEqual((await post(s, '/v1/nq/id', RARE, a.headers)).body, { enabled: true, self: RARE });
    const seenByB = async () => (await getJson(s.game + '/v1/nq/id', { headers: b.headers })).body.ids;
    assert.deepEqual(await seenByB(), [{ netId: a.welcome.netId, ...RARE }], 'shown without any review');
    let rows = (await page('GET', '/admin/api/nq/id/list')).json.rows;
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].accountId, rows[0].netId, rows[0].online, rows[0].inCampus, rows[0].name, rows[0].flag, rows[0].ageBand, rows[0].hidden],
      [a.id, a.welcome.netId, true, true, 'Vàng Thị Mỷ', 'policy', '18+', false]);
    assert.deepEqual(rows[0].sanction, { mute: 0, shadow: 0, ban: 0 });
    // Ẩn tên → hidden for b, audited as the logged-in owner; Cho hiện lại → back
    const deny = await page('POST', '/admin/api/nq/id/name', { accountId: a.id, hash: rows[0].hash, action: 'deny', reason: 'tên không đúng quy định' });
    assert.equal(deny.status, 200, deny.text);
    assert.deepEqual(await seenByB(), [{ netId: a.welcome.netId, kind: 'a', khoa: RARE.khoa }], 'role and cohort only');
    const aud = await db.one(`SELECT actor, target, detail FROM admin_audit WHERE action = 'nq_id_name' ORDER BY id DESC LIMIT 1`);
    assert.deepEqual([aud.actor, aud.target, aud.detail], ['owner', a.id, { action: 'deny', hash: rows[0].hash, reason: 'tên không đúng quy định' }]);
    assert.equal((await page('POST', '/admin/api/nq/id/name', { accountId: a.id, hash: rows[0].hash, action: 'allow', reason: 'đã hỏi lại, tên thật' })).status, 200);
    await sleep(2600);                                           // b's read bucket (0.4/s) — never relaxed
    assert.deepEqual(await seenByB(), [{ netId: a.welcome.netId, ...RARE }]);
    // Ban 7 ngày through the existing sanction route (typed reason = note)
    const ban = await page('POST', `/admin/api/players/${a.id}/sanction`, { action: 'ban', days: 7, note: 'phá rối, đặt tên xấu' });
    assert.equal(ban.status, 200, ban.text);
    const closed = await Promise.race([a.c.closedP, sleep(3000).then(() => null)]);
    assert.ok(closed, 'the online session is closed');
    assert.equal(closed.code, CLOSE.BANNED);
    assert.ok(a.c.all.some((m) => m.op === S2C.SYSTEM), 'the BANNED system message was sent before the close');
    assert.deepEqual((await page('GET', '/admin/api/nq/id/list')).json.rows, [], 'the identity left the RAM store with the ban');
    await sleep(2600);
    assert.deepEqual(await seenByB(), [], 'and the other player no longer gets it');
    const sanction = await db.one(`SELECT kind, reason, source, until - starts_at AS span FROM sanctions WHERE account_id = $1 ORDER BY id DESC LIMIT 1`, [a.id]);
    assert.deepEqual([sanction.kind, sanction.reason, sanction.source], ['ban', 'phá rối, đặt tên xấu', 'admin']);
    const audit = await db.one(`SELECT detail FROM admin_audit WHERE action = 'sanction' AND target = $1 ORDER BY id DESC LIMIT 1`, [a.id]);
    assert.equal(audit.detail.action, 'ban'); assert.equal(audit.detail.note, 'phá rối, đặt tên xấu');
    // banned: the name cannot be sent again and the game refuses the account
    assert.equal((await post(s, '/v1/nq/id', RARE, a.headers)).status, 403);
    assert.equal((await post(s, '/v1/join', { accessToken: a.auth.accessToken, proto: (await import('../../js/shared/protocol.js')).PROTO_VERSION, tier: 2 })).status, 403);
  } finally { await a.c.close(); await b.c.close(); }
});

