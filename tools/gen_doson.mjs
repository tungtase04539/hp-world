// Offline grey-box generator. No world builder, runtime entrypoint or R1/R2 data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { register } from 'node:module';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { DOSON_CUT, toXZ, canonicalJSON, readDosonOsm } from './data/doson_osm.mjs';
import { minRect, hash32, centroid, bbox, absArea, isSimple, outward, Grid } from './bgeom.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const T = DOSON_CUT.tile, R = DOSON_CUT.rCut;
export const DOSON_ROAD_WIDTHS = Object.freeze({ p: 13, s: 10, t: 8, r: 5.5, w: 3.5 });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const lerp = (a, b, t) => a + (b - a) * t;
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = (x, z) => { const l = Math.hypot(x, z); if (!l) throw new Error('Degenerate corridor direction'); return [x / l, z / l]; };
const cellKey = p => `${Math.floor(p[0] / T)},${Math.floor(p[1] / T)}`;
let runtime;
function loadRuntime() {
  return runtime ??= (async () => {
    register('./cityx_node_loader.mjs', import.meta.url);
    return Promise.all([import('../js/terrain.js'), import('three')]);
  })();
}

function project(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
  const t = l2 ? clamp(((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2, 0, 1) : 0;
  const q = [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
  return { pos: q, t, distance: distance(p, q) };
}
function onPath(p, points) {
  let best = { distance: Infinity };
  for (let i = 1; i < points.length; i++) {
    const hit = project(p, points[i - 1], points[i]);
    if (hit.distance < best.distance) best = { ...hit, s: lerp(points[i - 1][2], points[i][2], hit.t) };
  }
  return best;
}
function atPath(s, points) {
  let i = 1;
  while (i < points.length - 1 && points[i][2] < s) i++;
  const a = points[i - 1], b = points[i], f = (s - a[2]) / (b[2] - a[2]);
  // A centred tangent keeps adjacent ribbons joined at D9's rounded samples.
  const before = points[Math.max(0, i - 2)], after = points[Math.min(points.length - 1, i + 1)];
  const ta = unit(b[0] - before[0], b[1] - before[1]), tb = unit(after[0] - a[0], after[1] - a[1]);
  const tangent = unit(lerp(ta[0], tb[0], f), lerp(ta[1], tb[1], f));
  return { pos: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], tangent, normal: [-tangent[1], tangent[0]] };
}
function sectionAt(s, sections) { return sections.find(v => s >= v.from && s < v.to) ?? sections.at(-1); }
function sectionBands(xs, id) {
  const bands = xs.sections[id]?.bands;
  if (!bands) throw new Error('Missing D9 cross-section ' + id);
  const get = name => bands.find(v => v[0] === name);
  return [get('median'), get('marginal'), get('lanes'), get('shoulder') ?? get('parking'), get('verge') ?? get('sidewalk'), get('ditch') ?? ['ditch', 0, '', 0]].map(v => ({ id: v[0], width: v[1], height: v[3] }));
}
function bandsAt(s, xs) {
  const a = sectionBands(xs, 'xs_dt353_dual'), b = sectionBands(xs, 'xs_town_dual');
  const f = clamp((s - 7975) / 50, 0, 1);
  return a.map((v, i) => ({ id: f < .5 ? v.id : b[i].id, width: lerp(v.width, b[i].width, f), height: lerp(v.height, b[i].height, f) }));
}
const separation = bands => 2 * (bands[0].width + bands[1].width + bands[2].width / 2);

function roadIndex(roads) {
  const segments = [], grid = new Grid(100), byId = new Map();
  for (const road of roads) for (let i = 1; i < road.pts.length; i++) {
    const a = road.pts[i - 1], b = road.pts[i];
    if (distance(a, b) < .01) continue;
    const row = { a, b, road, tangent: unit(b[0] - a[0], b[1] - a[1]) };
    if (!byId.has(road.id)) byId.set(road.id, []);
    byId.get(road.id).push(row);
    grid.insert(segments.length, bbox([a, b])); segments.push(row);
  }
  return { segments, grid, byId };
}
function matchWays(p, tangent, index) {
  const best = new Map();
  index.grid.query([p[0] - 40, p[1] - 40, p[0] + 40, p[1] + 40], id => {
    const seg = index.segments[id];
    if (!seg.road.oneway || !['p', 's'].includes(seg.road.c)) return;
    const dot = seg.tangent[0] * tangent[0] + seg.tangent[1] * tangent[1];
    if (Math.abs(dot) < .85) return;
    const hit = project(p, seg.a, seg.b);
    if (hit.distance > 40) return;
    const old = best.get(seg.road.id);
    if (!old || hit.distance < old.distance) best.set(seg.road.id, { ...hit, id: seg.road.id, direction: Math.sign(dot * seg.road.oneway) });
  });
  const rows = [...best.values()].sort((a, b) => a.distance - b.distance || a.id - b.id), first = rows[0];
  if (!first) return [];
  const second = rows.find(v => {
    const delta = [v.pos[0] - first.pos[0], v.pos[1] - first.pos[1]];
    const along = Math.abs(delta[0] * tangent[0] + delta[1] * tangent[1]);
    return v.id !== first.id && v.direction !== first.direction && distance(v.pos, first.pos) >= 4 && distance(v.pos, first.pos) <= 32 && along <= 8;
  });
  return second ? [first, second] : [first];
}

function corridorGeometry(osm, d9, xs) {
  const path50 = d9.path50, length = path50.at(-1)[2], index = roadIndex(osm.roads);
  if (distance(path50[0], DOSON_CUT.pos) > .01 || path50[0][2] !== 0) throw new Error('D9 ringEdge/path50 violates the frozen cut');
  const times = new Set([0, 100, 7975, 8000, 8025, length, ...path50.map(p => p[2])].filter(s => s >= 0 && s <= length));
  for (let s = 0; s < length; s += 10) times.add(s);
  let side = 1, correction = null, havePair = false;
  const replaced = new Set(), samples = [];
  const maxDeviationBySection = Object.fromEntries(d9.sections.map(v => [v.id, 0]));
  for (const s of [...times].sort((a, b) => a - b)) {
    const { pos, tangent, normal } = atPath(s, path50), matches = matchWays(pos, tangent, index), bands = bandsAt(s, xs), sep = separation(bands);
    const anchor = matches[0]?.pos ?? pos;
    if (matches.length === 2) {
      side = Math.sign((matches[1].pos[0] - anchor[0]) * normal[0] + (matches[1].pos[1] - anchor[1]) * normal[1]) || side;
      havePair = true;
    } else if (!havePair && matches.length) side = -matches[0].direction; // right-hand traffic when no pair establishes the side
    const lateral = (anchor[0] - pos[0]) * normal[0] + (anchor[1] - pos[1]) * normal[1];
    // If only the opposite lane survives, offset its median toward path50;
    // otherwise the synthetic second lane would be placed a full pair too far.
    const offset = matches.length === 1 && Math.abs(lateral) > sep / 4 ? -Math.sign(lateral) * sep / 2 : side * sep / 2;
    let median = matches.length === 2 ? anchor.map((v, k) => (v + matches[1].pos[k]) / 2) : anchor.map((v, k) => v + normal[k] * offset);
    const cws = [-1, 1].map(sign => median.map((v, k) => v + sign * normal[k] * sep / 2));
    if (!correction) {
      const nearest = distance(cws[0], DOSON_CUT.pos) <= distance(cws[1], DOSON_CUT.pos) ? 0 : 1;
      correction = DOSON_CUT.pos.map((v, k) => v - cws[nearest][k]);
    }
    const f = Math.max(0, 1 - s / 100);
    median = median.map((v, k) => v + correction[k] * f);
    for (const cw of cws) for (let k = 0; k < 2; k++) cw[k] += correction[k] * f;
    const sourceSegments = matches.flatMap(m => index.byId.get(m.id));
    const deviations = cws.map(cw => sourceSegments.length ? Math.min(...sourceSegments.map(seg => project(cw, seg.a, seg.b).distance)) : null);
    const section = sectionAt(s, d9.sections).id;
    for (const m of matches) replaced.add(m.id);
    maxDeviationBySection[section] = Math.max(maxDeviationBySection[section], ...deviations.filter(v => v != null));
    samples.push({ s, median, carriageways: cws, normal, bands, separation: sep, section, sourceIds: matches.map(m => m.id), deviations });
  }
  let fallbackM = 0, singleM = 0, noOsmM = 0;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i], len = distance(a.median, b.median);
    if (a.sourceIds.length < 2 || b.sourceIds.length < 2) { fallbackM += len; if (a.sourceIds.length || b.sourceIds.length) singleM += len; else noOsmM += len; }
  }
  const tangent = unit(path50[1][0] - path50[0][0], path50[1][1] - path50[0][1]);
  const dot = DOSON_CUT.pos[0] * tangent[0] + DOSON_CUT.pos[1] * tangent[1];
  const pendingStubM = dot - Math.sqrt(dot * dot - (DOSON_CUT.pos[0] ** 2 + DOSON_CUT.pos[1] ** 2 - R * R));
  const start = samples[0].carriageways.reduce((a, b) => distance(a, DOSON_CUT.pos) <= distance(b, DOSON_CUT.pos) ? a : b);
  return { samples, fallbackM, singleM, noOsmM, pendingStubM, start, replacedWayIds: [...replaced].sort((a, b) => a - b), maxDeviationBySection };
}

// Convex polygon clipping, retaining arbitrary extra coordinates (e.g. wall y).
function half(poly, axis, sign, edge) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = sign * (a[axis] - edge), fb = sign * (b[axis] - edge);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push(a.map((v, k) => lerp(v, b[k], t))); }
  }
  return out;
}
function circleClip(poly) {
  if (!poly.length) return [];
  const center = poly.reduce((p, q) => [p[0] + q[0] / poly.length, p[1] + q[1] / poly.length], [0, 0]);
  const n = unit(...center), limit = R + .002, out = [];
  // Local tangent clips conservatively outside the true disk. On 15 m ground
  // triangles its geometric excess is under 0.01 m, before Float32 rounding.
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], fa = a[0] * n[0] + a[1] * n[1] - limit, fb = b[0] * n[0] + b[1] * n[1] - limit;
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push(a.map((v, k) => lerp(v, b[k], t))); }
  }
  return out;
}
function inCell(poly, cell) {
  let p = poly;
  for (const [axis, sign, edge] of [[0, 1, cell.x], [0, -1, cell.x + T], [1, 1, cell.z], [1, -1, cell.z + T]]) p = half(p, axis, sign, edge);
  return p;
}
function segmentBoxDistance(a, b, x, z) {
  let p = [a, b];
  // Segment/box intersection via the slab method.
  let lo = 0, hi = 1;
  for (const [k, low, high] of [[0, x, x + T], [1, z, z + T]]) {
    const d = b[k] - a[k];
    if (!d) { if (a[k] < low || a[k] > high) { lo = 2; break; } }
    else { const q = [(low - a[k]) / d, (high - a[k]) / d].sort((u, v) => u - v); lo = Math.max(lo, q[0]); hi = Math.min(hi, q[1]); }
  }
  if (lo <= hi) return 0;
  const toBox = q => Math.hypot(Math.max(x - q[0], 0, q[0] - x - T), Math.max(z - q[1], 0, q[1] - z - T));
  return Math.min(...p.map(toBox), ...[[x, z], [x + T, z], [x, z + T], [x + T, z + T]].map(q => project(q, a, b).distance));
}
function cellSet(points, groundHeight) {
  const keys = new Set();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    for (let x = Math.floor((Math.min(a[0], b[0]) - 300) / T); x <= Math.floor((Math.max(a[0], b[0]) + 300) / T); x++)
      for (let z = Math.floor((Math.min(a[1], b[1]) - 300) / T); z <= Math.floor((Math.max(a[1], b[1]) + 300) / T); z++)
        if (segmentBoxDistance(a, b, x * T, z * T) <= 300) keys.add(`${x},${z}`);
  }
  for (const p of points.filter(p => p[2] >= 8000))
    for (let x = Math.ceil((p[0] - 1500) / T - .5); x <= Math.floor((p[0] + 1500) / T - .5); x++)
      for (let z = Math.ceil((p[1] - 1500) / T - .5); z <= Math.floor((p[1] + 1500) / T - .5); z++)
        if (distance([(x + .5) * T, (z + .5) * T], p) <= 1500) keys.add(`${x},${z}`);
  const cells = new Map();
  for (const key of [...keys].sort()) {
    const [ix, iz] = key.split(',').map(Number), x = ix * T, z = iz * T, cm = Buffer.alloc(1800); let land = false;
    for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) {
      const xx = x + 7.5 + i * 15, zz = z + 7.5 + j * 15;
      const h = Math.hypot(xx, zz) < R ? null : groundHeight(xx, zz);
      land ||= h !== null && h >= .25;
      cm.writeInt16LE(h === null ? -32768 : clamp(Math.round(h * 100), -32767, 32767), (j * 30 + i) * 2);
    }
    if (land) cells.set(key, { key, x, z, ground: { step: 15, n: 30, cm: cm.toString('base64') }, buildings: [], buffers: { ground: buffer(), roads: buffer(), buildings: buffer() } });
  }
  return cells;
}
function buffer() { return { position: [], normal: [] }; }
function triangle(g, a, b, c) {
  const u = b.map((v, i) => v - a[i]), v = c.map((n, i) => n - a[i]);
  const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], len = Math.hypot(...normal);
  if (len < 1e-9) return;
  g.position.push(...a, ...b, ...c);
  for (let i = 0; i < 3; i++) g.normal.push(...normal.map(n => n / len));
}
function surface(g, poly, groundHeight, yOffset = 0) {
  const p = circleClip(poly);
  for (let i = 1; i + 1 < p.length; i++) {
    let tri = [p[0], p[i], p[i + 1]];
    if ((tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]) > 0) tri = [tri[0], tri[2], tri[1]];
    triangle(g, ...tri.map(q => [q[0], groundHeight(q[0], q[1]) + yOffset, q[1]]));
  }
}
function buildGround(cell, groundHeight) {
  for (let j = 0; j < 30; j++) for (let i = 0; i < 30; i++) {
    const x = cell.x + i * 15, z = cell.z + j * 15;
    const a = [x, z], b = [x + 15, z], c = [x + 15, z + 15], d = [x, z + 15];
    surface(cell.buffers.ground, [a, b, c], groundHeight); surface(cell.buffers.ground, [a, c, d], groundHeight);
  }
}
function buildRoads(cells, osm, corridor, groundHeight) {
  const collision = [], collisionGrid = new Grid(60);
  function ribbon(poly, yOffset, paved) {
    if (absArea(poly) < 1e-7) return;
    const bb = bbox(poly);
    if (paved) { collisionGrid.insert(collision.length, bb); collision.push(poly); }
    for (let x = Math.floor(bb[0] / T); x <= Math.floor(bb[2] / T); x++) for (let z = Math.floor(bb[1] / T); z <= Math.floor(bb[3] / T); z++) {
      const cell = cells.get(`${x},${z}`); if (cell) surface(cell.buffers.roads, inCell(poly, cell), groundHeight, .06 + yOffset);
    }
  }
  for (let i = 1; i < corridor.samples.length; i++) {
    const a = corridor.samples[i - 1], b = corridor.samples[i];
    for (const sign of [-1, 1]) {
      let da = 0, db = 0;
      for (let j = 0; j < a.bands.length; j++) {
        const wa = a.bands[j].width, wb = b.bands[j].width;
        const point = (p, d) => p.median.map((v, k) => v + sign * p.normal[k] * d);
        ribbon([point(a, da), point(b, db), point(b, db + wb), point(a, da + wa)], (a.bands[j].height + b.bands[j].height) / 2, j >= 1 && j <= 3);
        da += wa; db += wb;
      }
    }
  }
  const replaced = new Set(corridor.replacedWayIds);
  for (const road of osm.roads) if (!replaced.has(road.id)) {
    const w = DOSON_ROAD_WIDTHS[road.c]; if (!w) continue;
    for (let i = 1; i < road.pts.length; i++) {
      const a = road.pts[i - 1], b = road.pts[i], len = distance(a, b); if (!len) continue;
      const n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len], steps = Math.ceil(len / 10);
      for (let j = 0; j < steps; j++) {
        const p = a.map((v, k) => lerp(v, b[k], j / steps)), q = a.map((v, k) => lerp(v, b[k], (j + 1) / steps));
        ribbon([p.map((v, k) => v - n[k] * w / 2), q.map((v, k) => v - n[k] * w / 2), q.map((v, k) => v + n[k] * w / 2), p.map((v, k) => v + n[k] * w / 2)], 0, true);
      }
    }
  }
  return { collision, collisionGrid };
}

// RFC 4180: quoted commas, doubled quotes, CRLF and embedded newlines. Headers,
// rather than column positions, are the only link to the source CSV format.
function* csvRows(text) {
  let row = [], value = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') { if (text[i + 1] === '"') { value += '"'; i++; } else { quoted = false; closed = true; } }
      else value += ch;
    } else if (ch === '"') {
      if (value || closed) throw new Error('Invalid CSV quote'); quoted = true;
    } else if (ch === ',' || ch === '\r' || ch === '\n') {
      row.push(value); value = ''; closed = false;
      if (ch !== ',') { if (ch === '\r' && text[i + 1] === '\n') i++; if (row.some(v => v.length)) yield row; row = []; }
    } else { if (closed) throw new Error('Characters after CSV closing quote'); value += ch; }
  }
  if (quoted) throw new Error('Unterminated CSV quote');
  if (row.length || value || closed) { row.push(value); if (row.some(v => v.length)) yield row; }
}
function outerRing(wkt) {
  const match = /^\s*(?:SRID=\d+;)?POLYGON\s*(?:ZM|Z|M)?\s*\(\s*\(([^()]+)\)/i.exec(wkt ?? '');
  if (!match) return null;
  const pts = match[1].split(',').map(v => v.trim().split(/\s+/).map(Number)).map(p => p.length >= 2 && p.every(Number.isFinite) ? toXZ(p[0], p[1]) : [NaN, NaN]);
  if (pts.some(p => p.some(v => !Number.isFinite(v)))) return null;
  if (pts.length > 1 && distance(pts[0], pts.at(-1)) < .01) pts.pop();
  return pts.length >= 3 && absArea(pts) > .01 && isSimple(pts) ? outward(pts) : null;
}
function intersectConvex(poly, clip) {
  let p = poly;
  let area = 0; for (let i = 0; i < clip.length; i++) { const a = clip[i], b = clip[(i + 1) % clip.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const sign = Math.sign(area);
  for (let i = 0; i < clip.length && p.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], out = [];
    const f = q => sign * ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]));
    for (let j = 0; j < p.length; j++) {
      const u = p[j], v = p[(j + 1) % p.length], fu = f(u), fv = f(v);
      if (fu >= 0) out.push(u);
      if ((fu >= 0) !== (fv >= 0)) { const t = fu / (fu - fv); out.push(u.map((n, k) => lerp(n, v[k], t))); }
    }
    p = out;
  }
  return p;
}
function unionArea(polygons) {
  // Vertical sweep: between vertex/edge-crossing x coordinates, the length of
  // the merged vertical intervals is linear. Integrate it exactly in each slab.
  const edges = polygons.flatMap(p => p.map((a, i) => [a, p[(i + 1) % p.length]])), knots = polygons.flatMap(p => p.map(v => v[0]));
  for (let i = 0; i < edges.length; i++) for (let j = i + 1; j < edges.length; j++) {
    const [a, b] = edges[i], [c, d] = edges[j], ux = b[0] - a[0], uz = b[1] - a[1], vx = d[0] - c[0], vz = d[1] - c[1], den = ux * vz - uz * vx;
    if (Math.abs(den) < 1e-12) continue;
    const t = ((c[0] - a[0]) * vz - (c[1] - a[1]) * vx) / den, u = ((c[0] - a[0]) * uz - (c[1] - a[1]) * ux) / den;
    if (t > 0 && t < 1 && u > 0 && u < 1) knots.push(a[0] + ux * t);
  }
  const sorted = [...new Set(knots)].sort((a, b) => a - b);
  function length(x) {
    const intervals = [];
    for (const p of polygons) {
      const z = [];
      for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if ((a[0] < x && b[0] > x) || (b[0] < x && a[0] > x)) z.push(lerp(a[1], b[1], (x - a[0]) / (b[0] - a[0]))); }
      if (z.length >= 2) intervals.push([Math.min(...z), Math.max(...z)]);
    }
    intervals.sort((a, b) => a[0] - b[0]);
    let lo = null, hi = null, total = 0;
    for (const [a, b] of intervals) { if (lo === null) { lo = a; hi = b; } else if (a <= hi) hi = Math.max(hi, b); else { total += hi - lo; lo = a; hi = b; } }
    return total + (lo === null ? 0 : hi - lo);
  }
  let area = 0;
  for (let i = 1; i < sorted.length; i++) {
    const a = sorted[i - 1], b = sorted[i];
    if (b - a > 1e-9) area += (length(lerp(a, b, 1 / 3)) + length(lerp(a, b, 2 / 3))) / 2 * (b - a);
  }
  return area;
}
function quotas(records, mix) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  if (Math.abs(total - 1) > 1e-6) throw new Error('D9 family mix must sum to 1');
  const ranks = Object.entries(mix).map(([family, weight]) => ({ family, count: Math.floor(weight * records.length), remainder: weight * records.length % 1 }));
  let spare = records.length - ranks.reduce((n, r) => n + r.count, 0);
  for (const r of [...ranks].sort((a, b) => b.remainder - a.remainder || a.family.localeCompare(b.family))) if (spare-- > 0) r.count++;
  let i = 0;
  for (const r of ranks.sort((a, b) => a.family.localeCompare(b.family))) for (let n = 0; n < r.count; n++) records[i++].family = r.family;
}
function familyDefault(family, kits) {
  const sub = kits.subKits[family];
  if (sub?.floors) return { floors: Math.round((sub.floors[0] + sub.floors[1]) / 2), height: Math.round((sub.floors[0] + sub.floors[1]) / 2) * 3.3 + .6 };
  if (sub?.eaveM) return { floors: 1, height: (sub.eaveM[0] + sub.eaveM[1]) / 2 };
  const base = sub?.base.split(' ')[0] ?? family;
  const floors = { tube_old: 2, tube_90s: 4, tube_new: 6, f10_suburban: 2, f11_estate: 3, f12_roadside: 1, port_warehouse: 1, civic: 3, fr_villa: 3, fr_shop: 3, temple: 1, market: 1, highrise_new: 8, collective_old: 5 }[base];
  if (!floors) throw new Error('No grey-box height default for family ' + family);
  return { floors, height: floors * 3.3 + .6 };
}
function buildBuildings(csv, cells, d9, kits, roads, groundHeight, THREE) {
  const stats = { accepted: 0, rejected: { radius: 0, carriageway: 0, width: 0, water: 0, outsideCell: 0, invalid: 0 }, histogram: {}, familyBases: {} };
  if (!csv) return stats;
  const rows = csvRows(fs.readFileSync(csv, 'utf8').replace(/^\uFEFF/, '')), head = rows.next().value?.map(s => s.trim().toLowerCase());
  if (!head || ['id', 'wkt'].some(h => !head.includes(h)) || new Set(head).size !== head.length) throw new Error('CSV needs unique id and wkt headers');
  const columns = Object.fromEntries(head.map((h, i) => [h, i])), groups = new Map(), seen = new Set();
  for (const row of rows) {
    const id = row[columns.id], p = outerRing(row[columns.wkt]);
    if (!id || seen.has(id) || !p || row.length !== head.length) { stats.rejected.invalid++; continue; }
    seen.add(id);
    if (p.some(q => Math.hypot(...q) < R)) { stats.rejected.radius++; continue; }
    const center = centroid(p), cell = cells.get(cellKey(center));
    if (!cell) { stats.rejected.outsideCell++; continue; }
    const rect = minRect(p);
    if (!rect || Math.min(rect.w, rect.d) < 2.5 - 1e-6) { stats.rejected.width++; continue; }
    const bb = bbox(p), roofTriangles = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []);
    let overlap = 0, definite = false; const intersections = [];
    roads.collisionGrid.query(bb, index => {
      if (definite) return;
      for (const tri of roofTriangles) {
        const intersection = intersectConvex(tri.map(i => p[i]), roads.collision[index]), area = absArea(intersection);
        if (area > .5 + 1e-7) definite = true;
        if (area > 1e-9) { intersections.push(intersection); overlap += area; }
      }
    });
    if (definite || overlap > .5 + 1e-7 && unionArea(intersections) > .5 + 1e-7) { stats.rejected.carriageway++; continue; }
    const ground = groundHeight(...center);
    if (ground < .25) { stats.rejected.water++; continue; }
    const hit = onPath(center, d9.path50), section = hit.distance <= 400 ? sectionAt(hit.s, d9.sections) : null;
    const group = section?.id ?? 'town_core';
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({ id, rank: hash32(id), p, center, cell, section, group, ground, roofTriangles,
      inputHeight: Number(row[columns.height]) || null, inputFloors: Number(row[columns.num_floors]) || null });
  }
  for (const [group, records] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    records.sort((a, b) => a.rank - b.rank || a.id.localeCompare(b.id));
    quotas(records, records[0].section?.familyMix ?? kits.districtMix.town_core);
    stats.histogram[group] = {};
    for (const rec of records) {
      const fallback = familyDefault(rec.family, kits), floors = rec.inputFloors > 0 ? Math.round(rec.inputFloors) : rec.inputHeight > 0 ? Math.max(1, Math.round((rec.inputHeight - .6) / 3.3)) : fallback.floors;
      const height = rec.inputHeight > 0 ? rec.inputHeight : rec.inputFloors > 0 ? rec.inputFloors * 3.3 + .6 : fallback.height;
      if (!Number.isFinite(height) || height <= 0 || height > 1000) throw new Error('Invalid building height');
      const heightCm = Math.round(height * 100), roof = rec.ground + heightCm / 100, g = rec.cell.buffers.buildings;
      for (let i = 0; i < rec.p.length; i++) {
        const a = rec.p[i], b = rec.p[(i + 1) % rec.p.length];
        // Clip walls too when an all-outside footprint edge grazes the circle.
        const wall = circleClip([[a[0], a[1], rec.ground], [b[0], b[1], rec.ground], [b[0], b[1], roof], [a[0], a[1], roof]]);
        for (let j = 1; j + 1 < wall.length; j++) triangle(g, ...[wall[0], wall[j], wall[j + 1]].map(q => [q[0], q[2], q[1]]));
      }
      for (const tri of rec.roofTriangles) surface(g, tri.map(i => rec.p[i]), () => roof);
      rec.cell.buildings.push([rec.p, rec.rank, rec.family, group, heightCm, floors]);
      stats.histogram[group][rec.family] = (stats.histogram[group][rec.family] ?? 0) + 1;
      if (rec.family.startsWith('ds_')) stats.familyBases[rec.family] = kits.subKits[rec.family].base;
      stats.accepted++;
    }
  }
  return stats;
}
function packMesh(g) {
  return Object.fromEntries(Object.entries(g).map(([key, values]) => {
    const array = new Float32Array(values);
    return [key, { type: 'Float32Array', size: 3, data: Buffer.from(array.buffer).toString('base64') }];
  }));
}
function cellJSON(cell) {
  // Base64 is numeric payload, but '/' and '+' can make random bytes look
  // like whole brand words to a raw JSON text scanner. JSON escapes preserve
  // the exact decoded buffers while keeping each encoded run alphanumeric.
  return canonicalJSON(cell).replace(/("(?:data|cm)":")([A-Za-z0-9+/]*={0,2})(")/g, (_match, prefix, data, suffix) =>
    prefix + data.replace(/^.|[+/]/g, ch => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0')) + suffix);
}
function outsideRepo(out) {
  if (!out) throw new Error('An output directory outside the repository is required');
  const absolute = path.resolve(out);
  let parent = absolute;
  while (!fs.existsSync(parent)) parent = path.dirname(parent);
  const resolved = path.join(fs.realpathSync(parent), path.relative(parent, absolute));
  const repo = fs.realpathSync(ROOT);
  if (resolved === repo || resolved.startsWith(repo + path.sep)) throw new Error('Output must be outside the repository');
  if (fs.existsSync(absolute) && fs.readdirSync(absolute).length) throw new Error('Output directory must be empty');
  return absolute;
}

export async function generateDoson({ osm, csv = null, d9Dir = 'docs/v2/design/D9/data', sectorsFile = 'tools/data/ring/sectors.json', out }) {
  const destination = outsideRepo(out), inputs = [];
  const remember = (label, file) => { const bytes = fs.readFileSync(file); inputs.push({ path: label, sha256: sha(bytes) }); return bytes; };
  const readD9 = name => JSON.parse(remember('D9/' + name + '.json', path.resolve(d9Dir, name + '.json')));
  const d9 = readD9('corridor'), xs = readD9('cross_sections'), kits = readD9('kits_coastal');
  const sectors = JSON.parse(remember('tools/data/ring/sectors.json', sectorsFile));
  if (sectors.schema !== 'hp.ring.sectors/1' || sectors.tile !== T) throw new Error('Ring grid contract mismatch');
  if (typeof osm === 'string') {
    remember('osm.json.gz', osm);
    const sourceFile = path.join(path.dirname(osm), 'SOURCE.json');
    if (fs.existsSync(sourceFile)) remember('SOURCE.json', sourceFile);
    osm = readDosonOsm(osm);
  }
  else inputs.push({ path: 'osm.json', sha256: sha(canonicalJSON(osm)) });
  if (osm?.schema !== 'hp.doson.osm/1') throw new Error('Missing normalized Đồ Sơn OSM input');
  for (const source of osm.sources) inputs.push({ ...source });
  if (csv) remember('buildings.csv', csv);
  for (const file of ['js/terrain.js', 'js/mapdata.js', 'lib/three.module.js', 'tools/bgeom.mjs', 'tools/cityx_node_loader.mjs', 'tools/data/doson_osm.mjs', 'tools/gen_doson.mjs']) remember(file, path.join(ROOT, file));
  // Equivalent to the browser import map, registered only when generation runs.
  const [{ groundHeightNoDeck }, THREE] = await loadRuntime();
  const cells = cellSet(d9.path50, groundHeightNoDeck), corridor = corridorGeometry(osm, d9, xs);
  for (const cell of cells.values()) buildGround(cell, groundHeightNoDeck);
  const roads = buildRoads(cells, osm, corridor, groundHeightNoDeck);
  const buildings = buildBuildings(csv, cells, d9, kits, roads, groundHeightNoDeck, THREE);
  const sectorKeys = new Set(sectors.sectors.map(v => v.key)), rows = [], seamCells = [];
  fs.mkdirSync(path.join(destination, 'cells'), { recursive: true });
  for (const cell of cells.values()) {
    const meshes = {}, cost = { triangles: 0, bytes: 0, calls: 0 };
    for (const [name, g] of Object.entries(cell.buffers)) if (g.position.length) {
      meshes[name] = packMesh(g); cost.triangles += g.position.length / 9;
      cost.bytes += Object.values(g).reduce((n, a) => n + a.length * 4, 0); cost.calls++;
    }
    const data = { schema: 'hp.doson.cell/1', key: cell.key, x: cell.x, z: cell.z, size: T, buildings: cell.buildings.sort((a, b) => a[1] - b[1]), meshes, ground: cell.ground };
    const packed = gzipSync(Buffer.from(cellJSON(data)), { level: 9, mtime: 0 }), file = 'cells/' + cell.key + '.json.gz';
    fs.writeFileSync(path.join(destination, file), packed);
    const seam = sectorKeys.has(cell.key); if (seam) seamCells.push(cell.key);
    rows.push({ key: cell.key, file, x: cell.x, z: cell.z, size: T, seam, sha256: sha(packed), bytes: packed.length, cost });
  }
  const manifest = { schema: 'hp.doson/1', tile: T, cut: [...DOSON_CUT.pos], rCut: R, corridorStart: corridor.start,
    inputs: inputs.sort((a, b) => a.path.localeCompare(b.path)), cells: rows, buildings,
    corridor: { ...corridor, start: undefined, pendingStubM: undefined },
    seam: { cut: [...DOSON_CUT.pos], rCut: R, cells: seamCells, pendingStubM: corridor.pendingStubM, owner: 'M1d' } };
  // Return the same JSON value that readers observe on disk (no undefined keys).
  const result = JSON.parse(canonicalJSON(manifest));
  fs.writeFileSync(path.join(destination, 'manifest.json'), canonicalJSON(result));
  return result;
}

async function main(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    if (!['--osm', '--csv', '--out'].includes(argv[i]) || !argv[i + 1]) throw new Error('Usage: --osm <json.gz> [--csv <csv>] --out <directory outside repo>');
    args[argv[i].slice(2)] = argv[i + 1];
  }
  const result = await generateDoson(args);
  console.log('DOSON_GENERATED ' + canonicalJSON({ cells: result.cells.length, buildings: result.buildings.accepted, corridorStart: result.corridorStart,
    fallbackM: result.corridor.fallbackM, seamCells: result.seam.cells, manifestSha256: sha(canonicalJSON(result)) }).trim());
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(error => { console.error(error.stack); process.exitCode = 1; });
}
