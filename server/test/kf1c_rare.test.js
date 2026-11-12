import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID, createHash} from 'node:crypto';
import {createDb} from '../src/db/db.js';
import {migrate, MIGRATIONS_DIR} from '../src/db/migrate.js';
import {createRareItems} from '../src/game/rare_items.js';
import {register} from '../src/game/v2/features/rare_items.js';
import {createSo, loadSoCatalog, soHttp} from '../src/game/so.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {loadV2Features} from '../src/game/v2/registry.js';
import {loadOriginStory, loadOriginTables} from '../src/game/origin.js';
import {createQuest3Store} from '../src/game/quest3_store.js';
import {createQuest3Engine, loadQuest3Content} from '../src/game/quest3_engine.js';
import {loadV2StoryContent} from '../src/game/quest3_world.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createBanhMiQuePlugin} from '../../js/shared/v2/jobs/food/banh_mi_que.js';
import {cranePlugin} from '../../js/shared/v2/jobs/port/crane.js';
import {createCraneCueProvider} from '../../js/shared/v2/jobs/port/crane_physics.js';
import {createRecorder} from '../../js/shared/v2/jobs/port/common.js';
import {createServices} from '../src/app.js';
import {createRouter} from '../src/http/router.js';
import {eraseAccount} from '../src/admin/erase.js';
import {nullLogger} from '../src/log.js';
import {rareItemsForEvidence, rareStorySources, rareLandmarkRows} from '../../js/shared/v2/collectibles/rare_items.js';
import {RARE_ITEM_IDS, RARE_ITEM_SOURCES} from '../../js/shared/v2/collectibles/ids.js';
import {convertSide} from '../../js/shared/v2/story/convert.js';
import {validateBusEvent} from '../../js/shared/v2/bus_events.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {streetScheduleForDay} from '../../js/shared/v2/world/street.js';
import {createSoloRareItems, createRareStoryStorage} from '../../js/v2/solo/rare_items.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createQuest3Solo} from '../../js/quest3_solo.js';
import {startRareItems} from '../../js/v2/rare_items.js';

const read = p => JSON.parse(fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8'));
const catalog = loadSoCatalog(), {sides} = await loadOriginStory();
const tables = {...await loadOriginTables(), sides, events: read('content/v2/events.json'), world_v2: read('content/v2/world_v2.json'),
  foods: read('content/v2/foods.json'), recipes: read('content/v2/recipes.json'), shops: read('content/v2/shops.json')};
const content = await loadV2StoryContent(await loadQuest3Content());
const plans = rareStorySources({sides, tables}), rows = rareLandmarkRows(catalog), keys = [...new Set(rows.map(r => r.progressKey))];
const jobIds = RARE_ITEM_IDS.filter(id => RARE_ITEM_SOURCES[id].how === 'job');
const eventId = RARE_ITEM_IDS.find(id => RARE_ITEM_SOURCES[id].how === 'event'), soId = RARE_ITEM_IDS.find(id => RARE_ITEM_SOURCES[id].how === 'so');
const rareTable = 'v2_kf1_rare_receipt', clone = x => structuredClone(x);
const boundary = (day, hour) => V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24;
const ctx = {canPlay: true, age: 18, gameHour: 10, position: {x: 0, z: 0}};
let db;
before(async () => { db = await createDb({driver: 'pglite', pgliteDir: 'memory'}); await migrate(db); });
after(async () => { await db?.close(); });
async function account(database = db, age = '18+') { return (await database.one("INSERT INTO accounts(age_band) VALUES($1) RETURNING id", [age])).id; }
function fixture(t, {hasSo = true, eligibility} = {}) {
  let depth = 0, rollback = false, at = Math.ceil(boundary(4, 8)), soAvailable = hasSo;
  const trace = [], events = [], factErrors = [], rawTx = db.tx.bind(db);
  const database = {...db, async tx(work) {
    try { return await rawTx(async q => {
      depth++;
      const observe = sql => trace.push(sql);
      const scoped = {...q, query(sql, p) { observe(sql); return q.query(sql, p); }, one(sql, p) { observe(sql); return q.one(sql, p); }};
      try {
        const result = await work(scoped);
        if (rollback) { rollback = false; throw Error('kf1c_rollback'); }
        return result;
      } finally { depth--; }
    }); } finally { /* rawTx has committed before the caller sees its result */ }
  }};
  const bus = createV2Bus();
  for (const kind of ['v2.so.confirmed', 'v2.rare.found']) bus.on(kind, payload => {
    if (depth !== 0) factErrors.push('fact before commit: ' + kind);
    if (!validateBusEvent(kind, payload)) factErrors.push('invalid fact: ' + kind);
    events.push({kind, payload});
  });
  t.after(() => assert.deepEqual(factErrors, [], 'bus isolates listener exceptions; check captured failures explicitly'));
  const so = createSo({db: database, catalog, now: () => at, bus});
  const options = {db: database, catalog, sides, tables, bus, now: () => at, eligibility, getSo: () => soAvailable ? so : null};
  const rare = createRareItems(options);
  t.after(() => rare.stop());
  return {db: database, so, rare, bus, trace, events, options, now: () => at, depth: () => depth,
    setTime: n => { at = n; }, rollback: () => { rollback = true; }, setSo: v => { soAvailable = v; }};
}
async function seedTask(id, jobId, {at = Math.ceil(boundary(4, 8)), valid = true, status = 'done', wage = 0} = {}) {
  const taskId = 'j4:' + randomUUID();
  await db.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,valid,wage,finished_at,expires_at,min_duration_s)
    VALUES($1,$2,$3,'hoc_viec','1','{}',$4,$5,$6,$7,$8,0)`, [id, taskId, jobId, status, valid, wage, at == null ? null : new Date(at), new Date(Math.ceil(boundary(50, 0)))]);
  return taskId;
}
async function putEvent({day = 4, start = 8, end = 11, started = Math.ceil(boundary(day, start)), ended = Math.ceil(boundary(day, end)), zone = 'K1', index = 0} = {}) {
  const id = zone.toLowerCase() + '.' + day + '.' + index;
  await db.query(`INSERT INTO v2_street_events(occurrence_key,area,type,game_day,start_hour,end_hour,started_at,ended_at)
    VALUES($1,$2,'cho_phien',$3,$4,$5,$6,$7) ON CONFLICT(occurrence_key) DO UPDATE SET started_at=$6,ended_at=$7`,
  [id, zone, day, start, end, started == null ? null : new Date(started), ended == null ? null : new Date(ended)]);
  return id;
}
async function receipts(id) { return (await db.query(`SELECT * FROM ${rareTable} WHERE account_id=$1 ORDER BY entry_id`, [id])).rows; }
async function seedStory(id, plan, {status = 'done', mutate} = {}) {
  const part = convertSide(sides.find(s => s.id === plan.sourceId), tables), q = clone(part.quests.at(-1));
  const choices = {definition: q, dialogueDefinitions: Object.fromEntries(part.dialogues.map(d => [d.id, clone(d)])),
    v2Effects: [{optionId: plan.optionId, effects: clone(q.v2.effects[plan.optionId]), status: 'pending'}]};
  mutate?.(choices, q);
  const store = createQuest3Store(db);
  await store.saveProgress(id, {questId: q.id, version: q.version, status: status === 'claimed' ? 'done' : status,
    stepId: status === 'active' ? q.steps.at(-1).id : null, counters: {}, eventIds: [], choices});
  if (status === 'claimed') await store.claimQuest(id, q.id, {expectedRevision: 1});
  return q;
}
async function claimFinal(f, id, plan, engine, store) {
  const part = convertSide(sides.find(s => s.id === plan.sourceId), tables), q = part.quests.at(-1);
  for (const previous of part.quests.slice(0, -1)) {
    await store.saveProgress(id, {questId: previous.id, version: previous.version, status: 'done', stepId: null,
      counters: {}, eventIds: [], choices: {definition: previous}});
    await store.claimQuest(id, previous.id, {expectedRevision: 1});
  }
  await seedStory(id, plan, {status: 'done'});
  let reqId = 0;
  const context = {...ctx, npcOpen: () => true, perform: async () => ({accountId: id, eventId: 'proof:' + (++reqId), serverAt: f.now(), storyVerified: true})};
  const command = async (kind, optionId) => {
    const state = await engine.state(id, context);
    return engine.command(id, {reqId: ++reqId, kind, targetId: q.id, sessionRevision: state.revision, ...(optionId ? {optionId} : {})}, context);
  };
  await command('claim');
  assert.equal((await db.one('SELECT status FROM quest_progress WHERE account_id=$1 AND quest_id=$2', [id, q.id])).status, 'claimed');
  return q;
}
async function sourceSnapshot(id) {
  const result = {};
  for (const table of ['quest_progress', 'v2_jobs4_task', 'v2_job_xp', 'wallet_ledger', 'account_entitlements', 'life2_items'])
    result[table] = (await db.query(`SELECT to_jsonb(t) AS row FROM ${table} t WHERE account_id=$1 ORDER BY to_jsonb(t)::text`, [id])).rows;
  return result;
}

test('KF1c all 30 durable sources use real converter/final claims and G16 with callbacks before producer facts', async t => {
  const f = fixture(t), id = await account();
  const store = createQuest3Store(f.db), engine = createQuest3Engine({db: f.db, store, content, config: {enabled: true, intentRate: 10000},
    now: f.now, resolveTarget: () => ({x: 0, z: 0, reachable: true}), storyBus: f.bus});
  t.after(() => engine.close());
  const expected = [];
  for (const plan of plans) await t.test(plan.entryId + ' online final claim', async () => {
    await claimFinal(f, id, plan, engine, store); expected.push(plan.entryId);
    const before = await sourceSnapshot(id), result = await f.rare.reconcile(id);
    assert.deepEqual(result.receipts.map(r => r.entryId).sort(), expected.toSorted());
    assert.equal((await db.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2', [id, plan.entryId])).entry.state, 'confirmed');
    assert.deepEqual(await sourceSnapshot(id), before, 'no G18 effects-status/economy writes');
  });
  for (const entryId of jobIds) await seedTask(id, RARE_ITEM_SOURCES[entryId].job);
  await putEvent(); await seedTask(id, 'tra_da');
  for (const key of keys) await f.so.confirm(id, key, {kind: 'proximity'});
  const batchStart = f.events.length, before = await sourceSnapshot(id), result = await f.rare.reconcile(id);
  assert.equal(result.receipts.length, 30); assert.ok(result.receipts.every(r => !r.soPending));
  assert.deepEqual(result.receipts.map(r => r.entryId).sort(), RARE_ITEM_IDS.toSorted());
  assert.deepEqual(await sourceSnapshot(id), before);
  const batch = f.events.slice(batchStart);
  assert.ok(batch.findLastIndex(e => e.kind === 'v2.so.confirmed') < batch.findIndex(e => e.kind === 'v2.rare.found'), 'every G16 callback precedes every new producer fact');
  for (const entryId of RARE_ITEM_IDS) {
    const soIndex = f.events.findIndex(e => e.kind === 'v2.so.confirmed' && e.payload.entryId === entryId);
    const foundIndex = f.events.findIndex(e => e.kind === 'v2.rare.found' && e.payload.entryId === entryId);
    assert.ok(soIndex >= 0 && foundIndex > soIndex, entryId);
    assert.equal(f.events.filter(e => e.kind === 'v2.rare.found' && e.payload.entryId === entryId).length, 1);
  }
  const pendingWrites = f.trace.filter(sql => /^UPDATE|^INSERT/.test(sql)); assert.ok(pendingWrites.length);
  const accountLock = f.trace.findIndex(sql => /FROM accounts .*FOR UPDATE/.test(sql));
  assert.ok(accountLock >= 0 && accountLock < f.trace.findIndex(sql => /INSERT INTO v2_kf1/.test(sql)));
  const foundAt = (await receipts(id)).map(r => r.found_at.toISOString()); f.setTime(f.now() + 50000);
  await Promise.all(Array.from({length: 8}, () => f.rare.reconcile(id)));
  const restart = createRareItems(f.options); await restart.reconcile(id); await restart.stop();
  assert.deepEqual((await receipts(id)).map(r => r.found_at.toISOString()), foundAt);
  assert.equal(f.events.filter(e => e.kind === 'v2.rare.found').length, 30);
  const state = await f.so.state(id); assert.equal(state.progress.overall.total, 281); assert.equal(state.progress.pages.rare.confirmed, 30);
});

test('KF1c server candidates are indexed/bounded and coalesced; independent engines race to one receipt/timestamp/fact', async t => {
  const f = fixture(t), id = await account(); await seedTask(id, 'giao_hang');
  const second = createRareItems(f.options); t.after(() => second.stop());
  await Promise.all(Array.from({length: 12}, (_, i) => (i % 2 ? second : f.rare).reconcile(id)));
  assert.equal((await receipts(id)).length, 1); assert.equal(f.events.filter(e => e.kind === 'v2.rare.found').length, 1);
  const taskQueries = f.trace.filter(sql => /FROM v2_jobs4_task/.test(sql));
  assert.ok(taskQueries.every(sql => /account_id=\$1/.test(sql) && /job_id=\$/.test(sql) && /LIMIT 1/.test(sql)));
  assert.ok(f.trace.filter(sql => /FROM quest_progress/.test(sql)).every(sql => /quest_id=\$2/.test(sql) && /LIMIT 1/.test(sql)));
  const row = (await receipts(id))[0];
  assert.equal(row.receipt_id, 'kf1c.' + createHash('sha256').update(id + '\0' + row.entry_id).digest('hex'));
  assert.ok(!row.receipt_id.includes(id));
  await assert.rejects(db.query(`UPDATE ${rareTable} SET found_at=now() WHERE account_id=$1`, [id]), /immutable_rare_receipt/);
});

test('KF1c complete real G18 final quest starts and traverses each physical/dialogue step before final claim', async t => {
  const f = fixture(t), id = await account(), store = createQuest3Store(f.db);
  const part = convertSide(sides.find(s => s.id === 's_n02_chi_thao'), tables), q = part.quests.at(-1);
  for (const previous of part.quests.slice(0, -1)) {
    await store.saveProgress(id, {questId: previous.id, version: previous.version, status: 'done', stepId: null, counters: {}, eventIds: [], choices: {definition: previous}});
    await store.claimQuest(id, previous.id, {expectedRevision: 1});
  }
  const engine = createQuest3Engine({db: f.db, store, content, now: f.now, config: {enabled: true, intentRate: 10000},
    resolveTarget: () => ({x: 0, z: 0, reachable: true}), storyBus: f.bus});
  t.after(() => engine.close());
  let reqId = 0;
  const context = {...ctx, perform: async () => ({accountId: id, eventId: 'proof:' + (++reqId), serverAt: f.now(), storyVerified: true})};
  const command = async (kind, optionId) => {
    const state = await engine.state(id, context);
    return engine.command(id, {reqId: ++reqId, kind, targetId: q.id, sessionRevision: state.revision, ...(optionId ? {optionId} : {})}, context);
  };
  let state = await command('start');
  for (let guard = 0; guard < 100; guard++) {
    const p = state.progress.find(r => r.questId === q.id);
    if (p.status === 'done') break;
    const step = q.steps.find(s => s.id === p.stepId), selected = p.choices.dialogue;
    state = selected?.stepId === step.id && selected.nodeId ?
      await command('choice', p.choices.dialogueDefinition.nodes.find(n => n.id === selected.nodeId).options[0].id) : await command(step.kind);
  }
  assert.equal(state.progress.find(r => r.questId === q.id).status, 'done');
  await command('claim');
  assert.deepEqual((await f.rare.reconcile(id)).receipts.map(r => r.entryId), ['so.rare.r09_canh_hoa_ep']);
});

test('KF1c server rejects early/unclaimed/wrong-source/option/account story records but accepts historical pinned prose', async t => {
  const f = fixture(t), plan = plans[0];
  for (const options of [{status: 'done'}, {status: 'active'}, {status: 'claimed', mutate: c => { c.definition.v2.side = 's_n63_ha'; }},
    {status: 'claimed', mutate: c => { c.definition.v2.effects[plan.optionId] = [{kind: 'item', id: 'r18_khung_dieu_tre'}]; }},
    {status: 'claimed', mutate: c => { c.definition.v2.effects = {'wrong.option': c.definition.v2.effects[plan.optionId]}; }},
    {status: 'claimed', mutate: c => { c.dialogue = {stepId: plan.stepId, nodeId: 'pending', selected: [{optionId: plan.optionId}]}; }}]) {
    const id = await account(); await seedStory(id, plan, options); assert.deepEqual((await f.rare.reconcile(id)).receipts, []);
  }
  const earlier = await account(), first = convertSide(sides.find(s => s.id === plan.sourceId), tables).quests[0], store = createQuest3Store(db);
  await store.saveProgress(earlier, {questId: first.id, version: first.version, status: 'done', stepId: null, counters: {}, choices: {definition: first}, eventIds: []});
  await store.claimQuest(earlier, first.id, {expectedRevision: 1}); assert.deepEqual((await f.rare.reconcile(earlier)).receipts, []);
  const id = await account(), other = await account(); await seedStory(id, plan, {status: 'claimed', mutate: (c, q) => { q.version--; q.title.vi = 'Bản ghim cũ'; }});
  assert.deepEqual((await f.rare.reconcile(other)).receipts, []);
  assert.deepEqual((await f.rare.reconcile(id)).receipts.map(r => r.entryId), [plan.entryId]);
});

test('KF1c all four exact jobs include zero-wage VALID shifts; invalid/unrelated/null timestamps never qualify', async t => {
  const f = fixture(t);
  for (const entryId of jobIds) {
    const id = await account(); await seedTask(id, RARE_ITEM_SOURCES[entryId].job, {wage: 0});
    assert.deepEqual((await f.rare.reconcile(id)).receipts.map(r => r.entryId), [entryId]);
  }
  const id = await account();
  await seedTask(id, 'giao_hang', {valid: false}); await seedTask(id, 'hoa_tieu', {at: null});
  await seedTask(id, 'lai_cau', {status: 'cancelled'}); await seedTask(id, 'taxi');
  assert.deepEqual((await f.rare.reconcile(id)).receipts, []);
});

test('KF1c real online G2 crane and market food offer/accept/replay persist source evidence before G16', async t => {
  const f = fixture(t), id = await account();
  const controlsFixture = read('tests/v2/fixtures/g3c_controls.json');
  const tuning = read('content/v2/jobs_food.json'), foodCatalog = createFoodCatalog({...tables, details: tuning, soFood: read('content/v2/so/am_thuc.json')});
  const food = createBanhMiQuePlugin({tables, catalog: foodCatalog, tuning});
  const jobs = createJobs4({db: f.db, tables, plugins: [cranePlugin, food], bus: f.bus, now: f.now,
    policies: {lai_cau: {offerContext: () => ({jobsTable: tables.jobs, ...controlsFixture.context})}}});
  const context = {canPlay: true, age: '18+', accountCreatedAt: f.now(), playedMinutesToday: 0};
  const offer = (await jobs.offers(id, context)).find(o => o.jobId === 'lai_cau');
  assert.equal(offer.available, true); assert.equal(offer.rank, 'hoc_viec');
  const recorder = createRecorder({task: offer.task, cueProvider: createCraneCueProvider(offer.task)});
  const raw = clone(controlsFixture.perfect);
  for (let at = 280000; at < 470000; at += 30000) raw.push({kind: 'tap', atMs: at, payload: {c: 'camera', id: 'toggle'}});
  raw.sort((a, b) => a.atMs - b.atMs);
  for (const e of raw) assert.equal(recorder.record(e).ok, true, JSON.stringify(e));
  const events = recorder.snapshot().events;
  assert.equal(cranePlugin.score(events, offer.task).valid, true);
  await jobs.accept(id, {taskId: offer.taskId, reqId: 1}, context); f.setTime(f.now() + Math.ceil(events.at(-1).atMs));
  assert.equal((await jobs.finish(id, {taskId: offer.taskId, reqId: 2, events}, context)).valid, true);
  const before = await sourceSnapshot(id);
  assert.deepEqual((await f.rare.reconcile(id)).receipts.map(r => r.entryId), ['so.rare.r14_moc_cau_mo_hinh']);
  assert.deepEqual(await sourceSnapshot(id), before);
  assert.equal((await jobs.finish(id, {taskId: offer.taskId, reqId: 3, events}, context)).replay, true);
  let event;
  for (let day = 1; day < 20 && !event; day++) for (let zone = 1; zone <= 8 && !event; zone++) event = streetScheduleForDay(tables, 'K' + zone, day).find(e => e.type === 'cho_phien');
  await putEvent({day: event.gameDay, zone: event.zone, index: Number(event.id.split('.').at(-1)), start: event.startHour, end: event.endHour});
  f.setTime(Math.ceil(boundary(event.gameDay, event.startHour)));
  const o = (await jobs.offers(id, context)).find(o => o.jobId === 'banh_mi_que'); assert.equal(o.available, true, JSON.stringify(o));
  const controls = o.task.cues.flatMap(c => {
    const a = o.task.params.actions[c.id], end = c.targetAtMs;
    const make = (kind, atMs, value) => ({kind, atMs, reactionMs: atMs - c.visibleAtMs, payload: {cueId: c.id, orderId: c.orderId, stationId: c.stationId, ...(value === undefined ? {} : {value})}});
    return a.input === 'stroke' ? [make('pate', end - a.gestureMs, {phase: 'start', x: .02, y: .5}), make('pate', end, {phase: 'end', x: .98, y: .5})] : [make(a.kind, end, a.value)];
  }).sort((a, b) => a.atMs - b.atMs);
  await jobs.accept(id, {taskId: o.taskId, reqId: 4}, context); f.setTime(f.now() + Math.ceil(controls.at(-1).atMs));
  assert.ok(f.now() < boundary(event.gameDay, event.endHour));
  assert.equal((await jobs.finish(id, {taskId: o.taskId, reqId: 5, events: controls}, context)).valid, true);
  const source = await sourceSnapshot(id), result = await f.rare.reconcile(id);
  assert.ok(result.receipts.some(r => r.entryId === eventId && r.reference.taskId === o.taskId));
  assert.deepEqual(await sourceSnapshot(id), source);
  assert.equal((await f.so.state(id)).entries[eventId].state, 'confirmed');
});

test('KF1c persisted market occurrences award seven personal jobs with exact edges/NULL/history/late scheduler predicates', async t => {
  const f = fixture(t); let day = 30;
  for (const {jobId} of tables.events.rows.find(e => e.id === 'cho_phien').jobModifiers) {
    const id = await account(), occurrenceId = await putEvent({day, start: 8, end: 11}), at = Math.ceil(boundary(day, 8));
    const task = await seedTask(id, jobId, {at}); f.setTime(Math.ceil(boundary(day + 40, 20)));
    const result = await f.rare.reconcile(id); assert.deepEqual(result.receipts.map(r => r.entryId), [eventId], jobId);
    assert.deepEqual(result.receipts[0].reference, {taskId: task, occurrenceId}); day++;
  }
  for (const c of [
    {offset: -1, expected: false}, {offset: 0, expected: true}, {offset: 1, expected: true},
    {atEnd: true, offset: -1, expected: true}, {atEnd: true, offset: 0, expected: false},
    {nullStart: true, expected: false}, {nullEnd: true, expected: true}, {nullEnd: true, atEnd: true, offset: 1, expected: false},
    {valid: false, expected: false}, {noShift: true, expected: false}, {other: true, expected: false}, {job: 'taxi', expected: false},
  ]) {
    const id = await account(), start = Math.ceil(boundary(day, 8)), end = Math.ceil(boundary(day, 10));
    await putEvent({day, start: 8, end: 10, started: c.nullStart ? null : start, ended: c.nullEnd ? null : end});
    if (!c.noShift) await seedTask(c.other ? await account() : id, c.job ?? 'tra_da', {at: (c.atEnd ? end : start) + (c.offset ?? 0), valid: c.valid ?? true});
    assert.equal((await f.rare.reconcile(id)).receipts.some(r => r.entryId === eventId), c.expected, JSON.stringify(c)); day++;
  }
});

test('KF1c R4 reads landmarks outside producer tx, deduplicates aliases and rejects each missing/seen-only K1 key', async t => {
  const f = fixture(t);
  for (const missing of keys) {
    const id = await account();
    for (const key of keys.filter(k => k !== missing)) await f.so.confirm(id, key, {kind: 'proximity'});
    const missingRows = rows.filter(r => r.progressKey === missing).map(r => r.id);
    await soHttp(f.so).command(id, {action: 'import', requestId: randomUUID(), ids: missingRows});
    assert.deepEqual((await f.rare.reconcile(id)).receipts, [], missing);
  }
  const aliases = await account();
  for (const row of rows.filter(r => r.progressKey.endsWith('passport_opera'))) await f.so.confirm(aliases, row.id, {kind: 'proximity'});
  assert.deepEqual((await f.rare.reconcile(aliases)).receipts, []);
  const id = await account(); for (const key of keys) await f.so.confirm(id, key, {kind: 'proximity'});
  assert.deepEqual((await f.rare.reconcile(id)).receipts.map(r => r.entryId), [soId]);
  // Calling G16.state inside q would queue a nested PGlite transaction forever.
  const noState = {...f.options, getSo: () => ({...f.so, state() { assert.fail('G16 state within producer'); }})};
  const service = createRareItems(noState); await service.reconcile(id); await service.stop();
});

test('KF1c rollback discards receipt, G16 and callbacks; missing-so pending/recovery preserves first timestamp/fact', async t => {
  const f = fixture(t), id = await account(); await seedTask(id, 'giao_hang');
  f.rollback(); await assert.rejects(f.rare.reconcile(id), /kf1c_rollback/);
  assert.deepEqual(await receipts(id), []); assert.equal(f.events.length, 0);
  assert.equal(await db.one('SELECT 1 FROM v2_so_entry WHERE account_id=$1', [id]), null);
  f.setSo(false); const first = await f.rare.reconcile(id); assert.equal(first.receipts[0].soPending, true);
  assert.equal(f.events.filter(e => e.kind === 'v2.rare.found').length, 1);
  const stamp = first.receipts[0].foundAt; f.setTime(f.now() + 7777); f.setSo(true);
  const recovery = createRareItems(f.options); await recovery.reconcile(id); await recovery.stop();
  const row = (await receipts(id))[0]; assert.equal(row.so_pending, false); assert.equal(row.found_at.getTime(), stamp);
  assert.equal(f.events.filter(e => e.kind === 'v2.rare.found').length, 1); assert.equal(f.events.filter(e => e.kind === 'v2.so.confirmed').length, 1);
});

test('KF1c account tombstone/erase races and cascade remove evidence; eligibility blocks inactive/young accounts', async t => {
  const f = fixture(t), id = await account(); await seedTask(id, 'giao_hang');
  await Promise.allSettled([f.rare.reconcile(id), eraseAccount({db, config: {}, has: () => false, log: nullLogger}, id)]);
  assert.deepEqual(await receipts(id), []); assert.equal(await db.one('SELECT 1 FROM v2_so_entry WHERE account_id=$1', [id]), null);
  await assert.rejects(f.rare.reconcile(id), /not_eligible/);
  const gone = await account(); await seedTask(gone, 'giao_hang'); await f.rare.reconcile(gone);
  await db.query('DELETE FROM accounts WHERE id=$1', [gone]); assert.deepEqual(await receipts(gone), []);
  for (const age of ['u12', '12-13', '14-15']) {
    const young = await account(db, age); await seedTask(young, 'giao_hang'); await assert.rejects(f.rare.reconcile(young), /not_eligible/);
  }
  const denied = fixture(t, {eligibility: async () => false}), active = await account(); await seedTask(active, 'giao_hang');
  await assert.rejects(denied.rare.reconcile(active), /not_eligible/);
});

test('KF1c wake-ups reread source truth, dropped events recover, rare confirmations never recurse and stop drains', async t => {
  const f = fixture(t), id = await account(); f.rare.start(); f.rare.start();
  const original = f.bus.size();
  f.bus.emit('v2.shift.done', {accountId: id, shiftId: 'fake', jobId: 'giao_hang', quality: 1, valid: true, amount: 123});
  await f.rare.whenIdle(); assert.deepEqual(await receipts(id), []);
  f.bus.emit('v2.rare.found', {accountId: id, entryId: jobIds[0], sourceId: 'giao_hang', receiptId: 'fake'});
  f.bus.emit('v2.so.confirmed', {accountId: id, entryId: jobIds[0]});
  assert.deepEqual(await receipts(id), []);
  await seedTask(id, 'giao_hang'); await f.rare.reconcile(id); // no wake-up: boot/open recovery
  await seedTask(id, 'hoa_tieu');
  f.bus.emit('v2.story.progress', {accountId: id, chapterId: 's_n11_bac_nghiem', stepId: 'wake'});
  await f.rare.whenIdle(); assert.equal((await receipts(id)).length, 2);
  assert.equal(f.bus.size(), original);
  const work = f.rare.reconcile(id), stopping = f.rare.stop(); await Promise.allSettled([work, stopping]);
  assert.equal(f.bus.size(), original - 3); await assert.rejects(f.rare.reconcile(id), /unavailable/);
});

test('KF1c disabled feature has zero I/O and G0c discovers the adapter; authenticated limited GET has no body grant', async t => {
  const proxy = new Proxy({}, {get() { assert.fail('disabled app accessed'); }});
  await register(proxy, {enabled: false});
  const bus = createV2Bus(), stops = [], app = {...createServices(), db, config: {}, nowMs: () => Math.ceil(boundary(4, 8)),
    log: nullLogger, onStop: fn => stops.push(fn), http: createRouter(), paths: {serverRoot: new URL('../', import.meta.url).pathname}};
  const id = await account(); app.provide('auth', {verifyAccess: async token => token === 'test-session' ? {sub: id} : null});
  app.provide('chat', {isBanned: () => false});
  app.provide('quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: false})});
  // Real G0c loader for this owned feature; no G0 registry/test list is edited.
  const adapter = await import('../src/game/v2/features/rare_items.js');
  assert.deepEqual(await loadV2Features(app, {features: [['rare_items', {register: (host, c) => adapter.register(host, {...c, bus})}]]}), ['rare_items']);
  t.after(async () => { for (const stop of stops.reverse()) await stop(); });
  assert.deepEqual(app.http.routes, ['GET /v1/rare_items/sync']);
  const call = async (headers = {}, method = 'GET', body) => {
    let status, json;
    await app.http.handle({method, path: '/v1/rare_items/sync', headers, json: body}, {send(s, h, data) { status = s; json = JSON.parse(data); }});
    return {status, json};
  };
  assert.equal((await call()).status, 401); assert.equal((await call({authorization: 'Bearer wrong'})).status, 401);
  assert.equal((await call({authorization: 'Bearer test-session'}, 'POST', {entryId: jobIds[0], valid: true})).status, 405);
  assert.deepEqual((await call({authorization: 'Bearer test-session'})).json.receipts, []);
  await seedTask(id, 'giao_hang');
  assert.equal((await call({authorization: 'Bearer test-session'})).json.receipts.length, 1);
  let limited = false;
  for (let n = 0; n < catalog.pages.layout.rules.api.rateBurst + 1; n++) if ((await call({authorization: 'Bearer test-session'})).status === 429) limited = true;
  assert.equal(limited, true);
  assert.ok(fs.readdirSync(new URL('../src/game/v2/features/', import.meta.url)).includes('rare_items.js'));
});

test('KF1c real request port with actual router, source/G16 providers recovers at boot/open and refreshes Sổ', async t => {
  const f = fixture(t), id = await account(), app = {...createServices(), db, http: createRouter(), nowMs: f.now, log: nullLogger, onStop: fn => t.after(fn)};
  app.provide('auth', {verifyAccess: async () => ({sub: id})}); app.provide('so', f.so);
  app.provide('chat', {isBanned: () => false});
  app.provide('quest3Authority', {context: async () => ({canPlay: true, dailyLimitReached: false})});
  await register(app, {enabled: true, bus: f.bus});
  let requests = 0, refreshed;
  const game = {v2: {getV2Enabled: () => true}};
  const client = startRareItems(game, {identity: () => ({mode: 'online', accountId: id}), g16: {ready: Promise.resolve(), refresh: async () => { refreshed = await f.so.state(id); }},
    request: async (path, options) => {
      assert.equal(options.method, 'GET'); assert.equal(options.signal.aborted, false); requests++;
      let value;
      await app.http.handle({method: options.method, path, headers: {authorization: 'Bearer test-session'}}, {send(status, headers, raw) { assert.equal(status, 200); value = JSON.parse(raw); }});
      return value;
    }});
  t.after(() => client.dispose());
  assert.equal((await client.ready).receipts.length, 0);
  await seedTask(id, 'giao_hang'); assert.equal((await client.sync()).receipts.length, 1);
  assert.equal(requests, 2); assert.equal(refreshed.entries[jobIds[0]].state, 'confirmed');
});

test('KF1c server and real solo adapters derive identical 30 IDs from authored durable rows', async t => {
  const f = fixture(t), id = await account(), strings = new Map();
  const store = createLocalSoloStore({storage: {getItem: k => strings.get(k) ?? null, setItem: (k, v) => strings.set(k, v)}});
  const storage = createRareStoryStorage({store, accountId: 'solo'}), reader = createQuest3Solo({storage, now: f.now});
  const quests = {};
  for (const plan of plans) {
    await seedStory(id, plan, {status: 'claimed'});
    const row = await db.one('SELECT quest_id AS "questId",quest_version AS version,cycle,status,choices FROM quest_progress WHERE account_id=$1 AND quest_id=$2', [id, plan.questId]);
    quests[row.questId + ':once'] = row;
  }
  reader.save({...reader.state, quests});
  const backend = createSoloSo({store, accountId: 'solo', catalog, now: f.now});
  const tasks = [];
  for (const entryId of jobIds) {
    const job = RARE_ITEM_SOURCES[entryId].job, task = await seedTask(id, job);
    tasks.push({taskId: task, jobId: job, status: 'done', finishedAt: f.now(), result: {valid: true, money: 0}});
  }
  let event;
  for (let day = 2; day < 20 && !event; day++) for (let zone = 1; zone <= 8 && !event; zone++) event = streetScheduleForDay(tables, 'K' + zone, day).find(e => e.type === 'cho_phien');
  await putEvent({day: event.gameDay, zone: event.zone, index: Number(event.id.split('.').at(-1)), start: event.startHour, end: event.endHour});
  const at = Math.ceil(boundary(event.gameDay, event.startHour)) + 1, task = await seedTask(id, 'tra_da', {at});
  tasks.push({taskId: task, jobId: 'tra_da', status: 'done', finishedAt: at, result: {valid: true, money: 0}});
  store.set('v2.jobs4.account.solo', {tasks});
  for (const key of keys) { await backend.confirm(key, {kind: 'proximity', serverConfirmed: true, atMs: f.now()}); await f.so.confirm(id, key, {kind: 'proximity'}); }
  const solo = createSoloRareItems({store, tables, catalog, sides, accountId: 'solo', now: f.now, story: {storage, reader},
    g16: {store, accountId: 'solo', backend, ready: Promise.resolve(), state: () => backend.state()}});
  const online = await f.rare.reconcile(id), local = await solo.reconcile();
  assert.deepEqual(online.receipts.map(r => r.entryId).sort(), RARE_ITEM_IDS.toSorted());
  assert.deepEqual(local.receipts.map(r => r.entryId).sort(), RARE_ITEM_IDS.toSorted());
});

// An original decodable uniform grayscale JPEG, generated as test data only.
function grayJpeg(width = 320, height = 240) {
  const huffman = kind => [kind, 1, ...Array(15).fill(0), 0];
  const head = Buffer.from([255, 216, 255, 219, 0, 67, 0, ...Array(64).fill(1),
    255, 192, 0, 11, 8, height >> 8, height & 255, width >> 8, width & 255, 1, 1, 17, 0,
    255, 196, 0, 38, ...huffman(0), ...huffman(16), 255, 218, 0, 8, 1, 1, 0, 0, 63, 0]);
  const bits = 2 * Math.ceil(width / 8) * Math.ceil(height / 8), pixels = Buffer.alloc(Math.ceil(bits / 8));
  if (bits % 8) pixels[pixels.length - 1] = (1 << (8 - bits % 8)) - 1;
  return Buffer.concat([head, pixels, Buffer.from([255, 217])]);
}

test('KF1c rare grants preserve existing Album bytes/mission eligibility and G16 frame rewards', async t => {
  const f = fixture(t), id = await account();
  const mission = catalog.rows.find(r => r.kind === 'mission' && r.hours === 'any' && r.weather === 'any');
  const place = catalog.places[mission.id], size = catalog.pages.layout.rules.sizeBands[mission.size];
  const distance = place.subjectRadiusM / Math.tan((size[0] + size[1]) / 2 * Math.PI / 6);
  const position = {x: place.x, y: place.y, z: place.z + distance};
  const shot = {capturedAtMs: f.now(), width: 320, height: 240, position,
    camera: {...position, qx: 0, qy: 0, qz: 0, qw: 1, fov: 60}, landmarkId: null, tags: []};
  const so = createSo({db: f.db, catalog, bus: f.bus, now: f.now, position: () => ({...position, age: 0, mode: 0}),
    hour: () => 10, weather: () => ({state: 'clear', precipitation: 0})});
  const http = soHttp(so), rare = createRareItems({...f.options, getSo: () => so}); t.after(() => rare.stop());
  const body = {requestId: randomUUID(), photoId: randomUUID(), shot, image: grayJpeg().toString('base64'), tile: grayJpeg(160, 160).toString('base64')};
  await http.albumPost(id, body);
  const album = await http.albumList(id), rewards = await so.rewards(id), sources = await sourceSnapshot(id);
  assert.equal(rewards.frames.includes('tem'), false);
  await seedTask(id, 'giao_hang'); const before = await sourceSnapshot(id);
  await rare.reconcile(id);
  assert.deepEqual(await sourceSnapshot(id), before); assert.deepEqual(await so.rewards(id), rewards);
  assert.deepEqual(await http.albumList(id), album);
  assert.deepEqual(await so.albumImage(body.photoId, 'image'), grayJpeg());
  assert.deepEqual(await so.albumImage(body.photoId, 'tile'), grayJpeg(160, 160));
  assert.equal((await so.state(id)).entries[mission.id], undefined);
  const claim = await http.command(id, {action: 'mission', requestId: randomUUID(), missionId: mission.id, photoId: body.photoId, shot});
  assert.equal(claim.verdict.pass, true); assert.equal(claim.state.rewards.frames.includes('tem'), true);
  const awarded = await so.rewards(id), claimedAlbum = await http.albumList(id), evidence = (await so.state(id)).evidence;
  await seedTask(id, 'hoa_tieu'); await rare.reconcile(id);
  assert.deepEqual(await so.rewards(id), awarded); assert.deepEqual(await http.albumList(id), claimedAlbum);
  assert.deepEqual((await so.state(id)).evidence, evidence);
  assert.deepEqual(await so.albumImage(body.photoId), grayJpeg());
  assert.deepEqual((await sourceSnapshot(id)).wallet_ledger, sources.wallet_ledger);
});

for (const schema of ['public', 'game']) test(`KF1c migration242 ${schema}: real runner, RLS, FK, immutable provenance and tombstone/cascade`, async t => {
  const database = await createDb({driver: 'pglite', pgliteDir: 'memory'}); t.after(() => database.close());
  if (schema === 'game') { await database.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;'); database.schema = 'game'; }
  const applied = await migrate(database); assert.ok(applied.applied.includes('242_rare_items.sql')); assert.deepEqual((await migrate(database)).applied, []);
  const rls = await database.one("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE oid='v2_kf1_rare_receipt'::regclass");
  assert.equal(rls.relrowsecurity, true); assert.equal(rls.relforcerowsecurity, schema === 'game');
  const fk = await database.one("SELECT confdeltype FROM pg_constraint WHERE conrelid='v2_kf1_rare_receipt'::regclass AND contype='f'"); assert.equal(fk.confdeltype, 'c');
  const acl = await database.one("SELECT count(*)::int n FROM information_schema.role_table_grants WHERE table_schema=$1 AND table_name=$2 AND grantee='PUBLIC'", [schema, rareTable]); assert.equal(acl.n, 0);
  for (const physical of [true, false]) {
    const id = await account(database);
    await database.query(`INSERT INTO ${rareTable}(account_id,entry_id,receipt_id,source_kind,source_id,source_ref,found_at) VALUES($1,$2,$3,'job','giao_hang','{}',now())`,
      [id, jobIds[0], 'kf1c.' + createHash('sha256').update(id).digest('hex')]);
    await assert.rejects(database.query(`UPDATE ${rareTable} SET source_id='hoa_tieu' WHERE account_id=$1`, [id]), /immutable_rare_receipt/);
    if (physical) await database.query('DELETE FROM accounts WHERE id=$1', [id]); else await database.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
    assert.equal(await database.one(`SELECT 1 FROM ${rareTable} WHERE account_id=$1`, [id]), null);
  }
});
