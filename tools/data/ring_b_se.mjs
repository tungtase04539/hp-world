// TASK 1 stop-rule reproducer. This is a blocked precondition, not a sector generator.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import {buildRingASector} from './ring_a_se.mjs';
import {readRing} from './ring_common.mjs';
import {resolveRingRegion} from '../gfx/ring_regions.mjs';
import {measureCell} from '../gfx/ring_lib/cell.mjs';
import {validateCityxGfx, decodeCityxDocument} from '../gfx/cityx_schema.mjs';
import {shape} from '../gfx/xb1_lib/geometry.mjs';
import {frontage, roadIndex} from '../../js/gfx/kits/signature.js';

const RING_DATA = new URL('./ring/', import.meta.url);
const CSV_SHA = '32fb2fbd593a86c1d8a3f146bc033448ea143fa0adb9a966e048061343ab8c11';
const OWN_SHA = '84c5978c7e12e0cb36d4532c0ebf7b1221c0be7f9aaea29d7646b0020d59f06a';
const sha = value => createHash('sha256').update(value).digest('hex');

/** Verify ownership before permitting even the one-cell upstream probe. */
export function verifyOwnedKeys(ownedKeys, keySha256 = OWN_SHA) {
  if (ownedKeys.length !== 262 || new Set(ownedKeys).size !== 262 ||
    sha(ownedKeys.join('\n') + '\n') !== OWN_SHA || keySha256 !== OWN_SHA)
    throw Error('R2d owned key-sha drift; host refresh required');
}

/** Reproduce the missing shared surfaces without generating or publishing a sector. */
export async function buildRingBSector(options = {}) {
  const {csv, out, check, resume = false} = options;
  if (!csv || !out) throw Error('--csv and --out are required');
  if (check || resume) throw Error('R2d upstream precondition blocked; no sector inventory/checkpoint exists to check or resume');
  const hash = createHash('sha256');
  for await (const bytes of fs.createReadStream(csv)) hash.update(bytes);
  if (hash.digest('hex') !== CSV_SHA) throw Error('R2d CSV pin mismatch');
  const source = JSON.parse(fs.readFileSync(csv.replace(/\.csv$/i, '.source.json')));
  if (source.sha256 !== CSV_SHA) throw Error('R2d source CSV pin mismatch');
  const {fileURLToPath} = await import('node:url');
  const ringData = fileURLToPath(RING_DATA);
  const own = readRing(ringData, 'sectors').sectors.filter(s => s.ring === 'B' &&
    s.world !== 'out' && s.rMin > 6000 && s.x >= 0 && s.z >= 0)
    .sort((a, b) => a.z - b.z || a.x - b.x).map(s => s.key);
  verifyOwnedKeys(own);
  const dir = path.resolve(out);
  if (fs.existsSync(dir) && fs.readdirSync(dir).length) throw Error('fresh probe output required');
  fs.mkdirSync(dir, {recursive: true});
  const key = '13,4', evidence = {key, synthetic: true, completedSectorCells: 0, csvSha256: CSV_SHA, ownedKeysSha256: OWN_SHA};
  // The mandated first attempt: R1d does not expose the ownedKeys/ring API.
  try {
    await buildRingASector({ownedKeys: [key], ring: 'B', out: path.join(dir, 'r1d')});
    evidence.r1d = {accepted: true};
  } catch (error) {
    evidence.r1d = {accepted: false, owner: 'R1d', error: error.message};
  }
  const base = resolveRingRegion({ring: 'B', ringData});
  const region = {...base, owns(point, record) {
    return base.owns(point, record) && base.classify(point, record).key === key;
  }};
  // Synthetic building, real unfiltered R0 roads/alleys/water and bridge census.
  const footprint = [[6050, 1900], [6055, 1900], [6055, 1912], [6050, 1912]];
  const row = {id: 'r2d-capability-fixture', src: 'ring', footprint, ...shape(footprint),
    height: 7, floors: 2, seed16: 1, cells: [key], ring: 'ringB', tags: {}, eligibleRing: true};
  Object.assign(row, frontage(row, roadIndex([...region.roads, ...region.alleys])));
  row.edgeRoles = footprint.map((_, i) => i === row.frontEdge ? 'front' : 'side');
  const cellDir = path.join(dir, 'cell');
  const measured = await measureCell({key, rows: [row], region, out: cellDir, retain: true});
  const manifest = JSON.parse(fs.readFileSync(path.join(cellDir, 'manifest.json')));
  const validation = validateCityxGfx(manifest, {dir: cellDir, deep: true});
  const tile = manifest.tiles.find(t => t.key === key);
  const cell = decodeCityxDocument(JSON.parse(gunzipSync(fs.readFileSync(path.join(cellDir, tile.file)))));
  Object.assign(evidence, {owner: 'XB8c1', ringBOwnership: region.owns([row.cx, row.cz], row),
    schema: manifest.schema, validation, records: measured.records, meshNames: Object.keys(cell.meshes),
    ground: cell.meshes.ground ?? null, roadEmissionReturnsCells: Array.isArray(region.roadEmission().cells),
    bridges: readRing(ringData, 'bridges').bridges.filter(b => b.sectors.includes(key))
      .map(b => ({id: b.id, bridge: b.bridge, layer: b.layer ?? 0, inPieces: b.inPieces})),
    peakRSSKiB: process.resourceUsage().maxRSS});
  fs.writeFileSync(path.join(dir, 'capability.json'), JSON.stringify(evidence, null, 2) + '\n');
  const message = !validation.ok ? 'shared fixture fails deep schema' :
    !cell.meshes.ground?.position?.length ? 'deep-valid ring-B cell 13,4 has no ground/road/water/bridge square surfaces' :
      'surface capability changed; the stopped R2d implementation requires a new review';
  const error = Error('R2d upstream capability FAIL (owner XB8c1): ' + message);
  error.code = 'R2D_UPSTREAM_CAPABILITY';
  error.ringFailure = evidence;
  throw error;
}

async function main(args) {
  const options = {}, names = {'--csv': 'csv', '--out': 'out', '--check': 'check'};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--resume' && !options.resume) { options.resume = true; continue; }
    const name = names[args[i]], value = args[++i];
    if (!name || !value || value.startsWith('--') || Object.hasOwn(options, name)) throw Error('invalid argument');
    options[name] = value;
  }
  await buildRingBSector(options);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
