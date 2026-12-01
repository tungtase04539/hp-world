// G15 is an adapter of the shared rules, never a fleet or movement authority.
import { purchaseEligibility } from '../../../js/shared/v2/world/objects.js';
import { VMODE_KIND, vmodeOf } from '../../../js/shared/constants.js';

// REAL Validator probe: SIT exceeds its speed window on a bus; the ferry deck
// is water to land modes. PILLION requires an actual, server-assigned driver.
// There is also no durable departure binding in the existing fare ledger.
export const BOARDING_AVAILABLE = false;

export function acceptedActor(session, nowMs) {
  const e = session?.entity, age = nowMs - Math.floor(session?.lastAcceptT);
  if (!Number.isSafeInteger(nowMs) || !session?.conn || session.state !== 'active' || session.v?.pending ||
      !e || !Number.isFinite(e.x) || !Number.isFinite(e.z) || !Number.isFinite(session.lastAcceptT) ||
      age < 0 || age > 2000 || (Number.isFinite(session.connectedAt) && session.lastAcceptT < session.connectedAt)) return null;
  // Only the accepted state byte identifies the current vehicle. Extended G9
  // classes without a canonical session binding fail the shared class check.
  const state = Number.isInteger(e.state) ? e.state : e.mode | ((e.flags || 0) << 3);
  return Object.freeze({ x: e.x, z: e.z, vehicleClass: VMODE_KIND[vmodeOf(state)] || null });
}

const expanded = (box, margin) => box && Number.isFinite(box.hu) && Number.isFinite(box.hn)
  ? { ...box, hu: box.hu + margin, hn: box.hn + margin } : box;

/** Keep G15a's single geometry/timetable implementation. Server tolerance is a
 * projection of its boxes, evaluated at server time (never client time/tier).
 */
export function sessionPurchaseEligibility(tables, request, session, nowMs) {
  const actor = acceptedActor(session, nowMs);
  if (!actor) return Object.freeze({ ok: false, code: 'stale_session' });
  const geo = tables?.transit_geo;
  let adapted = tables;
  if (request?.kind === 'bus') {
    adapted = { ...tables, transit_geo: { ...geo, stops: geo?.stops?.map(stop => stop.id === request.objectId
      ? { ...stop, stopZone: expanded(stop.stopZone, 1.5) } : stop) } };
  } else if (request?.kind === 'ferry') {
    const pier = request.pier, deck = geo?.ferry?.[pier];
    if (deck) adapted = { ...tables, transit_geo: { ...geo, ferry: { ...geo.ferry,
      [pier]: { ...deck, pontoon: expanded(deck.pontoon, 1) } } } };
  } else if (['tea', 'vending'].includes(request?.kind)) {
    adapted = { ...tables, transit_geo: { ...geo, objects: geo?.objects?.map(object =>
      object.id === request.objectId && object.interaction
        ? { ...object, interaction: { ...object.interaction, radiusM: Math.min(3, object.interaction.radiusM) } } : object) } };
  }
  const result = purchaseEligibility(adapted, request, actor, nowMs);
  if (request?.kind !== 'bus' || result.code !== 'bus_not_docked') return result;
  // Canonical dwell is 20 s, so these samples cover both edges of the ±3 s
  // tolerance. Every index is validated by G15a, including buses hidden at T1.
  for (const offset of [-3000, 3000]) {
    const near = purchaseEligibility(adapted, request, actor, nowMs + offset);
    if (near.ok) return near;
  }
  return result;
}
