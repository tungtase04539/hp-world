import test from 'node:test';
import assert from 'node:assert/strict';
import './net/register.mjs';

const THREE = await import('three');
const { installMaterialPatches } = await import('../js/gfx/xb4_install.js');
const { cloneCityxMaterial } = await import('../js/cityx_handoff.js');
const declaration = 'uniform float gfx4h_opaque;';
const injection = 'if(gfx4h_opaque>0.5) diffuseColor.a=1.0;';
const stubShader = () => ({ uniforms: {}, opaque: true, vertexShader: '', fragmentShader: '#include <opaque_fragment>' });
const assertOnce = shader => {
  assert.equal(shader.fragmentShader.split(declaration).length - 1, 1, 'one opaque uniform declaration');
  assert.equal(shader.fragmentShader.split(injection).length - 1, 1, 'one opaque alpha injection');
  assert.equal(shader.opaque, false);
};

test('GBFXbFU repeated T1 wrapper calls inject opaque GLSL once for every shared class', () => {
  const install = installMaterialPatches(THREE, [], { shareOpaquePrograms: true });
  try {
    for (const name of ['MeshLambertMaterial', 'MeshPhongMaterial', 'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshBasicMaterial']) {
      const material = new THREE[name](), shader = stubShader(), wrapper = material.onBeforeCompile;
      const key = material.customProgramCacheKey();
      wrapper.call(material, shader);
      assertOnce(shader);
      const firstSource = shader.fragmentShader;
      // The source guard must still restore the compile state and live uniform.
      shader.opaque = true;
      shader.uniforms = {};
      wrapper.call(material, shader);
      assertOnce(shader);
      assert.equal(shader.fragmentShader, firstSource);
      assert.equal(material.customProgramCacheKey(), key);
      assert.equal(shader.uniforms.gfx4h_opaque.value, 1);
      material.transparent = true;
      assert.equal(shader.uniforms.gfx4h_opaque.value, 0);
      material.transparent = false;
      material.alphaToCoverage = true;
      assert.equal(shader.uniforms.gfx4h_opaque.value, 0);
      material.alphaToCoverage = false;
      material.blending = THREE.AdditiveBlending;
      assert.equal(shader.uniforms.gfx4h_opaque.value, 0);
      material.blending = THREE.NormalBlending;
      assert.equal(shader.uniforms.gfx4h_opaque.value, 1);
    }
  } finally { install.dispose(); }
});

test('GBFXbFU CITYX facade hook bound to its source and borrowed by a cell injects once', () => {
  const install = installMaterialPatches(THREE, [], { shareOpaquePrograms: true });
  try {
    const fabric = new THREE.MeshLambertMaterial();
    fabric.name = 'fabric_mat';
    let ownerCalls = 0;
    fabric.onBeforeCompile = () => { ownerCalls++; };
    // Mirror createCityxMaterials: its captured hook explicitly uses facade.
    const facade = cloneCityxMaterial(fabric), facadeCompile = facade.onBeforeCompile;
    facade.onBeforeCompile = (shader, renderer) => facadeCompile.call(facade, shader, renderer);
    const cell = cloneCityxMaterial(facade), shader = stubShader();
    cell.blending = THREE.NormalBlending;
    cell.transparent = true;
    cell.onBeforeCompile(shader, {});
    assert.equal(ownerCalls, 1);
    assert.equal(install.info().compiled, 2, 'facade and cell each reach outer receiver depth');
    assertOnce(shader);
    assert.equal(shader.uniforms.gfx4h_opaque.value, 0, 'outer cell owns the live alpha getter');
    cell.transparent = false;
    assert.equal(shader.uniforms.gfx4h_opaque.value, 1);
    facade.transparent = true;
    assert.equal(shader.uniforms.gfx4h_opaque.value, 1);
  } finally { install.dispose(); }
});

test('GBFXbFU a new shader object retaining patched source rebinds alpha without duplicate GLSL', () => {
  const install = installMaterialPatches(THREE, [], { shareOpaquePrograms: true });
  try {
    const opaque = new THREE.MeshLambertMaterial(), fade = new THREE.MeshLambertMaterial({ transparent: true });
    const first = stubShader();
    opaque.onBeforeCompile(first);
    const next = { ...stubShader(), fragmentShader: first.fragmentShader };
    fade.onBeforeCompile(next);
    assertOnce(next);
    assert.equal(next.fragmentShader, first.fragmentShader);
    assert.equal(first.uniforms.gfx4h_opaque.value, 1);
    assert.equal(next.uniforms.gfx4h_opaque.value, 0);
    assert.equal(opaque.customProgramCacheKey(), fade.customProgramCacheKey());
  } finally { install.dispose(); }
});
