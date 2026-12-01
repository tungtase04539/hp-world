// js/rp_props.js — D1-17b: 12 held items of the role-play wardrobe (DOT1_SPEC §2.4, §3 D1-17b).
// Self-made procedural geometry only: no texture, no text/logo, ≤ 300 triangles per prop, castShadow = false.
// ONE small Mesh is attached to a hand bone while holding something (main pass +1 draw call, shadow pass +0).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { propById } from './shared/roleplay.js';
import { tube, box, ell, quad, beam } from './models_kit.js';

// Bone the prop hangs from (character.js bone names) + local grip point. The forearm bone's origin is the elbow;
// its hand is ≈ (-0.01, -0.25, 0.035) further down.
export const PROP_BONE = Object.freeze({ right: 'foreR', both: 'foreR', shoulder: 'torso', back: 'torso' });
export const PROP_ANCHOR = Object.freeze({
  foreR: Object.freeze([-0.02, -0.26, 0.05]),
  torso: Object.freeze([0, 0.37, 0]),
});

// Self-made colours, all ≥ 48 RGB distance from BRAND_COLORS (same rule as the outfit table).
const C = Object.freeze({
  glass: 0xd9e6ea, tea: 0xa5641e, ice: 0xeef6f8, straw: 0xe8e4d8,
  bread: 0xd9a24a, breadCut: 0xf0d0a0,
  wood: 0x8a6a3a, basket: 0xb08a4a, rope: 0x6a5a3a,
  parcel: 0xa8763e, tape: 0xd8d0b8,
  phone: 0x1a1d22, screen: 0x9fd8e8,
  pole: 0xc8c0a8, flag: 0xc23a4a,
  steel: 0x9aa0a8, rubber: 0x2a2c30,
  guitar: 0xb06a3a, neck: 0x6a4a2a, head: 0x2a2320, strings: 0xd8d0b8,
  fan: 0xd8b06a, fanRib: 0x8a5a2a,
  rod: 0x5a4a3a, reel: 0x8a8f96,
  broomStick: 0xb08a4a, bristle: 0xc9a24a, band: 0x6a4a2a,
  canopy: 0x7a3a5a, shaft: 0x555a60, grip: 0x3a3028,
});
const _col = new THREE.Color();

// Non-indexed geometry + one flat vertex colour → every prop part merges with mergeGeometries(parts, false).
function part(g, hex) {
  let h = g;
  if (h.index) { h = g.toNonIndexed(); g.dispose(); }
  h.deleteAttribute('uv');
  const n = h.attributes.position.count;
  _col.setHex(hex);
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _col.r; a[i * 3 + 1] = _col.g; a[i * 3 + 2] = _col.b; }
  h.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  return h;
}
const tri = (positions) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
};

// One builder per prop key (id 1..12). Grip = origin, +Y up, +Z forward.
const BUILDERS = {
  iced_tea: () => [
    part(tube([{ p: [0, -0.06, 0], rx: 0.035, rz: 0.035 }, { p: [0, 0.03, 0], rx: 0.04, rz: 0.04 },
      { p: [0, 0.09, 0], rx: 0.038, rz: 0.038 }], 7, { capA: true, capB: false }), C.glass),
    part(box(0.02, 0.06, 0.02, 0.005, 0.05, 0), C.tea),          // trà đá trong cốc
    part(box(0.035, 0.03, 0.025, -0.01, 0.075, 0.01), C.ice),
    part(box(0.008, 0.2, 0.008, 0.018, 0.12, 0, 0, 0, -0.28), C.straw),
  ],
  banh_mi: () => [
    part(ell([0, 0.01, 0], 0.05, 0.055, 0.15, 7, 5), C.bread),
    part(box(0.012, 0.006, 0.12, 0, 0.062, 0.01), C.breadCut),
  ],
  carry_pole: () => [
    part(box(1.8, 0.035, 0.035, 0, 0.03, 0), C.wood),
    part(tube([{ p: [-0.8, -0.33, 0], rx: 0.08, rz: 0.08 }, { p: [-0.8, -0.16, 0], rx: 0.1, rz: 0.1 }], 6, { capA: true, capB: false }), C.basket),
    part(tube([{ p: [0.8, -0.33, 0], rx: 0.08, rz: 0.08 }, { p: [0.8, -0.16, 0], rx: 0.1, rz: 0.1 }], 6, { capA: true, capB: false }), C.basket),
    part(box(0.012, 0.17, 0.012, -0.8, 0.05, 0), C.rope),
    part(box(0.012, 0.17, 0.012, 0.8, 0.05, 0), C.rope),
  ],
  parcel: () => [
    part(box(0.24, 0.18, 0.16, 0, 0.09, 0), C.parcel),
    part(box(0.04, 0.185, 0.165, 0, 0.09, 0), C.tape),
  ],
  phone: () => [
    part(box(0.075, 0.14, 0.012, 0, 0.06, 0), C.phone),
    part(box(0.065, 0.12, 0.003, 0, 0.06, 0.008), C.screen),
  ],
  guide_flag: () => [
    part(box(0.015, 0.55, 0.015, 0, 0.2, 0), C.pole),
    part(tri([0, 0.45, 0, 0, 0.31, 0.22, 0, 0.17, 0]), C.flag),
  ],
  wrench: () => [
    part(box(0.05, 0.24, 0.022, 0, 0.1, 0), C.steel),
    part(box(0.11, 0.045, 0.026, 0, 0.235, 0), C.steel),
    part(box(0.028, 0.06, 0.026, -0.041, 0.27, 0), C.steel),
    part(box(0.028, 0.06, 0.026, 0.041, 0.27, 0), C.steel),
  ],
  guitar: () => [
    part(ell([0, 0.02, 0], 0.15, 0.18, 0.05, 7, 4), C.guitar),
    part(box(0.045, 0.45, 0.03, 0, 0.34, 0), C.neck),
    part(box(0.065, 0.12, 0.035, 0, 0.61, 0), C.head),
    part(box(0.02, 0.52, 0.004, 0, 0.33, 0.017), C.strings),
    part(box(0.05, 0.02, 0.01, 0.06, 0.2, -0.01), C.rubber),
  ],
  hand_fan: () => [
    part(box(0.018, 0.14, 0.014, 0, 0.02, 0), C.fanRib),
    part(quad([-0.07, 0.12, 0], [0.07, 0.12, 0], [0.13, 0.32, 0], [-0.13, 0.32, 0]), C.fan),
    part(beam([-0.1, 0.2, 0.002], [0.0, 0.12, 0.002], 0.006, 0.004), C.fanRib),
    part(beam([0.0, 0.12, 0.002], [0.1, 0.2, 0.002], 0.006, 0.004), C.fanRib),
  ],
  fishing_rod: () => [
    part(tube([{ p: [0, -0.35, 0], rx: 0.009, rz: 0.009 }, { p: [0, 0.2, 0.1], rx: 0.006, rz: 0.006 },
      { p: [0, 0.85, 0.32], rx: 0.003, rz: 0.003 }], 4, { capA: false, capB: false }), C.rod),
    part(box(0.02, 0.12, 0.02, 0, -0.32, 0), C.grip),
    part(tube([{ p: [0.035, 0.02, 0], rx: 0.03, rz: 0.03 }, { p: [0.035, 0.02, 0.02], rx: 0.03, rz: 0.03 }], 6, { capA: false, capB: true }), C.reel),
  ],
  broom: () => [
    part(box(0.025, 1.0, 0.025, 0, 0.45, 0), C.broomStick),
    part(tube([{ p: [0, -0.2, 0], rx: 0.055, rz: 0.022 }, { p: [0, -0.02, 0], rx: 0.095, rz: 0.032 }], 6, { capA: true, capB: false }), C.bristle),
    part(box(0.065, 0.03, 0.025, 0, -0.005, 0), C.band),
  ],
  umbrella: () => [
    part(box(0.015, 1.0, 0.015, 0, 0.5, 0), C.shaft),
    part(tube([{ p: [0, 0.72, 0], rx: 0.32, rz: 0.32 }, { p: [0, 0.85, 0], rx: 0.19, rz: 0.19 },
      { p: [0, 0.95, 0], rx: 0.02, rz: 0.02 }], 8, { capA: false, capB: true }), C.canopy),
    part(box(0.06, 0.03, 0.03, 0, 0.0, 0.03), C.grip),
  ],
};
let _mat = null;
export function propMaterial() {
  if (!_mat) _mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, name: 'hp_rp_prop' });
  return _mat;
}

// Geometry for a prop id (1..12); null for id 0 / invalid. Non-indexed, vertex colours, ≤ 300 triangles.
export function propGeometry(id) {
  const p = propById(id);
  const build = p && p.id ? BUILDERS[p.key] : null;
  if (!build) return null;
  const parts = build();
  const g = mergeGeometries(parts, false);
  for (const x of parts) x.dispose();
  if (!g) return null;
  g.computeBoundingSphere();
  g.userData.rpProp = p.id;
  return g;
}

// Triangle count of a prop (0 for "nothing" / invalid).
export function propTriangles(id) {
  const g = propGeometry(id);
  if (!g) return 0;
  const n = g.attributes.position.count / 3;
  g.dispose();
  return n;
}

// ONE ready-to-attach mesh; castShadow/receiveShadow off (rule §0.9: main pass +1, shadow pass +0).
export function makePropMesh(id) {
  const g = propGeometry(id);
  if (!g) return null;
  const m = new THREE.Mesh(g, propMaterial());
  m.name = 'rp_prop';
  m.castShadow = false;
  m.receiveShadow = false;
  m.userData.rpProp = id;
  return m;
}
