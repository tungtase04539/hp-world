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
        q.setFromEuler(palms === 'wave' ? new THREE.Euler(.12, Math.PI / 2, 0, 'YXZ') : new THREE.Euler(-.16, Math.PI, 0, 'YXZ'));
        rig.group.getWorldQuaternion(orientations[i]); orientations[i].multiply(q);
        p.set(0, .065, .025).applyQuaternion(orientations[i]);
        rig.group.localToWorld(v).sub(p); rig.group.worldToLocal(v);
      }
      v.toArray(hold[key]);
    }
    // The procedural solver's distal segment is measured before actor scaling.
    // Two small contact corrections keep scaled fallback palms on the same target.
    for (let attempt = 0; attempt < 3; attempt++) {
      rig.setHold(hold); owned = true;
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
