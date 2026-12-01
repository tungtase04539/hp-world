await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const THREE=await import('../../lib/three.module.js');
const {createWorldLabelAtlas}=await import('../../js/world_labels.js');
const {contentTable,contentText}=await import('../../js/shared/ui_text.js');
// RGCLEAN3a Task 2: preserve fixture wording under strict raw-name admission.
const fixtureText=text=>contentText(contentTable({text:{vi:text,en:text}},'content/v2/ui/world_labels.json'),'text');

// Copied from A18: keep this plain-node regression independent of its loader.
function fakeCanvas() {
  const calls = { fills: [], clears: [], fonts: [] };
  const ctx = {
    calls,
    measureText(text) {
      const size = Number(this.font.match(/([\d.]+)px/)[1]);
      return { width: Array.from(String(text)).length * size * 0.60,
        actualBoundingBoxAscent: size * 0.9, actualBoundingBoxDescent: size * 0.25 };
    },
    fillText(...args) { calls.fills.push({ args, font: this.font, color: this.fillStyle }); },
    clearRect(...rect) { calls.clears.push(rect); },
    save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, arcTo() {}, rect() {}, clip() {}, fill() {}, stroke() {},
    set font(value) { calls.fonts.push(value); this._font = value; },
    get font() { return this._font; },
  };
  return { width: 0, height: 0, getContext: () => ctx, ctx };
}

// A18's DOM, extended with computed CSS, listener removal and batched mutations.
function installDOM({ scale = '1', observer = true, fontPromise } = {}) {
  const keys = ['document', 'window', 'getComputedStyle', 'location', 'MutationObserver'];
  const previous = keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  const canvases = [], events = new Map(), observers = [];
  const inline = new Map([['--pc-size-text-scale', scale]]);
  let styleFailure = false, scaleReads = 0, removals = 0;
  const emit = (attributeName) => {
    for (const ob of observers) {
      if (!ob.target || !ob.options.attributeFilter.includes(attributeName)) continue;
      ob.records.push({ type: 'attributes', target: root, attributeName });
      if (ob.pending) continue;
      ob.pending = true;
      queueMicrotask(() => {
        ob.pending = false;
        const records = ob.records.splice(0);
        if (ob.target && records.length) ob.callback(records, ob);
      });
    }
  };
  const root = {
    dataset: { theme: 'day', pcText: 'normal' },
    style: {
      setProperty(name, value) { inline.set(name, String(value)); emit('style'); },
      removeProperty(name) { inline.delete(name); emit('style'); },
    },
    setAttribute(name, value) {
      if (name === 'data-pc-text') this.dataset.pcText = String(value);
      emit(name);
    },
  };
  globalThis.document = {
    baseURI: 'http://localhost/index.html', documentElement: root,
    fonts: { async load() { return fontPromise ? await fontPromise : [{ family: 'Be Vietnam Pro', weight: '600' }]; }, check() { return true; } },
    createElement(kind) {
      assert.equal(kind, 'canvas');
      const canvas = fakeCanvas(); canvases.push(canvas); return canvas;
    },
  };
  globalThis.window = {
    addEventListener(name, cb) {
      if (!events.has(name)) events.set(name, new Set());
      events.get(name).add(cb);
    },
    removeEventListener(name, cb) { removals++; events.get(name)?.delete(cb); },
  };
  globalThis.getComputedStyle = (element) => {
    assert.equal(element, root);
    if (styleFailure) throw new Error('computed style unavailable');
    return { getPropertyValue(name) {
      if (name === '--pc-size-text-scale') {
        scaleReads++;
        return inline.get(name) ?? (root.dataset.pcText === 'large' ? '1.25' : '1');
      }
      return { '--glass-solid': '#FFF8EE', '--line': 'rgba(42,27,23,0.10)',
        '--ink': root.dataset.theme === 'night' ? '#F2F6FA' : '#2A1B17' }[name] || '';
    } };
  };
  globalThis.location = { search: '' };
  if (observer) {
    globalThis.MutationObserver = class {
      constructor(callback) { this.callback = callback; this.records = []; this.disconnects = 0; observers.push(this); }
      observe(target, options) { this.target = target; this.options = options; }
      disconnect() { this.disconnects++; this.target = null; this.records.length = 0; }
    };
  } else delete globalThis.MutationObserver;
  return {
    root, canvases, events, observers,
    get scaleReads() { return scaleReads; }, get removals() { return removals; },
    failStyle(value) { styleFailure = value; },
    theme() { for (const cb of events.get('hp3d:theme-change') || []) cb(); },
    restore() {
      for (const [key, descriptor] of previous) {
        if (descriptor) Object.defineProperty(globalThis, key, descriptor);
        else delete globalThis[key];
      }
    },
  };
}

function fixture(t, options, three = THREE) {
  const dom = installDOM(options);
  const atlas = createWorldLabelAtlas(three);
  t.after(() => { atlas.dispose?.(); dom.restore(); });
  return { dom, atlas };
}

async function drain() { for (let i = 0; i < 4; i++) await Promise.resolve(); }
async function settle(atlas) { await atlas.ready; await drain(); }
function matrixScale(sprite) {
  sprite.updateMatrixWorld(true);
  return new THREE.Vector3().setFromMatrixScale(sprite.matrixWorld);
}
function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * .02, `${message}: ${actual} versus ${expected}`);
}
function raster(atlas, dom) {
  return { draws: atlas.stats().draws, updates: atlas.stats().updates, version: atlas.texture.version,
    fills: dom.canvases[0].ctx.calls.fills.length, canvases: dom.canvases.length };
}

test('NX133: CSS 1 -> 1.5 -> 1 scales matrixWorld without repaint or upload', async (t) => {
  const { dom, atlas } = fixture(t);
  const sprite = atlas.makeSprite(fixtureText('Nhà hát lớn'));
  await settle(atlas);
  const height = matrixScale(sprite).y;
  assert.equal(height, 4);
  const before = raster(atlas, dom), changes = atlas.stats().textScaleChanges;
  dom.root.style.setProperty('--pc-size-text-scale', '1.5');
  await drain();
  const enlarged = matrixScale(sprite).y;
  t.diagnostic(JSON.stringify({ baseHeight: height, enlargedHeight: enlarged, expected: height * 1.5 }));
  near(enlarged, height * 1.5, 'CSS 150% must enlarge the real matrix height');
  assert.equal(atlas.stats().textScale, 1.5);
  assert.equal(atlas.stats().textScaleChanges, changes + 1);
  assert.deepEqual(raster(atlas, dom), before);
  dom.root.style.setProperty('--pc-size-text-scale', '1');
  await drain();
  near(matrixScale(sprite).y, height, 'return to 100%');
  assert.equal(atlas.stats().textScaleChanges, changes + 2);
  assert.deepEqual(raster(atlas, dom), before);
  assert.deepEqual(sprite.scale.toArray(), [16, 4, 1]);
  t.diagnostic(JSON.stringify({ rasterBefore: before, rasterAfter: raster(atlas, dom), stats: atlas.stats() }));
});

test('NX133: initial 1.5 survives landmark set x100, NPC set and scale.copy with one texture', async (t) => {
  let textureAllocations = 0;
  class CountedTexture extends THREE.CanvasTexture { constructor(canvas) { super(canvas); textureAllocations++; } }
  const prototypeUpdate = THREE.Object3D.prototype.updateMatrix;
  const { dom, atlas } = fixture(t, { scale: '1.5' }, { ...THREE, CanvasTexture: CountedTexture });
  const sprite = atlas.makeSprite(fixtureText('Lê Chân'));
  near(matrixScale(sprite).y, 6, 'initial CSS read before font readiness');
  await settle(atlas);
  assert.equal(atlas.stats().textScale, 1.5);
  assert.equal(atlas.stats().textScaleChanges, 0);
  assert.ok(Object.hasOwn(sprite, 'updateMatrix'));
  assert.equal(sprite.scale.set, THREE.Vector3.prototype.set);
  assert.equal(sprite.scale.copy, THREE.Vector3.prototype.copy);
  const before = raster(atlas, dom), texture = atlas.texture;
  for (let i = 0; i < 100; i++) {
    const h = 1 + i / 20;
    sprite.scale.set(h * 4, h, 1);
    const result = matrixScale(sprite);
    near(result.x, h * 4 * 1.5, 'landmark width');
    near(result.y, h * 1.5, 'landmark height');
    assert.equal(result.z, 1);
    assert.deepEqual(sprite.scale.toArray(), [h * 4, h, 1]);
  }
  sprite.scale.set(11, 2.75, 1);
  near(matrixScale(sprite).y, 4.125, 'NPC height');
  const boardScale = new THREE.Vector3(13, 3.25, 2);
  sprite.scale.copy(boardScale);
  const result = matrixScale(sprite);
  near(result.x, 19.5, 'copied board width');
  near(result.y, 4.875, 'copied board height');
  assert.equal(result.z, 2);
  assert.deepEqual(sprite.scale.toArray(), boardScale.toArray());
  for (let i = 0; i < 40; i++) {
    dom.root.style.setProperty('--pc-size-text-scale', i % 2 ? '1.5' : '1');
    await drain();
    sprite.updateMatrixWorld(true);
  }
  assert.equal(textureAllocations, 1);
  assert.equal(atlas.texture, texture);
  assert.deepEqual(raster(atlas, dom), before);
  assert.equal(THREE.Object3D.prototype.updateMatrix, prototypeUpdate);
  t.diagnostic(JSON.stringify({ landmarkFrames: 100, scaleChanges: 40, textureAllocations, canvases: dom.canvases.length }));
});

test('NX133: data-pc-text uses computed 1.25; repeated and unrelated writes do nothing', async (t) => {
  const { dom, atlas } = fixture(t);
  const sprite = atlas.makeSprite(fixtureText('Quảng trường'));
  await settle(atlas);
  assert.equal(dom.observers.length, 1);
  assert.equal(dom.observers[0].target, dom.root);
  assert.deepEqual(dom.observers[0].options, { attributes: true, attributeFilter: ['style', 'data-pc-text'] });
  const before = raster(atlas, dom);
  dom.root.style.removeProperty('--pc-size-text-scale');
  dom.root.setAttribute('data-pc-text', 'large');
  await drain();
  assert.equal(atlas.stats().textScale, 1.25);
  assert.equal(atlas.stats().textScaleChanges, 1);
  near(matrixScale(sprite).y, 5, 'computed large text');
  for (let i = 0; i < 20; i++) {
    dom.root.setAttribute('data-pc-text', 'large');
    dom.root.style.setProperty('color', '#123456');
    await drain();
  }
  const reads = dom.scaleReads;
  dom.root.setAttribute('data-unrelated', 'changed');
  await drain();
  assert.equal(dom.scaleReads, reads);
  assert.equal(atlas.stats().textScaleChanges, 1);
  assert.deepEqual(raster(atlas, dom), before);
});

test('NX133: finite values clamp; absent, invalid and failed CSS reads use 1', async (t) => {
  const { dom, atlas } = fixture(t);
  const sprite = atlas.makeSprite(fixtureText('Công viên'));
  await settle(atlas);
  const before = raster(atlas, dom);
  let current = 1, changes = 0;
  for (const [input, expected] of [['2', 1.5], ['9', 1.5], ['0.5', 1], ['-3', 1], ['0', 1],
    [' 1.25 ', 1.25], ['', 1], ['no-scale', 1], ['NaN', 1], ['Infinity', 1], ['-Infinity', 1], ['1.5px', 1], ['1.5', 1.5]]) {
    dom.root.style.setProperty('--pc-size-text-scale', input);
    await drain();
    if (current !== expected) changes++;
    current = expected;
    assert.equal(atlas.stats().textScale, expected, input);
    assert.equal(atlas.stats().textScaleChanges, changes, input);
    near(matrixScale(sprite).y, 4 * expected, `CSS ${input}`);
  }
  dom.failStyle(true);
  dom.root.style.setProperty('color', 'black');
  await drain();
  assert.equal(atlas.stats().textScale, 1);
  assert.equal(atlas.stats().textScaleChanges, changes + 1);
  dom.failStyle(false);
  dom.root.style.removeProperty('--pc-size-text-scale');
  await drain();
  assert.equal(atlas.stats().textScale, 1);
  assert.deepEqual(raster(atlas, dom), before);
});

test('NX133: no observer rereads CSS on ready; missing root/style globals are safe', async (t) => {
  let resolveFont;
  const fontPromise = new Promise((resolve) => { resolveFont = resolve; });
  const { dom, atlas } = fixture(t, { observer: false, fontPromise });
  const sprite = atlas.makeSprite(fixtureText('Bảo tàng'));
  dom.root.style.setProperty('--pc-size-text-scale', '1.5');
  resolveFont([{ family: 'Be Vietnam Pro' }]);
  await settle(atlas);
  assert.equal(atlas.stats().textScale, 1.5);
  assert.equal(atlas.stats().textScaleChanges, 1);
  near(matrixScale(sprite).y, 6, 'ready reread without observer');
  delete globalThis.getComputedStyle;
  const noStyle = createWorldLabelAtlas(THREE);
  await settle(noStyle);
  assert.equal(noStyle.stats().textScale, 1);
  noStyle.dispose();
  delete document.documentElement;
  const noRoot = createWorldLabelAtlas(THREE);
  await settle(noRoot);
  assert.equal(noRoot.stats().textScale, 1);
  noRoot.dispose();
});

test('NX133: caller x/y restore in finally if the prototype updateMatrix throws; Z is untouched', async (t) => {
  const failure = new Error('matrix composition failed');
  let receiver, scaled;
  class ThrowingSprite extends THREE.Sprite {
    updateMatrix() { receiver = this; scaled = this.scale.toArray(); throw failure; }
  }
  const { atlas } = fixture(t, { scale: '1.5' }, { ...THREE, Sprite: ThrowingSprite });
  const sprite = atlas.makeSprite(fixtureText('Bến nước'));
  await settle(atlas);
  sprite.scale.set(12, 3, 7);
  assert.throws(() => sprite.updateMatrix(), (error) => error === failure);
  assert.equal(receiver, sprite);
  assert.deepEqual(scaled, [18, 4.5, 7]);
  assert.deepEqual(sprite.scale.toArray(), [12, 3, 7]);
});

test('NX133: duplicates keep shared cells/material disposal and A18 sprites without updateMatrix safe', async (t) => {
  class PlainSprite {
    constructor(material) { this.material = material; this.userData = {}; this.visible = true; this.scale = new THREE.Vector3(); }
  }
  const { atlas } = fixture(t, { scale: '1.5', observer: false }, { ...THREE, Sprite: PlainSprite });
  const a = atlas.makeSprite(fixtureText('Nhãn chung')), b = atlas.makeSprite(fixtureText('Nhãn chung'));
  await settle(atlas);
  assert.equal(Object.hasOwn(a, 'updateMatrix'), false);
  assert.deepEqual(a.scale.toArray(), [16, 4, 1]);
  assert.equal(a.userData.labelEntry, b.userData.labelEntry);
  assert.equal(atlas.stats().labels, 1);
  assert.equal(atlas.stats().liveSprites, 2);
  let disposed = 0;
  a.material.addEventListener('dispose', () => disposed++);
  b.material.addEventListener('dispose', () => disposed++);
  a.material.map.dispose(); a.material.dispose(); a.dispose();
  assert.equal(disposed, 1);
  assert.equal(atlas.stats().labels, 1);
  assert.equal(atlas.stats().liveSprites, 1);
  b.dispose(); b.dispose();
  assert.equal(disposed, 2);
  assert.equal(atlas.stats().labels, 0);
  assert.equal(atlas.stats().liveSprites, 0);
});

test('NX133: theme/font redraws remain; atlas.dispose twice disconnects and silences queued callbacks', async (t) => {
  let resolveFont;
  const fontPromise = new Promise((resolve) => { resolveFont = resolve; });
  const { dom, atlas } = fixture(t, { fontPromise });
  atlas.makeSprite(fixtureText('Nhãn chờ'));
  // Dispose before either the first upload or font readiness has drained.
  const theme = [...dom.events.get('hp3d:theme-change')][0];
  const ob = dom.observers[0];
  dom.root.style.setProperty('--pc-size-text-scale', '1.5');
  const before = atlas.stats(), version = atlas.texture.version, reads = dom.scaleReads;
  atlas.dispose(); atlas.dispose();
  assert.equal(ob.disconnects, 1);
  assert.equal(dom.events.get('hp3d:theme-change').size, 0);
  assert.equal(dom.removals, 1);
  resolveFont([{ family: 'Be Vietnam Pro' }]);
  await settle(atlas);
  ob.callback([{ attributeName: 'style' }], ob);
  theme();
  await drain();
  assert.deepEqual(atlas.stats(), before);
  assert.equal(atlas.texture.version, version);
  assert.equal(dom.scaleReads, reads);
  t.diagnostic(JSON.stringify({ disposedPendingCallbacks: true, disconnects: ob.disconnects, listenerRemovals: dom.removals }));
});

test('NX133: live theme and font readiness still repaint using the same atlas', async (t) => {
  const { dom, atlas } = fixture(t);
  atlas.makeSprite(fixtureText('Nhãn theo màu'));
  const initial = atlas.stats();
  await settle(atlas);
  const ready = atlas.stats();
  assert.equal(ready.draws, initial.draws + 2);
  assert.equal(ready.fontLoaded, true);
  dom.root.dataset.theme = 'night';
  dom.theme();
  await drain();
  const themed = atlas.stats();
  assert.equal(themed.draws, ready.draws + 2);
  assert.equal(themed.updates, ready.updates + 1);
  assert.equal(themed.textScaleChanges, 0);
  assert.equal(dom.canvases.length, 1);
});
