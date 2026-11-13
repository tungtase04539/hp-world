await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const {createLocalSoloStore} = await import('../../js/v2/solo/store.js');
const {createSoloPlayerRep} = await import('../../js/v2/solo/player_rep.js');
const {createSoloStoryFactsReader} = await import('../../js/v2/solo/story_facts.js');
const {createPlayerRep} = await import('../../server/src/game/v2/player_rep.js');
const {PLAYER_REP_VERSION} = await import('../../js/shared/v2/rep/player_rep.js');
const {evalRequirement, chapterGates} = await import('../../js/shared/v2/story/gates.js');
const phone = await import('../../js/phone/rep.js');
const {withTestDOM, deferred, turn} = await import('../../tools/qa/i1d_test_support.mjs');
const json = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8'));
const tables = Object.fromEntries(['economy', 'jobs', 'ranks'].map(name => [name, json('content/v2/' + name + '.json')]));
const chapter = json('content/v2/story/ch6.json');
const repRequirement = chapter.requires.find(row => row.kind === 'reputation');
const shopRequirement = chapter.requires.find(row => row.kind === 'shop_level');
const saved = {schema: PLAYER_REP_VERSION, total: 1000, zones: {k3: 601, cho_sat: 399, k2: 0}, receipts: {}};
const summary = {schema: saved.schema, total: saved.total, zones: saved.zones};
const goals = {schema: 'goals/1', goals: [], titles: []};

function fixture() {
  const data = new Map(); let writes = 0;
  const storage = {getItem: key => data.get(key) ?? null, setItem: (key, value) => {writes++; data.set(key, value);}};
  const store = createLocalSoloStore({storage});
  const rep = createSoloPlayerRep({store});
  let adapter = {store, state() {assert.fail('story must not simulate shops');}};
  const context = () => ({store, solo: name => name === 'shop4' ? adapter : null});
  const facts = createSoloStoryFactsReader({getState: () => ({}), tables, context});
  return {store, storage, data, rep, facts, context, writes: () => writes, adapter: value => {adapter = value;}};
}

test('NX200 solo: NX198 receipts match online totals, chapter six gates and durable reopen without writes', () => {
  const f = fixture();
  f.store.set('shop4.state', {accounts: {solo: {shopLevel: shopRequirement.min}}, lots: {}});
  for (const [receiptKey, zone, delta] of [['first', 'k3', 600], ['second', 'cho_sat', repRequirement.min - 601]])
    assert.equal(f.rep.record({receiptKey, zone, delta, lotId: 'lot.k3.f01'}).inserted, true);
  const before = [...f.data], writes = f.writes(), low = f.facts();
  assert.equal(low.reputation, repRequirement.min - 1);
  assert.equal(low.shopLevel, shopRequirement.min);
  assert.equal(evalRequirement(repRequirement, low, tables), false);
  assert.equal(evalRequirement(shopRequirement, low, tables), true);
  assert.equal(chapterGates([chapter], [], low, tables).ch6, false);
  assert.deepEqual([...f.data], before); assert.equal(f.writes(), writes);
  f.rep.record({receiptKey: 'third', zone: 'k3', delta: 1, lotId: 'lot.k3.f01'});
  const final = f.facts(), snapshot = [...f.data], count = f.writes();
  assert.equal(final.reputation, repRequirement.min);
  assert.equal(chapterGates([chapter], [], final, tables).ch6, true);
  assert.ok(Object.isFrozen(final));
  const reopened = createLocalSoloStore({storage: f.storage});
  const read = createSoloStoryFactsReader({getState: () => ({}), tables,
    context: () => ({store: reopened, solo: name => name === 'shop4' ? {store: reopened} : null})});
  assert.deepEqual(read(), final);
  assert.deepEqual([...f.data], snapshot); assert.equal(f.writes(), count);
});

test('NX200 solo: the same stored receipts have exactly the NX169 read shape and scalar', async () => {
  const f = fixture(), receipts = [['k3', 600], ['cho_sat', 399], ['k3', 1]], rows = [];
  for (const [i, [zone, delta]] of receipts.entries()) f.rep.record({receiptKey: 'same_' + i, lotId: 'lot.k3.f01', zone, delta});
  rows.push({zone: 'cho_sat', total: '399'}, {zone: 'k3', total: '601'});
  const q = {query: async () => ({rows})};
  const online = await createPlayerRep({db: q}).read(q, 'solo');
  assert.deepEqual(f.rep.read(), online);
  assert.equal(f.facts().reputation, online.total);
});

test('NX200 solo: missing, malformed, foreign and nonpersistent reputation stays unknown without writes', () => {
  const f = fixture();
  f.store.set('shop4.state', {accounts: {solo: {shopLevel: shopRequirement.min}}, lots: {}});
  const bad = [undefined, null, {}, [], '1000', {...saved, schema: 'unknown'}, {...saved, total: '1000'},
    {...saved, total: -1}, {...saved, total: 1.5}, {...saved, total: Number.MAX_SAFE_INTEGER + 1},
    {...saved, zones: null}, {...saved, zones: []}, {...saved, zones: {k3: -1}}, {...saved, receipts: null}];
  for (const value of bad) {
    if (value !== undefined) f.store.set('player_rep', value);
    const before = [...f.data], writes = f.writes(), facts = f.facts();
    assert.equal(facts.reputation, null, JSON.stringify(value));
    assert.equal(facts.shopLevel, shopRequirement.min, 'malformed reputation preserves other facts');
    assert.deepEqual([...f.data], before); assert.equal(f.writes(), writes);
  }
  f.store.set('player_rep', saved);
  const foreign = fixture(); f.adapter({store: foreign.store});
  assert.equal(f.facts().reputation, null);
  const memory = createLocalSoloStore({storage: null}); memory.set('player_rep', saved);
  const read = createSoloStoryFactsReader({getState: () => ({}), tables,
    context: () => ({store: memory, solo: () => ({store: memory})})});
  assert.equal(read().reputation, null);
});

test('NX200 solo: a valid zero ledger is observed, while storage loss during a raw read stays unknown', () => {
  const f = fixture();
  f.store.set('player_rep', {schema: PLAYER_REP_VERSION, total: 0, zones: {}, receipts: {}});
  assert.equal(f.facts().reputation, 0);
  assert.equal(chapterGates([chapter], [], f.facts(), tables).ch6, false);
  let persistent = true;
  const store = {status: () => ({persistent}), get(key) {persistent = false; return key === 'player_rep' ? saved : undefined;}};
  const read = createSoloStoryFactsReader({getState: () => ({}), tables, context: () => ({store, solo: () => ({store})})});
  assert.equal(read().reputation, null);
});

test('NX200 phone model: verbatim sorted positive zones, strict numbers and unavailable malformed data', () => {
  assert.equal(typeof phone.playerRepViewModel, 'function', 'account panel needs its own model');
  const before = structuredClone(summary), model = phone.playerRepViewModel(summary, {lang: 'en'});
  assert.equal(model.title, 'Your reputation'); assert.equal(model.total, 1000);
  assert.deepEqual(model.zones, [{id: 'cho_sat', value: 399}, {id: 'k3', value: 601}]);
  assert.deepEqual(summary, before); assert.ok(Object.isFrozen(model.zones));
  for (const data of [null, {}, {...summary, schema: 'other'}, {...summary, total: '1000'},
    {...summary, total: -1}, {...summary, total: Number.MAX_SAFE_INTEGER + 1}, {...summary, zones: []}, {...summary, zones: {k3: '601'}}]) {
    const invalid = phone.playerRepViewModel(data);
    assert.equal(invalid.total, null); assert.deepEqual(invalid.zones, []);
  }
});

for (const online of [true, false]) for (const lang of ['vi', 'en'])
  test(`NX200 phone: ${online ? 'online' : 'solo'} ${lang} account panel shows totals, hides zero zones and keeps roadmap/boards`, () => withTestDOM(async ({host}) => {
    const f = fixture(); f.store.set('player_rep', saved);
    const before = [...f.data], writes = f.writes(), calls = [];
    const game = {net: {online, economyAccountId: () => 'nx200'}, goals: {read: () => goals},
      v2: {getV2Enabled: () => true, solo: name => name === 'shop4' ? {store: f.store, state() {assert.fail('panel must not simulate');}} : null,
        whenV2Ready: async () => ({enabled: true, ports: {request: async request => {
          calls.push(request); assert.equal(request.method, 'GET');
          if (request.path === '/v1/rep/player') return {ok: true, data: summary};
          if (request.path === '/v1/rep') return {ok: true, data: {jobs: []}};
          if (request.path.startsWith('/v1/rep/board?')) return {ok: true, data: {available: true, rows: []}};
          assert.fail('unexpected request ' + request.path);
        }}})}};
    const stop = phone.mount(host, {game, lang, solo: !online});
    try {
      await stop.ready;
      const panel = host.querySelector('.v2-rep-player'); assert.ok(panel, 'account reputation panel must be mounted');
      assert.ok(panel.textContent.includes(lang === 'vi' ? 'Danh tiếng của bạn' : 'Your reputation'));
      assert.match(panel.textContent, /1000/);
      assert.equal(panel.querySelectorAll('li').length, 2);
      assert.match(panel.textContent, /Tam Bạc – Chợ Sắt.*601/); assert.match(panel.textContent, /Chợ Sắt.*399/);
      assert.doesNotMatch(panel.textContent, /k2|k3|cho_sat/);
      assert.equal(calls.filter(call => call.path === '/v1/rep/player').length, online ? 1 : 0);
      assert.equal(host.querySelectorAll('.v2-rep-tabs button').length, online ? 4 : 0);
      assert.ok(host.querySelector('.v2-rep-roadmap'));
      assert.deepEqual([...f.data], before); assert.equal(f.writes(), writes);
    } finally {stop();}
    assert.equal(host.children.length, 0);
  }));

test('NX200 phone: direct transport exposes the existing private player read with current guards', async () => {
  let current = true; const calls = [];
  const api = phone.createRepTransport({baseUrl: 'http://local.invalid', current: () => current,
    authHeaders: async () => ({authorization: 'Bearer fixture'}), fetch: async (url, options) => {
      calls.push({url, method: options.method}); return {ok: true, json: async () => summary};
    }});
  assert.equal(typeof api.player, 'function', 'transport must expose account reputation');
  assert.deepEqual(await api.player(), summary);
  assert.deepEqual(calls, [{url: 'http://local.invalid/v1/rep/player', method: 'GET'}]);
  current = false; await assert.rejects(api.player(), /account_changed/); assert.equal(calls.length, 1);
});

test('NX200 phone: player read failure retries only that panel and keeps the existing board requests', () => withTestDOM(async ({host}) => {
  let attempts = 0; const calls = [];
  const game = {net: {online: true, economyAccountId: () => 'nx200'}, goals: {read: () => goals},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true, ports: {request: async ({path}) => {
      calls.push(path);
      if (path === '/v1/rep/player') {if (++attempts === 1) throw Error('unavailable'); return {ok: true, data: summary};}
      return {ok: true, data: path === '/v1/rep' ? {jobs: []} : {available: true, rows: []}};
    }}})}};
  const stop = phone.mount(host, {game, lang: 'en'});
  try {
    await stop.ready; const panel = host.querySelector('.v2-rep-player'); assert.ok(panel);
    assert.match(panel.textContent, /Unable to load/); assert.equal(host.querySelectorAll('.v2-rep-tabs button').length, 4);
    panel.querySelector('button').click(); await turn(); await turn();
    assert.match(panel.textContent, /1000/); assert.equal(attempts, 2);
    assert.equal(calls.filter(path => path === '/v1/rep').length, 1);
    assert.equal(calls.filter(path => path.startsWith('/v1/rep/board?')).length, 1);
  } finally {stop();}
}));

test('NX200 phone: a pending player read leaves boards/roadmap usable and cannot paint after cleanup', () => withTestDOM(async ({host}) => {
  const pending = deferred();
  const game = {net: {online: true, economyAccountId: () => 'nx200'}, goals: {read: () => goals},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true, ports: {request: async ({path}) =>
      path === '/v1/rep/player' ? pending.promise : {ok: true, data: path === '/v1/rep' ? {jobs: []} : {available: true, rows: []}}}})}};
  const stop = phone.mount(host, {game, lang: 'en'});
  try {
    await turn(); await turn();
    assert.ok(host.querySelector('.v2-rep-player'), 'pending account panel must exist');
    assert.equal(host.querySelectorAll('.v2-rep-tabs button').length, 4);
    assert.ok(host.querySelector('.v2-rep-roadmap'));
    stop(); host.textContent = 'replacement'; pending.resolve({ok: true, data: summary});
    await stop.ready; assert.equal(host.textContent, 'replacement');
  } finally {stop(); pending.resolve({ok: true, data: summary});}
}));

test('NX200 phone: the account panel preserves the first board failure and its existing retry', () => withTestDOM(async ({host}) => {
  const calls = []; let first = true;
  const game = {net: {online: true, economyAccountId: () => 'nx200'}, goals: {read: () => goals},
    v2: {getV2Enabled: () => true, whenV2Ready: async () => ({enabled: true, ports: {request: async ({path}) => {
      calls.push(path);
      if (first) {first = false; throw Error('offline');}
      if (path === '/v1/rep/player') return {ok: true, data: summary};
      return {ok: true, data: path === '/v1/rep' ? {jobs: []} : {available: true, rows: []}};
    }}})}};
  const stop = phone.mount(host, {game, lang: 'en'});
  try {
    await stop.ready;
    assert.equal(calls[0], '/v1/rep', 'the new panel must leave the existing first request intact');
    assert.ok(host.querySelector('.v2k-error-chip'), 'the first board failure keeps its existing retry');
    const panel = host.querySelector('.v2-rep-player'); assert.ok(panel);
    assert.match(panel.textContent, /1000/);
    host.querySelector('[data-action="retry"]').click(); await turn(); await turn();
    assert.ok(host.querySelector('.v2k-empty-state'));
    assert.equal(calls.filter(path => path === '/v1/rep/player').length, 1, 'board retry does not reload the account panel');
  } finally {stop();}
}));
