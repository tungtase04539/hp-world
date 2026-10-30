import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityxLoader, cityxLoadTimeout, cityxRetryDelay, CITYX_IO} from '../js/cityx_loader.js';
import {manualClock, flushMicrotasks} from './helpers/cityx_clock.mjs';
const tile = {key: '0,0', x: 0, z: 0, triangles: 10, calls: 1, bytes: 100, downloadBytes: 512 * 1024};
const player = {x: 225, z: 225}, camera = {...player, y: 8};

test('size-scaled timeout lets a slow large tile finish beyond the former fixed deadline', async () => {
  const clock = manualClock(); let resolve, signal, published = 0;
  const loader = createCityxLoader({tier: 0, tiles: [tile], now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    load: (t, s) => { signal = s; return new Promise(r => resolve = r); },
    build: function* () { return {value: {dispose() {}}, cost: tile}; }, publish() { published++; }, remove() {}});
  loader.update(player, camera); await flushMicrotasks();
  assert.equal([...clock.timers.values()][0].delay, cityxLoadTimeout(tile));
  clock.advance(CITYX_IO.overheadMs + tile.downloadBytes * 1000 / CITYX_IO.bytesPerSecond - 1);
  assert.equal(signal.aborted, false); resolve({}); await flushMicrotasks(); loader.pump();
  assert.equal(published, 1); assert.equal(loader.stats().timeouts, 0);
  assert.equal(clock.timers.size, 0); loader.dispose();
});

test('timeouts back off exponentially to a cap, success resets retries, and dispose clears timers', async () => {
  const clock = manualClock(), requests = []; let disposed = 0;
  const loader = createCityxLoader({tier: 0, tiles: [tile], now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    load: (t, signal) => new Promise(resolve => requests.push({resolve, signal})),
    build: function* () { return {value: {dispose() { disposed++; }}, cost: tile}; },
    publish() {}, remove(k, v) { v.dispose(); }});
  for (let attempt = 1; attempt <= 8; attempt++) {
    loader.update(player, camera); await flushMicrotasks(); assert.equal(requests.length, attempt);
    clock.advance(clock.now() + cityxLoadTimeout(tile));
    assert.equal(requests.at(-1).signal.aborted, true); assert.equal(loader.stats().timeouts, attempt);
    const retry = cityxRetryDelay(attempt, true);
    assert.equal(retry, Math.min(CITYX_IO.ownRetryCapMs, CITYX_IO.retryMs * 2 ** (attempt - 1)));
    clock.advance(clock.now() + retry - 1); loader.update(player, camera); await flushMicrotasks();
    assert.equal(requests.length, attempt, 'no early retry'); clock.advance(clock.now() + 1);
  }
  loader.update(player, camera); await flushMicrotasks();
  requests.at(-1).resolve({}); await flushMicrotasks(); loader.pump(); assert.equal(loader.stats().resident, 1);
  loader.update(player, {...camera, y: 2000}); assert.equal(disposed, 1);
  loader.update(player, camera); await flushMicrotasks(); const count = requests.length;
  clock.advance(clock.now() + cityxLoadTimeout(tile)); clock.advance(clock.now() + CITYX_IO.retryMs);
  loader.update(player, camera); await flushMicrotasks(); assert.equal(requests.length, count + 1, 'success reset the capped backoff');
  const live = requests.at(-1); loader.dispose(); loader.dispose(); assert.equal(live.signal.aborted, true);
  for (const r of requests) r.resolve({}); await flushMicrotasks(); loader.pump();
  assert.equal(clock.timers.size, 0); assert.equal(loader.stats().resident, 0); assert.equal(disposed, 1);
});

test('cancelled microtask never starts IO, and obsolete failures cannot poison the new request', async () => {
  const clock = manualClock(), requests = [];
  const loader = createCityxLoader({tier: 0, tiles: [tile], now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    load: () => new Promise((resolve, reject) => requests.push({resolve, reject})),
    build: function* () { return {value: {dispose() {}}, cost: tile}; }, publish() {}, remove(k, v) { v.dispose(); }});
  loader.update(player, camera); loader.update(player, {...camera, y: 2000}); await flushMicrotasks();
  assert.equal(requests.length, 0);
  loader.update(player, camera); await flushMicrotasks();
  loader.update(player, {...camera, y: 2000}); loader.update(player, camera); await flushMicrotasks();
  const timer = [...clock.timers.keys()][0]; requests[0].reject(Error('obsolete'));
  await flushMicrotasks(); assert.ok(clock.timers.has(timer)); assert.deepEqual(loader.stats().errors, []);
  requests[1].resolve({}); await flushMicrotasks(); loader.pump(); assert.equal(loader.stats().loaded, 1); loader.dispose();
});

test('a synchronous build factory failure also observes retry backoff', async () => {
  const clock = manualClock(); let attempts = 0;
  const loader = createCityxLoader({tier: 0, tiles: [tile], now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
    load: async () => { attempts++; return {}; }, build() { throw Error('factory fault'); }, publish() { assert.fail(); }, remove() {}});
  loader.update(player, camera); await flushMicrotasks(); assert.match(loader.stats().errors[0], /factory fault/);
  loader.update(player, camera); await flushMicrotasks(); assert.equal(attempts, 1);
  clock.advance(CITYX_IO.retryMs); loader.update(player, camera); await flushMicrotasks(); assert.equal(attempts, 2);
  loader.dispose(); assert.equal(clock.timers.size, 0);
});

test('retiring residents hold their budget, reselect without rebuilding, and ignore obsolete retirement callbacks', async () => {
  const clock=manualClock(),callbacks=[];let loads=0,builds=0,disposed=0,restored=0;
  const other={...tile,key:'10,0',x:10};
  const loader=createCityxLoader({tier:0,tiles:[tile,other],now:clock.now,setTimer:clock.setTimer,clearTimer:clock.clearTimer,
    load:async()=>{loads++;return {};},build:function*(){builds++;return {value:{dispose(){disposed++;}},cost:tile};},
    publish(){},retire(key,value,done){callbacks.push(done);},restore(){restored++;},remove(key,value){value.dispose();}});
  loader.update(player,camera);await flushMicrotasks();loader.pump();assert.equal(loader.stats().loaded,1);
  loader.update(player,{...camera,y:2000});assert.equal(loader.stats().retiring,1);assert.equal(loader.stats().bytes,tile.bytes);
  loader.update(player,camera);assert.equal(restored,1);callbacks[0]();assert.equal(disposed,0);assert.equal(loads,1);
  const p={x:4725,z:225};loader.update(p,{...p,y:8});await flushMicrotasks();loader.pump();
  assert.equal(builds,1,'replacement geometry waits until fading buffers are released');
  callbacks[1]();assert.equal(disposed,1);loader.pump();assert.equal(builds,2);assert.equal(loader.stats().loaded,2);
  loader.update(player,{...camera,y:2000});loader.dispose();loader.dispose();
  for(const done of callbacks)done();assert.equal(disposed,2);assert.equal(loader.stats().resident,0);
});

test('seeded loader fuzz preserves stale guards, budgets, abort and exactly-once disposal', async () => {
  for (const seed of [1, 71, 482, 8191]) {
    const clock = manualClock(), io = [], shaders = [], alive = new Set(), published = new Map();
    let rng = seed, serial = 0, allocations = 0, disposals = 0, stopped = false;
    const random = n => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return rng % n; };
    const tiles = [tile, {...tile, key: '10,0', x: 10}];
    const loader = createCityxLoader({tier: 0, tiles, now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer,
      load: (t, signal) => new Promise((resolve, reject) => io.push({t, signal, resolve, reject})),
      build: function* (t) {
        const id = ++serial; allocations++; alive.add(id); let complete = false;
        const value = {id, key: t.key, dispose() { assert.ok(alive.delete(id), `double dispose ${seed}/${id}`); disposals++; }};
        try {
          clock.work(.7); yield;
          yield new Promise((resolve, reject) => shaders.push({resolve, reject}));
          if (id % 11 === 0) throw Error('build fault');
          clock.work(.7); yield;
          complete = true; return {value, cost: t};
        } finally { if (!complete) value.dispose(); }
      },
      publish(key, value) {
        assert.equal(stopped, false); assert.equal(published.has(key), false);
        if (value.id % 7 === 0) throw Error('publish fault');
        published.set(key, value);
      },
      remove(key, value) { if (published.get(key) === value) published.delete(key); value.dispose(); },
    });
    const settle = (queue, fail) => { if (!queue.length) return; const [r] = queue.splice(random(queue.length), 1); fail ? r.reject(Error('injected fault')) : r.resolve({}); };
    for (let event = 0; event < 600; event++) {
      switch (random(9)) {
        case 0: case 1: { const p = {...player, x: random(2) ? 4725 : 225}; loader.update(p, {...p, y: 8}); break; }
        case 2: loader.update(player, {...camera, y: 2000}); break;
        case 3: settle(io, false); break;
        case 4: settle(io, true); break;
        case 5: clock.advance(clock.now() + random(180000)); break;
        case 6: settle(shaders, false); break;
        case 7: settle(shaders, true); break;
        case 8: loader.pump(); break;
      }
      await flushMicrotasks(); loader.pump();
      const stats = loader.stats(); assert.equal(stats.resident, published.size);
      assert.ok(stats.triangles <= stats.budget.triangles); assert.ok(stats.bytes <= stats.budget.bytes);
      assert.ok(stats.calls <= stats.budget.calls); assert.ok(stats.resident <= stats.budget.cells);
      for (const v of published.values()) assert.ok(alive.has(v.id));
    }
    stopped = true; loader.dispose(); loader.dispose();
    const loaded = loader.stats().loaded;
    for (const r of io) { assert.equal(r.signal.aborted, true); r.resolve({}); }
    for (const r of shaders) r.reject(Error('late shader failure'));
    await flushMicrotasks(); loader.update(player, camera); loader.pump();
    assert.equal(loader.stats().loaded, loaded); assert.equal(clock.timers.size, 0);
    assert.equal(alive.size, 0); assert.equal(published.size, 0); assert.equal(disposals, allocations);
    assert.ok(allocations > 0, `seed ${seed} must reach the builder`);
  }
});
