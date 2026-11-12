// G10's sole shared subpath: host-independent needs transitions and daily costs.
// All balance policy comes from G0 tables/functions. Hosts supply time and facts.
import { evaluateNeeds, lazyValue, drinkTea, effects, refreshBuff } from '../needs.js';
import { houseDailyCost, placeDailyCost } from '../own.js';
import { isDayPlayed } from '../clock.js';
import { freezeData } from '../econ.js';
import { MODE, MODE_VMAX } from '../../constants.js';

export const SECOND_MS = 1000;
export const MINUTE_S = 60;
// G10 operational proposals, not survival balance constants.
export const NEEDS_POLICY = freezeData({ writeAfterMs: 60_000, idleAfterMs: 60_000, pushEveryMs: 10_000, observeEveryMs: 1000 });
export const DAILY_LEDGER_KIND = 'v2_daily_cost'; // Generic ledger fallback; injectable pending G0 naming.
export const COST_ORDER = Object.freeze(['home', 'place', 'staff']);
const fail = code => { throw Object.assign(new Error(code), { status: 400 }); };
export const validKey = Object.freeze(key => typeof key === 'string' && /^[a-z0-9_.:-]{1,160}$/.test(key));
export const initialNeeds = Object.freeze((table, at) => ({
  hunger: table.max, energy: table.max, at, mode: 'offline', refreshedUntil: 0,
  taskHeavy: false, sleepSince: null, writtenAt: at,
}));
export const needMode = Object.freeze((table, ctx, at) => {
  if (!ctx || ctx.online === false) return 'offline';
  if (ctx.bench) return 'bench';
  const idle = ctx.jobIdleMs ?? (Number.isFinite(ctx.lastActiveMs) ? at - ctx.lastActiveMs : 0);
  if (idle >= (table.idleThresholdMs ?? NEEDS_POLICY.idleAfterMs)) return 'idle';
  if ([MODE.WALK, MODE.RUN, MODE.AIR].includes(ctx.vehicle ?? MODE.WALK) && ctx.speed > MODE_VMAX[MODE.WALK]) return 'running';
  return 'active';
});
export const advanceNeeds = Object.freeze((table, state, at, mode = state.mode, rain = false) => {
  if (!Number.isFinite(at) || at < state.at) fail('invalid_time');
  const values = evaluateNeeds(table, state, { seconds: (at - state.at) / SECOND_MS,
    mode: state.mode === 'offline' ? 'active' : state.mode, online: state.mode !== 'offline', rain });
  if (values.ok === false) fail(values.code);
  return { ...state, ...values, at, mode };
});
/** Observations are RAM-only accepted session samples, ordered by UTC ms.
 * Before this process first saw a session, and after its last seen disconnect,
 * elapsed time is frozen. Internal sleep/heavy modes survive ordinary samples.
 */
export const evaluateObservedNeeds = Object.freeze((table, state, observations, at) => {
  let next = { ...state };
  const known = observations.filter(o => o.at <= at);
  const previous = known.findLast(o => o.at <= state.at);
  // Rain belongs to the sample that opened an interval, never the saved state.
  let rain = previous?.rain ?? false;
  if (!known.length || known[0].at > state.at) {
    next.mode = 'offline'; next.taskHeavy = false; next.sleepSince = null;
  }
  const select = o => {
    if (o.mode === 'offline') { next.taskHeavy = false; next.sleepSince = null; return 'offline'; }
    if (next.sleepSince !== null && o.lastActiveMs > next.sleepSince) next.sleepSince = null;
    return next.sleepSince !== null ? 'sleep' : next.taskHeavy ? 'heavy' : o.mode;
  };
  for (const o of known) {
    if (o.at < state.at) continue;
    next = advanceNeeds(table, next, o.at, next.mode, rain);
    next.mode = select(o);
    rain = o.rain ?? false;
  }
  // A persisted mode already includes the previous observation. On a process
  // restart there is no previous observation, so never bill an unknown gap.
  if (previous && !known.some(o => o.at >= state.at)) next.mode = select(previous);
  return advanceNeeds(table, next, at, next.mode, rain);
});
export const needsView = Object.freeze(state => freezeData({
  bungNo: state.hunger, suc: state.energy, effects: effects(state), buffUntil: state.refreshedUntil,
}));
export const needsQualityMul = Object.freeze((table, state, at) => at < state.refreshedUntil ? Math.max(1, table.buff.qualityMul) : 1);
export const consumeNeeds = Object.freeze((tables, state, { kind, id, tasty = false, sunny = false }) => {
  if (!['food', 'drink'].includes(kind) || typeof id !== 'string' || typeof tasty !== 'boolean' || typeof sunny !== 'boolean') fail('bad_consumable');
  let next = { ...state };
  if (kind === 'drink' && ['tea', 'tra_da'].includes(id)) next = { ...next, ...drinkTea(tables.needs, next, { sunny }) };
  else if (kind === 'drink' && ['brown', 'milk', 'lemon'].includes(id)) {
    // No recovery amounts for these legacy drinks exist in needs.json. A
    // successful drink still has a receipt; do not fabricate a recovery bonus.
  } else {
    const food = tables.foods?.rows?.find(row => row.id === id);
    const gain = food?.satiety?.[tasty ? 'highQuality' : 'normal'];
    if (!Number.isFinite(gain) || gain < 0) fail('missing_consumable_rule');
    next.hunger = lazyValue(next.hunger, gain, 1);
  }
  // tasty is trusted server evidence, never an HTTP action or client flag.
  if (tasty) next = refreshBuff(next, state.at);
  return next;
});
export const needsRates = Object.freeze((table, state) => {
  const middle = { hunger: table.max / 2, energy: table.max / 2 };
  const after = evaluateNeeds(table, middle, { seconds: 1,
    mode: state.mode === 'offline' ? 'active' : state.mode, online: state.mode !== 'offline' });
  return Object.freeze({ hunger: after.hunger - middle.hunger, stamina: after.energy - middle.energy });
});
export const urgentNeedsChange = Object.freeze((table, before, after, at, beforeAt) => !!before && (
  ['hunger', 'energy'].some(key => (before[key] < table.lowThreshold) !== (after[key] < table.lowThreshold) ||
    (before[key] <= table.min) !== (after[key] <= table.min)) ||
  (beforeAt < before.refreshedUntil) !== (at < after.refreshedUntil)
));

/** holdings: flat, trusted rows {kind, ref, id, hold?, open?, count?, level?}.
 * ctx.playedDays is the number of PRIOR qualifying days, never calendar age.
 * open means the source verified this holding was open on ctx.vnDay.
 */
export const dailyCostItems = Object.freeze((tables, holdings, ctx) => {
  if (!isDayPlayed(ctx.minutes)) return Object.freeze([]);
  if (!Array.isArray(holdings) || !Number.isSafeInteger(ctx.playedDays) || ctx.playedDays < 0) fail('invalid_holdings');
  const seen = new Set();
  const items = holdings.map(row => {
    if (!row || !validKey(row.ref) || !['home', 'place', 'helper', 'driver'].includes(row.kind)) fail('invalid_holding');
    const key = row.kind + ':' + row.ref;
    if (seen.has(key)) fail('duplicate_holding');
    seen.add(key);
    let amount, priority;
    if (row.kind === 'home') {
      if (!tables.houses.rows.some(r => r.id === row.id) || !['rent', 'buy'].includes(row.hold ?? 'rent')) fail('invalid_home');
      amount = houseDailyCost(tables.houses, row.id, { ...row, playedDays: ctx.playedDays, minutes: ctx.minutes });
      priority = 'home';
    } else if (row.kind === 'place') {
      const place = tables.shops.places.find(r => r.id === row.id);
      if (!place || !['rent', 'buy'].includes(row.hold)) fail('invalid_place');
      amount = placeDailyCost(tables.shops, row.id, { hold: row.hold, open: row.open === true });
      priority = 'place';
    } else {
      if (!Number.isSafeInteger(row.count) || row.count < 0) fail('invalid_staff');
      if (row.kind === 'driver' && !tables.fleet.rows.some(r => r.id === row.id)) fail('invalid_vehicle');
      if (row.kind === 'helper' && (!Number.isInteger(row.level) || row.level < 1 ||
        row.level > tables.shops.helperLimits.length || row.count > tables.shops.helperLimits[row.level - 1])) fail('invalid_helpers');
      amount = row.open === true ? row.count * (row.kind === 'helper' ? tables.shops.helperWage : tables.fleet.driverWage) : 0;
      priority = 'staff';
    }
    if (!Number.isSafeInteger(amount) || amount < 0) fail('invalid_cost');
    return { kind: row.kind, ref: row.ref, amount, ledgerKind: ctx.ledgerKind ?? DAILY_LEDGER_KIND, priority };
  });
  return freezeData(items);
});
export const settle = Object.freeze((items, balance) => {
  if (!Number.isSafeInteger(balance) || balance < 0) fail('invalid_balance');
  const charge = [], short = [];
  const ordered = [...items].sort((a, b) => COST_ORDER.indexOf(a.priority) - COST_ORDER.indexOf(b.priority) ||
    (a.kind + ':' + a.ref).localeCompare(b.kind + ':' + b.ref, 'en'));
  for (const item of ordered) {
    if (!Number.isSafeInteger(item.amount) || item.amount < 0 || !COST_ORDER.includes(item.priority)) fail('invalid_cost');
    if (item.amount > balance) short.push(item);
    else { charge.push(item); balance -= item.amount; }
  }
  return freezeData({ charge, short });
});
export const costKey = Object.freeze((item, day) => {
  const key = `v2cost:${item.kind}:${item.ref}:${day}`;
  if (!validKey(key)) fail('invalid_cost_key');
  return key;
});
