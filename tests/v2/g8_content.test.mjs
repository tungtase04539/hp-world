import test from 'node:test';import assert from 'node:assert/strict';
import {loadTables} from './harness.mjs';import {assertShopLots} from './fixtures/shop_lots_check.mjs';
import {createOwnershipState} from '../../js/shared/v2/own.js';
import {SHOP_TYPE_META} from '../../js/shared/v2/shop_sim.js';
test('G8 content: 150 Chợ Sắt stall rows, exact schema, G0 ownership and natural/lexical order',()=>{
 const tables=loadTables(),lots=tables.shops.lots;assert.equal(lots.length,tables.shops.counts.stalls);assert.equal(lots.length,150);
 assertShopLots(tables);assert.equal(Object.keys(createOwnershipState(tables,{lots}).lots).length,150);
 lots.forEach((lot,i)=>assert.deepEqual(lot,{id:`lot.k3.chosat_${String(i+1).padStart(3,'0')}`,kind:'stall',zone:tables.shops.queue.stallZone}));
 const ids=lots.map(r=>r.id);assert.deepEqual([...ids].sort(),[...ids].sort((a,b)=>a.localeCompare(b,'en',{numeric:true})));
 assert.deepEqual(Object.keys(SHOP_TYPE_META).sort(),tables.shops.types.map(r=>r.id).sort());
});
