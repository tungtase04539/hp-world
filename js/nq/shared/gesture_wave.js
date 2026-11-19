import {createPalmDriver, ease} from './gesture_rig.js';

// GESTURE1: a bent elbow and a raised palm; motion comes from the forearm.
export function createWaveGesture({THREE, rig}) {
  const hands = createPalmDriver({THREE, rig});
  const shoulder = new THREE.Vector3();
  let last = null, weight = 0, state = {weight: 0};
  function update(time, active = true) {
    const dt = last === null ? 0 : Math.max(0, time - last); last = time;
    weight = Math.max(0, Math.min(1, weight + (active ? dt : -dt) / .2));
    if (!weight) {hands.release(); state = {weight: 0}; return false;}
    // Wave clips lean the torso; follow its live shoulder so short arms stay bent.
    rig.group.updateMatrixWorld(true);
    (rig.group.getObjectByName('RightArm') ?? rig.armR).getWorldPosition(shoulder);
    rig.group.worldToLocal(shoulder);
    const right = [shoulder.x - .12 + .065 * Math.sin(time * Math.PI * 3), shoulder.y + .23, shoulder.z + .19];
    state = {weight: ease(weight), right, palms: hands.apply({right}, ease(weight), 'wave')}; return true;
  }
  return {update, state: () => state, dispose() {hands.release(); weight = 0; last = null;}};
}
