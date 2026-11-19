import {avatarSeed, createPalmDriver, ease, shoulderHeight} from './gesture_rig.js';

export const CLAP_BLEND = .2;
export function clapTiming(id) {
  return {rate: 3.25 * (1 + (avatarSeed(id) * 2 - 1) * .075), phase: avatarSeed(String(id) + ':phase')};
}
// Absolute seconds make the same avatar reproducible at any capture frame.
export function clapPose(time, id, shoulderY = 1.4) {
  const {rate, phase} = clapTiming(id), cycle = time * rate + phase;
  const opening = (1 - Math.cos(cycle * Math.PI * 2)) / 2;
  const gap = .006 + .094 * opening, y = shoulderY - .22 + .006 * Math.cos(cycle * Math.PI * 2);
  return {left: [gap / 2, y + .003, .32], right: [-gap / 2, y - .003, .32],
    gap: Math.hypot(gap, .006), rate, cycle, bounce: .008 * Math.sin(cycle * Math.PI * 2)};
}
export function createClapGesture({THREE, rig, id}) {
  const hands = createPalmDriver({THREE, rig});
  const head = rig.group.getObjectByName('Head') ?? rig.head, headRest = head?.quaternion.clone();
  const nod = new THREE.Quaternion(), axis = new THREE.Vector3(1, 0, 0);
  let last = null, weight = 0, state = {weight: 0}, height = null;
  function update(time, active = true) {
    const dt = last === null ? 0 : Math.max(0, time - last); last = time;
    weight = Math.max(0, Math.min(1, weight + (active ? dt : -dt) / CLAP_BLEND));
    if (!weight) { hands.release(); if (headRest) head.quaternion.copy(headRest); height = null; state = {weight: 0}; return false; }
    height ??= shoulderHeight(THREE, rig);
    const pose = clapPose(time, id, height), palms = hands.apply(pose, ease(weight), true);
    if (headRest) head.quaternion.copy(headRest).multiply(nod.setFromAxisAngle(axis, pose.bounce * ease(weight)));
    state = {...pose, weight: ease(weight), palms,
      contactDistance: Math.hypot(...palms.L.map((n, i) => n - palms.R[i]))};
    return true;
  }
  return {update, state: () => state, dispose: () => { hands.release(); if (headRest) head.quaternion.copy(headRest); weight = 0; last = null; }};
}
