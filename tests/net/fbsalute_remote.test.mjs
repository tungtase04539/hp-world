// FBSALUTE — other players see a player standing at attention during the flag ceremony.
// Carrier: state byte WALK + SFLAG.CARGO (js/shared/nq_attention.js). Real loader/clone/mixer/remote path.
await import('./register.mjs');
const {default: test} = await import('node:test');
const {default: assert} = await import('node:assert/strict');
const THREE = await import('three');
const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
const {configureN1Assets} = await import('../../js/n1_assets.js');
const {createRemoteAvatars} = await import('../../js/net/remote_avatars.js');
const {withN1Gender} = await import('../../js/shared/n1.js');
const {makeN1Player} = await import('../../js/n1_character.js');
const {MODE, SFLAG} = await import('../../js/shared/constants.js');
const attention = await import('../../js/shared/nq_attention.js').catch(() => ({}));

function fixture() {
  const scene = new THREE.Group(), bones = [];
  const bone = (name, parent, x, y, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones.push(b); return b; };
  const hips = bone('Hips', scene, 0, .9), spine = bone('Spine', hips, 0, .15), spine1 = bone('Spine01', spine, 0, .13), spine2 = bone('Spine02', spine1, 0, .14);
  const neck = bone('neck', spine2, 0, .08); bone('Head', neck, 0, .1);
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    const sh = bone(side + 'Shoulder', spine2, sign * .06, .02), arm = bone(side + 'Arm', sh, sign * .13, 0);
    const fore = bone(side + 'ForeArm', arm, 0, -.25), hand = bone(side + 'Hand', fore, 0, sign === 1 ? -.24 : -.26);
    hand.rotation.x = Math.PI;
    const leg = bone(side + 'UpLeg', hips, sign * .1, 0), shin = bone(side + 'Leg', leg, 0, -.4); bone(side + 'Foot', shin, 0, -.4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.1, .1, 0, .1, .1, 0, 0, 1.7, 0], 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4));
  const mesh = new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial()); scene.add(mesh); mesh.bind(new THREE.Skeleton(bones));
  // Idle spreads the arms and crosses a leg, so "attention" is measurably different from idle.
  const animations = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand'].map(name => new THREE.AnimationClip(name, 1, [
    new THREE.NumberKeyframeTrack('Hips.rotation[y]', [0, 1], [0, 0]), new THREE.NumberKeyframeTrack('LeftUpLeg.rotation[z]', [0, 1], [.2, .2]),
    new THREE.NumberKeyframeTrack('LeftArm.rotation[z]', [0, 1], [.9, .9]), new THREE.NumberKeyframeTrack('RightArm.rotation[z]', [0, 1], [-.9, -.9])]));
  return {scene, animations};
}
const load = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async () => fixture();
configureN1Assets({male: 'fbsalute-male', female: 'fbsalute-female'}, s => s, s => s + '-lite');
test.after(() => { GLTFLoader.prototype.loadAsync = load; });
const flush = async (n = 10) => { for (let i = 0; i < n; i++) await new Promise(r => setImmediate(r)); };
const palm = (root, side) => root.getObjectByName(side + 'Hand').getWorldPosition(new THREE.Vector3());
const shoulder = (root, side) => root.getObjectByName(side + 'Arm').getWorldPosition(new THREE.Vector3());
const pack = (mode, flags) => mode | flags << 3;
const WALK = pack(MODE.WALK, 0), SALUTE = pack(MODE.WALK, SFLAG.CARGO);
const armsDown = root => ['Left', 'Right'].every(side => { const p = palm(root, side), s = shoulder(root, side); return p.y < s.y - .4 && Math.hypot(p.x - s.x, p.z - s.z) < .12; });
const n1Root = g => g.getObjectByName('N1_male') || g.getObjectByName('N1_female');

async function world(n, t) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 100); camera.position.set(0, 2, 6); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({scene, camera, tier: 3}); t.after(() => ra.dispose());
  let now = 1120, count = n;
  const rec = (i, state, yaw = 0) => ({x: i * .3, z: 0, y: 2, yaw, spd: 0, state});
  for (let i = 1; i <= n; i++) ra.enter(i, rec(i, WALK), withN1Gender(null, i % 2 ? 'male' : 'female'), 1000);
  // run(frames, state, yaw): 60 fps; with a state every avatar receives that record each frame, without one nothing arrives.
  const run = (frames, state, yaw = 0) => { for (let f = 0; f < frames; f++) { now += 1000 / 60; if (state !== undefined) for (let i = 1; i <= count; i++) ra.update(i, rec(i, state, yaw), now - 100); ra.frame(1 / 60, now, camera.position); } };
  return {scene, camera, ra, rec, run, now: () => now, add: () => ++count, roots: () => scene.children.map(n1Root).filter(Boolean)};
}

test('FBSALUTE shared contract: only a standing, unmounted walker carries the bit; receivers read WALK+CARGO only', () => {
  const {attentionFlag, attentionOf, NQ_ATTENTION} = attention;
  assert.equal(typeof attentionFlag, 'function', 'js/shared/nq_attention.js exists');
  assert.equal(attentionFlag(MODE.WALK, true, null), SFLAG.CARGO);
  for (const mode of [MODE.RUN, MODE.AIR, MODE.SIT, MODE.MOTO, MODE.CYCLO, MODE.BOAT, MODE.PILLION]) assert.equal(attentionFlag(mode, true, null), 0, 'mode ' + mode);
  assert.equal(attentionFlag(MODE.WALK, true, {type: 'motorbike'}), 0, 'never while mounted: MOTO/CYCLO+CARGO means car/bicycle');
  assert.equal(attentionFlag(MODE.WALK, false, null), 0); assert.equal(attentionFlag(MODE.WALK, undefined, null), 0); assert.equal(attentionFlag(MODE.WALK, 1, null), 0);
  assert.equal(attentionOf(MODE.WALK, SFLAG.CARGO), true); assert.equal(attentionOf(MODE.WALK, SFLAG.CARGO | SFLAG.BUSY), true);
  assert.equal(attentionOf(MODE.WALK, 0), false); assert.equal(attentionOf(MODE.WALK, SFLAG.CARGO | SFLAG.AWAY), false, 'a parked tab is not saluting');
  for (const mode of [MODE.RUN, MODE.AIR, MODE.SIT, MODE.MOTO, MODE.CYCLO, MODE.BOAT, MODE.PILLION]) assert.equal(attentionOf(mode, SFLAG.CARGO), false, 'mode ' + mode);
  assert.equal(NQ_ATTENTION.nqAttention, true); assert.equal(NQ_ATTENTION.loop, true); assert.ok(Object.isFrozen(NQ_ATTENTION));
});

test('FBSALUTE remote uniform and plain N1 rigs take the attention pose for the whole state, face the flag, and release within 1 s', async t => {
  const w = await world(2, t); w.ra.nqLooks([{netId: 1, look: 'hs'}]); w.run(1); await flush(); w.run(30, WALK);
  const roots = w.roots(); assert.equal(roots.length, 2, 'uniform + plain rigs loaded');
  const idle = roots.map(root => palm(root, 'Left'));
  assert.ok(roots.every(root => !armsDown(root)), 'fixture idle is not the attention pose');
  const yaw = 1.1; w.run(40, SALUTE, yaw);
  assert.ok(roots.every(armsDown), 'both rigs hang their arms at the sides');
  assert.ok(roots.every(root => Math.abs(root.getObjectByName('LeftUpLeg').rotation.z) < 1e-6), 'legs straight');
  assert.equal(w.ra.stats().n1, 2, 'no rig demoted to the procedural body');
  for (const g of w.scene.children.filter(n1Root)) assert.ok(Math.abs(g.rotation.y - yaw) < .02, 'faces the synced yaw (towards the flagpole)');
  // Held for as long as the state lasts — far beyond any one-shot emote — whether or not further records arrive.
  for (let s = 0; s < 20; s++) { w.run(60, s % 2 ? undefined : SALUTE, yaw); assert.ok(roots.every(armsDown), 'still at attention after ' + (s + 1) + ' s'); }
  assert.equal(w.ra.positions()[0].state, SALUTE);
  w.run(60, WALK, yaw); // one second after the release state arrives
  assert.ok(roots.every(root => !armsDown(root)), 'released');
  w.run(30, WALK, 0);
  assert.ok(roots.every((root, i) => palm(root, 'Left').distanceTo(idle[i]) < 1e-6), 'fully back to the idle pose, no residual offsets');
});

test('FBSALUTE a real emote wins, attention resumes after it, and a late rig is posed from the persistent state', async t => {
  const w = await world(1, t); w.run(1); await flush(); w.run(20, SALUTE);
  const [root] = w.roots(); assert.ok(armsDown(root));
  w.ra.emote(1, 3); w.run(30, SALUTE);
  assert.ok(!armsDown(root), 'clap replaces attention while it plays');
  w.run(200, SALUTE); assert.ok(armsDown(root), 'attention returns when the emote expires');
  w.ra.emote(1, 3); w.run(10, SALUTE); w.ra.emote(1, 0); w.run(30, SALUTE); assert.ok(armsDown(root), 'attention returns when the emote is cancelled');
  // Late arrival: the avatar enters already saluting (no event to miss — the bit is in every snapshot).
  const id = w.add();
  w.ra.enter(id, w.rec(id, SALUTE), withN1Gender(null, 'female'), w.now());
  for (let f = 0; f < 3; f++) { w.run(1, SALUTE); await flush(); }
  w.run(40, SALUTE); const late = w.roots().find(r => r !== root); assert.ok(late, 'late rig loaded'); assert.ok(armsDown(late), 'late arrival sees attention');
  w.run(60, WALK); assert.ok(!armsDown(root) && !armsDown(late), 'both release');
});

test('FBSALUTE phone opened and closed while the state still says attention: the pose comes back (viewers agree with a late joiner)', async t => {
  const w = await world(1, t); w.run(1); await flush(); w.run(40, SALUTE);
  const [root] = w.roots(); assert.ok(armsDown(root));
  w.run(90, pack(MODE.WALK, SFLAG.CARGO | SFLAG.BUSY | SFLAG.HORN)); assert.ok(!armsDown(root), 'the phone pose wins');
  w.run(120, SALUTE); assert.ok(armsDown(root), 'attention again within 2 s of the phone closing');
  w.run(60, WALK); assert.ok(!armsDown(root), 'and it still releases');
  // Phone closed together with the release: no attention is replayed.
  w.run(40, SALUTE); w.run(60, pack(MODE.WALK, SFLAG.CARGO | SFLAG.BUSY | SFLAG.HORN)); w.run(120, WALK); assert.ok(!armsDown(root));
});

test('FBSALUTE run/jump/away/busy states are never read as attention; MOTO+CARGO stays a car', async t => {
  const w = await world(1, t); w.run(1); await flush(); w.run(20, WALK);
  const [root] = w.roots();
  for (const state of [pack(MODE.RUN, SFLAG.CARGO), pack(MODE.AIR, SFLAG.CARGO), pack(MODE.WALK, SFLAG.CARGO | SFLAG.AWAY), pack(MODE.WALK, SFLAG.BUSY)]) {
    w.run(30, state); assert.ok(!armsDown(root), 'state ' + state + ' is not attention');
  }
  w.run(30, pack(MODE.MOTO, SFLAG.CARGO)); assert.equal(w.ra.positions()[0].state, pack(MODE.MOTO, SFLAG.CARGO));
  assert.equal(w.ra.poseOf(1).kind, 'car', 'vehicle kind decoding untouched');
});

test('FBSALUTE cost: a saluting crowd adds no matrix refreshes or per-vertex skinning over the same idle crowd (within +5 %)', async t => {
  const N = 20, w = await world(N, t); w.run(1); await flush(); w.run(30, WALK);
  assert.equal(w.roots().length, N);
  let refreshes = 0, samples = 0;
  const worldFn = THREE.Object3D.prototype.updateWorldMatrix, skin = THREE.SkinnedMesh.prototype.applyBoneTransform;
  THREE.Object3D.prototype.updateWorldMatrix = function(...a) { refreshes++; return worldFn.apply(this, a); };
  THREE.SkinnedMesh.prototype.applyBoneTransform = function(...a) { samples++; return skin.apply(this, a); };
  t.after(() => { THREE.Object3D.prototype.updateWorldMatrix = worldFn; THREE.SkinnedMesh.prototype.applyBoneTransform = skin; });
  const measure = state => { let worst = 0; for (let f = 0; f < 12; f++) { refreshes = 0; w.run(1, state); worst = Math.max(worst, refreshes); } return worst; };
  const idle = measure(WALK);
  w.run(40, SALUTE); // the pose bake (once per skeleton) and the blend-in are outside the steady state
  assert.ok(w.roots().every(armsDown), 'the crowd is at attention');
  samples = 0;
  const saluting = measure(SALUTE);
  assert.ok(saluting <= idle * 1.05, `steady-state refreshes ${saluting} vs idle ${idle}`);
  assert.ok(saluting < N * 30, 'NQCROWD1 bound holds while saluting');
  assert.equal(samples, 0, 'no generic per-vertex skinning');
  assert.equal(w.ra.stats().n1, N);
});

// The held pose is constant, so remote rigs reuse the solved height. The local rig keeps solving every frame
// with the unchanged solver: it is the oracle for every tick, transform, scale change and the release.
for (const gender of ['male', 'female']) test(`FBSALUTE ${gender}: remote grounded height equals the per-frame local solver on every tick`, async t => {
  const scene = new THREE.Scene();
  const local = makeN1Player({gender, costumeOverride: 'nq_hs'}), remote = makeN1Player({gender, costumeOverride: 'nq_hs', remoteSoles: true});
  scene.add(local.group, remote.group); t.after(() => { local.disposeN1(); remote.disposeN1(); });
  await Promise.all([local.ready, remote.ready]);
  const a = local.group.getObjectByName('N1_' + gender), b = remote.group.getObjectByName('N1_' + gender); assert.ok(a && b);
  let solved = 0, tick = 0, worst = 0;
  const worldFn = THREE.Object3D.prototype.updateWorldMatrix;
  THREE.Object3D.prototype.updateWorldMatrix = function(...args) { if (this.isSkinnedMesh) for (let o = this; o; o = o.parent) if (o === b) { solved++; break; } return worldFn.apply(this, args); };
  t.after(() => { THREE.Object3D.prototype.updateWorldMatrix = worldFn; });
  const step = (n, scale = 1) => { for (let i = 0; i < n; i++, tick++) {
    for (const rig of [local, remote]) {
      rig.group.position.set(Math.sin(tick / 40) * .2, 2 + Math.cos(tick / 50) * .01, tick * .001); rig.group.rotation.y = tick * .01; rig.group.scale.setScalar(scale);
      rig.animate(1 / 60, 0, tick / 60, 0); rig.tickN1(1 / 60, 3);
    }
    worst = Math.max(worst, Math.abs(a.position.y - b.position.y));
    assert.ok(Math.abs(a.position.y - b.position.y) < 1e-6, `tick ${tick}: local ${a.position.y} remote ${b.position.y}`);
  } };
  step(30);
  for (const rig of [local, remote]) assert.equal(rig.playClip(attention.NQ_ATTENTION), true);
  step(60); // blend-in, then held
  solved = 0; step(55);
  assert.ok(solved <= 1, `held attention reuses the solved height (${solved} solves in 55 ticks)`);
  solved = 0; step(240);
  assert.ok(solved >= 3 && solved <= 5, `and is solved again about once a second (${solved} in 4 s)`);
  solved = 0; step(1, 1.04); assert.equal(solved, 1, 'a scale change solves at once'); step(20, 1.04);
  for (const rig of [local, remote]) rig.stopEmote();
  solved = 0; step(60, 1.04);
  assert.ok(solved >= 13, 'the release blends out with the solver running');
  step(60);
  assert.ok(worst < 1e-6);
});
