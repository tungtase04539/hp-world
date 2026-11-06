import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {rareItemsForEvidence, rareStorySources, rareLandmarkRows, rareOccurrenceWindow} from '../../js/shared/v2/collectibles/rare_items.js';
import {RARE_ITEM_IDS, RARE_ITEM_SOURCES, KITE_MODEL_IDS} from '../../js/shared/v2/collectibles/ids.js';
import {convertSide} from '../../js/shared/v2/story/convert.js';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloSo} from '../../js/v2/solo/so.js';
import {createSoloRareItems, createRareStoryStorage} from '../../js/v2/solo/rare_items.js';
import {startRareItems} from '../../js/v2/rare_items.js';
import {createQuest3Solo, SOLO_SAVE_KEY} from '../../js/quest3_solo.js';
import {createStoryPresence} from '../../js/shared/story3.js';
import {createSoloOrigin} from '../../js/v2/solo/origin.js';
import {loadV2Story} from '../../js/v2/story_content.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {welderPlugin} from '../../js/shared/v2/jobs/port/welder.js';
import {createFoodCatalog} from '../../js/shared/v2/jobs/food/catalog.js';
import {createBanhMiQuePlugin} from '../../js/shared/v2/jobs/food/banh_mi_que.js';
import {streetScheduleForDay} from '../../js/shared/v2/world/street.js';
import {V2_CLOCK_EPOCH_MS, GAME_DAY_S} from '../../js/shared/v2/clock.js';

const root = new URL('../../', import.meta.url), read = p => JSON.parse(fs.readFileSync(new URL(p.replace(/^\.\//, ''), root), 'utf8'));
const loaded = await loadV2Story({fetchJson: async p => read(p), content: {}});
const tables = {...loaded.tables, events: read('content/v2/events.json'), world_v2: read('content/v2/world_v2.json'),
  foods: read('content/v2/foods.json'), recipes: read('content/v2/recipes.json'), shops: read('content/v2/shops.json')};
const sides = loaded.sides, get = n => read('content/v2/so16/' + n + '.json');
const catalog = buildSoCatalog({index: read('content/v2/so_index.json'), rows16: get('rows'), overlay: get('overlay'),
  missions: get('missions_src'), kites: get('kites_extra'), art: {...get('art'), layout: get('layout'), frames: get('frames'), rewards: get('rewards')}});
const matrix = read('tests/v2/fixtures/kf1c_sources.json'), plans = rareStorySources({sides, tables});
const eventId = RARE_ITEM_IDS.find(id => RARE_ITEM_SOURCES[id].how === 'event');
const soId = RARE_ITEM_IDS.find(id => RARE_ITEM_SOURCES[id].how === 'so');
const boundary = (day, hour) => V2_CLOCK_EPOCH_MS + (day * 24 + hour) * GAME_DAY_S * 1000 / 24;
const landmarkRows = rareLandmarkRows(catalog), keys = [...new Set(landmarkRows.map(r => r.progressKey))];
const clone = x => structuredClone(x), turn = () => new Promise(resolve => setImmediate(resolve));
const rareKey = 'v2.kf1c.rareItems', soKey = 'hp3d.v2.so.v1';
function disk() {
  const data = new Map();
  return {data, deny: false, writes: 0, getItem(k) { return data.get(k) ?? null; }, setItem(k, v) {
    if (this.deny) throw Object.assign(Error('quota'), {name: 'QuotaExceededError'});
    this.writes++; data.set(k, v);
  }};
}
function session({accountId = 'solo', storage = disk(), store, g16 = true, story = true} = {}) {
  let at = Math.ceil(boundary(4, 8));
  store ??= createLocalSoloStore({storage});
  const facade = createRareStoryStorage({store, accountId});
  const reader = createQuest3Solo({storage: facade, now: () => at});
  const origin = createSoloOrigin({getState: () => reader.state, save: reader.save, tables, now: () => at});
  reader.useV2(origin);
  assert.equal(origin.choose('sinh_vien').ok, true);
  const backend = createSoloSo({store, catalog, accountId, now: () => at});
  const so = {store, accountId, backend, ready: Promise.resolve(), state: () => backend.state(), refresh: () => backend.state()};
  const storyPort = {storage: facade, reader};
  const options = {store, accountId, tables, sides, catalog, now: () => at, story: story ? storyPort : null, g16: g16 ? so : null};
  const rare = createSoloRareItems(options);
  return {store, storage, facade, reader, origin, backend, so, rare, options, storyPort, accountId,
    now: () => at, setTime: value => { at = value; }};
}
function seedTask(f, jobId, finishedAt = f.now(), valid = true, extra = {}) {
  const key = 'v2.jobs4.account.' + f.accountId, state = f.store.get(key) ?? {tasks: [], xp: {}, serial: 0};
  state.tasks.push({taskId: 'j4:test.' + state.tasks.length, jobId, status: 'done', finishedAt, result: {valid, money: 0}, ...extra});
  f.store.set(key, state);
}
function claimedRow(plan, accountId = 'solo') {
  const part = convertSide(sides.find(s => s.id === plan.sourceId), tables), q = part.quests.at(-1);
  return {accountId, questId: q.id, version: q.version, cycle: 'once', status: 'claimed', choices: {definition: clone(q),
    dialogueDefinitions: Object.fromEntries(part.dialogues.map(d => [d.id, clone(d)]))}};
}
function claimFinal(f, plan) {
  const part = convertSide(sides.find(s => s.id === plan.sourceId), tables), q = part.quests.at(-1), last = q.steps.at(-1);
  for (const previous of part.quests.slice(0, -1)) {
    const p = {questId: previous.id, version: previous.version, cycle: 'once', status: 'done', stepId: null,
      counters: {}, eventIds: [], choices: {definition: clone(previous)}};
    f.reader.save({...f.reader.state, quests: {...f.reader.state.quests, [previous.id + ':once']: p}});
    assert.equal(f.reader.claimQuest(previous).ok, true);
  }
  const row = {questId: q.id, version: q.version, cycle: 'once', status: 'active', stepId: last.id, counters: {}, eventIds: [],
    updatedAt: f.now(), claimedAt: null, choices: {definition: clone(q),
      dialogueDefinitions: Object.fromEntries(part.dialogues.map(d => [d.id, clone(d)])),
      v2Effects: [{optionId: plan.optionId, effects: clone(q.v2.effects[plan.optionId]), status: 'pending'}]}};
  assert.equal(f.reader.save({...f.reader.state, quests: {...f.reader.state.quests, [q.id + ':once']: row}}).ok, true);
  const presence = createStoryPresence({resolveTarget: () => ({x: 0, z: 0}), now: f.now});
  const ctx = {position: {x: 0, z: 0}, dialogues: part.dialogues, presence, npcOpen: () => true};
  presence.sample(ctx.position, [q.giver]);
  assert.equal(f.reader.performStory(q, {kind: 'choice'}, ctx).ok, true);
  for (let guard = 0; guard < 10; guard++) {
    const current = f.reader.state.quests[q.id + ':once'];
    if (current.status === 'done') break;
    const optionId = current.choices.dialogueDefinition.nodes.find(n => n.id === current.choices.dialogue.nodeId).options[0].id;
    const r = f.reader.performStory(q, {kind: 'choice', optionId}, ctx);
    assert.equal(r.ok, true, r.reason);
  }
  assert.equal(f.reader.state.quests[q.id + ':once'].status, 'done');
  assert.equal(f.reader.claimQuest(q).ok, true);
  return q;
}
function occurrence() {
  for (let day = 0; day < 20; day++) for (let zone = 1; zone <= 8; zone++) {
    const found = streetScheduleForDay(tables, 'K' + zone, day).find(e => e.type === 'cho_phien');
    if (found) return found;
  }
  assert.fail('committed schedule has no market');
}

test('KF1c content generates all 30 sources, 24 final rewards and actual seven K1 keys; quotas stay fixed', () => {
  for (const rule of [rareItemsForEvidence, rareStorySources, rareLandmarkRows, rareOccurrenceWindow]) assert.ok(Object.isFrozen(rule));
  const authored = read('content/v2/so/do_hiem.json');
  assert.equal(plans.length, 24);
  assert.deepEqual(matrix.rare.map(r => r.id), RARE_ITEM_IDS);
  for (const row of matrix.rare) {
    assert.deepEqual(row.unlock, RARE_ITEM_SOURCES[row.id]);
    assert.deepEqual(authored.entries.find(e => e.id === row.authoredId).unlock, row.unlock);
  }
  assert.equal(matrix.rare.find(r => r.authoredId === 'r18_khung_dieu_tre').unlock.id, 's_n63_ha');
  assert.deepEqual(keys.map(k => k.slice('so.landmarks.'.length)).sort(), matrix.landmarkKeys.toSorted());
  assert.equal(catalog.rows.length, 362); assert.equal(KITE_MODEL_IDS.length, 14);
  assert.equal(catalog.pages.definitions.find(p => p.id === 'dieu').total, 18);
  assert.equal(catalog.pages.definitions.find(p => p.id === 'rare').total, 30);
  assert.equal(catalog.rows.filter(r => /^so\.rare\.flower_[0-9]$/.test(r.id)).length, 10);
  const policy = read('content/v2/collectibles/rare_policy.json');
  assert.equal(policy.rules.side_story.count, 24); assert.equal(policy.rules.job.count, 4);
  assert.deepEqual(policy.rules.event.jobs.toSorted(), tables.events.rows.find(e => e.id === 'cho_phien').jobModifiers.map(m => m.jobId).toSorted());
});

test('KF1c pure predicates reject unclaimed/earlier/wrong pinned rewards and source/account/option booleans', () => {
  const plan = plans[0], input = {accountId: 'solo', sides, tables, catalog};
  const good = claimedRow(plan);
  const evaluate = row => rareItemsForEvidence({...input, stories: [row]});
  assert.deepEqual(evaluate(good).eligibleIds, [plan.entryId]);
  const old = clone(good); old.version--; old.choices.definition.version--; old.choices.definition.title.vi = 'Bản đã ghim';
  assert.deepEqual(evaluate(old).eligibleIds, [plan.entryId]);
  for (const mutate of [r => { r.status = 'done'; }, r => { r.status = 'active'; }, r => { r.accountId = 'other'; },
    r => { r.questId = r.questId.replace(/s\d+$/, 's1'); }, r => { r.choices.definition.v2.side = 's_n63_ha'; },
    r => { r.choices.definition.v2.source = 'G13b'; }, r => { r.choices.definition.v2.effects[plan.optionId] = [{kind: 'item', id: 'r18_khung_dieu_tre'}]; },
    r => { r.choices.definition.steps.pop(); }, r => { r.choices.definition.v2.effects = {'different.option': [{kind: 'item', id: plan.entryId.slice(8)}]}; },
    r => { r.choices.dialogueDefinitions[plan.dialogueId].id = 'v2d.different_source'; },
    r => { r.choices.dialogueDefinitions[plan.dialogueId].nodes = {}; },
    r => { r.choices.definition.steps = {}; },
    r => { r.choices.dialogue = {stepId: plan.stepId, nodeId: null, selected: {success: true}}; },
    r => { r.choices.dialogue = {stepId: plan.stepId, nodeId: 'pending', selected: [{optionId: plan.optionId}]}; },
    r => { r.choices.dialogue = {stepId: plan.stepId, nodeId: null, selected: [{optionId: 'different.option'}]}; }]) {
    const bad = clone(good); mutate(bad); assert.deepEqual(evaluate(bad).eligibleIds, []);
  }
  const proof = rareItemsForEvidence({...input, success: true, eligible: true, stories: [good]});
  assert.ok(Object.isFrozen(proof)); assert.ok(Object.isFrozen(proof.provenance[0].reference));
  assert.deepEqual(rareItemsForEvidence({...input, success: true, eligibleIds: RARE_ITEM_IDS}).eligibleIds, []);
});

test('KF1c pure market intervals: both edges, NULL starts/ends, late scheduler, personal shift and zero pay', () => {
  const day = 4, start = Math.ceil(boundary(day, 8)), end = boundary(day, 10);
  const o = {id: 'k1.4.0', type: 'cho_phien', gameDay: day, endHour: 10, startedAt: start, endedAt: null};
  const base = {accountId: 'solo', sides, tables, catalog, occurrences: [o]};
  const shift = {accountId: 'solo', taskId: 'j4:shift', jobId: 'tra_da', status: 'done', valid: true, finishedAt: start, money: 0};
  const ids = (s = shift, event = o) => rareItemsForEvidence({...base, occurrences: [event], shifts: [s]}).eligibleIds;
  assert.deepEqual(ids(), [eventId]);
  assert.deepEqual(ids({...shift, finishedAt: Math.ceil(end)}), []);
  assert.deepEqual(ids({...shift, finishedAt: start - 1}), []);
  assert.deepEqual(ids({...shift, finishedAt: Math.floor(end) - 1}), [eventId]);
  assert.deepEqual(ids(shift, {...o, startedAt: null}), []);
  assert.deepEqual(ids(shift, {...o, endedAt: start}), []);
  assert.deepEqual(ids({...shift, accountId: 'other'}), []);
  assert.deepEqual(ids({...shift, valid: false}), []);
  assert.deepEqual(ids({...shift, jobId: 'taxi'}), []);
  assert.deepEqual(rareItemsForEvidence(base).eligibleIds, []);
  assert.equal(rareOccurrenceWindow({...o, gameDay: null}), null);
});

test('KF1c each missing K1 key and seen-only aliases cannot complete the milestone', () => {
  const entries = Object.fromEntries(landmarkRows.map(r => [r.id, {state: 'confirmed'}]));
  const evaluate = value => rareItemsForEvidence({accountId: 'solo', sides, tables, catalog, landmarks: value}).eligibleIds;
  assert.deepEqual(evaluate({accountId: 'solo', entries}), [soId]);
  for (const key of keys) {
    const missing = clone(entries);
    for (const row of landmarkRows.filter(r => r.progressKey === key)) missing[row.id] = {state: 'seen_unconfirmed'};
    assert.deepEqual(evaluate({accountId: 'solo', entries: missing}), []);
  }
  assert.deepEqual(evaluate({accountId: 'other', entries}), []);
  assert.deepEqual(evaluate({accountId: 'solo', entries: Object.fromEntries(landmarkRows.filter(r => r.progressKey.endsWith('passport_opera')).map(r => [r.id, {state: 'confirmed'}]))}), []);
});

test('KF1c real G18 Storage/G20 and active G16 acquire all 24 stories, four jobs, market and K1', async t => {
  const f = session();
  const expected = [];
  for (const plan of plans) await t.test(plan.entryId + ' real final acknowledgement and claim', async () => {
    claimFinal(f, plan); expected.push(plan.entryId);
    const sourceBefore = f.facade.getItem(SOLO_SAVE_KEY);
    const result = await f.rare.reconcile(); assert.equal(result.ok, true, JSON.stringify(result));
    assert.deepEqual(result.receipts.map(r => r.entryId).sort(), expected.toSorted());
    assert.equal((await f.backend.state()).data.entries[plan.entryId].state, 'confirmed');
    assert.equal(f.facade.getItem(SOLO_SAVE_KEY), sourceBefore);
  });
  for (const entryId of RARE_ITEM_IDS.filter(id => RARE_ITEM_SOURCES[id].how === 'job')) {
    seedTask(f, RARE_ITEM_SOURCES[entryId].job); expected.push(entryId);
  }
  const event = occurrence(), at = Math.ceil(boundary(event.gameDay, event.startHour));
  seedTask(f, 'ban_hang_cho', at); expected.push(eventId);
  for (const key of keys) assert.equal((await f.backend.confirm(key, {kind: 'proximity', serverConfirmed: true, atMs: f.now()})).ok, true);
  expected.push(soId);
  const jobsBefore = f.store.get('v2.jobs4.account.solo'), storyBefore = f.facade.getItem(SOLO_SAVE_KEY);
  const result = await f.rare.reconcile();
  assert.equal(result.receipts.length, 30); assert.ok(result.receipts.every(r => !r.soPending));
  assert.deepEqual(result.receipts.map(r => r.entryId).sort(), RARE_ITEM_IDS.toSorted());
  const state = (await f.backend.state()).data;
  assert.equal(state.progress.overall.total, 281); assert.equal(state.progress.pages.rare.confirmed, 30);
  assert.deepEqual(f.store.get('v2.jobs4.account.solo'), jobsBefore); assert.equal(f.facade.getItem(SOLO_SAVE_KEY), storyBefore);
  const times = result.receipts.map(r => r.foundAt);
  f.setTime(f.now() + 9999);
  const replay = await Promise.all(Array.from({length: 8}, () => f.rare.reconcile()));
  assert.ok(replay.every(r => JSON.stringify(r.receipts.map(v => v.foundAt)) === JSON.stringify(times)));
  const restoredStore = createLocalSoloStore({storage: f.storage});
  assert.deepEqual(restoredStore.get(rareKey), f.store.get(rareKey));
  assert.equal(createQuest3Solo({storage: createRareStoryStorage({store: restoredStore}), now: f.now}).exportSave(), f.reader.exportSave());
});

test('KF1c real G18 complete final quest starts, traverses physical/dialogue steps and claims through real origin', async () => {
  const f = session(), part = convertSide(sides.find(s => s.id === 's_n02_chi_thao'), tables), q = part.quests.at(-1);
  for (const previous of part.quests.slice(0, -1)) {
    const p = {questId: previous.id, version: previous.version, cycle: 'once', status: 'done', stepId: null, counters: {}, eventIds: [], choices: {definition: clone(previous)}};
    f.reader.save({...f.reader.state, quests: {...f.reader.state.quests, [previous.id + ':once']: p}});
    assert.equal(f.reader.claimQuest(previous).ok, true);
  }
  const position = {x: 0, z: 0}, presence = createStoryPresence({resolveTarget: () => position, now: f.now});
  const ctx = {position, presence, dialogues: part.dialogues, npcOpen: () => true};
  assert.equal(f.reader.startQuest(q, ctx).ok, true);
  for (let n = 0; n < 100; n++) {
    const p = f.reader.state.quests[q.id + ':once'];
    if (p.status === 'done') break;
    const step = q.steps.find(s => s.id === p.stepId), selected = p.choices.dialogue;
    presence.sample(position, [q.giver, ...(step.target ? [step.target] : [])]); f.setTime(f.now() + 2000);
    const intent = selected?.stepId === step.id && selected.nodeId ? {kind: 'choice', optionId: p.choices.dialogueDefinition.nodes.find(v => v.id === selected.nodeId).options[0].id} : {kind: step.kind};
    const r = f.reader.performStory(q, intent, ctx); assert.equal(r.ok, true, JSON.stringify({intent, r}));
  }
  assert.equal(f.reader.claimQuest(q).ok, true);
  assert.deepEqual((await f.rare.reconcile()).receipts.map(r => r.entryId), ['so.rare.r09_canh_hoa_ep']);
});

test('KF1c solo historical schedules award each of seven market jobs after restart, with no area requirement', async () => {
  const event = occurrence(), at = Math.ceil(boundary(event.gameDay, event.startHour)) + 1;
  for (const {jobId} of tables.events.rows.find(e => e.id === 'cho_phien').jobModifiers) {
    const f = session(); seedTask(f, jobId, at); f.setTime(Math.ceil(boundary(event.gameDay + 50, 23)));
    const restart = createSoloRareItems(f.options), result = await restart.reconcile();
    assert.deepEqual(result.receipts.map(r => r.entryId), [eventId], jobId);
    assert.equal(result.receipts[0].sourceId, event.id);
    assert.equal(result.receipts[0].reference.taskId, 'j4:test.0');
  }
});

test('KF1c real G2 welder offer/accept/replay and food simulation feed the real solo producer and G16', async () => {
  const f = session(), trace = read('tests/v2/fixtures/g3e_traces.json').main.find(r => r.name === 'tho-1.25');
  f.store.set('v2.jobs4.account.solo', {tasks: [], xp: {tho_han: 800}, serial: 0});
  const foodTuning = read('content/v2/jobs_food.json'), foodCatalog = createFoodCatalog({...tables, details: foodTuning, soFood: read('content/v2/so/am_thuc.json')});
  const food = createBanhMiQuePlugin({tables, catalog: foodCatalog, tuning: foodTuning});
  const jobs = createSoloJobs4({store: f.store, tables, plugins: [welderPlugin, food], now: f.now, rng: () => trace.seed / 2 ** 32,
    policies: {tho_han: {offerContext: () => ({jobsTable: tables.jobs})}}});
  const ctx = {canPlay: true, age: '18+', accountCreatedAt: f.now(), playedMinutesToday: 0};
  const offer = jobs.offers('solo', ctx).find(o => o.jobId === 'tho_han');
  assert.equal(offer.available, true); assert.equal(offer.task.seed, trace.seed);
  jobs.accept('solo', {taskId: offer.taskId, reqId: 1}, ctx);
  f.setTime(f.now() + Math.ceil(trace.events.at(-1).atMs));
  assert.equal(jobs.finish('solo', {taskId: offer.taskId, reqId: 2, events: trace.events}, ctx).valid, true);
  assert.deepEqual((await f.rare.reconcile()).receipts.map(r => r.entryId), ['so.rare.r15_kinh_han_cu']);
  assert.equal(jobs.finish('solo', {taskId: offer.taskId, reqId: 3, events: trace.events}, ctx).replay, true);
  const event = occurrence(); f.setTime(Math.ceil(boundary(event.gameDay, event.startHour)));
  const o = jobs.offers('solo', ctx).find(o => o.jobId === 'banh_mi_que');
  assert.equal(o.available, true, JSON.stringify(o));
  const events = o.task.cues.flatMap(c => {
    const a = o.task.params.actions[c.id], end = c.targetAtMs;
    const make = (kind, atMs, value) => ({kind, atMs, reactionMs: atMs - c.visibleAtMs, payload: {cueId: c.id, orderId: c.orderId, stationId: c.stationId, ...(value === undefined ? {} : {value})}});
    return a.input === 'stroke' ? [make('pate', end - a.gestureMs, {phase: 'start', x: .02, y: .5}), make('pate', end, {phase: 'end', x: .98, y: .5})] : [make(a.kind, end, a.value)];
  }).sort((a, b) => a.atMs - b.atMs);
  jobs.accept('solo', {taskId: o.taskId, reqId: 4}, ctx); f.setTime(f.now() + events.at(-1).atMs);
  assert.equal(jobs.finish('solo', {taskId: o.taskId, reqId: 5, events}, ctx).valid, true);
  assert.ok((await f.rare.reconcile()).receipts.some(r => r.entryId === eventId));
});

test('KF1c missing G16 persists pending and later recovers once; unavailable story and cross-account stores cannot award', async () => {
  const f = session({g16: false}); claimFinal(f, plans[0]);
  const pending = await f.rare.reconcile(); assert.equal(pending.receipts[0].soPending, true);
  assert.equal((await f.backend.state()).data.entries[plans[0].entryId], undefined);
  const next = createSoloRareItems({...f.options, g16: f.so});
  const result = await next.reconcile(); assert.equal(result.receipts[0].soPending, false);
  assert.equal(result.receipts[0].foundAt, pending.receipts[0].foundAt);
  const missing = session({story: false}); claimFinal(missing, plans[0]);
  const noStory = await missing.rare.reconcile(); assert.equal(noStory.sources.story, 'unavailable'); assert.deepEqual(noStory.receipts, []);
  const foreign = createSoloRareItems({...missing.options, story: f.storyPort});
  assert.deepEqual((await foreign.reconcile()).receipts, []);
  seedTask(missing, 'giao_hang', missing.now(), false); seedTask(missing, 'taxi');
  assert.deepEqual((await missing.rare.reconcile()).receipts, []);
});

test('KF1c unready G16 keeps committed evidence pending, explicit sync recovers, and dispose drains blocked state', async () => {
  const f = session(); claimFinal(f, plans[0]);
  let ready;
  const pendingPort = {...f.so, ready: new Promise(resolve => { ready = resolve; })};
  const service = createSoloRareItems({...f.options, g16: pendingPort});
  const first = await service.reconcile();
  assert.equal(first.ok, true); assert.equal(first.receipts[0].soPending, true);
  assert.equal(first.sources.so, 'unavailable');
  assert.equal((await f.backend.state()).data.entries[plans[0].entryId], undefined);
  ready();
  const next = await service.reconcile(); assert.equal(next.receipts[0].soPending, false);
  assert.equal(next.receipts[0].foundAt, first.receipts[0].foundAt);
  let reading;
  const waitingPort = {...f.so, state: () => { reading?.(); return new Promise(() => {}); }};
  const entered = new Promise(resolve => { reading = resolve; });
  const waiting = createSoloRareItems({...f.options, g16: waitingPort});
  const work = waiting.reconcile(); await entered; waiting.dispose(); await waiting.whenIdle();
  assert.equal((await work).ok, false);
  const game = {v2: {getV2Enabled: () => true}};
  const boot = startRareItems(game, {identity: () => ({mode: 'solo', accountId: 'solo'}),
    g16: {...f.so, ready: new Promise(() => {})}, solo: f.options});
  assert.equal((await boot.ready).sources.so, 'unavailable'); boot.dispose(); await boot.whenIdle();
});

test('KF1c solo account maps use own keys and active G16 replacement cannot commit an old snapshot', async () => {
  const f = session({accountId: 'constructor'}); claimFinal(f, plans[0]);
  const result = await f.rare.reconcile(); assert.equal(result.receipts[0].soPending, false);
  const other = session(), old = {...other.so}; let active = old, entered, release;
  const began = new Promise(resolve => { entered = resolve; });
  old.state = () => { entered(); return new Promise(resolve => { release = resolve; }); };
  seedTask(other, 'giao_hang');
  const service = createSoloRareItems({...other.options, g16: () => active});
  const work = service.reconcile(); await began; active = {...other.so, backend: null};
  release(await other.backend.state());
  assert.equal((await work).ok, false); assert.equal(other.store.get(rareKey), undefined);
  assert.equal(other.store.get(soKey), undefined);
});

test('KF1c G20 quota, G18 memoryOnly and nested G16 transaction failure report unavailable without durable phantoms', async () => {
  const f = session(); claimFinal(f, plans[0]); const before = f.storage.getItem('hp3d.v2.solo.v1');
  f.storage.deny = true;
  assert.equal((await f.rare.reconcile()).ok, false); assert.equal(f.store.status().persistent, false);
  assert.equal(f.storage.getItem('hp3d.v2.solo.v1'), before);
  assert.equal(createLocalSoloStore({storage: f.storage}).get(rareKey), undefined);
  assert.equal((await f.backend.state()).ok, false);
  const memory = session(); memory.storage.deny = true;
  const saved = memory.reader.save({...memory.reader.state, wallet: 12345}); assert.equal(saved.memoryOnly, true);
  assert.equal((await memory.rare.reconcile()).ok, false);
  assert.throws(() => memory.facade.setItem(SOLO_SAVE_KEY, memory.reader.exportSave()), /unavailable/);
  const storage = disk(), base = createLocalSoloStore({storage}); let depth = 0, failNested = false;
  const wrapped = {...base, tx(fn) { depth++; try { if (failNested && depth === 2) throw Error('nested_failure'); return base.tx(fn); } finally { depth--; } }};
  const nested = session({storage, store: wrapped}); claimFinal(nested, plans[0]);
  const raw = storage.getItem('hp3d.v2.solo.v1'); failNested = true;
  assert.equal((await nested.rare.reconcile()).ok, false); assert.equal(storage.getItem('hp3d.v2.solo.v1'), raw);
  assert.equal(base.get(rareKey), undefined); assert.equal(base.get(soKey), undefined);
  failNested = false; assert.equal((await nested.rare.reconcile()).ok, true);
});

test('KF1c active G16 must stage confirmation for identical store/account, and seen-only imports do not earn R4', async () => {
  const f = session(); seedTask(f, 'giao_hang');
  const other = createSoloSo({store: f.store, catalog, accountId: 'other', now: f.now});
  const wrong = createSoloRareItems({...f.options, g16: {...f.so, backend: other}});
  assert.equal((await wrong.reconcile()).ok, false); assert.equal(f.store.get(soKey), undefined); assert.equal(f.store.get(rareKey), undefined);
  const wrongStore = createSoloRareItems({...f.options, g16: {...f.so, store: createLocalSoloStore({storage: disk()})}});
  const pending = await wrongStore.reconcile(); assert.equal(pending.receipts[0].soPending, true);
  assert.equal((await f.backend.command({action: 'import', requestId: '10000000-0000-4000-8000-000000000001', ids: keys})).ok, true);
  assert.ok(!(await f.rare.reconcile()).receipts.some(r => r.entryId === soId));
});

test('KF1c injected I1 boot uses actual G18/G20/G16, sync recovers dropped completions and disabled does zero work', async () => {
  const denied = new Proxy({}, {get() { assert.fail('disabled port access'); }});
  assert.equal(startRareItems({v2: {getV2Enabled: () => false}}, denied).enabled, false);
  const f = session(), game = {v2: {getV2Enabled: () => true}};
  const ports = {identity: () => ({mode: 'solo', accountId: 'solo'}), g16: f.so, solo: f.options};
  const service = startRareItems(game, ports); assert.equal((await service.ready).ok, true);
  claimFinal(f, plans[0]);
  assert.equal((await service.sync()).receipts[0].entryId, plans[0].entryId);
  assert.equal(startRareItems(game, ports), service);
  service.dispose(); await service.whenIdle(); assert.equal((await service.sync()).ok, false);
});

test('KF1c a committed source during an earlier refresh is reconciled by the coalesced open/completion request', async () => {
  const f = session(), game = {v2: {getV2Enabled: () => true}};
  let entered, release, refreshes = 0;
  const started = new Promise(resolve => { entered = resolve; }), gate = new Promise(resolve => { release = resolve; });
  const g16 = {...f.so, async refresh() {
    const state = await f.backend.state();
    if (++refreshes === 1) { entered(); await gate; }
    return state;
  }};
  const client = startRareItems(game, {identity: () => ({mode: 'solo', accountId: 'solo'}), g16, solo: f.options});
  await started; claimFinal(f, plans[0]); const opening = client.sync(); release();
  const result = await opening;
  assert.equal(result.receipts[0].entryId, plans[0].entryId); assert.equal(refreshes, 2);
  assert.equal((await f.backend.state()).data.entries[plans[0].entryId].state, 'confirmed');
  client.dispose(); await client.whenIdle();
});

test('KF1c online identity abort/teardown ignores stale replies, never falls back and drains unready ports', async () => {
  const game = {v2: {getV2Enabled: () => true}}, listeners = new Set();
  let owner = {mode: 'online', accountId: 'a', epoch: 1}, release, signal, refreshes = 0;
  const ports = {identity: () => owner, onIdentityChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    g16: {ready: Promise.resolve(), refresh: () => { refreshes++; }},
    request(path, options) { assert.equal(path, '/v1/rare_items/sync'); signal = options.signal; return new Promise(resolve => { release = resolve; }); }};
  const first = startRareItems(game, ports); await turn(); assert.ok(signal);
  owner = {...owner, accountId: 'b', epoch: 2}; for (const fn of listeners) fn();
  assert.equal(signal.aborted, true); release({ok: true, receipts: []}); await first.whenIdle(); assert.equal(refreshes, 0);
  assert.equal(listeners.size, 0);
  const unavailableService = startRareItems(game, {...ports, request: undefined, solo: new Proxy({}, {get() { assert.fail('online fell back to solo'); }})});
  assert.equal((await unavailableService.ready).ok, false); unavailableService.dispose();
  const waiting = startRareItems(game, {...ports, g16: {ready: new Promise(() => {})}});
  await turn(); waiting.dispose(); await waiting.whenIdle();
  assert.equal((await waiting.ready).ok, false);
});

test('KF1c identity snapshots survive in-place mutation and a new boot retires an old identity', async () => {
  const game = {v2: {getV2Enabled: () => true}}, owner = {mode: 'online', accountId: 'a', epoch: 1};
  let release, sentSignal;
  const first = startRareItems(game, {identity: () => owner, request(path, options) { sentSignal = options.signal; return new Promise(resolve => { release = resolve; }); }});
  await turn(); owner.accountId = 'b'; owner.epoch = 2;
  assert.equal(first.current(), false); assert.equal((await first.sync()).ok, false);
  assert.equal(sentSignal.aborted, true); release({ok: true}); await first.whenIdle();
  const a = startRareItems(game, {identity: () => ({mode: 'online', accountId: 'a'}), request: async () => ({ok: true})});
  await a.ready;
  const b = startRareItems(game, {identity: () => ({mode: 'online', accountId: 'b'}), request: async () => ({ok: true})});
  assert.notEqual(b, a); assert.equal(a.signal.aborted, true); assert.equal((await b.ready).ok, true); b.dispose();
});
