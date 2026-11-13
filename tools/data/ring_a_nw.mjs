// Offline NW inventory and retained XB8c1 cells. No runtime registration.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import { fork } from 'node:child_process';
import { getHeapStatistics } from 'node:v8';
import { readRing, R, TILE, sectorKey } from './ring_common.mjs';
import { gridSegments, midpoint, boundsOf, clipSegment } from './ring_lib/geometry.mjs';
import { pointInPolygon } from './ring_water.mjs';
import { compare, runCellQueue, atomicJson, atomicWrite } from '../gfx/ring_lib/stream.mjs';
import { validateCityxGfx } from '../gfx/cityx_schema.mjs';
import { p95 } from '../gfx/ring_budget.mjs';
import { RING_BUDGET } from '../../js/gfx/budget.js';
import { withDarwinResourceAdapter } from '../qa/mac/ring_env_probe.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RING_DATA = path.join(ROOT, 'tools/data/ring');
const CSV_SHA = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const SECTORS_SHA = '51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768';
const PROFILES = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const METRICS = ['calls', 'tris', 'geometryBytes'];
const INVENTORIES = ['seams.json', 'graph.json.gz', 'water.json.gz', 'rows.proposed.json'];
const RESOURCE_EVIDENCE = 'darwin-adapter: cgroup=process RSS';
const WORKER_HEAP_MIB = 768;
const MAX_WORKER_HEAP_BYTES = (WORKER_HEAP_MIB + 256) * 1048576;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = file => JSON.parse(fs.readFileSync(file));
const canonical = value => JSON.stringify(value) + '\n';
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ordered = entries => Object.fromEntries(entries.sort(([a], [b]) => compare(a, b)));
const pick = (value, keys) => Object.fromEntries(keys.filter(k => value[k] !== undefined).map(k => [k, value[k]]));
const within = (root, file) => file === root || file.startsWith(root + path.sep);
const round = x => Math.round(x * 1e7) / 1e7 || 0;
const roundedPoint = p => p.map(round);
const bridgeFlag = value => Boolean(value) && value !== 'no' && value !== '0';

/** Closed square/disc intersection, using original integer sector coordinates. */
export function quadrantKeys(sectors) {
  if (sectors?.schema !== 'hp.ring.sectors/1' || !Array.isArray(sectors.sectors))
    throw Error('sectors schema required');
  return sectors.sectors.filter(s => {
    if (s.key !== `${s.x},${s.z}` || !Number.isInteger(s.x) || !Number.isInteger(s.z))
      throw Error('invalid sector key');
    const dx = Math.max(s.x * TILE, 0, -(s.x + 1) * TILE);
    const dz = Math.max(s.z * TILE, 0, -(s.z + 1) * TILE);
    return s.x < 0 && s.z < 0 && dx * dx + dz * dz <= R.AB * R.AB;
  }).map(s => s.key).sort(compare);
}

/** Pure gate: synthetic key/pin failures never need a CSV parse or partition. */
export function verifyInputs({ sector, sectors, sectorsSha256, csvSha256,
  sourceCsvSha256, manifestCsvSha256 } = {}) {
  if (sector?.schema !== 'hp.ring-a.input/1' || sector.quadrant !== 'nw'
    || sector.tile !== TILE || sector.playableRadius !== R.AB) throw Error('NW input schema/tile/radius mismatch');
  if ([csvSha256, sourceCsvSha256, manifestCsvSha256].some(s => s !== CSV_SHA))
    throw Error('CSV sha256 pin mismatch');
  if (sectorsSha256 !== SECTORS_SHA || sector.source?.sha256 !== sectorsSha256)
    throw Error('sectors sha256 pin mismatch');
  const keys = quadrantKeys(sectors);
  if (!Array.isArray(sector.ownedKeys) || keys.length !== 146
    || new Set(keys).size !== keys.length || new Set(sector.ownedKeys).size !== keys.length
    || !equal([...sector.ownedKeys].sort(compare), keys)) throw Error('owned key drift');
  const byKey = new Map(sectors.sectors.map(s => [s.key, s]));
  const sourceRingByKey = ordered(keys.map(key => [key, byKey.get(key).ring]));
  if (!sector.sourceRingByKey || !equal(Object.keys(sector.sourceRingByKey).sort(compare), keys)
    || keys.some(key => sector.sourceRingByKey[key] !== sourceRingByKey[key])) throw Error('source ring key drift');
  return { ownedKeys: keys, sourceRingByKey, csvSha256, sectorsSha256 };
}

function readInputs(input) {
  const sector = json(path.join(input, 'sector.json'));
  const manifest = json(path.join(input, 'MANIFEST.json'));
  const overture = json(path.join(input, 'OVERTURE_MANIFEST.json'));
  const source = json(path.join(input, 'overture/ov_ring.source.json'));
  const csv = path.join(input, 'overture/ov_ring.csv');
  // Box-era documents in MANIFEST are superseded. Verify only the binding inputs.
  const allowed = ['sector.json', 'OVERTURE_MANIFEST.json', 'overture/ov_ring.csv', 'overture/ov_ring.source.json'];
  for (const file of allowed) {
    const entry = manifest.files?.find(e => e.path === file);
    const raw = fs.readFileSync(path.join(input, file));
    if (!entry || raw.length !== entry.bytes || hash(raw) !== entry.sha256)
      throw Error('attachment sha256/bytes mismatch: ' + file);
  }
  for (const file of ['overture/ov_ring.csv', 'overture/ov_ring.source.json']) {
    const entry = overture.files?.find(e => e.path === file);
    const expected = manifest.files.find(e => e.path === file);
    if (!entry || entry.sha256 !== expected.sha256 || entry.bytes !== expected.bytes)
      throw Error('Overture manifest sha256/bytes mismatch: ' + file);
  }
  const sectorsBytes = fs.readFileSync(path.join(RING_DATA, 'sectors.json'));
  const verified = verifyInputs({ sector, sectors: JSON.parse(sectorsBytes),
    sectorsSha256: hash(sectorsBytes), csvSha256: hash(fs.readFileSync(csv)),
    sourceCsvSha256: source.sha256, manifestCsvSha256: json(path.join(RING_DATA, 'MANIFEST.json')).runs?.R0b?.csvSha });
  return { ...verified, csv, inputSectorSha256: hash(fs.readFileSync(path.join(input, 'sector.json'))) };
}

// Include relative static/dynamic imports, re-exports and loader registrations,
// recursively. Hashes use repository-relative names; no checkout/host path leaks.
function importedToolShas() {
  const seen = new Set(), shas = {};
  function visit(file) {
    if (seen.has(file) || !within(ROOT.replace(/\/$/, ''), file)) return;
    seen.add(file);
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw Error('shared import unavailable: ' + path.relative(ROOT, file));
    const raw = fs.readFileSync(file), relative = path.relative(ROOT, file).split(path.sep).join('/');
    if (file !== fileURLToPath(import.meta.url)) shas[relative] = hash(raw);
    if (!/\.(?:mjs|js)$/.test(file)) return;
    const source = raw.toString();
    const statics = /^\s*(?:import|export)\s+(?:[^;'"]*?\s+from\s*)?['"](\.[^'"]+)['"]/gm;
    const dynamics = /\b(?:import|register)\s*\(\s*['"](\.[^'"]+)['"]/g;
    for (const pattern of [statics, dynamics]) for (const match of source.matchAll(pattern))
      visit(path.resolve(path.dirname(file), match[1]));
  }
  visit(fileURLToPath(import.meta.url));
  // The partition and cell modules are loaded lazily in their owning threads.
  visit(path.join(ROOT, 'tools/gfx/ring_scale.mjs'));
  visit(path.join(ROOT, 'tools/gfx/ring_lib/cell.mjs'));
  return ordered(Object.entries(shas));
}

function fileList(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => compare(a.name, b.name)).flatMap(entry => {
    const relative = prefix + entry.name, file = path.join(dir, entry.name);
    if (entry.isSymbolicLink()) throw Error('symlink in retained payload');
    return entry.isDirectory() ? fileList(file, relative + '/') : entry.isFile() ? [relative] : [];
  });
}
function fileEvidence(dir, prefix = '') {
  return fileList(dir).map(relative => {
    const raw = fs.readFileSync(path.join(dir, relative));
    const decoded = relative.endsWith('.gz') ? gunzipSync(raw) : raw;
    const semantic = /\.json(?:\.gz)?$/.test(relative)
      ? Buffer.from(decoded.toString('utf8').replaceAll('\r\n', '\n')) : decoded;
    return { path: prefix + relative, bytes: raw.length, sha256Raw: hash(raw), sha256Semantic: hash(semantic) };
  });
}
function validateCell(dir, key) {
  const manifest = json(path.join(dir, 'manifest.json'));
  const checked = validateCityxGfx(manifest, { dir, deep: true });
  if (!checked.ok || checked.tiles !== 1 || manifest.tiles[0].key !== key) {
    const error = Error('deep cell validation ' + key + ': ' + checked.errors.slice(0, 8).join('; ')
      + ' (' + checked.errors.length + ' errors)');
    error.validation = checked;
    throw error;
  }
}

function workerHandle(options) {
  // Worker resourceLimits inherit the parent's V8 limit on this Node build.
  // A separate V8 process must receive its own explicit heap flag.
  const execArgv = [];
  for (let i = 0; i < process.execArgv.length; i++) {
    if (/^--max[-_]old[-_]space[-_]size=/.test(process.execArgv[i])) continue;
    if (/^--max[-_]old[-_]space[-_]size$/.test(process.execArgv[i])) { i++; continue; }
    execArgv.push(process.execArgv[i]);
  }
  execArgv.push(`--max-old-space-size=${WORKER_HEAP_MIB}`);
  const worker = fork(fileURLToPath(import.meta.url), ['--worker'], {
    execArgv, cwd: ROOT, stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
  let pending, stopped, startResolve, startReject;
  const ready = new Promise((resolve, reject) => { startResolve = resolve; startReject = reject; });
  const exited = new Promise(resolve => worker.once('close', resolve));
  const reject = error => { stopped = error; startReject(error); pending?.reject(error); pending = null; };
  worker.on('message', message => {
    if (message.type === 'ready') {
      console.log(JSON.stringify({ stage: 'worker-start', slot: options.slot, ...message }));
      if (!message.ok || !Number.isFinite(message.heapLimitBytes) || message.heapLimitBytes > MAX_WORKER_HEAP_BYTES)
        reject(Error('worker heap limit exceeds 768 MiB + 256 MiB slack: ' + message.heapLimitBytes));
      else startResolve(message);
      return;
    }
    const current = pending; pending = null;
    if (!current) return;
    if (message.ok) current.resolve(message);
    else {
      const error = Error(message.error); error.key = message.key; error.ringFailure = message.ringFailure;
      error.validation = message.validation; error.measurement = message.measurement; error.telemetry = message.telemetry;
      current.reject(error);
    }
  });
  worker.on('error', reject);
  worker.on('exit', code => reject(Error('own cell worker exited ' + code)));
  worker.send({ type: 'init', options });
  return {
    ready,
    async run(key) {
      await ready;
      if (stopped) return Promise.reject(stopped);
      if (pending) throw Error('own worker queue overflow');
      return new Promise((resolve, reject) => { pending = { resolve, reject }; worker.send({ key }); });
    },
    async close() { await ready.catch(() => {}); if (worker.connected) worker.send({ type: 'close' }); await exited; },
  };
}

async function runWorker(workerData) {
  const heapLimitBytes = getHeapStatistics().heap_size_limit;
  const ok = Number.isFinite(heapLimitBytes) && heapLimitBytes <= MAX_WORKER_HEAP_BYTES;
  if (!ok) {
    process.send({ type: 'ready', ok, heapLimitBytes, maxHeapBytes: MAX_WORKER_HEAP_BYTES });
    process.exitCode = 1; process.disconnect(); return;
  }
  const { processCell } = await import('../gfx/ring_lib/cell.mjs');
  process.on('message', async function handle({ key, type }) {
    if (type === 'close') { process.removeListener('message', handle); process.disconnect(); return; }
    let measured;
    try {
      const dir = path.join(workerData.out, 'cells', key);
      measured = await processCell({ key, rowsDir: workerData.rowsDir, contextDir: workerData.contextDir,
        ringData: RING_DATA, workDir: dir, retain: true });
      validateCell(dir, key);
      // XB8c1 compact measurement contains volatile telemetry. Keep telemetry in
      // logs, and the remaining compact contract byte-stable in the payload.
      const { ms, heapBytes, rssBytes, peakRSSKiB, ...compact } = measured;
      atomicWrite(path.join(dir, 'ring-cell.json.gz'), gzipSync(canonical(compact), { level: 9, mtime: 0 }));
      const cell = pick(compact, ['records', 'sourceRecords', 'mainGzipBytes', 'fullSidecarGzipBytes', 'profiles', 'mix']);
      cell.files = fileEvidence(dir, `cells/${key}/`);
      process.send({ ok: true, key, cell, telemetry: { ms, heapBytes, rssBytes, peakRSSKiB, heapLimitBytes } });
    } catch (error) {
      process.send({ ok: false, key, error: error.message, ringFailure: error.ringFailure ?? null,
        validation: error.validation ?? null,
        measurement: measured ? pick(measured, ['schema', 'key', 'records', 'sourceRecords', 'mainGzipBytes',
          'fullSidecarGzipBytes', 'profiles', 'mix']) : null,
        telemetry: measured ? { ...pick(measured, ['ms', 'heapBytes', 'rssBytes', 'peakRSSKiB']),
          heapLimitBytes } : null });
    }
  });
  process.send({ type: 'ready', ok, heapLimitBytes, maxHeapBytes: MAX_WORKER_HEAP_BYTES });
}

function quadrant(key, sectors) {
  const s = sectors.get(key);
  if (!s) return 'core';
  const [x, z] = key.split(',').map(Number);
  const dx = Math.max(x * TILE, 0, -(x + 1) * TILE), dz = Math.max(z * TILE, 0, -(z + 1) * TILE);
  if (dx * dx + dz * dz > R.AB * R.AB) return 'ringB';
  return (z < 0 ? 'n' : 's') + (x < 0 ? 'w' : 'e');
}
function keyBox(key) {
  const [x, z] = key.split(',').map(Number);
  return { minX: x * TILE, maxX: (x + 1) * TILE, minZ: z * TILE, maxZ: (z + 1) * TILE };
}
function candidateKeys(points, owned) {
  const box = boundsOf(points), keys = [];
  const minX = Math.floor(box.minX / TILE) - 1, maxX = Math.floor(box.maxX / TILE);
  const minZ = Math.floor(box.minZ / TILE) - 1, maxZ = Math.floor(box.maxZ / TILE);
  for (let x = Math.max(-14, minX); x <= Math.min(-1, maxX); x++)
    for (let z = Math.max(-14, minZ); z <= Math.min(-1, maxZ); z++) {
      const key = `${x},${z}`;
      if (owned.has(key)) keys.push(key);
    }
  return keys;
}
function lineKeys(points, owned) {
  return candidateKeys(points, owned).filter(key => {
    const box = keyBox(key);
    return points.slice(1).some((b, i) => clipSegment(points[i], b, box));
  }).sort(compare);
}
function polygonKeys(polygon, owned) {
  return candidateKeys(polygon.outer, owned).filter(key => {
    const box = keyBox(key), { minX, maxX, minZ, maxZ } = box;
    if ([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]]
      .some(([x, z]) => pointInPolygon(x, z, polygon.outer, polygon.holes))) return true;
    return [polygon.outer, ...polygon.holes].some(ring => ring.some((p, i) => clipSegment(p, ring[(i + 1) % ring.length], box)));
  }).sort(compare);
}
function radialHits(a, b, radius) {
  const dx = b[0] - a[0], dz = b[1] - a[1], A = dx * dx + dz * dz;
  if (!A) return [];
  const B = 2 * (a[0] * dx + a[1] * dz), C = a[0] ** 2 + a[1] ** 2 - radius ** 2;
  const D = B * B - 4 * A * C;
  if (D <= 0) return []; // Tangency is contact, not a radial crossing.
  return [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]
    .filter(t => t >= 0 && t <= 1);
}
function radialRegion(radius, inside) {
  return radius === R.AB ? (inside ? 'ringA' : 'ringB')
    : radius === R.CORE ? (inside ? 'core' : 'core-band')
      : radius === R.BAND ? (inside ? 'core-band' : 'ringA')
        : (inside ? 'core-road' : 'ring-road');
}

function inventories(out, ownedKeys, sourceRingByKey) {
  const owned = new Set(ownedKeys), sectors = new Map(readRing(RING_DATA, 'sectors').sectors.map(s => [s.key, s]));
  const graph = readRing(RING_DATA, 'graph'), roads = readRing(RING_DATA, 'roads');
  const water = readRing(RING_DATA, 'water'), bridges = readRing(RING_DATA, 'bridges');
  const poi = readRing(RING_DATA, 'poi_candidates');
  const crossings = new Map();
  const edgeId = e => `${e.w}:${e.s}:${e.a}:${e.b}`;
  function ports(source, id, line, meta) {
    if (line.length < 2) return;
    const ownerKey = sectorKey(...midpoint(line));
    const common = { source, edgeId: id, ...meta, ownerKey, ownerQuadrant: quadrant(ownerKey, sectors) };
    function add(kind, fromKey, toKey, point, extra = {}) {
      const toQuadrant = extra.toQuadrant ?? quadrant(toKey, sectors);
      const rounded = roundedPoint(point);
      const identity = [source, id, kind, extra.radius ?? null, rounded, fromKey, toKey];
      const port = { id: 'seam:' + hash(JSON.stringify(identity)).slice(0, 24), kind, ...common,
        point: rounded, fromKey, toKey, toQuadrant, pairKey: [fromKey, toKey].sort(compare).join('|'),
        sides: [{ key: fromKey, quadrant: 'nw' }, { key: toKey, quadrant: toQuadrant }], ...extra };
      crossings.set(port.id, port);
    }
    let previous;
    for (const segment of gridSegments(line)) {
      if (previous && previous.key !== segment.key && owned.has(previous.key) !== owned.has(segment.key)) {
        const fromKey = owned.has(previous.key) ? previous.key : segment.key;
        const toKey = owned.has(previous.key) ? segment.key : previous.key;
        add('cell', fromKey, toKey, segment.p);
      }
      previous = segment;
    }
    for (let i = 1; i < line.length; i++) for (const radius of [R.CORE, R.BAND, R.ROAD, R.AB]) {
      const a = line[i - 1], b = line[i];
      for (const t of radialHits(a, b, radius)) {
        const point = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
        const key = sectorKey(...point);
        if (!owned.has(key)) continue;
        const toQuadrant = radius === R.AB ? 'ringB' : 'core';
        add('radial', key, key, point, { radius, toQuadrant,
          fromRegion: radialRegion(radius, radius === R.AB), toRegion: radialRegion(radius, radius !== R.AB) });
      }
    }
  }
  const selectedEdges = [];
  for (const edge of graph.edges) {
    const keys = lineKeys(edge.pts, owned);
    if (keys.length) selectedEdges.push({ ...pick(edge, ['w', 's', 'a', 'b', 'c', 'hw', 'len', 'ow', 'br', 'tn', 'layer', 'pts']), ownedKeys: keys });
    ports('graph', edgeId(edge), edge.pts, { nodeIds: [edge.a, edge.b], layer: Number(edge.layer ?? 0),
      oneway: edge.ow ?? 0, bridge: bridgeFlag(edge.br) });
  }
  for (const [source, lines] of [['road', roads.roads], ['alley', roads.alleys]]) {
    for (const [index, road] of lines.entries()) {
      ports(source, `${road.id}:${index}`, road.pts, { wayId: road.id,
        nodeIds: [road.n0, road.n1].filter(id => id !== undefined), layer: Number(road.layer ?? 0),
        oneway: road.traffic?.oneway ?? road.ow ?? 0, bridge: bridgeFlag(road.br ?? road.bridge) });
    }
  }
  const nodeIds = new Set(selectedEdges.flatMap(e => [e.a, e.b]));
  const selectedNodes = graph.nodes.filter(n => nodeIds.has(n.id) || owned.has(sectorKey(n.x, n.z)))
    .map(n => pick(n, ['id', 'x', 'z'])).sort((a, b) => compare(String(a.id), String(b.id)));
  const selectedBridges = bridges.bridges.filter(b => b.sectors.some(k => owned.has(k))).map(b => ({
    ...pick(b, ['id', 'hw', 'c', 'bridge', 'len', 'osmWet', 'terrainWet', 'world', 'inPieces']),
    layer: Number(b.layer ?? 0), sectors: b.sectors.filter(k => owned.has(k)).sort(compare),
    crossings: b.crossings.map(c => pick(c, ['kind', 'id'])), rendered: false,
  })).sort((a, b) => compare(String(a.id), String(b.id)));
  const selectedWater = water.polygons.map(p => ({ p, keys: polygonKeys(p, owned) })).filter(v => v.keys.length)
    .map(({ p, keys }) => ({ ...pick(p, ['id', 'kind', 'outer', 'holes', 'area']), ownedKeys: keys }))
    .sort((a, b) => compare(String(a.id), String(b.id)));
  const candidates = [];
  for (const group of ['markets', 'fronts', 'busStops', 'destinations']) for (const row of poi[group]) {
    const key = sectorKey(row.x, row.z);
    if (!owned.has(key)) continue;
    if (row.sector !== key || row.ring !== sourceRingByKey[key]) throw Error('POI source ring/key drift: ' + row.id);
    const reason = group === 'busStops' && (!row.snap || row.unsnapped) ? 'rejected:unsnapped'
      : group === 'destinations' && row.routeM === null ? 'rejected:unreachable'
        : 'eligible:r0-candidate';
    candidates.push({ ...pick(row, ['id', 'x', 'z', 'kind', 'src', 'buildingId', 'sourceIds', 'sourceEdge',
      'area', 'stallsEstimate', 'road', 'edge', 'frontage', 'streetClass', 'score', 'snap', 'hub', 'areaHa', 'routeM', 'crowM']),
    group, key, sourceRing: sourceRingByKey[key], eligible: reason.startsWith('eligible:'), reason });
  }
  candidates.sort((a, b) => compare(a.id, b.id));
  const values = {
    'seams.json': { schema: 'hp.ring-a.seams/1', quadrant: 'nw', tile: TILE,
      crossingOwner: 'source polyline half-length midpoint cell',
      crossings: [...crossings.values()].sort((a, b) => compare(a.id, b.id)) },
    'graph.json.gz': { schema: 'hp.ring-a.graph/1', quadrant: 'nw', sourceSchema: graph.schema,
      clipping: 'retain intersecting source edges whole, plus endpoint nodes; IDs unchanged',
      nodes: selectedNodes, edges: selectedEdges.sort((a, b) => compare(edgeId(a), edgeId(b))), bridges: selectedBridges },
    'water.json.gz': { schema: 'hp.ring-a.water/1', quadrant: 'nw', sourceSchema: water.schema,
      clipping: 'retain whole intersecting source polygons and holes; wetland remains wetland', polygons: selectedWater },
    'rows.proposed.json': { schema: 'hp.ring-a.rows-proposed/1', quadrant: 'nw', sourceSchema: poi.schema,
      candidatesOnly: true, candidates },
  };
  const hashes = {}, external = [];
  for (const file of INVENTORIES) {
    const raw = Buffer.from(canonical(values[file]));
    const bytes = file.endsWith('.gz') ? gzipSync(raw, { level: 9, mtime: 0 }) : raw;
    atomicWrite(path.join(out, file), bytes); hashes[file] = hash(bytes);
    if (bytes.length > 1.5 * 1048576) external.push(file);
  }
  return { hashes, external, counts: { seams: crossings.size, graphNodes: selectedNodes.length,
    graphEdges: selectedEdges.length, bridges: selectedBridges.length, waterPolygons: selectedWater.length, candidates: candidates.length } };
}

function budgetRecord(cells) {
  const options = json(path.join(ROOT, 'docs/gfx/ring_options.json'));
  const profiles = {};
  for (const profile of PROFILES) {
    const row = { p95: {}, max: {}, maxKey: {}, sum: {}, limits: { options: {}, ringBudget: {} },
      ratios: { options: {}, ringBudget: {} } };
    for (const metric of METRICS) {
      const values = Object.entries(cells).map(([key, cell]) => ({ key, value: cell.profiles[profile][metric] }));
      const maximum = values.slice().sort((a, b) => b.value - a.value || compare(a.key, b.key))[0];
      row.p95[metric] = p95(values.map(v => v.value));
      row.max[metric] = maximum.value; row.maxKey[metric] = maximum.key;
      row.sum[metric] = values.reduce((sum, v) => sum + v.value, 0);
      for (const [basis, limit] of [['options', options.profiles[profile].perCell[metric]],
        ['ringBudget', RING_BUDGET[profile].source.perCell[metric]]]) {
        if (!(limit > 0)) throw Error('invalid budget comparison denominator');
        row.limits[basis][metric] = limit;
        row.ratios[basis][metric] = row.p95[metric] / limit;
      }
    }
    profiles[profile] = row;
  }
  return { basis: 'hp.gfx.ring-options/1', claim: 'none', fits: null, profiles };
}

export async function buildRingASector({ input, out, scratch } = {}) {
  if (![input, out, scratch].every(p => typeof p === 'string' && p.length)) throw Error('input, out and scratch required');
  input = path.resolve(input); out = path.resolve(out); scratch = path.resolve(scratch);
  if (within(input, out) || within(out, input) || within(input, scratch) || within(scratch, input)
    || within(out, scratch) || within(scratch, out)) throw Error('input, out and scratch must be disjoint');
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error('out must be fresh');
  if (fs.existsSync(scratch) && fs.readdirSync(scratch).length) throw Error('scratch must be fresh');
  const started = performance.now(), verified = readInputs(input);
  fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(scratch, { recursive: true });
  console.log(JSON.stringify({ stage: 'verified', keys: verified.ownedKeys.length, csvSha256: verified.csvSha256 }));
  const toolShas = importedToolShas();
  const { partitionRing } = await import('../gfx/ring_scale.mjs');
  const partitionStarted = performance.now();
  const partition = await withDarwinResourceAdapter({ scaleDir: scratch },
    () => partitionRing({ csv: verified.csv, ringData: RING_DATA, scaleDir: scratch, out: scratch }));
  console.log(JSON.stringify({ stage: 'partition', wallMs: performance.now() - partitionStarted, counts: partition.counts,
    keys: partition.keys.length, spillPeakBytes: partition.spillPeakBytes, resources: partition.resources,
    resourceEvidence: RESOURCE_EVIDENCE }));
  if (verified.ownedKeys.some(key => !partition.keys.includes(key))) throw Error('partition lost owned key');
  let completed = 0;
  const workers = Array.from({ length: 3 }, (_, slot) => workerHandle({ slot, out, rowsDir: partition.rowsDir, contextDir: partition.contextDir }));
  let results;
  try {
    results = await runCellQueue(verified.ownedKeys, workers, result => {
      console.log(JSON.stringify({ stage: 'cell', key: result.key, completed: ++completed,
        records: result.cell.records, sourceRecords: result.cell.sourceRecords, ...result.telemetry }));
    });
  } catch (error) {
    atomicJson(path.join(out, 'failure.json'), { key: error.key ?? null, completed,
      error: error.message, ringFailure: error.ringFailure ?? null, validation: error.validation ?? null,
      measurement: error.measurement ?? null, telemetry: error.telemetry ?? null });
    throw error;
  }
  const cells = ordered(results.map(result => [result.key, result.cell]));
  const inventory = inventories(out, verified.ownedKeys, verified.sourceRingByKey);
  const hostItems = Object.entries(cells).filter(([, cell]) => cell.mix.some(m => m.overCap && !m.waived))
    .map(([key, cell]) => ({ kind: 'cell-mix-over-cap', key, mix: cell.mix.filter(m => m.overCap && !m.waived) }));
  const index = { schema: 'hp.ring-a.sector/1', quadrant: 'nw', tile: TILE, playableRadius: R.AB,
    ownedKeys: verified.ownedKeys, sourceRingByKey: verified.sourceRingByKey,
    sources: { csvSha256: verified.csvSha256, sectorsSha256: verified.sectorsSha256,
      inputSectorSha256: verified.inputSectorSha256, toolShas },
    resourceEvidence: RESOURCE_EVIDENCE, workerCount: 3, workerHeapMiB: 768,
    partition: { keys: partition.keys.length, counts: partition.counts, spillPeakBytes: partition.spillPeakBytes },
    cells, inventories: inventory.hashes, externalInventories: inventory.external, inventoryCounts: inventory.counts,
    budget: budgetRecord(cells), hostItems,
    determinism: { independentRuns: 1, rawEqual: null, semanticEqual: null }, status: 'measured' };
  atomicJson(path.join(out, 'sector.json'), index);
  console.log(JSON.stringify({ stage: 'finished', keys: results.length, records: results.reduce((n, r) => n + r.cell.records, 0),
    inventoryCounts: inventory.counts, externalInventories: inventory.external, hostItems: hostItems.length,
    wallMs: performance.now() - started, peakRSSKiB: process.resourceUsage().maxRSS }));
  return index;
}

function checkedOutput(dir) {
  const index = json(path.join(dir, 'sector.json'));
  const keys = quadrantKeys(readRing(RING_DATA, 'sectors'));
  if (index.schema !== 'hp.ring-a.sector/1' || index.quadrant !== 'nw' || !equal(index.ownedKeys, keys)
    || !equal(Object.keys(index.cells), keys)) throw Error('check: must contain 146 unique owned keys');
  for (const key of keys) {
    const cellDir = path.join(dir, 'cells', key);
    validateCell(cellDir, key);
    if (!equal(fileEvidence(cellDir, `cells/${key}/`), index.cells[key].files)) throw Error('check: cell hash/bytes mismatch ' + key);
  }
  for (const file of INVENTORIES) {
    if (hash(fs.readFileSync(path.join(dir, file))) !== index.inventories[file]) throw Error('check: inventory hash mismatch ' + file);
  }
  return index;
}

function checkRuns(first, second) {
  if (path.resolve(first) === path.resolve(second)) throw Error('check: independent output directories required');
  const a = checkedOutput(first), b = checkedOutput(second);
  const { determinism: ad, ...aStable } = a, { determinism: bd, ...bStable } = b;
  if (!equal(aStable, bStable)) throw Error('check: independently generated index/hashes differ');
  const determinism = { independentRuns: 2, rawEqual: true, semanticEqual: true,
    inventoriesEqual: true, indexEqual: true, cellCount: a.ownedKeys.length };
  atomicJson(path.join(first, 'sector.json'), { ...a, determinism });
  atomicJson(path.join(second, 'sector.json'), { ...b, determinism });
  return { pass: true, ...determinism, files: a.ownedKeys.reduce((n, key) => n + a.cells[key].files.length, 0),
    inventories: a.inventories };
}

async function main(args) {
  if (args.length === 1 && args[0] === '--heap-check') {
    const workers = Array.from({ length: 3 }, (_, slot) => workerHandle({ slot }));
    try { console.log(JSON.stringify({ stage: 'heap-check', workerCount: 3, workers: await Promise.all(workers.map(w => w.ready)) })); }
    finally { await Promise.all(workers.map(w => w.close())); }
    return;
  }
  if (args[0] === '--check') {
    if (args.length !== 3) throw Error('usage: --check A B');
    console.log(JSON.stringify(checkRuns(args[1], args[2]), null, 2)); return;
  }
  const options = {}, names = { '--input': 'input', '--out': 'out', '--scratch': 'scratch' };
  for (let i = 0; i < args.length; i += 2) {
    const key = names[args[i]], value = args[i + 1];
    if (!key || !value || value.startsWith('--') || options[key]) throw Error('invalid argument: ' + args[i]);
    options[key] = value;
  }
  await buildRingASector(options);
}

if (process.argv[2] === '--worker' && typeof process.send === 'function') {
  process.once('message', ({ options }) => runWorker(options).catch(error => {
    console.error(error); process.exitCode = 1; process.disconnect();
  }));
} else if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    console.error(JSON.stringify({ error: error.message, key: error.key ?? null, ringFailure: error.ringFailure ?? null }));
    process.exitCode = 1;
  });
}
