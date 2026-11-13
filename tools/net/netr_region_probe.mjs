// Deterministic NETRa geometry and CPU authority gates; no server/browser/GPU.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { landAt, WORLD_BOUNDS, ROADS_DT, ROADS_REGION, BRIDGE_WAYS, isWater } from '../../js/terrain.js';
import { PLAY_RADIUS } from '../../js/shared/constants.js';
import { landOk, segDist } from '../../js/shared/move.js';
import { createPlayArea, regionLandOk, REGION_GEOMETRY, REGION_EDGE_TOL_M, dosonLandDistance } from '../../js/shared/play_area.js';

const REPO = fileURLToPath(new URL('../../', import.meta.url));
const LON0 = 106.68182, LAT0 = 20.85750, UX = 111320 * Math.cos(LAT0 * Math.PI / 180), UZ = 110574;
const project = (lon, lat) => [Math.round((lon - LON0) * UX), Math.round(-(lat - LAT0) * UZ)];
const CUT = [4780, 8792], CELL = 40, DILATE = 160, SIMPLIFY = 64;
const bbox = [...project(106.74, 20.76), ...project(106.83, 20.64)];
const maskOrigin = [
  WORLD_BOUNDS.minX + Math.floor((bbox[0] - WORLD_BOUNDS.minX) / CELL) * CELL,
  WORLD_BOUNDS.minZ + Math.floor((bbox[1] - WORLD_BOUNDS.minZ) / CELL) * CELL,
];
function inside(x, z, p) {
  let hit = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[i], b = p[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) hit = !hit;
  }
  return hit;
}
const signedArea = p => p.reduce((a, v, i) => { const w = p[(i + 1) % p.length]; return a + v[0] * w[1] - w[0] * v[1]; }, 0) / 2;
function simplifyOpen(points, epsilon) {
  let furthest = 0, at = 0;
  for (let i = 1; i + 1 < points.length; i++) {
    const d = segDist(...points[i], ...points[0], ...points.at(-1));
    if (d > furthest) { furthest = d; at = i; }
  }
  if (furthest <= epsilon) return [points[0], points.at(-1)];
  return [...simplifyOpen(points.slice(0, at + 1), epsilon).slice(0, -1), ...simplifyOpen(points.slice(at), epsilon)];
}
function simplifyClosed(points) {
  let at = 1, far = 0;
  for (let i = 1; i < points.length; i++) {
    const d = Math.hypot(points[i][0] - points[0][0], points[i][1] - points[0][1]);
    if (d > far) { far = d; at = i; }
  }
  const p = [...simplifyOpen(points.slice(0, at + 1), SIMPLIFY).slice(0, -1), ...simplifyOpen([...points.slice(at), points[0]], SIMPLIFY).slice(0, -1)];
  if (p.length > 200) throw new Error(`NETRa polygon has ${p.length} vertices (>200)`);
  return p;
}
function maskPolygons() {
  const [bx0, bz0, x1, z1] = bbox, [x0, z0] = maskOrigin;
  const nx = Math.ceil((x1 - x0) / CELL), nz = Math.ceil((z1 - z0) / CELL);
  const land = new Uint8Array(nx * nz), kept = new Uint8Array(nx * nz);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    // Sample the original MASK cell centres, so isolated land cells cannot fall between samples.
    const px = x0 + (x + .5) * CELL, pz = z0 + (z + .5) * CELL;
    land[z * nx + x] = landAt(px, pz) >= .5 ? 1 : 0;
  }
  const n = DILATE / CELL, offsets = [];
  for (let z = -n; z <= n; z++) for (let x = -n; x <= n; x++) if (x * x + z * z <= n * n) offsets.push([x, z]);
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (land[z * nx + x]) {
    for (const [dx, dz] of offsets) if (x + dx >= 0 && x + dx < nx && z + dz >= 0 && z + dz < nz) kept[(z + dz) * nx + x + dx] = 1;
  }
  const edges = new Map(), key = (x, z) => z * (nx + 1) + x;
  const add = (x, z, ex, ez, direction) => {
    const k = key(x, z);
    if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push({ to: key(ex, ez), direction });
  };
  const has = (x, z) => x >= 0 && x < nx && z >= 0 && z < nz && kept[z * nx + x];
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) if (has(x, z)) {
    if (!has(x, z - 1)) add(x, z, x + 1, z, 0);
    if (!has(x + 1, z)) add(x + 1, z, x + 1, z + 1, 1);
    if (!has(x, z + 1)) add(x + 1, z + 1, x, z + 1, 2);
    if (!has(x - 1, z)) add(x, z + 1, x, z, 3);
  }
  const rings = [];
  while (edges.size) {
    const start = edges.keys().next().value, points = [];
    let current = start, direction = -1;
    do {
      points.push([Math.max(bx0, Math.min(x1, x0 + current % (nx + 1) * CELL)), Math.max(bz0, Math.min(z1, z0 + Math.floor(current / (nx + 1)) * CELL))]);
      const options = edges.get(current);
      if (!options?.length) throw new Error('NETRa open mask boundary');
      const rank = edge => direction < 0 ? edge.direction : [1, 0, 3, 2].indexOf((edge.direction - direction + 4) % 4);
      options.sort((a, b) => rank(a) - rank(b));
      const next = options.shift();
      if (!options.length) edges.delete(current);
      current = next.to; direction = next.direction;
    } while (current !== start);
    const ring = simplifyClosed(points);
    if (ring.length >= 3) rings.push(ring);
  }
  const polygons = rings.filter(p => signedArea(p) > 0).map(outer => ({ outer, holes: [] }));
  for (const hole of rings.filter(p => signedArea(p) < 0)) {
    const owner = polygons.find(p => inside(...hole[0], p.outer));
    if (!owner) throw new Error('NETRa orphan mask hole');
    owner.holes.push(hole);
  }
  return polygons;
}
function hull(points) {
  const p = [...new Map(points.map(p => [p.join(','), p])).values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const half = list => { const out = []; for (const v of list) { while (out.length >= 2 && cross(out.at(-2), out.at(-1), v) <= 0) out.pop(); out.push(v); } return out.slice(0, -1); };
  return [...half(p), ...half([...p].reverse())];
}
function capsule(a, b, radius) {
  const points = [];
  // Circumscribed regular caps keep the complete requested buffer after rounding.
  const r = (radius + 1) / Math.cos(Math.PI / 32);
  for (const p of [a, b]) for (let i = 0; i < 32; i++) points.push([Math.round(p[0] + r * Math.cos(i * Math.PI / 16)), Math.round(p[1] + r * Math.sin(i * Math.PI / 16))]);
  return { outer: hull(points), holes: [] };
}
function centroid(polygon) {
  let area = 0, x = 0, z = 0;
  for (const ring of [polygon.outer, ...polygon.holes]) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], cross = a[0] * b[1] - b[0] * a[1];
    area += cross; x += (a[0] + b[0]) * cross; z += (a[1] + b[1]) * cross;
  }
  return [Math.round(x / (3 * area)), Math.round(z / (3 * area))];
}
function corridorSource(peninsulaCentroid) {
  const dir = path.join(REPO, 'tools/data/doson');
  if (fs.existsSync(dir)) {
    const lines = [];
    for (const name of fs.readdirSync(dir).sort().filter(n => /\.json$/.test(n))) {
      const doc = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
      const walk = value => {
        if (!value || typeof value !== 'object') return;
        if (Array.isArray(value.pts) && /353/.test([value.ref, value.name, value.n].join(' '))) lines.push(value.pts);
        else for (const item of Object.values(value)) walk(item);
      };
      walk(doc);
    }
    if (lines.length) return { source: 'tools/data/doson', width: 400, lines };
  }
  const roads = [...ROADS_DT, ...ROADS_REGION].filter(w => /353/.test([w.ref, w.name, w.n].join(' ')));
  if (roads.length) return { source: 'ROADS_DT/ROADS_REGION ref/name 353', width: 400, lines: roads.map(w => w.pts) };
  return { source: 'hull', width: 1500, lines: [[CUT, peninsulaCentroid]] };
}
export function generateRegions() {
  const land = maskPolygons();
  const peninsula = land.reduce((best, polygon) => signedArea(polygon.outer) > signedArea(best.outer) ? polygon : best);
  const peninsulaCentroid = centroid(peninsula), source = corridorSource(peninsulaCentroid);
  return {
    projection: 'tools/process_osm.mjs:16-18,79-81', bbox, cut: CUT, peninsulaCentroid,
    source: source.source, corridorHalfWidthM: source.width,
    mask: { cellM: CELL, gridOrigin: maskOrigin, landThreshold: .5, dilationM: DILATE, simplifyM: SIMPLIFY, maxLandBufferM: Math.ceil(DILATE + Math.SQRT2 * CELL + SIMPLIFY) },
    corridor: source.lines.flatMap(p => p.slice(1).map((b, i) => capsule(p[i], b, source.width))),
    land,
  };
}
export function emitRegions() {
  return 'export const REGION_GEOMETRY = freezeGeometry(' + JSON.stringify(generateRegions()) + ');\n';
}
export function* roadSamples() {
  for (const [kind, roads] of [['ROADS_DT', ROADS_DT], ['ROADS_REGION', ROADS_REGION]]) for (let ri = 0; ri < roads.length; ri++) {
    const p = roads[ri].pts;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
      for (let k = 0; k <= n; k++) {
        const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, r = Math.hypot(x, z);
        const doson = REGION_GEOMETRY.corridor.some(p => inside(x, z, p.outer)) || dosonLandDistance(x, z) === 0;
        if ((r > PLAY_RADIUS && r <= 10000) || doson) yield { x, z, kind, ri };
      }
    }
  }
}
let seaEvidence = null;
export function seaSamples() {
  // Coast stations use the east-facing mask boundary, independent of authority acceptance.
  const [x0, z0, x1, z1] = bbox, coast = [];
  for (let z = z0; z <= z1; z += 40) {
    for (let x = x1; x >= x0; x -= 20) if (landAt(x, z) >= .5) { coast.push([x, z]); break; }
  }
  const points = []; let minOffshoreM = Infinity, maxOffshoreM = 0;
  for (let i = 0; points.length < 2000 && i < 200000; i++) {
    const p = coast[i % coast.length], distance = 1500 + 3000 * ((i * 997 % 2000) / 1999);
    const x = p[0] + distance, z = p[1];
    let nearest = Infinity;
    for (const station of coast) nearest = Math.min(nearest, Math.hypot(x - station[0], z - station[1]));
    // Leave 100 m for the 40 m station / 20 m scan discretisation. No area-result filtering.
    if (nearest >= 1600 && nearest <= 4400) {
      points.push([x, z]); minOffshoreM = Math.min(minOffshoreM, nearest); maxOffshoreM = Math.max(maxOffshoreM, nearest);
    }
  }
  if (points.length !== 2000) throw new Error('NETRa cannot find 2000 water sea samples');
  seaEvidence = { coastStations: coast.length, stationStepM: 40, scanStepM: 20, minOffshoreM, maxOffshoreM };
  return points;
}
export function runProbe() {
  const area = createPlayArea(['ring', 'doson', 'dsea']), tolerances = [0, 5, 10, 15, 20, 25];
  const table = tolerances.map(toleranceM => ({ toleranceM, basePass: 0, regionPass: 0 }));
  let samples = 0;
  for (const p of roadSamples()) {
    samples++; const base = landOk(p.x, p.z);
    for (const row of table) { if (base) row.basePass++; if (regionLandOk(p.x, p.z, row.toleranceM)) row.regionPass++; }
  }
  for (const row of table) { row.total = samples; row.baseRate = row.basePass / samples; row.regionRate = row.regionPass / samples; }
  const selectedToleranceM = table.find(row => row.regionRate >= .999)?.toleranceM ?? null;
  let waysOutsideBaseIndex = 0, deckPoints = 0, deckCovered = 0;
  for (const b of BRIDGE_WAYS) {
    if (!b.pts.some(p => Math.max(Math.abs(p[0]), Math.abs(p[1])) >= 2048)) continue;
    waysOutsideBaseIndex++;
    const p = b.pts, lo = b.i0 ?? 0, hi = b.i1 ?? (p.length - 1);
    for (let i = lo + 1; i <= hi; i++) {
      const a = p[i - 1], c = p[i], n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 5));
      for (let k = 0; k <= n; k++) {
        const x = a[0] + (c[0] - a[0]) * k / n, z = a[1] + (c[1] - a[1]) * k / n;
        if (Math.max(Math.abs(x), Math.abs(z)) < 2048) continue;
        deckPoints++; if (area.onBridgeWide(x, z)) deckCovered++;
      }
    }
  }
  const ring = createPlayArea(['ring']); let raySamples = 0, rayFailures = 0;
  for (let ray = 0; ray < 720; ray++) for (let r = 1500; r <= 10050; r += 5) {
    const a = ray * Math.PI / 360; raySamples++;
    if (ring.outside(r * Math.cos(a), r * Math.sin(a)) > 0) rayFailures++;
  }
  const cutRadius = Math.hypot(...CUT), cutGapM = Math.max(0, cutRadius - 10050), cutPhysicalRingGapM = Math.max(0, cutRadius - 10000);
  const dosonCutOutsideM = createPlayArea(['doson']).outside(...CUT);
  let maskLandSamples = 0, maskLandUncovered = 0;
  for (let z = maskOrigin[1] + CELL / 2; z <= bbox[3]; z += CELL) for (let x = maskOrigin[0] + CELL / 2; x <= bbox[2]; x += CELL) {
    if (x < bbox[0] || z < bbox[1] || landAt(x, z) < .5) continue;
    maskLandSamples++; if (dosonLandDistance(x, z) > 0) maskLandUncovered++;
  }
  const sea = seaSamples(); let boatAccepted = 0, waterAccepted = 0, waterPoints = 0;
  for (const [x, z] of sea) { if (area.boatOutside(x, z) === 0) boatAccepted++; if (area.waterOk(x, z)) waterAccepted++; if (isWater(x, z)) waterPoints++; }
  const emitted = generateRegions();
  const geometryMatches = JSON.stringify(emitted) === JSON.stringify(REGION_GEOMETRY);
  const pass = samples > 0 && selectedToleranceM !== null && selectedToleranceM === REGION_EDGE_TOL_M && deckCovered === deckPoints && rayFailures === 0 && cutPhysicalRingGapM <= 50 && cutGapM <= 50 && dosonCutOutsideM === 0 && boatAccepted === 2000 && waterAccepted / 2000 >= .999 && geometryMatches && maskLandSamples > 0 && maskLandUncovered === 0;
  return {
    pass, source: emitted.source, geometryMatches,
    vertices: {
      corridor: emitted.corridor.map(p => p.outer.length),
      land: emitted.land.map(p => ({ outer: p.outer.length, holes: p.holes.map(h => h.length) })),
    },
    roads: { samples, table, selectedToleranceM },
    mask: { landSamples: maskLandSamples, landUncovered: maskLandUncovered },
    bridges: {
      waysOutsideBaseIndex, deckPoints, deckCovered,
      coverage: deckPoints ? deckCovered / deckPoints : 1, emptyData: deckPoints === 0,
    },
    ring: { rays: 720, raySamples, rayFailures, cutRadius, cutGapM, cutPhysicalRingGapM, dosonCutOutsideM },
    sea: { samples: sea.length, offshoreRangeM: [1500, 4500], ...seaEvidence, boatAccepted, waterPoints, waterAccepted, waterRate: waterAccepted / sea.length },
  };
}
export function main(args = process.argv.slice(2)) {
  let json = null, emit = false;
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--emit') emit = true;
    else if (args[i] === '--json' && args[i + 1]) json = args[++i];
    else throw new TypeError(`NETRa unknown option: ${args[i]}`);
  }
  if (emit) { process.stdout.write(emitRegions()); return 0; }
  const result = runProbe(), text = JSON.stringify(result, null, 2) + '\n';
  if (json) fs.writeFileSync(json, text); else process.stdout.write(text);
  return result.pass ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { process.exitCode = main(); } catch (error) { console.error(error); process.exitCode = 1; }
}
