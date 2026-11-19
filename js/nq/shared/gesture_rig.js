// GESTURE1: post-animation palm targets, using the rig's existing two-bone solver.
export const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export function avatarSeed(id) {
  let h = 2166136261;
  for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
export function shoulderHeight(THREE, rig) {
  rig.group.updateMatrixWorld(true);
  const bone = rig.group.getObjectByName('RightArm') ?? rig.armR;
  return bone ? rig.group.worldToLocal(bone.getWorldPosition(new THREE.Vector3())).y : 1.4;
}
export function createPalmDriver({THREE, rig}) {
  const v = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Quaternion(), parent = new THREE.Quaternion();
  const orientations = [new THREE.Quaternion(), new THREE.Quaternion()];
  const hold = {left: [0, 0, 0], right: [0, 0, 0], grip: 0, bend: [1, -.8, 0]};
  const rest = {}, actual = {}, wanted = {left: new THREE.Vector3(), right: new THREE.Vector3()};
  const flowerRest = new Map(), previous = new Map(), flowerBones = [];
  const twist = new THREE.Quaternion(), delta = new THREE.Quaternion(), twistAxis = new THREE.Vector3();
  const rollAxis = new THREE.Vector3(), roll = new THREE.Quaternion();
  const neutral = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
  let owned = false;
  function limitTwist(bone, axis) {
    const base = flowerRest.get(bone);
    if (!base) return;
    delta.copy(base).invert().multiply(bone.quaternion);
    const projection = delta.x * axis.x + delta.y * axis.y + delta.z * axis.z;
    twist.set(axis.x * projection, axis.y * projection, axis.z * projection, delta.w).normalize();
    let angle = 2 * Math.atan2(projection, delta.w);
    angle = Math.atan2(Math.sin(angle), Math.cos(angle));
    delta.multiply(twist.clone().invert());
    twist.setFromAxisAngle(axis, Math.max(-80, Math.min(80, angle * 180 / Math.PI)) * Math.PI / 180);
    bone.quaternion.copy(base).multiply(delta).multiply(twist); bone.updateMatrixWorld(true);
  }
  function apply(targets, weight = 1, palms = false) {
    const flowers = palms && typeof palms === 'object' && palms.kind === 'flowers';
    if (flowers && !flowerBones.length) for (const side of ['Left', 'Right']) {
      for (const name of ['Arm', 'ForeArm', 'Hand']) {
        const bone = rig.group.getObjectByName(side + name);
        if (bone) { flowerBones.push(bone); flowerRest.set(bone, bone.quaternion.clone()); }
      }
    }
    rig.group.updateMatrixWorld(true);
    const hands = ['Left', 'Right'].map(side => rig.group.getObjectByName(side + 'Hand'));
    const oriented = palms && hands.every(Boolean) && rig.n1Status?.().loaded;
    hold.wrist = !!oriented;
    for (let i = 0; i < 2; i++) {
      const side = i ? 'R' : 'L', key = i ? 'right' : 'left';
      if (!targets[key]) { hold[key] = null; continue; }
      hold[key] ??= [0, 0, 0];
      if (!rest[key]) { rig.palmWorld(side, p); rest[key] = rig.group.worldToLocal(p.clone()); }
      v.fromArray(targets[key]).lerpVectors(rest[key], v, weight);
      wanted[key].copy(v);
      if (oriented) {
        // N1's mirrored palm normals are local +/-X; fingers follow local +Y.
        if (flowers) {
          q.setFromEuler(new THREE.Euler(Math.PI / 2, (i ? -1 : 1) * 70 * Math.PI / 180, 0, 'XYZ'));
          q.slerp(neutral, ease(palms.release ?? 0));
        } else q.setFromEuler(palms === 'wave' ? new THREE.Euler(.12, Math.PI / 2, 0, 'YXZ') : new THREE.Euler(-.16, Math.PI, 0, 'YXZ'));
        rig.group.getWorldQuaternion(orientations[i]); orientations[i].multiply(q);
        p.set(0, .065, .025).applyQuaternion(orientations[i]);
        rig.group.localToWorld(v).sub(p); rig.group.worldToLocal(v);
      }
      v.toArray(hold[key]);
    }
    // The procedural solver's distal segment is measured before actor scaling.
    // Two small contact corrections keep scaled fallback palms on the same target.
    for (let attempt = 0; attempt < 3; attempt++) {
      // Re-solving the last solved chain accumulates axial roll. Start from one
      // anatomical frame; wrist targets and orientation then travel together.
      if (flowers) for (const bone of flowerBones) bone.quaternion.copy(flowerRest.get(bone));
      rig.setHold(hold); owned = true;
      if (flowers) for (const hand of hands) {
        if (!hand) continue;
        twistAxis.copy(hand.position).normalize();
        limitTwist(hand.parent, twistAxis);
      }
      if (oriented) for (let i = 0; i < 2; i++) {
        if (!targets[i ? 'right' : 'left']) continue;
        hands[i].parent.getWorldQuaternion(parent);
        hands[i].quaternion.copy(parent.invert().multiply(orientations[i])); hands[i].updateMatrixWorld(true);
        if (flowers) {
          const hand = hands[i], fore = hand.parent, base = flowerRest.get(hand);
          delta.copy(base).invert().multiply(hand.quaternion);
          const angle = Math.atan2(Math.sin(2 * Math.atan2(delta.y, delta.w)), Math.cos(2 * Math.atan2(delta.y, delta.w)));
          if (Math.abs(angle) > 75 * Math.PI / 180) {
            // Share pronation with the forearm while preserving the world palm
            // frame. Clamping only the wrist can move a short rig out of reach.
            twistAxis.copy(hand.position).normalize();
            rollAxis.copy(twistAxis).applyQuaternion(roll.copy(base).invert());
            const t = Math.tan(Math.sign(angle) * 75 * Math.PI / 360);
            const a = rollAxis.y * delta.w + rollAxis.z * delta.x - rollAxis.x * delta.z;
            const b = rollAxis.x * delta.x + rollAxis.y * delta.y + rollAxis.z * delta.z;
            const correction = 2 * Math.atan2(delta.y - t * delta.w, a + t * b);
            fore.quaternion.multiply(roll.setFromAxisAngle(twistAxis, correction));
            limitTwist(fore, twistAxis);
            fore.getWorldQuaternion(parent);
            hand.quaternion.copy(parent.invert().multiply(orientations[i])); hand.updateMatrixWorld(true);
          }
          limitTwist(hand, twistAxis.set(0, 1, 0));
        }
      }
      let error = 0;
      for (let i = 0; i < 2; i++) {
        const side = i ? 'R' : 'L', key = i ? 'right' : 'left';
        rig.palmWorld(side, p); actual[side] = p.toArray(); rig.group.worldToLocal(p);
        if (!targets[key]) continue;
        v.copy(wanted[key]).sub(p); error = Math.max(error, v.length());
        for (let k = 0; k < 3; k++) hold[key][k] += v.getComponent(k);
      }
      if (error < .0005) break;
    }
    if (flowers) for (const bone of flowerBones) {
      const last = previous.get(bone);
      if (last && last.dot(bone.quaternion) < 0) bone.quaternion.set(-bone.quaternion.x, -bone.quaternion.y, -bone.quaternion.z, -bone.quaternion.w);
      if (last) last.copy(bone.quaternion); else previous.set(bone, bone.quaternion.clone());
    }
    return actual;
  }
  function release() {
    // setHold(null) restores bind arms. Keep the solved rest for this frame;
    // the animation mixer can resume on the following character update.
    const settled = flowerBones.map(bone => bone.quaternion.clone());
    if (owned) rig.setHold(null);
    flowerBones.forEach((bone, i) => bone.quaternion.copy(settled[i]));
    owned = false; delete rest.left; delete rest.right;
  }
  return {apply, release};
}
