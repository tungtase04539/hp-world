import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServices } from '../../server/src/app.js';
import { register as registerWorld, loadV2StoryContent, createQuest3World, quest3PublicPoints } from '../../server/src/game/quest3_world.js';
import { register as registerClock } from '../../server/src/game/worldclock.js';
import { createV2Bus } from '../../server/src/game/v2/bus.js';
import { loadQuest3Content } from '../../server/src/game/quest3_engine.js';
import { register as registerQuestApi } from '../../server/src/api/quest3.js';
import { createDb } from '../../server/src/db/db.js';
import { migrate } from '../../server/src/db/migrate.js';
import { createQuest3Store } from '../../server/src/game/quest3_store.js';
import { npcStateAt } from '../../js/shared/v2/npc_schedule.js';
import { gameTime, gameHourFloat, GAME_DAY_S, V2_CLOCK_EPOCH_MS } from '../../js/shared/v2/clock.js';
import { inPlayDisc, landOk } from '../../js/shared/move.js';
import { LM } from '../../js/mapdata.js';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { createV2StoryView } from '../../js/v2/story_book.js';
import { createDom } from './fixtures/g12_dom.mjs';
import { content as npcContent } from './fixtures/g12_content.mjs';

const base = await loadQuest3Content();
const source = npcContent();
const converted = await loadV2StoryContent(base);
const khoa = 'npc.n80_khoa';
const atHour = hour => V2_CLOCK_EPOCH_MS + hour / 24 * GAME_DAY_S * 1000;
const time = at => ({ ...gameTime(at), hourFloat: gameHourFloat(at) });
const scheduled = (id, at, raining = false) => npcStateAt(source.records.find(r => r.id === id), source.anchors, source.paths, time(at), { raining });
function host({ enabled = true, content = structuredClone(base), at = 1793555539062.5 } = {}) {
  const stops = [], routes = new Map(), app = { ...createServices(), config: { v2: { enabled }, quest3: { enabled: true, intentRate: 1000 }, dayEpoch: 0, dayLength: GAME_DAY_S },
    db: { tx() { throw Error('unexpected registration DB I/O'); } },
    nowMs: () => at, http: { get: (p, f) => routes.set('GET ' + p, f), post: (p, f) => routes.set('POST ' + p, f) },
    timers: { after: () => () => {}, every: () => () => {} }, onStop: f => stops.push(f) };
  app.provide('quest3Content', content);
  registerClock(app);
  return { app, routes, setTime: value => { at = value; }, stop: async () => { for (const f of stops.reverse()) await f(); } };
}

const words = { vi: 'Cuộc hẹn thử', en: 'Test meeting' };
const quest = (id, steps, extra = {}) => ({ id: 'nx42.' + id, version: 1, kind: 'main', status: 'live', phase: 'personal', title: words,
  summary: words, giver: { npcId: khoa }, requires: {}, repeat: { mode: 'once' }, rewards: {}, v2: { source: 'G13b', chapter: 'ch0_sinh_vien' },
  steps: steps.map((s, i) => ({ id: `step${i}`, text: words, ...s, ...(s.target ? { target: { radiusM: 4, ...s.target } } : {}) })), ...extra });
const withQuests = (...quests) => { const c = structuredClone(converted); c.main.quests.push(...quests); return c; };
const worldAt = (at, content = converted, npcTargets = source) => createQuest3World({ content, points: quest3PublicPoints(), now: () => at,
  npcTargets: npcTargets ? { ...npcTargets, raining: () => false, clockReady: () => true } : undefined });

test('canonical authored mentor resolves through real register and G12 schedule', async t => {
  const h = host(); t.after(h.stop);
  h.app.provide('v2bus', createV2Bus());
  await registerWorld(h.app);
  const expected = scheduled(khoa, h.app.nowMs());
  assert.equal(expected.activity, 'work');
  assert.equal(expected.talkable, true);
  const actual = h.app.get('quest3World').resolveTarget({ npcId: khoa });
  assert.ok(actual, 'registered canonical authored mentor must have a scheduled point');
  assert.equal(actual.id, khoa);
  assert.ok(Math.abs(actual.x - expected.x) <= 1e-9);
  assert.ok(Math.abs(actual.z - expected.z) <= 1e-9);
  assert.equal(actual.reachable, true);
  assert.equal(actual.public, false);
  assert.equal(Object.isFrozen(actual), true);
});

test('resolver contract: canonical only, immutable, indexed snapshots, no fallback or mutation', async () => {
  // Keep this import separate: the red register regression above uses real APIs.
  const { resolveStoryNpcTarget: resolve } = await import('../../js/shared/v2/story/npc_targets.js');
  const original = JSON.stringify(source);
  for (const at of [atHour(2), atHour(6.25), atHour(10), atHour(15.25)]) for (const raining of [false, true]) {
    const expected = scheduled(khoa, at, raining), opts = { ...source, time: time(at), raining };
    const p = resolve({ npcId: khoa, radiusM: 4 }, opts);
    assert.deepEqual(p, Object.fromEntries(['id', 'x', 'z', 'talkable', 'activity', 'blockIndex', 'moving'].map(k => [k, k === 'id' ? khoa : expected[k]])));
    assert.ok(Object.isFrozen(p));
    const snapshot = { status: 'ready', relationshipStatus: 'unavailable', records: source.records, states: source.records.map(r => scheduled(r.id, at, raining)) };
    assert.deepEqual(resolve({ npcId: khoa }, { snapshot }), p);
    assert.equal(p.talkable, expected.activity !== 'sleep');
    for (const target of [null, {}, [], { npcId: 'n80_khoa' }, { npcId: 'tour_minh' }, { npcId: 'npc.n99_unknown' },
      { npcId: khoa, landmarkId: 'opera' }, { npcId: khoa, zoneId: 'story_v2_1_1' }, { npcId: khoa, x: expected.x, z: expected.z }, { npcId: khoa, radiusM: NaN }]) assert.equal(resolve(target, opts), null);
    for (const snapshot of [undefined, null, { status: 'loading' }, { status: 'disposed' }, { status: 'ready', records: source.records, states: [] }]) {
      assert.equal(resolve({ npcId: khoa }, { ...opts, snapshot }), null);
    }
    const good = { status: 'ready', records: [source.records.at(-1)], states: [expected] };
    for (const state of [undefined, { ok: false }, { ...expected, x: NaN }, { ...expected, z: Infinity }, { ...expected, blockIndex: NaN }, { ...expected, talkable: undefined }, { ...expected, moving: undefined }]) {
      assert.equal(resolve({ npcId: khoa }, { ...opts, snapshot: { ...good, states: [state] } }), null);
    }
    assert.equal(resolve({ npcId: khoa }, { ...opts, snapshot: { status: 'ready', records: [source.records[0], source.records.at(-1)], states: [expected] } }), null);
    assert.equal(resolve({ npcId: khoa }, { snapshot: { ...good, states: { 0: expected } } }), null);
    assert.equal(resolve({ npcId: khoa }, { ...opts, anchors: null }), null);
    assert.equal(resolve({ npcId: khoa }, { ...opts, paths: null }), null);
    assert.equal(resolve({ npcId: khoa }, { ...opts, time: undefined }), null);
  }
  assert.equal(resolve({ npcId: khoa }), null);
  assert.equal(resolve({ npcId: khoa }, null), null);
  assert.equal(JSON.stringify(source), original);
});

test('register projects canonical hours before engine copy, preserves legacy rows, idempotence and flag off identity', async t => {
  for (const preconverted of [false, true]) {
    const content = structuredClone(preconverted ? converted : base), oldRows = content.npcs.npcs.slice(), before = JSON.stringify(content);
    const h = host({ content }); t.after(h.stop);
    await registerWorld(h.app);
    assert.equal(h.app.get('quest3Content'), content);
    oldRows.forEach((row, i) => assert.equal(content.npcs.npcs[i], row));
    const ids = [...new Set(['main', 'side', 'daily'].flatMap(k => content[k].quests.filter(q => q.v2).flatMap(q => [q.giver, ...q.steps.flatMap(s => [s, ...(s.anyOf ?? [])].map(b => b.target))])).filter(Boolean).map(t => t.npcId).filter(id => /^npc\.n\d{2}_/.test(id)))];
    assert.ok(ids.includes(khoa));
    assert.equal(content.npcs.npcs.length, oldRows.length + ids.filter(id => !oldRows.some(r => r.id === id)).length);
    for (const id of ids) {
      const row = content.npcs.npcs.find(r => r.id === id);
      if (oldRows.some(r => r.id === id)) continue;
      assert.deepEqual(Object.keys(row).sort(), ['canonical', 'hourRanges', 'id']);
      assert.equal(row.canonical, true);
      const record = source.records.find(r => r.id === id);
      for (const block of record.schedule) for (const h of [(block.from + block.to) / 2]) assert.equal(row.hourRanges.some(([a, b]) => a <= h && h < b), block.activity !== 'sleep');
    }
    assert.deepEqual(content.npcs.npcs.find(r => r.id === khoa).hourRanges, [[6, 23]]);
    const projected = JSON.stringify(content), rows = content.npcs.npcs;
    await registerWorld(h.app);
    assert.equal(content.npcs.npcs, rows);
    assert.equal(JSON.stringify(content), projected);
    assert.notEqual(projected, before);
    const q = quest('supported', [{ kind: 'wait' }]);
    assert.equal(h.app.get('quest3World').supportsQuest(q), false, 'v2bus has not registered yet');
    h.app.provide('v2bus', createV2Bus());
    assert.equal(h.app.get('quest3World').supportsQuest(q), true, 'lazy clock recovers');
    h.setTime(atHour(2));
    assert.equal(h.app.get('quest3World').supportsQuest(q), true, 'capability does not sleep');
    assert.equal(h.app.get('quest3World').resolveTarget(q.giver), null);
  }
  const content = structuredClone(base), expected = structuredClone(content), h = host({ enabled: false, content }); t.after(h.stop);
  await registerWorld(h.app); await registerWorld(h.app);
  assert.deepEqual(content, expected);
  assert.deepEqual(await loadV2StoryContent(base), converted, 'pure conversion stays unchanged');
});

test('world stationary/commute/wet/dry parity, graph capability and unsupported evidence remain closed', () => {
  const q = quest('capability', [{ kind: 'wait' }]);
  for (const at of [atHour(2), atHour(6.25), atHour(10), atHour(15.25)]) for (const rain of [false, true]) {
    const sampled = [], world = createQuest3World({ content: withQuests(q), points: quest3PublicPoints(), now: () => at,
      npcTargets: { ...source, clockReady: () => true, raining: t => { sampled.push(t); return rain; } } });
    const expected = scheduled(khoa, at, rain), p = world.resolveTarget(q.giver);
    assert.deepEqual(sampled, [at]);
    if (expected.talkable && inPlayDisc(expected.x, expected.z) && landOk(expected.x, expected.z)) {
      assert.equal(p.x, expected.x); assert.equal(p.z, expected.z); assert.ok(Object.isFrozen(p)); assert.equal(p.public, false);
    } else assert.equal(p, null);
    assert.equal(world.supportsQuest(q), true);
    for (const target of [{ npcId: khoa, landmarkId: 'opera' }, { npcId: khoa, x: 0 }, { npcId: 'npc.n99_unknown' }, { npcId: 80 }]) assert.equal(world.resolveTarget(target), null);
  }
  assert.equal(scheduled(khoa, atHour(6.25)).moving, true);
  const world = worldAt(atHour(10));
  const authored = converted.main.quests.find(q => q.id === 'v2story.ch0_sinh_vien.s01');
  assert.equal(worldAt(atHour(10), converted, null).supportsQuest(authored), false, 'G18 missing source contract');
  for (const broken of [{ ...source, records: [] }, { ...source, anchors: null }, { ...source, paths: null }]) assert.equal(worldAt(atHour(10), converted, broken).supportsQuest(q), false);
  const broken = structuredClone(source); delete broken.paths.routes[broken.paths.npcBlocks[khoa].wet[2]];
  assert.equal(worldAt(atHour(10), converted, broken).supportsQuest(q), false, 'a valid dry point cannot hide a missing wet graph');
  const malformed = structuredClone(source); malformed.anchors.points[malformed.anchors.npcs[khoa].blocks[2].dry].x = NaN;
  assert.equal(worldAt(atHour(10), converted, malformed).resolveTarget(q.giver), null);
  for (const step of [{ kind: 'goto', target: { serviceId: 'v2.unmapped.test' } }, { kind: 'consume', target: { landmarkId: 'opera' } },
    ...['fish', 'ride', 'gift', 'group'].map(kind => ({ kind, target: { npcId: khoa } })),
    ...['fish', 'ride', 'gift', 'event'].map(from => ({ kind: 'v2_bus', fact: { bus: 'none', from } })), { kind: 'job', fact: { anyJob: true, players: 2 } }]) assert.equal(world.supportsQuest(quest('closed', [step])), false, JSON.stringify(step));
  assert.equal(world.resolveTarget({ landmarkId: 'opera' }).public, true);
  assert.equal(world.resolveTarget({ npcId: 'tour_minh' }).reachable, true);
});

test('real register to quest API engine with ONE PGlite: start, dialogue, accepted dwell, carry and catalog', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const wait = quest('wait', [{ kind: 'wait' }]), meeting = quest('mentor', [{ kind: 'choice', dialogueId: converted.main.quests.find(q => q.id === 'v2story.ch0_sinh_vien.s01').steps[0].dialogueId }]);
  const deliver = quest('carry', [{ kind: 'collect', target: { npcId: khoa } }, { kind: 'deliver', target: { landmarkId: 'postoffice' } }]);
  const side = quest('side', [{ kind: 'wait' }], { kind: 'side' });
  const h = host({ content: withQuests(wait, meeting, deliver, side), at: atHour(10) }); h.app.db = db; t.after(h.stop);
  const byAccount = new Map(); h.app.provide('sessions', { byAccount });
  await registerWorld(h.app);
  const world = h.app.get('quest3World');
  const context = s => ({ canPlay: true, age: 18, sessionId: s.id, position: { x: s.entity.x, z: s.entity.z },
    gameHour: h.app.get('worldclock').activityHour(h.app.nowMs()), questSupported: q => world.supportsQuest(q),
    perform: (intent, _tutorial, story) => world.perform(s, intent, story) });
  h.app.provide('auth', { verifyAccess: async token => ({ sub: token }) });
  h.app.provide('quest3Authority', { context: async id => byAccount.has(id) ? context(byAccount.get(id)) : null, resolveTarget: (target, ctx) => world.resolveTarget(target, ctx) });
  await registerQuestApi(h.app);
  const engine = h.app.get('quest3'), store = createQuest3Store(db);
  let reqId = 0;
  async function session() {
    const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
    await db.query("INSERT INTO v2_account(account_id,origin) VALUES($1,'sinh_vien')", [id]);
    const s = { id: byAccount.size + 1, accountId: id, state: 'active', corrEpoch: 0, v: {}, entity: { ...scheduled(khoa, h.app.nowMs()) }, lastAcceptT: h.app.nowMs() };
    byAccount.set(id, s); return s;
  }
  async function command(s, kind, q, extra = {}) {
    const state = await engine.state(s.accountId, context(s));
    return h.routes.get('POST /v1/quest3/intent')({ headers: { authorization: 'Bearer ' + s.accountId }, json: { reqId: ++reqId, kind, targetId: q.id, sessionRevision: state.revision, ...extra } });
  }
  const accept = s => { s.lastAcceptT = h.app.nowMs(); return world.eventsForState(s); };
  const rejected = (s, kind, q, extra) => assert.rejects(command(s, kind, q, extra), e => ['not_eligible', 'service_unavailable', 'npc_closed'].includes(e.code));
  const noBus = await session(); await rejected(noBus, 'start', meeting);
  h.app.provide('v2bus', createV2Bus());
  await t.test('canonical Khoa giver start and dialogue require live, fresh, near and awake session', async () => {
    for (const mode of ['remote', 'asleep', 'stale', 'pending', 'wrong session']) {
      h.setTime(atHour(mode === 'asleep' ? 2 : 10));
      const s = await session();
      if (mode === 'remote') s.entity.x += 4.0001;
      if (mode === 'stale') s.lastAcceptT -= 2000.001;
      if (mode === 'pending') s.v.pending = true;
      if (mode === 'wrong session') { byAccount.delete(s.accountId); }
      if (mode === 'wrong session') {
        const c = { ...context(s), sessionId: -1 }, state = await engine.state(s.accountId, context(s));
        await assert.rejects(engine.command(s.accountId, { reqId: ++reqId, kind: 'start', targetId: meeting.id, sessionRevision: state.revision }, c), e => e.code === 'not_eligible');
      } else await rejected(s, 'start', meeting);
    }
    h.setTime(atHour(10)); const s = await session(); s.entity.x += 4; s.lastAcceptT -= 2000;
    const started = await command(s, 'start', meeting);
    assert.equal(started.progress.find(p => p.questId === meeting.id).status, 'active');
    accept(s); const opened = await command(s, 'choice', meeting), p = opened.progress.find(p => p.questId === meeting.id);
    assert.ok(p.choices.dialogue.nodeId);
    const optionId = p.choices.dialogueDefinition.nodes.find(n => n.id === p.choices.dialogue.nodeId).options[0].id;
    s.v.pending = true; await rejected(s, 'choice', meeting, { optionId }); s.v.pending = false;
    h.setTime(atHour(2)); s.entity = { ...scheduled(khoa, h.app.nowMs()) }; accept(s); await rejected(s, 'choice', meeting, { optionId });
    h.setTime(atHour(10)); s.entity = { ...scheduled(khoa, h.app.nowMs()) }; accept(s); await command(s, 'choice', meeting, { optionId });
  });
  await t.test('1000 ms dwell needs accepted samples, clears on correction, distance, gaps and sleep', async () => {
    h.setTime(atHour(10)); const s = await session(), start = h.app.nowMs();
    await command(s, 'start', wait); await rejected(s, 'wait', wait);
    accept(s); h.setTime(start + 999); accept(s); await rejected(s, 'wait', wait);
    s.corrEpoch++; h.setTime(start + 1000); accept(s); await rejected(s, 'wait', wait);
    h.setTime(start + 1999); accept(s); await rejected(s, 'wait', wait);
    h.setTime(start + 2000); accept(s); assert.equal((await command(s, 'wait', wait)).progress.find(p => p.questId === wait.id).status, 'done');
    const second = await session(); await command(second, 'start', wait); accept(second);
    h.setTime(start + 4001); accept(second); await rejected(second, 'wait', wait);
    second.entity.x += 4.1; h.setTime(start + 5001); accept(second); second.entity = { ...scheduled(khoa, h.app.nowMs()) }; accept(second); await rejected(second, 'wait', wait);
    h.setTime(atHour(2)); second.entity = { ...scheduled(khoa, h.app.nowMs()) }; accept(second);
    h.setTime(atHour(10)); second.entity = { ...scheduled(khoa, h.app.nowMs()) }; accept(second); await rejected(second, 'wait', wait);
    h.setTime(atHour(10) + 1000); accept(second); await command(second, 'wait', wait);
  });
  await t.test('sleeping carried.from contributes distance at 17.6 m/s while meeting stays closed', async () => {
    h.setTime(atHour(2)); const s = await session(), at = h.app.nowMs(), from = scheduled(khoa, at), to = world.resolveTarget({ landmarkId: 'postoffice' });
    const bound = Math.hypot(from.x - to.x, from.z - to.z) / 17.6 * 1000; assert.ok(bound > 1000);
    await store.saveProgress(s.accountId, { questId: deliver.id, version: deliver.version, status: 'active', stepId: 'step1', counters: {}, eventIds: [],
      choices: { definition: deliver, carried: { id: 'nx42.item', questId: deliver.id, from: { npcId: khoa }, at } } });
    s.entity = { x: to.x, z: to.z }; accept(s);
    for (let elapsed = 1000; elapsed < bound - 1; elapsed += 1000) { h.setTime(at + elapsed); accept(s); }
    h.setTime(at + bound - 1); accept(s); await rejected(s, 'deliver', deliver);
    h.setTime(at + Math.ceil(bound)); accept(s);
    assert.equal(world.resolveTarget({ npcId: khoa }), null);
    assert.equal((await command(s, 'deliver', deliver)).progress.find(p => p.questId === deliver.id).status, 'done');
  });
  await t.test('projection engine catalog version stays stable; sleeping canonical side givers are hidden by proximity', async () => {
    h.setTime(atHour(10)); const s = await session(); accept(s);
    const before = await engine.catalog(s.accountId, context(s)); assert.ok(before.quests.some(q => q.id === side.id));
    const rows = h.app.get('quest3Content').npcs.npcs; await registerWorld(h.app);
    assert.equal(h.app.get('quest3Content').npcs.npcs, rows);
    assert.equal(engine.reload(h.app.get('quest3Content')), before.version);
    h.setTime(atHour(2)); s.entity = { ...scheduled(khoa, h.app.nowMs()) }; accept(s);
    assert.equal(world.supportsQuest(side), true);
    const after = await engine.catalog(s.accountId, context(s)); assert.equal(after.version, before.version);
    assert.ok(!after.quests.some(q => q.id === side.id));
  });
});

test('register source loads once, closes load/conversion failures and never reads with v2 off', async () => {
  for (const mode of ['once', 'missing-index', 'missing-shared-index', 'missing-profile', 'missing-anchors', 'missing-paths', 'invalid-profile', 'sleep-only', 'off']) {
    const result = await promisify(execFile)(process.execPath, ['--import', './tests/net/register.mjs', 'tests/v2/fixtures/nx42/registration_probe.mjs', mode], { timeout: 30000 });
    const resultData = JSON.parse(result.stdout.trim()); assert.equal(resultData.ok, true, mode);
  }
});

test('canonical meeting closes at open water/outside play disc and cannot use a supplied server snapshot', () => {
  for (const id of ['lake', 'catba']) {
    const changed = structuredClone(source), anchor = changed.anchors.points[changed.anchors.npcs[khoa].blocks[2].dry];
    [anchor.x, anchor.z] = LM[id];
    const raw = npcStateAt(changed.records.at(-1), changed.anchors, changed.paths, time(atHour(10)));
    assert.notEqual(raw.ok, false); assert.ok(!inPlayDisc(raw.x, raw.z) || !landOk(raw.x, raw.z));
    assert.equal(worldAt(atHour(10), converted, changed).resolveTarget({ npcId: khoa }), null);
  }
  const at = atHour(2), snapshot = { status: 'ready', records: source.records, states: source.records.map(r => scheduled(r.id, atHour(10))) };
  assert.equal(worldAt(at, converted, { ...source, snapshot }).resolveTarget({ npcId: khoa }), null, 'server uses its schedule even if a snapshot is passed');
});

function client(t, { q = quest('view', [{ kind: 'wait' }]), solo, qnet, at = atHour(10) } = {}) {
  const previous = globalThis.document, doc = createDom(); globalThis.document = doc;
  t.after(() => { globalThis.document = previous; });
  const host = doc.createElement('div'); doc.body.append(host);
  let rows = [], language = 'vi', snapshots = 0, subscriptions = 0, disposals = 0, current = null;
  const ctx = { signs: quest3PublicPoints().map(lm => ({ lm })), quest3Content: structuredClone(converted), dayNight: { hours: 2 }, pState: { pos: { ...scheduled(khoa, at) } } };
  const service = () => ({ snapshot() { snapshots++; return current; }, subscribe() { subscriptions++; throw Error('story must not subscribe to NPC80'); }, dispose() { disposals++; } });
  const view = createV2StoryView({ ctx, host, solo, qnet, catalog: () => [q], progress: () => rows,
    origin: () => ({ v2State: () => ({}), advanceFacts() {} }), receive: () => view.render(), refresh: () => view.render(), lang: () => language });
  const measure = async (fn, expected = 1) => { const before = snapshots; await fn(); assert.equal(snapshots - before, expected, 'one shared snapshot per operation'); };
  return { ctx, view, measure, setProgress: p => { rows = p; }, language: value => { language = value; },
    setSnapshot: s => { current = s; }, attach: () => { ctx.npc80 = service(); },
    ready(ms = at) { current = { status: 'ready', relationshipStatus: 'loading', records: source.records, states: source.records.map(r => scheduled(r.id, ms)) }; },
    counters: () => ({ snapshots, subscriptions, disposals }),
    control: label => view.element.querySelectorAll('button').find(b => b.textContent === label),
    close: () => view.destroy() };
}

test('client late/ready/asleep/unavailable/disposed/replaced snapshots recover on tick with one snapshot, no listeners', async t => {
  const h = client(t, { solo: { startQuest: () => ({ ok: true }) } }); t.after(h.close);
  h.view.show('nx42.view');
  assert.equal(h.control('Bắt đầu cảnh').disabled, true);
  assert.match(h.view.element.textContent, /Chưa có thông tin chỗ hẹn/);
  h.setSnapshot({ status: 'loading' }); h.attach();
  await h.measure(h.view.tick); assert.match(h.view.element.textContent, /Đang tải thông tin/);
  h.ready(); await h.measure(h.view.tick);
  assert.equal(h.control('Bắt đầu cảnh').disabled, false, 'canonical snapshot ignores legacy hour and relationshipStatus');
  const oldButton = h.control('Bắt đầu cảnh'); await h.measure(h.view.tick); assert.equal(h.control('Bắt đầu cảnh'), oldButton, 'same availability does not render again');
  h.ctx.pState.pos.x += 4.0001; await h.measure(h.view.tick); assert.equal(h.control('Bắt đầu cảnh').disabled, true);
  h.ctx.pState.pos = { ...scheduled(khoa, atHour(10)) }; await h.measure(h.view.tick); assert.equal(h.control('Bắt đầu cảnh').disabled, false);
  h.ready(atHour(2)); await h.measure(h.view.tick); assert.equal(h.control('Bắt đầu cảnh').disabled, true); assert.match(h.view.element.textContent, /đang ngủ/);
  assert.doesNotMatch(h.view.element.textContent, /bản hiện tại/);
  h.language('en'); await h.measure(h.view.render); assert.match(h.view.element.textContent, /asleep/); assert.doesNotMatch(h.view.element.textContent, /not available in this build/);
  for (const status of ['disposed', 'unavailable', 'ready']) {
    h.setSnapshot({ status, records: source.records, states: [] }); await h.measure(h.view.tick);
    assert.equal(h.control('Start scene').disabled, true); assert.match(h.view.element.textContent, /information is unavailable/);
  }
  h.setSnapshot({ status: 'loading' }); await h.measure(h.view.tick); assert.match(h.view.element.textContent, /Loading meeting information/);
  h.ready();
  const oldService = h.ctx.npc80; oldService.snapshot = () => { throw Error('replaced service used'); }; h.attach();
  await h.measure(h.view.tick); assert.equal(h.control('Start scene').disabled, false);
  delete h.ctx.npc80; await h.measure(h.view.tick, 0); assert.equal(h.control('Start scene').disabled, true);
  h.attach(); await h.measure(h.view.tick); assert.equal(h.control('Start scene').disabled, false);
  await h.measure(() => h.control('Start scene').onclick());
  h.view.hide(); await h.measure(h.view.tick, 0); h.view.destroy(); await h.measure(h.view.tick, 0);
  assert.equal(h.counters().subscriptions, 0); assert.equal(h.counters().disposals, 0);
});

test('client dwell clears when source sleeps or disappears, and canonical npcOpen gates dialogue controls', async t => {
  let at = atHour(10); t.mock.method(Date, 'now', () => at);
  const q = quest('viewwait', [{ kind: 'wait' }]), h = client(t, { q }); t.after(h.close);
  h.attach(); h.ready(at); h.setProgress([{ questId: q.id, status: 'active', stepId: q.steps[0].id, choices: { definition: q } }]);
  await h.measure(() => h.view.show(q.id)); const action = () => h.control(words.vi);
  assert.equal(action().disabled, true);
  at += 999; await h.measure(h.view.tick); assert.equal(action().disabled, true);
  at++; await h.measure(h.view.tick); assert.equal(action().disabled, false);
  h.ready(atHour(2)); await h.measure(h.view.tick); assert.equal(action().disabled, true);
  h.ready(at); await h.measure(h.view.tick); assert.equal(action().disabled, true, 'wake starts a new dwell');
  at += 1000; await h.measure(h.view.tick); assert.equal(action().disabled, false);
  h.setSnapshot({ status: 'disposed' }); await h.measure(h.view.tick); h.ready(at); await h.measure(h.view.tick); assert.equal(action().disabled, true);
  at += 1000; await h.measure(h.view.tick); assert.equal(action().disabled, false);
  const dialogue = { entry: 'entry', nodes: [{ id: 'entry', text: words, options: [{ id: 'next', text: { vi: 'Lựa chọn thử', en: 'Test choice' } }] }] };
  h.setProgress([{ questId: q.id, status: 'active', stepId: q.steps[0].id, choices: { definition: q, dialogueDefinition: dialogue, dialogue: { stepId: q.steps[0].id, nodeId: 'entry', target: { npcId: khoa } } } }]);
  await h.measure(h.view.render); assert.equal(h.control('Lựa chọn thử').disabled, false);
  h.ready(atHour(2)); await h.measure(h.view.tick); assert.equal(h.control('Lựa chọn thử').disabled, true); assert.match(h.view.element.textContent, /đang ngủ/);
});

test('client uses real solo carry position despite sleeping giver at the 17.6 m/s bound', async t => {
  let at = Math.floor(atHour(23)) - 1100; t.mock.method(Date, 'now', () => at);
  const data = new Map(), q = quest('solocarry', [{ kind: 'collect', target: { npcId: khoa } }, { kind: 'deliver', target: { landmarkId: 'postoffice' } }]);
  const solo = createQuest3Solo({ now: () => at, storage: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } });
  const h = client(t, { q, solo, at }); t.after(h.close); h.attach(); h.ready(at);
  const sync = () => h.setProgress(Object.values(solo.state.quests));
  await h.measure(() => h.view.show(q.id)); assert.equal(h.control('Bắt đầu cảnh').disabled, false);
  await h.measure(() => h.control('Bắt đầu cảnh').onclick()); sync(); await h.measure(h.view.render);
  assert.equal(h.control(words.vi).disabled, true);
  at += 1000; h.ready(at); await h.measure(h.view.tick); assert.equal(h.control(words.vi).disabled, false);
  await h.measure(() => h.control(words.vi).onclick()); sync(); await h.measure(h.view.render);
  const pickup = Object.values(solo.state.quests)[0]; assert.equal(pickup.stepId, 'step1'); assert.ok(pickup.choices.carried);
  const carriedAt = pickup.choices.carried.at, to = h.ctx.signs.find(s => s.lm.id === 'postoffice').lm;
  at = Math.floor(atHour(23)) + 1000; h.ready(at); h.ctx.pState.pos = { x: to.x, z: to.z }; await h.measure(h.view.tick);
  at += 1000; h.ready(at); await h.measure(h.view.tick); assert.equal(h.control(words.vi).disabled, false, 'destination is awake/available');
  await h.measure(() => h.control(words.vi).onclick());
  assert.equal(Object.values(solo.state.quests)[0].status, 'active', 'early carry remains active');
  assert.match(h.view.element.textContent, /Chưa thể tiếp tục/);
  const from = scheduled(khoa, atHour(23) + 10000), bound = Math.hypot(from.x - to.x, from.z - to.z) / 17.6 * 1000;
  at = Math.ceil(carriedAt + bound); assert.ok(at > atHour(23) + 2000); h.ready(at);
  assert.equal(scheduled(khoa, at).talkable, false);
  await h.measure(h.view.tick); await h.measure(() => h.control(words.vi).onclick());
  assert.equal(Object.values(solo.state.quests)[0].status, 'done');
});

test('client qnet preserves start/choice intents and legacy hours/points stay independent of NPC80', async t => {
  const calls = [], q = quest('netview', [{ kind: 'wait' }]);
  const h = client(t, { q, qnet: { intent: async payload => { h.view.render(); calls.push(payload); return { ok: true, data: {} }; }, catalog: async () => { h.view.render(); return { ok: true, data: { quests: [q] } }; } } });
  t.after(h.close); h.attach(); h.ready(); await h.measure(() => h.view.show(q.id));
  await h.measure(() => h.control('Bắt đầu cảnh').onclick()); assert.deepEqual(calls, [{ kind: 'start', targetId: q.id }]);
  h.ready(atHour(2)); await h.measure(h.view.tick); await h.measure(() => h.control('Bắt đầu cảnh').onclick(), 0); assert.equal(calls.length, 1);
  const d = { nodes: [{ id: 'entry', text: words, options: [{ id: 'nx42.next', text: { vi: 'Lựa chọn thử', en: 'Test choice' } }] }] };
  h.setProgress([{ questId: q.id, status: 'active', stepId: q.steps[0].id, choices: { definition: q, dialogueDefinition: d, dialogue: { stepId: q.steps[0].id, nodeId: 'entry', target: { npcId: khoa } } } }]);
  h.ready(); await h.measure(h.view.render); await h.measure(() => h.control('Lựa chọn thử').onclick());
  assert.deepEqual(calls[1], { kind: 'choice', targetId: q.id, optionId: 'nx42.next' });
});

test('legacy meeting schedule and point do not depend on NPC80 ready status', async t => {
  const q = quest('legacyview', [{ kind: 'wait' }], { giver: { npcId: 'man_ga' } }), h = client(t, { q }); t.after(h.close);
  const row = converted.npcs.npcs.find(r => r.id === q.giver.npcId), [a, b] = (row.hourRanges ?? [row.hours])[0];
  h.ctx.dayNight.hours = a < b ? (a + b) / 2 : a;
  h.ctx.pState.pos = { ...worldAt(atHour(10)).resolveTarget(q.giver) };
  h.attach(); h.setSnapshot({ status: 'disposed' }); await h.measure(() => h.view.show(q.id));
  assert.equal(h.control('Bắt đầu cảnh').disabled, false);
  h.ctx.dayNight.hours = b % 24; await h.measure(h.view.tick); assert.equal(h.control('Bắt đầu cảnh').disabled, true);
  assert.doesNotMatch(h.view.element.textContent, /thông tin chỗ hẹn|đang ngủ/);
});

test('accepted STATE resolves each distinct canonical dwell target once per call, with no cross-call position cache; photo stays fallback only', () => {
  let at = atHour(6.25), raining = false; const calls = [], kinds = ['collect', 'deliver', 'photo', 'wait', 'goto'];
  const q = quest('branches', [{ kind: 'wait', target: { npcId: khoa }, anyOf: kinds.map((kind, i) => ({ id: 'branch' + i, text: words, kind, target: { npcId: khoa, radiusM: 4 } })) }]);
  const world = createQuest3World({ content: withQuests(q), points: quest3PublicPoints(), now: () => at, npcTargets: { ...source, clockReady: () => true, raining: ms => { calls.push(ms); return raining; } } });
  const s = { accountId: 'nx42-state', corrEpoch: 0, v: {}, lastAcceptT: at, entity: { ...scheduled(khoa, at) } };
  world.eventsForState(s); assert.deepEqual(calls, [at]);
  at += 1000; s.lastAcceptT = at; s.entity = { ...scheduled(khoa, at) }; world.eventsForState(s); assert.deepEqual(calls, [at - 1000, at]);
  const progress = { status: 'active', stepId: q.steps[0].id }, action = { kind: 'photo', target: { npcId: khoa }, branch: q.steps[0] };
  assert.equal(world.perform(s, { targetId: q.id }, { quest: q, progress, action }), null);
  assert.equal(world.perform(s, { targetId: q.id }, { quest: q, progress, action: { ...action, photoFallback: true } }).storyVerified, true);
  raining = true; const wet = world.resolveTarget({ npcId: khoa }); assert.equal(wet.x, scheduled(khoa, at, true).x);
  at = atHour(2); s.lastAcceptT = at; world.eventsForState(s); assert.equal(world.perform(s, { targetId: q.id }, { quest: q, progress, action: { ...action, photoFallback: true } }), null);
});
