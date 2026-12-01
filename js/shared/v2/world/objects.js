import { freezeData, ruleError, ruleFunction } from '../econ.js';
import { validNow, frozenCopy, insideBox } from './geo.js';
import { busStateAt, ferryDockedAt } from './schedule.js';

const kinds = Object.freeze({ bus: 'bus_stop', ferry: 'ferry', tea: 'tea_stall', vending: 'vending', fuel: 'fuel', tap: 'public_tap' });
const itemFor = Object.freeze({ bus: 'bus', ferry: 'ferry', tea: 'tea', tap: 'water' });
const required = Object.freeze({ bus: ['routeId', 'busIndex'], ferry: ['pier'], tea: [], vending: ['itemId'], fuel: ['vehicleClass', 'km'], tap: [] });
const optional = Object.freeze({ bus: [], ferry: [], tea: ['itemId'], vending: [], fuel: [], tap: ['itemId'] });
const plain = value => value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const objectFor = (tables, kind, id) => typeof id === 'string' && tables?.objects?.positions?.find(o => o.id === id && o.kind === kinds[kind]);
const money = n => Number.isSafeInteger(n) && n >= 0;

export const worldObjects = ruleFunction(tables => Array.isArray(tables?.objects?.positions)
  ? frozenCopy(tables.objects.positions) : ruleError('invalid_objects'));

/** Stable source order resolves nearest-seed ties. No spawn/landmark aliasing. */
export const zoneOf = ruleFunction((tables, x, z) => {
  const geo = tables?.transit_geo;
  if (!Number.isFinite(x) || !Number.isFinite(z)) return ruleError('invalid_position');
  if (!Number.isFinite(geo?.playRadiusM) || geo.playRadiusM <= 0 || !Array.isArray(geo.zones)) return ruleError('invalid_zones');
  if (Math.hypot(x, z) > geo.playRadiusM) return null;
  let zone = null, best = Infinity;
  for (const row of geo.zones) {
    if (!/^K[1-8]$/.test(row?.id) || !Array.isArray(row.seeds) || !row.seeds.length) return ruleError('invalid_zones');
    for (const seed of row.seeds) {
      if (!Array.isArray(seed) || !seed.slice(0, 2).every(Number.isFinite) || seed.length < 2) return ruleError('invalid_zones');
      const d = Math.hypot(x - seed[0], z - seed[1]);
      if (d < best) { best = d; zone = row.id; }
    }
  }
  return zone;
});

export const quote = ruleFunction((tables, kind, options = {}) => {
  if (typeof kind !== 'string' || !Object.hasOwn(kinds, kind) || !plain(options) || Reflect.ownKeys(options).some(k => !['objectId', 'itemId'].includes(k))) return ruleError('invalid_quote');
  const object = objectFor(tables, kind, options.objectId);
  if (!object) return ruleError('unknown_object');
  if (kind === 'fuel') return freezeData({ ok: false, code: 'fuel_delegated', owner: 'G9' });
  let price, source, itemId = itemFor[kind];
  if (kind === 'vending') {
    const item = tables?.world_v2?.vending?.find(i => i.id === options.itemId);
    if (!item) return ruleError('invalid_item');
    price = item.price; source = 'v2_vending'; itemId = item.id;
  } else {
    if (options.itemId !== undefined && options.itemId !== itemId) return ruleError('invalid_item');
    if (kind === 'bus') {
      const routes = tables?.transit?.routes?.filter(r => r.stops?.includes(object.id));
      if (!routes?.length || routes.some(r => r.fare !== routes[0].fare)) return ruleError('invalid_bus_fare');
      price = routes[0].fare; source = 'v2_bus_fare';
    } else if (kind === 'ferry') { price = tables?.transit?.ferry?.fare; source = 'v2_ferry_fare'; }
    else { price = tables?.objects?.rows?.find(r => r.id === kinds[kind])?.price; source = kind === 'tea' ? 'v2_tea' : 'v2_tap'; }
  }
  if (!money(price)) return ruleError('invalid_price');
  return freezeData({ ok: true, price, source, itemId });
});

/** Common HTTP/solo intent boundary. Replay/auth/freshness/ownership/transactions
 * belong to the adapter; this function receives its trusted accepted actor.
 */
export const purchaseEligibility = ruleFunction((tables, request, actor, nowMs) => {
  if (!validNow(nowMs)) return ruleError('invalid_time');
  if (!plain(request) || typeof request.kind !== 'string' || !Object.hasOwn(kinds, request.kind)) return ruleError('invalid_request');
  const { kind, objectId } = request;
  const keys = ['kind', 'objectId', 'reqId', ...required[kind]], allowed = [...keys, ...optional[kind]];
  if (Reflect.ownKeys(request).some(k => !allowed.includes(k)) || keys.some(k => !Object.hasOwn(request, k)) || typeof request.reqId !== 'string' || !/^[a-z0-9_-]{8,80}$/.test(request.reqId)) return ruleError('invalid_request');
  const object = objectFor(tables, kind, objectId);
  if (!object) return ruleError('unknown_object');
  const key = `w15:${kind}:${objectId}:${request.reqId}`;
  if (key.length > 128 || !/^[a-z0-9_.:-]+$/.test(key)) return ruleError('invalid_request_key');
  if (!plain(actor) || !Number.isFinite(actor.x) || !Number.isFinite(actor.z) || !Number.isFinite(tables?.transit_geo?.playRadiusM) || Math.hypot(actor.x, actor.z) > tables.transit_geo.playRadiusM) return ruleError('invalid_actor');
  if (kind === 'bus') {
    const route = tables?.transit?.routes?.find(r => r.id === request.routeId);
    if (typeof request.routeId !== 'string' || !route?.stops?.includes(objectId)) return ruleError('invalid_route');
    const state = busStateAt(tables, request.routeId, request.busIndex, nowMs);
    if (state.ok === false) return state;
    const stop = tables?.transit_geo?.stops?.find(s => s.id === objectId);
    if (!stop?.stopZone) return ruleError('invalid_stop_geometry');
    if (!insideBox(stop.stopZone, actor.x, actor.z)) return ruleError('outside_stop');
    if (state.phase !== 'dwell' || state.stopId !== objectId) return ruleError('bus_not_docked');
  } else if (kind === 'ferry') {
    if (!['south', 'north'].includes(request.pier)) return ruleError('invalid_pier');
    const deck = tables?.transit_geo?.ferry?.[request.pier]?.pontoon;
    if (!deck) return ruleError('invalid_pier_geometry');
    if (!insideBox(deck, actor.x, actor.z)) return ruleError('outside_pontoon');
    const state = ferryDockedAt(tables, request.pier, nowMs);
    if (state?.ok === false) return state;
    if (!state) return ruleError('ferry_not_docked');
  } else {
    if (kind === 'fuel') {
      const classes = tables?.world_v2?.fuel?.classMap;
      if (typeof request.vehicleClass !== 'string' || !classes || !Object.hasOwn(classes, request.vehicleClass)) return ruleError('invalid_vehicle_class');
      if (request.vehicleClass !== actor.vehicleClass) return ruleError('vehicle_class_mismatch');
      if (request.vehicleClass === 'container_tractor' || classes[request.vehicleClass] === null) return ruleError('fuel_exempt');
      if (!Number.isFinite(request.km) || request.km <= 0 || request.km > Number.MAX_SAFE_INTEGER) return ruleError('invalid_km');
    }
    const socket = tables?.transit_geo?.objects?.find(o => o.id === objectId)?.interaction;
    if (!socket || ![socket.x, socket.z, socket.radiusM].every(Number.isFinite) || socket.radiusM < 0) return ruleError('invalid_object_geometry');
    if (kind === 'fuel' && Math.hypot(actor.x - object.x, actor.z - object.z) > 8) return ruleError('too_far');
    if (Math.hypot(actor.x - socket.x, actor.z - socket.z) > socket.radiusM) return ruleError('too_far');
  }
  // Validate the item/price only after exact kind/id/class/index/km validation.
  if (kind !== 'fuel') {
    const result = quote(tables, kind, { objectId, itemId: request.itemId });
    if (result.ok === false) return result;
  }
  return freezeData({ ok: true, objectId });
});
