import * as THREE from 'three';
import UNIFORM from '../../../content/nq/uniform.json' with {type: 'json'};
import {contentTable, contentText} from '../../shared/ui_text.js';
import {uniformBadgeCanvas} from '../tex/uniform_badge.js';
import {NQ_LOOK_STORAGE} from '../../shared/nq_looks.js';
import {NQ_WEAR_LOOKS, effectiveLook, costumeKey, nqLookExtras, registerOutfitControl} from './outfit.js';

const T = contentTable(UNIFORM, 'content/nq/uniform.json');

function boneClass(bone) {
  const name = bone.name.split(/[:|/]/).pop();
  if (/hand|finger|thumb|neck|head|foot|feet|toe|wrist/i.test(name)) return 0;
  if (/spine|chest|shoulder|forearm|^(torso|arm[LR]|fore[LR]|(left|right)?arm)$/i.test(name)) return 1;
  if (/hips|upleg|^(leg[LR]|shin[LR]|(left|right)?leg)$/i.test(name)) return 2;
  return 0;
}

function holdsReplacement(row) {
  return row.mesh.material === row.replacement && (!Array.isArray(row.replacement) ||
    (row.replacement.length === row.clones.length && row.replacement.every((material, i) => material === row.clones[i])));
}

function restore(row) {
  if (row.mesh.material !== row.replacement) return;
  // An array slot may have acquired a different owner since wear(). Preserve it.
  row.mesh.material = holdsReplacement(row) ? row.original :
    row.replacement.map((material, i) => material === row.clones[i] ? row.original[i] : material);
}

// Geometry, attributes, UVs and skeletons remain caller-owned and untouched.
export function applyNqUniform(root, {texture, colors = T.colors, graduation = false}) {
  const rows = [], skipped = [];
  let disposed = false;
  root.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const bones = mesh.skeleton?.bones || [], geometry = mesh.geometry;
    const skip = reason => skipped.push({mesh: mesh.name, reason, bones: bones.length});
    if (bones.length > 64) { skip('bone-limit'); return; }
    if (!bones.length || !geometry.getAttribute('skinIndex') || !geometry.getAttribute('skinWeight') || !geometry.getAttribute('position')) { skip('missing-skin'); return; }
    const original = mesh.material, bases = Array.isArray(original) ? original : [original];
    // The controller suspends the club first. Direct callers must do the same.
    if (bases.some(base => /-club-v2|-nq-uniform-v1/.test(base.customProgramCacheKey?.() || ''))) { skip('existing-uniform'); return; }
    const box = new THREE.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
    const height = box.max.y - box.min.y;
    if (!(height > .1)) { skip('empty-bounds'); return; }
    const upper = new Float32Array(bones.map(bone => boneClass(bone) === 1 ? 1 : 0));
    const lower = new Float32Array(bones.map(bone => boneClass(bone) === 2 ? 1 : 0));
    const centerX = (box.min.x + box.max.x) / 2, centerZ = (box.min.z + box.max.z) / 2;
    const shirt = new THREE.Color(colors.shirt), trousers = new THREE.Color(colors.lower);
    const chest = new THREE.Vector4(centerX + .015 * height, box.min.y + .68 * height, .10 * height, .0375 * height);
    // Route M: a shallow burgundy graduation stole across the shoulders and back.
    const shoulder = new THREE.Vector4(centerX, box.min.y + .79 * height, .13 * height, .055 * height);
    const shoulderColor = new THREE.Color('#7a1e2a');
    const clones = [];
    try {
      for (const base of bases) {
        const material = base.clone(), before = base.onBeforeCompile, key = base.customProgramCacheKey?.() || '';
        clones.push(material);
        material.onBeforeCompile = function(shader, renderer) {
          before?.call(this, shader, renderer);
          Object.assign(shader.uniforms, {
            nqUniformUpper: {value: upper}, nqUniformLower: {value: lower},
            nqUniformShirt: {value: shirt}, nqUniformLowerColor: {value: trousers},
            nqUniformBadge: {value: texture}, nqUniformChest: {value: chest}, nqUniformFrontZ: {value: centerZ},
            nqUniformGraduation: {value: graduation ? 1 : 0}, nqUniformShoulder: {value: shoulder}, nqUniformShoulderColor: {value: shoulderColor},
          });
          // Fixed GLSL capacity shares programs between rigs. The uploaded arrays
          // contain exactly bones.length entries; skin indices stay in that range.
          shader.vertexShader = `varying vec2 nqUniformMask;
varying vec3 nqUniformBind;
varying float nqUniformFront;
#ifdef USE_SKINNING
uniform float nqUniformUpper[64];
uniform float nqUniformLower[64];
#endif
` + shader.vertexShader;
          shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
nqUniformBind = position;
nqUniformFront = normal.z;
nqUniformMask = vec2(0.0);
#ifdef USE_SKINNING
nqUniformMask.x = dot(skinWeight, vec4(nqUniformUpper[int(skinIndex.x)], nqUniformUpper[int(skinIndex.y)], nqUniformUpper[int(skinIndex.z)], nqUniformUpper[int(skinIndex.w)]));
nqUniformMask.y = dot(skinWeight, vec4(nqUniformLower[int(skinIndex.x)], nqUniformLower[int(skinIndex.y)], nqUniformLower[int(skinIndex.z)], nqUniformLower[int(skinIndex.w)]));
#endif`);
          shader.fragmentShader = `varying vec2 nqUniformMask;
varying vec3 nqUniformBind;
varying float nqUniformFront;
uniform vec3 nqUniformShirt;
uniform vec3 nqUniformLowerColor;
uniform sampler2D nqUniformBadge;
uniform vec4 nqUniformChest;
uniform float nqUniformFrontZ;
uniform float nqUniformGraduation;
uniform vec4 nqUniformShoulder;
uniform vec3 nqUniformShoulderColor;
` + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
vec2 nqUniformCloth = smoothstep(vec2(0.05), vec2(0.35), nqUniformMask);
diffuseColor.rgb = mix(diffuseColor.rgb, nqUniformLowerColor, nqUniformCloth.y);
diffuseColor.rgb = mix(diffuseColor.rgb, nqUniformShirt, nqUniformCloth.x);
float nqUniformFeather = nqUniformShoulder.w * 0.30;
float nqUniformStoleX = 1.0 - smoothstep(nqUniformShoulder.z - nqUniformFeather, nqUniformShoulder.z, abs(nqUniformBind.x - nqUniformShoulder.x));
float nqUniformStoleY = smoothstep(0.0, nqUniformFeather, nqUniformBind.y - nqUniformShoulder.y) * (1.0 - smoothstep(nqUniformShoulder.w - nqUniformFeather, nqUniformShoulder.w, nqUniformBind.y - nqUniformShoulder.y));
diffuseColor.rgb = mix(diffuseColor.rgb, nqUniformShoulderColor, nqUniformGraduation * nqUniformCloth.x * nqUniformStoleX * nqUniformStoleY);
vec2 nqUniformUV = (nqUniformBind.xy - nqUniformChest.xy) / nqUniformChest.zw;
if (nqUniformCloth.x > 0.5 && nqUniformFront > 0.25 && nqUniformBind.z > nqUniformFrontZ && all(greaterThanEqual(nqUniformUV, vec2(0.0))) && all(lessThanEqual(nqUniformUV, vec2(1.0)))) {
  vec4 nqUniformPatch = texture2D(nqUniformBadge, nqUniformUV);
  diffuseColor.rgb = mix(diffuseColor.rgb, nqUniformPatch.rgb, nqUniformPatch.a);
}`);
        };
        material.customProgramCacheKey = () => key + '-nq-uniform-v1';
      }
    } catch (error) {
      clones.forEach(material => material.dispose());
      // Roll back meshes already converted if a caller's clone/hook setup fails.
      rows.forEach(row => { restore(row); row.clones.forEach(material => material.dispose()); });
      throw error;
    }
    const replacement = Array.isArray(original) ? clones.slice() : clones[0];
    mesh.material = replacement;
    rows.push({mesh, original, replacement, clones});
  });
  function undo() {
    if (disposed) return;
    disposed = true;
    for (const row of rows) {
      restore(row);
      row.clones.forEach(material => material.dispose());
    }
  }
  undo.stats = () => ({materials: disposed ? 0 : rows.reduce((sum, row) => sum + row.clones.length, 0), skipped: skipped.slice()});
  undo.matches = () => rows.every(holdsReplacement);
  return undo;
}

export function createNqUniform({rig, getRole, getPlayer, inSchool, storage, makeCanvas, getClubBadge, initialClubBadge,
  getGender = () => rig.gender === 'female' ? 'female' : 'male'}) {
  const entries = new Map(), failed = new Set(), subscribers = new Set();
  let on = true, dead = false, texture = null, elapsed = 0;
  let savedLook = null, chosen = false, mode = 'none', ownedOverride = false, requestedKey = null;
  let wornLook = null, wornGender = null, shaderLook = null, shaderGender = null;
  let settleTicks = 0, settledReady = false, readyRequest;
  let snapshot;
  let club = null, observedClub = false, rememberedBadge, clubSource = 'none';
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch {} }
  try {
    const saved = JSON.parse(storage?.getItem(NQ_LOOK_STORAGE) ?? 'null');
    if (typeof saved?.on === 'boolean') on = saved.on;
    if (NQ_WEAR_LOOKS.includes(saved?.look)) { savedLook = saved.look; chosen = true; }
  } catch {}
  function look() { return effectiveLook(savedLook, getRole(), getGender()); }
  function persist() {
    try { storage?.setItem(NQ_LOOK_STORAGE, JSON.stringify(chosen ? {on, look: look() ?? savedLook} : {on})); } catch {}
  }
  function publish(token, gender) {
    const worn = mode !== 'none', netLook = worn ? token : 'none';
    const key = worn ? costumeKey(token, gender) : null;
    const extras = nqLookExtras(netLook, gender), bow = token === 'hs_bow';
    if (snapshot && snapshot.on === on && snapshot.look === token && snapshot.netLook === netLook &&
      snapshot.mode === mode && snapshot.key === key && snapshot.gender === gender && snapshot.extras === extras && snapshot.bow === bow) return;
    snapshot = Object.freeze({on, look: token, netLook, mode, key, gender, extras, bow});
    for (const fn of subscribers) fn(snapshot);
  }
  function sync() {
    const meshes = new Set();
    rig.group.traverse(mesh => { if (mesh.isSkinnedMesh) meshes.add(mesh); });
    for (const [mesh, entry] of entries) {
      if (!meshes.has(mesh) || mesh.geometry !== entry.geometry || mesh.skeleton !== entry.skeleton || mesh.material !== entry.material || !entry.undo.matches()) {
        entry.undo(); entries.delete(mesh);
      }
    }
    for (const mesh of meshes) {
      if (entries.has(mesh)) continue;
      // Each row owns one mesh, even when a caller nests skinned meshes.
      const row = T.looks[shaderLook === 'hs_bow' ? 'hs' : shaderLook];
      const colors = row.colors || (shaderGender === 'female' ? row.colors_f : row.colors_m);
      const undo = applyNqUniform({traverse: visit => visit(mesh)}, {texture, colors, graduation: shaderLook === 'cn'});
      entries.set(mesh, {geometry: mesh.geometry, skeleton: mesh.skeleton, material: mesh.material, undo});
    }
  }
  function observeClub() {
    if (typeof rig.setClubUniform !== 'function') return;
    const original = rig.setClubUniform, descriptor = Object.getOwnPropertyDescriptor(rig, 'setClubUniform');
    const wrapper = function(...args) {
      observedClub = true; rememberedBadge = args[0]; clubSource = 'observed';
      if (!club.suspended) return original.apply(this, args);
      const pending = original.call(rig, null);
      if (texture) sync();
      return Promise.resolve(pending).then(() => { if (!dead && texture && club?.wrapper === wrapper) sync(); });
    };
    club = {original, descriptor, wrapper, suspended: false};
    Object.defineProperty(rig, 'setClubUniform', descriptor && 'value' in descriptor ? {...descriptor, value: wrapper} :
      {value: wrapper, writable: true, configurable: true, enumerable: descriptor?.enumerable ?? true});
  }
  // Observe club sync before the first wear and keep observing between wears.
  observeClub();
  function suspendClub() {
    if (!club || club.suspended || rig.setClubUniform !== club.wrapper) return;
    club.suspended = true;
    // The shipped setter undoes the old look synchronously, before returning.
    Promise.resolve(club.original.call(rig, null)).then(() => { if (!dead && texture && club?.suspended) sync(); }).catch(() => {});
  }
  function restoredClubBadge() {
    // A caller's explicit null is authoritative; our suspension calls bypass the observer.
    if (observedClub) { clubSource = 'observed'; return rememberedBadge; }
    if (typeof getClubBadge === 'function') {
      const badge = getClubBadge();
      if (badge !== undefined) { clubSource = 'getter'; return badge; }
    }
    if (initialClubBadge !== undefined) { clubSource = 'initial'; return initialClubBadge; }
    clubSource = 'none'; return null;
  }
  function clearShader() {
    for (const entry of entries.values()) entry.undo();
    entries.clear();
    texture?.dispose(); texture = null;
    shaderLook = shaderGender = null;
  }
  function clearOverride() {
    if (ownedOverride) {
      ownedOverride = false;
      rig.setCostumeOverride(null);
    }
    requestedKey = null; settledReady = false; settleTicks = 0;
  }
  function unwear() {
    clearOverride();
    clearShader();
    if (club?.suspended) {
      club.suspended = false;
      if (rig.setClubUniform === club.wrapper) Promise.resolve(club.original.call(rig, restoredClubBadge())).catch(() => {});
    }
    if (wornLook !== null) rig.setNqExtras?.(nqLookExtras('none', wornGender));
    wornLook = wornGender = null;
    mode = 'none';
  }
  function remove() {
    unwear();
    publish(look(), getGender());
  }
  function shader(token, gender) {
    if (texture && (shaderLook !== token || shaderGender !== gender)) clearShader();
    if (!texture) {
      try {
        suspendClub();
        shaderLook = token; shaderGender = gender;
        texture = gender === 'female' && (token === 'hs' || token === 'hs_bow')
          ? new THREE.CanvasTexture(uniformBadgeCanvas(contentText(T, 'badge', 'vi'), {makeCanvas}))
          : new THREE.DataTexture(new Uint8Array(4), 1, 1);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.needsUpdate = true;
        sync();
      } catch (error) { remove(); throw error; }
    } else sync();
    mode = 'shader';
  }
  function dress(token, gender, sampled) {
    const previousMode = mode;
    const key = costumeKey(token, gender);
    if (typeof rig.setCostumeOverride === 'function' && !rig.n1Fallback && !failed.has(key)) {
      suspendClub();
      if (requestedKey !== key) {
        clearShader();
        requestedKey = key; ownedOverride = true; settleTicks = 0; settledReady = false;
        if (rig.setCostumeOverride(key) === false) failed.add(key);
        readyRequest = rig.ready;
      }
      if (gender !== wornGender || readyRequest !== rig.ready) {
        settledReady = false; settleTicks = 0; readyRequest = rig.ready;
      }
      // D1's status allocates a diagnostic object. Read it during transitions only;
      // its readiness flags and request identity make the settled path allocation-free.
      if (!failed.has(key) && (!settledReady || !rig.n1SelectedReady || rig.n1Loading)) {
        const status = rig.n1Status?.();
        if (status?.override?.key === key && status.override.error) failed.add(key);
        else if (status?.loading ?? rig.n1Loading) { settleTicks = 0; settledReady = false; }
        else if (rig.n1SelectedReady) { settleTicks = 0; settledReady = true; }
        else if (sampled && ++settleTicks >= 2) failed.add(key);
      }
      if (!failed.has(key)) mode = 'costume';
      else { clearOverride(); shader(token, gender); }
    } else {
      clearOverride();
      shader(token, gender);
    }
    if (token !== wornLook || gender !== wornGender || mode !== previousMode) {
      // D1 owns factory attachment and reattachment after asynchronous body loads.
      // Reapply extras (including the graduation cap) after releasing an override.
      rig.setNqExtras?.(nqLookExtras(token, gender));
      wornLook = token; wornGender = gender;
    }
  }
  function wear(sampled = false) {
    if (dead) return;
    const role = getRole(), gender = getGender(), token = effectiveLook(savedLook, role, gender);
    if (on && token !== null && getPlayer()) dress(token, gender, sampled);
    else unwear();
    publish(token, gender);
  }
  const control = {
    tick(dt) {
      if (dead || !Number.isFinite(dt) || dt <= 0) return;
      elapsed += dt;
      if (elapsed < .25) return;
      elapsed = 0;
      wear(true);
    },
    wear() { wear(); },
    remove,
    isWorn: () => mode !== 'none',
    setPreference(value) {
      if (dead) return;
      on = !!value;
      persist();
      if (!on) remove(); else publish(look(), getGender());
    },
    preference: () => on,
    look,
    setLook(value) {
      if (dead || !NQ_WEAR_LOOKS.includes(value)) return;
      savedLook = value; chosen = true; on = true;
      persist(); wear();
    },
    setBow(value) {
      const token = look();
      if (dead || getGender() !== 'female' || (token !== 'hs' && token !== 'hs_bow')) return;
      savedLook = value ? 'hs_bow' : 'hs'; chosen = true;
      persist(); wear();
    },
    state: () => snapshot,
    subscribe(fn) {
      if (dead || typeof fn !== 'function') return () => {};
      subscribers.add(fn);
      return () => subscribers.delete(fn);
    },
    stats() {
      const rows = [...entries.values()].map(entry => entry.undo.stats());
      const skipped = rows.flatMap(row => row.skipped);
      return {materials: rows.reduce((sum, row) => sum + row.materials, 0), textures: texture ? 1 : 0, clubSource, ...(skipped.length ? {skipped} : {})};
    },
    dispose() {
      if (dead) return;
      dead = true;
      try { remove(); }
      finally {
        unregister(); subscribers.clear();
        if (club && rig.setClubUniform === club.wrapper) {
          if (club.descriptor) Object.defineProperty(rig, 'setClubUniform', club.descriptor);
          else delete rig.setClubUniform;
        }
      }
    },
  };
  publish(look(), getGender());
  const unregister = registerOutfitControl(control);
  return control;
}
