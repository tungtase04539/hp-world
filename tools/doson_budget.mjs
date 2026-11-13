// Offline grey-box admission. Importing never writes files or runs the CLI.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { cityxBudget } from '../js/cityx_policy.js';
import { PROFILES } from '../js/gfx/budget.js';
import dressing from '../docs/v2/design/D9/data/dressing_rules.json' with { type: 'json' };
import corridor from '../docs/v2/design/D9/data/corridor.json' with { type: 'json' };
import kits from '../docs/v2/design/D9/data/kits_coastal.json' with { type: 'json' };
import { canonicalJSON } from './data/doson_osm.mjs';

export const PROFILE_TIER = Object.freeze({ T3: 3, T2: 2, T2M: 2, T1: 1, T0: 0 });
const METRICS = ['triangles', 'calls', 'bytes'];
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const same = (a, b) => canonicalJSON(a) === canonicalJSON(b);
const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
function profileTier(profile) {
  if (!Object.hasOwn(PROFILE_TIER, profile)) throw new RangeError('Unknown profile: ' + profile);
  return PROFILE_TIER[profile];
}

export function budgetRows() {
  return Object.fromEntries(PROFILES.map(profile => {
    const tier = profileTier(profile), b = cityxBudget(tier), caps = dressing.caps[profile];
    return [profile, {
      tier, residentCells: b.cells, triangles: b.triangles, calls: b.calls, bytes: b.bytes, radiusM: b.radius,
      perCell: Object.fromEntries(METRICS.map(metric => [metric, Math.floor(b[metric] / b.cells)])),
      items: Object.fromEntries(['corridorItemsPerCell', 'aerators', 'pondLamps'].map(item => [item, caps[item]])),
      source: { policy: 'js/cityx_policy.js#cityxBudget', items: 'docs/v2/design/D9/data/dressing_rules.json#caps',
        groundStepM: tier < 2 ? 30 : 15, buildingRoadLods: 1,
        ...(profile === 'T2M' ? { note: 'TIER 2 geometry and D9 T2M items; real phone measurement pending H4' } : {}) },
    }];
  }));
}

function bufferBytes(attribute) {
  if (attribute?.type !== 'Float32Array' || attribute.size !== 3 || typeof attribute.data !== 'string') throw new Error('Invalid mesh attribute');
  const bytes = Buffer.from(attribute.data, 'base64');
  if (bytes.length % 36 || bytes.toString('base64') !== attribute.data) throw new Error('Invalid triangle buffer');
  return bytes;
}
function meshCost(mesh) {
  const position = bufferBytes(mesh.position), normal = bufferBytes(mesh.normal);
  if (!position.length || position.length !== normal.length || !same(Object.keys(mesh).sort(), ['normal', 'position'])) throw new Error('Invalid mesh layout');
  return { triangles: position.length / 36, calls: 1, bytes: position.length + normal.length };
}

// Count the actual 15 x 15 ground tessellation, using the M1a conservative
// circle clip on each 30 m triangle. Roads and building buffers stay identical.
// Heights do not change topology: every retained triangle has nonzero xz area.
function lowGroundTriangles(cell) {
  if (cell.size !== 450 || !Number.isFinite(cell.x) || !Number.isFinite(cell.z)) throw new Error('Invalid ground bounds');
  if (Math.hypot(Math.max(cell.x, 0, -cell.x - cell.size), Math.max(cell.z, 0, -cell.z - cell.size)) >= 10000.002) return 450;
  let count = 0;
  function triangle(poly) {
    const center = poly.reduce((sum, p) => [sum[0] + p[0] / 3, sum[1] + p[1] / 3], [0, 0]);
    const length = Math.hypot(...center), normal = center.map(v => v / length), clipped = [];
    for (let i = 0; i < 3; i++) {
      const a = poly[i], b = poly[(i + 1) % 3];
      const fa = a[0] * normal[0] + a[1] * normal[1] - 10000.002;
      const fb = b[0] * normal[0] + b[1] * normal[1] - 10000.002;
      if (fa >= 0) clipped.push(a);
      if ((fa >= 0) !== (fb >= 0)) {
        const t = fa / (fa - fb);
        clipped.push(a.map((v, k) => v + (b[k] - v) * t));
      }
    }
    for (let i = 1; i + 1 < clipped.length; i++) {
      const [a, b, c] = [clipped[0], clipped[i], clipped[i + 1]];
      if (Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) > 1e-9) count++;
    }
  }
  for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) {
    const x = cell.x + i * 30, z = cell.z + j * 30;
    const a = [x, z], b = [x + 30, z], c = [x + 30, z + 30], d = [x, z + 30];
    triangle([a, b, c]); triangle([a, c, d]);
  }
  return count;
}

export function costFor(cell, profile) {
  const tier = profileTier(profile), total = { triangles: 0, calls: 0, bytes: 0 };
  for (const [name, mesh] of Object.entries(cell.meshes)) {
    if (!['ground', 'roads', 'buildings'].includes(name)) throw new Error('Unexpected mesh: ' + name);
    let cost = meshCost(mesh);
    if (name === 'ground' && tier < 2) {
      const triangles = lowGroundTriangles(cell);
      cost = { triangles, calls: triangles ? 1 : 0, bytes: triangles * 72 };
    }
    for (const metric of METRICS) total[metric] += cost[metric];
  }
  return total;
}

export function residentWindows(manifest, profile) {
  profileTier(profile);
  const b = budgetRows()[profile], samples = [], worstAt = {};
  const worst = { triangles: 0, calls: 0, bytes: 0 };
  for (const p of corridor.path50) {
    if (Math.hypot(p[0], p[1]) < 10000) continue;
    const candidates = manifest.cells.map(cell => ({ cell,
      distance: Math.hypot(Math.max(cell.x - p[0], 0, p[0] - cell.x - cell.size), Math.max(cell.z - p[1], 0, p[1] - cell.z - cell.size)),
      center: Math.hypot(cell.x + cell.size / 2 - p[0], cell.z + cell.size / 2 - p[1]) }))
      .filter(hit => hit.distance <= b.radiusM)
      .sort((a, c) => a.distance - c.distance || a.center - c.center || a.cell.key.localeCompare(c.cell.key))
      .slice(0, b.residentCells).map(hit => hit.cell);
    const sample = { s: p[2], position: p.slice(0, 2), cells: candidates.map(cell => cell.key), triangles: 0, calls: 0, bytes: 0 };
    for (const cell of candidates) for (const metric of METRICS) {
      const value = cell.tier?.[profile]?.[metric];
      if (!Number.isSafeInteger(value) || value < 0) throw new Error('Missing tier cost: ' + cell.key + ' ' + profile);
      sample[metric] += value;
    }
    for (const metric of METRICS) if (!worstAt[metric] || sample[metric] > worst[metric]) {
      worst[metric] = sample[metric];
      worstAt[metric] = { s: sample.s, position: [...sample.position], cells: [...sample.cells] };
    }
    samples.push(sample);
  }
  return { worstAt, ...worst, samples };
}

function load(directory) {
  const manifest = readJson(path.join(directory, 'manifest.json'));
  if (manifest.schema !== 'hp.doson/1' || !Array.isArray(manifest.cells) || !manifest.cells.length) throw new Error('Missing hp.doson/1 cells');
  const cells = manifest.cells.map(row => {
    if (!/^cells\/-?\d+,-?\d+\.json\.gz$/.test(row.file) || row.file !== 'cells/' + row.key + '.json.gz') throw new Error('Invalid cell file');
    const packed = fs.readFileSync(path.join(directory, row.file));
    return { row, packed, cell: JSON.parse(gunzipSync(packed)) };
  });
  return { manifest, cells };
}
function calculate(manifest, cells) {
  const profiles = budgetRows(), costs = {}, fits = Object.fromEntries(PROFILES.map(p => [p, true]));
  const rows = cells.map(({ row, cell }) => {
    const full = costFor(cell, 'T3'), low = costFor(cell, 'T1');
    const tier = Object.fromEntries(PROFILES.map(profile => [profile, { ...(PROFILE_TIER[profile] < 2 ? low : full) }]));
    costs[row.key] = tier;
    for (const profile of PROFILES) for (const metric of METRICS) if (tier[profile][metric] > profiles[profile].perCell[metric]) fits[profile] = false;
    return { ...row, tier };
  });
  const nextManifest = { ...manifest, cells: rows };
  const windows = Object.fromEntries(PROFILES.map(profile => {
    const { samples, ...summary } = residentWindows(nextManifest, profile);
    for (const metric of METRICS) if (summary[metric] > profiles[profile][metric]) fits[profile] = false;
    return [profile, summary];
  }));
  return { manifest: nextManifest, budget: { schema: 'hp.doson.budget/1', profiles, cells: costs, windows, fits,
    ringSeam: { cells: rows.filter(row => row.seam).map(row => row.key).sort(), note: 'co-residency with ring B decided by M1d/H4; RING_BUDGET fits:false' } } };
}

export function check(directory) {
  const breaches = [];
  function breach(reason, details = {}) { breaches.push({ reason, ...details }); }
  try {
    const { manifest, cells } = load(directory), expected = calculate(manifest, cells), b = expected.budget;
    const stored = readJson(path.join(directory, 'budget.json'));
    if (!same(stored, b)) breach('budget_mismatch');
    if (manifest.tile !== 450 || manifest.rCut !== 10000 || !same(manifest.cut, [4780, 8792])) breach('grid_contract');
    const sectorKeys = new Set(readJson(path.join(ROOT, 'tools/data/ring/sectors.json')).sectors.map(row => row.key));
    const keys = new Set(), histogram = {};
    let buildingCount = 0, compressedBytes = ['manifest.json', 'budget.json', 'SOURCE.json'].reduce((sum, file) => sum + fs.statSync(path.join(directory, file)).size, 0);
    for (const { row, packed, cell } of cells) {
      if (keys.has(row.key)) breach('duplicate_cell', { key: row.key });
      keys.add(row.key);
      compressedBytes += packed.length;
      if (row.bytes !== packed.length || row.sha256 !== sha(packed)) breach('cell_integrity', { key: row.key });
      if (packed.length > 1048576) breach('cell_gzip_limit', { key: row.key, bytes: packed.length, limit: 1048576 });
      if (cell.schema !== 'hp.doson.cell/1' || !same([cell.key, cell.x, cell.z, cell.size], [row.key, row.x, row.z, 450])
        || !same(row.key.split(',').map(n => Number(n) * 450), [row.x, row.z])) breach('cell_contract', { key: row.key });
      if (!same(row.cost, costFor(cell, 'T3'))) breach('full_cost_mismatch', { key: row.key });
      if (!same(row.tier, b.cells[row.key])) breach('tier_cost_mismatch', { key: row.key });
      if (row.seam !== sectorKeys.has(row.key)) breach('seam_sector', { key: row.key });
      if (cell.ground?.n !== 30 || cell.ground.step !== 15 || Buffer.from(cell.ground.cm, 'base64').length !== 1800) breach('ground_samples', { key: row.key });
      for (const profile of PROFILES) for (const metric of METRICS) {
        const value = b.cells[row.key][profile][metric], limit = b.profiles[profile].perCell[metric];
        if (value > limit) breach('per_cell_budget', { key: row.key, profile, metric, value, limit });
      }
      for (const [name, mesh] of Object.entries(cell.meshes)) {
        const positions = bufferBytes(mesh.position), normals = bufferBytes(mesh.normal);
        for (let i = 0; i < positions.length; i += 12) {
          const x = positions.readFloatLE(i), y = positions.readFloatLE(i + 4), z = positions.readFloatLE(i + 8);
          if (![x, y, z].every(Number.isFinite) || Math.hypot(x, z) < 9999.99) { breach('vertex_radius', { key: row.key, mesh: name, vertex: i / 12, radius: Math.hypot(x, z) }); break; }
        }
        for (let i = 0; i < normals.length; i += 4) if (!Number.isFinite(normals.readFloatLE(i))) { breach('nonfinite_normal', { key: row.key, mesh: name }); break; }
      }
      for (const record of cell.buildings) {
        buildingCount++;
        if (record.length !== 6 || !Number.isSafeInteger(record[1]) || record[1] < 0 || record[1] > 0xffffffff) breach('missing_overture_hash', { key: row.key });
        for (const point of record[0]) if (point.length !== 2 || !point.every(Number.isFinite) || Math.hypot(...point) < 9999.99) { breach('footprint_radius', { key: row.key }); break; }
        const [, , family, group] = record;
        histogram[group] ??= {};
        histogram[group][family] = (histogram[group][family] ?? 0) + 1;
      }
    }
    if (compressedBytes > 24 * 1048576) breach('total_bytes', { value: compressedBytes, limit: 24 * 1048576 });
    const files = fs.readdirSync(path.join(directory, 'cells')).sort();
    if (!same(files, [...keys].map(key => key + '.json.gz').sort())) breach('cell_file_set');
    for (const profile of PROFILES) for (const metric of METRICS) {
      if (b.windows[profile][metric] > b.profiles[profile][metric]) breach('window_budget', { profile, metric, value: b.windows[profile][metric], limit: b.profiles[profile][metric], at: b.windows[profile].worstAt[metric] });
    }
    if (!same(manifest.seam.cells, b.ringSeam.cells) || manifest.seam.owner !== 'M1d') breach('seam_contract');
    if (!same(histogram, manifest.buildings.histogram) || buildingCount !== manifest.buildings.accepted) breach('histogram_accounting');
    const smallGroups = [];
    for (const group of [...corridor.sections.map(section => ({ id: section.id, mix: section.familyMix })), { id: 'town_core', mix: kits.districtMix.town_core }]) {
      const counts = histogram[group.id] ?? {}, n = Object.values(counts).reduce((sum, count) => sum + count, 0);
      if (n < 10) { smallGroups.push({ section: group.id, n }); continue; }
      for (const family of new Set([...Object.keys(group.mix), ...Object.keys(counts)])) {
        const actual = (counts[family] ?? 0) / n, target = group.mix[family] ?? 0;
        if (Math.abs(actual - target) > .10) breach('family_histogram', { section: group.id, family, n, actual, target, limit: .10 });
      }
    }
    const source = readJson(path.join(directory, 'SOURCE.json')), toolsSource = readJson(path.join(ROOT, 'tools/data/doson/SOURCE.json'));
    if (!same(source, toolsSource)) breach('source_mismatch');
    if (source.overture?.sha256 !== manifest.inputs.find(input => input.path === 'buildings.csv')?.sha256) breach('overture_provenance');
    const rejected = manifest.buildings.rejected;
    if (!same(Object.keys(rejected).sort(), ['carriageway', 'invalid', 'outsideCell', 'radius', 'water', 'width']) || Object.values(rejected).some(n => !Number.isSafeInteger(n) || n < 0)
      || source.overture?.rows !== buildingCount + Object.values(rejected).reduce((sum, count) => sum + count, 0)) breach('rejection_accounting');
    return { ok: breaches.length === 0, cells: cells.length, buildings: buildingCount, compressedBytes,
      profiles: b.profiles, windows: b.windows, fits: b.fits, ringSeam: b.ringSeam, smallGroups, breaches };
  } catch (error) {
    breach('invalid_input', { message: error.message });
    return { ok: false, breaches };
  }
}

export function write(directory) {
  const { manifest, cells } = load(directory), result = calculate(manifest, cells);
  fs.writeFileSync(path.join(directory, 'manifest.json'), canonicalJSON(result.manifest));
  fs.writeFileSync(path.join(directory, 'budget.json'), canonicalJSON(result.budget));
  return check(directory);
}
function main(argv) {
  if (argv.length !== 2 || !['--write', '--check'].includes(argv[0])) throw new Error('Usage: doson_budget.mjs --write|--check <content directory>');
  const result = argv[0] === '--write' ? write(argv[1]) : check(argv[1]);
  console.log(JSON.stringify(result));
  if (!result.ok) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
