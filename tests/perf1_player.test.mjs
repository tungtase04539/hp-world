import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from '../lib/three.module.js';
register('./net/loader.mjs', import.meta.url);
const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
const { configureN1Assets } = await import('../js/n1_assets.js');
const { makeN1Player } = await import('../js/n1_character.js');
const { warmupScene } = await import('../js/warmup.js');

function template() {
  const scene = new THREE.Group(), hip = new THREE.Bone(), head = new THREE.Bone();
  hip.name = 'Hips'; head.name = 'Head'; head.position.y = 1.5; hip.add(head); scene.add(hip);
  const geometry = new THREE.SphereGeometry(.13, 12, 8).translate(0, 1.6, 0), n = geometry.attributes.position.count;
  const indices = new Uint16Array(n * 4), weights = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { indices[i * 4] = 1; weights[i * 4] = 1; }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  geometry.setAttribute('tangent', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 4));
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  mesh.userData.variant = { outfit: 'base', mounted: false };
  mesh.material.userData.variantKey = 'walking';
  scene.add(mesh); scene.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([hip, head]));
  const animations = ['Idle', 'SitDown', 'Sit', 'Stand', 'Walk'].map(name =>
    new THREE.AnimationClip(name, 1, [new THREE.NumberKeyframeTrack('Hips.position[y]', [0, 1], [0, .04])]));
  return { scene, animations };
}

function dataCopy(value, seen = new Map()) {
  if (!value || typeof value !== 'object') return value;
  if (value.uuid) return { uuid: value.uuid };
  if (seen.has(value)) return seen.get(value);
  const out = Array.isArray(value) ? [] : {};
  seen.set(value, out);
  for (const [key, entry] of Object.entries(value)) out[key] = dataCopy(entry, seen);
  return out;
}
function snapshot(player, mixers) {
  const nodes = [];
  player.group.traverse(o => nodes.push({ id: o.id, parent: o.parent?.id, children: o.children.map(c => c.id),
    p: o.position.toArray(), q: o.quaternion.toArray(), s: o.scale.toArray(), matrix: o.matrix.toArray(), world: o.matrixWorld.toArray(),
    visible: o.visible, castShadow: o.castShadow, receiveShadow: o.receiveShadow, mask: o.layers.mask,
    morphs: o.morphTargetInfluences?.slice(), geometry: o.geometry?.id, attributes: Object.keys(o.geometry?.attributes || {}),
    userData: dataCopy(o.userData), materials: (Array.isArray(o.material) ? o.material : o.material ? [o.material] : []).map(m =>
      ({ id: m.id, key: m.customProgramCacheKey(), userData: dataCopy(m.userData), color: m.color?.toArray(), opacity: m.opacity,
        side: m.side, transparent: m.transparent, version: m.version })), depth: o.customDepthMaterial?.uuid }));
  return { nodes, status: player.n1Status(), helmet: player.helmetStatus(),
    mixers: mixers.map(m => ({ time: m.time, timeScale: m.timeScale, active: m._nActiveActions,
      actions: m._actions.map(a => ({ clip: a.getClip().name, time: a.time, weight: a.weight, effectiveWeight: a.getEffectiveWeight(),
        timeScale: a.timeScale, effectiveTimeScale: a.getEffectiveTimeScale(), enabled: a.enabled, paused: a.paused,
        loop: a.loop, repetitions: a.repetitions, clamp: a.clampWhenFinished, running: a.isRunning(),
        weightInterpolant: a._weightInterpolant ? Array.from(a._weightInterpolant.parameterPositions) : null })) })) };
}

test('PERF1 real N1 player snapshot is identical after mounted warm variants, including private mixer/actions and subsequent transition', async t => {
  const originalLoad = GLTFLoader.prototype.loadAsync, originalClip = THREE.AnimationMixer.prototype.clipAction;
  const mixers = [], gltf = template();
  GLTFLoader.prototype.loadAsync = async () => gltf;
  THREE.AnimationMixer.prototype.clipAction = function(...args) {
    if (!mixers.includes(this)) mixers.push(this);
    return originalClip.apply(this, args);
  };
  configureN1Assets({ male: 'perf1f-player', female: 'perf1f-female' }, x => x, x => x);
  const player = makeN1Player(), control = makeN1Player();
  t.after(() => {
    player.disposeN1(); control.disposeN1();
    GLTFLoader.prototype.loadAsync = originalLoad; THREE.AnimationMixer.prototype.clipAction = originalClip;
  });
  await Promise.all([player.ready, control.ready]);
  player.sit(true); control.sit(true);
  player.tickN1(.1); control.tickN1(.1);
  // Cover existing custom skin/depth owners too; current N1's clone helper
  // does not propagate the template's customDepthMaterial itself.
  player.group.getObjectByName('N1_male').traverse(o => {
    if (o.isSkinnedMesh) o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  });
  const scene = new THREE.Scene(); scene.add(player.group); scene.updateMatrixWorld(true);
  const camera = new THREE.PerspectiveCamera(), seen = [];
  const renderer = { shadowMap: { enabled: false, autoUpdate: false, needsUpdate: false },
    getRenderTarget: () => null, setRenderTarget() {}, initTexture() {},
    async compileAsync(object) { object.traverse(o => { if (o.isSkinnedMesh) {
      if (o.parent?.name.startsWith('N1_')) assert.ok(o.customDepthMaterial?.isMeshDepthMaterial, 'N1 skin depth variant is copied');
      seen.push(o);
    } }); },
    render() { assert.equal(player.group.visible, false); } };
  const before = snapshot(player, mixers);
  const result = await warmupScene({ renderer, scene, camera, player, frame: () => Promise.resolve() });
  assert.equal(result.reason, 'complete', result.error);
  assert.deepEqual(snapshot(player, mixers), before);
  assert.ok(seen.length >= 2);
  assert.ok(seen.every(o => !before.nodes.some(n => n.id === o.id)), 'only disposable skeletons are compiled');
  // Visible equality alone would miss ride() clearing the private SitDown
  // transition. The next tick must still match the un-warmed control actor.
  player.tickN1(.1); control.tickN1(.1);
  assert.equal(player.n1Status().clip, 'SitDown'); assert.deepEqual(player.n1Status(), control.n1Status());
  assert.equal(mixers[0].time, mixers[1].time);
  assert.equal(player.group.getObjectByName('Hips').position.y, control.group.getObjectByName('Hips').position.y);
});
