await import('./net/register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const { readFileSync } = await import('node:fs');
const THREE = await import('../lib/three.module.js');
const { actorMaterial } = await import(process.env.VETCAM1_ACTOR_MODULE || '../js/actor_material.js');
const { actorLook, setActorLookOverride } = await import('../js/gfx/actors/look.js');
const npcSource = readFileSync(process.env.VETCAM1_NPC_SOURCE || new URL('../js/npc4.js', import.meta.url), 'utf8');
const renderer = { capabilities: { isWebGL2: true } };
const shaderFor = (kind = 'standard') => ({ uniforms: {}, vertexShader: THREE.ShaderLib[kind].vertexShader,
  fragmentShader: THREE.ShaderLib[kind].fragmentShader });
const marker = '// actor:lod-clamp';
function section(start, end) {
  const from = npcSource.indexOf(start), to = npcSource.indexOf(end, from);
  assert.ok(from >= 0 && to > from, 'production material hook section exists');
  return npcSource.slice(from, to);
}

test('every actorMaterial path clamps each available map, preserving textures and the actor fill', () => {
  for (const look of [false, true]) {
    setActorLookOverride({ actors: look });
    const materials = [new THREE.MeshStandardMaterial(), new THREE.MeshPhysicalMaterial(), new THREE.MeshLambertMaterial()];
    if (!look) materials.push(new THREE.MeshBasicMaterial());
    if (look) materials.push(actorLook().cheap(new THREE.MeshStandardMaterial()));
    for (const material of materials) {
      const map = new THREE.Texture(); map.anisotropy = 1;
      material.map = map;
      for (const name of ['normalMap', 'roughnessMap', 'metalnessMap']) if (name in material) material[name] = new THREE.Texture();
      const originalMaps = [material.map, material.normalMap, material.roughnessMap, material.metalnessMap];
      assert.equal(actorMaterial(material), material);
      const shader = shaderFor(material.isMeshBasicMaterial ? 'basic' : material.isMeshLambertMaterial ? 'lambert' : 'standard');
      material.onBeforeCompile(shader, renderer);
      assert.ok(shader.fragmentShader.includes(marker), material.type);
      assert.match(shader.fragmentShader, /#define ACTOR_TEXTURE_LOD_MAX 1\.5/);
      for (const name of ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap']) {
        if (!material[name]) continue;
        assert.match(shader.fragmentShader, new RegExp('actorTextureGrad\\(\\s*' + name + '\\s*,'), name);
        assert.doesNotMatch(shader.fragmentShader, new RegExp('texture2D\\(\\s*' + name + '\\s*,'), name);
      }
      assert.match(shader.fragmentShader, /vec2 size = vec2\(textureSize\(tex, 0\)\)/);
      assert.match(shader.fragmentShader, /length\(dx \* size\), length\(dy \* size\)/);
      assert.match(shader.fragmentShader, /exp2\(min\(0\.0, ACTOR_TEXTURE_LOD_MAX - lod\)\)/);
      assert.match(shader.fragmentShader, /textureGrad\(tex, uv, dx \* k, dy \* k\)/);
      assert.deepEqual([material.map, material.normalMap, material.roughnessMap, material.metalnessMap], originalMaps);
      assert.equal(map.anisotropy, 1);
      if (material.emissive) { assert.equal(material.emissiveMap, map); assert.equal(material.emissiveIntensity, .085); }
      assert.match(material.customProgramCacheKey(), /actor_lod_clamp_v1:1\.5/);
    }
  }
  setActorLookOverride(null);
});

test('NPC4 cloth and fade chain retains source hooks, renderer, actor look and clamp cache identity', () => {
  for (const look of [false, true]) {
    setActorLookOverride({ actors: look });
    let called = 0, receivedThis, receivedRenderer;
    const build = new Function('actorMaterial', 'original', 'tint', 'a',
      section('        const material = actorMaterial(original.clone());', '\n      });\n      o.material'));
    const a = { role: { id: '21' }, ownedMaterials: [], meshFade: { value: .75 } };
    const material = build(m => {
      m.onBeforeCompile = function(shader, r) { called++; receivedThis = this; receivedRenderer = r; shader.uniforms.sourceHook = { value: 1 }; };
      m.customProgramCacheKey = function() { assert.equal(this, m); return 'source-key'; };
      return actorMaterial(m);
    }, new THREE.MeshStandardMaterial({ map: new THREE.Texture() }), new THREE.Color('#647f86'), a);
    const fade = new Function('material', 'a', section('        const compile=material.onBeforeCompile, cacheKey=', '\n      });\n      o.material'));
    fade(material, a);
    const shader = shaderFor(); material.onBeforeCompile(shader, renderer);
    assert.equal(called, 1); assert.equal(receivedThis, material); assert.equal(receivedRenderer, renderer);
    assert.equal(shader.uniforms.sourceHook.value, 1);
    assert.ok(shader.uniforms.uNpcClothTint); assert.equal(shader.uniforms.uNpcMeshFade, a.meshFade);
    assert.match(shader.vertexShader, /vNpcCloth = aNpcCloth/);
    assert.match(shader.fragmentShader, /uNpcClothSolid/); assert.match(shader.fragmentShader, />= uNpcMeshFade\) discard/);
    assert.equal(shader.fragmentShader.split(marker).length - 1, 1);
    if (look) assert.match(shader.fragmentShader, /xb7:wet:albedo/);
    const key = material.customProgramCacheKey();
    for (const part of ['source-key', 'actor_lod_clamp_v1:1.5', 'npc4_clothmask_v1', 'npc4_dither_v1']) assert.ok(key.includes(part), part);
  }
  setActorLookOverride(null);
});

test('WebGL1 or unsupported renderers retain shader bytes and still call the source hook', () => {
  setActorLookOverride({ actors: false });
  for (const r of [undefined, {}, { capabilities: { isWebGL2: false } }]) {
    const material = new THREE.MeshStandardMaterial(); let calls = 0;
    material.onBeforeCompile = shader => { calls++; shader.uniforms.source = { value: 1 }; };
    actorMaterial(material);
    const shader = shaderFor(), previous = { ...shader };
    material.onBeforeCompile(shader, r);
    assert.equal(calls, 1); assert.equal(shader.vertexShader, previous.vertexShader); assert.equal(shader.fragmentShader, previous.fragmentShader);
  }
  setActorLookOverride(null);
});

test('actorMaterial is idempotent and leaves unrelated material prototypes untouched', () => {
  setActorLookOverride({ actors: false });
  const unrelated = new THREE.MeshStandardMaterial(), material = new THREE.MeshStandardMaterial();
  const originalHook = unrelated.onBeforeCompile, originalKey = unrelated.customProgramCacheKey();
  actorMaterial(material); const key = material.customProgramCacheKey();
  actorMaterial(material); assert.equal(material.customProgramCacheKey(), key);
  const shader = shaderFor(); material.onBeforeCompile(shader, renderer); material.onBeforeCompile(shader, renderer);
  assert.equal(shader.fragmentShader.split(marker).length - 1, 1);
  assert.equal(unrelated.onBeforeCompile, originalHook); assert.equal(unrelated.customProgramCacheKey(), originalKey);
  const clean = shaderFor(); unrelated.onBeforeCompile(clean, renderer); assert.ok(!clean.fragmentShader.includes(marker));
  setActorLookOverride(null);
});
