import { purchaseEligibility, quote } from '../../shared/v2/world/objects.js';
import { streetEventsAt, streetScheduleForDay } from '../../shared/v2/world/street.js';
import { busPlan } from '../../shared/v2/world/schedule.js';
import { gameTime, V2_CLOCK_EPOCH_MS } from '../../shared/v2/clock.js';

const RECEIPTS = 'v2.world.receipts';
const fields = Object.freeze({ bus: ['routeId', 'busIndex'], ferry: ['pier'], tea: ['itemId'], vending: ['itemId'], tap: ['itemId'], fuel: ['vehicleClass', 'km'] });
const fail = code => ({ ok: false, code });
class Refusal extends Error { constructor(code) { super(code); this.code = code; } }
const plain = v => v && typeof v === 'object' && !Array.isArray(v) && [Object.prototype, null].includes(Object.getPrototypeOf(v));

// Only immutable HTTP intent is read before replay. Geometry, time and funds are
// deliberately checked later by G15a. No mutable quote is needed for a replay.
function requestFor(kind, body) {
  if (typeof kind !== 'string' || !Object.hasOwn(fields, kind) || !plain(body)) return null;
  if (Object.hasOwn(body, 'kind') && body.kind !== kind) return null;
  const allowed = ['kind', 'objectId', 'reqId', ...fields[kind]];
  if (Reflect.ownKeys(body).some(k => !allowed.includes(k))) return null;
  if (typeof body.objectId !== 'string' || typeof body.reqId !== 'string' || !/^[a-z0-9_-]{8,80}$/.test(body.reqId)) return null;
  const key = `w15:${kind}:${body.objectId}:${body.reqId}`;
  if (key.length > 128 || !/^[a-z0-9_.:-]+$/.test(key)) return null;
  const request = { kind, objectId: body.objectId, reqId: body.reqId };
  for (const k of fields[kind]) if (Object.hasOwn(body, k)) request[k] = body[k];
  if (kind === 'tea' && !Object.hasOwn(request, 'itemId')) request.itemId = 'tea';
  if (kind === 'tap' && !Object.hasOwn(request, 'itemId')) request.itemId = 'water';
  // Non-JSON values must not alias a stored intent (NaN -> null, undefined -> missing).
  for (const v of Object.values(request)) if (!['string', 'number'].includes(typeof v) || (typeof v === 'number' && !Number.isFinite(v))) return null;
  return { request, key, intent: JSON.stringify(request) };
}

function departureFor(tables, request, now) {
  if (request.kind !== 'bus') return null;
  const plan = busPlan(tables, request.routeId);
  const segment = plan.segments.find(s => s.toStopId === request.objectId);
  const offset = request.busIndex * plan.headwayS;
  const cycle = Math.floor(((now - V2_CLOCK_EPOCH_MS) / 1000 - offset) / plan.cycleS);
  return V2_CLOCK_EPOCH_MS + (offset + cycle * plan.cycleS + segment.departureNextS) * 1000;
}

/** G20 store.tx is synchronous and reentrant. All debit/receipt writes share one
 * outer transaction; every refusal throws inside it, even a wallet returning ok:false.
 * A reqId identifies the first accepted departure. Replays pin that stored departure
 * rather than binding the same HTTP request to a later bus cycle. */
export function createSoloWorld({ tables, store, wallet, nowMs, player, fuel, emit } = {}) {
  const available = !!(store?.get && store?.set && store?.tx && wallet?.debit && wallet?.balance && typeof nowMs === 'function' && player?.pos);
  const actor = () => {
    const p = player.pos();
    return { x: p?.x, z: p?.z, ...(typeof player.vehicleClass === 'function' ? { vehicleClass: player.vehicleClass() } : {}) };
  };
  const state = () => {
    if (!available) return fail('solo_unavailable');
    const now = Math.floor(nowMs()), day = gameTime(now).day;
    const events = (tables?.transit_geo?.zones || []).flatMap(z => {
      const active = streetEventsAt(tables, z.id, now), today = streetScheduleForDay(tables, z.id, day);
      return Array.isArray(today) ? today.map(e => ({ ...e, active: Array.isArray(active) && active.some(a => a.id === e.id) })) : [];
    });
    return { ok: true, events, epochMs: V2_CLOCK_EPOCH_MS, version: 1 };
  };
  async function buy(kind, body) {
    if (!available) return fail('solo_unavailable');
    const parsed = requestFor(kind, body);
    if (!parsed) return fail('invalid_request');
    const { request, key, intent } = parsed;
    if (kind === 'fuel') {
      if (typeof fuel !== 'function') return fail('fuel_unavailable');
      const eligibility = purchaseEligibility(tables, request, actor(), Math.floor(nowMs()));
      if (!eligibility.ok) return eligibility;
      // G9 owns fuel idempotency, price, wallet and tank; never await inside store.tx.
      try { return await fuel({ vehicleClass: request.vehicleClass, km: request.km, requestId: request.reqId }); }
      catch { return fail('fuel_unavailable'); }
    }
    let first = false, result, price;
    try {
      result = store.tx(() => {
        const receipts = store.get(RECEIPTS) ?? {};
        if (Object.hasOwn(receipts, key)) {
          const receipt = receipts[key];
          if (receipt.i !== intent) throw new Refusal('request_conflict');
          return { ...receipt.r, replay: true };
        }
        const now = Math.floor(nowMs());
        const eligibility = purchaseEligibility(tables, request, actor(), now);
        if (!eligibility.ok) throw new Refusal(eligibility.code);
        price = quote(tables, kind, { objectId: request.objectId, itemId: request.itemId });
        if (!price.ok) throw new Refusal(price.code);
        let balance = wallet.balance();
        if (price.price > 0) {
          const debit = wallet.debit(key, price.price, price.source);
          if (!debit?.ok) throw new Refusal(debit?.code || 'wallet_unavailable');
          // An orphan wallet receipt cannot safely create a second effect.
          if (debit.replay) throw new Refusal('receipt_unavailable');
          balance = debit.balance;
        }
        const r = { ok: true, balance, replay: false };
        Object.defineProperty(receipts, key, { value: { i: intent, d: departureFor(tables, request, now), r }, enumerable: true, configurable: true, writable: true });
        store.set(RECEIPTS, receipts);
        first = true;
        return r;
      });
    } catch (error) {
      return fail(error instanceof Refusal ? error.code : 'world_transaction_failed');
    }
    if (first && ['tea', 'vending', 'tap'].includes(kind) && typeof emit === 'function') {
      // The solo sink is already scoped to this device/account by I1/G10.
      try { emit('v2.legacy.life.drink', { accountId: 'solo', pointId: request.objectId, itemId: price.itemId, amount: price.price, requestId: request.reqId }); } catch { /* successful purchase stays committed */ }
    }
    return result;
  }
  return Object.freeze({ state, buy });
}
