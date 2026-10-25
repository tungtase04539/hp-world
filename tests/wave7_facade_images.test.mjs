import test from 'node:test';
import assert from 'node:assert/strict';
import { applyFacadePixels, overlayFacadeImages, glassMembership } from '../js/facade_image.js';

function fixture() {
  const atlas = { size: 8, height: 14, MOD: { U_TEST: 0, G_TEST: 1, U_LAST: 111 }, data: new Uint8Array(8 * 14 * 4).fill(72) };
  const rgb = new Uint8Array(atlas.data.length).fill(255), mask = new Uint8Array(rgb.length).fill(255);
  return { atlas, rgb, mask };
}
test('image overlay maps conventional PNG rows into bottom-up atlas and preserves semantic glass mask', () => {
  const { atlas, rgb, mask } = fixture(), p = (13 * 8) * 4;
  rgb.set([40, 90, 110, 255], p); mask[p] = 191;
  assert.equal(applyFacadePixels(atlas, { cells: ['U_TEST'] }, rgb, mask), 1);
  assert.deepEqual([...atlas.data.slice(0, 4)], [40, 90, 110, 191]);
  assert.deepEqual([...atlas.data.slice(4, 8)], [72, 72, 72, 72]);
});
test('overlay validation is atomic and excludes ground/sign modules', () => {
  const { atlas, rgb, mask } = fixture(), before = atlas.data.slice();
  mask[7 * 4] = 33; // U_LAST in conventional PNG orientation.
  assert.throws(() => applyFacadePixels(atlas, { cells: ['U_TEST', 'U_LAST'] }, rgb, mask));
  assert.deepEqual(atlas.data, before);
  assert.throws(() => applyFacadePixels(atlas, { cells: ['G_TEST'] }, rgb, mask));
});
test('disabled, missing and malformed assets retain procedural pixels', async () => {
  const { atlas } = fixture(), before = atlas.data.slice();
  const disabled = await overlayFacadeImages(atlas, { enabled: false, fetcher: () => { throw Error('must not fetch'); } });
  assert.equal(disabled.reason, 'disabled');
  assert.equal((await overlayFacadeImages(atlas, { fetcher: async () => ({ ok: false, status: 404 }) })).applied, false);
  assert.equal((await overlayFacadeImages(atlas, { fetcher: async () => ({ ok: true, json: async () => ({ version: 1, tiers: {} }) }) })).applied, false);
  assert.deepEqual(atlas.data, before);
});
test('opaque RGB and separate masks decode successfully without modifying other cells', async () => {
  const { atlas, rgb, mask } = fixture(), before = atlas.data.slice();
  const manifest = { version: 1, flipY: false, cells: ['U_TEST'], tiers: { full: { rgb: 'full.png', mask: 'full-mask.png', width: 8, height: 14 } } };
  rgb.set([180, 190, 200, 255]); mask[0] = 128;
  const result = await overlayFacadeImages(atlas, {
    fetcher: async () => ({ ok: true, json: async () => manifest }),
    decode: async (url) => url.pathname.endsWith('full-mask.png') ? mask : rgb,
  });
  assert.deepEqual(result, { applied: true, cells: 1 });
  assert.deepEqual([...atlas.data.slice(0, 4)], [180, 190, 200, 255]);
  assert.deepEqual(atlas.data.slice(4), before.slice(4));
});

test('pale neutral image borders receive wall tint; colored trim and actual panes retain classes', () => {
  const atlas = { size: 32, height: 56, MOD: { U_TEST: 0 }, data: new Uint8Array(32 * 56 * 4).fill(72) };
  const rgb = new Uint8Array(atlas.data.length).fill(255), mask = new Uint8Array(rgb.length).fill(255);
  for (const [x, color, klass] of [
    [0, [219, 219, 218], 128], [1, [195, 180, 104], 128],
    [2, [80, 92, 107], 191], [3, [100, 99, 98], 128],
  ]) {
    const p = (55 * 32 + x) * 4;
    rgb.set([...color, 255], p); mask[p] = klass;
  }
  applyFacadePixels(atlas, { cells: ['U_TEST'] }, rgb, mask);
  assert.deepEqual([0, 1, 2, 3].map(x => atlas.data[x * 4 + 3]), [255, 128, 191, 128]);
});

test('glass membership cannot be synthesized by filtering wall and keep class IDs', () => {
  const rgba = new Uint8Array([200, 200, 200, 128, 220, 220, 220, 255, 90, 100, 110, 191]);
  assert.deepEqual([...glassMembership(rgba)], [0, 0, 255]);
  // In the former alpha-only shader, a 50/50 WALL/KEEP sample was read as GLASS.
  assert.equal((128 + 255) / 2, 191.5);
});

test('bounds, aliased cell overlap and non-opaque semantic pixels fail atomically', () => {
  const { atlas, rgb, mask } = fixture(), before = atlas.data.slice();
  atlas.MOD.U_ALIAS = 0; atlas.MOD.U_OUT = 112; atlas.MOD.U_NEG = -1;
  for (const cells of [['U_TEST', 'U_ALIAS'], ['U_OUT'], ['U_NEG']]) assert.throws(() => applyFacadePixels(atlas, { cells }, rgb, mask));
  mask[0] = 128; mask[3] = 128;
  assert.throws(() => applyFacadePixels(atlas, { flipY: false, cells: ['U_TEST'] }, rgb, mask));
  assert.deepEqual(atlas.data, before);
  assert.throws(() => applyFacadePixels({ ...atlas, size: 9 }, { cells: ['U_TEST'] }, rgb, mask));
});

test('hung fetch releases procedural fallback and aborts network request', async () => {
  const { atlas } = fixture(), before = atlas.data.slice();
  let signal;
  const result = await overlayFacadeImages(atlas, { timeoutMs: 5, fetcher: (_url, options) => { signal = options.signal; return new Promise(() => {}); } });
  assert.equal(result.reason, 'facade image timeout');
  assert.equal(signal.aborted, true);
  assert.deepEqual(atlas.data, before);
});

test('decoder finishing after timeout cannot change or use transferred fallback pixels', async () => {
  const { atlas, rgb, mask } = fixture(), before = atlas.data.slice();
  const manifest = { version: 1, flipY: false, cells: ['U_TEST'], tiers: { full: { rgb: 'full.png', mask: 'full-mask.png', width: 8, height: 14 } } };
  const complete = [];
  const result = await overlayFacadeImages(atlas, {
    timeoutMs: 5, fetcher: async () => ({ ok: true, json: async () => manifest }),
    decode: (url) => new Promise((resolve) => complete.push(() => resolve(url.pathname.endsWith('full-mask.png') ? mask : rgb))),
  });
  assert.equal(result.reason, 'facade image timeout');
  complete.forEach((finish) => finish());
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.deepEqual(atlas.data, before);
});
