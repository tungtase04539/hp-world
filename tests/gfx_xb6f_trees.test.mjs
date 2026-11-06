import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSeason } from '../js/gfx/veg/season.js';
import { createTreeSeason, patchTreeMaterial } from '../js/gfx/veg/tree_season.js';
import { VEG_DATA } from '../js/gfx/veg/veg_data.js';

test('XB6FFUFU non-phuong compute matches the old formula for all 365 days', () => {
  const season = createSeason({now: () => Date.parse('2026-06-10T05:00Z')});
  const recs = VEG_DATA.species.filter(s => s.sp !== 2).map(s => ({sp: s.sp, x: 0, z: 0}));
  for (const jitter of [0, .5, 1]) {
    const state = createTreeSeason({THREE, recs, season, hash: () => jitter});
    try {
      for (let day = 0; day < 365; day++) {
        const date = new Date(Date.UTC(2026, 0, day + 1));
        season.setPreview(`${date.getUTCMonth() + 1}-${date.getUTCDate()}`); state.flush();
        recs.forEach((r, i) => {
          const c = season.channels(r.sp, jitter);
          // The pre-phuong formula, independent of compute's implementation.
          const old = new Float32Array([c.foliage, c.flush,
            Math.max(0, Math.min(c.turn, 1 - c.flush - c.red)), c.red]);
          assert.deepEqual(state.values.slice(i * 4, i * 4 + 4), old,
            `species ${r.sp}, day ${day + 1}, jitter ${jitter}`);
        });
      }
    } finally { state.dispose(); }
  }
});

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
    if (date === '06-10') {
      assert.ok(Math.abs(flower - .7) < 1e-6, 'summer retains 70% mandatory red');
      assert.ok(flush >= .2 && flush <= .3, 'summer has 20–30% fresh green');
    } else assert.ok(flower < .03, 'winter blossoms remain sparse');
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

test('XB6FFU phuong coverage stays bounded and continuous through seasonal transitions', () => {
  const season = createSeason({now: () => Date.parse('2026-06-10T05:00Z')});
  for (const jitter of [0, .5, 1]) {
    const state = createTreeSeason({THREE, recs: [{sp: 2, x: 0, z: 0}], season, hash: () => jitter});
    try {
      let previous;
      for (let day = 0; day < 365; day++) {
        const date = new Date(Date.UTC(2026, 0, day + 1));
        season.setPreview(`${date.getUTCMonth() + 1}-${date.getUTCDate()}`); state.flush();
        const [foliage, flush, turn, flower] = state.values;
        assert.ok(foliage >= 0 && foliage <= 1);
        assert.ok(flush >= 0 && turn >= 0 && flower >= 0 && flower <= .700001);
        assert.ok(flush + turn + flower <= 1.000001);
        if (previous) for (let i = 0; i < 4; i++) assert.ok(Math.abs(state.values[i] - previous[i]) < .075, 'no daily colour pop');
        previous = Array.from(state.values);
      }
    } finally { state.dispose(); }
  }
});
