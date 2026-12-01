import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { createQuest3Engine, loadQuest3Content, questCycle, validateQuestIntent } from '../src/game/quest3_engine.js';
import { register } from '../src/api/quest3.js';
import { createRouter } from '../src/http/router.js';
import { genericQuest } from './fixtures/quest3_generic.js';

const ctx = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 2 }, cameraYaw: Math.PI };
const resolveTarget = t => t ? { x: 0, z: 0, reachable: true, playable: true } : null;
const body = (kind, targetId, revision = 0, extra = {}) => ({ reqId: 1, kind, targetId, sessionRevision: revision, ...extra });

test('quest3 command boundary, durable progression and authenticated API', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  await migrate(db);
  const store = createQuest3Store(db), content = await loadQuest3Content();
  let clock = 1800000000000;
  const config = { enabled: true, intentRate: 10 };
  // Keep this generic visibility fixture independent of which approved
  // families have been published live in the shipped day-one catalog.
  for (const family of ['main', 'side', 'daily', 'weekly', 'season']) {
    for (const entry of content[family].quests) entry.status='reviewed';
  }
  const q = genericQuest();
  // This fixture exercises the generic observe contract, independent of the
  // story conversation adapter tested in quest3_story_runtime.test.js.
  delete q.dialogueId;
  delete q.deskFallback;
  q.version = 1; // Generic schedule/version fixture, independent of current story content.
  q.steps = q.steps.filter(s => !s.id.startsWith('d4_'));
  q.status = 'live'; q.rewards = { money: 30000 };
  const custom = structuredClone(content); custom.main.quests = [q];
  const engine = createQuest3Engine({ db, store, content: custom, config, now: () => clock, resolveTarget });
  async function account() { return (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id; }
  async function command(id, kind, target, extra = {}, context = ctx) {
    clock += 1001;
    const s = await engine.state(id, ctx);
    return engine.command(id, body(kind, target, s.revision, extra), context);
  }
  const event = (accountId, kind, target, extra = {}) => ({ accountId, kind, target, eventId: `event:${++clock}`, serverAt: clock, ...extra });
  try {
    await t.test('rejects forged rewards, completion and unsafe sessions before any DB changes', async () => {
      const id = await account();
      for (const b of [body('complete', q.id), body('claim', q.id, 0, { money: 1 }), body('start', q.id, NaN), body('start', q.id, 0, { position: [0, 0] })]) {
        await assert.rejects(engine.command(id, b, ctx), { code: 'bad_request' });
      }
      for (const change of [{ canPlay: false }, { dailyLimitReached: true }, { age: 'u12' }]) await assert.rejects(engine.command(id, body('start', q.id), { ...ctx, ...change }), { code: 'not_eligible' });
      assert.equal((await store.getState(id)).progress.length, 0);
    });
    await t.test('NPC range, split shifts and closure return fallback without progression', async () => {
      const id = await account();
      await assert.rejects(command(id, 'start', q.id, {}, { ...ctx, position: { x: 5, z: 0 } }), { code: 'not_eligible' });
      await assert.rejects(command(id, 'start', q.id, {}, { ...ctx, gameHour: 17 }), e => e.code === 'npc_closed' && e.extra.nextOpen === 30 && e.extra.fallback.serviceId === 'notice_board');
      assert.equal((await store.getState(id)).progress.length, 0);
    });
    await t.test('real events, replay, stale revision, double claim and restart', async () => {
      const id = await account();
      const started = await command(id, 'start', q.id);
      assert.equal(started.revision, 1);
      await assert.rejects(engine.command(id, body('claim', q.id, 0, { reqId: 2 }), ctx), { code: 'stale_revision' });
      const talk = event(id, 'talk_npc', { npcId: 'man_ga' });
      let s = await engine.observe(id, talk, ctx);
      assert.equal(s.progress[0].stepId, 'search');
      s = await engine.observe(id, talk, ctx);
      assert.equal(s.revision, 2);
      await assert.rejects(engine.observe(id, event(id, 'collect', { landmarkId: 'station' }, { pickupId: 'page' }), ctx), { code: 'not_eligible' });
      s = await engine.observe(id, event(id, 'collect', { landmarkId: 'station' }, { pickupId: 'page' }), { ...ctx, pickups: { page: true } });
      assert.equal(s.progress[0].stepId, 'closing');
      const restored = createQuest3Engine({ db, store, content: custom, config, now: () => clock, resolveTarget });
      s = await restored.observe(id, event(id, 'talk_npc', { npcId: 'man_ga' }), ctx);
      assert.equal(s.progress[0].status, 'done');
      const results = await Promise.allSettled([restored.command(id, body('claim', q.id, s.revision), ctx), restored.command(id, body('claim', q.id, s.revision), ctx)]);
      assert.equal(results.filter(r => r.status === 'fulfilled').length, 2); // same committed ACK on retry
      assert.equal((await store.getState(id)).wallet.balance, 30000);
      assert.equal((await db.one('SELECT count(*)::int AS n FROM wallet_ledger WHERE account_id=$1', [id])).n, 1);
    });
    await t.test('skip does not generate job wage; skipAll grants starter items once', async () => {
      const id = await account();
      let s = await command(id, 'skip', 'T0');
      assert.equal(s.onboarding.step, 1);
      s = await command(id, 'skipAll', 'tutorial');
      assert.equal(s.onboarding.finished, true); assert.equal(s.entitlements.length, 4); assert.equal(s.wallet.balance, 0);
      const revision = s.revision;
      s = await command(id, 'skipAll', 'tutorial');
      assert.equal(s.revision, revision); assert.equal(s.entitlements.length, 4);
      await assert.rejects(command(id, 'skip', 'T10'), { code: 'bad_request' });
    });
    await t.test('movement, photo, rides and delivery reject impossible evidence', async () => {
      const id = await account();
      for (const [kind, extra, context] of [
        ['enter_zone', { dwellMs: 999 }, ctx], ['enter_zone', { dwellMs: 1000, teleport: true }, ctx],
        ['photo_pose', {}, { ...ctx, cameraYaw: 0 }], ['photo_pose', {}, { ...ctx, position: { x: 0, z: 31 } }],
        ['ride_checkpoint', { vehicle: 'bike', checkpointIndex: 2 }, { ...ctx, vehicle: 'bike', nextCheckpoint: 1 }],
        ['deliver', { orderId: 'one' }, { ...ctx, orders: [{ id: 'one', accountId: id, status: 'carried', routeDistance: 1000, acceptedAt: clock, target: { landmarkId: 'station' } }] }],
      ]) await assert.rejects(engine.observe(id, event(id, kind, { landmarkId: 'station' }, extra), context));
      await assert.rejects(engine.observe(id, event('other', 'emote', undefined), ctx), { code: 'not_eligible' });
      assert.equal((await store.getState(id)).stamps.length, 0);
    });
    await t.test('passport requires real board/photo evidence and writes only once', async () => {
      const id = await account();
      await engine.observe(id, event(id, 'enter_zone', { landmarkId: 'station' }, { dwellMs: 1000 }), ctx);
      assert.equal((await store.getState(id)).stamps.length, 0);
      await engine.observe(id, event(id, 'interact_service', { landmarkId: 'station' }, { readBoard: true, enteredAt: clock - 2000 }), ctx);
      await engine.observe(id, event(id, 'photo_pose', { landmarkId: 'station' }, { enteredAt: clock - 2000 }), ctx);
      assert.equal((await store.getState(id)).stamps.length, 1);
    });
    await t.test('catalog filters production, stages reviewed explicitly, pins old quest versions on reload', async () => {
      const id = await account();
      const production = createQuest3Engine({ store, content, config, now: () => clock, resolveTarget });
      assert.equal((await production.catalog(id, ctx)).quests.length, 0);
      const staging = createQuest3Engine({ store, content, config, staging: true, now: () => clock, resolveTarget });
      assert.ok((await staging.catalog(id, ctx)).quests.length > 0);
      await command(id, 'start', q.id);
      const changed = structuredClone(custom); changed.main.quests[0].version = 2; changed.main.quests[0].rewards.money = 60000;
      engine.reload(changed);
      const catalog = await engine.catalog(id, ctx);
      assert.ok(catalog.quests.some(q => q.version === 1));
      assert.ok(catalog.quests.some(q => q.version === 2));
      assert.equal((await engine.state(id, ctx)).progress[0].version, 1);
      const restarted = createQuest3Engine({ db, store, content: changed, config, now: () => clock, resolveTarget });
      assert.ok((await restarted.catalog(id, ctx)).quests.some(q => q.version === 1));
      const resumed = await restarted.observe(id, event(id, 'talk_npc', { npcId: 'man_ga' }), ctx);
      assert.equal(resumed.progress[0].stepId, 'search');
      assert.throws(() => { const bad = structuredClone(changed); bad.main.quests[0].rewards.money = 7; engine.reload(bad); }, /version_reused/);
    });
    await t.test('citizen XP is derived durably from claimed pinned definitions; tutorial changes invalidate ETag', async () => {
      const id = await account(), data = structuredClone(custom);
      data.main.quests[0].rewards = { xp: { citizen: 10 } };
      data.main.quests[0].steps = [data.main.quests[0].steps[0]];
      const e = createQuest3Engine({ db, store, content: data, config, now: () => clock, resolveTarget });
      let s = await e.command(id, body('start', q.id), ctx);
      s = await e.observe(id, event(id, 'talk_npc', { npcId: 'man_ga' }), ctx);
      s = await e.command(id, body('claim', q.id, s.revision), ctx);
      assert.equal(s.citizenXp, 10);
      const before = await e.catalog(id, ctx);
      const next = structuredClone(data); next.tutorial.steps[0].text.vi += ' Mới.';
      e.reload(next);
      assert.notEqual((await e.catalog(id, ctx)).etag, before.etag);
      const restarted = createQuest3Engine({ db, store, content: next, config, now: () => clock, resolveTarget });
      assert.equal((await restarted.state(id, ctx)).citizenXp, 10);
    });
    await t.test('shared command rate limit and feature off', async () => {
      const id = await account();
      for (let i = 0; i < 10; i++) await assert.rejects(engine.command(id, body('claim', 'missing'), ctx), { code: 'not_eligible' });
      await assert.rejects(engine.command(id, body('claim', 'missing'), ctx), { code: 'rate_limited' });
      config.enabled = false;
      await assert.rejects(engine.state(id, ctx), { code: 'unsupported', status: 404 });
      config.enabled = true;
    });
    await t.test('old active quests and dependencies survive more than 100 completed cycles', async () => {
      const id = await account();
      await command(id, 'start', q.id);
      await db.query(`INSERT INTO quest_progress(account_id,quest_id,cycle,quest_version,status,revision)
        SELECT $1,'old.story','day:'||i,1,'claimed',1 FROM generate_series(1,105) i`, [id]);
      const s = await engine.state(id, ctx);
      assert.equal(s.progress.length, 100); assert.equal(s.revision, 106);
      assert.ok(s.progress.some(p => p.questId === q.id && p.status === 'active'));
      assert.ok(s.completedQuests.includes('old.story'));
      const advanced = await engine.observe(id, event(id, 'talk_npc', { npcId: 'man_ga' }), ctx);
      assert.equal(advanced.progress.find(p => p.questId === q.id).stepId, 'search');
    });
    await t.test('daily slots stay bounded across midnight; cancelling releases a slot without rewards', async () => {
      const id = await account(), data = structuredClone(custom);
      data.main.quests = [];
      data.daily.quests = Array.from({ length: 4 }, (_, i) => ({ ...structuredClone(q), id: `test.daily${i}`, kind: 'daily', repeat: { mode: 'daily' } }));
      const e = createQuest3Engine({ db, store, content: data, config, now: () => clock, resolveTarget });
      let s = await e.state(id, ctx);
      for (let i = 0; i < 3; i++) { clock += 1001; s = await e.command(id, body('start', `test.daily${i}`, s.revision), ctx); }
      clock += 86400000;
      await assert.rejects(e.command(id, body('start', 'test.daily3', s.revision), ctx), { code: 'not_eligible' });
      await assert.rejects(e.command(id, body('start', 'test.daily0', s.revision), ctx), { code: 'not_eligible' });
      s = await e.command(id, body('skip', 'test.daily0', s.revision), ctx);
      s = await e.command(id, body('start', 'test.daily3', s.revision), ctx);
      assert.equal(s.progress.filter(p => p.status === 'active').length, 3);
      assert.equal(s.wallet.balance, 0);
    });
    await t.test('HTTP auth, tombstones, bounded body, ETag and disabled gate', async () => {
      const id = await account(), services = new Map();
      services.set('auth', { verifyAccess: async token => token === 'good' ? { sub: id } : null });
      services.set('quest3Content', custom);
      services.set('quest3Authority', { context: async () => ctx, resolveTarget });
      const http = createRouter();
      const app = { db, http, config: { quest3: config }, has: k => services.has(k), get: k => services.get(k), provide: (k, v) => services.set(k, v), nowMs: () => clock };
      await register(app);
      async function request(path, { method = 'GET', token = 'good', payload, headers = {} } = {}) {
        const result = { sent: false, send(status, h, value) { this.sent = true; Object.assign(this, { status, headers: h, value }); } };
        await http.handle({ path, method, query: '', headers: { authorization: `Bearer ${token}`, ...headers }, body: async () => Buffer.from(typeof payload === 'string' ? payload : JSON.stringify(payload ?? {})) }, result);
        return result;
      }
      assert.equal((await request('/v1/quest3/state', { token: 'bad' })).status, 401);
      const catalog = await request('/v1/quest3/catalog'); assert.equal(catalog.status, 200);
      assert.equal((await request('/v1/quest3/catalog', { headers: { 'if-none-match': catalog.headers.etag } })).status, 304);
      assert.equal((await request('/v1/quest3/intent', { method: 'POST', payload: ' '.repeat(2049) })).status, 413);
      assert.equal((await request('/v1/quest3/intent', { method: 'POST', payload: body('complete', q.id) })).status, 400);
      await db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
      assert.equal((await request('/v1/quest3/state')).status, 401);
      config.enabled = false; assert.equal((await request('/v1/quest3/state')).status, 404); config.enabled = true;
    });
  } finally { await db.close(); }
});

test('Vietnam cycles reset at local midnight and Monday', () => {
  assert.equal(questCycle({ repeat: { mode: 'daily' } }, Date.parse('2026-10-24T17:00:00Z')), '2026-10-25');
  assert.equal(questCycle({ repeat: { mode: 'weekly' } }, Date.parse('2026-10-25T17:00:00Z')), 'week:2026-10-26');
  assert.equal(validateQuestIntent(body('start', 'story.1.1')), true);
});
