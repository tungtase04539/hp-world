import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Scene } from 'three';
import { createHeadlights, headlightClassFor } from '../js/gfx/light/headlights.js';

const night = { night: 1, playerPos: { x: 0, z: 0 } };
const bytes = array => {
  const view = ArrayBuffer.isView(array) ? array : new Float64Array(array);
  return Buffer.from(view.buffer, view.byteOffset, view.byteLength).toString('hex');
};
const copySources = sources => sources.map(source => ({ ...source }));

function vehicle(t, rows = [{ x: 0, y: 0, z: 0, seed: 217 }]) {
  const geometry = new BoxGeometry();
  const material = new MeshStandardMaterial();
  const mesh = new InstancedMesh(geometry, material, rows.length);
  mesh.name = 'traffic_cars';
  mesh.userData.gfxSys = 'traffic';
  geometry.setAttribute('aOpt', new InstancedBufferAttribute(new Float32Array(rows.map(row => row.seed * 8192 + 33)), 1));
  rows.forEach((row, index) => mesh.setMatrixAt(index, row.matrix ?? new Matrix4().makeTranslation(row.x, row.y, row.z)));
  t.after(() => { geometry.dispose(); material.dispose(); });
  return mesh;
}

function graph(t, rows) {
  const scene = new Scene(), outer = new Group(), inner = new Group(), mesh = vehicle(t, rows);
  scene.add(outer); outer.add(inner); inner.add(mesh);
  scene.updateMatrixWorld(true);
  return { scene, outer, inner, mesh, nodes: [scene, outer, inner, mesh] };
}

function headlights(t, profile = 'T3') {
  const seeds = [];
  const classFor = t.mock.fn(seed => { seeds.push(seed); return headlightClassFor(seed); });
  const light = createHeadlights({ profile, classFor });
  t.after(() => light.dispose());
  return { light, seeds, classFor };
}

// Capture after each intentional fixture edit. Updates must leave every input intact.
function snapshot(nodes) {
  return nodes.map(node => ({
    node, parent: node.parent, children: [...node.children],
    visible: Object.getOwnPropertyDescriptor(node, 'visible'),
    matrix: bytes(node.matrix.elements), matrixWorld: bytes(node.matrixWorld.elements),
    matrixAutoUpdate: node.matrixAutoUpdate, matrixWorldAutoUpdate: node.matrixWorldAutoUpdate,
    matrixWorldNeedsUpdate: node.matrixWorldNeedsUpdate,
    instance: node.isInstancedMesh ? bytes(node.instanceMatrix.array) : null,
    opt: node.isInstancedMesh ? bytes(node.geometry.attributes.aOpt.array) : null,
    count: node.isInstancedMesh ? node.count : null,
  }));
}

function unchanged(before) {
  for (const entry of before) {
    const { node } = entry;
    assert.equal(node.parent, entry.parent);
    assert.equal(node.children.length, entry.children.length);
    node.children.forEach((child, index) => assert.equal(child, entry.children[index]));
    assert.deepEqual(Object.getOwnPropertyDescriptor(node, 'visible'), entry.visible);
    assert.equal(bytes(node.matrix.elements), entry.matrix);
    assert.equal(bytes(node.matrixWorld.elements), entry.matrixWorld);
    for (const key of ['matrixAutoUpdate', 'matrixWorldAutoUpdate', 'matrixWorldNeedsUpdate']) assert.equal(node[key], entry[key]);
    if (node.isInstancedMesh) {
      assert.equal(bytes(node.instanceMatrix.array), entry.instance);
      assert.equal(bytes(node.geometry.attributes.aOpt.array), entry.opt);
      assert.equal(node.count, entry.count);
    }
  }
}

function updateReadOnly(light, nodes, frame = night) {
  const before = snapshot(nodes);
  const sources = light.update(frame);
  unchanged(before);
  return sources;
}

test('NX247 first discovery under a hidden Group emits zero sources, then restores without setScene', t => {
  const g = graph(t), { light, seeds, classFor } = headlights(t);
  g.outer.visible = false;
  assert.equal(g.mesh.visible, true);
  light.setScene(g.scene);
  assert.deepEqual(updateReadOnly(light, g.nodes), [], 'hidden ancestor must suppress the base head/tail pair');
  assert.deepEqual(light.stats(), { frames: 1, visited: 0, selected: 0, splats: 0 });
  assert.equal(classFor.mock.callCount(), 0);
  g.outer.visible = true;
  assert.equal(updateReadOnly(light, g.nodes).length, 2);
  assert.deepEqual(seeds, [217]);
});

test('NX247 cached mesh and cached subtree obey detach, foreign scene and reattachment', t => {
  const g = graph(t), other = new Scene(), { light, seeds } = headlights(t);
  light.setScene(g.scene);
  const expected = copySources(updateReadOnly(light, [...g.nodes, other]));
  assert.equal(expected.length, 2);
  const excluded = () => {
    seeds.length = 0;
    assert.deepEqual(updateReadOnly(light, [...g.nodes, other]), []);
    assert.equal(light.stats().visited, 0);
    assert.deepEqual(seeds, []);
  };
  const restored = () => assert.deepEqual(updateReadOnly(light, [...g.nodes, other]), expected);
  g.inner.remove(g.mesh); excluded();
  g.inner.add(g.mesh); restored();
  other.add(g.mesh); excluded();
  g.inner.add(g.mesh); restored();
  g.scene.remove(g.outer); excluded();
  g.scene.add(g.outer); restored();
  other.add(g.outer); excluded();
  g.scene.add(g.outer); restored();
});

test('NX247 every visibility level, including the scene and multiple hidden parents, gates cached sources', t => {
  const g = graph(t), { light, seeds } = headlights(t);
  light.setScene(g.scene);
  const expected = copySources(updateReadOnly(light, g.nodes));
  for (const node of g.nodes) {
    node.visible = false; seeds.length = 0;
    assert.deepEqual(updateReadOnly(light, g.nodes), []);
    assert.equal(light.stats().visited, 0);
    assert.deepEqual(seeds, []);
    node.visible = true;
    assert.deepEqual(updateReadOnly(light, g.nodes), expected);
  }
  g.outer.visible = false; g.inner.visible = false;
  assert.deepEqual(updateReadOnly(light, g.nodes), []);
  g.inner.visible = true;
  assert.deepEqual(updateReadOnly(light, g.nodes), []);
  g.outer.visible = true;
  assert.deepEqual(updateReadOnly(light, g.nodes), expected);
  // Only an explicit false hides an Object3D.
  g.inner.visible = undefined;
  assert.deepEqual(updateReadOnly(light, g.nodes), expected);
});

test('NX247 complete visible baseline keeps exact pooled splats, order, transformed coordinates and types', t => {
  const rotated = new Matrix4().set(0, 0, 1, 7, 0, 1, 0, 0, -1, 0, 0, -2, 0, 0, 0, 1);
  const vertical = new Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
  const g = graph(t, [
    { x: 3, y: 2, z: 4, seed: 217 }, { matrix: rotated, seed: 1 },
    { x: 500, y: 0, z: 0, seed: 3 }, { matrix: vertical, seed: 4 },
  ]);
  // Exact quarter-turn with nonuniform scale, through two real parent groups.
  g.outer.matrixAutoUpdate = false;
  g.outer.matrix.set(0, 0, 2, 10, 0, 1, 0, 2, -3, 0, 0, -4, 0, 0, 0, 1);
  g.inner.position.set(1, 0, 2); g.mesh.position.set(2, 1, -1);
  const direct = vehicle(t, [{ x: 1, y: 0, z: 1, seed: 2 }]);
  direct.position.set(-4, 0, 8); g.scene.add(direct); g.scene.updateMatrixWorld(true);
  const { light, seeds } = headlights(t);
  light.setScene(g.scene);
  const expected = [
    { id: `head:${g.mesh.uuid}:0`, type: 'V_HEAD_HALOGEN', x: 21, y: 5.65, z: -22, dirX: 1, dirZ: 0, seed: 217, color: headlightClassFor(217).color, intensity: 1, on: true },
    { id: `tail:${g.mesh.uuid}:0`, type: 'V_TAIL', x: 19, y: 5.65, z: -22, dirX: -1, dirZ: -0, seed: 217, intensity: 1, on: true },
    { id: `head:${g.mesh.uuid}:1`, type: 'V_HEAD_LED', x: 8, y: 3.65, z: -35, dirX: 0, dirZ: -1, seed: 1, color: headlightClassFor(1).color, intensity: 1, on: true },
    { id: `tail:${g.mesh.uuid}:1`, type: 'V_TAIL', x: 8, y: 3.65, z: -33, dirX: -0, dirZ: 1, seed: 1, intensity: 1, on: true },
    { id: `head:${direct.uuid}:0`, type: 'V_HEAD_HALOGEN', x: -3, y: .65, z: 10, dirX: 0, dirZ: 1, seed: 2, color: headlightClassFor(2).color, intensity: 1, on: true },
    { id: `tail:${direct.uuid}:0`, type: 'V_TAIL', x: -3, y: .65, z: 8, dirX: -0, dirZ: -1, seed: 2, intensity: 1, on: true },
  ];
  const sources = updateReadOnly(light, [...g.nodes, direct]);
  assert.equal(sources, light.sources);
  assert.deepEqual(sources, expected);
  assert.deepEqual(seeds, [217, 1, 2]);
  assert.deepEqual(light.stats(), { frames: 1, visited: 5, selected: 3, splats: 6 });
  const pooled = [...sources];
  assert.deepEqual(updateReadOnly(light, [...g.nodes, direct]), expected);
  light.sources.forEach((source, index) => assert.equal(source, pooled[index]));
});

for (const [profile, cap, size] of [['T3', 96, 256], ['T2', 64, 256], ['T2M', 32, 128]]) {
  test(`NX247 ${profile} hidden and detached near vehicles cannot take visible farther cap slots`, t => {
    const scene = new Scene(), hidden = new Group();
    const nearRows = Array.from({ length: cap }, (_, seed) => ({ x: 0, y: 0, z: 1, seed }));
    const detached = vehicle(t, nearRows), obscured = vehicle(t, nearRows);
    const far = vehicle(t, Array.from({ length: cap + 1 }, (_, seed) => ({ x: 0, y: 0, z: 20 + seed / 4, seed })));
    scene.add(detached, hidden, far); hidden.add(obscured); scene.updateMatrixWorld(true);
    const { light, seeds } = headlights(t, profile);
    light.setScene(scene);
    scene.remove(detached); hidden.visible = false;
    assert.deepEqual(light.info(), { profile, cap, radiusM: 120, size });
    const sources = updateReadOnly(light, [scene, hidden, detached, obscured, far]);
    assert.equal(sources.length, cap * 2);
    assert.deepEqual(light.stats(), { frames: 1, visited: cap + 1, selected: cap, splats: cap * 2 });
    assert.deepEqual(seeds, Array.from({ length: cap }, (_, seed) => seed));
    for (let index = 0; index < cap; index++) {
      assert.equal(sources[index * 2].id, `head:${far.uuid}:${index}`);
      assert.equal(sources[index * 2 + 1].id, `tail:${far.uuid}:${index}`);
      assert.equal(sources[index * 2].z, 21 + index / 4);
    }
  });
}

test('NX247 visible nearest-cap replacement order and inclusive 120m radius remain stable', t => {
  const g = graph(t, Array.from({ length: 33 }, (_, seed) => ({ x: 0, y: 0, z: seed === 32 ? 1 : seed + 2, seed })));
  const { light, seeds } = headlights(t, 'T2M');
  light.setScene(g.scene);
  const sources = updateReadOnly(light, g.nodes);
  const indices = [...Array.from({ length: 31 }, (_, index) => index), 32];
  assert.deepEqual(seeds, indices);
  assert.deepEqual(sources.filter((_, index) => index % 2 === 0).map(source => source.id), indices.map(index => `head:${g.mesh.uuid}:${index}`));
  const edge = graph(t, [{ x: 120, y: 0, z: 0, seed: 255 }, { x: 120.5, y: 0, z: 0, seed: 1 }]);
  light.setScene(edge.scene); seeds.length = 0;
  assert.equal(updateReadOnly(light, edge.nodes).length, 2);
  assert.deepEqual(seeds, [255]);
});

test('NX247 updates never traverse descendants, refresh world matrices or read excluded instance buffers', t => {
  const g = graph(t), { light, classFor } = headlights(t);
  const traverse = t.mock.method(g.scene, 'traverse');
  light.setScene(g.scene);
  assert.equal(traverse.mock.callCount(), 1);
  const worldUpdates = g.nodes.flatMap(node => [t.mock.method(node, 'updateMatrixWorld'), t.mock.method(node, 'updateWorldMatrix')]);
  const matrix = g.mesh.instanceMatrix, world = g.mesh.matrixWorld, opt = g.mesh.geometry.attributes.aOpt;
  const reads = { instance: 0, world: 0, opt: 0 };
  Object.defineProperty(g.mesh, 'instanceMatrix', { configurable: true, get() { reads.instance++; return matrix; } });
  Object.defineProperty(g.mesh, 'matrixWorld', { configurable: true, get() { reads.world++; return world; } });
  Object.defineProperty(g.mesh.geometry.attributes, 'aOpt', { configurable: true, get() { reads.opt++; return opt; } });
  for (const change of [() => { g.outer.visible = false; }, () => { g.outer.visible = true; g.inner.remove(g.mesh); }]) {
    change();
    assert.deepEqual(light.update(night), []);
    assert.deepEqual(reads, { instance: 0, world: 0, opt: 0 });
  }
  g.inner.add(g.mesh);
  assert.deepEqual(light.update({ ...night, night: 0 }), []);
  assert.deepEqual(reads, { instance: 0, world: 0, opt: 0 });
  assert.equal(classFor.mock.callCount(), 0);
  assert.equal(light.update(night).length, 2);
  assert.deepEqual(reads, { instance: 1, world: 1, opt: 1 });
  assert.equal(traverse.mock.callCount(), 1);
  for (const spy of worldUpdates) assert.equal(spy.mock.callCount(), 0);
});

test('NX247 night toggles restore cached seeds and pooled source identities', t => {
  const g = graph(t), { light, seeds } = headlights(t);
  light.setScene(g.scene);
  const expected = copySources(updateReadOnly(light, g.nodes)), pooled = [...light.sources];
  for (const value of [0, -1]) {
    seeds.length = 0;
    assert.deepEqual(updateReadOnly(light, g.nodes, { ...night, night: value }), []);
    assert.equal(light.stats().visited, 0);
    assert.deepEqual(seeds, []);
    assert.deepEqual(updateReadOnly(light, g.nodes, { ...night, night: .25 }), expected);
    light.sources.forEach((source, index) => assert.equal(source, pooled[index]));
    assert.deepEqual(seeds, [217]);
  }
});

test('NX247 T0 and T1 caps do zero discovery, parent, instance and class work', t => {
  for (const profile of ['T0', 'T1', { id: 'T0' }, { id: 'T1' }]) {
    const g = graph(t), { light, classFor } = headlights(t, profile);
    const traverse = t.mock.method(g.scene, 'traverse', () => assert.fail('zero cap must not discover meshes'));
    const getX = t.mock.method(g.mesh.geometry.attributes.aOpt, 'getX');
    const frame = { scene: g.scene, night: 1, get playerPos() { assert.fail('zero cap must not read the player'); } };
    light.setScene(g.scene);
    assert.deepEqual(updateReadOnly(light, g.nodes, frame), []);
    assert.equal(light.info().cap, 0); assert.equal(light.info().size, 0);
    assert.equal(traverse.mock.callCount(), 0); assert.equal(getX.mock.callCount(), 0);
    assert.equal(classFor.mock.callCount(), 0);
    assert.deepEqual(light.stats(), { frames: 1, visited: 0, selected: 0, splats: 0 });
  }
});

test('NX247 new meshes require setScene and scene reassignment clears old discovery', t => {
  const a = graph(t), b = graph(t), extra = vehicle(t), { light } = headlights(t);
  light.setScene(a.scene);
  const first = copySources(updateReadOnly(light, a.nodes));
  a.inner.add(extra); a.scene.updateMatrixWorld(true);
  assert.deepEqual(updateReadOnly(light, [...a.nodes, extra]), first);
  light.setScene(a.scene);
  assert.equal(updateReadOnly(light, [...a.nodes, extra]).length, 4);
  const switched = updateReadOnly(light, [...a.nodes, ...b.nodes, extra], { ...night, scene: b.scene });
  assert.deepEqual(switched.map(source => source.id), [`head:${b.mesh.uuid}:0`, `tail:${b.mesh.uuid}:0`]);
  a.inner.add(b.mesh);
  assert.deepEqual(updateReadOnly(light, [...a.nodes, ...b.nodes, extra]), []);
  light.setScene(null);
  assert.deepEqual(updateReadOnly(light, [...a.nodes, ...b.nodes, extra]), []);
  light.setScene(a.scene);
  assert.equal(updateReadOnly(light, [...a.nodes, ...b.nodes, extra]).length, 6);
});

test('NX247 headlightClassFor preserves all 256 deterministic frozen classes and exact 154/102 share', () => {
  const counts = { V_HEAD_HALOGEN: 0, V_HEAD_LED: 0 };
  for (let seed = 0; seed < 256; seed++) {
    const klass = headlightClassFor(seed);
    const expected = ((seed * 149 + 37) & 255) < 154 ? 'V_HEAD_HALOGEN' : 'V_HEAD_LED';
    assert.equal(klass.id, expected);
    assert.equal(headlightClassFor(seed), klass);
    assert.equal(headlightClassFor(seed + 256), klass);
    assert.equal(headlightClassFor(seed - 256), klass);
    assert.ok(Object.isFrozen(klass)); assert.ok(Object.isFrozen(klass.color));
    counts[klass.id]++;
  }
  assert.deepEqual(counts, { V_HEAD_HALOGEN: 154, V_HEAD_LED: 102 });
});
