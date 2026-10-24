import { actorMaterial } from './actor_material.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeHumanoid } from './character.js';
import { TIER } from './device.js';
import { n1Clip, n1Interval } from './n1_motion.js';
import { n1AssetURL } from './n1_assets.js';
import { applyClubUniform } from './club_cosmetics.js';

const templates = new Map();
const loader = new GLTFLoader();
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
function loadTemplate(gender, lite) {
  const key = `${gender}/${lite}`;
  if (!templates.has(key)) {
    const promise = Promise.resolve().then(() => loader.loadAsync(n1AssetURL(gender, lite))).then((gltf) => {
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
  let gender = scheme.gender === 'female' ? 'female' : 'male', root = null, mixer = null, clips = [], action = null;
  let clip = 'Idle', speed = 0, seated = false, phone = false, waveLeft = 0, elapsed = 0, dead = false;
  let token = 0, lite = TIER <= 1, activeLite = lite, requested = '', error = null, transition = null, shadow = true, lastShadow = null;
  let clubBadge=null,clubKey='',clubUndo=null,clubGeneration=0;
  async function updateClub(){const generation=++clubGeneration;clubUndo?.();clubUndo=null;if(!clubBadge||!root)return;const target=root,undo=await applyClubUniform(target,clubBadge);if(dead||generation!==clubGeneration||root!==target)undo();else clubUndo=undo;}
  rig.setClubUniform=badge=>{const key=JSON.stringify(badge);if(key===clubKey)return Promise.resolve();clubKey=key;clubBadge=badge;return updateClub().catch(()=>{});};
  // Existing wardrobe meshes and non-Meshy gestures retain their procedural representation.
  // Their bones/props must remain visible until those modes end; default gameplay uses N1.
  const compatibility = () => !!(rig.outfitId() || rig.propId() || (rig.emoteId() && rig.emoteId() !== 1));
  function release() {
    clubGeneration++;clubUndo?.();clubUndo=null;
    if (!root) return;
    mixer.stopAllAction(); mixer.uncacheRoot(root);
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
    const key = `${gender}/${lite}`;
    if (key === requested) return rig.ready;
    requested = key; const mine = ++token, requestedLite = lite;
    try {
      const gltf = await loadTemplate(gender, lite);
      if (dead || mine !== token) return;
      const nextRoot = cloneN1(gltf.scene), nextMixer = new THREE.AnimationMixer(nextRoot);
      release(); root = nextRoot; clips = gltf.animations; mixer = nextMixer; lastShadow = null; activeLite = requestedLite;
      root.name = 'N1_' + gender; rig.group.add(root); rig.mesh.visible = compatibility(); root.visible = !rig.mesh.visible; error = null;
      await updateClub();
      rig.tris = 0;
      root.traverse((o) => { if (o.isMesh) rig.tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; });
      change(n1Clip({ speed, seated, phone, wave: waveLeft > 0 }));
    } catch (e) { if (mine === token && !dead) { error = String(e.message || e); requested = ''; if (!root) rig.mesh.visible = true; } }
  }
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
    if (next !== seated) { transition = next ? 'SitDown' : 'Stand'; elapsed = 0; }
    seated = next; oldSit(on);
  };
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
    let next = n1Clip({ speed, seated, phone, wave: waveLeft > 0, previous: clip });
    if (transition && speed < 0.16) {
      if (clip !== transition) change(transition, true);
      if (action && action.time < action.getClip().duration) next = transition;
      else transition = null;
    } else transition = null;
    change(next, next === 'SitDown' || next === 'Stand');
    mixer.update(elapsed); elapsed = 0;
  };
  rig.n1Status = () => ({ loaded: !!root, gender, clip, lod: (root ? activeLite : lite) ? 'lite' : 'full', compatibility: compatibility(), error });
  rig.disposeN1 = () => { dead = true; token++; release(); rig.group.removeFromParent(); rig.mesh.skeleton.dispose();
    rig.mesh.geometry.dispose(); rig.blob.geometry.dispose(); rig.blob.material.dispose(); };
  return rig;
}
