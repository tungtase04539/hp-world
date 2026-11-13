import { freezeData, ruleError } from '../econ.js';
import { RING_KEYS, extZones, validStopId } from '../zones.js';
import { frozenCopy, pathMeasure, projectPath } from './geo.js';

export const STOP_EXT_SCHEMA = 'hp.v2.stop-ext/1';

const areas = Object.freeze([...RING_KEYS, 'ds']);
const owners = Object.freeze(['R1', 'R2', 'M2']);
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const text = value => typeof value === 'string' && value.trim().length > 0;
const point = value => plain(value) && Number.isFinite(value.x) && Number.isFinite(value.z);
const pose = value => point(value) && Number.isFinite(value.yaw);
const matches = (pattern, value) => typeof value === 'string' && pattern.exec(value)?.[0] === value;
const repoPath = value => matches(/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/, value)
  && !value.split('/').some(part => part === '.' || part === '..');
const idSet = value => (Array.isArray(value) || value instanceof Set)
  && Array.from(value).every(text) ? new Set(value) : null;
const result = (errors, rows) => errors.length ? freezeData({ ok: false, errors })
  : freezeData({ ok: true, rows: frozenCopy(rows) });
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
const routesOf = transit => plain(transit) && Array.isArray(transit.routes)
  && Array.from(transit.routes).every(route => plain(route) && text(route.id)
    && Array.isArray(route.stops) && Array.from(route.stops).every(text))
  && new Set(transit.routes.map(route => route.id)).size === transit.routes.length ? transit.routes : null;

/** A proposal validator, with no route data, fare policy or runtime importer. */
export const validateStopExtBatch = Object.freeze((batch, ctx = {}) => {
  const errors = [], add = (index, path, code) => errors.push({ index, path, code });
  if (!record(batch, ['schema', 'owner', 'area', 'source', 'rows'], -1, '', 'invalid_batch', add)) return result(errors);
  if (batch.schema !== STOP_EXT_SCHEMA) add(-1, 'schema', 'invalid_schema');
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
  const routes = routesOf(ctx.transit);
  if (!routes) add(-1, 'ctx.transit', 'invalid_context');
  const byRoute = new Map((routes ?? []).map(route => [route.id, route]));
  let ext = [];
  if (ctx.zonesExt !== undefined) {
    ext = extZones(ctx.zonesExt, { doson: true });
    if (!Array.isArray(ext)) { add(-1, 'ctx.zonesExt', 'invalid_context'); ext = []; }
  }
  const owned = ctx.ownedKeys === undefined ? new Set() : idSet(ctx.ownedKeys);
  if (!owned) add(-1, 'ctx.ownedKeys', 'invalid_context');
  if (ctx.brandHits !== undefined && typeof ctx.brandHits !== 'function') add(-1, 'ctx.brandHits', 'invalid_context');
  const existing = new Set((routes ?? []).flatMap(route => route.stops));
  for (const stops of [ctx.transit?.positions, ctx.transit?.stops, ctx.transitGeo?.stops]) {
    if (Array.isArray(stops)) for (const stop of stops) if (text(stop?.id)) existing.add(stop.id);
  }
  if (ctx.transitGeo !== undefined && (!plain(ctx.transitGeo)
    || ctx.transitGeo.routes !== undefined && !Array.isArray(ctx.transitGeo.routes)
    || ctx.transitGeo.stops !== undefined && !Array.isArray(ctx.transitGeo.stops))) add(-1, 'ctx.transitGeo', 'invalid_context');
  const junctions = ctx.junctions === undefined ? [] : ctx.junctions;
  const validJunctions = Array.isArray(junctions) && Array.from(junctions).every(j => point(j) && Number.isSafeInteger(j.degree) && j.degree >= 0);
  if (!validJunctions) add(-1, 'ctx.junctions', 'invalid_context');
  const paths = new Map();
  for (const route of routes ?? []) {
    const raw = ctx.drivePath !== undefined ? ctx.drivePath
      : Array.isArray(ctx.transitGeo?.routes) ? ctx.transitGeo.routes.find(r => r?.id === route.id)?.drivePath : undefined;
    if (raw !== undefined) paths.set(route.id, pathMeasure(raw));
  }
  const ids = new Set(), earlier = new Map();
  for (let i = 0; i < batch.rows.length; i++) {
    const row = batch.rows[i], path = `rows[${i}]`, at = (field, code) => add(i, `${path}.${field}`, code);
    if (!record(row, ['id', 'zone', 'routeId', 'insertAfter', 'name', 'kind', 'osmWay', 'x', 'z', 'yaw', 'halt', 'graphEdge', 'provenance'], i, path, 'invalid_row', add)) continue;
    if (!validStopId(row.id, { ring: true, ext })) at('id', 'invalid_id');
    else if (row.id.split('.')[1] !== batch.area) at('id', 'area_mismatch');
    if (typeof row.id === 'string') {
      if (ids.has(row.id)) at('id', 'duplicate_id');
      if (existing.has(row.id)) at('id', 'duplicate_existing');
      ids.add(row.id);
    }
    if (batch.owner === 'R1' && batch.area === 'ring_b' && !owned?.has(row.id)) at('id', 'ownership');
    if (row.zone !== batch.area || !areas.includes(row.zone)) at('zone', 'invalid_zone');
    const route = byRoute.get(row.routeId);
    if (!route) at('routeId', 'unknown_route');
    if (row.routeId === '03') at('routeId', 'route_closed');
    if (!text(row.insertAfter) || !route?.stops.includes(row.insertAfter) && earlier.get(row.insertAfter) !== row.routeId) at('insertAfter', 'invalid_insert_after');
    if (record(row.name, ['vi', 'en'], i, `${path}.name`, 'invalid_label', add)) {
      for (const lang of ['vi', 'en']) {
        if (!text(row.name[lang])) at(`name.${lang}`, 'invalid_label');
        else if (typeof ctx.brandHits === 'function') {
          try {
            const hits = ctx.brandHits(row.name[lang]);
            if (!Array.isArray(hits)) at(`name.${lang}`, 'invalid_context');
            else if (hits.length) at(`name.${lang}`, 'brand_label');
          } catch { at(`name.${lang}`, 'invalid_context'); }
        }
      }
    }
    if (!['shelter', 'pole'].includes(row.kind)) at('kind', 'invalid_kind');
    if (!Number.isSafeInteger(row.osmWay)) at('osmWay', 'invalid_osm_way');
    for (const coordinate of ['x', 'z', 'yaw']) if (!Number.isFinite(row[coordinate])) at(coordinate, 'invalid_pose');
    const halt = record(row.halt, ['x', 'z', 'yaw'], i, `${path}.halt`, 'invalid_pose', add) && pose(row.halt);
    if (plain(row.halt) && !halt) at('halt', 'invalid_pose');
    const haltPoint = point(row.halt);
    if (!Array.isArray(row.graphEdge) || row.graphEdge.length !== 2
      || !Array.from(row.graphEdge).every(Number.isSafeInteger) || row.graphEdge[0] === row.graphEdge[1]) at('graphEdge', 'invalid_graph_edge');
    if (record(row.provenance, ['sourceId', 'sourceIds'], i, `${path}.provenance`, 'invalid_provenance', add)) {
      const { sourceId, sourceIds } = row.provenance;
      if (!text(sourceId) || !Array.isArray(sourceIds) || !sourceIds.length
        || !Array.from(sourceIds).every(text) || new Set(sourceIds).size !== sourceIds.length) at('provenance', 'invalid_provenance');
    }
    const measure = paths.get(row.routeId);
    if (measure?.ok === false) at('halt', 'invalid_context');
    else if (measure && haltPoint && projectPath(measure, row.halt.x, row.halt.z).distanceM > 1) at('halt', 'halt_off_path');
    if (haltPoint && validJunctions && junctions.some(j => j.degree >= 3
      && Math.hypot(row.halt.x - j.x, row.halt.z - j.z) < 22)) at('halt', 'near_junction');
    if (text(row.id) && !earlier.has(row.id)) earlier.set(row.id, row.routeId);
  }
  return result(errors, batch.rows);
});

/** Return copied route objects. Siblings retain input order, including chains. */
export const extendedStops = Object.freeze((transit, rows) => {
  const routes = routesOf(transit);
  if (!routes || !Array.isArray(rows)) return ruleError('invalid_extension');
  const routeIds = new Set(routes.map(route => route.id)), existing = new Set(routes.flatMap(route => route.stops));
  for (const stops of [transit.positions, transit.stops]) {
    if (Array.isArray(stops)) for (const stop of stops) if (text(stop?.id)) existing.add(stop.id);
  }
  const earlier = new Map(), children = new Map();
  for (const row of rows) {
    if (row?.routeId === '03') return ruleError('route_closed');
    const route = routes.find(r => r.id === row?.routeId);
    if (!plain(row) || !text(row.id) || !routeIds.has(row.routeId) || existing.has(row.id) || earlier.has(row.id)
      || !route.stops.includes(row.insertAfter) && earlier.get(row.insertAfter) !== row.routeId) return ruleError('invalid_extension');
    let byAnchor = children.get(row.routeId);
    if (!byAnchor) children.set(row.routeId, byAnchor = new Map());
    const siblings = byAnchor.get(row.insertAfter) ?? [];
    siblings.push(row.id); byAnchor.set(row.insertAfter, siblings); earlier.set(row.id, row.routeId);
  }
  return frozenCopy(routes.map(route => {
    const byAnchor = children.get(route.id);
    if (!byAnchor) return route;
    const stops = [], pending = [...route.stops].reverse();
    while (pending.length) {
      const id = pending.pop(); stops.push(id);
      const next = byAnchor.get(id) ?? [];
      for (let i = next.length - 1; i >= 0; i--) pending.push(next[i]);
    }
    return { ...route, stops };
  }));
});
