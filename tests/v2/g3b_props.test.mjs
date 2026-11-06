import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createStevedoreProps } from '../../js/jobs4/port/stevedore_props.js';
import { stevedorePlugin } from '../../js/shared/v2/jobs/port/stevedore.js';
import { PORT_DESIGN } from '../../js/shared/v2/jobs/port/design.js';
import { loadTables } from './harness.mjs';

test('G3b whole active stevedore scene fits every shared and per-prop ceiling', () => {
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    const task = stevedorePlugin.makeTask(7, 'tho_ca', { jobsTable: loadTables().jobs });
    const props = createStevedoreProps({ profile, task });
    const stats = props.stats(), caps = PORT_DESIGN.budgets.classes.outdoor;
    for (const k of ['calls', 'tris', 'texMiB', 'lights', 'particles']) assert.ok(stats.used[k] <= caps[k][profile], profile + ':' + k);
    assert.ok(props.root.isGroup); assert.ok(props.common.root.isGroup);
    if (profile === 'T0') assert.equal(stats.used.particles, 0);
    props.dispose(); props.dispose(); assert.equal(props.root.children.length, 0);
    assert.throws(() => props.update({}), /disposed/);
  }
});

test('G3b mixed cargo preserves the shared outdoor budget: one box batch and no cargo texture at every profile', () => {
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) {
    const props = createStevedoreProps({ profile, withContainers: false });
    const cargo = props.root.getObjectByName('stevedore-cargo');
    assert.ok(cargo?.isInstancedMesh, profile);
    assert.equal(cargo.count, 6, profile + ': all six cargo types stay in one batch');
    assert.equal(cargo.geometry.index.count / 3, 12, profile + ': box LOD');
    assert.equal(cargo.material.map, null, profile + ': no cargo atlas');
    assert.equal(props.root.children.filter(m => m.name.startsWith('stevedore-cargo')).length, 1);
    const cargoRows = props.stats().perProp.filter(p => /^(sack_|carton_|crate_|bale_)/.test(p.id));
    assert.equal(cargoRows.length, 6);
    assert.ok(cargoRows.every(p => p.trisPerInstance === 12));
    props.dispose();
  }
});

test('G3b remote facade owns no camera/input/frame; resource release respects external materials', () => {
  const external = new THREE.MeshStandardMaterial(); let released = 0;
  external.addEventListener('dispose', () => released++);
  const p = createStevedoreProps({ profile: 'T0', materialFactory: () => ({ material: external, owned: false }) });
  assert.equal(p.camera, undefined); assert.equal(p.input, undefined); assert.equal(p.frame, undefined);
  p.dispose(); assert.equal(released, 0); external.dispose(); assert.equal(released, 1);
});
