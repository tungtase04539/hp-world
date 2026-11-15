// Dimensions of the four BASE teaching wings are retained; only their frontage
// becomes the ochre arcade seen in N179/N180/N181. Local +Z faces the street.
import { PALETTE, atlasQuad } from './thcsnq_materials.js';

export function inside(p, P) {
  let yes = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[j], b = P[i];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
export function edgeDistance(p, P) {
  return Math.min(...P.map((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  }));
}
// Same .4 m fit lattice, setbacks and 3.6 m storeys as school_kit.fittedWing.
export function teachingWings(P) {
  return [
    { edge: 3, depth: 8, floors: 3, roof: 'gable', start: 3, end: 3, bays: 12, arches: 6 },
    { edge: 4, depth: 7, floors: 2, roof: 'gable', start: 11, end: 3, bays: 6, arches: 6 },
    { edge: 9, depth: 6.5, floors: 2, roof: 'hip', start: 2, end: 2, bays: 6, arches: 0 },
    { edge: 12, depth: 5, floors: 2, roof: 'gable', start: 2, end: 4, bays: 7, arches: 0 },
  ].map(spec => {
    const a = P[spec.edge], b = P[(spec.edge + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [u[1], -u[0]];
    if (inside([(a[0] + b[0]) / 2 + n[0] * .05, (a[1] + b[1]) / 2 + n[1] * .05], P)) n = n.map(v => -v);
    const at = (s, d) => a.map((v, j) => v + u[j] * s - n[j] * d);
    let run = null, longest = null;
    for (let s = spec.start; s <= L - spec.end + .01; s += .4) {
      let ok = true;
      for (let d = .95; d <= 1.2 + spec.depth + .26; d += .35) {
        const p = at(s, d); if (!inside(p, P) || edgeDistance(p, P) < .55) { ok = false; break; }
      }
      if (ok) { if (run === null) run = s; if (!longest || s - run > longest[1] - longest[0]) longest = [run, s]; }
      else run = null;
    }
    if (!longest) throw Error('thcsnq_wing_fit');
    const [s, e] = [longest[0] + .3, longest[1] - .3];
    return { ...spec, height: spec.floors * 3.6, ring: [at(s, 1.2), at(e, 1.2), at(e, 1.2 + spec.depth), at(s, 1.2 + spec.depth)] };
  });
}

export function markFeature(B, features, kind, data, emit) {
  const before = new Map(B.thcsnqIndexCounts); emit();
  const spans = [...B.thcsnqIndexCounts].flatMap(([key, count]) => count > (before.get(key) || 0) ? [{ key, start: before.get(key) || 0, count: count - (before.get(key) || 0) }] : []);
  features.push({ kind, ...data, spans });
}

// The worker's light planning pass replaces geometry methods with no-ops.
// Count the declared primitives in both passes, without tessellating twice, so
// cached/cold plans and local builds carry identical serializable metadata.
const primitiveState = new WeakMap();
const countedMethods = Object.fromEntries([
  ['quad', () => 6], ['poly', args => (args[0].length - 2) * 3],
  ['box', args => 36 - (args[6]?.skip?.length || 0) * 6],
].map(([method, count]) => [method, function(...args) {
  const state = primitiveState.get(this), outer = state.depth++ === 0, key = this.mk + '|' + this.bk;
  try {
    const result = state.methods[method].apply(this, args);
    if (outer) this.thcsnqIndexCounts.set(key, (this.thcsnqIndexCounts.get(key) || 0) + count(args));
    return result;
  } finally { state.depth--; }
}]));
export function countPrimitives(B) {
  B.thcsnqIndexCounts = new Map();
  primitiveState.set(B, { depth: 0, methods: Object.fromEntries(Object.keys(countedMethods).map(method => [method, B[method]])) });
  Object.assign(B, countedMethods); // Same method identities in independent builds.
  return B;
}

export function buildTeachingWings(k, B, materials, features) {
  const wings = teachingWings(k.poly);
  for (const wing of wings) {
    const R = wing.ring.map(p => k.toLocal(...p)), H = wing.height;
    // The inward/courtyard side is ring[2] -> ring[3]. Keep the other BASE faces.
    B.use('thcsnq_masonry', materials.flat).color(PALETTE.ochre);
    for (const i of [0, 1, 3]) {
      const a = R[i], b = R[(i + 1) % 4];
      B.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], H, b[1]], [a[0], H, a[1]]);
    }
    const a = R[2], b = R[3], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    const p = (s, y, depth = 0) => [a[0] + s * ux - uz * depth, y, a[1] + s * uz + ux * depth];
    // This edge order has its building interior to the right (negative depth).
    const recess = .55;
    markFeature(B, features, 'wing', { edge: wing.edge, floors: wing.floors, bays: wing.bays, height: H }, () => {
      for (let f = wing.arches ? 1 : 0; f < wing.floors; f++) for (let bay = 0; bay < wing.bays; bay++) {
        atlasQuad(B, materials, 'bay', [p(L * bay / wing.bays, f * 3.6), p(L * (bay + 1) / wing.bays, f * 3.6),
          p(L * (bay + 1) / wing.bays, (f + 1) * 3.6), p(L * bay / wing.bays, (f + 1) * 3.6)]);
      }
    });
    if (wing.arches) {
      const pitch = L / wing.arches, pier = .42, spring = 2.05, rise = 1.13, segments = k.hi ? 8 : 4;
      B.use('thcsnq_masonry', materials.flat).color(PALETTE.ochre);
      for (let j = 0; j <= wing.arches; j++) {
        const lo = Math.max(0, j * pitch - pier / 2), hi = Math.min(L, j * pitch + pier / 2);
        B.quad(p(lo, 0), p(hi, 0), p(hi, 3.6), p(lo, 3.6));
        B.quad(p(lo, 0, -recess), p(lo, 0), p(lo, 3.6), p(lo, 3.6, -recess));
        B.quad(p(hi, 0), p(hi, 0, -recess), p(hi, 3.6, -recess), p(hi, 3.6));
        k.solid([p(lo, 0), p(hi, 0), p(hi, 0, -recess), p(lo, 0, -recess)].map(v => [v[0], v[2]]), 3.6);
      }
      for (let bay = 0; bay < wing.arches; bay++) {
        const lo = bay * pitch + pier / 2, hi = (bay + 1) * pitch - pier / 2, center = (lo + hi) / 2, radius = (hi - lo) / 2;
        markFeature(B, features, 'arch', { edge: wing.edge, bay, recess, segments,
          ray: { from: p(center, 1.5, .2), to: p(center, 1.5, -.4) } }, () => {
          for (let j = 0; j < segments; j++) {
            const t = Math.PI * j / segments, u = Math.PI * (j + 1) / segments;
            const x = center - radius * Math.cos(t), xx = center - radius * Math.cos(u), y = spring + rise * Math.sin(t), yy = spring + rise * Math.sin(u);
            B.color(PALETTE.ochre).quad(p(x, y), p(xx, yy), p(xx, 3.6), p(x, 3.6));
            B.color(PALETTE.trim).quad(p(xx, yy), p(x, y), p(x, y, -recess), p(xx, yy, -recess));
          }
        });
      }
      // Core footprint begins behind the open arcade; no full-wing ground solid.
      k.solid([p(0, 0, -recess), p(L, 0, -recess)].map(v => [v[0], v[2]]).concat([R[0], R[1]]), H);
    } else k.solid(wing.ring, H, { local: false });
    // Retain the BASE gable/hip ridge heights and endpoints.
    const mid = (a, b) => a.map((v, i) => (v + b[i]) / 2), width = Math.hypot(R[3][0] - R[0][0], R[3][1] - R[0][1]);
    let r0 = mid(R[0], R[3]), r1 = mid(R[1], R[2]);
    if (wing.roof === 'hip') {
      const len = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]), t = Math.min(.3, width / len / 2), old = r0;
      r0 = r0.map((v, i) => v + (r1[i] - v) * t); r1 = r1.map((v, i) => v + (old[i] - v) * t);
    }
    const rise = width * (wing.roof === 'gable' ? .28 : .2), v = (r, y) => [r[0], y, r[1]];
    B.use('thcsnq_masonry', materials.flat).color(0xa65440);
    B.quad(v(R[1], H), v(R[0], H), v(r0, H + rise), v(r1, H + rise));
    B.quad(v(R[3], H), v(R[2], H), v(r1, H + rise), v(r0, H + rise));
    if (wing.roof === 'gable') {
      B.color(PALETTE.ochre).poly([v(R[0], H), v(R[3], H), v(r0, H + rise)]);
      B.poly([v(R[2], H), v(R[1], H), v(r1, H + rise)]);
    } else {
      B.poly([v(R[3], H), v(R[0], H), v(r0, H + rise)]); B.poly([v(R[1], H), v(R[2], H), v(r1, H + rise)]);
    }
  }
  return wings.map(({ ring, floors, height, roof, edge, bays, arches }) => ({ ring, floors, height, roof, edge, bays, arches }));
}
