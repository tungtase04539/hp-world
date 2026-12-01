await import('./register.mjs');
const { default: test } = await import('node:test');
const { default: assert } = await import('node:assert/strict');
const THREE = await import('three');
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { configureN1Assets } = await import('../../js/n1_assets.js');
const { makeN1Player } = await import('../../js/n1_character.js');
const { createRemoteAvatars } = await import('../../js/net/remote_avatars.js');
const { withN1Gender } = await import('../../js/shared/n1.js');

// Deterministic dense shoe fixture, real loader/cache/clone/mixer/remote path.
// The separate benchmark uses pinned production GLBs (no texture decode).
function fixture() {
  const scene = new THREE.Group(), hip = new THREE.Bone(), foot = new THREE.Bone();
  hip.name = 'Hips'; foot.name = 'LeftFoot'; hip.add(foot); scene.add(hip);
  foot.position.set(.1, .15, .03);
  const positions = [], joints = [], weights = [];
  for (let i = 0; i < 900; i++) {
    positions.push((i % 11 - 5) * .02, -.08 + (i % 7) * .025, (i % 13 - 6) * .02);
    joints.push(0, 1, 0, 1); weights.push(80, 90, 60, 25);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(weights, 4, true));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  mesh.bind(new THREE.Skeleton([hip, foot])); scene.add(mesh);
  const animations = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand'].map((name, i) =>
    new THREE.AnimationClip(name, 1, [
      new THREE.NumberKeyframeTrack('Hips.position[y]', [0, .5, 1], [0, -.03 - i * .003, 0]),
      new THREE.NumberKeyframeTrack('LeftFoot.rotation[x]', [0, .5, 1], [0, .2 + i * .01, 0]),
    ]));
  return { scene, animations };
}
const oldLoad = GLTFLoader.prototype.loadAsync;
GLTFLoader.prototype.loadAsync = async () => fixture();
configureN1Assets({ male: 'nqcrowd1-male', female: 'nqcrowd1-female' }, s => s, s => s + '-lite');
test.after(() => { GLTFLoader.prototype.loadAsync = oldLoad; });
const flush = () => new Promise(resolve => setImmediate(resolve));

for (const N of [20, 40]) test(`NQCROWD1: ${N} real remote rigs avoid per-vertex world refreshes every frame`, async () => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .1, 100);
  camera.position.set(0, 2, 6); camera.lookAt(0, 1, 0); camera.updateMatrixWorld();
  const ra = createRemoteAvatars({ scene, camera, tier: 3 });
  const rec = i => ({ x: i % 8 * .2, z: Math.floor(i / 8) * .2, y: 2, yaw: .3, spd: 1.5, state: 0 });
  for (let i = 0; i < N; i++) ra.enter(i + 1, rec(i), withN1Gender(null, 'female'), 1000);
  ra.frame(1 / 60, 1120, camera.position);
  for (let i = 0; i < 6; i++) await flush();
  const roots = scene.children.map(g => g.getObjectByName('N1_female')).filter(Boolean);
  assert.equal(roots.length, N, 'loaded real N1 rigs, not procedural fallback');
  let refreshes = 0, samples = 0;
  const world = THREE.Object3D.prototype.updateWorldMatrix, skin = THREE.SkinnedMesh.prototype.applyBoneTransform;
  THREE.Object3D.prototype.updateWorldMatrix = function(...args) { refreshes++; return world.apply(this, args); };
  THREE.SkinnedMesh.prototype.applyBoneTransform = function(...args) { samples++; return skin.apply(this, args); };
  try {
    for (let frame = 0; frame < 6; frame++) {
      refreshes = samples = 0;
      for (let i = 0; i < N; i++) ra.update(i + 1, rec(i), 1200 + frame * 17);
      ra.frame(1 / 60, 1320 + frame * 17, camera.position);
      assert.equal(ra.stats().drawn, N, 'no real player removed');
      assert.equal(ra.stats().n1, N, 'no full rig demoted');
      assert.ok(refreshes < N * 30, `world refreshes ${refreshes}: must be bounded by rigs, not shoe vertices`);
      assert.equal(samples, 0, 'remote samples reuse bone products rather than generic per-vertex skinning');
    }
  } finally { THREE.Object3D.prototype.updateWorldMatrix = world; THREE.SkinnedMesh.prototype.applyBoneTransform = skin; ra.dispose(); }
});

test('NQCROWD1: remote soles equal the unchanged local oracle on every near tick, pose and transform', async () => {
  const scene = new THREE.Scene();
  const local = makeN1Player({ gender: 'female' }), remote = makeN1Player({ gender: 'female', remoteSoles: true });
  scene.add(local.group, remote.group); local.markLocalN1();
  await Promise.all([local.ready, remote.ready]);
  const a = local.group.getObjectByName('N1_female'), b = remote.group.getObjectByName('N1_female');
  assert.ok(a && b);
  let localSamples = 0;
  const skin = THREE.SkinnedMesh.prototype.applyBoneTransform;
  THREE.SkinnedMesh.prototype.applyBoneTransform = function(...args) { localSamples++; return skin.apply(this, args); };
  let changed = 0, previousY = b.position.y;
  try {
    for (const mode of ['walk', 'idle', 'wave', 'phone', 'sit', 'stand', 'run']) {
      for (const rig of [local, remote]) { rig.sit(mode === 'sit'); rig.setPhone(mode === 'phone'); if (mode === 'wave') rig.playEmote(1); else rig.stopEmote(); }
      for (let frame = 0; frame < 72; frame++) {
        for (const rig of [local, remote]) {
          rig.group.position.set(-198 + Math.sin(frame / 9), 2 + frame * .001, 275);
          rig.group.rotation.y = frame * .05;
          rig.group.scale.setScalar(.94 + (frame % 12) * .01);
          rig.animate(1 / 60, 1, frame / 60, mode === 'walk' ? 1.5 : mode === 'run' ? 5 : 0);
        }
        localSamples = 0; local.tickN1(1 / 60, 3);
        if (mode !== 'sit' && mode !== 'stand') assert.ok(localSamples >= 300, 'local sole work still runs each animation tick');
        remote.tickN1(1 / 60, 3);
        assert.equal(remote.n1Status().clip, local.n1Status().clip);
        assert.ok(Math.abs(a.position.y - b.position.y) < 1e-12, `${mode}/${frame}: sole correction ${a.position.y} vs ${b.position.y}`);
        if (b.position.y !== previousY) changed++;
        previousY = b.position.y;
        scene.updateMatrixWorld(true);
      }
    }
    assert.ok(changed > 100, 'moving near rig re-aligns continuously, not a frozen correction');
  } finally { THREE.SkinnedMesh.prototype.applyBoneTransform = skin; local.disposeN1(); remote.disposeN1(); }
});

// NQCROWD1 owner authorization: remote CPU optimization; keep every other N1
// byte pinned. Like HF1811, undo ONLY these reviewed blocks and verify the
// previous approved SHA, independently of the two updated whole-file pins.
const reviewedSoleChanges = [
  [String.raw`  // Only remote avatars opt in. Keep the local/preview sole path unchanged.
  const remoteSoleMatrices = scheme.remoteSoles ? new WeakMap() : null;
  const soleBase = remoteSoleMatrices ? new THREE.Vector4() : null;
  const soleWeighted = remoteSoleMatrices ? new THREE.Vector4() : null;
`, String.raw``],
  [String.raw`      let matrices;
      if (remoteSoleMatrices) {
        // localToWorld refreshes the same ancestor chain for EVERY vertex.
        // Refresh once, then reuse the exact matrices throughout this pose.
        o.updateWorldMatrix(true, false);
        matrices = remoteSoleMatrices.get(o.skeleton);
        if (!matrices) {
          matrices = o.skeleton.bones.map(() => new THREE.Matrix4());
          remoteSoleMatrices.set(o.skeleton, matrices);
        }
        for (let j = 0; j < matrices.length; j++)
          matrices[j].multiplyMatrices(o.skeleton.bones[j].matrixWorld, o.skeleton.boneInverses[j]);
      }
`, String.raw``],
  [String.raw`        if (matrices) {
          // Same four-weight skinning/order as applyBoneTransform, without
          // recomputing boneWorld * inverseBind (or spreading a Vector3).
          soleBase.set(solePoint.x, solePoint.y, solePoint.z, 1).applyMatrix4(o.bindMatrix);
          solePoint.set(0, 0, 0);
          const { skinIndex, skinWeight } = o.geometry.attributes;
          for (let j = 0; j < 4; j++) {
            const weight = skinWeight.getComponent(i, j);
            if (weight !== 0) solePoint.addScaledVector(soleWeighted.copy(soleBase).applyMatrix4(matrices[skinIndex.getComponent(i, j)]), weight);
          }
          solePoint.applyMatrix4(o.bindMatrixInverse).applyMatrix4(o.matrixWorld);
        } else {
          o.applyBoneTransform(i, solePoint);
          o.localToWorld(solePoint);
        }
`, String.raw`        o.applyBoneTransform(i, solePoint);
        o.localToWorld(solePoint);
`],
];
test('NQCROWD1 re-pin: exact current bytes and only the reviewed remote sole optimization', async () => {
  const { readFileSync } = await import('node:fs');
  const { createHash } = await import('node:crypto');
  const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
  const sha = text => createHash('sha256').update(text).digest('hex');
  let source = read('js/n1_character.js');
  const current = sha(source);
  for (const file of ['tests/npcidle3.test.mjs', 'tests/npcidle4.test.mjs']) {
    const pin = read(file).match(/file === 'js\/n1_character\.js' \? '([0-9a-f]{64})'/)?.[1];
    assert.equal(pin, current, file + ': live pin equals current bytes');
  }
  source = (await import('./fbsalute_repin.test.mjs')).undoFbSalute(source); // FBSALUTE: later reviewed layer, undone first.
  source = (await import('./nqsync1_repin.test.mjs')).undoNqSync1(source); // NQSYNC1 owner-approved layer; retain the sole provenance chain.
  for (const [added, prior] of reviewedSoleChanges) {
    assert.equal(source.split(added).length, 2, 'reviewed block occurs exactly once');
    source = source.replace(added, () => prior);
  }
  assert.equal(sha(source), '8baa6c4ec4839ead4c9b1fb5a4297e02283177a9c11970c993400a08ffff2140',
    'all bytes outside the reviewed remote sole change retain the approved pin');
});
