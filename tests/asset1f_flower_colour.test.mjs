import test from 'node:test';
import assert from 'node:assert/strict';
await import('./net/register.mjs');
const {deriveFlowerbedColour, buildFlowerBeds} = await import('../js/flowerbeds.js');
const THREE = await import('three');
const approx = (a, b) => a.forEach((v, k) => assert.ok(Math.abs(v - b[k]) < 1e-9, `${v} vs ${b[k]}`));

test('proxy colour averages surviving texels in linear light; alpha-cut holes cannot tint the canopy', () => {
  for (const tier of [0, 1, 2, 3]) for (const palette of [0, 1, 2]) {
    const white = deriveFlowerbedColour([255,255,255,255], tier, palette);
    const blackWhite = deriveFlowerbedColour([0,0,0,255,255,255,255,255], tier, palette);
    approx(blackWhite, white.map(v => v / 2));
    approx(deriveFlowerbedColour([0,0,0,255,255,255,255,255,255,0,255,81], tier, palette), blackWhite);
    // The shader cutoff is .32: 82 survives, 81 does not. Surviving RGB is
    // straight colour, not multiplied by alpha a second time.
    approx(deriveFlowerbedColour([255,255,255,82], tier, palette), white);
    approx(deriveFlowerbedColour([128,128,128,255], tier, palette), white.map(v => v * ((128/255 + .055) / 1.055) ** 2.4));
    assert.deepEqual(deriveFlowerbedColour([255,0,255,0], tier, palette), [0,0,0]);
  }
});

test('tier families and dusk interpolation stay deterministic without changing near card colours', () => {
  const input = new Uint8ClampedArray([190,70,80,255,85,100,55,255]);
  const copy = input.slice();
  for (const palette of [0,1,2]) {
    approx(deriveFlowerbedColour(input, 0, palette), deriveFlowerbedColour(input, 1, palette));
    approx(deriveFlowerbedColour(input, 2, palette), deriveFlowerbedColour(input, 3, palette));
    assert.notDeepEqual(deriveFlowerbedColour(input, 1, palette), deriveFlowerbedColour(input, 3, palette));
    for (const tier of [1,3]) {
      const day = deriveFlowerbedColour(input,tier,palette), night = deriveFlowerbedColour(input,tier,palette,1);
      approx(deriveFlowerbedColour(input,tier,palette,.25), day.map((v,k) => .75*v+.25*night[k]));
    }
  }
  assert.deepEqual(input,copy);
  for (const args of [[input,4,0],[input,1,3],[input,1,0,-1],[[1],1,0]]) assert.throws(() => deriveFlowerbedColour(...args), /Invalid/);
});

test('shared Lambert materials preserve emission and the two faces use one canopy normal', () => {
  const kit = buildFlowerBeds({tier:1,beds:[{x:0,z:0,diam:14},{x:100,z:0,diam:4,kind:'planter'}]});
  const emission = {kerb:.025,soil:.015,hedge:.015,flowers:.065,shrub:.015,impostor:.065};
  for (const mesh of kit.meshes) {
    assert.equal(mesh.material.emissiveIntensity, emission[mesh.userData.part]);
    const shader = {uniforms:{},vertexShader:THREE.ShaderLib.lambert.vertexShader,fragmentShader:THREE.ShaderLib.lambert.fragmentShader};
    mesh.material.onBeforeCompile(shader);
    assert.match(shader.fragmentShader,/smoothstep\(48\.0, 60\.0, vBedDistance\)/);
    assert.doesNotMatch(shader.fragmentShader,/uniform float time|mod\(floor\(gl_FragCoord/);
    if (mesh.userData.part === 'flowers') assert.match(shader.fragmentShader,/normal \*= faceDirection/);
    if (mesh.userData.part === 'soil') assert.match(shader.fragmentShader,/1\.0 - step\(0\.5, vBedPalette\)/,'planter soil never receives foliage lift');
  }
  kit.dispose();
});
