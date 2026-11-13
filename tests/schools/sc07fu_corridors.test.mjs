await import('../net/register.mjs');

const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('three');
const { SCHOOLS } = await import('../../js/schools/data.js');
const { schoolClaimPolys } = await import('../../js/schools/flag.js');
const { initSchools } = await import('../../js/schools/index.js');
const { plan } = await import('../../js/schools/plan.js');
const { contentTable, contentText, uiPlain } = await import('../../js/shared/ui_text.js');
const { parseCeremonyTable } = await import('../../js/nq/shared/ceremony.js');
const { claimPoly } = await import('../../js/claims.js');
const { buildProps } = await import('../../js/props.js');
const { ROADS_DT } = await import('../../js/mapdata.js');
const read = path => JSON.parse(readFileSync(new URL('../../' + path, import.meta.url)));
const names = contentTable(read('content/schools/names.json'), 'content/schools/names.json');
const decorTable = contentTable(read('content/schools/decor.json'), 'content/schools/decor.json');
const ceremonyTable = parseCeremonyTable(read('content/nq/ceremony.json'));
const core = SCHOOLS.filter(s => s.zone === 'core');
// SC07's OFF-world obstacles remain outside this school-owner regression.
const offWorldObstructions = ['n6953632305', 'n6959335300', 'w241574815', 'w241574835', 'w242055607', 'w242192608'];

function documentStub() {
  const canvases = [], face = { family: 'Be Vietnam Pro', weight: '700', status: 'loaded', unicodeRange: 'U+0000-FFFF' };
  const fonts = { load: async () => [face], *[Symbol.iterator]() { yield face; }, addEventListener() {}, removeEventListener() {} };
  return { canvases, fonts, addEventListener() {}, removeEventListener() {}, createElement(tag) {
    assert.equal(tag, 'canvas');
    const drawn = [];
    const ctx = new Proxy({ font: '',
      measureText(s) { const px = Number.parseFloat(this.font.replace(/^700\s+/, '')) || 32;
        return { width: s.length * px * .5, actualBoundingBoxAscent: px * .72, actualBoundingBoxDescent: px * .17 }; },
      fillText(s) { drawn.push(s); },
    }, { get: (target, key) => key in target ? target[key] : () => {} });
    const canvas = { width: 0, height: 0, drawn, getContext: () => ctx };
    canvases.push(canvas); return canvas;
  } };
}

function setup(rows, tier = 3) {
  const scene = new THREE.Scene(), colliders = [], solids = [], world = { lmMasses: [] }, doc = documentStub();
  const h = initSchools(world, { scene, tier, schools: rows, names, decorTable, ceremonyTable, flagOn: true,
    viewer: () => rows[0].gate, groundHeightNoDeck: () => 2, clock: () => 0, now: () => 1794488400000, doc,
    addCollider: (x, z, r) => colliders.push({ x, z, r }), lmSolid: (ring, key) => solids.push({ ring, key }),
  });
  return { h, scene, colliders, solids, doc };
}

function segmentDistance(x, z, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
function solidHit(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j], b = ring[i];
    if (segmentDistance(x, z, a, b) < .4 - 1e-8) return true;
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}
function corridor(gate, colliders, solids) {
  const hits = [];
  // Positive d faces the street: +3 m outside through -4 m inside.
  // The central player disc already sweeps a 0.8 m passage. Also check the
  // +/-0.4 m edge tracks, so lateral clipping cannot hide behind the centre.
  const nx = Math.sin(gate.th), nz = Math.cos(gate.th);
  for (let step = -40; step <= 30; step++) for (const side of [-.4, 0, .4]) {
    const d = step / 10, x = gate.x + nx * d + nz * side, z = gate.z + nz * d - nx * side;
    const circles = colliders.filter(c => Math.hypot(x - c.x, z - c.z) < c.r + .4 - 1e-8);
    const blocks = solids.filter(s => solidHit(x, z, s.ring));
    if (circles.length || blocks.length) hits.push({ d, side, x, z, circles, blocks: blocks.map(s => s.key) });
  }
  return hits;
}

test('SC07FU registered school names survive a real detail commit and paint', async () => {
  const school = core.find(s => s.id === 'r14484151'), before = JSON.stringify(names), f = setup([school]);
  try {
    for (let i = 0; i < 8; i++) await Promise.resolve();
    assert.doesNotThrow(() => { for (let i = 0; i < 60; i++) f.h.tick(1 / 60, i / 60); });
    assert.deepEqual(f.h.resident(), [school.id]);
    assert.ok(f.h.debug().merges > 0);
    assert.equal(f.h.debug().signSlots, 1);
    assert.ok(f.doc.canvases.some(c => c.drawn.join(' ') === uiPlain(contentText(names, school.id, 'vi'))));
    assert.equal(JSON.stringify(names), before);
    assert.throws(() => contentText({ ...names }, school.id, 'vi'), /ui_text_unregistered/);
  } finally { f.h.dispose(); }
});

// Preserve road indices and complete polylines: prop seeds and car continuity
// must reproduce the actual r=0.85 car owner, rather than a hand-made circle.
const localRoads = ROADS_DT.map(r => ({ ...r,
  pts: r.pts.some(p => Math.hypot(p[0] - 593, p[1] - 791) < 220) ? r.pts : [r.pts[0]],
}));
function props(existing = []) {
  const scene = new THREE.Scene(), colliders = [...existing];
  const result = buildProps({ scene, LAND_H: 2, ROADS_DT: localRoads, groundHeightNoDeck: () => 2,
    isWater: () => false, lakeSD: () => 1000, useRealFootprints: false, colliders,
    addCollider: (x, z, r) => colliders.push({ x, z, r }),
  });
  try { return { colliders, cars: result.parkedCars }; }
  finally {
    const geometries = new Set(), materials = new Set();
    scene.traverse(o => { if (o.geometry) geometries.add(o.geometry); for (const m of [o.material].flat().filter(Boolean)) materials.add(m); });
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    scene.clear();
  }
}

test('SC07FU w240409589 entrance prevents the actual parked-car source', () => {
  for (const [poly, name] of schoolClaimPolys()) claimPoly(poly, 'landmark', name);
  const school = core.find(s => s.id === 'w240409589'), gate = plan(school, 3).gate;
  const control = props();
  const originalCar = c => c.r === .85 && Math.hypot(c.x - 594.574389, c.z - 792.054911) < .001;
  assert.ok(control.colliders.some(originalCar), 'control must reproduce the native SC07 parked car');
  assert.ok(corridor(gate, control.colliders, []).length > 0);
  const f = setup([school]);
  try {
    const after = props(f.colliders);
    assert.ok(!after.colliders.some(originalCar), 'entrance reservation must reject the car owner at placement');
    assert.deepEqual(corridor(gate, after.colliders, f.solids), []);
    assert.ok(after.cars.length > 0, 'nearby permitted parking remains');
  } finally { f.h.dispose(); }
});

for (const tier of [0, 1, 2, 3]) test('SC07FU every core gate clears school circles and blocks at T' + tier, t => {
  const f = setup(core, tier), failures = [];
  try {
    for (const school of core) {
      const gate = plan(school, tier).gate, hits = corridor(gate, f.colliders, f.solids);
      if (hits.length) failures.push({ id: school.id, hits: hits.length, first: hits[0] });
    }
    t.diagnostic(JSON.stringify({ core: core.length, samplesPerGate: 213, radius: .4, offWorldObstructions, failures }));
    assert.deepEqual(failures, [], 'school owners must preserve every core entrance, including r14484151 and w240409589');
  } finally { f.h.dispose(); }
});
