import { nqLookExtras, readSavedNqLook } from '../../shared/nq_looks.js';

export const HIP_CLEAR = .13;
// A2 Apple GPU: probe3 / probe-male, pinned D1 cong_so stand-ins, T1.
// 13 cm clears their soles within 4 cm of the floor at classroom seat height.
// Live rigs replace these per (gender, override) after Sit has settled.
export const SIT_HIPS = Object.freeze({
  male: Object.freeze({ x: .176997, y: .604033, z: -.346197 }),
  female: Object.freeze({ x: .193656, y: .687588, z: -.584910 })
});
const seatHips = new Map();
const soleVertices = new WeakMap();
const nqMarker = /-nq-uniform-v1/;

function soleSamples(geometry) {
  let indices = soleVertices.get(geometry);
  if (indices) return indices;
  const positions = geometry.attributes?.position;
  if (!positions) return [];
  let bottom = Infinity;
  for (let i = 0; i < positions.count; i++) bottom = Math.min(bottom, positions.getY(i));
  indices = [];
  for (let i = 0; i < positions.count; i++) if (positions.getY(i) <= bottom + .08) indices.push(i);
  soleVertices.set(geometry, indices); return indices;
}

export async function waitIndoorReady(actor, timeoutMs = 3000) {
  let timer;
  try {
    await Promise.race([actor.rig.ready, new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('nq_actor_ready_timeout')), timeoutMs);
    })]);
    if (!actor.rig.n1Status().loaded) throw Error('nq_actor_not_loaded');
    actor.syncLook(); return actor;
  } catch (error) { actor.dispose(); throw error; }
  finally { clearTimeout(timer); }
}

// Only N1 owns its template geometry/materials. This adapter owns its shader
// undo and badge texture; it never traverses the rig to dispose shared assets.
export function createIndoorActor({ source, makeN1Player, applyUniform, makeTexture, lookState, THREE }) {
  let gender = source.gender, override = source.costumeOverride(), outfit = source.outfitId();
  const rig = makeN1Player({ gender, costumeOverride: override });
  rig.setOutfit(outfit);
  const group = rig.group, point = new THREE.Vector3(), sole = new THREE.Vector3(), lastHips = new THREE.Vector3(), shift = new THREE.Vector3();
  let hasLastHips = false;
  let dead = false, marker = false, look, extraGender, colors, badge;
  let uniformRoot = null, undo = null, texture = null, hipsRoot = null, hips = null;
  let seated = false, settled = 0, measured = false, riseBlendLeft = 0, hip = SIT_HIPS[gender] ?? SIT_HIPS.male;
  let saved, savedRaw;
  const readLook = typeof lookState === 'function' ? lookState : () => {
    let raw = null;
    try { raw = globalThis.localStorage?.getItem('hp3d.nq.uniform.v1') ?? null; } catch {}
    if (!saved || raw !== savedRaw) { saved = readSavedNqLook(); savedRaw = raw; }
    return saved;
  };
  const visitSource = mesh => {
    if (marker || !mesh.isSkinnedMesh) return;
    const materials = mesh.material;
    if (Array.isArray(materials)) {
      for (let i = 0; i < materials.length; i++) if (nqMarker.test(materials[i]?.customProgramCacheKey?.() ?? '')) { marker = true; break; }
    } else if (nqMarker.test(materials?.customProgramCacheKey?.() ?? '')) marker = true;
  };
  const root = () => group.getObjectByName(gender === 'female' ? 'N1_female' : 'N1_male');
  function liveHips() {
    const rigRoot = root();
    if (hipsRoot !== rigRoot) { hipsRoot = rigRoot; hips = rigRoot?.getObjectByName('Hips'); }
    if (!hips) return null;
    group.updateMatrixWorld(true);
    return group.worldToLocal(hips.getWorldPosition(point));
  }
  function rememberHips() {
    group.updateMatrixWorld(true);
    if (hips) { hips.getWorldPosition(lastHips); hasLastHips = true; }
  }
  function clearFloor(floorY) {
    group.updateMatrixWorld(true);
    let minSoleY = Infinity;
    root()?.traverse(mesh => {
      if (!mesh.isSkinnedMesh || mesh.userData.n2OriginalGeometry || !mesh.geometry?.attributes?.position) return;
      for (const i of soleSamples(mesh.geometry)) {
        sole.fromBufferAttribute(mesh.geometry.attributes.position, i);
        mesh.applyBoneTransform(i, sole); mesh.localToWorld(sole);
        minSoleY = Math.min(minSoleY, sole.y);
      }
    });
    if (Number.isFinite(minSoleY)) group.position.y += Math.max(0, floorY - minSoleY);
  }
  function selectHip() {
    hip = seatHips.get(gender)?.get(override) ?? SIT_HIPS[gender] ?? SIT_HIPS.male;
    measured = false; settled = 0; hipsRoot = null; hips = null; hasLastHips = false;
  }
  function clearUniform() {
    const release = undo, owned = texture;
    undo = null; uniformRoot = null; texture = null;
    try { release?.(); } finally { owned?.dispose(); }
  }
  function syncLook() {
    if (dead) return;
    const nextGender = source.gender, nextOverride = source.costumeOverride(), nextOutfit = source.outfitId();
    const changedRig = nextGender !== gender || nextOverride !== override;
    if (nextOverride !== override) { override = nextOverride; rig.setCostumeOverride(override); }
    if (nextGender !== gender) { gender = nextGender; rig.setGender(gender); }
    if (nextOutfit !== outfit) { outfit = nextOutfit; rig.setOutfit(outfit); }
    if (changedRig) selectHip();
    marker = false; source.group.traverse(visitSource);
    const state = readLook(), nextLook = override || marker ? state?.look ?? 'none' : 'none';
    if (nextLook !== look || gender !== extraGender) {
      rig.setNqExtras(nqLookExtras(nextLook, gender)); extraGender = gender;
    }
    // Old createNqUniform always shows the badge. D2 limits it to female hs.
    const nextBadge = !state?.modern || gender === 'female' && (nextLook === 'hs' || nextLook === 'hs_bow');
    const nextColors = state?.colors;
    if (nextLook !== look || nextColors !== colors || nextBadge !== badge) clearUniform();
    look = nextLook; colors = nextColors; badge = nextBadge;
    const rigRoot = root();
    if (!marker || override || !rigRoot) { if (undo || texture) clearUniform(); return; }
    if (uniformRoot !== rigRoot || undo && !undo.matches()) {
      undo?.(); undo = null; uniformRoot = rigRoot;
    }
    if (!undo) {
      texture ??= makeTexture({ look, gender, badge });
      undo = applyUniform(rigRoot, { texture, colors });
    }
  }
  function tick(dt) {
    if (dead) return;
    syncLook();
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    // N1 fades Sit into Stand over .22 s. Advance at most one 30 Hz source
    // frame during that fade so a 50 ms render tick cannot drag the root
    // more than 10 cm while Hips stays anchored at the seat. The remaining
    // clip runs at the caller's dt; its actual clip state still ends the rise.
    const seconds = riseBlendLeft > 0 ? Math.min(dt, 1 / 30) : dt;
    riseBlendLeft = Math.max(0, riseBlendLeft - seconds);
    rig.tickN1(seconds, 0);
    if (!seated || measured || rig.n1Status().clip !== 'Sit') { settled = 0; return; }
    settled += dt;
    if (settled < .5) return;
    if (!liveHips()) return;
    hip = { x: point.x, y: point.y, z: point.z };
    let cache = seatHips.get(gender);
    if (!cache) { cache = new Map(); seatHips.set(gender, cache); }
    cache.set(override, hip); measured = true;
  }
  function placeSeated(seat, floorY, yawRad) {
    if (dead) return;
    const c = Math.cos(yawRad), s = Math.sin(yawRad);
    const y = seat.y ?? seat.o?.y ?? floorY;
    group.rotation.y = yawRad;
    group.position.set(seat.x - c * hip.x - s * hip.z,
      floorY + Math.max(-.25, Math.min(.25, y + HIP_CLEAR - hip.y - floorY)),
      seat.z + s * hip.x - c * hip.z);
    clearFloor(floorY); liveHips(); rememberHips();
  }
  function placeRising(seat, floorY, yawRad) {
    if (dead) return;
    const live = liveHips() ?? hip, c = Math.cos(yawRad), s = Math.sin(yawRad);
    group.rotation.y = yawRad;
    // Only XZ follows the live bone: its authored Y motion lifts the body.
    group.position.x = seat.x - c * live.x - s * live.z;
    group.position.z = seat.z + s * live.x - c * live.z;
    clearFloor(floorY);
    rememberHips();
  }
  function approachStanding(x, y, z, yawRad, dt) {
    if (dead || !(dt > 0)) return false;
    liveHips();
    const turn = Math.atan2(Math.sin(yawRad - group.rotation.y), Math.cos(yawRad - group.rotation.y));
    group.rotation.y += Math.sign(turn) * Math.min(Math.abs(turn), .08, 4 * dt);
    group.updateMatrixWorld(true);
    let budget = .09;
    if (hips && hasLastHips) {
      hips.getWorldPosition(point); shift.subVectors(point, lastHips);
      // Split the changing pose between root and Hips, reserving the rest of
      // the 9 cm frame budget for travel. This also covers the Idle/Walk fade.
      budget = Math.max(0, budget - shift.length() / 2);
      group.position.addScaledVector(shift, -.5);
    }
    shift.set(x, y, z).sub(group.position);
    const distance = shift.length();
    if (distance) group.position.addScaledVector(shift, Math.min(distance, budget, 4 * dt) / distance);
    rememberHips();
    return group.position.distanceToSquared(point.set(x, y, z)) < 1e-12 && Math.abs(turn) < 1e-6;
  }
  selectHip(); syncLook();
  return {
    group, rig,
    animate(dt, ratio, time, speed) { if (!dead) rig.animate(dt, ratio, time, speed); },
    sit(on) { if (dead || seated === !!on) return; seated = !!on; settled = 0; measured = false; riseBlendLeft = seated ? 0 : .25; rig.sit(seated); },
    tick, placeSeated, placeRising, approachStanding,
    placeStanding(x, y, z, yawRad) { if (!dead) { group.position.set(x, y, z); group.rotation.y = yawRad; } },
    syncLook,
    dispose() { if (dead) return; dead = true; try { clearUniform(); } finally { rig.disposeN1(); } }
  };
}
