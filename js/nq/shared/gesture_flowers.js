import {createFlowerPalmDriver, ease, shoulderHeight} from './gesture_rig.js';
import {createBouquet} from '../world/bouquet.js';

export const FLOWER_TIMING = Object.freeze({handover: .8, restEnd: 2.3, end: 2.6});
export function handoverPoint({giver, receiver, receiverChestY}) {
  const d = Math.hypot(receiver.x - giver.x, receiver.z - giver.z);
  const reach = Math.min(.45, d / 2), x = d ? (receiver.x - giver.x) / d : 0, z = d ? (receiver.z - giver.z) / d : 1;
  return [giver.x + x * reach, receiverChestY, giver.z + z * reach];
}
function roleGesture({THREE, rig, role}) {
  const hands = createFlowerPalmDriver({THREE, rig}), v = new THREE.Vector3();
  const h = shoulderHeight(THREE, rig), rest = [0, h - .24, .27];
  const bone = role === 'giver' ? rig.group.getObjectByName('Spine01') ?? rig.torso : rig.group.getObjectByName('Head') ?? rig.head;
  const original = bone?.quaternion.clone(), turn = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);
  let state = null, cancelled = null, lastTime = 0, lastTargets = null, lastProgress = 0;
  const settle = {left: [.19, h - .49, .15], right: [-.19, h - .49, .15]};
  function update(time, target) {
    lastTime = time;
    // FLOWERGAME: 150 ms support, 550 ms eased withdrawal, then a 12-degree bow.
    const release = cancelled === null ? (role === 'giver' ? ease((time - .95) / .55) : ease((time - 2.3) / .3)) : ease((time - cancelled.time) / .7);
    const bow = role !== 'giver' ? 0 : cancelled ? cancelled.bow * (1 - release) : ease((time - 1.5) / .4) * (1 - ease((time - 2.2) / .4));
    if (original) {
      const movement = role === 'giver' ? bow * 12 * Math.PI / 180 : .065 * Math.sin(Math.PI * Math.max(0, Math.min(1, (time - .65) / .65)));
      bone.quaternion.copy(original).multiply(turn.setFromAxisAngle(axis, movement));
    }
    rig.group.updateMatrixWorld(true);
    const local = rig.group.worldToLocal(v.fromArray(target)).toArray();
    const reaching = role === 'giver' ? ease(time / .8) : 1 - ease((time - .8) / .28);
    const centre = rest.map((n, i) => n + (local[i] - n) * reaching);
    const targets = {left: [centre[0] + .035, centre[1] + .012, centre[2]], right: [centre[0] - .035, centre[1] - .012, centre[2]]};
    for (const key of ['left', 'right']) targets[key] = (cancelled?.targets[key] ?? targets[key]).map((n, i) => n + (settle[key][i] - n) * release);
    const w = cancelled ? cancelled.weight + (1 - cancelled.weight) * release : ease(time / .2);
    lastProgress = cancelled ? cancelled.progress + (1 - cancelled.progress) * release : release;
    const palms = hands.apply(targets, w, lastProgress); lastTargets = targets;
    state = {palms, weight: w, release, bow, centre: palms.L.map((n, i) => (n + palms.R[i]) / 2)};
    return state;
  }
  return {update, state: () => state,
    cancel(time = lastTime) {cancelled ??= {time, targets: lastTargets ?? {left: [rest[0] + .035, rest[1], rest[2]], right: [rest[0] - .035, rest[1], rest[2]]},
      weight: state?.weight ?? 0, progress: lastProgress, bow: state?.bow ?? 0};},
    dispose() { hands.release(); if (original) bone.quaternion.copy(original); }};
}
export const giveFlowers = options => roleGesture({...options, role: 'giver'});
export const receiveFlowers = options => roleGesture({...options, role: 'receiver'});
// Caller places actors within reach and calls after both character updates. No wall clock or game globals.
// TEACHER1R: receiverGesture ({update(time, target) -> {centre, palms, weight}, dispose}) replaces the two-bone
// receiver pose for a figure with its own skeleton and clip (the ao dai teacher); the giver side is unchanged.
// FLOWER1: `design` (0-5 or key) picks one of the six bouquets; `tier` picks the full or the light mesh.
export function createFlowerExchange({THREE, giver, receiver, scene, canvas, onHandover = () => true, restTarget, receiverGesture = null, design = 0, tier}) {
  const g = giveFlowers({THREE, rig: giver}), r = receiverGesture ?? receiveFlowers({THREE, rig: receiver});
  const bouquet = createBouquet({THREE, canvas, design, tier}); scene.add(bouquet.mesh);
  const p = new THREE.Vector3(), receiverYaw = receiver.group.rotation.y, giverYaw = giver.group.rotation.y;
  receiver.group.rotation.y = Math.atan2(giver.group.position.x - receiver.group.position.x, giver.group.position.z - receiver.group.position.z);
  giver.group.rotation.y = Math.atan2(receiver.group.position.x - giver.group.position.x, receiver.group.position.z - giver.group.position.z);
  receiver.group.updateMatrixWorld(true);
  const chest = receiver.group.localToWorld(p.set(0, shoulderHeight(THREE, receiver) - .24, 0)).y;
  const target = handoverPoint({giver: giver.group.position, receiver: receiver.group.position, receiverChestY: chest});
  let transferred = false, disposed = false, state = null, cancelledAt = null, bouquetGone = false, receiverGone = false;
  function removeBouquet() {if (!bouquetGone) {bouquetGone = true; bouquet.dispose();}}
  function cancel(time = state?.time ?? 0) {
    if (disposed || cancelledAt !== null) return;
    cancelledAt = time; g.cancel(time);
    if (r.cancel) r.cancel(time);
    else {r.dispose(); receiverGone = true;} // Keep the custom ao dai cancellation contract.
    removeBouquet();
  }
  function dispose() {
    if (disposed) return; disposed = true; g.dispose(); if (!receiverGone) r.dispose(); removeBouquet();
    giver.group.rotation.y = giverYaw; receiver.group.rotation.y = receiverYaw;
  }
  function update(time) {
    if (disposed) return false;
    if (cancelledAt !== null) {
      if (time >= cancelledAt + .7) dispose();
      else {g.update(time, target); if (!receiverGone) r.update(time, target);}
      return false;
    }
    if (time >= FLOWER_TIMING.end) { if (!transferred) transfer(); dispose(); return false; }
    const gs = g.update(time, target), rs = r.update(time, target);
    if (time >= FLOWER_TIMING.handover && !transferred && !transfer(time)) return false;
    const owner = transferred ? rs : gs;
    bouquet.mesh.position.fromArray(owner.centre);
    bouquet.mesh.rotation.y = transferred ? receiver.group.rotation.y : giver.group.rotation.y;
    if (time > FLOWER_TIMING.restEnd) {
      const w = ease((time - FLOWER_TIMING.restEnd) / .3);
      if (restTarget) bouquet.mesh.position.lerp(p.fromArray(restTarget), w);
      bouquet.mesh.material.opacity = 1 - w;
    }
    state = {time, owner: transferred ? 'receiver' : 'giver', target, giver: gs, receiver: rs, bouquet: bouquet.mesh.position.toArray(), design: bouquet.design.key};
    return true;
  }
  function transfer(time = FLOWER_TIMING.end) { if (onHandover() === false) { cancel(time); return false; } transferred = true; return true; }
  return {update, cancel, releasing: () => cancelledAt !== null && !disposed, dispose, state: () => state, bouquet};
}
