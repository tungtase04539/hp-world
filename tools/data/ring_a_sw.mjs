// Offline SW inventory/index adapter. The shared XB8c1 builders own geometry.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import v8 from 'node:v8';
import {Worker, isMainThread, parentPort, workerData, resourceLimits} from 'node:worker_threads';
import {compare} from '../gfx/ring_lib/stream.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RING_DATA = path.join(ROOT, 'tools/data/ring');
const CSV_SHA = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const SECTORS_SHA = '51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768';
const TIERS = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const METRICS = ['calls', 'tris', 'geometryBytes'];
const TILE = 450;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file));
const text = value => JSON.stringify(value, null, 2) + '\n';
const keyOf = ([x, z]) => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
const within = (base, file) => { const p = path.relative(base, file); return p === '' || (!p.startsWith('..' + path.sep) && p !== '..' && !path.isAbsolute(p)); };

/** Closed-square intersection with the 6 km circle; never use rounded rMin. */
export function quadrantKeys(sectors) {
  if (sectors?.schema !== 'hp.ring.sectors/1' || sectors.tile !== TILE || !Array.isArray(sectors.sectors)) throw Error('invalid sectors schema');
  return sectors.sectors.filter(s => {
    if (!Number.isInteger(s.x) || !Number.isInteger(s.z) || s.key !== `${s.x},${s.z}`) throw Error('invalid sector key');
    const dx = Math.max(s.x * TILE, 0, -(s.x + 1) * TILE);
    const dz = Math.max(s.z * TILE, 0, -(s.z + 1) * TILE);
    return s.x < 0 && s.z >= 0 && Math.hypot(dx, dz) <= 6000;
  }).map(s => s.key).sort(compare);
}

/** Pure pin/ownership validation, also usable with tiny malformed fixtures. */
export function verifyInputs({sector, sectors, sectorsSha256, csvSha256, sourceCsvSha256, ringCsvSha256} = {}) {
  if (sector?.schema !== 'hp.ring-a.input/1' || sector.quadrant !== 'sw' || sector.tile !== TILE || sector.playableRadius !== 6000) throw Error('invalid SW input contract');
  if (sectorsSha256 !== SECTORS_SHA || sector.source?.sha256 !== sectorsSha256) throw Error('sectors sha mismatch');
  if ([csvSha256, sourceCsvSha256, ringCsvSha256].some(v => v !== CSV_SHA)) throw Error('CSV sha mismatch');
  const ownedKeys = quadrantKeys(sectors), actual = [...(sector.ownedKeys ?? [])].sort(compare);
  if (ownedKeys.length !== 146 || new Set(ownedKeys).size !== ownedKeys.length || JSON.stringify(actual) !== JSON.stringify(ownedKeys)) throw Error('owned key drift');
  const byKey = new Map(sectors.sectors.map(s => [s.key, s.ring]));
  if (JSON.stringify(Object.keys(sector.sourceRingByKey ?? {}).sort(compare)) !== JSON.stringify(ownedKeys) || ownedKeys.some(k => sector.sourceRingByKey[k] !== byKey.get(k))) throw Error('sourceRing drift');
  return {ownedKeys, sourceRingByKey: Object.fromEntries(ownedKeys.map(k => [k, byKey.get(k)])), csvSha256, sectorsSha256};
}

function verifyAttachment(input) {
  const manifest = json(path.join(input, 'MANIFEST.json'));
  const overture = json(path.join(input, 'OVERTURE_MANIFEST.json'));
  const approved = ['sector.json', 'OVERTURE_MANIFEST.json', 'overture/ov_ring.csv', 'overture/ov_ring.source.json'];
  for (const file of approved) {
    const bytes = fs.readFileSync(path.join(input, file));
    const entries = [manifest.files.find(e => e.path === file), ...overture.files.filter(e => e.path === file)];
    if (entries.some(e => !e || e.bytes !== bytes.length || e.sha256 !== sha(bytes))) throw Error('attachment hash mismatch: ' + file);
  }
  const csv = path.join(input, 'overture/ov_ring.csv');
  const verified = verifyInputs({sector: json(path.join(input, 'sector.json')), sectors: json(path.join(RING_DATA, 'sectors.json')),
    sectorsSha256: sha(fs.readFileSync(path.join(RING_DATA, 'sectors.json'))), csvSha256: sha(fs.readFileSync(csv)),
    sourceCsvSha256: json(path.join(input, 'overture/ov_ring.source.json')).sha256, ringCsvSha256: json(path.join(RING_DATA, 'MANIFEST.json')).runs?.R0b?.csvSha});
  return {...verified, csv, inputSectorSha256: sha(fs.readFileSync(path.join(input, 'sector.json')))};
}

function write(file, bytes) {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file + '.tmp', bytes); fs.renameSync(file + '.tmp', file);
}
function fileMeta(file, relative) {
  const bytes = fs.readFileSync(file);
  const semantic = (file.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8').replaceAll('\r\n', '\n');
  return {path: relative, bytes: bytes.length, sha256Raw: sha(bytes), sha256Semantic: sha(semantic)};
}
function cellFiles(dir) {
  const visit = (sub = '') => fs.readdirSync(path.join(dir, sub), {withFileTypes: true}).sort((a, b) => compare(a.name, b.name)).flatMap(e => {
    const rel = path.posix.join(sub, e.name);
    if (e.isDirectory()) return visit(rel);
    if (!e.isFile()) throw Error('non-file in cell payload: ' + rel);
    return [fileMeta(path.join(dir, rel), rel)];
  });
  return visit();
}

// Include the transitive literal local import graph, including JSON policy data.
function toolShas() {
  const pending = ['tools/gfx/ring_scale.mjs', 'tools/gfx/ring_lib/cell.mjs', 'tools/gfx/ring_lib/stream.mjs',
    'tools/gfx/cityx_schema.mjs', 'tools/data/ring_common.mjs', 'tools/qa/mac/ring_env_probe.mjs',
    'tools/gfx/ring_budget.mjs', 'js/gfx/budget.js', 'docs/gfx/ring_options.json'];
  const seen = new Map();
  while (pending.length) {
    const rel = pending.pop(); if (seen.has(rel)) continue;
    const absolute = path.resolve(ROOT, rel); if (!within(ROOT, absolute)) throw Error('shared import escapes repository');
    const bytes = fs.readFileSync(absolute); seen.set(rel, sha(bytes));
    if (!/\.[cm]?js$/.test(rel)) continue;
    const source = bytes.toString('utf8');
    const specs = [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)['"](\.[^'"]+)['"]/g)];
    for (const match of specs) {
      const dependency = path.posix.normalize(path.posix.join(path.posix.dirname(rel), match[1]));
      if (fs.existsSync(path.join(ROOT, dependency))) pending.push(dependency);
    }
  }
  return Object.fromEntries([...seen].sort(([a], [b]) => compare(a, b)));
}

function segmentCuts(a, b) {
  const cuts = [0, 1];
  for (let axis = 0; axis < 2; axis++) {
    const delta = b[axis] - a[axis]; if (!delta) continue;
    for (let n = Math.floor(Math.min(a[axis], b[axis]) / TILE) + 1; n * TILE < Math.max(a[axis], b[axis]); n++) {
      const t = (n * TILE - a[axis]) / delta; if (t > 0 && t < 1) cuts.push(t);
    }
  }
  return [...new Set(cuts)].sort((a, b) => a - b);
}
const lerp = (a, b, t) => a.map((v, axis) => v + (b[axis] - v) * t);
function touchingKeys(p) {
  const indices = p.map(v => { const n = Math.round(v / TILE); return Math.abs(v - n * TILE) < 1e-7 ? [n - 1, n] : [Math.floor(v / TILE)]; });
  return indices[0].flatMap(x => indices[1].map(z => `${x},${z}`));
}
function lineKeys(points) {
  const keys = new Set();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], cuts = segmentCuts(a, b);
    for (let j = 0; j < cuts.length; j++) {
      for (const k of touchingKeys(lerp(a, b, cuts[j]))) keys.add(k);
      if (j) for (const k of touchingKeys(lerp(a, b, (cuts[j - 1] + cuts[j]) / 2))) keys.add(k);
    }
  }
  return keys;
}
function pointInPolygon(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function polygonKeys(polygon, ownedKeys) {
  const outer = polygon.outer, rings = [outer, ...(polygon.holes ?? [])];
  const boundary = new Set(rings.flatMap(ring => [...lineKeys([...ring, ring[0]])]));
  return ownedKeys.filter(key => {
    if (boundary.has(key)) return true;
    const [x, z] = key.split(',').map(Number), p = [(x + .5) * TILE, (z + .5) * TILE];
    return pointInPolygon(p, outer) && !(polygon.holes ?? []).some(hole => pointInPolygon(p, hole));
  });
}

function ports(points, identity, owned) {
  const spans = [], candidates = []; let length = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!len) continue;
    const start = length; spans.push({a, b, len, start}); length += len;
    for (const t of segmentCuts(a, b)) candidates.push({kind: 'cell', distance: start + t * len});
    const dx = b[0] - a[0], dz = b[1] - a[1], A = dx * dx + dz * dz, B = 2 * (a[0] * dx + a[1] * dz);
    for (const radius of [1600, 1750, 1850, 6000]) {
      const C = a[0] ** 2 + a[1] ** 2 - radius ** 2, D = B * B - 4 * A * C;
      if (D <= 0) continue;
      for (const t of [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]) if (t >= 0 && t <= 1) candidates.push({kind: 'radial', radius, distance: start + t * len});
    }
  }
  if (!length) return [];
  const at = d => { const s = spans.find(s => d <= s.start + s.len) ?? spans.at(-1); return lerp(s.a, s.b, Math.max(0, Math.min(1, (d - s.start) / s.len))); };
  const ownerKey = keyOf(at(length / 2)), seen = new Set(), output = [];
  const radialZone = p => Math.hypot(...p) < 1600 ? 'core' : Math.hypot(...p) < 1750 ? 'band' : Math.hypot(...p) < 1850 ? 'road' : Math.hypot(...p) < 6000 ? 'ringA' : 'ringB';
  const quadrant = key => { const [x, z] = key.split(',').map(Number); return (z < 0 ? 'n' : 's') + (x < 0 ? 'w' : 'e'); };
  for (const c of candidates.sort((a, b) => a.distance - b.distance || compare(a.kind, b.kind))) {
    if (c.distance <= 1e-7 || c.distance >= length - 1e-7) continue;
    const dedup = `${c.kind}:${c.radius ?? ''}:${c.distance.toFixed(6)}`; if (seen.has(dedup)) continue; seen.add(dedup);
    const epsilon = Math.min(1e-4, c.distance / 2, (length - c.distance) / 2);
    const before = at(c.distance - epsilon), after = at(c.distance + epsilon), fromKey = keyOf(before), toKey = keyOf(after), point = at(c.distance);
    if (c.kind === 'cell' && (fromKey === toKey || owned.has(fromKey) === owned.has(toKey))) continue;
    if (c.kind === 'radial' && (!touchingKeys(point).some(k => owned.has(k)) || radialZone(before) === radialZone(after))) continue;
    const toZone = radialZone(after), fromZone = radialZone(before);
    const record = {...identity, kind: c.kind, ...(c.radius ? {radius: c.radius} : {}), point, fromKey, toKey, ownerKey,
      toQuadrant: toZone === 'core' ? 'core' : toZone === 'ringB' ? 'ringB' : quadrant(toKey), fromRegion: fromZone, toRegion: toZone};
    record.id = sha(JSON.stringify([identity.source, identity.edgeId ?? identity.roadId, identity.piece ?? null, dedup])).slice(0, 24);
    output.push(record);
  }
  return output;
}

async function inventories(out, verified) {
  const {readRing} = await import('./ring_common.mjs');
  const {ownedKeys, sourceRingByKey} = verified, owned = new Set(ownedKeys);
  const graph = readRing(RING_DATA, 'graph'), roads = readRing(RING_DATA, 'roads');
  const crossing = [], edgeRows = [], nodeIds = new Set();
  for (const edge of graph.edges) {
    const keys = [...lineKeys(edge.pts)].filter(k => owned.has(k)).sort(compare); if (!keys.length) continue;
    const {w, s, a, b, c, hw, len, ow, br, tn, layer, pts} = edge;
    edgeRows.push({w, s, a, b, c, hw, len, ow, br, tn, layer, pts, ownedKeys: keys}); nodeIds.add(a); nodeIds.add(b);
    crossing.push(...ports(pts, {source: 'graph', edgeId: `${w}:${s}`, nodeIds: [a, b], layer: layer ?? 0, oneway: ow ?? 0, bridge: !!br}, owned));
  }
  for (const category of ['roads', 'alleys']) for (const [piece, road] of roads[category].entries()) {
    if (![...lineKeys(road.pts)].some(k => owned.has(k))) continue;
    crossing.push(...ports(road.pts, {source: category, roadId: road.id, piece, nodeIds: [road.n0 ?? null, road.n1 ?? null], layer: Number(road.layer ?? 0), oneway: Number(road.traffic?.oneway ?? 0), bridge: !!road.bridge}, owned));
  }
  const bridges = readRing(RING_DATA, 'bridges').bridges.filter(b => b.sectors.some(k => owned.has(k))).map(b => ({id: b.id, hw: b.hw, c: b.c, bridge: b.bridge, layer: Number(b.layer ?? 0), len: b.len, sectors: b.sectors.filter(k => owned.has(k)).sort(compare), rendered: false}));
  const water = readRing(RING_DATA, 'water');
  const polygons = water.polygons.flatMap(p => { const keys = polygonKeys(p, ownedKeys); return keys.length ? [{id: p.id, kind: p.kind, outer: p.outer, holes: p.holes ?? [], area: p.area, ownedKeys: keys}] : []; });
  const poi = readRing(RING_DATA, 'poi_candidates'), candidates = [];
  for (const category of ['markets', 'fronts', 'busStops', 'destinations']) for (const p of poi[category]) {
    const key = keyOf([p.x, p.z]); if (!owned.has(key)) continue;
    const reason = category === 'busStops' && !p.snap ? 'rejected:unsnapped' : 'eligible:R0-candidate';
    candidates.push({id: p.id, category, x: p.x, z: p.z, key, sourceRing: sourceRingByKey[key], eligible: !reason.startsWith('rejected:'), reason,
      ...(p.kind ? {kind: p.kind} : {}), ...(p.buildingId ? {buildingId: p.buildingId} : {}), ...(p.score !== undefined ? {score: p.score} : {})});
  }
  const values = {
    'seams.json': {schema: 'hp.ring-a.seams/1', quadrant: 'sw', tile: TILE, ownerRule: 'cell containing source polyline arc-length midpoint', radialRadii: [1600, 1750, 1850, 6000], crossings: crossing.sort((a, b) => compare(a.id, b.id)), bridges},
    'graph.json.gz': {schema: 'hp.ring-a.graph/1', sourceSchema: graph.schema, quadrant: 'sw', nodes: graph.nodes.filter(n => nodeIds.has(n.id) || owned.has(keyOf([n.x, n.z]))).map(({id, x, z}) => ({id, x, z})), edges: edgeRows},
    'water.json.gz': {schema: 'hp.ring-a.water/1', sourceSchema: water.schema, quadrant: 'sw', polygons},
    'rows.proposed.json': {schema: 'hp.ring-a.rows-proposed/1', sourceSchema: poi.schema, quadrant: 'sw', candidatesOnly: true, candidates: candidates.sort((a, b) => compare(a.id, b.id))},
  };
  const hashes = {}, files = {};
  for (const [name, value] of Object.entries(values)) {
    const raw = Buffer.from(text(value)), bytes = name.endsWith('.gz') ? gzipSync(raw, {level: 9, mtime: 0}) : raw;
    write(path.join(out, name), bytes); const meta = fileMeta(path.join(out, name), name);
    hashes[name] = meta.sha256Raw; files[name] = {...meta, committed: meta.bytes <= 1.5 * 1024 ** 2};
  }
  return {inventories: hashes, inventoryFiles: files};
}

async function budget(cells, ownedKeys) {
  const {p95} = await import('../gfx/ring_budget.mjs');
  const {RING_BUDGET} = await import('../../js/gfx/budget.js');
  const options = json(path.join(ROOT, 'docs/gfx/ring_options.json')), profiles = {};
  for (const p of TIERS) {
    const limits = {options: options.profiles[p].perCell, ringBudget: RING_BUDGET[p].source.perCell};
    const row = {p95: {}, max: {}, maxCell: {}, sum: {}, limits, ratios: {options: {}, ringBudget: {}}, overCapKeys: []};
    for (const m of METRICS) {
      const values = ownedKeys.map(k => cells[k].profiles[p][m]); row.p95[m] = p95(values); row.max[m] = Math.max(...values); row.sum[m] = values.reduce((a, b) => a + b, 0);
      row.maxCell[m] = ownedKeys.filter(k => cells[k].profiles[p][m] === row.max[m]);
      for (const basis of Object.keys(limits)) row.ratios[basis][m] = row.p95[m] / limits[basis][m];
    }
    row.overCapKeys = ownedKeys.filter(k => METRICS.some(m => cells[k].profiles[p][m] > limits.options[m] || cells[k].profiles[p][m] > limits.ringBudget[m])); profiles[p] = row;
  }
  return {basis: 'hp.gfx.ring-options/1', claim: 'none', fits: null, profiles};
}

function workerHandle(data) {
  const worker = new Worker(new URL(import.meta.url), {workerData: data, resourceLimits: {maxOldGenerationSizeMb: 768}});
  let pending, dead, resolveReady, rejectReady;
  const ready = new Promise((resolve, reject) => { resolveReady = resolve; rejectReady = reject; });
  const fail = error => { dead = error; rejectReady(error); pending?.reject(error); pending = undefined; };
  worker.on('error', fail); worker.on('exit', code => { if (pending) fail(Error('cell worker exited ' + code)); });
  worker.on('message', result => {
    if (result.stage === 'worker-ready') {
      if (result.maxOldGenerationSizeMb !== 768 || !Number.isFinite(result.heapLimitBytes) || result.heapLimitBytes <= 0 || result.heapLimitBytes > 1024 * 1024 ** 2) {
        fail(Error('cell worker heap exceeds 768 MiB + 256 MiB V8 overhead'));
      } else resolveReady(result);
      return;
    }
    const current = pending; pending = undefined; if (!current) return;
    if (result.ok) current.resolve(result.cell);
    else { const error = Error(result.error); error.ringFailure = result.ringFailure; error.key = result.key; current.reject(error); }
  });
  return {ready, run: key => new Promise((resolve, reject) => { if (dead) { reject(dead); return; } pending = {resolve, reject}; worker.postMessage({key}); }), close: () => worker.terminate()};
}

async function withCellWorkers(data, callback) {
  // This Node build applies the parent's V8 startup flag ahead of resourceLimits,
  // even when Worker.execArgv omits it. Set the flag for new isolates only;
  // the existing main isolate retains its 2048 MiB limit. Restore after startup.
  let previous = 0;
  for (let i = 0; i < process.execArgv.length; i++) {
    const flag = process.execArgv[i].match(/^--max[-_]old[-_]space[-_]size(?:=(\d+))?$/);
    if (flag) previous = Number(flag[1] ?? process.execArgv[++i]);
  }
  const handles = [];
  try {
    v8.setFlagsFromString('--max-old-space-size=768');
    for (let i = 0; i < 3; i++) handles.push(workerHandle(data));
    const evidence = await Promise.all(handles.map(handle => handle.ready));
    v8.setFlagsFromString('--max-old-space-size=' + previous);
    console.log(JSON.stringify({stage: 'workers-ready', workers: evidence}));
    return await callback(handles, evidence);
  } finally {
    v8.setFlagsFromString('--max-old-space-size=' + previous);
    await Promise.allSettled(handles.map(handle => handle.close()));
  }
}

export async function buildRingASector({input, out, scratch}) {
  if (![input, out, scratch].every(v => typeof v === 'string' && v)) throw Error('input, out and scratch required');
  input = path.resolve(input); out = path.resolve(out); scratch = path.resolve(scratch);
  if (within(input, out) || within(out, input) || within(out, scratch) || within(scratch, out) || within(input, scratch) || within(scratch, input)) throw Error('input, output and scratch must be disjoint');
  const verified = verifyAttachment(input);
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error('output must be empty');
  if (fs.existsSync(scratch) && fs.readdirSync(scratch).length) throw Error('scratch must be fresh');
  fs.mkdirSync(out, {recursive: true}); fs.mkdirSync(scratch, {recursive: true});
  const started = performance.now();
  const {partitionRing} = await import('../gfx/ring_scale.mjs');
  const {withDarwinResourceAdapter} = await import('../qa/mac/ring_env_probe.mjs');
  const {runCellQueue} = await import('../gfx/ring_lib/stream.mjs');
  console.log(JSON.stringify({stage: 'partition', resourceEvidence: 'darwin-adapter: cgroup=process RSS'}));
  const part = await withDarwinResourceAdapter({scaleDir: scratch}, () => partitionRing({csv: verified.csv, ringData: RING_DATA, scaleDir: scratch, out: scratch}));
  console.log(JSON.stringify({stage: 'partition-complete', counts: part.counts, keys: part.keys.length, spillPeakBytes: part.spillPeakBytes, elapsedMs: performance.now() - started}));
  for (const key of verified.ownedKeys) if (!part.keys.includes(key)) throw Error('partition key drift ' + key);
  const cells = {};
  try {
    await withCellWorkers({rowsDir: part.rowsDir, contextDir: part.contextDir, ringData: RING_DATA, out}, handles => runCellQueue(verified.ownedKeys, handles, cell => {
      cells[cell.key] = cell.index;
      console.log(JSON.stringify({stage: 'cell', key: cell.key, done: Object.keys(cells).length, records: cell.index.records, ms: cell.ms, peakRSSKiB: cell.peakRSSKiB}));
    }));
  } catch (error) {
    const failure = {schema: 'hp.ring-a.failure/1', key: error.key ?? error.ringFailure?.key ?? null, message: error.message, ringFailure: error.ringFailure ?? null};
    write(path.join(out, 'failure.json'), text(failure)); console.error(JSON.stringify(failure)); throw error;
  }
  const inventory = await inventories(out, verified);
  const sector = {schema: 'hp.ring-a.sector/1', quadrant: 'sw', tile: TILE, playableRadius: 6000, ownedKeys: verified.ownedKeys,
    sourceRingByKey: verified.sourceRingByKey, sources: {csvSha256: verified.csvSha256, sectorsSha256: verified.sectorsSha256, inputSectorSha256: verified.inputSectorSha256, toolShas: toolShas()},
    cells: Object.fromEntries(verified.ownedKeys.map(k => [k, cells[k]])), ...inventory, budget: await budget(cells, verified.ownedKeys),
    hostItems: verified.ownedKeys.filter(k => cells[k].mix.some(m => m.overCap && !m.waived)).map(key => ({kind: 'mix-over-cap', key, waived: false})),
    determinism: {method: 'independent partition + three own workers; raw and gunzip+LF SHA-256', runs: 1, verified: false}, status: 'complete'};
  const sectorText = text(sector);
  const committedBytes = Buffer.byteLength(sectorText) + Object.values(sector.inventoryFiles).filter(f => f.committed).reduce((n, f) => n + f.bytes, 0);
  if (committedBytes > 4 * 1024 ** 2) throw Error('index and committed inventories exceed 4 MiB');
  write(path.join(out, 'sector.json'), sectorText);
  console.log(JSON.stringify({stage: 'complete', keys: verified.ownedKeys.length, records: Object.values(cells).reduce((a, c) => a + c.records, 0), elapsedMs: performance.now() - started, peakRSSKiB: process.resourceUsage().maxRSS, partitionCounts: part.counts}));
  return sector;
}

async function workerCell(key) {
  const {processCell} = await import('../gfx/ring_lib/cell.mjs');
  const {validateCityxGfx} = await import('../gfx/cityx_schema.mjs');
  const dir = path.join(workerData.out, 'cells', key);
  const compact = await processCell({key, rowsDir: workerData.rowsDir, contextDir: workerData.contextDir, ringData: workerData.ringData, workDir: dir, retain: true});
  const checked = validateCityxGfx(json(path.join(dir, 'manifest.json')), {dir, deep: true});
  if (!checked.ok || checked.tiles !== 1 || json(path.join(dir, 'manifest.json')).tiles[0].key !== key) throw Error('deep validation ' + key + ': ' + checked.errors.join('; '));
  // Resource/timing evidence belongs in logs, never in reproducible payloads.
  const {ms, heapBytes, rssBytes, peakRSSKiB, ...stable} = compact;
  write(path.join(dir, 'ring-cell.json.gz'), gzipSync(Buffer.from(text(stable)), {level: 9, mtime: 0}));
  const index = {records: stable.records, sourceRecords: stable.sourceRecords, mainGzipBytes: stable.mainGzipBytes,
    fullSidecarGzipBytes: stable.fullSidecarGzipBytes, files: cellFiles(dir), profiles: stable.profiles, mix: stable.mix};
  return {key, index, ms, peakRSSKiB};
}

async function checkOutputs(a, b) {
  if (fs.realpathSync(a) === fs.realpathSync(b)) throw Error('check: independent output directories required');
  const {validateCityxGfx} = await import('../gfx/cityx_schema.mjs');
  const indexes = [a, b].map(dir => json(path.join(dir, 'sector.json')));
  const expected = quadrantKeys(json(path.join(RING_DATA, 'sectors.json')));
  if (expected.length !== 146 || new Set(expected).size !== 146) throw Error('check: quadrant key drift');
  for (const [i, index] of indexes.entries()) {
    if (index.schema !== 'hp.ring-a.sector/1' || index.quadrant !== 'sw' || index.sources?.csvSha256 !== CSV_SHA || index.sources?.sectorsSha256 !== SECTORS_SHA || JSON.stringify(index.ownedKeys) !== JSON.stringify(expected) || JSON.stringify(Object.keys(index.cells).sort(compare)) !== JSON.stringify(expected)) throw Error('check: 146 unique owned keys and source pins required');
    for (const key of expected) {
      const dir = path.join([a, b][i], 'cells', key), checked = validateCityxGfx(json(path.join(dir, 'manifest.json')), {dir, deep: true});
      if (!checked.ok || checked.tiles !== 1 || json(path.join(dir, 'manifest.json')).tiles[0].key !== key) throw Error('check: deep validation ' + key + ': ' + checked.errors.join('; '));
      if (JSON.stringify(cellFiles(dir)) !== JSON.stringify(index.cells[key].files)) throw Error('check: cell hashes ' + key);
    }
    for (const [name, hash] of Object.entries(index.inventories)) {
      const meta = fileMeta(path.join([a, b][i], name), name);
      if (meta.sha256Raw !== hash || ['bytes', 'sha256Raw', 'sha256Semantic'].some(k => meta[k] !== index.inventoryFiles[name][k])) throw Error('check: inventory hash ' + name);
    }
  }
  const stable = index => { const {determinism, ...rest} = index; return JSON.stringify(rest); };
  if (stable(indexes[0]) !== stable(indexes[1])) throw Error('check: independent outputs differ');
  const proof = {method: 'two independent whole-ring partitions + 146 deep-valid cells each; all raw and gunzip+LF hashes equal', runs: 2, verified: true};
  for (const [i, dir] of [a, b].entries()) write(path.join(dir, 'sector.json'), text({...indexes[i], determinism: proof}));
  console.log(JSON.stringify({schema: 'hp.ring-a.check/1', ok: true, keys: expected.length, deepValid: 2 * expected.length, identicalRaw: true, identicalSemantic: true, inventories: Object.keys(indexes[0].inventories)}));
}

async function main(args) {
  if (args.length === 1 && args[0] === '--heap-check') {
    const mainHeapLimitBytesBefore = v8.getHeapStatistics().heap_size_limit;
    const workers = await withCellWorkers({}, async (_handles, evidence) => evidence);
    console.log(JSON.stringify({stage: 'heap-check', mainHeapLimitBytesBefore, mainHeapLimitBytesAfter: v8.getHeapStatistics().heap_size_limit, workers}));
    return;
  }
  if (args[0] === '--check' && args.length === 3) return checkOutputs(path.resolve(args[1]), path.resolve(args[2]));
  const options = {}, names = {'--input': 'input', '--out': 'out', '--scratch': 'scratch'};
  for (let i = 0; i < args.length; i += 2) {
    if (!names[args[i]] || !args[i + 1] || Object.hasOwn(options, names[args[i]])) throw Error('usage: --input IN --out DIR --scratch DIR | --check A B');
    options[names[args[i]]] = args[i + 1];
  }
  await buildRingASector(options);
}

if (!isMainThread) {
  parentPort.postMessage({stage: 'worker-ready', heapLimitBytes: v8.getHeapStatistics().heap_size_limit, maxOldGenerationSizeMb: resourceLimits.maxOldGenerationSizeMb});
  parentPort.on('message', async ({key}) => {
    try { parentPort.postMessage({ok: true, cell: await workerCell(key)}); }
    catch (error) { parentPort.postMessage({ok: false, key, error: error.message, ringFailure: error.ringFailure ?? null}); }
  });
}
else if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main(process.argv.slice(2)).catch(error => { console.error(error.stack); process.exitCode = 1; });
