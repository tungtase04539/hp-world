import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import * as graphics from '../../js/graphics_settings.js';

// Use the browser's vendored module mapping, with no preference/UI substitutes.
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === 'three') return nextResolve(new URL('../../lib/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) return nextResolve(new URL('../../lib/jsm/' + specifier.slice(13), import.meta.url).href, context);
  return nextResolve(specifier, context);
} });

const GFX = 'hp3d.graphics.v1', DISPLAY = 'hp3d.ui3.display';
let serial = 0;
class Element extends EventTarget {
  constructor(tag) {
    super(); this.tagName = tag; this.children = []; this.dataset = {}; this.attributes = {};
    this.style = { setProperty() {} }; this.classList = { add() {}, remove() {}, contains: () => false };
  }
  append(...nodes) { for (const node of nodes) { node.parentElement = this; this.children.push(node); } }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(key, value) { this.attributes[key] = String(value); }
  getAttribute(key) { return this.attributes[key] ?? null; }
  get textContent() { return (this.text || '') + this.children.map(node => node.textContent || '').join(''); }
  set textContent(value) { this.text = String(value); this.children = []; }
  matches(selector) {
    if (selector === 'link[data-apps4-css]') return this.tagName === 'link' && Object.hasOwn(this.dataset, 'apps4Css');
    return this.tagName === selector;
  }
  querySelectorAll(selector) { return this.children.flatMap(node => [...(node.matches?.(selector) ? [node] : []), ...(node.querySelectorAll?.(selector) || [])]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  dispatchEvent(event) { const result = super.dispatchEvent(event); this['on' + event.type]?.(event); return result; }
  setPointerCapture() {}
  getContext(kind) {
    if (kind !== '2d') return null;
    return new Proxy({}, { get: (_target, key) => key === 'measureText' ? text => ({ width: text.length * 8 }) : () => {} });
  }
}

async function fixture() {
  const names = ['document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'location', 'matchMedia', 'Worker'];
  const previous = new Map(names.map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  const values = new Map(), writes = [], events = [], mediaQueries = [], listeners = new Map();
  const document = Object.assign(new EventTarget(), {
    documentElement: new Element('html'), head: new Element('head'), body: new Element('body'),
    createElement: tag => new Element(tag), createElementNS: (_ns, tag) => new Element(tag),
    createTextNode: text => ({ textContent: text }), getElementById: () => null,
    querySelector(selector) { return this.head.querySelector(selector); }, querySelectorAll: () => [],
  });
  const window = new EventTarget();
  const add = window.addEventListener.bind(window), remove = window.removeEventListener.bind(window);
  window.addEventListener = (type, listener, options) => { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(listener); add(type, listener, options); };
  window.removeEventListener = (type, listener, options) => { listeners.get(type)?.delete(listener); remove(type, listener, options); };
  window.hp3dTheme = { getMode: () => 'auto', getTheme: () => 'day', setMode() {}, setSolid() {} };
  add('hp-graphics-change', event => events.push({ ...event.detail }));
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { writes.push({ key, value: String(value) }); values.set(key, String(value)); },
    removeItem: key => values.delete(key),
  };
  let os = false;
  const globals = { document, window, localStorage: storage,
    sessionStorage: { getItem: () => null, setItem() {} },
    navigator: { maxTouchPoints: 0, hardwareConcurrency: 4, userAgent: 'test' },
    location: new URL('http://localhost/'),
    // Imports prepare decode workers; this storage/UI test never decodes assets.
    Worker: class { postMessage() {} terminate() {} },
    matchMedia: query => { mediaQueries.push(query); return { matches: os }; },
  };
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  let settings;
  const load = async () => { settings = await import(new URL('../../js/phone/settings4.js?nx135=' + ++serial, import.meta.url)); };
  const restore = () => { for (const [key, descriptor] of previous) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } };
  try { await load(); } catch (error) { restore(); throw error; }
  const f = {
    values, writes, events, mediaQueries, listeners, document, window, storage,
    setOS: value => { os = value; },
    saved: key => JSON.parse(values.get(key) || '{}'),
    clearCounts() { writes.length = 0; events.length = 0; mediaQueries.length = 0; },
    mount(lang = 'en', solo = true) {
      if (document.documentElement) document.documentElement.lang = lang;
      const host = new Element('main');
      settings.mountSettings(host, { lang, solo, game: { cam: {} }, openApp() {} });
      return host;
    },
    unmount: () => settings.unmountSettings(),
    async reload() { settings.unmountSettings(); await load(); },
    close() { try { settings.unmountSettings(); } finally { restore(); } },
  };
  f.clearCounts();
  return f;
}

const checkboxes = host => host.querySelectorAll('input').filter(input => input.type === 'checkbox');
const named = (host, label) => checkboxes(host).find(input => input.getAttribute('aria-label') === label || input.parentElement.textContent.includes(label));
const flashSwitch = (host, label = 'Reduce flashes') => { const input = named(host, label); assert.ok(input, label + ' switch exists'); return input; };
const motionSwitch = host => { const input = named(host, 'Reduce motion'); assert.ok(input, 'motion switch exists'); return input; };
const change = (input, checked) => { input.checked = checked; input.dispatchEvent(new Event('change', { bubbles: true })); };
const effective = expected => { assert.equal(graphics.getReducedFlash(), expected); assert.equal(graphics.loadGraphicsSettings().reducedFlash, expected); };

test('NX135 base regression: saved reduced motion supplies the real graphics default', async () => {
  const f = await fixture();
  try {
    f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true }));
    assert.equal(graphics.loadGraphicsSettings().reducedFlash, true);
  } finally { f.close(); }
});

test('NX135 base regression: mounted settings exposes the inherited flash switch without writes/events', async t => {
  const f = await fixture();
  try {
    f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true }));
    assert.equal(flashSwitch(f.mount()).checked, true);
    assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);
    t.diagnostic('mount writes=0 graphics_events=0');
  } finally { f.close(); }
});

test('NX135 parity: explicit × local motion × account motion × OS (36 cases)', async t => {
  const f = await fixture(), rows = [];
  try {
    for (const explicit of [undefined, false, true]) for (const local of [undefined, false, true]) {
      for (const pcMotion of ['normal', 'reduce']) for (const os of [false, true]) {
        f.values.set(GFX, JSON.stringify({ reducedFlash: explicit, fps: '120', marker: 'keep' }));
        f.values.set(DISPLAY, JSON.stringify({ reduceMotion: local }));
        f.document.documentElement.dataset.pcMotion = pcMotion; f.setOS(os); f.clearCounts();
        const expected = explicit ?? ((local === undefined ? pcMotion === 'reduce' : local === true) || os);
        effective(expected);
        for (const solo of [false, true]) assert.equal(flashSwitch(f.mount('en', solo)).checked, expected);
        assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);
        if (explicit === undefined) assert.ok(f.mediaQueries.length > 0);
        assert.ok(f.mediaQueries.every(query => query === '(prefers-reduced-motion: reduce)'));
        rows.push({ explicit: explicit ?? 'none', local: local ?? 'none', pcMotion, os, expected });
      }
    }
    assert.equal(rows.length, 36);
    t.diagnostic('PARITY ' + JSON.stringify(rows));
  } finally { f.close(); }
});

test('NX135 flash toggle preserves other keys, emits once, survives reload and keeps native VI/EN semantics', async t => {
  const f = await fixture();
  try {
    delete f.storage.removeItem; // The adapter must support getItem/setItem alone.
    const original = { quality: 'medium', view: 'far', shadows: false, weather: false, npc: 'low', fps: '120', battery: true, data: true, future: { keep: 7 } };
    f.values.set(GFX, JSON.stringify(original)); f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true, textScale: 1.2 }));
    for (const [lang, label] of [['vi', 'Giảm chớp sáng'], ['en', 'Reduce flashes']]) {
      let host = f.mount(lang), input = flashSwitch(host, label);
      assert.equal(input.tagName, 'input'); assert.equal(input.type, 'checkbox'); assert.equal(input.getAttribute('role'), 'switch');
      assert.equal(input.getAttribute('aria-label'), label); assert.equal(input.parentElement.tagName, 'label');
      assert.equal(input.onkeydown, undefined); assert.equal(input.getAttribute('tabindex'), null);
      const display = input.parentElement.parentElement;
      const boxes = display.querySelectorAll('input').filter(control => control.type === 'checkbox');
      assert.match(boxes[boxes.indexOf(input) - 1].parentElement.textContent, /Giảm hiệu ứng|Reduce motion/);
      assert.match(boxes.at(-1).parentElement.textContent, /Nền đặc|Solid panels/);
      for (const checked of [false, true, false]) {
        f.clearCounts(); change(input, checked);
        assert.deepEqual(f.writes.map(write => write.key), [GFX]);
        assert.deepEqual(f.events, [{ reducedFlash: checked }]);
        assert.deepEqual(f.saved(GFX), { ...original, reducedFlash: checked });
        assert.deepEqual(f.saved(DISPLAY), { reduceMotion: true, textScale: 1.2 });
        effective(checked);
      }
      await f.reload(); f.clearCounts(); host = f.mount(lang); input = flashSwitch(host, label);
      assert.equal(input.checked, false); effective(false);
      assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);
    }
    t.diagnostic('flash toggles=6 writes_per_toggle=1 graphics_events_per_toggle=1; reload/remount writes=0 graphics_events=0');
  } finally { f.close(); }
});

test('NX135 unrelated saves never manufacture an override, even from caller flash fields', async () => {
  const f = await fixture();
  try {
    f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true }));
    for (const callerFlash of [undefined, false, true, 'bad']) {
      const settings = { ...graphics.loadGraphicsSettings(), view: 'far', reducedFlash: callerFlash };
      f.clearCounts(); graphics.saveGraphicsSettings(settings);
      assert.equal(Object.hasOwn(f.saved(GFX), 'reducedFlash'), false);
      assert.equal(settings.reducedFlash, true); assert.equal(f.events.length, 1); assert.deepEqual(f.events[0], settings);
      assert.equal(f.saved(GFX).view, 'far');
      f.values.set(DISPLAY, JSON.stringify({ reduceMotion: false })); effective(false);
      f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true }));
    }
  } finally { f.close(); }
});

test('NX135 stale device and mounted dialog snapshots preserve newer explicit choices', async () => {
  const f = await fixture();
  try {
    const device = await import('../../js/device.js');
    for (const newer of [false, true]) {
      f.values.delete(GFX); f.values.set(DISPLAY, JSON.stringify({ reduceMotion: !newer }));
      const stale = graphics.loadGraphicsSettings();
      const control = new Element('input'); control.type = 'checkbox'; control.dataset.graphics = 'weather';
      const dialog = { querySelectorAll: () => [control] };
      graphics.mountGraphicsSettings(dialog);
      change(flashSwitch(f.mount()), newer); f.clearCounts();
      stale.quality = 'medium'; graphics.saveGraphicsSettings(stale);
      assert.equal(f.saved(GFX).reducedFlash, newer); assert.equal(stale.reducedFlash, newer);
      change(control, false);
      assert.equal(f.saved(GFX).reducedFlash, newer); assert.equal(f.saved(GFX).weather, false);
      device.GRAPHICS.reducedFlash = !newer;
      device.setQualityPref('full');
      assert.equal(f.saved(GFX).reducedFlash, newer); assert.equal(f.saved(GFX).quality, 'high');
      assert.equal(device.GRAPHICS.reducedFlash, newer); effective(newer);
      assert.equal(f.events.length, 3); assert.ok(f.events.every(event => event.reducedFlash === newer));
    }
  } finally { f.close(); }
});

test('NX135 motion propagation emits only when the inherited effective preference changes', async t => {
  const f = await fixture(), counts = [];
  try {
    for (const explicit of [undefined, false, true]) for (const os of [false, true]) {
      f.values.set(GFX, JSON.stringify({ reducedFlash: explicit, fps: '60' })); f.values.set(DISPLAY, '{}');
      f.document.documentElement.dataset.pcMotion = 'normal'; f.setOS(os);
      const host = f.mount(), motion = motionSwitch(host), flash = flashSwitch(host);
      for (const checked of [true, true, false, false]) {
        const before = graphics.getReducedFlash(); f.clearCounts(); change(motion, checked);
        const after = graphics.getReducedFlash();
        assert.equal(flash.checked, after); assert.equal(f.writes.length, 1); assert.equal(f.writes[0].key, DISPLAY);
        assert.deepEqual(f.events, before === after ? [] : [{ reducedFlash: after }]);
        assert.equal(Object.hasOwn(f.saved(GFX), 'reducedFlash'), explicit !== undefined);
        assert.equal(f.saved(DISPLAY).reduceMotion, checked);
        counts.push({ explicit: explicit ?? 'none', os, checked, events: f.events.length });
      }
    }
    t.diagnostic('MOTION ' + JSON.stringify(counts));
  } finally { f.close(); }
});

test('NX135 account motion changes propagate without converting the inherited default into an override', async () => {
  const f = await fixture();
  try {
    f.document.documentElement.dataset.pcMotion = 'reduce';
    const host = f.mount('en', false), motion = motionSwitch(host), flash = flashSwitch(host);
    assert.equal(flash.checked, true); f.clearCounts();
    change(motion, false); assert.equal(flash.checked, false); effective(false);
    assert.deepEqual(f.events, [{ reducedFlash: false }]);
    assert.deepEqual(f.writes.map(write => write.key), [DISPLAY]); assert.equal(f.values.has(GFX), false);
  } finally { f.close(); }
});

test('NX135 real bench can notify stale detail while the live getter keeps the current choice', async t => {
  const f = await fixture();
  try {
    const { withBenchFps } = await import('../../js/gfx/bench.js');
    const stale = graphics.loadGraphicsSettings(), host = f.mount(), seen = [];
    assert.equal(stale.reducedFlash, false); f.clearCounts();
    const listener = event => seen.push({ detail: event.detail.reducedFlash, current: graphics.getReducedFlash() });
    f.window.addEventListener('hp-graphics-change', listener);
    try {
      await withBenchFps(stale, 60, detail => f.window.dispatchEvent(new CustomEvent('hp-graphics-change', { detail })), async () => {
        change(flashSwitch(host), true); effective(true);
      });
    } finally { f.window.removeEventListener('hp-graphics-change', listener); }
    assert.deepEqual(seen, [{ detail: false, current: false }, { detail: true, current: true }, { detail: false, current: true }]);
    assert.equal(f.writes.length, 1); assert.equal(f.saved(GFX).reducedFlash, true);
    t.diagnostic('bench stale restore detail=false current_getter=true storage_writes=0 (flash toggle writes=1)');
  } finally { f.close(); }
});

test('NX135 malformed/nonboolean graphics data and strict local motion values match mounted UI', async () => {
  const f = await fixture();
  try {
    const malformed = ['{', 'null', 'false', '12', '"text"', '[]', ...[null, 'false', 'true', 0, 1, {}, []].map(reducedFlash => JSON.stringify({ reducedFlash }))];
    for (const raw of malformed) for (const inherited of [false, true]) {
      f.values.set(GFX, raw); f.values.set(DISPLAY, JSON.stringify({ reduceMotion: inherited }));
      effective(inherited); assert.equal(flashSwitch(f.mount()).checked, inherited);
      const captured = graphics.loadGraphicsSettings(); captured.fps = '30'; graphics.saveGraphicsSettings(captured);
      assert.equal(Object.hasOwn(f.saved(GFX), 'reducedFlash'), false);
      f.values.set(GFX, raw); change(flashSwitch(f.mount()), !inherited);
      assert.equal(f.saved(GFX).reducedFlash, !inherited); effective(!inherited);
    }
    f.values.delete(GFX); f.document.documentElement.dataset.pcMotion = 'reduce';
    for (const local of [false, null, 0, 1, 'true', 'false', {}, []]) {
      f.values.set(DISPLAY, JSON.stringify({ reduceMotion: local })); f.setOS(false);
      effective(false); assert.equal(flashSwitch(f.mount()).checked, false);
      f.setOS(true); effective(true); assert.equal(flashSwitch(f.mount()).checked, true);
    }
    for (const raw of ['{', 'null', 'false', '12', '"text"', '[]']) {
      f.values.set(DISPLAY, raw); f.setOS(false); effective(true); assert.equal(flashSwitch(f.mount()).checked, true);
    }
  } finally { f.close(); }
});

test('NX135 storage/media denial and absent document roots are safe for the getter and adapter', async () => {
  const f = await fixture();
  try {
    for (const storage of [undefined, { getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } }]) {
      if (storage) globalThis.localStorage = storage; else delete globalThis.localStorage;
      for (const os of [false, true]) {
        f.setOS(os); effective(os); assert.equal(flashSwitch(f.mount()).checked, os);
        assert.doesNotThrow(() => change(flashSwitch(f.mount()), !os));
        assert.doesNotThrow(() => graphics.saveGraphicsSettings({ fps: '30', reducedFlash: !os }));
        effective(os);
      }
    }
    globalThis.localStorage = f.storage;
    f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true }));
    globalThis.localStorage = { ...f.storage, getItem: key => { if (key === GFX) throw Error('graphics denied'); return f.storage.getItem(key); } };
    effective(true); assert.equal(flashSwitch(f.mount()).checked, true);
    globalThis.localStorage = f.storage;
    for (const media of [undefined, () => { throw Error('denied'); }, () => null, () => ({ matches: 'true' }), () => ({ get matches() { throw Error('denied'); } })]) {
      globalThis.matchMedia = media; f.values.set(DISPLAY, JSON.stringify({ reduceMotion: true })); effective(true);
      assert.equal(flashSwitch(f.mount()).checked, true);
      f.values.set(DISPLAY, JSON.stringify({ reduceMotion: false })); effective(false);
      assert.equal(flashSwitch(f.mount()).checked, false);
    }
    for (const root of [undefined, {}, { dataset: undefined }]) {
      f.document.documentElement = root; f.values.delete(DISPLAY); effective(false);
      assert.equal(flashSwitch(f.mount()).checked, false);
    }
    f.document.documentElement = new Element('html');
    const host = f.mount(), flash = flashSwitch(host), motion = motionSwitch(host);
    delete globalThis.document; effective(false);
    assert.doesNotThrow(() => change(flash, true)); effective(true);
    f.values.delete(GFX); assert.doesNotThrow(() => change(motion, true)); effective(true);
    globalThis.document = f.document;
    f.values.delete(GFX); f.values.delete(DISPLAY);
    for (const unavailable of [undefined, {}, { dispatchEvent: false }]) {
      const mounted = f.mount();
      if (unavailable) globalThis.window = unavailable; else delete globalThis.window;
      assert.doesNotThrow(() => change(flashSwitch(mounted), true)); effective(true);
      globalThis.window = f.window;
    }
  } finally { globalThis.document = f.document; globalThis.window = f.window; f.close(); }
});

test('NX135 mount/unmount/remount adds no flash listeners or duplicate emissions', async t => {
  const f = await fixture();
  try {
    for (let i = 0; i < 3; i++) {
      f.clearCounts(); const host = f.mount();
      assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);
      assert.equal(f.listeners.get('hp3d:theme-change')?.size, 1);
      assert.equal(f.listeners.get('hp-graphics-change')?.size || 0, 0);
      change(flashSwitch(host), i % 2 === 0);
      assert.equal(f.writes.length, 1); assert.equal(f.events.length, 1);
      f.unmount(); assert.equal(f.listeners.get('hp3d:theme-change')?.size, 0);
      f.unmount(); assert.equal(f.events.length, 1);
    }
    await f.reload(); f.clearCounts(); assert.equal(flashSwitch(f.mount()).checked, true);
    assert.equal(f.writes.length, 0); assert.equal(f.events.length, 0);
    t.diagnostic('remounts=3 flash_listeners=0 writes_per_toggle=1 graphics_events_per_toggle=1');
  } finally { f.close(); }
});
