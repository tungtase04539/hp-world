import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { PASSPORT_IDS } from '../js/shared/quest3_catalog.js';
import { cdeImage } from '../js/ui/cde_art.js';
import { createQuestBook } from '../js/ui/questbook3.js';
import { makeDocument } from './net/dom_stub.mjs';

const sharp = createRequire(new URL('../server/package.json', import.meta.url))('sharp');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
// Owner-approved drop-ins, 08/11/2026; hashes supplied in STMP1-in/manifest.json.
const approved = {
  station: {
    bytes: 10332,
    sha256: 'd111ec85b2c57fb4979d7883d13878bb0dc2dee4dc04c0758d5045452372ce36',
    base: 'bf4658f321deed5b29afd54dd8bf220e0cf254afb29985e656eb97b6f5e1544a',
  },
  bridge: {
    bytes: 10566,
    sha256: 'f2b20cc555c37fde20bb77c11e90395653e21fe9fb45a8614d95923b57e6e85b',
    base: '645d837fb40e0752f47858351f78141b0ad93247cff1eb6ef9bb35b1848af547',
  },
};

for (const [id, expected] of Object.entries(approved)) {
  const url = new URL(`../assets/art/cde/C_stamp_${id}.webp`, import.meta.url);
  test(`STMP1 ${id}: replaces the base with the exact approved drop-in`, async () => {
    const bytes = await readFile(url);
    assert.notEqual(hash(bytes), expected.base, 'temporary A4F engraving must be replaced');
    assert.equal(hash(bytes), expected.sha256, 'retain the approved WebP without re-encoding');
    assert.equal(bytes.length, expected.bytes);
  });
  test(`STMP1 ${id}: valid WebP retains the game\'s 128x128 size and transparency`, async () => {
    const bytes = await readFile(url), meta = await sharp(bytes).metadata();
    assert.equal(meta.format, 'webp');
    assert.equal(meta.width, 128); assert.equal(meta.height, 128);
    assert.equal(meta.hasAlpha, true);
    const pixels = await sharp(bytes).ensureAlpha().raw().toBuffer();
    assert.equal(pixels.length, 128 * 128 * 4, 'decode the whole image');
    for (const pixel of [0, 127, 127 * 128, 128 * 128 - 1]) {
      assert.equal(pixels[pixel * 4 + 3], 0, 'transparent corners');
    }
  });
}

test('STMP1 passport album resolves and decodes all 14 shipped stamps', async () => {
  const prior = globalThis.document;
  let images;
  try {
    globalThis.document = { createElement: tag => ({ tagName: tag.toUpperCase() }) };
    images = PASSPORT_IDS.map(id => cdeImage('stamp', id));
  } finally { globalThis.document = prior; }
  assert.equal(images.length, 14);
  assert.equal(new Set(images.map(image => image?.src)).size, 14);
  for (const [i, image] of images.entries()) {
    assert.equal(image?.tagName, 'IMG', PASSPORT_IDS[i]);
    assert.equal(image.src, `assets/art/cde/C_stamp_${PASSPORT_IDS[i]}.webp`);
    const { data, info } = await sharp(await readFile(new URL('../' + image.src, import.meta.url)))
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 128); assert.equal(info.height, 128);
    assert.equal(data.length, 128 * 128 * 4);
  }
});

test('STMP1 passport page renders all 14 collected stamps through the production book', () => {
  const prior = globalThis.document;
  let book;
  try {
    globalThis.document = makeDocument();
    book = createQuestBook({ host: document.body });
    book.render({ stamps: [...PASSPORT_IDS], showAll: true });
    book.show();
    const click = label => book.element.descendants()
      .find(node => node.tagName === 'BUTTON' && node.textContent === label).click();
    click('Hộ chiếu'); click('Đã xong');
    const cards = book.element.querySelectorAll('.dot3q-quest-card');
    assert.equal(cards.length, 14);
    assert.deepEqual(cards.map(card => card.querySelector('img')?.src),
      PASSPORT_IDS.map(id => `assets/art/cde/C_stamp_${id}.webp`));
  } finally { book?.destroy(); globalThis.document = prior; }
});
