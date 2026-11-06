import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSeason } from '../js/gfx/veg/season.js';
import { createTreeSeason, patchTreeMaterial } from '../js/gfx/veg/tree_season.js';

test('XB6F phuong canopy is red-dominant on 10 June, not 12 January', () => {
  const season = createSeason({now: () => Date.parse('2026-06-10T05:00Z')});
  const state = createTreeSeason({THREE, recs: [{sp: 2, x: 0, z: 0}], season, hash: () => .5});
  const mat = new THREE.MeshLambertMaterial();
  const u = patchTreeMaterial(mat, {THREE});
  // Independent colour oracle: integrate the coverage weights over a green
  // source texel, using the actual shader's linear colour uniforms.
  const green = new THREE.Color('#477331');
  function canopy(date) {
    season.setPreview(date); state.flush();
    const [, flush, turn, flower] = state.values;
    assert.ok(Math.abs(flower - season.channels(2, .5).flower) < 1e-6, 'flower reaches aSeason.w');
    return green.clone().multiplyScalar(1 - flush - turn - flower)
      .add(u.uVegRamp.value[1].clone().multiplyScalar(flush))
      .add(u.uVegRamp.value[4].clone().multiplyScalar(turn))
      .add(u.uVegRamp.value[10].clone().multiplyScalar(flower));
  }
  try {
    const summer = canopy('06-10'), winter = canopy('01-12');
    assert.ok(summer.r > summer.g * 2 && summer.r > summer.b * 2, JSON.stringify(summer));
    assert.ok(winter.r < winter.g * 1.5, JSON.stringify(winter));
    for (const impostor of [false, true]) {
      const m = new THREE.MeshLambertMaterial(); patchTreeMaterial(m, {THREE, impostor});
      const sh = {uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: '#include <common>\ndiffuseColor *= hpTex;'};
      m.onBeforeCompile(sh, {});
      assert.match(sh.fragmentShader, /vVegSpecies.*2\.0/);
      assert.match(sh.fragmentShader, /xb6LeafRamp\(hpTex.rgb,/);
      m.dispose();
    }
  } finally { state.dispose(); mat.dispose(); }
});
