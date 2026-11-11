import { freezeData } from '../econ.js';
import { gameTime, gameHourFloat } from '../clock.js';
import { npcStateAt } from '../npc_schedule.js';

export const VENDOR_POLICY_VERSION = 'npc-vendor/1';
const plain = value => value && typeof value === 'object' && !Array.isArray(value) &&
  [Object.prototype, null].includes(Object.getPrototypeOf(value));
const exactKeys = (value, keys) => plain(value) && Reflect.ownKeys(value).length === keys.length &&
  keys.every(key => Object.hasOwn(value, key));
const canonical = id => typeof id === 'string' && /^npc\.n[0-9]{2}_[a-z0-9_]+$/.exec(id)?.[0] === id;

/** Explicit authored roles only. Distance and rain never select an operator. */
export function validateVendorMap(map, data = {}) {
  const { records, anchors, objects } = data ?? {};
  const errors = [];
  if (!exactKeys(map, ['version', 'schema', 'rows']) || map.version !== 1 ||
      map.schema !== 'npc-vendor-map/1' || !Array.isArray(map.rows)) {
    return freezeData({ ok: false, errors: ['invalid_vendor_map'] });
  }
  if (!Array.isArray(records) || !Array.isArray(objects?.positions) || !plain(anchors?.points) || !plain(anchors?.npcs)) {
    return freezeData({ ok: false, errors: ['invalid_vendor_data'] });
  }
  let previous;
  for (const [i, row] of map.rows.entries()) {
    if (!exactKeys(row, ['objectId', 'npcId', 'workAnchor']) || typeof row.objectId !== 'string' ||
        !row.objectId || !canonical(row.npcId) || typeof row.workAnchor !== 'string') {
      errors.push(`invalid_vendor_row:${i}`);
      continue;
    }
    if (previous !== undefined && row.objectId <= previous) errors.push(`vendor_order:${i}`);
    previous = row.objectId;
    const matches = records.filter(r => r?.id === row.npcId), record = matches[0];
    if (matches.length !== 1) errors.push(`vendor_npc:${i}`);
    const targets = objects.positions.filter(o => o?.id === row.objectId);
    if (targets.length !== 1 || !['tea_stall', 'vending'].includes(targets[0]?.kind)) errors.push(`vendor_object:${i}`);
    const point = Object.hasOwn(anchors.points, row.workAnchor) && anchors.points[row.workAnchor];
    const blocks = anchors.npcs[row.npcId]?.blocks;
    if (!point || ![point.x, point.z, point.face].every(Number.isFinite) ||
        !Array.isArray(record?.schedule) || !record.schedule.some((block, j) => block?.activity === 'work' &&
          Number.isFinite(block.from) && Number.isFinite(block.to) && block.from >= 0 && block.from < block.to && block.to <= 24 &&
          blocks?.[j]?.dry === row.workAnchor)) errors.push(`vendor_work_anchor:${i}`);
  }
  return freezeData({ ok: errors.length === 0, errors });
}

/** Validate once and retain a private immutable snapshot, with no global cache. */
export function createVendorLookup(data) {
  try {
    if (!validateVendorMap(data?.vendorMap, data ?? {}).ok) return Object.freeze(() => null);
    const snapshot = freezeData(structuredClone(data));
    const rows = new Map(snapshot.vendorMap.rows.map(row => [row.objectId, row]));
    const records = new Map(snapshot.records.map(record => [record.id, record]));
    return Object.freeze((objectId, gameMs) => {
      const row = rows.get(objectId);
      if (!row || !Number.isFinite(gameMs)) return null;
      const time = { ...gameTime(gameMs), hourFloat: gameHourFloat(gameMs) };
      const state = npcStateAt(records.get(row.npcId), snapshot.anchors, snapshot.paths, time, { raining: false });
      return state.atWork && !state.moving && state.anchorId === row.workAnchor ? row.npcId : null;
    });
  } catch { return Object.freeze(() => null); }
}

/** gameMs is an epoch instant in milliseconds, not elapsed game-hour time. */
export function vendorOf(objectId, gameMs, data) {
  return createVendorLookup(data)(objectId, gameMs);
}
