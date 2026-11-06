import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { createTransitMeshes, transitGeometryPort } from '../../js/v2/transit_meshes.js';
import { VEHICLE_KIT_DATA as data } from '../../js/v2/vehicle_kit_data.js';
import { busesFor } from '../../js/shared/v2/world/schedule.js';

const tables = Object.fromEntries(['transit', 'transit_geo', 'world_v2'].map(k =>
  [k, JSON.parse(readFileSync(new URL('../../content/v2/' + k + '.json', import.meta.url)))]));
function fixture() {
  const context = globalThis.document.createElement('canvas').getContext('2d'), images = [];
  const doc = { createElement(tag) {
    if (tag === 'img') {
      const img = { naturalWidth: 420, naturalHeight: 220, set src(url) { this.url = url; queueMicrotask(() => this.onload?.()); } };
      images.push(img); return img;
    }
    return { width: 0, height: 0, getContext: () => context };
  } };
  return { doc, images, scene: new THREE.Scene(), camera: { position: { x: 0, z: 0 } } };
}

test('G15d ALL bus/ferry calls include display/eye quads: at most 4/3 on every D7 profile, bounded 17/9 instance capacities', async () => {
  for (const profile of ['T0', 'T1', 'T2M', 'T2', 'T3']) {
    const tier = { T0: 0, T1: 1, T2M: 2, T2: 2, T3: 3 }[profile], f = fixture(), buses = busesFor(tables, tier);
    const m = createTransitMeshes({ ...f, tier, profile, buses, tables, roadY: () => 2, waterY: () => 0 }); await m.ready;
    const states = buses.map((b, i) => ({ ...b, x: i < 2 ? 10 + i * 5 : 200, z: 0, yaw: 0, phase: i === 1 ? 'dwell' : 'drive' }));
    m.update(states, [{ boatIndex: 0, x: 10, z: 0, yaw: 0 }, { boatIndex: 1, x: 200, z: 0, yaw: 0 }]);
    const s = m.stats();
    assert.equal(s.busCalls, 4); assert.equal(s.ferryCalls, 3); assert.equal(s.calls, 7);
    assert.equal(s.capacity.buses, tier <= 1 ? 9 : 17); assert.equal(s.capacity.boats, 2);
    assert.ok(s.geometryBytes > 0); assert.equal(s.textureBytes, 512 * 768 * 4 + 420 * 220 * 4 + 16);
    assert.equal(s.textureMipEstimateBytes, 512 * 768 * 4 * 4 / 3 + 420 * 220 * 4 + 16);
    assert.ok(s.triangles > 0); assert.equal(f.images.length, 1);
    assert.equal(m.bus.sockets, data.vehicles.city_bus.sockets); assert.equal(m.bus.doors, data.vehicles.city_bus.doors);
    assert.equal(m.bus.dimensions, data.vehicles.city_bus.dims); assert.equal(m.ferry.sockets, data.vehicles.do_ben_binh.sockets);
    assert.equal(m.ferry.dimensions, data.vehicles.do_ben_binh.dims); assert.ok(m.bus.doors.boardPoint[0] < 0);
    for (const child of m.group.children) {
      assert.equal(child.userData.gfxSys, 'actors');
      assert.equal(child.castShadow, false);
      if (child.isInstancedMesh) assert.ok(child.count <= child.instanceMatrix.count);
    }
    const far = s.pools.find(p => p.name === 'v2transit-bus-far');
    assert.equal(far.count, buses.length - 2);
    m.update(states.map(p => ({ ...p, x: 1000 })), [{ boatIndex: 0, x: 1000, z: 0, yaw: 0 }, { boatIndex: 1, x: 1000, z: 0, yaw: 0 }]);
    assert.equal(m.stats().calls, 0, 'D7 far cutoffs include overlays');
    m.dispose(); m.dispose(); assert.equal(f.scene.children.length, 0);
    assert.equal(m.stats().calls, 0); assert.equal(m.stats().geometryBytes, 0); assert.equal(m.stats().textureBytes, 0);
  }
});

test('G15d instance matrices preserve G5f metre frame and door sockets, with bus on road height and ferry on waterline', async () => {
  const f = fixture(), buses = busesFor(tables, 1);
  const m = createTransitMeshes({ ...f, tier: 1, buses, tables, roadY: () => 3.25, waterY: () => 1.1 }); await m.ready;
  m.update(buses.map((b, i) => ({ ...b, x: 5 + i, z: 0, yaw: Math.PI / 2, phase: 'dwell' })),
    [{ boatIndex: 0, x: 5, z: 0, yaw: 0 }, { boatIndex: 1, x: 6, z: 0, yaw: 0 }]);
  const matrix = new THREE.Matrix4();
  m.group.children.find(c => c.name === 'v2transit-bus-open').getMatrixAt(0, matrix);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(matrix).toArray(), [5, 3.25, 0]);
  m.group.children.find(c => c.name === 'v2transit-ferry').getMatrixAt(0, matrix);
  assert.deepEqual(new THREE.Vector3().setFromMatrixPosition(matrix).toArray(), [5, Math.fround(1.1), 0]);
  assert.equal(m.bus.sockets.seatCamera.fovDeg, data.vehicles.city_bus.sockets.seatCamera.fovDeg);
  m.dispose();
});

test('G15d disposes owned geometry and late eye leases, without disposing borrowed kit materials or another consumer eye lease', async () => {
  const f = fixture(), anchor = await transitGeometryPort.loadBowEyeTexture({ doc: f.doc });
  let eyeDisposals = 0, bodyDisposals = 0, materialDisposals = 0;
  anchor.texture.addEventListener('dispose', () => eyeDisposals++);
  const m = createTransitMeshes({ ...f, tier: 1, buses: busesFor(tables, 1), tables });
  const body = m.group.children.find(c => c.name === 'v2transit-bus-closed');
  body.geometry.addEventListener('dispose', () => bodyDisposals++);
  body.material.addEventListener('dispose', () => materialDisposals++);
  m.dispose(); await m.ready;
  assert.equal(bodyDisposals, 1); assert.equal(materialDisposals, 0);
  assert.equal(eyeDisposals, 0); assert.equal(f.images.length, 1);
  assert.equal(f.scene.children.length, 0);
  anchor.release(); assert.equal(eyeDisposals, 1);
});

test('G15d invalid required mesh context fails explicitly instead of substituting new vehicle geometry', () => {
  assert.throws(() => createTransitMeshes({}), /Invalid G15d/);
  const source = readFileSync(new URL('../../js/v2/transit_meshes.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /new THREE\.(?:Box|Plane|Cylinder|Buffer)Geometry/);
  assert.match(source, /buildBusGeometry/); assert.match(source, /buildFerryGeometry/);
  assert.match(source, /loadBowEyeTexture/); assert.match(source, /createDisplayBatch/); assert.match(source, /createBowEyes/);
});
