import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { configureN1Assets } from '../../js/n1_assets.js';
import { createRemoteAvatars } from '../../js/net/remote_avatars.js';
import { withRoleplay, outfitById } from '../../js/shared/roleplay.js';
import { withN1Gender } from '../../js/shared/n1.js';
import { MODE } from '../../js/shared/constants.js';

const flush = () => new Promise(resolve => setImmediate(resolve));
const asset = path => `${path}/${+(process.env.HP_TIER || 3) <= 1 ? 'lite' : 'full'}`;
function fixture(t) {
  const scene = new THREE.Group(), hip = new THREE.Bone(); hip.name = 'Hips'; scene.add(hip);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(.4, 1.7, .3), new THREE.MeshStandardMaterial());
  scene.add(mesh);
  t.after(() => { mesh.geometry.dispose(); mesh.material.dispose(); });
  return { scene, animations: ['Idle', 'Wave'].map(name => new THREE.AnimationClip(name, 1, [
    new THREE.NumberKeyframeTrack('Hips.position[y]', [0, 1], [0, .01]),
  ])) };
}
function loader(t) {
  const original = GLTFLoader.prototype.loadAsync, waiting = new Map();
  GLTFLoader.prototype.loadAsync = url => new Promise((resolve, reject) => waiting.set(url, { resolve, reject }));
  configureN1Assets({ male: 'male', female: 'female' }, s => s + '/full', s => s + '/lite');
  t.after(() => { GLTFLoader.prototype.loadAsync = original; });
  return waiting;
}
async function local(t) {
  const waiting = loader(t), gltf = fixture(t);
  // Each scenario owns its template cache; loaders, rig and boot waiter are real.
  const { makeN1Player, waitForN1 } = await import(`../../js/n1_character.js?preload=${encodeURIComponent(t.name)}`);
  const rig = makeN1Player(); t.after(() => rig.disposeN1());
  await flush();
  return { waiting, gltf, rig, waitForN1 };
}

test('boot follows gender then N2 while obsolete requests settle first', async t => {
  const { waiting, gltf, rig, waitForN1 } = await local(t);
  let entered = false;
  const boot = waitForN1(rig, 1000).then(() => { entered = true; });
  rig.setGender('female'); await flush();
  waiting.get(asset('male')).resolve(gltf); await flush();
  assert.equal(entered, false);
  assert.equal(rig.n1Fallback, false);
  rig.setOutfit(32); await flush();
  waiting.get(asset('female')).resolve(gltf); await flush();
  assert.equal(entered, false, 'loaded obsolete base must not certify selected N2');
  assert.equal(rig.mesh.visible, false);
  waiting.get(asset(`assets/n2/${outfitById(32).n2}_female.glb`)).resolve(gltf);
  await boot;
  assert.equal(rig.n1Ready, true);
  assert.equal(rig.n1Fallback, false);
  assert.equal(rig.n1Status().gender, 'female');
  assert.equal(rig.mesh.visible, false);
});

test('boot follows a successful current request even if the old request never settles', async t => {
  const { waiting, gltf, rig, waitForN1 } = await local(t);
  const boot = waitForN1(rig, 1000);
  rig.setGender('female'); await flush();
  waiting.get(asset('female')).resolve(gltf); await boot;
  assert.equal(rig.n1Ready, true);
  assert.equal(rig.n1Fallback, false);
});

test('boot deadline locks fallback and discards a late successful load', async t => {
  const { waiting, gltf, rig, waitForN1 } = await local(t);
  const boot = waitForN1(rig, 30);
  rig.setGender('female'); await flush();
  waiting.get(asset('male')).resolve(gltf);
  await boot;
  assert.equal(rig.n1Fallback, true);
  waiting.get(asset('female')).resolve(gltf); await rig.ready;
  assert.equal(rig.n1Ready, false);
  assert.equal(rig.mesh.visible, true);
});

test('failure of current boot request locks fallback', async t => {
  const { waiting, rig, waitForN1 } = await local(t);
  const boot = waitForN1(rig, 1000);
  rig.setGender('female'); await flush();
  waiting.get(asset('female')).reject(new Error('missing selected asset')); await boot;
  assert.equal(rig.n1Fallback, true);
  assert.match(rig.n1Status().error, /missing selected asset/);
});

test('a loaded previous gender cannot certify a failed current selection at boot', async t => {
  const { waiting, gltf, rig, waitForN1 } = await local(t);
  waiting.get(asset('male')).resolve(gltf); await rig.ready;
  rig.setGender('female'); await flush();
  assert.equal(rig.n1Ready, true, 'previous Meshy root is retained during refresh');
  assert.equal(rig.n1SelectedReady, false);
  let entered = false;
  const boot = waitForN1(rig, 1000).then(() => { entered = true; });
  await flush(); assert.equal(entered, false);
  waiting.get(asset('female')).reject(new Error('selected female failed')); await boot;
  assert.equal(rig.n1Fallback, true);
  assert.equal(rig.n1Ready, false, 'boot discards the obsolete root after current failure');
});

test('N2 preserves hand props and gesture visibility on completion and every tick', async t => {
  const { waiting, gltf, rig } = await local(t);
  rig.setOutfit(32); rig.setProp(1); await flush();
  waiting.get(asset('male')).resolve(gltf);
  waiting.get(asset(`assets/n2/${outfitById(32).n2}_male.glb`)).resolve(gltf); await rig.ready;
  const root = rig.group.getObjectByName('N1_male');
  assert.equal(rig.mesh.visible, true, 'pending prop remains visible when N2 completes');
  assert.equal(root.visible, false);
  rig.tickN1(.1);
  let prop;
  rig.mesh.traverse(o => { if (o.name === 'rp_prop') prop = o; });
  // Props are children of the procedural skeleton; check effective visibility.
  assert.ok(prop, 'iced-tea mesh exists under the procedural body');
  for (let o = prop; o; o = o.parent) assert.equal(o.visible, true);
  rig.setProp(0); rig.tickN1(.1);
  assert.equal(rig.mesh.visible, false); assert.equal(root.visible, true);
  for (const id of [2, 3, 6]) {
    assert.equal(rig.playEmote(id), true);
    rig.tickEmote(.1); rig.tickN1(.1);
    assert.equal(rig.mesh.visible, id !== 3, `NQSYNC1 item 1: only clap joins wave on N1 (${id})`);
    assert.equal(root.visible, id === 3);
    rig.stopEmote(); rig.tickEmote(.25); rig.tickN1(.1);
    assert.equal(rig.mesh.visible, false); assert.equal(root.visible, true);
  }
  rig.playEmote(1); rig.tickN1(.1);
  assert.equal(rig.mesh.visible, false, 'Wave keeps its Meshy animation');
});

test('remote far-to-near never draws the old body with cold/hot cache at every tier', async t => {
  const waiting = loader(t), gltf = fixture(t), remotes = [];
  const appearance = withN1Gender(null, 'male');
  function setup(tier) {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .3, 500);
    const ra = createRemoteAvatars({ scene, camera, tier }); remotes.push(ra);
    let now = 1000;
    ra.enter(1, { x: 0, z: 0, y: 2, yaw: 0, spd: 0, state: MODE.WALK }, appearance, now);
    const frame = (distance, peds = 0) => {
      camera.position.set(0, 4, distance); camera.lookAt(0, 2, 0); camera.updateMatrixWorld();
      ra.frame(1 / 60, now += 20, camera.position);
      assert.equal(ra.stats().errors || 0, 0);
      assert.equal(ra.stats().peds, peds, `tier ${tier}, distance ${distance}: only explicit fallback draws the old body`);
      return ra.stats();
    };
    return { ra, scene, frame };
  }
  t.after(() => remotes.forEach(ra => ra.dispose()));
  const cold = [1, 2, 3].map(setup);
  for (const r of cold) {
    assert.equal(r.frame(60).n1, 0);
    assert.equal(r.ra.positions()[0].n1, false, 'far marker allocates no rig');
    assert.ok(r.ra.stats().rings > 0, 'neutral ground marker identifies the remote');
    assert.equal(r.frame(8).n1, 0, 'cold near actor stays hidden');
  }
  await flush(); waiting.get(asset('male')).resolve(gltf); await flush();
  for (const r of cold) {
    assert.equal(r.frame(8).n1, 1);
    assert.equal(r.frame(60).n1, 0);
    assert.equal(r.frame(8).n1, 1, 'return near uses the same Meshy body');
  }
  for (const tier of [1, 2, 3]) {
    const hot = setup(tier);
    assert.equal(hot.frame(60).n1, 0);
    hot.frame(8); await flush();
    assert.equal(hot.frame(8).n1, 1, 'warm cache also starts as Meshy');
    hot.ra.leave(1);
    assert.equal(hot.scene.children.some(o => o.getObjectByName('N1_male')), false);
  }
  // A selected N2 must be requested before the cached base can appear.
  const n2 = setup(3);
  n2.ra.look(1, withRoleplay(appearance, 32, 0));
  n2.frame(8); await flush();
  assert.equal(n2.frame(8).n1, 0, 'cached base does not flash before N2');
  waiting.get(asset(`assets/n2/${outfitById(32).n2}_male.glb`)).resolve(gltf); await flush();
  assert.equal(n2.frame(8).n1, 1);
  const failed = setup(3);
  failed.ra.look(1, withN1Gender(null, 'female'));
  failed.frame(8); await flush();
  waiting.get(asset('female')).reject(new Error('remote asset unavailable')); await flush();
  assert.equal(failed.frame(8, 1).n1, 0);
  assert.equal(failed.frame(60, 1).n1, 0);
  assert.equal(failed.frame(8, 1).n1, 0, 'failed first load stays procedural for the session');
});
