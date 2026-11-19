// GRIP1: N1 has wrist joints only. Curl in wrist metres, never raw skin-weight units.
import * as THREE from 'three';

export function gripVertex(point, side, radius = .015, pinch = false) {
  const v = point.clone(), sign = side === 'L' ? -1 : 1;
  const smooth = t => {t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t);};
  radius = Math.max(.002, Math.min(.03, radius));
  const r = radius + .009, thickness = .014 * smooth((sign * point.x + .005) / .045);
  const shell = radius + .002 + thickness, knuckle = smooth((point.y - .035) / .03);
  // Rotate the finger's thickness with the bend, preserving a hollow cylinder.
  // Smooth masks keep shared triangles at the thumb web from tearing into spikes.
  const a = Math.min(3.36, Math.max(0, (point.y - .065) / r)) * (pinch ? 1 - .23 * smooth((point.z + .055) / .04) : 1);
  v.x += (sign * shell * Math.cos(a) - v.x) * knuckle;
  if (point.y > .065) v.y = .065 + shell * Math.sin(a);
  if (pinch) v.z += (.02 - point.z) * smooth((point.z + .055) / .04) * smooth((point.y - .065) / .06);
  const thumb = smooth((-sign * point.x - .002) / .028) * smooth((point.z + .018) / .035);
  if (thumb) {
    const t = smooth((point.y - .035) / .075), arc = t * 1.2;
    const tx = point.x + (-sign * (radius + .009) * Math.cos(arc) - point.x) * t;
    const ty = point.y + (.065 + (radius + .009) * Math.sin(arc) - point.y) * t;
    v.lerp(new THREE.Vector3(tx, ty, point.z - .018 * t), thumb);
  }
  // A bad accessor/scale can never create the former floor-length plank.
  if (v.length() > .119) v.setLength(.119);
  return v;
}

function shape(rig, specs) {
  const meshes = [];
  rig.group.updateMatrixWorld(true);
  rig.group.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !mesh.visible || !mesh.skeleton) return;
    const original = mesh.geometry, p = original.attributes.position;
    const si = original.attributes.skinIndex, sw = original.attributes.skinWeight;
    if (!si || !sw) return;
    const delta = new Float32Array(p.count * 3), v = new THREE.Vector3(); let count = 0, rear = 0;
    for (const {side, radius, pinch} of specs) {
      const index = mesh.skeleton.bones.findIndex(b => b.name === (side === 'L' ? 'Left' : 'Right') + 'Hand');
      if (index < 0) continue;
      const scale = mesh.skeleton.bones[index].getWorldScale(new THREE.Vector3());
      const into = mesh.skeleton.boneInverses[index].clone().multiply(mesh.bindMatrix), out = into.clone().invert();
      for (let i = 0; i < p.count; i++) {
        let weight = 0;
        for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === index) weight += sw.getComponent(i, k);
        if (weight < .5) continue;
        v.fromBufferAttribute(p, i).applyMatrix4(into).multiply(scale);
        const curled = gripVertex(v, side, radius, pinch);
        if (side === specs[0].side) rear = Math.max(rear, .025 - curled.z);
        curled.divide(scale).applyMatrix4(out);
        curled.sub(v.fromBufferAttribute(p, i));
        curled.toArray(delta, i * 3); count++;
      }
    }
    if (!count) return;
    // Own the active geometry so another avatar/LOD cannot inherit a held pose.
    const geometry = original.clone(); geometry.morphTargetsRelative = true;
    const morphs = [...(geometry.morphAttributes.position ?? [])];
    const slot = morphs.length; morphs.push(new THREE.Float32BufferAttribute(delta, 3));
    geometry.morphAttributes.position = morphs;
    // Morph normals too: flat bind-pose lighting makes bent fingers look like slabs.
    const positions = geometry.attributes.position, normals = geometry.attributes.normal;
    if (normals) {
      const posed = positions.clone();
      for (let i = 0; i < posed.count; i++) posed.setXYZ(i, p.getX(i) + delta[i * 3], p.getY(i) + delta[i * 3 + 1], p.getZ(i) + delta[i * 3 + 2]);
      geometry.setAttribute('position', posed); geometry.setAttribute('normal', normals.clone()); geometry.computeVertexNormals();
      const bent = geometry.attributes.normal, normalDelta = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        if (!delta[i * 3] && !delta[i * 3 + 1] && !delta[i * 3 + 2]) continue;
        for (let k = 0; k < 3; k++) normalDelta[i * 3 + k] = bent.getComponent(i, k) - normals.getComponent(i, k);
      }
      geometry.setAttribute('position', positions); geometry.setAttribute('normal', normals);
      geometry.morphAttributes.normal = morphs.map((_, i) => new THREE.Float32BufferAttribute(i === slot ? normalDelta : new Float32Array(p.count * 3), 3));
    }
    mesh.geometry = geometry; mesh.updateMorphTargets();
    mesh.morphTargetInfluences.fill(0); mesh.morphTargetInfluences[slot] = 1;
    meshes.push({mesh, original, geometry, slot, rear});
  });
  return meshes;
}

export function createGripDriver(rig, side = 'R', {radius = .015, pinch = false, otherRadius, otherPinch = false, alignForearm = true, roll = 0, otherRoll = roll} = {}) {
  const specs = [{side, radius, pinch}];
  if (otherRadius !== undefined) specs.push({side: side === 'L' ? 'R' : 'L', radius: otherRadius, pinch: otherPinch});
  const hold = {wrist: true, grip: 0};
  const q = new THREE.Quaternion(), parent = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const rollQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), roll);
  const otherRollQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), otherRoll);
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), wrist = new THREE.Vector3();
  const offset = new THREE.Vector3(), actual = new THREE.Vector3();
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), pole = new THREE.Vector3();
  let bone = null, meshes = [];
  function release() {
    for (const row of meshes) { if (row.mesh.geometry === row.geometry) {row.mesh.geometry = row.original; row.mesh.updateMorphTargets();} row.geometry.dispose(); }
    meshes = []; bone = null;
  }
  function pose(palm, direction, hand, preserveHold) {
    const targetBone = rig.group.getObjectByName((hand === 'L' ? 'Left' : 'Right') + 'Hand');
    if (!targetBone) return;
    const key = hand === 'L' ? 'left' : 'right';
    delete hold.left; delete hold.right;
    z.copy(direction).normalize();
    x.set(0, 1, 0).addScaledVector(z, -z.y);
    if (x.lengthSq() < .01) x.set(1, 0, 0).addScaledVector(z, -z.x);
    x.normalize().multiplyScalar(hand === 'L' ? -1 : 1); y.crossVectors(z, x).normalize();
    q.setFromRotationMatrix(matrix.makeBasis(x, y, z)).multiply(hand === side ? rollQ : otherRollQ);
    if (preserveHold) {
      targetBone.parent.getWorldQuaternion(parent); targetBone.quaternion.copy(parent.invert().multiply(q)); targetBone.updateMatrixWorld(true);
      return;
    }
    offset.set(0, .065, .025).applyQuaternion(q);
    wrist.copy(palm).sub(offset);
    const arm = rig.group.getObjectByName((hand === 'L' ? 'Left' : 'Right') + 'Arm');
    if (arm && alignForearm) {
      arm.getWorldPosition(shoulder); targetBone.parent.getWorldPosition(elbow);
      const length = elbow.distanceTo(targetBone.getWorldPosition(actual));
      // Choose a 25-degree wrist cock from the two-bone elbow circle, for either arm length.
      const upper = shoulder.distanceTo(elbow), reach = wrist.distanceTo(shoulder);
      const along = (upper * upper - length * length + reach * reach) / (2 * Math.max(reach, 1e-6));
      const cosine = actual.copy(wrist).sub(shoulder).normalize().dot(z);
      const span = Math.sqrt(Math.max(0, upper * upper - along * along) * Math.max(0, 1 - cosine * cosine));
      const turn = span > 1e-6 ? Math.acos(Math.max(-1, Math.min(1, (length * Math.cos(25 * Math.PI / 180) - (reach - along) * cosine) / span))) : .40;
      pole.copy(wrist).addScaledVector(z, -length).sub(shoulder);
      pole.applyAxisAngle(actual.copy(wrist).sub(shoulder).normalize(), turn);
      rig.group.getWorldQuaternion(parent); pole.applyQuaternion(parent.invert());
      hold.bend = [pole.x * (hand === 'L' ? 1 : -1), pole.y, pole.z];
    }
    rig.group.worldToLocal(wrist); hold[key] = wrist.toArray();
    for (let attempt = 0; attempt < 3; attempt++) {
      rig.setHold(hold);
      targetBone.parent.getWorldQuaternion(parent); targetBone.quaternion.copy(parent.invert().multiply(q)); targetBone.updateMatrixWorld(true);
      rig.palmWorld(hand, actual); offset.copy(palm).sub(actual);
      if (offset.length() < .0005) break;
      wrist.copy(actual).add(offset); rig.group.worldToLocal(wrist);
      rig.group.worldToLocal(actual); wrist.sub(actual);
      for (let k = 0; k < 3; k++) hold[key][k] += wrist.getComponent(k);
    }
  }
  function apply(palm, direction, {preserveHold = false, other = null} = {}) {
    const next = rig.group.getObjectByName((side === 'L' ? 'Left' : 'Right') + 'Hand');
    const status = rig.n1Status?.();
    if (!next || !status?.loaded || status.compatibility) return false;
    if (next !== bone || meshes.some(row => row.mesh.geometry !== row.geometry)) {release(); bone = next; meshes = shape(rig, specs);}
    if (!meshes.length) return false;
    pose(palm, direction, side, preserveHold);
    if (other) pose(other.palm, other.direction, side === 'L' ? 'R' : 'L', preserveHold);
    for (const row of meshes) {row.mesh.morphTargetInfluences.fill(0); row.mesh.morphTargetInfluences[row.slot] = 1;}
    return true;
  }
  return {apply, release, rearExtent: () => Math.max(0, ...meshes.map(row => row.rear))};
}

// GRIP1: the stock reel exposes only 5.8 cm of axle, shorter than an N1 fist.
// Extend only its two wooden axle ends; the winding and rims keep their sizes.
export function fitKiteReelHandle(spool) {
  const p = spool.mesh.geometry.attributes.position, axis = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) > .13 && Math.hypot(p.getY(i), p.getZ(i)) < .024)
    p.setX(i, Math.sign(p.getX(i)) * .245);
  p.needsUpdate = true; spool.mesh.geometry.computeBoundingBox(); spool.mesh.geometry.computeBoundingSphere();
  return (palm, rotation, angle) => {
    spool.place(palm, rotation, angle);
    spool.mesh.position.addScaledVector(axis.set(1, 0, 0).applyQuaternion(rotation), -.085);
  };
}
