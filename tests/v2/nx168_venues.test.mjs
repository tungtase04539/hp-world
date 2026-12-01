import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadTables, seededRandom } from './harness.mjs';
import { registerHooks } from 'node:module';
import { createLocalSoloStore } from '../../js/v2/solo/store.js';
import { createSoloWallet } from '../../js/v2/solo/wallet.js';
import { createSoloStoryFactsReader } from '../../js/v2/solo/story_facts.js';
import { JOB_XP_THRESHOLDS } from '../../js/shared/jobs3.js';
import { V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../js/shared/v2/clock.js';

// Resolve the shipped renderer library for this standalone Node command.
// Gameplay and ownership modules remain the real production modules.
const libraries = registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return { url: new URL('../../lib/three.module.js', import.meta.url).href, shortCircuit: true };
  if (specifier.startsWith('three/addons/')) return { url: new URL('../../lib/jsm/' + specifier.slice('three/addons/'.length), import.meta.url).href, shortCircuit: true };
  return next(specifier, context);
} });
after(() => libraries.deregister());
const { createI1ClientJobs } = await import('../../js/v2/integration/jobs.js');

const tables = loadTables(undefined, ['economy', 'ranks', 'jobs', 'shops', 'foods', 'recipes', 'jobs_food',
  'fleet', 'fleet_running', 'events', 'transit_geo', 'world_v2']);
tables.running = tables.fleet_running;
const resolverUrl = new URL('../../js/shared/v2/jobs/venues.js', import.meta.url);
async function resolver() {
  assert.ok(existsSync(resolverUrl), 'venue ownership must resolve to job IDs');
  const value = await import(resolverUrl); assert.equal(typeof value.venuesFor, 'function'); return value;
}
const ownership = (lots = [], licensed = false, vehicles = 0) => ({ lots, fleet: { licensed, vehicles } });
const lot = shopType => ({ kind: 'front', shopType });

test('NX168 Provides: pure resolver version, function and frozen unownable kinds', async () => {
  const mod = await resolver(), source = readFileSync(resolverUrl, 'utf8');
  for (const pattern of [/export function venuesFor\(/, /export const VENUE_RESOLVER_VERSION\s*=\s*'venues\/1'/,
    /export const UNOWNABLE_VENUE_KINDS/]) assert.match(source, pattern);
  assert.equal(mod.VENUE_RESOLVER_VERSION, 'venues/1');
  assert.deepEqual(mod.UNOWNABLE_VENUE_KINDS, ['boat', 'contractor', 'crane_team', 'none', 'pilot_station', 'tour_team']);
  assert.ok(Object.isFrozen(mod.UNOWNABLE_VENUE_KINDS));
});

test('NX168 pure resolver: every job row, all held kinds and both metadata sources', async () => {
  const { venuesFor } = await resolver();
  const examples = {
    phu_bep: 'banh_da_cua', banh_da_cua: 'banh_da_cua', nem_cua_be: 'nem_hai_san',
    banh_mi_que: 'banh_mi', tra_da: 'tra_da', ca_phe: 'ca_phe', chup_anh: 'chup_anh',
    sua_xe: 'sua_xe', ban_hang_cho: 'tap_hoa',
  };
  for (const row of tables.jobs.rows) {
    const all = ownership(Object.values(examples).map(lot), true, 1);
    assert.equal(venuesFor(tables, all).includes(row.id), !!examples[row.id] || row.venueKind === 'fleet', row.id);
    for (const kind of ['front', 'stall', 'cart']) {
      const input = ownership(examples[row.id] ? [{ kind, shopType: examples[row.id], open: false }] : []);
      assert.equal(venuesFor(tables, input).includes(row.id), !!examples[row.id], row.id + ':' + kind);
    }
  }
  for (const shopType of ['tap_hoa', 'sap_cho', 'quan_ao']) assert.deepEqual(venuesFor(tables, ownership([lot(shopType)])), ['ban_hang_cho']);
  assert.deepEqual(venuesFor(tables, ownership([lot('sua_xe')])), ['sua_xe'], 'workshop repair never grants welding');
  assert.deepEqual(venuesFor(tables, ownership([lot('nem_hai_san')])), ['nem_cua_be', 'phu_bep']);
  assert.deepEqual(venuesFor(tables, ownership([], true, 0)), []);
  assert.deepEqual(venuesFor(tables, ownership([], false, 1)), []);
  assert.deepEqual(venuesFor(tables, ownership([], true, 1)), ['giao_hang', 'taxi', 'xe_om', 'xe_tai']);
});

test('NX168 pure resolver: fail closed, sorted frozen output, no caller mutation', async () => {
  const { venuesFor } = await resolver();
  const input = ownership([lot('tra_da'), lot('banh_da_cua'), lot('tra_da')], true, 2), before = structuredClone(input);
  const result = venuesFor(tables, input);
  assert.deepEqual(result, ['banh_da_cua', 'giao_hang', 'phu_bep', 'taxi', 'tra_da', 'xe_om', 'xe_tai']);
  assert.ok(Object.isFrozen(result)); assert.deepEqual(input, before);
  assert.throws(() => result.push('tho_han'), TypeError);
  for (const value of [undefined, null, false, [], {}, { lots: null }, { lots: [null], fleet: { licensed: true, vehicles: 1 } },
    ownership([lot('tra_da')], 'true', 1), ownership([lot('tra_da')], true, -1), ownership([], true, 1.5),
    ownership([], true, '1'), ownership([], true, NaN), ownership([], true, Infinity)]) {
    const result = venuesFor(tables, value); assert.deepEqual(result, []); assert.ok(Object.isFrozen(result));
  }
  for (const value of [null, {}, { jobs: { rows: null } }, { jobs: { rows: [null] } }]) assert.deepEqual(venuesFor(value, input), []);
  for (const jobs_food of [null, [], 'bad', {}, { shopJobs: null }, { shopJobs: { bad: 'banh_da_cua' } }])
    assert.deepEqual(venuesFor({ ...tables, jobs_food }, input), []);
  for (const id of ['', 'bad.id']) assert.deepEqual(venuesFor({ jobs: { rows: [{ id, venueKind: 'shop' }] },
    jobs_food: { shopJobs: { banh_da_cua: [id] } } }, input), [], 'malformed job IDs fail closed');
  assert.deepEqual(venuesFor(tables, ownership([{ kind: 'hq', shopType: 'banh_da_cua' }])), []);
  for (const shopType of [null, '', 'unknown', '__proto__', 'constructor', 'toString']) assert.deepEqual(venuesFor(tables, ownership([lot(shopType)])), []);
  const forged = { ...tables, jobs_food: { shopJobs: { banh_da_cua: ['tho_han', 'boc_xep', 'ngu_dan_song', 'unknown'] } } };
  assert.deepEqual(venuesFor(forged, ownership([lot('banh_da_cua')])), ['banh_da_cua'], 'unownable jobs and welding stay false');
});

async function fixture({ context, onRead } = {}) {
  const data = new Map(), storage = { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  const durable = createLocalSoloStore({ storage });
  const store = onRead ? { ...durable, get: key => { onRead(key); return durable.get(key); } } : durable;
  let at = Math.ceil(V2_CLOCK_EPOCH_MS + GAME_DAY_S * 1000 / 3);
  const now = () => at, wallet = createSoloWallet({ store, tables, now });
  const content = { json: async path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8')) };
  const game = { net: { online: false }, pState: { pos: { x: 0, z: 0 } }, tier: 0, dayNight: { mode: 'pho' } };
  const jobs = await createI1ClientJobs(game, { tables, content, solo: { store, wallet, current: () => true }, context, now, rng: seededRandom(168) });
  store.set('v2.jobs4.account.solo', { serial: 0, ...store.get('v2.jobs4.account.solo'),
    xp: { banh_da_cua: JOB_XP_THRESHOLDS[9], phu_bep: JOB_XP_THRESHOLDS[9], tho_han: JOB_XP_THRESHOLDS[9] }, tasks: [] });
  const adapters = new Map([['shop4', { store, state() { assert.fail('no business state() writes during a venue read'); } }],
    ['fleet', { store }], ['jobs4', jobs.solo]]);
  const facts = storyTables => createSoloStoryFactsReader({ tables: storyTables,
    getState: () => ({ jobs: { quancoc: { level: 10 } } }), context: () => ({ store, solo: name => adapters.get(name) }) });
  return { jobs, store, wallet, facts, adapters, advance: ms => { at += ms; } };
}
function held(f, holder = 'solo') {
  f.store.set('shop4.state', { lots: { 'lot.k1.nx168': { id: 'lot.k1.nx168', kind: 'front', holder,
    shopType: 'banh_da_cua', open: false } } });
}

test('NX168 solo: shared held front reaches Chu in jobs context, offers and story; release demotes', async t => {
  const f = await fixture(); t.after(() => f.jobs.dispose()); held(f);
  const stateBefore = JSON.stringify([f.store.get('shop4.state'), f.store.get('fleet.state')]);
  assert.deepEqual(f.jobs.context().venues, ['banh_da_cua', 'phu_bep']);
  const read = f.facts(tables), withoutFood = { ...tables }; delete withoutFood.jobs_food;
  const runtimeStory = f.facts(withoutFood);
  for (const facts of [read(), runtimeStory()]) {
    assert.equal(facts.ranks.banh_da_cua, 'chu'); assert.equal(facts.ranks.phu_bep, 'chu');
    assert.equal(facts.ranks.tho_han, 'tho_ca');
    assert.deepEqual(Object.keys(facts), ['origin', 'chaptersDone', 'ranks', 'relLevels', 'qualityShifts', 'owns', 'reputation', 'shopLevel']);
  }
  assert.equal(JSON.stringify([f.store.get('shop4.state'), f.store.get('fleet.state')]), stateBefore);
  assert.equal(f.jobs.solo.offers().find(row => row.jobId === 'banh_da_cua').rank, 'chu');
  held(f, null); f.advance(11 * 60000);
  assert.deepEqual(f.jobs.context().venues, []);
  assert.equal(read().ranks.banh_da_cua, 'tho_ca'); assert.equal(runtimeStory().ranks.phu_bep, 'tho_ca');
  assert.equal(f.jobs.solo.offers().find(row => row.jobId === 'banh_da_cua').rank, 'tho_ca');
});

test('NX168 solo: licence needs a real vehicle, ownership extras cannot forge venues, unrelated holdings stay out', async t => {
  const f = await fixture({ context: () => ({ venues: ['tho_han', 'banh_da_cua'] }) }); t.after(() => f.jobs.dispose());
  assert.deepEqual(f.jobs.context().venues, []);
  held(f, 'other'); assert.deepEqual(f.jobs.context().venues, []);
  f.store.set('fleet.state', { licensedAt: 0, vehicles: [] }); assert.deepEqual(f.jobs.context().venues, []);
  f.store.set('fleet.state', { licensedAt: null, vehicles: [{ id: 'vehicle.1', kind: 'motorbike' }] });
  assert.deepEqual(f.jobs.context().venues, []);
  f.store.set('fleet.state', { licensedAt: 0, vehicles: [{ id: 'vehicle.1', kind: 'motorbike' }] });
  assert.deepEqual(f.jobs.context().venues, ['giao_hang', 'taxi', 'xe_om', 'xe_tai']);
  f.store.set('fleet.state', { licensedAt: 0, vehicles: [null, {}] }); assert.deepEqual(f.jobs.context().venues, []);
});

test('NX168 solo story: direct adapters use the resolver, missing or mismatched owners fail closed', async () => {
  const data = new Map(), store = { get: key => structuredClone(data.get(key)), status: () => ({ persistent: true }) };
  data.set('shop4.state', { lots: { a: { kind: 'front', holder: 'solo', shopType: 'banh_da_cua' } } });
  data.set('v2.jobs4.account.solo', { xp: { banh_da_cua: JOB_XP_THRESHOLDS[9] } });
  const adapters = new Map(['shop4', 'jobs4'].map(name => [name, { store }]));
  const read = createSoloStoryFactsReader({ getState: () => ({}), tables, context: () => ({ store, solo: name => adapters.get(name) }) });
  assert.equal(read().ranks.banh_da_cua, 'chu');
  adapters.set('shop4', { store: {} }); assert.equal(read().ranks.banh_da_cua, 'tho_ca');
  adapters.set('shop4', { store }); data.set('shop4.state', { lots: { a: { kind: 'front', holder: 'solo', shopType: 'unknown' } } });
  assert.equal(read().ranks.banh_da_cua, 'tho_ca');
});

test('NX168 solo story: prepared shop jobs use the existing ownership snapshot in one durable read pass', async t => {
  const reads = [], f = await fixture({ onRead: key => reads.push(key) }); t.after(() => f.jobs.dispose()); held(f);
  const storyTables = { ...tables }; delete storyTables.jobs_food;
  reads.length = 0;
  const facts = f.facts(storyTables)();
  assert.equal(facts.ranks.phu_bep, 'chu');
  for (const key of ['shop4.state', 'fleet.state', 'v2.jobs4.account.solo'])
    assert.equal(reads.filter(value => value === key).length, 1, key + ' must be read once before the durability check');
  for (const key of ['v2home:solo:state', 'npc80:solo']) assert.equal(reads.includes(key), false, 'unregistered domains stay unread');
  assert.equal(f.store.status().persistent, true);
});
