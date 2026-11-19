import {createPalmDriver, ease, shoulderHeight} from './gesture_rig.js';

// GESTURE1: a bent elbow and a raised palm; motion comes from the forearm.
export function createWaveGesture({THREE, rig}) {
  const hands = createPalmDriver({THREE, rig});
  let last = null, weight = 0, height = null, state = {weight: 0};
  function update(time, active = true) {
    const dt = last === null ? 0 : Math.max(0, time - last); last = time;
    weight = Math.max(0, Math.min(1, weight + (active ? dt : -dt) / .2));
    if (!weight) {hands.release(); height = null; state = {weight: 0}; return false;}
    height ??= shoulderHeight(THREE, rig);
    const right = [-.34 + .065 * Math.sin(time * Math.PI * 3), height + .23, .19];
    state = {weight: ease(weight), right, palms: hands.apply({right}, ease(weight), 'wave')}; return true;
  }
  return {update, state: () => state, dispose() {hands.release(); weight = 0; last = null;}};
}
