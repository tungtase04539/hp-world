import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { ShelfPacker, createWorldLabelAtlas, WORLD_LABEL_MIN_FONT_SIZE } from '../js/world_labels.js';

const {contentTable, contentText} = await import('../js/shared/ui_text.js');
const {NPC_DATA} = await import('../js/npcs.js');
const fixtureText = text => contentText(contentTable({text:{vi:text,en:text}}, 'content/v2/ui/world_labels.json'), 'text');

const source = (file) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
// Read the production catalog, including currently disabled/out-of-radius NPCs.
// Board wording and opening times come from the actual buildNPCs expressions.
function realLabels() {
  const landmarks = source('js/landmarks.js'), npcs = source('js/npcs.js');
  const names = (text, size, kind) => {
    const matches = [...text.matchAll(/name: \{ vi: '([^']*)', en: '([^']*)' \}/g)];
    assert.equal(matches.length, [...text.matchAll(/\bname:\s*\{/g)].length, `${kind}: every name must be parsed`);
    return matches.map((m) => ({ name: { vi: m[1], en: m[2] }, size, kind }));
  };
  const catalog = JSON.parse(source('content/dot3q/npcs.json')).npcs;
  const boardCode = npcs.match(/const openings = [^\n]+\n\s*d\.boardName = [^\n]+/)[0];
  const boards = catalog.filter((n) => n.afterHours).map((d) => ({
    name: runInNewContext(`${boardCode}\nd.boardName`, { d: structuredClone(d) }), size: 31, kind: 'board',
  }));
  const mall = [...source('js/i18n.js').matchAll(/cityxMallLabel:\s*'([^']*)'/g)];
  assert.equal(mall.length, 2);
  assert.match(source('js/cityx.js'), /world\.makeTextSprite\(text,\{color:'#ffe9b8',size\}\)/);
  const result = [...names(landmarks, 44, 'landmark'), ...NPC_DATA.map(n=>({name:n.name,size:36,kind:'npc'})),
    ...catalog.map((n) => ({ name: n.name, size: 36, kind: 'quest-npc' })), ...boards,
    { name: { vi: mall[0][1], en: mall[1][1] }, size: 44, kind: 'mall' }];
  assert.equal(result.filter((n) => n.kind === 'landmark').length, 27);
  assert.equal(result.filter((n) => n.kind === 'npc').length, 7);
  assert.equal(catalog.length, 20);
  assert.equal(boards.length, 13);
  return result;
}

function fakeCanvas() {
  const calls = { fills: [], clears: [], fonts: [] };
  const ctx = {
    calls,
    measureText(text) {
      const size = Number(this.font.match(/([\d.]+)px/)[1]);
      // Deliberately more conservative than the required 0.55 × font-size.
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

function fakeThree() {
  class CanvasTexture {
    constructor(image) { this.image = image; this.userData = {}; this.version = 0; }
    set needsUpdate(value) { if (value) this.version++; }
  }
  class SpriteMaterial {
    constructor(options) { Object.assign(this, options); this.userData = {}; this.disposals = 0; }
    dispose() { this.disposals++; }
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
  const keys = ['document', 'window', 'getComputedStyle', 'location'];
  const previous = keys.map((key) => [key, globalThis[key]]);
  const canvases = [], events = new Map();
  globalThis.document = {
    baseURI: 'http://localhost/index.html',
    documentElement: { dataset: { theme: 'day' } },
    fonts: { async load() { return [{ family: 'Be Vietnam Pro', weight: '600' }]; }, check() { return true; } },
    createElement(kind) {
      assert.equal(kind, 'canvas');
      const canvas = fakeCanvas(); canvases.push(canvas); return canvas;
    },
  };
  globalThis.window = { addEventListener: (name, cb) => events.set(name, cb) };
  globalThis.getComputedStyle = () => ({ getPropertyValue: (name) => ({
    '--glass-solid': '#FFF8EE', '--line': 'rgba(42,27,23,0.10)',
    '--ink': document.documentElement.dataset.theme === 'night' ? '#F2F6FA' : '#2A1B17',
  }[name] || '') });
  globalThis.location = { search: '?labels=0' };
  return { canvases, events, restore() { for (const [key, value] of previous) globalThis[key] = value; } };
}

function assertDisjoint(rects, size) {
  for (const r of rects) assert.ok(r && r.x >= 0 && r.y >= 0 && r.x + r.w <= size && r.y + r.h <= size);
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y, `overlap ${i}/${j}`);
  }
}
const labelKey = (item, lang) => `${item.name[lang]}\0${item.size}`;
const disposeOld = (sprite) => { sprite.material.map.dispose(); sprite.material.dispose(); };

test('A18F packer exhausts without throwing, preserves live cells and reuses released space', () => {
  const packer = new ShelfPacker(128, 2);
  const rects = [packer.place(30, 20), packer.place(44, 18), packer.place(60, 26), packer.place(20, 35)];
  assertDisjoint(rects, 128);
  assert.equal(packer.place(129, 10), null);
  assert.equal(packer.place(Infinity, 10), null);
  while (packer.place(30, 20)) { /* exhaust */ }
  const before = packer.used().count;
  assert.equal(packer.place(30, 20), null);
  packer.release(rects[0]); packer.release(rects[0]);
  assert.equal(packer.used().count, before - 1);
  assert.strictEqual(packer.place(30, 20), rects[0]);
  assertDisjoint(packer.rects, 128);
});

test('A18F real VI + EN landmarks/NPCs/boards/mall and 180 distinct keys fit one texture', async () => {
  const env = installDOM();
  try {
    const labels = realLabels(), atlas = createWorldLabelAtlas(fakeThree());
    await atlas.ready;
    const sprites = [];
    assert.doesNotThrow(() => {
      for (const lang of ['vi', 'en']) for (const item of labels) sprites.push(atlas.makeSprite(item.name[lang], { size: item.size }));
      for (let i = 0; atlas.stats().labels < 180 && i < 180; i++) sprites.push(atlas.makeSprite(fixtureText(`Dự phòng ${i}`)));
    });
    assert.equal(labels.length * 2, 136, 'all real calls in both languages, before deduplication');
    assert.equal(atlas.stats().labels, 180);
    assert.ok(atlas.stats().capacity >= 180, 'F1.1: at least 160 cells, probe keeps 180 distinct keys');
    assert.equal(atlas.stats().overflowSprites, 0);
    assert.ok(atlas.stats().used.count <= atlas.stats().capacity);
    assert.equal(new Set(sprites.map((s) => s.material.map)).size, 1);
    assert.equal(env.canvases.length, 1);
    assert.equal(atlas.stats().textureCount, 1);
    assertDisjoint(atlas.packer.rects, atlas.stats().size);
    for (const sprite of sprites) {
      const e = sprite.userData.labelEntry;
      assert.equal(e.rect.w / e.rect.h, 4, 'NPC/board and default landmark scaling must remain isotropic');
      assert.ok(e.size >= WORLD_LABEL_MIN_FONT_SIZE);
      assert.ok(e.textWidth <= e.rect.w - 22);
      assert.deepEqual(sprite.scale.values, [16, 4, 1]);
      assert.equal(sprite.visible, false);
    }
    assert.ok(env.canvases[0].ctx.calls.fonts.some((font) => /600 32px "Be Vietnam Pro"/.test(font)));
    assert.ok(env.canvases[0].ctx.calls.fills.every((call) => call.args.length === 3), 'never condense via fillText maxWidth');
  } finally { env.restore(); }
});

test('A18F VI → EN → VI releases old materials, keeps shared references and does not grow cells', async () => {
  const env = installDOM();
  try {
    const labels = realLabels(), atlas = createWorldLabelAtlas(fakeThree());
    await atlas.ready;
    let current = labels.map((item) => atlas.makeSprite(item.name.vi, { size: item.size }));
    const initial = atlas.stats();
    assert.equal(initial.labels, new Set(labels.map((item) => labelKey(item, 'vi'))).size);
    for (let cycle = 0; cycle < 4; cycle++) for (const lang of ['en', 'vi']) {
      current = labels.map((item, i) => {
        // Same create-before-dispose order as landmarks.js, npcs.js and cityx.js.
        const next = atlas.makeSprite(item.name[lang], { size: item.size });
        disposeOld(current[i]); current[i].dispose();
        assert.equal(current[i].material.disposals, 1, 'dispose is idempotent');
        return next;
      });
      assert.equal(atlas.stats().labels, new Set(labels.map((item) => labelKey(item, lang))).size);
      assert.equal(atlas.stats().liveSprites, current.length);
      assert.equal(atlas.stats().overflowSprites, 0);
      assertDisjoint(atlas.packer.rects, atlas.stats().size);
    }
    assert.equal(atlas.stats().used.count, initial.used.count);
    const duplicate = atlas.makeSprite(labels[0].name.vi);
    const rect = duplicate.userData.labelRect;
    current[0].dispose();
    assert.ok(atlas.packer.rects.includes(rect), 'a live duplicate still owns the cell');
    duplicate.dispose();
    for (const sprite of current) sprite.dispose();
    assert.equal(atlas.stats().labels, 0);
    assert.equal(atlas.stats().used.count, 0);
    assert.equal(atlas.packer.rects.length, 1, 'only the reserved overflow cell remains');
  } finally { env.restore(); }
});

test('A18F full small atlas returns a renderable shared fallback and warns only once', async () => {
  const env = installDOM(), warn = console.warn, warnings = [];
  console.warn = (...args) => warnings.push(args);
  try {
    const atlas = createWorldLabelAtlas(fakeThree(), { size: 512 });
    await atlas.ready;
    const sprites = Array.from({ length: atlas.stats().capacity + 12 }, (_, i) => atlas.makeSprite(fixtureText(`Nhãn ${i}`)));
    assert.equal(atlas.stats().labels, atlas.stats().capacity);
    assert.equal(atlas.stats().overflowSprites, 12);
    assert.equal(warnings.length, 1);
    const fallback = sprites.at(-1);
    assert.equal(fallback.userData.labelEntry.displayText, '…');
    assert.equal(fallback.userData.labelOverflow, true);
    assert.strictEqual(fallback.material.map, sprites[0].material.map);
    const shader = { uniforms: {}, fragmentShader: '#include <map_fragment>' };
    fallback.material.onBeforeCompile(shader);
    assert.ok(shader.uniforms.uHpWorldLabelRect.value.every((n) => Number.isFinite(n) && n >= 0 && n <= 1));
    assert.match(shader.fragmentShader, /texture2D\(map, hpWorldLabelUv\)/);
    const occupied = { ...sprites[1].userData.labelRect };
    sprites[0].dispose();
    const reused = atlas.makeSprite(fixtureText('Ô mới'));
    assert.equal(reused.userData.labelOverflow, false);
    assert.deepEqual(sprites[1].userData.labelRect, occupied, 'never overwrite a live cell');
    atlas.makeSprite(fixtureText('Tràn tiếp'));
    assert.equal(warnings.length, 1);
    assertDisjoint(atlas.packer.rects, 512);
    assert.equal(env.canvases.length, 1);
  } finally { console.warn = warn; env.restore(); }
});

test('A18F repaints only new entries, batches texture updates and preserves token colours', async () => {
  const env = installDOM();
  try {
    const atlas = createWorldLabelAtlas(fakeThree());
    await atlas.ready;
    const ctx = env.canvases[0].ctx;
    const before = { version: atlas.texture.version, clears: ctx.calls.clears.length };
    const a = atlas.makeSprite(fixtureText('Lê Chân'), { size: 44, color: '#ff0000' });
    const b = atlas.makeSprite(fixtureText('Lê Chân'), { size: 44, color: '#0000ff' });
    atlas.makeSprite(fixtureText('Ủy ban'));
    assert.strictEqual(a.userData.labelRect, b.userData.labelRect);
    assert.equal(ctx.calls.clears.length, before.clears + 2, 'new entry only; cached entry is not repainted');
    assert.equal(atlas.texture.version, before.version, 'upload deferred until the synchronous batch finishes');
    await Promise.resolve();
    assert.equal(atlas.texture.version, before.version + 1);
    assert.equal(ctx.calls.fills.at(-1).color, '#2A1B17');
    const after = ctx.calls.clears.length;
    document.documentElement.dataset.theme = 'night';
    env.events.get('hp3d:theme-change')();
    assert.equal(ctx.calls.clears.length, after + atlas.stats().labels + 1);
    await Promise.resolve();
    assert.equal(atlas.texture.version, before.version + 2);
    assert.equal(ctx.calls.fills.at(-1).color, '#F2F6FA');
  } finally { env.restore(); }
});

test('A18F text fits independently of requested size, ellipsis preserves whole graphemes', async () => {
  const env = installDOM();
  try {
    const atlas = createWorldLabelAtlas(fakeThree());
    await atlas.ready;
    for (const size of [31, 36, 44, 99999]) {
      const text = ('Ủy ban Nhân dân — 👨‍👩‍👧‍👦 ').normalize('NFD').repeat(20);
      const sprite = atlas.makeSprite(fixtureText(text), { size });
      const e = sprite.userData.labelEntry;
      assert.equal(e.size, 22);
      assert.ok(e.displayText.endsWith('…'));
      assert.ok(e.textWidth <= e.rect.w - 22);
      const prefix = e.displayText.slice(0, -1);
      const segments = [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(text.normalize('NFC'))];
      assert.ok(segments.some((part) => part.index + part.segment.length === prefix.length));
      assert.equal(e.rect.w / e.rect.h, 4);
    }
    const mall = atlas.makeSprite('Trung tâm thương mại', { size: 99999 });
    assert.ok(mall.userData.labelEntry.size <= 32);
    assert.equal(mall.userData.labelOverflow, false);
  } finally { env.restore(); }
});

test('A18F EN two-hour notice boards fit whole in a wide 4:1 cell, no ellipsis', async () => {
  const env = installDOM();
  try {
    const atlas = createWorldLabelAtlas(fakeThree());
    await atlas.ready;
    const st = atlas.stats();
    assert.ok(st.cells.wide && st.cells.wide.w / st.cells.wide.h === 4);
    assert.ok(st.capacity >= 160);
    const boards = realLabels().filter((n) => n.kind === 'board');
    assert.ok(boards.some((b) => /opens [0-9]{2}:00, [0-9]{2}:00/.test(b.name.en)), "a two-hour EN board exists");
    for (const board of boards) for (const lang of ['vi', 'en']) {
      const e = atlas.makeSprite(board.name[lang], { size: board.size }).userData.labelEntry;
      assert.equal(e.displayText, board.name[lang].normalize('NFC'), `${board.name[lang]} must not be truncated`);
      assert.ok(e.size >= WORLD_LABEL_MIN_FONT_SIZE);
      assert.equal(e.rect.w / e.rect.h, 4);
    }
    // a short label never wastes a wide cell while small cells remain
    assert.equal(atlas.makeSprite(fixtureText('Rạp')).userData.labelEntry.rect.w, st.cells.small.w);
    assert.equal(atlas.stats().overflowSprites, 0);
    assertDisjoint(atlas.packer.rects, st.size);
  } finally { env.restore(); }
});
