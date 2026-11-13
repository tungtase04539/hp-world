import { freezeData, ruleError } from '../econ.js';
import { RING_KEYS } from '../zones.js';
import { frozenCopy } from './geo.js';

export const DESTINATIONS_SCHEMA = 'hp.v2.destinations/1';
export const DEST_KINDS = freezeData([
  'airport', 'bus_station', 'hospital', 'industrial', 'market', 'pier', 'port', 'university',
  'beach', 'lighthouse',
]);

const areas = Object.freeze([...RING_KEYS, 'ds']);
const owners = Object.freeze(['R1', 'R2', 'M2']);
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const text = value => typeof value === 'string' && value.trim().length > 0;
const point = value => plain(value) && Number.isFinite(value.x) && Number.isFinite(value.z);
const positive = value => Number.isFinite(value) && value > 0;
const matches = (pattern, value) => typeof value === 'string' && pattern.exec(value)?.[0] === value;
const repoPath = value => matches(/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/, value)
  && !value.split('/').some(part => part === '.' || part === '..');
const idSet = value => (Array.isArray(value) || value instanceof Set)
  && Array.from(value).every(text) ? new Set(value) : null;
const result = (errors, rows) => errors.length ? freezeData({ ok: false, errors })
  : freezeData({ ok: true, rows: frozenCopy(rows) });

// JSON paths are absolute within a batch; envelope/context errors use index -1.
const record = (value, keys, index, path, code, add) => {
  if (!plain(value)) { add(index, path, code); return false; }
  for (const key of Reflect.ownKeys(value).map(String).sort()) {
    if (!keys.includes(key)) add(index, path ? `${path}.${key}` : key, 'extra_key');
  }
  for (const key of keys) {
    if (!Object.hasOwn(value, key)) add(index, path ? `${path}.${key}` : key, 'missing_key');
  }
  return true;
};

/** Offline receiving boundary. All tables and policy ports are caller supplied. */
export const validateDestinationBatch = Object.freeze((batch, ctx = {}) => {
  const errors = [], add = (index, path, code) => errors.push({ index, path, code });
  if (!record(batch, ['schema', 'owner', 'area', 'source', 'rows'], -1, '', 'invalid_batch', add)) return result(errors);
  if (batch.schema !== DESTINATIONS_SCHEMA) add(-1, 'schema', 'invalid_schema');
  if (!owners.includes(batch.owner)) add(-1, 'owner', 'invalid_owner');
  if (!areas.includes(batch.area)) add(-1, 'area', 'invalid_area');
  if (owners.includes(batch.owner) && areas.includes(batch.area)
    && (batch.owner === 'R2' && batch.area !== 'ring_b'
      || batch.owner === 'R1' && !RING_KEYS.includes(batch.area)
      || batch.owner === 'M2' && batch.area !== 'ds')) add(-1, 'area', 'owner_area');
  if (record(batch.source, ['kind', 'schema', 'sha256', 'generator'], -1, 'source', 'invalid_source', add)) {
    if (!['poi', 'design'].includes(batch.source.kind)) add(-1, 'source.kind', 'invalid_source');
    if (!(batch.source.kind === 'poi' && batch.source.schema === 'hp.ring.poi/1'
      || batch.source.kind === 'design' && batch.source.schema === 'd9')) add(-1, 'source.schema', 'invalid_source');
    if (!matches(/^[a-fA-F0-9]{64}$/, batch.source.sha256)) add(-1, 'source.sha256', 'invalid_source');
    if (!repoPath(batch.source.generator)) add(-1, 'source.generator', 'invalid_source');
  }
  if (!Array.isArray(batch.rows)) { add(-1, 'rows', 'invalid_rows'); return result(errors); }
  if (!plain(ctx)) { add(-1, 'ctx', 'invalid_context'); ctx = {}; }
  const jobRows = ctx.jobs?.rows;
  if (batch.rows.length && !Array.isArray(jobRows)) add(-1, 'ctx.jobs', 'invalid_context');
  const jobIds = new Set(Array.isArray(jobRows) ? jobRows.filter(j => j?.group === 'transport' && text(j.id)).map(j => j.id) : []);
  const poiRows = ctx.poi?.destinations;
  if (batch.source?.kind === 'poi' && batch.rows.length && !Array.isArray(poiRows)) add(-1, 'ctx.poi', 'invalid_context');
  const poiById = new Map(Array.isArray(poiRows) ? poiRows.filter(plain).map(p => [p.id, p]) : []);
  if (ctx.origin !== undefined && !point(ctx.origin)) add(-1, 'ctx.origin', 'invalid_context');
  const existing = ctx.existing === undefined ? new Set() : idSet(ctx.existing);
  const owned = ctx.ownedKeys === undefined ? new Set() : idSet(ctx.ownedKeys);
  if (!existing) add(-1, 'ctx.existing', 'invalid_context');
  if (!owned) add(-1, 'ctx.ownedKeys', 'invalid_context');
  if (ctx.brandHits !== undefined && typeof ctx.brandHits !== 'function') add(-1, 'ctx.brandHits', 'invalid_context');
  const ids = new Set(), sources = new Set();
  for (let i = 0; i < batch.rows.length; i++) {
    const row = batch.rows[i], path = `rows[${i}]`, at = (field, code) => add(i, `${path}.${field}`, code);
    if (!record(row, ['id', 'kind', 'label', 'pos', 'access', 'routeM', 'crowM', 'jobs', 'provenance'], i, path, 'invalid_row', add)) continue;
    const id = matches(/^dest\.(ring_a|ring_b|ds)\.[a-z0-9_]+$/, row.id) && row.id.length <= 80;
    if (!id) at('id', 'invalid_id');
    else if (row.id.split('.')[1] !== batch.area) at('id', 'area_mismatch');
    if (typeof row.id === 'string') {
      if (ids.has(row.id)) at('id', 'duplicate_id');
      if (existing?.has(row.id)) at('id', 'duplicate_existing');
      ids.add(row.id);
    }
    if (batch.owner === 'R1' && batch.area === 'ring_b' && !owned?.has(row.id)) at('id', 'ownership');
    if (!DEST_KINDS.includes(row.kind)) at('kind', 'invalid_kind');
    else if (['beach', 'lighthouse'].includes(row.kind) && batch.owner !== 'M2') at('kind', 'kind_owner');
    if (record(row.label, ['vi', 'en'], i, `${path}.label`, 'invalid_label', add)) {
      for (const lang of ['vi', 'en']) {
        if (!text(row.label[lang])) at(`label.${lang}`, 'invalid_label');
        else if (typeof ctx.brandHits === 'function') {
          try {
            const hits = ctx.brandHits(row.label[lang]);
            if (!Array.isArray(hits)) at(`label.${lang}`, 'invalid_context');
            else if (hits.length) at(`label.${lang}`, 'brand_label');
          } catch { at(`label.${lang}`, 'invalid_context'); }
        }
      }
    }
    if (record(row.pos, ['x', 'z'], i, `${path}.pos`, 'invalid_position', add) && !point(row.pos)) at('pos', 'invalid_position');
    if (record(row.access, ['x', 'z', 'node'], i, `${path}.access`, 'invalid_access', add)
      && (!point(row.access) || row.access.node !== null && !Number.isSafeInteger(row.access.node))) at('access', 'invalid_access');
    if (!positive(row.routeM)) at('routeM', 'invalid_distance');
    else if (point(ctx.origin) && point(row.access)
      && row.routeM < Math.hypot(row.access.x - ctx.origin.x, row.access.z - ctx.origin.z) - 0.5) at('routeM', 'route_too_short');
    if (!positive(row.crowM)) at('crowM', 'invalid_distance');
    if (!Array.isArray(row.jobs) || !row.jobs.length || new Set(row.jobs).size !== row.jobs.length) at('jobs', 'invalid_jobs');
    if (Array.isArray(row.jobs)) for (let j = 0; j < row.jobs.length; j++) {
      if (!jobIds.has(row.jobs[j])) at(`jobs[${j}]`, 'job_not_transport');
    }
    if (record(row.provenance, ['sourceId', 'sourceIds'], i, `${path}.provenance`, 'invalid_provenance', add)) {
      const { sourceId, sourceIds } = row.provenance;
      if (!text(sourceId) || !Array.isArray(sourceIds) || !sourceIds.length
        || !Array.from(sourceIds).every(text) || new Set(sourceIds).size !== sourceIds.length) at('provenance', 'invalid_provenance');
      if (text(sourceId)) {
        if (sources.has(sourceId)) at('provenance.sourceId', 'duplicate_source');
        sources.add(sourceId);
        if (batch.source?.kind === 'poi' && Array.isArray(poiRows)) {
          const source = poiById.get(sourceId);
          if (!source) at('provenance.sourceId', 'unknown_source');
          else {
            if (source.kind !== row.kind) at('kind', 'source_kind');
            if (!Number.isFinite(source.x) || !Number.isFinite(source.z)) at('provenance.sourceId', 'invalid_context');
            else if (point(row.pos) && Math.hypot(row.pos.x - source.x, row.pos.z - source.z) > 1) at('pos', 'source_position');
          }
        }
      }
    }
  }
  return result(errors, batch.rows);
});

/** Query accepted rows only. Sort ties by code-point ID, independent of locale. */
export const destinationsFor = Object.freeze((rows, options = {}) => {
  if (!Array.isArray(rows) || !plain(options)) return ruleError('invalid_query');
  const { jobId, area, minCrowM = 0 } = options;
  if (jobId !== undefined && !text(jobId) || area !== undefined && !areas.includes(area)
    || !Number.isFinite(minCrowM) || minCrowM < 0) return ruleError('invalid_query');
  const selected = rows.filter(row => row.crowM >= minCrowM
    && (jobId === undefined || row.jobs.includes(jobId))
    && (area === undefined || row.id.split('.')[1] === area));
  selected.sort((a, b) => a.crowM - b.crowM || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return frozenCopy(selected);
});

/** Preserve batch/row order. Merge indices address the flattened row stream. */
export const mergeDestinationBatches = Object.freeze((batches, ctx = {}) => {
  if (!Array.isArray(batches)) return result([{ index: -1, path: 'batches', code: 'invalid_batch' }]);
  const errors = [], rows = [], ids = new Map(), sources = new Map();
  let offset = 0;
  for (let b = 0; b < batches.length; b++) {
    const batch = batches[b], checked = validateDestinationBatch(batch, ctx);
    if (!checked.ok) for (const error of checked.errors) errors.push({
      index: error.index < 0 ? -1 : offset + error.index,
      path: `batches[${b}]${error.path ? '.' + error.path : ''}`, code: error.code,
    });
    const incoming = Array.isArray(batch?.rows) ? batch.rows : [];
    for (let i = 0; i < incoming.length; i++) {
      const row = incoming[i];
      for (const [key, seen, path, code] of [[row?.id, ids, 'id', 'duplicate_id'],
        [row?.provenance?.sourceId, sources, 'provenance.sourceId', 'duplicate_source']]) {
        if (!text(key)) continue;
        if (seen.has(key) && seen.get(key) !== b) errors.push({ index: offset + i, path: `batches[${b}].rows[${i}].${path}`, code });
        if (!seen.has(key)) seen.set(key, b);
      }
    }
    if (checked.ok) rows.push(...checked.rows);
    offset += incoming.length;
  }
  return result(errors, rows);
});
