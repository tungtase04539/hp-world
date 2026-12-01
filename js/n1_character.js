import { MALE_IDLE_VARIANT, prepareMaleIdle } from './npc_idle_variant.js';
import { actorLook } from './gfx/actors/look.js';
import { createPlayerHold } from './player_hold.js';
import { actorMaterial } from './actor_material.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHumanoid } from './character.js';
import { TIER } from './device.js';
import { n1Clip, n1Interval } from './n1_motion.js';
import { outfitById } from './shared/roleplay.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { n1AssetURL, n2AssetURL, n2OutfitURL, n2SharedBodyURL, loadN1Asset } from './n1_assets.js';
import { applyClubUniform } from './club_cosmetics.js';
import { riderContacts } from './models_kit.js';
import { attachHelmet } from './helmet.js';
import { NQ_COSTUME_KEYS, getNqExtrasFactory } from './shared/nq_looks.js';

// GESTURE1: opt-in post-animation layers; no campus import in the city rig.
const postAnimationLayers = new Set();
export function addN1PostAnimation(layer) { postAnimationLayers.add(layer); return () => postAnimationLayers.delete(layer); }

const templates = new Map();
// Slots include pending loads and shared users. Retired loads must finish and
// dispose before a replacement starts, so eviction cannot exceed the GPU cap.
const nqFullTemplates = new Map(), nqRetiring = new Set();
let nqLocalUser = null;
const NQ_FULL_TEMPLATE_LIMIT = 4;
export function n1LiteFor(costume, tier = TIER) {
  return tier <= (NQ_COSTUME_KEYS.includes(costume) ? 2 : 1);
}
function retireNqTemplate(slot, demote = true) {
  if (slot.retired) return;
  slot.retired = true;
  if (nqFullTemplates.get(slot.key) === slot) nqFullTemplates.delete(slot.key);
  if (templates.get(slot.url) === slot.promise) templates.delete(slot.url);
  const demotions = [];
  for (const user of [...slot.users]) { user.slot = null; if (demote) demotions.push(user.demote(slot)); }
  slot.users.clear();
  const retired = Promise.allSettled([slot.promise, ...demotions]).then(([loaded]) => {
    if (loaded.status === 'fulfilled' && loaded.value) disposeTemplate(loaded.value);
  });
  nqRetiring.add(retired);
  retired.then(() => nqRetiring.delete(retired));
}
function releaseNqSlot(user) {
  const slot = user.slot;
  if (!slot) return;
  user.slot = null; slot.users.delete(user);
  if (!slot.users.size) retireNqTemplate(slot);
}
function templateLite(gender, costume, lite, user = null) {
  if (!NQ_COSTUME_KEYS.includes(costume)) return !!lite;
  if (lite || n1LiteFor(costume)) return true;
  const key = `${costume}/${gender}`;
  let slot = nqFullTemplates.get(key);
  if (!slot) {
    let victim = null, farthest = -1;
    if (nqFullTemplates.size >= NQ_FULL_TEMPLATE_LIMIT) {
      if (!user || user !== nqLocalUser) return true;
      for (const candidate of nqFullTemplates.values()) {
        if (candidate.users.has(nqLocalUser)) continue;
        // A shared look stays full while any nearer remote still needs it.
        const distance = Math.min(...[...candidate.users].map(u => u.distance));
        if (distance > farthest) { victim = candidate; farthest = distance; }
      }
      if (!victim) return true;
      nqFullTemplates.delete(victim.key);
    }
    slot = { key, url: n2AssetURL(costume, gender, false), users: new Set(), promise: null, retired: false };
    // Reserve before demotion callbacks can request a replacement themselves.
    nqFullTemplates.set(key, slot);
    if (victim) retireNqTemplate(victim);
  }
  if (user) { slot.users.add(user); user.slot = slot; }
  return false;
}
const missingOutfits = new Set(), outfitUsers = new WeakMap(), maskedBodies = new WeakMap(), garmentGeometries = new WeakMap();
const bodyGeometries = new WeakMap();
const missingOverrides = new Set(), overrideErrors = new Map();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Reference body height (m) the rider pelvis offsets were authored for; shorter NQ bodies scale by height / this.
const RIDER_REF_HEIGHT = 1.75;
const soleVertices = new WeakMap();
const missingAsset = e => e.status === 404 || e.code === 'ENOENT' || /\b404\b/.test(e.message || '');
// N1 has wrist joints but no finger joints. A shared, reversible morph curls
// the distal hand vertices around a 23 mm grip; each actor owns its influence.
function gripMorph(scene, skipEmpty = false) {
  scene.updateMatrixWorld(true);
  scene.traverse(m => {
    if (!m.isSkinnedMesh) return;
    const g = m.geometry, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
    if (!si || !sw) return;
    const delta = new Float32Array(p.count * 3), v = new THREE.Vector3(), curled = new THREE.Vector3();
    for (const name of ['LeftHand', 'RightHand']) {
      const index = m.skeleton.bones.findIndex(b => b.name === name); if (index < 0) continue;
      const bone = m.skeleton.bones[index], scale = bone.getWorldScale(new THREE.Vector3()).y;
      const into = m.skeleton.boneInverses[index].clone().multiply(m.bindMatrix), out = into.clone().invert();
      for (let i = 0; i < p.count; i++) {
        // GRIP1: quantized shared bodies store normalized bytes, not float weights.
        let weight = 0; for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === index) weight += sw.getComponent(i, k);
        if (weight < .5) continue;
        v.fromBufferAttribute(p, i).applyMatrix4(into); const length = v.y * scale;
        if (length <= .075) continue;
        const angle = Math.min(3.4, (length - .075) / .023);
        curled.copy(v); curled.y = (.075 + .023 * Math.sin(angle)) / scale;
        curled.z += .023 * (1 - Math.cos(angle)) / scale;
        curled.applyMatrix4(out).sub(v.fromBufferAttribute(p, i)).multiplyScalar(weight);
        delta[i * 3] += curled.x; delta[i * 3 + 1] += curled.y; delta[i * 3 + 2] += curled.z;
      }
    }
    // Outfit partitions stop at the wrist. Do not allocate a full float morph
    // texture for their all-zero grip delta; the shared body's hands still curl.
    if (skipEmpty && !delta.some(value => value !== 0)) return;
    g.morphTargetsRelative = true;
    const morphs = g.morphAttributes.position || (g.morphAttributes.position = []);
    m.userData.rideGripMorph = morphs.length;
    morphs.push(new THREE.Float32BufferAttribute(delta, 3)); m.updateMorphTargets();
  });
}
function soleSamples(geometry) {
  let indices = soleVertices.get(geometry);
  if (indices) return indices;
  indices = [];
  const p = geometry.attributes.position;
  // Include the entire shoe and ankle region. During Walk/Run the heel can
  // rotate below vertices that were lowest in the bind pose.
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.35 && i % 3 === 0) indices.push(i);
  soleVertices.set(geometry, indices);
  return indices;
}
// Independent skeleton/bone texture per actor; geometry, materials, textures and clips are shared.
export function cloneN1(src) {
  const dst = src.clone(true), map = new Map();
  function pair(a, b) { map.set(a, b); a.children.forEach((c, i) => pair(c, b.children[i])); }
  pair(src, dst);
  src.traverse((s) => {
    if (!s.isSkinnedMesh) return;
    const d = map.get(s);
    d.bind(new THREE.Skeleton(s.skeleton.bones.map((b) => map.get(b)), s.skeleton.boneInverses), s.bindMatrix);
    // Animated bounds must contain the arms while waving as well as the rest pose.
    d.frustumCulled = false;
  });
  return dst;
}
function loadTemplate(gender, lite, costume = null, split = false, worn = false) {
  // The seam-compatible profile has full topology. Bare lite actors keep the
  // legacy 14.9k body; acquire the profile only when clothing needs its seams.
  const sharedBody = !costume && (!lite || worn) && n2SharedBodyURL(gender, lite);
  const key = costume ? (split ? n2OutfitURL : n2AssetURL)(costume, gender, lite) : sharedBody || n1AssetURL(gender, lite);
  if (!templates.has(key)) {
    const nqSlot = !lite && NQ_COSTUME_KEYS.includes(costume) ? nqFullTemplates.get(`${costume}/${gender}`) : null;
    const retiring = nqSlot ? [...nqRetiring] : [];
    const promise = Promise.resolve().then(async () => {
      if (nqSlot) {
        await Promise.all(retiring);
        if (nqSlot.retired) throw new Error('NQ template reservation retired');
      }
      if (sharedBody) {
        if (!missingOutfits.has(key)) {
          try {
            const gltf = await loadN1Asset(loader, key), spec = gltf.scene.userData.n2SharedBody;
            if (spec?.version !== 1 || spec.gender !== gender) throw new Error('Invalid N2 shared body metadata');
            return gltf;
          } catch (e) { if (!missingAsset(e)) throw e; missingOutfits.add(key); }
        }
        return loadN1Asset(loader, n1AssetURL(gender, lite));
      }
      return loadN1Asset(loader, key);
    }).then(async (gltf) => {
      if (gender === 'male' && !split && /(?:^|\/)(?:N1_Nam|[^/]*_male)\.glb(?:[?#]|$)/i.test(key)
          && gltf.animations.some(c => c.tracks.some(t => t.ValueTypeName === 'quaternion'))) {
        const originalIdle = gltf.animations.find(c => /^idle$/i.test(c.name));
        await prepareMaleIdle(gltf, MALE_IDLE_VARIANT);
        // Riding still uses the authored Idle. Only standing selects the candidate.
        if (originalIdle && gltf.maleIdleClip) gltf.animations = gltf.animations.map(c => /^idle$/i.test(c.name) ? originalIdle : c);
      }
      if (split) {
        const spec = gltf.scene.userData.n2Split;
        if (spec?.version !== 1 || spec.gender !== gender || spec.key !== costume || spec.bodyMask?.version !== 1 ||
          spec.bodyMask.hiddenRegions !== 63 || !Array.isArray(spec.boneNames) || !Array.isArray(spec.clips) ||
          spec.bodyMask.threshold !== .3 || spec.bodyMask.identityBones?.join('/') !== 'Head/head_end/headfront/neck/LeftHand/RightHand')
          throw new Error('Invalid N2 outfit metadata');
        gltf.n2URL = key;
      }
      gripMorph(gltf.scene, split);
      const mats = new Map();
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const convert = (m) => {
          if (mats.has(m)) return mats.get(m);
          const out = TIER <= 1 && !actorLook() ? new THREE.MeshLambertMaterial({ color: m.color, map: m.map,
            alphaTest: m.alphaTest, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite }) : TIER <= 1 ? actorLook().cheap(m) : m;
          actorMaterial(out);
          mats.set(m, out); return out;
        };
        o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
        o.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
        o.receiveShadow = actorLook() ? false : TIER >= 2;
      });
      return gltf;
    });
    templates.set(key, promise);
    if (nqSlot) nqSlot.promise = promise;
    // Failed loads can be retried by another actor or an explicit appearance change.
    promise.catch(() => {
      if (templates.get(key) === promise) {
        templates.delete(key);
        if (nqSlot) retireNqTemplate(nqSlot, false);
      }
    });
  }
  return templates.get(key);
}

// Only a missing optional blob selects the legacy actor. Broken geometry, a
// failed network request or a different rig leaves the currently worn outfit up.
async function loadAppearance(gender, lite, costume, whole = false) {
  if (whole) {
    const url = n2AssetURL(costume, gender, lite);
    if (missingOverrides.has(url)) throw overrideErrors.get(url);
    try { return { base: await loadTemplate(gender, lite, costume), outfit: null, shared: false }; }
    catch (e) {
      if (missingAsset(e)) { missingOverrides.add(url); overrideErrors.set(url, e); }
      throw e;
    }
  }
  if (!costume) return { base: await loadTemplate(gender, lite), outfit: null, shared: true };
  const url = n2OutfitURL(costume, gender, lite);
  if (n2SharedBodyURL(gender, lite) && !missingOutfits.has(url)) {
    let outfit;
    try {
      outfit = await loadTemplate(gender, lite, costume, true);
      // Reserve before yielding: another rig can release the last visible copy
      // while this acquire is waiting for its base template.
      outfitUsers.set(outfit, (outfitUsers.get(outfit) || 0) + 1);
      const base = await loadTemplate(gender, lite, null, false, true);
      if (outfit.scene.userData.n2Split.requiresSharedBody && base.scene.userData.n2SharedBody?.version !== 1)
        throw Object.assign(new Error('N2 shared body is absent at this pin'), { code: 'N2_SHARED_BODY_MISSING' });
      const names = new Set([...base.animations, ...outfit.animations].map(c => c.name));
      if (outfit.scene.userData.n2Split.clips.some(name => !names.has(name))) throw new Error('N2 animation missing from shared base');
      return { base, outfit, shared: true };
    } catch (e) {
      releaseOutfit(outfit);
      if (!missingAsset(e) && e.code !== 'N2_SHARED_BODY_MISSING') throw e;
      missingOutfits.add(url);
    }
  }
  return { base: await loadTemplate(gender, lite, costume), outfit: null, shared: false };
}

function releaseOutfit(template) {
  if (!template) return;
  const users = Math.max(0, (outfitUsers.get(template) || 0) - 1); outfitUsers.set(template, users);
  if (users) return;
  templates.delete(template.n2URL);
  disposeTemplate(template);
}
function disposeTemplate(template) {
  const materials = new Set(), textures = new Set(), geometries = new Set(), skeletons = new Set();
  template.scene.traverse(m => {
    if (!m.isMesh) return;
    geometries.add(m.geometry); if (garmentGeometries.has(m.geometry)) geometries.add(garmentGeometries.get(m.geometry));
    if (m.skeleton) skeletons.add(m.skeleton);
    for (const material of [m.material, m.customDepthMaterial].flat().filter(Boolean)) {
      materials.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    }
  });
  for (const resource of [...materials, ...textures, ...geometries, ...skeletons]) resource.dispose();
}

function identityGeometry(mesh, mask, original = mesh.userData.n2BaseGeometry || mesh.userData.n2OriginalGeometry || mesh.geometry) {
  if (maskedBodies.has(original)) return maskedBodies.get(original);
  const si = original.attributes.skinIndex, sw = original.attributes.skinWeight, index = original.index;
  if (!si || !sw || !index) throw new Error('N2 body mask needs indexed N1 skin');
  const identity = new Set(mask.identityBones), keep = new Uint8Array(si.count), indices = [];
  for (let i = 0; i < si.count; i++) {
    let weight = 0;
    for (let k = 0; k < 4; k++) if (identity.has(mesh.skeleton.bones[si.getComponent(i, k)]?.name)) weight += sw.getComponent(i, k);
    keep[i] = weight > mask.threshold ? 1 : 0;
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (keep[a] || keep[b] || keep[c]) indices.push(a, b, c);
  }
  // Share all vertex/morph buffers; only the small index buffer is different.
  const geometry = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(original.attributes)) geometry.setAttribute(name, attribute);
  geometry.morphAttributes = original.morphAttributes; geometry.morphTargetsRelative = original.morphTargetsRelative;
  geometry.setIndex(indices); geometry.boundingBox = original.boundingBox; geometry.boundingSphere = original.boundingSphere;
  maskedBodies.set(original, geometry); return geometry;
}

// Change body surfaces on the live rig, retaining its mixer, bones and pose.
// Validate before mutation so a failed acquisition keeps the old appearance.
function prepareBody(root, template) {
  const sources = [], bodies = [];
  template.scene.traverse(m => { if (m.isSkinnedMesh) sources.push(m); });
  root.traverse(m => { if (m.isSkinnedMesh && !m.userData.n2Garment) bodies.push(m); });
  if (sources.length !== bodies.length) throw new Error('N2 body mesh layout differs');
  return bodies.map((mesh, i) => {
    const source = sources[i], target = mesh.skeleton;
    for (let k = 0; k < 16; k++) if (Math.abs(mesh.bindMatrix.elements[k] - source.bindMatrix.elements[k]) > 1e-6 ||
      Math.abs(mesh.matrix.elements[k] - source.matrix.elements[k]) > 1e-6) throw new Error('N2 body mesh transform differs');
    const mapping = source.skeleton.bones.map(b => target.bones.findIndex(t => t.name === b.name));
    if (mapping.length !== target.bones.length || mapping.some(k => k < 0)) throw new Error('N2 body skeleton differs');
    for (let j = 0; j < mapping.length; j++) for (let k = 0; k < 16; k++)
      if (Math.abs(target.boneInverses[mapping[j]].elements[k] - source.skeleton.boneInverses[j].elements[k]) > 1e-6)
        throw new Error('N2 body bind pose differs');
    let geometry = source.geometry;
    if (mapping.some((v, j) => v !== j)) {
      // Palette may be reordered by gltfpack. Cache by the target bone order.
      let variants = bodyGeometries.get(geometry);
      if (!variants) bodyGeometries.set(geometry, variants = new Map());
      const key = mapping.join(',');
      if (!variants.has(key)) {
        const remapped = new THREE.BufferGeometry();
        remapped.attributes = { ...geometry.attributes }; remapped.index = geometry.index;
        remapped.morphAttributes = geometry.morphAttributes; remapped.morphTargetsRelative = geometry.morphTargetsRelative;
        const joints = geometry.attributes.skinIndex.clone();
        for (let v = 0; v < joints.count; v++) for (let c = 0; c < 4; c++) joints.setComponent(v, c, mapping[joints.getComponent(v, c)]);
        remapped.setAttribute('skinIndex', joints); variants.set(key, remapped);
      }
      geometry = variants.get(key);
    }
    return { mesh, source, geometry };
  });
}

function prepareOutfit(root, template, bodyChanges = []) {
  const spec = template.scene.userData.n2Split, meshes = [], bodies = [];
  root.updateMatrixWorld(true); template.scene.updateMatrixWorld(true);
  root.traverse(m => { if (m.isSkinnedMesh && !m.userData.n2Garment) bodies.push(m); });
  if (!bodies.length) throw new Error('N2 needs a shared N1 body');
  const skeleton = bodies[0].skeleton;
  if (skeleton.bones.some(b => !spec.boneNames.includes(b.name))) throw new Error('N2 skeleton differs from N1');
  template.scene.traverse(source => {
    if (!source.isSkinnedMesh) return;
    const mapping = source.skeleton.bones.map(b => skeleton.bones.findIndex(target => target.name === b.name));
    const attributes = source.geometry.attributes;
    for (let i = 0; i < attributes.skinIndex.count; i++) for (let c = 0; c < 4; c++)
      if (attributes.skinWeight.getComponent(i, c) && mapping[attributes.skinIndex.getComponent(i, c)] < 0) throw new Error('N2 clothing skeleton differs');
    for (let i = 0; i < mapping.length; i++) for (let k = 0; k < 16; k++)
      if (mapping[i] >= 0 && Math.abs(skeleton.boneInverses[mapping[i]].elements[k] - source.skeleton.boneInverses[i].elements[k]) > 1e-6) throw new Error('N2 bind pose differs');
    const mesh = source.clone(false);
    // gltfpack may reorder/prune the garment's joint palette. Remap indices by
    // bone name once per immutable geometry; weights/bind transforms stay exact.
    if (mapping.some((v, i) => v !== i)) {
      if (!garmentGeometries.has(source.geometry)) {
        const geometry = new THREE.BufferGeometry();
        geometry.attributes = { ...source.geometry.attributes }; geometry.index = source.geometry.index;
        geometry.morphAttributes = source.geometry.morphAttributes; geometry.morphTargetsRelative = source.geometry.morphTargetsRelative;
        const joints = source.geometry.attributes.skinIndex.clone(), weights = source.geometry.attributes.skinWeight;
        for (let i = 0; i < joints.count; i++) for (let c = 0; c < 4; c++) joints.setComponent(i, c, weights.getComponent(i, c) ? mapping[joints.getComponent(i, c)] : 0);
        geometry.setAttribute('skinIndex', joints); garmentGeometries.set(source.geometry, geometry);
      }
      mesh.geometry = garmentGeometries.get(source.geometry);
    }
    mesh.name = 'N2_' + spec.key; mesh.userData.n2Garment = true;
    mesh.matrix.copy(source.matrixWorld); mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    mesh.bind(skeleton, source.bindMatrix); mesh.frustumCulled = false;
    meshes.push(mesh);
  });
  if (!meshes.length) throw new Error('N2 has no clothing meshes');
  const masked = bodies.map(m => [m, identityGeometry(m, spec.bodyMask, bodyChanges.find(c => c.mesh === m)?.geometry)]);
  return { meshes, masked };
}

// Start parsing a Meshy actor before a rig is put into the scene.  The template
// cache is shared by the local player, wardrobe previews and remote avatars, so
// this is a real preload rather than a second fetch.
export function preloadN1({ gender = 'male', costume = null, override = null, lite = n1LiteFor(override || costume) } = {}) {
  // The body preload remains shared even on an old pin whose n2s URL is absent.
  const whole = NQ_COSTUME_KEYS.includes(override);
  gender = gender === 'female' ? 'female' : 'male';
  lite = templateLite(gender, whole ? override : costume, lite);
  return loadAppearance(gender, lite, whole ? override : costume, whole).then(result => {
    if (result.outfit) outfitUsers.set(result.outfit, (outfitUsers.get(result.outfit) || 1) - 1);
    return true;
  });
}
// Appearance/LOD changes replace ready. Follow the current request even when
// an obsolete load settles first (or never settles), within one boot deadline.
export async function waitForN1(rig, maxMs = 8000) {
  const deadline = performance.now() + maxMs;
  while (!rig.n1Fallback) {
    if (rig.n1SelectedReady) return;
    const remaining = deadline - performance.now();
    if (remaining <= 0) break;
    const current = rig.ready;
    let timer;
    try {
      await Promise.race([
        current,
        new Promise(resolve => { timer = setTimeout(resolve, Math.min(50, remaining)); }),
      ]);
    } catch {
      // Only a failure of the current request may select the boot fallback.
      if (current === rig.ready) break;
    } finally { clearTimeout(timer); }
    if (current === rig.ready && !rig.n1Loading) break;
  }
  if (!rig.n1Fallback && !rig.n1SelectedReady) rig.useN1Fallback?.();
}
export function makeN1Player(scheme = {}) {
  const rig = makeHumanoid(scheme), oldAnimate = rig.animate.bind(rig), oldSit = rig.sit.bind(rig), oldRide = rig.ride.bind(rig);
  let held=null,holdPose=null,holdGripMeshes=[];
  const kiteHold=k=>!!k&&k.plantFeet!==undefined;
  const oldPlay = rig.playEmote.bind(rig), oldStop = rig.stopEmote.bind(rig);
  const oldClip = rig.playClip.bind(rig); // NQSYNC1
  const fallbackHold = rig.setHold.bind(rig), fallbackPalm = rig.palmWorld.bind(rig);
  let hold = null, gripMeshes = [];
  const holdBend = [1, -.45, 0], palmScale = new THREE.Vector3(), aimTo = new THREE.Vector3(), wantedElbow = new THREE.Vector3();
  const holdPalmQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  let costume = null;
  let overrideKey = NQ_COSTUME_KEYS.includes(scheme.costumeOverride) ? scheme.costumeOverride : null, overrideError = null;
  const liveOverride = () => overrideKey !== null && overrideError === null;
  const oldOutfit = rig.setOutfit.bind(rig);
  const fallbackHelmetState = rig.setHelmetState.bind(rig), fallbackHelmetStatus = rig.helmetStatus;
  let trafficHelmet = null, helmetProfile = scheme.profile;
  const helmetState = { mounted: false, type: 'scooter', role: 'driver', indoors: false };
  let lastHelmet = null, lastProfile, lastFallbackMounted;
  function syncHelmet(force = false) {
    const type = rideOptions.type || 'scooter', role = rideOptions.passenger ? 'passenger' : 'driver', indoors = !!rideOptions.indoors;
    const changed = helmetState.mounted !== riding || helmetState.type !== type || helmetState.role !== role || helmetState.indoors !== indoors;
    helmetState.mounted = riding; helmetState.type = type; helmetState.role = role; helmetState.indoors = indoors;
    const profileChanged = lastProfile !== helmetProfile;
    if (force || changed || profileChanged || lastHelmet !== trafficHelmet) trafficHelmet?.set(helmetState, helmetProfile);
    const fallbackMounted = riding && (!root || compatibility());
    if (force || changed || profileChanged || fallbackMounted !== lastFallbackMounted) {
      helmetState.mounted = fallbackMounted;
      fallbackHelmetState(helmetState, helmetProfile);
      helmetState.mounted = riding;
    }
    lastHelmet = trafficHelmet; lastProfile = helmetProfile; lastFallbackMounted = fallbackMounted;
  }
  rig.setHelmetProfile = profile => { helmetProfile = profile; syncHelmet(true); };
  rig.helmetStatus = () => root && !compatibility() ? trafficHelmet?.status() ?? { on: false } : fallbackHelmetStatus();
  let gender = scheme.gender === 'female' ? 'female' : 'male', root = null, mixer = null, clips = [], action = null;
  let clip = 'Idle', speed = 0, seated = false, riding = false, phone = false, waveLeft = 0, elapsed = 0, dead = false;
  let token = 0, lite = n1LiteFor(overrideKey), activeLite = lite, requested = '', activeRequest = '', error = null, transition = null, shadow = true, lastShadow = null;
  let lastDistance = 0;
  let activeNqSlot = null, nqBridge = 0;
  const nqUser = { slot: null, distance: 0, demote(slot) {
    const wasActive = activeNqSlot === slot;
    if (!dead && !fallback && (wasActive || !lite)) {
      token++; requested = '';
      return rig.ready = request().finally(() => { if (activeNqSlot === slot) release(); });
    }
    if (wasActive) release();
  } };
  const wantLite = () => {
    const selected = liveOverride() ? overrideKey : costume;
    if (nqUser.slot && nqUser.slot.key !== `${selected}/${gender}`
        && (NQ_COSTUME_KEYS.includes(selected) || activeNqSlot !== nqUser.slot)) {
      if (nqBridge) return true;
      if (activeNqSlot === nqUser.slot) release();
      releaseNqSlot(nqUser);
    }
    const localNq = nqUser === nqLocalUser && NQ_COSTUME_KEYS.includes(selected);
    return templateLite(gender, selected, n1LiteFor(selected) || (!localNq && lastDistance > (lite ? 22 : 30)), nqUser);
  };
  let fallback = false, loading = true;
  let nqExtrasList = null, nqExtrasCtl = null;
  function disposeNqExtras() {
    const ctl = nqExtrasCtl; nqExtrasCtl = null;
    try { ctl?.dispose(); } catch { /* A cosmetic controller must not block actor disposal. */ }
  }
  rig.setNqExtras = list => {
    const factory = getNqExtrasFactory();
    if (!factory || dead) return false;
    disposeNqExtras(); nqExtrasList = list;
    try { nqExtrasCtl = factory(rig, list); return true; }
    catch { return false; }
  };
  let maleIdlePose = null, maleIdleClip = null, maleIdleRootY = null;
  let sharedBaseKey = '', baseClips = [], wornTemplate = null, garmentMeshes = [];
  let riderArms = null, riderLegs = null, riderHips = null, rootBaseY = 0, riderHeightRatio = 1;
  let rideRest = [], rideOptions = {}, footRest = [];
  let seatOpts = null, seatCache = null;
  // NQSYNC1: ceremony poses are baked once per loaded skeleton, then blended
  // over its normal mixer. No per-frame IK, allocations, or work on idle crowds.
  let ceremonyKind = 0, ceremonyTime = 0, ceremonyWeight = 0, ceremonyPose = null;
  function bakeCeremonyPose() {
    if (!riderArms) return null;
    const rows = rideRest.filter(([b]) => /^(Hips|Spine|Spine01|Spine02|neck|Head|(?:Left|Right)(?:Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot|ToeBase))$/.test(b.name));
    const before = rows.map(([b]) => b.quaternion.clone()), saved = rideRest.map(([b]) => [b.position.clone(), b.quaternion.clone()]);
    const hipsBefore = riderHips?.position.clone(), hipsRest = rideRest.find(([b]) => b === riderHips)?.[1];
    const isArm = rows.map(([b]) => /Shoulder|Arm|Hand/.test(b.name));
    const reset = () => { for (const [b, p, q] of rideRest) { b.position.copy(p); b.quaternion.copy(q); } root.updateMatrixWorld(true); };
    const capture = () => rows.map(([b]) => b.quaternion.clone());
    reset();
    const shoulders = riderArms.map(([arm]) => rig.group.worldToLocal(arm.getWorldPosition(new THREE.Vector3())));
    const h = (shoulders[0].y + shoulders[1].y) / 2, size = Math.max(.5, h / 1.4);
    // Attention: both arm segments point down beside the body, never to the brow.
    for (let i = 0; i < riderArms.length; i++) {
      const [arm, fore, palm, side] = riderArms[i], p = shoulders[i];
      rig.group.localToWorld(target.set(p.x + side * .025 * size, p.y - .4 * size, p.z));
      aim(arm, fore, target);
      fore.getWorldPosition(target); target.y -= .4 * size;
      aim(fore, palm, target);
    }
    const attention = capture(), clap = [];
    for (const spread of [.18, .04]) {
      reset();
      solve(riderArms, [spread * size, h - .23 * size, .32 * size], [.8, -.7, 0]);
      for (const [, , palm, side] of riderArms) {
        rig.group.getWorldQuaternion(turn);
        turn.multiply(localTurn.setFromAxisAngle(axis.set(0, 1, 0), -side * Math.PI / 2));
        palm.parent.getWorldQuaternion(parentQ); palm.quaternion.copy(parentQ.invert().multiply(turn));
      }
      clap.push(capture());
    }
    for (let i = 0; i < rideRest.length; i++) { const b = rideRest[i][0]; b.position.copy(saved[i][0]); b.quaternion.copy(saved[i][1]); }
    let applied = false;
    return {
      restore() { if (applied) { for (let i = 0; i < rows.length; i++) rows[i][0].quaternion.copy(before[i]); if (hipsBefore) riderHips.position.copy(hipsBefore); applied = false; } },
      apply(kind, time, weight) {
        const beat = (1 - Math.cos(Math.max(0, time - .25) * Math.PI * 4)) / 2;
        for (let i = 0; i < rows.length; i++) {
          const b = rows[i][0]; before[i].copy(b.quaternion);
          if (kind === -1) b.quaternion.slerp(attention[i], weight);
          else if (isArm[i]) b.quaternion.slerp(localTurn.copy(clap[0][i]).slerp(clap[1][i], beat), weight);
        }
        if (hipsBefore) { hipsBefore.copy(riderHips.position); if (kind === -1) riderHips.position.lerp(hipsRest, weight); }
        applied = true;
      },
    };
  }
  function poseCeremony(dt, procedural) {
    if (!ceremonyKind && !ceremonyWeight) return;
    ceremonyTime += dt;
    const active = !!ceremonyKind && !procedural && !riding && !phone && !held && !hold && rig.emoteId() === ceremonyKind && (ceremonyKind !== 3 || ceremonyTime < 2.4);
    ceremonyWeight = Math.max(0, Math.min(1, ceremonyWeight + (active ? 1 : -1) * dt / .22));
    if (!ceremonyWeight) { ceremonyKind = 0; return; }
    ceremonyPose ??= bakeCeremonyPose();
    if (!procedural) ceremonyPose?.apply(ceremonyKind, ceremonyTime, ceremonyWeight * ceremonyWeight * (3 - 2 * ceremonyWeight));
  }
  // NQSYNC1 end: alignSoles and its remote optimization below remain exact.
  let ceremonyGroundFor = null, ceremonyGroundY = 0, ceremonyGroundScale = 1, ceremonyGroundAge = 0; // FBSALUTE
  const solePoint = new THREE.Vector3();
  // Only remote avatars opt in. Keep the local/preview sole path unchanged.
  const remoteSoleMatrices = scheme.remoteSoles ? new WeakMap() : null;
  const soleBase = remoteSoleMatrices ? new THREE.Vector4() : null;
  const soleWeighted = remoteSoleMatrices ? new THREE.Vector4() : null;
  function standingMaleIdle(procedural) {
    return !!maleIdlePose && clip === 'Idle' && !riding && !seated && !phone && !held && !hold && !procedural;
  }
  function alignSoles() {
    if (!root || riding || seated || compatibility()) return;
    root.updateMatrixWorld(true);
    let lowest = Infinity;
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (o.userData.n2OriginalGeometry) return; // covered N1 soles are not part of the worn silhouette
      const p = o.geometry.attributes.position;
      let matrices;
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
      for (const i of soleSamples(o.geometry)) {
        solePoint.fromBufferAttribute(p, i);
        if (matrices) {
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
        if (solePoint.y < lowest) lowest = solePoint.y;
      }
    });
    if (Number.isFinite(lowest)) root.position.y += Math.max(0, Math.min(0.3, rig.group.position.y - lowest));
  }
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), hand = new THREE.Vector3();
  const target = new THREE.Vector3(), bend = new THREE.Vector3(), axis = new THREE.Vector3();
  const parentQ = new THREE.Quaternion(), turn = new THREE.Quaternion(), localTurn = new THREE.Quaternion();
  function aim(bone, child, point) {
    bone.getWorldPosition(shoulder); child.getWorldPosition(elbow);
    const from = elbow.sub(shoulder).normalize(), to = aimTo.copy(point).sub(shoulder).normalize();
    if (from.lengthSq() < 0.5 || to.lengthSq() < 0.5) return;
    turn.setFromUnitVectors(from, to);
    bone.parent.getWorldQuaternion(parentQ);
    localTurn.copy(parentQ).invert().multiply(turn).multiply(parentQ);
    bone.quaternion.premultiply(localTurn);
    bone.updateMatrixWorld(true);
  }
  function solve(chains, point, bendDir, held = false) {
      if (!chains) return;
      for (const [arm, fore, palm, side] of chains) {
        arm.getWorldPosition(shoulder); fore.getWorldPosition(elbow); palm.getWorldPosition(hand);
        const contact = held ? (side > 0 ? hold.left : hold.right) : point;
        if (!contact) continue;
        if (held) target.set(contact[0], contact[1] + (hold.wrist === true ? 0 : .025), contact[2] - (hold.wrist === true ? 0 : .065));
        else target.set(side * point[0], point[1], point[2]);
        if (!held && chains === riderLegs && side > 0 && rideOptions.stopped && !rideOptions.passenger && rideOptions.type !== 'bike') {
          target.set(.22, .14 - rideOptions.seat[1] + .86, -.10 - rideOptions.seat[2]);
        }
        if (!held && chains === riderLegs && rideOptions.type === 'bike' && Number.isFinite(rideOptions.crank)) {
          const a = rideOptions.crank + (side < 0 ? Math.PI : 0);
          target.y = .38 + .16 * Math.cos(a) - rideOptions.seat[1] + .86;
          target.z = -.12 + .16 * Math.sin(a) - rideOptions.seat[2];
        }
        if (!held && chains === riderArms && !rideOptions.passenger && rideOptions.steer) {
          const pivot = (rideOptions.pivot ?? .4) - (rideOptions.seat?.[2] ?? -.05);
          target.z -= pivot; target.applyAxisAngle(axis.set(0, 1, 0), rideOptions.steer); target.z += pivot;
        }
        rig.group.localToWorld(target);
        const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(hand);
        axis.copy(target).sub(shoulder);
        const d = Math.max(0.01, Math.min(axis.length(), a + b - 0.005)); axis.normalize();
        const along = (a * a - b * b + d * d) / (2 * d);
        const high = Math.sqrt(Math.max(0, a * a - along * along));
        rig.group.getWorldQuaternion(parentQ);
        bend.set(side * bendDir[0], bendDir[1], bendDir[2]).applyQuaternion(parentQ).addScaledVector(axis, -bend.dot(axis)).normalize();
        wantedElbow.copy(shoulder).addScaledVector(axis, along).addScaledVector(bend, high);
        aim(arm, fore, wantedElbow);
        aim(fore, palm, target);
      }
    }
  // Default targets are palm contacts (FIX-RIDE offset); wrist:true targets the hand bone directly.
  function poseHold() {
    if (!hold || riding || !root || compatibility() || !riderArms) return;
    root.updateMatrixWorld(true);
    solve(riderArms, null, hold.bend || holdBend, true);
    for (let i = 0; i < riderArms.length; i++) {
      const palm = riderArms[i][2];
      if (!(i === 0 ? hold.left : hold.right)) continue;
      rig.group.getWorldQuaternion(turn); turn.multiply(holdPalmQ);
      palm.parent.getWorldQuaternion(parentQ); palm.quaternion.copy(parentQ.invert().multiply(turn)); palm.updateMatrixWorld(true);
    }
    for (let i = 0; i < gripMeshes.length; i++) {
      const m = gripMeshes[i]; m.morphTargetInfluences[m.userData.rideGripMorph] = Math.max(0, Math.min(1, hold.grip ?? 1));
    }
  }
  rig.setHold = spec => {
    if (kiteHold(spec)) {
      held = spec; hold = null;
      if (root && !compatibility() && holdPose) { fallbackHold(null); holdPose.apply(spec); } else { holdPose?.apply(null); fallbackHold(spec); }
      for (const mesh of holdGripMeshes) mesh.morphTargetInfluences[mesh.userData.rideGripMorph] = riding && !rideOptions.passenger ? 1 : spec.grip || 0;
      return;
    }
    if (held) { held = null; holdPose?.apply(null); }
    hold = spec; fallbackHold(spec);
    if (spec) poseHold();
    if (!spec && !riding) {
      for (const [bone, , q] of rideRest) if (/Arm|Hand/.test(bone.name)) bone.quaternion.copy(q);
      for (const m of gripMeshes) m.morphTargetInfluences[m.userData.rideGripMorph] = 0;
    }
  };
  rig.palmWorld = (side, out) => {
    if (held) return root && !compatibility() && holdPose ? holdPose.palm(side, out) : fallbackPalm(side, out);
    if (!root || compatibility()) return fallbackPalm(side, out);
    const palm = riderArms?.[side === 'L' ? 0 : side === 'R' ? 1 : -1]?.[2];
    if (!palm || !out) return null;
    palm.getWorldScale(palmScale);
    return palm.localToWorld(out.set(0, .065 / palmScale.y, .025 / palmScale.z));
  };
  function poseSeat() {
    if (!root || !seated || riding || compatibility() || !seatOpts || !riderLegs || !riderHips) return;
    const gl = .86 - seatOpts.seatTop;
    const key = JSON.stringify([seatOpts.seatTop, seatOpts.feetAvoid, seatOpts.kneeMax]);
    const cached = seatCache?.root === root && seatCache.key === key;
    for (const [bone, p, q] of rideRest) { bone.position.copy(p); bone.quaternion.copy(q); }
    rig.group.updateMatrixWorld(true);
    const heights = cached ? null : riderLegs.map(([, , ankle]) => {
      const h = ankle.getWorldPosition(new THREE.Vector3()).y;
      let lowest = h;
      ankle.traverse(b => { if (b.isBone) lowest = Math.min(lowest, b.getWorldPosition(new THREE.Vector3()).y); });
      return Math.max(.04, Math.min(.15, h - lowest + .015));
    });
    rig.group.getWorldQuaternion(parentQ); axis.set(1, 0, 0).applyQuaternion(parentQ);
    turn.setFromAxisAngle(axis, .12);
    riderHips.parent.getWorldQuaternion(parentQ);
    riderHips.quaternion.premultiply(localTurn.copy(parentQ).invert().multiply(turn).multiply(parentQ));
    root.updateMatrixWorld(true);
    riderHips.getWorldPosition(shoulder); rig.group.localToWorld(target.set(0, .94, -.04));
    root.position.add(root.parent.worldToLocal(target.clone()).sub(root.parent.worldToLocal(shoulder.clone())));
    root.updateMatrixWorld(true);
    if (!cached) {
      const boxes = seatOpts.feetAvoid ?? [], legs = [];
      const boxDistance = (p, b) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x1), Math.max(b.z0 - p.z, 0, p.z - b.z1));
      const point = b => rig.group.worldToLocal(b.getWorldPosition(new THREE.Vector3()));
      for (let i = 0; i < riderLegs.length; i++) {
        const leg = riderLegs[i], [upper, lower, ankle, side] = leg;
        const start = point(upper), mid = point(lower), end = point(ankle);
        const a = start.distanceTo(mid), b = mid.distanceTo(end);
        let best = null;
        // Evaluate the same two-bone construction as solve(), in the seat
        // frame. Search only on a new seat/rig; the steady tick solves once.
        search: for (let back = 0; back <= 11; back++) for (let sideways = 0; sideways <= 12; sideways++) for (const out of [.08, .4, .8, 1.2, 2, 3]) {
          const goal = new THREE.Vector3(side * (.12 + sideways * .025), gl + heights[i], Math.max(.12, .34 - back * .02));
          const direction = goal.clone().sub(start), d = Math.max(.01, Math.min(direction.length(), a + b - .005)); direction.normalize();
          const along = (a * a - b * b + d * d) / (2 * d), high = Math.sqrt(Math.max(0, a * a - along * along));
          const pole = new THREE.Vector3(side * out, 1, 1); pole.addScaledVector(direction, -pole.dot(direction)).normalize();
          const knee = start.clone().addScaledVector(direction, along).addScaledVector(pole, high);
          let clearance = Infinity;
          for (const [from, to] of [[start, knee], [knee, goal]]) {
            const steps = Math.ceil(from.distanceTo(to) / .03);
            for (let k = 0; k <= steps; k++) {
              const sample = from.clone().lerp(to, k / steps);
              if (sample.y < gl + .52) for (const box of boxes) clearance = Math.min(clearance, boxDistance(sample, box));
            }
          }
          const violation = Math.max(0, .071 - clearance) + Math.max(0, .151 - knee.z)
            + Math.max(0, knee.y - gl - (seatOpts.kneeMax ?? Infinity));
          if (!best || violation < best.violation) best = { point: [goal.x / side, goal.y, goal.z], bend: [out, 1, 1], chains: [leg], violation };
          if (violation === 0) break search;
        }
        legs.push(best);
      }
      seatCache = { root, key, legs };
    }
    for (const leg of seatCache.legs) solve(leg.chains, leg.point, leg.bend);
    // Retain the bind sole orientation independently of the shin's bend.
    for (const [bone, q] of footRest) if (/Foot$/.test(bone.name)) {
      rig.group.getWorldQuaternion(turn); turn.multiply(q);
      bone.parent.getWorldQuaternion(parentQ); bone.quaternion.copy(parentQ.invert().multiply(turn)); bone.updateMatrixWorld(true);
    }
    if (riderArms) for (let i = 0; i < riderArms.length; i++) {
      const arm = riderArms[i], leg = riderLegs[i], side = arm[3];
      const thigh = rig.group.worldToLocal(leg[0].getWorldPosition(new THREE.Vector3()));
      thigh.lerp(rig.group.worldToLocal(leg[1].getWorldPosition(new THREE.Vector3())), .55); thigh.y += .045;
      solve([arm], [thigh.x / side, thigh.y, thigh.z], [.8, -.6, -.2]);
    }
  }
  function poseRider() {
    if (!root) return;
    root.position.set(0, rootBaseY, 0);
    if (!riding || !riderHips) return;
    if (compatibility()) { oldRide(true, rideOptions); return; }
    // A locomotion/seat clip contains root translation and yaw. Riding owns the
    // complete pose: start from bind transforms, never accumulate last frame's IK.
    for (const [bone, p, q] of rideRest) { bone.position.copy(p); bone.quaternion.copy(q); }
    rig.group.updateMatrixWorld(true);
    root.updateMatrixWorld(true);
    riderHips.getWorldPosition(shoulder);
    rig.group.localToWorld(target.set(0, .86 * riderHeightRatio - (riderHeightRatio < 1 ? .01 : 0), 0));
    const delta = root.parent.worldToLocal(target.clone()).sub(root.parent.worldToLocal(shoulder.clone()));
    root.position.add(delta);
    root.updateMatrixWorld(true);
    const seat = rideOptions.seat || [0, 0.91, -0.05];
    const grip = rideOptions.grip || [0.30, 1.06, 0.397];
    const foot = rideOptions.foot || [0.12, 0.40, 0.12];
    const local = p => [p[0], p[1] - seat[1] + .86, p[2] - seat[2]];
    const spine = riderHips;
    if (spine) {
      rig.group.getWorldQuaternion(parentQ);
      axis.set(1, 0, 0).applyQuaternion(parentQ);
      turn.setFromAxisAngle(axis, rideOptions.passenger ? .02 : (rideOptions.type === 'bike' ? .60 : rideOptions.type === 'bigscooter' ? .42 : .28) + Math.abs(rideOptions.steer || 0) * .3);
      spine.parent.getWorldQuaternion(parentQ);
      spine.quaternion.premultiply(localTurn.copy(parentQ).invert().multiply(turn).multiply(parentQ));
      root.updateMatrixWorld(true);
    }
    const waist = root.getObjectByName('Spine02');
    if (waist && !rideOptions.passenger && rideOptions.steer) {
      rig.group.getWorldQuaternion(parentQ); axis.set(0, 1, 0).applyQuaternion(parentQ);
      turn.setFromAxisAngle(axis, rideOptions.steer * .85);
      waist.parent.getWorldQuaternion(parentQ);
      waist.quaternion.premultiply(localTurn.copy(parentQ).invert().multiply(turn).multiply(parentQ));
      root.updateMatrixWorld(true);
    }
    const wrist = [grip[0], grip[1] + .025, grip[2] - .065];
    solve(riderArms, local(rideOptions.passenger ? [.15, seat[1] - .08, seat[2] + .14] : wrist), [1, -.45, 0]);
    if (riderArms) for (const [, , palm] of riderArms) {
      rig.group.getWorldQuaternion(turn);
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(axis.set(0, 1, 0), rideOptions.steer || 0));
      turn.multiply(new THREE.Quaternion().setFromAxisAngle(axis.set(1, 0, 0), Math.PI / 2));
      palm.parent.getWorldQuaternion(parentQ); palm.quaternion.copy(parentQ.invert().multiply(turn)); palm.updateMatrixWorld(true);
    }
    solve(riderLegs, local(foot), [.3, 0, 1]);
    // IK owns the ankle position; retain a level sole rather than inheriting the shin's bend.
    for (const [bone, q] of footRest) {
      rig.group.getWorldQuaternion(turn); turn.multiply(q);
      if (bone.name === 'LeftFoot' && rideOptions.stopped && !rideOptions.passenger && rideOptions.type !== 'bike') {
        rig.group.getWorldQuaternion(parentQ); axis.set(1, 0, 0).applyQuaternion(parentQ);
        turn.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, .35));
      }
      bone.parent.getWorldQuaternion(parentQ);
      bone.quaternion.copy(parentQ.invert().multiply(turn)); bone.updateMatrixWorld(true);
    }
    root.traverse(m => { if (m.morphTargetInfluences && m.userData.rideGripMorph !== undefined)
      m.morphTargetInfluences[m.userData.rideGripMorph] = rideOptions.passenger ? 0 : 1; });
  }
  let clubBadge=null,clubKey='',clubUndo=null,clubGeneration=0;
  async function updateClub(){const generation=++clubGeneration;clubUndo?.();clubUndo=null;if(!clubBadge||!root||liveOverride())return;const target=root,undo=await applyClubUniform(target,clubBadge);if(dead||generation!==clubGeneration||root!==target)undo();else{clubUndo=undo;trafficHelmet?.syncAttributes();}}
  rig.setClubUniform=badge=>{const key=JSON.stringify(badge);if(key===clubKey)return Promise.resolve();clubKey=key;clubBadge=badge;return updateClub().catch(()=>{});};
  // Existing wardrobe meshes and non-Meshy gestures retain their procedural representation.
  // Their bones/props must remain visible until those modes end; default gameplay uses N1.
  const compatibility = () => !!((rig.outfitId() && !costume && !liveOverride()) || rig.propId() || (rig.emoteId() && rig.emoteId() !== 1 && rig.emoteId() !== 3 && !(rig.emoteId() === -1 && ceremonyKind === -1))); // NQSYNC1
  function detachOutfit() {
    for (const mesh of garmentMeshes) mesh.removeFromParent();
    garmentMeshes = [];
    root?.traverse(m => {
      if (m.userData.n2OriginalGeometry) { m.geometry = m.userData.n2OriginalGeometry; delete m.userData.n2OriginalGeometry; }
    });
    releaseOutfit(wornTemplate); wornTemplate = null;
  }
  function attachOutfit(template, prepared, bodyChanges = []) {
    detachOutfit();
    for (const { mesh, source, geometry } of bodyChanges) {
      const grip = mesh.morphTargetInfluences?.[mesh.userData.rideGripMorph] || 0;
      mesh.geometry = geometry; mesh.userData.n2BaseGeometry = geometry;
      mesh.material = source.material; mesh.customDepthMaterial = source.customDepthMaterial;
      mesh.userData.rideGripMorph = source.userData.rideGripMorph;
      mesh.updateMorphTargets();
      if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[mesh.userData.rideGripMorph] = grip;
    }
    if (template) {
      for (const [mesh, geometry] of prepared.masked) { mesh.userData.n2OriginalGeometry = mesh.userData.n2BaseGeometry || mesh.geometry; mesh.geometry = geometry; }
      garmentMeshes = prepared.meshes; for (const mesh of garmentMeshes) root.add(mesh);
      wornTemplate = template;
      const spec = template.scene.userData.n2Split;
      clips = spec.clips.map(name => THREE.AnimationClip.findByName(template.animations, name) || THREE.AnimationClip.findByName(baseClips, name));
      if (clips.some(c => !c)) throw new Error('N2 animation missing from shared base');
    } else clips = baseClips;
    gripMeshes = []; holdGripMeshes = [];
    root.traverse(m => { if (m.morphTargetInfluences && m.userData.rideGripMorph !== undefined) { gripMeshes.push(m); holdGripMeshes.push(m); } });
    lastShadow = null;
    rig.tris = 0; root.traverse(m => { if (m.isMesh) rig.tris += (m.geometry.index?.count || m.geometry.attributes.position.count) / 3; });
  }
  function release() {
    ceremonyPose?.restore(); ceremonyPose = null; // NQSYNC1: rebuild for gender/LOD swaps.
    activeNqSlot = null;
    disposeNqExtras();
    clubGeneration++;clubUndo?.();clubUndo=null;
    trafficHelmet?.dispose(); trafficHelmet = null;
    if (!root) return;
    detachOutfit(); sharedBaseKey = ''; baseClips = [];
    holdPose?.apply(null);holdPose=null;holdGripMeshes=[];
    mixer.stopAllAction(); mixer.uncacheRoot(root); riderArms = riderLegs = riderHips = null;
    const skeletons = new Set(); root.traverse((o) => { if (o.isSkinnedMesh) skeletons.add(o.skeleton); });
    skeletons.forEach(s => s.dispose());
    maleIdlePose?.restore(); maleIdlePose = null; maleIdleClip = null; maleIdleRootY = null;
    root.removeFromParent(); root = null; mixer = null; action = null;
  }
  function change(next, once = false) {
    if (!mixer) return;
    const c = next === 'Idle' && !riding && !seated && !held && !hold && maleIdleClip
      ? maleIdleClip : THREE.AnimationClip.findByName(clips, next);
    if (!c || (clip === next && action?.getClip() === c)) return;
    const a = mixer.clipAction(c); a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once;
    a.play();
    if (action && action !== a) action.fadeOut(0.22);
    a.fadeIn(0.22); action = a; clip = next;
  }
  async function request(bridge = false) {
    if (dead || fallback) return;
    const selectedOverride = liveOverride() ? overrideKey : null;
    const selected = selectedOverride || costume;
    if (!bridge && NQ_COSTUME_KEYS.includes(selected) && nqUser.slot && activeNqSlot === nqUser.slot && nqUser.slot.key !== `${selected}/${gender}`) {
      // Keep the visible actor until the new lite look is ready. That bridge
      // frees its old full allocation before the replacement full load starts.
      const pending = request(true), mine = token; nqBridge = mine;
      await pending;
      if (nqBridge === mine) nqBridge = 0;
      if (dead || mine !== token || error) return;
      return request();
    }
    lite = bridge ? true : wantLite();
    const key = `${gender}/${lite}/${selectedOverride ? 'ov:' + selectedOverride : costume ?? "base"}`;
    if (key === requested) return rig.ready;
    requested = key; loading = true; const mine = ++token, requestedLite = lite;
    let acquired = null;
    const priorMeshVisible = rig.mesh.visible, priorRootVisible = root?.visible;
    // Never expose the procedural body while a first Meshy request is pending.
    // An already visible Meshy body may remain during an LOD/wardrobe swap.
    rig.mesh.visible = false;
    try {
      const baseKey = n1AssetURL(gender, lite);
      const appearance = await loadAppearance(gender, lite, selectedOverride || costume, !!selectedOverride), gltf = appearance.base;
      acquired = appearance.outfit;
      if (dead || mine !== token) { releaseOutfit(acquired); return; }
      // A same-gender/LOD wardrobe change keeps live bones, mixer phase, held
      // props and rider IK. Only the clothing and identity index mask change.
      if (appearance.shared && root && sharedBaseKey === baseKey) {
        const bodyChanges = prepareBody(root, gltf);
        const prepared = acquired ? prepareOutfit(root, acquired, bodyChanges) : null;
        clubGeneration++; clubUndo?.(); clubUndo = null;
        // Helmet hair compression owns a reversible geometry variant. Rebuild
        // its rows against the new body mask so mounting cannot unhide clothes.
        trafficHelmet?.dispose(); trafficHelmet = null;
        attachOutfit(acquired, prepared, bodyChanges); acquired = null;
        loading = false; error = null; activeRequest = key; activeLite = requestedLite;
        rig.mesh.visible = compatibility(); root.visible = !rig.mesh.visible;
        await updateClub();
        if (dead || mine !== token) return;
        trafficHelmet = attachHelmet(rig.group, root.getObjectByName('Head'), { profile: helmetProfile, seed: scheme.helmetSeed });
        syncHelmet();
        return;
      }
      // Short NQ bodies need a lower pelvis to retain the existing vehicle contacts.
      riderHeightRatio = selectedOverride ? Math.min(1, new THREE.Box3().setFromObject(gltf.scene).getSize(new THREE.Vector3()).y / RIDER_REF_HEIGHT) : 1;
      const nextRoot = cloneN1(gltf.scene), nextMixer = new THREE.AnimationMixer(nextRoot);
      if (appearance.shared) nextRoot.traverse(m => { if (m.isSkinnedMesh) m.userData.n2BaseGeometry = m.geometry; });
      let prepared;
      try { prepared = acquired ? prepareOutfit(nextRoot, acquired) : null; }
      catch (e) { const skeletons = new Set(); nextRoot.traverse(m => { if (m.skeleton) skeletons.add(m.skeleton); }); skeletons.forEach(s => s.dispose()); throw e; }
      const previousMaleIdlePose = maleIdlePose;
      release();
      if (!NQ_COSTUME_KEYS.includes(selected)) releaseNqSlot(nqUser);
      root = nextRoot; clips = gltf.animations; baseClips = gltf.animations;
      sharedBaseKey = appearance.shared ? baseKey : '';
      maleIdleClip = gender === 'male' ? gltf.maleIdleClip ?? null : null;
      mixer = nextMixer; lastShadow = null; activeLite = requestedLite;
      activeNqSlot = requestedLite ? null : nqUser.slot;
      attachOutfit(acquired, prepared); acquired = null;
      root.name = 'N1_' + gender; rig.group.add(root);
      maleIdlePose = gender === 'male' ? gltf.createMaleIdlePose?.(root, scheme.identitySeed ?? scheme.seed ?? 0) ?? null : null;
      maleIdlePose?.copyFrom(previousMaleIdlePose);
      // Both shared outfits and the legacy 404 fallback become visible only
      // after the complete template has parsed and the body mask is ready.
      const useProcedural = compatibility();
      rig.mesh.visible = useProcedural;
      root.visible = !useProcedural;
      loading = false; error = null; activeRequest = key;
      rootBaseY = root.position.y;
      gripMeshes = []; root.traverse(m => { if (m.morphTargetInfluences && m.userData.rideGripMorph !== undefined) gripMeshes.push(m); });
      rideRest = []; root.traverse(b => { if (b.isBone) rideRest.push([b, b.position.clone(), b.quaternion.clone()]); });
      root.updateMatrixWorld(true);
      footRest = ['LeftFoot', 'RightFoot', 'Head'].map(n => root.getObjectByName(n)).filter(Boolean).map(b => {
        rig.group.getWorldQuaternion(parentQ);
        return [b, parentQ.clone().invert().multiply(b.getWorldQuaternion(new THREE.Quaternion()))];
      });
      riderHips = root.getObjectByName('Hips');
      riderArms = ['Left', 'Right'].map((s, i) => [root.getObjectByName(s + 'Arm'), root.getObjectByName(s + 'ForeArm'), root.getObjectByName(s + 'Hand'), i ? -1 : 1]);
      if (riderArms.some(pair => pair.some(b => !b))) riderArms = null;
      riderLegs = ['Left', 'Right'].map((s, i) => [root.getObjectByName(s + 'UpLeg'), root.getObjectByName(s + 'Leg'), root.getObjectByName(s + 'Foot'), i ? -1 : 1]);
      if (riderLegs.some(pair => pair.some(b => !b))) riderLegs = null;
      holdGripMeshes = [];
      root.traverse(mesh=>{if(mesh.morphTargetInfluences&&mesh.userData.rideGripMorph!==undefined)holdGripMeshes.push(mesh);});
      if(riderArms){
        const chains=riderArms.map(([arm,fore,wrist,side])=>{const tip=new THREE.Object3D();tip.position.y=.065/wrist.getWorldScale(new THREE.Vector3()).y;wrist.add(tip);return {arm,fore,wrist,tip,side};});
        holdPose=createPlayerHold(rig.group,chains,{head:root.getObjectByName('Head'),neck:root.getObjectByName('Neck')||root.getObjectByName('neck'),torso:root.getObjectByName('Spine02'),
          legs:riderLegs?.map(([arm,fore,wrist,side])=>({arm,fore,wrist,tip:wrist,side}))||[]});
      }
      await updateClub();
      if (dead || mine !== token || root !== nextRoot) return;
      trafficHelmet = attachHelmet(rig.group, root.getObjectByName('Head'), { profile: helmetProfile, seed: scheme.helmetSeed });
      syncHelmet();
      rig.tris = 0;
      root.traverse((o) => { if (o.isMesh) rig.tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; });
      change(riding ? 'Idle' : n1Clip({ speed, seated, phone, wave: waveLeft > 0 }));
      if (nqExtrasList !== null) rig.setNqExtras(nqExtrasList);
    } catch (e) {
      releaseOutfit(acquired);
      if (mine !== token || dead) return;
      if (selectedOverride) {
        // A failed optional override falls back once to the current wardrobe.
        // Its separate error also suppresses per-frame setOutfit retries.
        overrideError = String(e.message || e); requested = '';
        return request();
      }
      loading = false; error = String(e.message || e); requested = '';
      // A working Meshy actor survives a failed LOD or wardrobe refresh.  If
      // the first Meshy actor cannot load, lock the session to the procedural
      // fallback so it never jumps to Meshy later in the same session.
      if (!root) { fallback = true; rig.mesh.visible = true; }
      else { rig.mesh.visible = !!priorMeshVisible; root.visible = !!priorRootVisible; }
    }
  }
  rig.setOutfit = id => {
    if (rig.outfitId() === id) { if (error && !loading && !liveOverride()) rig.ready = request(); return true; }
    if (!oldOutfit(id)) return false;
    costume = outfitById(id)?.n2 ?? null;
    if (!liveOverride()) rig.ready = request(); return true;
  };
  rig.setCostumeOverride = key => {
    if (key !== null && !NQ_COSTUME_KEYS.includes(key)) return false;
    if (key === overrideKey) return true;
    overrideKey = key; overrideError = null;
    if (liveOverride()) { clubGeneration++; clubUndo?.(); clubUndo = null; }
    rig.ready = request(); return true;
  };
  rig.costumeOverride = () => overrideKey;
  rig.mesh.visible = false;
  rig.ready = request();
  Object.defineProperty(rig, 'n1Ready', { get: () => !!root });
  Object.defineProperty(rig, 'n1SelectedReady', { get: () => !!root && !loading && activeRequest === requested });
  Object.defineProperty(rig, 'n1Fallback', { get: () => fallback });
  Object.defineProperty(rig, 'n1Loading', { get: () => loading });
  Object.defineProperty(rig, 'gender', { get: () => gender });
  rig.setGender = (value) => {
    if (value !== 'male' && value !== 'female') return false;
    gender = value; rig.ready = request(); return true;
  };
  rig.animate = (dt, ratio, time, ms) => {
    speed = Number.isFinite(ms) ? Math.max(0, ms) : Number.isFinite(ratio) ? Math.max(0, ratio) * 4 : 0;
    if (!root || compatibility()) oldAnimate(dt, ratio, time, ms);
  };
  rig.sit = (on, seat) => {
    const next = !!on;
    seatOpts = on && seat ? seat : null;
    // The authored SitDown translates the hips by .44 m after the provider
    // has already lowered the group. A constrained seat takes its steady pose.
    if (next !== seated) { transition = next ? (riding || seatOpts ? null : 'SitDown') : 'Stand'; elapsed = 0; }
    seated = next;
    if (seatOpts && !riding && (!root || compatibility())) oldSit('stool', { seatTop: seatOpts.seatTop, groundY: .86 - seatOpts.seatTop });
    else oldSit(on);
  };
  rig.ride = (on, options = {}) => { if (!on && !riding) return; riding = !!on; rideOptions = { ...riderContacts(options.type, options.passenger, options.steer), ...options };
    syncHelmet();
    if (riding) transition = null;
    else { oldRide(false); root?.traverse(m => { if (m.morphTargetInfluences && m.userData.rideGripMorph !== undefined) m.morphTargetInfluences[m.userData.rideGripMorph] = 0; }); } poseRider(); };
  rig.setPhone = (on) => { phone = !!on; };
  rig.setN1Shadow = (on) => { shadow = !!on; };
  rig.playEmote = (id) => { const ok = oldPlay(id); if (ok && id === 1) waveLeft = 2; if (ok) { ceremonyKind = id === 3 ? 3 : 0; ceremonyTime = 0; if (ceremonyKind) waveLeft = 0; } return ok; }; // NQSYNC1
  rig.playClip = c => { const ok = oldClip(c); if (ok) { ceremonyKind = c.nqAttention === true ? -1 : 0; ceremonyTime = 0; if (ceremonyKind) waveLeft = 0; } return ok; }; // NQSYNC1
  rig.stopEmote = () => { waveLeft = 0; oldStop(); };
  // Only the game player explicitly acquires this role; ticking a preview or
  // remote (with or without distance) never claims local template priority.
  rig.markLocalN1 = () => { if (dead) return false; nqLocalUser = nqUser; return true; };
  rig.tickN1 = (dt, distance) => {
    if (dead || !(dt > 0) || !Number.isFinite(dt)) return;
    dt = Math.min(dt, 0.25); waveLeft = Math.max(0, waveLeft - dt);
    nqExtrasCtl?.update(dt);
    distance ??= 0;
    lastDistance = distance; nqUser.distance = distance;
    const nextLite = wantLite();
    if (nextLite !== lite && !fallback) { lite = nextLite; rig.ready = request(); }
    syncHelmet();
    if (!root) { if (riding) oldRide(true, rideOptions); else if (seatOpts && seated) oldSit('stool', { seatTop: seatOpts.seatTop, groundY: .86 - seatOpts.seatTop }); return; }
    const useProcedural = fallback || compatibility();
    rig.mesh.visible = useProcedural; root.visible = !useProcedural;
    if (useProcedural && seatOpts && seated && !riding) oldSit('stool', { seatTop: seatOpts.seatTop, groundY: .86 - seatOpts.seatTop });
    const cast = shadow && TIER >= 2 && distance < 18;
    if (cast !== lastShadow) { root.traverse((o) => { if (o.isMesh && o.name !== 'traffic-helmet') o.castShadow = cast; }); lastShadow = cast; }
    ceremonyPose?.restore(); // NQSYNC1: restore before the next mixer/idle layer, including low cadence ticks.
    maleIdlePose?.restore();
    elapsed += dt;
    let alignIdleSoles = false;
    if (elapsed >= n1Interval(distance, TIER)) {
      let next = riding ? 'Idle' : n1Clip({ speed, seated, phone, wave: waveLeft > 0, previous: clip });
      if (transition && !riding && speed < 0.16) {
        if (clip !== transition) change(transition, true);
        if (action && action.time < action.getClip().duration) next = transition;
        else transition = null;
      } else transition = null;
      change(next, next === 'SitDown' || next === 'Stand');
      holdPose?.before();
      mixer.update(elapsed); elapsed = 0; poseRider();
      if (standingMaleIdle(useProcedural)) {
        if (maleIdleRootY === null) alignIdleSoles = true;
        else root.position.y = maleIdleRootY;
      } else {
        maleIdleRootY = null;
        // FBSALUTE: while a remote rig holds attention the ceremony layer below sets the height (cached or solved).
        if (!(ceremonyGroundFor && ceremonyKind === -1 && !useProcedural && !riding && !phone && !held && !hold && rig.emoteId() === -1)) alignSoles();
      }
      poseSeat();
      if (held && !useProcedural) holdPose?.apply(held); else poseHold();
    }
    maleIdlePose?.apply(dt, standingMaleIdle(useProcedural));
    // Ground the planted result. Aligning the unposed source clip first makes
    // its millimetre ankle motion move the otherwise locked feet vertically.
    if (alignIdleSoles) {
      alignSoles();
      // Retain the settled ground height while standing. Toe/ankle skin
      // weights must not turn source-clip sole variation into root motion.
      if (maleIdlePose.influence >= 1) maleIdleRootY = root.position.y;
    }
    poseCeremony(dt, useProcedural); // NQSYNC1: clap only touches the upper body.
    // Attention also uncrosses the female Idle legs; ground that result with the exact existing solver.
    // FBSALUTE: a fully blended attention pose is constant, so a remote crowd standing at attention reuses
    // its solved height (same solver, solved again at least once a second) instead of solving every frame.
    if (ceremonyKind === -1 && ceremonyWeight && !useProcedural) {
      const steady = remoteSoleMatrices && ceremonyWeight === 1 ? ceremonyPose : null;
      if (steady && ceremonyGroundFor === steady && ceremonyGroundScale === rig.group.scale.y && (ceremonyGroundAge += dt) < 1) root.position.y = ceremonyGroundY;
      else { root.position.y = rootBaseY; alignSoles(); ceremonyGroundFor = steady; ceremonyGroundY = root.position.y; ceremonyGroundScale = rig.group.scale.y; ceremonyGroundAge = 0; }
    } else ceremonyGroundFor = null;
    for (const layer of postAnimationLayers) layer(rig, dt); // GESTURE1
  };
  rig.n1Status = () => ({ loaded: !!root, gender, clip, lod: (root ? activeLite : lite) ? 'lite' : 'full', compatibility: compatibility(), loading, fallback, error,
    override: { key: overrideKey, active: liveOverride(), error: overrideError } });
  rig.useN1Fallback = () => {
    if (dead || fallback) return;
    fallback = true; loading = false; token++; requested = '';
    release(); releaseNqSlot(nqUser);
    rig.mesh.visible = true;
  };
  rig.disposeN1 = () => { if (dead) return; dead = true; token++; release(); releaseNqSlot(nqUser); if (nqLocalUser === nqUser) nqLocalUser = null; rig.disposeHelmet(); rig.group.removeFromParent(); rig.mesh.skeleton.dispose();
    rig.mesh.geometry.dispose(); rig.blob.geometry.dispose(); rig.blob.material.dispose(); };
  return rig;
}
