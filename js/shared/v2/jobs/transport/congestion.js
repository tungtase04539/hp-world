import {freezeData, ruleFunction} from '../../econ.js';
import {streetEventsAt} from '../../world/street.js';
import {zoneOf} from '../../world/objects.js';

// Owner-tunable proposal; event content supplies the occurrence and title.
export const TAXI_CONGESTION = Object.freeze({overspeedKmh: 25});
const record = value => value !== null && typeof value === 'object' &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const exact = (value, required, optional = []) => record(value) && required.every(key => Object.hasOwn(value, key)) &&
  Reflect.ownKeys(value).every(key => required.includes(key) || optional.includes(key));
const text = value => typeof value === 'string' && value.trim().length > 0;

export const congestionValid = Object.freeze(value => {
  try {
    return exact(value, ['eventId', 'typeId', 'zone', 'overspeedKmh', 'label'], ['etaMul']) &&
      text(value.eventId) && text(value.typeId) && typeof value.zone === 'string' && /^K[1-8]$/.test(value.zone) &&
      Number.isFinite(value.overspeedKmh) && value.overspeedKmh > 0 && value.overspeedKmh < 200 &&
      exact(value.label, ['vi', 'en']) && ['vi', 'en'].every(lang => text(value.label[lang]) && value.label[lang].length <= 80) &&
      (!Object.hasOwn(value, 'etaMul') || Number.isFinite(value.etaMul) && value.etaMul >= 1 && value.etaMul <= 4);
  } catch { return false; }
});

export const taxiCongestionAt = ruleFunction((tables, position, atMs) => {
  try {
    if (!tables?.events || !tables.world_v2 || !tables.transit_geo ||
        !Number.isFinite(position?.x) || !Number.isFinite(position?.z)) return null;
    const zone = zoneOf(tables, position.x, position.z);
    if (typeof zone !== 'string') return null;
    const active = streetEventsAt(tables, zone, atMs);
    if (!Array.isArray(active)) return null;
    const occurrence = [...active].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
      .find(event => tables.events.rows.find(row => row.id === event.type)?.effects.taxiDelay === true);
    if (!occurrence) return null;
    const row = tables.events.rows.find(row => row.id === occurrence.type);
    const value = {eventId: occurrence.id, typeId: occurrence.type, zone, overspeedKmh: TAXI_CONGESTION.overspeedKmh,
      label: {vi: row.title.vi, en: row.title.en}};
    return congestionValid(value) ? freezeData(value) : null;
  } catch { return null; }
});

const copies = new WeakMap();
export const congestionTable = Object.freeze((table, task) => {
  if (!congestionValid(task?.congestion) || !record(table) || !record(table.defaults)) return table;
  let limits = copies.get(table);
  if (!limits) copies.set(table, limits = new Map());
  const limit = task.congestion.overspeedKmh;
  if (!limits.has(limit)) limits.set(limit, Object.freeze({...table,
    defaults: Object.freeze({...table.defaults, taxiOverspeedKmh: limit})}));
  return limits.get(limit);
});
