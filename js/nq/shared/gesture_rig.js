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
  const poles = [new THREE.Vector3(), new THREE.Vector3()], reach = new THREE.Vector3(), shoulder = new THREE.Vector3();
  const hold = {left: [0, 0, 0], right: [0, 0, 0], grip: 0, bend: [1, -.8, 0]};
  const rest = {}, actual = {}, wanted = {left: new THREE.Vector3(), right: new THREE.Vector3()};
  let owned = false;
  function apply(targets, weight = 1, palms = false) {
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
        // Fingers up and slightly forward; opposing palm normals face each other.
        // N1's mirrored palm normals are local +/-X, not local Z.
        if (palms[key]?.isQuaternion) q.copy(palms[key]); // FLOWERGAME: explicit supporting -> neutral wrist frame.
        else q.setFromEuler(palms === 'wave' ? new THREE.Euler(.12, Math.PI / 2, 0, 'YXZ') : new THREE.Euler(-.16, Math.PI, 0, 'YXZ'));
        rig.group.getWorldQuaternion(orientations[i]); orientations[i].multiply(q);
        p.set(0, .065, .025).applyQuaternion(orientations[i]);
        rig.group.localToWorld(v).sub(p); rig.group.worldToLocal(v);
        if (palms[key]?.isQuaternion) {
          const arm = rig.group.getObjectByName((i ? 'Right' : 'Left') + 'Arm');
          rig.group.worldToLocal(arm.getWorldPosition(shoulder)); reach.copy(v).sub(shoulder).normalize();
          poles[i].set(0, -1, 0).applyQuaternion(q);
          // Keep an outward elbow preference when fingers and reach become parallel.
          poles[i].x += i ? -.5 : .5; poles[i].y -= .25;
          poles[i].addScaledVector(reach, -poles[i].dot(reach)).normalize();
        }
      }
      v.toArray(hold[key]);
    }
    // The procedural solver's distal segment is measured before actor scaling.
    // Two small contact corrections keep scaled fallback palms on the same target.
    for (let attempt = 0; attempt < 3; attempt++) {
      if (oriented && palms.left?.isQuaternion) {
        const left = hold.left, right = hold.right;
        for (let i = 0; i < 2; i++) {
          hold.left = i ? null : left; hold.right = i ? right : null;
          hold.bend = [poles[i].x * (i ? -1 : 1), poles[i].y, poles[i].z]; rig.setHold(hold);
        }
        hold.left = left; hold.right = right;
      } else rig.setHold(hold);
      owned = true;
      if (oriented) for (let i = 0; i < 2; i++) {
        if (!targets[i ? 'right' : 'left']) continue;
        hands[i].parent.getWorldQuaternion(parent);
        hands[i].quaternion.copy(parent.invert().multiply(orientations[i])); hands[i].updateMatrixWorld(true);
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
    return actual;
  }
  function release() { if (owned) rig.setHold(null); owned = false; delete rest.left; delete rest.right; }
  return {apply, release};
}

// FLOWERGAME: solve the whole chain at the moving palm, then distribute roll along
// the forearm. A fixed world-space wrist cannot follow an arm returning to the hip.
export function createFlowerPalmDriver({THREE, rig}) {
  const driver = createPalmDriver({THREE, rig}), chains = [], orientations = {};
  const v = new THREE.Vector3(), axis = new THREE.Vector3(), normal = new THREE.Vector3(), neutral = new THREE.Vector3();
  const x = new THREE.Vector3(), z = new THREE.Vector3(), matrix = new THREE.Matrix4();
  const groupQ = new THREE.Quaternion(), parentQ = new THREE.Quaternion(), q = new THREE.Quaternion();
  const foreQ = new THREE.Quaternion(), swing = new THREE.Quaternion();
  for (const [side, sign, key] of [['Left', 1, 'left'], ['Right', -1, 'right']]) {
    const arm = rig.group.getObjectByName(side + 'Arm') ?? rig[sign > 0 ? 'armL' : 'armR'];
    const fore = rig.group.getObjectByName(side + 'ForeArm') ?? rig[sign > 0 ? 'foreL' : 'foreR'];
    const hand = rig.group.getObjectByName(side + 'Hand');
    if (!arm || !fore) continue;
    const bones = [arm, fore, hand].filter(Boolean), base = bones.map(b => b.quaternion.clone());
    // Slightly inward palms support the bouquet; relaxed fingers point down at rest.
    x.set(-Math.sin(.35), Math.cos(.35) * sign, 0); v.set(0, 0, 1); z.crossVectors(x, v);
    const support = new THREE.Quaternion().setFromRotationMatrix(matrix.makeBasis(x, v, z));
    x.set(-1, 0, 0); v.set(0, -1, 0); z.crossVectors(x, v);
    const rest = new THREE.Quaternion().setFromRotationMatrix(matrix.makeBasis(x, v, z));
    chains.push({arm, fore, hand, bones, base, previous: [], sign, key, support, rest,
      handBind: hand?.quaternion.clone(), handInverse: hand?.quaternion.clone().invert(), localAxis: hand?.position.clone().normalize()});
    orientations[key] = support.clone();
  }
  function apply(targets, weight, progress) {
    for (const c of chains) {
      // Avoid inheriting the preceding solve's axial roll (including repeated renders).
      c.bones.forEach((b, i) => b.quaternion.copy(c.base[i]));
      orientations[c.key].copy(c.support).slerp(c.rest, progress);
    }
    const actual = driver.apply(targets, weight, orientations);
    rig.group.getWorldQuaternion(groupQ);
    for (const c of chains) {
      if (c.hand && rig.n1Status?.().loaded && !rig.n1Status().compatibility) {
        c.hand.getWorldPosition(axis); axis.sub(c.fore.getWorldPosition(v)).normalize();
        q.copy(groupQ).multiply(orientations[c.key]);
        foreQ.copy(q).multiply(c.handInverse);
        v.copy(c.localAxis).applyQuaternion(foreQ);
        foreQ.premultiply(swing.setFromUnitVectors(v, axis));
        normal.set(c.sign, 0, 0).applyQuaternion(c.handBind).applyQuaternion(foreQ); normal.addScaledVector(axis, -normal.dot(axis)).normalize();
        neutral.set(-c.sign, 0, 0).applyQuaternion(groupQ); neutral.addScaledVector(axis, -neutral.dot(axis)).normalize();
        const roll = Math.atan2(axis.dot(z.crossVectors(neutral, normal)), neutral.dot(normal));
        const bounded = Math.max(-80 * Math.PI / 180, Math.min(80 * Math.PI / 180, roll));
        foreQ.premultiply(swing.setFromAxisAngle(axis, bounded - roll));
        c.fore.parent.getWorldQuaternion(parentQ);
        c.fore.quaternion.copy(parentQ.invert()).multiply(foreQ);
        c.fore.updateMatrixWorld(true);
        c.hand.parent.getWorldQuaternion(parentQ); c.hand.quaternion.copy(parentQ.invert().multiply(q));
      }
      c.bones.forEach((b, i) => {
        if (c.previous[i]?.dot(b.quaternion) < 0) b.quaternion.set(-b.quaternion.x, -b.quaternion.y, -b.quaternion.z, -b.quaternion.w);
        (c.previous[i] ??= b.quaternion.clone()).copy(b.quaternion);
      });
    }
    rig.group.updateMatrixWorld(true);
    return actual;
  }
  return {apply, release: driver.release};
}
