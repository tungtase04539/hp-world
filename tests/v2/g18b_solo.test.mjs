import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { loadV2Story } from '../../js/v2/story_content.js';
import { createSoloOrigin } from '../../js/v2/solo/origin.js';
import { createQuest3Solo } from '../../js/quest3_solo.js';
import { createTutorialSolo, SOLO_SAVE_KEY } from '../../js/quest3_solo_tutorial.js';
import { STARTER_ITEMS } from '../../js/shared/quest3_catalog.js';
import { convertChapter, convertSide, convertTasks } from '../../js/shared/v2/story/convert.js';
import { chapterGates, requirementFact, stateEventForStep, busEventForStep } from '../../js/shared/v2/story/gates.js';
import { originBonusActive } from '../../js/shared/v2/story/origins.js';
import { setV2StoryFlag } from '../../js/shared/v2/story/flags.js';
import { rankOf, shiftPay, dailyCap } from '../../js/shared/v2/econ.js';
import { advance } from '../../js/shared/quest3.js';

const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(fs.readFileSync(new URL(path.replace(/^\.\//, ''), root), 'utf8'));
const fetchJson = async path => read(path);
const content = {};
const loaded = await loadV2Story({ fetchJson, content });
const tables = loaded.tables;
const epoch = 1793894400000;
function session({ storage, now = () => epoch, returning = false } = {}) {
  const values = new Map();
  const solo = createQuest3Solo({ now, returning, storage: storage ?? { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) } });
  const origin = createSoloOrigin({ getState: () => solo.state, save: solo.save, tables, now });
  solo.useV2(origin);
  return { solo, origin };
}
const quest = (id, steps, requires = {}, extra = {}) => ({ id, version: 1, kind: 'main', status: 'live', phase: 'personal',
  title: { vi: 'Một việc', en: 'A task' }, summary: { vi: 'Một việc', en: 'A task' }, giver: { npcId: 'man_ga' },
  requires, repeat: { mode: 'once' }, steps: steps.map((s, i) => ({ id: `step${i}`, text: { vi: 'Tiếp', en: 'Next' }, ...s })), rewards: {},
  v2: { source: 'G13b', chapter: 'ch2' }, ...extra });

test('loader matches G18a conversions, appends without losing legacy rows, fetches once even concurrently', async () => {
  const calls = [], initial = { main: { quests: [{ id: 'legacy' }] }, dialogues: { dialogues: [{ id: 'legacy.d' }] } };
  const fake = async (path, options) => { calls.push(path); assert.ok(options.signal instanceof AbortSignal); return read(path); };
  const [a, b] = await Promise.all([loadV2Story({ fetchJson: fake, content: initial }), loadV2Story({ fetchJson: fake, content: initial })]);
  assert.equal(a, b);
  const expected = [...a.chapters.map(c => convertChapter(c, tables)), ...a.sides.map(c => convertSide(c, tables)), ...a.tasks.map(c => convertTasks(c, tables))];
  assert.deepEqual(['main', 'side', 'daily'].flatMap(k => initial[k].quests).filter(q => q.id !== 'legacy').map(q => q.id).sort(), expected.flatMap(p => p.quests).map(q => q.id).sort());
  assert.deepEqual(initial.dialogues.dialogues.slice(1).map(d => d.id).sort(), expected.flatMap(p => p.dialogues).map(d => d.id).sort());
  assert.equal(initial.main.quests[0].id, 'legacy');
  const count = calls.length;
  assert.equal(await loadV2Story({ fetchJson: () => assert.fail('second fetch'), content: initial }), a);
  assert.equal(count, 66);
  for (const k of ['main', 'side', 'daily']) assert.equal(new Set(initial[k].quests.map(q => q.id)).size, initial[k].quests.length);
});

test('choose once, all unfinished onboarding uses skipAll; four old starter items exactly once, wallet untouched', () => {
  for (const returning of [false, true]) {
    const { solo, origin } = session({ returning });
    solo.save({ ...solo.state, wallet: 128500, onboarding: { ...solo.state.onboarding, step: 'T8' } });
    const act = solo.act; let calls = 0;
    origin.attach({ ...solo, act: action => { assert.deepEqual(action, { type: 'skipAll' }); calls++; return act(action); } });
    assert.equal(origin.choose('unknown').error, 'bad_request');
    assert.equal(origin.choose('tho_cang').ok, true);
    assert.equal(calls, 1);
    assert.equal(solo.state.wallet, 128500);
    assert.equal(solo.state.onboarding.finished, true);
    assert.deepEqual(solo.state.entitlements, [...STARTER_ITEMS]);
    assert.deepEqual(solo.state.v2.items, tables.origins.rows.find(r => r.id === 'tho_cang').items);
    const before = solo.exportSave();
    assert.equal(origin.choose('tai_xe').error, 'already_chosen');
    assert.equal(solo.exportSave(), before);
  }
});

test('old save without v2 loads/exports byte-identically, including provider injection without a choice', () => {
  const { solo } = session();
  const before = solo.exportSave();
  const store = { getItem: k => k === SOLO_SAVE_KEY ? before : null, setItem: () => assert.fail('read must not save') };
  const restored = createTutorialSolo({ storage: store });
  assert.equal(restored.exportSave(), before);
  restored.useV2(createSoloOrigin({ getState: () => restored.state, save: restored.save, tables }));
  assert.equal(restored.exportSave(), before);
  assert.equal(Object.hasOwn(restored.state, 'v2'), false);
});

test('returning solo player without a quest save keeps the existing-player origin flow', () => {
  const { solo, origin } = session({ returning: true });
  assert.equal(solo.state.updatedAt, 0);
  assert.equal(origin.state().legacyAccount, true);
  assert.equal(origin.choose('tho_cang').ok, true);
  assert.equal(origin.state().legacyAccount, true);
  assert.equal(solo.state.wallet, 150000);
  assert.equal(session().origin.state().legacyAccount, false);
});

test('no provider: legacy story.1.1 and daily results match the captured untouched base', () => {
  for (const injected of [false, true]) {
  const result = [], readOld = name => read(`content/dot3q/${name}.json`);
  for (const q of [readOld('main').quests.find(q => q.id === 'story.1.1'), readOld('daily').quests[0]]) {
    const data = new Map(), solo = createQuest3Solo({ now: () => epoch, storage: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } });
    if (injected) solo.useV2(createSoloOrigin({ getState: () => solo.state, save: solo.save, tables, now: () => epoch }));
    const ctx = { gameHour: 10, dialogues: readOld('dialogues').dialogues };
    result.push(solo.startQuest(q, ctx));
    for (const step of q.steps) for (let i = 0; i < (step.count ?? 1); i++) result.push(solo.observeQuest(q, { kind: step.kind, target: step.target, eventId: `${step.id}.${i}`, serverAt: epoch, verified: true }, ctx));
    result.push(solo.claimQuest(q));
  }
  assert.equal(createHash('sha256').update(JSON.stringify(result)).digest('hex'), 'eb9ad947eab30b281f1134a06a2b839068bb45d06e07b5b310d2b26f355b7350');
  }
});

test('played time counts only visible running intervals <=30s, discards suspension and uses shared ten-hour boundary', () => {
  let clock = epoch;
  const { solo, origin } = session({ now: () => clock });
  origin.choose('tho_cang'); origin.tick();
  clock += 30000; assert.equal(origin.tick(), 30);
  clock += 31000; assert.equal(origin.tick(), 30);
  clock += 1000; origin.tick({ visible: false });
  clock += 100000; origin.tick({ visible: false });
  origin.tick(); clock += 5000; assert.equal(origin.tick(), 35);
  origin.tick({ running: false }); assert.equal(solo.state.v2.playedS, 35);
  const limit = tables.economy.origin.firstPlayedHours * 3600;
  for (const seconds of [limit - 1, limit, limit + 1]) {
    solo.save({ ...solo.state, v2: { ...solo.state.v2, playedS: seconds } });
    for (const job of tables.jobs.rows) assert.equal(origin.originBonus(job.id), originBonusActive(tables, { origin: 'tho_cang', jobId: job.id, playedSinceChoiceS: seconds }));
  }
});

test('solo facts, gates, verified state events and receipt events equal the G18a pure path; unknowns fail closed', () => {
  const { solo, origin } = session(); origin.choose('sinh_vien');
  solo.save({ ...solo.state, jobs: { guide: { level: 4, xp: 1000 }, musician: { level: 10, xp: 10000 } } });
  const facts = origin.facts();
  assert.deepEqual(facts.ranks, { huong_dan: rankOf(4), nghe_si: rankOf(10, { rankCap: 'tho' }) });
  for (const key of ['relLevels', 'qualityShifts', 'owns', 'reputation', 'shopLevel']) assert.equal(facts[key], null);
  assert.deepEqual(origin.v2State().v2Gates, chapterGates(loaded.chapters, loaded.sides, facts, tables));
  const step = requirementFact({ kind: 'rank', rank: 'tho' }), q = quest('v2story.parity', [step], { v2Gate: 'ch2' });
  assert.equal(solo.startQuest(q).ok, true);
  const row = Object.values(solo.state.quests)[0], fragment = stateEventForStep(q.steps[0], facts, tables);
  assert.deepEqual(fragment, { kind: 'job_rank', fact: step.fact });
  assert.equal(origin.advanceFacts([q]).length, 1);
  const after = Object.values(solo.state.quests)[0];
  const event = { ...fragment, verified: true, serverAt: epoch, eventId: `fact:${q.id}:${q.steps[0].id}:${row.cycle}` };
  assert.deepEqual(after, advance(q, row, event, { state: { age: 18, doneQuests: [], features: {}, ...origin.v2State() }, now: { gameHour: 10, utcMs: epoch } }).progress);
  assert.equal(after.status, 'done');
  assert.deepEqual(after.eventIds, [`fact:${q.id}:${q.steps[0].id}:${row.cycle}`]);
  assert.deepEqual(origin.advanceFacts([q]), []);
  assert.equal(solo.startQuest(quest('v2story.closed', [requirementFact({ kind: 'owns', what: 'room' })], { v2Gate: 'ch5' })).ok, false);
  const jobStep = { kind: 'job', fact: { jobIds: ['huong_dan'], rank: 'tho' } }, jobQuest = quest('v2story.receipt', [jobStep]);
  assert.equal(solo.startQuest(jobQuest).ok, true);
  const receipt = { accountId: 'solo', offerId: 'offer1', jobId: 'guide', amount: 100, xp: 10 };
  assert.ok(busEventForStep(jobStep, 'v2.legacy.jobs3.shift_paid', receipt, facts, tables));
  assert.equal(origin.observeBus([jobQuest], 'v2.legacy.jobs3.shift_paid', receipt, 'offer1')[0].events.length, 1);
  assert.equal(Object.values(solo.state.quests).find(p => p.questId === jobQuest.id).status, 'done');
});

test('việc phố claim uses shiftPay with the same rank, quality, duration, earnedToday and age, exactly once', () => {
  const { solo, origin } = session(); origin.choose('sinh_vien');
  solo.save({ ...solo.state, jobs: { guide: { level: 4, xp: 1000 } } });
  const step = { kind: 'goto', target: { landmarkId: 'station', radiusM: 4 } };
  const sample = Object.values(content).flatMap(x => x.quests ?? []).find(q => q.v2?.pay?.jobId === 'huong_dan');
  const q = quest('v2vp.parity', [step], {}, { kind: 'daily', repeat: { mode: 'daily' }, v2: { source: 'G13c', task: 'parity', pay: sample.v2.pay } });
  assert.equal(solo.startQuest(q).ok, true);
  solo.observeQuest(q, { kind: 'goto', target: step.target, eventId: 'arrived', serverAt: epoch, verified: true });
  const expected = shiftPay(tables.economy, { rank: 'tho', seconds: q.v2.pay.payMinutes * 60, quality: 1, minutesWorkedToday: 0, earnedToday: 0, dailyCap: dailyCap(tables.economy, 0) });
  assert.equal(solo.claimQuest(q).ok, true);
  assert.equal(solo.state.wallet, 150000 + expected);
  assert.equal(solo.state.v2.earnings.length, 1);
  assert.equal(solo.claimQuest(q).ok, false);
  const pastCap = tables.economy.dailyCaps.first;
  solo.save({ ...solo.state, v2: { ...solo.state.v2, earnings: [{ day: new Date(epoch + 7 * 3600000).toISOString().slice(0, 10), money: pastCap }] } });
  assert.equal(origin.claimMoney(q), shiftPay(tables.economy, { rank: 'tho', seconds: q.v2.pay.payMinutes * 60, quality: 1, earnedToday: pastCap, dailyCap: dailyCap(tables.economy, 0) }));
});

test('three active daily tasks maximum; blocked localStorage falls back to the same in-memory solo save', () => {
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } };
  const { solo, origin } = session({ storage: blocked });
  assert.equal(origin.choose('tai_xe').ok, true);
  assert.equal(solo.state.v2.origin, 'tai_xe');
  for (let i = 0; i < 4; i++) {
    const q = quest(`v2vp.limit${i}`, [{ kind: 'goto' }], {}, { kind: 'daily', repeat: { mode: 'daily' }, v2: { source: 'G13c', task: `limit${i}` } });
    const result = solo.startQuest(q); assert.equal(result.ok, i < 3);
    if (i === 3) assert.equal(result.reason, 'daily_limit');
  }
  assert.equal(JSON.parse(solo.exportSave()).version, 1);
});

test('v2 dialogue choices reuse G18a exclusive flags and keep the pinned definitions', () => {
  const { solo, origin } = session(); origin.choose('sinh_vien');
  const flags = { f_ch0_sinh_vien_giao_te: true }, d = { id: 'v2d.probe', nodes: [{ id: 'a', options: [{ id: 'b', effect: { type: 'setLocalFlag', value: 'f_ch0_sinh_vien_nghe_si' } }] }] };
  const row = { choices: { flags, dialogueDefinition: d, dialogue: { nodeId: 'a' } } };
  assert.deepEqual(origin.storyProgress(row, { kind: 'choice', optionId: 'b' }).choices.flags, setV2StoryFlag(flags, 'f_ch0_sinh_vien_nghe_si', [d]));
  assert.equal(origin.storyProgress(row, { kind: 'choice', optionId: 'b' }).choices.dialogueDefinition, d);
});

test('denied localStorage property can recover for v2; no opt-in keeps the base exception', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage'), denied = new Error('storage denied');
  try {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw denied; } });
    assert.throws(() => createTutorialSolo(), error => error === denied);
    const solo = createQuest3Solo({ now: () => epoch, onStorageError: error => {
      assert.equal(error, denied);
      return { getItem() { throw error; }, setItem() { throw error; } };
    } });
    const origin = createSoloOrigin({ getState: () => solo.state, save: solo.save, tables, now: () => epoch });
    solo.useV2(origin);
    assert.equal(origin.choose('tho_cang').ok, true);
    assert.equal(solo.state.wallet, 150000);
    assert.equal(solo.state.v2.origin, 'tho_cang');
    assert.equal(solo.state.onboarding.finished, true);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});
