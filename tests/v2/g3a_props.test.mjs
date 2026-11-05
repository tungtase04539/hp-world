import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPortProps } from '../../js/jobs4/port/props.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0'];
function census(root) {
  let calls = 0, tris = 0, lights = 0; const textures = new Set();
  root.traverse(o => { if (o.isMesh) { calls++; tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); if (o.material.map) textures.add(o.material.map); } if (o.isLight) lights++; });
  return { calls, tris, lights, textures: textures.size };
}

test('G3a real Three common props meet D5 ceilings and shared scene delta at every profile', () => {
  for (const profile of profiles) {
    const p = createPortProps({ profile });
    const a = p.container({ size: 'c20', instances: [{ position: [0, 0, 0] }, { position: [3, 0, 0], colour: 'port.ctr_blue' }] });
    const b = p.container({ size: 'c40', instances: [{ position: [6, 0, 0] }] }); p.quay();
    const actual = census(p.root), stats = p.stats();
    assert.equal(actual.calls, stats.calls); assert.equal(actual.tris, stats.tris); assert.equal(actual.lights, 0);
    assert.ok(a.userData.trisPerInstance <= PORT_DESIGN.props.props.container_20.tris[profile]);
    assert.ok(b.userData.trisPerInstance <= PORT_DESIGN.props.props.container_40.tris[profile]);
    for (const k of ['calls', 'tris', 'texMiB', 'particles', 'lights']) assert.ok(stats[k] <= PORT_DESIGN.budgets.classes.outdoor[k][profile], profile + k);
    assert.equal(actual.calls, 4); assert.equal(stats.particles, 0); assert.ok(Object.isFrozen(stats)); p.dispose();
  }
});

test('G3a ISO extents, eight real attachment sockets and D7 truck floor/deck match exactly', () => {
  const p = createPortProps();
  for (const size of ['c20', 'c40', 'c40hc']) {
    const g = p.container({ size }); const dims = PORT_DESIGN.props.iso[size];
    const shell = g.children.find(o => o.isInstancedMesh); shell.geometry.computeBoundingBox(); const bb = shell.geometry.boundingBox;
    assert.ok(Math.abs(bb.max.x - bb.min.x - dims.W) < 1e-6); assert.ok(Math.abs(bb.max.y - dims.H) < 1e-6); assert.equal(bb.min.y, 0);
    assert.ok(Math.abs(bb.max.z - bb.min.z - dims.L) < 1e-6);
    const sockets = p.castingSockets(size), nodes = g.children.find(o => o.name === 'castings-0').children;
    assert.equal(nodes.length, 8); assert.deepEqual(nodes.slice(0, 4).map(o => o.position.toArray()), sockets.bottom);
    assert.equal(Math.abs(sockets.bottom[0][2] - sockets.bottom[3][2]), dims.castings[0]);
    assert.equal(Math.abs(sockets.bottom[0][0] - sockets.bottom[3][0]), dims.castings[1]);
    assert.ok(Object.isFrozen(sockets.top[0]));
  }
  for (const [slot, z] of [['40ft', -5.35], ['20ft_front', -2.27], ['20ft_rear', -8.43]]) {
    const s = p.truckSlot(slot); assert.deepEqual(s.floor, [0, 1.39, z]); assert.equal(s.deckY, 1.33); assert.ok(s.bottom.every(a => a[1] === 1.39));
  }
  p.dispose();
});

test('G3a instanced palette colours multiply explicit white vertices', () => {
  const p = createPortProps();
  const box = p.container({ instances: [{ position: [0, 0, 0], colour: 'port.ctr_red' }] });
  const fenders = p.fenders();
  for (const group of [box, fenders]) {
    const mesh = group.children.find(o => o.isInstancedMesh);
    assert.ok(mesh.material.vertexColors);
    assert.equal(mesh.geometry.attributes.color.count, mesh.geometry.attributes.position.count);
    assert.ok([...mesh.geometry.attributes.color.array].every(v => v === 1));
    assert.ok([...mesh.instanceColor.array].some(v => v > 0));
  }
  const mesh = box.children.find(o => o.isInstancedMesh), colour = new THREE.Color(PORT_DESIGN.props.colours['port.ctr_red']);
  assert.ok(Math.abs(mesh.instanceColor.getX(0) - colour.r) < 1e-7);
  p.dispose();
});

test('G3a cuts before shared remaining allowance/per-quay ceiling and suppresses already-present world quay', () => {
  const p = createPortProps({ profile: 'T0', remainingBudget: { calls: 1, tris: 12, texMiB: 0 } });
  // No texture allocation is permitted: supply an external material to exercise this small share.
  const m = new THREE.MeshStandardMaterial({ vertexColors: true }), q = createPortProps({ profile: 'T0', remainingBudget: { calls: 1, tris: 12 }, materialFactory: () => ({ material: m, owned: false }) });
  assert.equal(q.container().userData.cut, undefined); assert.equal(q.container().userData.cut, 'scene_budget'); assert.equal(q.stats().calls, 1);
  assert.equal(p.quay().userData.cut, 'scene_budget'); assert.equal(p.quay({ alreadyPresent: true }).userData.cut, 'existing_quay');
  const r = createPortProps({ profile: 'T0' }); assert.equal(r.quay({ lengthM: 240 }).userData.cut, 'scene_budget');
  p.dispose(); q.dispose(); r.dispose(); m.dispose();
});

test('G3a disposal owns geometry/material/texture exactly once, retains injected external materials', () => {
  const external = new THREE.MeshStandardMaterial({ vertexColors: true }); let extDisposed = 0; external.addEventListener('dispose', () => extDisposed++);
  const p = createPortProps({ materialFactory: ({ id, profile, token, vertexColors }) => { assert.equal(profile, 'T1'); assert.ok(token.id === id); assert.ok(vertexColors); return { material: external, owned: false }; } });
  const group = p.container(); p.quay(); const scene = new THREE.Scene(); scene.add(p.root); let geometries = 0;
  group.traverse(o => o.geometry?.addEventListener('dispose', () => geometries++));
  p.dispose(); p.dispose(); assert.equal(geometries, 1); assert.equal(extDisposed, 0); assert.equal(scene.children.length, 0); assert.equal(p.stats().calls, 0); assert.ok(p.stats().disposed);
  assert.throws(() => p.container(), /disposed/); external.dispose();
  const owned = createPortProps(); owned.container(); const resources = new Set(); owned.root.traverse(o => { if (o.isInstancedMesh) resources.add(o); if (o.geometry) resources.add(o.geometry); if (o.material) { resources.add(o.material); if (o.material.map) resources.add(o.material.map); } });
  const counts = new Map([...resources].map(r => [r, 0])); for (const r of resources) r.addEventListener('dispose', () => counts.set(r, counts.get(r) + 1));
  owned.dispose(); owned.dispose(); assert.ok([...counts.values()].every(n => n === 1));
  const bad = createPortProps({ materialFactory: () => ({}) }); assert.throws(() => bad.container(), /invalid_material_factory/); bad.dispose();
});
