// THCSNQ2: independent numeric/photo contract and bounded native capture entry.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
export const PRODUCT_ROOT = path.resolve(process.env.THCSNQ2_ROOT || HERE);
export const SURVEY = Object.freeze({ gate: [-347.81119213896585, 244.55921737774227], decorGate: [-351.70794060801586, 285.6753328255232], yaw: -2.9422795505484602,
  g2: -15.5, openings: [5.3, 2.6], pierXs: [-20.15, -14.15, -10.85],
  wingFloors: [3, 2, 2], wingBays: [12, 6, 6], arches: 12, crown: .8,
  words: ['TRƯỜNG TRUNG HỌC CƠ SỞ', 'NGÔ QUYỀN', 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN'] });
const url = p => pathToFileURL(path.join(PRODUCT_ROOT, p)).href;
export const source = p => fs.readFileSync(path.join(PRODUCT_ROOT, p), 'utf8');
const clone = a => structuredClone(a);

export function inside([x, z], P) {
  let yes = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[j], b = P[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
export function distance(p, P) {
  return Math.min(...P.map((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  }));
}

export async function schoolSnapshot() {
  await import(url('tests/net/register.mjs'));
  globalThis.__LM_WORKER = true; // no unrelated eager builders in this Node fixture
  const [T, index, kit, terrain] = await Promise.all([
    import(url('lib/three.module.js')), import(url('js/lm/index.js')),
    import(url('js/lm/kit.js')), import(url('js/terrain.js')),
  ]);
  const canvases = [], original = document.createElement.bind(document);
  document.createElement = (...args) => {
    const cv = original(...args), get = cv.getContext.bind(cv), operations = []; canvases.push({ cv, operations });
    cv.getContext = (...args) => new Proxy(get(...args), {
      get(g, key) {
        const value = g[key];
        if (['fillText', 'strokeText', 'arc', 'fillRect'].includes(key)) return (...a) => {
          operations.push({ op: key, args: [...a], fill: typeof g.fillStyle === 'string' ? g.fillStyle : null,
            font: typeof g.font === 'string' ? g.font : null, baseline: typeof g.textBaseline === 'string' ? g.textBaseline : null });
          return value.apply(g, a);
        };
        return typeof value === 'function' ? value.bind(g) : value;
      }, set(g, key, v) { g[key] = v; return true; },
    });
    return cv;
  };
  const world = { lmMasses: [], facadeMats: [], roadNet: null, updaters: [] }; kit.initKit(world);
  const context = index.makeCtx('thcsnq', index.TARGETS.thcsnq, { world, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck }, null);
  let mod, info;
  try { mod = await import(url('js/lm/thcsnq.js')); info = await mod.build(context.k); }
  finally { document.createElement = original; }
  const B = context.pend.builders[0], buffers = new Map([...B.bufs].filter(([, b]) => b.i.length));
  return { ...context, T, index, kit, terrain, world, mod, info, B, buffers, canvases, tier: context.k.tier };
}

export function featurePositions(a, f) {
  return f.spans.flatMap(s => {
    const b = a.buffers.get(s.key); assert.ok(b && s.count > 0 && s.count % 3 === 0 && s.start + s.count <= b.i.length, f.kind + ' real index span');
    return b.i.slice(s.start, s.start + s.count).map(i => {
      const [x, z] = a.k.toLocal(b.p[i * 3], b.p[i * 3 + 2]); return [x, b.p[i * 3 + 1] - a.k.F.y0, z];
    });
  });
}

export function assertCanopy(a) {
  const f = a.info.features?.find(f => f.kind === 'g1-canopy');
  assert.ok(f, 'missing curved blue G1 canopy in actual indexed geometry');
  const p = featurePositions(a, f), xs = [...new Set(p.map(p => +p[0].toFixed(5)))];
  assert.ok(xs.length >= (a.tier >= 2 ? 9 : 5), 'barrel has four/eight curved segments');
  const lo = Math.min(...p.map(p => p[1])), hi = Math.max(...p.map(p => p[1]));
  assert.ok(hi - lo >= .25 && Math.abs(hi - lo - SURVEY.crown) < SURVEY.crown * .1, 'physical canopy crown rise');
  assert.ok(p.every(p => p[2] <= -1.49), 'canopy behind sign roof');
  const m = a.B.custom.get('thcsnq_canopy')?.m;
  assert.ok(m?.transparent && m.opacity >= .25 && m.opacity <= .75 && !m.depthWrite, 'translucent roof properties');
  assert.ok(m.color.b > m.color.r * 2 && m.color.g > m.color.r * 2, 'blue canopy, including low tiers');
  const decoded = new a.T.MaterialLoader().parse(m.toJSON());
  assert.equal(decoded.opacity, m.opacity); assert.equal(decoded.transparent, true); assert.equal(decoded.depthWrite, false);
}

// Cover the complete projected triangle, not just its vertices/centroid. The
// union of the site's triangulation expanded by an INSCRIBED regular polygon
// is a conservative subset of the site's Euclidean .5 m envelope.
function siteCoverage(a) {
  const cross = (o, p, q) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
  const hull = points => {
    const p = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = rows => {
      const h = []; for (const q of rows) { while (h.length > 1 && cross(h.at(-2), h.at(-1), q) <= 0) h.pop(); h.push(q); } return h;
    };
    return half(p).slice(0, -1).concat(half([...p].reverse()).slice(0, -1));
  };
  const cover = a.T.ShapeUtils.triangulateShape(a.k.poly.map(p => new a.T.Vector2(...p)), []).map(indices => hull(indices.flatMap(i =>
    Array.from({ length: 32 }, (_, n) => a.k.poly[i].map((v, axis) => v + .5 * (axis ? Math.sin(n * Math.PI / 16) : Math.cos(n * Math.PI / 16)))))));
  const clip = (poly, u, v, keepInside) => {
    const result = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], dp = cross(u, v, p), dq = cross(u, v, q);
      const pin = keepInside ? dp >= 0 : dp <= 0, qin = keepInside ? dq >= 0 : dq <= 0;
      if (pin) result.push(p);
      if (pin !== qin) { const t = dp / (dp - dq); result.push(p.map((x, j) => x + t * (q[j] - x))); }
    }
    return result;
  };
  const area = poly => Math.abs(poly.reduce((n, p, i) => { const q = poly[(i + 1) % poly.length]; return n + p[0] * q[1] - p[1] * q[0]; }, 0)) / 2;
  return points => {
    if (area(points) < 1e-9) {
      const [p, q] = points.flatMap(p => points.map(q => [p, q])).sort((a, b) => Math.hypot(...b[0].map((v, i) => v - b[1][i])) - Math.hypot(...a[0].map((v, i) => v - a[1][i])))[0];
      const intervals = cover.flatMap(shape => {
        let lo = 0, hi = 1;
        for (let i = 0; i < shape.length; i++) {
          const u = shape[i], v = shape[(i + 1) % shape.length], start = cross(u, v, p), delta = cross(u, v, q) - start;
          if (Math.abs(delta) < 1e-12) { if (start < 0) return []; }
          else if (delta > 0) lo = Math.max(lo, -start / delta);
          else hi = Math.min(hi, -start / delta);
        }
        return lo <= hi ? [[lo, hi]] : [];
      }).sort((a, b) => a[0] - b[0]);
      let end = 0;
      for (const [lo, hi] of intervals) { assert.ok(lo <= end + 1e-8, 'complete vertical-face projection lies in site + .5 m'); end = Math.max(end, hi); }
      assert.ok(end >= 1 - 1e-8, 'complete vertical-face projection reaches its endpoint'); return;
    }
    let remaining = [points];
    for (const shape of cover) {
      const next = [];
      for (let poly of remaining) {
        for (let i = 0; i < shape.length && poly.length; i++) {
          const u = shape[i], v = shape[(i + 1) % shape.length], outside = clip(poly, u, v, false);
          if (area(outside) > 1e-9) next.push(outside);
          poly = clip(poly, u, v, true);
        }
      }
      remaining = next; if (!remaining.length) break;
    }
    assert.ok(remaining.reduce((n, poly) => n + area(poly), 0) < 1e-7, 'complete triangle interior lies in site + .5 m');
  };
}

export function assertBuffers(a) {
  const seen = new Set(), covered = siteCoverage(a); let tris = 0;
  for (const [key, b] of a.buffers) {
    for (const v of [b.p, b.n, b.c, b.u]) assert.ok(v.every(Number.isFinite), 'finite ' + key);
    assert.equal(b.n.length, b.p.length); assert.equal(b.u.length * 3, b.p.length * 2);
    assert.ok(b.i.every(i => Number.isInteger(i) && i >= 0 && i < b.p.length / 3));
    for (let i = 0; i < b.p.length; i += 3) assert.ok(Math.abs(Math.hypot(...b.n.slice(i, i + 3)) - 1) < .02, 'unit normal');
    for (let j = 0; j < b.i.length; j += 3) {
      const p = b.i.slice(j, j + 3).map(i => b.p.slice(i * 3, i * 3 + 3));
      const v = p.map(p => new a.T.Vector3(...p));
      assert.ok(new a.T.Vector3().subVectors(v[1], v[0]).cross(new a.T.Vector3().subVectors(v[2], v[0])).length() > 2e-7, 'nondegenerate triangle');
      const id = p.map(p => p.map(x => Math.round(x * 1e5)).join(',')).sort().join('|');
      assert.ok(!seen.has(id), 'duplicate coincident triangle at 1e-5 m'); seen.add(id);
      covered(p.map(p => [p[0], p[2]]));
      for (const w of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1/3, 1/3, 1/3], [.5, .5, 0], [0, .5, .5], [.5, 0, .5]]) {
        const q = [0, 2].map(axis => p.reduce((n, p, i) => n + p[axis] * w[i], 0));
        assert.ok(inside(q, a.k.poly) || distance(q, a.k.poly) <= .500001, 'triangle interior in site + .5 m');
      }
      tris++;
    }
  }
  assert.ok(tris <= (a.tier >= 2 ? 2048 : 768), 'whole school triangle cap');
  assert.ok(a.buffers.size <= 6, 'all actual draws, including flat and transparency');
  assert.deepEqual(a.info.budget, { triangles: tris, calls: a.buffers.size });
  for (const s of a.pend.solids) for (let i = 0; i < s.ring.length; i++) {
    const p = s.ring[i], q = s.ring[(i + 1) % s.ring.length];
    for (let n = 0; n <= 20; n++) {
      const r = p.map((v, axis) => v + (q[axis] - v) * n / 20);
      assert.ok(inside(r, a.k.poly) || distance(r, a.k.poly) <= .500001, 'solid stays inside site');
    }
  }
  for (const s of a.pend.solids) for (const triangle of a.T.ShapeUtils.triangulateShape(s.ring.map(p => new a.T.Vector2(...p)), [])) covered(triangle.map(i => s.ring[i]));
  const masses = a.pend.solids.map(s => JSON.stringify(s)); assert.equal(new Set(masses).size, masses.length, 'no duplicate masses');
  const circles = a.pend.colliders.map(c => JSON.stringify(c)); assert.equal(new Set(circles).size, circles.length, 'no duplicate colliders');
  return tris;
}

export function assertPassage(a) {
  // Independent fixed polyline; it does not follow producer metadata.
  const route = [[-17.5, .1], [-17.5, -38], [0, -43], [12, -50], [12, -65]]; // THCSNQ1 street -> yard
  let samples = 0, clearance = Infinity;
  for (let j = 1; j < route.length; j++) {
    const p = route[j - 1], q = route[j], steps = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .25);
    for (let i = 0; i <= steps; i++) {
      const r = a.k.toWorld(...p.map((v, axis) => v + (q[axis] - v) * i / steps));
      assert.ok(inside(r, a.k.poly), 'G2 yard route inside campus');
      for (const s of a.pend.solids) {
        const d = inside(r, s.ring) ? 0 : distance(r, s.ring); clearance = Math.min(clearance, d - .35);
        assert.ok(d >= .8, 'G2->yard path has capsule .35 + clearance .45');
      }
      for (const [x, z, radius] of a.pend.colliders) assert.ok(Math.hypot(x - r[0], z - r[1]) >= radius + .8);
      samples++;
    }
  }
  for (const [x, z] of [[4.15, .025], [-2.9, 0], [2.9, 0], [5.9, 0]]) {
    const r = a.k.toWorld(x, z); assert.ok(a.pend.solids.some(s => inside(r, s.ring)), 'closed side gate/pier/wall blocks crossing');
  }
  const over = a.k.toWorld(0, -5); assert.ok(!a.pend.solids.some(s => inside(over, s.ring)), 'overhead canopy creates no ground solid');
  return { samples, clearance };
}

export function assertSigns(a) {
  const sign = a.canvases.find(c => c.operations.some(o => o.op === 'fillText' && o.args[0] === SURVEY.words[0]));
  assert.ok(sign, 'actual original sign canvas');
  const words = sign.operations.filter(o => /Text$/.test(o.op));
  assert.deepEqual(words.map(o => o.args[0]), SURVEY.words, 'official public name only; no event/English/address copy');
  assert.ok(words.every(o => o.args[0] === o.args[0].normalize('NFC')));
  assert.equal(words[0].fill, '#174a85'); assert.equal(words[1].fill, '#7b1626'); assert.equal(words[2].fill, '#851b2c');
  assert.ok(words.every(o => o.args[1] > 0 && o.args[2] > 0 && o.args[3] > 0 && o.args[1] + o.args[3] / 2 <= 1024));
  const arcs = sign.operations.filter(o => o.op === 'arc'); assert.equal(arcs.length, 2, 'one circular logo, two concentric paths');
  assert.ok(arcs.every(o => o.args[2] >= 30 && o.args[2] <= 36));
  let bytes = 0;
  // Count every serialized slot, since map/emissiveMap hydrate independently.
  for (const { m } of a.B.custom.values()) for (const slot of ['map', 'emissiveMap', 'alphaMap', 'normalMap', 'roughnessMap']) {
    const image = m[slot]?.image; if (image) bytes += image.width * image.height * 4 * 4 / 3;
  }
  assert.ok(bytes <= (a.tier >= 2 ? 8 : 2) * 1048576, 'canvas and complete mip chains, including worker copies');
  return { bytes, words: words.map(o => o.args[0]) };
}

// THCSNQ2FU: construction/codec regression only. Native pixels below remain
// the acceptance oracle for shaded sign contrast, clipping and night bloom.
export function assertFollowup(a) {
  const atlas = a.B.custom.get('thcsnq_atlas').m;
  assert.ok(Math.max(atlas.emissive.r, atlas.emissive.g, atlas.emissive.b) <= .06,
    'night clock must not turn the classroom atlas into a white light');
  assert.equal(atlas.emissiveIntensity, 0, 'no emission before the night clock');
  assert.ok(a.world.facadeMats.includes(atlas), 'keep the existing night clock');
  const sign = a.canvases.find(c => c.operations.some(o => o.args[0] === SURVEY.words[0]));
  assert.ok(sign.operations.some(o => o.op === 'fillRect' && o.fill === '#e9e4d4' && o.args[3] === 96), 'pale G1 ground');
  const words = sign.operations.filter(o => /Text$/.test(o.op));
  assert.ok(words[1].args[1] + words[1].args[3] * 1.3 / 2 <= 800, 'G1 name inside portrait safe span');
  assert.ok(words[2].args[3] <= 560, 'complete G2 name inside portrait safe span');
  for (const kind of ['g1-sign', 'g2-sign']) {
    const feature = a.info.features.find(f => f.kind === kind);
    for (const span of feature.spans) {
      const b = a.buffers.get(span.key);
      assert.ok(b.i.slice(span.start, span.start + span.count).every(i => b.c.slice(i * 3, i * 3 + 3).every(v => v === 3.5)), 'shaded board albedo lift must preserve linear 3.5 without clamping');
    }
  }
  const copy = atlas.clone(); copy.map = copy.emissiveMap = null;
  const hydrated = new a.T.MaterialLoader().parse(copy.toJSON());
  assert.equal(hydrated.emissive.getHex(), atlas.emissive.getHex(), 'night tone survives the production material codec');
  copy.dispose(); hydrated.dispose();
  return { emissive: atlas.emissive.getHex(), ground: '#e9e4d4', g2SafeWidth: words[2].args[3] };
}

export function assertArchitecture(a) {
  assertCanopy(a);
  const byKind = kind => a.info.features.filter(f => f.kind === kind);
  assert.equal(byKind('g1-pier').length, 4); assert.equal(byKind('g1-closed-leaf').length, 2); assert.equal(byKind('g1-open-leaf').length, 2); // THCSNQ1
  const stone = a.B.custom.get('thcsnq_stone').m;
  assert.ok(stone.roughness <= .3);
  for (const f of byKind('g1-pier')) {
    const p = featurePositions(a, f); assert.ok(p.length >= 30);
    const b = a.buffers.get(f.spans[0].key); assert.ok(Math.max(...b.c) < .05, 'polished piers use dark vertex palette');
  }
  const piers = byKind('g2-pier'); assert.equal(piers.length, 3, 'paired classical supports around unequal passages');
  const shafts = [];
  piers.forEach((f, i) => {
    const p = featurePositions(a, f), center = (Math.min(...p.map(p => p[0])) + Math.max(...p.map(p => p[0]))) / 2;
    assert.ok(Math.abs(center - SURVEY.pierXs[i]) < .1, 'surveyed pilaster center');
    assert.ok(p.length >= (a.tier >= 2 ? 150 : 102), 'indexed plinth/capital/paired pilaster features');
    const shaft = p.filter(p => Math.abs(p[1] - .3) < .0001);
    assert.ok(shaft.length >= 4, 'physical portal shaft foot');
    shafts.push([Math.min(...shaft.map(p => p[0])), Math.max(...shaft.map(p => p[0]))]);
    const expected = new a.T.Color(0xf4ead2).toArray();
    const colors = f.spans.flatMap(s => { const b = a.buffers.get(s.key); return b.i.slice(s.start, s.start + s.count).map(i => b.c.slice(i * 3, i * 3 + 3)); });
    assert.ok(colors.some(c => c.every((v, i) => Math.abs(v - expected[i]) < .00001)), 'actual cream vertex material in portal');
  });
  const openings = [shafts[1][0] - shafts[0][1], shafts[2][0] - shafts[1][1]];
  openings.forEach((w, i) => assert.ok(Math.abs(w - SURVEY.openings[i]) <= SURVEY.openings[i] * .1, 'indexed portal opening agrees with survey'));
  assert.ok(Math.abs(openings[0] / openings[1] - 5.3 / 2.6) <= .1 * 5.3 / 2.6, 'indexed unequal opening ratio');
  assert.ok(byKind('g2-dentils').length === 1 && featurePositions(a, byKind('g2-dentils')[0]).length >= 96);
  const gates = a.info.gates; assert.equal(gates.length, 2);
  assert.ok(Math.abs(Math.hypot(gates[0].center[0] - gates[1].center[0], gates[0].center[1] - gates[1].center[1]) - 15.5) < 1.55);
  assert.ok(Math.abs(gates[1].openings[0] / gates[1].openings[1] - 5.3 / 2.6) < .1 * 5.3 / 2.6);
  assert.deepEqual(a.info.wings.map(w => w.floors), SURVEY.wingFloors);
  assert.deepEqual(a.info.wings.map(w => w.bays), SURVEY.wingBays);
  const arches = byKind('arch'); assert.equal(arches.length, SURVEY.arches);
  for (const f of arches) {
    assert.ok(f.recess >= .2); const p = featurePositions(a, f);
    assert.ok(p.length >= 48, 'recessed arch has indexed intrados and spandrels');
    const from = new a.T.Vector3(...f.ray.from), to = new a.T.Vector3(...f.ray.to);
    const world = v => { const [x, z] = a.k.toWorld(v.x, v.z); return new a.T.Vector3(x, v.y + a.k.F.y0, z); };
    const origin = world(from), end = world(to), ray = new a.T.Ray(origin, end.clone().sub(origin).normalize()), hit = new a.T.Vector3();
    for (const b of a.buffers.values()) for (let j = 0; j < b.i.length; j += 3) {
      const tri = b.i.slice(j, j + 3).map(i => new a.T.Vector3(...b.p.slice(i * 3, i * 3 + 3)));
      if (ray.intersectTriangle(...tri, false, hit)) assert.ok(origin.distanceTo(hit) > origin.distanceTo(end) + .001, 'ray passes through actual open arch');
    }
  }
  assert.equal(a.pend.plants.length, 0, 'THCS adds no vegetation');
  assert.deepEqual(a.info.trees, { count: 0, positions: [], triangles: { 3: 0, 1: 0 } });
  assert.equal(a.world.updaters.length, 0); assert.equal(a.info.flagsAdded, 4); // THCSNQ1 photo flags
  return { triangles: assertBuffers(a), passage: assertPassage(a), signs: assertSigns(a), followup: assertFollowup(a) };
}

export function mutationCopy(a) {
  return { ...a, info: clone(a.info), pend: { ...a.pend, solids: clone(a.pend.solids) },
    buffers: new Map([...a.buffers].map(([key, b]) => [key, { ...b, p: [...b.p], i: [...b.i] }])),
    canvases: a.canvases.map(c => ({ ...c, operations: clone(c.operations) })) };
}

// Runs before production freezeStatic discards CPU arrays. Includes retained
// scene geometry/colliders, with instance transforms, inside the school site.
function installedCampusAudit(scene, world, T, P, survey) {
  const inside = ([x, z]) => {
    let yes = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const a = P[j], b = P[i];
      if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
    }
    return yes;
  };
  const inEnvelope = p => inside(p) || P.some((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz) <= .500001;
  });
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const pointSegment = (p, a, b) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  };
  const touchesSite = vertices => {
    const triangle = vertices.map(v => [v.x, v.z]);
    if (triangle.some(inEnvelope)) return true;
    if (Math.abs(cross(...triangle)) > 1e-10 && P.some(p => {
      const sides = triangle.map((a, i) => cross(a, triangle[(i + 1) % 3], p));
      return sides.every(x => x >= 0) || sides.every(x => x <= 0);
    })) return true;
    return triangle.some((a, i) => P.some((c, j) => {
      const b = triangle[(i + 1) % 3], d = P[(j + 1) % P.length];
      const overlap = [0, 1].every(k => Math.max(Math.min(a[k], b[k]), Math.min(c[k], d[k])) <= Math.min(Math.max(a[k], b[k]), Math.max(c[k], d[k])));
      const crossing = overlap && cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0;
      return crossing || Math.min(pointSegment(a, c, d), pointSegment(b, c, d), pointSegment(c, a, b), pointSegment(d, a, b)) <= .500001;
    }));
  };
  const bounds = new T.Box3().setFromPoints(P.flatMap(([x, z]) => [new T.Vector3(x - .5, -100, z - .5), new T.Vector3(x + .5, 100, z + .5)]));
  const seen = new Map(), duplicates = [], invalid = [], uncheckable = [], legacy = [];
  let checkedTriangles = 0, duplicateCount = 0, siteDuplicateCount = 0, ownDuplicateCount = 0;
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    if (o.name === 'lm_thcsnq') legacy.push(o.name);
    const g = o.geometry, positions = g.attributes.position, indices = g.index;
    if (!positions?.array) { uncheckable.push(o.name); return; }
    if (!g.boundingBox) g.computeBoundingBox();
    const count = o.isInstancedMesh ? o.count : 1, instance = new T.Matrix4(), transform = new T.Matrix4();
    for (let n = 0; n < count; n++) {
      if (o.isInstancedMesh) { o.getMatrixAt(n, instance); transform.multiplyMatrices(o.matrixWorld, instance); }
      else transform.copy(o.matrixWorld);
      if (!g.boundingBox.clone().applyMatrix4(transform).intersectsBox(bounds)) continue;
      for (let j = 0, end = indices?.count ?? positions.count; j < end; j += 3) {
        const p = [0, 1, 2].map(i => new T.Vector3().fromBufferAttribute(positions, indices ? indices.getX(j + i) : j + i).applyMatrix4(transform));
        if (p.some(v => ![v.x, v.y, v.z].every(Number.isFinite))) { invalid.push(o.name); continue; }
        // The complete campus AABB is deliberately conservative: long ground
        // triangles crossing the site must be included even with all vertices
        // and their centroid outside the polygon.
        if (!bounds.intersectsTriangle(new T.Triangle(...p))) continue;
        checkedTriangles++;
        const key = p.map(v => [v.x, v.y, v.z].map(x => Math.round(x * 1e5)).join(',')).sort().join('|');
        if (seen.has(key)) {
          duplicateCount++; const first = seen.get(key), touches = touchesSite(p);
          if (touches) siteDuplicateCount++;
          if (first.startsWith('lmp_thcsnq') || o.name.startsWith('lmp_thcsnq')) ownDuplicateCount++;
          if (duplicates.length < 100) duplicates.push({ first, second: o.name, instance: n, touchesSite: touches, vertices: p.map(v => v.toArray()) });
        }
        else seen.set(key, o.name);
      }
    }
  });
  const repeated = rows => { const counts = new Map(); for (const row of rows) { const key = JSON.stringify(row); counts.set(key, (counts.get(key) || 0) + 1); } return [...counts].filter(([, n]) => n > 1); };
  const masses = world.lmMasses.filter(m => m.ring?.some(inEnvelope));
  const duplicateMasses = repeated(masses.map(m => ({ ring: m.ring.map(p => p.map(x => Math.round(x * 1e5))).sort((a, b) => a[0] - b[0] || a[1] - b[1]), h: m.h })));
  const duplicateColliders = repeated(world.colliders.filter(c => inEnvelope([c.x, c.z])).map(c => [c.x, c.z, c.r].map(x => Math.round(x * 1e5))));
  const route = [[-17.5, .9], [-17.5, -19], [0, -22], [0, -37]], blocked = [];
  const pose = ([u, v]) => [survey.gate[0] + u * Math.cos(survey.yaw) + v * Math.sin(survey.yaw), survey.gate[1] - u * Math.sin(survey.yaw) + v * Math.cos(survey.yaw)];
  let samples = 0;
  for (let j = 1; j < route.length; j++) {
    const a = route[j - 1], b = route[j], steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25);
    for (let i = 0; i <= steps; i++) {
      const [x, z] = pose(a.map((v, k) => v + (b[k] - v) * i / steps)); samples++;
      for (const radius of [.35, .8]) {
        const p = { x, z }; world.resolveCollisions(p, radius);
        const displacement = Math.hypot(p.x - x, p.z - z);
        if (displacement > 1e-5) blocked.push({ x, z, radius, displacement });
      }
    }
  }
  const approaches = Object.fromEntries(Object.entries({ sidewalk: [[-20.8, 1.8], [5.7, 1.8]], pole: [[-17.5, .9], [-17.5, -7.8], [-16.65, -7.8]] }).map(([name, route]) => {
    const blocked = []; let samples = 0;
    for (let j = 1; j < route.length; j++) {
      const a = route[j - 1], b = route[j], steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .25);
      for (let i = 0; i <= steps; i++) {
        const [x, z] = pose(a.map((v, k) => v + (b[k] - v) * i / steps)); samples++;
        const p = { x, z }; world.resolveCollisions(p, .8);
        const displacement = Math.hypot(p.x - x, p.z - z); if (displacement > 1e-5) blocked.push({ x, z, displacement });
      }
    }
    return [name, { samples, radius: .35, clearance: .45, spacing: .25, blocked }];
  }));
  const stats = world.trees.stats(), treeRows = world.trees.recs;
  const schoolPlants = Object.fromEntries(['thcsnq', 'thcstp'].map(key => [key, (world.lmProc.planned[key]?.plants || []).map(([, x, z]) => {
    const found = treeRows.filter(r => Math.hypot(r.x - x, r.z - z) < .01);
    return { x, z, installed: found.length, records: found.map(r => ({ kit: r.kit, pit: r.pit, bodyTriangles: stats.kitTris[r.kit]?.[1] || 0, pitTriangles: r.pit ? 6 : 0 })),
      triangles: found.reduce((n, r) => n + (stats.kitTris[r.kit]?.[1] || 0) + (r.pit ? 6 : 0), 0) };
  })]));
  return { checkedTriangles, duplicateCount, siteDuplicateCount, ownDuplicateCount, duplicates, invalid, uncheckable, legacy, duplicateMasses, duplicateColliders,
    route: { samples, radius: .35, clearance: .45, spacing: .25, blocked }, approaches, schoolPlants,
    thcsMasses: masses.filter(m => m.key === 'thcsnq').length,
    removed: world.lmProc.built.thcsnq?.removedGeometry, vegetation: { trees: treeRows.length, drawGroups: stats.drawGroups } };
}

export async function serveSchool(root, evidence) {
  root = path.resolve(root); const missing = new Set();
  const mime = { '.js': 'application/javascript', '.mjs': 'application/javascript', '.json': 'application/json',
    '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
  const server = http.createServer((req, res) => {
    // Evidence servers use only the preinstalled local assets, including when
    // the unmodified diagnostic launcher opens the page without request hooks.
    res.setHeader('Content-Security-Policy', "connect-src 'self' blob: data:; img-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:; worker-src 'self' blob:");
    const rel = decodeURIComponent(new URL(req.url, 'http://local').pathname).replace(/^\/+/, '') || 'index.html';
    if (rel === '_thcs_fixture') {
      res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="/css/ui3/fonts.css"><style>body{margin:0}canvas{display:block}</style><script type="importmap">{"imports":{"three":"/lib/three.module.js","three/addons/":"/lib/jsm/"}}</script>'); return;
    }
    const base = rel.startsWith('_evidence/') ? path.resolve(evidence) : root;
    const file = path.resolve(base, rel.startsWith('_evidence/') ? rel.slice(10) : rel);
    if (!file.startsWith(base + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { missing.add(rel); res.writeHead(404).end(); return; }
    res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream'); res.setHeader('Cache-Control', 'no-store');
    if (rel === 'js/main.js') {
      const source = fs.readFileSync(file, 'utf8'), needle = 'world.freezeStatic(!WEAK_GPU);';
      if (source.split(needle).length !== 2) { res.writeHead(500).end('freeze anchor missing'); return; }
      // Observe production geometry before freezeStatic merges names/materials.
      res.end(source.replace(needle, `if(new URLSearchParams(location.search).has('thcsAudit'))globalThis.__thcsCampusAudit=(${installedCampusAudit.toString()})(scene,world,THREE,(await import('./landmark_polys.js')).LM_POLY.thcsnq,${JSON.stringify(SURVEY)});
      globalThis.__thcsPre = (() => {
        const rows = [], textures = new Set(); let calls = 0, tris = 0, bytes = 0;
        scene.traverse(o => { if (!o.isMesh || !o.geometry) return; calls++;
          const g=o.geometry, n=(g.index?.count??g.attributes.position.count)/3*(o.isInstancedMesh?o.count:1); tris+=n;
          if (o.name.startsWith('lmp_')) {
            const hash=a=>{let h=2166136261;const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);for(const v of b)h=Math.imul(h^v,16777619);return h>>>0;};
            const color=g.attributes.color;
            rows.push({name:o.name,triangles:n,index:g.index?hash(g.index.array):null,position:hash(g.attributes.position.array),material:o.material.name,
              vertexColor:color?{type:color.array.constructor.name,normalized:color.normalized,max:color.array.reduce((a,b)=>Math.max(a,b),-Infinity),hash:hash(color.array)}:null,
              transparent:o.material.transparent,opacity:o.material.opacity,depthWrite:o.material.depthWrite});
          }
          for(const m of Array.isArray(o.material)?o.material:[o.material])for(const slot of ['map','emissiveMap','alphaMap','normalMap','roughnessMap']){
            const t=m?.[slot], im=t?.image;if(t&&!textures.has(t)&&im?.width&&im?.height){textures.add(t);bytes+=im.width*im.height*4*4/3;}
          }
        });return {rows,calls,triangles:tris,textureBytesMip:bytes,planned:world.lmProc?.layout};
      })();\n${needle}`)); return;
    }
    fs.createReadStream(file).pipe(res);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { port: server.address().port, origin: 'http://127.0.0.1:' + server.address().port, missing,
    close: () => new Promise(resolve => server.close(resolve)) };
}

export async function setPose(page, view, hour = 10) {
  return page.evaluate(({ view, hour }) => {
    const hp = globalThis.__hp;
    if (hp) {
      hp.teleport(-351.708, 279, 0, 0, .1); hp.camOcclusion?.(false); hp.player.group.visible = false; hp.setTime(hour / 24);
      globalThis.__thcsPose = view;
      const pose = () => {
        const v = globalThis.__thcsPose, c = hp.camera;
        c.position.fromArray(v.eye); c.up.set(0, 1, 0); c.fov = v.fov; c.aspect = innerWidth / innerHeight;
        c.lookAt(...v.target); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
      };
      globalThis.__thcsPoseOff?.(); globalThis.__thcsPoseOff = hp.hooks.on('camera', pose); pose();
    } else {
      const f = globalThis.__thcsFixture, c = f.camera;
      c.position.fromArray(view.eye); c.lookAt(...view.target); c.fov = view.fov; c.aspect = innerWidth / innerHeight;
      c.updateProjectionMatrix(); c.updateMatrixWorld(true); f.renderer.setSize(innerWidth, innerHeight);
      if (hour === 21) { f.sun.intensity = .12; f.ambient.intensity = .35; f.scene.background.set(0x142536); }
      else { f.sun.intensity = 2.2; f.ambient.intensity = 1.6; f.scene.background.set(0xb9d6e8); }
      f.renderer.render(f.scene, c);
    }
  }, { view, hour });
}

export async function nativeBoot(browser, host, tier, world, mobile = false, flag = null, audit = false, options = {}) {
  const context = options.context || await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1448, height: 1086 },
    deviceScaleFactor: mobile ? 3 : 1, hasTouch: mobile, isMobile: mobile, serviceWorkers: 'block' });
  const blocked = [];
  await context.route('**/*', route => {
    const u = new URL(route.request().url());
    if (['http:', 'https:'].includes(u.protocol) && u.origin !== host.origin) { blocked.push(u.origin + u.pathname); return route.abort(); }
    return route.continue();
  });
  await context.addInitScript(() => {
    let seed = 1411; Math.random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    localStorage.setItem('hp3d.coach.enabled', 'off');
    localStorage.setItem('hp3d.lastPos', JSON.stringify({ x: -351.708, z: 279, t: 1794646800000 }));
  });
  const page = await context.newPage(), errors = [], httpErrors = [];
  page.on('pageerror', e => errors.push('page: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 300)); });
  page.on('response', r => { if (r.status() >= 400) httpErrors.push({ path: new URL(r.url()).pathname, status: r.status() }); });
  const lmflag = flag === null ? 'only:thcsnq,thcstp' : flag;
  await page.goto(host.origin + '/' + (world ? 'index.html' : '_thcs_fixture') + '?qa=1' + (options.qualityOnly ? '' : '&qaTier=' + tier) + '&quality=' + (tier <= 1 ? 'lite' : 'full') + '&lmproc=' + lmflag + '&time=10&timefreeze=1&weather=clear&traffic=off' + (audit ? '&thcsAudit=1' : ''), { waitUntil: 'domcontentloaded', timeout: 90000 });
  if (world) {
    await page.waitForFunction(() => !!globalThis.__hp?.teleport, null, { timeout: 180000 });
    await page.evaluate(async () => {
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      document.querySelector('#appearanceChoice [data-gender="male"]')?.click(); document.getElementById('startBtn')?.click();
      const hp = __hp; hp.pinQuality(true); hp.world.lmProc.releaseIdle?.(); await hp.world.lmProc.done;
      hp.traffic?.setEnabled(false); hp.player.group.visible = false;
      for (const id of ['titleScreen', 'hud', 'dialogue', 'prompt', 'toast', 'banner', 'touchControls', 'demoToolbar', 'gpuWarn']) {
        const e = document.getElementById(id); if (e) e.style.display = 'none';
      }
      hp.gfx.stats.start({ capacity: 8192 });
    });
    await page.addStyleTag({ content: 'body > :not(canvas){visibility:hidden!important}canvas{visibility:visible!important}' });
  } else await page.evaluate(async () => {
    globalThis.__LM_WORKER = true;
    await document.fonts.load('700 63px "Be Vietnam Pro"', 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN'); await document.fonts.ready;
    const [T, index, terrain, mod] = await Promise.all([import('/lib/three.module.js'), import('/js/lm/index.js'), import('/js/terrain.js'), import('/js/lm/thcsnq.js')]);
    const scene = new T.Scene(); scene.background = new T.Color(0xb9d6e8);
    const ambient = new T.HemisphereLight(0xffffff, 0x726044, 1.6), sun = new T.DirectionalLight(0xfff4df, 2.2); sun.position.set(-500, 650, -600); scene.add(ambient, sun);
    const world = { lmMasses: [], facadeMats: [], roadNet: null }, { k, pend } = index.makeCtx('thcsnq', index.TARGETS.thcsnq, { world, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck }, null);
    const info = mod.build(k), renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(devicePixelRatio); renderer.setSize(innerWidth, innerHeight); renderer.outputColorSpace = T.SRGBColorSpace;
    document.body.append(renderer.domElement);
    const buffers = pend.builders.flatMap(B => [...B.bufs.values()].filter(b => b.i.length).map(b => ({ mk: b.mk, p: [...b.p], n: [...b.n], c: [...b.c], u: [...b.u], i: [...b.i] })));
    for (const B of pend.builders) B.flush(scene, 'lmp_thcsnq');
    const ground = new T.Mesh(new T.PlaneGeometry(180, 180), new T.MeshLambertMaterial({ color: 0xc5bca8 }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(-351, 1.97, 290); scene.add(ground);
    const camera = new T.PerspectiveCamera(55, innerWidth / innerHeight, .1, 2000);
    const gl = renderer.getContext(), debug = gl.getExtension('WEBGL_debug_renderer_info'), gpu = debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
    globalThis.__thcsFixture = { scene, ambient, sun, renderer, camera, world, info, buffers, tier: k.tier, gpu };
  });
  const identity = await page.evaluate(() => {
    const h = globalThis.__hp || globalThis.__thcsFixture;
    return { tier: h.tier, gpu: h.gpu, dpr: h.renderer.getPixelRatio(), viewport: [innerWidth, innerHeight] };
  });
  assert.equal(identity.tier, tier); assert.match(identity.gpu, /Apple|Metal/i); assert.doesNotMatch(identity.gpu, /SwiftShader|llvmpipe|software/i);
  return { page, context, errors, httpErrors, blocked, identity };
}

export async function nativeSchool({ out, base, mode = 'fixture' }) {
  fs.mkdirSync(out, { recursive: true });
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs'), { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL), release = await acquireGpu('THCSNQ2 ' + mode, 1200000);
  const report = { mode, started: new Date().toISOString(), camerasSHA: createHash('sha256').update(fs.readFileSync(path.join(out, 'cameras.json'))).digest('hex'), runs: [] };
  const save = () => fs.writeFileSync(path.join(out, 'native-' + mode + '.json'), JSON.stringify(report, null, 2) + '\n');
  let browser;
  try {
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    const cameras = JSON.parse(fs.readFileSync(path.join(out, 'cameras.json'))).views;
    for (const tier of [1, 3]) for (const [label, root] of [['base', base], ['final', PRODUCT_ROOT]]) {
      const host = await serveSchool(root, out); let run;
      const row = { label, root, tier, views: [] }; report.runs.push(row); save();
      try {
        run = await nativeBoot(browser, host, tier, mode === 'world'); row.identity = run.identity;
        await run.page.waitForTimeout(2500);
        for (const view of cameras) {
          await setPose(run.page, view); await run.page.waitForTimeout(2000);
          const id = view.photo.slice(0, 4), file = `${mode}-${label}-T${tier}-${id}.png`;
          await run.page.screenshot({ path: path.join(out, file) }); row.views.push({ photo: view.photo, file }); save();
        }
        row.audit = await run.page.evaluate(() => {
          const hp = globalThis.__hp, f = globalThis.__thcsFixture, scene = hp?.scene || f.scene, materials = [], draws = [];
          scene.traverse(o => {
            if (!o.isMesh) return;
            if (o.name.startsWith('lmp_thcsnq')) {
              const m = o.material; materials.push({ mesh: o.name, name: m.name, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite });
              draws.push({ name: o.name, triangles: (o.geometry.index?.count || o.geometry.attributes.position.count) / 3 });
            }
          });
          return { preFreeze: globalThis.__thcsPre || null, materials, draws, render: { ...(hp?.renderer || f.renderer).info.render },
            built: hp?.world.lmProc.built || f.info, buffers: f?.buffers,
            decorLayers: scene.getObjectsByProperty('name', 'lmp_school_decor').length,
            fallback: hp?.world.lmProc.fallback ?? null };
        });
        if (label === 'final') {
          await setPose(run.page, cameras[0], 21); await run.page.waitForTimeout(300);
          await run.page.screenshot({ path: path.join(out, `${mode}-final-T${tier}-night.png`) });
          const phone = await nativeBoot(browser, host, tier, mode === 'world', true);
          try { await phone.page.waitForTimeout(2500); await setPose(phone.page, cameras[0]); await phone.page.waitForTimeout(2000); await phone.page.screenshot({ path: path.join(out, `${mode}-final-T${tier}-phone.png`) }); }
          finally { await phone.context.close(); }
        }
      } catch (error) { row.fatal = error.stack; }
      finally {
        row.errors = run?.errors || []; row.httpErrors = run?.httpErrors || []; row.blocked = run?.blocked || [];
        await run?.context.close(); row.missing = [...host.missing]; await host.close(); save();
      }
    }
  } finally { await browser?.close(); release(); report.ended = new Date().toISOString(); save(); }
  return report;
}

// Exercise the actual worker, IndexedDB reload and synchronous fallback. This
// uses a private origin/context; it never reads a player's browser profile.
export async function nativeWorker({ out }) {
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs'), { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL), release = await acquireGpu('THCSNQ2 worker/cache', 1200000);
  const report = { started: new Date().toISOString(), runs: [] };
  const save = () => fs.writeFileSync(path.join(out, 'native-worker.json'), JSON.stringify(report, null, 2) + '\n');
  let browser, host;
  try {
    host = await serveSchool(PRODUCT_ROOT, out);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs()] });
    for (const tier of [1, 3]) {
      const context = await browser.newContext({ viewport: { width: 640, height: 480 }, serviceWorkers: 'block' });
      try {
        for (const mode of ['cold', 'warm', 'fallback']) {
          const page = await context.newPage(), errors = [];
          page.on('pageerror', e => errors.push(e.message));
          if (mode === 'fallback') await page.addInitScript(() => { globalThis.Worker = undefined; });
          await page.goto(host.origin + '/_thcs_fixture?qa=1&qaTier=' + tier + '&quality=' + (tier === 1 ? 'lite' : 'full') + '&lmproc=only:thcsnq,thcstp');
          const row = await page.evaluate(async ({ tier, mode }) => {
            await document.fonts.load('700 63px "Be Vietnam Pro"', 'TRƯỜNG TRUNG HỌC CƠ SỞ NGÔ QUYỀN'); await document.fonts.ready;
            const [T, index, terrain, bridges] = await Promise.all([import('/lib/three.module.js'), import('/js/lm/index.js'), import('/js/terrain.js'), import('/js/bridges.js')]);
            const world = { lmMasses: [], facadeMats: [], decks: bridges.makeDeckIndex([]), farHideList: [] }, scene = new T.Scene(), plants = [], solids = [], colliders = [];
            const state = await index.buildProcLandmarks(scene, { world, LAND_H: 2, groundHeightNoDeck: terrain.groundHeightNoDeck, lmSolids: solids, colliders,
              lmSolid: (ring, key) => solids.push({ ring, key }), addCollider: (x, z, r) => colliders.push({ x, z, r }), veg: { plant: (...p) => plants.push(p) } });
            state.releaseIdle?.(); await state.done;
            const digest = async a => [...new Uint8Array(await crypto.subtle.digest('SHA-256', a))].map(n => n.toString(16).padStart(2, '0')).join('');
            const meshes = [], textures = [];
            for (const o of scene.children.filter(o => o.isMesh && o.name.startsWith('lmp_thcsnq'))) {
              const g = o.geometry, m = o.material, attributes = {};
              for (const [key, v] of Object.entries(g.attributes)) attributes[key] = await digest(v.array);
              meshes.push({ name: o.name, indices: await digest(g.index.array), attributes, triangles: g.index.count / 3,
                material: { name: m.name, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, forceSinglePass: m.forceSinglePass } });
              for (const slot of ['map', 'emissiveMap']) if (m[slot]?.image) {
                const im = m[slot].image, cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
                const c = cv.getContext('2d');
                // ImageBitmap ignores Texture.flipY: the worker has already
                // applied it. Normalize both sources to their GPU row order.
                if (!(im instanceof ImageBitmap) && m[slot].flipY) { c.translate(0, cv.height); c.scale(1, -1); }
                c.drawImage(im, 0, 0);
                textures.push({ name: m.name, slot, width: cv.width, height: cv.height, sha: await digest(c.getImageData(0, 0, cv.width, cv.height).data) });
              }
            }
            const renderer = new T.WebGLRenderer({ antialias: false }); renderer.setSize(64, 64);
            const camera = new T.OrthographicCamera(-100, 100, 100, -100, .1, 1000); camera.position.set(-350, 200, 300); camera.lookAt(-350, 2, 300);
            renderer.render(scene, camera); const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
            const gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), counts = { ...renderer.info.render }; renderer.dispose();
            return { tier, mode, gpu, complete: state.complete, fallback: !!state.fallback, cache: state.cache, error: state.error || null,
              info: state.layout.thcsnq, tranPhu: state.layout.thcstp?.trees, meshes, textures, plants, solids, colliders, counts };
          }, { tier, mode });
          row.errors = errors; report.runs.push(row); save(); await page.close();
          assert.match(row.gpu, /Apple|Metal/i); assert.doesNotMatch(row.gpu, /SwiftShader|llvmpipe|software/i);
          assert.equal(row.complete, true); assert.equal(row.error, null); assert.deepEqual(errors, []);
          assert.equal(row.fallback, mode === 'fallback'); assert.equal(row.plants.length, 1, 'actual hook installs only Tran Phu tree');
          assert.equal(row.info.trees.count, 0); assert.equal(row.tranPhu.count, 1);
          assert.equal(row.meshes.length, 5);
          const roof = row.meshes.find(m => m.material.name === 'thcsnq_blue_canopy').material;
          assert.ok(roof.transparent && roof.opacity === .58 && !roof.depthWrite && roof.forceSinglePass);
        }
        const [cold, warm, fallback] = report.runs.filter(r => r.tier === tier);
        assert.ok(warm.cache.hits >= 2, 'real IndexedDB reload has both school hits');
        for (const row of [warm, fallback]) {
          assert.deepEqual(row.meshes, cold.meshes, row.mode + ' buffers/materials equal worker cold');
          assert.deepEqual(row.textures, cold.textures, row.mode + ' canvas pixels equal worker cold');
          assert.deepEqual(row.info, cold.info); assert.deepEqual(row.solids, cold.solids); assert.deepEqual(row.plants, cold.plants);
        }
      } finally { await context.close(); }
    }
    report.ok = true;
  } catch (error) { report.fatal = error.stack; report.ok = false; }
  finally { await browser?.close(); await host?.close(); release(); report.ended = new Date().toISOString(); save(); }
  return report;
}

const quantile = (values, p) => { const a = values.filter(Number.isFinite).sort((a, b) => a - b); return a[Math.floor((a.length - 1) * p)]; };
const median = a => quantile(a, .5);
const mad = a => { const m = median(a); return median(a.map(x => Math.abs(x - m))); };

function performanceSummary(report) {
  const rows = [];
  for (const tier of [1, 3]) for (const bin of report.route.map(v => v.id)) for (const metric of ['frameMs', 'cpuFrameMs', 'cpuRenderMs']) for (const p of [.5, .95]) {
    const value = row => quantile(row.samples.filter(s => s.bin === bin).map(s => s[metric]), p);
    const noise = report.runs.filter(r => r.tier === tier && r.label.startsWith('noise')).map(value);
    const base = [], final = [], deltas = [];
    for (let pair = 0; pair < 6; pair++) {
      const b = report.runs.find(r => r.tier === tier && r.pair === pair && r.label === 'base');
      const f = report.runs.find(r => r.tier === tier && r.pair === pair && r.label === 'final');
      if (b && f) { base.push(value(b)); final.push(value(f)); deltas.push(value(f) - value(b)); }
    }
    const b = median(base), m = mad(noise), allowance = Math.min(.05 * b, Math.max(.02 * b, 2 * m));
    const noiseRange = noise.length >= 3 ? (Math.max(...noise) - Math.min(...noise)) / median(noise) : Infinity;
    const delta = median(deltas), enough = base.length === 6 && noise.length >= 3;
    rows.push({ tier, bin, metric, quantile: p, base: b, final: median(final), pairedDelta: delta, baseMAD: m, allowance, noiseRange,
      pairs: base.length, noiseSamples: noise.length, pass: enough && noiseRange <= .05 && delta <= allowance });
  }
  return rows;
}

// One deterministic route contains all six surveyed views and a street control.
// Every run warms for 10 s and samples for 30 s; raw frames retain their bin.
export async function nativePerformance({ out, base }) {
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs'), { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL), release = await acquireGpu('THCSNQ2 matched performance', 1200000);
  const cameras = JSON.parse(fs.readFileSync(path.join(out, 'cameras.json'))).views;
  const control = { id: 'street-control', eye: [-450, 3.65, 260], target: [-475, 4, 255], fov: 55 };
  const report = { started: new Date().toISOString(), warmMs: 10000, sampleMs: 30000, seed: 1411, time: 10, weather: 'clear',
    route: [...cameras.map(v => ({ ...v, id: v.photo.slice(0, 4) })), control], runs: [] };
  const save = () => fs.writeFileSync(path.join(out, 'native-perf.json'), JSON.stringify(report, null, 2) + '\n');
  let browser, baseline, candidate;
  try {
    baseline = await serveSchool(base, out); candidate = await serveSchool(PRODUCT_ROOT, out);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    const capture = async (tier, label, pair) => {
      const run = await nativeBoot(browser, label === 'final' ? candidate : baseline, tier, true), row = { tier, label, pair, identity: run.identity };
      try {
        await setPose(run.page, report.route[0]);
        row.preFreeze = await run.page.evaluate(() => globalThis.__thcsPre);
        row.samples = await run.page.evaluate(async ({ route, warmMs, sampleMs }) => {
          const hp = __hp, stats = hp.gfx.stats; let samples = [], last = -1, start = performance.now();
          const pose = () => { const elapsed = performance.now() - start, i = Math.min(route.length - 1, Math.floor(elapsed / ((samples ? sampleMs : warmMs) / route.length))); globalThis.__thcsPose = route[i]; };
          const offPose = hp.hooks.on('camera', pose); samples = null;
          await new Promise(resolve => setTimeout(resolve, warmMs));
          samples = []; start = performance.now();
          const off = hp.hooks.on('rendered', () => {
            const s = stats.sample(), elapsed = performance.now() - start, binMs = sampleMs / route.length, i = Math.min(route.length - 1, Math.floor(elapsed / binMs));
            if (s && s.id !== last && s.at >= start && elapsed % binMs >= 250) { last = s.id; samples.push({ bin: route[i].id, ...s }); }
          });
          try { await new Promise(resolve => setTimeout(resolve, sampleMs)); } finally { off(); offPose(); }
          return samples;
        }, { route: report.route, warmMs: report.warmMs, sampleMs: report.sampleMs });
        assert.ok(report.route.every(v => row.samples.filter(s => s.bin === v.id).length >= 30), 'enough rendered frames in every route bin');
      } finally { row.errors = run.errors; row.httpErrors = run.httpErrors; report.runs.push(row); save(); await run.context.close(); }
      console.log('THCSNQ2_PERF ' + JSON.stringify({ tier, label, pair, samples: row.samples?.length }));
    };
    for (const tier of [1, 3]) {
      for (let i = 0; i < 3; i++) await capture(tier, 'noise-' + i, null);
      for (let pair = 0; pair < 6; pair++) for (const label of pair % 2 ? ['final', 'base'] : ['base', 'final']) await capture(tier, label, pair);
    }
    report.summary = performanceSummary(report);
    // Exactly one additional noise pass if the shared host exceeds five percent.
    if (report.summary.some(r => r.noiseRange > .05)) {
      report.quietRepeat = true;
      for (const tier of [1, 3]) for (let i = 0; i < 3; i++) await capture(tier, 'repeat-noise-' + i, null);
      report.initialSummary = report.summary;
      const quiet = { ...report, runs: report.runs.filter(r => !r.label.startsWith('noise')).map(r => ({ ...r, label: r.label.replace('repeat-noise', 'noise') })) };
      report.summary = performanceSummary(quiet);
    }
    report.ok = report.summary.every(r => r.pass);
  } catch (error) { report.fatal = error.stack; report.ok = false; }
  finally { await browser?.close(); await baseline?.close(); await candidate?.close(); release(); report.ended = new Date().toISOString(); save(); }
  return report;
}

export async function nativeSupplementary({ out, base }) {
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs'), { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL), release = await acquireGpu('THCSNQ2 phone/default/sheets', 1200000);
  const cameras = JSON.parse(fs.readFileSync(path.join(out, 'cameras.json'))).views;
  const report = { started: new Date().toISOString(), runs: [] };
  const save = () => fs.writeFileSync(path.join(out, 'native-supplementary.json'), JSON.stringify(report, null, 2) + '\n');
  let browser, candidate, baseline;
  try {
    candidate = await serveSchool(PRODUCT_ROOT, out); baseline = await serveSchool(base, out);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    for (const tier of [1, 3]) {
      const mobile = await nativeBoot(browser, candidate, tier, true, true);
      try {
        await mobile.page.waitForTimeout(2500); await setPose(mobile.page, cameras[0]); await mobile.page.waitForTimeout(2000);
        await mobile.page.screenshot({ path: path.join(out, `world-final-T${tier}-phone.png`) });
        report.runs.push({ tier, mode: 'phone', identity: mobile.identity, errors: mobile.errors, httpErrors: mobile.httpErrors }); save();
      } finally { await mobile.context.close(); }
      for (const [label, host] of [['base', baseline], ['final', candidate]]) {
        const run = await nativeBoot(browser, host, tier, true, false, null, true);
        try {
          const audit = await run.page.evaluate(() => globalThis.__thcsCampusAudit);
          report.runs.push({ tier, mode: 'installed-audit-' + label, identity: run.identity, audit, errors: run.errors, httpErrors: run.httpErrors }); save();
          if (label === 'final' && (audit.siteDuplicateCount || audit.ownDuplicateCount || audit.invalid.length || audit.uncheckable.length || audit.legacy.length || audit.duplicateMasses.length || audit.duplicateColliders.length || audit.route.blocked.length || Object.values(audit.approaches).some(r => r.blocked.length))) (report.auditFailures ??= []).push(tier);
        } finally { await run.context.close(); }
      }
      const defaults = [];
      for (const [label, host] of [['base', baseline], ['final', candidate]]) {
        const run = await nativeBoot(browser, host, tier, true, false, '');
        try {
          await run.page.waitForTimeout(2500); await setPose(run.page, cameras[0]); await run.page.waitForTimeout(1500);
          const rows = await run.page.evaluate(() => {
            const hash = a => { let h = 2166136261; for (const v of new Uint8Array(a.buffer, a.byteOffset, a.byteLength)) h = Math.imul(h ^ v, 16777619); return h >>> 0; };
            const rows = []; __hp.scene.traverse(o => {
              if (o.isMesh && /^lmp_/.test(o.name)) rows.push({ name: o.name, index: o.geometry.index ? hash(o.geometry.index.array) : null,
                attributes: Object.fromEntries(Object.entries(o.geometry.attributes).map(([key, value]) => [key, hash(value.array)])) });
            }); return rows.sort((a, b) => a.name.localeCompare(b.name));
          });
          await run.page.screenshot({ path: path.join(out, `default-${label}-T${tier}.png`) }); defaults.push(rows);
          report.runs.push({ tier, mode: 'default-' + label, identity: run.identity, rows, preFreeze: await run.page.evaluate(() => globalThis.__thcsPre), errors: run.errors, httpErrors: run.httpErrors }); save();
        } finally { await run.context.close(); }
      }
      try { assert.deepEqual(defaults[0], defaults[1], 'default-off installed landmark buffers unchanged'); }
      catch (error) { (report.defaultOffFailures ??= []).push({ tier, message: error.message }); }
    }
    const page = await browser.newPage({ viewport: { width: 2172, height: 1000 }, deviceScaleFactor: 1 });
    try {
      for (const tier of [1, 3]) {
        const html = '<!doctype html><style>body{margin:0;background:#eee;font:18px sans-serif;display:grid;grid-template-columns:repeat(3,724px)}figure{margin:0}img{display:block;width:724px;height:543px;object-fit:contain;background:#111}figcaption{height:28px}</style>' + cameras.flatMap(v => [
          { file: v.photo, label: v.photo }, { file: `world-base-T${tier}-${v.photo.slice(0, 4)}.png`, label: 'BASE T' + tier },
          { file: `world-final-T${tier}-${v.photo.slice(0, 4)}.png`, label: 'THCSNQ2 T' + tier },
        ].map(v => '<figure><figcaption>' + v.label + '</figcaption><img src="' + candidate.origin + '/_evidence/' + v.file + '"></figure>')).join('');
        await page.setContent(html); await page.locator('img').evaluateAll(imgs => Promise.all(imgs.map(im => im.decode())));
        await page.screenshot({ path: path.join(out, 'comparison-T' + tier + '.png'), fullPage: true });
        fs.writeFileSync(path.join(out, 'comparison-T' + tier + '.html'), html + '\n');
      }
    } finally { await page.close(); }
    assert.equal(report.defaultOffFailures?.length ?? 0, 0, 'default-off installed landmark buffers unchanged');
    assert.equal(report.auditFailures?.length ?? 0, 0, 'complete installed campus audit');
    report.ok = true;
  } catch (error) { report.ok = false; report.fatal = error.stack; }
  finally { await browser?.close(); await candidate?.close(); await baseline?.close(); release(); report.ended = new Date().toISOString(); save(); }
  return report;
}

export async function nativeCampus({ out, base }) {
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs'), { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL), release = await acquireGpu('THCSNQ2 installed campus boundary audit', 1200000);
  const report = { started: new Date().toISOString(), runs: [] }; let browser, baseline, candidate;
  try {
    baseline = await serveSchool(base, out); candidate = await serveSchool(PRODUCT_ROOT, out);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs()] });
    for (const tier of [1, 3]) for (const [label, host] of [['base', baseline], ['final', candidate]]) {
      const run = await nativeBoot(browser, host, tier, true, false, null, true);
      try {
        const retained = await run.page.evaluate(async () => {
          const world = __hp.world, retired = [-345.77630553202135, 311.4519685378562];
          const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value))))].map(x => x.toString(16).padStart(2, '0')).join('');
          const trees = world.trees.recs.filter(r => Math.hypot(r.x - retired[0], r.z - retired[1]) >= .01).map(r => Object.fromEntries(Object.entries(r).filter(([key]) => key !== 'ms')));
          return { trees: trees.length, treesSHA: await digest(trees),
            collidersSHA: await digest(world.colliders.filter(c => !c.proc)), massesSHA: await digest(world.lmMasses.filter(m => m.key !== 'thcsnq')) };
        });
        report.runs.push({ tier, label, identity: run.identity, audit: await run.page.evaluate(() => globalThis.__thcsCampusAudit), retained, errors: run.errors, httpErrors: run.httpErrors });
      }
      finally { await run.context.close(); }
    }
    report.retainedParity = [1, 3].map(tier => { const rows = report.runs.filter(r => r.tier === tier); return { tier, pass: JSON.stringify(rows[0].retained) === JSON.stringify(rows[1].retained) }; });
    report.ok = report.retainedParity.every(r => r.pass) && report.runs.filter(r => r.label === 'final').every(({ audit: a }) => !a.siteDuplicateCount && !a.ownDuplicateCount && !a.invalid.length && !a.uncheckable.length && !a.legacy.length && !a.duplicateMasses.length && !a.duplicateColliders.length && !a.route.blocked.length && Object.values(a.approaches).every(r => !r.blocked.length));
  } catch (error) { report.fatal = error.stack; report.ok = false; }
  finally { await browser?.close(); await baseline?.close(); await candidate?.close(); release(); report.ended = new Date().toISOString(); fs.writeFileSync(path.join(out, 'native-campus.json'), JSON.stringify(report, null, 2) + '\n'); }
  return report;
}

// Scan rendered RGBA only. The ROI is the physical board's vertical band,
// across the whole viewport; atlas texels never supply the glyph bounds.
export function signFramebuffer({ width, height, data }, roi) {
  if (data.length !== width * height * 4 || roi.some(v => !Number.isFinite(v))) throw Error('invalid framebuffer');
  const box = [Math.max(0, Math.floor(roi[0])), Math.max(0, Math.floor(roi[1])), Math.min(width, Math.ceil(roi[2])), Math.min(height, Math.ceil(roi[3]))];
  const bg = new Map(), fg = new Map(), columns = new Map();
  const bounds = [width, height, -1, -1];
  for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) {
    const i = (y * width + x) * 4, rgb = Array.from(data.slice(i, i + 3)), [r, g, b] = rgb;
    const red = r < 150 && g < 110 && b < 110 && r > g * 1.5 && r > b * 1.25;
    const ground = r > 150 && g > 150 && b > 140 && Math.max(...rgb) - Math.min(...rgb) < 30;
    const map = red ? fg : ground ? bg : null;
    if (map) {
      const key = rgb.join(','), row = map.get(key) || { rgb, count: 0, pixel: [x, y] }; row.count++; map.set(key, row);
    }
    if (red) {
      bounds[0] = Math.min(bounds[0], x); bounds[1] = Math.min(bounds[1], y);
      bounds[2] = Math.max(bounds[2], x); bounds[3] = Math.max(bounds[3], y);
      columns.set(x, (columns.get(x) || 0) + 1);
    }
  }
  const runs = [];
  for (const [x, count] of [...columns].sort((a, b) => a[0] - b[0])) {
    const last = runs.at(-1);
    if (last && x === last.right + 1) { last.right = x; last.pixels += count; }
    else runs.push({ left: x, right: x, pixels: count });
  }
  const dominant = m => [...m.values()].sort((a, b) => b.count - a.count)[0] || null;
  const luminance = rgb => rgb.map(x => x / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
  const ground = dominant(bg), glyph = dominant(fg);
  return { framebuffer: [width, height], roi: box, bounds: glyph ? bounds : null, runs, ground, glyph,
    groundLuminance: ground ? luminance(ground.rgb) : null,
    contrast: ground && glyph ? (luminance(ground.rgb) + .05) / (luminance(glyph.rgb) + .05) : null };
}

export function assertG2Framebuffer(row) {
  assert.ok(row.ground?.count >= 100 && row.glyph?.count >= 50, 'real framebuffer ground and glyph populations');
  assert.ok(row.contrast >= 4.5, 'G2 framebuffer contrast >=4.5:1');
  assert.ok(row.bounds[0] >= 4 && row.bounds[2] < row.framebuffer[0] - 4, 'complete rendered G2 inscription inside viewport');
  assert.equal(row.runs.length, 26, 'all 26 rendered G2 letters, including the final N');
  assert.ok(row.runs.at(-1).pixels >= 8 && row.runs.at(-1).right - row.runs.at(-1).left >= 3, 'final rendered N has full strokes');
}

export function assertNativeVerification(report, base) {
    assert.deepEqual(report.runs.map(r => r.mode), ['T1', 'LITE-cold', 'LITE-warm'], 'all three required boots completed');
    assertG2Framebuffer(report.runs[0].g2.pixels);
    const baseline = report.runs[0].g1;
    for (const row of report.runs) {
      const g1 = row.g1, atlas = g1.meshes.find(m => m.material === 'thcsnq_atlas');
      assert.equal(row.identity.tier, 1); assert.deepEqual(row.identity.viewport, [390, 844]);
      assert.match(row.identity.gpu, /Apple|Metal/i); assert.doesNotMatch(row.identity.gpu, /SwiftShader|llvmpipe|software/i);
      const missing = row.httpErrors.filter(e => e.status === 404);
      row.baseEnv404 = missing.filter(e => base && !fs.existsSync(path.join(base, e.path)) && !fs.existsSync(path.join(PRODUCT_ROOT, e.path)));
      assert.equal(row.baseEnv404.length, missing.length, 'resource 404s must also be absent on the pinned base');
      assert.deepEqual(row.httpErrors.filter(e => e.status !== 404), [], 'no other HTTP errors');
      const resourceError = 'console: Failed to load resource: the server responded with a status of 404 (Not Found)';
      assert.deepEqual(row.errors.filter(e => e !== resourceError), [], 'no page/shader exceptions');
      assert.ok(row.errors.filter(e => e === resourceError).length <= row.baseEnv404.length, 'every 404 console error has a base/env path');
      assert.equal(g1.complete, true); assert.equal(g1.built.tris, 768); assert.equal(g1.meshes.length, 5); assert.equal(g1.built.calls, 5);
      assert.equal(atlas.vertexColor.type, 'Float32Array'); assert.equal(atlas.vertexColor.normalized, false); assert.equal(atlas.vertexColor.max, 3.5);
      assert.deepEqual(g1.meshes, baseline.meshes, 'cold/warm worker geometry and vertex colours agree');
      assert.ok(g1.pixels.contrast >= 4.5, 'G1 keeps accessible contrast');
      row.groundDelta = Math.abs(g1.pixels.groundLuminance / baseline.pixels.groundLuminance - 1);
      assert.ok(row.groundDelta <= .05, 'LITE ground luminance within 5% of T1');
      assert.equal(g1.fallback, false, 'measure the actual production worker path');
      if (row.mode !== 'T1') assert.doesNotMatch(g1.bootURL, /qaTier=/, 'LITE uses normal product quality selection');
    }
    assert.ok(report.runs.find(r => r.mode === 'LITE-warm').g1.cache.hits >= 2, 'actual IndexedDB cache hit');
    assert.equal(report.shots.length, 2); return true;
}

// Two saved native frames: T1 G2 and ordinary quality=lite G1. Other reads
// return pixel statistics only, including the matched T1 G1 comparison.
export async function nativeVerification({ out }) {
  fs.mkdirSync(out, { recursive: true });
  const { acquireGpu, gpuChromeArgs } = await import('./gpulock.mjs'), { PW_URL } = await import('./pw.mjs');
  const { chromium } = await import(PW_URL), release = await acquireGpu('THCSNQ2FUFU two native frames', 1200000);
  const report = { started: new Date().toISOString(), shots: [], runs: [], method: 'Completed production framebuffer; physical-board band, no atlas-derived glyph bounds' };
  const save = () => fs.writeFileSync(path.join(out, 'native-verification.json'), JSON.stringify(report, null, 2) + '\n');
  const views = {
    G1: { eye: [-368.9154496500279, 3.65, 279.0306633402083], target: [-366.88509804392237, 5, 288.82237781498674], fov: 55 },
    G2: { eye: [-354.5504328565636, 3.65, 271.9669325608334], target: [-351.70794060801586, 5, 285.6753328255232], fov: 55 },
  };
  let browser, host, liteContext;
  async function read(page, gate, shot) {
    await setPose(page, views[gate], 10);
    const result = await page.evaluate(async ({ gate, shot, analyzer }) => {
      const hp = __hp, T = await import('/lib/three.module.js'), analyze = (0, eval)('(' + analyzer + ')');
      const g1 = gate === 'G1', u = g1 ? 0 : -15.5, z = g1 ? .77 : .66;
      const base = hp.gh(-366.88509804392237, 288.82237781498674), yaw = -2.937136;
      const wx = -366.88509804392237 + u * Math.cos(yaw) + z * Math.sin(yaw);
      const wz = 288.82237781498674 - u * Math.sin(yaw) + z * Math.cos(yaw);
      const projectY = y => (1 - new T.Vector3(wx, base + y, wz).project(hp.camera).y) * innerHeight / 2;
      const band = [projectY(g1 ? 6.60 : 5.84), projectY(g1 ? 5.68 : 5.29)].sort((a, b) => a - b);
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => { off(); reject(Error('completed framebuffer timeout')); }, 20000);
        const off = hp.hooks.on('rendered', () => {
          off(); clearTimeout(timer);
          try {
            const cv = document.createElement('canvas'); cv.width = hp.renderer.domElement.width; cv.height = hp.renderer.domElement.height;
            const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(hp.renderer.domElement, 0, 0);
            const frame = g.getImageData(0, 0, cv.width, cv.height), sy = cv.height / innerHeight;
            const pixels = analyze(frame, [0, band[0] * sy + 1, cv.width, band[1] * sy - 1]);
            const state = hp.world.lmProc, built = state.built.thcsnq;
            resolve({ gate, pixels, png: shot ? cv.toDataURL('image/png') : null, bootURL: location.pathname + location.search,
              tier: hp.tier, viewport: [innerWidth, innerHeight], dpr: hp.renderer.getPixelRatio(),
              fallback: !!state.fallback, cache: state.cache, complete: state.complete,
              built: { tris: built.tris, calls: state.layout.thcsnq.budget.calls },
              meshes: __thcsPre.rows.filter(r => r.name.startsWith('lmp_thcsnq')) });
          } catch (error) { reject(error); }
        });
      });
    }, { gate, shot, analyzer: signFramebuffer.toString() });
    if (shot) {
      const file = `${shot}.png`; fs.writeFileSync(path.join(out, file), Buffer.from(result.png.split(',')[1], 'base64'));
      report.shots.push({ file, sha256: createHash('sha256').update(fs.readFileSync(path.join(out, file))).digest('hex') });
    }
    delete result.png; return result;
  }
  try {
    host = await serveSchool(PRODUCT_ROOT, out);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, timeout: 90000,
      args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', ...gpuChromeArgs(), '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    for (const mode of ['T1', 'LITE-cold', 'LITE-warm']) {
      const options = { qualityOnly: mode !== 'T1', context: mode === 'LITE-warm' ? liteContext : undefined };
      const run = await nativeBoot(browser, host, 1, true, true, null, false, options);
      if (mode === 'LITE-cold') liteContext = run.context;
      const row = { mode, identity: run.identity }; report.runs.push(row);
      try {
        await run.page.waitForFunction(() => Object.hasOwn(__hp.world.lmProc.built, 'thcsnq') && Number.isFinite(__hp.world.lmProc.built.thcsnq.tris), null, { timeout: 120000 });
        if (mode === 'T1') row.g2 = await read(run.page, 'G2', 'T1-G2-framebuffer');
        row.g1 = await read(run.page, 'G1', mode === 'LITE-cold' ? 'LITE-G1-framebuffer' : null);
        console.log('THCSNQ2FUFU_PIXELS ' + JSON.stringify({ mode, ground: row.g1.pixels.ground, g2: row.g2?.pixels, fallback: row.g1.fallback, cache: row.g1.cache }));
      } finally {
        row.errors = run.errors; row.httpErrors = run.httpErrors; row.blocked = run.blocked; save(); await run.page.close();
        if (mode === 'T1') await run.context.close();
      }
    }
    report.ok = assertNativeVerification(report, path.join(out, 'base'));
  } catch (error) { report.ok = false; report.fatal = error.stack; }
  finally { await liteContext?.close(); await browser?.close(); await host?.close(); release(); report.ended = new Date().toISOString(); save(); }
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = (key, fallback) => { const i = args.indexOf('--' + key); return i < 0 ? fallback : args[i + 1]; };
  const out = path.resolve(opt('out'));
  if (args.includes('--serve')) {
    const host = await serveSchool(PRODUCT_ROOT, out); fs.writeFileSync(path.join(out, 'server.json'), JSON.stringify({ port: host.port, pid: process.pid }));
    const stop = async () => { await host.close(); process.exit(0); }; process.once('SIGTERM', stop); process.once('SIGINT', stop);
    await new Promise(resolve => setTimeout(resolve, +opt('seconds', '250') * 1000)); await host.close();
  } else if (['verify', 'worker', 'perf', 'supplementary', 'audit'].includes(opt('mode'))) {
    const report = opt('mode') === 'verify' ? await nativeVerification({ out }) : opt('mode') === 'worker' ? await nativeWorker({ out }) : opt('mode') === 'perf'
      ? await nativePerformance({ out, base: path.resolve(opt('base-root')) }) : opt('mode') === 'audit'
        ? await nativeCampus({ out, base: path.resolve(opt('base-root')) }) : await nativeSupplementary({ out, base: path.resolve(opt('base-root')) });
    console.log('THCSNQ2_' + opt('mode').toUpperCase() + ' ' + JSON.stringify({ ok: report.ok, runs: report.runs.length, fatal: report.fatal?.split('\n')[0] }));
    if (!report.ok) process.exitCode = 1;
  } else {
    const report = await nativeSchool({ out, base: path.resolve(opt('base-root')), mode: opt('mode', 'fixture') });
    if (report.runs.some(r => r.fatal || r.errors.length || r.httpErrors.length)) process.exitCode = 1;
    console.log('THCSNQ2_NATIVE ' + JSON.stringify(report.runs.map(r => ({ tier: r.tier, label: r.label, views: r.views.length, errors: r.errors.length, httpErrors: r.httpErrors.length, fatal: r.fatal?.split('\n')[0] }))));
  }
}
