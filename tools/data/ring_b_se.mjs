// Offline SE ring-B squares. Geometry, terrain, typing and packing stay upstream.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {setFlagsFromString} from 'node:v8';
import {execFileSync} from 'node:child_process';

// Match the repository import map before loading the real RSURF/Three sources.
await import('../../tests/net/register.mjs');
const {readRing, TILE, R} = await import('./ring_common.mjs');
const {partitionRing} = await import('../gfx/ring_scale.mjs');
const {resolveRingRegion} = await import('../gfx/ring_regions.mjs');
const {ringTerrain, ringSurfaceCell, measureRingCell, RING_SEAM_TOLERANCE} =
  await import('../gfx/ring_lib/surface.mjs');
const {readHalo, readRows, atomicJson, atomicWrite, compare} = await import('../gfx/ring_lib/stream.mjs');
const {validateCityxGfx, decodeCityxDocument, decodeCityxBuffer} = await import('../gfx/cityx_schema.mjs');
const {withDarwinResourceAdapter} = await import('../qa/mac/ring_env_probe.mjs');
const {validateSidecar, hasSeamHeight, samplePortSide} = await import('./ring_seam_heights.mjs');
const {p95, sourceFingerprints} = await import('../gfx/ring_budget.mjs');
const {loadKits, prepare} = await import('../gfx/xb1_lib/data.mjs');
const {cellMix, strictAudit} = await import('../gfx/xb1_lib/cellmix.mjs');
const {assign} = await import('../../js/gfx/kits/signature.js');

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RING_DATA = path.join(ROOT, 'tools/data/ring');
const SURFACE = 'tools/gfx/ring_lib/surface.mjs';
const SIDECAR = 'content/cityx/ring_seam/se.json';
const SEAMS = 'content/cityx/ring_a/se/seams.json';
export const CSV_SHA = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
export const OWN_SHA = '84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a';
const TIERS = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const sha = value => createHash('sha256').update(value).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const bytes = value => Buffer.from(JSON.stringify(value) + '\n');
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const logicalBytes = (file, value) => Buffer.from((file.endsWith('.gz') ? gunzipSync(value) : value)
  .toString('utf8').replaceAll('\r\n', '\n'));
const failure = (owner, reason, details = {}) => Object.assign(Error(owner + ' ' + reason),
  {ringFailure: {owner, reason, ...details}});
const squareEligible = r => r.eligibleRing || !!(r.flags &&
  !r.flags.terrainWet && !r.flags.osmWet && !r.flags.sliver);

export function verifyOwnedKeys(ownedKeys, keySha256 = OWN_SHA) {
  if (!Array.isArray(ownedKeys) || ownedKeys.length !== 262 || new Set(ownedKeys).size !== 262 ||
    sha(ownedKeys.join('\n') + '\n') !== OWN_SHA || keySha256 !== OWN_SHA)
    throw Error('R2d owned key-sha drift; host refresh required');
}

export function verifyCsvPin(csvSha256, source) {
  if (csvSha256 !== CSV_SHA || source?.sha256 !== CSV_SHA ||
    read(path.join(RING_DATA, 'MANIFEST.json')).runs?.R0b?.csvSha !== CSV_SHA)
    throw Error('R2d CSV pin mismatch');
}

export function ownedKeys() {
  const sectors = readRing(RING_DATA, 'sectors').sectors;
  const own = sectors.filter(s => s.ring === 'B' && s.world !== 'out' && s.rMin > R.AB && s.x >= 0 && s.z >= 0)
    .sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
  verifyOwnedKeys(own);
  for (const q of ['nw', 'ne', 'sw', 'se']) {
    const overlap = read(path.join(ROOT, `content/cityx/ring_a/${q}/sector.json`)).ownedKeys.filter(k => own.includes(k));
    if (overlap.length) throw Error('R2d ring-A ownership overlap: ' + overlap.join(';'));
  }
  return own;
}

/** Consume, without reconstructing, the immutable R1/RSEAM ports and heights. */
export function seamInputs(own = ownedKeys()) {
  const sidecar = read(path.join(ROOT, SIDECAR)), seams = read(path.join(ROOT, SEAMS));
  try { validateSidecar(sidecar, 'se'); }
  catch (error) { throw failure('RSEAM', error.message); }
  if (sidecar.host.length || sidecar.sources.seamsSha256 !== sha(fs.readFileSync(path.join(ROOT, SEAMS))) ||
    sidecar.sources.surfaceSha256 !== sha(fs.readFileSync(path.join(ROOT, SURFACE))) ||
    sidecar.sources.sectorsSha256 !== sha(fs.readFileSync(path.join(RING_DATA, 'sectors.json'))) ||
    sidecar.tolerance.endpointM !== RING_SEAM_TOLERANCE.endpointM ||
    sidecar.tolerance.heightM !== RING_SEAM_TOLERANCE.heightM)
    throw failure('RSEAM', 'sidecar provenance/tolerance mismatch');
  const owned = new Set(own), ports = seams.crossings.filter(p => p.toQuadrant === 'ringB' &&
    (owned.has(p.fromKey) || owned.has(p.toKey))).sort((a, b) => compare(a.id, b.id));
  if (ports.length !== 180 || new Set(ports.map(p => p.id)).size !== 180 ||
    Object.values(sidecar.ports).filter(p => p.facing).length !== 180)
    throw failure('RSEAM', 'expected 180 unique FACING ports');
  for (const p of ports) {
    const h = sidecar.ports[p.id];
    if (!h?.facing || !h.ok || !hasSeamHeight(h, RING_SEAM_TOLERANCE) || h.edgeId !== p.edgeId ||
      h.a.key !== p.fromKey || h.b?.key !== p.toKey ||
      Math.hypot(...p.point.map((v, i) => v - h.point[i])) > RING_SEAM_TOLERANCE.endpointM)
      throw failure('RSEAM', 'invalid sidecar port ' + p.id, {port: p.id});
    for (const side of [h.a, h.b].filter(s => owned.has(s?.key)))
      if (sidecar.cells[side.key]?.surfaceSha256 !== sidecar.sources.surfaceSha256)
        throw failure('RSEAM', 'OWN surface source mismatch ' + side.key, {port: p.id});
  }
  return {sidecar, ports};
}

function files(dir, prefix = '') {
  return fs.readdirSync(dir, {withFileTypes: true}).sort((a, b) => compare(a.name, b.name))
    .flatMap(e => e.isDirectory() ? files(path.join(dir, e.name), prefix + e.name + '/') :
      e.isFile() && !e.name.endsWith('.tmp') ? [prefix + e.name] : []);
}

export function inventory(dir) {
  return files(dir).map(name => {
    const raw = fs.readFileSync(path.join(dir, name));
    return {path: name, bytes: raw.length, sha256Raw: sha(logicalBytes(name, raw)), sha256Compressed: sha(raw)};
  });
}

export function validateCell(dir, key) {
  const manifest = read(path.join(dir, 'manifest.json'));
  const validation = validateCityxGfx(manifest, {dir, deep: true});
  if (!validation.ok || manifest.tiles.length !== 1 || manifest.tiles[0].key !== key)
    throw failure('RSURF', 'deep validation ' + key, {key, errors: validation.errors});
  const tile = manifest.tiles[0], cell = decodeCityxDocument(readGzip(path.join(dir, tile.file)));
  if (cell.key !== key || !cell.meshes.ground || decodeCityxBuffer(cell.meshes.ground.position).length < 10800)
    throw failure('RSURF', 'missing full ground square ' + key, {key});
  // The schema checks packed buffers too; check every retained legacy attribute explicitly.
  for (const mesh of Object.values(cell.meshes)) for (const attr of Object.values(mesh))
    if (attr?.type && !decodeCityxBuffer(attr).every(Number.isFinite))
      throw failure('RSURF', 'nonfinite geometry ' + key, {key});
  return {manifest, tile, cell, validation};
}
const readGzip = file => JSON.parse(gunzipSync(fs.readFileSync(file)));

async function readContextRows(data, key) {
  // partitionRing retains the outer fringe but marks it ineligible for its disc
  // experiment. R2 owns complete squares. Keep the original dry/sliver rules,
  // including every neighbouring quadrant in assignment's 60 m halo.
  const rows = (await readHalo(data.rowsDir, key, 60)).filter(squareEligible), contexts = new Map();
  for (const k of new Set(rows.map(r => r.cells[0])))
    for await (const c of readRows(path.join(data.contextDir, k + '.ndjson')))
      contexts.set(c.id, {...contexts.get(c.id), ...c});
  for (const row of rows) {
    Object.assign(row, contexts.get(row.id) ?? {});
    if (row.frontDistance === null) row.frontDistance = Infinity;
  }
  return rows;
}

/** A real surface failure is retained as a minimal, source-pinned RSURF fixture. */
export async function buildCell(key, data, terrain = ringTerrain({ringData: RING_DATA})) {
  const start = performance.now(), surface = await ringSurfaceCell({key, terrain, ringData: RING_DATA, haloM: 60});
  if (!surface.cell) {
    const reason = 'unsupported bridge ' + surface.unsupported.map(b => b.wayId + ':' + b.reason).join('; ');
    const fixture = {schema: 'hp.ring-b.surface-failure/1', key, owner: 'RSURF',
      call: 'ringSurfaceCell({key,terrain:ringTerrain({ringData}),ringData,haloM:60})',
      surfaceSha256: sha(fs.readFileSync(path.join(ROOT, SURFACE))),
      r0Sources: terrain.sources, unsupported: surface.unsupported, diagnostics: surface.diagnostics};
    atomicJson(path.join(data.out, 'failures', key + '.json'), fixture);
    throw failure('RSURF', reason, fixture);
  }
  const expected = readRing(RING_DATA, 'bridges').bridges.filter(b => b.sectors.includes(key));
  const deckWays = new Set(surface.diagnostics.decks.map(d => String(d.wayId)));
  for (const bridge of expected) if (!deckWays.has(String(bridge.id)))
    throw failure('RSURF', 'missing bridge deck way ' + bridge.id + ' in ' + key, {key, wayId: bridge.id});
  if (surface.diagnostics.roadOverWater !== 0)
    throw failure('RSURF', 'roadOverWater ' + key, {key, diagnostics: surface.diagnostics});
  const seams = seamInputs(), ownPorts = [];
  for (const p of seams.ports) {
    const h = seams.sidecar.ports[p.id], side = [h.a, h.b].find(s => s?.key === key);
    if (!side) continue;
    const actual = await samplePortSide({side, port: h, cell: surface.cell, terrain});
    const dy = Math.abs(actual.y - side.y);
    const endpointDeltaM = Math.hypot(...p.point.map((v, i) => v - h.point[i]));
    const ok = ['road', 'alley', 'deck'].includes(actual.ySource) && Number.isFinite(actual.y) &&
      Number.isFinite(actual.dxz) && actual.dxz <= RING_SEAM_TOLERANCE.endpointM &&
      dy <= RING_SEAM_TOLERANCE.heightM && endpointDeltaM <= RING_SEAM_TOLERANCE.endpointM;
    const other = [h.a, h.b].find(s => s?.key !== key);
    ownPorts.push({id: p.id, edgeId: p.edgeId, point: p.point, key, actual, sidecar: side,
      dy, endpointDeltaM, ok, reverse: {fromKey: key, toKey: other.key, y: actual.y,
        yExpected: other.y, edgeId: p.edgeId, point: p.point}});
    if (!ok) throw failure('RSURF', 'surface height/endpoint mismatch ' + p.id, {key, port: ownPorts.at(-1)});
  }
  const rows = await readContextRows(data, key);
  for (const row of rows) row.groundHeight = Math.max(...row.footprint.map(p => terrain.height(...p)));
  // Halo rows remain global inputs to XB1 assignment; only this cell may be emitted.
  const base = resolveRingRegion({ring: 'B', ringData: RING_DATA});
  const region = {...base, owns([x, z], record) {
    return (record?.cells?.[0] ?? `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`) === key;
  }, ownership(record) {
    return record.src === 'band' ? 'rb-band' : record.ring === 'ringA' ? 'ring-a' : 'ring-b';
  }};
  const stage = path.join(data.out, 'staging', key), target = path.join(data.out, 'cells', key);
  fs.rmSync(stage, {recursive: true, force: true});
  const measured = await measureRingCell({key, rows, region, out: stage, retain: true, surface});
  const {manifest: cellManifest, cell} = validateCell(stage, key);
  const kits = loadKits(), prepared = prepare(rows, kits);
  // Use the shared classifier's source identity, as buildCityxGfx does. No
  // classifier, variation, LOD or dimension implementation is duplicated here.
  for (let i = 0; i < rows.length; i++) if (rows[i].sourceExact && rows[i].src !== 'band') {
    const source = prepare([{...rows[i], id: rows[i].sourceId}], kits)[0];
    prepared[i] = {...prepared[i], type: source.type, ctx: source.ctx};
  }
  const mix = cellMix(prepared, read(path.join(ROOT, 'content/gfx/cell_mix.json'))).filter(m => m.cell === key);
  const assignment = assign(prepared, kits.variants);
  const scope = new Set(prepared.flatMap((r, i) => r.cells?.includes(key) && mix.some(m => m.waived) ? [i] : []));
  const audit = strictAudit(prepared, assignment, kits.variants, scope);
  if (['G1', 'G2', 'W1', 'W2SS'].some(k => audit[k] !== 0))
    throw failure('XB1R', 'strict audit ' + key, {key, audit, mix});
  const ownIds = new Set(rows.filter(r => r.cells?.includes(key)).map(r => r.id));
  const ids = cell.kit.plan.map(p => p.id);
  if (ids.some(id => !ownIds.has(id)) || new Set(ids).size !== ids.length)
    throw failure('RSURF', 'foreign or duplicate building ' + key, {key});
  const tile = cellManifest.tiles[0];
  const decode = full => {
    const start = performance.now(), packed = readGzip(path.join(stage, tile.file));
    decodeCityxDocument(packed);
    if (full && tile.fullFile) decodeCityxDocument(readGzip(path.join(stage, tile.fullFile)), packed);
    return performance.now() - start;
  };
  const decodeLITEMs = decode(false), decodeFULLMs = decode(true);
  const {ms, heapBytes, rssBytes, peakRSSKiB, ...compact} = measured;
  const diagnostics = {...surface.diagnostics}; delete diagnostics.ms;
  atomicWrite(path.join(stage, 'ring-cell.json.gz'), gzipSync(bytes(compact), {level: 9}));
  atomicJson(path.join(stage, 'surface.json'), {key, emptyBuildings: measured.sourceRecords === 0,
    diagnostics, ports: ownPorts, bridges: expected.map(b => b.id), audit, mix});
  const entry = {key, records: measured.records, sourceRecords: measured.sourceRecords,
    profiles: measured.profiles, mainGzipBytes: measured.mainGzipBytes,
    fullSidecarGzipBytes: measured.fullSidecarGzipBytes, mix, audit, ports: ownPorts, ids,
    empty: measured.sourceRecords === 0, bridges: expected.map(b => b.id),
    elevatedWays: [...new Set(diagnostics.decks.filter(d => d.kind === 'elevated').map(d => d.wayId))],
    roadOverWater: diagnostics.roadOverWater, files: inventory(stage)};
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.rmSync(target, {recursive: true, force: true}); fs.renameSync(stage, target);
  return {entry, resources: {ms: performance.now() - start, surfaceMs: surface.diagnostics.ms,
    decodeLITEMs, decodeFULLMs, heapBytes, rssBytes, peakRSSKiB}};
}

function workerHandle(data) {
  // An inherited main heap option otherwise overrides worker resourceLimits.
  const execArgv = [];
  for (let i = 0; i < process.execArgv.length; i++) {
    const arg = process.execArgv[i];
    if (/^--(?:max[-_]old[-_]space[-_]size|input-type)(?:=|$)/.test(arg)) {
      if (!arg.includes('=')) i++;
    } else execArgv.push(arg);
  }
  setFlagsFromString('--max-old-space-size=0');
  const worker = new Worker(new URL(import.meta.url), {workerData: {r2dr: true, ...data}, execArgv,
    resourceLimits: {maxOldGenerationSizeMb: 768}});
  let pending, fatal, closing = false;
  const reject = error => {fatal = error; if (pending) {pending.reject(error); pending = null;}};
  worker.on('error', reject);
  worker.on('exit', code => {if (!closing) reject(Error('R2d worker exited ' + code));});
  worker.on('message', message => {
    if (!pending) return;
    const p = pending; pending = null;
    if (message.ok) p.resolve(message.result);
    else p.reject(Object.assign(Error(message.error), {ringFailure: message.ringFailure}));
  });
  return {run(key) {if (fatal) return Promise.reject(fatal);
    return new Promise((resolve, reject) => {pending = {resolve, reject}; worker.postMessage({key});});},
  async close() {closing = true; await worker.terminate();}};
}

function fingerprint() {
  const upstream = sourceFingerprints(ROOT);
  return {csv: CSV_SHA, own: OWN_SHA, haloM: 60, geometry: upstream.geometry, upstream: upstream.upstream,
    blobs: Object.fromEntries([
    SURFACE, 'tools/gfx/ring_lib/cell.mjs', 'tools/gfx/ring_scale.mjs', SIDECAR, SEAMS,
    'tools/data/ring_b_se.mjs', 'tools/data/ring/MANIFEST.json'].map(f => [f, sha(fs.readFileSync(path.join(ROOT, f)))]))};
}

export function reusableCell(out, entry) {
  try {
    validateCell(path.join(out, 'cells', entry.key), entry.key);
    return equal(inventory(path.join(out, 'cells', entry.key)), entry.files);
  } catch { return false; }
}

export function costs(cells, measurements = {}, payloadDir) {
  const options = read(path.join(ROOT, 'docs/gfx/ring_options.json')), profiles = {}, rows = [];
  const emitted = new Map();
  if (payloadDir) for (const tile of read(path.join(payloadDir, 'manifest.json')).tiles) {
    const decode = full => {
      const start = performance.now(), packed = readGzip(path.join(payloadDir, tile.file));
      decodeCityxDocument(packed);
      if (full && tile.fullFile) decodeCityxDocument(readGzip(path.join(payloadDir, tile.fullFile)), packed);
      return performance.now() - start;
    };
    emitted.set(tile.key, {gzipLITE: tile.downloadBytes, gzipFULL: tile.downloadBytes + (tile.fullBytes ?? 0),
      decodeLITEMs: decode(false), decodeFULLMs: decode(true)});
  }
  for (const p of TIERS) {
    const reference = options.profiles[p].perCell, metrics = {};
    for (const metric of ['calls', 'tris', 'geometryBytes']) {
      const values = Object.values(cells).map(c => c.profiles[p][metric]);
      if (values.some(v => !Number.isFinite(v))) throw Error('nonfinite cost ' + p + ' ' + metric);
      metrics[metric] = {p95: p95(values), max: Math.max(0, ...values), ratio: p95(values) / reference[metric]};
    }
    profiles[p] = {samples: Object.keys(cells).length, reference, metrics,
      farCellOver: ['T1', 'T0'].includes(p) ? Object.values(cells).filter(c =>
        ['calls', 'tris', 'geometryBytes'].some(m => c.profiles[p][m] / reference[m] > 1)).map(c => c.key) : []};
    for (const c of Object.values(cells)) rows.push({key: c.key, profile: p, ...c.profiles[p],
      gzipLITE: emitted.get(c.key)?.gzipLITE ?? c.mainGzipBytes,
      gzipFULL: emitted.get(c.key)?.gzipFULL ?? c.mainGzipBytes + c.fullSidecarGzipBytes,
      decodeMs: ['T3', 'T2'].includes(p) ? (emitted.get(c.key) ?? measurements[c.key])?.decodeFULLMs :
        (emitted.get(c.key) ?? measurements[c.key])?.decodeLITEMs,
      ratio: Object.fromEntries(['calls', 'tris', 'geometryBytes'].map(k => [k, c.profiles[p][k] / reference[k]]))});
  }
  return {schema: 'hp.ring-b.costs/1', basis: 'hp.gfx.ring-options/1', claim: 'record only',
    ringBudgetChoice: 'O0 (ring OFF)', decodeMethod: 'local gunzip + JSON parse + shared packed decoder; CPU wall time', profiles, rows};
}

const writeJson = (file, value) => atomicWrite(file, bytes(value));
const writeGzip = (file, value) => atomicWrite(file, gzipSync(bytes(value), {level: 9}));
const square = (key, halo = 0) => {
  const [x, z] = key.split(',').map(Number);
  return [x * TILE - halo, z * TILE - halo, (x + 1) * TILE + halo, (z + 1) * TILE + halo];
};
const boundsOf = pts => [Math.min(...pts.map(p => p[0])), Math.min(...pts.map(p => p[1])),
  Math.max(...pts.map(p => p[0])), Math.max(...pts.map(p => p[1]))];
const overlaps = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
const keyAt = ([x, z]) => Math.floor(x / TILE) + ',' + Math.floor(z / TILE);

// Candidate display/locality names stay with the source owner; retain geometry
// and IDs. Bridge names are restored explicitly in the bridge handoff below.
function neutral(value) {
  if (Array.isArray(value)) return value.map(neutral);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).filter(([k]) =>
    !/^(name|near|operator|brand|company|shopName|businessName)$/i.test(k)).map(([k, v]) => [k, neutral(v)]));
}

/** Boundary roles use R1's exact inventories before R2's sector selection. */
export function portOwner(key) {
  for (const [q, owner] of [['nw', 'R1a'], ['ne', 'R1b'], ['sw', 'R1c'], ['se', 'R1d']])
    if (read(path.join(ROOT, 'content/cityx/ring_a/' + q + '/sector.json')).ownedKeys.includes(key)) return owner;
  const s = readRing(RING_DATA, 'sectors').sectors.find(s => s.key === key);
  if (!s || s.world === 'out' || s.ring !== 'B' || s.rMin <= R.AB) return 'R2e';
  return s.z < 0 ? s.x < 0 ? 'R2a' : 'R2b' : s.x < 0 ? 'R2c' : 'R2d';
}

/** Whole source segments, including endpoints exactly on a grid boundary. */
export function handoffPorts(own, graph, roads) {
  const owned = new Set(own), ports = new Map(), owners = new Map();
  const owner = k => {
    if (!owners.has(k)) owners.set(k, portOwner(k));
    return owners.get(k);
  };
  const addLine = (pts, meta) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (!length) continue;
      const events = [];
      for (const [axis, d] of [[0, dx], [1, dz]]) if (d)
        for (let n = Math.ceil(Math.min(a[axis], b[axis]) / TILE); n * TILE <= Math.max(a[axis], b[axis]); n++) {
          const t = (n * TILE - a[axis]) / d;
          if (t >= 0 && t <= 1) events.push({t, kind: 'cell'});
        }
      const A = length * length, B = 2 * (a[0] * dx + a[1] * dz), C = a[0] ** 2 + a[1] ** 2 - R.OUTER ** 2;
      const D = B * B - 4 * A * C;
      if (D >= 0) for (const t of [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)])
        if (t >= 0 && t <= 1) events.push({t, kind: 'outer10km'});
      for (const {t, kind} of events) {
        const point = [a[0] + t * dx, a[1] + t * dz], eps = 1e-5 / length;
        const before = keyAt([point[0] - eps * dx, point[1] - eps * dz]);
        const after = keyAt([point[0] + eps * dx, point[1] + eps * dz]);
        if (kind === 'cell' && (before === after || owned.has(before) === owned.has(after))) continue;
        const fromKey = owned.has(before) ? before : owned.has(after) ? after : null;
        if (!fromKey) continue;
        const toKey = fromKey === before ? after : before, toOwner = kind === 'outer10km' ? 'R2e' : owner(toKey);
        const id = 'r2d:' + sha(bytes({edgeId: meta.edgeId, source: meta.source,
          point: point.map(v => Math.round(v * 1e6) / 1e6), kind})).slice(0, 24);
        ports.set(id, {id, ...meta, kind, fromKey, toKey, point, toOwner,
          heightOwner: 'RSURF', obligation: 'R2e aggregation; peer surface not yet measured'});
      }
    }
  };
  for (const e of graph.edges) addLine(e.pts, {source: 'graph',
    edgeId: e.w + ':' + e.s + ':' + e.a + ':' + e.b, wayId: e.w, layer: e.layer ?? 0, bridge: e.br ?? 0});
  for (const [source, list] of [['road', roads.roads], ['alley', roads.alleys]])
    for (const r of list) addLine(r.pts, {source, edgeId: r.id + ':' + sha(JSON.stringify(r.pts)).slice(0, 20),
      wayId: r.id, layer: r.layer ?? 0, bridge: r.br ?? 0});
  return [...ports.values()].sort((a, b) => compare(a.id, b.id));
}

export function sourcePayloads(own, cells) {
  const rectangles = own.map(k => square(k, 60)), owned = new Set(own);
  const selected = pts => {
    if (!pts?.length) return false;
    const bounds = boundsOf(pts); return rectangles.some(b => overlaps(b, bounds));
  };
  const graph = readRing(RING_DATA, 'graph'), roads = readRing(RING_DATA, 'roads');
  const water = readRing(RING_DATA, 'water'), bridges = readRing(RING_DATA, 'bridges');
  const poi = readRing(RING_DATA, 'poi_candidates'), edges = graph.edges.filter(e => selected(e.pts));
  const nodes = new Set(edges.flatMap(e => [e.a, e.b])), entries = [];
  for (const category of ['markets', 'fronts', 'busStops', 'destinations']) for (const candidate of poi[category] ?? []) {
    const key = Number.isFinite(candidate.x) && Number.isFinite(candidate.z) ? keyAt([candidate.x, candidate.z]) : candidate.sector;
    if (owned.has(key)) entries.push({...neutral(candidate), key, category, active: false,
      sourceId: candidate.id, review: 'R2e candidate only; graph connectivity is not physical traversal'});
  }
  entries.sort((a, b) => compare(a.category, b.category) || compare(a.id, b.id));
  return {
    graph: {schema: graph.schema, quadrant: 'se', haloM: 60, selection: 'whole source edges; endpoint nodes retained',
      edges: edges.map(e => ({...neutral(e), ...(e.br && e.br !== 'no' ? {name: e.name ?? null} : {})})),
      nodes: graph.nodes.filter(n => nodes.has(n.id)).map(neutral)},
    water: {schema: water.schema, quadrant: 'se', haloM: 60, selection: 'whole source polygons; holes and kinds retained',
      polygons: water.polygons.filter(p => selected(p.outer)).map(neutral),
      bridges: bridges.bridges.filter(b => b.sectors.some(k => owned.has(k))).map(b => ({...b,
        renderedCells: b.sectors.filter(k => owned.has(k) && cells[k]?.bridges.includes(b.id))}))},
    rows: {schema: 'hp.ring-b.rows-proposed/1', quadrant: 'se', sourceSchema: poi.schema,
      sourceSha256: sha(bytes(poi)), active: false, candidatesOnly: true, entries},
    ports: handoffPorts(own, {edges}, roads)
  };
}

// Namespace catalogue addresses only; packed buffers, kit plans and geometry
// remain upstream output. The shared catalogue is required by hp.gfx.cityx/1.
function cardReferences(value, prefix) {
  if (Array.isArray(value)) return value.map(v => cardReferences(v, prefix));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k,
    k === 'cardSets' ? v.map(s => prefix + s) : k === 'uids' ?
      v.map(s => s.startsWith('KITCARD/') ? 'KITCARD/' + prefix + s.slice(8) : s) : cardReferences(v, prefix)]));
}

export function emitSector(out, checkpoint) {
  const own = ownedKeys(), cells = checkpoint.cells;
  if (!equal(checkpoint.ownedKeys, own) || Object.keys(cells).length !== 262 || own.some(k => !cells[k]))
    throw Error('R2d emitter requires all 262 OWN cells');
  const payload = path.join(out, 'payload'), indexDir = path.join(out, 'index');
  fs.rmSync(payload, {recursive: true, force: true}); fs.mkdirSync(payload, {recursive: true});
  const tiles = [], catalogues = [], summaries = {};
  for (const key of own) {
    const dir = path.join(out, 'cells', key), {manifest} = validateCell(dir, key), c = cells[key];
    const tile = {...manifest.tiles[0]}, prefix = 'se_' + key.replace(',', '_') + '_';
    const catalogue = readGzip(path.join(dir, 'cards.json.gz'));
    catalogues.push({...catalogue, sets: catalogue.sets.map(s => ({...s, id: prefix + s.id})),
      runtime: {...catalogue.runtime, sets: Object.fromEntries(Object.entries(catalogue.runtime.sets).map(([id, maps]) => [prefix + id, maps])),
        addresses: catalogue.runtime.addresses.map(([k, set, layer]) => [k, prefix + set, layer])}});
    for (const [file, hashKey, sizeKey] of [[tile.file, 'sha256', 'downloadBytes'], [tile.fullFile, 'fullSha256', 'fullBytes']]) {
      if (!file) continue;
      writeGzip(path.join(payload, file), cardReferences(readGzip(path.join(dir, file)), prefix));
      const raw = fs.readFileSync(path.join(payload, file)); tile[hashKey] = sha(raw); tile[sizeKey] = raw.length;
    }
    writeGzip(path.join(payload, 'surfaces', key.replace(',', '_') + '.json.gz'), read(path.join(dir, 'surface.json')));
    tiles.push(tile);
    summaries[key] = {records: c.records, sourceRecords: c.sourceRecords, empty: c.empty,
      bridges: c.bridges, elevatedWays: c.elevatedWays, roadOverWater: c.roadOverWater,
      mix: c.mix.map(({nonSmall, ...m}) => m), audit: c.audit};
  }
  const first = catalogues[0], catalogue = {...first, sets: catalogues.flatMap(c => c.sets),
    runtime: {...first.runtime, sets: Object.assign({}, ...catalogues.map(c => c.runtime.sets)),
      addresses: catalogues.flatMap(c => c.runtime.addresses)}};
  writeGzip(path.join(payload, 'cards.json.gz'), catalogue);
  const sources = {csv: CSV_SHA, tool: checkpoint.fingerprint.blobs['tools/data/ring_b_se.mjs'],
    surface: checkpoint.fingerprint.blobs[SURFACE], se: checkpoint.fingerprint.blobs[SIDECAR],
    seams: checkpoint.fingerprint.blobs[SEAMS],
    BASE: execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], {cwd: ROOT, encoding: 'utf8'}).trim(),
    fingerprint: checkpoint.fingerprint, terrain: ringTerrain({ringData: RING_DATA}).sources,
    sourceCensusSha256: sha(bytes(read(path.join(out, 'source-census.json'))))};
  const shared = fs.readFileSync(path.join(payload, 'cards.json.gz'));
  const manifest = {schema: 'hp.gfx.cityx/1', region: {tile: TILE,
    bounds: {minX: 0, minZ: 0, maxX: Math.max(...own.map(k => square(k)[2])), maxZ: Math.max(...own.map(k => square(k)[3]))},
    coreRadius: R.CORE, bandRadius: R.BAND}, tiles, sidecars: tiles.filter(t => t.fullFile).length,
    sources: {csvSha256: CSV_SHA, tools: sources}, histograms: {families: {}},
    e6: {haloMeters: 60, source: 'RSURF measureRingCell; whole owned squares'},
    sharedCards: {file: 'cards.json.gz', sha256: sha(shared), downloadBytes: shared.length,
      fallbackBytes: catalogues.reduce((n, c) => n + Object.values(c.runtime.sets).reduce((s, maps) =>
        s + Object.values(maps).reduce((v, im) => v + Buffer.from(im.data.data, 'base64').length, 0), 0), 0)}};
  writeJson(path.join(payload, 'manifest.json'), manifest);
  const validation = validateCityxGfx(manifest, {dir: payload, deep: true});
  if (!validation.ok) throw failure('RSURF', 'aggregate deep schema', {errors: validation.errors});
  const source = sourcePayloads(own, cells);
  writeGzip(path.join(payload, 'graph.json.gz'), source.graph);
  writeGzip(path.join(payload, 'water.json.gz'), source.water);
  const ports = own.flatMap(k => cells[k].ports).sort((a, b) => compare(a.id, b.id));
  if (ports.length !== 180 || new Set(ports.map(p => p.id)).size !== 180 || ports.some(p => !p.ok))
    throw failure('RSURF', 'incomplete 6 km seam', {ports});
  const budget = costs(cells), sectors = new Map(readRing(RING_DATA, 'sectors').sectors.map(s => [s.key, s]));
  const index = {schema: 'hp.ring-b.sector/1', quadrant: 'se', tile: TILE, playableRadius: R.OUTER,
    ownedKeys: own, sourceRingByKey: Object.fromEntries(own.map(k => [k, 'B'])),
    worldByKey: Object.fromEntries(own.map(k => [k, sectors.get(k).world])), sources,
    manifestSha256: sha(bytes(manifest)), inventory: inventory(payload), cells: summaries,
    costs: {claim: budget.claim, ringBudgetChoice: budget.ringBudgetChoice, profiles: budget.profiles},
    audit: {strict: true, surface: true, graph: true, water: true}, status: 'validated'};
  const seams = {schema: 'hp.ring-b.seams/1', quadrant: 'se', tile: TILE, sources,
    tolerance: RING_SEAM_TOLERANCE, ports, reverseObligations: ports.map(p => ({id: p.id, ...p.reverse})),
    portsForR2e: source.ports};
  writeJson(path.join(indexDir, 'sector.json'), index);
  writeJson(path.join(indexDir, 'seams.json'), seams);
  writeJson(path.join(indexDir, 'rows.proposed.json'), source.rows);
  if (files(indexDir).reduce((n, f) => n + fs.statSync(path.join(indexDir, f)).size, 0) > 4 * 1024 ** 2)
    throw Error('R2d index exceeds 4 MiB');
  atomicJson(path.join(out, 'validation.json'), validation);
  atomicJson(path.join(out, 'mix.json'), {complete: true, cells: own.map(k => ({key: k, mix: cells[k].mix, audit: cells[k].audit})),
    host: own.flatMap(k => cells[k].mix.filter(m => m.overCap && !m.waived).map(m => ({key: k, kind: 'HOST', ...m}))),
    hard: Object.fromEntries(['G1', 'G2', 'W1', 'W2SS'].map(m => [m, own.reduce((n, k) => n + cells[k].audit[m], 0)])),
    variantSpaceExhausted: false});
  console.log('RING_B_SEAM6K: PASS 180/180');
  return index;
}

/** Re-read every payload and source obligation; an audit flag alone is no gate. */
export async function checkSectors(out, other) {
  if (fs.realpathSync(out) === fs.realpathSync(other)) throw Error('independent directories required');
  const own = ownedKeys(), expectedBridges = readRing(RING_DATA, 'bridges').bridges
    .filter(b => b.sectors.some(k => own.includes(k))), indices = [];
  const terrain = ringTerrain({ringData: RING_DATA});
  for (const dir of [out, other]) {
    const m = read(path.join(dir, 'manifest.json')), index = read(path.join(dir, 'index/sector.json'));
    const census = read(path.join(dir, 'source-census.json'));
    if (!equal(m.fingerprint, fingerprint()) || m.schema !== 'hp.ring-b.checkpoints/1' ||
      !equal(own, m.ownedKeys) || Object.keys(m.cells).length !== 262 || own.some(k => !m.cells[k]))
      throw Error('R2d check requires 262 unique OWN cells and matching input blobs');
    if (index.schema !== 'hp.ring-b.sector/1' || index.quadrant !== 'se' || index.tile !== TILE ||
      index.playableRadius !== R.OUTER || !equal(index.ownedKeys, own) || index.status !== 'validated' ||
      Object.keys(index.cells).length !== 262 || !['strict', 'surface', 'graph', 'water'].every(k => index.audit[k]))
      throw Error('R2d check requires audited sector, graph, water and XB1R inventories');
    if (index.sources.csv !== CSV_SHA || index.sources.surface !== m.fingerprint.blobs[SURFACE] ||
      index.sources.se !== m.fingerprint.blobs[SIDECAR] || index.sources.seams !== m.fingerprint.blobs[SEAMS] ||
      index.sources.tool !== m.fingerprint.blobs['tools/data/ring_b_se.mjs'] ||
      index.sources.sourceCensusSha256 !== sha(bytes(census)))
      throw Error('R2d index source pins drift');
    const payload = path.join(dir, 'payload'), manifest = read(path.join(payload, 'manifest.json'));
    if (!equal(inventory(payload), index.inventory) || sha(bytes(manifest)) !== index.manifestSha256)
      throw Error('R2d payload inventory mismatch');
    const validation = validateCityxGfx(manifest, {dir: payload, deep: true});
    if (!validation.ok || !equal(manifest.tiles.map(t => t.key), own))
      throw Error('R2d payload schema/coverage ' + validation.errors.join('; '));
    const sectorByKey = new Map(readRing(RING_DATA, 'sectors').sectors.map(s => [s.key, s]));
    const ids = new Set(), bridgeWays = new Set(), elevatedWays = new Set();
    for (const key of own) {
      const c = m.cells[key], tile = manifest.tiles.find(t => t.key === key);
      const summary = {records: c.records, sourceRecords: c.sourceRecords, empty: c.empty,
        bridges: c.bridges, elevatedWays: c.elevatedWays, roadOverWater: c.roadOverWater,
        mix: c.mix.map(({nonSmall, ...v}) => v), audit: c.audit};
      if (!equal(index.cells[key], summary)) throw Error('R2d index cell summary drift ' + key);
      if (!reusableCell(dir, c) || index.sourceRingByKey[key] !== 'B' ||
        index.worldByKey[key] !== sectorByKey.get(key).world || c.roadOverWater !== 0 ||
        census.cells[key]?.records !== c.sourceRecords || !equal(census.fingerprint, m.fingerprint) ||
        ['G1', 'G2', 'W1', 'W2SS'].some(k => c.audit[k] !== 0)) throw Error('R2d cell ownership/surface/audit ' + key);
      const surface = readGzip(path.join(payload, 'surfaces', key.replace(',', '_') + '.json.gz'));
      const doc = decodeCityxDocument(readGzip(path.join(payload, tile.file)));
      if (!doc.meshes.ground || surface.diagnostics.meshTriangles.roads > 0 && !doc.meshes.roads ||
        c.empty !== (c.sourceRecords === 0) || doc.buildings.length !== c.sourceRecords)
        throw Error('R2d missing full square or empty marker ' + key);
      for (const p of doc.kit.plan) {
        if (keyAt([p.cx, p.cz]) !== key || p.ownership !== 'ring-b' || ids.has(p.id))
          throw Error('R2d foreign/duplicate source building ' + p.id);
        ids.add(p.id);
      }
      for (const bridge of expectedBridges.filter(b => b.sectors.includes(key))) {
        const decks = surface.diagnostics.decks.filter(d => String(d.wayId) === String(bridge.id));
        if (!decks.length || decks.some(d => !d.pts.length || d.pts.some(p => !p.every(Number.isFinite))) ||
          bridge.layer >= 2 && decks.some(d => d.kind !== 'elevated' || d.layer !== bridge.layer ||
            d.pts.some(([x, z, y]) => y <= terrain.height(x, z))))
          throw failure('RSURF', 'missing/invalid bridge ' + bridge.id + ' in ' + key, {key, wayId: bridge.id});
        bridgeWays.add(bridge.id); if (bridge.layer >= 2) elevatedWays.add(bridge.id);
      }
      for (const p of c.ports) {
        const measured = await samplePortSide({side: p.sidecar, port: p, cell: doc, terrain});
        if (!['road', 'alley', 'deck'].includes(measured.ySource) || !Number.isFinite(measured.y) ||
          measured.dxz > RING_SEAM_TOLERANCE.endpointM || Math.abs(measured.y - p.sidecar.y) > RING_SEAM_TOLERANCE.heightM)
          throw failure('RSURF', 'retained seam geometry ' + p.id, {key, port: p.id});
      }
    }
    const seams = read(path.join(dir, 'index/seams.json')), source = sourcePayloads(own, m.cells);
    const graph = readGzip(path.join(payload, 'graph.json.gz')), water = readGzip(path.join(payload, 'water.json.gz'));
    const nodes = new Set(graph.nodes.map(n => n.id));
    if (!equal(graph, source.graph) || graph.edges.some(e => !nodes.has(e.a) || !nodes.has(e.b)) ||
      graph.nodes.some(n => !Number.isFinite(n.x) || !Number.isFinite(n.z)) ||
      graph.edges.some(e => e.pts.some(p => !p.every(Number.isFinite)))) throw Error('R2d graph/source mismatch');
    if (!equal(water, source.water) || water.bridges.length !== 81 ||
      water.bridges.some(b => !equal(b.renderedCells, b.sectors.filter(k => own.includes(k)))) ||
      water.polygons.some(p => !p.outer.every(p => p.every(Number.isFinite)) ||
        (p.holes ?? []).some(h => !h.every(p => p.every(Number.isFinite))))) throw Error('R2d water/bridge/source mismatch');
    if (!equal(read(path.join(dir, 'index/rows.proposed.json')), source.rows) ||
      !equal(seams.portsForR2e, source.ports) || source.rows.entries.some(r => r.active !== false || !own.includes(r.key)))
      throw Error('R2d proposed rows/peer ports drift');
    const ports = own.flatMap(k => m.cells[k].ports).sort((a, b) => compare(a.id, b.id));
    if (bridgeWays.size !== 81 || elevatedWays.size !== 13 || ports.length !== 180 ||
      new Set(ports.map(p => p.id)).size !== 180 || ports.some(p => !p.ok) || !equal(seams.ports, ports) ||
      !equal(seams.reverseObligations, ports.map(p => ({id: p.id, ...p.reverse}))) ||
      !equal(seams.tolerance, RING_SEAM_TOLERANCE)) throw Error('R2d bridge/seam coverage mismatch');
    const rows = read(path.join(dir, 'costs.json')).rows;
    if (rows.length !== 1310 || rows.some(r => !['calls', 'tris', 'geometryBytes', 'gzipLITE', 'gzipFULL', 'decodeMs']
      .every(k => Number.isFinite(r[k]) && r[k] >= 0))) throw Error('R2d finite 262x5 cost rows required');
    for (const row of rows) {
      const tile = manifest.tiles.find(t => t.key === row.key);
      if (!tile || row.gzipLITE !== tile.downloadBytes || row.gzipFULL !== tile.downloadBytes + (tile.fullBytes ?? 0))
        throw Error('R2d costs must measure emitted payload gzip ' + row.key);
    }
    indices.push(index);
  }
  if (!equal(indices[0], indices[1])) throw Error('R2d independent sector inventories differ');
  for (const file of ['seams.json', 'rows.proposed.json'])
    if (!equal(read(path.join(out, 'index', file)), read(path.join(other, 'index', file))))
      throw Error('R2d independent handoff differs ' + file);
  const digest = sha(bytes(indices[0].inventory));
  console.log('RING_B_DET: PASS ' + digest);
  return {keys: 262, bridges: 81, elevated: 13, ports: 180, sha256: digest};
}

export async function buildRingBSector(options = {}) {
  const {csv, out, check, resume = false, workers = 6, keys} = options;
  if (!csv || !out) throw Error('--csv and --out are required');
  if (!Number.isInteger(workers) || workers < 1 || workers > 6) throw Error('--workers must be 1..6');
  const own = ownedKeys(), selected = keys === undefined ? own : typeof keys === 'string' ? parseKeys(keys) : keys;
  if (!Array.isArray(selected) || !selected.length || new Set(selected).size !== selected.length || selected.some(k => !own.includes(k)))
    throw Error('--keys must contain unique OWN keys');
  const hash = createHash('sha256');
  for await (const block of fs.createReadStream(csv)) hash.update(block);
  verifyCsvPin(hash.digest('hex'), read(csv.replace(/\.csv$/i, '.source.json')));
  seamInputs(own);
  if (check) return checkSectors(path.resolve(out), path.resolve(check));
  const dir = path.resolve(out);
  if (dir === ROOT || dir.startsWith(ROOT + path.sep)) throw Error('--out must be outside the repository');
  fs.mkdirSync(dir, {recursive: true});
  const file = path.join(dir, 'manifest.json'), pins = fingerprint(), metricsFile = path.join(dir, 'metrics.json');
  let previous = fs.existsSync(file) ? read(file) : null;
  if (previous && !resume) throw Error('existing checkpoint requires --resume');
  const matches = previous?.schema === 'hp.ring-b.checkpoints/1' && equal(previous.fingerprint, pins);
  const manifest = {schema: 'hp.ring-b.checkpoints/1', fingerprint: pins, ownedKeys: own, cells: {}};
  const measurements = matches && fs.existsSync(metricsFile) ? read(metricsFile) : {};
  let reused = 0;
  for (const key of own) if (matches && previous.cells?.[key] &&
    Number.isFinite(measurements[key]?.decodeLITEMs) && Number.isFinite(measurements[key]?.decodeFULLMs) &&
    reusableCell(dir, previous.cells[key])) {
    manifest.cells[key] = previous.cells[key]; reused++;
  } else if (previous?.cells?.[key]) {
    console.log(JSON.stringify({stage: 'resume-miss', key,
      reason: matches ? 'cell digest or deep validation mismatch' : 'input fingerprint mismatch'}));
  }
  if (previous && !matches) console.log('RING_B_RESUME: fingerprint miss; rebuild all selected cells');
  console.log(JSON.stringify({stage: 'resume', reused, rebuild: selected.filter(k => !manifest.cells[k]).length}));
  atomicJson(file, manifest);
  const pending = selected.filter(k => !manifest.cells[k]);
  if (!pending.length) {
    if (Object.keys(manifest.cells).length === 262) emitSector(dir, manifest);
    atomicJson(path.join(dir, 'costs.json'), costs(manifest.cells, measurements,
      Object.keys(manifest.cells).length === 262 ? path.join(dir, 'payload') : undefined));
    return manifest;
  }
  const scaleDir = path.join(dir, 'spill'), start = performance.now();
  fs.mkdirSync(scaleDir, {recursive: true});
  let handles = [];
  try {
    const partition = await withDarwinResourceAdapter({scaleDir}, () =>
      partitionRing({csv, ringData: RING_DATA, scaleDir, out: scaleDir}));
    const partitionMs = performance.now() - start;
    atomicJson(path.join(dir, 'timing.json'), {partitionMs, resources: partition.resources});
    console.log(JSON.stringify({stage: 'partition', partitionMs, resources: partition.resources}));
    const censusPath = path.join(dir, 'source-census.json');
    const census = {schema: 'hp.ring-b.source-census/1', fingerprint: pins,
      cells: matches && fs.existsSync(censusPath) ? read(censusPath).cells : {}};
    for (const key of selected) {
      const h = createHash('sha256'); let records = 0, beyond10km = 0;
      for await (const row of readRows(path.join(partition.rowsDir, key + '.ndjson'))) if (squareEligible(row)) {
        records++; beyond10km += +(Math.hypot(row.cx, row.cz) > R.OUTER); h.update(row.id + '\n');
      }
      census.cells[key] = {records, beyond10km, idsSha256: h.digest('hex')};
    }
    atomicJson(path.join(dir, 'source-census.json'), census);
    const data = {out: dir, rowsDir: partition.rowsDir, contextDir: partition.contextDir};
    handles = Array.from({length: Math.min(workers, pending.length)}, () => workerHandle(data));
    let cursor = 0, failed;
    await Promise.all(handles.map(async h => {
      while (!failed && cursor < pending.length) {
        const key = pending[cursor++];
        try {
          const result = await h.run(key);
          if (result.entry.sourceRecords !== census.cells[key].records) throw Error('R2d full-square source census mismatch ' + key);
          manifest.cells[key] = result.entry;
          measurements[key] = result.resources; atomicJson(metricsFile, measurements);
          manifest.cells = Object.fromEntries(own.filter(k => manifest.cells[k]).map(k => [k, manifest.cells[k]]));
          atomicJson(file, manifest);
          if (key === '13,4') atomicJson(path.join(dir, 'timing.json'), {partitionMs, cellMs: result.resources.ms,
            resources: partition.resources, cellResources: result.resources});
          console.log(JSON.stringify({stage: 'cell', key, done: Object.keys(manifest.cells).length,
            records: result.entry.records, ...result.resources}));
        } catch (error) { failed ??= error; }
      }
    }));
    if (failed) throw failed;
    await Promise.all(handles.map(h => h.close())); handles = [];
    if (Object.keys(manifest.cells).length === 262) emitSector(dir, manifest);
    const cost = costs(manifest.cells, measurements,
      Object.keys(manifest.cells).length === 262 ? path.join(dir, 'payload') : undefined);
    atomicJson(path.join(dir, 'costs.json'), cost);
    for (const p of TIERS) {
      const m = cost.profiles[p].metrics;
      console.log('RING_B_COST_P95: ' + p + ' calls=' + m.calls.p95 + ' tris=' + m.tris.p95 +
        ' bytes=' + m.geometryBytes.p95 + ' ratio=' + JSON.stringify(Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v.ratio]))));
    }
    console.log(JSON.stringify({stage: 'complete', cells: Object.keys(manifest.cells).length, reused,
      generated: pending.length, peakRSSKiB: process.resourceUsage().maxRSS}));
    return manifest;
  } finally {
    await Promise.allSettled(handles.map(h => h.close()));
    // No run-1 raw spill survives into a second partition (tmpfs is part of RAM).
    fs.rmSync(scaleDir, {recursive: true, force: true});
    fs.rmSync(path.join(dir, 'staging'), {recursive: true, force: true});
  }
}

function parseKeys(value) {
  const parts = value.split(',');
  if (parts.length % 2 || parts.some(v => !/^\d+$/.test(v))) throw Error('invalid --keys');
  return Array.from({length: parts.length / 2}, (_, i) => parts[i * 2] + ',' + parts[i * 2 + 1]);
}

async function main(args) {
  const options = {}, names = {'--csv': 'csv', '--out': 'out', '--check': 'check', '--keys': 'keys', '--workers': 'workers'};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--resume' && !options.resume) {options.resume = true; continue;}
    const name = names[args[i]], value = args[++i];
    if (!name || !value || value.startsWith('--') || Object.hasOwn(options, name)) throw Error('invalid argument');
    options[name] = value;
  }
  if (options.workers !== undefined) options.workers = Number(options.workers);
  if (options.keys !== undefined) options.keys = parseKeys(options.keys);
  return buildRingBSector(options);
}

if (!isMainThread && workerData?.r2dr) {
  const terrain = ringTerrain({ringData: RING_DATA});
  parentPort.on('message', async ({key}) => {
    try {parentPort.postMessage({ok: true, result: await buildCell(key, workerData, terrain)});}
    catch (error) {parentPort.postMessage({ok: false, error: error.message, ringFailure: error.ringFailure ?? null});}
  });
} else if (isMainThread && process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(JSON.stringify({stage: 'failure', error: error.message, ringFailure: error.ringFailure ?? null}));
    process.exitCode = 1;
  });
}
