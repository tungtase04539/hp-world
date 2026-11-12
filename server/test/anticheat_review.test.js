import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { register } from '../src/game/anticheat.js';
import { register as interiors } from '../src/api/interiors.js';
import { register as homes } from '../src/api/homes.js';
import { register as economy } from '../src/api/economy.js';
import { register as platform } from '../src/api/platform.js';
import { register as stamps } from '../src/api/tour_stamps.js';
import { createPlaytime } from '../src/game/playtime.js';
import { interiorPlaces } from '../../js/shared/interior.js';
import { createBus, createServices } from '../src/app.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import { createRouter, httpError } from '../src/http/router.js';
import { vnDayKey } from '../../js/shared/safety.js';

async function fixture(t, options = {}) {
  const db = await createDb({ driver: 'pglite' });
  const metrics = createMetrics({ processMetrics: false }), services = createServices();
  const periodic = new Map(), hooks = [], sessions = new Map(), http = createRouter();
  const app = { db, metrics, http, log: nullLogger, ...services, config: { anticheat: { enabled: true } },
    bus: createBus(nullLogger), nowMs: () => performance.now(),
    timers: { every: (ms, name, fn) => periodic.set(name, fn) }, onStop: fn => hooks.push(fn) };
  t.after(async () => { for (const hook of hooks.reverse()) await hook(); metrics.stop(); await db.close(); });
  await migrate(db);
  services.provide('auth', { verifyAccess: async token => ({ sub: token }) });
  services.provide('chat', { isBanned: async () => false });
  // Durable playtime.blocked must see the fixture's database and clock.
  services.provide('playtime', createPlaytime({ db, now: () => Date.now() }));
  services.provide('sessions', { get: id => sessions.get(id) });
  services.provide('social', { sessionOf: id => sessions.get(id), blocked: () => false, onAdmit: () => {} });
  services.provide('quest3Authority', { context: async () => ({ canPlay: true }) });
  register(app, options);
  const svc = services.get('anticheat');
  let nextPlayer = 0;
  async function player({ auth = false } = {}) {
    const id = crypto.randomUUID();
    if (auth) await db.query('INSERT INTO auth.users(id) VALUES($1)', [id]);
    await db.query("INSERT INTO accounts(id,kind,age_band) VALUES($1,'guest','18+')", [id]);
    await db.query('INSERT INTO characters(account_id,nickname,discriminator,display_name) VALUES($1,$2,1000,$2)', [id, 'Fixture' + (++nextPlayer)]);
    const session = { accountId: id, joinedAt: Date.now(), state: 'active', entity: { x: 0, z: 0 } };
    sessions.set(id, session); return session;
  }
  async function call(id, url, body) {
    let status;
    await http.handle({ method: 'POST', path: url, headers: { authorization: 'Bearer ' + id },
      body: async () => Buffer.from(JSON.stringify(body)) }, { sent: false, send(code) { this.sent = true; status = code; } });
    // Observer attribution runs outside the response; flush after its continuation.
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setImmediate(resolve));
    await svc.flush();
    return status;
  }
  return { app, db, svc, metrics, periodic, sessions, player, call };
}

test('real Interior/HOME polls do not score idle players; verified active cadence still scores bots', async t => {
  const f = await fixture(t), { app, db, svc, call } = f;
  interiors(app); homes(app);
  let clock = Date.now();
  t.mock.method(Date, 'now', () => clock);
  t.mock.method(performance, 'now', () => clock);
  const session = await f.player(), id = session.accountId;
  const mall = interiorPlaces().find(p => p.kind === 'mall');
  Object.assign(session.entity, { x: mall.x, z: mall.z }); session.lastAcceptT = clock;
  assert.equal(await call(id, '/v1/interiors', { action: 'join', location: mall.id }), 200);
  for (let i = 0; i < 24; i++) { clock += 1500; assert.equal(await call(id, '/v1/interiors', { action: 'poll' }), 200); }
  await svc.flush({ scores: true });
  let row = await db.one('SELECT * FROM anticheat_features WHERE account_id=$1', [id]);
  assert.equal(row.feature.actionCount, 1); assert.equal(row.category, 'normal');
  assert.equal(await call(id, '/v1/interiors', { action: 'leave' }), 200);
  assert.equal(await call(id, '/v1/homes/room', { action: 'join' }), 200);
  for (let i = 0; i < 24; i++) { clock += 1500; assert.equal(await call(id, '/v1/homes/room', { action: 'poll' }), 200); }
  await svc.flush({ scores: true });
  row = await db.one('SELECT * FROM anticheat_features WHERE account_id=$1', [id]);
  assert.equal(row.feature.actionCount, 3); assert.equal(row.category, 'normal');
  assert.equal((await db.one("SELECT count(*) AS n FROM anticheat_events WHERE kind LIKE '%:poll'")).n, 0);
  // Start a separate connection for active cadence, without the earlier idle gap.
  f.sessions.set(id, { ...session, joinedAt: clock });
  for (let i = 0; i < 24; i++) { clock += 1370; assert.equal(await call(id, '/v1/homes/room', { action: 'leave' }), 200); }
  await svc.flush({ scores: true });
  row = await db.one("SELECT * FROM anticheat_features WHERE account_id=$1 AND category='bot'", [id]);
  assert.equal(row.feature.actionCount, 24); assert.equal(row.feature.cadenceCv, 0);
});

test('forged privacy labels cannot hide invalid payloads, rate limits or real party commands', async t => {
  const f = await fixture(t), { app, db, svc, call } = f;
  economy(app); await platform(app);
  const { accountId: id } = await f.player();
  for (const body of [{ action: 'buy' }, { action: 'buy', kind: 'chat' }, { action: 'message', kind: 'mic' }]) {
    assert.equal(await call(id, '/v1/economy', body), 400);
  }
  // Match account limiters in real handlers: body parsing has already happened,
  // so a forged kind would previously suppress this authoritative rejection.
  app.http.post('/v1/economy/limited', () => { throw httpError(429, 'rate_limited'); });
  assert.equal(await call(id, '/v1/economy/limited', { action: 'chat', kind: 'chat' }), 429);
  assert.equal(await call(id, '/v1/platform/party/leave', { kind: 'chat' }), 200);
  app.http.post('/v1/interiors/chat', () => ({ ok: true }));
  assert.equal(await call(id, '/v1/interiors/chat', { text: 'private-chat-content' }), 200);
  await svc.flush();
  const rows = (await db.query('SELECT * FROM anticheat_events WHERE account_id=$1', [id])).rows;
  assert.equal(rows.filter(r => r.kind === 'payload_invalid').length, 3);
  assert.equal(rows.filter(r => r.kind === 'rate_limit').length, 1);
  assert.equal(rows.filter(r => r.event_type === 'action' && r.kind.startsWith('platform/party/leave')).length, 1);
  assert.ok(!JSON.stringify(rows).includes('private-chat-content'));
});

test('real TOUR stamp router records verified stamp IDs and rejected payloads', async t => {
  const { app, db, player, call } = await fixture(t); stamps(app);
  const { accountId: id } = await player();
  assert.equal(await call(id, '/v1/tour/stamps', { id: 'stamp.opera' }), 200);
  assert.equal(await call(id, '/v1/tour/stamps', { id: 'fake.stamp', kind: 'chat' }), 400);
  const rows = (await db.query('SELECT * FROM anticheat_events WHERE account_id=$1', [id])).rows;
  assert.ok(rows.some(r => r.kind === 'tour/stamps' && r.object_id === 'stamp.opera'));
  assert.ok(rows.some(r => r.kind === 'payload_invalid' && r.object_id === null));
});

test('NX170 anticheat fixture enforces durable playtime before TOUR stamp writes', async t => {
  const now = Date.UTC(2026, 10, 12, 16, 59, 59);
  t.mock.method(Date, 'now', () => now);
  const { app, db, player, call } = await fixture(t); stamps(app);
  for (const [ageBand, seconds, expected] of [['16-17', 3600, 403], ['16-17', 3599, 200], ['18+', 3600, 200]]) {
    const { accountId: id } = await player();
    await db.query('UPDATE accounts SET age_band=$2 WHERE id=$1', [id, ageBand]);
    // Seed before the real service's first read: today's budget is cached.
    await db.query('INSERT INTO playtime_daily(account_id,day,seconds) VALUES($1,$2,$3)', [id, vnDayKey(now), seconds]);
    assert.equal(await call(id, '/v1/tour/stamps', { id: 'stamp.opera' }), expected, `${ageBand}, ${seconds}s used`);
    const saved = (await db.query('SELECT stamp_id FROM tour_stamps WHERE account_id=$1', [id])).rows;
    assert.deepEqual(saved, expected === 200 ? [{ stamp_id: 'stamp.opera' }] : []);
    const events = (await db.query("SELECT object_id FROM anticheat_events WHERE account_id=$1 AND kind='tour/stamps'", [id])).rows;
    assert.deepEqual(events, expected === 200 ? [{ object_id: 'stamp.opera' }] : [], 'rejected playtime must not record a successful stamp action');
  }
});

test('direct account deletion, Auth cascade and inactive status clear all RAM with old sessions alive', async t => {
  const { db, svc, metrics, periodic, player } = await fixture(t);
  // Match the Auth->accounts FK installed by the Supabase migrations.
  await db.exec('CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY);');
  await db.exec('ALTER TABLE accounts ADD CONSTRAINT fixture_auth_user FOREIGN KEY(id) REFERENCES auth.users(id) ON DELETE CASCADE');
  for (const mode of ['direct', 'auth', 'inactive', 'ended']) {
    const session = await player({ auth: true }), id = session.accountId;
    const at = Date.now(), hour = Math.floor(at / 3600000) * 3600000;
    svc.recordPosition(session, { at, x: 12, z: 34 }); svc.recordAction(session, 'buy');
    await svc.flush({ traces: true, scores: true });
    assert.equal((await svc.account(id)).positions.length, 1);
    assert.equal((await svc.trail(id, hour, at + 10000)).positions.length, 1);
    if (mode === 'ended') await svc.endSession(session);
    if (mode === 'direct' || mode === 'ended') await db.query('DELETE FROM accounts WHERE id=$1', [id]);
    else if (mode === 'auth') await db.query('DELETE FROM auth.users WHERE id=$1', [id]);
    else await db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
    // A stale tick can enqueue before the next off-tick reconciliation. None of
    // those buffers may survive that reconciliation or escape through reads.
    if (mode !== 'ended') svc.recordPosition(session, { at: at + 2000, x: 13, z: 35 });
    if (mode === 'direct') assert.deepEqual((await svc.trail(id, hour, at + 10000)).positions, []);
    else if (mode === 'auth') assert.deepEqual((await svc.account(id)).positions, []);
    else await periodic.get('anticheat_drain')();
    const before = metrics.get('anticheat_position_samples_total').get();
    svc.recordPosition(session, { at: at + 4000, x: 14, z: 36 }); svc.recordAction(session, 'buy'); svc.recordViolation(session, 'speed');
    assert.equal(metrics.get('anticheat_position_samples_total').get(), before);
    await svc.flush({ traces: true, scores: true });
    const detail = await svc.account(id);
    for (const key of ['positions', 'features', 'events', 'traces']) assert.deepEqual(detail[key], []);
    assert.deepEqual((await svc.trail(id, hour, at + 10000)).positions, []);
    for (const table of ['events', 'features', 'traces', 'trace_queue']) assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_' + table + ' WHERE account_id=$1', [id])).n, 0);
  }
});

test('deletion during a signed history fetch never returns already fetched evidence', async t => {
  const storage = { ensureBucket: async () => {}, putNamed: async () => {}, removeNamed: async () => {}, signedNamed: async () => 'https://fixture.invalid/trace' };
  const { db, svc, player } = await fixture(t, { storage });
  const session = await player(), id = session.accountId, at = Date.now();
  svc.recordPosition(session, { at, x: 12, z: 34 });
  await svc.flush({ traces: true });
  await svc.endSession(session);
  const { encodeTrace } = await import('../src/game/anticheat.js');
  const bytes = await encodeTrace(id, Math.floor(at / 3600000) * 3600000, [{ at, x: 12, z: 34 }]);
  t.mock.method(globalThis, 'fetch', async () => { await db.query('DELETE FROM accounts WHERE id=$1', [id]); return new Response(bytes); });
  assert.deepEqual((await svc.trail(id, at - 1000, at + 1000)).positions, []);
  assert.deepEqual((await svc.account(id)).positions, []);
});
