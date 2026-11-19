await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {execFileSync} = await import('node:child_process');
if (process.env.FLOWERFILM_BASE_REF) {
  const {registerHooks} = await import('node:module');
  registerHooks({load(url, context, next) {
    const result = next(url, context), file = ['js/nq/shared/gesture_flowers.js', 'js/nq/shared/gesture_rig.js'].find(p => url.endsWith('/' + p));
    return file ? {...result, source: execFileSync('git', ['show', process.env.FLOWERFILM_BASE_REF + ':' + file], {encoding: 'utf8', timeout: 10000})} : result;
  }});
}
const T = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {makeN1Player} = await import('../../js/n1_character.js');
const {giveFlowers, receiveFlowers, createFlowerExchange} = await import('../../js/nq/shared/gesture_flowers.js');
const {readFileSync} = await import('node:fs');
const ASSETS_SHA = /export const ASSETS_SHA = '([a-f0-9]+)'/.exec(readFileSync(new URL('../../js/assets.js', import.meta.url), 'utf8'))[1];
const canvas = () => ({width: 0, height: 0, getContext: () => ({fillRect() {}})});

// Read the real full/lite bind skeletons without textures, DOM or a renderer.
function skeleton(gender, lite) {
  const blob = execFileSync('git', ['show', `${ASSETS_SHA}:${lite ? 'assets_lite' : 'assets'}/N1_${gender === 'female' ? 'Nu' : 'Nam'}.glb`], {timeout: 30000, maxBuffer: 64 * 1024 * 1024});
  const doc = JSON.parse(blob.subarray(20, 20 + blob.readUInt32LE(12)).toString());
  const nodes = doc.nodes.map(n => {
    const b = new T.Bone(); b.name = n.name ?? '';
    if (n.matrix) new T.Matrix4().fromArray(n.matrix).decompose(b.position, b.quaternion, b.scale);
    else { if (n.translation) b.position.fromArray(n.translation); if (n.rotation) b.quaternion.fromArray(n.rotation); if (n.scale) b.scale.fromArray(n.scale); }
    return b;
  });
  doc.nodes.forEach((n, i) => n.children?.forEach(j => nodes[i].add(nodes[j])));
  const scene = new T.Group(); doc.scenes[doc.scene ?? 0].nodes.forEach(i => scene.add(nodes[i])); return scene;
}
async function actor(gender, lite, t) {
  const old = GLTFLoader.prototype.loadAsync;
  configureN1Assets({male: `flowerfilm-m-${lite}`, female: `flowerfilm-f-${lite}`}, s => s, s => s);
  GLTFLoader.prototype.loadAsync = async () => ({scene: skeleton(gender, lite), animations: [new T.AnimationClip('Idle', 1, [])]});
  const rig = makeN1Player(); await rig.ready;
  if (gender === 'female') { rig.setGender(gender); await rig.ready; }
  assert.equal(rig.n1Status().loaded, true);
  t.after(() => { rig.disposeN1(); GLTFLoader.prototype.loadAsync = old; });
  return rig;
}
for (const gender of ['male', 'female']) for (const lite of [false, true]) {
  for (const role of ['giver', 'receiver']) for (const cancelled of [false, true]) test(`FLOWERFILM ${gender} ${lite ? 'lite' : 'full'} ${role} ${cancelled ? 'cancelled' : 'normal'}: every release frame`, async t => {
    const rig = await actor(gender, lite, t), bones = [], base = new Map(), previous = new Map();
    for (const side of ['Left', 'Right']) for (const part of ['Arm', 'ForeArm', 'Hand']) {
      const b = rig.group.getObjectByName(side + part); assert.ok(b); bones.push(b); base.set(b, b.quaternion.clone());
    }
    rig.group.position.set(4, 2, -3); rig.group.rotation.y = .7; rig.group.updateMatrixWorld(true);
    const shoulder = rig.group.worldToLocal(bones[0].getWorldPosition(new T.Vector3())).y;
    const target = rig.group.localToWorld(new T.Vector3(0, shoulder - .24, .4)).toArray();
    const gesture = (role === 'giver' ? giveFlowers : receiveFlowers)({THREE: T, rig});
    let minForward = Infinity, maxTwist = 0, maxWrist = 0, minDot = 1, bow = 0, held, headBefore, headBowed;
    for (let frame = 0; frame < 156; frame++) {
      const time = frame / 60; rig.tickN1(1 / 60);
      if (cancelled && frame === 36) gesture.cancel(time);
      gesture.update(time, target);
      const state = gesture.state(); bow = Math.max(bow, state.bow ?? 0);
      if (frame === 48) held = state.centre.slice();
      if (role === 'giver' && !cancelled && frame >= 48 && frame <= 57) assert.ok(new T.Vector3(...state.centre).distanceTo(new T.Vector3(...held)) < .001, 'support weight for 0.15 s');
      if (frame === 36) headBefore = rig.group.worldToLocal(rig.group.getObjectByName('Head').getWorldPosition(new T.Vector3()));
      if (frame === (cancelled ? 102 : 114)) headBowed = rig.group.worldToLocal(rig.group.getObjectByName('Head').getWorldPosition(new T.Vector3()));
      if (frame < (cancelled ? 36 : 48)) continue;
      for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
        const hand = rig.group.getObjectByName(side + 'Hand'), fore = hand.parent;
        const normal = new T.Vector3(sign, 0, 0).applyQuaternion(hand.getWorldQuaternion(new T.Quaternion())).applyQuaternion(rig.group.getWorldQuaternion(new T.Quaternion()).invert());
        assert.ok(!(normal.y > .05 && normal.z < -.05), `palm backward-up at ${frame}: ${normal.toArray()}`);
        if (state.release === 1) assert.ok(normal.x * sign < -.97, 'resting palms face the thighs');
        const local = rig.group.worldToLocal(rig.palmWorld(side === 'Left' ? 'L' : 'R', new T.Vector3()));
        minForward = Math.min(minForward, local.z); assert.ok(local.z > .03, 'hand stays before hip plane');
        const q = base.get(fore).clone().invert().multiply(fore.quaternion), axis = hand.position.clone().normalize();
        let twist = 2 * Math.atan2(new T.Vector3(q.x, q.y, q.z).dot(axis), q.w);
        twist = Math.abs(Math.atan2(Math.sin(twist), Math.cos(twist))) * 180 / Math.PI;
        maxTwist = Math.max(maxTwist, twist); assert.ok(twist <= 80.00001, 'forearm twist ' + twist);
        const wrist = base.get(hand).clone().invert().multiply(hand.quaternion);
        const angle = 2 * Math.atan2(wrist.y, wrist.w);
        const wristTwist = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) * 180 / Math.PI;
        maxWrist = Math.max(maxWrist, wristTwist); assert.ok(wristTwist <= 80.00001, 'wrist twist ' + wristTwist);
      }
      for (const b of bones) {
        const prev = previous.get(b); if (prev) { const dot = prev.dot(b.quaternion); minDot = Math.min(minDot, dot); assert.ok(dot >= 0, 'quaternion hemisphere'); assert.ok(dot > .98, 'continuous rotations'); }
        previous.set(b, b.quaternion.clone());
      }
    }
    if (role === 'giver') { assert.ok(bow >= 10 * Math.PI / 180 && bow <= 15 * Math.PI / 180, 'respectful upper-body bow'); assert.ok(headBowed.z > headBefore.z + .04 && headBowed.y < headBefore.y, 'head moves forward/down with the upper body'); assert.equal(gesture.state().release, 1); }
    console.log('FLOWERFILM_METRICS', JSON.stringify({gender, lite, role, cancelled, minForward, maxTwist, maxWrist, minDot, bowDeg: bow * 180 / Math.PI}));
    gesture.dispose();
  });
}
test('FLOWERFILM cancellation withdraws both actors before cleanup and never commits', async t => {
  const giver = await actor('male', false, t), receiver = await actor('female', true, t), scene = new T.Scene();
  scene.add(giver.group, receiver.group); receiver.group.position.z = .8; let commits = 0;
  const exchange = createFlowerExchange({THREE: T, giver, receiver, scene, canvas, onHandover() { commits++; }});
  exchange.update(.4); exchange.cancel(.4);
  assert.equal(exchange.bouquet.mesh.parent, null);
  for (let frame = 25; frame < 66; frame++) { assert.equal(exchange.update(frame / 60), true); for (const rig of [giver, receiver]) for (const side of ['L', 'R']) assert.ok(rig.group.worldToLocal(rig.palmWorld(side, new T.Vector3())).z > 0); }
  assert.equal(exchange.update(1.11), false); assert.equal(commits, 0);
  for (const rig of [giver, receiver]) for (const side of ['L', 'R']) assert.ok(rig.group.worldToLocal(rig.palmWorld(side, new T.Vector3())).z > .03, 'cleanup must not flash the bind pose');
});

test('FLOWERFILM keeps the custom ao dai receiver pose identical to the approved base', async t => {
  const {pathToFileURL} = await import('node:url');
  let source = execFileSync('git', ['show', '9d135adb5322d47ea0ebef9660dc52c97fddb9de:js/nq/shared/gesture_flowers.js'], {encoding: 'utf8', timeout: 10000});
  source = source.replace("'./gesture_rig.js'", JSON.stringify(pathToFileURL(process.cwd() + '/js/nq/shared/gesture_rig.js').href)).replace("'../world/bouquet.js'", JSON.stringify(pathToFileURL(process.cwd() + '/js/nq/world/bouquet.js').href));
  const old = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const a = await actor('female', false, t), b = await actor('female', false, t);
  for (const rig of [a, b]) rig.n1Status = () => ({loaded: true, lod: 'film'});
  const before = old.receiveFlowers({THREE: T, rig: a}), after = receiveFlowers({THREE: T, rig: b});
  for (let frame = 0; frame < 156; frame++) {
    before.update(frame / 60, [0, 1.1, .4]); after.update(frame / 60, [0, 1.1, .4]);
    for (const side of ['Left', 'Right']) for (const part of ['Arm', 'ForeArm', 'Hand']) {
      const qa = a.group.getObjectByName(side + part).quaternion.toArray(), qb = b.group.getObjectByName(side + part).quaternion.toArray();
      assert.ok(qa.every((n, i) => Math.abs(n - qb[i]) < 1e-10), 'custom receiver changed at ' + frame);
    }
  }
  before.dispose(); after.dispose();
});
