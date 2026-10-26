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
  return { authority, inventory, intervals, world, photos:{async ownsInGame(q,id,photoId){return uuid(photoId)&&!!await q.one('SELECT 1 FROM game.player_photo WHERE id=$1 AND account_id=$2',[photoId,id]);}} };
}
