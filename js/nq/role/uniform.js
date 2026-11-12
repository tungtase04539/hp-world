import * as THREE from 'three';
import UNIFORM from '../../../content/nq/uniform.json' with {type: 'json'};
import {contentTable, contentText} from '../../shared/ui_text.js';
import {uniformBadgeCanvas} from '../tex/uniform_badge.js';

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
export function applyNqUniform(root, {texture, colors = T.colors}) {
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
` + shader.fragmentShader;
          shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
vec2 nqUniformCloth = smoothstep(vec2(0.05), vec2(0.35), nqUniformMask);
diffuseColor.rgb = mix(diffuseColor.rgb, nqUniformLowerColor, nqUniformCloth.y);
diffuseColor.rgb = mix(diffuseColor.rgb, nqUniformShirt, nqUniformCloth.x);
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

export function createNqUniform({rig, getRole, getPlayer, inSchool, storage, makeCanvas, getClubBadge, initialClubBadge}) {
  const key = 'hp3d.nq.uniform.v1', entries = new Map();
  let on = true, dead = false, texture = null, elapsed = 0;
  let club = null, observedClub = false, rememberedBadge, clubSource = 'none';
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch {} }
  try { const saved = JSON.parse(storage?.getItem(key) ?? 'null'); if (typeof saved?.on === 'boolean') on = saved.on; } catch {}
  function eligible() {
    const role = getRole();
    if (!on || (role !== 'student' && role !== 'alumni')) return false;
    const player = getPlayer();
    return !!player && !player.mounted && inSchool(player.x, player.z);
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
      const undo = applyNqUniform({traverse: visit => visit(mesh)}, {texture, colors: T.colors});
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
    if (!club || rig.setClubUniform !== club.wrapper) return;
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
  function remove() {
    for (const entry of entries.values()) entry.undo();
    entries.clear();
    texture?.dispose(); texture = null;
    if (club?.suspended) {
      club.suspended = false;
      if (rig.setClubUniform === club.wrapper) Promise.resolve(club.original.call(rig, restoredClubBadge())).catch(() => {});
    }
  }
  function dress() {
    if (!texture) {
      try {
        suspendClub();
        texture = new THREE.CanvasTexture(uniformBadgeCanvas(contentText(T, 'badge', 'vi'), {makeCanvas}));
        texture.colorSpace = THREE.SRGBColorSpace;
        sync();
      } catch (error) { remove(); throw error; }
    } else sync();
  }
  return {
    tick(dt) {
      if (dead || !Number.isFinite(dt) || dt <= 0) return;
      elapsed += dt;
      if (elapsed < .25) return;
      elapsed = 0;
      if (eligible()) dress(); else remove();
    },
    wear() { if (!dead && eligible()) dress(); },
    remove,
    isWorn: () => texture !== null,
    setPreference(value) {
      if (dead) return;
      on = !!value;
      try { storage?.setItem(key, JSON.stringify({on})); } catch {}
      if (!on) remove();
    },
    preference: () => on,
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
        if (club && rig.setClubUniform === club.wrapper) {
          if (club.descriptor) Object.defineProperty(rig, 'setClubUniform', club.descriptor);
          else delete rig.setClubUniform;
        }
      }
    },
  };
}
