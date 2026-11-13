import * as THREE from 'three';
import { plan } from './plan.js';
import { styleFor } from './styles.js';
import { texBudget } from './tex.js';
import { TIER } from '../device.js';

const freezeRows = table => Object.freeze(Object.fromEntries(Object.entries(table).map(([k, v]) => [k, Object.freeze(v)])));
export const STREAM = freezeRows({
  3: { R: 300, K: 8, near: 150 }, 2: { R: 260, K: 6, near: 130 },
  1: { R: 180, K: 4, near: 90 }, 0: { R: 120, K: 3, near: 60 },
});
export const SCHOOL_BUDGET = freezeRows({
  3: { massingTris: 30000, massingCalls: 2, detailTris: 4500, detailCalls: 3, atlasMiB: 5.5 },
  2: { massingTris: 24000, massingCalls: 2, detailTris: 3000, detailCalls: 3, atlasMiB: 5.5 },
  1: { massingTris: 15000, massingCalls: 2, detailTris: 1000, detailCalls: 1, atlasMiB: 1.4 },
  0: { massingTris: 8000, massingCalls: 1, detailTris: 400, detailCalls: 1, atlasMiB: .7 },
});

const EPS = 1e-8;
const points = ring => Array.from({ length: ring.length / 2 }, (_, i) => [ring[i * 2], ring[i * 2 + 1]]);
const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const hash = seed => { let n = seed | 0; n = Math.imul(n ^ n >>> 16, 0x45d9f3b); return (n ^ n >>> 16) >>> 0; };
function segmentDistance(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return length(p, lerp(a, b, t));
}
function inside(p, ring) {
  let yes = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (segmentDistance(p, a, b) < EPS) return true;
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function simplify(ring) {
  const source = points(ring), r = source.map((p, i) => ({ p, i }));
  let changed = true;
  while (r.length > 3 && changed) {
    changed = false;
    for (let i = 0; i < r.length && r.length > 3; i++) {
      const a = r[(i + r.length - 1) % r.length], c = r[(i + 1) % r.length];
      let clear = length(a.p, c.p) > .2;
      for (let j = (a.i + 1) % source.length; clear && j !== c.i; j = (j + 1) % source.length) {
        clear = segmentDistance(source[j], a.p, c.p) <= .2;
      }
      if (clear) { r.splice(i--, 1); changed = true; }
    }
  }
  return r.map(v => v.p);
}
// Remove only convex ears when the city cap requires a coarser footprint.
// Every remaining chord lies inside the previous polygon, including concavities.
function capRing(source, limit) {
  const r = source.slice();
  while (r.length > limit) {
    let best = -1, smallest = Infinity;
    for (let i = 0; i < r.length; i++) {
      const a = r[(i + r.length - 1) % r.length], b = r[i], c = r[(i + 1) % r.length], area = cross(a, b, c);
      if (area <= EPS || area >= smallest) continue;
      const blocked = r.some((p, j) => j !== i && j !== (i + 1) % r.length && j !== (i + r.length - 1) % r.length &&
        cross(a, b, p) >= -EPS && cross(b, c, p) >= -EPS && cross(c, a, p) >= -EPS);
      if (!blocked) { best = i; smallest = area; }
    }
    if (best < 0) break;
    r.splice(best, 1);
  }
  return r;
}
const colors = new Map();
function linear(color) {
  if (!colors.has(color)) { const c = new THREE.Color(color); colors.set(color, [c.r, c.g, c.b]); }
  return colors.get(color);
}
function accumulator() { return { position: [], normal: [], color: [], uv: [], tile: [], index: [] }; }
function face(out, p, color = 0xffffff, uv, tile = [0, 0]) {
  const u = p[1].map((v, i) => v - p[0][i]), v = p[2].map((x, i) => x - p[0][i]);
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const norm = Math.hypot(...n);
  if (norm < EPS) return;
  const base = out.position.length / 3, rgb = linear(color);
  for (let i = 0; i < p.length; i++) {
    out.position.push(...p[i]); out.normal.push(...n.map(x => x / norm));
    out.color.push(...rgb); out.uv.push(...(uv?.[i] || [.5, .5])); out.tile.push(...tile);
  }
  for (let i = 1; i < p.length - 1; i++) out.index.push(base, base + i, base + i + 1);
}
function append(out, source) {
  const offset = out.position.length / 3;
  for (const key of ['position', 'normal', 'color', 'uv', 'tile']) for (const v of source[key]) out[key].push(v);
  for (const i of source.index) out.index.push(i + offset);
}
const count = g => g.index.length / 3;
function finish(out, kind) {
  const vertexCount = out.position.length / 3;
  const g = { position: new Float32Array(out.position), normal: new Float32Array(out.normal),
    index: vertexCount > 65535 ? new Uint32Array(out.index) : new Uint16Array(out.index) };
  g.color = new Float32Array(out.color);
  if (kind !== 'roof') g.uv = new Float32Array(out.uv);
  if (kind === 'facade') g.tile = new Float32Array(out.tile);
  if (kind === 'detail') g.vertexCount = vertexCount;
  return g;
}
function origin(slot, tier) {
  const rows = tier ? 4 : 2;
  return [slot % 4 / 4, 1 - (Math.floor(slot / 4) + 1) / rows];
}
const levelSlot = lv => ({ mn: 0, th: 1, thcs: 2, thpt: 3, lc: 3, voc: 4 })[lv];
function top(out, ring, holes, y, color, tile, uvFor) {
  const all = [ring, ...holes], vectors = all.map(r => r.map(p => new THREE.Vector2(...p)));
  const vertices = all.flat();
  for (const tri of THREE.ShapeUtils.triangulateShape(vectors[0], vectors.slice(1))) {
    const r = tri.map(i => vertices[i]);
    if (cross(...r) > 0) r.reverse();
    face(out, r.map(([x, z]) => [x, y, z]), color, r.map(p => uvFor ? uvFor(p) : [.5, .5]), tile);
  }
}
function rectangular(r) {
  if (r.length !== 4) return false;
  return r.every((p, i) => {
    const a = r[(i + 1) % 4], b = r[(i + 2) % 4];
    return Math.abs((a[0] - p[0]) * (b[0] - a[0]) + (a[1] - p[1]) * (b[1] - a[1])) <= .03 * length(p, a) * length(a, b);
  });
}
function pitched(out, ring, h, roof) {
  let r = ring;
  if (length(r[0], r[1]) < length(r[1], r[2])) r = [...r.slice(1), r[0]];
  const [a, b, c, d] = r, wide = length(a, b), deep = length(b, c);
  const rise = deep * roof.pitch / 2;
  const left = lerp(a, d, .5), right = lerp(b, c, .5);
  const inset = roof.kind === 'hip' ? Math.min(.5, deep / (wide * 2)) : 0;
  const ridgeA = [...lerp(left, right, inset)], ridgeB = [...lerp(left, right, 1 - inset)];
  const at = p => [p[0], h, p[1]], ra = [ridgeA[0], h + rise, ridgeA[1]], rb = [ridgeB[0], h + rise, ridgeB[1]];
  if (length(ridgeA, ridgeB) < EPS) {
    for (let i = 0; i < 4; i++) face(out, [at(r[(i + 1) % 4]), at(r[i]), ra], roof.color);
  } else {
    face(out, [at(b), at(a), ra, rb], roof.color);
    face(out, [at(d), at(c), rb, ra], roof.color);
    face(out, [at(a), at(d), ra], roof.color);
    face(out, [at(c), at(b), rb], roof.color);
  }
}
function blockCost(b, optional, tier) {
  const n = b.ring.length;
  if (optional && tier >= 2 && rectangular(b.ring) && ['hip', 'gable'].includes(b.roof.kind)) return n * 2 + 6;
  return n * (optional && tier >= 1 ? 5 : 3) - 2;
}
function bounds(...groups) {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const g of groups) for (let i = 0; i < g.position.length; i++) {
    const axis = i % 3, x = g.position[i]; min[axis] = Math.min(min[axis], x); max[axis] = Math.max(max[axis], x);
  }
  return Number.isFinite(min[0]) ? { min, max } : null;
}

export function buildMassing(schools, { tier = TIER, planFn = plan } = {}) {
  texBudget(tier);
  const cap = SCHOOL_BUDGET[tier].massingTris;
  const rows = schools.map(s => ({ school: s, style: styleFor(s.lv), blocks: planFn(s, tier).blocks.map(b => ({ ...b, ring: simplify(b.ring), selected: true })) }));
  for (const row of rows) if (row.blocks.length * 7 > cap) throw new RangeError('school ' + row.school.id + ': minimum massing exceeds city budget');
  let optional = true;
  const total = () => rows.reduce((n, row) => n + row.blocks.reduce((v, b) => v + blockCost(b, optional, tier), 0), 0);
  if (total() > cap) optional = false;
  let ceiling = [16, 24, 32, 48][tier];
  for (const row of rows) for (const b of row.blocks) b.ring = capRing(b.ring, ceiling);
  while (total() > cap && ceiling > 3) {
    ceiling = Math.max(3, Math.min(ceiling - 1, Math.floor(ceiling * cap / total())));
    for (const row of rows) for (const b of row.blocks) b.ring = capRing(b.ring, ceiling);
  }
  // Even triangle prisms cannot cover an unbounded input within a finite cap.
  // Admit blocks in school rounds; retain a zero-triangle row for omissions.
  if (total() > cap) {
    let remaining = cap, round = 0, more = true;
    while (more) {
      more = false;
      for (const row of rows) {
        const b = row.blocks[round];
        if (!b) continue;
        more = true;
        const cost = blockCost(b, optional, tier);
        b.selected = cost <= remaining;
        if (b.selected) remaining -= cost;
      }
      round++;
    }
  }
  const facade = accumulator(), roof = accumulator(), perSchool = [];
  const white = origin(tier ? 11 : 6, tier);
  for (const { school, style, blocks } of rows) {
    const wallPart = accumulator(), roofPart = accumulator();
    const tile = origin(levelSlot(school.lv) * (tier ? 2 : 1), tier);
    for (const b of blocks) {
      if (!b.selected) continue;
      let s = 0;
      for (let i = 0; i < b.ring.length; i++) {
        const a = b.ring[i], next = b.ring[(i + 1) % b.ring.length], end = s + length(a, next);
        face(wallPart, [[a[0], 0, a[1]], [a[0], b.h, a[1]], [next[0], b.h, next[1]], [next[0], 0, next[1]]],
          0xffffff, [[s / 3.8, 0], [s / 3.8, b.h / style.storeyH], [end / 3.8, b.h / style.storeyH], [end / 3.8, 0]], tile);
        s = end;
      }
      const roofOut = tier ? roofPart : wallPart;
      if (optional && tier >= 2 && rectangular(b.ring) && ['hip', 'gable'].includes(b.roof.kind)) pitched(roofOut, b.ring, b.h, b.roof);
      else {
        top(roofOut, b.ring, [], b.h, b.roof.color, white);
        if (optional && tier >= 1) for (let i = 0; i < b.ring.length; i++) {
          const a = b.ring[i], c = b.ring[(i + 1) % b.ring.length];
          face(roofOut, [[a[0], b.h, a[1]], [a[0], b.h + .4, a[1]], [c[0], b.h + .4, c[1]], [c[0], b.h, c[1]]], style.trim);
        }
      }
    }
    perSchool.push({ id: school.id, tris: count(wallPart) + count(roofPart), bbox: bounds(wallPart, roofPart) });
    append(facade, wallPart); append(roof, roofPart);
  }
  const result = { facade: finish(facade, 'facade'), tris: count(facade) + count(roof),
    calls: Number(count(facade) > 0) + Number(count(roof) > 0), perSchool };
  if (count(roof)) result.roof = finish(roof, 'roof');
  return result;
}

function orientedBox(out, center, u, v, w, h, d, color) {
  const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  const p = [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]
    .map(([x, y, z]) => center.map((c, i) => c + u[i] * x * w / 2 + v[i] * y * h / 2 + n[i] * z * d / 2));
  for (const indices of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) face(out, indices.map(i => p[i]), color);
}
function box(out, x, y, z, w, h, d, th, color) {
  orientedBox(out, [x, y, z], [Math.cos(th), 0, -Math.sin(th)], [0, 1, 0], w, h, d, color);
}
function gate(out, g, style, tier) {
  const u = [Math.cos(g.th), -Math.sin(g.th)], n = [Math.sin(g.th), Math.cos(g.th)];
  const at = x => [g.x + u[0] * x, g.z + u[1] * x];
  for (const side of [-1, 1]) {
    const p = at(side * (g.w / 2 + .3));
    box(out, p[0], g.h / 2, p[1], .6, g.h, .6, g.th, style.wall);
    if (g.kind === 'tallPiers' && tier >= 1) box(out, p[0], g.h + .08, p[1], .8, .16, .8, g.th, style.trim);
  }
  if (g.kind === 'arch') {
    const steps = tier >= 2 ? 8 : 4;
    for (let i = 0; i < steps; i++) {
      const a = i / steps * Math.PI, b = (i + 1) / steps * Math.PI;
      const x1 = -Math.cos(a) * (g.w / 2 + .3), x2 = -Math.cos(b) * (g.w / 2 + .3);
      const y1 = g.h - .5 + Math.sin(a) * .5, y2 = g.h - .5 + Math.sin(b) * .5;
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), p = at((x1 + x2) / 2);
      orientedBox(out, [p[0], (y1 + y2) / 2, p[1]], [u[0] * dx / L, dy / L, u[1] * dx / L],
        [-u[0] * dy / L, dx / L, -u[1] * dy / L], L + .02, .18, .5, style.trim);
    }
  } else {
    box(out, g.x, g.h - .16, g.z, g.w + 1.2, .32, .6, g.th, style.trim);
    if (g.kind === 'piersRoof' && tier >= 2) {
      const r = [[-g.w / 2 - .6, -.6], [g.w / 2 + .6, -.6], [g.w / 2 + .6, .6], [-g.w / 2 - .6, .6]]
        .map(([x, z]) => [g.x + u[0] * x + n[0] * z, g.z + u[1] * x + n[1] * z]);
      pitched(out, r, g.h, { kind: 'hip', pitch: .4, color: style.roof.color });
    }
  }
}
// Subtract the open gate rectangle even for an injected, unsplit fence run.
function fenceRuns(fence, g) {
  const u = [Math.cos(g.th), -Math.sin(g.th)], n = [Math.sin(g.th), Math.cos(g.th)];
  const local = p => [(p[0] - g.x) * u[0] + (p[1] - g.z) * u[1], (p[0] - g.x) * n[0] + (p[1] - g.z) * n[1]];
  const result = [];
  for (const f of fence) {
    const a = local(f.a), b = local(f.b), half = [g.w / 2 + .2, 1.25];
    let lo = 0, hi = 1;
    for (let axis = 0; axis < 2; axis++) {
      const delta = b[axis] - a[axis];
      if (Math.abs(delta) < EPS) { if (Math.abs(a[axis]) > half[axis]) { lo = 1; hi = 0; } }
      else {
        const t1 = (-half[axis] - a[axis]) / delta, t2 = (half[axis] - a[axis]) / delta;
        lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
      }
    }
    const ranges = lo <= hi ? [[0, lo], [hi, 1]] : [[0, 1]];
    for (const [start, end] of ranges) if (end - start > EPS) result.push({ ...f, a: lerp(f.a, f.b, start), b: lerp(f.a, f.b, end) });
  }
  return result;
}
function strip(out, a, b, h, color) {
  face(out, [[a[0], 0, a[1]], [a[0], h, a[1]], [b[0], h, b[1]], [b[0], 0, b[1]]], color);
}
const crown = new THREE.IcosahedronGeometry(1, 0);
const crownPositions = crown.getAttribute('position').array;
crown.dispose();
function canopy(out, x, z, radius, seed, lobes) {
  const variation = .92 + hash(seed) / 0xffffffff * .16;
  const color = [16, 8, 0].reduce((n, shift) => n | Math.round((0x3f7a3a >> shift & 255) * variation) << shift, 0);
  const angle = hash(seed + 1) / 0xffffffff * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle);
  for (const [dx, y, dz, scale] of [[-.28, 3.4, -.08, .74], [.28, 3.55, .08, .74], [0, 4.2, 0, .64]].slice(0, lobes)) {
    for (let i = 0; i < crownPositions.length; i += 9) {
      const triangle = [];
      for (let j = 0; j < 9; j += 3) {
        const px = (dx + crownPositions[i + j] * scale) * radius;
        const pz = (dz + crownPositions[i + j + 2] * scale) * radius;
        triangle.push([x + c * px - s * pz, y + crownPositions[i + j + 1] * radius * scale * .78, z + s * px + c * pz]);
      }
      face(out, triangle, color);
    }
  }
}
function trunk(out, x, z) {
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2, b = (i + 1) / 6 * Math.PI * 2;
    const ax = x + Math.cos(a) * .14, az = z + Math.sin(a) * .14;
    const bx = x + Math.cos(b) * .14, bz = z + Math.sin(b) * .14;
    face(out, [[ax, 0, az], [ax, 2.6, az], [bx, 2.6, bz], [bx, 0, bz]], 0x70523d);
  }
}
function benches(yard, g, seed) {
  if (!yard) return [];
  const ring = points(yard.ring), holes = yard.holes.map(points), result = [];
  for (let j = 0; j < ring.length; j++) {
    const i = (j + hash(seed) % ring.length) % ring.length, a = ring[i], b = ring[(i + 1) % ring.length], L = length(a, b);
    if (L < 3) continue;
    const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
    const p = [(a[0] + b[0]) / 2 - dz * 1.5, (a[1] + b[1]) / 2 + dx * 1.5];
    const corners = [-1, 1].flatMap(x => [-1, 1].map(z => [p[0] + dx * x - dz * z * .35, p[1] + dz * x + dx * z * .35]));
    const side = (p[0] - g.x) * Math.cos(g.th) - (p[1] - g.z) * Math.sin(g.th);
    const forward = (p[0] - g.x) * Math.sin(g.th) + (p[1] - g.z) * Math.cos(g.th);
    if (Math.abs(side) < g.w / 2 + 1.5 && Math.abs(forward) < 12) continue;
    if (corners.every(c => inside(c, ring) && !holes.some(h => inside(c, h)))) result.push({ p, th: Math.atan2(-dz, dx) });
  }
  return result;
}

export function buildDetail(school, { tier = TIER, planFn = plan } = {}) {
  texBudget(tier);
  const p = planFn(school, tier), style = styleFor(school.lv), cap = SCHOOL_BUDGET[tier].detailTris;
  const classes = tier >= 2 ? ['solid', 'ground', 'foliage'] : ['solid'];
  const runs = school.synth === 2 ? [] : fenceRuns(p.fence, p.gate);
  const seats = school.synth === 2 ? [] : benches(p.yard, p.gate, school.seed);
  const overBudget = Symbol('school detail cap');
  function build(quality) {
    const far = Object.fromEntries(classes.map(k => [k, accumulator()])), near = Object.fromEntries(classes.map(k => [k, accumulator()]));
    gate(far.solid, p.gate, style, tier);
    const total = () => [...Object.values(far), ...Object.values(near)].reduce((n, g) => n + count(g), 0);
    const check = () => { if (total() > cap) throw overBudget; };
    const piece = (target, draw) => {
      if (quality < 4) { draw(target); check(); return; }
      const part = accumulator(); draw(part);
      if (total() + count(part) <= cap) append(target, part);
    };
    if (school.synth !== 2 && p.yard) piece(far.ground || far.solid, out => {
      const ring = points(p.yard.ring), holes = p.yard.holes.map(points);
      const xs = ring.map(q => q[0]), zs = ring.map(q => q[1]);
      const minX = Math.min(...xs), minZ = Math.min(...zs), w = Math.max(...xs) - minX, d = Math.max(...zs) - minZ;
      const cell = origin(tier ? 10 : 5, tier), span = [1 / 4, tier ? 1 / 4 : 1 / 2], inset = 2 / (tier >= 2 ? 1024 : 512);
      top(out, ring, holes, .025, tier >= 2 ? 0xffffff : styleFor('voc').wall, undefined,
        q => [cell[0] + inset + (q[0] - minX) / (w || 1) * (span[0] - 2 * inset),
          cell[1] + inset + (q[1] - minZ) / (d || 1) * (span[1] - 2 * inset)]);
    });
    for (const f of runs) {
      const L = length(f.a, f.b), th = Math.atan2(f.a[1] - f.b[1], f.b[0] - f.a[0]), middle = lerp(f.a, f.b, .5);
      piece(far.solid, out => {
        if (f.post === 0 || quality >= 4) strip(out, f.a, f.b, tier <= 1 ? Math.min(f.h, .9) : f.h,
          tier <= 1 ? style.fence.stripColor : style.fence.color);
        else for (const y of [.25, .78]) box(out, middle[0], f.h * y, middle[1], L, .075, .075, th, style.fence.color);
      });
      if (f.post > 0 && quality < 4) {
        const intervals = Math.max(1, Math.ceil(L / (f.post * (quality >= 3 ? 4 : quality >= 2 ? 2 : 1))));
        for (let i = 0; i <= intervals; i++) {
          const q = lerp(f.a, f.b, i / intervals);
          box(near.solid, q[0], f.h / 2, q[1], .22, f.h, .22, th, style.wall);
          check();
        }
        if (quality === 0) {
          const pickets = Math.ceil(L / (tier === 3 ? .85 : 1.3));
          for (let i = 1; i < pickets; i++) {
            const q = lerp(f.a, f.b, i / pickets);
            box(near.solid, q[0], f.h * .5, q[1], .035, f.h * .65, .035, th, style.fence.color);
            check();
          }
        }
      }
    }
    if (quality < 3 && school.synth !== 2) {
      const treeCount = Math.min(6, p.trees.length);
      const limit = quality === 2 ? Math.ceil(treeCount / 2) : treeCount;
      for (const [i, tree] of p.trees.slice(0, limit).entries()) {
        trunk(near.solid, tree.x, tree.z);
        canopy(near.foliage || near.solid, tree.x, tree.z, Math.min(2, tree.r + 1.4),
          school.seed + i, tier === 3 ? 3 : 2);
        check();
      }
      const seatCount = quality === 2 ? 1 : [0, 1, 2, 4][tier];
      for (const { p: q, th } of seats.slice(0, seatCount)) {
        box(near.solid, q[0], .48, q[1], 2, .12, .6, th, style.trim);
        for (const side of [-1, 1]) box(near.solid, q[0] + Math.cos(th) * side * .7, .22,
          q[1] - Math.sin(th) * side * .7, .18, .44, .45, th, style.wall);
        check();
      }
    }
    return { far, near, tris: total(), trisNear: Object.values(near).reduce((n, g) => n + count(g), 0) };
  }
  let result;
  for (let quality = 0; quality <= 4; quality++) {
    try { result = build(quality); break; }
    catch (error) { if (error !== overBudget) throw error; }
  }
  return { far: Object.fromEntries(classes.map(k => [k, finish(result.far[k], 'detail')])),
    near: Object.fromEntries(classes.map(k => [k, finish(result.near[k], 'detail')])), tris: result.tris, trisNear: result.trisNear };
}

export function mergeDetail(details, { tier = TIER, includeNear = true } = {}) {
  texBudget(tier);
  const result = {};
  for (const cls of tier >= 2 ? ['solid', 'ground', 'foliage'] : ['solid']) {
    const parts = details.flatMap(d => [d.far[cls], ...(includeNear ? [d.near[cls]] : [])]).filter(g => g?.index.length);
    if (!parts.length) continue;
    const vertexCount = parts.reduce((n, g) => n + g.position.length / 3, 0), indices = parts.reduce((n, g) => n + g.index.length, 0);
    const out = { position: new Float32Array(vertexCount * 3), normal: new Float32Array(vertexCount * 3),
      color: new Float32Array(vertexCount * 3), uv: new Float32Array(vertexCount * 2),
      index: vertexCount > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), vertexCount };
    let v = 0, at = 0;
    for (const part of parts) {
      for (const key of ['position', 'normal', 'color', 'uv']) out[key].set(part[key], v * (key === 'uv' ? 2 : 3));
      for (const i of part.index) out.index[at++] = i + v;
      v += part.position.length / 3;
    }
    result[cls] = out;
  }
  return result;
}

export function createSchoolMaterials({ tier = TIER, atlas }) {
  const { canvases: [{ w, h }] } = texBudget(tier);
  const facade = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true });
  facade.name = 'lmp_school_facade';
  const night = { value: 0 };
  facade.userData.schoolNight = night;
  facade.userData.schoolNightEnabled = tier > 0;
  facade.onBeforeCompile = shader => {
    shader.uniforms.uSchoolNight = night;
    shader.uniforms.uSchoolNightStep = { value: new THREE.Vector2(tier ? .25 : 0, 0) };
    shader.uniforms.uSchoolCell = { value: new THREE.Vector2(atlas.cellPx / w, atlas.cellPx / h) };
    shader.uniforms.uSchoolAtlasPx = { value: new THREE.Vector2(w, h) };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec2 tile;
varying vec2 vSchoolTile;
varying vec2 vSchoolUv;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vSchoolTile = tile;
vSchoolUv = uv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uSchoolNight;
uniform vec2 uSchoolNightStep;
uniform vec2 uSchoolCell;
uniform vec2 uSchoolAtlasPx;
varying vec2 vSchoolTile;
varying vec2 vSchoolUv;`)
      .replace('#include <map_fragment>', `
vec2 schoolGx = dFdx(vSchoolUv) * uSchoolCell;
vec2 schoolGy = dFdy(vSchoolUv) * uSchoolCell;
float schoolTrace = max(length(schoolGx * uSchoolAtlasPx), length(schoolGy * uSchoolAtlasPx));
float schoolScale = min(1.0, 8.0 / max(schoolTrace, 1.0));
schoolGx *= schoolScale;
schoolGy *= schoolScale;
vec2 schoolInset = min(vec2(0.49), (vec2(1.5) / uSchoolAtlasPx + 0.5 * max(abs(schoolGx), abs(schoolGy))) / uSchoolCell);
vec2 schoolLocal = clamp(fract(vSchoolUv), schoolInset, vec2(1.0) - schoolInset);
vec2 schoolUv = vSchoolTile + uSchoolNight * uSchoolNightStep + schoolLocal * uSchoolCell;
vec4 schoolSample = textureGrad(map, schoolUv, schoolGx, schoolGy);
diffuseColor *= schoolSample;
float litMask = smoothstep(0.12, 0.5, dot(schoolSample.rgb, vec3(0.2126, 0.7152, 0.0722)));
totalEmissiveRadiance += litMask * vec3(1.0, 0.85, 0.54) * 0.6 * uSchoolNight;`);
  };
  facade.customProgramCacheKey = () => 'lmp_school_facade_v2';
  const detail = { solid: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
  if (tier >= 2) {
    detail.ground = new THREE.MeshLambertMaterial({ map: atlas.texture, vertexColors: true,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    detail.foliage = new THREE.MeshLambertMaterial({ vertexColors: true });
  } else {
    detail.solid.polygonOffset = true; detail.solid.polygonOffsetFactor = -1; detail.solid.polygonOffsetUnits = -1;
  }
  for (const [cls, mat] of Object.entries(detail)) mat.name = 'lmp_school_detail_' + cls;
  const materials = { facade, detail };
  if (tier) { materials.roof = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); materials.roof.name = 'lmp_school_roof'; }
  return materials;
}

export function setSchoolNight(materials, on) {
  materials.facade.userData.schoolNight.value = materials.facade.userData.schoolNightEnabled && on ? 1 : 0;
}

export function toMeshes(packet, materials) {
  const meshes = [];
  const add = (g, material, name) => {
    if (!g?.index.length) return;
    const geometry = new THREE.BufferGeometry();
    for (const [key, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['tile', 2]]) {
      if (g[key]) geometry.setAttribute(key, new THREE.BufferAttribute(g[key], size));
    }
    geometry.setIndex(new THREE.BufferAttribute(g.index, 1));
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material); mesh.name = name; meshes.push(mesh);
  };
  if (packet.facade) {
    add(packet.facade, materials.facade, 'lmp_school_massing');
    add(packet.roof, materials.roof, 'lmp_school_roof');
  } else for (const [cls, material] of Object.entries(materials.detail)) add(packet[cls], material, 'lmp_school_detail_' + cls);
  return meshes;
}
