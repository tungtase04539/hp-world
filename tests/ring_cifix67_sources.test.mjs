await import('./net/register.mjs');

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {cardsBeforeNqlow1} from './nqlow1_card_provenance.test.mjs';

const root = new URL('../', import.meta.url);
const sources = [
  'content/gfx/material_residency.json',
  'content/gfx/materials.json',
  'js/gfx/kits/cards_data.js',
  'docs/gfx/ring_options.json',
];

for (const quadrant of ['ne', 'sw']) {
  test(`CIFIX67 ${quadrant} retains and validates every affected live source pin`, () => {
    const index = JSON.parse(fs.readFileSync(new URL(`content/cityx/ring_a/${quadrant}/sector.json`, root)));
    for (const file of sources) {
      assert.ok(Object.hasOwn(index.sources.toolShas, file), `${quadrant}: missing source pin ${file}`);
      const bytes = fs.readFileSync(new URL(file, root));
      const hash = createHash('sha256').update(file==='js/gfx/kits/cards_data.js'?cardsBeforeNqlow1(bytes):bytes).digest('hex'); // NQLOW1: exact pre-migration card data.
      assert.equal(index.sources.toolShas[file], hash, `${quadrant}: stale source pin ${file}`);
    }
  });
}
