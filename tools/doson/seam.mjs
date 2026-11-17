// Offline seam audit. Imports are Node built-ins only; importing this module does no IO.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {gunzipSync} from 'node:zlib';

const R = 10000, CUT = [4780, 8792], END = [11676, 16437];
const BOX = [4050, 8100, 5400, 9450], STEP = .25, TOL = .05;
const finite = Number.isFinite;
const point = p => Array.isArray(p) && p.length === 2 && p.every(finite);
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const radius = p => Math.hypot(...p);
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const pairKey = e => `${e.id}:${e.end}`;
function inBand(x, z) {
  const r2 = x * x + z * z;
  return x >= BOX[0] && x < BOX[2] && z >= BOX[1] && z < BOX[3]
    && r2 >= 9500 ** 2 && r2 <= 10500 ** 2 && (x - CUT[0]) ** 2 + (z - CUT[1]) ** 2 <= 900 ** 2;
}
function canonical(value) {
  if (typeof value === 'number') return finite(value) ? Math.round(value * 1000) / 1000 || 0 : null;
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  return value;
}
function boundaryPoints() {
  const angle = Math.atan2(CUT[1], CUT[0]), cutR = radius(CUT);
  const half = Math.acos((R * R + cutR * cutR - 900 ** 2) / (2 * R * cutR));
  const n = Math.ceil(2 * half * R), points = [];
  for (let i = 0; i <= n; i++) {
    const theta = angle - half + 2 * half * i / n, p = [R * Math.cos(theta), R * Math.sin(theta)];
    if (inBand(...p)) points.push(p);
  }
  return points;
}
const BOUNDARY = boundaryPoints();
const missing = reason => ({ok: false, reason});

// Roads are directed polylines in travel order, clipped to each owner's extent.
// Near-circle *endpoints* are matched; extrapolated circle intersections never
// stand in for a missing corridor stub. Other road endpoints are audited too.
function roadCheck(ring, corridor) {
  const errors = [], endpoints = [ring, corridor].map((side, sideIndex) => {
    if (!Array.isArray(side?.roads)) { errors.push(`missing roads: ${sideIndex}`); return []; }
    const ids = new Set(), out = [];
    for (const road of [...side.roads].sort((a, b) => order(String(a.id), String(b.id)))) {
      if (typeof road.id !== 'string' || ids.has(road.id) || !Array.isArray(road.pts) || road.pts.length < 2 || !road.pts.every(point)) {
        errors.push(`invalid road: ${sideIndex}:${road.id}`); continue;
      }
      ids.add(road.id);
      for (const end of [0, road.pts.length - 1]) {
        const p = road.pts[end];
        if (!inBand(...p) || Math.abs(radius(p) - R) > 30) continue;
        const a = road.pts[end === 0 ? 0 : end - 1], b = road.pts[end === 0 ? 1 : end];
        if (distance(a, b) < 1e-9) { errors.push(`zero heading: ${sideIndex}:${road.id}`); continue; }
        out.push({...road, end, point: p, heading: Math.atan2(b[1] - a[1], b[0] - a[0])});
      }
    }
    return out;
  });
  const isMain = e => e.route === 'dt353' || e.route === 'ĐT.353';
  const main = endpoints.map(list => list.filter(isMain));
  if (main.some(list => list.length !== 2)) errors.push(`expected 2 carriageways on each side, got ${main.map(list => list.length).join('/')}`);
  const used = [new Set(), new Set()], matches = [], rows = [];
  // Minimise the complete two-carriageway assignment, rather than letting a
  // locally nearest endpoint consume the only match for its neighbour.
  let candidates = main[0].flatMap(a => main[1].map(b => ({a, b, d: distance(a.point, b.point)})));
  if (main.every(list => list.length === 2)) {
    const [a, b] = main[0], [c, d] = main[1];
    const direct = distance(a.point, c.point) + distance(b.point, d.point);
    const crossed = distance(a.point, d.point) + distance(b.point, c.point);
    candidates = (direct <= crossed ? [[a, c], [b, d]] : [[a, d], [b, c]])
      .map(([a, b]) => ({a, b, d: distance(a.point, b.point)}));
  }
  candidates.sort((a, b) => a.d - b.d || order(pairKey(a.a), pairKey(b.a)) || order(pairKey(a.b), pairKey(b.b)));
  const sep = main.map(list => list.length === 2 ? distance(list[0].point, list[1].point) : null);
  for (const {a, b, d} of candidates) {
    if (used[0].has(pairKey(a)) || used[1].has(pairKey(b))) continue;
    used[0].add(pairKey(a)); used[1].add(pairKey(b));
    const delta = Math.abs(a.heading - b.heading) * 180 / Math.PI;
    const headingDeg = Math.min(delta, 360 - delta);
    const lanes = Number.isInteger(a.lanes) && a.lanes > 0 && a.lanes === b.lanes;
    const widthDeltaM = finite(a.width) && a.width > 0 && finite(b.width) && b.width > 0 ? Math.abs(a.width - b.width) : null;
    const reasons = [];
    if (d > TOL + 1e-9) reasons.push('endpoint');
    if (headingDeg > 2 + 1e-9) reasons.push('heading');
    if (!lanes) reasons.push('lanes');
    if (widthDeltaM === null || widthDeltaM > .1 + 1e-9) reasons.push('width');
    if (sep.some(s => s === null || Math.abs(s - 19.5) > 1.5 + 1e-9)) reasons.push('separation');
    const row = {ring: a.id, corridor: b.id, ringPoint: a.point, corridorPoint: b.point, distanceM: d,
      headingDeg, lanes: [a.lanes ?? null, b.lanes ?? null], widthDeltaM, separationM: sep, reasons, ok: reasons.length === 0};
    rows.push(row);
    if (row.ok) matches.push({a, b});
  }
  // A non-DT road may have a peer, but is never counted as a third DT.353 pass.
  for (const a of endpoints[0].filter(e => !isMain(e))) {
    const b = endpoints[1].filter(e => !isMain(e) && !used[1].has(pairKey(e)))
      .sort((b, c) => distance(a.point, b.point) - distance(a.point, c.point) || order(pairKey(b), pairKey(c)))[0];
    if (b && distance(a.point, b.point) <= TOL + 1e-9) {
      used[0].add(pairKey(a)); used[1].add(pairKey(b)); matches.push({a, b});
    }
  }
  for (let side = 0; side < 2; side++) for (const e of endpoints[side]) if (!used[side].has(pairKey(e))) {
    rows.push({ring: side === 0 ? e.id : null, corridor: side === 1 ? e.id : null, point: e.point, reasons: ['unmatched endpoint'], ok: false});
    errors.push(`unmatched endpoint: ${side}:${pairKey(e)}`);
  }
  return {rows: rows.sort((a, b) => order(`${a.ring}:${a.corridor}`, `${b.ring}:${b.corridor}`)), matches, errors};
}

function graphCheck(ring, corridor, matches) {
  if (![ring, corridor].every(s => Array.isArray(s?.graph?.nodes) && Array.isArray(s.graph.edges))) return missing('MISSING_DIRECTED_GRAPH');
  const nodes = new Map(), adjacency = new Map(), reverse = new Map(), errors = [];
  const id = (s, n) => `${s}:${n}`;
  const link = (a, b) => { adjacency.get(a).add(b); reverse.get(b).add(a); };
  for (const [s, side] of [ring, corridor].entries()) {
    for (const n of side.graph.nodes) {
      const key = id(s, n.id);
      if (!['string', 'number'].includes(typeof n.id) || !finite(n.x) || !finite(n.z) || nodes.has(key)) { errors.push(`invalid node: ${key}`); continue; }
      nodes.set(key, {...n, side: s}); adjacency.set(key, new Set()); reverse.set(key, new Set());
    }
    for (const e of side.graph.edges) {
      const a = id(s, e.from), b = id(s, e.to);
      if (!nodes.has(a) || !nodes.has(b)) errors.push(`dangling edge: ${a}->${b}`);
      else link(a, b);
    }
  }
  let joins = 0;
  for (const {a, b} of matches) {
    const near = (side, endpoint) => [...nodes].filter(([, n]) => n.side === side && distance([n.x, n.z], endpoint.point) <= TOL + 1e-9
      && (endpoint.layer === undefined || n.layer === endpoint.layer)).map(([k]) => k);
    const left = near(0, a), right = near(1, b);
    if (!left.length || !right.length) errors.push(`missing seam nodes: ${a.id}/${b.id}`);
    for (const x of left) for (const y of right) { link(x, y); link(y, x); joins++; }
  }
  const starts = [...nodes].filter(([, n]) => n.side === 0 && Math.hypot(n.x, n.z) < 9800 && inBand(n.x, n.z)).map(([k]) => k).sort();
  const targets = [...nodes].filter(([, n]) => n.side === 1 && distance([n.x, n.z], END) <= 50).map(([k]) => k).sort();
  function bfs(edges) {
    const seen = new Set(targets), queue = [...targets];
    for (let i = 0; i < queue.length; i++) for (const next of edges.get(queue[i]) || []) if (!seen.has(next)) { seen.add(next); queue.push(next); }
    return seen;
  }
  const back = bfs(adjacency), forward = bfs(reverse);
  const failedForward = starts.filter(k => !forward.has(k)), failedBack = starts.filter(k => !back.has(k));
  const outbound = !!starts.length && !!targets.length && !failedForward.length;
  const inbound = !!starts.length && !!targets.length && !failedBack.length;
  return {ok: outbound && inbound && !errors.length, outbound, inbound, starts: starts.length, targets: targets.length,
    joins, failedForward, failedBack, errors: errors.sort()};
}

// Each side supplies its OWN height query. A JSON plane [dx,dz,intercept] is
// useful for hermetic inputs. Production callers inject their measured mesh
// sampler; using one shared fallback function for both sides proves nothing.
function heightProvider(side) {
  if (typeof side?.height === 'function') return side.height;
  const p = side?.height?.plane;
  return Array.isArray(p) && p.length === 3 && p.every(finite) ? (x, z) => p[0] * x + p[1] * z + p[2] : null;
}
function heightAt(provider, x, z) {
  try { const h = provider(x, z); return finite(h) ? h : null; } catch { return null; }
}
function terrainCheck(providers) {
  if (providers.some(p => !p)) return {...missing('MISSING_OWN_HEIGHT_PROVIDER'), max: null, p95: null, n: 0};
  const values = [], failures = []; let absent = 0;
  for (const p of BOUNDARY) {
    const h = providers.map(f => heightAt(f, ...p));
    if (h.some(v => v === null)) { absent++; if (failures.length < 20) failures.push({point: p, heights: h}); continue; }
    const delta = Math.abs(h[0] - h[1]); values.push(delta);
    if (delta > TOL + 1e-9 && failures.length < 20) failures.push({point: p, heights: h});
  }
  values.sort((a, b) => a - b);
  const max = values.at(-1) ?? null;
  return {ok: !absent && max !== null && max <= TOL + 1e-9, max, p95: values[Math.max(0, Math.ceil(values.length * .95) - 1)] ?? null,
    n: values.length, missing: absent, stepM: 1, failures};
}

function polygonDistance(poly, x, z) {
  let inside = false, best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], dx = b[0] - a[0], dz = b[1] - a[1], d2 = dx * dx + dz * dz;
    const t = d2 ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / d2)) : 0;
    best = Math.min(best, Math.hypot(x - a[0] - t * dx, z - a[1] - t * dz));
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? -best : best;
}
// Signed distance: negative inside. Radial limits and optional polygon union
// intersect; a callback can instead expose an emitted surface's own footprint.
function ownerProvider(side) {
  const o = side?.ownership;
  if (typeof o === 'function') return (x, z, r) => { try { return o(x, z, r); } catch { return NaN; } };
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  if (o.rMin !== undefined && !finite(o.rMin) || o.rMax !== undefined && !finite(o.rMax)) return null;
  if (o.rMin !== undefined && o.rMax !== undefined && o.rMin > o.rMax) return null;
  const polys = o.polygons;
  if (polys !== undefined && (!Array.isArray(polys) || !polys.length || polys.some(p => !Array.isArray(p) || p.length < 3 || !p.every(point)))) return null;
  const min = o.rMin ?? -Infinity, max = o.rMax ?? Infinity;
  if (!polys && !finite(min) && !finite(max)) return null;
  return (x, z, r) => Math.max(min - r, r - max, polys ? Math.min(...polys.map(p => polygonDistance(p, x, z))) : -Infinity);
}
function ownershipCheck(providers, sides) {
  if (providers.some(p => !p)) return {...missing('MISSING_OWNERSHIP_PROVIDER'), gaps: null, overlaps: null, n: 0};
  let n = 0, gaps = 0, overlaps = 0, absent = 0, maxGapM = 0, maxOverlapM = 0;
  const failures = [];
  function sample(x, z, r) {
    const a = providers[0](x, z, r), b = providers[1](x, z, r);
    if (!finite(a) || !finite(b)) { absent++; return; }
    if (a > 0 && b > 0) {
      const widthM = a + b; maxGapM = Math.max(maxGapM, widthM);
      if (widthM > TOL + 1e-9) { gaps++; if (failures.length < 20) failures.push({kind: 'gap', point: [x, z], widthM}); }
    } else if (a < 0 && b < 0) {
      const widthM = -a - b; maxOverlapM = Math.max(maxOverlapM, widthM);
      if (widthM > TOL + 1e-9) { overlaps++; if (failures.length < 20) failures.push({kind: 'overlap', point: [x, z], widthM}); }
    }
  }
  for (let z = BOX[1] + STEP / 2; z < BOX[3]; z += STEP) for (let x = BOX[0] + STEP / 2; x < BOX[2]; x += STEP) {
    if (!inBand(x, z)) continue;
    n++; sample(x, z, Math.hypot(x, z));
  }
  // Trace radial ownership transitions as well: a 0.051 m strip can fall
  // between quarter-metre pixel centres. Its width must still be rejected.
  const min = sides[1]?.ownership?.rMin, max = sides[0]?.ownership?.rMax;
  const probes = finite(min) && finite(max) ? [...new Set([R, min, max, (min + max) / 2])] : [R];
  for (const p of BOUNDARY) for (const r of probes) {
    const x = p[0] * r / R, z = p[1] * r / R;
    if (inBand(x, z)) sample(x, z, r);
  }
  return {ok: !absent && !gaps && !overlaps && n > 0, n, stepM: STEP, toleranceM: TOL, gaps, overlaps, missing: absent,
    maxGapM, maxOverlapM, failures};
}

function waterCheck(heights, owners) {
  if (heights.some(p => !p) || owners.some(p => !p)) return {...missing('MISSING_WATER_INPUT'), leaks: null, n: 0};
  const step = 40, w = Math.ceil((BOX[2] - BOX[0]) / step), h = Math.ceil((BOX[3] - BOX[1]) / step);
  const cells = new Map(); let absent = 0;
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const p = [BOX[0] + (x + .5) * step, BOX[1] + (z + .5) * step];
    if (!inBand(...p)) continue;
    const r = radius(p), own = owners.map(f => f(...p, r)), ys = heights.map(f => heightAt(f, ...p));
    if (own.some(v => !finite(v)) || own.some((v, i) => v <= 0 && ys[i] === null)) absent++;
    cells.set(z * w + x, {p, x, z, own, ys});
  }
  const queue = [], seen = new Set(), leaks = new Map(), missingCrossings = new Set(); let seeds = 0;
  const visit = (side, key) => { const id = `${side}:${key}`; if (!seen.has(id)) { seen.add(id); queue.push([side, key]); } };
  for (const [key, c] of cells) if (c.own[0] <= 0 && c.ys[0] !== null && c.ys[0] < -.8) { visit(0, key); seeds++; }
  for (let i = 0; i < queue.length; i++) {
    const [side, key] = queue[i], c = cells.get(key);
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (c.x + dx < 0 || c.x + dx >= w || c.z + dz < 0 || c.z + dz >= h) continue;
      const next = (c.z + dz) * w + c.x + dx, t = cells.get(next);
      if (!t) continue;
      for (let peer = 0; peer < 2; peer++) if (t.own[peer] <= 0 && t.ys[peer] !== null) {
        if (t.ys[peer] < -.8) visit(peer, next);
        else if (peer !== side && t.ys[side] !== null && t.ys[side] < -.8) {
          leaks.set(`${peer}:${next}`, {point: t.p, from: side, to: peer, wetHeight: t.ys[side], dryHeight: t.ys[peer]});
        } else if (peer !== side && t.ys[side] === null) missingCrossings.add(`${side}:${next}`);
      }
    }
  }
  return {ok: !absent && !missingCrossings.size && !leaks.size && cells.size > 0, n: cells.size, stepM: step, wetBelowM: -.8,
    seeds, reached: seen.size, missing: absent, missingCrossings: missingCrossings.size, leaks: leaks.size,
    failures: [...leaks].sort(([a], [b]) => order(a, b)).slice(0, 20).map(([, v]) => v)};
}

/**
 * Pure normalised-data contract: {base, ringB, corridor}; each side has
 * roads:[{id,route,pts:[[x,z]],lanes,width}], graph:{nodes:[{id,x,z}],
 * edges:[{from,to}]} (DIRECTED), height:function|(plane:[dx,dz,intercept]),
 * ownership:function returning signed distance|{rMin?,rMax?,polygons?}.
 * No height, road metadata, ownership or graph is inferred when absent.
 * opts.base only pins provenance; it cannot relax any acceptance threshold.
 */
export function checkSeam(data = {}, opts = {}) {
  const sides = [data?.ringB, data?.corridor], road = roadCheck(...sides);
  const heights = sides.map(heightProvider), owners = sides.map(ownerProvider);
  const graph = graphCheck(...sides, road.matches), terrain = terrainCheck(heights);
  const ownership = ownershipCheck(owners, sides), water = waterCheck(heights, owners);
  const errors = [...(Array.isArray(data?.errors) ? data.errors.map(String) : []), ...road.errors].sort();
  const ok = !errors.length && road.rows.filter(r => r.ok && r.separationM).length === 2 && road.rows.every(r => r.ok)
    && graph.ok && terrain.ok && ownership.ok && water.ok;
  return canonical({schema: 'hp.doson.seam/1', base: opts.base ?? data?.base ?? null,
    band: {cut: CUT, radiusM: [9500, 10500], withinCutM: 900, sectors: {x: [9, 11], z: [18, 20]}, bounds: BOX},
    road: road.rows, graph, terrain, ownership, water, errors, ok});
}

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
function readJson(file) {
  const b = fs.readFileSync(file);
  return JSON.parse((file.endsWith('.gz') ? gunzipSync(b) : b).toString('utf8'));
}
function repositoryInput() {
  const read = name => readJson(path.join(ROOT, name));
  const base = execFileSync('git', ['rev-list', '--max-parents=0', 'HEAD'], {cwd: ROOT, encoding: 'utf8'}).trim();
  const manifest = read('content/doson/manifest.json'), index = read('content/cityx/ring_b/se/sector.json');
  const ports = read('content/cityx/ring_b/se/seams.json').portsForR2e;
  const errors = [], keys = index.ownedKeys.filter(k => { const [x, z] = k.split(',').map(Number); return x >= 9 && x <= 11 && z >= 18 && z <= 20; }).sort();
  const required = ['manifest.json', 'graph.json.gz', ...keys.flatMap(k => [k.replace(',', '_') + '.json.gz', 'surfaces/' + k.replace(',', '_') + '.json.gz'])];
  for (const name of required) if (!fs.existsSync(path.join(ROOT, 'content/cityx/ring_b/se', name))) errors.push(`R2dR2/R2e: missing payload ${name}; index is not measured geometry`);
  errors.push('M1c/M1d FU: corridor directed graph is absent; zone.roads() returns null');
  errors.push('R2dR2/M1a FU: independent emitted height/ownership providers unavailable; source terrain is not a substitute');
  if (manifest.seam.pendingStubM > .5) errors.push(`M1a FU: pending stub ${manifest.seam.pendingStubM.toFixed(3)} m exceeds 0.5 m repair limit; unchanged generator accepts no R2 context`);
  // These are explicitly SOURCE witnesses only. They expose the existing
  // endpoint gap, but cannot certify lane count/width or emitted geometry.
  const source = read('tools/data/ring/roads.json.gz').roads;
  const samples = manifest.corridor.samples, ids = samples[0].sourceIds;
  const ringRoads = [], corridorRoads = [];
  for (const road of source.filter(r => ids.includes(r.id))) {
    const port = ports.find(p => p.source === 'road' && p.kind === 'outer10km' && p.wayId === road.id && inBand(...p.point));
    if (!port) { errors.push(`R2dR2: missing source port for ${road.id}`); continue; }
    let best = null;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i];
      if ((radius(a) < R) === (radius(b) < R)) continue;
      const score = distance(a, port.point) + distance(b, port.point);
      if (!best || score < best.score) best = {a, b, score, index: i};
    }
    if (!best) continue;
    const outward = radius(best.a) < R;
    ringRoads.push({id: String(road.id), route: 'dt353', pts: outward
      ? [...road.pts.slice(0, best.index), port.point] : [port.point, ...road.pts.slice(best.index)], lanes: null, width: null});
    const cw = distance(samples[0].carriageways[0], port.point) < distance(samples[0].carriageways[1], port.point) ? 0 : 1;
    const pts = samples.map(s => s.carriageways[cw]);
    corridorRoads.push({id: `corridor:${cw}`, route: 'dt353', pts: outward ? pts : pts.slice().reverse(), lanes: 2, width: samples[0].bands.find(b => b.id === 'lanes').width});
  }
  return {base, errors, ringB: {roads: ringRoads}, corridor: {roads: corridorRoads}};
}
function main(argv) {
  let out, input;
  if (argv[0] !== '--check') throw Error('Usage: --check [--out F] [--data normalised.json]');
  for (let i = 1; i < argv.length; i += 2) {
    if (!argv[i + 1] || !['--out', '--data'].includes(argv[i])) throw Error('Invalid seam arguments');
    if (argv[i] === '--out') out = argv[i + 1]; else input = argv[i + 1];
  }
  const result = checkSeam(input ? readJson(input) : repositoryInput()), text = JSON.stringify(result, null, 2) + '\n';
  if (out) fs.writeFileSync(out, text);
  process.stdout.write(text);
  process.exitCode = result.ok ? 0 : 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { main(process.argv.slice(2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
