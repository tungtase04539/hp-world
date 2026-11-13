import { freezeData } from './econ.js';
import { validId } from './ids.js';

export const RING_LOTS_SCHEMA = 'hp.v2.ring-lots/1';
export const RING_LOTS_GEO_SCHEMA = 'hp.v2.ring-lots-geo/1';
const TILE = 450;
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && value.trim().length > 0;
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const has = (value, key) => Object.hasOwn(value, key);
const errorsResult = errors => freezeData({ ok: false, errors: errors.sort((a, b) =>
  a.index - b.index || compare(a.path, b.path) || compare(a.code, b.code)) });
const copyPos = pos => ({ x: pos.x, z: pos.z });
const copyDoor = door => ({ x: door.x, z: door.z, yaw: door.yaw });
const copyProvenance = provenance => ({ sourceId: provenance.sourceId, sourceRing: provenance.sourceRing, sourceIds: [...provenance.sourceIds] });
const copyRow = row => ({
  id: row.id, kind: row.kind, zone: row.zone, queueZone: row.queueZone, sector: row.sector,
  pos: copyPos(row.pos),
  ...(row.kind === 'front' ? { door: copyDoor(row.door), frontage: row.frontage } : { marketId: row.marketId }),
  ...(has(row, 'label') ? { label: { vi: row.label.vi, en: row.label.en } } : {}),
  provenance: copyProvenance(row.provenance),
});
const sorted = rows => [...rows].sort((a, b) => compare(a.id, b.id));

// Indices are input row indices; envelope/context errors use -1. Never freeze caller data.
export const validateRingLotBatch = Object.freeze((batch, ctx = {}) => {
  const errors = [];
  const add = (index, path, code) => errors.push({ index, path, code });
  const keys = (value, required, optional, index, path) => {
    if (!record(value)) { add(index, path, 'object_required'); return false; }
    for (const key of required) if (!has(value, key)) add(index, path ? path + '.' + key : key, 'missing_key');
    for (const key of Object.keys(value).sort(compare)) if (!required.includes(key) && !optional.includes(key)) add(index, path ? path + '.' + key : key, 'extra_key');
    return true;
  };
  if (!record(ctx)) { add(-1, 'ctx', 'object_required'); ctx = {}; }
  const sectorMap = new Map(), existing = new Set(), owned = new Set();
  if (ctx.sectors !== undefined && !Array.isArray(ctx.sectors)) add(-1, 'ctx.sectors', 'invalid_context');
  for (const sector of Array.isArray(ctx.sectors) ? ctx.sectors : []) {
    if (!record(sector) || !Number.isSafeInteger(sector.x) || !Number.isSafeInteger(sector.z) ||
      sector.key !== sector.x + ',' + sector.z || !['A', 'B'].includes(sector.ring) || sectorMap.has(sector.key)) {
      add(-1, 'ctx.sectors', 'invalid_context');
    } else sectorMap.set(sector.key, sector);
  }
  if (ctx.ownedKeys !== undefined && !Array.isArray(ctx.ownedKeys) && !(ctx.ownedKeys instanceof Set)) add(-1, 'ctx.ownedKeys', 'invalid_context');
  for (const key of Array.isArray(ctx.ownedKeys) || ctx.ownedKeys instanceof Set ? ctx.ownedKeys : []) {
    if (typeof key !== 'string' || !/^-?(?:0|[1-9][0-9]*),-?(?:0|[1-9][0-9]*)$/.test(key)) add(-1, 'ctx.ownedKeys', 'invalid_context');
    else owned.add(key);
  }
  if (ctx.existingLots !== undefined && !Array.isArray(ctx.existingLots)) add(-1, 'ctx.existingLots', 'invalid_context');
  for (const lot of Array.isArray(ctx.existingLots) ? ctx.existingLots : []) {
    if (!record(lot) || typeof lot.id !== 'string') add(-1, 'ctx.existingLots', 'invalid_context');
    else existing.add(lot.id);
  }
  const withPoi = ctx.poi !== undefined;
  const poiValid = record(ctx.poi) && Array.isArray(ctx.poi.fronts) && Array.isArray(ctx.poi.markets) &&
    [...ctx.poi.fronts, ...ctx.poi.markets].every(row => record(row) && typeof row.id === 'string');
  if (withPoi && !poiValid) add(-1, 'ctx.poi', 'invalid_context');
  const fronts = new Map(poiValid ? ctx.poi.fronts.map(row => [row.id, row]) : []);
  const markets = new Map(poiValid ? ctx.poi.markets.map(row => [row.id, row]) : []);
  if (ctx.brandHits !== undefined && typeof ctx.brandHits !== 'function') add(-1, 'ctx.brandHits', 'invalid_context');

  if (!keys(batch, ['schema', 'owner', 'source', 'rows'], [], -1, '')) return errorsResult(errors);
  if (batch.schema !== RING_LOTS_SCHEMA) add(-1, 'schema', 'schema');
  if (!['R1', 'R2'].includes(batch.owner)) add(-1, 'owner', 'owner');
  if (keys(batch.source, ['poiSchema', 'poiSha256', 'placementSha256', 'generator'], [], -1, 'source')) {
    const source = batch.source;
    if (source.poiSchema !== 'hp.ring.poi/1') add(-1, 'source.poiSchema', 'source_schema');
    for (const key of ['poiSha256', 'placementSha256']) if (!(key === 'placementSha256' && source[key] === null) &&
      !(typeof source[key] === 'string' && /^[0-9a-fA-F]{64}$/.test(source[key]))) add(-1, 'source.' + key, 'sha256');
    if (typeof source.generator !== 'string' || !/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(source.generator) ||
      source.generator.split('/').some(part => part === '.' || part === '..')) add(-1, 'source.generator', 'generator_path');
  }
  if (!Array.isArray(batch.rows)) { add(-1, 'rows', 'array_required'); return errorsResult(errors); }
  const seen = new Set();
  for (let index = 0; index < batch.rows.length; index++) {
    const row = batch.rows[index], path = 'rows[' + index + ']';
    const front = row?.kind === 'front', stall = row?.kind === 'stall';
    if (!keys(row, ['id', 'kind', 'zone', 'queueZone', 'sector', 'pos', 'provenance',
      ...(front ? ['door', 'frontage'] : stall ? ['marketId'] : [])], ['label'], index, path)) continue;
    if (!validId('lot', row.id)) add(index, path + '.id', 'lot_id');
    else if (['ring_a', 'ring_b'].includes(row.zone) && !row.id.startsWith('lot.' + row.zone + '.')) add(index, path + '.id', 'id_zone');
    if (typeof row.id === 'string') {
      if (seen.has(row.id)) add(index, path + '.id', 'duplicate_id');
      seen.add(row.id);
      if (existing.has(row.id)) add(index, path + '.id', 'duplicate_existing');
    }
    if (!front && !stall) add(index, path + '.kind', 'kind');
    if (!['ring_a', 'ring_b'].includes(row.zone)) add(index, path + '.zone', 'zone');
    if (typeof row.queueZone !== 'string' || !/^ring_[ab](?:\.[a-z0-9_]+)?$/.test(row.queueZone) ||
      !(row.queueZone === row.zone || row.queueZone.startsWith(row.zone + '.'))) add(index, path + '.queueZone', 'queue_zone');
    const sectorKey = typeof row.sector === 'string' && /^-?(?:0|[1-9][0-9]*),-?(?:0|[1-9][0-9]*)$/.test(row.sector);
    if (!sectorKey) add(index, path + '.sector', 'sector_key');
    const sector = sectorMap.get(row.sector);
    if (!sector) add(index, path + '.sector', 'unknown_sector');
    if (batch.owner === 'R2' && row.zone !== 'ring_b' ||
      batch.owner === 'R1' && row.zone === 'ring_b' && !owned.has(row.sector)) add(index, path + '.zone', 'owner_zone');

    const position = keys(row.pos, ['x', 'z'], [], index, path + '.pos');
    if (position) {
      for (const axis of ['x', 'z']) if (!Number.isFinite(row.pos[axis])) add(index, path + '.pos.' + axis, 'finite_number');
      if (sector && Number.isFinite(row.pos.x) && Number.isFinite(row.pos.z) &&
        !(row.pos.x >= sector.x * TILE && row.pos.x < (sector.x + 1) * TILE &&
          row.pos.z >= sector.z * TILE && row.pos.z < (sector.z + 1) * TILE)) add(index, path + '.pos', 'position_tile');
    }
    if (front) {
      if (keys(row.door, ['x', 'z', 'yaw'], [], index, path + '.door')) {
        for (const axis of ['x', 'z', 'yaw']) if (!Number.isFinite(row.door[axis])) add(index, path + '.door.' + axis, 'finite_number');
        if (position && [row.pos.x, row.pos.z, row.door.x, row.door.z].every(Number.isFinite) &&
          Math.hypot(row.door.x - row.pos.x, row.door.z - row.pos.z) > TILE * Math.SQRT2 / 2) add(index, path + '.door', 'door_distance');
      }
      if (!Number.isFinite(row.frontage) || row.frontage <= 0) add(index, path + '.frontage', 'frontage');
    }
    if (stall && !(typeof row.marketId === 'string' && /^market:[0-9a-f]{12}$/.test(row.marketId))) add(index, path + '.marketId', 'market_id');

    const provenance = keys(row.provenance, ['sourceId', 'sourceRing', 'sourceIds'], [], index, path + '.provenance');
    let source;
    if (provenance) {
      const value = row.provenance;
      const sourceId = typeof value.sourceId === 'string' &&
        (front ? /^front:[0-9a-f]{12}$/ : stall ? /^market:[0-9a-f]{12}$/ : /^(?:front|market):[0-9a-f]{12}$/).test(value.sourceId);
      if (!sourceId) add(index, path + '.provenance.sourceId', 'source_id');
      if (!['A', 'B'].includes(value.sourceRing)) add(index, path + '.provenance.sourceRing', 'source_ring');
      else {
        if (row.zone !== 'ring_' + value.sourceRing.toLowerCase()) add(index, path + '.zone', 'zone_ring');
        if (sector && sector.ring !== value.sourceRing) add(index, path + '.provenance.sourceRing', 'sector_ring');
      }
      if (!Array.isArray(value.sourceIds) || value.sourceIds.length === 0 || !Array.from(value.sourceIds).every(text)) add(index, path + '.provenance.sourceIds', 'source_ids');
      if (stall && value.sourceId !== row.marketId) add(index, path + '.marketId', 'market_source');
      if (withPoi && poiValid && sourceId && (front || stall)) {
        source = (front ? fronts : markets).get(front ? value.sourceId : row.marketId);
        if (!source) add(index, front ? path + '.provenance.sourceId' : path + '.marketId', 'unknown_source');
        else {
          if (source.sector !== row.sector) add(index, path + '.sector', 'source_sector');
          if (source.ring !== value.sourceRing) add(index, path + '.provenance.sourceRing', 'source_ring_mismatch');
        }
      }
    }
    if (has(row, 'label')) {
      if (keys(row.label, ['vi', 'en'], [], index, path + '.label')) {
        if (!stall || source && (!text(source.name) || row.label.vi !== source.name)) add(index, path + '.label', 'market_label');
        for (const language of ['vi', 'en']) {
          const label = row.label[language], labelPath = path + '.label.' + language;
          if (!text(label)) add(index, labelPath, 'label');
          else if (typeof ctx.brandHits === 'function') {
            try {
              const hits = ctx.brandHits(label);
              if (!Array.isArray(hits)) add(index, labelPath, 'brand_check');
              else if (hits.length) add(index, labelPath, 'brand_label');
            } catch { add(index, labelPath, 'brand_check'); }
          }
        }
      }
    }
  }
  return errors.length ? errorsResult(errors) : freezeData({ ok: true, rows: batch.rows.map(copyRow) });
});

// Projections accept validated rows. They allocate every nested object they return.
export const toShopLots = Object.freeze(rows => freezeData(sorted(rows).map(row => ({ id: row.id, kind: row.kind, zone: row.zone }))));
export const toLotsGeo = Object.freeze(rows => freezeData({ schema: RING_LOTS_GEO_SCHEMA, rows: sorted(rows).map(row => ({
  id: row.id, sector: row.sector, pos: copyPos(row.pos), ...(row.door ? { door: copyDoor(row.door) } : {}),
  queueZone: row.queueZone, provenance: copyProvenance(row.provenance),
})) }));

export const mergeRingLotBatches = Object.freeze((batches, ctx = {}) => {
  if (!Array.isArray(batches)) return errorsResult([{ index: -1, path: 'batches', code: 'array_required' }]);
  const errors = [], rows = [], ids = new Map(), sources = new Map(), sectors = new Map();
  let offset = 0;
  for (let batchIndex = 0; batchIndex < batches.length; batchIndex++) {
    const batch = batches[batchIndex], prefix = 'batches[' + batchIndex + ']';
    const result = validateRingLotBatch(batch, ctx);
    if (!result.ok) for (const error of result.errors) errors.push({
      index: error.index < 0 ? -1 : offset + error.index,
      path: prefix + (error.path ? '.' + error.path : ''), code: error.code,
    });
    else rows.push(...result.rows);
    const inputRows = Array.isArray(batch?.rows) ? batch.rows : [];
    for (let index = 0; index < inputRows.length; index++) {
      const row = inputRows[index], path = prefix + '.rows[' + index + ']';
      const add = (field, code) => errors.push({ index: offset + index, path: path + '.' + field, code });
      if (!record(row)) continue;
      if (typeof row.id === 'string') {
        if (ids.has(row.id) && ids.get(row.id) !== batchIndex) add('id', 'duplicate_id');
        else ids.set(row.id, batchIndex);
      }
      const sourceId = row.provenance?.sourceId;
      if (typeof sourceId === 'string') {
        if (sources.has(sourceId) && sources.get(sourceId) !== batchIndex) add('provenance.sourceId', 'duplicate_source');
        else sources.set(sourceId, batchIndex);
      }
      if (typeof row.sector === 'string' && ['R1', 'R2'].includes(batch.owner)) {
        if (sectors.has(row.sector) && sectors.get(row.sector) !== batch.owner) add('sector', 'owner_conflict');
        else sectors.set(row.sector, batch.owner);
      }
    }
    offset += inputRows.length;
  }
  return errors.length ? errorsResult(errors) : freezeData({ ok: true, rows: sorted(rows) });
});

export const ringLotCounts = Object.freeze(rows => {
  const counts = {};
  for (const row of sorted(rows)) {
    counts[row.queueZone] ??= { front: 0, stall: 0 };
    counts[row.queueZone][row.kind]++;
  }
  return freezeData(Object.fromEntries(Object.keys(counts).sort(compare).map(zone => [zone, counts[zone]])));
});
