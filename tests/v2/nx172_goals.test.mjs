import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GOALS_VERSION, GOAL_NGUOI_HAI_PHONG, evaluateNguoiHaiPhong} from '../../js/shared/v2/goals.js';
import {createSoloTitles} from '../../js/v2/solo/titles.js';
import {createSoloGoals} from '../../js/v2/solo/goals.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloStoryFactsReader} from '../../js/v2/solo/story_facts.js';
import {chapterClaims} from '../../js/shared/v2/story/side_arcs.js';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {JOB_XP_THRESHOLDS} from '../../js/shared/jobs3.js';
import {roadmapViewModel, mount, createRepTransport, installSoloRoadmap} from '../../js/phone/rep.js';
import {registerPhoneApp, visiblePhoneApps} from '../../js/phone/registry.js';
import {withTestDOM, deferred, turn} from '../../tools/qa/i1d_test_support.mjs';

const content = name => JSON.parse(readFileSync(new URL('../../content/v2/' + name + '.json', import.meta.url), 'utf8'));
const tables = Object.fromEntries(['economy', 'jobs', 'ranks', 'npc_index'].map(name => [name, content(name)]));
const chapters = Array.from({length: 6}, (_, i) => content('story/ch' + (i + 1)));
const groups = ['port', 'food', 'transport', 'service'];
const jobs = groups.map(group => tables.jobs.rows.find(row => row.group === group));
const jobGroups = Object.fromEntries(tables.jobs.rows.map(row => [row.id, row.group]));
const npcIds = tables.npc_index.rows.slice(0, 20).map(row => row.id);
const facts = (overrides = {}) => ({
  chaptersDone: chapters.map(row => row.id), soPct: 90,
  ranks: Object.fromEntries(jobs.map(row => [row.id, 'tho'])), jobGroups,
  relLevels: Object.fromEntries(npcIds.map(id => [id, 'than'])), ...overrides,
});
const progress = row => row.criteria.filter(criterion => criterion.met).length;
const state = pct => ({progress: {overall: {pct}}});

test('NX172 Provides: exports, exact schema, source citation and required declarations', () => {
  assert.equal(GOALS_VERSION, 'goals/1');
  assert.equal(GOAL_NGUOI_HAI_PHONG.id, 'goal_nguoi_hai_phong');
  assert.equal(GOAL_NGUOI_HAI_PHONG.title, 'title_nguoi_hai_phong');
  assert.deepEqual(GOAL_NGUOI_HAI_PHONG.criteria, {
    chapters: 6, soPct: 90, rankMin: 'tho', groups, npcMin: 'than', npcCount: 20,
  });
  for (const [path, pattern] of [
    ['js/shared/v2/goals.js', /export function evaluateNguoiHaiPhong\(/],
    ['js/shared/v2/goals.js', /export const GOALS_VERSION\s*=\s*'goals\/1'/],
    ['js/v2/solo/goals.js', /export function createSoloGoals\(/],
    ['js/v2/solo/titles.js', /export function (grantSoloTitle|createSoloTitles)\(/],
    ['js/phone/rep.js', /title_/],
  ]) assert.match(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'), pattern, path);
  assert.match(readFileSync(new URL('../../js/shared/v2/goals.js', import.meta.url), 'utf8'), /design\/gameplay-v2\/GDD\.md:75/);
  assert.ok(Object.isFrozen(GOAL_NGUOI_HAI_PHONG.criteria.groups));
});

const cases = [
  ['six chapters / ninety percent / four groups / twenty than', {}, true, 4],
  ['five chapters', {chaptersDone: chapters.slice(0, 5).map(row => row.id)}, false, 3],
  ['chapter zero cannot replace chapter six', {chaptersDone: ['ch0', ...chapters.slice(0, 5).map(row => row.id)]}, false, 3],
  ['duplicate chapter cannot replace chapter six', {chaptersDone: ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch5']}, false, 3],
  ['eighty nine percent', {soPct: 89}, false, 3],
  ['fraction below ninety is not rounded up', {soPct: 89.999}, false, 3],
  ['three job groups', {ranks: Object.fromEntries(jobs.slice(0, 3).map(row => [row.id, 'tho']))}, false, 3],
  ['apprentice in one group', {ranks: {...facts().ranks, [jobs[3].id]: 'hoc_viec'}}, false, 3],
  ['higher ranks count', {ranks: Object.fromEntries(jobs.map((row, i) => [row.id, i % 2 ? 'chu' : 'tho_ca']))}, true, 4],
  ['nineteen close NPCs', {relLevels: Object.fromEntries(npcIds.slice(0, 19).map(id => [id, 'than']))}, false, 3],
  ['quen is below than', {relLevels: Object.fromEntries(npcIds.map(id => [id, 'quen']))}, false, 3],
  ['one quen among nineteen than', {relLevels: {...facts().relLevels, [npcIds[19]]: 'quen'}}, false, 3],
  ['tri ky counts', {relLevels: Object.fromEntries(npcIds.map(id => [id, 'tri_ky']))}, true, 4],
];
for (const [label, overrides, met, completed] of cases) test('NX172 evaluator: ' + label, () => {
  const input = facts(overrides), before = structuredClone(input), result = evaluateNguoiHaiPhong(input);
  assert.equal(result.met, met); assert.equal(progress(result), completed);
  assert.deepEqual(result.criteria.map(row => row.id), ['chapters', 'soPct', 'jobGroups', 'npcs']);
  assert.deepEqual(result.criteria.map(row => row.need), [6, 90, 4, 20]);
  assert.deepEqual(input, before);
});

test('NX172 evaluator: malformed and hostile facts fail closed without throwing', () => {
  const bad = [undefined, null, true, 6, 'complete', [], {},
    facts({chaptersDone: 6}), facts({soPct: '90'}), facts({soPct: NaN}), facts({soPct: Infinity}), facts({soPct: 101}),
    facts({ranks: []}), facts({jobGroups: null}), facts({relLevels: []}),
    facts({relLevels: Object.fromEntries(npcIds.map((_, i) => ['unknown_' + i, 'than']))}),
    new Proxy({}, {get() { throw Error('hostile getter'); }}),
    Object.defineProperty(facts(), 'chaptersDone', {get() { throw Error('getter'); }}),
  ];
  for (const input of bad) {
    const result = evaluateNguoiHaiPhong(input);
    assert.equal(result.met, false); assert.equal(result.criteria.length, 4);
    for (const row of result.criteria) {
      assert.equal(typeof row.met, 'boolean'); assert.ok(Number.isFinite(row.have)); assert.ok(Number.isFinite(row.need));
    }
  }
});

test('NX172 evaluator: many jobs in one group and invalid ranks cannot replace four groups', () => {
  const ranks = Object.fromEntries(tables.jobs.rows.filter(row => row.group === 'port').map(row => [row.id, 'chu']));
  assert.equal(evaluateNguoiHaiPhong(facts({ranks})).criteria[2].have, 1);
  assert.equal(evaluateNguoiHaiPhong(facts({ranks: {...facts().ranks, [jobs[0].id]: 'unknown'}})).met, false);
});

test('NX172 solo: real story projection, idempotent titles, persistence and transaction rollback', async () => withTestDOM(async ({storage}) => {
  const store = createLocalSoloStore({storage});
  store.set('v2.jobs4.account.solo', {xp: Object.fromEntries(jobs.map(row => [row.id, JOB_XP_THRESHOLDS[3]]))});
  store.set('npc80:solo', {state: {npcs: Object.fromEntries(npcIds.map(id => [id, {points: REL_LEVELS.find(row => row.id === 'than').min}]))}});
  const claims = Object.fromEntries(chapterClaims(chapters).map(row => [row.lastQuestId, {questId: row.lastQuestId, status: 'claimed'}]));
  const readFacts = createSoloStoryFactsReader({getState: () => ({}), tables: {...tables, chapters},
    getDurableState: () => ({quests: claims}), context: () => ({store, solo: () => ({store})})});
  let pct = 89, current = true;
  const goals = createSoloGoals({store, readFacts, soState: () => state(pct), jobs: tables.jobs.rows, current: () => current});
  const titles = createSoloTitles({store});
  assert.equal(goals.read().goals[0].met, false); assert.deepEqual(titles.list(), []);
  pct = 90;
  assert.throws(() => store.tx(() => { assert.equal(goals.read().goals[0].met, true); throw Error('rollback'); }), /rollback/);
  assert.deepEqual(titles.list(), []);
  const [a, b] = await Promise.all([goals.read(), goals.read()]);
  assert.deepEqual(a, b); assert.equal(a.schema, 'goals/1'); assert.equal(a.goals[0].met, true);
  assert.deepEqual(a.titles, [{item_id: 'title_nguoi_hai_phong', quantity: 1}]);
  assert.deepEqual(titles.grant('title_nguoi_hai_phong'), {granted: false});
  assert.deepEqual(titles.grant('title_future_package'), {granted: true});
  assert.deepEqual(titles.grant('title_future_package'), {granted: false});
  for (const id of ['hat', 'title_', 'title_bad-name', 'title_' + 'x'.repeat(64)]) assert.throws(() => titles.grant(id), /invalid_title/);
  const reopened = createSoloTitles({store: createLocalSoloStore({storage})});
  assert.deepEqual(reopened.list(), [{item_id: 'title_future_package', quantity: 1}, {item_id: 'title_nguoi_hai_phong', quantity: 1}]);
  pct = 0;
  assert.equal(goals.read().goals[0].met, false); assert.equal(goals.read().titles.length, 2, 'held title remains held');
  current = false; assert.throws(() => goals.read(), /unavailable/);
}));

const response = () => ({schema: 'goals/1', goals: [{id: GOAL_NGUOI_HAI_PHONG.id, title: GOAL_NGUOI_HAI_PHONG.title,
  ...evaluateNguoiHaiPhong(facts({chaptersDone: chapters.slice(0, 5).map(row => row.id)}))}],
  titles: [{item_id: 'title_nguoi_hai_phong', quantity: 1}, {item_id: 'title_future_package', quantity: 2},
    {item_id: 'starter_hat', quantity: 1}, {item_id: 'titlex_decoy', quantity: 1}]});

for (const online of [true, false]) for (const lang of ['vi', 'en']) test(`NX172 phone ${online ? 'online' : 'solo'} ${lang}: roadmap numbers, all titles and existing boards`, () => withTestDOM(async ({host}) => {
  const calls = [], data = response(), model = roadmapViewModel(data, {lang});
  assert.equal(model.title, lang === 'vi' ? 'Lộ trình' : 'Roadmap');
  assert.match(model.summary, /3\/4/); assert.equal(model.criteria.length, 4); assert.equal(model.titles.length, 2);
  const game = {net: {online, economyAccountId: () => 'fixture'}, v2: {getV2Enabled: () => true,
    whenV2Ready: async () => ({enabled: true, ports: {request: async ({path}) => {
      calls.push(path);
      if (path === '/v1/goals') return {ok: true, data};
      if (path === '/v1/rep') return {ok: true, data: {jobs: [{id: 'boc_xep', name: {vi: 'Bốc xếp', en: 'Stevedore'}}]}};
      if (path.startsWith('/v1/rep/board?')) return {ok: true, data: {available: true, rows: []}};
      assert.fail('unexpected request ' + path);
    }}})}, ...(!online ? {goals: {read: () => data}} : {})};
  const stop = mount(host, {game, lang, solo: !online});
  try {
    await stop.ready;
    const card = host.querySelector('.v2-rep-roadmap'); assert.ok(card);
    assert.match(card.textContent, new RegExp(lang === 'vi' ? 'Lộ trình' : 'Roadmap'));
    for (const number of ['3/4', '5/6', '90/90', '4/4', '20/20']) assert.ok(card.textContent.includes(number), number);
    assert.match(card.textContent, lang === 'vi' ? /Người Hải Phòng/ : /Hai Phong local/); assert.match(card.textContent, /future package/); assert.doesNotMatch(card.textContent, /title_/);
    assert.doesNotMatch(card.textContent, /starter_hat|titlex_decoy/); assert.equal(card.querySelector('svg text'), null); assert.equal(card.querySelectorAll('svg.v2-rep-check').length, 4);
    assert.equal(card.querySelectorAll('li').length, 6);
    assert.equal(host.querySelectorAll('.v2-rep-tabs button').length, online ? 4 : 0);
    assert.equal(!!host.querySelector('.v2k-solo-only-card'), !online);
    assert.equal(calls.filter(path => path === '/v1/goals').length, online ? 1 : 0);
  } finally { stop(); }
  assert.equal(host.children.length, 0);
}));

test('NX172 phone: roadmap failure keeps boards usable, retry only reloads goals', () => withTestDOM(async ({host}) => {
  let attempts = 0, boards = 0;
  const game = {net: {online: true}, v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true,
    ports: {request: async ({path}) => {
      if (path === '/v1/goals') { if (++attempts === 1) throw Error('offline'); return {ok: true, data: response()}; }
      if (path === '/v1/rep/player') return {ok: true, data: {schema: 'player-rep/1', total: 0, zones: {}}};
      boards++; return {ok: true, data: path === '/v1/rep' ? {jobs: []} : {available: true, rows: []}};
    }}})}};
  const stop = mount(host, {game, lang: 'en'});
  try {
    await stop.ready;
    const card = host.querySelector('.v2-rep-roadmap'); assert.match(card.textContent, /Unable to load/);
    assert.equal(host.querySelectorAll('.v2-rep-tabs button').length, 4);
    card.querySelector('button').click(); await turn(); await turn();
    assert.match(card.textContent, /3\/4/); assert.equal(attempts, 2); assert.equal(boards, 2);
  } finally { stop(); }
}));

test('NX172 phone: late goals response cannot repaint a closed view', () => withTestDOM(async ({host}) => {
  const pending = deferred();
  const game = {net: {online: false}, goals: {read: () => pending.promise},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true})}};
  const stop = mount(host, {game, solo: true}); await turn(); stop(); host.textContent = 'replacement';
  pending.resolve(response()); await stop.ready; assert.equal(host.textContent, 'replacement');
}));

test('NX172 phone: a pending goals request does not hold up existing boards', () => withTestDOM(async ({host}) => {
  const pending = deferred();
  const game = {net: {online: true}, v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true,
    ports: {request: async ({path}) => path === '/v1/goals' ? pending.promise :
      {ok: true, data: path === '/v1/rep' ? {jobs: []} : {available: true, rows: []}}}})}};
  const stop = mount(host, {game, lang: 'en'});
  try {
    await turn(); await turn();
    assert.equal(host.querySelectorAll('.v2-rep-tabs button').length, 4);
    assert.ok(host.querySelector('.v2k-empty-state'));
  } finally {stop(); pending.resolve({ok: true, data: response()}); await stop.ready;}
}));

test('NX172 direct reputation transport shares auth/current guards for GET goals', async () => {
  const calls = []; let current = true;
  const api = createRepTransport({baseUrl: 'http://local.invalid', authHeaders: async () => ({authorization: 'Bearer fixture'}),
    current: () => current, fetch: async (url, options) => {calls.push({url, method: options.method}); return {ok: true, json: async () => response()};}});
  assert.deepEqual(await api.goals(), response()); assert.deepEqual(calls, [{url: 'http://local.invalid/v1/goals', method: 'GET'}]);
  current = false; await assert.rejects(api.goals(), /account_changed/); assert.equal(calls.length, 1);
});

test('NX172 solo launcher: session wiring makes Reputation reachable and restores the existing registration', () => withTestDOM(async ({host}) => {
  const original = {id: 'rep', solo: false, title: {vi: 'Danh tiếng', en: 'Reputation'}, mount() {assert.fail('old online-only app mounted');}};
  const removeOriginal = registerPhoneApp(original);
  const game = {net: {online: false}, goals: {read: response}, v2: {getV2Enabled: () => true}};
  assert.equal(visiblePhoneApps(true).some(app => app.id === 'rep'), false);
  const release = installSoloRoadmap(game);
  try {
    const app = visiblePhoneApps(true).find(app => app.id === 'rep'); assert.ok(app); assert.equal(app.solo, true);
    app.mount(host, {game, solo: true, lang: 'vi'}, {});
    await turn(); await turn();
    assert.ok(host.querySelector('.v2-rep-roadmap')); assert.match(host.textContent, /3\/4/);
  } finally {release();}
  assert.equal(host.children.length, 0); assert.equal(visiblePhoneApps(true).some(app => app.id === 'rep'), false);
  assert.equal(visiblePhoneApps(false).find(app => app.id === 'rep'), original);
  removeOriginal();
}));

test('NX172 solo launcher: boot registration does not construct DOM icons', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let release;
  try {
    delete globalThis.document;
    release = installSoloRoadmap({net: {online: false}});
    assert.ok(visiblePhoneApps(true).some(app => app.id === 'rep'));
  } finally {
    release?.();
    if (descriptor) Object.defineProperty(globalThis, 'document', descriptor);
  }
});
