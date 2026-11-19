import assert from 'node:assert/strict';
import { beforeRoadclear1World } from './roadclear1_oracles.mjs'; // ROADCLEAR1: separately proven successor.

export const HVT1_PROP_CHANGES = [
  ["    // HVT1: authored parking lots share the rule; detach their two prebuilt body colliders.\n    if (gateClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95)) || bridgeClearanceAt(c.x, c.z, Math.hypot(CAR_LEN[mi] / 2, .95))) {\n      for (const d of [-1.3, 1.3]) {\n        const x = c.x + Math.sin(c.heading) * d, z = c.z + Math.cos(c.heading) * d;\n        const hit = ctx.colliders?.find(q => q.r === .85 && Math.hypot(q.x - x, q.z - z) < .01);\n        if (hit) hit.x = hit.z = 1e7;\n      }\n      continue;\n    }\n", ''],
  ["import { gateClearanceAt } from './gate_clearance.js'; // HVT1\n", ''],
  ["import { bridgeClearanceAt } from './bridge_clearance.js'; // HVT1\n", ''],
  ['  const avoid = (x, z) => !!gateClearanceAt(x, z, .35) || !!bridgeClearanceAt(x, z, .35) || !!ctx.avoid?.(x, z); // HVT1\n', '  const avoid = ctx.avoid || (() => false);\n'],
  ['    if (gateClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95)) || bridgeClearanceAt(x, z, Math.hypot(len / 2, mi === 6 ? 1.26 : .95))) continue; // HVT1: whole parked body\n', ''],
];
export function beforeHvt1Props(s) {
  for (const [added, old] of HVT1_PROP_CHANGES) {
    assert.equal(s.split(added).length, 2, 'one reviewed HVT1 addition');
    s = s.replace(added, old);
  }
  return s;
}

// HVT1 item 2: the procedural island is a world.js-owned prop spawner.
// These are the only two reviewed world additions; the full base SHA is tested.
export const HVT1_WORLD_ADDITIONS = [
  "import { bridgeClearanceAt } from './bridge_clearance.js'; // HVT1\n",
  "      if (bridgeClearanceAt(x, z, 1.5)) return false; // HVT1: whole planted cell, every ramp level\n",
];
export function beforeHvt1World(source) {
  if (source.includes("import { clipBridgePaving }")) source = beforeRoadclear1World(source); // ROADCLEAR1
  for (const addition of HVT1_WORLD_ADDITIONS) {
    assert.equal(source.split(addition).length, 2, 'one exact reviewed HVT1 world addition');
    source = source.replace(addition, '');
  }
  return source;
}

// HVT1 item 3: exact reviewed bridge support, rail opening and render hooks.
export const HVT1_BRIDGE_CHANGES = [
  [
    "import * as THREE from 'three';\nimport { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';\nimport { hvtTurnaround, hvtEndBlock, hvtMedianOpen, hvtRailRuns } from './hvt_turnaround.js'; // HVT1\nimport { buildHvtTurnaround } from './lm/cau_hoang_van_thu_turnaround.js'; // HVT1\n\nexport const DECK_DEPTH = { span: 1.9, ramp: 1.35 };\n",
    "import * as THREE from 'three';\nimport { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';\n\nexport const DECK_DEPTH = { span: 1.9, ramp: 1.35 };\n"
  ],
  [
    "\nexport function makeDeckIndex(ways) {\n  const hvtEnd = hvtTurnaround(ways); // HVT1: shared support for both movement and the visible median opening.\n  if (hvtEnd) ways = [...ways, hvtEnd.way];\n  // Landmark terraces are JSON plans. Keep their index separate from bridge\n  // segments: nearestInfo/nearestAt/segAt must remain ground-spawn queries.\n",
    "\nexport function makeDeckIndex(ways) {\n  // Landmark terraces are JSON plans. Keep their index separate from bridge\n  // segments: nearestInfo/nearestAt/segAt must remain ground-spawn queries.\n"
  ],
  [
    "  }\n  return {\n    segs, terraces, hvtEnd,\n    addTerrace(spec) {\n      // Own a plain-data copy: worker packets and IDB cache entries stay immutable.\n",
    "  }\n  return {\n    segs, terraces,\n    addTerrace(spec) {\n      // Own a plain-data copy: worker packets and IDB cache entries stay immutable.\n"
  ],
  [
    "    // \"\u0111i\u1ec3m m\u1edbi n\u1eb1m c\u1ea1nh way c\u0169\" ch\u1eb7n nh\u1ea7m \u1edf ch\u1ed7 n\u1ed1i d\u1ed1c \u2194 v\u00f2ng xo\u1eafn: v\u00f2ng cong, d\u1ed1c r\u1eddi ti\u1ebfp tuy\u1ebfn \u2014 tools: r5/parapet4.mjs.)\n    crossesParapet(x0, z0, x1, z1, yRef) {\n      if (hvtEndBlock(hvtEnd, x0, z0, x1, z1, yRef)) return true; // HVT1: visible construction boundary.\n      if (hvtMedianOpen(hvtEnd, x0, z0, x1, z1, yRef)) return false;\n      const a = segAt(x0, z0, yRef); if (a < 0 || !segs[a][8]) return false;\n      const b = segAt(x1, z1, yRef); return b >= 0 && segs[b][8] === 1 && segs[b][7] !== segs[a][7];\n",
    "    // \"\u0111i\u1ec3m m\u1edbi n\u1eb1m c\u1ea1nh way c\u0169\" ch\u1eb7n nh\u1ea7m \u1edf ch\u1ed7 n\u1ed1i d\u1ed1c \u2194 v\u00f2ng xo\u1eafn: v\u00f2ng cong, d\u1ed1c r\u1eddi ti\u1ebfp tuy\u1ebfn \u2014 tools: r5/parapet4.mjs.)\n    crossesParapet(x0, z0, x1, z1, yRef) {\n      const a = segAt(x0, z0, yRef); if (a < 0 || !segs[a][8]) return false;\n      const b = segAt(x1, z1, yRef); return b >= 0 && segs[b][8] === 1 && segs[b][7] !== segs[a][7];\n"
  ],
  [
    "    for (const sg of [-1, 1]) {\n      const li = sg * (hw - PAR), lo = sg * hw;\n      // HVT1: only the two inward parapets open; their outer rails stay intact.\n      const railRuns = index.hvtEnd && b.kind === 'span' && sg === -1 ? hvtRailRuns(F, index.hvtEnd) : [F];\n      for (const F of railRuns) {\n      // m\u1eb7t ngo\u00e0i (t\u1eeb \u0111\u00e1y d\u1ea7m l\u00ean) \u2192 \u0111\u1ec9nh g\u1edd \u2192 m\u1eb7t trong (xu\u1ed1ng m\u1eb7t nh\u1ef1a). sweep: ph\u00e1p tuy\u1ebfn = h\u01b0\u1edbng \u0111o\u1ea1n m\u1eb7t c\u1eaft quay\n      // CHI\u1ec0U KIM \u0110\u1ed2NG H\u1ed2 90\u00b0 trong m\u1eb7t (l ph\u1ea3i, y l\u00ean) \u21d2 m\u1eb7t c\u1eaft \u0111i NG\u01af\u1ee2C chi\u1ec1u kim \u0111\u1ed3ng h\u1ed3 = ph\u00e1p tuy\u1ebfn ra ngo\u00e0i.\n",
    "    for (const sg of [-1, 1]) {\n      const li = sg * (hw - PAR), lo = sg * hw;\n      // m\u1eb7t ngo\u00e0i (t\u1eeb \u0111\u00e1y d\u1ea7m l\u00ean) \u2192 \u0111\u1ec9nh g\u1edd \u2192 m\u1eb7t trong (xu\u1ed1ng m\u1eb7t nh\u1ef1a). sweep: ph\u00e1p tuy\u1ebfn = h\u01b0\u1edbng \u0111o\u1ea1n m\u1eb7t c\u1eaft quay\n      // CHI\u1ec0U KIM \u0110\u1ed2NG H\u1ed2 90\u00b0 trong m\u1eb7t (l ph\u1ea3i, y l\u00ean) \u21d2 m\u1eb7t c\u1eaft \u0111i NG\u01af\u1ee2C chi\u1ec1u kim \u0111\u1ed3ng h\u1ed3 = ph\u00e1p tuy\u1ebfn ra ngo\u00e0i.\n"
  ],
  [
    "        }\n        s += L;\n      }\n      }\n    }\n",
    "        }\n        s += L;\n      }\n    }\n"
  ],
  [
    "  const topMat = new THREE.MeshLambertMaterial({ map: deckTexture() });\n  addMesh(top, topMat, 'bridge_group_deck');\n  stats.hvtTurnaround = buildHvtTurnaround(scene, index.hvtEnd, topMat, { THREE, mergeGeometries }); // HVT1\n  stats.tris += stats.hvtTurnaround.triangles;\n  addMesh(top2, new THREE.MeshLambertMaterial({ map: deckTexture(true) }), 'bridge_group_deck2');\n  addMesh(walk, new THREE.MeshLambertMaterial({ map: tileTexture() }), 'bridge_group_walk');\n",
    "  const topMat = new THREE.MeshLambertMaterial({ map: deckTexture() });\n  addMesh(top, topMat, 'bridge_group_deck');\n  addMesh(top2, new THREE.MeshLambertMaterial({ map: deckTexture(true) }), 'bridge_group_deck2');\n  addMesh(walk, new THREE.MeshLambertMaterial({ map: tileTexture() }), 'bridge_group_walk');\n"
  ]
];
export function beforeHvt1Bridges(source) {
  for (const [added, old] of HVT1_BRIDGE_CHANGES) {
    assert.equal(source.split(added).length, 2, 'one exact reviewed HVT1 bridge hunk');
    source = source.replace(added, old);
  }
  return source;
}
