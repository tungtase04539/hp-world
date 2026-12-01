await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {makeHumanoid} = await import('../../js/character.js');
const {applyNqUniform} = await import('../../js/nq/role/uniform.js');

// Evaluate the scalar coverage emitted by the real shader hook. The oracle
// samples body locations, rather than pinning the Vector4 or feather constants.
function coverage(shader) {
  const declarations = shader.fragmentShader.match(/^float nqUniform(?:Feather|StoleX|StoleY) = .+;$/gm);
  assert.equal(declarations?.length, 3, 'all three feather/coverage expressions are emitted');
  const blend = shader.fragmentShader.match(/diffuseColor\.rgb = mix\(diffuseColor\.rgb, nqUniformShoulderColor, (.+)\);/);
  assert.ok(blend, 'the stole blends into the cloth');
  const evaluate = new Function('nqUniformShoulder', 'nqUniformBind', 'nqUniformGraduation', 'nqUniformCloth', 'smoothstep', 'abs',
    declarations.join('\n').replace(/^float /gm, 'const ') + '\nreturn ' + blend[1] + ';');
  const smoothstep = (lo, hi, value) => { const t = Math.max(0, Math.min(1, (value - lo) / (hi - lo))); return t * t * (3 - 2 * t); };
  const s = shader.uniforms.nqUniformShoulder.value;
  return (point, cloth = 1, graduation = shader.uniforms.nqUniformGraduation.value) =>
    evaluate({x:s.x,y:s.y,z:s.z,w:s.w}, point, graduation, {x:cloth}, smoothstep, Math.abs);
}

for (const kind of ['lambert', 'standard']) test(`NQOD2FUFFU ${kind}: a shallow, feathered stole stays at the shoulders on both faces`, t => {
  const rig = makeHumanoid(), original = rig.mesh.material, badge = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  const base = kind === 'lambert' ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial();
  rig.mesh.material = base;
  const undo = applyNqUniform(rig.group, {texture:badge, graduation:true});
  t.after(() => {
    undo(); badge.dispose(); base.dispose();
    rig.mesh.skeleton.dispose(); rig.mesh.geometry.dispose();
    rig.blob.geometry.dispose(); rig.blob.material.dispose();
    // makeHumanoid's shared source material remains caller-owned.
    rig.mesh.material = original;
  });
  const shader = {uniforms:{},vertexShader:THREE.ShaderLib[kind].vertexShader,fragmentShader:THREE.ShaderLib[kind].fragmentShader};
  rig.mesh.material.onBeforeCompile(shader, {});
  const alpha = coverage(shader), bounds = new THREE.Box3().setFromBufferAttribute(rig.mesh.geometry.attributes.position);
  const h = bounds.max.y - bounds.min.y, cx = (bounds.min.x + bounds.max.x) / 2;
  const point = (x, y, z) => ({x:cx+x*h,y:bounds.min.y+y*h,z});
  for (const z of [bounds.min.z, bounds.max.z]) {
    assert.ok(alpha(point(0,.78,z)) <= .01, 'upper chest below the shoulder band remains navy');
    assert.ok(alpha(point(0,.8175,z)) >= .99, 'burgundy reaches the shoulder centre');
    assert.ok(alpha(point(0,.85,z)) <= .01, 'neck beyond the band remains unpainted');
    const edge = alpha(point(0,.795,z)), inner = alpha(point(0,.800,z));
    assert.ok(edge > .1 && edge < .4, 'lower edge has a broad partial blend');
    assert.ok(inner > .5 && inner < .85 && inner > edge, 'the edge blends progressively into the band');
    for (const sign of [-1,1]) {
      const side = alpha(point(sign*.12,.8175,z));
      assert.ok(side > .25 && side < .85, 'side edge softens before reaching the outer sleeve');
      assert.ok(alpha(point(sign*.145,.8175,z)) <= .01, 'outer sleeve remains navy');
    }
    for (const cloth of [0,.25,.5,1]) {
      assert.ok(Math.abs(alpha(point(0,.8175,z),cloth)-cloth) < 1e-9, 'coverage follows the cloth mask');
      assert.equal(alpha(point(0,.8175,z),cloth,0),0,'other outfits do not receive a stole');
    }
  }
  assert.equal(shader.uniforms.nqUniformShoulderColor.value.getHex(THREE.SRGBColorSpace),0x7a1e2a);
});
