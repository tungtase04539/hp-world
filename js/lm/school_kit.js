// Private to the two NX125 campuses. Metres, static buffers, no new frame work.
import { hash2, COL, signMaterial } from './kit.js';
import { obbOf } from './index.js';
import { LM_POLY } from '../landmark_polys.js';
import { LM_FACE } from '../mapdata.js';
import LANDMARK_CONTENT from '../../content/v2/ui/landmark_labels.json' with { type: 'json' };
import { contentTable, contentText } from '../shared/ui_text.js';

const CAMPUS_LABELS = contentTable(LANDMARK_CONTENT, 'content/v2/ui/landmark_labels.json');

const surfaces = new Map();
function inside([x, z], P) {
  let yes = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[j], b = P[i];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) yes = !yes;
  }
  return yes;
}
function distance(p, P) {
  return Math.min(...P.map((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dz = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
  }));
}
function edge(P, i) {
  const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  let n = [u[1], -u[0]];
  if (inside([(a[0] + b[0]) / 2 + n[0] * .05, (a[1] + b[1]) / 2 + n[1] * .05], P)) n = n.map(v => -v);
  return { a, L, u, n, at: (s, d) => a.map((v, j) => v + u[j] * s - n[j] * d) };
}
function legacy(P, F, o, key) {
  let front, score = -1;
  for (let i = 0; i < P.length; i++) {
    const e = edge(P, i), q = e.L * Math.max(0, e.n[0] * F[0] + e.n[1] * F[1]);
    if (q > score) { score = q; front = e; }
  }
  // world schoolCompound UV: edge -> OBB -> world. The orthonormal round trip
  // cancels, so evaluate the exact same edge point without rounding coordinates.
  const at = (t, d) => front.at(front.L / 2 + t, d);
  const gate = at(0, 1.2), th = Math.atan2(F[0], F[1]);
  return {
    gate, pole: at(0, 9),
    posts: [-4.4, 4.4].map(x => [gate[0] + x * Math.cos(th), gate[1] - x * Math.sin(th), .6]),
    candidates: Array.from({ length: 5 }, (_, i) => at((hash2(i, key.length) - .5) * o.hv * 1.1,
      14 + hash2(i, 17) * Math.max(4, o.hu * 2 - 34))),
    access: Array.from({ length: 18 }, (_, i) => at(0, 1.2 + i)),
  };
}

// Coordinates are evaluated only when the suppress recipe is invoked. Names
// are exact; the Group predicate cannot match a newly published lmp_* object.
export function schoolSuppress(key) {
  const layout = () => legacy(LM_POLY[key], LM_FACE[key], obbOf(LM_POLY[key]), key);
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  return {
    masses: 'all', names: ['lm_' + key], circles: () => layout().posts,
    groups(o) {
      if (!o.isGroup || o.name || o.children.length !== 5) return false;
      const old = layout(), th = Math.atan2(LM_FACE[key][0], LM_FACE[key][1]);
      if (!near(o.position.x, old.gate[0]) || !near(o.position.z, old.gate[1]) || !near(o.position.y, 2) ||
          !near(o.rotation.y, th) || !near(o.rotation.x, 0) || !near(o.rotation.z, 0) ||
          !near(o.scale.x, 1) || !near(o.scale.y, 1) || !near(o.scale.z, 1)) return false;
      const sizes = [[.9, 3.6, .9], [.9, 3.6, .9], [7.8, 1.2, 1], [14, 1.4, .4], [14, 1.4, .4]];
      const places = [[-4.4, 1.8, 0], [4.4, 1.8, 0], [0, 3.9, 0], [-11.5, .7, 0], [11.5, .7, 0]];
      return o.children.every((c, i) => {
        const p = c.geometry?.parameters;
        return c.isMesh && !c.name && p && near(p.width, sizes[i][0]) && near(p.height, sizes[i][1]) && near(p.depth, sizes[i][2]) &&
          c.position.toArray().every((v, j) => near(v, places[i][j])) &&
          c.rotation.x === 0 && c.rotation.y === 0 && c.rotation.z === 0 && c.scale.toArray().every(v => v === 1);
      });
    },
  };
}

function classroomMaterial(k, style) {
  const key = style + ':' + k.tier;
  if (surfaces.has(key)) return surfaces.get(key);
  const cv = document.createElement('canvas'), q = k.hi ? 1 : .5;
  cv.width = 512 * q; cv.height = 512 * q;
  const g = cv.getContext('2d'); g.scale(q, q);
  g.fillStyle = style === 'shutters' ? '#e6ca85' : '#e9e3ca'; g.fillRect(0, 0, 512, 512);
  // One 3.8m classroom bay / 3.6m storey. Painted reveals, ventilation and
  // corridor railings keep the silhouette budget available for separate wings.
  g.fillStyle = '#b3aa8d'; g.fillRect(0, 476, 512, 20);
  g.fillStyle = '#f6efdc'; g.fillRect(0, 462, 512, 17); g.fillRect(0, 0, 512, 28);
  g.fillStyle = '#b4a47c'; g.fillRect(78, 103, 354, 270);
  g.fillStyle = '#f4eedb'; g.fillRect(86, 96, 340, 268);
  g.fillStyle = '#425e63'; g.fillRect(104, 113, 303, 230);
  g.fillStyle = '#749294'; g.fillRect(112, 120, 287, 75);
  g.fillStyle = '#ece6ce'; g.fillRect(251, 113, 11, 230); g.fillRect(104, 223, 303, 10);
  if (style === 'shutters') {
    g.fillStyle = '#3c6955'; g.fillRect(52, 107, 49, 245); g.fillRect(411, 107, 49, 245);
    g.fillStyle = '#284c3c'; for (let i = 0; i < 15; i++) { g.fillRect(54, 115 + i * 15, 45, 4); g.fillRect(413, 115 + i * 15, 45, 4); }
    g.fillStyle = '#f6efdc'; g.fillRect(73, 358, 365, 14);
  } else {
    g.fillStyle = '#a6b9b1'; g.fillRect(0, 356, 512, 73);
    g.fillStyle = '#647b74'; for (let x = 12; x < 512; x += 40) g.fillRect(x, 358, 6, 70);
    g.fillStyle = '#f7f1dc'; g.fillRect(0, 350, 512, 9); g.fillRect(0, 424, 512, 9);
    g.fillStyle = '#d4c9a6'; g.fillRect(18, 29, 24, 433);
  }
  const texture = new k.THREE.CanvasTexture(cv); texture.colorSpace = k.THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = k.THREE.RepeatWrapping; texture.anisotropy = k.hi ? 8 : 4;
  const material = new k.THREE.MeshLambertMaterial({ map: texture, vertexColors: true });
  material.name = 'lm_school_classrooms'; surfaces.set(key, material); return material;
}

function fittedWing(P, e, spec) {
  const start = spec.start ?? 2, end = e.L - (spec.end ?? 2), front = 1.2, rear = front + spec.depth;
  // Test every cross-section before picking the longest contiguous interval.
  // This sees the actual concave polygon, including the narrow entrance arms.
  let run = null, longest = null;
  for (let s = start; s <= end + .01; s += .4) {
    let ok = true;
    for (let d = front - .25; d <= rear + .26; d += .35) {
      const p = e.at(s, d);
      if (!inside(p, P) || distance(p, P) < .55) { ok = false; break; }
    }
    if (ok) { if (run === null) run = s; if (!longest || s - run > longest[1] - longest[0]) longest = [run, s]; }
    else run = null;
  }
  if (!longest || longest[1] - longest[0] < 5) return null;
  const [a, b] = [longest[0] + .3, longest[1] - .3];
  return [e.at(a, front), e.at(b, front), e.at(b, rear), e.at(a, rear)];
}

function roof(B, ring, y, kind, k) {
  const r = ring.map(([x, z]) => k.toLocal(x, z));
  if (kind === 'flat') { B.mat('stucco').color(0xc6c5b6).flatPoly(r, y + .15); return; }
  const mid = (a, b) => a.map((v, j) => (v + b[j]) / 2);
  const width = Math.hypot(r[3][0] - r[0][0], r[3][1] - r[0][1]), rise = width * (kind === 'gable' ? .28 : .2);
  let a = mid(r[0], r[3]), b = mid(r[1], r[2]);
  if (kind === 'hip') {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.min(.3, width / L / 2), aa = a;
    a = a.map((v, j) => v + (b[j] - v) * t); b = b.map((v, j) => v + (aa[j] - v) * t);
  }
  const p = (v, h = y) => [v[0], h, v[1]], up = pts => { // enforce upward winding
    const [a, b, c] = pts, cy = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    B.poly(cy > 0 ? pts : [...pts].reverse());
  };
  B.mat('tileFR').color(COL.tileRed);
  up([p(r[0]), p(r[1]), p(b, y + rise), p(a, y + rise)]);
  up([p(r[2]), p(r[3]), p(a, y + rise), p(b, y + rise)]);
  if (kind === 'hip') { up([p(r[3]), p(r[0]), p(a, y + rise)]); up([p(r[1]), p(r[2]), p(b, y + rise)]); }
  else { B.mat('stucco').color(COL.stuccoCream); B.poly([p(r[0]), p(r[3]), p(a, y + rise)]); B.poly([p(r[2]), p(r[1]), p(b, y + rise)]); }
}

export function buildSchool(k, options) {
  const P = k.poly, o = k.obb, F = k.face;
  k.frame(o.cx, o.cz, Math.atan2(F[0], F[1]));
  const old = legacy(P, F, o, k.key), B = k.builder(), wings = [], solids = [];
  const facade = classroomMaterial(k, options.facade);
  for (const spec of options.wings) {
    const e = edge(P, spec.edge), ring = fittedWing(P, e, spec); if (!ring) continue;
    const R = ring.map(([x, z]) => k.toLocal(x, z)), H = spec.floors * 3.6;
    B.use('school_facade', facade).color(0xffffff);
    for (let i = 0; i < 4; i++) {
      const a = R[i], b = R[(i + 1) % 4], w = Math.hypot(b[0] - a[0], b[1] - a[1]);
      // prism's outward ordering for the site's winding, explicit metre UVs.
      const sign = R.reduce((sum, p, j) => sum + p[0] * R[(j + 1) % 4][1] - R[(j + 1) % 4][0] * p[1], 0);
      const p = sign > 0 ? b : a, q = sign > 0 ? a : b;
      B.quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], H, q[1]], [p[0], H, p[1]], [[0, 0], [w / 3.8, 0], [w / 3.8, spec.floors], [0, spec.floors]]);
    }
    roof(B, ring, H, spec.roof, k);
    const solid = k.solid(ring, H, { local: false }); solids.push(solid);
    wings.push({ ring, floors: spec.floors, height: H, roof: spec.roof, edge: spec.edge });
  }
  const [gx, gz] = k.toLocal(...old.gate);
  B.mat('stucco').color(COL.trimWhite);
  for (const x of [-4.4, 4.4]) B.box(gx + x, 1.8, gz, .9, 3.6, .9, { skip: ['bottom'] });
  B.color(0xe9d6a4).box(gx, 3.9, gz, 7.8, 1.2, 1, { skip: ['pz'] });
  for (const side of [-1, 1]) {
    const x = gx + side * 11.5;
    B.color(0xe5ca88).box(x, .7, gz, 14, 1.4, .4, { skip: ['bottom'] });
    solids.push(k.solid([[x - 7, gz - .2], [x + 7, gz - .2], [x + 7, gz + .2], [x - 7, gz + .2]], 1.4));
  }
  const titleId = options.title === CAMPUS_LABELS.thcsnq.vi ? 'thcsnq' : 'thcstp';
  const subtitleId = options.subtitle === CAMPUS_LABELS.thcsnq.en ? 'thcsnq' : 'thcstp';
  const absentSubtitle = options.subtitle === undefined || options.subtitle === '';
  if (CAMPUS_LABELS[titleId].vi !== options.title || !absentSubtitle && CAMPUS_LABELS[subtitleId].en !== options.subtitle) {
    throw TypeError('school_text_unknown');
  }
  const lettering = signMaterial(contentText(CAMPUS_LABELS, titleId, 'vi'), {
    sub: absentSubtitle ? '' : contentText(CAMPUS_LABELS, subtitleId, 'en'),
    w: 2048, h: 256, bg: '#28457d', fg: '#fff0cf', serif: false, border: '#e8d29e',
  });
  B.use('school_sign', lettering).color(0xffffff).quad([gx - 3.9, 3.3, gz + .501], [gx + 3.9, 3.3, gz + .501],
    [gx + 3.9, 4.5, gz + .501], [gx - 3.9, 4.5, gz + .501], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  for (const [x, z, r] of old.posts) k.collider(x, z, r, { local: false });
  // Fixed query set: sample ALL points before filtering, also when roadAt is 0
  // or a worker's first pass has no road data. No adaptive third worker pass.
  const local = P.map(([x, z]) => k.toLocal(x, z));
  const bounds = [Math.min(...local.map(p => p[0])), Math.max(...local.map(p => p[0])), Math.min(...local.map(p => p[1])), Math.max(...local.map(p => p[1]))];
  const candidates = [];
  for (let x = Math.ceil(bounds[0] / 5) * 5; x <= bounds[1]; x += 5) for (let z = Math.ceil(bounds[2] / 5) * 5; z <= bounds[3]; z += 5) {
    const p = k.toWorld(x, z);
    // Include the canopy/trunk clearance disc in the fixed road sample set.
    const roads = [[0, 0], [3.2, 0], [-3.2, 0], [0, 3.2], [0, -3.2]]
      .map(([dx, dz]) => k.roadAt(p[0] + dx, p[1] + dz));
    candidates.push({ p, road: Math.max(...roads), score: Math.hypot(x - gx, z - gz + 25) });
  }
  const trees = [];
  candidates.sort((a, b) => a.score - b.score);
  for (const { p, road } of candidates) {
    if (trees.length === 2) break;
    if (road > 0 || !inside(p, P) || distance(p, P) < 3 ||
        solids.some(r => inside(p, r) || distance(p, r) < 3.2) ||
        old.candidates.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 4) ||
        old.access.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 3.5) ||
        Math.hypot(p[0] - old.pole[0], p[1] - old.pole[1]) < 4 ||
        trees.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 7)) continue;
    // Variant 0 is exactly 1,056 / 562 tris at T3 / T1. Variant 1 is larger.
    k.plant('phuong', p[0], p[1], { h: 8.5, r: 3, variant: 0, exact: 1 }, { local: false }); trees.push(p);
  }
  return {
    center: [o.cx, o.cz], face: [...F], gate: old.gate, access: old.access, wings,
    signText: options.title, flagsAdded: 0, legacyTreeCandidates: old.candidates,
    trees: { count: trees.length, positions: trees, triangles: { 3: trees.length * 1056, 1: trees.length * 562 } },
    budget: { triangles: B.tris, calls: [...B.bufs.values()].filter(b => b.i.length).length },
  };
}
