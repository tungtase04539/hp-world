await import('./net/register.mjs');
const {beforeNpcMeshy7}=await import('../tools/qa/npcmeshy7/provenance.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const THREE = await import('../lib/three.module.js');
const { numericRig, pinnedAsset, hash } = await import('../tools/npc/extract_n1_idle.mjs');
const { rigFromNumeric, measureClip, failures, MALE_BODIES } = await import('../tools/npc/meshy_idle.mjs');
const { handBodyProbe } = await import('../tools/npc/idle_geometry.mjs');
const { withShuttlePlayClip } = await import('./shuttle/cifix124_character_pin.mjs');
const BASE = '092284a6c6af4398bc184d6badb45cd9c0640985';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const base = f => execFileSync('git', ['show', `${BASE}:${f}`], { encoding: 'utf8', timeout: 30000, maxBuffer: 8 * 1024 * 1024 });
// Same tests can replay the dispatch implementation without a second checkout.
// Numeric controls below then measure the original authored fallback clips.
const api = process.env.NPCIDLE3_BASE === '1'
  ? await import('data:text/javascript;base64,' + Buffer.from(base('js/npc_idle_variant.js')
    .replaceAll("'../content/npc4/idle_n1.json'", JSON.stringify(new URL('../content/npc4/idle_n1.json', import.meta.url).href))).toString('base64'))
  : await import('../js/npc_idle_variant.js');
const variants = ['M1', 'M2'];
const sourceClips = ['Idle_11', 'Idle_12'];
const sourceHashes = ['1c916331155785594f8fc73a5535afc98d7ed98cb05a0f32225125cdd7ba55e0', '1c916331155785594f8fc73a5535afc98d7ed98cb05a0f32225125cdd7ba55e0'];
const rigCache = new Map(), metrics = [];
async function rig(file) {
  if (!rigCache.has(file)) rigCache.set(file, numericRig(pinnedAsset(file)));
  const g = rigFromNumeric(await rigCache.get(file));
  // The P3 named body is narrowed in production. Its unnormalised height
  // makes these centimetre gates slightly stricter than the 1.73 m actor.
  if (file.includes('npc4_P3')) g.scene.scale.x = .93;
  return g;
}
async function prepare(g, variant) {
  if (process.env.NPCIDLE3_BASE === '1') {
    await api.prepareMaleIdle(g, 'C1');
    g.maleIdleClip = g.animations.find(c => /^idle$/i.test(c.name)) ?? g.animations.find(c => /^rest$/i.test(c.name));
    return;
  }
  await api.prepareMaleIdle(g, variant);
}

test('NPCIDLE3 one-line owner pick selects M2; only reviewed M1–M2 are available', async () => {
  assert.equal(api.MALE_IDLE_VARIANT, 'M2');
  assert.deepEqual(api.MALE_IDLE_VARIANTS, ['C1', 'C2', 'C3', ...variants]);
  for (const file of ['js/npc4.js', 'js/n1_character.js']) assert.match(read(file), /MALE_IDLE_VARIANT.*prepareMaleIdle/);
  await assert.rejects(() => api.prepareMaleIdle(awaitableFixture(), 'M6'), /male_idle_unavailable:M6/);
});
function awaitableFixture() { return { scene: new THREE.Group(), animations: [] }; }

for (const [i, variant] of variants.entries()) test(`NPCIDLE3 ${variant} compact source identity and closed keys`, () => {
  const text = read(`content/npc4/idle_male_${variant.toLowerCase()}.json`), data = JSON.parse(text);
  assert.ok(Buffer.byteLength(text) <= 80000);
  assert.equal(data.variant, variant); assert.equal(data.source.clip, sourceClips[i]);
  assert.equal(data.source.sha256, sourceHashes[i]); assert.equal(data.tracks.length, 25);
  assert.equal(data.tracks.filter(t => t.path === 'rotation').length, 24);
  assert.equal(data.tracks.filter(t => t.path === 'translation' && t.bone === 'Hips').length, 1);
  assert.ok(data.duration > 1 && data.loopBlendSeconds === .6);
  for (const t of data.tracks) {
    const n = t.path === 'rotation' ? 4 : 3;
    assert.equal(t.values.length, t.times.length * n);
    assert.ok(t.times.every((v, j) => Number.isFinite(v) && (!j || v > t.times[j - 1])));
    assert.ok(t.values.every(Number.isFinite));
    assert.deepEqual(t.values.slice(0, n), t.values.slice(-n), `${t.bone} closed`);
  }
});

for (const folder of ['assets', 'assets_lite']) for (const body of MALE_BODIES) for (const variant of variants) {
  const file = `${folder}/${body}`;
  test(`NPCIDLE3 ${variant} ${file}: FK through real mixer wraps, foot sliding and all-bone seam`, async () => {
    const g = await rig(file), authored = [...g.animations]; await prepare(g, variant);
    const clip = g.maleIdleClip;
    assert.ok(clip, 'standing clip');
    const m = measureClip(g, clip); metrics.push({ variant, file, ...m });
    assert.deepEqual(failures(m), [], JSON.stringify(m));
    assert.ok(m.seamCm < .001, `position seam ${m.seamCm} cm`);
    assert.ok(m.axes.head.range <= 25); assert.ok(m.axes.head.maxReversals4s <= 2);
    assert.ok(m.axes.head.speed <= 45 && m.maxHeadAngularSpeed <= 45);
    assert.ok(m.footSlidingCm <= 2); assert.ok(m.seamDeg <= 1);
    for (const c of authored.filter(c => !/^idle$/i.test(c.name))) assert.ok(g.animations.includes(c), `${c.name} preserved`);
    if (process.env.NPCIDLE3_BASE !== '1') {
      const once = g.animations; await api.prepareMaleIdle(g, variant); assert.equal(g.animations, once);
      assert.equal(clip.tracks.filter(t => t.name === 'Hips.position').length, 1);
    }
  });
}

test('NPCIDLE3 captured motion reaches the posed player bones without C3 layers or hidden foot IK', async () => {
  for (const variant of variants) {
    const g = await rig('assets/n2/nq_hs_male.glb'); await prepare(g, variant);
    const mixer = new THREE.AnimationMixer(g.scene); mixer.clipAction(g.maleIdleClip).play(); mixer.setTime(2.2);
    const bones = []; g.scene.traverse(b => { if (b.isBone) bones.push(b); });
    const before = bones.map(b => [b.position.clone(), b.quaternion.clone()]);
    const pose = api.createMaleIdlePose(g.scene, 'owner', variant);
    for (let i = 0; i < 120; i++) { pose.restore(); pose.apply(1 / 60, true); }
    for (const [i, b] of bones.entries()) {
      assert.ok(b.position.equals(before[i][0])); assert.ok(b.quaternion.equals(before[i][1]));
    }
    assert.equal(pose.influence, 1, 'standing player still grounds its soles');
  }
});

for (const folder of ['assets', 'assets_lite']) for (const body of MALE_BODIES) for (const variant of variants)
  test(`NPCIDLE3 ${variant} ${folder}/${body}: skinned hands clear the actual bulky torso and legs`, async () => {
    const file = `${folder}/${body}`, g = await rig(file); await prepare(g, variant);
    const result = await handBodyProbe(g, g.maleIdleClip, file);
    metrics.push({ variant, geometry: result });
    for (const row of result.rows) assert.deepEqual(row.inside, [0, 0], `hand/body penetration >2mm at ${row.time}s`);
  });

test('NPCIDLE3 rest-delta rotation and hip-height translation survive different rigs', async () => {
  for (const body of ['npc4_P4_l0_f0.glb', 'n2/nq_cn_male.glb', 'N1_Nam.glb']) {
    const g = await rig('assets/' + body), data = JSON.parse(read('content/npc4/idle_male_m1.json'));
    const hips = g.scene.getObjectByName('Hips'), rest = hips.position.clone(), hipQ = hips.quaternion.clone();
    await prepare(g, 'M1'); const pos = g.maleIdleClip.tracks.find(t => t.name === 'Hips.position');
    assert.ok(pos, 'captured hip motion must reach every target');
    const input = data.tracks.find(t => t.path === 'translation'), rotation = data.tracks.find(t => t.bone === 'Hips' && t.path === 'rotation');
    const ratio = rest.y / input.rest[1];
    for (let i = 0; i < pos.values.length; i++) assert.ok(Math.abs(pos.values[i] - (rest.getComponent(i % 3) + (input.values[i] - input.rest[i % 3]) * ratio)) < .00002);
    const q = hipQ.multiply(new THREE.Quaternion().fromArray(rotation.rest).invert()).multiply(new THREE.Quaternion().fromArray(rotation.values)).normalize();
    assert.ok(q.angleTo(new THREE.Quaternion().fromArray(g.maleIdleClip.tracks.find(t => t.name === 'Hips.quaternion').values).normalize()) < .000001);
  }
});

test('NPCIDLE3 female runtime and legacy numeric source retain dispatch bytes outside DACAU2A playClip', () => {
  // NQCROWD1: remote-only sole math; exact undo provenance in net/nqcrowd1_remote_rig_cost.test.mjs.
  for (const file of ['js/n1_character.js', 'js/n1_assets.js', 'js/character.js', 'content/npc4/idle_n1.json'])
    assert.equal(hash(read(file)), file === 'js/n1_character.js' ? '7fcb0e5cea068dc721b9b55caf8df3784ec22ff71980d53d0ce155c64ad3e485' : hash(file === 'js/character.js' ? withShuttlePlayClip(base(file)).replace('B.head.rotation.y = Math.sin(time * 0.37) * 0.03;', 'B.head.rotation.y = 0;') : base(file)), file);
  // VETCAM1 owner 17/11 requires hook chaining; retain the byte pin everywhere else.
  const npcBefore = base('js/npc4.js')
    // V2DEFFIX1 reads the actual pending count at the shared entry boundary.
    .replace('    stats: () => ({ ...stats, enabled }), actors, catalog, budget,', '    get pendingTemplates() { return npc4PendingTemplates.size; },\n    stats: () => ({ ...stats, enabled }), actors, catalog, budget,')
    .replace('        material.onBeforeCompile = shader => {', '        const compile = material.onBeforeCompile, cacheKey = material.customProgramCacheKey();\n        material.onBeforeCompile = function(shader, renderer) {\n          compile.call(this, shader, renderer);')
    .replace("material.customProgramCacheKey = () => 'npc4_clothmask_v1';", "material.customProgramCacheKey = () => cacheKey + ':npc4_clothmask_v1';")
    .replace('material.onBeforeCompile=shader=>{\n          compile.call(material,shader);', 'material.onBeforeCompile=function(shader,renderer){\n          compile.call(this,shader,renderer);');
  // NPCLOOK1 (22/11): keep the shader-chain baseline and pin the new standing dispatch byte-for-byte.
  assert.equal(hash(npcBefore), 'f71db8f8df43e83f119739bbd1a0ff2a5c3be273a845e279876b982e0c3e644e');
  assert.equal(hash(beforeNpcMeshy7(read('js/npc4.js'))), '4dcc396e2dcfbbaf545cea4d91e680d53adf20dc1b630fabcc9e23079227a5d3');
  assert.deepEqual(['P1', 'P2', 'P6', 'P7', 'P8'].filter(api.maleNpcBase), []);
});

test('NPCIDLE3 FK gate rejects a real broken authored idle instead of accepting rest-only markers', async () => {
  const g = await rig('assets/npc4_P3_l0_f0.glb'), m = measureClip(g, g.animations.find(c => c.name === 'Idle'));
  assert.ok(m.axes.head.range > 25 && m.maxHeadAngularSpeed > 45);
  assert.ok(failures(m).includes('head range >25deg'));
});

test.after(() => { if (process.env.NPCIDLE3_METRICS) fs.writeFileSync(process.env.NPCIDLE3_METRICS, JSON.stringify(metrics, null, 2) + '\n'); });
