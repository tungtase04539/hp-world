import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CH, triCount } from '../../js/models_kit.js';
import { VEHICLE_KIT_DATA as D } from '../../js/v2/vehicle_kit_data.js';

// Regression: BASE has D7 data, but no transit body builder or usable boarding/window apertures.
const { buildBusGeometry, buildFerryGeometry } = await import('../../js/v2/vehicle_kit_transit.js');
const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0', 'far'];
const near = (a, b, tolerance = 1e-5) => assert.ok(Math.abs(a - b) <= tolerance, `${a} != ${b} (+/- ${tolerance})`);
function partBounds(g, id) {
  const part = g.userData.parts.find(p => p.id === id);
  assert.ok(part, id);
  const b = new THREE.Box3(), p = g.getAttribute('position');
  for (let i = part.start; i < part.start + part.count; i++) b.expandByPoint(new THREE.Vector3().fromBufferAttribute(p, i));
  return b;
}
function hitAt(g, start, end) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), delta = b.sub(a);
  const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const hits = new THREE.Raycaster(a, delta.clone().normalize(), 0, delta.length()).intersectObject(new THREE.Mesh(g, m));
  m.dispose(); return hits;
}

test('G5f geometry: all D7 transit profiles have one finite body, bounded triangles, dimensions and lamp channels', () => {
  assert.equal(D.sourceHashes['d7/data/vehicles.json'], '3dfbcb13c25d555a253dc633bf8c27c85184103f4eb7f66492c82bd07e208931');
  assert.equal(D.sourceHashes['d7/data/liveries.json'], '70adf147d35af2a8790b49045a350636026a185c5b116090c0adaaf1a64761b7');
  const materials = new Map();
  for (const [kind, build] of [['city_bus', buildBusGeometry], ['do_ben_binh', buildFerryGeometry]]) for (const profile of profiles) {
    const g = build({ profile }), row = D.vehicles[kind];
    assert.ok(g.isBufferGeometry); assert.equal(g.groups.length, 0);
    assert.ok(triCount(g) > 0 && triCount(g) <= row.budgets.tris[profile], `${kind}/${profile}: ${triCount(g)}`);
    for (const name of ['position', 'normal', 'color', 'aKit']) {
      assert.ok(g.getAttribute(name)); assert.ok([...g.getAttribute(name).array].every(Number.isFinite), name);
    }
    assert.equal(g.getAttribute('aPaint2'), undefined);
    const size = g.boundingBox.getSize(new THREE.Vector3());
    near(size.z, row.dims.L, row.dims.L * .03);
    near(size.x, row.dims.W || row.dims.beam, (row.dims.W || row.dims.beam) * .03);
    assert.equal(g.userData.sockets, row.sockets, 'the generated immutable sockets are consumed directly');
    if (materials.has(kind)) assert.equal(g.userData.resources.material, materials.get(kind));
    else materials.set(kind, g.userData.resources.material);
    const channels = new Set(Array.from(g.getAttribute('aKit').array).filter((_, i) => i % 4 === 0));
    assert.ok(channels.has(CH.HEAD) && channels.has(CH.HEAD_CORE) && channels.has(CH.HEAD_LENS));
    if (kind === 'city_bus') {
      near(g.boundingBox.min.y, 0, .01); near(g.boundingBox.max.y, row.dims.H, row.dims.H * .03);
      assert.ok(channels.has(CH.TAIL) && channels.has(CH.TAIL_CORE) && channels.has(CH.TAIL_LENS));
      assert.ok(channels.has(CH.AMBER)); assert.equal(g.userData.wheels.length, 4);
      for (const w of g.userData.wheels) near(partBounds(g, w.id).min.y, 0, .01);
    } else {
      near(g.boundingBox.min.y, -.45); near(g.userData.waterlineY, 0); near(g.userData.draft, .45);
      near(partBounds(g, 'canopy').max.y, 2.30, .01);
      const mast = row.parts.find(p => p.id === 'mast_light');
      near(g.boundingBox.max.y, mast.p[1] + mast.s[1] / 2, .03);
    }
    g.dispose();
  }
});

test('G5f bus: every route/profile preserves cream paint, sockets, doors, open windows, floor and boarding steps', () => {
  const row = D.vehicles.city_bus;
  assert.deepEqual(row.doors.boardPoint, [-1.85, 0, 4.65]);
  assert.deepEqual(row.doors.alightPoint, [-1.85, 0, .5]);
  assert.deepEqual(row.sockets.driver.seat, [.55, 1.15, 4.35]);
  assert.equal(row.sockets.playerSeats.length, 6); assert.equal(row.sockets.standing.length, 3);
  assert.deepEqual(row.sockets.seatCamera.pos, [-.75, 1.55, 1]);
  for (const profile of profiles) for (const route of Object.keys(D.liveries.bus.routeBand)) {
    const g = buildBusGeometry({ profile, route, interior: true, doorsOpen: true });
    assert.ok(triCount(g) <= row.budgets.tris[profile], `${route}/${profile}: ${triCount(g)}`);
    assert.equal(g.userData.doors, row.doors);
    for (const p of g.userData.parts.filter(p => p.id.startsWith('door_'))) assert.ok(partBounds(g, p.id).max.x < 0);
    const colours = g.getAttribute('color'), parts = g.userData.parts;
    const belt = parts.find(p => p.id === 'belt_l'); assert.ok(belt);
    const expected = new THREE.Color(D.liveries.bus.routeBand[route].hex);
    const tint = g.userData.resources.instanceColor;
    assert.equal(g.getAttribute('aKit').getX(belt.start), CH.PAINT, 'existing instanceColor carries the route band');
    near(colours.getX(belt.start) * tint.r, expected.r); near(colours.getY(belt.start) * tint.g, expected.g); near(colours.getZ(belt.start) * tint.b, expected.b);
    const paint = new THREE.Color(D.colourTokens['bus.cream']);
    const lower = parts.find(p => p.id === 'body_lower'); assert.ok(lower);
    assert.equal(g.getAttribute('aKit').getX(lower.start), CH.FIX, 'cream body remains fixed across route instances');
    near(colours.getX(lower.start), paint.r); near(colours.getY(lower.start), paint.g); near(colours.getZ(lower.start), paint.b);
    if (profile !== 'far') {
      assert.equal(g.userData.interior.seats, 6); assert.ok(g.userData.interior.triangles <= row.budgets.interiorWhenRiding[profile]);
      near(partBounds(g, 'driver_seat').max.y, row.sockets.driver.seat[1]);
      for (const seat of row.sockets.playerSeats) near(partBounds(g, seat.id).max.y, seat.p[1]);
      for (const p of row.sockets.standing) {
        const hits = hitAt(g, [p[0], p[1] + .1, p[2]], [p[0], p[1] - .1, p[2]]);
        assert.ok(hits.length, 'standing socket must have a floor'); near(hits[0].point.y, p[1]);
      }
      for (const z of [4.65, .5]) for (const y of [.6, 1.4, 2]) {
        const hits = hitAt(g, [-2, y, z], [-1.18, y, z]);
        assert.equal(hits.length, 0, `open door must clear the kerb skin: ${profile}/${z}/${y}`);
      }
      const camera = row.sockets.seatCamera;
      assert.equal(hitAt(g, camera.pos, camera.lookAt).length, 0, `${profile}: seat camera must see through the kerb window`);
      near(partBounds(g, 'floor').max.y, row.dims.floorAtDoor);
      for (const id of ['step_front', 'step_mid']) {
        const b = partBounds(g, id); assert.ok(b.max.y > 0 && b.max.y < row.dims.floorAtDoor); assert.ok(b.max.x < 0);
      }
    }
    assert.equal(g.userData.overlays.display.triangles, profile === 'far' ? 0 : 8);
    g.dispose();
  }
  const closed = buildBusGeometry({ profile: 'T1', doorsOpen: false });
  assert.ok(hitAt(closed, [-2, 1.4, 4.65], [-1.18, 1.4, 4.65]).length > 0); closed.dispose();
});

test('G5f ferry: benches, boatman, bikes, boarding, canopy and both bow-eye attachments retain D7 identity', () => {
  const row = D.vehicles.do_ben_binh;
  const g = buildFerryGeometry({ profile: 'T3' });
  assert.deepEqual(g.userData.sockets.boardPoint, [0, .32, 4.6]);
  assert.deepEqual(g.userData.sockets.boatman.stand, [.55, .32, -4.1]);
  assert.equal(g.userData.sockets.boatman.npc, 'n31_bac_hai');
  assert.equal(g.userData.sockets.passengerSeats.length, 12); assert.equal(g.userData.sockets.bikeBays.length, 2);
  for (const id of ['bench_l', 'bench_r', 'helm', 'deck', 'engine_box', 'nav_port', 'nav_starboard']) assert.ok(g.userData.parts.some(p => p.id === id));
  assert.ok(partBounds(g, 'nav_port').min.x > 0); assert.ok(partBounds(g, 'nav_starboard').max.x < 0);
  for (const id of ['bench_l', 'bench_r']) near(partBounds(g, id).max.y, .75);
  for (const p of [...g.userData.sockets.bikeBays, g.userData.sockets.boardPoint]) {
    const hits = hitAt(g, [p[0], p[1] + .4, p[2]], [p[0], p[1] - .1, p[2]]);
    assert.ok(hits.length, 'boarding and bike sockets must have a clear deck'); near(hits[0].point.y, p[1]);
  }
  const eyes = g.userData.overlays.bowEyes;
  assert.equal(g.userData.hullSections.length, 7, 'D7 near hull uses seven loft sections');
  assert.equal(eyes.triangles, 4); assert.equal(eyes.calls, 1);
  assert.deepEqual(eyes.parts.map(p => p.id), ['eye_l', 'eye_r']);
  assert.deepEqual(eyes.parts.map(p => p.p), row.parts.filter(p => /^eye_/.test(p.id)).map(p => p.p));
  assert.ok(Object.isFrozen(g.userData.sockets)); g.dispose();
});

test('G5f ownership: caller body disposal and edits cannot corrupt cached templates or another variant', () => {
  for (const build of [buildBusGeometry, buildFerryGeometry]) {
    const a = build({ profile: 'T1' }), b = build({ profile: 'T1' });
    assert.notEqual(a, b); assert.notEqual(a.attributes.position.array, b.attributes.position.array);
    assert.equal(a.userData.resources.material, b.userData.resources.material);
    const x = b.attributes.position.getX(0); a.attributes.position.setX(0, 999);
    near(b.attributes.position.getX(0), x); a.dispose();
    const c = build({ profile: 'T1' }); near(c.attributes.position.getX(0), x); b.dispose(); c.dispose();
    assert.throws(() => build({}), /profile/i); assert.throws(() => build({ profile: 'phone' }), /profile/i);
  }
  assert.throws(() => buildBusGeometry({ profile: 'T1', route: '99' }), /route/i);
  assert.throws(() => buildBusGeometry({ profile: 'T1', interior: 1 }), /interior/i);
});
