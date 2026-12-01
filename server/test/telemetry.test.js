// D2-14 — Telemetry máy chủ + trang quản trị (DOT2_SPEC §2.7, §2.8, §2.10, §D2-14).
// Covers: POST /v1/telemetry/boot 204 for every valid domain / 400 for each out-of-domain field; the group table has
// NO account/IP/user-agent/exact-time column; day = Vietnam calendar day; bucket = floor(log2(ms/250)) clamped 0..15;
// TELEMETRY_BOOT=false → 404 (route stays registered); 6/10 min per IP → 429; the 180-day purge; admin channels
// (stats, force open/drain + admin_audit, missing service → 503), admin boot p50/p95 from bucket midpoints with the
// days window, audit filtered by account (bad uuid → 400), and /players/:id google: bool WITHOUT the subject hash.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { bootCore } from './core_util.mjs';
import { bootTestServer, getJson } from './helpers/client.mjs';
import { rawRequest, makeAccount } from './helpers/safety.mjs';
import { bootBucket } from '../src/api/telemetry.js';
import { vnDay } from '../src/game/persist.js';

let s, db, adminToken;
before(async () => { s = await bootCore(); db = s.app.db; adminToken = s.config.secrets.adminToken; });
after(async () => { await s.app.stop('test'); });

const VN_DAY = () => vnDay(Date.now());
const dayOf = (v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));
const boot = (srv = s, body, headers = {}) => rawRequest(srv.game + '/v1/telemetry/boot', {
  method: 'POST', headers: { 'content-type': 'application/json', ...headers },
  body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body)),
});
const valid = (over = {}) => ({ tier: 2, gpuClass: 'dgpu', firstVisit: false, readyMs: 1000, fromLink: 'none', ...over });
const bearer = (srv = s) => ({ authorization: 'Bearer ' + srv.config.secrets.adminToken, 'content-type': 'application/json' });
const api = (method, path, body, srv = s) => rawRequest(srv.admin + path, { method, headers: bearer(srv), body: body === undefined ? undefined : JSON.stringify(body) });
const mid = (b) => Math.round(250 * 2 ** b * Math.SQRT2);

test('a valid sample is one 204 and ONE grouped row: VN day, bucket, no other column', async () => {
  await db.query('DELETE FROM boot_stats');
  const r = await boot(s, valid({ readyMs: 1000, fromLink: 'khu', firstVisit: true, tier: 3, gpuClass: 'mobile' }));
  assert.equal(r.status, 204, r.text);
  assert.equal(r.text, '');
  const row = await db.one('SELECT * FROM boot_stats');
  assert.equal(dayOf(row.day), VN_DAY());
  assert.deepEqual({ tier: Number(row.tier), gpuClass: row.gpu_class, firstVisit: row.first_visit, fromLink: row.from_link, bucket: Number(row.bucket), n: Number(row.n) },
    { tier: 3, gpuClass: 'mobile', firstVisit: true, fromLink: 'khu', bucket: 2, n: 1 });

  // the SAME sample again only increments n — still one row
  assert.equal((await boot(s, valid({ readyMs: 1000, fromLink: 'khu', firstVisit: true, tier: 3, gpuClass: 'mobile' }))).status, 204);
  assert.deepEqual((await db.query('SELECT n FROM boot_stats')).rows.map((x) => Number(x.n)), [2]);

  // §2.10: bucket b covers [250·2^b, 250·2^(b+1)); clamp 0..15 in the pure helper too
  assert.equal(bootBucket(500), 1);
  assert.equal(bootBucket(999), 1);
  assert.equal(bootBucket(1000), 2);
  assert.equal(bootBucket(600_000), 11);
  assert.equal(bootBucket(1), 0);
  assert.equal(bootBucket(1e12), 15);
});

test('the grouped table has no account / IP / user-agent / exact-time column (data minimisation)', async () => {
  const cols = (await db.query(`SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'boot_stats'`))
    .rows.map((r) => r.column_name).sort();
  assert.deepEqual(cols, ['bucket', 'day', 'first_visit', 'from_link', 'gpu_class', 'n', 'tier']);
  for (const c of cols) assert.doesNotMatch(c, /account|user|agent|ip_|addr|email|nick|token|at$|time/i, c);
});

test('every field outside its domain → 400 bad_request and NOTHING is stored', async () => {
  await db.query('DELETE FROM boot_stats');
  const bad = [
    undefined, null, [], 'nope',
    {}, valid({ tier: undefined }), valid({ tier: 4 }), valid({ tier: -1 }), valid({ tier: 1.5 }), valid({ tier: '2' }),
    valid({ gpuClass: 'nvidia' }), valid({ gpuClass: undefined }), valid({ gpuClass: 1 }),
    valid({ firstVisit: 1 }), valid({ firstVisit: 'true' }), valid({ firstVisit: undefined }),
    valid({ readyMs: 499 }), valid({ readyMs: 600_001 }), valid({ readyMs: '1000' }), valid({ readyMs: null }),
    valid({ fromLink: 'facebook' }), valid({ fromLink: undefined }), valid({ fromLink: 0 }),
  ];
  for (const b of bad) {
    const r = await boot(s, b);
    assert.equal(r.status, 400, JSON.stringify(b));
    assert.equal(r.json.error, 'bad_request', JSON.stringify(b));
  }
  assert.equal(Number((await db.one('SELECT count(*)::int AS n FROM boot_stats')).n), 0);
});

test('TELEMETRY_BOOT=false → 404 on the still-registered route, nothing stored', async () => {
  const off = await bootTestServer({ TELEMETRY_BOOT: 'false', INVITE_REQUIRED: 'false' });
  try {
    const r = await boot(off, valid());
    assert.equal(r.status, 404);
    assert.equal(r.json.error, 'not_found');
    assert.equal(Number((await off.app.db.one('SELECT count(*)::int AS n FROM boot_stats')).n), 0);
  } finally { await off.app.stop('test'); }
});

test('6 samples / 10 min per IP: the 7th is 429 rate_limited, another IP keeps working', async () => {
  const rl = await bootTestServer({ TRUST_PROXY: 'cloudflare', INVITE_REQUIRED: 'false' });
  try {
    const h = { 'cf-connecting-ip': '203.0.113.77' };
    for (let i = 0; i < 6; i++) assert.equal((await boot(rl, valid({ readyMs: 1000 + i }), h)).status, 204, 'sample ' + i);
    const seven = await boot(rl, valid(), h);
    assert.equal(seven.status, 429);
    assert.equal(seven.json.error, 'rate_limited');
    assert.ok(seven.json.retryAfterS >= 1 && seven.json.retryAfterS <= 600);
    assert.equal((await boot(rl, valid(), { 'cf-connecting-ip': '203.0.113.78' })).status, 204, 'per-IP, not global');
  } finally { await rl.app.stop('test'); }
});

test('the 180-day purge removes old rows only (called through the telemetry service)', async () => {
  await db.query('DELETE FROM boot_stats');
  const oldDay = vnDay(Date.now() - 200 * 86_400_000);
  await db.query(`INSERT INTO boot_stats (day, tier, gpu_class, first_visit, from_link, bucket, n) VALUES ($1::date, 1, 'igpu', false, 'none', 1, 5)`, [oldDay]);
  await boot(s, valid({ readyMs: 2000 }));
  const n = await s.app.get('telemetry').purge();
  assert.equal(Number(n), 1);
  const left = (await db.query('SELECT day FROM boot_stats')).rows;
  assert.equal(left.length, 1);
  assert.equal(dayOf(left[0].day), VN_DAY());
});

test('admin channels: stats shape; open/drain through the service; audit row; bad input and channel 1 drain refused', async () => {
  const list = await api('GET', '/admin/api/channels');
  assert.equal(list.status, 200, list.text);
  assert.ok(Array.isArray(list.json.channels));
  const ch1 = list.json.channels.find((c) => c.id === 1);
  assert.ok(ch1, 'channel 1 always exists');
  for (const k of ['id', 'ccu', 'open', 'draining', 'openedAt']) assert.ok(k in ch1, k);
  assert.equal(ch1.open, true);
  assert.equal(ch1.draining, false);

  assert.equal((await api('POST', '/admin/api/channels/2', { op: 'drain' })).status, 200);
  const drained = (await api('GET', '/admin/api/channels')).json.channels.find((c) => c.id === 2);
  assert.ok(drained, 'force(2, drain) opens channel 2 as draining');
  assert.equal(drained.draining, true);
  const audit = await db.one(`SELECT actor, action, target, detail FROM admin_audit WHERE action = 'channel_force' ORDER BY id DESC LIMIT 1`);
  assert.equal(audit.actor, 'token');
  assert.equal(audit.target, '2');
  assert.deepEqual(audit.detail, { op: 'drain' });

  assert.equal((await api('POST', '/admin/api/channels/2', { op: 'open' })).status, 200);
  assert.equal((await api('GET', '/admin/api/channels')).json.channels.find((c) => c.id === 2).draining, false);

  for (const [id, b] of [['1', { op: 'drain' }], ['99', { op: 'open' }], ['abc', { op: 'open' }], ['0', { op: 'open' }],
    ['2', { op: 'explode' }], ['2', {}], ['2', { op: 1 }]]) {
    const r = await api('POST', '/admin/api/channels/' + id, b);
    assert.equal(r.status, 400, `${id} ${JSON.stringify(b)}`);
    assert.equal(r.json.error, 'bad_request');
  }
  assert.equal((await api('GET', '/admin/api/channels')).json.channels.find((c) => c.id === 2).draining, false, 'refused calls changed nothing');
});

test('admin channels: a missing service answers 503 and never crashes', async () => {
  const real = s.app.get('channels');
  s.app.replace('channels', null);
  try {
    const g = await api('GET', '/admin/api/channels');
    assert.equal(g.status, 503);
    const p = await api('POST', '/admin/api/channels/2', { op: 'open' });
    assert.equal(p.status, 503);
  } finally { s.app.replace('channels', real); }
});

test('admin boot: p50/p95 from bucket midpoints, grouped by (tier, gpuClass, firstVisit), days window', async () => {
  await db.query('DELETE FROM boot_stats');
  const day = VN_DAY();
  const ins = (d, tier, gpu, first, from, bucket, n) => db.query(
    `INSERT INTO boot_stats (day, tier, gpu_class, first_visit, from_link, bucket, n) VALUES ($1::date,$2,$3,$4,$5,$6,$7)`,
    [d, tier, gpu, first, from, bucket, n]);
  await ins(day, 2, 'dgpu', true, 'none', 2, 3);
  await ins(day, 2, 'dgpu', true, 'khu', 6, 1);      // same group, another from_link: summed
  await ins(day, 0, 'igpu', false, 'none', 0, 1);
  await ins(vnDay(Date.now() - 20 * 86_400_000), 1, 'dgpu', false, 'none', 3, 9);   // outside ?days=14

  const r = await api('GET', '/admin/api/boot?days=14');
  assert.equal(r.status, 200, r.text);
  assert.ok(Array.isArray(r.json));
  assert.deepEqual(r.json, [
    { tier: 0, gpuClass: 'igpu', firstVisit: false, n: 1, p50Ms: mid(0), p95Ms: mid(0) },
    { tier: 2, gpuClass: 'dgpu', firstVisit: true, n: 4, p50Ms: mid(2), p95Ms: mid(6) },
  ]);

  const wide = await api('GET', '/admin/api/boot?days=30');
  assert.equal(wide.status, 200);
  assert.ok(wide.json.some((x) => x.tier === 1 && x.n === 9), 'the 20-day-old row is inside a 30-day window');

  // days clamp 1..180 (never a bad query)
  assert.equal((await api('GET', '/admin/api/boot?days=0')).status, 200);
  assert.equal((await api('GET', '/admin/api/boot?days=9999')).status, 200);
  assert.equal((await api('GET', '/admin/api/boot')).status, 200);
});

test('admin audit?account=<uuid> filters by target; a bad uuid is 400; no filter lists everything', async () => {
  const a = crypto.randomUUID(), b = crypto.randomUUID();
  await db.query(`INSERT INTO admin_audit (actor, action, target) VALUES ('test','sanction',$1), ('test','age_set',$2), ('test','broadcast',null)`, [a, b]);
  const ra = await api('GET', '/admin/api/audit?account=' + a);
  assert.equal(ra.status, 200);
  assert.ok(ra.json.rows.length >= 1);
  assert.ok(ra.json.rows.every((x) => x.target === a));
  assert.ok(!ra.json.rows.some((x) => x.target === b));
  assert.equal((await api('GET', '/admin/api/audit?account=not-a-uuid')).status, 400);
  assert.equal((await api('GET', '/admin/api/audit?account=')).status, 400);
  const all = await api('GET', '/admin/api/audit');
  assert.ok(all.json.rows.some((x) => x.target === b));
});

test('player page carries google: bool only — the subject hash never leaves the server', async () => {
  const withG = await makeAccount(db, 'CoGoogle#0801');
  const without = await makeAccount(db, 'KhongGoogle#0802');
  const subject = 'g1:' + crypto.createHash('sha256').update('some-google-sub').digest('base64url');
  await db.query(`INSERT INTO identities (provider, subject, account_id, email) VALUES ('google', $1, $2, NULL)`, [subject, withG]);
  const yes = await api('GET', '/admin/api/players/' + withG);
  assert.equal(yes.status, 200, yes.text);
  assert.equal(yes.json.google, true);
  assert.ok(!JSON.stringify(yes.json).includes(subject), 'no subject hash');
  const no = await api('GET', '/admin/api/players/' + without);
  assert.equal(no.json.google, false);
});

test('every new admin route refuses an anonymous request (401 like the rest of /admin)', async () => {
  const anon = { 'content-type': 'application/json' };
  for (const [method, p, b] of [
    ['GET', '/admin/api/channels', undefined],
    ['POST', '/admin/api/channels/2', { op: 'open' }],
    ['GET', '/admin/api/boot', undefined],
    ['GET', '/admin/api/audit?account=' + crypto.randomUUID(), undefined],
  ]) {
    const r = await rawRequest(s.admin + p, { method, headers: anon, body: b === undefined ? undefined : JSON.stringify(b) });
    assert.ok(r.status === 401 || r.status === 403, `${method} ${p} → ${r.status}`);
  }
});

test('the admin page files expose the Kênh card, the boot table and the Google column', async () => {
  const html = await getJson(s.admin + '/admin');
  assert.equal(html.status, 200);
  assert.match(String(html.body), /channelsBox/);
  assert.match(String(html.body), /bootBox/);
  const js = await getJson(s.admin + '/admin/static/admin.js');
  assert.equal(js.status, 200);
  assert.match(String(js.body), /\/admin\/api\/channels/);
  assert.match(String(js.body), /\/admin\/api\/boot/);
  assert.match(String(js.body), /Liên kết Google/);
});
