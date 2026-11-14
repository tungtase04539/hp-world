await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {spawnSync} = await import('node:child_process');
const n1 = await import('../../js/n1_character.js');

test('NQ outfits use lite at tiers 1/2; other outfits retain their tier decision', () => {
  assert.equal(typeof n1.n1LiteFor, 'function');
  for (const key of ['nq_hs', 'nq_hsw', 'nq_cn', 'nq_le']) {
    assert.deepEqual([1, 2, 3].map(tier => n1.n1LiteFor(key, tier)), [true, true, false], key);
  }
  for (const key of [null, 'phuong_do', 'cong_nhan', 'nq_unknown']) {
    assert.deepEqual([1, 2, 3].map(tier => n1.n1LiteFor(key, tier)), [true, false, false], String(key));
  }
});

// Exercise the real preload, first actor request, appearance changes and LOD
// ticks with fresh module caches for each tier. No browser or asset fixtures.
const probe = `
await import('./tests/net/register.mjs');
const assert = (await import('node:assert/strict')).default;
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('./js/n1_assets.js');
const {preloadN1, makeN1Player} = await import('./js/n1_character.js');
const tier = Number(process.env.HP_TIER), requests = [], rigs = [];
configureN1Assets({male:'probe-male', female:'probe-female'}, s => s, s => s.replace('assets/', 'assets_lite/'));
GLTFLoader.prototype.loadAsync = async url => {
  requests.push(url);
  const scene = new THREE.Group(), hip = new THREE.Bone(); hip.name = 'Hips'; scene.add(hip);
  const geometry = new THREE.BoxGeometry(.1, .1, .1), count = geometry.attributes.position.count;
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
  const weights = new Float32Array(count * 4); for (let i=0;i<count;i++) weights[i*4]=1;
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  mesh.bind(new THREE.Skeleton([hip])); scene.add(mesh);
  return {scene, animations:[new THREE.AnimationClip('Idle', 1, [])]};
};
try {
  for (const key of ['nq_hs', 'nq_hsw', 'nq_cn', 'nq_le']) for (const gender of ['male', 'female']) {
    // Explicit false cannot opt a T2M NQ preload into full assets.
    await preloadN1({gender, override:key, lite:false});
    const rig = makeN1Player({gender, costumeOverride:key}); rigs.push(rig); await rig.ready;
    assert.equal(rig.n1Status().error, null);
    assert.equal(rig.n1Status().loaded, true);
  }
  const full = () => requests.filter(p => p.startsWith('assets/n2/nq_'));
  assert.equal(full().length, tier <= 2 ? 0 : 4, 'full template cache cap includes preloads and both genders');
  assert.equal(new Set(full()).size, full().length, 'actors share preloaded templates');
  assert.equal(rigs.filter(r => r.n1Status().lod === 'full').length, tier <= 2 ? 0 : 4);
  const duplicate = makeN1Player({gender:'male', costumeOverride:'nq_hs'}); rigs.push(duplicate); await duplicate.ready;
  assert.equal(full().length, tier <= 2 ? 0 : 4, 'duplicates do not consume a distinct slot');
  for (const distance of [40, 0, 40, 0]) {
    for (const rig of rigs) rig.tickN1(.02, distance);
    await Promise.all(rigs.map(r => r.ready));
    assert.equal(full().length, tier <= 2 ? 0 : 4, 'distance ticks cannot bypass the cap');
    if (distance === 40) assert.ok(rigs.every(r => r.n1Status().lod === 'lite'));
  }
  rigs[0].setCostumeOverride(null); await rigs[0].ready;
  assert.equal(rigs[0].n1Status().lod, tier <= 1 ? 'lite' : 'full', 'removing NQ restores the normal tier rule immediately');
  rigs[0].setCostumeOverride('nq_hs'); await rigs[0].ready;
  assert.equal(rigs[0].n1Status().lod, tier <= 2 ? 'lite' : 'full');
  console.log(JSON.stringify({tier, full:full(), lods:rigs.map(r => r.n1Status().lod)}));
} finally { for (const rig of rigs) rig.disposeN1(); }
`;
for (const tier of [1, 2, 3]) test(`NQ preload and actors retain the bounded LOD policy at tier ${tier}`, () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '--eval', probe], {
    cwd: new URL('../../', import.meta.url), env: {...process.env, HP_TIER:String(tier)}, encoding:'utf8', timeout:30000
  });
  assert.equal(child.status, 0, child.stdout + child.stderr);
});
