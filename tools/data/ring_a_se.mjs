// Offline SE inventory and retained cells under APPROACH_R1's interim contract.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {setFlagsFromString} from 'node:v8';
import {readRing, R, TILE, sectorKey} from './ring_common.mjs';
import {partitionRing} from '../gfx/ring_scale.mjs';
import {processCell} from '../gfx/ring_lib/cell.mjs';
import {runCellQueue, compare, atomicJson, atomicWrite} from '../gfx/ring_lib/stream.mjs';
import {validateCityxGfx} from '../gfx/cityx_schema.mjs';
import {withDarwinResourceAdapter} from '../qa/mac/ring_env_probe.mjs';
import {p95} from '../gfx/ring_budget.mjs';
import {RING_BUDGET} from '../../js/gfx/budget.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RING_DATA = path.join(ROOT, 'tools/data/ring');
const CSV_PIN = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const SECTORS_PIN = '51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768';
const TIERS = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const INVENTORIES = ['seams.json', 'graph.json.gz', 'water.json.gz', 'rows.proposed.json'];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const readJSON = file => JSON.parse(fs.readFileSync(file));
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sorted = values => [...values].sort(compare);
const jsonBytes = value => Buffer.from(JSON.stringify(value) + '\n');
const semantic = (file, bytes) => (/\.gz$/.test(file) ? gunzipSync(bytes) : bytes).toString('utf8').replaceAll('\r\n', '\n');

/** Closed square/disc intersection; R0 has already removed fully-core cells. */
export function quadrantKeys(sectors) {
  const list = Array.isArray(sectors) ? sectors : sectors.sectors;
  return list.filter(s => s.x >= 0 && s.z >= 0 &&
    Math.hypot(Math.max(s.x * TILE, 0), Math.max(s.z * TILE, 0)) <= R.AB)
    .map(s => s.key).sort(compare);
}

/** Object overrides allow hermetic pin/drift tests without opening the CSV. */
export function verifyInputs({input, ringData = RING_DATA, sector, sectors, sectorsSha256,
  csvSha256, source, manifest} = {}) {
  if (input) {
    const attachment = readJSON(path.join(input, 'MANIFEST.json'));
    const overture = readJSON(path.join(input, 'OVERTURE_MANIFEST.json'));
    // The old task/contracts/narrative entries in MANIFEST are superseded.
    for (const name of ['sector.json', 'OVERTURE_MANIFEST.json', 'overture/ov_ring.csv', 'overture/ov_ring.source.json']) {
      const bytes = fs.readFileSync(path.join(input, name));
      for (const m of [attachment, ...(name.startsWith('overture/') ? [overture] : [])]) {
        const pin = m.files?.find(f => f.path === name);
        if (!pin || pin.bytes !== bytes.length || pin.sha256 !== sha(bytes)) throw Error('attachment pin mismatch: ' + name);
      }
    }
    sector ??= readJSON(path.join(input, 'sector.json'));
    csvSha256 ??= sha(fs.readFileSync(path.join(input, 'overture/ov_ring.csv')));
    source ??= readJSON(path.join(input, 'overture/ov_ring.source.json'));
  }
  const sectorsFile = path.join(ringData, 'sectors.json');
  sectors ??= readRing(ringData, 'sectors');
  sectorsSha256 ??= sha(fs.readFileSync(sectorsFile));
  manifest ??= readJSON(path.join(ringData, 'MANIFEST.json'));
  if (csvSha256 !== CSV_PIN || source?.sha256 !== CSV_PIN || manifest.runs?.R0b?.csvSha !== CSV_PIN)
    throw Error('CSV pin mismatch: CSV, source and R0b must match the frozen pin');
  if (sector?.schema !== 'hp.ring-a.input/1' || sector.quadrant !== 'se' || sector.tile !== TILE || sector.playableRadius !== R.AB)
    throw Error('SE quadrant/input contract mismatch');
  if (sectors.schema !== 'hp.ring.sectors/1' || sectors.tile !== TILE || sectorsSha256 !== SECTORS_PIN || sector.source?.sha256 !== SECTORS_PIN)
    throw Error('sectors source pin mismatch');
  const ownedKeys = quadrantKeys(sectors);
  if (ownedKeys.length !== 146 || new Set(ownedKeys).size !== 146 ||
    !Array.isArray(sector.ownedKeys) || !equal(ownedKeys, sorted(sector.ownedKeys))) throw Error('owned key drift');
  const byKey = new Map(sectors.sectors.map(s => [s.key, s]));
  const sourceRingByKey = Object.fromEntries(ownedKeys.map(key => [key, byKey.get(key).ring]));
  if (!equal(sorted(Object.keys(sector.sourceRingByKey ?? {})), ownedKeys) ||
    ownedKeys.some(key => sector.sourceRingByKey[key] !== sourceRingByKey[key])) throw Error('sourceRing key drift');
  return {ownedKeys, sourceRingByKey, csvSha256, sectorsSha256};
}

function fileList(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => compare(a.name, b.name))
    .flatMap(e => e.isDirectory() ? fileList(path.join(dir, e.name)) : e.isFile() ? [path.join(dir, e.name)] : []);
}

function fileRecords(dir, out) {
  return fileList(dir).map(file => {
    const bytes = fs.readFileSync(file);
    return {path: path.relative(out, file).split(path.sep).join('/'), bytes: bytes.length,
      sha256Raw: sha(bytes), sha256Semantic: sha(semantic(file, bytes))};
  });
}

export function validateCell(dir, key) {
  const manifest = readJSON(path.join(dir, 'manifest.json'));
  const check = validateCityxGfx(manifest, {dir, deep: true});
  if (!check.ok || manifest.tiles.length !== 1 || manifest.tiles[0].key !== key) {
    const error = Error('deep validation ' + key + ': ' + check.errors.join('; '));
    error.ringFailure = {key, call: 'validateCityxGfx(manifest,{dir,deep:true})', errors: check.errors};
    throw error;
  }
}

async function buildCell(key, data) {
  const workDir = path.join(data.out, 'cells', key);
  const cell = await processCell({...data, key, workDir, retain: true});
  validateCell(workDir, key);
  // Measured wall time and process allocation belong in logs, not reproducible data.
  const {ms, heapBytes, rssBytes, peakRSSKiB, ...compact} = cell;
  atomicWrite(path.join(workDir, 'ring-cell.json.gz'), gzipSync(jsonBytes(compact), {level: 9}));
  const entry = Object.fromEntries(['records', 'sourceRecords', 'mainGzipBytes', 'fullSidecarGzipBytes', 'profiles', 'mix'].map(k => [k, cell[k]]));
  return {key, entry: {...entry, files: fileRecords(workDir, data.out)},
    resources: {ms, heapBytes, rssBytes, peakRSSKiB}};
}

function workerOptions(data) {
  // V8's inherited main-heap flag overrides resourceLimits unless removed.
  // --input-type belongs to eval/stdin callers, not this file-based worker.
  const execArgv = [];
  for (let i = 0; i < process.execArgv.length; i++) {
    const arg = process.execArgv[i];
    if (/^--(?:max[-_]old[-_]space[-_]size|input-type)(?:=|$)/.test(arg)) {
      if (!arg.includes('=')) i++;
    } else execArgv.push(arg);
  }
  return {workerData: data, execArgv,
    resourceLimits: {maxOldGenerationSizeMb: 768}};
}

export function createCellWorker(data, url = new URL(import.meta.url)) {
  // Node applies a CLI heap flag globally even with a filtered execArgv.
  // Clear that default for new isolates; the main keeps its existing heap limit.
  setFlagsFromString('--max-old-space-size=0');
  return new Worker(url, workerOptions(data));
}

function workerHandle(data) {
  const worker = createCellWorker(data);
  let pending, fatal, closing = false;
  const reject = error => { fatal = error; if (pending) {pending.reject(error); pending = null;} };
  worker.on('error', reject);
  worker.on('exit', code => { if (!closing) reject(Error('SE worker exited ' + code)); });
  worker.on('message', message => {
    if (!pending) return;
    const job = pending; pending = null;
    if (message.ok) job.resolve(message.result);
    else { const error = Error(message.error); error.ringFailure = message.ringFailure; error.key = message.key; job.reject(error); }
  });
  return {
    run(key) {
      if (fatal) return Promise.reject(fatal);
      return new Promise((resolve, reject) => {pending = {resolve, reject}; worker.postMessage({key});});
    },
    async close() { closing = true; await worker.terminate(); },
  };
}

function boxClip(a, b, x0, z0, x1, z1) {
  let lo = 0, hi = 1;
  for (const [p, d, min, max] of [[a[0], b[0] - a[0], x0, x1], [a[1], b[1] - a[1], z0, z1]]) {
    if (!d) {if (p < min || p > max) return false; continue;}
    const t0 = (min - p) / d, t1 = (max - p) / d;
    lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
    if (lo > hi) return false;
  }
  return true;
}

function lineHits(points, owned) {
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    for (let x = Math.floor(Math.min(a[0], b[0]) / TILE) - 1; x <= Math.floor(Math.max(a[0], b[0]) / TILE); x++)
      for (let z = Math.floor(Math.min(a[1], b[1]) / TILE) - 1; z <= Math.floor(Math.max(a[1], b[1]) / TILE); z++)
        if (owned.has(`${x},${z}`) && boxClip(a, b, x * TILE, z * TILE, (x + 1) * TILE, (z + 1) * TILE)) return true;
  }
  return points.some(p => owned.has(sectorKey(...p)));
}

function inside(point, ring) {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}

function polygonHits(polygon, owned) {
  const ring = polygon.outer;
  if (lineHits([...ring, ring[0]], owned)) return true;
  const minX = Math.min(...ring.map(p => p[0])), maxX = Math.max(...ring.map(p => p[0]));
  const minZ = Math.min(...ring.map(p => p[1])), maxZ = Math.max(...ring.map(p => p[1]));
  for (const key of owned) {
    const [x, z] = key.split(',').map(v => Number(v) * TILE);
    if (x > maxX || x + TILE < minX || z > maxZ || z + TILE < minZ) continue;
    for (const point of [[x, z], [x + TILE, z], [x, z + TILE], [x + TILE, z + TILE]])
      if (inside(point, ring) && !(polygon.holes ?? []).some(hole => inside(point, hole))) return true;
    for (const hole of polygon.holes ?? [])
      if (hole.some(p => p[0] >= x && p[0] <= x + TILE && p[1] >= z && p[1] <= z + TILE)) return true;
  }
  return false;
}

const pick = (value, keys) => Object.fromEntries(keys.filter(k => value[k] !== undefined).map(k => [k, value[k]]));
const rounded = n => Math.round(n * 1e9) / 1e9;
const quadrant = key => {const [x, z] = key.split(',').map(Number); return z < 0 ? x < 0 ? 'nw' : 'ne' : x < 0 ? 'sw' : 'se';};

function crossingsFor(points, meta, owned, sectors) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths.at(-1) + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = lengths.at(-1);
  if (!total) return [];
  const at = distance => {
    distance = Math.max(0, Math.min(total, distance));
    let i = 1; while (i < points.length - 1 && lengths[i] < distance) i++;
    const t = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return [0, 1].map(j => points[i - 1][j] + t * (points[i][j] - points[i - 1][j]));
  };
  const ownerKey = sectorKey(...at(total / 2)), found = new Map();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b[0] - a[0], dz = b[1] - a[1], length = lengths[i] - lengths[i - 1];
    if (!length) continue;
    const events = [];
    for (const axis of [0, 1]) {
      const d = b[axis] - a[axis]; if (!d) continue;
      for (let n = Math.ceil(Math.min(a[axis], b[axis]) / TILE); n <= Math.floor(Math.max(a[axis], b[axis]) / TILE); n++)
        events.push({t: (n * TILE - a[axis]) / d, kind: 'cell'});
    }
    for (const radius of [R.CORE, R.BAND, R.ROAD, R.AB]) {
      const A = dx * dx + dz * dz, B = 2 * (a[0] * dx + a[1] * dz), C = a[0] ** 2 + a[1] ** 2 - radius ** 2;
      const disc = B * B - 4 * A * C;
      if (disc <= 0) continue; // tangency is not a radial crossing
      for (const t of [(-B - Math.sqrt(disc)) / (2 * A), (-B + Math.sqrt(disc)) / (2 * A)])
        if (t >= 0 && t <= 1) events.push({t, kind: 'radial', radius});
    }
    for (const event of events) {
      const distance = lengths[i - 1] + event.t * length;
      const before = at(distance - 1e-5), after = at(distance + 1e-5);
      const beforeKey = sectorKey(...before), afterKey = sectorKey(...after);
      const point = [rounded(a[0] + event.t * dx), rounded(a[1] + event.t * dz)];
      if (event.kind === 'cell' && (beforeKey === afterKey || owned.has(beforeKey) === owned.has(afterKey))) continue;
      if (event.kind === 'radial' && !owned.has(sectorKey(...point))) continue;
      if (event.kind === 'radial' && (Math.hypot(...before) < event.radius) === (Math.hypot(...after) < event.radius)) continue;
      const outbound = owned.has(beforeKey), fromKey = event.kind === 'cell' && !outbound ? afterKey : beforeKey;
      const toKey = event.kind === 'cell' && !outbound ? beforeKey : afterKey;
      const toQuadrant = event.kind === 'radial' ? event.radius === R.AB ? 'ringB' : 'core'
        : !sectors.has(toKey) ? 'core' : quadrant(toKey) !== 'se' ? quadrant(toKey) : 'ringB';
      const identity = `${meta.edgeId}:${event.kind}:${event.radius ?? ''}:${rounded(distance)}`;
      found.set(identity, {id: identity, kind: event.kind, ...(event.radius ? {radius: event.radius} : {}),
        ...(event.kind === 'radial' ? {radialDirection: Math.hypot(...before) < event.radius ? 'outward' : 'inward'} : {}),
        ...meta, ownerKey, fromKey, toKey, toQuadrant, point,
        oneway: event.kind === 'cell' && !outbound ? -meta.oneway : meta.oneway,
        sourceDirection: event.kind === 'cell' && !outbound ? 'inbound' : 'outbound'});
    }
  }
  return [...found.values()];
}

/** R0-only auxiliary inventories. Whole intersecting geometries retain source IDs. */
export function buildInventories({ringData = RING_DATA, ownedKeys, sourceRingByKey}) {
  const owned = new Set(ownedKeys), sectors = new Map(readRing(ringData, 'sectors').sectors.map(s => [s.key, s]));
  const graph = readRing(ringData, 'graph'), roads = readRing(ringData, 'roads');
  const edges = graph.edges.filter(e => lineHits(e.pts, owned));
  const nodeIds = new Set(edges.flatMap(e => [e.a, e.b]));
  const nodes = graph.nodes.filter(n => nodeIds.has(n.id) || owned.has(sectorKey(n.x, n.z))).map(n => pick(n, ['id', 'x', 'z']));
  const bridges = readRing(ringData, 'bridges').bridges.filter(b => b.sectors.some(k => owned.has(k))).map(b => ({
    ...pick(b, ['id', 'hw', 'c', 'bridge', 'layer', 'len', 'sectors', 'inPieces']), layer: b.layer ?? 0,
    crossings: (b.crossings ?? []).map(c => pick(c, ['kind', 'id'])), rendered: false,
  }));
  const crossings = edges.flatMap(e => crossingsFor(e.pts, {edgeId: `graph:${e.w}:${e.s}`, source: 'graph',
    nodeIds: [e.a, e.b], layer: e.layer ?? 0, oneway: e.ow ?? 0, bridge: !!e.br}, owned, sectors));
  for (const [kind, pieces] of [['road', roads.roads], ['alley', roads.alleys]])
    for (const road of pieces) if (lineHits(road.pts, owned)) crossings.push(...crossingsFor(road.pts, {
      edgeId: `${kind}:${road.id}:${sha(JSON.stringify(road.pts)).slice(0, 16)}`, source: kind,
      nodeIds: [road.n0, road.n1], layer: road.layer ?? 0, oneway: road.traffic?.oneway ?? 0, bridge: !!road.bridge,
    }, owned, sectors));
  const water = readRing(ringData, 'water').polygons.filter(p => polygonHits(p, owned))
    .map(p => pick(p, ['id', 'kind', 'outer', 'holes', 'area']));
  const poi = readRing(ringData, 'poi_candidates'), candidates = [];
  for (const category of ['markets', 'fronts', 'busStops', 'destinations']) for (const row of poi[category]) {
    const key = sectorKey(row.x, row.z); if (!owned.has(key)) continue;
    const rejection = row.rejectionReason ?? (row.unsnapped ? 'R0 bus stop has no accepted road snap' : null);
    const eligible = row.eligible !== false && !rejection;
    candidates.push({...pick(row, ['id', 'x', 'z', 'kind', 'buildingId', 'area', 'areaHa', 'stallsEstimate', 'streetClass', 'score', 'sourceIds', 'sourceEdge', 'routeM', 'crowM', 'edge', 'frontage', 'snap', 'road', 'unsnapped', 'hub']),
      category, key, sourceRing: sourceRingByKey[key], candidateOnly: true, eligible,
      reason: eligible ? 'R0 candidate; integration and gameplay approval pending' : String(rejection ?? 'R0 ineligible')});
  }
  return {
    'seams.json': {schema: 'hp.ring-a.seams/1', quadrant: 'se', ownership: 'whole-edge arc midpoint cell',
      crossings: crossings.sort((a, b) => compare(a.id, b.id))},
    'graph.json.gz': {schema: 'hp.ring.graph/1', quadrant: 'se', nodes,
      edges: edges.map(e => pick(e, ['w', 's', 'a', 'b', 'c', 'hw', 'len', 'ow', 'br', 'tn', 'layer', 'pts'])), bridges},
    'water.json.gz': {schema: 'hp.ring.water/1', quadrant: 'se', polygons: water},
    'rows.proposed.json': {schema: 'hp.ring-a.rows-proposed/1', quadrant: 'se', candidateOnly: true,
      candidates: candidates.sort((a, b) => compare(a.id, b.id))},
  };
}

export function budgetRecord(cells) {
  const options = readJSON(path.join(ROOT, 'docs/gfx/ring_options.json')), profiles = {};
  for (const tier of TIERS) {
    const references = {options: options.profiles[tier].perCell, ringBudget: RING_BUDGET[tier].source.perCell};
    const metrics = {};
    for (const metric of ['calls', 'tris', 'geometryBytes']) {
      const values = Object.values(cells).map(c => c.profiles[tier][metric]);
      const summary = {p95: p95(values), max: Math.max(...values), sum: values.reduce((a, b) => a + b, 0)};
      metrics[metric] = {...summary, maxKeys: Object.keys(cells).filter(k => cells[k].profiles[tier][metric] === summary.max),
        ratios: Object.fromEntries(Object.entries(references).map(([name, ref]) => [name,
          Object.fromEntries(Object.entries(summary).map(([stat, value]) => [stat, value / ref[metric]]))]))};
    }
    profiles[tier] = {samples: Object.keys(cells).length, references, metrics};
  }
  return {basis: 'hp.gfx.ring-options/1', claim: 'none', fits: null, profiles};
}

// Record every relative module reachable through the driver's shared imports.
function toolShas() {
  const result = {}, visited = new Set();
  const visit = file => {
    if (visited.has(file)) return; visited.add(file);
    const bytes = fs.readFileSync(file), relative = path.relative(ROOT, file).split(path.sep).join('/');
    if (file !== fileURLToPath(import.meta.url)) result[relative] = sha(bytes);
    if (!/\.[cm]?js$/.test(file)) return;
    for (const match of bytes.toString('utf8').matchAll(/(?:from\s*|import\s*(?:\(\s*)?)(['"])(\.[^'"]+)\1/g)) {
      const next = path.resolve(path.dirname(file), match[2]);
      if (next.startsWith(ROOT) && fs.existsSync(next) && fs.statSync(next).isFile()) visit(next);
    }
  };
  visit(fileURLToPath(import.meta.url));
  return Object.fromEntries(sorted(Object.keys(result)).map(k => [k, result[k]]));
}

export async function buildRingASector({input, out, scratch}) {
  if (!input || !out || !scratch) throw Error('input, out and scratch are required');
  input = path.resolve(input); out = path.resolve(out); scratch = path.resolve(scratch);
  if ([out, scratch].some(dir => dir === input || dir.startsWith(input + path.sep)) ||
    out === scratch || out.startsWith(scratch + path.sep) || scratch.startsWith(out + path.sep)) throw Error('input/out/scratch must be disjoint');
  for (const dir of [out, scratch]) {
    fs.mkdirSync(dir, {recursive: true});
    if (fs.readdirSync(dir).length) throw Error('fresh directory required: ' + (dir === out ? 'out' : 'scratch'));
  }
  const pins = verifyInputs({input}), started = performance.now();
  console.log(JSON.stringify({stage: 'verified', keys: pins.ownedKeys.length, csvSha256: pins.csvSha256}));
  const partition = await withDarwinResourceAdapter({scaleDir: scratch}, () => partitionRing({
    csv: path.join(input, 'overture/ov_ring.csv'), ringData: RING_DATA, scaleDir: scratch, out: scratch,
  }));
  console.log(JSON.stringify({stage: 'partition', counts: partition.counts, spillPeakBytes: partition.spillPeakBytes,
    resourceEvidence: 'darwin-adapter: cgroup=process RSS', resources: partition.resources}));
  const data = {out, rowsDir: partition.rowsDir, contextDir: partition.contextDir, ringData: RING_DATA};
  const workers = Array.from({length: 3}, () => workerHandle(data));
  let done = 0;
  const results = await runCellQueue(pins.ownedKeys, workers, result => {
    done++;
    console.log(JSON.stringify({stage: 'cell', done, key: result.key, records: result.entry.records,
      sourceRecords: result.entry.sourceRecords, ...result.resources}));
  });
  const cells = Object.fromEntries(results.map(r => [r.key, r.entry]));
  const inventories = {}, externalInventories = {};
  for (const [name, value] of Object.entries(buildInventories({...pins}))) {
    const bytes = /\.gz$/.test(name) ? gzipSync(jsonBytes(value), {level: 9}) : jsonBytes(value);
    atomicWrite(path.join(out, name), bytes); inventories[name] = sha(bytes);
    if (bytes.length > 1.5 * 1024 ** 2) externalInventories[name] = {bytes: bytes.length, sha256Raw: sha(bytes)};
  }
  const hostItems = results.flatMap(r => r.entry.mix.filter(m => m.overCap && !m.waived)
    .map(m => ({kind: 'HOST', key: r.key, reason: 'family cap exceeded without waiver; no retyping', mix: m})));
  const index = {schema: 'hp.ring-a.sector/1', quadrant: 'se', tile: TILE, playableRadius: R.AB,
    ownedKeys: pins.ownedKeys, sourceRingByKey: pins.sourceRingByKey,
    sources: {csvSha256: pins.csvSha256, sectorsSha256: pins.sectorsSha256, toolShas: toolShas()},
    cells, inventories, ...(Object.keys(externalInventories).length ? {externalInventories} : {}),
    budget: budgetRecord(cells), hostItems, determinism: {independentRuns: 1, rawEqual: null, semanticEqual: null},
    status: 'interim-data; runtime integration pending'};
  atomicJson(path.join(out, 'sector.json'), index);
  const committedBytes = fs.statSync(path.join(out, 'sector.json')).size + INVENTORIES.filter(f => !externalInventories[f])
    .reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0);
  if (committedBytes > 4 * 1024 ** 2) throw Error('committed index/inventories exceed 4 MiB');
  console.log(JSON.stringify({stage: 'complete', keys: done, records: results.reduce((n, r) => n + r.entry.records, 0),
    ms: performance.now() - started, peakRSSKiB: process.resourceUsage().maxRSS, committedBytes, hostItems: hostItems.length}));
  return index;
}

export function checkSectors(a, b) {
  if (fs.realpathSync(a) === fs.realpathSync(b)) throw Error('independent output directories required');
  const left = readJSON(path.join(a, 'sector.json')), right = readJSON(path.join(b, 'sector.json'));
  const {determinism: ld, ...l} = left, {determinism: rd, ...r} = right;
  if (!equal(l, r)) throw Error('sector index differs between independent runs');
  if (left.ownedKeys.length !== 146 || new Set(left.ownedKeys).size !== 146 ||
    !equal(sorted(Object.keys(left.cells)), left.ownedKeys) || !equal(left.ownedKeys, quadrantKeys(readRing(RING_DATA, 'sectors'))))
    throw Error('check requires exactly 146 unique owned keys');
  let files = 0;
  for (const key of left.ownedKeys) {
    for (const dir of [a, b]) {
      const cellDir = path.join(dir, 'cells', key); validateCell(cellDir, key);
      const actual = fileRecords(cellDir, dir);
      if (!equal(actual, left.cells[key].files)) throw Error('cell raw/semantic hash mismatch: ' + key);
    }
    files += left.cells[key].files.length;
  }
  for (const file of INVENTORIES) for (const dir of [a, b])
    if (sha(fs.readFileSync(path.join(dir, file))) !== left.inventories[file]) throw Error('inventory hash mismatch: ' + file);
  const evidence = {independentRuns: 2, keys: 146, files, deepValid: true, rawEqual: true, semanticEqual: true, inventoriesEqual: true};
  // Only a successful comparison may promote either index to double-run evidence.
  for (const [dir, index] of [[a, left], [b, right]]) atomicJson(path.join(dir, 'sector.json'), {...index, determinism: evidence});
  return evidence;
}

async function main(args) {
  if (args[0] === '--check' && args.length === 3) {console.log(JSON.stringify(checkSectors(args[1], args[2]))); return;}
  const options = {}, names = {'--input': 'input', '--out': 'out', '--scratch': 'scratch'};
  for (let i = 0; i < args.length; i += 2) {
    const name = names[args[i]], value = args[i + 1];
    if (!name || !value || value.startsWith('--') || Object.hasOwn(options, name)) throw Error('invalid argument: ' + args[i]);
    options[name] = value;
  }
  await buildRingASector(options);
}

if (!isMainThread) {
  parentPort.on('message', async ({key}) => {
    try { parentPort.postMessage({ok: true, result: await buildCell(key, workerData)}); }
    catch (error) {parentPort.postMessage({ok: false, key, error: error.stack, ringFailure: error.ringFailure ?? null});}
  });
} else if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(JSON.stringify({stage: 'failure', key: error.key ?? error.ringFailure?.key ?? null,
      error: error.message, ringFailure: error.ringFailure ?? null}));
    process.exitCode = 1;
  });
}
