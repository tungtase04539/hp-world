import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { readStoryFacts, createOrigin, loadOriginTables, registerOrigin } from '../src/game/origin.js';
import { loadV2StoryContent, createQuest3World, quest3PublicPoints, register as registerWorld } from '../src/game/quest3_world.js';
import { createQuest3Engine, loadQuest3Content, questCycle } from '../src/game/quest3_engine.js';
import { createQuest3Store } from '../src/game/quest3_store.js';
import { register as registerQuestApi } from '../src/api/quest3.js';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { createServices } from '../src/app.js';
import { createRouter } from '../src/http/router.js';
import { createV2Bus } from '../src/game/v2/bus.js';
import { chapterGates } from '../../js/shared/v2/story/gates.js';
import { v2StoryFlags } from '../../js/shared/v2/story/flags.js';
import { shiftPay, dailyCap, rankOf } from '../../js/shared/v2/econ.js';
import { LEGACY_MAPS } from '../../js/shared/v2/ids.js';
import { validateBusEvent } from '../../js/shared/v2/bus_events.js';

const tables = await loadOriginTables(), base = await loadQuest3Content(), converted = await loadV2StoryContent(base);
const epoch = Date.UTC(2026, 10, 5, 17, 18);
const ctx = { canPlay: true, age: 18, gameHour: 10, position: { x: 0, z: 0 } };
const resolveTarget = target => target ? { x: 0, z: 0, reachable: true } : null;
const emptyFacts = () => ({ origin: null, chaptersDone: [], ranks: {}, relLevels: null, qualityShifts: null, owns: null, reputation: null, shopLevel: null });
const account = async db => (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
const text = { vi: 'Dữ kiện kiểm thử', en: 'Test fact' };
function quest(id, steps, v2 = { source: 'G13b', chapter: 'ch2' }, extra = {}) {
  return { id, version: 1, kind: 'main', status: 'live', phase: 'personal', title: text, summary: text,
    giver: { npcId: 'man_ga' }, requires: {}, repeat: { mode: 'once' }, steps: steps.map((step, i) => ({ id: `test.step${i}`, text, ...step })),
    rewards: {}, ...(v2 ? { v2 } : {}), ...extra };
}
function only(...quests) {
  const content = structuredClone(converted);
  for (const key of ['main', 'side', 'daily', 'weekly', 'season', 'collections', 'jobs']) if (content[key]?.quests) content[key].quests = [];
  for (const q of quests) content[q.kind === 'daily' ? 'daily' : 'main'].quests.push(q);
  return content;
}
async function setup(t, opts = {}) {
  const raw = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => raw.close()); await migrate(raw);
  let depth = 0, rejectWrite = false;
  const db = { ...raw, async tx(fn) {
    depth++;
    try { return await raw.tx(async q => {
      let wrote = false;
      const mark = sql => { if (/INSERT INTO quest_progress|UPDATE quest_progress/.test(sql)) wrote = true; };
      const scoped = { ...q, query(sql, params) { mark(sql); return q.query(sql, params); }, one(sql, params) { mark(sql); return q.one(sql, params); } };
      const result = await fn(scoped);
      if (rejectWrite && wrote) { rejectWrite = false; throw Error('g18_forced_rollback'); }
      return result;
    }); } finally { depth--; }
  } };
  const bus = createV2Bus(), store = createQuest3Store(db);
  const engine = createQuest3Engine({ db, store, content: opts.content ?? converted, config: { enabled: true, intentRate: 1000, ...opts.config },
    now: opts.now ?? (() => epoch), resolveTarget, storyBus: bus, ...(opts.readFacts ? { readFacts: opts.readFacts } : {}) });
  t.after(() => engine.close());
  let reqId = 0;
  async function command(id, kind, targetId, extra = {}, context = ctx) {
    const s = await engine.state(id, context);
    return engine.command(id, { reqId: ++reqId, kind, targetId, sessionRevision: s.revision, ...extra }, context);
  }
  return { db, store, engine, bus, command, depth: () => depth, rejectNextWrite: () => { rejectWrite = true; } };
}
async function eventually(fn) {
  for (let i = 0; i < 150; i++) { if (await fn()) return; await new Promise(resolve => setTimeout(resolve, 10)); }
  assert.fail('bus observation did not commit');
}

test('G18 converted catalog: six origin first scenes, canonical choice only, legacy catalog retained and supportsQuest fails closed', async t => {
  const { db, engine } = await setup(t);
  const origin = createOrigin({ db, tables, now: () => epoch });
  const originalHash = createHash('sha256').update(JSON.stringify(base)).digest('hex');
  assert.equal(converted.main.quests.filter(q => q.v2).length + converted.side.quests.filter(q => q.v2).length + converted.daily.quests.filter(q => q.v2).length, 227);
  assert.equal(createHash('sha256').update(JSON.stringify(base)).digest('hex'), originalHash);
  for (const row of tables.origins.rows) {
    const id = await account(db);
    await origin.choose(id, { origin: row.id, reqId: 0 }, ctx);
    const catalog = await engine.catalog(id, ctx);
    assert.deepEqual(catalog.quests.filter(q => /^v2story\.ch0_.*\.s01$/.test(q.id)).map(q => q.id), [`v2story.ch0_${row.id}.s01`]);
    assert.ok(catalog.quests.some(q => q.id === 'story.1.1'));
    assert.ok(!catalog.quests.some(q => q.id.startsWith('daily.')));
  }
  const id = await account(db);
  assert.ok(!(await engine.catalog(id, { ...ctx, v2Origin: 'tai_xe', v2Gates: { ch0_tai_xe: true } })).quests.some(q => q.id.startsWith('v2story.ch0_')));
  const world = createQuest3World({ content: converted, points: quest3PublicPoints() });
  const fact = quest('v2story.test.support', [{ kind: 'job', fact: { anyJob: true } }, { kind: 'own', fact: { what: 'room' } }]);
  assert.equal(world.supportsQuest(fact), true);
  assert.equal(createQuest3World({ content: base, points: quest3PublicPoints() }).supportsQuest(fact), false);
  assert.equal(world.supportsQuest(quest('v2story.test.consume', [{ kind: 'consume', target: { landmarkId: 'opera', radiusM: 4 } }])), false);
  assert.equal(world.supportsQuest(converted.main.quests.find(q => q.id === 'v2story.ch0_sinh_vien.s01')), false); // Khoa has no point.
});

test('G18 snapshot reads gates inside its transaction, all chapter alternatives and unknown facts stay closed', async t => {
  let facts = emptyFacts(), reads = 0;
  const { db, engine } = await setup(t, { readFacts: async (q, id) => { reads++; assert.notEqual(q, db); assert.ok(await q.one('SELECT id FROM accounts WHERE id=$1', [id])); return facts; } });
  const id = await account(db);
  let s = await engine.state(id, ctx);
  for (const chapter of ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6']) assert.equal(s.v2Gates[chapter], false);
  assert.ok(Object.isFrozen(s.v2Facts));
  facts = { ...emptyFacts(), origin: 'tai_xe', chaptersDone: ['ch0_tai_xe'], ranks: { giao_hang: 'tho', phu_bep: 'tho' },
    relLevels: { 'npc.n01_bac_an': 'quen', 'npc.n02_chi_thao': 'than', 'npc.n03_bac_truc': 'tri_ky' }, qualityShifts: 10 };
  s = await engine.state(id, ctx);
  assert.deepEqual(s.v2Gates, chapterGates(converted.v2.chapters, converted.v2.sides, facts, tables));
  for (const chapter of ['ch1', 'ch2', 'ch3', 'ch4']) assert.equal(s.v2Gates[chapter], true);
  assert.equal(s.v2Gates.ch5, false); assert.equal(s.v2Gates.ch6, false);
  facts = { ...facts, ranks: { giao_hang: 'tho_ca' }, owns: { cart: true }, reputation: 1000, shopLevel: 2 };
  s = await engine.state(id, ctx);
  assert.equal(s.v2Gates.ch5, true); assert.equal(s.v2Gates.ch6, true);
  assert.ok(reads >= 3);
});

test('G18 real fact readers: legacy map/rank caps, claimed final scenes, null optional owners', async t => {
  const { db, store } = await setup(t);
  const id = await account(db);
  await db.query("INSERT INTO v2_account(account_id,origin) VALUES($1,'sinh_vien')", [id]);
  for (const [job, level] of [['shipper', 4], ['musician', 10], ['taxi', 10]]) await db.query('INSERT INTO job_levels(account_id,job_id,level) VALUES($1,$2,$3)', [id, job, level]);
  const final = converted.main.quests.find(q => q.id === 'v2story.ch0_sinh_vien.s03');
  await store.saveProgress(id, { questId: final.id, version: final.version, status: 'done', stepId: null, counters: {}, eventIds: [], choices: { definition: final } });
  let facts = await db.tx(q => readStoryFacts(q, id));
  assert.deepEqual(facts.chaptersDone, []);
  await store.claimQuest(id, final.id, { expectedRevision: 1 });
  facts = await db.tx(q => readStoryFacts(q, id));
  assert.deepEqual(facts.chaptersDone, ['ch0_sinh_vien']);
  for (const [job, level] of [['shipper', 4], ['musician', 10], ['taxi', 10]]) {
    const mapped = LEGACY_MAPS.jobs[job], row = tables.jobs.rows.find(row => row.id === mapped);
    assert.equal(facts.ranks[mapped], rankOf(level, { hasVenue: false, rankCap: row.rankCap }));
  }
  assert.equal(facts.ranks.nghe_si, 'tho'); assert.equal(facts.ranks.taxi, 'tho_ca');
  for (const key of ['relLevels', 'qualityShifts', 'owns', 'shopLevel']) assert.equal(facts[key], null);
  assert.equal(facts.reputation, 0);
  assert.ok(Object.isFrozen(facts)); assert.ok(Object.isFrozen(facts.ranks));
});

test('G18 state facts: verified targetless normalization, once-only progress and post-commit emission; rollback emits nothing', async t => {
  const q = quest('v2story.test.state', [{ kind: 'job_rank', fact: { anyJob: true, rank: 'tho' } }, { kind: 'own', fact: { what: 'room' } }]);
  let facts = { ...emptyFacts(), ranks: { giao_hang: 'tho' }, owns: { room: false } };
  const run = await setup(t, { content: only(q), readFacts: async () => facts });
  const { db, store, engine, bus, command } = run, id = await account(db), events = [];
  bus.on('v2.story.progress', payload => { assert.equal(run.depth(), 0); assert.equal(validateBusEvent('v2.story.progress', payload), true); events.push(payload); });
  await command(id, 'start', q.id);
  const origin = createOrigin({ db, tables, quest3: engine, authority: { context: async () => ctx }, now: () => epoch });
  await origin.advanceFacts(id);
  let p = (await store.getState(id)).progress[0];
  assert.equal(p.stepId, 'test.step1'); assert.equal(p.revision, 2);
  assert.deepEqual(p.eventIds, [`fact:${q.id}:test.step0:once`]);
  await origin.advanceFacts(id);
  assert.equal((await store.getState(id)).progress[0].revision, 2); assert.equal(events.length, 1);
  await assert.rejects(engine.observe(id, { eventId: 'unverified', accountId: id, serverAt: epoch, kind: 'own', fact: { what: 'room' } }, ctx), { code: 'not_eligible' });
  facts = { ...facts, owns: { room: true } };
  run.rejectNextWrite();
  await assert.rejects(origin.advanceFacts(id), /g18_forced_rollback/);
  assert.equal(events.length, 1); assert.equal((await store.getState(id)).progress[0].stepId, 'test.step1');
  await origin.advanceFacts(id);
  p = (await store.getState(id)).progress[0]; assert.equal(p.status, 'done'); assert.equal(events.length, 2);
  await origin.advanceFacts(id); assert.equal((await store.getState(id)).progress[0].revision, 3);
  await command(id, 'claim', q.id); assert.equal(events.length, 3);
  assert.deepEqual(events.map(event => event.stepId), ['test.step0', 'test.step1', 'test.step1']);
});

test('G18 bus subscribers: late binding once, valid shifts/jobs, confirmed Sổ and purchases; receipt replays never count twice', async t => {
  const q = quest('v2story.test.bus', [{ kind: 'job', fact: { jobIds: ['giao_hang'], rank: 'tho' }, count: 2 },
    { kind: 'v2_bus', fact: { bus: 'v2.so.confirmed', category: 'dia_danh' } }, { kind: 'buy', fact: { what: 'test.item' } }]);
  const { db, engine, store, bus, command } = await setup(t, { content: only(q), readFacts: async () => ({ ...emptyFacts(), ranks: { giao_hang: 'tho' } }) });
  const id = await account(db), stops = [], timers = [];
  await command(id, 'start', q.id);
  const app = { ...createServices(), db, config: { v2: { enabled: true } }, http: { get() {}, post() {} }, nowMs: () => epoch,
    timers: { after(ms, fn) { const row = { ms, fn }; timers.push(row); return () => { row.cancelled = true; }; }, every() { return () => {}; } }, onStop: fn => stops.push(fn) };
  app.provide('quest3', engine); app.provide('quest3Authority', { context: async () => ctx });
  await registerOrigin(app); app.provide('v2bus', bus);
  await timers[0].fn(); // G0 registers after quest3_world; startup retry sees it.
  assert.equal(bus.size(), 5);
  await app.get('v2origin').state(id); assert.equal(bus.size(), 5);
  const first = { accountId: id, offerId: 'one', jobId: 'shipper', amount: 100, xp: 1 };
  bus.emit('v2.legacy.jobs3.shift_paid', first); bus.emit('v2.legacy.jobs3.shift_paid', first);
  await eventually(async () => (await store.getState(id)).progress[0].counters['test.step0'] === 1);
  await engine.flush(id);
  assert.equal((await store.getState(id)).progress[0].stepId, 'test.step0');
  const invalid = { accountId: id, shiftId: 'two', jobId: 'giao_hang', quality: 1, valid: false, amount: 100 };
  assert.equal(bus.emit('v2.shift.done', invalid), true);
  await app.get('v2origin').consumeEvent('v2.shift.done', invalid);
  assert.equal((await store.getState(id)).progress[0].stepId, 'test.step0');
  await app.get('v2origin').consumeEvent('v2.shift.done', { ...invalid, valid: true });
  assert.equal((await store.getState(id)).progress[0].stepId, 'test.step1');
  await app.get('v2origin').consumeEvent('v2.so.seen', { accountId: id, entryId: 'so.landmarks.test' });
  assert.equal((await store.getState(id)).progress[0].stepId, 'test.step1');
  bus.emit('v2.so.confirmed', { accountId: id, entryId: 'so.landmarks.test' });
  await eventually(async () => (await store.getState(id)).progress[0].stepId === 'test.step2');
  const purchase = { accountId: id, itemId: 'test.item', amount: 100, requestId: 'purchase.one' };
  await app.get('v2origin').consumeEvent('v2.legacy.economy.purchase', purchase);
  let p = (await store.getState(id)).progress[0]; assert.equal(p.status, 'done'); assert.equal(p.eventIds.length, 4);
  await app.get('v2origin').consumeEvent('v2.legacy.economy.purchase', purchase);
  assert.deepEqual((await store.getState(id)).progress[0], p);
  for (const stop of stops) stop(); assert.equal(bus.size(), 0);
});

test('G18 choices: pinned segments, exclusive flags before conditional traversal and durable pending option effects', async t => {
  const q = quest('v2story.test.choice', [{ kind: 'choice', dialogueId: 'v2d.test.choice' }], { source: 'G13b', chapter: 'ch1', effects: {
    'test.option': [{ kind: 'flag', id: 'f_ch1_xe_rieng' }, { kind: 'rel', npc: 'n08_minh', delta: 10 }] } });
  const content = only(q);
  content.dialogues.dialogues.push({ id: 'v2d.test.choice', version: 1, entry: 'test.entry', nodes: [
    { id: 'test.entry', text, options: [{ id: 'test.option', text, effect: { type: 'setLocalFlag', value: 'f_ch1_xe_rieng' }, next: 'test.hidden' }] },
    { id: 'test.hidden', text, when: { localFlag: 'f_ch1_chu_dong' }, options: [{ id: 'test.hidden.next', text, next: 'test.end' }] },
    { id: 'test.end', text, options: [{ id: 'test.end.next', text }] },
  ] });
  const { db, store, engine, command, bus } = await setup(t, { content, readFacts: async () => emptyFacts() });
  const id = await account(db), previous = quest('v2story.test.previous', [{ kind: 'wait' }]);
  await store.saveProgress(id, { questId: previous.id, version: 1, status: 'done', stepId: null, counters: {}, eventIds: [], choices: { definition: previous, flags: { f_ch1_chu_dong: true } } });
  await store.claimQuest(id, previous.id, { expectedRevision: 1 });
  let number = 0, emissions = 0;
  bus.on('v2.story.progress', () => emissions++);
  const context = { ...ctx, perform: async () => ({ accountId: id, eventId: `proof:${++number}`, serverAt: epoch, storyVerified: true }) };
  await command(id, 'start', q.id);
  let s = await command(id, 'choice', q.id, {}, context);
  let p = s.progress.find(p => p.questId === q.id);
  assert.ok(p.choices.dialogueDefinitions['v2d.test.choice']);
  // Reloaded prose cannot replace this account's pinned dialogue.
  const nextContent = structuredClone(content); nextContent.dialogues.dialogues.at(-1).nodes[0].text = { vi: 'Đã đổi', en: 'Changed' };
  engine.reload(nextContent);
  s = await command(id, 'choice', q.id, { optionId: 'test.option' }, context);
  p = s.progress.find(p => p.questId === q.id);
  assert.equal(p.choices.dialogue.nodeId, 'test.end');
  assert.equal(p.choices.flags.f_ch1_chu_dong, false); assert.equal(p.choices.flags.f_ch1_xe_rieng, true);
  assert.equal(p.choices.v2Effects.length, 1); assert.equal(p.choices.v2Effects[0].status, 'pending');
  assert.deepEqual(p.choices.dialogueDefinitions['v2d.test.choice'].nodes[0].text, text);
  s = await command(id, 'choice', q.id, { optionId: 'test.end.next' }, context);
  assert.equal(s.progress.find(p => p.questId === q.id).status, 'done');
  assert.equal(emissions, 1);
  assert.equal(s.v2Flags.f_ch1_xe_rieng, true); assert.equal(s.v2Flags.f_ch1_chu_dong, false);
  assert.deepEqual(s.v2Flags, v2StoryFlags([{ ...s.progress.find(p => p.questId === previous.id) }, s.progress.find(p => p.questId === q.id)]));
});

test('G18 việc phố: G0 pay for every rank, VN-day mixed wage cap, age cap, pending rel and idempotent claim', async t => {
  const q = quest('v2vp.test.pay', [{ kind: 'wait' }], { source: 'G13c', task: 'test.pay', pay: { payMinutes: 6, rel: 10, giver: 'n08_minh', jobId: 'giao_hang' } }, { kind: 'daily', repeat: { mode: 'daily' } });
  const ranks = new Map(), now = Date.UTC(2026, 10, 7, 8);
  const { db, store, engine, bus } = await setup(t, { content: only(q), now: () => now, readFacts: async (_q, id) => ({ ...emptyFacts(), ranks: ranks.has(id) ? { giao_hang: ranks.get(id) } : {} }) });
  const examples = [], emitted = [];
  bus.on('v2.story.progress', payload => emitted.push(payload));
  for (const [rank, ageHours, earnedToday] of [['hoc_viec', 1, 0], ['tho', 1, 0], ['tho_ca', 1, 0], ['chu', 1, 0], [null, 1, 0], ['tho', 1, 1700000], ['tho', 96, 1700000], ['tho_ca', 96, 3600000]]) {
    const id = await account(db); if (rank) ranks.set(id, rank);
    await db.query('UPDATE accounts SET created_at=$2 WHERE id=$1', [id, new Date(now - ageHours * 3600000)]);
    if (earnedToday) {
      const split = [Math.floor(earnedToday / 3), Math.floor(earnedToday / 3), earnedToday - 2 * Math.floor(earnedToday / 3)];
      for (const [i, source] of ['job_wage', 'job4_wage', 'quest'].entries()) {
        const key = source === 'quest' ? `quest:${id}:v2vp.other:2026-11-07` : `test:${id}:${i}`;
        await store.walletEntry(id, { key, source, amount: split[i] });
        await db.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1', [key, new Date(now)]);
      }
    }
    // Unrelated quest credits and yesterday's wages must not consume this cap.
    for (const [suffix, source, at] of [['quest', 'quest', now], ['old', 'job_wage', now - 86400000]]) {
      const key = `ignored:${id}:${suffix}`;
      await store.walletEntry(id, { key, source, amount: 1000000 });
      await db.query('UPDATE wallet_ledger SET created_at=$2 WHERE idempotency_key=$1', [key, new Date(at)]);
    }
    const cycle = questCycle(q, now);
    await store.saveProgress(id, { questId: q.id, version: q.version, status: 'done', stepId: null, counters: {}, choices: { definition: q }, eventIds: [] }, { cycle });
    const s = await engine.state(id, ctx), intent = { reqId: 1, kind: 'claim', targetId: q.id, sessionRevision: s.revision };
    const result = await engine.command(id, intent, ctx);
    assert.deepEqual(structuredClone(await engine.command(id, intent, ctx)), structuredClone(result));
    const expected = shiftPay(tables.economy, { rank: rank ?? 'hoc_viec', seconds: 360, quality: 1, minutesWorkedToday: 0, earnedToday, dailyCap: dailyCap(tables.economy, ageHours * 3600000) });
    const paid = (await db.query("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2", [id, `quest:${id}:${q.id}:${cycle}`])).rows;
    assert.deepEqual(paid, [{ amount: expected }]);
    const p = result.progress.find(p => p.questId === q.id);
    assert.deepEqual(p.choices.v2Effects, [{ key: 'pay', effects: [{ kind: 'rel', npc: 'n08_minh', delta: 10 }], status: 'pending' }]);
    assert.equal(p.status, 'claimed');
    examples.push({ rank: rank ?? 'unknown', ageHours, earnedToday, cap: dailyCap(tables.economy, ageHours * 3600000), money: expected });
  }
  assert.equal(emitted.length, examples.length);
  assert.equal(examples[5].money, Math.floor(examples[1].money / 2)); assert.equal(examples[6].money, examples[1].money);
  if (process.env.G18_EVIDENCE_DIR) fs.writeFileSync(path.join(process.env.G18_EVIDENCE_DIR, 'task_pay.json'), JSON.stringify(examples, null, 2));
});

test('G18 old daily offers stop under v2, active legacy quests finish and all daily tasks share the active cap', async t => {
  const old = quest('daily.test.legacy', [{ kind: 'emote' }], null, { kind: 'daily', repeat: { mode: 'daily' }, rewards: { money: 1500 } });
  const task = quest('v2vp.test.cap', [{ kind: 'own', fact: { what: 'room' } }], { source: 'G13c', task: 'test.cap' }, { kind: 'daily', repeat: { mode: 'daily' } });
  const other = { ...structuredClone(task), id: 'v2vp.test.cap2', v2: { source: 'G13c', task: 'test.cap2' } };
  const on = only(old, task, other), off = structuredClone(on); delete off.v2;
  const { db, engine, command } = await setup(t, { content: off, config: { dailyCount: 1 } });
  const id = await account(db); await command(id, 'start', old.id);
  engine.reload(on);
  assert.ok((await engine.catalog(id, ctx)).quests.some(q => q.id === old.id));
  await assert.rejects(command(id, 'start', task.id), { code: 'not_eligible' });
  const otherId = await account(db);
  assert.ok(!(await engine.catalog(otherId, ctx)).quests.some(q => q.id === old.id));
  await assert.rejects(command(otherId, 'start', old.id), { code: 'not_eligible' });
  await engine.observe(id, { eventId: 'legacy.emote', accountId: id, kind: 'emote', serverAt: epoch }, ctx);
  await command(id, 'claim', old.id);
  assert.equal((await db.one('SELECT balance FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1', [id])).balance, 1500);
  await command(id, 'start', task.id);
  await assert.rejects(command(id, 'start', other.id), { code: 'not_eligible' });
});

test('G18 flag off: base quest3Content SHA/catalog etag/version and zero origin routes, timers or subscribers', async t => {
  const db = await createDb({ driver: 'pglite', pgliteDir: 'memory' });
  t.after(() => db.close()); await migrate(db);
  const prior = process.env.V2_ENABLED;
  t.after(() => { if (prior === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = prior; });
  for (const value of [undefined, '0']) {
    if (value === undefined) delete process.env.V2_ENABLED; else process.env.V2_ENABLED = value;
    const stops = [], calls = [], bus = createV2Bus(), http = createRouter();
    const app = { ...createServices(), db, http, nowMs: () => epoch, config: { quest3: { enabled: true } }, onStop: fn => stops.push(fn),
      timers: { after() { calls.push('after'); }, every() { calls.push('every'); } } };
    app.provide('v2bus', bus);
    await registerWorld(app);
    app.provide('quest3Authority', { resolveTarget: (...args) => app.get('quest3World').resolveTarget(...args) });
    await registerQuestApi(app);
    assert.deepEqual(app.get('quest3Content'), base);
    const sha = createHash('sha256').update(JSON.stringify(app.get('quest3Content'))).digest('hex');
    assert.equal(sha, 'ef4e1c7d81532263d0fac0552db1ec70096391cd957e24f42bcf71904e81d0a8'); // independent /work/base capture
    const id = await account(db), catalog = await app.get('quest3').catalog(id, ctx);
    assert.equal(catalog.version, sha);
    assert.equal(catalog.etag, '"7d2296f65280475038b4e530a8310c9f5ad9cfc92687f9d87e2ef99cf9c2dee0"');
    assert.equal(app.has('v2origin'), false); assert.deepEqual(calls, []); assert.equal(bus.size(), 0);
    assert.deepEqual(http.routes, ['GET /v1/quest3/state', 'GET /v1/quest3/catalog', 'POST /v1/quest3/intent', 'POST /v1/quest3/ride']);
    for (const route of ['/v1/origin', '/v1/origin/choose']) {
      let status;
      await http.handle({ method: route.endsWith('choose') ? 'POST' : 'GET', path: route, headers: {} }, { send(code) { status = code; } });
      assert.equal(status, 404);
    }
    for (const stop of stops) await stop();
  }
});
