import {applyA, baselineA, valuesA} from '../../../../js/shared/talent/branches-a.js';
export {applyA, baselineA, valuesA};
const fail = code => { throw Object.assign(new Error(code), {code, status:code === 'service_unavailable' ? 503 : code === 'not_eligible' ? 403 : 400}); };
// CORE calls this outside tick, in the source transaction. Client intent never supplies nodes/context/base.
export function createEffectsA({authority, baselines, services} = {}) {
 const adapter = {
  async resolve(q, accountId, reference) {
   if(!q || typeof authority?.snapshot !== 'function' || typeof authority?.context !== 'function' || typeof baselines?.resolve !== 'function') fail('service_unavailable');
   if(typeof accountId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(accountId)) fail('bad_payload');
   const snapshot = await authority.snapshot(q, accountId);
   const context = await authority.context(q, accountId, reference);
   if(!snapshot || !context || snapshot.catalogVersion !== 'talent-1') fail('service_unavailable');
   const base = await baselines.resolve(q, context);
   if(!base) fail('service_unavailable');
   const effects = applyA({nodes:snapshot.nodes,context,base});
   return {...effects,values:valuesA(effects,base)};
  },
  async action(q, accountId, intent) {
   if(!intent || Object.keys(intent).some(k=>!['actionId','targetId','quantity','optionId'].includes(k)) || !['pack','hold_order','pickup','cook','retry'].includes(intent.actionId)) fail('bad_payload');
   if((intent.targetId !== undefined && (typeof intent.targetId !== 'string' || !intent.targetId.length || intent.targetId.length > 160)) || (intent.optionId !== undefined && typeof intent.optionId !== 'string') || (intent.quantity !== undefined && (!Number.isInteger(intent.quantity) || intent.quantity < 1))) fail('bad_payload');
   if(typeof services?.[intent.actionId] !== 'function' || typeof authority?.evidence !== 'function') fail('service_unavailable');
   const effects = await adapter.resolve(q, accountId, {actionId:intent.actionId,targetId:intent.targetId});
   const evidence = await authority.evidence(q, accountId, intent);
   if(!checkActionA(intent, effects, evidence)) fail('not_eligible');
   // Adapter validates inventory and persists source/receipt;
   // mutations, source evidence and receipts MUST share q before ACK.
   return services[intent.actionId](q, accountId, intent, effects, evidence);
  }
 };
 return adapter;
}

// Evidence is fetched by the authority adapter, never deserialized from an intent.
export function checkActionA(intent, {values:m = {}}, e) {
 if(!e || e.allowed !== true || typeof e.sourceId !== 'string' || !e.sourceId.length || e.sourceId.length > 160 || !Number.isFinite(e.now)) return false;
 const positive = value => Number.isFinite(value) && value > 0;
 switch(intent.actionId) {
  case 'cook': return typeof e.recipeId === 'string' && e.recipeId.length > 0 && e.recipeId === e.activeRecipeId &&
   Number.isSafeInteger(m['craft.batch_size'] ?? e.batchSize) && positive(m['craft.cook_window_pct'] ?? e.windowMs) &&
   Number.isInteger(intent.quantity) && intent.quantity >= 1 && intent.quantity <= (m['craft.batch_size'] ?? e.batchSize) &&
   Number.isSafeInteger(e.ingredients) && e.ingredients >= intent.quantity && Number.isFinite(e.targetAt) && Number.isFinite(e.receivedAt) && e.receivedAt <= e.now &&
   Math.abs(e.receivedAt-e.targetAt) <= (m['craft.cook_window_pct'] ?? e.windowMs);
  case 'pickup': return e.legalStop === true && (e.room === null || typeof e.room === 'string') && e.room === e.targetRoom &&
   Number.isSafeInteger(e.epoch) && e.epoch >= 0 && positive(m['drive.pickup_radius_m'] ?? e.radiusM) && Number.isFinite(e.positionAt) &&
   e.now-e.positionAt >= 0 && e.now-e.positionAt <= 2500 && e.epoch === e.targetEpoch &&
   Number.isFinite(e.distanceM) && e.distanceM >= 0 && e.distanceM <= (m['drive.pickup_radius_m'] ?? e.radiusM);
  case 'hold_order': return e.owner === true && typeof e.orderId === 'string' && e.orderId.length > 0 && e.orderId === intent.targetId && positive(m['trade.order_hold_seconds'] ?? e.holdSeconds) && Number.isFinite(e.createdAt) &&
   e.now >= e.createdAt && e.now-e.createdAt <= 1000*(m['trade.order_hold_seconds'] ?? e.holdSeconds);
  case 'pack': return positive(m['trade.pack_seconds'] ?? e.packSeconds) && Number.isFinite(e.startedAt) && e.now-e.startedAt >= 1000*(m['trade.pack_seconds'] ?? e.packSeconds);
  case 'retry': return e.timedDialogue === true && e.retriesUsed === 0 && Number.isFinite(e.lastRetryAt) && e.now-e.lastRetryAt >= 120000 && m['social.retry_per_task'] === 1;
  default: return false;
 }
}
