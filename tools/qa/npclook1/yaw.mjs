import * as THREE from '../../../lib/three.module.js';

const degrees = THREE.MathUtils.radToDeg;
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle));

// Calibrate a horizontal facing vector in each joint's bind frame. Meshy rigs
// have different bone rolls. A local Euler Y channel is not a facing angle.
export function yawProbe(root, { hips, neck, head } = {}) {
  hips ??= root.getObjectByName('Hips');
  neck ??= root.getObjectByName('neck');
  head ??= root.getObjectByName('Head');
  if (!hips || !neck || !head) throw Error('Missing hips, neck or head in yaw probe');
  const carrier = hips.parent, joints = [carrier, hips, neck, head];
  root.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4(), v = new THREE.Vector3();
  const marker = root.getObjectByName('headfront');
  const forward = marker ? marker.getWorldPosition(new THREE.Vector3()).sub(head.getWorldPosition(v)) : new THREE.Vector3(0, 0, 1);
  forward.y = 0;
  if (forward.lengthSq() < 1e-10) throw Error('Degenerate bind facing');
  forward.normalize();
  const axes = joints.map(j => forward.clone().transformDirection(inverse.copy(j.matrixWorld).invert()));
  return () => {
    head.updateWorldMatrix(true, false);
    const [bodyRoot, pelvis, throat, face] = joints.map((j, i) => {
      v.copy(axes[i]).transformDirection(j.matrixWorld);
      return Math.atan2(v.x, v.z);
    });
    return { root: degrees(bodyRoot), hips: degrees(pelvis), neck: degrees(wrap(throat - pelvis)), head: degrees(wrap(face - pelvis)) };
  };
}

// Unwrap each incremental heading, including the seam. Warm one cycle before
// counting so a seam reversal is counted once and a continuous 360° turn
// never becomes a fictitious turn in the opposite direction.
export function swing(samples, loop = true, limit = 6) {
  if (!samples.length || !samples.every(Number.isFinite)) throw Error('Missing or non-finite yaw');
  let value = samples[0], min = value, max = value, low = value, high = value;
  let turns = 0, direction = 0;
  for (let pass = 0; pass < (loop ? 2 : 1); pass++) {
    for (let i = 1; i < samples.length + Number(loop); i++) {
      const delta = samples[i % samples.length] - samples[i - 1];
      value += (delta % 360 + 540) % 360 - 180;
      if (!pass) { min = Math.min(min, value); max = Math.max(max, value); }
      if (direction >= 0 && high - value > limit) {
        if (direction > 0 && (!loop || pass)) turns++;
        direction = -1; low = value;
      } else if (direction <= 0 && value - low > limit) {
        if (direction < 0 && (!loop || pass)) turns++;
        direction = 1; high = value;
      }
      if (direction >= 0) high = Math.max(high, value);
      if (direction <= 0) low = Math.min(low, value);
    }
  }
  return { range: max - min, turns };
}

export function summarize(rows, loop = true) {
  return Object.fromEntries(Object.keys(rows[0]).map(key => [key, swing(rows.map(row => row[key]), loop)]));
}

export function clipYaw(scene, clip, { loop = true, pingPong = false, pose } = {}) {
  const probe = yawProbe(scene), mixer = new THREE.AnimationMixer(scene);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
  const count = Math.max(1, Math.ceil(clip.duration * 60));
  const times = new Set(Array.from({ length: count + 1 }, (_, i) => clip.duration * i / count));
  for (const track of clip.tracks) for (const t of track.times) times.add(t);
  const rows = [];
  let last = 0;
  try {
    for (const t of [...times].sort((a, b) => a - b)) {
      pose?.restore(); mixer.update(t - last); pose?.apply(t - last, true);
      rows.push(probe()); last = t;
    }
    if (pingPong) rows.push(...rows.slice(1, -1).reverse());
    return summarize(rows, loop);
  } finally {
    pose?.restore(); mixer.stopAllAction(); mixer.uncacheRoot(scene);
  }
}
