import test from 'node:test';
import assert from 'node:assert/strict';
import { createBench, withBenchFps, readInterruption } from '../js/gfx/bench.js';
import { validateBench } from '../js/gfx/bench_schema.js';

const drain = async (turns = 32) => { for (let i = 0; i < turns; i++) await Promise.resolve(); };

// Only the environment is controlled. Every run, wait and restore uses createBench.
function fixture({ active = false, interior = false, profileInfo } = {}) {
  const previous = new Map(['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'location', 'document']
    .map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  let time = 0, serial = 0, sample = null, pinned = false, occlusion = true;
  const handles = new Map(), history = [], listeners = new Map(), calls = [], fail = new Set(), samples = new Map(), values = new Map();
  const record = name => { calls.push(name); if (fail.has(name)) throw new Error('fixture ' + name); };
  const install = (key, value) => Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  const schedule = (kind, fn, ms) => {
    const handle = { id: ++serial, kind, fn, ms, at: time + ms };
    handles.set(handle.id, handle); history.push(handle); return handle.id;
  };
  install('setTimeout', (fn, ms) => schedule('timeout', fn, ms));
  install('setInterval', (fn, ms) => schedule('interval', fn, ms));
  install('clearTimeout', id => handles.delete(id));
  install('clearInterval', id => handles.delete(id));
  install('location', { hostname: 'localhost', search: '?qa=1' });
  install('document', undefined);
  const clock = {
    fired: 0,
    get now() { return time; },
    set now(value) { time = value; },
    live(kind = 'timeout') { return [...handles.values()].filter(h => h.kind === kind); },
    fire(handle) {
      assert.ok(handles.has(handle.id), 'only fire a live virtual handle');
      if (handle.kind === 'timeout') handles.delete(handle.id);
      this.fired++; handle.fn();
    },
  };
  const hooks = {
    on(name, fn) {
      const entry = { name, fn, removes: 0 };
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(entry); history.push(entry);
      return () => { entry.removes++; listeners.get(name).delete(entry); record('off:' + name); };
    },
    emit(name) { for (const entry of [...(listeners.get(name) || [])]) entry.fn(); },
  };
  const scene = { id: 'C1', conditions: { main: { hour: 17, weather: 'clear' } }, cameras: {
    walk: { x: 1, z: 2, height: 1.6, yaw: 0, pitch: 0 }, high: { x: 3, z: 4, height: 60, yaw: 1, pitch: 0.5 },
  } };
  const hp = {
    tier: 1, gpu: 'fixture', golden: { list: () => [scene] }, interior: { active: interior }, dayNight: { t: 0.25 },
    pinQuality(on) { pinned = on; record(on ? 'pin:on' : 'restore:pin'); return { pinned }; },
    weather: { force(state) { record(state === 'clear' ? 'weather:on' : 'restore:weather'); return true; } },
    setTime(value) { hp.dayNight.t = value; record(value === 0.25 ? 'restore:time' : 'time:on'); },
    teleport() { record('teleport'); return true; },
    camOcclusion(value) {
      if (arguments.length) { occlusion = value; record(value ? 'restore:occlusion' : 'occlusion:off'); }
      return occlusion;
    },
    camera: { position: { set() {} }, lookAt() {}, updateMatrixWorld() {} }, renderer: { info: { memory: {} } },
  };
  const originalPin = hp.pinQuality, originalForce = hp.weather.force;
  const stats = {
    active, pending: false, onBytes: null,
    start() { this.active = true; record('stats:start'); },
    stop() { this.active = false; record('stats:stop'); },
    sample(id) { return id === undefined ? sample : samples.get(id); },
    window() { return { gpuP95: null, gpuTimer: 'webgl2', cap: 60, refreshHz: 60 }; },
    bytes() { this.onBytes?.(); return { pending: this.pending, texMiB: 1, geoMiB: 2, rtMiB: 3, gfx2TexMiB: 0 }; },
  };
  const graphics = { fps: '30', battery: false, marker: 7 }, events = [];
  const dispatch = detail => { events.push({ ...detail }); Object.assign(graphics, detail); record(detail.fps === '30' ? 'restore:fps' : 'fps:on'); };
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
  const bench = createBench({ hp, stats, hooks, graphics, storage, dispatch, profileInfo, now: () => time, wall: () => 100000 + time });
  const f = {
    hp, stats, bench, hooks, clock, calls, fail, history, handles, values, graphics, events, storage, originalPin, originalForce,
    count: name => calls.filter(call => call === name).length,
    get pinned() { return pinned; }, get occlusion() { return occlusion; },
    start(options = {}) {
      const observation = { settled: false, settlements: 0, result: null, error: null };
      observation.promise = bench.run({ scenes: ['C1'], dwell: 4, fps: 60, ...options });
      observation.promise.then(result => { observation.settled = true; observation.settlements++; observation.result = result; },
        error => { observation.settled = true; observation.settlements++; observation.error = error; });
      return observation;
    },
    render(at, extra = {}) {
      time = at;
      sample = { id: samples.size + 1, at, frameMs: 16, cpuFrameMs: 2, cpuRenderMs: 1, gpuMs: null, gpuTimer: 'webgl2',
        calls: { main: 1, shadow: 0, post: 0, other: 0, total: 1 }, tris: { main: 2, shadow: 0, post: 0, other: 0, total: 2 },
        programs: 1, renderScale: 1, droppedFrames: 0, hostStalls: 0, ...extra };
      samples.set(sample.id, sample); hooks.emit('rendered'); return sample;
    },
    async camera() {
      const nominal = clock.live().find(h => h.ms === 4000);
      assert.ok(nominal, 'camera nominal dwell is registered');
      const s = this.render(nominal.at - 2500);
      clock.now = nominal.at; clock.fire(nominal); await drain(); return s;
    },
    async complete(observation) { await this.camera(); await this.camera(); await drain(); this.clean(observation); },
    clean(observation) {
      assert.equal(observation.error, null, 'run resolves its result');
      assert.equal(observation.settled, true, 'run settled'); assert.equal(observation.settlements, 1);
      assert.equal(bench.running, false); assert.equal(handles.size, 0, 'no live timeout/interval handles');
      for (const set of listeners.values()) assert.equal(set.size, 0, 'no live hooks');
      for (const entry of history.filter(h => h.name)) assert.equal(entry.removes, 1, 'each hook removed once');
    },
    restored() {
      for (const name of ['off:rendered', 'off:camera', 'restore:occlusion', 'restore:time', 'restore:weather', 'restore:pin', 'stats:stop', 'restore:fps'])
        assert.equal(this.count(name), 1, name + ' exactly once');
      assert.equal(hp.pinQuality, originalPin); assert.equal(hp.weather.force, originalForce);
      assert.equal(pinned, false); assert.equal(occlusion, true); assert.equal(hp.dayNight.t, 0.25); assert.equal(graphics.fps, '30');
    },
    async close(observation, oldWatchdog) {
      // Failed base controls must not leave their old 120-second wait alive.
      try {
        fail.clear(); stats.onBytes = null; stats.pending = false;
        if (observation && !observation.settled) {
          bench.cancel();
          if (oldWatchdog && handles.has(oldWatchdog.id)) { clock.fire(oldWatchdog); await drain(); }
          for (let i = 0; i < 8 && !observation.settled; i++) {
            const next = clock.live().sort((a, b) => b.ms - a.ms)[0];
            if (next) clock.fire(next);
            await drain();
          }
        }
      } finally {
        for (const [key, descriptor] of previous) {
          if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key];
        }
      }
    },
  };
  return f;
}

test('NX245 failing-first: cancel wakes a valid C1 with no rendered frames or timer advancement', async t => {
  const f = fixture(); let o, watchdog;
  try {
    o = f.start(); watchdog = f.clock.live().find(h => h.ms === 120000);
    assert.ok(watchdog); assert.equal(f.clock.live().length, 2); assert.equal(f.count('teleport'), 1);
    f.bench.cancel(); await drain();
    t.diagnostic(JSON.stringify({ settled: o.settled, timeouts: f.clock.live().length, intervals: f.clock.live('interval').length, timersFired: f.clock.fired, microtaskBound: 32 }));
    assert.equal(o.settled, true, 'cancel must settle within 32 microtask turns without firing virtual timers');
    f.clean(o); f.restored(); assert.equal(f.clock.fired, 0);
    assert.equal(o.result.routeSource, 'golden'); assert.equal(o.result.survived, false); assert.match(o.result.abortReason, /cancel/i);
    assert.deepEqual(validateBench(o.result), { ok: true, errors: [] });
  } finally { await f.close(o, watchdog); }
});

for (const phase of ['dwell', 'first-frame after nominal', 'memory', 'between cameras']) {
  test('NX245 cancellation matrix: ' + phase, async t => {
    const f = fixture(); let o;
    try {
      o = f.start();
      if (phase === 'dwell') f.render(1500);
      if (phase === 'first-frame after nominal') { const h = f.clock.live().find(h => h.ms === 4000); f.clock.now = h.at; f.clock.fire(h); await drain(); }
      if (phase === 'memory') { f.stats.pending = true; await f.camera(); assert.equal(f.clock.live().filter(h => h.ms === 0).length, 1); }
      if (phase === 'between cameras') {
        const sample = f.stats.sample; let refreshes = 0;
        f.stats.sample = id => { if (id !== undefined && ++refreshes === 2) f.bench.cancel(); return sample(id); };
        await f.camera(); assert.equal(f.bench.result.scenes.length, 1, 'first camera committed before cancellation at the next camera boundary');
      }
      const fired = f.clock.fired;
      f.bench.cancel(); f.bench.cancel(); await drain();
      f.clean(o); f.restored(); assert.equal(f.clock.fired, fired); assert.equal(f.count('teleport'), 1);
      assert.match(o.result.abortReason, /cancel/i); assert.equal(o.result.survived, false);
      t.diagnostic(JSON.stringify({ phase, cleanup: Object.fromEntries([...new Set(f.calls)].map(name => [name, f.count(name)])), handles: f.handles.size, extraTimersFired: f.clock.fired - fired }));
    } finally { await f.close(o); }
  });
}

test('NX245 idle/double/late cancel is inert and a second real run succeeds with late GPU refresh', async () => {
  const f = fixture(); let first, second;
  try {
    assert.equal(f.bench.cancel(), undefined); assert.equal(f.bench.result, null);
    first = f.start(); f.bench.cancel(); f.bench.cancel(); await drain(); f.clean(first);
    second = f.start();
    const late = await f.camera(); late.gpuMs = 3;
    await f.camera(); await drain(); f.clean(second);
    assert.equal(second.result.survived, true); assert.equal(second.result.abortReason, null); assert.equal(second.result.scenes.length, 2);
    assert.equal(second.result.scenes[0].stats.gpuP95, 3); assert.equal(second.result.overall.gpuP95, 3);
    assert.deepEqual(validateBench(second.result), { ok: true, errors: [] });
    const json = JSON.stringify(second.result), calls = f.calls.length;
    f.bench.cancel(); f.bench.cancel(); await drain();
    assert.equal(f.bench.result, second.result); assert.equal(JSON.stringify(second.result), json); assert.equal(f.calls.length, calls);
    assert.equal(f.count('stats:start'), 2); assert.equal(f.count('stats:stop'), 2);
  } finally { await f.close(second?.settled ? first : second || first); }
});

for (const order of ['cancel-watchdog-frame', 'frame-cancel-watchdog', 'watchdog-cancel-frame']) {
  test('NX245 last-frame/watchdog race settles once: ' + order, async () => {
    const f = fixture(); let o;
    try {
      o = f.start(); await f.camera();
      const watchdog = f.clock.live().find(h => h.ms === 120000), nominal = f.clock.live().find(h => h.ms === 4000);
      f.clock.now = nominal.at;
      for (const action of order.split('-')) {
        if (action === 'cancel') f.bench.cancel();
        // These callbacks may already be queued when cancellation clears their handles.
        if (action === 'watchdog') watchdog.fn();
        if (action === 'frame') f.render(nominal.at);
      }
      await drain(); f.clean(o);
      assert.equal(o.result.survived, false);
      assert.match(o.result.abortReason, order.startsWith('watchdog') ? /120 s/ : /cancel/i);
      const frozen = JSON.stringify(o.result); watchdog.fn(); f.hooks.emit('rendered'); await drain();
      assert.equal(JSON.stringify(o.result), frozen); assert.equal(o.settlements, 1);
      assert.equal(f.count('restore:fps'), 1); assert.equal(f.count('stats:stop'), 1);
    } finally { await f.close(o); }
  });
}

test('NX245 uncancelled first-frame watchdog remains 120 seconds and clears the nominal timer', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); const watchdog = f.clock.live().find(h => h.ms === 120000);
    f.clock.now = 119999; await drain(); assert.equal(o.settled, false);
    f.clock.now = 120000; f.clock.fire(watchdog); await drain(); f.clean(o); f.restored();
    assert.equal(o.result.survived, false); assert.match(o.result.abortReason, /120 s/);
  } finally { await f.close(o); }
});

test('NX245 normal dwell still requires its nominal duration and memory scans can finish', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); f.render(1500); await drain(); assert.equal(o.settled, false); assert.equal(f.clock.live().length, 2);
    f.stats.pending = true;
    const nominal = f.clock.live().find(h => h.ms === 4000); f.clock.now = nominal.at; f.clock.fire(nominal); await drain();
    const scan = f.clock.live().find(h => h.ms === 0); assert.ok(scan);
    f.stats.pending = false; f.clock.fire(scan); await drain();
    await f.camera(); f.clean(o); assert.equal(o.result.survived, true);
    assert.deepEqual(o.result.scenes.map(s => s.actualDwellSeconds), [4, 4]);
  } finally { await f.close(o); }
});

test('NX245 cancellation keeps interrupted-soak evidence and success clears it', async () => {
  const f = fixture(); let o, next;
  try {
    f.values.set('hp3d.bench.soak', JSON.stringify({ minute: 3, lastBeatAt: 7 }));
    o = f.start({ mode: 'soak', minutes: 1 });
    assert.equal(f.clock.live('interval').length, 2);
    f.bench.cancel(); await drain(); f.clean(o);
    assert.deepEqual(o.result.previousSoakInterrupted, { minute: 3, lastBeatAt: 7 });
    const interrupted = readInterruption({ getItem: key => f.values.get(key) }); assert.ok(interrupted);
    next = f.start(); await f.complete(next); assert.equal(next.result.survived, true);
    assert.deepEqual(next.result.previousSoakInterrupted, interrupted); assert.equal(f.values.has('hp3d.bench.soak'), false);
  } finally { await f.close(next || o); }
});

test('NX245 every cleanup callback runs once after cancellation even when restorations throw', async t => {
  const f = fixture(); let o, next;
  try {
    o = f.start();
    const names = ['off:rendered', 'off:camera', 'restore:occlusion', 'restore:time', 'restore:weather', 'restore:pin', 'stats:stop', 'restore:fps'];
    names.forEach(name => f.fail.add(name)); f.bench.cancel(); await drain();
    f.clean(o); f.restored(); assert.match(o.result.abortReason, /cancel/i); assert.equal(o.result.survived, false);
    assert.equal(o.result.cleanupErrors.length, names.length);
    for (const name of names) assert.ok(o.result.cleanupErrors.some(error => error.message.includes(name)), name);
    t.diagnostic('cleanup failure matrix ' + JSON.stringify(o.result.cleanupErrors));
    f.fail.clear(); next = f.start(); await f.complete(next); assert.equal(next.result.survived, true);
  } finally { await f.close(next || o); }
});

test('NX245 cleanup failure cannot turn a completed run into survived:true or replace a run error', async () => {
  for (const abort of [false, true]) {
    const f = fixture(); let o;
    try {
      o = f.start(); f.fail.add('restore:fps');
      if (abort) { f.clock.fire(f.clock.live().find(h => h.ms === 120000)); await drain(); }
      else await f.complete(o);
      await drain(); f.clean(o); assert.equal(o.result.survived, false);
      assert.match(o.result.abortReason, abort ? /120 s/ : /cleanup/i);
      assert.equal(o.result.cleanupErrors.length, 1); assert.equal(f.count('stats:stop'), 1);
    } finally { await f.close(o); }
  }
});

test('NX245 an active stats owner and tracked pin remain owned after cancellation', async () => {
  const f = fixture({ active: true }); let o;
  try {
    f.bench.startTracking(); const trackedPin = f.hp.pinQuality;
    f.hp.pinQuality(true); o = f.start(); f.bench.cancel(); await drain(); f.clean(o);
    assert.equal(f.stats.active, true); assert.equal(f.count('stats:start'), 0); assert.equal(f.count('stats:stop'), 0);
    assert.equal(f.pinned, true); assert.equal(f.hp.pinQuality, trackedPin);
    f.bench.stopTracking(); assert.equal(f.hp.pinQuality, f.originalPin);
  } finally { await f.close(o); }
});

test('NX245 statistics that refuse to start are not stopped by this run', async () => {
  const f = fixture(); let o;
  try {
    f.stats.start = () => { f.calls.push('stats:start refused'); return false; };
    o = f.start(); f.bench.cancel(); await drain(); f.clean(o);
    assert.match(o.result.abortReason, /cancel/i); assert.equal(f.count('stats:start refused'), 1);
    assert.equal(f.count('stats:stop'), 0); assert.equal(f.stats.active, false);
    assert.equal(f.hp.pinQuality, f.originalPin); assert.equal(f.hp.weather.force, f.originalForce);
  } finally { await f.close(o); }
});

test('NX245 overlapping and reentrant runs refuse before touching the active run', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); await assert.rejects(f.bench.run(), /already running/);
    let reentrant;
    f.stats.stop = () => { f.calls.push('stats:stop'); reentrant = assert.rejects(f.bench.run(), /already running/); };
    f.bench.cancel(); await drain(); await reentrant; f.clean(o);
    assert.equal(f.bench.result, o.result); assert.equal(f.count('teleport'), 1);
  } finally { await f.close(o); }
});

test('NX245 a reentrant profile provider cannot start a concurrent run or leak the entry guard', async () => {
  let checked = false, nested, nestedError, o, next;
  const f = fixture({ profileInfo: () => {
    if (!checked) { checked = true; nested = f.bench.run({ scenes: ['C1'], dwell: 4 }); nested.catch(error => { nestedError = error; }); }
    return { profile: 'T1', profileSource: 'provisional-tier' };
  } });
  try {
    o = f.start(); await drain();
    assert.ok(nestedError instanceof Error, 'the second run rejects during profile resolution');
    assert.match(nestedError.message, /already running/); assert.equal(f.count('teleport'), 1);
    f.bench.cancel(); await drain(); f.clean(o);
    await assert.rejects(f.bench.run({ dwell: 0 }), RangeError); assert.equal(f.bench.running, false);
    next = f.start(); await f.complete(next); assert.equal(next.result.survived, true);
  } finally {
    // An unfixed controller can accept both calls; release both old virtual waits.
    for (const watchdog of f.clock.live().filter(h => h.ms === 120000)) if (f.handles.has(watchdog.id)) f.clock.fire(watchdog);
    await drain(); await nested?.catch(() => {}); await f.close(next || o);
  }
});

test('NX245 interior refusal and withBenchFps error/battery controls keep their behavior', async () => {
  const f = fixture({ interior: true }); let o;
  try {
    o = f.start(); await drain(); f.clean(o);
    assert.equal(o.result.survived, false); assert.equal(f.count('teleport'), 0); assert.equal(f.count('stats:start'), 0);
    assert.ok(o.result.abortReason); assert.doesNotMatch(o.result.abortReason, /cancel/i);
    for (const battery of [false, true]) {
      const graphics = { fps: '30', battery }, events = [];
      const send = detail => { events.push({ ...detail }); Object.assign(graphics, detail); };
      const primary = new Error('work failure');
      await assert.rejects(withBenchFps(graphics, 60, send, async () => {
        assert.equal(graphics.fps, battery ? '30' : '60'); throw primary;
      }), error => error === primary);
      assert.equal(graphics.fps, '30'); assert.equal(events.length, battery ? 0 : 2);
      assert.equal(await withBenchFps(graphics, null, send, async () => 7), 7);
    }
  } finally { await f.close(o); }
});

test('NX245 interior refusal without an optional weather API needs no weather restore', async () => {
  const f = fixture({ interior: true }); let o;
  try {
    delete f.hp.weather; o = f.start(); await drain(); f.clean(o);
    assert.equal(o.result.survived, false); assert.ok(o.result.abortReason);
    assert.equal(o.result.cleanupErrors, undefined); assert.equal(f.count('teleport'), 0);
    assert.equal(f.count('stats:start'), 0); assert.equal(f.count('stats:stop'), 0);
    assert.equal(f.hp.pinQuality, f.originalPin);
  } finally { await f.close(o); }
});

test('NX245 queued callbacks from a cancelled run stay inert during a later run', async () => {
  const f = fixture(); let o, next;
  try {
    o = f.start({ mode: 'soak' });
    const old = f.history.filter(h => h.name || h.kind === 'interval').map(h => h.fn);
    f.stats.pending = true; await f.camera();
    const scan = f.clock.live().find(h => h.ms === 0); assert.ok(scan); old.push(scan.fn);
    f.bench.cancel(); await drain(); f.clean(o);
    f.stats.pending = false; next = f.start();
    const snapshot = JSON.stringify(o.result), heartbeat = f.values.get('hp3d.bench.soak'), handleCount = f.handles.size, registrations = f.history.length;
    let oldCameraCalls = 0, oldMemoryCalls = 0;
    f.hp.camera.position.set = () => { oldCameraCalls++; };
    f.stats.onBytes = () => { oldMemoryCalls++; };
    for (const callback of old) callback();
    await drain();
    assert.equal(JSON.stringify(o.result), snapshot); assert.equal(f.values.get('hp3d.bench.soak'), heartbeat);
    assert.equal(f.handles.size, handleCount); assert.equal(f.history.length, registrations);
    assert.equal(oldCameraCalls, 0); assert.equal(oldMemoryCalls, 0);
    f.stats.onBytes = null; await f.complete(next); assert.equal(next.result.survived, true);
  } finally { await f.close(next || o); }
});

test('NX245 a timer registration failure rejects the wait and clears earlier handles', async () => {
  const f = fixture(); let o;
  try {
    const schedule = globalThis.setTimeout;
    globalThis.setTimeout = (fn, ms) => { if (ms === 120000) throw new Error('watchdog registration failed'); return schedule(fn, ms); };
    o = f.start(); await drain(); f.clean(o); f.restored();
    assert.match(o.result.abortReason, /watchdog registration failed/); assert.equal(o.result.survived, false);
  } finally { await f.close(o); }
});

test('NX245 a failing old camera unsubscribe is invoked once before abort cleanup', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); f.fail.add('off:camera'); f.fail.add('restore:fps'); await f.camera(); await drain(); f.clean(o);
    assert.equal(f.count('off:camera'), 1); assert.match(o.result.abortReason, /fixture off:camera/);
    assert.equal(o.result.cleanupErrors.length, 1); assert.equal(f.count('stats:stop'), 1);
  } finally { await f.close(o); }
});

test('NX245 cleanup does not overwrite replacement pin/weather owners or a newer tracker', async () => {
  for (const retrack of [false, true]) {
    const f = fixture(); let o;
    try {
      o = f.start();
      if (retrack) f.bench.stopTracking();
      const pin = on => ({ pinned: on }), force = () => true;
      f.hp.pinQuality = pin; f.hp.weather.force = force;
      if (retrack) f.bench.startTracking();
      const ownedPin = f.hp.pinQuality, ownedForce = f.hp.weather.force;
      f.bench.cancel(); await drain(); f.clean(o);
      assert.equal(f.hp.pinQuality, ownedPin); assert.equal(f.hp.weather.force, ownedForce);
      assert.equal(f.count('restore:pin'), 0); assert.equal(f.count('restore:weather'), 0);
      f.bench.stopTracking(); assert.equal(f.hp.pinQuality, pin); assert.equal(f.hp.weather.force, force);
    } finally { await f.close(o); }
  }
});

test('NX245 early setup failure still releases tracking and permits a clean second run', async () => {
  const f = fixture(); let o, next;
  try {
    const window = f.stats.window; let first = true;
    f.stats.window = () => { if (first) { first = false; throw new Error('device setup failed'); } return window(); };
    o = f.start(); await drain(); f.clean(o);
    assert.match(o.result.abortReason, /device setup failed/); assert.equal(f.count('stats:stop'), 0);
    assert.equal(f.hp.pinQuality, f.originalPin); assert.equal(f.hp.weather.force, f.originalForce);
    next = f.start(); await f.complete(next); assert.equal(next.result.survived, true);
  } finally { await f.close(next || o); }
});

test('NX245 tracking restores both methods even if both assignments fail', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); let pin = f.hp.pinQuality, force = f.hp.weather.force;
    Object.defineProperty(f.hp, 'pinQuality', { configurable: true, get: () => pin, set(value) { pin = value; if (value === f.originalPin) throw new Error('pin tracking assignment'); } });
    Object.defineProperty(f.hp.weather, 'force', { configurable: true, get: () => force, set(value) { force = value; if (value === f.originalForce) throw new Error('weather tracking assignment'); } });
    f.bench.cancel(); await drain(); f.clean(o); f.restored();
    assert.match(o.result.abortReason, /cancel/i); assert.equal(o.result.cleanupErrors.length, 1);
    assert.match(o.result.cleanupErrors[0].message, /pin tracking assignment/); assert.match(o.result.cleanupErrors[0].message, /weather tracking assignment/);
  } finally { await f.close(o); }
});

test('NX245 non-Error cleanup throws are recorded and do not block later restores', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); const setTime = f.hp.setTime;
    f.hp.setTime = value => { setTime(value); if (value === 0.25) throw null; };
    f.bench.cancel(); await drain(); f.clean(o); f.restored();
    assert.equal(o.result.cleanupErrors[0].message, 'null'); assert.match(o.result.abortReason, /cancel/i);
    assert.equal(f.count('restore:weather'), 1); assert.equal(f.count('stats:stop'), 1);
  } finally { await f.close(o); }
});

test('NX245 a first steady frame after nominal dwell preserves extended wall time', async () => {
  const f = fixture(); let o;
  try {
    o = f.start(); const nominal = f.clock.live().find(h => h.ms === 4000);
    f.clock.now = nominal.at; f.clock.fire(nominal); await drain(); assert.equal(o.settled, false);
    f.render(5000); await drain(); await f.camera(); f.clean(o);
    assert.equal(o.result.survived, true); assert.equal(o.result.scenes[0].actualDwellSeconds, 5);
    assert.equal(o.result.scenes[0].nominalDwellSeconds, 4);
  } finally { await f.close(o); }
});
