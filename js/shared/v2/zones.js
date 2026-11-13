import { freezeData, ruleError, ruleFunction } from './econ.js';

export const CORE_ZONES = freezeData([
  { id: 'K1', key: 'k1' },
  { id: 'K2', key: 'k2' },
  { id: 'K3', key: 'k3' },
  { id: 'K4', key: 'k4' },
  { id: 'K5', key: 'k5' },
  { id: 'K6', key: 'k6' },
  { id: 'K7', key: 'k7' },
  { id: 'K8', key: 'k8' },
]);
export const RING_KEYS = freezeData(['ring_a', 'ring_b']);

const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const keysExactly = (value, keys) => plain(value) && Reflect.ownKeys(value).length === keys.length
  && keys.every(key => Object.hasOwn(value, key));
const matches = (pattern, value) => typeof value === 'string' && pattern.exec(value)?.[0] === value;
const slug = value => matches(/^[a-z][a-z0-9_]*$/, value);
const text = value => typeof value === 'string' && value.trim().length > 0;
const coreById = id => CORE_ZONES.find(row => row.id === id);
const coreByKey = key => CORE_ZONES.find(row => row.key === key);
const extById = (id, ext) => Array.isArray(ext) ? ext.find(row => row?.id === id) : undefined;
const extByKey = (key, ext) => Array.isArray(ext) ? ext.find(row => row?.key === key) : undefined;

// Validate the entire table before filtering, including disabled rows. Copy only
// data fields so freezing the result never freezes the caller's table.
export const extZones = ruleFunction((table, { doson = false } = {}) => {
  if (!keysExactly(table, ['version', 'owner', 'schema', 'rowOwners', 'zones'])
    || table.version !== 1 || table.owner !== 'G0'
    || !keysExactly(table.schema, ['zones']) || table.schema.zones !== 'array'
    || !keysExactly(table.rowOwners, ['zones']) || table.rowOwners.zones !== 'G0'
    || !Array.isArray(table.zones)) return ruleError('invalid_zones_ext');
  const ids = new Set(), keys = new Set();
  const enabled = [];
  for (const row of table.zones) {
    if (!keysExactly(row, ['id', 'key', 'name', 'flag', 'sub', 'lotZone', 'pos'])
      || !matches(/^[A-Z]{2,4}$/, row.id) || row.key !== row.id.toLowerCase()
      || coreByKey(row.key) || RING_KEYS.includes(row.key) || ids.has(row.id) || keys.has(row.key)
      || !keysExactly(row.name, ['vi', 'en']) || !text(row.name.vi) || !text(row.name.en)
      || !slug(row.flag) || !Array.isArray(row.sub)
      || new Set(row.sub).size !== row.sub.length
      || !Array.from(row.sub).every(sub => slug(sub) && sub.startsWith(row.key + '_'))
      || row.lotZone !== null && !slug(row.lotZone) || row.pos !== null) return ruleError('invalid_zones_ext');
    ids.add(row.id); keys.add(row.key);
    if (row.flag === 'doson' && doson === true) enabled.push({
      id: row.id, key: row.key, name: { vi: row.name.vi, en: row.name.en },
      flag: row.flag, sub: [...row.sub], lotZone: row.lotZone, pos: row.pos,
    });
  }
  return freezeData(enabled);
});

export const zoneKey = Object.freeze((id, ext = []) => typeof id === 'string'
  ? coreById(id)?.key ?? extById(id, ext)?.key ?? null : null);

export const zoneIdForKey = Object.freeze((key, ext = []) => typeof key === 'string'
  ? coreByKey(key)?.id ?? extByKey(key, ext)?.id ?? null : null);

export const validZoneId = Object.freeze((id, { ext = [] } = {}) => zoneKey(id, ext) !== null);

export const validZoneKey = Object.freeze((key, { ext = [], ring = false } = {}) =>
  zoneIdForKey(key, ext) !== null || ring === true && RING_KEYS.includes(key));

export const validStopId = Object.freeze((id, { ext = [], ring = false } = {}) => {
  if (typeof id !== 'string' || id.length > 80) return false;
  const match = /^stop\.([a-z][a-z0-9_]*)\.[a-z0-9_]+$/.exec(id);
  return match !== null && match[0] === id && validZoneKey(match[1], { ext, ring });
});

export const validPlaceZone = Object.freeze((place, { ext = [] } = {}) => {
  if (!plain(place) || !validZoneId(place.zone, { ext })) return false;
  if (place.sub === undefined) return true;
  const row = extById(place.zone, ext);
  return typeof place.sub === 'string' && Array.isArray(row?.sub) && row.sub.includes(place.sub);
});

export const lotZoneFor = Object.freeze((id, { ext = [] } = {}) => typeof id === 'string'
  ? coreById(id)?.key ?? extById(id, ext)?.lotZone ?? null : null);
