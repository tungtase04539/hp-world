import {freezeData} from '../econ.js';

export const PLAYER_REP_VERSION = 'player-rep/1';

// Source attribution is a proposal for the decision desk, not a new gain formula.
export const PLAYER_REP_RULES = freezeData({
  proposal: true,
  counter: {proposal: true, source: 'js/shared/v2/shop_sim.js: counterShift; server/src/game/shop4.js: counter',
    gain: 'repDelta(beforeLot, afterLot)'},
  passive: {proposal: true, source: 'js/shared/v2/shop_sim.js: shopIncomeStep; server/src/game/shop4.js: accrue',
    gain: 'repDelta(beforeLot, afterLot)'},
  zoneAttribution: {proposal: true, source: 'v2_shop4_lots.zone', default: 'verbatim',
    decision: 'Whether cho_sat rows also count toward k3 remains a proposal for the decision desk.'},
});

export const REP_THRESHOLDS = freezeData({
  ch6: 1000, // content/v2/story/ch6.json: reputation requirement.
  cornerZone: 2000, // GDD 2.3 goal 1: zone reputation >= 2,000 (quoted in NX169 task).
});

export function repDelta(beforeLot, afterLot) {
  const before = beforeLot?.reputation ?? 0, after = afterLot?.reputation ?? 0;
  return Number.isSafeInteger(before) && before >= 0 && Number.isSafeInteger(after) && after >= before
    ? after - before : 0;
}
