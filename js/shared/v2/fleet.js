// G9FU supported fleet policy, shared by the PostgreSQL and SoloStore adapters.
// No tank, fuel/wear/repair, tow or un-authored level-price rules live here.
import { freezeData } from './econ.js';
import { passiveCap } from './own.js';
import { vnDay } from './clock.js';
import { LEGACY_MAPS } from './ids.js';
import { TIERS } from '../economy.js';

const DAY_MS = 86400000;
const tierRules = freezeData(structuredClone(TIERS));
const fields = {
  licence: [], buy: ['kind'], assign: ['vehicleId', 'slot'], unassign: ['vehicleId'],
  level_up: [], tier_up: ['vehicleId'], driver_hire: ['vehicleId'],
  driver_release: ['vehicleId'], collect: [], fuel: ['vehicleId'],
  repair: ['vehicleId'], report_use: ['vehicleId'],
};
const error = (code, status = 409) => freezeData({ok: false, code, status});
const integer = n => Number.isSafeInteger(n) && n >= 0;
export const validateFleetIntent = Object.freeze(body => {
  if (!body || Array.isArray(body) || typeof body !== 'object' || !Object.hasOwn(fields, body.action) ||
      typeof body.requestId !== 'string' || body.requestId.length < 8 || body.requestId.length > 80 ||
      /[^a-zA-Z0-9_-]/.test(body.requestId)) return error('bad_request', 400);
  const keys = ['action', 'requestId', ...fields[body.action]].sort();
  if (Object.keys(body).sort().join(',') !== keys.join(',') ||
      fields[body.action].includes('vehicleId') && (typeof body.vehicleId !== 'string' || /[^a-z0-9.]/.test(body.vehicleId) || !/^vehicle\.[1-9][0-9]{0,8}$/.test(body.vehicleId)) ||
      body.action === 'buy' && typeof body.kind !== 'string' ||
      body.action === 'assign' && (!Number.isInteger(body.slot) || body.slot < 1 || body.slot > 4)) return error('bad_request', 400);
  return freezeData(Object.fromEntries(keys.map(key => [key, body[key]])));
});

// The caller supplies persisted, trusted job rows, never a client rank claim.
export const transportLicenceLevel = Object.freeze((jobs, table) => Math.max(0, ...jobs
  .filter(row => table.rows.some(job => job.group === 'transport' && job.id === (LEGACY_MAPS.jobs[row.job_id] ?? row.job_id)))
  .map(row => integer(row.level) ? row.level : 0)));

export const initialFleet = Object.freeze(at => freezeData({
  licensedAt: null, level: 1, nextVehicleId: 1, revision: 0, vehicles: [],
  till: 0, earnedDay: vnDay(at), earnedPassive: 0, accruedAt: at, remainder: 0,
}));
const capacity = (s, tables) => passiveCap(tables, {
  shopLevel: 1, shops: [], fleet: s.vehicles.map(v => ({kind: v.kind, npcDriver: v.driverUntil !== null, active: v.slot !== null})),
}, s.earnedDay);

// Fleet rates are the authored NET passive amounts. A hire prepays one real
// running day at driverWage; its expiry is an accrual boundary, also offline.
// Integer remainder makes repeated reads equivalent to one long read.
export const accrueFleet = Object.freeze((input, tables, now) => {
  const s = structuredClone(input);
  const end = Math.max(s.accruedAt, now);
  let at = s.accruedAt;
  while (at < end) {
    for (const v of s.vehicles) if (v.driverUntil !== null && v.driverUntil <= at) v.driverUntil = null;
    const day = vnDay(at);
    if (day !== s.earnedDay) { s.earnedDay = day; s.earnedPassive = 0; s.remainder = 0; }
    const cap = capacity(s, tables);
    if (cap === 0) { at = end; s.remainder = 0; break; }
    const midnight = Math.floor((at + 7 * 3600000) / DAY_MS + 1) * DAY_MS - 7 * 3600000;
    const until = Math.min(end, midnight, ...s.vehicles.filter(v => v.driverUntil !== null).map(v => v.driverUntil));
    const numerator = cap * (until - at) + s.remainder;
    const possible = Math.floor(numerator / DAY_MS);
    const room = Math.max(0, Math.min(cap - s.earnedPassive, cap - s.till));
    const amount = Math.min(room, possible);
    s.till += amount; s.earnedPassive += amount;
    s.remainder = possible >= room ? 0 : numerator % DAY_MS;
    at = until;
  }
  s.accruedAt = end;
  if (s.earnedDay !== vnDay(end)) { s.earnedDay = vnDay(end); s.earnedPassive = 0; s.remainder = 0; }
  for (const v of s.vehicles) if (v.driverUntil !== null && v.driverUntil <= end) v.driverUntil = null;
  return freezeData(s);
});

export const fleetView = Object.freeze((s, tables, balance, transportLevel) => freezeData({
  licensed: s.licensedAt !== null, licensedAt: s.licensedAt, level: s.level,
  slots: tables.fleet.slots[s.level - 1], revision: s.revision, vehicles: s.vehicles,
  till: s.till, earnedDay: s.earnedDay, earnedPassive: s.earnedPassive,
  passiveCap: capacity(s, tables), balance, transportLevel, licenceEligible: transportLevel >= 10,
  catalog: tables.fleet.rows, licencePrice: tables.fleet.licencePrice,
  driverWage: tables.fleet.driverWage, tiers: tierRules,
  nextSlots: tables.fleet.slots[s.level] ?? null,
}));

export const applyFleet = Object.freeze((input, body, {tables, now, transportLevel}) => {
  const intent = validateFleetIntent(body);
  if (intent.ok === false) return intent;
  if (['fuel', 'repair', 'report_use'].includes(intent.action)) return error('not_available', 501);
  const s = structuredClone(accrueFleet(input, tables, now));
  const at = s.accruedAt;
  if (intent.action !== 'licence' && s.licensedAt === null) return error('licence_required', 403);
  const v = s.vehicles.find(v => v.id === intent.vehicleId);
  if (fields[intent.action].includes('vehicleId') && !v) return error('vehicle_not_owned', 403);
  let amount = 0, source = 'fleet_buy', vehicleId = intent.vehicleId ?? 'fleet';
  switch (intent.action) {
    case 'licence':
      if (s.licensedAt !== null) return error('already_licensed');
      if (transportLevel < 10) return error('licence_rank_required', 403);
      s.licensedAt = at; amount = -tables.fleet.licencePrice;
      break;
    case 'buy': {
      const row = tables.fleet.rows.find(row => row.id === intent.kind);
      if (!row) return error('bad_kind', 400);
      if (s.nextVehicleId > 999999999) return error('vehicle_limit');
      vehicleId = `vehicle.${s.nextVehicleId++}`;
      s.vehicles.push({id: vehicleId, kind: row.id, slot: null, tier: 0, condition: 100, fuel: 0, driverUntil: null});
      amount = -row.price;
      break;
    }
    case 'assign':
      if (intent.slot > tables.fleet.slots[s.level - 1]) return error('slot_locked');
      if (s.vehicles.some(other => other.id !== v.id && other.slot === intent.slot)) return error('slot_occupied');
      if (v.driverUntil !== null) return error('driver_active');
      v.slot = intent.slot;
      break;
    case 'unassign':
      if (v.driverUntil !== null) return error('driver_active');
      v.slot = null;
      break;
    case 'level_up':
      // Only the authored capacity transition 2 -> 4 is supported. No extra
      // price is authored for it; do not invent further prices or levels.
      if (!tables.fleet.slots[s.level]) return error('not_available', 501);
      s.level++;
      break;
    case 'tier_up':
      if (!tierRules[v.tier + 1]) return error('max_tier');
      amount = -tierRules[++v.tier].price;
      break;
    case 'driver_hire':
      if (v.slot === null) return error('vehicle_unassigned');
      if (v.driverUntil !== null) return error('driver_active');
      v.driverUntil = at + DAY_MS; amount = -tables.fleet.driverWage;
      break;
    case 'driver_release':
      v.driverUntil = null;
      break;
    case 'collect':
      amount = s.till; s.till = 0; source = 'fleet_collect';
      break;
  }
  // Configuration changes must not turn fractional past work into new-rate
  // income. Collection keeps the fraction and earned counter intact.
  if (intent.action !== 'collect') s.remainder = 0;
  s.revision++;
  return freezeData({ok: true, state: s, amount, source, vehicleId});
});
