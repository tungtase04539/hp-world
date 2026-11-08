import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const THREE = await import('three');
const api = await import('../js/gfx/materials/library.js');
const {landmarkRows, landmarkCapacities} = await import('../js/gfx/materials/shared.js');
const {predictFormat, levelBytes} = await import('../js/gfx/tex_formats.js');
const {installMaterialPatches} = await import('../js/gfx/xb4_install.js');
const read = name => JSON.parse(process.env.X0ERF_BASE_REF
  ? execFileSync('git', ['show', process.env.X0ERF_BASE_REF + ':content/gfx/' + name + '.json'], {timeout: 15000, encoding: 'utf8'})
  : fs.readFileSync(new URL('../content/gfx/' + name + '.json', import.meta.url), 'utf8'));
const catalog = read('materials'), manifest = read('textures'), residency = read('material_residency'), mapping = read('lm_materials');
const uid = 'xd2-f789/gfx_xd2_civ_acp_panel_silver';

test('X0eRF approved ACP is accepted by the catalogue and resolves only with the complete published twins and gfx2=1', () => {
  const row = catalog.materials.find(r => r.uid === uid);
  assert.ok(row, 'approved ACP must leave VISUAL_CHECK_FAIL and enter the runtime catalogue');
  assert.equal(row.provenance.visualTextCheck.result, 'pass');
  assert.equal(row.class, 'wall.cladding');
  assert.deepEqual(api.facadeCladdingRows(catalog, manifest, '?gfx2=1'), [uid]);
  for (const search of ['', '?gfx2=0', '?gfx2=materials']) assert.deepEqual(api.facadeCladdingRows(catalog, manifest, search), []);
  for (const map of ['albedo', 'nrao']) for (const variant of ['full', 'lite']) {
    const missing = structuredClone(manifest), row = missing.rows.find(r => r.uid === uid);
    missing.files = missing.files.filter(f => f.path !== row.maps[map][variant]);
    assert.deepEqual(api.facadeCladdingRows(catalog, missing, '?gfx2=1'), []);
  }
  assert.deepEqual(api.facadeCladdingRows(catalog, null, '?gfx2=1'), []);
});

for (const profile of ['T3', 'T1']) test(`X0eRF ${profile} acquires real ACP maps, reserves its used slot and binds only the facade panel mask`, async () => {
  const row = catalog.materials.find(r => r.uid === uid);
  assert.ok(row, 'ACP missing from accepted rows');
  const caps = {bptc: true, s3tc: true}, calls = [], renderer = {initTexture() {}, copyTextureToTexture() {}};
  const set = residency.profiles[profile].desktop;
  const beforeRows = landmarkRows(mapping, catalog, manifest).ids;
  const before = landmarkCapacities({profile, catalog, residency, rows: beforeRows, caps});
  const after = landmarkCapacities({profile, catalog, residency, rows: [...beforeRows, uid], caps});
  const textures = {ready: Promise.resolve(), info: () => ({caps}), async load(published, map) {
    calls.push([published.uid, map]);
    const plan = api.poolPlan(row, profile, catalog, 0), target = predictFormat(map === 'nrao' ? map : plan.sourceKind, caps);
    const mips = Array.from({length: plan.levels}, (_, l) => {
      const width = Math.max(1, plan.w >> l), height = Math.max(1, plan.h >> l);
      return {width, height, data: new Uint8Array(levelBytes(width, height, target))};
    });
    return new THREE.CompressedTexture(mips, plan.w, plan.h, target.format);
  }};
  const make = capacities => api.createMaterialLibrary({profile, catalog, residency, capacities, texManifest: manifest, textures, renderer});
  const old = make(before.capacities), lib = make(after.capacities);
  const patches = installMaterialPatches(THREE, [], {shareOpaquePrograms: profile === 'T1'});
  const material = new THREE.MeshLambertMaterial(); material.name = 'fabric_mat';
  material.onBeforeCompile = shader => {shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb *= col * roofVar;');};
  const originalKey = material.customProgramCacheKey();
  try {
    await Promise.all([old.ready, lib.ready]);
    assert.throws(() => lib.bindFacadeCladding(material, 83), /Acquire/);
    const lease = await lib.acquire([uid]); while (lib.tick());
    assert.deepEqual(calls, [[uid, 'albedo'], [uid, 'nrao']]);
    const binding = lib.bindFacadeCladding(material, 83);
    assert.equal(lib.bindFacadeCladding(material, 83), binding);
    assert.equal(binding.layer, lib.place(uid).layer);
    const shader = {uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader};
    material.onBeforeCompile.call(material, shader, renderer);
    assert.equal(patches.info().compiled, 1, 'XB4 accessor executes once');
    assert.equal((shader.fragmentShader.match(/uniform float gfx4h_opaque;/g) ?? []).length, profile === 'T1' ? 1 : 0);
    assert.match(shader.fragmentShader, /if\(abs\(m-83\.0\)<0\.5\)/);
    assert.match(shader.fragmentShader, /clamp\(wW\/sum,0\.0,1\.0\)/);
    assert.equal(shader.uniforms.gfxAcpAlbedo.value, lib.material(binding.poolKey).userData.gfx.uniforms.gfxAlbedo.value);
    assert.ok(shader.uniforms.gfxAcpNrao.value);
    const key = api.poolPlan(row, profile, catalog, set.extraMipSkip).key;
    assert.equal(after.capacities[key], before.capacities[key] + 1);
    assert.ok(lib.stats().allocated > old.stats().allocated);
    assert.ok(lib.stats().fits, JSON.stringify(lib.stats()));
    lib.release(lease);
  } finally {
    lib.dispose(); old.dispose();
    assert.equal(material.customProgramCacheKey(), originalKey, 'dispose restores the original facade');
    material.dispose(); patches.dispose();
  }
});
