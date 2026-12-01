import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { buildFoodServing, FOOD_PROFILES } from '../../js/jobs4/food/servings.js';
import { describeServing, measureNormals, assertNormals, snapshot, solidShape } from './fixtures/nx72/geometry.mjs';

const lookTable = JSON.parse(fs.readFileSync(new URL('../../content/v2/jobs_food_look.json', import.meta.url), 'utf8'));
const matrix = [];
after(() => {
  if (process.env.NX72_MATRIX_OUT) fs.writeFileSync(process.env.NX72_MATRIX_OUT, JSON.stringify({
    states: lookTable.states.order, profiles: FOOD_PROFILES, rows: matrix,
  }, null, 2) + '\n');
});

const bytes = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
function equalSnapshot(actual, expected, label) {
  for (const key of ['position', 'normal', 'color']) assert.deepEqual(bytes(actual[key]), bytes(expected[key]), label + '/' + key);
}

for (const [foodId, state, shape] of [['banh_ran', 'eaten', 'balls'], ['chao_ca', 'raw', 'side']]) {
  test(`NX72 direction: ${state} ${shape} uses the current deformation`, t => {
    const descriptor = describeServing(buildFoodServing, lookTable, { foodId, profile: 'T3', look: 'rat_kheo' });
    try {
      assert.ok(descriptor.ranges.some(range => range.shape === shape));
      descriptor.serving.setState({ state });
      const result = measureNormals(THREE, descriptor, state);
      t.diagnostic('NX72_DIRECTION ' + JSON.stringify({ foodId, state, shape, ...result }));
      assert.ok(result.maxExpectedChangeDegrees > 1, 'the authored case must expose a direction change greater than one degree');
      if (shape === 'balls') assert.ok(result.smoothVertices > 0 && result.keptSolidTriangles > 0, 'eaten keeps smooth sphere triangles');
      else {
        assert.ok(result.planarEdges > 0, 'rotated boxes expose planar edges');
        assert.ok(result.maxPlanarDot < 1e-4, 'planar normal must be perpendicular to UNIT deformed edges: ' + result.maxPlanarDot);
      }
      assertNormals(result, `${foodId}/${state}`);
    } finally { descriptor.serving.dispose(); descriptor.serving.dispose(); }
  });
}

function colours(descriptor, state, model = {}) {
  const { geometry, original, ranges } = descriptor, current = geometry.attributes.color.array;
  const expected = original.color.slice();
  const sides = model.sideColours?.map(value => new THREE.Color(value)), tint = model.colour && new THREE.Color(model.colour);
  for (const range of ranges) {
    if (!solidShape(range.shape)) continue;
    for (let vertex = range.start; vertex < range.end; vertex++) {
      const at = vertex * 3, selected = sides ? sides[original.normal[at + 1] >= 0 ? 0 : 1] : tint;
      for (let k = 0; k < 3; k++) expected[at + k] = selected ? [selected.r, selected.g, selected.b][k] : state === 'raw' ? Math.min(1, original.color[at + k] * 1.2) : original.color[at + k];
    }
  }
  assert.deepEqual(bytes(current), bytes(expected), `${descriptor.foodId}/${state}: authored colours and original top/bottom classification`);
}

function bounds(geometry) {
  const p = geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
  assert.ok(geometry.boundingBox.equals(box), 'bounds recomputed from the deformed positions');
  const sphere = geometry.boundingSphere;
  assert.ok(Number.isFinite(sphere.radius) && sphere.radius > 0);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) assert.ok(v.fromBufferAttribute(p, i).distanceTo(sphere.center) <= sphere.radius + 1e-7, 'sphere contains every vertex');
}

for (const profile of FOOD_PROFILES) test(`NX72 all authored foods/looks and nine states: ${profile}`, () => {
  assert.equal(lookTable.states.order.length, 9);
  for (const food of lookTable.foods) for (const look of Object.keys(lookTable.looks)) {
    const descriptor = describeServing(buildFoodServing, lookTable, { foodId: food.id, look, profile });
    const { serving, mesh, geometry, material, original, vesselVertices, garnishStart, chopsticksStart } = descriptor;
    const attributes = { ...geometry.attributes }, arrays = Object.fromEntries(Object.entries(attributes).map(([key, attribute]) => [key, attribute.array]));
    const resources = Object.values(serving.resources).flat(), disposalCounts = new Map(resources.map(resource => [resource, 0]));
    for (const resource of resources) resource.addEventListener('dispose', () => disposalCounts.set(resource, disposalCounts.get(resource) + 1));
    const parent = new THREE.Group(); parent.add(serving.object);
    const counts = { vertices: attributes.position.count, triangles: serving.stats.triangles, calls: serving.stats.calls, objects: serving.object.children.length };
    let cooking;
    const accept = model => {
      const version = attributes.normal.version, result = serving.setState(model);
      assert.equal(result.ok, true); assert.ok(Object.isFrozen(result));
      assert.equal(result.vesselVertices, vesselVertices); assert.equal(mesh.userData.state, model.state);
      assert.equal(attributes.normal.version, version + 1, 'accepted state uploads normals once');
      assert.equal(mesh.geometry, geometry); assert.equal(mesh.material, material);
      for (const key of Object.keys(attributes)) {
        assert.equal(geometry.attributes[key], attributes[key]); assert.equal(attributes[key].array, arrays[key]);
        assert.equal(attributes[key].count, counts.vertices);
        assert.deepEqual(bytes(arrays[key].subarray(0, vesselVertices * 3)), bytes(original[key].subarray(0, vesselVertices * 3)), 'byte-identical vessel prefix/' + key);
      }
      assert.equal(geometry.index, null); assert.equal(geometry.groups.length, 0);
      assert.equal(serving.object.children.length, counts.objects); assert.equal(serving.stats.triangles, counts.triangles);
      assert.equal(counts.calls, 1); assert.equal(counts.triangles, counts.vertices / 3);
      assert.equal(resources.length, 2); assert.equal(serving.resources.textures.length, 0);
      assert.equal(serving.resources.geometries[0], geometry); assert.equal(serving.resources.materials[0], material);
      assert.equal(material.vertexColors, true); assert.equal(material.side, THREE.DoubleSide);
      assert.ok([...disposalCounts.values()].every(value => value === 0), 'no disposal during a state change');
      const measured = measureNormals(THREE, descriptor, model.state);
      assertNormals(measured, `${food.id}/${look}/${profile}/${model.state}`);
      bounds(geometry);
      return measured;
    };
    try {
      for (const state of lookTable.states.order) {
        const measured = accept({ state });
        colours(descriptor, state);
        matrix.push({ foodId: food.id, look, profile, state, ...measured });
        if (state === 'cooking') cooking = snapshot(geometry);
        // Force stale mutable normals to disagree with the authored sides. The
        // public state API must restore them before deformation/classification.
        for (let i = 0; i < arrays.normal.length; i++) arrays.normal[i] = -arrays.normal[i];
        const model = { state, colour: '#4C7A9A', sideColours: ['#84A342', '#724A31'] };
        accept(model); colours(descriptor, state, model);
        for (let vertex = garnishStart; vertex < chopsticksStart; vertex++) {
          const at = vertex * 3;
          assert.deepEqual(bytes(arrays.normal.subarray(at, at + 3)), bytes(original.normal.subarray(at, at + 3)), 'garnish keeps its authored smooth normal');
        }
      }
      accept({ state: 'raw' }); const raw = snapshot(geometry);
      accept({ state: 'plated' }); equalSnapshot(snapshot(geometry), original, 'plated restores authored batch');
      accept({ state: 'raw' }); equalSnapshot(snapshot(geometry), raw, 'raw -> plated -> raw');
      accept({ state: 'eaten' }); accept({ state: 'cooking' }); equalSnapshot(snapshot(geometry), cooking, 'eaten -> cooking');
      accept({ state: 'burnt', colour: '#4C7A9A' }); colours(descriptor, 'burnt', { colour: '#4C7A9A' });
      const before = snapshot(geometry), version = attributes.normal.version;
      for (const invalid of [undefined, null, {}, 'raw', [], false, { state: 'forged' }, { state: NaN }]) {
        assert.deepEqual(serving.setState(invalid), { ok: false, code: 'invalid_food_state' });
        equalSnapshot(snapshot(geometry), before, 'rejection leaves buffers intact');
        assert.equal(attributes.normal.version, version); assert.equal(mesh.userData.state, 'burnt');
      }
    } finally { serving.dispose(); serving.dispose(); }
    assert.deepEqual([...disposalCounts.values()], [1, 1]);
    assert.equal(parent.children.length, 0); assert.equal(serving.object.children.length, 0);
    const version = attributes.normal.version;
    assert.deepEqual(serving.setState({ state: 'raw' }), { ok: false, code: 'invalid_food_state' });
    assert.equal(attributes.normal.version, version);
  }
});
