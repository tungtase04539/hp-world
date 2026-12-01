import { readFile } from 'node:fs/promises';
import { REL_LEVELS } from '../../../../../js/shared/v2/npc.js';
import { discountPct } from '../../../../../js/shared/v2/npc80/rel.js';
import { createVendorLookup, validateVendorMap } from '../../../../../js/shared/v2/npc80/vendor.js';
import { quote } from '../../../../../js/shared/v2/world/objects.js';

export const source = 'world_buy';
const KEY = /^w15:(tea|vending):([a-z0-9_.:-]+):([a-z0-9_-]{8,80})$/;
const contexts = new WeakMap();
const invalidContent = () => { throw new TypeError('npc_world_buy_content'); };
const read = async name => JSON.parse(await readFile(new URL(`../../../../../content/v2/${name}.json`, import.meta.url), 'utf8'));

function identity(id) {
  if (typeof id !== 'string' || id.length > 160) return null;
  const match = KEY.exec(id);
  return match?.[0] === id ? { kind: match[1], objectId: match[2] } : null;
}

// The vendor policy deliberately returns null on bad input. Check the dry
// schedule graph first so a content fault cannot become a permanent refusal.
// Operator selection itself belongs exclusively to npc-vendor/1 below.
function checkSchedules({ vendorMap, records, anchors, paths }) {
  if (![paths?.walkSpeed, paths?.rideSpeed].every(n => Number.isFinite(n) && n > 0)) invalidContent();
  for (const id of new Set(vendorMap.rows.map(row => row.npcId))) {
    const record = records.find(row => row.id === id), blocks = anchors.npcs[id]?.blocks;
    const routes = paths.npcBlocks?.[id]?.dry;
    if (!Array.isArray(record.schedule) || !Array.isArray(routes) ||
        blocks?.length !== record.schedule.length || routes.length !== record.schedule.length) invalidContent();
    let end = 0;
    for (const [i, block] of record.schedule.entries()) {
      if (block.from !== end || !Number.isFinite(block.to) || block.to <= block.from || block.to > 24 ||
          typeof block.activity !== 'string' || !block.activity) invalidContent();
      end = block.to;
      const point = anchors.points[blocks[i]?.dry], route = paths.routes?.[routes[i]];
      if (!point || ![point.x, point.z, point.face].every(Number.isFinite) ||
          !route || !Number.isFinite(route.length) || route.length < 0 ||
          !Array.isArray(route.points) || !route.points.length ||
          route.points.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) ||
          !Array.isArray(route.cum) || route.cum.length !== route.points.length || route.cum[0] !== 0 ||
          route.cum.some((n, j) => !Number.isFinite(n) || n < 0 || j > 0 && n < route.cum[j - 1]) ||
          route.cum.at(-1) !== route.length || route.length > 0 && route.points.length < 2) invalidContent();
    }
    if (end !== 24) invalidContent();
  }
}

function content(ctx) {
  if (!ctx || typeof ctx !== 'object') invalidContent();
  let pending = contexts.get(ctx);
  if (!pending) {
    pending = (async () => {
      const [vendorMap, tables] = await Promise.all([
        ctx.vendorMap === undefined ? read('npc_vendors') : ctx.vendorMap,
        ctx.tables === undefined ? Promise.all(['objects', 'world_v2'].map(read)).then(([objects, world_v2]) => ({ objects, world_v2 })) : ctx.tables,
      ]);
      const data = { vendorMap, records: ctx.records, anchors: ctx.anchors, paths: ctx.paths, objects: tables?.objects };
      if (!validateVendorMap(vendorMap, data).ok || !Array.isArray(tables?.objects?.rows) ||
          !Array.isArray(tables?.world_v2?.vending) || !tables.world_v2.vending.length) invalidContent();
      checkSchedules(data);
      const discounts = [...new Set(REL_LEVELS.map(level => discountPct(level.id)))];
      if (discounts.some(n => !Number.isInteger(n) || n < 0 || n >= 100)) invalidContent();
      const itemIds = tables.world_v2.vending.map(item => item?.id);
      if (itemIds.some(id => typeof id !== 'string' || !id) || new Set(itemIds).size !== itemIds.length ||
          tables.objects.rows.filter(row => row?.id === 'tea_stall').length !== 1) invalidContent();
      const offers = new Map(), patterns = [];
      for (const row of vendorMap.rows) {
        const kind = tables.objects.positions.find(object => object.id === row.objectId).kind === 'tea_stall' ? 'tea' : 'vending';
        const amounts = new Map();
        for (const itemId of kind === 'tea' ? ['tea'] : itemIds) {
          const full = quote(tables, kind, { objectId: row.objectId, itemId });
          if (full.ok !== true || full.itemId !== itemId || full.source !== 'v2_' + kind ||
              !Number.isSafeInteger(full.price) || full.price <= 0) invalidContent();
          for (const price of new Set([full.price, ...discounts.map(pct => Math.floor(full.price * (100 - pct) / 100))])) {
            if (!Number.isSafeInteger(price) || price <= 0 || amounts.has(price) && amounts.get(price) !== itemId) invalidContent();
            amounts.set(price, itemId);
          }
        }
        offers.set(row.objectId, { kind, amounts });
        // PostgreSQL LIKE's default escape also protects future IDs with '_'.
        patterns.push(`w15:${kind}:${row.objectId.replace(/[\\%_]/g, '\\$&')}:%`);
      }
      return { offers, patterns, vendor: createVendorLookup(data) };
    })();
    contexts.set(ctx, pending);
    pending.catch(() => { contexts.delete(ctx); });
  }
  return pending;
}

export async function list(q, accountId, ctx) {
  const { patterns } = await content(ctx), limit = ctx.limit ?? 128;
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 128) throw new TypeError('npc_world_buy_limit');
  // Immutable receipts need both identities: refused facts have a NULL
  // completion_key; successes may have been applied under another request ID.
  const rows = (await q.query(`SELECT w.idempotency_key AS "completionId" FROM wallet_ledger w
    WHERE w.account_id=$1 AND w.amount<0 AND w.source IN ('v2_tea','v2_vending')
    AND w.idempotency_key LIKE ANY($2::text[])
    AND length(w.idempotency_key)<=160
    AND w.idempotency_key ~ '^w15:(tea|vending):[a-z0-9_.:-]+:[a-z0-9_-]{8,80}$'
    AND NOT EXISTS (SELECT 1 FROM v2_npc_rel_receipts r WHERE r.account_id=w.account_id AND
      (r.completion_key='world_buy:'||w.idempotency_key OR
       r.request_id=md5('npc-facts/1:'||w.account_id::text||':world_buy:'||w.idempotency_key)::uuid))
    ORDER BY w.id LIMIT $3`, [accountId, patterns, limit])).rows;
  return rows.map(row => row.completionId);
}

export async function resolve(q, accountId, completionId, ctx) {
  const key = identity(completionId);
  if (!key) return null;
  const row = await q.one(`SELECT source,amount,floor(extract(epoch from created_at)*1000)::bigint AS at
    FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2
    AND amount<0 AND source IN ('v2_tea','v2_vending')`, [accountId, completionId]);
  if (!row || row.source !== 'v2_' + key.kind || !Number.isSafeInteger(Number(row.amount))) return null;
  const { offers, vendor } = await content(ctx), offer = offers.get(key.objectId);
  if (!offer || offer.kind !== key.kind || !offer.amounts.has(-Number(row.amount))) return null;
  const at = Number(row.at);
  if (!Number.isSafeInteger(at)) return null;
  // Original SQL epoch-ms selects the operator. The trusted reducer owns the
  // application-day cap; even capped receipts are consumed permanently.
  const npcId = vendor(key.objectId, at);
  return npcId ? { kind: 'buy', npcId, completionId } : null;
}
