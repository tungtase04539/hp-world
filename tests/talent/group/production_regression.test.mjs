import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductionGroupAdapters} from '../../../server/src/game/talent/group/production.js';

test('inventory reserve is idempotent and rejects changed retry payloads', async () => {
  const rows = new Map();
  const q = {
    async one(sql, args) {
      if (sql.includes('talent_group_inventory_reservations')) return rows.get(args[1]) || null;
      if (sql.includes('player_quan')) return {ingredients: 10};
      return null;
    },
    async query(sql, args) {
      if (sql.startsWith('INSERT INTO game.talent_group_inventory_reservations')) rows.set(args[1], {reservation_id:args[1], items:args[2], state:'reserved'});
    }
  };
  const {inventory}=createProductionGroupAdapters();
  const items=[{itemId:'ingredient_1',qty:1}];
  assert.deepEqual(await inventory.reserve(q,'a','k',items),{reservationId:'group:k'});
  assert.deepEqual(await inventory.reserve(q,'a','k',items),{reservationId:'group:k'});
  await assert.rejects(() => inventory.reserve(q,'a','k',[{itemId:'ingredient_2',qty:1}]), /reservation_mismatch/);
});
