// G9 fleet policy and running costs, shared by PostgreSQL and SoloStore.
// G9 owns tank/condition truth; running defaults are authored in fleet_running.
import { freezeData } from './econ.js';
import { passiveCap } from './own.js';
import { vnDay } from './clock.js';
import { LEGACY_MAPS } from './ids.js';
import { TIERS } from '../economy.js';
import { SPEED } from '../constants.js';

const DAY_MS = 86400000;
const tierRules = freezeData(structuredClone(TIERS));
const fields = {
  licence: [], buy: ['kind'], assign: ['vehicleId', 'slot'], unassign: ['vehicleId'],
  level_up: [], tier_up: ['vehicleId'], driver_hire: ['vehicleId'],
  driver_release: ['vehicleId'], collect: [], fuel: ['vehicleId'],
  repair: ['vehicleId'], report_use: ['vehicleId', 'km', 'bumps'],
};
const error = (code, status = 409) => freezeData({ok: false, code, status});
const integer = n => Number.isSafeInteger(n) && n >= 0;
export const validateFleetIntent = Object.freeze(body => {
  if (!body || Array.isArray(body) || typeof body !== 'object' || !Object.hasOwn(fields, body.action) ||
      typeof body.requestId !== 'string' || body.requestId.length < 8 || body.requestId.length > 80 ||
      /[^a-zA-Z0-9_-]/.test(body.requestId)) return error('bad_request', 400);
  const keys = ['action', 'requestId', ...fields[body.action],
    ...(body.action === 'fuel' && Object.hasOwn(body, 'km') ? ['km'] : [])].sort();
  if (Object.keys(body).sort().join(',') !== keys.join(',') ||
      fields[body.action].includes('vehicleId') && (typeof body.vehicleId !== 'string' || /[^a-z0-9.]/.test(body.vehicleId) || !/^vehicle\.[1-9][0-9]{0,8}$/.test(body.vehicleId)) ||
      body.action === 'buy' && typeof body.kind !== 'string' ||
      body.action === 'assign' && (!Number.isInteger(body.slot) || body.slot < 1 || body.slot > 4) ||
      body.action === 'fuel' && Object.hasOwn(body, 'km') && (!Number.isFinite(body.km) || body.km <= 0 || body.km > 1000) ||
      body.action === 'report_use' && (!Number.isFinite(body.km) || body.km < 0 || body.km > 1000 ||
        !Number.isInteger(body.bumps) || body.bumps < 0 || body.bumps > 1000)) return error('bad_request', 400);
  return freezeData(Object.fromEntries(keys.map(key => [key, body[key]])));
});

export const validateRunningTable = Object.freeze((running, tables) => {
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const positive = value => Number.isFinite(value) && value > 0;
  const numbers = value => typeof value === 'number' ? positive(value)
    : !value || typeof value !== 'object' || Object.values(value).every(numbers);
  const rates = tables?.economy?.living?.fuelPerKm;
  if (!object(running) || !object(running.tankKm) || !object(running.fuelRateKind) || !object(running.speedKey) ||
      !Array.isArray(tables?.fleet?.rows) || !object(rates) || !numbers(running) ||
      !['version', 'wearPerKm', 'wearPerBump', 'bumpMinSpeedMs', 'repairPerPoint', 'weakBelow', 'stallBelow',
        'speedSlack', 'firstReportWindowS', 'maxReportWindowS', 'maxReportKm', 'maxReportBumps'].every(key => positive(running[key])) ||
      !Object.values(running.tankKm).every(positive) ||
      !Object.values(running.fuelRateKind).every(key => typeof key === 'string' && Object.hasOwn(rates, key) && positive(rates[key])) ||
      !Object.values(running.speedKey).every(key => typeof key === 'string' && Object.hasOwn(SPEED, key) && positive(SPEED[key])) ||
      !positive(tables.economy.living.repair?.[1]) || running.weakBelow <= running.stallBelow ||
      !tables.fleet.rows.every(row => object(row) && typeof row.id === 'string' &&
        ['tankKm', 'fuelRateKind', 'speedKey'].every(key => Object.hasOwn(running[key], row.id)))) {
    return freezeData({ok: false, code: 'invalid_running_table'});
  }
  return true;
});

export const vehicleRunning = Object.freeze((v, tables) => {
  const {tankKm: tanks, weakBelow, stallBelow} = tables.running;
  const tankKm = tanks[v.kind], rangeKm = Math.max(0, v.fuel), condition = v.condition;
  return freezeData({tankKm, rangeKm, fuelPct: Math.min(100, rangeKm / tankKm * 100), condition,
    weak: condition < weakBelow, stalled: condition < stallBelow || v.fuel <= 0});
});

export const applyVehicleUse = Object.freeze((v, {km, bumps}, tables) => {
  const carry = (v.wearCarry ?? 0) + km * tables.running.wearPerKm + bumps * tables.running.wearPerBump;
  const condition = Math.max(0, v.condition - Math.floor(carry));
  return freezeData({vehicle: {...v, fuel: Math.max(0, v.fuel - km), condition,
    wearCarry: condition === 0 ? 0 : carry - Math.floor(carry),
    odometerM: (v.odometerM ?? 0) + Math.round(km * 1000)}, accepted: {km, bumps}});
});

export const fuelQuote = Object.freeze((v, km, tables) => {
  const missing = Math.max(0, tables.running.tankKm[v.kind] - v.fuel);
  const buy = km === undefined ? missing : Math.min(km, missing);
  return freezeData({km: buy, amount: Math.ceil(buy * tables.economy.living.fuelPerKm[tables.running.fuelRateKind[v.kind]])});
});

export const repairQuote = Object.freeze((v, s, tables, at) => {
  const points = 100 - v.condition;
  const free = v.condition < tables.running.stallBelow && (s.freeRepairDay ?? null) !== vnDay(at);
  return freezeData({points, amount: free ? 0 : Math.min(tables.economy.living.repair[1],
    Math.ceil(points * tables.running.repairPerPoint)), free});
});

const vehicleDefaults = v => ({...v, odometerM: v.odometerM ?? 0, wearCarry: v.wearCarry ?? 0, usedAt: v.usedAt ?? null});

// The caller supplies persisted, trusted job rows, never a client rank claim.
export const transportLicenceLevel = Object.freeze((jobs, table) => Math.max(0, ...jobs
  .filter(row => table.rows.some(job => job.group === 'transport' && job.id === (LEGACY_MAPS.jobs[row.job_id] ?? row.job_id)))
  .map(row => integer(row.level) ? row.level : 0)));

export const initialFleet = Object.freeze(at => freezeData({
  licensedAt: null, level: 1, nextVehicleId: 1, revision: 0, vehicles: [],
  till: 0, earnedDay: vnDay(at), earnedPassive: 0, accruedAt: at, remainder: 0, freeRepairDay: null,
}));
const capacity = (s, tables) => passiveCap(tables, {
  shopLevel: 1, shops: [], fleet: s.vehicles.map(v => ({kind: v.kind, npcDriver: v.driverUntil !== null, active: v.slot !== null})),
}, s.earnedDay);

// Fleet rates are the authored NET passive amounts. A hire prepays one real
// running day at driverWage; its expiry is an accrual boundary, also offline.
// Integer remainder makes repeated reads equivalent to one long read.
export const accrueFleet = Object.freeze((input, tables, now) => {
  const s = structuredClone(input);
  s.freeRepairDay ??= null;
  s.vehicles = s.vehicles.map(vehicleDefaults);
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
  slots: tables.fleet.slots[s.level - 1], revision: s.revision,
  vehicles: s.vehicles.map(v => ({...vehicleDefaults(v), ...(tables.running ? {range: vehicleRunning(v, tables)} : {})})),
  till: s.till, earnedDay: s.earnedDay, earnedPassive: s.earnedPassive,
  passiveCap: capacity(s, tables), balance, transportLevel, licenceEligible: transportLevel >= 10,
  catalog: tables.fleet.rows, licencePrice: tables.fleet.licencePrice,
  driverWage: tables.fleet.driverWage, tiers: tierRules,
  nextSlots: tables.fleet.slots[s.level] ?? null,
  running: tables.running ? {tankKm: tables.running.tankKm, weakBelow: tables.running.weakBelow, stallBelow: tables.running.stallBelow} : null,
}));

export const applyFleet = Object.freeze((input, body, {tables, now, transportLevel}) => {
  const intent = validateFleetIntent(body);
  if (intent.ok === false) return intent;
  if (['fuel', 'repair', 'report_use'].includes(intent.action) && !tables.running) return error('not_available', 501);
  if (tables.running && validateRunningTable(tables.running, tables) !== true) return error('invalid_running_table', 503);
  const s = structuredClone(accrueFleet(input, tables, now));
  const at = s.accruedAt;
  if (intent.action !== 'licence' && s.licensedAt === null) return error('licence_required', 403);
  const v = s.vehicles.find(v => v.id === intent.vehicleId);
  if (fields[intent.action].includes('vehicleId') && !v) return error('vehicle_not_owned', 403);
  let amount = 0, source = 'fleet_buy', vehicleId = intent.vehicleId ?? 'fleet', details = {};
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
      s.vehicles.push({id: vehicleId, kind: row.id, slot: null, tier: 0, condition: 100,
        fuel: tables.running ? tables.running.tankKm[row.id] : 0, driverUntil: null,
        odometerM: 0, wearCarry: 0, usedAt: null});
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
    case 'report_use': {
      if (v.driverUntil !== null) return error('driver_active');
      const running = tables.running;
      const windowS = Math.min(running.maxReportWindowS,
        Math.max(0, (at - (v.usedAt ?? at - running.firstReportWindowS * 1000)) / 1000));
      const maxKm = Math.min(running.maxReportKm, SPEED[running.speedKey[v.kind]] * running.speedSlack * windowS / 1000);
      const km = Math.round(Math.min(intent.km, maxKm) * 1000) / 1000 || 0;
      const bumps = Math.min(intent.bumps, running.maxReportBumps) || 0;
      Object.assign(v, applyVehicleUse(v, {km, bumps}, tables).vehicle);
      v.usedAt = at;
      details = {use: {km, bumps, clampedKm: km !== intent.km, clampedBumps: bumps !== intent.bumps}};
      break;
    }
    case 'fuel': {
      if (tables.running.tankKm[v.kind] - v.fuel <= 0) return error('tank_full');
      const quote = fuelQuote(v, intent.km, tables);
      if (quote.amount === 0) return error('tank_full');
      v.fuel += quote.km; amount = -quote.amount;
      details = {fuel: quote};
      break;
    }
    case 'repair': {
      if (100 - v.condition <= 0) return error('not_damaged');
      const quote = repairQuote(v, s, tables, at);
      v.condition = 100; v.wearCarry = 0;
      if (quote.free) s.freeRepairDay = vnDay(at);
      amount = quote.free ? 0 : -quote.amount;
      details = {repair: quote};
      break;
    }
  }
  // Configuration changes must not turn fractional past work into new-rate
  // income. Collection keeps the fraction and earned counter intact.
  if (intent.action !== 'collect') s.remainder = 0;
  s.revision++;
  return freezeData({ok: true, state: s, amount, source, vehicleId, ...details});
});
