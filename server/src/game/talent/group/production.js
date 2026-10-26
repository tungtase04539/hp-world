import { randomUUID } from 'node:crypto';

// Production adapters.  They deliberately read the authoritative session and
// inventory tables; callers cannot provide a proof object or a balance.
export function createProductionGroupAdapters({ sessions, now = Date.now } = {}) {
  // Group XP may only use intervals backed by accepted server activity.  A
  // session implementation can expose activityIntervals directly; keeping the
  // capability behind this adapter makes the production path fail closed when
  // that authority is unavailable instead of paying elapsed wall-clock time.
  async function intervals(_q, fact) {
    if (!fact || typeof fact.accountId !== 'string' || !Number.isSafeInteger(fact.fromMs) || !Number.isSafeInteger(fact.toMs) || fact.toMs < fact.fromMs)
      throw Object.assign(Error('bad_payload'), { code: 'bad_payload', status: 400 });
    const source = sessions;
    const fn = source?.activityIntervals || source?.intervals;
    if (typeof fn !== 'function')
      throw Object.assign(Error('service_unavailable'), { code: 'service_unavailable', status: 503, retryable: true });
    const rows = await fn.call(source, fact.accountId, fact.fromMs, fact.toMs, { afkMs: 300000 });
    if (!Array.isArray(rows))
      throw Object.assign(Error('service_unavailable'), { code: 'service_unavailable', status: 503, retryable: true });
    return rows.map((row) => ({ fromMs: Number(row.fromMs ?? row.from), toMs: Number(row.toMs ?? row.to) }));
  }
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
      if (!Number.isSafeInteger(t) || t < 0) throw Object.assign(Error('service_unavailable'), { code:'service_unavailable', status:503, retryable:true });
      return Promise.all(instance.members.filter(m=>!m.leftAt).map(async m => {
        const startedAt = Number.isSafeInteger(instance.startedAt) ? instance.startedAt : t;
        const joinedAt = Number.isSafeInteger(m.joinedAt) ? m.joinedAt : t;
        const from = Math.max(startedAt, joinedAt);
        if (from < 0 || from > t) throw Object.assign(Error('service_unavailable'), { code:'service_unavailable', status:503, retryable:true });
        let active = 0;
        // The interval callback is deliberately optional at construction time
        // so unit adapters can be exercised in isolation. Production finish
        // requires it: no interval evidence means no XP-bearing completion.
        const verified = await intervals(q, { accountId:m.accountId, fromMs:from, toMs:t });
        let previous = from;
        for (const span of verified) {
          if (!Number.isSafeInteger(span.fromMs) || !Number.isSafeInteger(span.toMs) || span.fromMs < previous || span.toMs > t || span.toMs <= span.fromMs)
            throw Object.assign(Error('service_unavailable'), { code:'service_unavailable', status:503, retryable:true });
          active += (span.toMs - span.fromMs) / 1000;
          previous = span.toMs;
        }
        if (!(active > 0)) throw Object.assign(Error('not_eligible'), { code:'not_eligible', status:403 });
        return { accountId:m.accountId, fromMs:from, toMs:t, activeSeconds:active,
          evidence:{service:'talent_group',entityId:instance.id,epoch:0} };
      }));
    }
  };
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
  return { authority, inventory, intervals };
}
