await import('../net/register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {makeN1Player} = await import('../../js/n1_character.js');
const {makeHumanoid} = await import('../../js/character.js');
const C = await import('../../js/nq/shared/gesture_clap.js');
const {createWaveGesture} = await import('../../js/nq/shared/gesture_wave.js');
const F = await import('../../js/nq/shared/gesture_flowers.js');
const {writeOnYardBoard} = await import('../../js/nq/shared/gesture_yard_write.js');
const {createBouquet} = await import('../../js/nq/world/bouquet.js');

const canvas = () => ({width: 0, height: 0, getContext: () => ({fillRect() {}})});
const bodies = [
  {id: 'proc', scale: 1}, {id: 'proc094', scale: .94}, {id: 'proc106', scale: 1.06},
  {id: 'male', h: 1.42, upper: .29, fore: .26, scale: 1},
  {id: 'female', h: 1.33, upper: .27, fore: .24, scale: 1},
  {id: 'female094', h: 1.33, upper: .27, fore: .24, scale: .94},
  {id: 'tall106', h: 1.48, upper: .31, fore: .27, scale: 1.06},
  {id: 'short_lite', h: 1.27, upper: .235, fore: .205, scale: 1}
];
async function rigFor(body, t) {
  let rig;
  if (!body.h) rig = makeHumanoid({hat: null});
  else {
    const scene = new THREE.Group(), hips = new THREE.Bone(); hips.name = 'Hips'; scene.add(hips);
    for (const side of ['Left', 'Right']) {
      const arm = new THREE.Bone(), fore = new THREE.Bone(), hand = new THREE.Bone();
      arm.name = side + 'Arm'; fore.name = side + 'ForeArm'; hand.name = side + 'Hand';
      arm.position.set(side === 'Left' ? .182 : -.182, body.h, -.015);
      fore.position.y = -body.upper; hand.position.y = -body.fore; hips.add(arm); arm.add(fore); fore.add(hand);
    }
    const saved = GLTFLoader.prototype.loadAsync;
    configureN1Assets({male: 'gesture1-' + body.id, female: 'gesture1-' + body.id + '-f'}, s => s, s => s);
    GLTFLoader.prototype.loadAsync = async () => ({scene, animations: [new THREE.AnimationClip('Idle', 1, [])]});
    rig = makeN1Player(); await rig.ready;
    t.after(() => {rig.disposeN1?.(); GLTFLoader.prototype.loadAsync = saved;});
  }
  rig.group.scale.setScalar(body.scale); rig.tickN1?.(.1);
  return rig;
}
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

test('GESTURE1 seeded clap: 3-3.5 Hz, spread, reproducible phases and 10 cm opening', () => {
  const timings = Array.from({length: 100}, (_, i) => C.clapTiming('avatar-' + i));
  assert.ok(Math.min(...timings.map(t => t.rate)) >= 3);
  assert.ok(Math.max(...timings.map(t => t.rate)) <= 3.5);
  assert.ok(Math.max(...timings.map(t => t.rate)) - Math.min(...timings.map(t => t.rate)) > .43);
  assert.ok(new Set(timings.map(t => t.phase.toFixed(3))).size > 90);
  assert.deepEqual(C.clapTiming('stable'), C.clapTiming('stable'));
  const {rate, phase} = C.clapTiming('stable');
  assert.ok(C.clapPose((2 - phase) / rate, 'stable').gap <= .015);
  assert.ok(C.clapPose((2.5 - phase) / rate, 'stable').gap >= .08);
  assert.ok(C.clapPose((2.5 - phase) / rate, 'stable').gap <= .12);
});

for (const body of bodies) test('GESTURE1 clap real solver ' + body.id, async t => {
  const rig = await rigFor(body, t), scene = new THREE.Scene(); scene.add(rig.group);
  rig.group.position.set(5, 2, -4); rig.group.rotation.y = .7;
  const clap = C.createClapGesture({THREE, rig, id: body.id}); clap.update(0); clap.update(.2);
  const {rate, phase} = C.clapTiming(body.id), contact = (2 - phase) / rate;
  clap.update(contact);
  const s = clap.state(); assert.equal(s.weight, 1); assert.ok(s.contactDistance <= .015, 'contact ' + s.contactDistance);
  if (body.h) for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    const hand = rig.group.getObjectByName(side + 'Hand'), q = hand.getWorldQuaternion(new THREE.Quaternion());
    const normal = new THREE.Vector3(sign, 0, 0).applyQuaternion(q), inward = new THREE.Vector3(-sign, 0, 0).applyQuaternion(rig.group.quaternion);
    assert.ok(normal.dot(inward) > .98, 'mirrored N1 palm normal faces the opposite palm');
  }
  for (const side of ['Left', 'Right']) {
    const arm = rig.group.getObjectByName(side + 'Arm') ?? rig[side === 'Left' ? 'armL' : 'armR'];
    const elbow = rig.group.getObjectByName(side + 'ForeArm') ?? rig[side === 'Left' ? 'foreL' : 'foreR'];
    assert.ok(elbow.getWorldPosition(new THREE.Vector3()).y < arm.getWorldPosition(new THREE.Vector3()).y - .05);
  }
  clap.update(contact + .5 / rate); assert.ok(clap.state().contactDistance >= .08 && clap.state().contactDistance <= .12);
  const stop = contact + .5 / rate;
  clap.update(stop + .1, false); assert.ok(clap.state().weight > .4 && clap.state().weight < .6);
  assert.equal(clap.update(stop + .21, false), false);
  console.log('GESTURE1 clap ' + body.id + ' contact_cm=' + (s.contactDistance * 100).toFixed(3) + ' rate=' + rate.toFixed(3));
});

for (const body of bodies) test('GESTURE1 raised wave with a bent elbow ' + body.id, async t => {
  const rig = await rigFor(body, t), scene = new THREE.Scene(); scene.add(rig.group);
  const wave = createWaveGesture({THREE, rig}); wave.update(0); wave.update(.2); wave.update(.5);
  const sh = (rig.group.getObjectByName('RightArm') ?? rig.armR).getWorldPosition(new THREE.Vector3());
  const elbow = (rig.group.getObjectByName('RightForeArm') ?? rig.foreR).getWorldPosition(new THREE.Vector3());
  const palm = rig.palmWorld('R', new THREE.Vector3());
  const angle = sh.clone().sub(elbow).angleTo(palm.clone().sub(elbow)) * 180 / Math.PI;
  assert.ok(palm.y > sh.y + .15, 'hand above shoulder'); assert.ok(angle > 45 && angle < 135, 'bent elbow ' + angle);
  wave.update(.8); assert.ok(palm.distanceTo(rig.palmWorld('R', new THREE.Vector3())) > .04, 'forearm moves');
  wave.dispose();
});
test('GESTURE1 wave follows a leaning shoulder instead of stretching the short arm', async t => {
  const rig = await rigFor(bodies.at(-1), t), scene = new THREE.Scene(); scene.add(rig.group);
  const wave = createWaveGesture({THREE, rig}); wave.update(0); wave.update(.2);
  const arm = rig.group.getObjectByName('RightArm'); arm.parent.rotation.z = .25;
  wave.update(.5);
  assert.ok(Math.abs(rig.palmWorld('R', new THREE.Vector3()).y - arm.getWorldPosition(new THREE.Vector3()).y - .23) < .005);
  wave.dispose();
});

test('GESTURE1 bouquet is one mesh/material, original atlas and <=600 triangles', () => {
  const b = createBouquet({THREE, canvas});
  assert.ok(b.triangles <= 600); assert.equal(b.mesh.children.length, 0); assert.ok(!Array.isArray(b.mesh.material));
  assert.ok(b.mesh.material.map.isCanvasTexture); b.dispose();
});
for (const body of bodies) test('GESTURE1 flower exchange ' + body.id, async t => {
  const giver = await rigFor(body, t), receiver = makeHumanoid({hat: null}), scene = new THREE.Scene();
  scene.add(giver.group, receiver.group); receiver.group.position.z = .9;
  let commits = 0;
  const f = F.createFlowerExchange({THREE, giver, receiver, scene, canvas, onHandover: () => {commits++;}});
  f.update(0); f.update(.4); assert.equal(commits, 0); assert.equal(f.state().owner, 'giver');
  f.update(.8); const s = f.state();
  assert.equal(commits, 1); assert.equal(s.owner, 'receiver');
  assert.ok(dist(s.giver.centre, s.target) < .025, 'giver ' + dist(s.giver.centre, s.target));
  assert.ok(dist(s.receiver.centre, s.target) < .025, 'receiver ' + dist(s.receiver.centre, s.target));
  assert.ok(dist(s.giver.centre, s.receiver.centre) < .035, 'handover error');
  for (const at of [1, 1.8, 2.2, 2.4]) { f.update(at); assert.equal(commits, 1); }
  assert.equal(f.update(2.6), false); assert.equal(f.bouquet.mesh.parent, null);
  console.log('GESTURE1 flowers ' + body.id + ' handover_cm=' + (dist(s.giver.centre, s.receiver.centre) * 100).toFixed(3));
});
test('GESTURE1 failed handover cancels and releases the bouquet exactly once', () => {
  const giver = makeHumanoid(), receiver = makeHumanoid(), scene = new THREE.Scene(); scene.add(giver.group, receiver.group); receiver.group.position.z = .9;
  let commits = 0;
  const f = F.createFlowerExchange({THREE, giver, receiver, scene, canvas, onHandover: () => {commits++; return false;}});
  f.update(0); assert.equal(f.update(.8), true); assert.equal(f.update(1), true); assert.equal(f.update(1.5), false);
  assert.equal(commits, 1); assert.equal(f.bouquet.mesh.parent, null);
});

for (const body of bodies) test('GESTURE1 rotated yard writing ' + body.id, async t => {
  const rig = await rigFor(body, t), scene = new THREE.Scene(); scene.add(rig.group);
  const g = writeOnYardBoard({THREE, rig, scene, origin: [15, 2.04, -11], yaw: 1.17});
  rig.group.position.set(g.spot.x, g.spot.y, g.spot.z); rig.group.rotation.y = g.spot.yaw;
  let worst = 0, min = Infinity, max = -Infinity;
  for (let frame = 1; frame < 240; frame++) {
    rig.tickN1?.(1 / 60); g.update(frame / 60);
    const s = g.state(); if (s.weight < 1) continue;
    worst = Math.max(worst, dist(s.tip, s.target)); min = Math.min(min, s.tip[0]); max = Math.max(max, s.tip[0]);
    assert.ok(s.tip[0] >= g.board.x0 && s.tip[0] <= g.board.x1 && s.tip[1] >= g.board.y0 && s.tip[1] <= g.board.y1);
    const plane = (s.worldTip[0] - 15) * Math.sin(1.17) + (s.worldTip[2] + 11) * Math.cos(1.17);
    assert.ok(plane >= -.005 && plane <= .04, 'board plane ' + plane);
  }
  assert.ok(worst <= .02, 'chalk error ' + worst); assert.ok(max - min > .3);
  g.update(4, false); assert.equal(g.update(4.21, false), false);
  console.log('GESTURE1 yard ' + body.id + ' chalk_cm=' + (worst * 100).toFixed(3));
});
