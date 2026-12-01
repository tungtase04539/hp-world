await import('./net/register.mjs');
const {beforeNpcMeshy7}=await import('../tools/qa/npcmeshy7/provenance.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const fs = await import('node:fs');
const { execFileSync } = await import('node:child_process');
const THREE = await import('../lib/three.module.js');
const { numericRig, pinnedAsset, hash } = await import('../tools/npc/extract_n1_idle.mjs');
const { rigFromNumeric, MALE_BODIES } = await import('../tools/npc/meshy_idle.mjs');
const { sampleJointAngles, angleSummary } = await import('../tools/npc/idle_angles.mjs');
const { withShuttlePlayClip } = await import('./shuttle/cifix124_character_pin.mjs');
const BASE = '811ae2d423b0199280664dc7951da234d2abab72';
const source = file => fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const base = file => execFileSync('git', ['show', `${BASE}:${file}`],
  { encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024 });
const oracle = JSON.parse(source('tests/npcidle4_source.json'));
const baseline = process.env.NPCIDLE4_BASE === '1';
const moduleText = baseline ? base('js/npc_idle_variant.js')
  .replace("'../lib/three.module.js'", JSON.stringify(new URL('../lib/three.module.js', import.meta.url).href))
  .replace(/'\.\.\/content\/npc4\/(idle_[^']+\.json)'/g, (_, name) =>
    JSON.stringify('data:application/json;base64,' + Buffer.from(base('content/npc4/' + name)).toString('base64'))) : null;
const api = baseline ? await import('data:text/javascript;base64,' + Buffer.from(moduleText).toString('base64'))
  : await import('../js/npc_idle_variant.js');
const rows = [], cache = new Map();

for (const folder of ['assets', 'assets_lite']) for (const body of MALE_BODIES) for (const variant of ['M1', 'M2']) {
  const file = folder + '/' + body;
  test(`NPCIDLE4 ${variant} ${file}: arm/elbow/knee match independent carrier within 4 degrees throughout the loop`, async () => {
    if (!cache.has(file)) cache.set(file, numericRig(pinnedAsset(file)));
    const g = rigFromNumeric(await cache.get(file));
    if (body.startsWith('npc4_P3')) g.scene.scale.x = .93;
    const rest = []; g.scene.traverse(b => { if (b.isBone) rest.push([b, b.quaternion.clone(), b.position.clone()]); });
    await api.prepareMaleIdle(g, variant);
    for (const [b, q, p] of rest) { assert.ok(b.quaternion.equals(q)); assert.ok(b.position.equals(p)); }
    const samples = sampleJointAngles(g, g.maleIdleClip), expected = oracle.clips[variant];
    const error = { upper: 0, elbow: 0, knee: 0 };
    for (const row of samples) {
      const phase = row.time % expected.duration;
      const ref = expected.samples[Math.min(expected.samples.length - 1, Math.round(phase * 60))];
      for (const [i, s] of ['Left', 'Right'].entries()) for (const [j, key] of ['upper', 'elbow', 'knee'].entries())
        error[key] = Math.max(error[key], Math.abs(row[s][key] - ref[1 + i * 3 + j]));
    }
    rows.push({ file, variant, angles: angleSummary(samples), sourceError: error });
    for (const [joint, value] of Object.entries(error)) assert.ok(value <= 4,
      `${joint}: source error ${value.toFixed(3)}° exceeds 4°`);
  });
}

test('NPCIDLE4 keeps source motion, arm alignment and seam blend with owner default M2', () => {
  assert.equal(api.MALE_IDLE_VARIANT, 'M2');
  assert.deepEqual(api.MALE_IDLE_VARIANTS, ['C1', 'C2', 'C3', 'M1', 'M2']);
  for (const variant of ['m1', 'm2']) {
    const file = `content/npc4/idle_male_${variant}.json`, data = JSON.parse(source(file)), previous = JSON.parse(base(file));
    for (const key of ['source', 'tracks', 'armWorld', 'duration', 'loopBlendSeconds']) assert.deepEqual(data[key], previous[key], key);
    assert.equal(data.source.sha256, oracle.sourceSha256);
    assert.equal(data.loopBlendSeconds, .6); assert.ok(Buffer.byteLength(source(file)) < 80000);
    assert.equal(data.legWorld.length, 6);
    for (const track of data.legWorld) {
      assert.deepEqual(track.values.slice(0, 4), track.values.slice(-4));
      assert.equal(track.restWorld.length, 4); assert.equal(track.axis.length, 3);
    }
  }
});

test('NPCIDLE4 female, legacy variants and standing phase policy retain dispatch bytes outside DACAU2A playClip', () => {
  // NQCROWD1: remote-only sole math; exact undo provenance in net/nqcrowd1_remote_rig_cost.test.mjs.
  for (const file of ['js/n1_character.js', 'js/n1_assets.js', 'js/character.js', 'content/npc4/idle_n1.json'])
    assert.equal(hash(source(file)), file === 'js/n1_character.js' ? '7fcb0e5cea068dc721b9b55caf8df3784ec22ff71980d53d0ce155c64ad3e485' : hash(file === 'js/character.js' ? withShuttlePlayClip(base(file)).replace('B.head.rotation.y = Math.sin(time * 0.37) * 0.03;', 'B.head.rotation.y = 0;') : base(file)), file);
  // VETCAM1 owner 17/11 requires hook chaining; retain the byte pin everywhere else.
  const npcBefore = base('js/npc4.js')
    // V2DEFFIX1 reads the actual pending count at the shared entry boundary.
    .replace('    stats: () => ({ ...stats, enabled }), actors, catalog, budget,', '    get pendingTemplates() { return npc4PendingTemplates.size; },\n    stats: () => ({ ...stats, enabled }), actors, catalog, budget,')
    .replace('        material.onBeforeCompile = shader => {', '        const compile = material.onBeforeCompile, cacheKey = material.customProgramCacheKey();\n        material.onBeforeCompile = function(shader, renderer) {\n          compile.call(this, shader, renderer);')
    .replace("material.customProgramCacheKey = () => 'npc4_clothmask_v1';", "material.customProgramCacheKey = () => cacheKey + ':npc4_clothmask_v1';")
    .replace('material.onBeforeCompile=shader=>{\n          compile.call(material,shader);', 'material.onBeforeCompile=function(shader,renderer){\n          compile.call(this,shader,renderer);');
  // NPCLOOK1 (22/11): keep the shader-chain baseline and pin the new standing dispatch byte-for-byte.
  assert.equal(hash(npcBefore), 'f71db8f8df43e83f119739bbd1a0ff2a5c3be273a845e279876b982e0c3e644e');
  assert.equal(hash(beforeNpcMeshy7(source('js/npc4.js'))), '4dcc396e2dcfbbaf545cea4d91e680d53adf20dc1b630fabcc9e23079227a5d3');
  const module = source('js/npc_idle_variant.js'), previous = base('js/npc_idle_variant.js');
  assert.equal(module.slice(module.indexOf('const D =')), previous.slice(previous.indexOf('const D =')).replace(
    '      const glanceTime = time % 11;\n      if (glanceTime < 3) rotate(bones[5], up, Math.sin(Math.PI * glanceTime / 3) ** 2 * 2.5 * D * weight * (Math.floor(time / 11) % 2 ? -1 : 1));\n', ''));
  // Existing per-actor phase offsets and skin-swap continuity stay in effect.
  assert.match(source('js/npc4.js'), /action\.time = \(Number\(a\.role\.id\) \* \.61 \+ \(a\.preset\?\.identitySeed \?\? 0\) \* \.37\)/);
  assert.match(source('js/npc4.js'), /next\.mixer\.setTime\(a\.mixer\.time\)/);
});

test('NPCIDLE4 measurement detects a bent knee geometrically, independent of retarget quaternions', () => {
  const root = new THREE.Group();
  const hips = new THREE.Bone(); hips.name = 'Hips'; root.add(hips);
  const neck = new THREE.Bone(); neck.name = 'neck'; neck.position.y = 1; hips.add(neck);
  for (const s of ['Left', 'Right']) for (const [names, x] of [[['Arm', 'ForeArm', 'Hand'], .3], [['UpLeg', 'Leg', 'Foot'], .1]]) {
    let parent = hips;
    for (const [i, n] of names.entries()) {
      const b = new THREE.Bone(); b.name = s + n; b.position.set(i ? 0 : x, i ? -1 : 0, 0); parent.add(b); parent = b;
    }
  }
  const sample = () => sampleJointAngles({ scene: root }, new THREE.AnimationClip('Idle', 1, []), { seconds: 0 })[0];
  assert.equal(sample().Left.knee, 0);
  root.getObjectByName('LeftLeg').rotation.x = Math.PI / 6;
  assert.ok(Math.abs(sample().Left.knee - 30) < 1e-6);
});

test.after(() => { if (process.env.NPCIDLE4_METRICS) fs.writeFileSync(process.env.NPCIDLE4_METRICS, JSON.stringify(rows, null, 2) + '\n'); });
