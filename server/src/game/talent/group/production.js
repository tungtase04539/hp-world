import {createGroupWorld} from './world.js';
import {createGroupAuthority} from './authority.js';
import {uuid} from '../../../../../js/shared/talent/core.js';

// Production adapters.  They deliberately read the authoritative session and
// inventory tables; callers cannot provide a proof object or a balance.
export function createProductionGroupAdapters({ sessions, now = Date.now, monotonicNow=now } = {}) {
  const world=createGroupWorld({sessions,now,monotonicNow});
  const authority=createGroupAuthority({world,now});
  const inventory = {
    async reserve(q, accountId, key, input) {
      if (typeof key !== 'string' || key.length === 0 || key.length > 140) bad('bad_payload');
      const items = normalizeItems(input), rid = `group:${key}`;
      await lockAccounts(q, [accountId]);
      const prior = await ensureReservation(q, accountId, rid, items);
      if (prior) return prior;

      // Claim the idempotency key before touching balances. The claim and the
      // deductions commit together; a failed balance check rolls both back.
      // This also makes a same-key race harmless on databases that still have
      // the pre-201 global reservation key.
      const inserted = await q.one(`INSERT INTO game.talent_group_inventory_reservations(account_id,reservation_id,items,created_at)
        VALUES($1,$2,$3,$4) ON CONFLICT(account_id,reservation_id) DO NOTHING RETURNING reservation_id`, [accountId, rid, JSON.stringify(items), now()]);
      if (!inserted) {
        const raced = await ensureReservation(q, accountId, rid, items);
        if (raced) return raced;
        bad('reservation_conflict', 409);
      }

      const ingredients = items.filter(item => item.itemId.startsWith('ingredient_'));
      const foods = items.filter(item => !item.itemId.startsWith('ingredient_'));
      if (ingredients.length) {
        const row = await q.one('SELECT ingredients FROM player_quan WHERE account_id=$1 FOR UPDATE', [accountId]);
        const need = ingredients.reduce((sum, item) => sum + item.qty, 0);
        if (!row || Number(row.ingredients) < need) bad('insufficient_inventory', 422);
        await q.query('UPDATE player_quan SET ingredients=ingredients-$2 WHERE account_id=$1', [accountId, need]);
      }
      for (const item of foods) {
        const row = await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2 FOR UPDATE', [accountId, item.itemId]);
        if (!row || Number(row.quantity) < item.qty) bad('insufficient_inventory', 422);
        await q.query('UPDATE player_quan_food SET quantity=quantity-$3 WHERE account_id=$1 AND dish_id=$2', [accountId, item.itemId, item.qty]);
      }
      return { reservationId: rid };
    },
    async consume(q, accountId, reservationId) {
      await lockAccounts(q, [accountId]);
      const row = await q.one('SELECT state FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id=$2 FOR UPDATE', [accountId, reservationId]);
      if (!row) bad('reservation_not_found', 404);
      if (row.state === 'consumed') return { reservationId, consumed: true };
      if (row.state !== 'reserved') bad('reservation_already_final', 409);
      await q.query("UPDATE game.talent_group_inventory_reservations SET state='consumed' WHERE account_id=$1 AND reservation_id=$2", [accountId, reservationId]);
      return { reservationId, consumed: true };
    },
    async release(q, accountId, reservationId) {
      await lockAccounts(q, [accountId]);
      const row = await q.one('SELECT items,state FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id=$2 FOR UPDATE', [accountId, reservationId]);
      if (!row) return { reservationId, released: false };
      if (row.state === 'released') return { reservationId, released: true };
      if (row.state === 'consumed') return { reservationId, released: false };
      const items = decodeItems(row.items);
      const ingredients = items.filter(item => item.itemId.startsWith('ingredient_'));
      if (ingredients.length) {
        const amount = ingredients.reduce((sum, item) => sum + item.qty, 0);
        const restored = await q.query('UPDATE player_quan SET ingredients=ingredients+$2 WHERE account_id=$1 RETURNING account_id', [accountId, amount]);
        if (!restored.rowCount) bad('inventory_missing', 409);
      }
      for (const item of items.filter(item => !item.itemId.startsWith('ingredient_'))) {
        const restored = await q.query('UPDATE player_quan_food SET quantity=quantity+$3 WHERE account_id=$1 AND dish_id=$2 RETURNING account_id', [accountId, item.itemId, item.qty]);
        if (!restored.rowCount) bad('inventory_missing', 409);
      }
      await q.query("UPDATE game.talent_group_inventory_reservations SET state='released' WHERE account_id=$1 AND reservation_id=$2 AND state='reserved'", [accountId, reservationId]);
      return { reservationId, released: true };
    }
  };
  return { authority, inventory, world, photos:{async ownsInGame(q,id,photoId){return uuid(photoId)&&!!await q.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[photoId,id]);}} };
}
