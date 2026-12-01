import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cloneN1, makeN1Player } from '../../js/n1_character.js';
import { configureN1Assets } from '../../js/n1_assets.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

test('N1 clones share geometry/material but never bones or skeleton textures', () => {
  const src = new THREE.Group(), hip = new THREE.Bone(), hand = new THREE.Bone();
  hip.add(hand); src.add(hip);
  const mesh = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  mesh.bind(new THREE.Skeleton([hip, hand])); src.add(mesh);
  const a = cloneN1(src), b = cloneN1(src), ma = a.children[1], mb = b.children[1];
  assert.equal(ma.geometry, mesh.geometry); assert.equal(mb.material, mesh.material);
  assert.notEqual(ma.skeleton, mb.skeleton);
  assert.notEqual(ma.skeleton.bones[0], hip);
  assert.equal(ma.skeleton.bones[1].parent, ma.skeleton.bones[0]);
  ma.skeleton.bones[1].rotation.x = 1;
  assert.ok(Math.abs(mb.skeleton.bones[1].rotation.x) < 1e-12);
  ma.skeleton.computeBoneTexture(); mb.skeleton.computeBoneTexture();
  assert.notEqual(ma.skeleton.boneTexture, mb.skeleton.boneTexture);
  ma.skeleton.dispose(); mb.skeleton.dispose(); mesh.geometry.dispose(); mesh.material.dispose();
});

test('N1 async gender changes discard stale loads, blend seat transitions and preserve wardrobe', async () => {
  const original = GLTFLoader.prototype.loadAsync, waiting = new Map();
  GLTFLoader.prototype.loadAsync = (url) => new Promise((resolve, reject) => waiting.set(url, { resolve, reject }));
  configureN1Assets({ male: 'male', female: 'female' }, (s) => s + '/full', (s) => s + '/lite');
  const scene = new THREE.Group(), hip = new THREE.Bone(); hip.name = 'Hips'; scene.add(hip);
  const mesh = new THREE.SkinnedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  // A valid skinned fixture also supports the rendered sole sampling path.
  const vertexCount = mesh.geometry.attributes.position.count;
  mesh.geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(vertexCount * 4), 4));
  const weights = new Float32Array(vertexCount * 4);
  for (let i = 0; i < vertexCount; i++) weights[i * 4] = 1;
  mesh.geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  mesh.bind(new THREE.Skeleton([hip])); scene.add(mesh);
  const animations = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'SitDown', 'Sit', 'Stand'].map(name =>
    new THREE.AnimationClip(name, 0.25, [new THREE.NumberKeyframeTrack('Hips.position[y]', [0, 0.25], [0, 0.01])]));
  const gltf = { scene, animations };
  const flush = () => new Promise(resolve => setImmediate(resolve));
  let rig;
  try {
    rig = makeN1Player(); await flush();
    assert.equal(rig.n1Ready, false, 'Meshy body is not ready before the async template resolves');
    assert.equal(rig.mesh.visible, false, 'procedural body stays hidden while Meshy is pending');
    const stale = rig.ready;
    rig.setGender('male');
    let sameResolved = false; rig.ready.then(() => { sameResolved = true; }); await flush();
    assert.equal(sameResolved, false, 'repeated gender preserves in-flight ready promise');
    assert.equal(rig.setGender('unknown'), false);
    rig.setGender('female'); await flush();
    waiting.get('female/full').resolve(gltf); await rig.ready;
    waiting.get('male/full').resolve(gltf); await stale;
    assert.equal(rig.n1Status().gender, 'female');
    assert.equal(rig.group.children.filter(o => o.name.startsWith('N1_')).length, 1);
    assert.equal(rig.group.children.find(o => o.name.startsWith('N1_')).name, 'N1_female');
    rig.animate(0.1, 0, 0, 0); rig.sit(true);
    rig.tickN1(0.1); assert.equal(rig.n1Status().clip, 'SitDown');
    for (let i = 0; i < 4; i++) rig.tickN1(0.1);
    assert.equal(rig.n1Status().clip, 'Sit');
    rig.sit(false); for (let i = 0; i < 5; i++) rig.tickN1(0.1);
    assert.equal(rig.n1Status().clip, 'Idle');
    rig.setOutfit(1); rig.tickN1(0.1);
    assert.equal(rig.n1Status().compatibility, true); assert.equal(rig.mesh.visible, true);
    rig.setOutfit(0); rig.tickN1(0.1);
    assert.equal(rig.n1Status().compatibility, false); assert.equal(rig.mesh.visible, false);
    rig.tickN1(0.1, 40); await flush();
    waiting.get('female/lite').reject(new Error('offline')); await rig.ready;
    assert.equal(rig.n1Ready, true, 'failed LOD request retains working actor');
    assert.equal(rig.n1Status().lod, 'full');
    assert.match(rig.n1Status().error, /offline/);
  } finally {
    rig?.disposeN1(); GLTFLoader.prototype.loadAsync = original;
    mesh.geometry.dispose(); mesh.material.dispose();
  }
});
