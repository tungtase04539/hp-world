// Joint geometry, independent of the retarget implementation and local Euler axes.
import * as THREE from '../../lib/three.module.js';

export function sampleJointAngles(gltf, clip, { seconds = Math.max(16, clip.duration * 2), hz = 60 } = {}) {
  const root = gltf.scene, mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(clip).play();
  const names = ['Hips', 'neck', ...['Left', 'Right'].flatMap(s =>
    ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot'].map(p => s + p))];
  const points = Object.fromEntries(names.map(n => [n, new THREE.Vector3()]));
  const bones = Object.fromEntries(names.map(n => [n, root.getObjectByName(n)]));
  const rows = [], torso = new THREE.Vector3(), upper = new THREE.Vector3(), lower = new THREE.Vector3();
  for (let frame = 0; frame <= Math.ceil(seconds * hz); frame++) {
    const time = Math.min(frame / hz, seconds);
    mixer.setTime(time); root.updateMatrixWorld(true);
    for (const n of names) bones[n].getWorldPosition(points[n]);
    torso.subVectors(points.Hips, points.neck).normalize();
    const row = { time };
    for (const s of ['Left', 'Right']) {
      upper.subVectors(points[s + 'ForeArm'], points[s + 'Arm']);
      lower.subVectors(points[s + 'Hand'], points[s + 'ForeArm']);
      row[s] = { upper: THREE.MathUtils.radToDeg(upper.angleTo(torso)),
        elbow: THREE.MathUtils.radToDeg(upper.angleTo(lower)) };
      upper.subVectors(points[s + 'Leg'], points[s + 'UpLeg']);
      lower.subVectors(points[s + 'Foot'], points[s + 'Leg']);
      row[s].knee = THREE.MathUtils.radToDeg(upper.angleTo(lower));
    }
    rows.push(row);
  }
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return rows;
}

export function angleSummary(rows) {
  return Object.fromEntries(['Left', 'Right'].map(s => [s,
    Object.fromEntries(['upper', 'elbow', 'knee'].map(k => {
      const a = rows.map(r => r[s][k]);
      return [k, { min: Math.min(...a), mean: a.reduce((v, n) => v + n, 0) / a.length, max: Math.max(...a) }];
    }))]));
}
