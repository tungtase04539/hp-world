import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { frameDue } from '../js/frame_cap.js';

const source = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

test('60/30 fps scheduler reaches requested average on 90 and 144 Hz RAF', () => {
  for (const hz of [60, 90, 120, 144]) for (const cap of [30, 60]) {
    const state = { lastTs: null, credit: 0 };
    let drawn = 0;
    for (let i = 0; i < hz * 10; i++) if (frameDue(state, i * 1000 / hz, cap, hz)) drawn++;
    assert.ok(Math.abs(drawn / 10 - cap) <= 0.2, `${hz} Hz / ${cap} fps: ${drawn / 10}`);
  }
});

test('stalled tab does not bank frames and cap change starts fresh', () => {
  const s = { lastTs: null, credit: 0 };
  assert.equal(frameDue(s, 0, 30, 60), true);
  assert.equal(frameDue(s, 10000, 30, 60), true);
  assert.equal(frameDue(s, 10016.67, 30, 60), false);
  s.lastTs = null; s.credit = 0;
  assert.equal(frameDue(s, 10020, 60, 90), true);
});

test('saved shadows=false still prepares world and player casters before menu change', () => {
  const main = source('../js/main.js');
  assert.match(main, /world\.freezeStatic\(!WEAK_GPU\)/);
  assert.match(main, /if \(!WEAK_GPU\) \{\s*player\.group\.traverse\(/);
  assert.match(main, /renderer\.shadowMap\.enabled = !WEAK_GPU && GRAPHICS\.shadows/);
  assert.match(main, /if \(o\.isMesh && o\.castShadow\) _pCasters\.push\(o\)/);
});

test('service worker keeps v3 cache and waits for old tabs before activation', async () => {
  const events = new Map();
  const deleted = [];
  let skipped = false;
  const context = {
    self: { addEventListener: (name, fn) => events.set(name, fn), skipWaiting: () => { skipped = true; }, clients: { claim: async () => {} }, location: { origin: 'http://localhost' } },
    caches: { keys: async () => ['hpworld-heavy-v2', 'hpworld-heavy-v3'], delete: async (key) => { deleted.push(key); } },
    URL,
  };
  vm.runInNewContext(source('../sw.js'), context);
  events.get('install')();
  assert.equal(skipped, false);
  let task;
  events.get('activate')({ waitUntil: promise => { task = promise; } });
  await task;
  assert.deepEqual(deleted, ['hpworld-heavy-v2']);
});


test('touch phone keeps online feedback and hides it in public solo', () => {
  const code = source('../js/ui/device_phone.js').replace(/^import .*;$/gm, '').replace('export function', 'function');
  for (const solo of [true, false]) {
    const labels = [];
    const element = () => ({ append() {}, setAttribute() {}, addEventListener() {} });
    const context = {
      PUBLIC_SOLO: solo, window: { ontouchstart: null }, navigator: { maxTouchPoints: 1 },
      icon: () => ({}), document: {
        getElementById: () => element(), createElement: element,
        createTextNode: text => { labels.push(text); return {}; }, body: element(),
      },
    };
    vm.runInNewContext(code + '\ninitDevicePhone({pState:{},releaseKeys(){}});', context);
    assert.equal(labels.length, solo ? 4 : 5);
    assert.equal(labels.some(text => text.endsWith('/ Feedback')), !solo);
  }
});
