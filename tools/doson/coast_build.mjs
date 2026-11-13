#!/usr/bin/env node
// Offline, deterministic D9 shore compiler; no fetch, renderer or registration.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SOURCE = 'docs/v2/design/D9/data/coast.json';
export const OUTPUT = 'content/doson/coast/terrain';
const PROFILES = ['bp_seawall_narrow', 'bp_wide_groynes', 'bp_cove', 'bp_natural', 'rocky_headland'];
const round = v => Math.round(v * 1000) / 1000 || 0;
const fail = message => {throw new TypeError(message);};
const sha = data => createHash('sha256').update(data).digest('hex');
export function canonical(value) {
  if (typeof value === 'number') return round(value);
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  return value;
}
const json = value => JSON.stringify(canonical(value)) + '\n';
function validate(data) {
  if (data?.seaLevelY !== 0) fail('seaLevelY must be static 0');
  if (!Array.isArray(data.beaches) || !data.beaches.length) fail('beaches must be a nonempty array');
  for (const name of PROFILES) {
    const p = data.profiles?.[name];
    if (!Array.isArray(p?.pts) || p.pts.length < 2) fail(`profiles.${name}.pts missing`);
    p.pts.forEach((v, i) => {
      if (!Array.isArray(v) || v.length !== 2 || !v.every(Number.isFinite) || i && v[0] <= p.pts[i - 1][0]) fail(`profiles.${name}.pts.${i} must be finite and ordered`);
    });
    if (p.pts.at(-1)[1] >= 0) fail(`profiles.${name}.pts must reach sea floor`);
  }
  const seen = new Set();
  for (const [i, b] of data.beaches.entries()) {
    const prefix = `beaches.${i}`;
    if (typeof b.id !== 'string' || !/^[a-z0-9_]+$/.test(b.id) || seen.has(b.id)) fail(`${prefix}.id invalid or duplicate`);
    seen.add(b.id);
    if (!PROFILES.includes(b.profile)) fail(`${prefix}.profile unknown`);
    if (!Number.isFinite(b.widthM) || b.widthM <= 2.8) fail(`${prefix}.widthM must exceed 2.8`);
    if (b.wetBandM !== 25) fail(`${prefix}.wetBandM must be 25`);
    if (!Array.isArray(b.polygon) || b.polygon.length < 4 || b.polygon.some(p => !Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite))) fail(`${prefix}.polygon invalid`);
    if (!Array.isArray(b.coastline) || b.coastline.length === 1) fail(`${prefix}.coastline must be empty or a polyline`);
    b.coastline.forEach((s, j) => {
      if (!Array.isArray(s) || s.length !== 4 || !s.every(Number.isFinite)) fail(`${prefix}.coastline.${j} invalid sample`);
      if (Math.abs(Math.hypot(s[2], s[3]) - 1) > .015) fail(`${prefix}.coastline.${j} normal must be unit length`);
      if (j && s[0] === b.coastline[j - 1][0] && s[1] === b.coastline[j - 1][1]) fail(`${prefix}.coastline.${j} duplicate point`);
    });
  }
}
function crossing(pts, y) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (a[1] >= y && b[1] <= y) return a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]);
  }
  const a = pts.at(-2), b = pts.at(-1);
  return b[0] + (y - b[1]) * (b[0] - a[0]) / (b[1] - a[1]);
}
function fitProfile(profile, width, wall, rocky = false) {
  // Parapet is a mesh (+4.9) owned by M2d, never a walkable terrain spike.
  const pts = profile.pts.filter(p => p[1] <= 4 || !wall);
  const coastAt = crossing(pts, 1);
  if (rocky) {
    const fitted = pts.map(([d, y]) => [d - coastAt, y]), offshoreM = crossing(fitted, -5);
    return {knots: [...fitted.filter(p => p[0] < offshoreM), [offshoreM, -5]], offshoreM, sourceCoastOffsetM: coastAt, inlandM: coastAt - pts[0][0]};
  }
  const toeAt = wall ? 2.8 : 0;
  const fitted = pts.filter(p => p[0] < coastAt && p[1] >= 1).map(([d, h]) => [
    (d <= toeAt ? d : toeAt + (d - toeAt) * (width - toeAt) / (coastAt - toeAt)) - width, h,
  ]);
  fitted.push([0, 1], [25, 0]);
  // Keep the deep profile's slopes/distances relative to its y=+1 crossing.
  for (const [d, h] of pts) if (h < 0 && d - coastAt > 25) fitted.push([d - coastAt, h]);
  const offshoreM = crossing(fitted, -5);
  const knots = fitted.filter(p => p[0] < offshoreM); knots.push([offshoreM, -5]);
  return {knots, offshoreM, sourceCoastOffsetM: coastAt, inlandM: width - pts[0][0]};
}
const box = (points, padding) => ({minX: Math.min(...points.map(p => p[0])) - padding, maxX: Math.max(...points.map(p => p[0])) + padding,
  minZ: Math.min(...points.map(p => p[1])) - padding, maxZ: Math.max(...points.map(p => p[1])) + padding});
// Numeric/profile metadata only; localized D9 labels are not new UI content.
const numericProfile = profile => Object.fromEntries(Object.entries(profile).filter(([key]) => key !== 'vi'));
const displaced = (p, d) => {const n = Math.hypot(p[2], p[3]); return [p[0] + d * p[2] / n, p[1] + d * p[3] / n];};

function intersects(a, b, c, d) {
  const dx = b[0] - a[0], dz = b[1] - a[1], ex = d[0] - c[0], ez = d[1] - c[1];
  const det = dx * ez - dz * ex;
  if (Math.abs(det) < 1e-8) return null;
  const vx = c[0] - a[0], vz = c[1] - a[1], t = (vx * ez - vz * ex) / det, u = (vx * dz - vz * dx) / det;
  return t > 1e-6 && t < 1 - 1e-6 && u > 1e-6 && u < 1 - 1e-6 ? [a[0] + t * dx, a[1] + t * dz] : null;
}
export function topologyDiagnostics(beaches) {
  return {schema: 'hp.doson.coast-topology/1', beaches: beaches.map(b => {
    const wet = b.coastline.map(s => displaced(s, 25)), selfCrossings = [], wetCrossesCoast = [], longSteps = [];
    for (let i = 1; i < b.coastline.length; i++) {
      const a = b.coastline[i - 1], c = b.coastline[i], length = Math.hypot(a[0] - c[0], a[1] - c[1]);
      if (length > 60) longSteps.push({segment: i - 1, lengthM: length});
      for (let j = i + 2; j < b.coastline.length; j++) {
        const point = intersects(a, c, b.coastline[j - 1], b.coastline[j]);
        if (point) selfCrossings.push({segments: [i - 1, j - 1], point});
      }
      for (let j = 1; j < wet.length; j++) {
        const point = intersects(a, c, wet[j - 1], wet[j]);
        if (point) wetCrossesCoast.push({coastSegment: i - 1, wetSegment: j - 1, point});
      }
    }
    return {id: b.id, samples: b.coastline.length, longSteps, selfCrossings, wetCrossesCoast,
      note: b.coastline.length ? 'Diagnostics preserve source order and normals; no repairs or fabricated samples.' : b.reason};
  })};
}

export function buildCoast(data) {
  validate(data);
  const beaches = [...data.beaches].sort((a, b) => a.id.localeCompare(b.id, 'en')).map(b => {
    const wall = ['bp_seawall_narrow', 'bp_wide_groynes'].includes(b.profile), fit = fitProfile(data.profiles[b.profile], b.widthM, wall, b.profile === 'rocky_headland');
    const dryWidth = b.profile === 'rocky_headland' ? fit.sourceCoastOffsetM : b.widthM;
    const row = {id: b.id, osm: b.osm, profile: b.profile, coastline: b.coastline, polygon: b.polygon,
      widthM: b.widthM, wetBandM: 25, blendM: 25, ...fit, wall,
      backLine: b.coastline.map(p => displaced(p, -dryWidth)), status: b.coastline.length ? 'osm-samples' : 'no-coastline',
      reason: b.coastline.length ? null : b.qa || 'No OSM coastline samples; no band is fabricated.'};
    if (b.coastline.length) row.bounds = box(b.coastline, Math.max(fit.inlandM + 25, fit.offshoreM) + 25);
    return row;
  });
  const walls = {schema: 'hp.doson.coast-walls/1', attachment: 'M2d', segments: []};
  for (const beach of beaches.filter(b => b.wall && b.coastline.length)) {
    for (let i = 1; i < beach.coastline.length; i++) {
      const a = beach.coastline[i - 1], b = beach.coastline[i];
      walls.segments.push({id: `${beach.id}_wall_${String(i - 1).padStart(3, '0')}`, beachId: beach.id,
        a: displaced(a, .8 - beach.widthM), b: displaced(b, .8 - beach.widthM),
        toeA: displaced(a, 2.8 - beach.widthM), toeB: displaced(b, 2.8 - beach.widthM),
        topY: 4, bottomY: beach.profile === 'bp_seawall_narrow' ? 1.6 : 2, collider: true, thicknessM: 2});
    }
  }
  const shore = {schema: 'hp.doson.shore/1', seaLevelY: 0, offsetConvention: 'positive seaward from OSM y=+1; negative inland',
    profileFit: 'wall unchanged; dry sand scaled to widthM; 25 m wet slope; deep offsets relative to source y=+1 crossing', profiles: Object.fromEntries(Object.entries(data.profiles).map(([id, p]) => [id, numericProfile(p)])), beaches};
  const headlands = {schema: 'hp.doson.headlands/1', profileId: 'rocky_headland', profile: numericProfile(data.profiles.rocky_headland),
    coastWays: [...(data.coastWays || [])].sort((a, b) => a.osm.localeCompare(b.osm, 'en')), segments: [],
    status: 'no-coastline-geometry', reason: 'D9 coastWays contains osm/name/nPts metadata only. Do not connect beach ends across unsurveyed gaps.'};
  return canonical({shore, headlands, walls, topology: topologyDiagnostics(beaches)});
}

// Far floor is a separate, sparse 8 m distance grid for M2d water/material use.
// The height decorator stops at -5 m; it never globally replaces core ground.
export async function buildSeaFloor(shore, stepM = 8) {
  if (!Number.isFinite(stepM) || stepM < .5 || stepM > 100) fail('stepM must be finite in 0.5..100');
  const {shoreNearest, profileHeight} = await import('../../js/doson_coast_terrain.js');
  const beaches = shore.beaches.filter(b => b.coastline.length > 1), samples = beaches.flatMap(b => b.coastline);
  const raw = box(samples, 3500), bounds = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, (k.startsWith('min') ? Math.floor(v / stepM) : Math.ceil(v / stepM)) * stepM]));
  const width = Math.round((bounds.maxX - bounds.minX) / stepM), height = Math.round((bounds.maxZ - bounds.minZ) / stepM), cells = [];
  for (let iz = 0; iz < height; iz++) for (let ix = 0; ix < width; ix++) {
    const x = bounds.minX + (ix + .5) * stepM, z = bounds.minZ + (iz + .5) * stepM;
    let nearest = null, owner = 0;
    for (let i = 0; i < beaches.length; i++) {
      const p = shoreNearest(beaches[i], x, z);
      if (!nearest || p.distance2 < nearest.distance2) {nearest = p; owner = i;}
    }
    if (!nearest || nearest.offsetM <= 25) continue;
    const beach = beaches[owner], d = Math.sqrt(nearest.distance2);
    let y = profileHeight(beach.knots, d);
    if (d > beach.offshoreM) y = d <= 1500 ? -5 - (d - beach.offshoreM) * 3 / (1500 - beach.offshoreM) : -8 - (Math.min(d, 4500) - 1500) * 7 / 3000;
    if (round(y) >= 0) continue;
    cells.push([iz * width + ix, round(Math.max(-15, y)), round(d), owner]);
  }
  return {schema: 'hp.doson.sea-floor/1', stepM, bounds, width, height, beachIds: beaches.map(b => b.id),
    cellSchema: ['index', 'heightY', 'shoreDistanceM', 'beachIndex'], cells,
    nearshoreProfile: 'shore.json knots', farProfile: [[1500, -8], [4500, -15]], floorMinY: -15};
}

export async function compileCoast({input = path.join(ROOT, SOURCE), out = path.join(ROOT, OUTPUT), check = false} = {}) {
  const sourceBytes = fs.readFileSync(input), built = buildCoast(JSON.parse(sourceBytes));
  const runtimeFile = path.join(ROOT, 'js/doson_coast_terrain.js'), runtime = fs.readFileSync(runtimeFile, 'utf8');
  const marker = /\/\/ BEGIN M2A GENERATED SHORE\n[\s\S]*?\n\/\/ END M2A GENERATED SHORE/;
  if (!marker.test(runtime)) throw Error('Runtime shore data marker missing');
  const runtimeBytes = Buffer.from(runtime.replace(marker, () => '// BEGIN M2A GENERATED SHORE\nconst SHORE = ' + json(built.shore).trim() + ';\n// END M2A GENERATED SHORE'));
  const seaFloor = await buildSeaFloor(built.shore), cells = seaFloor.cells; delete seaFloor.cells;
  seaFloor.cellCount = cells.length; seaFloor.cellsFile = 'sea_floor_cells.json.gz';
  const payloads = new Map([
    ['shore.json', Buffer.from(json(built.shore))], ['walls.json', Buffer.from(json(built.walls))],
    ['headlands.json', Buffer.from(json(built.headlands))], ['topology.json', Buffer.from(json(built.topology))], ['sea_floor.json', Buffer.from(json(seaFloor))],
    ['sea_floor_cells.json.gz', gzipSync(Buffer.from(json(cells)), {level: 9})],
  ]);
  const manifest = {schema: 'hp.doson.coast-terrain/1', source: SOURCE, sourceSha256: sha(sourceBytes), seaLevelY: 0,
    attachment: 'M2d coastGroundAt; default OFF; this package registers nothing',
    runtime: {file: 'js/doson_coast_terrain.js', sha256: sha(runtimeBytes), bytes: runtimeBytes.length},
    files: [...payloads].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([file, bytes]) => ({file, bytes: bytes.length, sha256: sha(bytes)}))};
  payloads.set('manifest.json', Buffer.from(json(manifest)));
  if (check) {
    if (path.resolve(out) === path.join(ROOT, OUTPUT) && sha(fs.readFileSync(runtimeFile)) !== sha(runtimeBytes)) throw Error('coast_build --check mismatch: js/doson_coast_terrain.js');
    for (const [file, bytes] of payloads) {
      const target = path.join(out, file);
      if (!fs.existsSync(target) || sha(fs.readFileSync(target)) !== sha(bytes)) throw Error(`coast_build --check mismatch: ${file}`);
    }
  } else {
    fs.mkdirSync(out, {recursive: true});
    for (const [file, bytes] of payloads) fs.writeFileSync(path.join(out, file), bytes);
    if (path.resolve(out) === path.join(ROOT, OUTPUT)) fs.writeFileSync(runtimeFile, runtimeBytes);
  }
  return {manifest, manifestSha256: sha(payloads.get('manifest.json'))};
}
async function main() {
  const args = process.argv.slice(2), opts = {};
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--check') opts.check = true;
    else if (arg === '--input' || arg === '--out') {const v = args[++i]; if (!v || v.startsWith('--')) throw Error(`${arg} requires a path`); opts[arg === '--input' ? 'input' : 'out'] = path.resolve(v);}
    else throw Error(`Unknown argument ${arg}`);
  }
  console.log(JSON.stringify({ok: true, check: !!opts.check, ...await compileCoast(opts)}));
}
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) main().catch(error => {console.error(error.message); process.exitCode = 1;});
