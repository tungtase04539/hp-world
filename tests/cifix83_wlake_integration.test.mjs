await import('./net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {createHash} = await import('node:crypto');
const {gunzipSync} = await import('node:zlib');
const THREE = await import('../lib/three.module.js');
const {extract, checkTargets} = await import('../tools/gfx/patch_audit.mjs');
const terrain = await import('../js/terrain.js');
const {validateCityxTraffic} = await import('../tools/gen_cityx_traffic.mjs');
const read = file => readFileSync(new URL('../' + file, import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
// As in A15, execute the real water source with browser dependencies supplied;
// importing daynight would start the asset workers, outside this Node gate.
const bindings = {THREE, ...terrain, NIGHT_U: {value: 0}, TIER: 3, document};
const {makeWaterMaterial, coverLakeWater} = Function(...Object.keys(bindings),
  read('js/water.js').toString().replace(/^import .*;\r?\n/gm, '').replace(/\bexport /g, '')
    + '\nreturn {makeWaterMaterial, coverLakeWater};')(...Object.values(bindings));

test('CIFIX83 lake water uses shader targets proven by the real Three source', () => {
  const source = read('js/water.js').toString();
  const targets = checkTargets(extract(source, 'js/water.js'), THREE);
  assert.ok(targets.length > 0);
  assert.deepEqual(targets.filter(row => row.status === 'missing'), []);
});

test('CIFIX83 real main and raised water keep the analytic bank before shore shading', () => {
  const {mat, normal} = makeWaterMaterial(4096, 4096);
  const texture = new THREE.DataTexture(new Float32Array(4), 1, 1);
  texture.userData.lakeBand = {segments: texture, lakes: []};
  const compile = material => {
    const shader = {uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader};
    material.onBeforeCompile(shader, {});
    return shader;
  };
  try {
    const original = compile(mat);
    assert.ok(!original.uniforms.tWlakeEdges);
    coverLakeWater(mat, texture);
    const hook = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    coverLakeWater(mat, texture);
    assert.equal(mat.onBeforeCompile, hook, 'covering the same water twice is inert');
    assert.equal(mat.customProgramCacheKey(), key);
    const raised = mat.clone();
    raised.onBeforeCompile = mat.onBeforeCompile;
    raised.customProgramCacheKey = mat.customProgramCacheKey;
    coverLakeWater(raised, texture);
    for (const material of [mat, raised]) {
      const shader = compile(material), source = shader.fragmentShader;
      assert.equal(shader.uniforms.tWlakeEdges.value, texture);
      assert.equal(shader.uniforms.tShore.value, original.uniforms.tShore.value);
      assert.equal((source.match(/float wlakeSD\(/g) || []).length, 1);
      assert.equal((source.match(/float lakeD =/g) || []).length, 1);
      assert.ok(source.indexOf('float hpLake =') < source.indexOf('float lakeD ='));
      assert.ok(source.indexOf('hpDepth = -lakeD; hpLake = 1.0;') < source.indexOf('float hpShoreW ='));
      assert.ok(source.includes('if (lakeD >= -1.32 && lakeD < 0.0) discard;'));
      assert.ok(source.includes('roughnessFactor = mix( roughnessFactor, 0.32, hpShoreW * 0.8 );'));
    }
    const incompatible = new THREE.MeshStandardMaterial();
    coverLakeWater(incompatible, texture);
    assert.throws(() => compile(incompatible), /lake water.*shore/i,
      'a disconnected prior hook must fail instead of silently dropping the bank');
    incompatible.dispose();
    raised.dispose();
  } finally {
    texture.dispose(); normal.dispose(); mat.userData.shore.dispose();
    mat.userData.cityLights.dispose(); mat.dispose();
  }
});

test('CIFIX83 shipped traffic validates current sources and still rejects forged provenance', () => {
  const data = JSON.parse(gunzipSync(read('content/cityx/traffic.json.gz')));
  assert.equal(validateCityxTraffic(data), data);
  const forged = structuredClone(data);
  forged.provenance.sources.find(row => row.file === 'js/mapdata.js').sha256 = '0'.repeat(64);
  assert.throws(() => validateCityxTraffic(forged), /source hash mismatch/);
  const changed = structuredClone(data);
  changed.provenance.rawInputs[0].sha256 = '0'.repeat(64);
  assert.throws(() => validateCityxTraffic(changed), /manifest\/cell\/license bytes changed/);
});

test('CIFIX83 residency and both ring descriptors pin every current local source', () => {
  const residency = JSON.parse(read('content/gfx/material_residency.json'));
  const rows = residency.sources.filter(row => row.file !== 'XB1/types_core.json.gz');
  for (const quadrant of ['ne', 'sw']) {
    const sector = JSON.parse(read('content/cityx/ring_a/' + quadrant + '/sector.json'));
    rows.push(...Object.entries(sector.sources.toolShas).map(([file, sha256]) => ({file, sha256})));
  }
  assert.ok(rows.some(row => row.file === 'js/mapdata.js'));
  assert.ok(rows.some(row => row.file === 'js/terrain.js'));
  for (const row of rows) assert.equal(sha(read(row.file)), row.sha256, row.file);
});
