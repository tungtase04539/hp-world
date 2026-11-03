import test from 'node:test';
import assert from 'node:assert/strict';
import { ShelfPacker, createWorldLabelAtlas } from '../js/world_labels.js';

function fakeCanvas() {
  const calls = { fillText: 0, fonts: [] };
  const ctx = {
    calls,
    measureText(text) { return { width: String(text).length * 14, actualBoundingBoxAscent: 25, actualBoundingBoxDescent: 7 }; },
    fillText() { calls.fillText++; },
    save() {}, restore() {}, clearRect() {}, beginPath() {}, closePath() {}, moveTo() {}, arcTo() {}, fill() {}, stroke() {},
    set font(value) { calls.fonts.push(value); this._font = value; },
    get font() { return this._font; },
  };
  return { width: 0, height: 0, getContext: () => ctx, ctx };
}

function fakeThree() {
  class CanvasTexture {
    constructor(image) { this.image = image; this.userData = {}; this.needsUpdate = false; }
  }
  class SpriteMaterial {
    constructor(options) { Object.assign(this, options); this.userData = {}; }
  }
  class Sprite {
    constructor(material) {
      this.material = material;
      this.userData = {};
      this.visible = true;
      this.scale = { set: (x, y, z) => { this.scale.values = [x, y, z]; }, values: [] };
    }
  }
  return { CanvasTexture, SpriteMaterial, Sprite, LinearFilter: 1, ClampToEdgeWrapping: 2, SRGBColorSpace: 'srgb' };
}

function installDOM() {
  const previous = { document: globalThis.document, getComputedStyle: globalThis.getComputedStyle, location: globalThis.location };
  const canvases = [];
  globalThis.document = {
    baseURI: 'http://localhost/index.html',
    documentElement: { dataset: { theme: 'day' } },
    fonts: {
      async load() { return [{ family: 'Be Vietnam Pro', weight: '600' }]; },
      check() { return true; },
    },
    createElement(kind) {
      assert.equal(kind, 'canvas');
      const canvas = fakeCanvas();
      canvases.push(canvas);
      return canvas;
    },
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => ({
    '--glass-solid': '#FFF8EE', '--line': 'rgba(42,27,23,0.10)', '--ink': '#2A1B17',
  }[name] || '') });
  globalThis.location = { search: '?labels=0' };
  return { canvases, restore() {
    globalThis.document = previous.document;
    globalThis.getComputedStyle = previous.getComputedStyle;
    globalThis.location = previous.location;
  } };
}

test('A18 shelf packer keeps every label rectangle disjoint', () => {
  const packer = new ShelfPacker(128, 2);
  const rects = [packer.place(30, 20), packer.place(44, 18), packer.place(60, 26), packer.place(20, 35)];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `overlap ${i}/${j}`);
  }
  assert.ok(rects.every((r) => r.x >= 0 && r.y >= 0 && r.x + r.w <= 128 && r.y + r.h <= 128));
});

test('A18 labels share one atlas, load Be Vietnam Pro 600, and cache unchanged text', async () => {
  const env = installDOM();
  const { canvases } = env;
  try {
  const atlas = createWorldLabelAtlas(fakeThree());
  await atlas.ready;
  const a = atlas.makeSprite('Lê Chân', { size: 44 });
  const fillsAfterFirst = canvases[0].ctx.calls.fillText;
  const b = atlas.makeSprite('Lê Chân', { size: 44 });
  assert.strictEqual(a.material.map, b.material.map);
  assert.equal(atlas.stats().textureCount, 1);
  assert.equal(canvases[0].ctx.calls.fillText, fillsAfterFirst, 'same text must reuse its atlas cell');
  atlas.makeSprite('Ủy ban', { size: 44 });
  assert.equal(canvases[0].ctx.calls.fillText, fillsAfterFirst + 1);
  assert.ok(canvases[0].ctx.calls.fonts.some((font) => /600 44px "Be Vietnam Pro"/.test(font)), canvases[0].ctx.calls.fonts.join('\n'));
  assert.equal(a.visible, false, 'labels=0 keeps the existing hidden-label QA path');
  assert.equal(b.visible, false);
  } finally {
    env.restore();
  }
});

