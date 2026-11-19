import {createPalmDriver, ease, shoulderHeight} from './gesture_rig.js';
import {createBouquet} from '../world/bouquet.js';

export const FLOWER_TIMING = Object.freeze({handover: .8, support: .15, release: .7, bowDown: .4, bowHold: .3, bowUp: .4, restEnd: 2.3, end: 2.6});
export function handoverPoint({giver, receiver, receiverChestY}) {
  const d = Math.hypot(receiver.x - giver.x, receiver.z - giver.z);
  const reach = Math.min(.45, d / 2), x = d ? (receiver.x - giver.x) / d : 0, z = d ? (receiver.z - giver.z) / d : 1;
  return [giver.x + x * reach, receiverChestY, giver.z + z * reach];
}
function roleGesture({THREE, rig, role}) {
  const hands = createPalmDriver({THREE, rig}), v = new THREE.Vector3();
  const h = shoulderHeight(THREE, rig), rest = [0, h - .24, .27];
  const bone = role === 'giver' ? rig.group.getObjectByName('Spine01') ?? rig.torso : rig.group.getObjectByName('Head') ?? rig.head;
  const original = bone?.quaternion.clone(), turn = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);
  let state = null, stoppedAt = null, releaseFrom = null;
  const customReceiver = role === 'receiver' && rig.n1Status?.().lod === 'film';
  function cancel(time) { stoppedAt ??= time; releaseFrom = state?.localCentre?.slice() ?? rest.slice(); }
  function update(time, target) {
    const releaseAt = stoppedAt ?? (role === 'giver' ? FLOWER_TIMING.handover : FLOWER_TIMING.end - FLOWER_TIMING.release);
    const withdrawing = !customReceiver || stoppedAt !== null;
    const release = withdrawing ? Math.max(0, Math.min(1, (time - releaseAt - FLOWER_TIMING.support) / (FLOWER_TIMING.release - FLOWER_TIMING.support))) : 0;
    const bowTime = time - releaseAt - FLOWER_TIMING.release;
    const bow = role === 'giver' && bowTime > 0 ? 12 * Math.PI / 180 * (bowTime < FLOWER_TIMING.bowDown ? ease(bowTime / FLOWER_TIMING.bowDown) : 1 - ease((bowTime - FLOWER_TIMING.bowDown - FLOWER_TIMING.bowHold) / FLOWER_TIMING.bowUp)) : 0;
    if (original) {
      const movement = role === 'giver' ? bow : .065 * Math.sin(Math.PI * Math.max(0, Math.min(1, (time - .65) / .65)));
      bone.quaternion.copy(original).multiply(turn.setFromAxisAngle(axis, movement));
    }
    rig.group.updateMatrixWorld(true);
    const local = rig.group.worldToLocal(v.fromArray(target)).toArray();
    const reaching = role === 'giver' ? ease(time / .8) : 1 - ease((time - .8) / .28);
    const centre = rest.map((n, i) => n + (local[i] - n) * reaching);
    if (withdrawing && time > releaseAt) {
      const from = releaseFrom ?? (role === 'giver' ? local : rest), u = ease(release), end = [0, h - .56, .10];
      for (let i = 0; i < 3; i++) centre[i] = from[i] + (end[i] - from[i]) * u;
      centre[2] += .045 * Math.sin(Math.PI * u);
    }
    const w = ease(time / .2) * (customReceiver ? 1 - ease((time - 2.3) / .3) : 1);
    const extraGap = .145 * ease(release);
    const palms = hands.apply({left: [centre[0] + .035 + extraGap, centre[1] + .012, centre[2]], right: [centre[0] - .035 - extraGap, centre[1] - .012, centre[2]]}, w, customReceiver ? false : {kind: 'flowers', release});
    state = {palms, weight: w, release, bow, localCentre: centre, centre: palms.L.map((n, i) => (n + palms.R[i]) / 2)};
    return state;
  }
  return {update, cancel, state: () => state, dispose() { hands.release(); if (original) bone.quaternion.copy(original); }};
}
export const giveFlowers = options => roleGesture({...options, role: 'giver'});
export const receiveFlowers = options => roleGesture({...options, role: 'receiver'});
// Caller places actors within reach and calls after both character updates. No wall clock or game globals.
// FLOWER1: `design` (0-5 or key) picks one of the six bouquets; `tier` picks the full or the light mesh.
export function createFlowerExchange({THREE, giver, receiver, scene, canvas, onHandover = () => true, restTarget, design = 0, tier}) {
  const g = giveFlowers({THREE, rig: giver}), r = receiveFlowers({THREE, rig: receiver});
  const bouquet = createBouquet({THREE, canvas, design, tier}); scene.add(bouquet.mesh);
  const p = new THREE.Vector3(), receiverYaw = receiver.group.rotation.y, giverYaw = giver.group.rotation.y;
  receiver.group.rotation.y = Math.atan2(giver.group.position.x - receiver.group.position.x, giver.group.position.z - receiver.group.position.z);
  giver.group.rotation.y = Math.atan2(receiver.group.position.x - giver.group.position.x, receiver.group.position.z - giver.group.position.z);
  receiver.group.updateMatrixWorld(true);
  const chest = receiver.group.localToWorld(p.set(0, shoulderHeight(THREE, receiver) - .24, 0)).y;
  const target = handoverPoint({giver: giver.group.position, receiver: receiver.group.position, receiverChestY: chest});
  let transferred = false, disposed = false, state = null, cancelledAt = null, lastTime = 0;
  function cancel(time = lastTime) {
    if (disposed || cancelledAt !== null) return;
    cancelledAt = time; g.cancel(time); r.cancel(time); bouquet.mesh.removeFromParent();
  }
  function dispose() {
    if (disposed) return; disposed = true; g.dispose(); r.dispose(); bouquet.dispose();
    giver.group.rotation.y = giverYaw; receiver.group.rotation.y = receiverYaw;
  }
  function update(time, giverTime = time) {
    if (disposed) return false;
    lastTime = time;
    if (cancelledAt !== null) {
      const gs = g.update(time, target), rs = r.update(time, target);
      state = {time, owner: 'cancelled', target, giver: gs, receiver: rs};
      if (time >= cancelledAt + FLOWER_TIMING.release) { dispose(); return false; }
      return true;
    }
    if (time >= FLOWER_TIMING.end) { if (!transferred) transfer(); dispose(); return false; }
    const gs = g.update(giverTime, target), rs = r.update(time, target);
    if (time >= FLOWER_TIMING.handover && !transferred && !transfer()) return true;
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
  function transfer() { if (onHandover() === false) { cancel(); return false; } transferred = true; return true; }
  return {update, cancel, dispose, state: () => state, bouquet};
}
