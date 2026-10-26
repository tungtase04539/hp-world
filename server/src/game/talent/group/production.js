import {createGroupWorld} from './world.js';
import {createGroupAuthority} from './authority.js';
import {uuid} from '../../../../../js/shared/talent/core.js';

// Production adapters.  They deliberately read the authoritative session and
// inventory tables; callers cannot provide a proof object or a balance.
export function createProductionGroupAdapters({ sessions, now = Date.now, monotonicNow=now } = {}) {
  const world=createGroupWorld({sessions,now,monotonicNow});
  const authority=createGroupAuthority({world,now});
  const inventory = {
    async reserve(q, accountId, key, items) {
      const rid = `group:${key}`;
      const prior = await q.one("SELECT reservation_id,items,state FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id=$2", [accountId, rid]);
      if (prior) {
        if (prior.state !== 'reserved') throw Object.assign(Error('reservation_already_final'),{status:409});
        const old = typeof prior.items === 'string' ? JSON.parse(prior.items) : prior.items;
        if (JSON.stringify(old) !== JSON.stringify(items)) throw Object.assign(Error('reservation_mismatch'),{status:409});
        return { reservationId: rid };
      }
      for (const item of items) {
        if (item.itemId.startsWith('ingredient_')) {
          const n = Number(item.qty); const row = await q.one('SELECT ingredients FROM player_quan WHERE account_id=$1 FOR UPDATE',[accountId]);
          if (!row || Number(row.ingredients) < n) throw Object.assign(Error('insufficient_inventory'),{status:422});
          await q.query('UPDATE player_quan SET ingredients=ingredients-$2 WHERE account_id=$1',[accountId,n]);
        } else {
          const row = await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2 FOR UPDATE',[accountId,item.itemId]);
          if (!row || Number(row.quantity) < item.qty) throw Object.assign(Error('insufficient_inventory'),{status:422});
          await q.query('UPDATE player_quan_food SET quantity=quantity-$3 WHERE account_id=$1 AND dish_id=$2',[accountId,item.itemId,item.qty]);
        }
      }
      await q.query('INSERT INTO game.talent_group_inventory_reservations(account_id,reservation_id,items,created_at) VALUES($1,$2,$3,$4)',[accountId,rid,JSON.stringify(items),now()]);
      return { reservationId:rid };
    },
    async consume(q,accountId,reservationId) { await q.query("UPDATE game.talent_group_inventory_reservations SET state='consumed' WHERE account_id=$1 AND reservation_id=$2 AND state='reserved'",[accountId,reservationId]); return {reservationId, consumed:true}; },
    async release(q, accountId, reservationId) { const r=await q.one("UPDATE game.talent_group_inventory_reservations SET state='released' WHERE account_id=$1 AND reservation_id=$2 AND state='reserved' RETURNING items",[accountId,reservationId]); if(r) { const items=typeof r.items==='string'?JSON.parse(r.items):r.items; for(const i of items){if(i.itemId.startsWith('ingredient_')) await q.query('UPDATE player_quan SET ingredients=LEAST(80,ingredients+$2) WHERE account_id=$1',[accountId,i.qty]); else await q.query('UPDATE player_quan_food SET quantity=LEAST(40,quantity+$3) WHERE account_id=$1 AND dish_id=$2',[accountId,i.itemId,i.qty]);} } return {reservationId, released:true}; }
  };
  return { authority, inventory, world, photos:{async ownsInGame(q,id,photoId){return uuid(photoId)&&!!await q.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[photoId,id]);}} };
}
