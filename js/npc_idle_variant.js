import * as THREE from '../lib/three.module.js';

// Owner pick: change this line only. M1–M2 are captured Meshy motion; C4 was rejected.
export const MALE_IDLE_VARIANT = 'C3';
export const MALE_IDLE_VARIANTS = Object.freeze(['C1', 'C2', 'C3', 'M1', 'M2']);
export const MALE_IDLE_REJECTED = Object.freeze({ C4: 'Pocket: right-foot yaw exceeds 2°, open loop seam' });
export const maleNpcBase = base => base === 'P3' || base === 'P4' || base === 'P5';
let source;
const motionSources = {
  M1: () => import('../content/npc4/idle_male_m1.json', { with: { type: 'json' } }),
  M2: () => import('../content/npc4/idle_male_m2.json', { with: { type: 'json' } }),
};
const motionData = new Map();
const prepared = new WeakMap();
export async function prepareMaleIdle(gltf, variant = MALE_IDLE_VARIANT) {
  if (!MALE_IDLE_VARIANTS.includes(variant)) throw new RangeError(`male_idle_unavailable:${variant}`);
  if (variant === 'C1' || prepared.get(gltf) === variant) return gltf;
  let data;
  if (motionSources[variant]) {
    if (!motionData.has(variant)) motionData.set(variant, motionSources[variant]().then(m => m.default)
      .catch(e => { motionData.delete(variant); throw e; }));
    data = await motionData.get(variant);
  } else data = await (source ??= import('../content/npc4/idle_n1.json', { with: { type: 'json' } })
    .then(m => m.default).catch(e => { source = undefined; throw e; }));
  const input = variant === 'C2' ? data.female : data;
  const idle = retargetMaleIdleClip(gltf, input);
  const hasIdle = gltf.animations.some(c => /^idle$/i.test(c.name));
  gltf.animations = hasIdle ? gltf.animations.map(c => /^idle$/i.test(c.name) ? idle : c) : [...gltf.animations, idle];
  // P4's authored Rest is still available for sitting. Standing uses this Idle.
  gltf.maleIdleClip = idle;
  gltf.createMaleIdlePose = (root, seed) => createMaleIdlePose(root, seed, variant);
  prepared.set(gltf, variant);
  return gltf;
}

// Bake once at template load; playback remains an ordinary mixer clip. Arm
// rest directions differ between Meshy outfits, so local rest deltas alone
// spread P3's elbows and wrists. Preserve source world motion after swinging
// each target rest direction onto the carrier rest, retaining target bone roll.
export function retargetMaleIdleClip(gltf, input) {
  const tracks = input.tracks.map(t => {
    const bone = gltf.scene.getObjectByName(t.bone);
    if (!bone?.isBone) throw new Error(`male_idle_bone_missing:${t.bone}`);
    if (t.path === 'translation') {
      // Preserve this rig's rest height and scale only the carrier displacement.
      const ratio = bone.position.y / t.rest[1];
      return new THREE.VectorKeyframeTrack(`${t.bone}.position`, t.times,
        t.values.map((v, i) => bone.position.getComponent(i % 3) + (v - t.rest[i % 3]) * ratio));
    }
    const delta = bone.quaternion.clone().multiply(new THREE.Quaternion().fromArray(t.rest).invert());
    const values = new Float32Array(t.values.length), q = new THREE.Quaternion();
    for (let i = 0; i < values.length; i += 4) q.fromArray(t.values, i).premultiply(delta).normalize().toArray(values, i);
    return new THREE.QuaternionKeyframeTrack(`${t.bone}.quaternion`, t.times, values,
      t.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
  });
  const worldTracks = [...(input.armWorld ?? []), ...(input.legWorld ?? [])];
  if (worldTracks.length) {
    const root = gltf.scene.clone(true);
    // Cosmetic actor width is applied after posing, as in C3's arm solver.
    root.scale.setScalar(root.scale.y); root.updateMatrixWorld(true);
    const children = { Shoulder: 'Arm', Arm: 'ForeArm', ForeArm: 'Hand', UpLeg: 'Leg', Leg: 'Foot', Foot: 'ToeBase' };
    const limbs = worldTracks.map(t => {
      const bone = root.getObjectByName(t.bone);
      if (!bone?.isBone) throw new Error(`male_idle_bone_missing:${t.bone}`);
      const suffix = t.bone.replace(/^(Left|Right)/, ''), side = t.bone.startsWith('Left') ? 'Left' : 'Right';
      const child = children[suffix] && root.getObjectByName(side + children[suffix]);
      const targetAxis = child ? child.position.clone().normalize() : new THREE.Vector3(0, 1, 0);
      const targetRest = bone.getWorldQuaternion(new THREE.Quaternion());
      const sourceRest = new THREE.Quaternion().fromArray(t.restWorld).normalize();
      const swing = new THREE.Quaternion().setFromUnitVectors(targetAxis.applyQuaternion(targetRest).normalize(),
        new THREE.Vector3().fromArray(t.axis).applyQuaternion(sourceRest).normalize());
      const offset = sourceRest.clone().invert().multiply(swing).multiply(targetRest).normalize();
      const track = new THREE.QuaternionKeyframeTrack(t.bone + '.quaternion', t.times, t.values);
      return { bone, offset, interpolant: track.createInterpolant(), values: [] };
    });
    // Parent first, including when a future export changes track order.
    const depth = bone => { let n = 0; for (; bone.parent; bone = bone.parent) n++; return n; };
    limbs.sort((a, b) => depth(a.bone) - depth(b.bone));
    const names = new Set(limbs.map(a => a.bone.name));
    const local = tracks.filter(t => !names.has(t.name.split('.')[0])).map(t => ({
      bone: root.getObjectByName(t.name.split('.')[0]), property: t.name.split('.')[1], interpolant: t.createInterpolant(),
    }));
    const times = [...new Set([0, input.duration,
      ...Array.from({ length: Math.ceil(input.duration * 60) }, (_, i) => i / 60),
      ...input.tracks.flatMap(t => t.times.map(time => Math.min(time, input.duration))),
    ])].sort((a, b) => a - b);
    const world = new THREE.Quaternion(), parent = new THREE.Quaternion();
    for (const time of times) {
      for (const t of local) t.bone[t.property].fromArray(t.interpolant.evaluate(time));
      root.updateMatrixWorld(true);
      for (const a of limbs) {
        world.fromArray(a.interpolant.evaluate(time)).normalize().multiply(a.offset);
        a.bone.parent.getWorldQuaternion(parent).invert();
        a.bone.quaternion.copy(parent.multiply(world)).normalize();
        a.bone.quaternion.toArray(a.values, a.values.length);
        a.bone.updateWorldMatrix(false, true);
      }
    }
    const aligned = new Map(limbs.map(a => [a.bone.name + '.quaternion',
      new THREE.QuaternionKeyframeTrack(a.bone.name + '.quaternion', times, a.values)]));
    return new THREE.AnimationClip('Idle', input.duration, tracks.map(t => aligned.get(t.name) ?? t));
  }
  return new THREE.AnimationClip('Idle', input.duration, tracks);
}

const D = Math.PI / 180, smooth = t => t * t * (3 - 2 * t);
function identitySeed(value) {
  let h = 2166136261;
  const text = String(value);
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Reversible post-mixer layer. All vectors, quaternions and arrays are owned by
// this actor and allocated here, never in apply/restore (including low cadence).
export function createMaleIdlePose(root, seed = 0, variant = MALE_IDLE_VARIANT) {
  if (!MALE_IDLE_VARIANTS.includes(variant)) throw new RangeError(`male_idle_unavailable:${variant}`);
  if (variant === 'C1') return { restore() {}, apply() {} };
  // Captured clips already contain breathing/weight shifts. The player keeps
  // its standing grounding path, without C2/C3 IK or procedural pose changes.
  if (motionSources[variant]) return { restore() {}, apply() {}, copyFrom() {}, influence: 1 };
  const names = ['Hips', 'Spine02', 'Spine01', 'Spine', 'neck', 'Head',
    'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand',
    'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
  const bones = names.map(n => root.getObjectByName(n));
  if (bones.some(b => !b?.isBone)) throw new Error('male_idle_incomplete_rig');
  const before = bones.map(b => b.quaternion.clone()), hips = bones[0], hipBefore = hips.position.clone();
  const right = new THREE.Vector3(), up = new THREE.Vector3(), forward = new THREE.Vector3();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), direction = new THREE.Vector3();
  const pole = new THREE.Vector3(), knee = new THREE.Vector3(), target = new THREE.Vector3();
  const current = new THREE.Quaternion(), parent = new THREE.Quaternion(), rotation = new THREE.Quaternion();
  const frame = new THREE.Quaternion(), frameInverse = new THREE.Quaternion(), footQ = new THREE.Quaternion();
  // Solve beneath a uniform root: P3 has a cosmetic x=0.93 scale. Solving
  // in its sheared world frame changes apparent segment lengths and slides feet.
  const shape = root.scale.clone(); root.scale.setScalar(shape.y);
  root.updateWorldMatrix(true, true);
  const legs = ['Left', 'Right'].map(side => {
    const thigh = root.getObjectByName(side + 'UpLeg'), shin = root.getObjectByName(side + 'Leg'), foot = root.getObjectByName(side + 'Foot');
    thigh.getWorldPosition(a); shin.getWorldPosition(b); foot.getWorldPosition(c);
    return { thigh, shin, foot, upper: a.distanceTo(b), lower: b.distanceTo(c),
      anchor: new THREE.Vector3(), orientation: new THREE.Quaternion(), target: new THREE.Vector3(), targetQ: new THREE.Quaternion() };
  });
  root.scale.copy(shape); root.updateWorldMatrix(true, true);
  const phase = identitySeed(seed) / 4294967296 * 14;
  let time = phase, influence = 0, applied = false, anchored = false, hipYaw = 0;
  function restore() {
    if (!applied) return;
    for (let i = 0; i < bones.length; i++) bones[i].quaternion.copy(before[i]);
    hips.position.copy(hipBefore); applied = false;
  }
  function rotate(bone, axis, angle) {
    bone.parent.getWorldQuaternion(parent).invert();
    rotation.setFromAxisAngle(axis, angle);
    current.copy(parent).multiply(rotation).multiply(parent.invert());
    bone.quaternion.premultiply(current).normalize();
    bone.updateWorldMatrix(false, true);
  }
  function orient(bone, from, to) {
    rotation.setFromUnitVectors(from.normalize(), to.normalize());
    bone.getWorldQuaternion(current).premultiply(rotation);
    bone.parent.getWorldQuaternion(parent).invert();
    bone.quaternion.copy(parent.multiply(current)).normalize();
    bone.updateWorldMatrix(false, true);
  }
  function solve(leg) {
    leg.thigh.getWorldPosition(a); leg.shin.getWorldPosition(b); leg.foot.getWorldPosition(c);
    direction.subVectors(leg.target, a);
    const distance = Math.max(.00001, Math.min(leg.upper + leg.lower - .000001, direction.length()));
    direction.normalize();
    // The knee points forward; a fixed pole avoids flips near a straight leg.
    pole.copy(forward).addScaledVector(direction, -forward.dot(direction)).normalize();
    const along = (leg.upper * leg.upper - leg.lower * leg.lower + distance * distance) / (2 * distance);
    const height = Math.sqrt(Math.max(0, leg.upper * leg.upper - along * along));
    knee.copy(a).addScaledVector(direction, along).addScaledVector(pole, height);
    b.sub(a); c.subVectors(knee, a); orient(leg.thigh, b, c);
    leg.shin.getWorldPosition(a); leg.foot.getWorldPosition(b);
    b.sub(a); c.subVectors(leg.target, a); orient(leg.shin, b, c);
    leg.foot.parent.getWorldQuaternion(parent).invert();
    leg.foot.quaternion.copy(parent.multiply(leg.targetQ)).normalize();
    leg.foot.updateWorldMatrix(false, true);
  }
  function apply(dt, active = true) {
    if (!(dt >= 0) || !Number.isFinite(dt)) return;
    restore(); time += dt;
    influence = Math.max(0, Math.min(1, influence + (active ? 1 : -1) * dt / .25));
    if (!influence) { anchored = false; return; }
    const weight = smooth(influence), sx = root.scale.x, sy = root.scale.y, sz = root.scale.z;
    root.scale.setScalar(sy);
    for (let i = 0; i < bones.length; i++) before[i].copy(bones[i].quaternion);
    hipBefore.copy(hips.position); applied = true;
    root.updateWorldMatrix(true, true); root.getWorldQuaternion(frame); frameInverse.copy(frame).invert();
    right.set(1, 0, 0).applyQuaternion(frame); up.set(0, 1, 0).applyQuaternion(frame); forward.set(0, 0, 1).applyQuaternion(frame);
    if (!anchored) {
      for (const leg of legs) {
        leg.foot.getWorldPosition(leg.anchor); root.worldToLocal(leg.anchor);
        leg.foot.getWorldQuaternion(leg.orientation).premultiply(frameInverse);
      }
      legs[0].thigh.getWorldPosition(a); legs[1].thigh.getWorldPosition(b); a.sub(b);
      hipYaw = Math.atan2(a.dot(forward) * -1, a.dot(right));
      anchored = true;
    }
    for (const leg of legs) {
      leg.target.copy(leg.anchor); root.localToWorld(leg.target);
      leg.foot.getWorldPosition(a); leg.target.lerpVectors(a, leg.target, weight);
      leg.foot.getWorldQuaternion(footQ);
      leg.targetQ.copy(frame).multiply(leg.orientation); leg.targetQ.slerpQuaternions(footQ, leg.targetQ, weight);
    }
    if (variant === 'C2') {
      legs[0].thigh.getWorldPosition(a); legs[1].thigh.getWorldPosition(b); a.sub(b);
      const yaw = Math.atan2(-a.dot(forward), a.dot(right)), delta = Math.atan2(Math.sin(yaw - hipYaw), Math.cos(yaw - hipYaw));
      rotate(hips, up, (Math.max(-1.8 * D, Math.min(1.8 * D, delta)) - delta) * weight);
      // Preserve the clasped female motion while clearing male coats/aprons.
      rotate(bones[7], right, -10 * D * weight); rotate(bones[11], right, -10 * D * weight);
      let lower = 0;
      for (const leg of legs) {
        leg.thigh.getWorldPosition(a); a.sub(leg.target);
        const vertical = a.dot(up), horizontal2 = Math.max(0, a.lengthSq() - vertical * vertical);
        const reach2 = leg.upper * leg.upper + leg.lower * leg.lower + 2 * leg.upper * leg.lower * Math.cos(3 * D * weight);
        lower = Math.min(lower, Math.sqrt(Math.max(0, reach2 - horizontal2)) - vertical);
      }
      hips.getWorldPosition(a); a.addScaledVector(up, Math.max(-.03, lower));
      hips.parent.worldToLocal(a); hips.position.copy(a); hips.updateWorldMatrix(false, true);
    } else {
      const cycle = Math.floor(time / 14), t = Math.min(1, (time % 14) / 1.2), sign = cycle % 2 ? -1 : 1;
      const side = sign * (2 * smooth(t) - 1);
      let roll = side * 3.5 * D * weight;
      hips.getWorldPosition(a); a.addScaledVector(right, side * .035 * weight);
      hips.parent.worldToLocal(a); hips.position.copy(a); hips.updateWorldMatrix(false, true);
      rotate(hips, forward, roll);
      // NPC and outfit rests have different leg lengths/ankle heights. Balance
      // the pelvis in that rest before solving; otherwise P3's free knee bends
      // 27° even though the same N1 pose gives only 8° on the player.
      for (let pass = 0; pass < 2; pass++) {
        let leftError = 0, rightError = 0, span = 0;
        for (let i = 0; i < legs.length; i++) {
          const leg = legs[i], free = (1 + (i ? side : -side)) * .5;
          leg.thigh.getWorldPosition(a); span += (i ? -1 : 1) * a.dot(right); a.sub(leg.target);
          const vertical = a.dot(up), horizontal2 = Math.max(0, a.lengthSq() - vertical * vertical);
          const bend = (3 + free * 5) * D * weight;
          const reach2 = leg.upper * leg.upper + leg.lower * leg.lower + 2 * leg.upper * leg.lower * Math.cos(bend);
          const error = Math.sqrt(Math.max(0, reach2 - horizontal2)) - vertical;
          if (i) rightError = error; else leftError = error;
        }
        const balance = Math.max(-12 * D, Math.min(12 * D, (leftError - rightError) / Math.max(.05, span)));
        rotate(hips, forward, balance * weight); roll += balance * weight;
      }
      // The two-bone solve preserves segment lengths and ankle/sole anchors.
      let lower = Infinity;
      for (let i = 0; i < legs.length; i++) {
        const leg = legs[i], free = (1 + (i ? side : -side)) * .5;
        leg.thigh.getWorldPosition(a); a.sub(leg.target);
        const vertical = a.dot(up), horizontal2 = Math.max(0, a.lengthSq() - vertical * vertical);
        const bend = (3 + free * 5) * D * weight;
        const reach2 = leg.upper * leg.upper + leg.lower * leg.lower + 2 * leg.upper * leg.lower * Math.cos(bend);
        lower = Math.min(lower, Math.sqrt(Math.max(0, reach2 - horizontal2)) - vertical);
      }
      // Use this rig's measured reach. A fixed 3 cm cap leaves the short
      // worker-uniform rig crouched at 13–16° instead of the intended 3°/8°.
      hips.getWorldPosition(a); a.addScaledVector(up, lower);
      hips.parent.worldToLocal(a); hips.position.copy(a); hips.updateWorldMatrix(false, true);
      rotate(bones[1], forward, -roll * .7);
      rotate(bones[3], forward, -roll * .3 - side * 2 * D * weight);
      const breath = Math.sin(time * Math.PI / 2) * .6 * D * weight;
      rotate(bones[1], right, breath * .5); rotate(bones[3], right, breath * .5);
      for (let i = 0; i < 2; i++) {
        const sideSign = i ? -1 : 1, offset = i ? 10 : 6;
        // Different outfit rests can point the retargeted elbows inward.
        // Aim from measured joints: upper-arm abduction 8°, elbow flex ~11°.
        // A small outward elbow plane also clears the graduation gown.
        const arm = bones[offset + 1], forearm = bones[offset + 2], hand = bones[offset + 3];
        arm.getWorldPosition(a); forearm.getWorldPosition(b); b.sub(a);
        c.copy(up).multiplyScalar(-Math.cos(8 * D)).addScaledVector(right, sideSign * Math.sin(8 * D));
        c.lerpVectors(b.normalize(), c, weight); orient(arm, b, c);
        forearm.getWorldPosition(a); hand.getWorldPosition(b); b.sub(a);
        c.copy(up).multiplyScalar(-Math.sqrt(1 - Math.sin(17 * D) ** 2 - Math.sin(6 * D) ** 2))
          .addScaledVector(right, sideSign * Math.sin(17 * D)).addScaledVector(forward, Math.sin(6 * D));
        c.lerpVectors(b.normalize(), c.normalize(), weight); orient(forearm, b, c);
        hand.getWorldQuaternion(current); b.set(0, 1, 0).applyQuaternion(current);
        c.copy(up).multiplyScalar(-1).addScaledVector(right, sideSign * Math.sin(21 * D)).addScaledVector(forward, Math.sin(10 * D)).normalize();
        c.lerpVectors(b.normalize(), c, weight); orient(hand, b, c);
      }
      const glanceTime = time % 11;
      if (glanceTime < 3) rotate(bones[5], up, Math.sin(Math.PI * glanceTime / 3) ** 2 * 2.5 * D * weight * (Math.floor(time / 11) % 2 ? -1 : 1));
    }
    for (const leg of legs) solve(leg);
    if (weight < 1) {
      hips.position.lerpVectors(hipBefore, hips.position, weight);
      for (let i = 0; i < bones.length; i++) bones[i].quaternion.slerpQuaternions(before[i], bones[i].quaternion, weight);
    }
    root.scale.set(sx, sy, sz);
  }
  return { restore, apply,
    get time() { return time; }, get influence() { return influence; },
    copyFrom(previous) {
      if (Number.isFinite(previous?.time)) time = previous.time;
      if (Number.isFinite(previous?.influence)) influence = previous.influence;
    },
  };
}
