// Offline SE ring-B squares. Geometry, terrain, typing and packing stay upstream.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync, gunzipSync} from 'node:zlib';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {setFlagsFromString} from 'node:v8';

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
const {p95} = await import('../gfx/ring_budget.mjs');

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
  const rows = (await readHalo(data.rowsDir, key, 60)).filter(r => r.eligibleRing), contexts = new Map();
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
  // Halo rows remain global inputs to XB1 assignment; only this cell may be emitted.
  const base = resolveRingRegion({ring: 'B', ringData: RING_DATA});
  const region = {...base, owns(point, record) {
    return base.owns(point, record) && (record?.cells?.[0] ?? base.classify(point, record).key) === key;
  }};
  const stage = path.join(data.out, 'staging', key), target = path.join(data.out, 'cells', key);
  fs.rmSync(stage, {recursive: true, force: true});
  const measured = await measureRingCell({key, rows, region, out: stage, retain: true, surface});
  validateCell(stage, key);
  const {ms, heapBytes, rssBytes, peakRSSKiB, ...compact} = measured;
  const diagnostics = {...surface.diagnostics}; delete diagnostics.ms;
  atomicWrite(path.join(stage, 'ring-cell.json.gz'), gzipSync(bytes(compact), {level: 9}));
  atomicJson(path.join(stage, 'surface.json'), {key, emptyBuildings: measured.sourceRecords === 0,
    diagnostics, ports: ownPorts, bridges: expected.map(b => b.id)});
  const entry = {key, records: measured.records, sourceRecords: measured.sourceRecords,
    profiles: measured.profiles, mainGzipBytes: measured.mainGzipBytes,
    fullSidecarGzipBytes: measured.fullSidecarGzipBytes, mix: measured.mix, ports: ownPorts,
    bridges: expected.map(b => b.id), roadOverWater: diagnostics.roadOverWater, files: inventory(stage)};
  fs.mkdirSync(path.dirname(target), {recursive: true});
  fs.rmSync(target, {recursive: true, force: true}); fs.renameSync(stage, target);
  return {entry, resources: {ms: performance.now() - start, heapBytes, rssBytes, peakRSSKiB}};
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
  return {csv: CSV_SHA, own: OWN_SHA, haloM: 60, blobs: Object.fromEntries([
    SURFACE, 'tools/gfx/ring_lib/cell.mjs', 'tools/gfx/ring_scale.mjs', SIDECAR, SEAMS,
    'tools/data/ring_b_se.mjs', 'tools/data/ring/MANIFEST.json'].map(f => [f, sha(fs.readFileSync(path.join(ROOT, f)))]))};
}

export function reusableCell(out, entry) {
  try {
    validateCell(path.join(out, 'cells', entry.key), entry.key);
    return equal(inventory(path.join(out, 'cells', entry.key)), entry.files);
  } catch { return false; }
}

export function costs(cells) {
  const options = read(path.join(ROOT, 'docs/gfx/ring_options.json')), profiles = {};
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
  }
  return {basis: 'hp.gfx.ring-options/1', claim: 'record only', profiles};
}

/** Only a complete, independently verified inventory can be used by R2e. */
export function checkSectors(out, other) {
  if (fs.realpathSync(out) === fs.realpathSync(other)) throw Error('independent directories required');
  const a = read(path.join(out, 'manifest.json')), b = read(path.join(other, 'manifest.json'));
  const own = ownedKeys();
  for (const [dir, m] of [[out, a], [other, b]]) {
    if (!equal(m.fingerprint, fingerprint()) || m.schema !== 'hp.ring-b.checkpoints/1' ||
      !equal(own, m.ownedKeys) || Object.keys(m.cells).length !== 262 || own.some(k => !m.cells[k]))
      throw Error('R2d check requires 262 unique OWN cells and matching input blobs');
    // A checkpoint is resumable work, never an admitted sector. This dependency-
    // blocked revision does not produce the sector/index handoff for R2e.
    const indexFile = path.join(dir, 'sector.json');
    if (!fs.existsSync(indexFile)) throw Error('R2d check requires a completed sector index');
    const index = read(indexFile);
    if (index.schema !== 'hp.ring-b.sector/1' || !equal(index.ownedKeys, own) ||
      index.status !== 'validated' || !index.audit?.strict || !index.audit?.surface ||
      !index.audit?.graph || !index.audit?.water)
      throw Error('R2d check requires audited sector, graph, water and XB1R inventories');
    for (const key of own) if (!reusableCell(dir, m.cells[key])) throw Error('cell inventory mismatch ' + key);
    const bridges = new Set(Object.values(m.cells).flatMap(c => c.bridges));
    const ports = Object.values(m.cells).flatMap(c => c.ports);
    if (bridges.size !== 81 || ports.length !== 180 || ports.some(p => !p.ok) ||
      Object.values(m.cells).some(c => c.roadOverWater !== 0)) throw Error('R2d bridge/seam/water coverage mismatch');
  }
  if (!equal(a.cells, b.cells)) throw Error('R2d inventories differ');
  const digest = sha(bytes(a.cells));
  console.log('RING_B_DET: PASS ' + digest);
  return {keys: 262, bridges: 81, ports: 180, sha256: digest};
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
  const file = path.join(dir, 'manifest.json'), pins = fingerprint();
  let previous = fs.existsSync(file) ? read(file) : null;
  if (previous && !resume) throw Error('existing checkpoint requires --resume');
  const matches = previous?.schema === 'hp.ring-b.checkpoints/1' && equal(previous.fingerprint, pins);
  const manifest = {schema: 'hp.ring-b.checkpoints/1', fingerprint: pins, ownedKeys: own, cells: {}};
  let reused = 0;
  for (const key of own) if (matches && previous.cells?.[key] && reusableCell(dir, previous.cells[key])) {
    manifest.cells[key] = previous.cells[key]; reused++;
  } else if (previous?.cells?.[key]) {
    console.log(JSON.stringify({stage: 'resume-miss', key,
      reason: matches ? 'cell digest or deep validation mismatch' : 'input fingerprint mismatch'}));
  }
  if (previous && !matches) console.log('RING_B_RESUME: fingerprint miss; rebuild all selected cells');
  console.log(JSON.stringify({stage: 'resume', reused, rebuild: selected.filter(k => !manifest.cells[k]).length}));
  atomicJson(file, manifest);
  const pending = selected.filter(k => !manifest.cells[k]);
  if (!pending.length) return manifest;
  const scaleDir = path.join(dir, 'spill'), start = performance.now();
  fs.mkdirSync(scaleDir, {recursive: true});
  let handles = [];
  try {
    const partition = await withDarwinResourceAdapter({scaleDir}, () =>
      partitionRing({csv, ringData: RING_DATA, scaleDir, out: scaleDir}));
    const partitionMs = performance.now() - start;
    atomicJson(path.join(dir, 'timing.json'), {partitionMs, resources: partition.resources});
    console.log(JSON.stringify({stage: 'partition', partitionMs, resources: partition.resources}));
    const data = {out: dir, rowsDir: partition.rowsDir, contextDir: partition.contextDir};
    handles = Array.from({length: Math.min(workers, pending.length)}, () => workerHandle(data));
    let cursor = 0, failed;
    await Promise.all(handles.map(async h => {
      while (!failed && cursor < pending.length) {
        const key = pending[cursor++];
        try {
          const result = await h.run(key);
          manifest.cells[key] = result.entry;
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
    atomicJson(path.join(dir, 'costs.json'), costs(manifest.cells));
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
