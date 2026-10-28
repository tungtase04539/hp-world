import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../js/ui3/theme.js', import.meta.url), 'utf8');
function boot({ saved = null, blocked = false, reduced = false, motion = false } = {}) {
  const listeners = {}, media = {}, events = [], storage = new Map(saved === null ? [] : [['hp3d.ui3.theme', saved]]);
  let writes = 0;
  const dataset = new Proxy({}, { set(o, k, v) { writes++; o[k] = v; return true; } });
  const window = { addEventListener(name, fn) { (listeners[name] ||= new Set()).add(fn); },
    removeEventListener(name, fn) { listeners[name]?.delete(fn); },
    dispatchEvent(e) { events.push(e); for (const fn of listeners[e.type] || []) fn(e); } };
  const context = { window, document: { documentElement: { dataset } },
    localStorage: { getItem(k) { if (blocked) throw Error('blocked'); return storage.get(k) ?? null; }, setItem(k, v) { if (blocked) throw Error('blocked'); storage.set(k, v); } },
    matchMedia(query) { return media[query] = { matches: query.includes('transparency') ? reduced : motion, addEventListener(_name, fn) { this.change = fn; } }; },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } }, Date,
    setInterval(fn) { context.tick = fn; } };
  vm.runInNewContext(source, context);
  return { api: window.hp3dTheme, window, dataset, events, media, storage, writes: () => writes, tick: () => context.tick() };
}

test('day, dusk and night boundaries use game hours, including wraparound', () => {
  const { api } = boot();
  for (const [hour, theme, phase] of [[0, 'night', 'night'], [5.4999, 'night', 'night'], [5.5, 'day', 'day'], [12, 'day', 'day'], [17.9999, 'day', 'day'], [18, 'night', 'dusk'], [18.25, 'night', 'dusk'], [18.4999, 'night', 'dusk'], [18.5, 'night', 'night'], [23.999, 'night', 'night'], [24, 'night', 'night'], [-12, 'day', 'day'], [29.5, 'day', 'day']]) {
    assert.equal(api.schedule(hour).theme, theme, String(hour));
    assert.equal(api.schedule(hour).phase, phase, String(hour));
  }
  assert.equal(api.schedule(18.25).duskProgress, .5);
  for (const value of [NaN, Infinity, undefined, null, '12']) assert.throws(() => api.schedule(value));
});

test('saved mode applies before CSS; auto follows game clock, manual choices survive it', () => {
  const g = boot({ saved: 'night' });
  assert.equal(g.dataset.theme, 'night');
  g.api.setGameClock(12, 3);
  assert.equal(g.dataset.theme, 'night');
  g.api.setMode('auto');
  assert.equal(g.dataset.theme, 'day');
  assert.equal(g.api.getState().source, 'game');
  g.api.setGameClock(18, 3);
  assert.equal(g.dataset.themePhase, 'dusk');
  assert.equal(g.events.at(-1).type, 'hp3d:theme-change');
  assert.equal(g.events.at(-1).detail.theme, 'night');
  g.api.setMode('day');
  g.api.setGameClock(1, 0);
  assert.equal(g.dataset.theme, 'day');
  assert.equal(g.storage.get(g.api.storageKey), 'day');
  assert.throws(() => g.api.setMode('system'));
  assert.throws(() => g.api.setGameClock(12, 8));
});

test('glass uses the real TIER and OS transparency, independent of input device', () => {
  const g = boot();
  assert.equal(g.dataset.glass, 'solid');
  for (const tier of [0, 1, 2, 3]) {
    g.api.setGameClock(12, tier);
    assert.equal(g.dataset.glass, tier >= 2 ? 'blur' : 'solid');
  }
  const pref = g.media['(prefers-reduced-transparency: reduce)'];
  pref.matches = true; pref.change(); assert.equal(g.dataset.glass, 'solid');
  pref.matches = false; pref.change(); assert.equal(g.dataset.glass, 'blur');
  g.api.setSolid(true); assert.equal(g.dataset.glass, 'solid');
  g.api.setSolid(false); assert.equal(g.dataset.glass, 'blur');
  const reduced = boot({ reduced: true, motion: true });
  reduced.api.setGameClock(12, 3);
  assert.equal(reduced.dataset.glass, 'solid');
  assert.equal(reduced.dataset.motion, 'reduced');
});

test('steady game clocks do no DOM work or event dispatch; storage sync is immediate', () => {
  const g = boot(); g.api.setGameClock(12, 3);
  const before = [g.writes(), g.events.length];
  for (let n = 0; n < 3000; n++) g.api.setGameClock(12 + n / 10000, 3);
  assert.deepEqual([g.writes(), g.events.length], before);
  g.window.dispatchEvent({ type: 'storage', key: g.api.storageKey, newValue: 'night' });
  assert.equal(g.dataset.theme, 'night');
  g.window.dispatchEvent({ type: 'storage', key: null, newValue: null });
  assert.equal(g.dataset.theme, 'day');
});

test('storage denial and invalid saves are safe; outside pages use Vietnam time', () => {
  for (const saved of ['bad', 'null', '"day"']) assert.equal(boot({ saved }).api.getMode(), 'auto');
  const g = boot({ blocked: true });
  g.api.setMode('night'); assert.equal(g.dataset.theme, 'night');
  assert.equal(g.api.vietnamHour(new Date('2026-10-28T23:30:00Z')), 6.5);
  assert.equal(g.api.vietnamHour(new Date('2026-10-28T11:15:00Z')), 18.25);
  assert.equal(g.api.getState().source, 'vietnam');
});

test('settings binding updates the existing control and releases listeners on unmount', () => {
  const g = boot(), listeners = new Map();
  const select = { value: '', addEventListener(k, v) { listeners.set(k, v); }, removeEventListener(k) { listeners.delete(k); } };
  const release = g.api.bindSettings(select);
  assert.equal(select.value, 'auto');
  select.value = 'night'; listeners.get('change')();
  assert.equal(g.api.getTheme(), 'night');
  g.api.setMode('day'); assert.equal(select.value, 'day');
  release(); g.api.setMode('night');
  assert.equal(select.value, 'day'); assert.equal(listeners.size, 0);
});

test('account settings hydrate the theme and preserve unrelated preferences on save', async () => {
  const g = boot({ saved: 'day' });
  let saved = { uiTheme: 'night', textScale: 1.25, reduceMotion: true }, posts = [];
  const adapter = g.api.connectAccount({ load: async () => ({ ...saved }), save: async value => { saved = value; posts.push(value); } });
  await adapter.loaded;
  assert.equal(g.api.getMode(), 'night'); assert.equal(posts.length, 0);
  g.api.setMode('day');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(saved.uiTheme, 'day'); assert.equal(saved.textScale, 1.25); assert.equal(saved.reduceMotion, true);
  adapter.dispose(); g.api.setMode('auto');
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(posts.length, 1);
});

test('local input wins an account load race; old account rows get a default theme', async () => {
  const g = boot({ saved: 'day' });
  let resolveLoad, posted;
  const firstLoad = new Promise(resolve => { resolveLoad = resolve; });
  let n = 0;
  const adapter = g.api.connectAccount({ load: () => ++n === 1 ? firstLoad : Promise.resolve({ uiTheme: 'night', textScale: 1.1 }), save: async value => { posted = value; } });
  g.api.setMode('day'); // same value still records explicit input while loading
  resolveLoad({ uiTheme: 'night' });
  await adapter.loaded;
  assert.equal(g.api.getMode(), 'day'); assert.equal(posted.uiTheme, 'day'); assert.equal(posted.textScale, 1.1);
  adapter.dispose();
  const old = boot({ saved: 'night' });
  await old.api.connectAccount({ load: async () => ({ textScale: 1 }), save: async value => { posted = value; } }).loaded;
  assert.equal(posted.uiTheme, 'night'); assert.equal(posted.textScale, 1);
});
