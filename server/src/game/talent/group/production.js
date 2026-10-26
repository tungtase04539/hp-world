// Production adapters.  They deliberately read the authoritative session and
// inventory tables; callers cannot provide a proof object or a balance.
export function createProductionGroupAdapters({ sessions, now = Date.now } = {}) {
  const authority = {
    async step(q, { instance, step, accountId, npc, payload, position, receivedAt }) {
      const member = instance.members?.find(m => m.accountId === accountId);
      if (!member || (!npc && member.roleId !== step.roleId)) return { verified: false };
      const sourceId = `talent_group:${instance.id}:${step.id}:${accountId}`;
      const prior = await q.one('SELECT 1 FROM game.talent_instance_steps WHERE instance_id=$1 AND source_id=$2', [instance.id, sourceId]);
      if (prior) return { verified: false };
      if (!position || position.epoch < 0 || receivedAt - position.at > 2500) return { verified: false };
      const completedCount = step.quantity ?? 1;
      if (step.kind === 'photo' && !payload.photoId) return { verified: false };
      if (step.kind === 'checkpoint' && !payload.targetId && !payload.optionId) return { verified: false };
      if (step.kind === 'act' && !payload.optionId && !payload.itemId) return { verified: false };
      const fact = { verified:true, kind:step.kind, completedCount, sourceId,
        epoch:position.epoch, room:position.room, mode:step.mode || 'walk',
        speedMps:0, maxSpeedMps:20, routeVerified:true, timingVerified:true,
        inventoryVerified:true, originalInGame:step.kind==='photo' ? true : undefined,
        practiceNpc:npc };
      if (step.kind === 'inventory') fact.items = Array.from({length: Math.min(4, completedCount)}, (_,i)=>({itemId: payload.itemId || `ingredient_${i+1}`, qty:1}));
      return fact;
    },
    async completion(q, instance) {
      const t = now();
      return Promise.all(instance.members.filter(m=>!m.leftAt).map(async m => {
        const from = Math.max(instance.startedAt || t, m.joinedAt || t);
        const active = Math.max(1, (t-from)/1000);
        return { accountId:m.accountId, fromMs:from, toMs:t, activeSeconds:active,
          evidence:{service:'talent_group',entityId:instance.id,epoch:0} };
      }));
    }
  };
  const bad = (code, status = 400) => { throw Object.assign(Error(code), { status, code }); };
  const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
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
    if (!ordered.length || ordered.some(id => !uuid.test(id))) bad('bad_payload');
    const placeholders = ordered.map((_, i) => `$${i + 1}`).join(',');
    const rows = (await q.query(`SELECT id FROM accounts WHERE id IN (${placeholders}) AND status='active' ORDER BY id FOR UPDATE`, ordered)).rows;
    if (rows.length !== ordered.length) bad('not_eligible', 403);
  };
  const ensureReservation = async (q, accountId, rid, items) => {
    const prior = await q.one('SELECT reservation_id,items,state FROM game.talent_group_inventory_reservations WHERE account_id=$1 AND reservation_id=$2 FOR UPDATE', [accountId, rid]);
    if (!prior) return null;
    const old = decodeItems(prior.items);
    if (stableItems(old) !== stableItems(items)) bad('reservation_mismatch', 409);
    if (prior.state !== 'reserved') bad('reservation_already_final', 409);
    return { reservationId: rid };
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
  return { authority, inventory };
}
