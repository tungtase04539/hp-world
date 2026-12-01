// THCSNQ1: retain the three rear THCSNQ2 wings' footprints and facades.
// The fourth wing occupied the street-mouth forecourt; remove only that wing.
// Original tessellation: js/lm/thcsnq_facade.js at pinned 57cb59fe3c602c21.
import { PALETTE, atlasQuad } from '../lm/thcsnq_materials.js';
import { teachingWings, markFeature } from '../lm/thcsnq_facade.js';

export function buildStreetWings(k, B, materials, features) {
  const wings = teachingWings(k.poly).filter(wing => wing.edge !== 12);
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
    // THCSNQ1: the old opt-in slopes faced down and disappeared from above.
    B.quad(v(R[0], H), v(R[1], H), v(r1, H + rise), v(r0, H + rise));
    B.quad(v(R[2], H), v(R[3], H), v(r0, H + rise), v(r1, H + rise));
    if (wing.roof === 'gable') {
      B.color(PALETTE.ochre).poly([v(R[0], H), v(R[3], H), v(r0, H + rise)]);
      B.poly([v(R[2], H), v(R[1], H), v(r1, H + rise)]);
    } else {
      B.poly([v(R[3], H), v(R[0], H), v(r0, H + rise)]); B.poly([v(R[1], H), v(R[2], H), v(r1, H + rise)]);
    }
  }
  return wings.map(({ ring, floors, height, roof, edge, bays, arches }) => ({ ring, floors, height, roof, edge, bays, arches }));
}
