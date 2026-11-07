import './net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const THREE = await import('three');
const { installMaterialPatches } = await import('../js/gfx/xb4_install.js');
const { createMaterialLibrary } = await import('../js/gfx/materials/library.js');
const source = JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json', import.meta.url)));
const catalog = { ...source, materials: source.materials.filter(row => row.uid === 'XD5/wall_plaster_white_a'), decals: [] };

for (const profile of ['T3', 'T1']) {
  test(`X0ePUB2 ${profile}: manifest wrapper preserves the real XB4 accessor receiver and renderer`, async () => {
    const renderer = { name: 'compile renderer' }, seen = [];
    const patches = installMaterialPatches(THREE, [{
      id: 'xb4b-compile-regression', cacheKey: 'x0epub2-receiver',
      appliesTo(material) { seen.push(material); return true; },
      transform(shader, actualRenderer) {
        assert.equal(actualRenderer, renderer);
        shader.uniforms.receiverProbe = { value: true };
      },
    }], { shareOpaquePrograms: profile === 'T1' });
    const lib = createMaterialLibrary({ profile, catalog, capacities: 1, texManifest: { rows: [], files: [] } });
    try {
      await lib.ready;
      const { poolKey, kind } = lib.place(catalog.materials[0].uid);
      const material = lib.material(poolKey, kind), shader = {
        uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader,
        fragmentShader: THREE.ShaderLib.standard.fragmentShader,
      };
      material.name = `X0ePUB2 ${profile}`;
      const key = material.customProgramCacheKey();
      seen.length = 0;
      material.onBeforeCompile.call(material, shader, renderer);
      assert.deepEqual(seen, [material]);
      assert.equal(patches.info().compiled, 1);
      assert.equal(shader.uniforms.receiverProbe.value, true);
      assert.equal(shader.uniforms.gfxTable, material.userData.gfx.uniforms.gfxTable);
      const correction = 'if(vGfx3.w>1.5)vGfxTint*=max(vGfx5.rgb,vec3(0.000001));';
      assert.equal(shader.vertexShader.split(correction).length - 1, 1);
      assert.ok(shader.vertexShader.indexOf(correction) < shader.vertexShader.indexOf('#include <fog_vertex>'));
      assert.equal(material.customProgramCacheKey(), key);

      // Warm-up clones borrow hooks. The invocation receiver must survive
      // both the library wrapper and XB4's captured getter wrapper.
      const clone = material.clone();
      clone.onBeforeCompile = material.onBeforeCompile;
      clone.customProgramCacheKey = material.customProgramCacheKey;
      const next = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
      seen.length = 0;
      clone.onBeforeCompile.call(clone, next, renderer);
      assert.deepEqual(seen, [clone]);
      assert.equal(patches.info().compiled, 2);
      assert.equal(next.vertexShader, shader.vertexShader);
      assert.equal(next.fragmentShader, shader.fragmentShader);
      clone.dispose();
    } finally { lib.dispose(); patches.dispose(); }
  });
}
