// Offline R2a admission/reproducer. No sector is published without ring surfaces.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { buildRingASector } from './ring_a_nw.mjs';
import { parseRow } from './ring_buildings.mjs';
import { resolveRingRegion, sourceIdentity } from '../gfx/ring_regions.mjs';
import { measureCell } from '../gfx/ring_lib/cell.mjs';
import { decodeCityxDocument, validateCityxGfx } from '../gfx/cityx_schema.mjs';
import { shape } from '../gfx/xb1_lib/geometry.mjs';
import { frontage, roadIndex } from '../../js/gfx/kits/signature.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CSV_SHA = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const KEY_SHA = 'b2f3f3a585d9d53ac86bb069d797ff3e3b3b5299d1d1907138ec8dcb48fdab19';
const SECTORS_SHA = '51797e4bac2b9b70ade5734266132fa9123eed85346a05c0507891e7174ed768';
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const ownedSectors = sectors => sectors.sectors.filter(s => s.ring === 'B' && s.world !== 'out'
  && s.rMin > 6000 && s.x < 0 && s.z < 0).sort((a, b) => a.z - b.z || a.x - b.x);

export function verifyRingBInputs({ sectors, ownedKeys, ownedKeySha256, csvSha256, sourceCsvSha256 } = {}) {
  if (sectors?.schema !== 'hp.ring.sectors/1' || !Array.isArray(sectors.sectors)) throw Error('sectors schema required');
  if (sectors.sectors.some(s => !Number.isInteger(s.x) || !Number.isInteger(s.z) || s.key !== `${s.x},${s.z}`))
    throw Error('invalid owned key coordinates');
  const expected = ownedSectors(sectors).map(s => s.key);
  if (!Array.isArray(ownedKeys) || expected.length !== 104 || new Set(ownedKeys).size !== 104
    || JSON.stringify(ownedKeys) !== JSON.stringify(expected)) throw Error('owned key drift');
  if (ownedKeySha256 !== KEY_SHA || hash(ownedKeys.join('\n') + '\n') !== KEY_SHA) throw Error('owned key-sha drift');
  if (csvSha256 !== CSV_SHA || sourceCsvSha256 !== CSV_SHA) throw Error('CSV sha256 pin mismatch');
  return { ownedKeys: expected, ownedKeySha256: KEY_SHA, csvSha256: CSV_SHA };
}

// Validate with R0's parser; do not create another CSV format or classifier.
export function validateCsvRow(fields) {
  if (!Array.isArray(fields) || fields.length !== 13 || fields.some(v => typeof v !== 'string'))
    throw Error('invalid CSV row field count/types');
  const row = parseRow(fields);
  if (!row || !row.id || !row.footprint.flat().every(Number.isFinite)
    || !Number.isFinite(row.cx) || !Number.isFinite(row.cz)) throw Error('invalid CSV row geometry/id');
  return row;
}

function filesAt(dir) {
  return fs.readdirSync(dir).sort().map(name => {
    const raw = fs.readFileSync(path.join(dir, name));
    const decoded = name.endsWith('.gz') ? gunzipSync(raw) : raw;
    return { path: name, bytes: raw.length, sha256Raw: hash(Buffer.from(decoded.toString('utf8').replaceAll('\r\n', '\n'))), sha256Compressed: hash(raw) };
  });
}
function finite(value) {
  if (typeof value === 'number') return Number.isFinite(value);
  if (ArrayBuffer.isView(value)) return Array.from(value).every(Number.isFinite);
  if (value && typeof value === 'object') return Object.values(value).every(finite);
  return true;
}

/** One synthetic cell, using only shared ownership, XB1/XB2 and wire code.
 * Its dimensions and features are fixtures, never source data or terrain fallbacks.
 */
export async function probeRingBUpstream({ out } = {}) {
  if (typeof out !== 'string' || !out) throw Error('fixture out required');
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw Error('fixture out must be fresh');
  const sectors = read(path.join(ROOT, 'tools/data/ring/sectors.json'));
  const { key, x, z } = ownedSectors(sectors)[0];
  const cx = x * 450 + 225, cz = z * 450 + 225;
  let r1;
  try {
    const result = await buildRingASector({ ownedKeys: [key], ring: 'B', out: path.join(out, 'r1-fixture') });
    r1 = { supported: result?.schema === 'hp.ring-b.sector/1'
      && JSON.stringify(result.ownedKeys) === JSON.stringify([key]), error: null };
  } catch (error) { r1 = { supported: false, error: error.message, owner: 'R1a' }; }
  const road = { id: 'r2a-fixture-way', c: 'p', pts: [[cx - 225, cz - 40], [cx + 225, cz - 40]], bridge: 'yes', br: 'yes', layer: 1 };
  const alley = { id: 'r2a-fixture-alley', c: 'h', pts: [[cx, cz - 225], [cx, cz + 225]] };
  const water = [{ id: 'r2a-fixture-water', kind: 'river', outer: [[cx-225,cz-80],[cx+225,cz-80],[cx+225,cz-20],[cx-225,cz-20]], holes: [] }];
  const shared = resolveRingRegion({ ring: 'B', sectors: sectors.sectors,
    roads: { roads: [road], alleys: [alley], areas: [] }, water, features: { landuse: [] } });
  // Ownership restriction only. Keep every supplied feature available to the
  // shared callback; never filter a halo at the quadrant boundary.
  const region = { ...shared, owns(point, row) {
    const classified = shared.classify(point, row);
    return classified.accepted && classified.key === key;
  } };
  const footprint = [[cx-4,cz],[cx+4,cz],[cx+4,cz+12],[cx-4,cz+12]];
  const identity = sourceIdentity({ id: 'r2a-fixture-building', footprint });
  const row = { ...identity, ...shape(footprint), src: 'ring', ring: 'ringB', cells: [key],
    floors: 3, height: 10.5, tags: {}, rb: null, lm: false, seed16: 1, sourceExact: true };
  Object.assign(row, frontage(row, roadIndex([road, alley])));
  row.edgeRoles = footprint.map((_, i) => i === row.frontEdge ? 'front' : 'side');
  const dir = path.join(out, 'shared-cell');
  const measurement = await measureCell({ key, rows: [row], region, out: dir, retain: true });
  const manifest = read(path.join(dir, 'manifest.json'));
  const schemaValidation = validateCityxGfx(manifest, { dir, deep: true });
  const tile = manifest.tiles.find(t => t.key === key);
  if (!tile) throw Error('XB8c1 fixture lost its owned B cell');
  const document = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, tile.file)))));
  const meshNames = Object.keys(document.meshes);
  const required = ['ground', 'roads', 'alleys', 'water', 'bridge'];
  const missing = required.filter(name => !meshNames.some(mesh => mesh === name || mesh.startsWith(name + '_')));
  return { schema: 'hp.r2a.upstream-fixture/1', key, r1, ringBOwned: region.owns([row.cx, row.cz], row),
    inputFeatures: { roads: 1, alleys: 1, water: 1, bridgeYes: 1 }, schemaValidation,
    buildingIds: document.kit.plan.map(p => p.id), finiteGeometry: finite(document), meshNames,
    missing, supported: missing.length === 0 && schemaValidation.ok, owner: 'XB8c1',
    files: filesAt(dir), profiles: measurement.profiles };
}

/** Fail closed at TASK 1: no partial/placeholder sector or invented surface. */
export async function buildRingBSector(options) {
  const { csv, out, resume = false, check } = options ?? {};
  if (![csv, out].every(p => typeof p === 'string' && p.length)) throw Error('--csv and --out required');
  if (check) throw Error('R2a --check refused: no complete 104-cell ring-B payload; owner XB8c1');
  const raw = fs.readFileSync(path.join(ROOT, 'tools/data/ring/sectors.json'));
  if (hash(raw) !== SECTORS_SHA) throw Error('sectors sha256 pin mismatch');
  const sectors = JSON.parse(raw), ownedKeys = ownedSectors(sectors).map(s => s.key);
  const verified = verifyRingBInputs({ sectors, ownedKeys, ownedKeySha256: KEY_SHA,
    csvSha256: hash(fs.readFileSync(csv)), sourceCsvSha256: read(csv.replace(/\.csv$/i, '.source.json')).sha256 });
  const fingerprint = hash(JSON.stringify({ ...verified, sectorsSha256: SECTORS_SHA, toolSha256: hash(fs.readFileSync(fileURLToPath(import.meta.url))) }));
  const checkpointFile = path.join(out, 'failure.json');
  if (fs.existsSync(out) && fs.readdirSync(out).length) {
    if (!resume || !fs.existsSync(checkpointFile) || read(checkpointFile).fingerprint !== fingerprint)
      throw Error('fresh output required; --resume requires the same fingerprint');
  }
  fs.mkdirSync(out, { recursive: true });
  // A unique fixture directory permits retrying an unchanged blocked checkpoint.
  const fixtureDir = fs.mkdtempSync(path.join(out, 'capability-'));
  const fixture = await probeRingBUpstream({ out: fixtureDir });
  const error = Error('XB8c1: shared ring-B builder missing ' + fixture.missing.join(', ')
    + '; R1a: ' + (fixture.r1.error ?? 'ring-B adapter not certified')
    + '; stopped before partition/generation (0/104 cells)');
  error.code = 'R2A_UPSTREAM_CAPABILITY_MISSING';
  error.owner = 'XB8c1/R1a';
  const checkpoint = { schema: 'hp.r2a.blocked-checkpoint/1', status: 'NO-GO', fingerprint,
    completedCells: 0, expectedCells: 104, ...verified, fixture, error: error.message,
    limitation: 'Admission/reproducer only; full generation and complete-payload resume are not implemented while TASK 1 is blocked.' };
  fs.writeFileSync(checkpointFile, JSON.stringify(checkpoint, null, 2) + '\n');
  throw error;
}

async function main(args) {
  const options = {}, names = { '--csv': 'csv', '--out': 'out', '--check': 'check' };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--resume' && !options.resume) { options.resume = true; continue; }
    const key = names[args[i]], value = args[++i];
    if (!key || !value || value.startsWith('--') || options[key]) throw Error('invalid argument: ' + args[i - 1]);
    options[key] = value;
  }
  await buildRingBSector(options);
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main(process.argv.slice(2)).catch(error => {
    console.error(JSON.stringify({ error: error.message, code: error.code ?? null, owner: error.owner ?? null }));
    process.exitCode = 1;
  });
}
