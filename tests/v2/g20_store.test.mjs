import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {assertSoloStore} from '../../js/shared/v2/index.js';
import {createMemorySoloStore} from './harness.mjs';

const fake = (initial = {}) => {
  const data = new Map(Object.entries(initial)), writes = [];
  return {data, writes, getItem: k => data.get(k) ?? null, setItem(k, v) { writes.push([k, v]); data.set(k, v); }};
};
function script(store) {
  const results = [], capture = fn => { try { results.push(fn()); } catch (e) { results.push(e.message); } };
  capture(() => store.get('missing'));
  store.set('a', {n: 1, list: [2]});
  const value = store.get('a'); value.n = 9; value.list.push(8);
  capture(() => store.get('a'));
  capture(() => store.tx(s => { s.set('a', {n: 2}); s.set('b', [4]); return 7; }));
  capture(() => store.tx(s => { s.set('a', {n: 3}); throw Error('rollback'); }));
  capture(() => store.tx(s => {
    s.set('a', {n: 4});
    const inner = s.tx(t => { t.set('b', [5]); return 'inner'; });
    try { s.tx(t => { t.set('b', ['bad']); throw Error('inner rollback'); }); } catch {}
    return inner;
  }));
  capture(() => store.tx(async s => { s.set('a', {n: 100}); return 1; }));
  capture(() => store.get('a')); capture(() => store.get('b'));
  capture(() => store.tx(s => { s.set('b', [99]); return {then: true}; }));
  capture(() => store.get('b'));
  return results;
}

test('G20 durable store matches the G0 memory transaction script, including savepoints and async refusal', () => {
  const storage = fake(), store = createLocalSoloStore({storage});
  assert.equal(assertSoloStore(store), true); assert.ok(Object.isFrozen(store));
  assert.deepEqual(script(store), script(createMemorySoloStore()));
  assert.equal(storage.writes.length, 3);
  assert.deepEqual(JSON.parse(storage.data.get(store.status().key)), {v: 1, data: {a: {n: 4}, b: [5]}});
});

test('G20 one outer tx writes once only on change; reads cache raw documents and refresh across instances', () => {
  const storage = fake(), a = createLocalSoloStore({storage}), b = createLocalSoloStore({storage});
  a.tx(s => { s.set('x', {n: 1}); s.tx(t => t.set('y', 2)); s.set('z', 3); });
  assert.equal(storage.writes.length, 1);
  a.tx(s => s.set('z', 3)); assert.equal(storage.writes.length, 1);
  assert.deepEqual(b.get('x'), {n: 1}); const parses = b.status().parses;
  for (let i = 0; i < 60; i++) assert.equal(b.get('z'), 3);
  assert.ok(b.status().parses - parses <= 1);
  a.set('z', 4); assert.equal(b.tx(s => s.get('z')), 4);
  assert.equal(b.status().parses, parses + 1);
  a.set('__proto__', {safe: true}); assert.deepEqual(a.get('__proto__'), {safe: true});
});

test('G20 rejects unsafe JSON values atomically without writing', () => {
  const storage = fake(), store = createLocalSoloStore({storage});
  const cycle = {}; cycle.self = cycle;
  for (const value of [undefined, NaN, Infinity, -Infinity, () => {}, Symbol(), 1n, {a: undefined}, [undefined], Array(2), new Date(), new Map(), cycle]) {
    assert.throws(() => store.set('bad', value), TypeError);
    assert.equal(store.get('bad'), undefined);
    assert.throws(() => store.tx(s => { s.set('good', 1); s.set('bad', value); }), TypeError);
    assert.equal(store.get('good'), undefined);
  }
  assert.equal(storage.writes.length, 0);
});

test('G20 blocked/null/getter/read/write/quota storage keeps current data in memory without throwing', () => {
  const cases = [null, {getItem() { throw Error('blocked read'); }, setItem() {}}, {getItem: () => null, setItem() { throw Error('blocked write'); }}];
  for (const storage of cases) {
    const store = createLocalSoloStore({storage});
    assert.doesNotThrow(() => store.set('x', {a: 1}));
    assert.deepEqual(store.get('x'), {a: 1}); assert.equal(store.status().persistent, false);
  }
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', {configurable: true, get() { throw Error('blocked getter'); }});
    const store = createLocalSoloStore(); store.set('x', 2);
    assert.equal(store.get('x'), 2); assert.equal(store.status().persistent, false);
  } finally { if (previous) Object.defineProperty(globalThis, 'localStorage', previous); else delete globalThis.localStorage; }
  const storage = fake(), set = storage.setItem;
  storage.setItem = function(k, v) { if (this.writes.length === 1) throw new DOMException('full', 'QuotaExceededError'); set.call(this, k, v); };
  const store = createLocalSoloStore({storage}); store.set('x', 1); store.set('x', 2);
  assert.equal(store.status().persistent, false); assert.equal(store.status().lastError, 'QuotaExceededError');
  assert.equal(store.get('x'), 2);
  assert.equal(createLocalSoloStore({storage}).get('x'), 1);
});

test('G20 corrupt documents are backed up once, retained on reload, and start empty', () => {
  for (const raw of ['broken', '{"v":2,"data":{}}', '{"v":1,"data":[]}', '{"v":1,"data":{"x":1e999}}']) {
    const key = 'test-doc', storage = fake({[key]: raw}), store = createLocalSoloStore({storage, key});
    assert.equal(store.get('x'), undefined); assert.equal(store.status().lastError, 'corrupt_doc');
    assert.equal(storage.getItem(key + '.bak'), raw); assert.equal(storage.writes.length, 1);
    createLocalSoloStore({storage, key}); assert.equal(storage.writes.length, 1);
    store.set('x', 7); assert.equal(store.get('x'), 7);
    storage.data.set(key, 'other corruption'); createLocalSoloStore({storage, key});
    assert.equal(storage.getItem(key + '.bak'), raw);
  }
});
