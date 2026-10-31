// J4: kiểm hồi quy nước/biển địa danh bằng Node, không cần GPU hay npm packages.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../js/terrain.js';
import { readFileSync } from 'node:fs';
import * as THREE from '../lib/three.module.js';

const worldSource = readFileSync(new URL('../js/world.js', import.meta.url), 'utf8');
const runSource = (source, deps) => new Function('deps', `const {${Object.keys(deps).join(',')}} = deps;\n${source}`)(deps);

test('J4-1: pano_200/004 streets and paved promenade stay dry', () => {
  for (const [x, z] of [
    [-256, -291.7], [-260, -295], [-260, -290], [-258, -298], [-262, -292],
    [-405.9, 154.9], [-406, 162], [-410, 162], [-420, 164],
  ]) {
    assert.ok(T.waterSD(x, z) > 0, `promenade outside water at ${x},${z}`);
    assert.equal(T.isWater(x, z), false);
    assert.ok(T.groundHeightNoDeck(x, z) > T.waterLevelAt(x, z) + 0.3);
  }
});

test('J4-2: Tam Bạc lake has water across and along its centre, retaining Tam Kỳ', () => {
  const samples = [];
  for (let z = 267; z <= 322; z++) samples.push([-873, z]);
  for (let x = -1140; x <= -420; x += 5) samples.push([x, 118 - 0.202 * x]);
  for (const [x, z] of samples) {
    assert.ok(T.lakeSD(x, z) < -1.9, `sample inside lake at ${x},${z}`);
    assert.ok(T.groundHeightNoDeck(x, z) < -0.8, `dry lake at ${x},${z}`);
    assert.ok(T.groundHeight(x, z) < 0.25, `road deck in lake at ${x},${z}`);
  }
  const dam = T.BRIDGE_WAYS.find(b => b.n === 'Cầu Tam Kỳ');
  assert.ok(dam && dam.kind === 'flat' && dam.pts.length > 1, 'retain the real Tam Kỳ crossing');
});

// The live base scene (after cellSink.commit) retained the five tank meshes and
// the vanished house's collider. The moss wall was already filtered out: do not
// treat its raw authoring mesh as a visible regression. Execute the real block
// to guard the surviving tank and both obsolete colliders at their source.
test('J4-3: stranded canal tank and orphan house collision are removed', () => {
  const a = worldSource.indexOf('  const A4 =');
  const b = worldSource.indexOf('  {                                                        // XƯỞNG SƠN', a);
  assert.ok(a > 0 && b > a, 'A4 fixture boundaries: markers "  const A4 =" / "// XƯỞNG SƠN" in js/world.js moved — update this test');
  const scene = new THREE.Scene(), colliders = [];
  const mat = () => new THREE.MeshLambertMaterial();
  runSource(worldSource.slice(a, b), { THREE, scene, ...T,
    bsOK: (x, z) => Math.abs(T.groundHeightNoDeck(x, z) - 2) < 0.45 && !T.isWater(x, z),
    mat, makeTex: () => null, bsSign: mat,
    bsHipRoof: (w, d, color, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), mat()); m.position.set(x, y, z); return m; },
    localPt: (x, z, dx, dz, yaw) => [x + dx * Math.cos(yaw) + dz * Math.sin(yaw), z - dx * Math.sin(yaw) + dz * Math.cos(yaw)],
    addCollider: (...p) => colliders.push(p), FEATURED_CLEAR: [] });
  const tank = scene.children.filter(o => o.geometry?.type === 'CylinderGeometry' && Math.hypot(o.position.x + 515.9834, o.position.z + 632.4134) < 3);
  assert.deepEqual(tank.filter(o => T.waterSD(o.position.x, o.position.z) > 20).map(o => o.name), [], 'surviving tank and legs must be gone or on a real bank');
  for (const [x, z] of [[-499.6813, -611.9397], [-515.9834, -632.4134]]) {
    assert.ok(!colliders.some(c => Math.hypot(c[0] - x, c[1] - z) < 1), `obsolete collision at ${x},${z}`);
  }
  assert.equal(scene.children.filter(o => o.name === 'bs_khovang_309').length, 1, 'retain the independent warehouse');
  assert.equal(colliders.length, 2, 'retain both warehouse collision bodies');
});

// The same origin, Float32 heights and a-c-b / b-c-d diagonal as world.js
// gridGeometry. A real raycaster checks the rendered triangles, not gh at the foot.
function coarseCell(x, z, step) {
  const W = T.WORLD_BOUNDS, half = 2000;
  const x0 = -half - Math.ceil((-half - W.minX) / step) * step;
  const z0 = -half - Math.ceil((-half - W.minZ) / step) * step;
  const ax = x0 + Math.floor((x - x0) / step) * step, az = z0 + Math.floor((z - z0) / step) * step;
  const vertices = [[ax, az], [ax + step, az], [ax, az + step], [ax + step, az + step]];
  const p = new Float32Array(vertices.flatMap(([px, pz]) => [px, T.groundHeightNoDeck(px, pz), pz]));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(p, 3));
  geometry.setIndex([0, 2, 1, 1, 2, 3]);
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
  mesh.name = 'ground';
  return mesh;
}
function buildSignFixture(step, id = 'doson') {
  const shore = T.findShore(...T.LM.doson, 700);
  let [x, z] = shore.pierBase;
  for (let k = 0; k < 40 && T.groundHeightNoDeck(x, z) < 1.4; k++) { x -= shore.seaDir[0] * 6; z -= shore.seaDir[1] * 6; }
  x = Math.round(x); z = Math.round(z);
  const scene = new THREE.Scene(), ground = coarseCell(x, z, step);
  scene.add(ground); scene.updateMatrixWorld(true);
  const world = { dosonSign: id === 'doson' ? [x, z] : null, groundHeight: T.groundHeight, updaters: [],
    makeTextSprite: () => new THREE.Sprite(new THREE.SpriteMaterial()) };
  const source = readFileSync(new URL('../js/landmarks.js', import.meta.url), 'utf8');
  const a = source.indexOf('export function buildLandmarkSigns('), b = source.indexOf('// Run with the minimap', a);
  assert.ok(a >= 0 && b > a, 'sign builder fixture boundaries: markers "export function buildLandmarkSigns(" / "// Run with the minimap" in js/landmarks.js moved — update this test');
  const signs = runSource(source.slice(a, b).replace('export function', 'function') + '\nreturn buildLandmarkSigns(scene, world);', {
    THREE, scene, world, LANDMARKS: [{ id, x, z, name: { vi: 'Đồ Sơn', en: 'Do Son' } }],
    tx: s => s.vi, onLangChange() {}, document: { createElement: () => ({ getContext: () => ({ measureText: () => ({ width: 100 }) }) }) },
  });
  return { x, z, scene, ground, world, sign: signs[0], post: scene.children.find(o => o.geometry?.type === 'CylinderGeometry') };
}
for (const step of [200, 400]) {
  test(`J4-4: Đồ Sơn post rests above the rendered ${step}m terrain cell`, () => {
    const f = buildSignFixture(step);
    const base = f.post.position.y - f.post.geometry.parameters.height / 2;
    for (const [dx, dz] of [[0, 0], [.15, 0], [-.15, 0], [0, .15], [0, -.15]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(f.x + dx, 1000, f.z + dz), new THREE.Vector3(0, -1, 0));
      const y = ray.intersectObject(f.ground, false)[0].point.y;
      assert.ok(base >= y - 1e-5, `post base ${base} is below rendered terrain ${y}`);
    }
    assert.ok(Math.abs(f.sign.y - base) < 1e-8, 'interaction/label uses the same raised base');
    const board = f.scene.children.find(o => o.geometry?.type === 'BoxGeometry');
    assert.ok(Math.abs(board.position.y - base - 2.4) < 1e-8);
  });
}

test('J4-4: other signs retain their placement; a hidden coarse mesh cannot lift a sign over a water-mask hole', () => {
  const other = buildSignFixture(400, 'opera');
  assert.equal(other.sign.y, T.groundHeight(other.x, other.z));
  const f = buildSignFixture(400), fitted = f.sign.y;
  f.ground.visible = false;
  f.world.updaters.forEach(fn => fn(0.016, 1));
  assert.equal(f.sign.y, T.groundHeight(f.x, f.z), 'preserve base placement when HLOD removes this ground');
  f.ground.visible = true;
  f.world.updaters.forEach(fn => fn(0.016, 2));
  assert.equal(f.sign.y, fitted, 'fit again if the real coarse ground becomes visible');
});
