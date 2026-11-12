import { freezeData } from '../../econ.js';

const moods = freezeData([
  { id: 'vui', label: 'Vui', pose: 'lean_in' },
  { id: 'thich', label: 'Thích', pose: 'open' },
  { id: 'phan_van', label: 'Phân vân', pose: 'thinking' },
  { id: 'ngai', label: 'Ngại', pose: 'arms_crossed' },
  { id: 'bo_di', label: 'Bỏ đi', pose: 'turn_away' },
]);

// Proposed deterministic training model. Inputs are stored customer data and
// verified actions; monetary amounts and a claimed client mood have no role.
export const customerMood = Object.freeze((customer, history, options = {}) => {
  const { appeal, appealSegments = 5, freshness = 1, nowMs } = options;
  if (!customer || typeof customer.id !== 'string' || !Number.isInteger(customer.baseMood) || customer.baseMood < 0 || customer.baseMood >= moods.length ||
      !Number.isFinite(customer.arrivalMs) || customer.arrivalMs < 0 || !Number.isFinite(customer.patienceMs) || customer.patienceMs <= 0 ||
      !Number.isFinite(customer.maxBand) || customer.maxBand < 0 || customer.maxBand > 1 || !Number.isFinite(nowMs) || nowMs < 0 ||
      !Number.isFinite(appeal) || !Number.isFinite(appealSegments) || appealSegments <= 0 || appeal < 0 || appeal > appealSegments || !Number.isFinite(freshness) || freshness < 0 || freshness > 1 || !Array.isArray(history)) return freezeData({ ok: false, code: 'invalid_mood' });
  const actions = history.filter(e => e?.payload?.customerId === customer.id);
  if (actions.some(e => !Number.isFinite(e.atMs) || e.atMs < customer.arrivalMs || e.atMs > nowMs)) return freezeData({ ok: false, code: 'invalid_history' });
  const greet = actions.find(e => e.kind === 'greet');
  const offers = actions.filter(e => e.kind === 'offer');
  if (offers.some(e => !Number.isFinite(e.payload.band) || e.payload.band < 0 || e.payload.band > 1)) return freezeData({ ok: false, code: 'invalid_history' });
  const originMs = greet?.atMs ?? customer.arrivalMs;
  const pressure = offers.filter(e => e.payload.band > customer.maxBand).length;
  const decay = Math.floor(Math.max(0, nowMs - originMs) / customer.patienceMs);
  const displayPenalty = Math.floor((appealSegments - appeal) / 2);
  const index = Math.min(moods.length - 1, customer.baseMood + decay + pressure + displayPenalty + (freshness < .25 ? 1 : 0) + (greet ? 0 : 1));
  return freezeData({ ...moods[index], index, segments: moods.length - index, steps: moods.length });
});
