import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const source = fs.readFileSync(new URL('../tools/qa/g2_places_browser.mjs', import.meta.url), 'utf8');

test('G2 places browser harness targets the current activity and chess DOM', () => {
  for (const stale of ['.life-board button', 'Cần 1 · Mồi 5', 'Canh giật', 'Kéo dây']) {
    assert.doesNotMatch(source, new RegExp(stale.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  }
  assert.match(source, /\.xq-piece/);
  assert.match(source, /\.xq-spot:not\(\[hidden\]\)/);
  assert.match(source, /data-coach="life\.view\.opera"/);
  assert.match(source, /data-coach="life\.fish\.cast"/);
  assert.match(source, /mouse\.down\(\)/);
  assert.match(source, /finally\{await p\.mouse\.up\(\);\}/);
  assert.match(source, /name:'Bán',exact:true/);
  assert.match(source, /life_achievements.*garden_chess/);
  assert.match(source, /life2_receipts.*cast.*reel.*sell/);
});
