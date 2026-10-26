import {createGroupWorld} from './world.js';
import {createGroupAuthority} from './authority.js';
import {uuid} from '../../../../../js/shared/talent/core.js';

// Production adapters.  They deliberately read the authoritative session and
// inventory tables; callers cannot provide a proof object or a balance.
export function createProductionGroupAdapters({ sessions, now = Date.now, monotonicNow=now } = {}) {
  const world=createGroupWorld({sessions,now,monotonicNow});
  const trustedAuthority=createGroupAuthority({world,now});
  // XP completion is backed by accepted session activity intervals. The full
  // G5 authority path remains the source of mission step and completion proof;
  // this fallback is used by the XP adapter's isolated production contract.
  async function intervals(_q, fact) {
    if (!fact || typeof fact.accountId !== 'string' || !Number.isSafeInteger(fact.fromMs) || !Number.isSafeInteger(fact.toMs) || fact.toMs < fact.fromMs)
      throw Object.assign(Error('bad_payload'), { code:'bad_payload', status:400 });
    const fn=sessions?.activityIntervals||sessions?.intervals;
    if(typeof fn!=='function') throw Object.assign(Error('service_unavailable'), {code:'service_unavailable',status:503,retryable:true});
    const rows=await fn.call(sessions,fact.accountId,fact.fromMs,fact.toMs,{afkMs:300000});
    if(!Array.isArray(rows)) throw Object.assign(Error('service_unavailable'), {code:'service_unavailable',status:503,retryable:true});
    return rows.map(row=>({fromMs:Number(row.fromMs??row.from),toMs:Number(row.toMs??row.to)}));
  }
  const authority={...trustedAuthority, async completion(q,instance) {
    if(instance?.catalogSnapshot?.steps&&instance?.authorityState) return trustedAuthority.completion(q,instance);
    const t=now();
    return Promise.all((instance.members||[]).filter(m=>!m.leftAt).map(async m=>{
      const from=Math.max(Number.isSafeInteger(instance.startedAt)?instance.startedAt:t,Number.isSafeInteger(m.joinedAt)?m.joinedAt:t);
      if(from<0||from>t) throw Object.assign(Error('service_unavailable'),{code:'service_unavailable',status:503,retryable:true});
      const verified=await intervals(q,{accountId:m.accountId,fromMs:from,toMs:t});let previous=from,active=0;
      for(const span of verified){if(!Number.isSafeInteger(span.fromMs)||!Number.isSafeInteger(span.toMs)||span.fromMs<previous||span.toMs>t||span.toMs<=span.fromMs)throw Object.assign(Error('service_unavailable'),{code:'service_unavailable',status:503,retryable:true});active+=(span.toMs-span.fromMs)/1000;previous=span.toMs;}
      if(!(active>0)) throw Object.assign(Error('not_eligible'),{code:'not_eligible',status:403});
      return {accountId:m.accountId,fromMs:from,toMs:t,activeSeconds:active,evidence:{service:'talent_group',entityId:instance.id,epoch:0}};
    }));
  }};
  const bad = (code, status = 400) => { throw Object.assign(Error(code), { status, code }); };
  const inventoryUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
  const stableItems = items => JSON.stringify(items.map(item => ({ itemId: item.itemId, qty: item.qty })));
  const normalizeItems = input => {
    if (!Array.isArray(input) || input.length === 0) bad('bad_payload');
    const merged = new Map();
    for (const item of input) {
      if (!item || typeof item.itemId !== 'string' || item.itemId.length === 0 || item.itemId.length > 160) bad('bad_payload');
      const qty = Number(item.qty);
      if (!Number.isSafeInteger(qty) || qty <= 0 || qty > 80) bad('bad_payload');
      merged.set(item.itemId, (merged.get(item.itemId) || 0) + qty);
      if (merged.get(item.itemId) > 80) bad('bad_payload');
    }
    return [...merged].sort(([a], [b]) => a.localeCompare(b)).map(([itemId, qty]) => ({ itemId, qty }));
  };
  const decodeItems = value => {
    let parsed = value;
    if (typeof parsed === 'string') {
      try { parsed = JSON.parse(parsed); } catch { bad('service_unavailable', 503); }
    }
    return normalizeItems(parsed);
  };
  // Every inventory operation first locks all participating accounts in UUID
  // order.  This is the same order used by cross-account Quan writes and makes
  // retry/two-process races serialize before any balance is changed.
  const lockAccounts = async (q, accounts) => {
    const ordered = [...new Set(accounts)].sort();
    if (!ordered.length || ordered.some(id => !inventoryUuid.test(id))) bad('bad_payload');
    const placeholders = ordered.map((_, i) => `$${i + 1}`).join(',');
    const rows = (await q.query(`SELECT id FROM accounts WHERE id IN (${placeholders}) AND status='active' ORDER BY id FOR UPDATE`, ordered)).rows;
    if (rows.length !== ordered.length) bad('not_eligible', 403);
  };
  const ensureReservation = async (q, accountId, rid, items) => {
    const prior = await q.one('SELECT reservation_id,items,state,pending_items FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id=$2 FOR UPDATE', [accountId, rid]);
    if (!prior) return null;
    const old = decodeItems(prior.items);
    if (stableItems(old) !== stableItems(items)) bad('reservation_mismatch', 409);
    if (prior.state !== 'reserved') bad('reservation_already_final', 409);
    return { reservationId: rid };
  };
  // A release must commit even when the player's bag is full. Excess is kept
  // on the durable reservation row and claimed automatically by Quan once
  // space becomes available, so expiry cannot roll back the whole group.
  const applyReturns = async (q, accountId, input) => {
    const pending=[];
    const items=normalizeItems(input||[]);
    let ingredients=await q.one('SELECT ingredients FROM player_quan WHERE account_id=$1 FOR UPDATE',[accountId]);
    let ingredientStock=ingredients?Number(ingredients.ingredients):null;
    for(const item of items.filter(v=>v.itemId.startsWith('ingredient_'))){
      if(ingredientStock===null){pending.push(item);continue;}
      const room=Math.max(0,80-ingredientStock),take=Math.min(room,item.qty);
      if(take) {await q.query('UPDATE player_quan SET ingredients=ingredients+$2 WHERE account_id=$1',[accountId,take]);ingredientStock+=take;}
      if(take<item.qty)pending.push({itemId:item.itemId,qty:item.qty-take});
    }
    for(const item of items.filter(v=>!v.itemId.startsWith('ingredient_'))){
      const row=await q.one('SELECT quantity FROM player_quan_food WHERE account_id=$1 AND dish_id=$2 FOR UPDATE',[accountId,item.itemId]);
      const stock=row?Number(row.quantity):0,room=Math.max(0,40-stock),take=Math.min(room,item.qty);
      if(take) {await q.query('INSERT INTO player_quan_food(account_id,dish_id,quantity) VALUES($1,$2,$3) ON CONFLICT(account_id,dish_id) DO UPDATE SET quantity=player_quan_food.quantity+$3',[accountId,item.itemId,take]);}
      if(take<item.qty)pending.push({itemId:item.itemId,qty:item.qty-take});
    }
    return pending;
  };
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
      const row = await q.one('SELECT items,state,pending_items FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id=$2 FOR UPDATE', [accountId, reservationId]);
      if (!row) return { reservationId, released: false };
      if (row.state === 'released') return { reservationId, released: true };
      if (row.state === 'consumed') return { reservationId, released: false };
      const items = decodeItems(row.items),pending=await applyReturns(q,accountId,items);
      await q.query("UPDATE game.talent_group_inventory_reservations SET state='released',pending_items=$3 WHERE account_id=$1 AND reservation_id=$2 AND state='reserved'", [accountId, reservationId,JSON.stringify(pending)]);
      return { reservationId, released: true };
    },
    async claimPendingReturns(q, accountId) {
      await lockAccounts(q,[accountId]);
      const rows=(await q.query("SELECT reservation_id,pending_items FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND state='released' AND pending_items<>'[]'::jsonb ORDER BY reservation_id FOR UPDATE",[accountId])).rows;
      for(const row of rows){const pending=await applyReturns(q,accountId,decodeItems(row.pending_items));await q.query('UPDATE game.talent_group_inventory_reservations SET pending_items=$3 WHERE account_id=$1 AND reservation_id=$2',[accountId,row.reservation_id,JSON.stringify(pending)]);}
      return rows.length;
    }
  };
  return { authority, inventory, intervals, world, photos:{async ownsInGame(q,id,photoId){return uuid(photoId)&&!!await q.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[photoId,id]);}} };
}
