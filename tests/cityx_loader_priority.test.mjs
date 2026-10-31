import test from 'node:test';
import assert from 'node:assert/strict';
import {createCityxLoader, cityxLoadTimeout, cityxRetryDelay, CITYX_IO} from '../js/cityx_loader.js';
import {cityxSelect} from '../js/cityx_policy.js';
import {manualClock, flushMicrotasks} from './helpers/cityx_clock.mjs';

const a = {key: '0,0', x: 0, z: 0, triangles: 10, calls: 1, bytes: 100, downloadBytes: 8 * 1024 * 1024};
const b = {...a, key: '1,0', x: 1};
const player = {x: 225, z: 225}, entered = {x: 465, z: 225};
const camera = p => ({...p, y: 8});
const build = function* (tile) { return {value: {dispose() {}}, cost: tile}; };
const timing = clock => ({now: clock.now, setTimer: clock.setTimer, clearTimer: clock.clearTimer});

for (const stage of ['request', 'build']) test(`15 m inside the own tile pre-empts a still-wanted neighbour ${stage} in the same update`, async () => {
  const clock = manualClock(), requests = []; let disposed = 0, rejectCompile;
  const loader = createCityxLoader({tier: 0, tiles: [a, b], ...timing(clock),
    load(tile, signal, progress) {
      progress(0);
      return new Promise((resolve, reject) => requests.push({tile, signal, progress, resolve, reject}));
    },
    build: function* (tile) {
      if (stage === 'build' && tile.key === a.key) {
        try { yield new Promise((resolve, reject) => rejectCompile = reject); }
        finally { disposed++; }
      }
      return {value: {dispose() {}}, cost: tile};
    }, publish() {}, remove(key, value) { value.dispose(); }});
  loader.update(player, camera(player)); await flushMicrotasks();
  if (stage === 'build') { requests[0].resolve({}); await flushMicrotasks(); loader.pump(); }
  clock.advance(1000);
  const edge = {x: 455, z: 225}; loader.update(edge, camera(edge));
  assert.equal(loader.stats().pending, a.key, '5 m into the new cell preserves pending IO and builds');
  assert.equal(loader.stats().cancelled, 0);
  assert.ok(cityxSelect([a, b], entered, camera(entered), 0, new Set([a.key])).some(t => t.key === a.key));
  loader.update(entered, camera(entered));
  assert.equal(loader.stats().pending, b.key, 'the new own task is scheduled before update returns');
  await flushMicrotasks();
  assert.deepEqual(requests.map(r => r.tile.key), [a.key, b.key]);
  assert.equal(stage === 'build' ? disposed : +requests[0].signal.aborted, 1);
  assert.equal(loader.stats().cancelled, 1);
  const timers = [...clock.timers.keys()];
  requests[0].progress(9000);
  // Check before full progress or rejection can clear a wrongly re-armed timer.
  assert.deepEqual([...clock.timers.keys()], timers, 'obsolete progress cannot re-arm a timer');
  requests[0].progress(a.downloadBytes);
  assert.deepEqual([...clock.timers.keys()], timers, 'obsolete full progress cannot change timers');
  requests[0].reject(Error('obsolete IO'));
  rejectCompile?.(Error('obsolete shader')); await flushMicrotasks();
  assert.deepEqual([...clock.timers.keys()], timers, 'obsolete completions cannot change timers');
  assert.deepEqual(loader.stats().errors, []); assert.equal(loader.stats().timeouts, 0);
  requests[1].resolve({}); await flushMicrotasks(); loader.pump();
  loader.update(entered, camera(entered)); await flushMicrotasks();
  assert.equal(requests[2].tile.key, a.key, 'cancelled neighbour has no retry backoff');
  loader.dispose(); assert.equal(clock.timers.size, 0);
});

test('progress-aware IO aborts after 15 seconds without bytes, including stalled headers', async () => {
  for (const firstBytesAt of [null, 10000]) {
    const clock = manualClock(); let signal, progress;
    const loader = createCityxLoader({tier: 0, tiles: [a], ...timing(clock),
      load(tile, s, p) { signal = s; progress = p; p(0); return new Promise(() => {}); }, build, publish() {}, remove() {}});
    loader.update(player, camera(player)); await flushMicrotasks();
    if (firstBytesAt != null) { clock.advance(firstBytesAt); progress(1024); }
    const deadline = (firstBytesAt ?? 0) + 15000;
    clock.advance(deadline - 1);
    for (const bytes of [0, -1, NaN, Infinity, firstBytesAt == null ? 0 : 1024]) progress(bytes);
    assert.equal(signal.aborted, false);
    clock.advance(deadline); assert.equal(signal.aborted, true);
    assert.equal(loader.stats().timeouts, 1); assert.match(loader.stats().errors[0], /no progress timeout/);
    assert.equal(clock.timers.size, 0); loader.dispose();
  }
});

test('ongoing progress uses a wide 300-second fallback independent of packed size', async () => {
  assert.equal(cityxLoadTimeout({}), 300000);
  assert.equal(cityxLoadTimeout({downloadBytes: 512 * 1024}), 300000);
  assert.equal(cityxLoadTimeout(a), 300000);
  assert.equal(cityxLoadTimeout(a, 1000), 300000, 'injection cannot restore an unsafe short cap');
  const clock = manualClock(); let signal, progress;
  const loader = createCityxLoader({tier: 0, tiles: [a], ...timing(clock),
    load(tile, s, p) { signal = s; progress = p; p(0); return new Promise(() => {}); }, build, publish() {}, remove() {}});
  loader.update(player, camera(player)); await flushMicrotasks();
  for (let seconds = 10; seconds <= 290; seconds += 10) {
    clock.advance(seconds * 1000); progress(seconds); assert.equal(signal.aborted, false);
  }
  clock.advance(299999); assert.equal(signal.aborted, false);
  clock.advance(300000); assert.equal(signal.aborted, true);
  assert.equal(loader.stats().timeouts, 1); assert.match(loader.stats().errors[0], /timeout after 300000 ms/);
  assert.equal(clock.timers.size, 0); loader.dispose();
});

test('injected IO without progress uses only its total deadline', async () => {
  const clock = manualClock(); let signal;
  const loader = createCityxLoader({tier: 0, tiles: [a], ...timing(clock),
    load(tile, s) { signal = s; return new Promise(() => {}); }, build, publish() {}, remove() {}});
  loader.update(player, camera(player)); await flushMicrotasks();
  assert.equal(clock.timers.size, 1);
  clock.advance(299999); assert.equal(signal.aborted, false);
  clock.advance(300000); assert.equal(signal.aborted, true); loader.dispose();
});

test('one successful load lowers outstanding IO retries to retryMs even before publication', async () => {
  const clock = manualClock(), requests = [], c = {...a, key: '2,0', x: 2}; let wanted = [a];
  const outside = {x: -1000, z: 225};
  const loader = createCityxLoader({tier: 0, tiles: [a, b, c], ...timing(clock), select: () => wanted,
    load: async tile => { requests.push(tile.key); if (tile.key !== c.key) throw Error('offline'); return {}; },
    build: function* (tile) { yield new Promise(() => {}); return {value: {dispose() {}}, cost: tile}; }, publish() { assert.fail(); }, remove() {}});
  for (let attempt = 1; attempt <= 5; attempt++) {
    for (const tile of [a, b]) { wanted = [tile]; loader.update(outside, camera(outside)); await flushMicrotasks(); }
    if (attempt < 5) clock.advance(clock.now() + cityxRetryDelay(attempt));
  }
  assert.equal(cityxRetryDelay(5), 60000); assert.equal(requests.length, 10);
  wanted = [c]; loader.update(outside, camera(outside)); await flushMicrotasks(); loader.pump();
  assert.equal(loader.stats().loaded, 0, 'recovery is IO success, not successful publication');
  const recoveredAt = clock.now(); wanted = [a, b];
  clock.advance(recoveredAt + CITYX_IO.retryMs - 1); loader.update(outside, camera(outside)); await flushMicrotasks();
  assert.equal(requests.length, 11, 'no early retries');
  clock.advance(recoveredAt + CITYX_IO.retryMs);
  for (const tile of [a, b]) {
    wanted = [tile]; loader.update(outside, camera(outside)); await flushMicrotasks();
    assert.equal(requests.at(-1), tile.key, 'each previous failure can retry within 5 seconds of recovery');
  }
  assert.equal(requests.length, 13); loader.dispose(); assert.equal(clock.timers.size, 0);
});

test('entering a previously failed neighbour lowers its retry cap to 15 seconds', async () => {
  const clock = manualClock(); let requests = 0;
  const outside = {x: -1000, z: 225};
  const loader = createCityxLoader({tier: 0, tiles: [a], ...timing(clock), select: () => [a],
    load: async () => { requests++; throw Error('offline'); }, build, publish() {}, remove() {}});
  for (let attempt = 1; attempt <= 5; attempt++) {
    loader.update(outside, camera(outside)); await flushMicrotasks();
    if (attempt < 5) clock.advance(clock.now() + cityxRetryDelay(attempt));
  }
  assert.deepEqual([1, 2, 3, 8].map(n => cityxRetryDelay(n, true)), [5000, 10000, 15000, 15000]);
  const enteredAt = clock.now(); loader.update(player, camera(player)); await flushMicrotasks();
  clock.advance(enteredAt + 14999); loader.update(player, camera(player)); await flushMicrotasks();
  assert.equal(requests, 5);
  clock.advance(enteredAt + 15000); loader.update(player, camera(player)); await flushMicrotasks();
  assert.equal(requests, 6); loader.dispose(); assert.equal(clock.timers.size, 0);
});

test('own-cell pre-emption starts immediately despite its previous neighbour backoff', async () => {
  const clock = manualClock(), requests = []; let wanted = [b], failures = 0;
  const outside = {x: -1000, z: 225};
  const loader = createCityxLoader({tier: 0, tiles: [a, b], ...timing(clock), select: () => wanted,
    load(tile, signal) {
      requests.push({key: tile.key, signal});
      if (tile.key === b.key && failures++ < 3) return Promise.reject(Error('offline'));
      return new Promise(() => {});
    }, build, publish() {}, remove() {}});
  for (let attempt = 1; attempt <= 3; attempt++) {
    loader.update(outside, camera(outside)); await flushMicrotasks();
    if (attempt < 3) clock.advance(clock.now() + cityxRetryDelay(attempt));
  }
  wanted = [a, b]; loader.update(outside, camera(outside)); await flushMicrotasks();
  const neighbour = requests.at(-1); assert.equal(neighbour.key, a.key);
  loader.update(entered, camera(entered));
  assert.equal(loader.stats().pending, b.key); assert.equal(neighbour.signal.aborted, true);
  await flushMicrotasks(); assert.deepEqual(requests.map(r => r.key), [b.key, b.key, b.key, a.key, b.key]);
  assert.equal(loader.stats().errors.length, 3, 'pre-emption adds no failure');
  assert.equal(loader.stats().cancelled, 1); loader.dispose(); assert.equal(clock.timers.size, 0);
});
