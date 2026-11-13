import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloTitles} from '../../js/v2/solo/titles.js';
import {mount} from '../../js/phone/npc_contacts.js';
import {withTestDOM, turn} from '../../tools/qa/i1d_test_support.mjs';
import {snapshot, controlled, ID, T} from './fixtures/nx116/snapshots.mjs';

const MIN = REL_LEVELS.find(row => row.id === 'tri_ky').min;
const LINH = 'npc.n01_linh', TITLE = 'title_tri_ky_n01_linh';
const rules = () => import('../../js/shared/v2/npc80/tri_ky.js');
const solo = () => import('../../js/v2/solo/tri_ky.js');
const settle = async () => {await turn(); await turn();};
const key = (host, value) => host.querySelector(`[data-i1-key="${value}"]`);
async function click(button) {assert.ok(button); assert.equal(button.disabled, false); button.click(); await settle();}

function persistent() {
  const data = new Map(); let writes = 0;
  const storage = {getItem: key => data.get(key) ?? null, setItem(key, value) {writes++; data.set(key, value);}};
  return {store: createLocalSoloStore({storage}), storage, get writes() {return writes;}};
}
function state(points = MIN) {
  return {state: {npcs: {[LINH]: {points, talkDays: {'1': true}, purchaseDays: {}, giftDays: {}},
    'npc.n02_binh': {points: MIN + 1}, 'npc.n03_an': {points: MIN - 1},
    n01_linh: {points: MIN}, 'npc.Invalid': {points: MIN}, 'npc.n04_bad': {points: '260'}},
    completions: {done: 'favour:' + LINH}}, receipts: {existing: {ok: true}}};
}

test('NX202 pure version, canonical title IDs and rule errors', async () => {
  const {TRI_KY_VERSION, triKyTitleId} = await rules();
  assert.equal(TRI_KY_VERSION, 'tri-ky/1'); assert.equal(triKyTitleId(LINH), TITLE);
  assert.equal(triKyTitleId('npc.generic_09'), 'title_tri_ky_generic_09');
  for (const bad of [null, undefined, {}, 1, '', 'n01_linh', 'npc.', 'npc.Bad', 'npc.a-b', 'npc.a.b', ' npc.a', 'npc.a\n']) {
    assert.equal(triKyTitleId(bad)?.ok, false, String(bad)); assert.equal(typeof triKyTitleId(bad).code, 'string');
  }
});

test('NX202 eligibility uses shared REL_LEVELS: 259/260, higher and malformed points', async () => {
  const {triKyEligible} = await rules();
  assert.equal(MIN, 260); assert.equal(triKyEligible(MIN - 1), false); assert.equal(triKyEligible(MIN), true);
  assert.equal(triKyEligible(MIN + 1), true); assert.equal(triKyEligible(Number.MAX_SAFE_INTEGER), true);
  for (const bad of [-1, MIN - 0.5, NaN, Infinity, '260', null, {}, undefined]) assert.equal(triKyEligible(bad), false);
});

test('NX202 generic vi/en title templates remain plain strings', async () => {
  const {triKyTitleText} = await rules();
  assert.equal(triKyTitleText('Linh', 'vi'), 'Tri kỷ của Linh');
  assert.equal(triKyTitleText('Linh', 'en'), 'Kindred spirit of Linh');
  assert.equal(triKyTitleText('Yến'), 'Tri kỷ của Yến');
  assert.equal(triKyTitleText('<b>Linh</b>', 'en'), 'Kindred spirit of <b>Linh</b>');
});

test('NX202 awards are sorted, unique, canonical, pure and tolerant of malformed rows', async () => {
  const {triKyAwards} = await rules();
  const rows = [{npcId: 'npc.z_02', points: MIN}, {npc_id: LINH, points: MIN},
    {npcId: LINH, points: MIN + 1}, {npcId: 'npc.below', points: MIN - 1},
    {npcId: 'npc.Invalid', points: MIN}, {npcId: 'n01_linh', points: MIN},
    {npcId: 'npc.string_points', points: '260'}, null, {}];
  const before = structuredClone(rows);
  assert.deepEqual(triKyAwards(rows), [TITLE, 'title_tri_ky_z_02']); assert.deepEqual(rows, before);
  assert.equal(Object.isFrozen(rows), false, 'caller data stays mutable');
  for (const bad of [undefined, null, {}, 'rows']) assert.deepEqual(triKyAwards(bad), []);
});

test('NX202 persistent solo uses NX172 titles in one durable transaction and survives reopen', async () => {
  const {createSoloTriKy} = await solo(), f = persistent();
  f.store.set('npc80:solo', state()); f.store.set('npc80:other', state(MIN - 1));
  const before = f.store.get('npc80:solo'), oldWrites = f.writes;
  const adapter = createSoloTriKy({store: f.store, accountId: 'solo'});
  const expected = {titles: [{npcId: LINH, titleId: TITLE}, {npcId: 'npc.n02_binh', titleId: 'title_tri_ky_n02_binh'}]};
  assert.deepEqual(adapter.read(), expected); assert.equal(f.writes, oldWrites + 1, 'all titles commit together');
  for (let i = 0; i < 3; i++) assert.deepEqual(adapter.read(), expected);
  assert.equal(f.writes, oldWrites + 1, 'replays make no durable write');
  assert.deepEqual(createSoloTitles({store: f.store}).list(), [{item_id: TITLE, quantity: 1}, {item_id: 'title_tri_ky_n02_binh', quantity: 1}]);
  assert.deepEqual(f.store.get('npc80:solo'), before); assert.deepEqual(f.store.get('npc80:other'), state(MIN - 1));
  const reopened = createLocalSoloStore({storage: f.storage});
  assert.deepEqual(createSoloTriKy({store: reopened, accountId: 'solo'}).read(), expected);
});

test('NX202 solo 259 and account scope; current guard and caller rollback preserve the store', async () => {
  const {createSoloTriKy} = await solo(), f = persistent(); let current = true;
  f.store.set('npc80:a', {state: {npcs: {[LINH]: {points: MIN - 1}}}});
  f.store.set('npc80:b', {state: {npcs: {[LINH]: {points: MIN}}}});
  const adapter = createSoloTriKy({store: f.store, accountId: 'a', current: () => current});
  assert.deepEqual(adapter.read(), {titles: []}); assert.equal(f.store.get('v2.titles'), undefined);
  current = false; assert.throws(() => adapter.read(), /unavailable/); assert.equal(f.store.get('v2.titles'), undefined);
  const other = createSoloTriKy({store: f.store, accountId: 'b'});
  assert.throws(() => f.store.tx(() => {assert.deepEqual(other.read(), {titles: [{npcId: LINH, titleId: TITLE}]}); throw Error('rollback');}), /rollback/);
  assert.equal(f.store.get('v2.titles'), undefined);
  assert.deepEqual(other.read(), {titles: [{npcId: LINH, titleId: TITLE}]});
});

test('NX202 non-persistent solo reads do not change memory, call set, or enter a write transaction', async () => {
  const {createSoloTriKy} = await solo();
  const memory = createLocalSoloStore({storage: null}); memory.set('npc80:solo', state());
  const before = memory.get('npc80:solo'); let sets = 0, transactions = 0;
  const store = {...memory, set(...args) {sets++; return memory.set(...args);}, tx(fn) {transactions++; return memory.tx(fn);}};
  assert.deepEqual(createSoloTriKy({store, accountId: 'solo'}).read(), {titles: []});
  assert.equal(sets, 0); assert.equal(transactions, 0); assert.equal(memory.get('v2.titles'), undefined);
  assert.deepEqual(memory.get('npc80:solo'), before);
});

for (const lang of ['vi', 'en']) for (const online of [false, true]) {
  test(`NX202 ${lang} ${online ? 'online' : 'solo'} contact detail badge and lazy read preserve Hẹn gặp`, () => withTestDOM(async ({host}) => {
    const f = persistent(), source = controlled(snapshot({points: MIN - 1})), requests = [];
    const npc = {...source.service, store: f.store, accountId: 'solo', current: () => true};
    f.store.set('npc80:solo', {state: {npcs: {[ID]: {points: MIN - 1}}}});
    const ready = {enabled: true, ports: {request: async request => {requests.push(request); return {data: {titles: []}};}}};
    const game = {net: {online, cfg:{v2:true}, weatherClock: () => ({now: T}), economyAccountId: () => online ? 'nx202-player' : null},
      v2: {getV2Enabled: () => true, whenV2Ready: async () => ready, solo: name => name === 'npc' ? npc : null}};
    const stop = mount(host, {game, lang}, {service: source.service, meetPorts: {fetch: async () => ({ok: false})}});
    try {
      await stop.ready; assert.equal(requests.length, 0); assert.equal(f.store.get('v2.titles'), undefined);
      assert.equal(host.querySelector('[data-tri-ky]'), null, 'list has no detail badge');
      await click(key(host, 'contact:' + ID)); assert.equal(host.querySelector('[data-tri-ky]'), null);
      assert.ok(key(host, 'meet'), 'the Thân meeting action remains');
      if (online) {assert.equal(requests.length, 1); assert.equal(requests[0].path, '/v1/npc/tri-ky'); assert.equal(requests[0].method, 'GET');}
      else assert.equal(f.store.get('v2.titles'), undefined);
      const relationship = snapshot({points: MIN});
      if (!online) f.store.set('npc80:solo', {state: relationship.relationship});
      source.publish(relationship); await settle();
      const badge = host.querySelector('[data-tri-ky]'); assert.ok(badge);
      assert.equal(badge.textContent, lang === 'en' ? 'Kindred spirit of Yến' : 'Tri kỷ của Chị Yến');
      assert.equal(badge.tagName, 'SPAN'); assert.equal(host.querySelectorAll('[data-tri-ky]').length, 1);
      assert.equal(key(host, 'meet').textContent, lang === 'en' ? 'Set meeting point' : 'Đặt điểm hẹn');
      if (online) assert.equal(requests.length, 2, 'an open detail reaching Tri kỷ reconciles its title');
      else assert.deepEqual(createSoloTitles({store: f.store}).list(), [{item_id: 'title_tri_ky_n21_chi_yen', quantity: 1}]);
      const beforeRequests = requests.length, beforeWrites = f.writes, refresh = key(host, 'refresh');
      source.publish(); await settle(); assert.equal(key(host, 'refresh'), refresh);
      assert.equal(requests.length, beforeRequests); assert.equal(f.writes, beforeWrites);
      await click(key(host, 'back')); assert.equal(host.querySelector('[data-tri-ky]'), null);
      await click(key(host, 'contact:' + ID));
      if (online) assert.equal(requests.length, beforeRequests + 1, 'reopening reconciles again');
      assert.deepEqual(source.value.relationship, relationship.relationship, 'contact reads never change relationship gains');
    } finally {stop(); assert.equal(source.counts.listeners, 0); assert.equal(source.counts.disposals, 0);}
  }));
}

test('NX202FU badge follows localized names, live renames and Vietnamese fallback as plain text', () => withTestDOM(async ({host}) => {
  for (const lang of ['vi', 'en']) {
    const value = structuredClone(snapshot({points: MIN}));
    value.contacts[0].name = {vi: 'Chị <Yến>', en: '<Yen> & friends'};
    const source = controlled(value);
    const game = {v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true})}};
    const stop = mount(host, {game, lang}, {service: source.service, meetPorts: {fetch: async () => ({ok: false})}});
    try {
      await stop.ready; await click(key(host, 'contact:' + ID));
      const title = () => host.querySelector('[data-tri-ky]');
      assert.equal(title().textContent, lang === 'en' ? 'Kindred spirit of <Yen> & friends' : 'Tri kỷ của Chị <Yến>');
      const renamed = structuredClone(source.value);
      renamed.contacts[0].name = {vi: 'Chị <Yến mới>'};
      source.publish(renamed); await settle();
      assert.equal(title().textContent, lang === 'en' ? 'Kindred spirit of Chị <Yến mới>' : 'Tri kỷ của Chị <Yến mới>');
      assert.equal(title().children.length, 0, 'names stay text rather than markup');
      assert.equal(host.querySelectorAll('[data-tri-ky]').length, 1);
      assert.ok(key(host, 'meet')); assert.ok(key(host, 'back'));
      await click(key(host, 'back')); assert.equal(title(), null);
    } finally {stop(); assert.equal(source.counts.listeners, 0);}
  }
}));

test('NX202 a failed lazy online read leaves the badge, navigation and meeting controls usable', () => withTestDOM(async ({host}) => {
  const source = controlled(snapshot({points: MIN})); let calls = 0;
  const game = {net: {online: true, cfg:{v2:true}, economyAccountId:()=> 'nx202-player', weatherClock: () => ({now: T})},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true, ports: {request: async () => {calls++; throw Error('offline');}}})}};
  const stop = mount(host, {game}, {service: source.service, meetPorts: {fetch: async () => ({ok: false})}});
  try {
    await stop.ready; await click(key(host, 'contact:' + ID)); assert.equal(calls, 1);
    assert.ok(host.querySelector('[data-tri-ky]')); assert.ok(key(host, 'meet'));
    await click(key(host, 'back')); assert.ok(key(host, 'contact:' + ID));
  } finally {stop();}
}));

test('NX202 contact mount keeps existing detail, relation meter and meeting identifiers', () => {
  const source = readFileSync(new URL('../../js/phone/npc_contacts.js', import.meta.url), 'utf8');
  for (const text of ['nx45-profile', 'RelationMeter', "key:'meet'", 'meetingSection(contact,record,author)']) assert.ok(source.includes(text), text);
});
