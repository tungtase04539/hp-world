import { actorMaterial } from './actor_material.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHumanoid } from './character.js';
import { TIER } from './device.js';
import { n1Clip, n1Interval } from './n1_motion.js';
import { outfitById } from './shared/roleplay.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { n1AssetURL, n2AssetURL, loadN1Asset } from './n1_assets.js';
import { applyClubUniform } from './club_cosmetics.js';

const templates = new Map();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const soleVertices = new WeakMap();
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
function skinGL1(m, bones) {
  const size = Math.max(4, Math.ceil(Math.sqrt(bones * 4) / 4) * 4);
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', `
    #ifdef USE_SKINNING
    uniform mat4 bindMatrix; uniform mat4 bindMatrixInverse;
    uniform highp sampler2D boneTexture;
    mat4 getBoneMatrix(const in float i) {
      float j=i*4.0, x=mod(j,${size}.0), y=(floor(j/${size}.0)+0.5)/${size}.0;
      return mat4(texture2D(boneTexture,vec2((x+0.5)/${size}.0,y)),texture2D(boneTexture,vec2((x+1.5)/${size}.0,y)),
        texture2D(boneTexture,vec2((x+2.5)/${size}.0,y)),texture2D(boneTexture,vec2((x+3.5)/${size}.0,y)));
    }
    #endif`); };
  m.customProgramCacheKey = () => `n1-skin-${size}`;
  return m;
}
function loadTemplate(gender, lite, costume = null) {
  const key = `${gender}/${lite}/${costume ?? "base"}`;
  if (!templates.has(key)) {
    const promise = Promise.resolve().then(() => loadN1Asset(loader, costume ? n2AssetURL(costume, gender, lite) : n1AssetURL(gender, lite))).then((gltf) => {
      const mats = new Map();
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const bones = o.skeleton?.bones.length || 24;
        const convert = (m) => {
          if (mats.has(m)) return mats.get(m);
          const out = TIER <= 1 ? new THREE.MeshLambertMaterial({ color: m.color, map: m.map,
            alphaTest: m.alphaTest, side: m.side, transparent: m.transparent, depthWrite: m.depthWrite }) : m;
          actorMaterial(out);
          skinGL1(out, bones); mats.set(m, out); return out;
        };
        o.material = Array.isArray(o.material) ? o.material.map(convert) : convert(o.material);
        o.customDepthMaterial = skinGL1(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), bones);
        o.receiveShadow = TIER >= 2;
      });
      return gltf;
    });
    templates.set(key, promise);
    // Failed loads can be retried by another actor or an explicit appearance change.
    promise.catch(() => { if (templates.get(key) === promise) templates.delete(key); });
  }
  return templates.get(key);
}
export function makeN1Player(scheme = {}) {
  const rig = makeHumanoid(scheme), oldAnimate = rig.animate.bind(rig), oldSit = rig.sit.bind(rig);
  const oldPlay = rig.playEmote.bind(rig), oldStop = rig.stopEmote.bind(rig);
  let costume = null;
  const oldOutfit = rig.setOutfit.bind(rig);
  let gender = scheme.gender === 'female' ? 'female' : 'male', root = null, mixer = null, clips = [], action = null;
  let clip = 'Idle', speed = 0, seated = false, riding = false, phone = false, waveLeft = 0, elapsed = 0, dead = false;
  let token = 0, lite = TIER <= 1, activeLite = lite, requested = '', error = null, transition = null, shadow = true, lastShadow = null;
  let riderArms = null, riderLegs = null, riderHips = null, rootBaseY = 0;
  const solePoint = new THREE.Vector3();
  function alignSoles() {
    if (!root || riding || seated || compatibility()) return;
    root.updateMatrixWorld(true);
    let lowest = Infinity;
    root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const p = o.geometry.attributes.position;
      for (const i of soleSamples(o.geometry)) {
        solePoint.fromBufferAttribute(p, i);
        o.applyBoneTransform(i, solePoint);
        o.localToWorld(solePoint);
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
    const from = elbow.sub(shoulder).normalize(), to = point.clone().sub(shoulder).normalize();
    if (from.lengthSq() < 0.5 || to.lengthSq() < 0.5) return;
    turn.setFromUnitVectors(from, to);
    bone.parent.getWorldQuaternion(parentQ);
    localTurn.copy(parentQ).invert().multiply(turn).multiply(parentQ);
    bone.quaternion.premultiply(localTurn);
    bone.updateMatrixWorld(true);
  }
  function poseRider() {
    if (!root) return;
    root.position.y = rootBaseY;
    if (!riding || !riderHips) return;
    rig.group.updateMatrixWorld(true);
    root.updateMatrixWorld(true);
    riderHips.getWorldPosition(shoulder);
    rig.group.localToWorld(target.set(0, 1.02, -0.15));
    root.position.y += target.y - shoulder.y;
    root.updateMatrixWorld(true);
    const solve = (chains, point, bendDir) => {
      if (!chains) return;
      for (const [arm, fore, palm, side] of chains) {
        arm.getWorldPosition(shoulder); fore.getWorldPosition(elbow); palm.getWorldPosition(hand);
        rig.group.localToWorld(target.set(side * point[0], point[1], point[2]));
        const a = shoulder.distanceTo(elbow), b = elbow.distanceTo(hand);
        axis.copy(target).sub(shoulder);
        const d = Math.max(0.01, Math.min(axis.length(), a + b - 0.005)); axis.normalize();
        const along = (a * a - b * b + d * d) / (2 * d);
        const high = Math.sqrt(Math.max(0, a * a - along * along));
        rig.group.getWorldQuaternion(parentQ);
        bend.set(side * bendDir[0], bendDir[1], bendDir[2]).applyQuaternion(parentQ).addScaledVector(axis, -bend.dot(axis)).normalize();
        const wantedElbow = shoulder.clone().addScaledVector(axis, along).addScaledVector(bend, high);
        aim(arm, fore, wantedElbow);
        aim(fore, palm, target);
      }
    }
    solve(riderArms, [0.31, 1.28, 0.43], [1, -0.45, 0]);
    solve(riderLegs, [0.12, 0.54, 0.21], [0.1, 0, 1]);
  }
  let clubBadge=null,clubKey='',clubUndo=null,clubGeneration=0;
  async function updateClub(){const generation=++clubGeneration;clubUndo?.();clubUndo=null;if(!clubBadge||!root)return;const target=root,undo=await applyClubUniform(target,clubBadge);if(dead||generation!==clubGeneration||root!==target)undo();else clubUndo=undo;}
  rig.setClubUniform=badge=>{const key=JSON.stringify(badge);if(key===clubKey)return Promise.resolve();clubKey=key;clubBadge=badge;return updateClub().catch(()=>{});};
  // Existing wardrobe meshes and non-Meshy gestures retain their procedural representation.
  // Their bones/props must remain visible until those modes end; default gameplay uses N1.
  const compatibility = () => !!((rig.outfitId() && !costume) || rig.propId() || (rig.emoteId() && rig.emoteId() !== 1));
  function release() {
    clubGeneration++;clubUndo?.();clubUndo=null;
    if (!root) return;
    mixer.stopAllAction(); mixer.uncacheRoot(root); riderArms = riderLegs = riderHips = null;
    root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); });
    root.removeFromParent(); root = null; mixer = null; action = null;
  }
  function change(next, once = false) {
    if (!mixer || (clip === next && action)) return;
    const c = THREE.AnimationClip.findByName(clips, next);
    if (!c) return;
    const a = mixer.clipAction(c); a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, once ? 1 : Infinity); a.clampWhenFinished = once;
    a.play();
    if (action && action !== a) action.fadeOut(0.22);
    a.fadeIn(0.22); action = a; clip = next;
  }
  async function request() {
    const key = `${gender}/${lite}/${costume ?? "base"}`;
    if (key === requested) return rig.ready;
    requested = key; const mine = ++token, requestedLite = lite;
    try {
      const gltf = await loadTemplate(gender, lite, costume);
      if (dead || mine !== token) return;
      const nextRoot = cloneN1(gltf.scene), nextMixer = new THREE.AnimationMixer(nextRoot);
      release(); root = nextRoot; clips = gltf.animations; mixer = nextMixer; lastShadow = null; activeLite = requestedLite;
      root.name = 'N1_' + gender; rig.group.add(root); rig.mesh.visible = compatibility(); root.visible = !rig.mesh.visible; error = null;
      rootBaseY = root.position.y;
      riderHips = root.getObjectByName('Hips');
      riderArms = ['Left', 'Right'].map((s, i) => [root.getObjectByName(s + 'Arm'), root.getObjectByName(s + 'ForeArm'), root.getObjectByName(s + 'Hand'), i ? 1 : -1]);
      if (riderArms.some(pair => pair.some(b => !b))) riderArms = null;
      riderLegs = ['Left', 'Right'].map((s, i) => [root.getObjectByName(s + 'UpLeg'), root.getObjectByName(s + 'Leg'), root.getObjectByName(s + 'Foot'), i ? 1 : -1]);
      if (riderLegs.some(pair => pair.some(b => !b))) riderLegs = null;
      await updateClub();
      rig.tris = 0;
      root.traverse((o) => { if (o.isMesh) rig.tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; });
      change(riding ? 'Idle' : n1Clip({ speed, seated, phone, wave: waveLeft > 0 }));
    } catch (e) { if (mine === token && !dead) { error = String(e.message || e); requested = ''; if (!root) rig.mesh.visible = true; } }
  }
  rig.setOutfit = id => {
    if (rig.outfitId() === id) return true;
    if (!oldOutfit(id)) return false;
    costume = outfitById(id)?.n2 ?? null;
    rig.ready = request(); return true;
  };
  rig.ready = request();
  Object.defineProperty(rig, 'n1Ready', { get: () => !!root });
  Object.defineProperty(rig, 'gender', { get: () => gender });
  rig.setGender = (value) => {
    if (value !== 'male' && value !== 'female') return false;
    gender = value; rig.ready = request(); return true;
  };
  rig.animate = (dt, ratio, time, ms) => {
    speed = Number.isFinite(ms) ? Math.max(0, ms) : Number.isFinite(ratio) ? Math.max(0, ratio) * 4 : 0;
    if (!root || compatibility()) oldAnimate(dt, ratio, time, ms);
  };
  rig.sit = (on) => {
    const next = !!on;
    if (next !== seated) { transition = next ? (riding ? null : 'SitDown') : 'Stand'; elapsed = 0; }
    seated = next; oldSit(on);
  };
  rig.ride = (on) => { riding = !!on; poseRider(); };
  rig.setPhone = (on) => { phone = !!on; };
  rig.setN1Shadow = (on) => { shadow = !!on; };
  rig.playEmote = (id) => { const ok = oldPlay(id); if (ok && id === 1) waveLeft = 2; return ok; };
  rig.stopEmote = () => { waveLeft = 0; oldStop(); };
  rig.tickN1 = (dt, distance = 0) => {
    if (dead || !(dt > 0) || !Number.isFinite(dt)) return;
    dt = Math.min(dt, 0.25); waveLeft = Math.max(0, waveLeft - dt);
    const wantLite = TIER <= 1 || distance > (lite ? 22 : 30);
    if (wantLite !== lite) { lite = wantLite; rig.ready = request(); }
    if (!root) return;
    rig.mesh.visible = compatibility(); root.visible = !rig.mesh.visible;
    const cast = shadow && TIER >= 2 && distance < 18;
    if (cast !== lastShadow) { root.traverse((o) => { if (o.isMesh) o.castShadow = cast; }); lastShadow = cast; }
    elapsed += dt;
    if (elapsed < n1Interval(distance, TIER)) return;
    let next = riding ? 'Idle' : n1Clip({ speed, seated, phone, wave: waveLeft > 0, previous: clip });
    if (transition && speed < 0.16) {
      if (clip !== transition) change(transition, true);
      if (action && action.time < action.getClip().duration) next = transition;
      else transition = null;
    } else transition = null;
    change(next, next === 'SitDown' || next === 'Stand');
    mixer.update(elapsed); elapsed = 0; poseRider(); alignSoles();
  };
  rig.n1Status = () => ({ loaded: !!root, gender, clip, lod: (root ? activeLite : lite) ? 'lite' : 'full', compatibility: compatibility(), error });
  rig.disposeN1 = () => { dead = true; token++; release(); rig.group.removeFromParent(); rig.mesh.skeleton.dispose();
    rig.mesh.geometry.dispose(); rig.blob.geometry.dispose(); rig.blob.material.dispose(); };
  return rig;
}
