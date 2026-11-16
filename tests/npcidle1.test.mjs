await import('./net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const THREE = await import('../lib/three.module.js');
const { extractIdle, serializeIdle, numericRig, pinnedAsset, hash } = await import('../tools/npc/extract_n1_idle.mjs');
const BASE = 'ac3306670e2030e52d5383dc571fad8dd8ba0525';
const readSource = file => process.env.NPCIDLE1_BASE === '1'
  ? execFileSync('git', ['show', `${BASE}:${file}`], { timeout: 30000, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  : fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const source = readSource('js/npc4.js');
const dataText = fs.readFileSync(new URL('../content/npc4/idle_n1.json', import.meta.url), 'utf8');
const data = JSON.parse(dataText);
const slice = (from, to) => {
  const i = source.indexOf(from), j = source.indexOf(to, i);
  assert.ok(i >= 0 && j > i, `production slice ${from}`);
  return source.slice(i, j);
};
function idleFunctions() {
  if (!source.includes('  async function prepareNpc4Idle(')) {
    const line = source.split('\n').find(s => s.includes('if(a.dist<8)'));
    return { prepareNpc4Idle: async g => g,
      facePlayer: new Function('a', 'player', line), turnHead() {} };
  }
  return new Function('THREE', 'fetch', slice('  let idleSource;', '  // Full crowd skins')
    + ';return {prepareNpc4Idle,facePlayer,turnHead};')(THREE, async () => ({ ok: true, json: async () => data }));
}
const rad = THREE.MathUtils.degToRad, deg = THREE.MathUtils.radToDeg;
const wrap = x => Math.atan2(Math.sin(x), Math.cos(x));

function rigFromNumeric(rig) {
  const nodes = rig.nodes.map(n => {
    const o = n.bone ? new THREE.Bone() : new THREE.Group(); o.name = n.name;
    o.position.fromArray(n.position); o.quaternion.fromArray(n.quaternion); o.scale.fromArray(n.scale);
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    return o;
  });
  rig.nodes.forEach((n, i) => n.children.forEach(k => nodes[i].add(nodes[k])));
  const scene = new THREE.Group(); rig.roots.forEach(i => scene.add(nodes[i]));
  const animations = rig.clips.map(c => new THREE.AnimationClip(c.name, -1, c.tracks
    .filter(t => ['rotation', 'translation', 'scale'].includes(t.path)).map(t => {
      const property = { rotation: 'quaternion', translation: 'position', scale: 'scale' }[t.path];
      const Track = t.path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
      return new Track(`${t.bone}.${property}`, t.times, t.values,
        t.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
    })));
  scene.updateMatrixWorld(true);
  return { scene, animations };
}
function reversals(values, threshold = 3) {
  let count = 0, direction = 0, extreme = values[0];
  for (const value of values) {
    if (!direction) {
      if (Math.abs(value - extreme) > threshold) { direction = Math.sign(value - extreme); extreme = value; }
    } else if ((value - extreme) * direction >= 0) extreme = value;
    else if (Math.abs(value - extreme) > threshold) { count++; direction *= -1; extreme = value; }
  }
  return count;
}
function statistics(values) {
  const unwrapped = values.map((v, i) => i ? 0 : v);
  for (let i = 1; i < values.length; i++) unwrapped[i] = unwrapped[i - 1] + deg(wrap(rad(values[i] - values[i - 1])));
  return { range: Math.max(...unwrapped) - Math.min(...unwrapped), reversals: reversals(unwrapped),
    speed: Math.max(...unwrapped.slice(1).map((v, i) => Math.abs(v - unwrapped[i]) * 60)) };
}
function facing(scene) {
  const p = n => scene.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const yaw = v => deg(Math.atan2(v.x, v.z));
  return { head: yaw(p('headfront').sub(p('Head'))),
    hips: yaw(p('LeftUpLeg').sub(p('RightUpLeg')).cross(new THREE.Vector3(0, 1, 0))),
    leftFoot: yaw(p('LeftToeBase').sub(p('LeftFoot'))), rightFoot: yaw(p('RightToeBase').sub(p('RightFoot'))) };
}
function measure(gltf) {
  const idle = gltf.animations.find(c => c.name === 'Idle') ?? gltf.animations.find(c => c.name === 'Rest');
  const mixer = new THREE.AnimationMixer(gltf.scene); mixer.clipAction(idle).play();
  const samples = { head: [], hips: [], leftFoot: [], rightFoot: [] };
  // Two full loops include the actual mixer wrap, not just the interior keys.
  for (let f = 0; f <= Math.ceil(idle.duration * 120); f++) {
    mixer.setTime(f / 60); gltf.scene.updateMatrixWorld(true);
    const v = facing(gltf.scene); for (const k of Object.keys(samples)) samples[k].push(v[k]);
  }
  mixer.stopAllAction();
  return Object.fromEntries(Object.entries(samples).map(([k, v]) => [k, statistics(v)]));
}
const measurements = [];

test('NPCIDLE1 male source is pinned, reproducible and rotation-only', async () => {
  assert.equal(hash(dataText), '68610a0d2919d608926fb910ca381ed00cff252b8deecdfb80e52c9f305b9e63');
  assert.equal(serializeIdle(await extractIdle()), dataText);
  assert.equal(data.source.path, 'assets/N1_Nam.glb');
  assert.equal(data.tracks.length, 24);
  assert.equal(data.tracks.filter(t => t.bone === 'Hips').length, 1);
});

for (const tier of ['full', 'lite']) for (let base = 1; base <= 8; base++) {
  test(`NPCIDLE1 FK P${base} ${tier}: ${base === 4 ? 'preserve authored Rest (owner requirement)' : 'calm head/hips/feet including loop seam'}`, async () => {
    const numeric = await numericRig(pinnedAsset(`${tier === 'full' ? 'assets' : 'assets_lite'}/npc4_P${base}_l0_f0.glb`));
    const original = rigFromNumeric(numeric), after = rigFromNumeric(numeric), api = idleFunctions();
    const oldClips = [...after.animations], rests = after.scene.getObjectByName('Hips').position.clone();
    const before = measure(original);
    await api.prepareNpc4Idle(after);
    const idle = after.animations.find(c => c.name === 'Idle');
    const once = after.animations; await api.prepareNpc4Idle(after);
    assert.equal(after.animations, once, 'prepare once per template');
    assert.deepEqual(after.animations.map(c => c.name), oldClips.map(c => c.name), 'preserve clip names/order and Rest');
    for (const c of oldClips.filter(c => c.name !== 'Idle')) assert.ok(after.animations.includes(c), `keep ${c.name}`);
    assert.ok(after.scene.getObjectByName('Hips').position.equals(rests), 'NPC rest hip height is unchanged');
    const actual = measure(after); measurements.push({ base: `P${base}`, tier, preservedRest: !idle, before, after: actual });
    // P4 has only authored Rest. The owner explicitly keeps that clip, as
    // well as P7's separate Rest, byte-for-byte rather than replacing it.
    if (!idle) { assert.deepEqual(actual, before); return; }
    assert.ok(actual.head.range <= 10, `Head ${actual.head.range}°`);
    assert.ok(actual.hips.range <= 3, `Hips ${actual.hips.range}°`);
    assert.ok(actual.leftFoot.range <= 2, `Left foot ${actual.leftFoot.range}°`);
    assert.ok(actual.rightFoot.range <= 2, `Right foot ${actual.rightFoot.range}°`);
    assert.ok(actual.head.reversals <= 1, `Head reversals ${actual.head.reversals}`);
    assert.ok(actual.head.speed <= 20, `Head ${actual.head.speed}°/s`);
    assert.ok(idle.tracks.every(t => t.name.endsWith('.quaternion')), 'drop Hips translation and keep rotations only');
  });
}

test('NPCIDLE1 player circle: body <=2°/frame, +/-40° home, head +/-25° and <=90°/s', () => {
  const { facePlayer } = idleFunctions();
  for (const baseYaw of [0, 1.2, Math.PI - .05, -Math.PI + .05]) {
    const a = { x: 0, z: 0, yaw: baseYaw, role: { loop: 'wait' }, dist: 3 };
    let maximum = 0;
    for (let frame = 0; frame < 1200; frame++) {
      const angle = baseYaw + frame / 1200 * Math.PI * 6;
      const player = { x: Math.sin(angle) * 3, z: Math.cos(angle) * 3 };
      const previous = a.yaw, head = a.headYaw ?? 0;
      // The base snapped only at 5 Hz; the replacement runs every frame.
      if (source.includes('function facePlayer') || frame % 12 === 0) facePlayer(a, player, 1 / 60);
      maximum = Math.max(maximum, Math.abs(deg(wrap(a.yaw - previous))));
      assert.ok(Math.abs(deg(wrap(a.yaw - baseYaw))) <= 40 + 1e-8, 'home-facing limit');
      assert.ok(Number.isFinite(a.headYaw ?? 0));
      assert.ok(Math.abs(deg(a.headYaw ?? 0)) <= 25 + 1e-8, 'head clamp');
      assert.ok(Math.abs(deg((a.headYaw ?? 0) - head)) <= 1.5 + 1e-8, 'head speed');
    }
    assert.ok(maximum <= 2 + 1e-8, `max step ${maximum}°`);
    for (let i = 0; i < 240; i++) facePlayer(a, { x: 20, z: 20 }, 1 / 60);
    assert.ok(Math.abs(deg(wrap(a.yaw - baseYaw))) < .01, 'return home beyond 8m');
    assert.ok(Math.abs(deg(a.headYaw)) < .01, 'head returns too');
  }
});

test('NPCIDLE1 20° dead zone, seated facing and head offset do not accumulate between mixer ticks', async () => {
  const api = idleFunctions(), a = { x: 0, z: 0, yaw: 1.2, role: { loop: 'wait' }, dist: 3 };
  for (let i = 0; i < 200; i++) api.facePlayer(a, { x: Math.sin(1.2 + rad(19)) * 3, z: Math.cos(1.2 + rad(19)) * 3 }, 1 / 60);
  assert.equal(a.yaw, 1.2, 'dead zone');
  a.sit = true;
  for (let i = 0; i < 200; i++) api.facePlayer(a, { x: 3, z: 0 }, 1 / 60);
  assert.equal(a.yaw, 1.2); assert.ok(Number.isFinite(a.headYaw));

  const numeric = await numericRig(pinnedAsset('assets/npc4_P7_l0_f0.glb'));
  const g = rigFromNumeric(numeric); await api.prepareNpc4Idle(g);
  const model = new THREE.Group(); model.add(g.scene);
  const h = { role: { id: '01', base: 'P7', loop: 'wait' }, namedRef: {}, useLite: false,
    x: 0, y: 0, z: 0, yaw: 0, tick: 0, headYaw: rad(25), model, modelBones: { head: g.scene.getObjectByName('Head') },
    mixer: new THREE.AnimationMixer(g.scene), clips: g.animations, state: 'BREAK' };
  const render = new Function('THREE', 'turnHead', `
    const sessionFallback=false,tier=1,requestBase=()=>{},setModel=()=>{},npc4SeatRest=()=>{},alignSoles=()=>{};
    ${slice('function playWorkClip(', 'function disposeTemplate(')}
    ${slice('  function renderMeshyActor(', '  const npc4SeatRests')}
    return renderMeshyActor;`)(THREE, api.turnHead);
  for (let i = 0; i < 500; i++) {
    render(h, 'mid', 1 / 60, i / 60);
    assert.ok(h.headPose, 'head overlay is wired after mixer');
    const actual = deg(h.modelBones.head.quaternion.angleTo(h.headPose.quaternion));
    assert.ok(Math.abs(actual - 25) < .001, `head overlay ${actual}°`);
  }
});

test('NPCIDLE1 work/idle switch crossfades over 0.25s on the posed Head', () => {
  const play = new Function(slice('function playWorkClip(', 'function disposeTemplate(') + ';return playWorkClip;')();
  const root = new THREE.Group(), head = new THREE.Bone(); head.name = 'Head'; root.add(head);
  const clip = (name, angle) => new THREE.AnimationClip(name, 2, [new THREE.QuaternionKeyframeTrack('Head.quaternion', [0, 2],
    [...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle).toArray(),
      ...new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle).toArray()])]);
  const a = { role: { id: '01', base: 'P1', loop: 'wait' }, state: 'WORK', clips: [clip('Idle', 0), clip('Walk', .8)], mixer: new THREE.AnimationMixer(root) };
  play(a); a.mixer.update(0); const previous = a.action;
  a.walking = true; play(a); a.mixer.update(0);
  assert.ok(head.quaternion.angleTo(new THREE.Quaternion()) < 1e-6, 'no one-frame pop');
  a.mixer.update(.125);
  assert.ok(Math.abs(head.quaternion.angleTo(new THREE.Quaternion()) - .4) < .001, 'halfway pose');
  assert.ok(Math.abs(previous.getEffectiveWeight() - .5) < .001);
  a.mixer.update(.126);
  assert.ok(Math.abs(head.quaternion.angleTo(new THREE.Quaternion()) - .8) < .001, 'complete blend');
});

test('NPCIDLE1 fallback sway keeps periods with 0.03 yaw and 0.01 pitch', async () => {
  const source = readSource('js/character.js');
  assert.match(source, /B\.head\.rotation\.y = Math\.sin\(time \* 0\.37\) \* 0\.03;/);
  assert.match(source, /B\.head\.rotation\.x = Math\.sin\(time \* 1\.1\) \* 0\.01;/);
});

test('NPCIDLE1 normal and warm template paths prepare Idle before instance playback', () => {
  assert.match(slice('  async function requestBase(', '  // Current npc4 atlases'), /await prepareNpc4Idle\(gltf\)/);
  assert.match(slice('  let warmSources;', '  const controller ='), /await prepareNpc4Idle\(value\)/);
  assert.match(slice('  function update(dt,', '  const controller ='), /facePlayer\(a, player, Math\.max\(0, dt\)\)/);
});

test('NPCIDLE1 female base/shared profiles close every posed bone seam; male clips stay identical', async () => {
  const src = readSource('js/n1_assets.js').replace(/^import .*;\r?$/gm, '').replace(/export /g, '');
  const load = new Function('THREE', src + ';return loadN1Asset;')(THREE);
  for (const folder of ['assets', 'assets_lite']) for (const file of ['N1_Nu.glb', 'n2s/N1_body_female.glb', 'N1_Nam.glb', 'n2s/N1_body_male.glb']) {
    const gltf = rigFromNumeric(await numericRig(pinnedAsset(`${folder}/${file}`)));
    const original = gltf.animations, before = original.map(c => c.toJSON());
    const result = await load({ loadAsync: async () => gltf }, `${folder}/${file}`);
    if (/Nam|male/.test(file) && !/female/.test(file)) {
      assert.equal(result.animations, original, 'male clip array untouched');
      assert.deepEqual(result.animations.map(c => c.toJSON()), before, 'male values untouched');
      continue;
    }
    const idle = result.animations.find(c => c.name === 'Idle'), mixer = new THREE.AnimationMixer(result.scene);
    const action = mixer.clipAction(idle).setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
    mixer.setTime(0); result.scene.updateMatrixWorld(true);
    const starts = new Map(); result.scene.traverse(b => { if (b.isBone) starts.set(b.name, b.getWorldQuaternion(new THREE.Quaternion()).normalize()); });
    mixer.setTime(idle.duration); result.scene.updateMatrixWorld(true);
    const seams = [];
    result.scene.traverse(b => { if (b.isBone) {
      const seam = deg(starts.get(b.name).angleTo(b.getWorldQuaternion(new THREE.Quaternion()).normalize()));
      assert.ok(seam <= 1, `${folder}/${file} ${b.name} seam ${seam}°`); seams.push(seam);
    } });
    assert.equal(starts.size, 24);
    for (const c of original.filter(c => c.name !== 'Idle')) assert.ok(result.animations.includes(c), `${c.name} untouched`);
    const once = result.animations; await load({ loadAsync: async () => gltf }, `${folder}/${file}`);
    assert.equal(result.animations, once, 'female preparation is idempotent');
  }
});

test.after(() => {
  if (process.env.NPCIDLE1_METRICS) fs.writeFileSync(process.env.NPCIDLE1_METRICS, JSON.stringify(measurements, null, 2) + '\n');
});
