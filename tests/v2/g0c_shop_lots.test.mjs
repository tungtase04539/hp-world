import test from 'node:test';
import assert from 'node:assert/strict';
import {loadTables} from './harness.mjs';
import {assertShopLots} from './fixtures/shop_lots_check.mjs';

const tables = loadTables();
const stall = n => ({id: `lot.k3.chosat_${String(n).padStart(3, '0')}`, kind: 'stall', zone: 'cho_sat'});
const front = n => ({id: `lot.k1.f_${String(n).padStart(2, '0')}`, kind: 'front', zone: 'k1'});
const withLots = lots => {
  const copy = structuredClone(tables);
  copy.shops.lots = lots;
  return copy;
};

test('G0c shop-lot contract accepts the real tables and authored rows up to their limits', () => {
  assert.doesNotThrow(() => assertShopLots(tables));
  const lots = [...Array.from({length: 150}, (_, i) => stall(i + 1)),
    ...Array.from({length: 15}, (_, i) => front(i + 1))];
  assert.doesNotThrow(() => assertShopLots(withLots(lots)));
  assert.doesNotThrow(() => assertShopLots(withLots([{id: 'lot.k8.cart_1', kind: 'cart', zone: 'k8'}])));
});

for (const [name, lots] of [
  ['HQ id', [{id: 'lot.hq.x', kind: 'front', zone: 'k1'}]],
  ['bad id', [{...front(1), id: 'lot.k1.Bad-Name'}]],
  ['extra row key', [{...front(1), placeholder: true}]],
  ['stall in a front zone', [{...stall(1), zone: 'k3'}]],
  ['front id and zone disagree', [{...front(1), id: 'lot.k2.x'}]],
  ['duplicate id', [front(1), front(1)]],
  ['16 fronts in k1', Array.from({length: 16}, (_, i) => front(i + 1))],
  ['151 stalls', Array.from({length: 151}, (_, i) => stall(i + 1))],
  ['HQ kind', [{...front(1), kind: 'hq'}]],
]) test('G0c shop-lot contract rejects ' + name, () => {
  assert.throws(() => assertShopLots(withLots(lots)), assert.AssertionError);
});
