import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createStreetSignAtlas} from '../js/gfx/street/sign_atlas.js';
import {STREET_SIGN_SYSTEM as SYSTEM} from '../js/gfx/street/street_data.js';
import {recording, drain} from './fixtures/gfx_xb5b7/recording.mjs';

const styles = ['modern', 'friendly', 'condensed', 'painted'];
// Pass the same profile names as gfx_xb5b7_contract, including T2M.
const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const fields = ['width', 'actualBoundingBoxLeft', 'actualBoundingBoxRight', 'actualBoundingBoxAscent', 'actualBoundingBoxDescent'];
const boundsError = {message: 'Actual glyph bounds are required'};
// Captured on e44581fd7d7b6e10479c9a3e67f0e440020d9f56 before changing glyphMetrics.
const BASE_LAYOUT_SHA256 = '7b34a1a0407c6635aa5f37ceb028faa81a96a18570f9176a9392b0de5e2b8d35';
const BASE_DRAW_SHA256 = '30c483a13bfe76540767428feb31c43ca357dd9f7059318285d774b38d07153f';

function sign(shopType, frame = 'band', primary = SYSTEM.shop_types[shopType].words[0]) {
  const shop = SYSTEM.shop_types[shopType], spec = SYSTEM.frames[frame];
  const id = [shopType, frame, primary].join('/');
  const size = frame === 'blade' ? [.65, 3] : frame === 'standee' ? [.6, 1.1] : frame === 'cube' ? [.6, .6] : [3, .8];
  return {id, bayId: id + '/bay', groupId: id + '/group', cell: '0:0', shopType, frame,
    palette: Object.keys(shop.pal)[0], substrate: spec.substrate[0], age: .63,
    words: {primary, secondary: shop.sub[0] ?? null}, blade: frame === 'blade', size,
    pose: {x: 0, y: 3, z: 0, yaw: .27}, lit: ['lightbox', 'cube', 'blade'].includes(frame)};
}

function overrideMetrics(r, override) {
  const createCanvas = r.options.createCanvas;
  return {...r.options, createCanvas(spec) {
    const canvas = createCanvas(spec), g = canvas.getContext('2d'), measureText = g.measureText;
    g.measureText = function(text) {
      const metrics = measureText.call(this, text);
      const px = Number(this.font.match(/([\d.]+)px/)[1]);
      return override(text, metrics, px);
    };
    return canvas;
  }};
}

function realBounds(text, metrics, px) {
  if (text === ',') return {...metrics, actualBoundingBoxAscent: -.05 * px, actualBoundingBoxDescent: .18 * px};
  if (text === '-') return {...metrics, actualBoundingBoxAscent: .38 * px, actualBoundingBoxDescent: -.27 * px};
  return metrics;
}

function assertBounds(bounds, width, height) {
  assert.equal(bounds.length, 4);
  assert.ok(bounds.every(Number.isFinite));
  const [left, top, right, bottom] = bounds;
  assert.ok(left <= right && top <= bottom);
  assert.ok(left >= -1e-6 && top >= -1e-6 && right <= width + 1e-6 && bottom <= height + 1e-6,
    JSON.stringify({bounds, width, height}));
}

function assertLayout(layout) {
  const {width, height} = layout;
  assertBounds(layout.bounds, width, height);
  for (const line of layout.lines) assertBounds(line.bounds, width, height);
  for (const glyph of layout.glyphs) {
    for (const key of ['advance', 'left', 'right', 'ascent', 'descent', 'fontSize', 'x', 'y']) assert.ok(Number.isFinite(glyph[key]), key);
    assertBounds(glyph.bounds, width, height);
  }
}

function assertNegativeMetrics(layout, comma = false) {
  assertLayout(layout);
  const hyphen = layout.glyphs.find(g => g.text === '-');
  assert.ok(hyphen, 'hyphen must survive layout');
  assert.ok(hyphen.descent < 0);
  assert.ok(Math.abs(hyphen.descent / hyphen.fontSize + .27) < 1e-12);
  if (comma) {
    const glyph = layout.glyphs.find(g => g.text === ',');
    assert.ok(glyph.ascent < 0);
    assert.ok(Math.abs(glyph.ascent / glyph.fontSize + .05) < 1e-12);
  }
}

for (const style of styles) test('finite negative glyph bounds fit inspection: ' + style, async () => {
  const r = recording(), atlas = createStreetSignAtlas(overrideMetrics(r, realBounds));
  try {
    await atlas.fontsReady;
    assertNegativeMetrics(atlas.inspectGlyphs('A,-B', {style}), true);
    assert.equal(r.draws.length, 0, 'inspection must not paint');
  } finally { atlas.dispose(); }
});

test('authored hyphen sign reaches ready with negative descent in near and card layouts', async t => {
  const candidates = Object.entries(SYSTEM.shop_types).flatMap(([type, shop]) =>
    [...new Set([...shop.words, ...shop.alt])].filter(word => word.includes('-')).map(word => ({type, word})));
  if (!candidates.length) { t.skip('No authored primary word contains a hyphen'); return; }
  // Prefer a short source without a fallback variant that could remove the hyphen.
  candidates.sort((a, b) => a.word.length - b.word.length);
  const {type, word} = candidates[0];
  t.diagnostic('authored hyphen: ' + JSON.stringify({type, word}));
  const r = recording(), atlas = createStreetSignAtlas(overrideMetrics(r, realBounds));
  try {
    const leases = ['near', 'card'].map(kind => atlas.request(sign(type, 'band', word), {kind}));
    await drain(atlas);
    await Promise.all(leases.map(h => h.ready));
    await atlas.ready;
    for (const lease of leases) {
      const entry = lease.entry;
      assert.equal(entry.layout.words.primary, word);
      assertNegativeMetrics(entry.layout);
      assert.equal(entry.rect.w, entry.layout.width);
      assert.equal(entry.rect.h, entry.layout.height);
      assert.ok(entry.uv.every(n => Number.isFinite(n) && n >= 0 && n <= 1));
      assertBounds([entry.rect.x, entry.rect.y, entry.rect.x + entry.rect.w, entry.rect.y + entry.rect.h],
        atlas.frameStats().pageSize, atlas.frameStats().pageSize);
    }
    assert.ok(r.draws.some(d => d.text === '-'));
    for (const draw of r.draws) assertBounds(draw.bounds, draw.width, draw.height);
  } finally { atlas.dispose(); }
});

for (const field of fields) for (const [label, value] of [['undefined', undefined], ['NaN', NaN], ['Infinity', Infinity], ['-Infinity', -Infinity]]) {
  test('invalid glyph metrics reject ' + field + '=' + label, async () => {
    const r = recording(), atlas = createStreetSignAtlas(overrideMetrics(r, (_text, metrics) => ({...metrics, [field]: value})));
    try {
      await atlas.fontsReady;
      assert.throws(() => atlas.inspectGlyphs('A'), boundsError);
    } finally { atlas.dispose(); }
  });
}

for (const [label, override] of [
  ['negative advance width', {width: -1}],
  ['negative ink height', {actualBoundingBoxAscent: -3, actualBoundingBoxDescent: 1}],
]) test('invalid glyph metrics reject ' + label, async () => {
  const r = recording(), atlas = createStreetSignAtlas(overrideMetrics(r, (_text, metrics) => ({...metrics, ...override})));
  try {
    await atlas.fontsReady;
    assert.throws(() => atlas.inspectGlyphs('A'), boundsError);
  } finally { atlas.dispose(); }
});

test('zero-height empty space boxes remain valid in every style', async () => {
  const r = recording(), atlas = createStreetSignAtlas(overrideMetrics(r, (text, metrics) => text === ' ' ?
    {...metrics, actualBoundingBoxLeft: 0, actualBoundingBoxRight: 0, actualBoundingBoxAscent: 0, actualBoundingBoxDescent: 0} : metrics));
  try {
    await atlas.fontsReady;
    for (const style of styles) {
      const layout = atlas.inspectGlyphs('A B', {style});
      assertLayout(layout);
      const space = layout.glyphs.find(g => g.text === ' ');
      assert.equal(space.ascent, 0); assert.equal(space.descent, 0);
    }
  } finally { atlas.dispose(); }
});

// Stream a single JSON array, byte-for-byte equivalent to JSON.stringify(rows).
// Snapshot each draw while its shared canvas still has that sign's dimensions.
function jsonArrayDigest() {
  const hash = createHash('sha256').update('[');
  let count = 0;
  return {add(row) { hash.update((count++ ? ',' : '') + JSON.stringify(row)); },
    finish() { return {sha256: hash.update(']').digest('hex'), rows: count}; }};
}

test('nonnegative recording layouts and draws match the pinned base digests', async t => {
  const layouts = jsonArrayDigest(), draws = jsonArrayDigest();
  for (const profile of profiles) {
    const r = recording(), atlas = createStreetSignAtlas({...r.options, profile, maxPages: 2});
    try {
      for (const [type, shop] of Object.entries(SYSTEM.shop_types)) for (const word of new Set([...shop.words, ...shop.alt])) {
        for (const frame of Object.keys(SYSTEM.frames)) {
          const descriptor = sign(type, frame, word), kinds = profile === 'T0' ? ['card'] : ['near', 'card'];
          const leases = kinds.map(kind => atlas.request(descriptor, {kind}));
          await drain(atlas);
          await Promise.all(leases.map(h => h.ready));
          for (const lease of leases) {
            const {id, kind, page, rect, uv, layout} = lease.entry;
            assertLayout(layout);
            layouts.add({profile, id, kind, page, rect, uv, layout});
          }
          for (const draw of r.draws) draws.add({profile, draw});
          r.draws.length = 0;
          leases.forEach(h => h.release());
        }
      }
      for (const style of styles) {
        const layout = atlas.inspectGlyphs('\u1ec2\u1ed8\u1ed6\u1eee', {style, width: 256, height: 128});
        assertLayout(layout);
        layouts.add({profile, style, layout});
      }
    } finally { atlas.dispose(); }
  }
  const layoutDigest = layouts.finish(), drawDigest = draws.finish();
  t.diagnostic('GBRd layouts ' + JSON.stringify(layoutDigest));
  t.diagnostic('GBRd draws ' + JSON.stringify(drawDigest));
  assert.equal(layoutDigest.sha256, BASE_LAYOUT_SHA256);
  assert.equal(drawDigest.sha256, BASE_DRAW_SHA256);
});
