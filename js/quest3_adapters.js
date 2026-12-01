// Thin, pure boundary for optional N1, xe2 and N2/N3 integrations. Map v2 uses quest_mapbridge.js.
// The owning packages supply their APIs later; this module never imports their internals.
export function appearanceOptions(n1) {
  const list = typeof n1?.listAppearances === 'function' ? n1.listAppearances() : [];
  return Array.isArray(list) ? list.filter(x => x && typeof x.id === 'string' && x.id.length > 0) : [];
}

export function chooseAppearance(n1, current, choiceId) {
  const options = appearanceOptions(n1);
  if (!options.length) return { appearance: current, appearancePending: true };
  const chosen = options.find(x => x.id === choiceId);
  if (!chosen) return { appearance: current, appearancePending: false };
  return { appearance: chosen.id, appearancePending: false };
}

export function optionalFeatureState({ n1, xe2, n2, n3, map2 } = {}) {
  return Object.freeze({
    appearanceReady: appearanceOptions(n1).length > 0,
    bikeSeatReady: xe2?.bikeSeatReady === true,
    carSeatReady: xe2?.carSeatReady === true,
    ticketReady: n2?.ticketReady === true && n3?.ticketReady === true,
    mapReady: typeof map2?.publicMarker === 'function',
  });
}

export function ticketEntitlement(id = 'starter_ticket') {
  return Object.freeze({ id, quantity: 1, pending: true, transferable: false, expiresAt: null });
}

export const photoHeading = yaw => Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
