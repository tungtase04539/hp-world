import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const { landmarkRows, landmarkCapacities } = await import('../js/gfx/materials/shared.js');
const { poolPlan } = await import('../js/gfx/materials/tokens.js');
const read = name => JSON.parse(fs.readFileSync(new URL('../content/gfx/' + name + '.json', import.meta.url)));
const catalog = read('materials'), mapping = read('lm_materials'), manifest = read('textures'), residency = read('material_residency');

test('X0ePUB2 provisional landmark plaster acquires published art in its own family at the same fixed capacity', () => {
  const before = landmarkRows(mapping, catalog), after = landmarkRows(mapping, catalog, manifest);
  assert.deepEqual(before.ids, ['XD5/wall_plaster_white_c']);
  assert.deepEqual(after.ids, ['XD5/wall_plaster_white_a']);
  assert.equal(after.modules.nhahat['kit:stucco'], after.modules.baotang['kit:stucco']);
  assert.equal(after.modules.dinhhk['kit:stucco'], undefined);
  const files = new Set(manifest.files.map(f => f.path));
  const row = manifest.rows.find(r => r.uid === after.ids[0]);
  for (const map of ['albedo', 'nrao']) for (const tier of ['full', 'lite']) assert.ok(files.has(row.maps[map][tier]));
  for (const profile of ['T3', 'T2', 'T2M', 'T1', 'T0']) for (const caps of [{ bptc: true, s3tc: true }, { astc: true, etc2: true }]) {
    const previous = landmarkCapacities({ profile, catalog, residency, rows: before.ids, caps });
    const next = landmarkCapacities({ profile, catalog, residency, rows: after.ids, caps });
    assert.deepEqual(next.capacities, previous.capacities);
    const skip = residency.profiles[profile][caps.astc ? 'phone' : 'desktop'].extraMipSkip;
    assert.deepEqual(poolPlan(before.modules.nhahat['kit:stucco'], profile, catalog, skip), poolPlan(after.modules.nhahat['kit:stucco'], profile, catalog, skip));
  }
});

test('X0ePUB2 keeps authored ages, explicit rows, absent publication and incomplete twins on the original route', () => {
  const expected = ['XD5/wall_plaster_white_c'];
  for (const publication of [undefined, null, { rows: [], files: [] }]) assert.deepEqual(landmarkRows(mapping, catalog, publication).ids, expected);
  for (const absent of ['albedo/full', 'albedo/lite', 'nrao/full', 'nrao/lite']) {
    const subset = structuredClone(manifest), [map, variant] = absent.split('/');
    const row = subset.rows.find(r => r.uid === 'XD5/wall_plaster_white_a');
    subset.files = subset.files.filter(f => f.path !== row.maps[map][variant]);
    assert.deepEqual(landmarkRows(mapping, catalog, subset).ids, expected, absent);
  }
  for (const explicit of [true, false]) {
    const authored = structuredClone(mapping);
    for (const module of Object.values(authored.modules)) {
      if (explicit) for (const rule of Object.values(module.rows ?? {})) { rule.row = expected[0]; delete rule.family; }
      else module.age.provisional = false;
    }
    assert.deepEqual(landmarkRows(authored, catalog, manifest).ids, expected);
  }
  const fullFamily = structuredClone(manifest), c = structuredClone(fullFamily.rows.find(r => r.uid === 'XD5/wall_plaster_white_a'));
  c.uid = expected[0]; fullFamily.rows.push(c);
  assert.deepEqual(landmarkRows(mapping, catalog, fullFamily).ids, expected);
});
