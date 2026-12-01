await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const {readFileSync} = await import('node:fs');
const {execFileSync} = await import('node:child_process');
if (process.env.FLOWERGAME_BASE) {
  const {registerHooks} = await import('node:module');
  registerHooks({load(url, context, next) {
    const result = next(url, context), file = ['gesture_flowers', 'gesture_rig', 'gesture_runtime'].map(n => 'js/nq/shared/' + n + '.js').find(p => url.endsWith('/' + p));
    return file ? {...result, source: execFileSync('git', ['show', process.env.FLOWERGAME_BASE + ':' + file], {encoding: 'utf8', timeout: 10000})} : result;
  }});
}
const T = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {makeN1Player} = await import('../../js/n1_character.js');
const {makeHumanoid} = await import('../../js/character.js');
const {createFlowerExchange} = await import('../../js/nq/shared/gesture_flowers.js');
const {createCampusGestures} = await import('../../js/nq/shared/gesture_runtime.js');
const assetPin = /ASSETS_SHA = '([a-f0-9]+)'/.exec(readFileSync(new URL('../../js/assets.js', import.meta.url), 'utf8'))[1];
const canvas = () => document.createElement('canvas'), deg = 180 / Math.PI;

// Use the shipped bone transforms, including centimetre armatures and asymmetric
// male/female limbs. No WebGL, image decoder, or locally built dist is needed.
async function rigFor(gender, lite, t, animated = false) {
  const file = `${lite ? 'assets_lite' : 'assets'}/n2s/N1_body_${gender}.glb`;
  const bytes = execFileSync('git', ['show', assetPin + ':' + file], {maxBuffer: 40 << 20, timeout: 20000});
  const json = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString());
  const joints = new Set(json.skins.flatMap(s => s.joints));
  const nodes = json.nodes.map((n, i) => {
    const b = joints.has(i) ? new T.Bone() : new T.Group(); b.name = n.name ?? '';
    if (n.translation) b.position.fromArray(n.translation); if (n.rotation) b.quaternion.fromArray(n.rotation); if (n.scale) b.scale.fromArray(n.scale);
    if (n.matrix) new T.Matrix4().fromArray(n.matrix).decompose(b.position, b.quaternion, b.scale);
    return b;
  });
  json.nodes.forEach((n, i) => n.children?.forEach(c => nodes[i].add(nodes[c])));
  const scene = new T.Group(); json.scenes[json.scene ?? 0].nodes.forEach(i => scene.add(nodes[i]));
  let animations = [new T.AnimationClip('Idle', 1, [])];
  if (animated) {
    const {numericRig} = await import('../../tools/npc/extract_n1_idle.mjs');
    const numeric = await numericRig(bytes);
    animations = numeric.clips.map(c => new T.AnimationClip(c.name, -1, c.tracks.map(track => {
      const key = {rotation: 'quaternion', translation: 'position', scale: 'scale'}[track.path];
      const Track = track.path === 'rotation' ? T.QuaternionKeyframeTrack : T.VectorKeyframeTrack;
      return new Track(track.bone + '.' + key, track.times, track.values, track.interpolation === 'STEP' ? T.InterpolateDiscrete : T.InterpolateLinear);
    })));
  }
  const saved = GLTFLoader.prototype.loadAsync;
  configureN1Assets({male: `flowerfix-${gender}-${lite}-${animated}_male.glb`, female: `flowerfix-${gender}-${lite}-${animated}_female.glb`}, s => s, s => s);
  GLTFLoader.prototype.loadAsync = async () => ({scene, animations});
  const rig = makeN1Player({gender}); await rig.ready; rig.tickN1(0);
  t.after(() => {rig.disposeN1(); GLTFLoader.prototype.loadAsync = saved;});
  assert.equal(rig.n1Status().loaded, true);
  return rig;
}
function measure(rig, bind, previous, stats, time) {
  rig.group.updateMatrixWorld(true);
  const inv = rig.group.getWorldQuaternion(new T.Quaternion()).invert();
  const pos = b => rig.group.worldToLocal(b.getWorldPosition(new T.Vector3()));
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    const hand = rig.group.getObjectByName(side + 'Hand'), fore = hand.parent;
    const q = hand.getWorldQuaternion(new T.Quaternion()).premultiply(inv);
    const normal = new T.Vector3(sign, 0, 0).applyQuaternion(q);
    if (time >= 1.5 && time < 2.3) stats.minNeutral = Math.min(stats.minNeutral, normal.x * -sign);
    stats.minHandZ = Math.min(stats.minHandZ, pos(hand).z);
    stats.backwardUp = Math.max(stats.backwardUp, Math.min(normal.y, -normal.z));
    const delta = hand.quaternion.clone().multiply(bind[side].clone().invert());
    if (delta.w < 0) delta.set(-delta.x, -delta.y, -delta.z, -delta.w);
    const localAxis = hand.position.clone().normalize();
    const twist = 2 * Math.atan2(new T.Vector3(delta.x, delta.y, delta.z).dot(localAxis), delta.w) * deg;
    stats.wristTwist = Math.max(stats.wristTwist, Math.abs(twist));
    const axis = pos(hand).sub(pos(fore)).normalize();
    const foreNormal = new T.Vector3(sign, 0, 0).applyQuaternion(bind[side]).applyQuaternion(fore.getWorldQuaternion(new T.Quaternion())).applyQuaternion(inv);
    foreNormal.addScaledVector(axis, -foreNormal.dot(axis)).normalize();
    const neutral = new T.Vector3(-sign, 0, 0); neutral.addScaledVector(axis, -neutral.dot(axis)).normalize();
    const roll = Math.atan2(axis.dot(new T.Vector3().crossVectors(neutral, foreNormal)), neutral.dot(foreNormal)) * deg;
    stats.forearmRoll = Math.max(stats.forearmRoll, Math.abs(roll));
    for (const name of [side + 'Arm', side + 'ForeArm', side + 'Hand']) {
      const bone = rig.group.getObjectByName(name), before = previous.get(name);
      if (before) {stats.minDot = Math.min(stats.minDot, before.dot(bone.quaternion)); stats.maxStep = Math.max(stats.maxStep, before.angleTo(bone.quaternion) * deg);}
      previous.set(name, bone.quaternion.clone());
    }
  }
}
const emptyStats = () => ({wristTwist: 0, forearmRoll: 0, minHandZ: Infinity, backwardUp: -Infinity, minNeutral: 1, minDot: 1, maxStep: 0});
for (const gender of ['male', 'female']) for (const lite of [false, true]) test(`FLOWERGAME ${gender} ${lite ? 'lite' : 'full'}: every 60 Hz release frame, shortest wrists, front arc and respectful bow`, async t => {
  const giver = await rigFor(gender, lite, t), receiver = makeHumanoid({hat: null}), scene = new T.Scene(); scene.add(giver.group, receiver.group);
  giver.group.position.set(3, 2, -4); receiver.group.position.set(3 + .9 * Math.sin(.7), 2, -4 + .9 * Math.cos(.7));
  const bind = Object.fromEntries(['Left', 'Right'].map(s => [s, giver.group.getObjectByName(s + 'Hand').quaternion.clone()]));
  const spine = giver.group.getObjectByName('Spine01'), spineBase = spine.quaternion.clone();
  const f = createFlowerExchange({THREE: T, giver, receiver, scene, canvas});
  const stats = emptyStats(), previous = new Map(), positions = [], bows = [];
  for (let frame = 0; frame < 156; frame++) {
    const time = frame / 60; giver.tickN1(1 / 60); f.update(time);
    if (time >= .8) {measure(giver, bind, previous, stats, time); bows.push(spine.quaternion.angleTo(spineBase) * deg);}
    positions.push(f.state().giver.centre);
  }
  console.log('FLOWERGAME_METRICS', JSON.stringify({gender, lite, ...stats, bow: Math.max(...bows)}));
  assert.ok(stats.minNeutral > .99, 'settled palm faces its thigh');
  assert.ok(stats.minHandZ >= -.005, 'wrist never crosses the hip plane: ' + stats.minHandZ);
  assert.ok(stats.backwardUp <= .01, 'palm never faces backward-up: ' + stats.backwardUp);
  assert.ok(stats.wristTwist <= 80.01, 'wrist twist <= 80 degrees: ' + stats.wristTwist);
  assert.ok(stats.forearmRoll <= 80.01, 'forearm pronation/supination <= 80 degrees: ' + stats.forearmRoll);
  assert.ok(stats.minDot >= 0, 'quaternion hemisphere continuity: ' + stats.minDot);
  assert.ok(stats.maxStep < 15, 'no rotation jump at 60 Hz: ' + stats.maxStep);
  assert.ok(Math.max(...bows) >= 10 && Math.max(...bows) <= 15, 'respectful 10-15 degree bow');
  const distance = (a, b) => new T.Vector3(...a).distanceTo(new T.Vector3(...b));
  assert.ok(distance(positions[48], positions[57]) < .002, '150 ms open-handed support');
  assert.ok(distance(positions[48], positions[90]) > .18, 'arms withdrawn within 0.7 seconds of transfer');
  assert.ok(distance(positions[90], positions[110]) < .01, 'hands settled before the bow');
  assert.ok(bows[66] > 11.9 && bows[83] > 11.9, '0.3 second bow hold');
  f.update(2.6); assert.equal(f.bouquet.mesh.parent, null);
});

for (const gender of ['male', 'female']) test('FLOWERGAME release over the playing ' + gender + ' Idle clip remains bounded at 60 Hz', async t => {
  const giver = await rigFor(gender, true, t, true), receiver = makeHumanoid(), scene = new T.Scene(); scene.add(giver.group, receiver.group); receiver.group.position.z = .9;
  for (let frame = 0; frame < 180; frame++) giver.tickN1(1 / 60);
  const bind = Object.fromEntries(['Left', 'Right'].map(s => [s, giver.group.getObjectByName(s + 'Hand').quaternion.clone()]));
  const f = createFlowerExchange({THREE: T, giver, receiver, scene, canvas}), stats = emptyStats(), previous = new Map();
  for (let frame = 0; frame < 156; frame++) {
    giver.tickN1(1 / 60); f.update(frame / 60);
    if (frame >= 48) measure(giver, bind, previous, stats, frame / 60);
  }
  console.log('FLOWERGAME_ANIMATED', JSON.stringify({gender, ...stats}));
  assert.ok(stats.minNeutral > .99, 'settled palm faces its thigh over Idle');
  assert.ok(stats.minHandZ >= 0 && stats.backwardUp <= .01);
  assert.ok(stats.wristTwist <= 80.01 && stats.forearmRoll <= 80.01);
  assert.ok(stats.minDot >= 0 && stats.maxStep < 15); f.dispose();
});

for (const at of [.3, .79]) test('FLOWERGAME cancellation at ' + at + ' keeps a continuous arm release without committing', async t => {
  const giver = await rigFor('female', true, t), scene = new T.Scene(), receiver = makeHumanoid(); scene.add(giver.group, receiver.group); receiver.group.position.z = .9;
  const game = {scene, player: giver, pState: {pos: {x: 0, y: 0, z: 0}}, interior: {active: false}};
  let now = 0, active = true, commits = 0, cancels = 0;
  const bind = Object.fromEntries(['Left', 'Right'].map(s => [s, giver.group.getObjectByName(s + 'Hand').quaternion.clone()]));
  const stats = emptyStats(), previous = new Map();
  const layer = createCampusGestures({THREE: T, game, now: () => now, inCampus: () => true, getPhase: () => '', makeHumanoid, canvas});
  layer.give({receiver, scene, place: s => Object.assign(game.pState.pos, s), alive: () => active, onCancel: () => cancels++, commit: () => {commits++; return {ok: true};}});
  now = at * 1000; layer.tick();
  const before = giver.palmWorld('R', new T.Vector3()); active = false; layer.tick();
  assert.ok(before.distanceTo(giver.palmWorld('R', new T.Vector3())) < .001, 'closing the panel cannot pop the wrist to bind pose');
  assert.equal(scene.getObjectByName('nq_gesture_bouquet'), undefined); assert.equal(layer.busy(), false);
  for (let i = 1; i < 42; i++) {
    now = at * 1000 + i * 1000 / 60; giver.tickN1(1 / 60); layer.tick(); measure(giver, bind, previous, stats);
  }
  console.log('FLOWERGAME_CANCEL', JSON.stringify({at, ...stats}));
  assert.ok(stats.minHandZ >= 0 && stats.backwardUp <= .01);
  assert.ok(stats.wristTwist <= 80.01 && stats.forearmRoll <= 80.01);
  assert.ok(stats.minDot >= 0 && stats.maxStep < 15);
  assert.ok(before.distanceTo(giver.palmWorld('R', new T.Vector3())) > .1, 'cancelled arms actually withdraw');
  assert.equal(commits, 0); assert.equal(cancels, 1); layer.dispose();
});

for (const gender of ['male', 'female']) test('FLOWERGAME standard N1 receiver ' + gender + ' returns without a twisted wrist', async t => {
  const receiver = await rigFor(gender, true, t), giver = makeHumanoid(), scene = new T.Scene(); scene.add(giver.group, receiver.group); receiver.group.position.z = .9;
  const bind = Object.fromEntries(['Left', 'Right'].map(s => [s, receiver.group.getObjectByName(s + 'Hand').quaternion.clone()]));
  const f = createFlowerExchange({THREE: T, giver, receiver, scene, canvas}), stats = emptyStats(), previous = new Map();
  for (let frame = 0; frame < 156; frame++) {
    receiver.tickN1(1 / 60); f.update(frame / 60);
    if (frame >= 138) measure(receiver, bind, previous, stats, frame / 60);
  }
  console.log('FLOWERGAME_RECEIVER', JSON.stringify({gender, ...stats}));
  assert.ok(stats.minHandZ >= 0 && stats.backwardUp <= .01);
  assert.ok(stats.wristTwist <= 80.01 && stats.forearmRoll <= 80.01);
  assert.ok(stats.minDot >= 0 && stats.maxStep < 20); f.dispose();
});

test('FLOWERGAME standard receiver returns in front; custom receiver clock, bouquet fade and commit remain unchanged', () => {
  const scene = new T.Scene(), giver = makeHumanoid(), receiver = makeHumanoid(); scene.add(giver.group, receiver.group); receiver.group.position.z = .9;
  let commits = 0, disposed = 0; const times = [];
  const custom = {update(time, target) {times.push(time); return {centre: target, palms: {L: target, R: target}, weight: 1};}, dispose() {disposed++;}};
  const f = createFlowerExchange({THREE: T, giver, receiver, scene, canvas, receiverGesture: custom, onHandover: () => {commits++;}});
  for (const time of [0, .799, .8, .95, 1.5, 2.3, 2.45]) {f.update(time); assert.equal(commits, time < .8 ? 0 : 1);}
  assert.deepEqual(times, [0, .799, .8, .95, 1.5, 2.3, 2.45]); assert.ok(Math.abs(f.bouquet.mesh.material.opacity - .5) < 1e-10);
  f.update(2.6); assert.equal(disposed, 1);
  const standard = createFlowerExchange({THREE: T, giver, receiver, scene, canvas});
  for (let i = 0; i < 156; i++) {
    standard.update(i / 60);
    if (i < 48) continue;
    for (const side of ['L', 'R']) assert.ok(receiver.group.worldToLocal(receiver.palmWorld(side, new T.Vector3())).z >= 0, 'standard teacher palm remains in front');
  }
  standard.dispose();
});
