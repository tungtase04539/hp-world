import { styleFor } from './styles.js';

const EPS = 1e-8;
const round = n => Math.round(n * 100) / 100 || 0;
const point = p => p.map(round);
const flatten = r => r.flat().map(round);
const vertices = r => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2], r[i * 2 + 1]]);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const edges = r => r.map((a, i) => [a, r[(i + 1) % r.length]]);
function area(r) {
  return r.reduce((s, a, i) => s + cross(a, r[(i + 1) % r.length]), 0) / 2;
}
const ccw = r => area(r) < 0 ? [...r].reverse() : r;
function projection(p, a, b) {
  const d = sub(b, a);
  return Math.max(0, Math.min(1, dot(sub(p, a), d) / (dot(d, d) || 1)));
}
const segmentDistance = (p, a, b) => length(p, lerp(a, b, projection(p, a, b)));
function intersections(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(c, a), den = cross(u, v);
  if (Math.abs(den) > EPS) {
    const t = cross(w, v) / den, s = cross(w, u) / den;
    return t >= -EPS && t <= 1 + EPS && s >= -EPS && s <= 1 + EPS ? [[Math.max(0, Math.min(1, t)), Math.max(0, Math.min(1, s))]] : [];
  }
  if (Math.abs(cross(w, u)) > EPS) return [];
  const result = [];
  for (const p of [a, b, c, d]) if (segmentDistance(p, a, b) < EPS && segmentDistance(p, c, d) < EPS) result.push([projection(p, a, b), projection(p, c, d)]);
  return result;
}
function segmentsDistance(a, b, c, d) {
  return intersections(a, b, c, d).length ? 0 : Math.min(segmentDistance(a, c, d), segmentDistance(b, c, d), segmentDistance(c, a, b), segmentDistance(d, a, b));
}
function boundaryDistance(p, r) {
  let best = Infinity;
  for (let i = 0; i < r.length; i++) best = Math.min(best, segmentDistance(p, r[i], r[(i + 1) % r.length]));
  return best;
}
function inside(p, r) {
  let yes = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes || boundaryDistance(p, r) < EPS;
}
function ringsDistance(a, b) {
  if (inside(a[0], b) || inside(b[0], a)) return 0;
  let best = Infinity;
  for (const [p, q] of edges(a)) for (const [r, s] of edges(b)) best = Math.min(best, segmentsDistance(p, q, r, s));
  return best;
}
function simple(r) {
  for (let i = 0; i < r.length; i++) {
    if (length(r[i], r[(i + 1) % r.length]) < EPS) return false;
    const prev = sub(r[i], r[(i + r.length - 1) % r.length]), next = sub(r[(i + 1) % r.length], r[i]);
    if (Math.abs(cross(prev, next)) < EPS && dot(prev, next) < 0) return false;
    for (let j = i + 1; j < r.length; j++) {
      if (j === i + 1 || (i === 0 && j === r.length - 1)) continue;
      if (intersections(r[i], r[(i + 1) % r.length], r[j], r[(j + 1) % r.length]).length) return false;
    }
  }
  return true;
}

const fail = (path, reason) => { throw new TypeError('school.' + path + ': ' + reason); };
function object(value, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(path, 'expected object');
}
function finite(value, path) {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'expected finite number');
}
function ring(value, path, empty = false) {
  if (!Array.isArray(value) || value.length % 2 || (value.length < 6 && !(empty && value.length === 0))) fail(path, 'expected flat ring');
  for (const [i, v] of value.entries()) finite(v, path + '[' + i + ']');
  if (!value.length) return;
  const r = vertices(value);
  if (!simple(r)) fail(path, 'expected simple polygon');
  if (area(r) <= EPS) fail(path, 'expected CCW polygon');
}

export function checkSchool(s) {
  object(s, 'schema');
  if (typeof s.id !== 'string' || !s.id) fail('id', 'expected nonempty string');
  styleFor(s.lv);
  if (typeof s.zone !== 'string' || !s.zone) fail('zone', 'expected nonempty string');
  if (![0, 1, 2].includes(s.synth)) fail('synth', 'expected 0, 1 or 2');
  finite(s.seed, 'seed');
  if (!Number.isInteger(s.seed)) fail('seed', 'expected integer');
  ring(s.poly, 'poly', s.synth === 2);
  if (s.synth === 2 && s.poly.length) fail('poly', 'gate-only school requires empty ring');
  if (!Array.isArray(s.blocks)) fail('blocks', 'expected array');
  if (s.synth === 2 && s.blocks.length) fail('blocks', 'gate-only school requires empty blocks');
  for (const [i, b] of s.blocks.entries()) {
    const path = 'blocks[' + i + ']'; object(b, path); ring(b.ring, path + '.ring'); finite(b.fl, path + '.fl');
  }
  object(s.gate, 'gate');
  for (const key of ['x', 'z', 'th', 'w', 'd']) finite(s.gate[key], 'gate.' + key);
  if (s.gate.w <= 0) fail('gate.w', 'expected positive width');
  if (s.gate.d < 0) fail('gate.d', 'expected nonnegative distance');
  if (s.gate.far !== undefined && typeof s.gate.far !== 'boolean') fail('gate.far', 'expected boolean');
  object(s.flag, 'flag'); finite(s.flag.x, 'flag.x'); finite(s.flag.z, 'flag.z');
  if (!Array.isArray(s.road) || s.road.length !== 2) fail('road', 'expected segment');
  for (const [i, p] of s.road.entries()) {
    if (!Array.isArray(p) || p.length !== 2) fail('road[' + i + ']', 'expected point');
    for (const [j, v] of p.entries()) finite(v, 'road[' + i + '][' + j + ']');
  }
  if (length(...s.road) < EPS) fail('road', 'expected nonzero segment');
  if (!Array.isArray(s.roads)) fail('roads', 'expected array');
  for (const [i, seg] of s.roads.entries()) {
    const path = 'roads[' + i + ']';
    if (!Array.isArray(seg) || seg.length !== 6) fail(path, 'expected six numbers');
    for (const [j, v] of seg.entries()) finite(v, path + '[' + j + ']');
    if (length(seg.slice(0, 2), seg.slice(2, 4)) < EPS) fail(path, 'expected nonzero segment');
    if (seg[4] < 0) fail(path + '[4]', 'expected nonnegative facade line');
    if (!Number.isInteger(seg[5]) || seg[5] < 0 || seg[5] > 5) fail(path + '[5]', 'expected road rank');
  }
  return s;
}

export function checkTier(t) {
  if (!Number.isInteger(t) || t < 0 || t > 3) throw new TypeError('tier: expected integer 0..3');
  return t;
}

function hash(seed, salt) {
  let h = (seed ^ salt) >>> 0;
  h = Math.imul(h ^ h >>> 16, 0x7feb352d);
  h = Math.imul(h ^ h >>> 15, 0x846ca68b);
  return (h ^ h >>> 16) >>> 0;
}
function centroid(r) {
  let x = 0, z = 0, sum = 0;
  for (const [a, b] of edges(r)) { const c = cross(a, b); x += (a[0] + b[0]) * c; z += (a[1] + b[1]) * c; sum += c; }
  return [x / (3 * sum), z / (3 * sum)];
}
function inset(r, distance) {
  return r.map((p, i) => {
    const a = sub(p, r[(i + r.length - 1) % r.length]), b = sub(r[(i + 1) % r.length], p);
    const al = Math.hypot(...a), bl = Math.hypot(...b), n = [-a[1] / al, a[0] / al], m = [-b[1] / bl, b[0] / bl];
    const den = 1 + dot(n, m);
    return [p[0] + distance * (n[0] + m[0]) / den, p[1] + distance * (n[1] + m[1]) / den];
  });
}
function simplify(r) {
  return r.filter((p, i) => {
    const a = r[(i + r.length - 1) % r.length], b = r[(i + 1) % r.length];
    return length(p, b) > EPS && (Math.abs(cross(sub(p, a), sub(b, p))) > 1e-7 || dot(sub(p, a), sub(b, p)) < 0);
  });
}
function hull(p) {
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = list => { const r = []; for (const v of list) { while (r.length > 1 && cross(sub(r.at(-1), r.at(-2)), sub(v, r.at(-1))) <= EPS) r.pop(); r.push(v); } return r; };
  return [...half(p).slice(0, -1), ...half([...p].reverse()).slice(0, -1)];
}
function capsule(a, b, radius) {
  const r = radius / Math.cos(Math.PI / 32), p = [];
  for (const c of [a, b]) for (let i = 0; i < 32; i++) p.push([c[0] + Math.cos(i * Math.PI / 16) * r, c[1] + Math.sin(i * Math.PI / 16) * r]);
  return hull(p);
}

// Boundary fragments retain the usable domain on their left. This also handles
// concave parcels and a road which separates a parcel into several components.
function subtractConvex(loops, cut) {
  const source = loops.flatMap(edges), cutters = edges(cut), st = source.map(() => [0, 1]), ct = cutters.map(() => [0, 1]);
  for (let i = 0; i < source.length; i++) for (let j = 0; j < cutters.length; j++) {
    for (const [a, b] of intersections(...source[i], ...cutters[j])) { st[i].push(a); ct[j].push(b); }
  }
  const parts = [], inDomain = p => loops.reduce((yes, r) => inside(p, r) ? !yes : yes, false);
  function split(list, times, keep, reverse) {
    list.forEach(([a, b], i) => {
      const ts = [...new Set(times[i].map(t => Math.round(t * 1e10) / 1e10))].sort((x, y) => x - y);
      for (let j = 1; j < ts.length; j++) {
        if (ts[j] - ts[j - 1] < EPS || !keep(lerp(a, b, (ts[j] + ts[j - 1]) / 2))) continue;
        const p = lerp(a, b, ts[j - 1]), q = lerp(a, b, ts[j]);
        parts.push(reverse ? [q, p] : [p, q]);
      }
    });
  }
  split(source, st, p => !inside(p, cut), false);
  split(cutters, ct, inDomain, true);
  const key = p => p.map(v => Math.round(v * 1e6)).join(','), starts = new Map();
  parts.forEach((seg, i) => { const k = key(seg[0]); if (!starts.has(k)) starts.set(k, []); starts.get(k).push(i); });
  const used = new Set(), result = [];
  for (let i = 0; i < parts.length; i++) {
    if (used.has(i)) continue;
    const r = [], first = key(parts[i][0]); let index = i, closed = false;
    for (let j = 0; j <= parts.length; j++) {
      if (index === undefined || used.has(index)) break;
      const seg = parts[index]; used.add(index); r.push(seg[0]);
      if (key(seg[1]) === first) { closed = true; break; }
      index = starts.get(key(seg[1]))?.find(k => !used.has(k));
    }
    if (closed && r.length >= 3 && Math.abs(area(r)) > .001) result.push(simplify(r));
  }
  return result;
}
function component(loops, entrance) {
  const outer = loops.filter(r => area(r) > .001);
  return outer.find(r => inside(entrance, r)) || outer.sort((a, b) => area(b) - area(a))[0] || [];
}
function campus(poly, roads, entrance) {
  let fenceRing = inset(poly, .5);
  if (!fenceRing.every(p => p.every(Number.isFinite) && inside(p, poly)) || !simple(fenceRing) || area(fenceRing) <= 0) {
    let loops = [poly];
    for (const [a, b] of edges(poly)) loops = subtractConvex(loops, capsule(a, b, .51));
    fenceRing = component(loops, entrance);
  }
  let loops = fenceRing.length ? [fenceRing] : [];
  for (const road of roads) {
    if (!inside(road.a, fenceRing) && !edges(fenceRing).some(([a, b]) => segmentsDistance(a, b, road.a, road.b) < road.r + .025)) continue;
    loops = subtractConvex(loops, capsule(road.a, road.b, road.r + .02));
  }
  return { fenceRing, usable: component(loops, entrance) };
}
function frame(gate) {
  const n = [Math.sin(gate.th), Math.cos(gate.th)], u = [n[1], -n[0]], g = [gate.x, gate.z];
  return { g, n, u, at: (along, side = 0) => [g[0] - n[0] * along + u[0] * side, g[1] - n[1] * along + u[1] * side] };
}
function approach(f, width, end, start = 0) {
  return ccw([f.at(start, -width / 2), f.at(start, width / 2), f.at(end, width / 2), f.at(end, -width / 2)]);
}
function streetPoint(p, roads, margin = 0) {
  return roads.some(s => segmentDistance(p, s.a, s.b) < s.r + margin);
}
function containsRing(outer, inner, margin) {
  if (!outer.length || !inner.every(p => inside(p, outer))) return false;
  for (const [a, b] of edges(inner)) for (const [c, d] of edges(outer)) if (segmentsDistance(a, b, c, d) < margin) return false;
  return true;
}
function fits(r, ctx, blocks, flag, osm = false) {
  if (!simple(r) || area(r) <= 0 || !containsRing(ctx.usable, r, osm ? .51 : .02) || !containsRing(ctx.poly, r, .51)) return false;
  if (ctx.roads.some(s => edges(r).some(([a, b]) => segmentsDistance(a, b, s.a, s.b) < s.r + .02) || inside(s.a, r))) return false;
  if (blocks.some(b => ringsDistance(r, b) < .52)) return false;
  if (ringsDistance(r, osm ? ctx.access : ctx.corridor) < .02) return false;
  return !flag || (!inside(flag, r) && boundaryDistance(flag, r) >= 3.02);
}
function validFlag(p, ctx, blocks) {
  return inside(p, ctx.usable) && boundaryDistance(p, ctx.usable) > .02 && !streetPoint(p, ctx.roads, .02) &&
    !blocks.some(b => inside(p, b) || boundaryDistance(p, b) < 3.02) && !inside(p, ctx.access);
}
function placeFlag(original, ctx, blocks) {
  if (validFlag(original, ctx, blocks)) return { p: original, moved: false };
  for (const side of [0, 2, -2, 4, -4]) for (let d = 6; d <= 12; d++) {
    const p = point(ctx.frame.at(d, side));
    if (validFlag(p, ctx, blocks)) return { p, moved: true };
  }
  // Extremely small or obstructed parcels may have no valid axis candidate.
  // Search their usable interior deterministically rather than placing in a wing.
  const candidates = [], bounds = ctx.usable;
  if (bounds.length) {
    const xs = bounds.map(p => p[0]), zs = bounds.map(p => p[1]);
    for (let x = Math.ceil(Math.min(...xs)); x <= Math.max(...xs); x += 1) for (let z = Math.ceil(Math.min(...zs)); z <= Math.max(...zs); z += 1) {
      const p = [x, z]; if (validFlag(p, ctx, blocks)) candidates.push(p);
    }
  }
  candidates.sort((a, b) => length(a, ctx.frame.at(9)) - length(b, ctx.frame.at(9)) || a[0] - b[0] || a[1] - b[1]);
  return { p: candidates[0] || point(ctx.frame.at(9)), moved: true };
}
function edgeSpec(poly, i) {
  const a = poly[i], b = poly[(i + 1) % poly.length], L = length(a, b), u = sub(b, a).map(v => v / L), n = [u[1], -u[0]];
  return { i, a, L, u, n, at: (s, d) => [a[0] + u[0] * s - n[0] * d, a[1] + u[1] * s - n[1] * d] };
}
function fittedWing(edge, style, ctx, blocks, flag) {
  const front = 1.2, rear = front + style.wingDepth, runs = [];
  let start = null, last = null;
  const valid = p => inside(p, ctx.usable) && boundaryDistance(p, ctx.poly) >= .56 && !streetPoint(p, ctx.roads, .03) &&
    !inside(p, ctx.corridor) && boundaryDistance(p, ctx.corridor) >= .03 &&
    length(p, flag) >= 3.06 && !blocks.some(b => inside(p, b) || boundaryDistance(p, b) < .56);
  for (let s = 2; s <= edge.L - 2 + EPS; s += .4) {
    let ok = true;
    for (let d = front - .25; d <= rear + .26; d += .35) if (!valid(edge.at(s, d))) { ok = false; break; }
    if (ok) { if (start === null) start = s; last = s; }
    else if (start !== null) { runs.push([start, last]); start = null; }
  }
  if (start !== null) runs.push([start, last]);
  runs.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]) || a[0] - b[0]);
  const minimum = style.wingDepth === 7 ? 8 : 10;
  for (const [a, b] of runs) for (let trim = .3; b - a - 2 * trim >= minimum; trim += .4) {
    const r = ccw([edge.at(a + trim, front), edge.at(b - trim, front), edge.at(b - trim, rear), edge.at(a + trim, rear)].map(point));
    if (fits(r, ctx, blocks, flag)) return r;
  }
  return null;
}
function blocksFor(school, style, ctx, initialFlag) {
  const result = [], rings = [], minArea = area(ctx.poly) * .151;
  const add = (r, floors, src) => {
    rings.push(r); result.push({ ring: flatten(r), fl: floors, h: round(floors * style.storeyH), roof: { ...style.roof }, src });
  };
  for (const b of school.blocks) {
    const r = vertices(b.ring), c = centroid(r);
    for (let step = 0; step <= 16; step++) {
      const scale = 1 - step * .025, candidate = r.map(p => point(lerp(c, p, scale)));
      if (area(ctx.usable) - rings.reduce((sum, q) => sum + area(q), 0) - area(candidate) < minArea) continue;
      if (fits(candidate, ctx, rings, null, true)) { add(candidate, Math.max(style.floors[0], Math.min(style.floors[1], Math.round(b.fl))), 'osm'); break; }
    }
  }
  let flag = placeFlag(initialFlag, ctx, rings);
  if (!result.length) {
    const candidates = ctx.poly.map((_, i) => edgeSpec(ctx.poly, i));
    candidates.sort((a, b) => dot(a.n, ctx.frame.n) - dot(b.n, ctx.frame.n) || b.L - a.L || a.i - b.i);
    const back = candidates.shift();
    candidates.sort((a, b) => (dot(a.n, ctx.frame.n) > .75) - (dot(b.n, ctx.frame.n) > .75) || b.L - a.L || a.i - b.i);
    if (back) candidates.unshift(back);
    for (const e of candidates) {
      if (result.length === 3) break;
      const r = fittedWing(e, style, ctx, rings, flag.p);
      if (!r || area(ctx.usable) - rings.reduce((sum, q) => sum + area(q), 0) - area(r) < minArea) continue;
      const floors = style.floors[0] + hash(school.seed, e.i + 101) % (style.floors[1] - style.floors[0] + 1);
      add(r, floors, 'plan');
    }
  }
  flag = placeFlag(initialFlag, ctx, rings);
  return { blocks: result, rings, flag };
}
function fenceFor(ctx, style, tier, width) {
  const specs = edges(ctx.fenceRing), result = [];
  let nearest = -1, closest = Infinity, gateProjection;
  specs.forEach(([a, b], i) => { const q = lerp(a, b, projection(ctx.frame.g, a, b)), d = length(q, ctx.frame.g); if (d < closest) { nearest = i; closest = d; gateProjection = q; } });
  const gap = width / 2 + .22;
  specs.forEach(([a, b], i) => {
    const n = Math.max(1, Math.ceil(length(a, b) / .5)); let start = null, end = null;
    const emit = () => {
      if (start && length(start, end) > .01) result.push({ a: start, b: end, h: style.fence.h, kind: style.fence.kind, post: [0, 0, 3, 2.5][tier] });
      start = end = null;
    };
    for (let j = 0; j < n; j++) {
      const p = point(lerp(a, b, j / n)), q = point(lerp(a, b, (j + 1) / n));
      const clear = !ctx.roads.some(s => segmentsDistance(p, q, s.a, s.b) < s.r + .015) &&
        segmentDistance(ctx.frame.g, p, q) >= gap &&
        !(i === nearest && segmentDistance(gateProjection, p, q) < gap) &&
        !edges(ctx.access).some(([c, d]) => intersections(p, q, c, d).length) && !inside(p, ctx.access) && !inside(q, ctx.access);
      if (clear) { if (!start) start = p; end = q; } else emit();
    }
    emit();
  });
  return result;
}
function fenceColliders(fence) {
  const result = [];
  for (const { a, b } of fence) {
    const L = length(a, b), inset = Math.min(.15, L / 2), intervals = Math.max(1, Math.ceil((L - 2 * inset) / 1.18));
    for (let i = 0; i <= intervals; i++) {
      if (i && L <= .3) break;
      const p = point(lerp(a, b, (inset + (L - 2 * inset) * i / intervals) / L));
      result.push({ t: 'c', x: p[0], z: p[1], r: .3, k: 'fence' });
    }
  }
  return result;
}
function treesFor(school, tier, ctx, blocks, fence, flag) {
  if (!ctx.usable.length || tier === 0) return [];
  const xs = ctx.usable.map(p => p[0]), zs = ctx.usable.map(p => p[1]), candidates = [];
  for (let x = Math.ceil(Math.min(...xs) / 5) * 5; x <= Math.max(...xs); x += 5) for (let z = Math.ceil(Math.min(...zs) / 5) * 5; z <= Math.max(...zs); z += 5) {
    const p = [x, z];
    if (!inside(p, ctx.usable) || boundaryDistance(p, ctx.usable) < 2.02 || streetPoint(p, ctx.roads, .42) || inside(p, ctx.corridor) ||
        blocks.some(b => inside(p, b) || boundaryDistance(p, b) < 2.02) || length(p, flag) < 2.02 ||
        fence.some(f => segmentDistance(p, f.a, f.b) < 2.02)) continue;
    candidates.push({ x: round(x), z: round(z), r: .4, score: hash(school.seed, hash(x / 5, z / 5)) });
  }
  candidates.sort((a, b) => a.score - b.score || a.x - b.x || a.z - b.z);
  return candidates.slice(0, [0, 3, 6, 8][tier]).map(({ x, z, r }) => ({ x, z, r }));
}

export function plan(school, tier) {
  checkTier(tier); checkSchool(school);
  const style = styleFor(school.lv), gate = { x: round(school.gate.x), z: round(school.gate.z), th: round(school.gate.th), w: round(school.gate.w), h: style.gate.h, kind: style.gate.kind };
  const f = frame(gate), originalFlag = point([school.flag.x, school.flag.z]);
  let blocks = [], fence = [], yard = null, trees = [], flag = { p: originalFlag, moved: false };
  if (school.synth !== 2) {
    const poly = vertices(school.poly), roads = school.roads.map(s => ({ a: s.slice(0, 2), b: s.slice(2, 4), r: s[4] + .3 }));
    // Keep the full 4 m interior walk clear, including the player's 0.4 m
    // radius and rounding margin. OSM blocks use this access reservation too.
    const ctx = { poly, roads, frame: f, ...campus(poly, roads, f.at(3)), access: approach(f, 2.8, 4.5, -3.8) };
    ctx.usable = vertices(flatten(ctx.usable));
    const initial = placeFlag(originalFlag, ctx, []);
    ctx.corridor = approach(f, gate.w + 2, Math.max(6, dot(sub(f.g, initial.p), f.n) + 3), -3.8);
    const planned = blocksFor(school, style, ctx, originalFlag);
    blocks = planned.blocks; flag = planned.flag;
    ctx.corridor = approach(f, gate.w + 2, Math.max(6, dot(sub(f.g, flag.p), f.n) + 3), -3.8);
    fence = fenceFor(ctx, style, tier, gate.w);
    const yardArea = round(area(ctx.usable) - planned.rings.reduce((sum, r) => sum + area(r), 0));
    yard = { ring: flatten(ctx.usable), holes: blocks.map(b => [...b.ring]), area: yardArea, frac: round(yardArea / area(poly)) };
    trees = treesFor(school, tier, ctx, planned.rings, fence, flag.p);
  }
  const flagOut = { x: round(flag.p[0]), z: round(flag.p[1]), h: school.lv === 'mn' ? 6 : 9, moved: flag.moved };
  const colliders = [-1, 1].map(side => {
    const p = point(f.at(0, side * (gate.w / 2 + .3)));
    return { t: 'c', x: p[0], z: p[1], r: .45, k: 'gate' };
  });
  colliders.push(...fenceColliders(fence), { t: 'c', x: flagOut.x, z: flagOut.z, r: .3, k: 'flag' },
    ...blocks.map(b => ({ t: 's', ring: [...b.ring], h: b.h, k: 'block' })), ...trees.map(t => ({ t: 'c', ...t, k: 'tree' })));
  return { id: school.id, lv: school.lv, synth: school.synth, blocks, fence, gate, yard, flag: flagOut, trees, colliders };
}
