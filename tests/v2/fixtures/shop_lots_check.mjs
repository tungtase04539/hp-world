import assert from 'node:assert/strict';
import {validateRuleTable, validId, createOwnershipState} from '../../../js/shared/v2/index.js';

export function assertShopLots(tables) {
  assert.equal(validateRuleTable('shops', tables.shops), true, 'shops table schema');
  const ids = new Set(), fronts = new Map();
  let stalls = 0;
  for (const {id, kind, zone} of tables.shops.lots) {
    assert.equal(ids.has(id), false, 'duplicate shop lot: ' + id);
    ids.add(id);
    assert.equal(validId('lot', id), true, 'invalid shop lot id: ' + id);
    assert.equal(id.startsWith('lot.hq.'), false, 'HQ lots belong to another package');
    assert.ok(['front', 'stall', 'cart'].includes(kind), 'invalid shop lot kind: ' + kind);
    if (kind === 'stall') {
      assert.equal(zone, tables.shops.queue.stallZone, 'stall queue zone');
      stalls++;
    } else {
      assert.match(zone, /^k[1-8]$/, 'front/cart zone');
      assert.ok(id.startsWith(`lot.${zone}.`), 'lot id must match its zone');
      if (kind === 'front') fronts.set(zone, (fronts.get(zone) ?? 0) + 1);
    }
  }
  for (const [zone, count] of fronts) assert.ok(count <= tables.shops.counts.frontsByZone[zone], 'too many fronts: ' + zone);
  assert.ok(stalls <= tables.shops.counts.stalls, 'too many stalls');
  assert.notEqual(createOwnershipState(tables, {lots: tables.shops.lots})?.ok, false, 'ownership state rejects lots');
}
