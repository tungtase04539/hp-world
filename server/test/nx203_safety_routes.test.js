import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { runRouteCensus, compareRouteGaps } from '../scripts/route_census.mjs';
import { register as registerModeration } from '../src/api/moderation.js';
import { register as registerDemo } from '../src/api/demo_feedback.js';
import { registerImage } from '../src/api/feedback_image.js';
import { bootTestServer } from './helpers/client.mjs';
import { vnDayKey } from '../../js/shared/safety.js';

async function censusInTemp(options = {}) {
  const parent = process.env.NX203_EVIDENCE_DIR || os.tmpdir();
  const actualParent = await fs.realpath(parent);
  const fixturePath = await fs.realpath(new URL('./fixtures/nx102/', import.meta.url));
  assert.ok(actualParent !== fixturePath && !actualParent.startsWith(fixturePath + path.sep), 'census scratch must stay outside reviewed fixtures');
  const tmpRoot = await fs.mkdtemp(path.join(parent, 'nx102-nx203-'));
  try { return await runRouteCensus({ ...options, tmpRoot }); }
  finally { await fs.rm(tmpRoot, { recursive: true, force: true }); }
}

const SOURCES = new Set(['server/src/api/moderation.js', 'server/src/api/demo_feedback.js', 'server/src/api/feedback_image.js']);
const gapKey = row => `${row.mode} ${row.method} ${row.template} ${row.probe}`;
const keys = rows => rows.map(gapKey).sort();
const owned = row => SOURCES.has(row.source.replace(/:\d+$/, ''));
const expand = rows => ['off', 'on'].flatMap(mode => rows.map(([method, template, probe, reason]) => ({ mode, method, template, probe, reason })));

// Policy is explicit, including every exemption. Source line numbers are never keys.
const GATE = expand([
  ['GET', '/v1/moderation/me', 'deleted'],
  ['GET', '/v1/moderation/blocks', 'deleted'],
  ['GET', '/v1/moderation/blocks', 'banned'],
  ['POST', '/v1/moderation/blocks', 'deleted'],
  ['POST', '/v1/moderation/blocks', 'banned'],
  ['POST', '/v1/feedback/image', 'deleted'],
  ['POST', '/v1/feedback/image', 'banned'],
  ['POST', '/v1/demo/survey', 'u18'],
  ['POST', '/v1/demo/events', 'u18'],
]);
const INTENTIONAL = expand([
  ['GET', '/v1/moderation/me', 'banned', 'intentional_sanction_visibility'],
  ['GET', '/v1/moderation/me', 'u18', 'intentional_safety'],
  ['GET', '/v1/moderation/blocks', 'u18', 'intentional_safety'],
  ['POST', '/v1/moderation/blocks', 'u18', 'intentional_safety'],
  ['POST', '/v1/feedback/image', 'u18', 'intentional_reporting'],
  ['GET', '/v1/demo/consent', 'u18', 'intentional_privacy'],
  ['POST', '/v1/demo/consent', 'u18', 'intentional_privacy'],
  ['DELETE', '/v1/demo/data', 'u18', 'intentional_privacy'],
  ['POST', '/v1/demo/feedback', 'u18', 'intentional_reporting'],
  ['POST', '/v1/demo/voice-report', 'u18', 'intentional_reporting'],
  ['POST', '/v1/demo/errors', 'u18', 'intentional_diagnostics'],
]);
const rejection = probe => ({ deleted: [401, 'unauthorized'], banned: [403, 'banned'], u18: [403, 'playtime_over'] })[probe];
const rejects = (fn, status, code) => assert.rejects(fn, error => {
  assert.equal(error.status, status);
  assert.equal(error.code, code);
  return true;
});
const tempDir = () => fs.mkdtemp(new URL('.nx203-', new URL('.', import.meta.url)));
const imageFiles = dir => fs.readdir(path.join(dir, 'feedback-images')).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return [];
});
const png = () => sharp({ create: { width: 1, height: 1, channels: 4, background: { r: 40, g: 80, b: 120, alpha: 1 } } }).png().toBuffer();

test('NX203 exact 40-row policy resolves 18 gates and retains exactly 22 intentional rows', { timeout: 300000 }, async () => {
  // Keep the complete 40-row policy after resolved production allowances vanish.
  const baseline = JSON.parse(await fs.readFile(new URL('./fixtures/nx102/actor_gate_history.json', import.meta.url), 'utf8'));
  const before = baseline.gaps.filter(owned);
  assert.equal(GATE.length, 18); assert.equal(INTENTIONAL.length, 22);
  assert.equal(new Set(keys([...GATE, ...INTENTIONAL])).size, 40);
  assert.deepEqual(keys(before), keys([...GATE, ...INTENTIONAL]));
  // Same production/default options as nx102_route_census.test.js; no adapter overrides.
  const result = await censusInTemp();
  const current = result.currentGaps.filter(owned);
  const comparison = compareRouteGaps(current, { schemaVersion: 1, gaps: before });
  const summary = { baseline: before.length, open: current.length, resolved: comparison.resolvedGaps.length,
    intentional: INTENTIONAL.length, newGaps: result.newGaps.length, coverageErrors: result.coverageErrors.length };
  console.log('NX203_CENSUS ' + JSON.stringify(summary));
  if (process.env.NX203_EVIDENCE_DIR) {
    await fs.writeFile(path.join(process.env.NX203_EVIDENCE_DIR, (process.env.NX203_EVIDENCE_PREFIX || 'final') + '-census.json'),
      JSON.stringify({ summary, GATE, INTENTIONAL, result }, null, 2) + '\n');
  }
  assert.deepEqual(result.coverageErrors, []);
  assert.deepEqual(result.newGaps, []);
  assert.equal(result.ok, true);
  assert.deepEqual(keys(current), keys(INTENTIONAL));
  assert.deepEqual(keys(comparison.resolvedGaps), keys(GATE));
  assert.deepEqual(comparison.newGaps, []);
  for (const policy of [...GATE, ...INTENTIONAL]) {
    const rows = result.probes.filter(row => gapKey(row) === gapKey(policy));
    assert.equal(rows.length, 1, gapKey(policy));
    const row = rows[0];
    if (policy.reason) {
      assert.equal(row.outcome, 'gap', gapKey(policy));
      assert.deepEqual([row.observed.status, row.observed.code], [row.control.status, row.control.code], gapKey(policy));
      if (policy.template === '/v1/feedback/image') assert.equal(row.observed.effects.imageWrites, 1);
    } else {
      assert.equal(row.outcome, 'protected', gapKey(policy));
      assert.deepEqual([row.observed.status, row.observed.code], rejection(policy.probe), gapKey(policy));
      assert.deepEqual(row.observed.effects, { changed: [], imageWrites: 0 }, gapKey(policy));
      if (policy.template === '/v1/feedback/image') assert.equal(row.control.effects.imageWrites, 1);
    }
  }
});

// Direct handlers deliberately receive stale, verified identities. This isolates
// the actor boundary from the auth cache and observes reads before any decoder IO.
function fixture(dir, { probe = 'adult', status, timedBan = false, unavailable = false } = {}) {
  const id = randomUUID(), peer = randomUUID(), routes = new Map();
  const trace = { privateReads: [], writes: [], limiterChecks: [], bodyReads: 0, playtimeReads: 0 };
  const account = probe === 'deleted' ? null : { id, status: status || (probe === 'banned' ? 'banned' : 'active'), age_band: probe === 'u18' ? '16-17' : '18+' };
  const db = {
    async one(sql) {
      if (/FROM accounts\b/.test(sql)) {
        if (unavailable) throw Error('injected_account_read_failure');
        return account;
      }
      if (/^INSERT/.test(sql)) { trace.writes.push(sql); return { id: '1', day: '2026-11-12' }; }
      trace.privateReads.push(sql);
      if (/demo_consent/.test(sql)) return { enabled: true };
      if (/count\(/.test(sql)) return { n: 0 };
      if (/demo_sessions/.test(sql)) return { account_id: id };
      return null;
    },
    async query(sql) { trace.writes.push(sql); return { rows: [], rowCount: 0 }; },
    async tx(fn) { trace.privateReads.push('transaction'); return fn(db); },
  };
  let limited = false;
  const services = new Map([
    ['auth', { verifyAccess: async () => ({ sub: id }), verifyActive: async () => ({ sub: id }) }],
    ['chat', {
      isBanned: () => timedBan,
      sanctionOf: () => { trace.privateReads.push('sanctions'); return { mute: 0, ban: timedBan || probe === 'banned' ? null : 0 }; },
      listBlocks: async () => { trace.privateReads.push('blocks'); return []; },
      setBlock: async () => { trace.writes.push('block'); return { ok: true }; },
    }],
    ['playtime', { blocked: async () => { trace.playtimeReads++; return { blocked: probe === 'u18', retryAfterS: 123 }; } }],
    ['ratelimit', { checkHttp: (name, key) => { trace.limiterChecks.push({ name, key }); return limited; } }],
  ]);
  const app = { db, config: { db: { schema: 'public' }, demo: { public: false } }, paths: { dataDir: dir },
    has: name => services.has(name), get: name => services.get(name), provide: (name, service) => services.set(name, service),
    bus: { on() {}, emit() {} }, admin: { get() {} }, http: Object.fromEntries(['get', 'post', 'delete'].map(method =>
      [method, (template, handler, options) => routes.set(method.toUpperCase() + ' ' + template, { handler, options })])),
  };
  registerModeration(app); registerDemo(app); registerImage(app);
  const invoke = (method, template, body = {}, bytes) => routes.get(method + ' ' + template).handler({
    headers: { authorization: 'Bearer nx203-fixture' }, ip: '127.0.0.1', json: body,
    get rawBody() { trace.bodyReads++; return bytes; },
  });
  return { app, id, peer, trace, routes, services, invoke, setLimited: value => { limited = value; } };
}

test('NX203 rejects before private reads, account quota, image bytes or writes', { timeout: 20000 }, async t => {
  const dir = await tempDir();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const bytes = await png();
  for (const policy of GATE.filter(row => row.mode === 'off')) {
    await t.test(`${policy.method} ${policy.template} ${policy.probe}`, async () => {
      const f = fixture(dir, { probe: policy.probe });
      const body = policy.template.endsWith('/blocks') ? { targetAccountId: f.peer } :
        policy.template.endsWith('/survey') ? { score: 4, returning: true } : { sessionId: randomUUID(), events: [{ type: 'job', id: 'nx203' }] };
      await rejects(() => f.invoke(policy.method, policy.template, body, bytes), ...rejection(policy.probe));
      assert.deepEqual(f.trace.privateReads, []);
      assert.deepEqual(f.trace.writes, []);
      assert.deepEqual(f.trace.limiterChecks, []);
      assert.equal(f.trace.bodyReads, 0, 'no image bytes reach safeImage or storage');
      assert.deepEqual(await imageFiles(dir), [], 'imageWrites=0 and no feedback image file');
    });
  }
  for (const template of ['/v1/moderation/blocks', '/v1/feedback/image', '/v1/demo/survey', '/v1/demo/events']) {
    await t.test('timed chat ban ' + template, async () => {
      const f = fixture(dir, { timedBan: true });
      await rejects(() => f.invoke('POST', template, { targetAccountId: f.peer }, bytes), 403, 'banned');
      assert.deepEqual(f.trace.privateReads, []); assert.deepEqual(f.trace.writes, []);
      assert.deepEqual(f.trace.limiterChecks, []); assert.equal(f.trace.bodyReads, 0);
    });
  }
  await t.test('sanction visibility only exempts the named ban rejection', async () => {
    for (const options of [{ probe: 'banned' }, { timedBan: true }]) {
      const f = fixture(dir, options);
      assert.deepEqual(await f.invoke('GET', '/v1/moderation/me'), { mute: 0, ban: null, shadow: false });
    }
    const deleted = fixture(dir, { status: 'deleted', timedBan: true });
    await rejects(() => deleted.invoke('GET', '/v1/moderation/me'), 401, 'unauthorized');
    assert.deepEqual(deleted.trace.privateReads, []);
    const failed = fixture(dir, { unavailable: true });
    await rejects(() => failed.invoke('GET', '/v1/moderation/me'), 503, 'service_unavailable');
    assert.deepEqual(failed.trace.privateReads, []);
  });
});

test('NX203 adult image success, busy and account rate limits retain their behavior', { timeout: 10000 }, async t => {
  const dir = await tempDir();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const f = fixture(dir), bytes = await png();
  const first = f.invoke('POST', '/v1/feedback/image', {}, bytes);
  const second = f.invoke('POST', '/v1/feedback/image', {}, bytes);
  const [a, b] = await Promise.allSettled([first, second]);
  assert.equal(a.status, 'fulfilled'); assert.match(a.value.id, /^[a-f0-9]{32}\.png$/);
  assert.equal(b.status, 'rejected'); assert.equal(b.reason.status, 429); assert.equal(b.reason.code, 'image_busy');
  assert.equal(f.trace.bodyReads, 1);
  assert.equal((await imageFiles(dir)).length, 1);
  assert.equal((await sharp(await fs.readFile(path.join(dir, 'feedback-images', a.value.id))).metadata()).format, 'png');
  f.setLimited(true);
  await rejects(() => f.invoke('POST', '/v1/feedback/image', {}, bytes), 429, 'rate_limited');
  assert.equal(f.trace.bodyReads, 1); assert.equal((await imageFiles(dir)).length, 1);
  assert.deepEqual(f.trace.limiterChecks, Array(3).fill({ name: 'feedbackAccount', key: f.id }));
  f.setLimited(false);
  await rejects(() => f.invoke('POST', '/v1/feedback/image', {}, Buffer.from('invalid')), 415, 'image_type');
  assert.match((await f.invoke('POST', '/v1/feedback/image', {}, bytes)).id, /^[a-f0-9]{32}\.png$/);
  assert.equal((await imageFiles(dir)).length, 2, 'busy lease released after decoder rejection');
});

test('NX203 exhausted minors retain safety, privacy, reporting and diagnostics; adults retain demo writes', { timeout: 60000 }, async t => {
  const dir = await tempDir();
  const server = await bootTestServer({ DATA_DIR: dir });
  t.after(async () => { try { await server.app.stop(); } finally { await fs.rm(dir, { recursive: true, force: true }); } });
  const { app } = server, db = app.db;
  const account = async band => {
    const row = await db.one('INSERT INTO accounts(age_band) VALUES($1) RETURNING id', [band]);
    if (band === '16-17') {
      await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2::date,$3)', [row.id, vnDayKey(Date.now()), app.config.safety.minorDailyS]);
      assert.ok(await app.get('playtime').usedTodayS(row.id) >= app.config.safety.minorDailyS);
    }
    return { id: row.id, token: await app.get('auth').issueAccess(row) };
  };
  const minor = await account('16-17'), adult = await account('18+'), peer = await account('18+');
  const request = async (actor, method, template, body) => {
    const response = await fetch(server.game + template, { method, headers: { authorization: 'Bearer ' + actor.token, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(5000) });
    return { status: response.status, body: await response.json() };
  };
  for (const actor of [minor, adult]) {
    assert.deepEqual(await request(actor, 'GET', '/v1/moderation/me'), { status: 200, body: { mute: 0, ban: 0, shadow: false } });
    for (const kind of ['block', 'mute']) {
      assert.deepEqual(await request(actor, 'POST', '/v1/moderation/blocks', { targetAccountId: peer.id, kind }), { status: 200, body: { ok: true } });
      const listed = await request(actor, 'GET', '/v1/moderation/blocks');
      assert.equal(listed.status, 200);
      assert.ok(listed.body.blocks.some(row => row.accountId === peer.id && row.kind === kind));
    }
    assert.deepEqual(await request(actor, 'POST', '/v1/moderation/blocks', { targetAccountId: peer.id, on: false }), { status: 200, body: { ok: true } });
    assert.deepEqual(await request(actor, 'GET', '/v1/demo/consent'), { status: 200, body: { enabled: false } });
    assert.deepEqual(await request(actor, 'POST', '/v1/demo/consent', { enabled: true }), { status: 200, body: { enabled: true } });
    const feedback = await request(actor, 'POST', '/v1/demo/feedback', { kind: 'bug', description: 'NX203 test feedback' });
    assert.equal(feedback.status, 200); assert.ok(feedback.body.id);
    assert.deepEqual(await request(actor, 'POST', '/v1/demo/errors', { message: 'NX203 diagnostic', version: 'nx203' }), { status: 200, body: { ok: true } });
    const reporter = app.get('sessions').create(actor.id), target = app.get('sessions').create(peer.id);
    Object.assign(reporter, { channel: 1, ageBand: actor === minor ? '16-17' : '18+' });
    target.channel = 1; target.entity.x = reporter.entity.x; target.entity.z = reporter.entity.z;
    const voice = await request(actor, 'POST', '/v1/demo/voice-report', { noticeAccepted: true, targetNetId: target.netId, mime: 'audio/webm',
      audio: [Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 1, 2, 3, 4]).toString('base64')] });
    assert.equal(voice.status, 200); assert.equal(voice.body.ok, true); assert.ok(voice.body.reportId);
    assert.ok(await db.one('SELECT report_id FROM demo_voice_evidence WHERE report_id=$1', [voice.body.reportId]));
    const events = { sessionId: randomUUID(), events: [{ type: 'job', id: 'nx203', action: 'start' }] };
    const survey = { score: 4, returning: true };
    for (const [template, body] of [['/v1/demo/survey', survey], ['/v1/demo/events', events]]) {
      const response = await request(actor, 'POST', template, body);
      assert.equal(response.status, actor === minor ? 403 : 200);
      if (actor === minor) {
        assert.equal(response.body.error, 'playtime_over');
        assert.ok(response.body.retryAfterS > 0); assert.ok(Number.isFinite(Date.parse(response.body.resetAt)));
      } else assert.deepEqual(response.body, template.endsWith('/survey') ? { saved: true } : { ok: true });
    }
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_survey WHERE account_id=$1', [actor.id])).n, actor === minor ? 0 : 1);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_sessions WHERE account_id=$1', [actor.id])).n, actor === minor ? 0 : 1);
    assert.equal((await db.one('SELECT count(*)::int AS n FROM demo_events WHERE session_id=$1', [events.sessionId])).n, actor === minor ? 0 : 1);
    assert.deepEqual(await request(actor, 'DELETE', '/v1/demo/data'), { status: 200, body: { ok: true } });
    assert.equal((await db.one('SELECT enabled FROM demo_consent WHERE account_id=$1', [actor.id])).enabled, false);
    for (const table of ['demo_feedback', 'demo_survey', 'demo_sessions']) {
      assert.equal((await db.one(`SELECT count(*)::int AS n FROM ${table} WHERE account_id=$1`, [actor.id])).n, 0);
    }
  }
  // Rejected survey/events must not consume the existing 12-request account quota.
  const fresh = await account('16-17');
  for (let i = 0; i < 14; i++) {
    const response = await request(fresh, 'POST', i % 2 ? '/v1/demo/events' : '/v1/demo/survey', {});
    assert.equal(response.status, 403); assert.equal(response.body.error, 'playtime_over');
  }
  assert.deepEqual(await request(fresh, 'POST', '/v1/demo/consent', { enabled: false }), { status: 200, body: { enabled: false } });
  assert.deepEqual(await request(fresh, 'DELETE', '/v1/demo/data'), { status: 200, body: { ok: true } });
});
