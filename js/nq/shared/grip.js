// GRIP1: N1 has wrist joints only. Curl in wrist metres, never raw skin-weight units.
import * as THREE from 'three';

export function gripVertex(point, side, radius = .015, pinch = false) {
  const v = point.clone(), sign = side === 'L' ? -1 : 1;
  const r = Math.max(.008, Math.min(.03, radius)) + .009;
  const thumb = sign * v.x < -.012 && v.z > -.005;
  if (thumb) {
    const t = Math.max(0, Math.min(1, (v.y - .035) / .07));
    v.x += sign * .035 * t;
    v.y += (.065 - v.y) * t * .75;
    v.z -= .018 * t;
  } else if (v.y > .065) {
    const a = Math.min(3.45, (v.y - .065) / r);
    v.y = .065 + r * Math.sin(a);
    v.x -= sign * r * (1 - Math.cos(a));
    if (pinch && v.z > -.035) { v.y += .012; v.x *= .65; }
  }
  // A bad accessor/scale can never create the former floor-length plank.
  if (v.length() > .119) v.setLength(.119);
  return v;
}

function shape(rig, side, radius, pinch) {
  const meshes = [], name = (side === 'L' ? 'Left' : 'Right') + 'Hand';
  rig.group.updateMatrixWorld(true);
  rig.group.traverse(mesh => {
    if (!mesh.isSkinnedMesh || !mesh.visible || !mesh.skeleton) return;
    const index = mesh.skeleton.bones.findIndex(b => b.name === name);
    if (index < 0) return;
    const original = mesh.geometry, p = original.attributes.position;
    const si = original.attributes.skinIndex, sw = original.attributes.skinWeight;
    if (!si || !sw) return;
    const scale = mesh.skeleton.bones[index].getWorldScale(new THREE.Vector3());
    const into = mesh.skeleton.boneInverses[index].clone().multiply(mesh.bindMatrix), out = into.clone().invert();
    const delta = new Float32Array(p.count * 3), v = new THREE.Vector3(); let count = 0;
    for (let i = 0; i < p.count; i++) {
      let weight = 0;
      for (let k = 0; k < 4; k++) if (si.getComponent(i, k) === index) weight += sw.getComponent(i, k);
      if (weight < .5) continue;
      v.fromBufferAttribute(p, i).applyMatrix4(into).multiply(scale);
      const curled = gripVertex(v, side, radius, pinch).divide(scale).applyMatrix4(out);
      curled.sub(v.fromBufferAttribute(p, i));
      curled.toArray(delta, i * 3); count++;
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
      for (let i = 0; i < p.count; i++) for (let k = 0; k < 3; k++) normalDelta[i * 3 + k] = bent.getComponent(i, k) - normals.getComponent(i, k);
      geometry.setAttribute('position', positions); geometry.setAttribute('normal', normals);
      geometry.morphAttributes.normal = morphs.map((_, i) => new THREE.Float32BufferAttribute(i === slot ? normalDelta : new Float32Array(p.count * 3), 3));
    }
    mesh.geometry = geometry; mesh.updateMorphTargets();
    mesh.morphTargetInfluences.fill(0); mesh.morphTargetInfluences[slot] = 1;
    meshes.push({mesh, original, geometry, slot});
  });
  return meshes;
}

export function createGripDriver(rig, side = 'R', {radius = .015, pinch = false} = {}) {
  const hold = {wrist: true, grip: 0}, key = side === 'L' ? 'left' : 'right';
  const q = new THREE.Quaternion(), parent = new THREE.Quaternion(), matrix = new THREE.Matrix4();
  const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3(), wrist = new THREE.Vector3();
  const offset = new THREE.Vector3(), actual = new THREE.Vector3();
  const shoulder = new THREE.Vector3(), elbow = new THREE.Vector3(), pole = new THREE.Vector3();
  let bone = null, meshes = [];
  function release() {
    for (const row of meshes) { if (row.mesh.geometry === row.geometry) {row.mesh.geometry = row.original; row.mesh.updateMorphTargets();} row.geometry.dispose(); }
    meshes = []; bone = null;
  }
  function apply(palm, direction) {
    const next = rig.group.getObjectByName((side === 'L' ? 'Left' : 'Right') + 'Hand');
    if (!next || !rig.n1Status?.().loaded) return false;
    if (next !== bone || meshes.some(row => row.mesh.geometry !== row.geometry)) {release(); bone = next; meshes = shape(rig, side, radius, pinch);}
    if (!meshes.length) return false;
    z.copy(direction).normalize();
    x.set(0, 1, 0).addScaledVector(z, -z.y);
    if (x.lengthSq() < .01) x.set(1, 0, 0).addScaledVector(z, -z.x);
    x.normalize().multiplyScalar(side === 'L' ? -1 : 1); y.crossVectors(z, x).normalize();
    q.setFromRotationMatrix(matrix.makeBasis(x, y, z));
    offset.set(0, .065, .025).applyQuaternion(q);
    wrist.copy(palm).sub(offset);
    const arm = rig.group.getObjectByName((side === 'L' ? 'Left' : 'Right') + 'Arm');
    if (arm) {
      arm.getWorldPosition(shoulder); bone.parent.getWorldPosition(elbow);
      const length = elbow.distanceTo(bone.getWorldPosition(actual));
      // Choose the elbow's bend plane so the forearm continues toward the stick.
      pole.copy(wrist).addScaledVector(z, -length).sub(shoulder);
      rig.group.getWorldQuaternion(parent); pole.applyQuaternion(parent.invert());
      hold.bend = [pole.x * (side === 'L' ? 1 : -1), pole.y, pole.z];
    }
    rig.group.worldToLocal(wrist); hold[key] = wrist.toArray();
    for (let attempt = 0; attempt < 3; attempt++) {
      rig.setHold(hold);
      bone.parent.getWorldQuaternion(parent); bone.quaternion.copy(parent.invert().multiply(q)); bone.updateMatrixWorld(true);
      rig.palmWorld(side, actual); offset.copy(palm).sub(actual);
      if (offset.length() < .0005) break;
      wrist.copy(actual).add(offset); rig.group.worldToLocal(wrist);
      rig.group.worldToLocal(actual); wrist.sub(actual);
      for (let k = 0; k < 3; k++) hold[key][k] += wrist.getComponent(k);
    }
    for (const row of meshes) {row.mesh.morphTargetInfluences.fill(0); row.mesh.morphTargetInfluences[row.slot] = 1;}
    return true;
  }
  return {apply, release};
}
