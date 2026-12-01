import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {createSoloHome} from '../../js/v2/solo/home.js';
import {createSoloOrigin} from '../../js/v2/solo/origin.js';
import {createTutorialSolo} from '../../js/quest3_solo_tutorial.js';
import {SOLO_SAVE_KEY} from '../../js/quest3_solo_tutorial.js';
import {createQuest3Solo} from '../../js/quest3_solo.js';
import {createSoloShop4} from '../../js/v2/solo/shop4.js';
import {createSoloFleet} from '../../js/v2/solo/fleet.js';
import {createSoloJobs4} from '../../js/v2/solo/jobs4.js';
import {createNpcSolo} from '../../js/v2/solo/npc.js';
import {createV2Registry} from '../../js/v2/registry.js';
import {createSoloStoryFactsReader} from '../../js/v2/solo/story_facts.js';
import {loadV2Story} from '../../js/v2/story_content.js';
import {chapterGates, requirementFact, taskPay} from '../../js/shared/v2/story/gates.js';
import {chapterClaims} from '../../js/shared/v2/story/side_arcs.js';
import {jobRankState} from '../../js/shared/v2/jobs/rank.js';
import {REL_LEVELS} from '../../js/shared/v2/npc.js';
import {relLevel} from '../../js/shared/v2/npc80/rel.js';
import {JOB_XP_THRESHOLDS} from '../../js/shared/jobs3.js';
import {V2_CLOCK_EPOCH_MS, GAME_DAY_S} from '../../js/shared/v2/clock.js';
import {welderPlugin} from '../../js/shared/v2/jobs/port/welder.js';
import {content as npcContent} from './fixtures/g12_content.mjs';
import {spawnSync} from 'node:child_process';

// The first two cases are the unmodified red-on-base attachment.
const root = new URL('../../', import.meta.url);
const read = path => JSON.parse(fs.readFileSync(new URL(path, root), 'utf8'));
const tables = Object.fromEntries(['economy', 'jobs', 'ranks', 'houses', 'furniture', 'npc_index'].map(name => [name, read(`content/v2/${name}.json`)]));
tables.origins = read('content/v2/origin/origins.json');
tables.chapters = [{id: 'ch1', chapter: 1, scenes: [{id: 'ch1.s04'}], unlocks: {talentBranch: []}}];
tables.sides = [];
const now = () => Date.UTC(2026, 10, 10, 12);
function session() {
  const data = new Map();
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value)};
  const store = createLocalSoloStore({storage});
  const wallet = createSoloWallet({store, tables, now});
  const home = createSoloHome({store, wallet, tables, now, storage});
  const solo = createTutorialSolo({storage, now});
  const adapters = new Map([['wallet', {store, wallet}], ['home', home]]);
  let origin;
  const storyContext = () => ({store, solo: name => adapters.get(name) ?? null});
  origin = createSoloOrigin({getState: () => solo.state, save: solo.save, tables, now, storyContext});
  solo.useV2(origin);
  return {solo, origin, home, store, storage};
}
test('NX41: scoped story sees a room rented through the real shared-store home adapter', () => {
  const {home, origin} = session();
  assert.equal(home.act({action: 'rent', houseId: 'room', requestId: '11111111-1111-4111-8111-111111111111'}).ok, true);
  assert.equal(origin.facts().owns?.room, true);
});
test('NX41: enabled scoped chapter completion requires a persisted final claim', () => {
  const {solo, origin} = session();
  const questId = 'v2story.ch1.s04';
  const final = {questId, status: 'done', version: 1, cycle: 'once', choices: {definition: {v2: {chapter: 'ch1'}}}};
  assert.equal(solo.save({...solo.state, quests: {[questId]: final}}).ok, true);
  assert.equal(origin.facts().chaptersDone.includes('ch1'), false);
  assert.equal(solo.save({...solo.state, quests: {[questId]: {...final, status: 'claimed', claimedAt: now()}}}).ok, true);
  assert.equal(origin.facts().chaptersDone.includes('ch1'), true);
});

const content = {};
const loaded = await loadV2Story({fetchJson: async path => read(path.replace(/^\.\//, '')), content});
const realTables = {...loaded.tables, ...Object.fromEntries(['houses', 'furniture', 'shops', 'fleet', 'needs'].map(name =>
  [name, read(`content/v2/${name}.json`)]))};
const G20 = ['owns', 'relLevels', 'qualityShifts', 'shopLevel', 'reputation'];
const noOwns = () => ({room: false, cart: false, stall: false, front: false, vehicle: false});
const start = Math.ceil(V2_CLOCK_EPOCH_MS + 4 * GAME_DAY_S * 1000 + 8 * GAME_DAY_S * 1000 / 24);
const trace = read('tests/v2/fixtures/g3e_traces.json').main.find(row => row.name === 'hoc_viec-1.25');
let serial = 0;
const uuid = () => `00000000-0000-4000-8000-${String(++serial).padStart(12, '0')}`;
const intent = (kind, extra = {}) => ({kind, requestId: uuid(), ...extra});
const homeIntent = (action, houseId) => ({action, houseId, requestId: uuid()});
function disk() {
  const data = new Map();
  return {data, writes: 0, deny: false, failRead: false,
    getItem(key) { if (this.failRead) throw Error('read_blocked'); return data.get(key) ?? null; },
    setItem(key, value) { if (this.deny) throw Error('quota'); this.writes++; data.set(key, value); },
  };
}
function fixture({storage = disk(), registry = createV2Registry().init({v2: {search: '?v2=1'}}),
  scoped = true, registerOwner = !scoped, registerDomains = true, store: suppliedStore, storyTables = realTables} = {}) {
  let at = start;
  const clock = () => at, store = suppliedStore ?? createLocalSoloStore({storage});
  const wallet = createSoloWallet({store, tables: realTables, now: clock});
  const home = createSoloHome({store, wallet, tables: realTables, storage, now: clock});
  const shop4 = createSoloShop4({store, wallet, tables: realTables, now: clock});
  const jobs4 = createSoloJobs4({store, wallet, tables: realTables, plugins: [welderPlugin], now: clock,
    rng: () => trace.seed / 2 ** 32, policies: {tho_han: {offerContext: () => ({jobsTable: realTables.jobs})}}});
  const solo = createQuest3Solo({storage, now: clock});
  const adapters = new Map([['wallet', {store, wallet}], ['home', home], ['shop4', shop4], ['jobs4', jobs4]]);
  const storyContext = () => ({store, solo: name => adapters.get(name) ?? null,
    // Untrusted extras cannot supply story facts.
    facts: {reputation: 99999}, chaptersDone: ['ch6']});
  const origin = createSoloOrigin({getState: () => solo.state, save: solo.save, tables: storyTables, now: clock,
    registry, ...(scoped ? {storyContext} : {})});
  solo.useV2(origin);
  const fleet = createSoloFleet({store, wallet, tables: realTables, now: clock,
    transportLevel: () => { origin.facts(); return 10; }});
  const records = npcContent();
  const npc = createNpcSolo({...records, store, now: clock, completions: {
    resolve: (_q, account, {source, completionId}) => account === 'solo' && source === 'nx41' && completionId
      ? {kind: 'favour', npcId: records.records[0].id} : null,
  }});
  adapters.set('fleet', fleet); adapters.set('npc', npc);
  if (registerDomains) for (const [name, adapter] of adapters) assert.equal(registry.registerSolo(name, adapter), true, name);
  if (registerOwner) assert.equal(registry.registerSolo('origin', origin), true);
  return {storage, store, wallet, home, shop4, jobs4, fleet, npc, origin, solo, adapters, registry, storyContext,
    clock, setAt: value => { at = value; }, advance: ms => { at += ms; }};
}
function fund(f, count = 45) {
  for (let i = 0; i < count; i++) assert.equal(f.wallet.credit(`nx41:fund:${serial++}`, 1500000).ok, true);
}
function unknown(facts) { for (const key of G20) assert.equal(facts[key], null, key); }
function frozen(value) {
  if (value && typeof value === 'object') { assert.ok(Object.isFrozen(value)); for (const child of Object.values(value)) frozen(child); }
}
function claimQuest(id = 'v2story.ch1.s04', step = requirementFact({kind: 'owns', what: 'room'})) {
  return {id, version: 1, kind: 'main', status: 'live', phase: 'personal',
    title: {vi: 'Kiểm dữ kiện', en: 'Fact check'}, summary: {vi: 'Kiểm dữ kiện', en: 'Fact check'},
    giver: {npcId: 'man_ga'}, requires: {}, repeat: {mode: 'once'}, rewards: {money: 700},
    v2: {source: 'G13b', chapter: 'ch1'}, steps: [{id: 'step', text: {vi: 'Tiếp', en: 'Next'}, ...step}]};
}

test('NX41 B1: real room changes gates and only advanceFacts progresses; claimMoney projects v2 rank through taskPay', () => {
  const f = fixture();
  const probeTables = {...realTables, sides: [...realTables.sides, {id: 'nx41_room', requires: [{kind: 'owns', what: 'room'}]}]};
  const origin = createSoloOrigin({getState: () => f.solo.state, save: f.solo.save, tables: probeTables,
    storyContext: f.storyContext, now: f.clock});
  f.solo.useV2(origin);
  const q = claimQuest('v2story.nx41.room');
  assert.equal(f.solo.startQuest(q).ok, true);
  const questSave = f.solo.exportSave();
  assert.equal(origin.v2State().v2Gates.nx41_room, false);
  assert.equal(f.home.act(homeIntent('rent', 'room')).ok, true);
  assert.equal(f.solo.exportSave(), questSave, 'home never edits the quest save');
  assert.equal(origin.facts().owns.room, true);
  assert.equal(origin.v2State().v2Gates.nx41_room, true);
  assert.deepEqual(origin.v2State().v2Gates, chapterGates(probeTables.chapters, probeTables.sides, origin.facts(), probeTables));
  assert.equal(f.solo.state.quests[q.id + ':once'].status, 'active');
  assert.equal(origin.advanceFacts([q]).length, 1);
  assert.equal(f.solo.state.quests[q.id + ':once'].status, 'done');
  assert.deepEqual(origin.advanceFacts([q]), []);

  const o = f.jobs4.offers('solo', {canPlay: true}).find(row => row.jobId === 'tho_han');
  assert.equal(o.available, true); // Real zero-XP entry, without a legacy job edit.
  const ctx = {canPlay: true, age: '18+', playedMinutesToday: 0};
  f.jobs4.accept('solo', {taskId: o.taskId, reqId: 1}, ctx);
  f.advance(trace.events.at(-1).atMs);
  assert.equal(f.jobs4.finish('solo', {taskId: o.taskId, reqId: 2, events: trace.events}, ctx).valid, true);
  const pay = {jobId: 'tho_han', payMinutes: 4}, paidQuest = {...q, v2: {...q.v2, pay}};
  assert.equal(origin.facts().ranks.tho_han, 'hoc_viec');
  const expected = taskPay(realTables, pay, {rank: 'hoc_viec', quality: 1,
    minutesWorkedToday: 0, earnedToday: 0, accountAgeMs: 0});
  assert.equal(origin.claimMoney(paidQuest), expected);
  assert.ok(expected > 0);
});

test('NX41 B2: zero keys, observed ward bed, all real home kinds, free legacy hold and reload', () => {
  const f = fixture(); unknown(f.origin.facts());
  f.home.state();
  assert.deepEqual(f.origin.facts().owns, noOwns());
  fund(f);
  for (const [action, id] of [['rent', 'room'], ['rent', 'apartment'], ['buy', 'apartment'], ['buy', 'townhouse']]) {
    assert.equal(f.home.act(homeIntent(action, id)).ok, true, id + action);
    assert.equal(f.origin.facts().owns.room, true);
    assert.equal(fixture({storage: f.storage}).origin.facts().owns.room, true);
  }
  assert.equal(f.home.act(homeIntent('move_in', 'ward_bed')).ok, true);
  assert.equal(f.origin.facts().owns.room, true, 'inactive purchased homes still count');
  const storage = disk(); storage.setItem('hp3d.home.solo.v1', JSON.stringify({items: [], layout: []}));
  const old = fixture({storage}); old.home.state();
  assert.equal(old.store.get('v2home:solo:state').homes.find(row => row.houseId === 'apartment').hold, 'legacy_free');
  assert.equal(old.origin.facts().owns.room, true);
  assert.equal(fixture({storage}).origin.facts().owns.room, true);
});

test('NX41 B2: closed real cart/stall, release, observed account level, fleet purchase and persistent reload', () => {
  const f = fixture(); fund(f);
  const cart = f.shop4.command(intent('buy_cart'));
  assert.equal(cart.ok, true); assert.equal(f.origin.facts().owns.cart, true);
  assert.equal(f.store.get('shop4.state').lots[cart.lotId].open, false);
  assert.equal(f.origin.facts().shopLevel, 1);
  assert.equal(f.shop4.command(intent('upgrade')).ok, true);
  assert.equal(f.origin.facts().shopLevel, 2);
  const stall = realTables.shops.lots.find(row => row.kind === 'stall').id;
  assert.equal(f.shop4.command(intent('claim', {lotId: stall, hold: 'rent'})).ok, true);
  assert.equal(f.origin.facts().owns.stall, true);
  assert.equal(f.shop4.command(intent('release', {lotId: stall})).ok, true);
  assert.equal(f.origin.facts().owns.stall, false);
  assert.equal(f.fleet.transact({action: 'licence', requestId: uuid()}).ok, true);
  assert.equal(f.origin.facts().owns.vehicle, false);
  assert.equal(f.fleet.transact({action: 'buy', kind: 'motorbike', requestId: uuid()}).ok, true);
  assert.equal(f.origin.facts().owns.vehicle, true);
  const reloaded = fixture({storage: f.storage});
  assert.deepEqual(reloaded.origin.facts(), f.origin.facts());
  assert.equal(reloaded.shop4.command(intent('claim', {lotId: stall, hold: 'rent'})).ok, true);
  assert.equal(reloaded.origin.facts().owns.stall, true);
  assert.equal(reloaded.shop4.command(intent('release', {lotId: stall})).ok, true);
  assert.equal(reloaded.origin.facts().owns.stall, false);
  assert.equal(reloaded.origin.facts().shopLevel, 2);
  assert.equal(reloaded.origin.facts().reputation, null);
});

test('NX41 B2: real jobs offer/accept/finish and NPC trusted completion survive replay and reload', () => {
  const f = fixture(), ctx = {canPlay: true, age: '18+', accountCreatedAt: start, playedMinutesToday: 0};
  const offer = f.jobs4.offers('solo', ctx).find(row => row.jobId === 'tho_han');
  assert.equal(offer.available, true); assert.equal(f.origin.facts().qualityShifts, null);
  f.jobs4.accept('solo', {taskId: offer.taskId, reqId: 1}, ctx);
  assert.equal(f.origin.facts().qualityShifts, null);
  f.advance(trace.events.at(-1).atMs);
  const result = f.jobs4.finish('solo', {taskId: offer.taskId, reqId: 2, events: trace.events}, ctx);
  assert.equal(result.valid, true, JSON.stringify(result)); assert.ok(result.quality >= 1);
  assert.equal(f.origin.facts().qualityShifts, 1);
  assert.equal(f.origin.facts().ranks.tho_han, jobRankState(realTables, {jobId: 'tho_han', xp: result.jobXp}).rank);
  assert.equal(f.jobs4.finish('solo', {taskId: offer.taskId, reqId: 3, events: trace.events}, ctx).replay, true);
  const command = {requestId: uuid(), source: 'nx41', completionId: 'real:1'};
  const rel = f.npc.trustedCompletion(command); assert.equal(rel.ok, true);
  assert.equal(f.origin.facts().relLevels[rel.npcId], relLevel(rel.points));
  assert.deepEqual(f.npc.trustedCompletion(command), rel);
  const reloaded = fixture({storage: f.storage});
  assert.deepEqual(reloaded.origin.facts(), f.origin.facts());
  assert.deepEqual(reloaded.npc.trustedCompletion(command), rel);
  assert.equal(reloaded.jobs4.finish('solo', {taskId: offer.taskId, reqId: 4, events: trace.events}, ctx).replay, true);
  assert.equal(reloaded.origin.facts().qualityShifts, 1);
});

test('NX41 B2 boundaries: lower v2 XP wins, missing entry keeps own legacy, malformed XP deletes and caps never promote chu', () => {
  const f = fixture();
  f.solo.save({...f.solo.state, jobs: {guide: {level: 10}, shipper: {level: 4}, musician: {level: 10}, taxi: {level: 7}}});
  f.store.set('v2.jobs4.account.solo', {xp: {huong_dan: 0, nghe_si: JOB_XP_THRESHOLDS[9], taxi: -1, boc_xep: String(JOB_XP_THRESHOLDS[9])},
    jobs: [{jobId: 'giao_hang', level: 10, rank: 'chu'}], tasks: [], serial: 0});
  const ranks = f.origin.facts().ranks;
  assert.deepEqual(ranks, {huong_dan: 'hoc_viec', giao_hang: 'tho', nghe_si: 'tho', boc_xep: 'tho_ca'});
  fund(f, 1); assert.deepEqual(f.origin.facts().ranks, ranks, 'wallet money is never XP');
  assert.equal(f.home.act(homeIntent('rent', 'room')).ok, true);
  assert.equal(f.shop4.command(intent('buy_cart')).ok, true);
  assert.deepEqual(f.origin.facts().ranks, ranks, 'holdings do not produce venue eligibility');
  const q = {...claimQuest('v2vp.nx41.rank'), v2: {pay: {jobId: 'huong_dan', payMinutes: 5}}};
  assert.equal(f.origin.claimMoney(q), taskPay(realTables, q.v2.pay, {rank: 'hoc_viec', quality: 1, minutesWorkedToday: 0, earnedToday: 0, accountAgeMs: 0}));
  for (const value of [-1, 1.5, 'bad', '', ' ', null, true, [], {}, 1e100]) {
    f.store.set('v2.jobs4.account.solo', {xp: {huong_dan: value}, tasks: []});
    assert.equal(Object.hasOwn(f.origin.facts().ranks, 'huong_dan'), false, JSON.stringify(value));
  }
});

test('NX41 B2 boundaries: REL_LEVELS min-1/min, noncanonical IDs, invalid observed rows and other NPC account stay unknown', () => {
  const f = fixture(), id = npcContent().records[0].id;
  assert.equal(f.origin.facts().relLevels, null);
  f.store.set('npc80:solo', {state: {npcs: {}}}); assert.equal(f.origin.facts().relLevels, null);
  for (const row of REL_LEVELS) for (const points of [row.min - 1, row.min]) {
    f.store.set('npc80:solo', {state: {npcs: {[id]: {points}, [id.slice(4)]: {points: 999}, 'npc.fake': {points: 999}}}});
    assert.deepEqual(f.origin.facts().relLevels, points < 0 ? {} : {[id]: row.id === 'la' || points === row.min ? row.id : relLevel(points)});
  }
  for (const points of [-1, 0.5, '260', null, {}]) {
    f.store.set('npc80:solo', {state: {npcs: {[id]: {points}}}});
    assert.deepEqual(f.origin.facts().relLevels, {});
  }
  const other = fixture();
  const npc = createNpcSolo({...npcContent(), store: other.store, now: other.clock, accountId: 'player-42', completions: {
    resolve: () => ({kind: 'favour', npcId: id}),
  }});
  assert.equal(npc.trustedCompletion({requestId: uuid(), source: 'nx41', completionId: 'other:1'}).ok, true);
  assert.equal(other.origin.facts().relLevels, null, 'no scan or migration of hudIdentity keys');
});

test('NX41 B2 boundaries: distinct done valid quality>=1 only, no wage/XP/pending estimate, invalid-only is observed zero', () => {
  const f = fixture();
  const done = (taskId, quality, valid = true, status = 'done') => ({taskId, status, result: {quality, valid}});
  const write = tasks => f.store.set('v2.jobs4.account.solo', {xp: {}, tasks});
  for (const tasks of [[], [done('a', 1, true, 'accepted')], [done('a', 2, true, 'expired')]]) {
    write(tasks); assert.equal(f.origin.facts().qualityShifts, null);
  }
  write([done('a', 1, false)]); assert.equal(f.origin.facts().qualityShifts, 0);
  write([done('a', 1), done('a', 1.25), done('b', .999), done('c', 1.25), done('d', '1'),
    done('e', 1, false), done('f', 2, true, 'accepted'), done('g', 2, true, 'expired'),
    done('', 2), done('h', null), done('i', 3, 'true'), {status: 'done', money: 99999, xp: 99999}]);
  assert.equal(f.origin.facts().qualityShifts, 2);
  f.store.set('v2.jobs4.pendingWallet', 999999); assert.equal(f.origin.facts().qualityShifts, 2);
  const raw = f.store.get('v2.jobs4.account.solo'); raw.tasks.push(done('j', 1)); f.store.set('v2.jobs4.account.solo', raw);
  assert.equal(f.origin.facts().qualityShifts, 3, 'facts are recomputed on the next read');
});

test('NX41 B2 boundaries: free holds count, malformed ownership cannot open gates, offers and foreign holdings do not count', () => {
  for (const id of ['room', 'apartment', 'townhouse']) for (const hold of ['rent', 'buy', 'free', 'legacy_free']) {
    const f = fixture(); f.store.set('v2home:solo:state', {homes: [{houseId: id, hold}]});
    assert.deepEqual(f.origin.facts().owns, {...noOwns(), room: true});
  }
  const f = fixture();
  f.store.set('v2home:solo:state', {homes: [null, {}, {houseId: 'unknown', hold: 'buy'}, {houseId: 'room', hold: 3}]});
  f.store.set('shop4.state', {lots: {other: {holder: 'other', kind: 'front'}, pending: {kind: 'stall'}},
    offers: {solo: {kind: 'front'}}, queues: {k1: ['solo']}, accounts: {other: {shopLevel: 10}}});
  f.store.set('fleet.state', {vehicles: [null, {}, 'car']});
  assert.equal(f.origin.facts().owns, null); assert.equal(f.origin.facts().shopLevel, null);
  const shop = f.store.get('shop4.state');
  shop.lots.lazy = {holder: 'solo', kind: 'front', open: false, reclaimedAt: start - 100, revoked: true};
  shop.accounts.solo = {shopLevel: 0}; f.store.set('shop4.state', shop);
  assert.deepEqual(f.origin.facts().owns, {...noOwns(), front: true}, 'a held lot remains until its producer removes it');
  assert.equal(f.origin.facts().shopLevel, 0);
  for (const level of [-1, 1.5, '2', {}, null]) {
    shop.accounts.solo.shopLevel = level; f.store.set('shop4.state', shop);
    assert.equal(f.origin.facts().shopLevel, null);
  }
  delete shop.lots.lazy; f.store.set('shop4.state', shop);
  assert.equal(f.origin.facts().owns, null);
});

test('NX41 B3: fresh enabled registries accept raw origin and the I1 facade; a second origin keeps only its own ranks', () => {
  for (const facade of [false, true]) {
    const f = fixture({scoped: false, registerOwner: false});
    f.solo.save({...f.solo.state, jobs: {guide: {level: 4}}});
    assert.equal(f.origin.choose('sinh_vien').ok, true);
    assert.equal(f.home.act(homeIntent('rent', 'room')).ok, true);
    unknown(f.origin.facts()); // Missing origin owner, even with all shared domains.
    let current = true, delegate = f.origin;
    const owner = facade ? {store: f.store, current: () => current, state: () => delegate.state(),
      facts: () => delegate.facts(), choose: (...args) => delegate.choose(...args)} : f.origin;
    assert.equal(f.registry.registerSolo('origin', owner), true);
    assert.equal(f.origin.facts().owns.room, true);
    const secondSolo = createQuest3Solo({storage: disk(), now: f.clock});
    secondSolo.save({...secondSolo.state, jobs: {shipper: {level: 7}}});
    const second = createSoloOrigin({getState: () => secondSolo.state, save: secondSolo.save, registry: f.registry,
      tables: realTables, now: f.clock}); secondSolo.useV2(second);
    assert.equal(second.choose('sinh_vien').ok, true);
    assert.equal(second.state().origin, f.origin.state().origin, 'matching origin strings are not ownership');
    assert.equal(second.state().origin, 'sinh_vien');
    unknown(second.facts()); assert.deepEqual(second.facts().ranks, {giao_hang: 'tho_ca'});
    assert.deepEqual(f.origin.facts().ranks, {huong_dan: 'tho'});
    if (facade) {
      current = false; unknown(f.origin.facts()); current = true;
      assert.equal(f.origin.facts().owns.room, true, 'failed bindings are not cached');
      delegate = second; unknown(f.origin.facts());
      assert.equal(second.facts().owns.room, true, 'the live I1 delegate now identifies the other instance');
      delegate = f.origin; assert.equal(f.origin.facts().owns.room, true);
    }
  }
});

test('NX41 B3: default singleton resolver works without new dot3q arguments in a clean process', () => {
  const script = `
    import assert from 'node:assert/strict';
    import fs from 'node:fs';
    import {init} from './js/v2/registry.js';
    import {createSoloOrigin} from './js/v2/solo/origin.js';
    import {createTutorialSolo} from './js/quest3_solo_tutorial.js';
    import {createLocalSoloStore} from './js/v2/solo/store.js';
    import {createSoloWallet} from './js/v2/solo/wallet.js';
    import {createSoloHome} from './js/v2/solo/home.js';
    const tables = Object.fromEntries(['economy','jobs','ranks','houses','furniture'].map(n => [n, JSON.parse(fs.readFileSync('content/v2/'+n+'.json'))]));
    tables.chapters=[]; tables.sides=[];
    const data=new Map(), storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
    const registry=init({v2:{search:'?v2=1'}}), store=createLocalSoloStore({storage});
    const wallet=createSoloWallet({store,tables}), home=createSoloHome({store,wallet,tables,storage});
    const solo=createTutorialSolo({storage}), origin=createSoloOrigin({getState:()=>solo.state,save:solo.save,tables});
    solo.useV2(origin);
    registry.registerSolo('wallet',{store,wallet}); registry.registerSolo('home',home); registry.registerSolo('origin',origin);
    assert.equal(home.act({action:'rent',houseId:'room',requestId:'00000000-0000-4000-8000-000000000001'}).ok,true);
    assert.equal(origin.facts().owns.room,true);
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {cwd: root, encoding: 'utf8', timeout: 30000});
  assert.equal(result.status, 0, result.stderr);
});

test('NX41 B3: actual createI1Solo facade resolves this origin live and closes on disposal', async () => {
  await import('../net/register.mjs');
  const {createI1Solo} = await import('../../js/v2/integration/solo.js');
  const {createI1Content} = await import('../../js/v2/integration/ports.js');
  const prepared = await createI1Content({fetch: async url => new Response(fs.readFileSync(new URL(url)), {status: 200})}).preflight();
  const registry = createV2Registry().init({v2: {search: '?v2=1'}}), storage = disk();
  const solo = createQuest3Solo({storage, now});
  const origin = createSoloOrigin({getState: () => solo.state, save: solo.save, tables: prepared.tables, registry, now});
  solo.useV2(origin);
  const game = {pState: {pos: {x: 0, z: 0}}, net: null, v2Origin: origin};
  const integrated = await createI1Solo({game, registry, tables: prepared.tables, storage, now, eventTarget: new EventTarget()});
  try {
    assert.equal(integrated.store.status().persistent, true);
    assert.notEqual(registry.solo('origin'), origin);
    assert.equal(registry.solo('origin').store, integrated.store);
    assert.equal(registry.solo('home').act(homeIntent('rent', 'room')).ok, true);
    assert.equal(origin.facts().owns.room, true);
    const replacement = createSoloOrigin({getState: () => solo.state, save: solo.save, tables: prepared.tables, registry, now});
    unknown(replacement.facts());
    game.v2Origin = replacement;
    unknown(origin.facts()); assert.equal(replacement.facts().owns.room, true);
    game.v2Origin = origin;
    assert.equal(origin.facts().owns.room, true);
    integrated.dispose(); unknown(origin.facts());
  } finally { integrated.dispose(); }
});

test('NX41 B3: late registration is resolved next read; mismatched origin store and stale owner stay closed', () => {
  const f = fixture({scoped: false, registerOwner: false, registerDomains: false});
  assert.equal(f.home.act(homeIntent('rent', 'room')).ok, true); unknown(f.origin.facts());
  assert.equal(f.registry.registerSolo('wallet', {store: f.store, wallet: f.wallet}), true);
  assert.equal(f.registry.registerSolo('origin', f.origin), true); unknown(f.origin.facts());
  assert.equal(f.registry.registerSolo('home', f.home), true);
  assert.equal(f.origin.facts().owns.room, true);
  const otherStore = createLocalSoloStore({storage: disk()});
  for (const mode of ['store', 'current', 'copy', 'missing']) {
    const registry = createV2Registry().init({v2: {search: '?v2=1'}});
    for (const [name, adapter] of f.adapters) registry.registerSolo(name, adapter);
    let origin;
    const owner = {store: mode === 'store' ? otherStore : f.store, current: () => mode !== 'current',
      state: () => mode === 'copy' ? {...origin.state()} : mode === 'missing' ? null : origin.state()};
    registry.registerSolo('origin', owner);
    origin = createSoloOrigin({getState: () => f.solo.state, save: f.solo.save, tables: realTables, registry, now: f.clock});
    unknown(origin.facts());
  }
});

test('NX41 B3: each missing or mismatched domain preserves all other domains, using fresh registries', () => {
  for (const scoped of [true, false]) for (const missing of ['home', 'shop4', 'fleet', 'jobs4', 'npc']) for (const mismatch of [false, true]) {
    const f = fixture({scoped, registerOwner: false, registerDomains: false});
    f.home.act(homeIntent('rent', 'room'));
    f.store.set('shop4.state', {lots: {held: {kind: 'stall', holder: 'solo'}}, accounts: {solo: {shopLevel: 3}}});
    f.store.set('fleet.state', {vehicles: [{id: 'vehicle.1', kind: 'motorbike'}]});
    f.store.set('v2.jobs4.account.solo', {xp: {huong_dan: 800}, tasks: [{taskId: 't1', status: 'done', result: {valid: true, quality: 1}}]});
    f.store.set('npc80:solo', {state: {npcs: {'npc.n01_linh': {points: 60}}}});
    if (mismatch) f.adapters.set(missing, {store: createLocalSoloStore({storage: disk()}), state() { assert.fail('business state'); }});
    else f.adapters.delete(missing);
    for (const [name, adapter] of f.adapters) assert.equal(f.registry.registerSolo(name, adapter), true);
    f.registry.registerSolo('origin', f.origin);
    const facts = f.origin.facts();
    assert.deepEqual(facts.owns, {room: missing !== 'home', cart: false, stall: missing !== 'shop4', front: false, vehicle: missing !== 'fleet'});
    assert.equal(facts.shopLevel, missing === 'shop4' ? null : 3);
    assert.equal(facts.qualityShifts, missing === 'jobs4' ? null : 1);
    assert.deepEqual(facts.ranks, missing === 'jobs4' ? {} : {huong_dan: 'tho'});
    assert.deepEqual(facts.relLevels, missing === 'npc' ? null : {'npc.n01_linh': 'quen'});
  }
});

test('NX41 B3: nonpersistent before/after reads, resolver/read errors and no context all keep own legacy ranks', () => {
  for (const scoped of [true, false]) for (const mode of ['memory', 'failed_read', 'throws_get', 'throws_status', 'throws_resolver']) {
    const storage = disk(), source = createLocalSoloStore({storage});
    let persistent = true, fail = false;
    const store = mode === 'memory' ? createLocalSoloStore({storage: null}) : Object.freeze({
      ...source,
      get(key) { if (fail && mode === 'throws_get') throw Error('read'); return source.get(key); },
      status() { if (fail && mode === 'throws_status') throw Error('status'); return {...source.status(), persistent: persistent && source.status().persistent}; },
    });
    const realRegistry = createV2Registry().init({v2: {search: '?v2=1'}});
    const registry = {...realRegistry, solo(name) { if (fail && mode === 'throws_resolver') throw Error('resolver'); return realRegistry.solo(name); }};
    const f = fixture({storage, scoped, store, registry});
    f.solo.save({...f.solo.state, jobs: {guide: {level: 7}}});
    f.home.act(homeIntent('rent', 'room'));
    if (mode !== 'memory') assert.equal(f.origin.facts().owns.room, true);
    fail = true;
    if (mode === 'failed_read') storage.failRead = true;
    if (mode === 'throws_resolver' && scoped) f.adapters.set('home', Object.defineProperty({}, 'store', {get() { throw Error('resolver'); }}));
    const facts = f.origin.facts(); unknown(facts); assert.deepEqual(facts.ranks, {huong_dan: 'tho_ca'});
  }
  const f = fixture({scoped: false, registerOwner: false});
  f.solo.save({...f.solo.state, jobs: {musician: {level: 10}}});
  unknown(f.origin.facts()); assert.deepEqual(f.origin.facts().ranks, {nghe_si: 'tho'});
});

test('NX41 B3: explicit context ignores registry and extra facts, resolves changes live and recovers from exceptions', () => {
  const f = fixture(); f.home.act(homeIntent('rent', 'room'));
  let broken = false, host = f.storyContext();
  const registry = {enabled() { throw Error('must not resolve'); }, solo() { throw Error('must not resolve'); }};
  const origin = createSoloOrigin({getState: () => f.solo.state, save: f.solo.save, tables: realTables, registry, now: f.clock,
    storyContext: () => { if (broken) throw Error('context'); return host; }});
  f.solo.useV2(origin);
  assert.equal(origin.facts().owns.room, true); assert.equal(origin.facts().reputation, null);
  broken = true; unknown(origin.facts()); broken = false; assert.equal(origin.facts().owns.room, true);
  host = {...host, solo: () => null}; unknown(origin.facts());
  host = f.storyContext(); assert.equal(origin.facts().owns.room, true);
});

test('NX41 B3: persistence is required both before and after the single raw read pass', () => {
  for (const scoped of [true, false]) {
    let reads = 0, persistent = true, loseDuringRead = false;
    const source = createLocalSoloStore({storage: disk()});
    const store = {...source, status: () => ({persistent}), get(key) {
      reads++;
      if (loseDuringRead) persistent = false;
      return source.get(key);
    }};
    const f = fixture({scoped, store});
    f.solo.save({...f.solo.state, jobs: {guide: {level: 7}}});
    f.home.act(homeIntent('rent', 'room'));
    source.set('v2.jobs4.account.solo', {xp: {huong_dan: 0}, tasks: []});
    assert.equal(f.origin.facts().owns.room, true);
    reads = 0; persistent = false;
    unknown(f.origin.facts()); assert.equal(reads, 0);
    persistent = true; loseDuringRead = true;
    const rejected = f.origin.facts(); unknown(rejected);
    assert.deepEqual(rejected.ranks, {huong_dan: 'tho_ca'}, 'discard projected XP after persistence loss');
    assert.equal(reads, 6);
    persistent = true; loseDuringRead = false;
    assert.equal(f.origin.facts().owns.room, true);
    assert.deepEqual(f.origin.facts().ranks, {huong_dan: 'hoc_viec'});
  }
});

test('NX41 B3: imports perform no host access, I/O, clock sampling or timers', () => {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const fail=()=>{throw Error('import_side_effect');};
    for(const name of ['localStorage','location','document','window','fetch','setTimeout','setInterval'])
      Object.defineProperty(globalThis,name,{configurable:true,get:fail});
    Date.now=fail;
    await import('./js/v2/solo/origin.js');
    await import('./js/v2/solo/story_facts.js');
    await import('./js/quest3_solo_tutorial.js');
  `], {cwd: root, encoding: 'utf8', timeout: 30000});
  assert.equal(result.status, 0, result.stderr);
});

test('NX41 B4: durable final claim, replay and reload count once without any G20 context', () => {
  const f = fixture({scoped: false, registerOwner: false, registerDomains: false});
  const q = claimQuest(undefined, {kind: 'goto', target: {landmarkId: 'station', radiusM: 4}});
  assert.equal(f.solo.getDurableState(), null);
  assert.equal(f.solo.startQuest(q).ok, true);
  assert.deepEqual(f.origin.facts().chaptersDone, []);
  assert.equal(f.solo.observeQuest(q, {kind: 'goto', target: q.steps[0].target, verified: true, serverAt: f.clock(), eventId: 'nx41:arrived'}).ok, true);
  assert.equal(f.solo.state.quests[q.id + ':once'].status, 'done');
  assert.equal(f.origin.facts().chaptersDone.includes('ch1'), false);
  const balance = f.solo.state.wallet;
  assert.equal(f.solo.claimQuest(q).ok, true);
  assert.equal(f.solo.state.wallet, balance + 700);
  assert.deepEqual(f.origin.facts().chaptersDone, ['ch1']); unknown(f.origin.facts());
  assert.equal(f.solo.claimQuest(q).ok, false);
  assert.equal(f.solo.state.wallet, balance + 700);
  const reloaded = fixture({storage: f.storage, scoped: false, registerDomains: false, registerOwner: false});
  assert.deepEqual(reloaded.origin.facts().chaptersDone, ['ch1']);
  assert.equal(reloaded.solo.claimQuest(q).ok, false);
});

test('NX41 B4: enabled done, active, nonfinal, volatile and no-getter rows never complete; off preserves base done expression', () => {
  for (const row of [
    {questId: 'v2story.ch1.s04', status: 'done'}, {questId: 'v2story.ch1.s04', status: 'active'},
    {questId: 'v2story.ch1.s03', status: 'claimed'}, {questId: 'story.1.3', status: 'claimed'},
  ]) {
    const f = fixture(); f.solo.save({...f.solo.state, quests: {test: row}});
    assert.deepEqual(f.origin.facts().chaptersDone, []);
  }
  const f = fixture();
  f.solo.state.quests.volatile = {questId: 'v2story.ch1.s04', status: 'claimed'};
  assert.deepEqual(f.origin.facts().chaptersDone, []);
  f.origin.attach({}); assert.deepEqual(f.origin.facts().chaptersDone, []);
  f.origin.attach({getDurableState() { throw Error('unavailable'); }}); assert.deepEqual(f.origin.facts().chaptersDone, []);
  const registry = createV2Registry().init({v2: {search: '?v2=0'}});
  const legacy = createSoloOrigin({getState: () => f.solo.state, save: f.solo.save, tables: realTables, registry, now: f.clock});
  f.solo.state.quests.volatile.status = 'done';
  assert.deepEqual(legacy.facts().chaptersDone, ['ch1']);
});

test('NX41 B4: fresh/corrupt/no getter, detached deeply frozen cached durable value, successful update and reload', () => {
  const storage = disk(), notices = [];
  storage.setItem(SOLO_SAVE_KEY, '{bad');
  const solo = createTutorialSolo({storage, now, onQuota: notice => notices.push(notice)});
  assert.equal(solo.getDurableState(), null); assert.equal(notices[0].reason, 'corrupt');
  const next = {...solo.state, quests: {q: {questId: 'v2story.ch1.s04', status: 'claimed', nested: {values: [1]}}}};
  assert.equal(solo.save(next).ok, true);
  const snapshot = solo.getDurableState(); frozen(snapshot);
  assert.equal(solo.getDurableState(), snapshot);
  next.quests.q.nested.values.push(2); solo.state.quests.q.nested.values.push(3);
  assert.deepEqual(snapshot.quests.q.nested.values, [1]);
  assert.throws(() => { snapshot.quests.q.nested.values.push(4); }, TypeError);
  assert.equal(solo.save({...solo.state, wallet: solo.state.wallet + 1}).ok, true);
  assert.notEqual(solo.getDurableState(), snapshot);
  const reloaded = createTutorialSolo({storage, now});
  assert.deepEqual(reloaded.getDurableState(), solo.getDurableState()); frozen(reloaded.getDurableState());
});

test('NX41 B4: constructor upgrades an actually unpacked saved value before freezing durable state', () => {
  const storage = disk(), writer = createTutorialSolo({storage, now});
  writer.save({...writer.state, quests: {old: {questId: 'story.1.3', status: 'claimed'}},
    onboarding: {...writer.state.onboarding, finished: false, starterGranted: false}, entitlements: []});
  const writes = storage.writes, reloaded = createTutorialSolo({storage, now});
  assert.equal(reloaded.getDurableState().onboarding.finished, true);
  assert.equal(reloaded.getDurableState().onboarding.starterGranted, true);
  assert.equal(reloaded.getDurableState().entitlements.length, 4);
  assert.equal(storage.writes, writes, 'the read-time legacy upgrade is not saved by the getter');
  frozen(reloaded.getDurableState());
});

test('NX41 B4: failed SOLO_SAVE_KEY write switches to playable memory, later saves and reload keep the chapter closed', () => {
  const f = fixture();
  const q = claimQuest(undefined, {kind: 'goto', target: {landmarkId: 'station', radiusM: 4}});
  f.solo.startQuest(q);
  f.solo.observeQuest(q, {kind: 'goto', target: q.steps[0].target, verified: true, serverAt: f.clock(), eventId: 'arrived'});
  const durable = f.solo.getDurableState(), saved = f.storage.data.get(SOLO_SAVE_KEY);
  f.storage.deny = true;
  const result = f.solo.claimQuest(q);
  assert.equal(result.ok, true); assert.equal(result.memoryOnly, true);
  assert.equal(f.solo.state.quests[q.id + ':once'].status, 'claimed');
  assert.equal(f.solo.getDurableState(), durable); assert.deepEqual(f.origin.facts().chaptersDone, []);
  f.storage.deny = false;
  assert.equal(f.solo.save({...f.solo.state, wallet: f.solo.state.wallet + 1}).ok, true);
  assert.equal(f.solo.getDurableState(), durable); assert.deepEqual(f.origin.facts().chaptersDone, []);
  assert.equal(f.storage.data.get(SOLO_SAVE_KEY), saved);
  const reloaded = fixture({storage: f.storage});
  assert.equal(reloaded.solo.state.quests[q.id + ':once'].status, 'done');
  assert.deepEqual(reloaded.origin.facts().chaptersDone, []);
});

test('NX41 B4: automatic absent localStorage and blocked-property fallback remain nondurable; flag-off quota is unchanged', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: undefined});
    const solo = createTutorialSolo({now});
    const registry = createV2Registry().init({v2: {search: '?v2=1'}});
    const origin = createSoloOrigin({getState: () => solo.state, save: solo.save, tables: realTables, registry, now}); solo.useV2(origin);
    for (let i = 0; i < 2; i++) {
      assert.equal(solo.save({...solo.state, quests: {x: {questId: 'v2story.ch1.s04', status: 'claimed'}}}).ok, true);
      assert.equal(solo.getDurableState(), null); assert.deepEqual(origin.facts().chaptersDone, []);
    }
    Object.defineProperty(globalThis, 'localStorage', {configurable: true, get() { throw Error('blocked'); }});
    const blocked = createTutorialSolo({now, onStorageError: () => ({getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }})});
    blocked.useV2({});
    assert.equal(blocked.save({...blocked.state, wallet: 170000}).memoryOnly, true);
    assert.equal(blocked.save({...blocked.state, wallet: 180000}).ok, true);
    assert.equal(blocked.getDurableState(), null);
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage;
  }
  const storage = disk(), solo = createTutorialSolo({storage, now}); storage.deny = true;
  const before = solo.state;
  const result = solo.save({...before, wallet: before.wallet + 1});
  assert.equal(result.ok, false); assert.equal(result.reason, 'quota'); assert.equal(solo.state, before);
  assert.equal(solo.getDurableState(), null);
});

test('NX41 B4: 100 facts calls are synchronous/frozen with no writes, business state, tx, observations, claims or rewards', () => {
  const f = fixture({scoped: false, registerDomains: false, registerOwner: false});
  f.home.act(homeIntent('rent', 'room')); fund(f, 1);
  let observations = 0, claims = 0, commands = 0, reads = 0;
  const store = {get(key) { reads++; return f.store.get(key); }, status: f.store.status,
    set() { commands++; assert.fail('write'); }, tx() { commands++; assert.fail('transaction'); }};
  const registry = createV2Registry().init({v2: {search: '?v2=1'}});
  registry.registerSolo('wallet', {store, wallet: f.wallet});
  for (const name of ['home', 'shop4', 'fleet', 'jobs4', 'npc']) registry.registerSolo(name, {store,
    state() { commands++; assert.fail('business state'); }, command() { commands++; assert.fail('command'); }});
  const origin = createSoloOrigin({getState: () => f.solo.state, save: f.solo.save, tables: realTables, registry, now: f.clock});
  origin.attach({getDurableState: f.solo.getDurableState, observeQuest() { observations++; }, claimQuest() { claims++; }});
  registry.registerSolo('origin', origin);
  const before = JSON.stringify([f.solo.state, [...f.storage.data], f.wallet.history(), f.store.get('v2.wallet')]);
  const writes = f.storage.writes;
  for (let i = 0; i < 100; i++) { const facts = origin.facts(); assert.equal(facts.owns.room, true); assert.equal(facts instanceof Promise, false); frozen(facts); }
  assert.equal(reads, 600, 'each available domain key read once per facts call');
  assert.equal(f.storage.writes, writes); assert.equal(commands, 0); assert.equal(observations, 0); assert.equal(claims, 0);
  assert.equal(JSON.stringify([f.solo.state, [...f.storage.data], f.wallet.history(), f.store.get('v2.wallet')]), before);
});

test('NX41 reader public seam uses raw durable claims independently and rejects nonfinite quality without throwing', () => {
  const state = {v2: {origin: 'sinh_vien'}, jobs: {guide: {level: 4}}};
  let data = {tasks: [{taskId: 'a', status: 'done', result: {valid: true, quality: Infinity}}], xp: {huong_dan: 0}};
  const store = {status: () => ({persistent: true}), get: key => key === 'v2.jobs4.account.solo' ? data : undefined};
  const facts = createSoloStoryFactsReader({getState: () => state, tables: realTables, context: () => ({store, solo: () => ({store})}),
    getDurableState: () => ({quests: {q: {questId: chapterClaims(realTables.chapters).find(c => c.chapter === 'ch1').lastQuestId, status: 'claimed'}}})});
  assert.equal(facts().qualityShifts, 0); assert.deepEqual(facts().chaptersDone, ['ch1']); frozen(facts());
  data = {tasks: [{taskId: 'a', status: 'done', result: {valid: true, quality: NaN}}], xp: {huong_dan: NaN}};
  assert.equal(facts().qualityShifts, 0); assert.deepEqual(facts().ranks, {});
});
