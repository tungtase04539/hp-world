import * as THREE from 'three';
import { NPC5_JOINTS } from '../npc5/rig.js';

export const NPCM_CANONICAL = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'Talk', 'SitDown', 'Sit', 'Stand'];

const primary = { Hips: 'Spine02', Spine: 'neck', Head: 'head_end' };
const quaternion = a => new THREE.Quaternion().fromArray(a).normalize();
const vector = a => new THREE.Vector3().fromArray(a);
const multiply = (a, b) => a.clone().multiply(b).normalize();
const finiteArray = (a, size) => Array.isArray(a) && a.length === size && a.every(Number.isFinite);

function worldRotation(node) {
  const chain = [];
  for (let n = node; n; n = n.parent) chain.push(n);
  const q = new THREE.Quaternion();
  for (const n of chain.reverse()) q.multiply(n.quaternion).normalize();
  return q;
}

/** Capture an unanimated skeleton in metres, including its external armature.
 * world/dir follow NPC5_JOINTS. local/parents/root retain the information needed
 * to return local tracks, including donors whose armature has a .01 scale.
 * Leaves have a zero direction; their alignment is chosen at bake time.
 */
export function restFromSkeleton(skeleton) {
  if (!skeleton?.bones || skeleton.bones.length !== NPC5_JOINTS.length) throw Error('NPCM requires 24 joints');
  const bones = NPC5_JOINTS.map(name => {
    const matches = skeleton.bones.filter(b => b.name === name);
    if (matches.length !== 1) throw Error('missing/duplicate joint ' + name);
    return matches[0];
  });
  for (const bone of bones) bone.updateWorldMatrix(true, false);
  const parents = bones.map(b => bones.indexOf(b.parent));
  if (parents[0] !== -1 || parents.slice(1).some((p, i) => p < 0 || p > i)) throw Error('invalid NPCM hierarchy');
  const positions = bones.map(b => b.getWorldPosition(new THREE.Vector3()));
  const parent = bones[0].parent;
  const root = parent ? {
    translation: parent.getWorldPosition(new THREE.Vector3()).toArray(),
    rotation: worldRotation(parent).toArray(),
    scale: parent.getWorldScale(new THREE.Vector3()).toArray(),
  } : { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] };
  const dir = bones.map((bone, i) => {
    const children = bones.filter(b => b.parent === bone);
    const child = primary[bone.name] ? bones.find(b => b.name === primary[bone.name]) : children[0];
    if (!primary[bone.name] && children.length > 1) throw Error('ambiguous primary child ' + bone.name);
    if (child && child.parent !== bone) throw Error('invalid primary child ' + bone.name);
    return child ? positions[bones.indexOf(child)].clone().sub(positions[i]).normalize().toArray() : [0, 0, 0];
  });
  const rest = {
    joints: [...NPC5_JOINTS], world: bones.map(worldRotation).map(q => q.toArray()), dir,
    hipY: positions[0].y, parents, root,
    local: bones.map(b => ({ translation: b.position.toArray(), rotation: b.quaternion.toArray(), scale: b.scale.toArray() })),
  };
  validateRest(rest);
  return rest;
}

function validateRest(rest) {
  if (!rest || rest.joints?.length !== 24 || !rest.joints.every((n, i) => n === NPC5_JOINTS[i])) throw Error('invalid NPCM rest joints');
  if (!(rest.hipY > 0 && Number.isFinite(rest.hipY))) throw Error('invalid hip height');
  if (!finiteArray(rest.root?.translation, 3) || !finiteArray(rest.root?.rotation, 4) ||
      !finiteArray(rest.root?.scale, 3) || rest.root.scale.some(v => v <= 0)) throw Error('invalid rest root');
  for (let i = 0; i < 24; i++) {
    const p = rest.parents?.[i], local = rest.local?.[i];
    if (i === 0 ? p !== -1 : !Number.isInteger(p) || p < 0 || p >= i) throw Error('invalid rest parent ' + NPC5_JOINTS[i]);
    if (!finiteArray(rest.world?.[i], 4) || !finiteArray(rest.dir?.[i], 3) ||
        !finiteArray(local?.translation, 3) || !finiteArray(local?.rotation, 4) || !finiteArray(local?.scale, 3)) throw Error('invalid rest joint ' + NPC5_JOINTS[i]);
    if (Math.abs(Math.hypot(...rest.world[i]) - 1) > 1e-5 || local.scale.some(v => v <= 0)) throw Error('invalid rest transform ' + NPC5_JOINTS[i]);
  }
}

// Match NPCM0's shortest arc, including its deterministic antiparallel axis.
function shortestArc(from, to) {
  const a = vector(from), b = vector(to);
  if (!a.lengthSq() || !b.lengthSq()) return new THREE.Quaternion();
  a.normalize(); b.normalize();
  const d = THREE.MathUtils.clamp(a.dot(b), -1, 1);
  const axis = new THREE.Vector3();
  if (d < -1 + 1e-10) {
    axis.crossVectors(a, Math.abs(a.x) < .8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize();
    return new THREE.Quaternion(axis.x, axis.y, axis.z, 0);
  }
  axis.crossVectors(a, b);
  return new THREE.Quaternion(axis.x, axis.y, axis.z, 1 + d).normalize();
}

const perpendicular = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis));
const degrees = radians => radians * 180 / Math.PI;

function validateMethod(method) {
  if (method !== 'swing' && method !== 'swing-twist') throw Error('invalid retarget method ' + method);
}

/** World-space anatomical references, reconstructed from the existing manifest
 * locals. No positions extension or bone-frame roll convention is required.
 * vector is a unit geometric direction (zero when unavailable); weight is the
 * target knee's bend blend, or one for an unblended reference. Elbows are only
 * diagnostic: the 9–22 degree rest bends do not define reliable arm hinges.
 */
export function restReferences(rest) {
  validateRest(rest);
  const matrix = t => new THREE.Matrix4().compose(vector(t.translation), quaternion(t.rotation), vector(t.scale));
  const root = matrix(rest.root), worlds = [], positions = {};
  for (let i = 0; i < 24; i++) {
    const p = rest.parents[i];
    worlds[i] = (p < 0 ? root : worlds[p]).clone().multiply(matrix(rest.local[i]));
    positions[NPC5_JOINTS[i]] = new THREE.Vector3().setFromMatrixPosition(worlds[i]);
  }
  const direction = (from, to) => positions[to].clone().sub(positions[from]).normalize();
  const references = {};
  const put = (joint, v, reference, weight = 1) => {
    references[joint] = { joint, vector: v.clone().normalize().toArray(), reference, weight };
  };
  for (const side of ['Left', 'Right']) {
    const thigh = direction(side + 'UpLeg', side + 'Leg'), shin = direction(side + 'Leg', side + 'Foot');
    const normal = thigh.clone().add(shin).normalize();
    const weight = THREE.MathUtils.clamp((degrees(thigh.angleTo(shin)) - 10) / 10, 0, 1);
    const toe = direction(side + 'Foot', side + 'ToeBase');
    // Blend unit projected directions: otherwise the hinge term's magnitude
    // (2*sin(bend/2)) would introduce a second, unintended bend weight.
    const knee = normal.lengthSq() ? perpendicular(toe, normal).normalize().multiplyScalar(1 - weight)
      .addScaledVector(perpendicular(thigh.clone().sub(shin), normal).normalize(), weight).normalize() : new THREE.Vector3();
    put(side + 'UpLeg', knee, 'knee-forward', weight);
    put(side + 'Leg', knee, 'knee-forward', weight);
    put(side + 'Foot', shin, 'shin');
    put(side + 'Shoulder', direction('Spine', 'neck'), 'body-up');
    const upper = direction(side + 'Arm', side + 'ForeArm'), lower = direction(side + 'ForeArm', side + 'Hand');
    const elbow = new THREE.Vector3().crossVectors(upper, lower).normalize();
    put(side + 'Arm', elbow, 'elbow-plane-report-only', 0);
    put(side + 'ForeArm', elbow, 'elbow-plane-report-only', 0);
  }
  put('Hips', direction('LeftUpLeg', 'RightUpLeg'), 'hip-line');
  for (const name of ['Spine02', 'Spine01', 'Spine', 'neck']) put(name, direction('LeftArm', 'RightArm'), 'shoulder-line');
  put('Head', direction('Head', 'headfront'), 'headfront');
  return NPC5_JOINTS.map(joint => references[joint] ?? { joint, vector: [0, 0, 0], reference: 'parent', weight: 0 });
}

/** R maps the target rest geometry onto the donor rest geometry. Twist is the
 * signed projected-reference angle about the donor bone axis, after the same
 * shortest arc used by NPCM0. It never compares bind-frame orientations.
 */
export function restAlignment(donorRest, bodyRest, { method = 'swing-twist' } = {}) {
  validateMethod(method);
  validateRest(donorRest); validateRest(bodyRest);
  if (!donorRest.parents.every((p, i) => p === bodyRest.parents[i])) throw Error('joint hierarchy mismatch');
  const donor = restReferences(donorRest), body = restReferences(bodyRest), rows = [];
  for (let i = 0; i < 24; i++) {
    const joint = NPC5_JOINTS[i], swing = shortestArc(bodyRest.dir[i], donorRest.dir[i]);
    let alignment = swing.clone(), twistDeg = 0, reference = body[i].reference, weight = body[i].weight;
    let elbowPlaneDeg;
    const leaf = !vector(bodyRest.dir[i]).lengthSq() || !vector(donorRest.dir[i]).lengthSq();
    if (leaf) {
      const parent = rows[bodyRest.parents[i]];
      if (method === 'swing-twist' && parent) {
        alignment = quaternion(parent.quaternion); twistDeg = parent.twistDeg; weight = parent.weight;
      }
      reference = 'parent';
    } else {
      const axis = vector(donorRest.dir[i]).normalize();
      const a = perpendicular(vector(body[i].vector).applyQuaternion(swing), axis);
      const b = perpendicular(vector(donor[i].vector), axis);
      const reportOnly = reference === 'elbow-plane-report-only';
      if (a.length() < .2 || b.length() < .2) {
        reference = 'degenerate';
        if (reportOnly) elbowPlaneDeg = 0;
      } else {
        a.normalize(); b.normalize();
        const theta = Math.atan2(axis.dot(new THREE.Vector3().crossVectors(a, b)), THREE.MathUtils.clamp(a.dot(b), -1, 1));
        // The packet's baseline reports the residual donor->body angle. The
        // quaternion applies its inverse, the corrective body->donor angle.
        if (reportOnly) elbowPlaneDeg = -degrees(theta);
        else if (method === 'swing-twist') {
          twistDeg = -degrees(theta);
          alignment = multiply(new THREE.Quaternion().setFromAxisAngle(axis, theta), swing);
        }
      }
    }
    rows.push({ joint, swingDeg: degrees(swing.angleTo(new THREE.Quaternion())), twistDeg, reference, weight,
      quaternion: alignment.toArray(), ...(elbowPlaneDeg === undefined ? {} : { elbowPlaneDeg }) });
  }
  return rows;
}

/** Bake once at load/build time; normal AnimationMixer playback allocates no
 * retarget objects per frame. World correction is Wd * inv(WdRest) * align * WtRest.
 * Retain source keys and exact 30 Hz comparison samples, then interpolate local
 * quaternion tracks during playback. This never changes the input clip/rests.
 */
export function restCompensateClip(clip, donorRest, bodyRest, { hipScale = bodyRest.hipY / donorRest.hipY, method = 'swing-twist' } = {}) {
  validateMethod(method);
  validateRest(donorRest); validateRest(bodyRest);
  if (!Number.isFinite(hipScale) || hipScale <= 0) throw Error('invalid hipScale');
  if (!(clip instanceof THREE.AnimationClip) || !Number.isFinite(clip.duration) || clip.duration < 0) throw Error('invalid animation clip');
  if (!donorRest.parents.every((p, i) => p === bodyRest.parents[i])) throw Error('joint hierarchy mismatch');
  const samplers = new Map(), times = new Set([0, clip.duration]);
  for (let i = 0; i <= Math.floor(clip.duration * 30 + 1e-4); i++) if (i / 30 <= clip.duration) times.add(i / 30);
  for (const track of clip.tracks) {
    const match = /^(.*)\.(quaternion|position|scale)$/.exec(track.name);
    if (!match || !NPC5_JOINTS.includes(match[1])) throw Error('unsupported joint track ' + track.name);
    if (samplers.has(track.name)) throw Error('duplicate joint track ' + track.name);
    samplers.set(track.name, track.createInterpolant());
    for (const t of track.times) {
      if (!Number.isFinite(t) || t < 0 || t > clip.duration) throw Error('invalid key time ' + track.name);
      times.add(t);
    }
    if (!Array.from(track.values).every(Number.isFinite)) throw Error('nonfinite track ' + track.name);
  }
  const clock = [...times].sort((a, b) => a - b);
  // Preserve the original operations exactly for the NPCM0 control.
  const alignment = method === 'swing-twist' ? restAlignment(donorRest, bodyRest, { method }) : null;
  const correction = NPC5_JOINTS.map((_, i) => multiply(
    multiply(quaternion(donorRest.world[i]).invert(), alignment ? quaternion(alignment[i].quaternion)
      : shortestArc(bodyRest.dir[i], donorRest.dir[i])), quaternion(bodyRest.world[i])));
  const rotations = NPC5_JOINTS.map(() => []), hips = [];
  const donorRootQ = quaternion(donorRest.root.rotation), targetRootQ = quaternion(bodyRest.root.rotation);
  const donorRootP = vector(donorRest.root.translation), donorRootS = vector(donorRest.root.scale);
  const targetRootP = vector(bodyRest.root.translation), targetRootS = vector(bodyRest.root.scale);
  for (const time of clock) {
    const donorWorld = [], targetWorld = [];
    for (let i = 0; i < 24; i++) {
      const name = NPC5_JOINTS[i], p = donorRest.parents[i];
      const sampled = samplers.get(name + '.quaternion')?.evaluate(time) ?? donorRest.local[i].rotation;
      donorWorld[i] = multiply(p < 0 ? donorRootQ : donorWorld[p], quaternion(sampled));
      targetWorld[i] = multiply(donorWorld[i], correction[i]);
      const local = multiply((p < 0 ? targetRootQ : targetWorld[p]).clone().invert(), targetWorld[i]);
      const previous = rotations[i];
      if (previous.length && local.dot(new THREE.Quaternion().fromArray(previous, previous.length - 4)) < 0) local.set(-local.x, -local.y, -local.z, -local.w);
      previous.push(...local.toArray());
    }
    const sourcePosition = samplers.get('Hips.position')?.evaluate(time) ?? donorRest.local[0].translation;
    const wp = vector(sourcePosition).multiply(donorRootS).applyQuaternion(donorRootQ).add(donorRootP).multiplyScalar(hipScale);
    hips.push(...wp.sub(targetRootP).applyQuaternion(targetRootQ.clone().invert()).divide(targetRootS).toArray());
  }
  // Float64 sample clocks avoid a near-duplicate Float32 time replacing a 30 Hz
  // sample; values retain full build precision until optional GLB serialization.
  const tracks = NPC5_JOINTS.map((name, i) => {
    const track = new THREE.QuaternionKeyframeTrack(name + '.quaternion', clock, rotations[i]);
    track.times = new Float64Array(clock); track.values = new Float64Array(rotations[i]);
    return track;
  });
  const position = new THREE.VectorKeyframeTrack('Hips.position', clock, hips);
  position.times = new Float64Array(clock); position.values = new Float64Array(hips);
  tracks.push(position);
  return new THREE.AnimationClip(clip.name, clip.duration, tracks, clip.blendMode);
}

export function compensateAll(clips, donorRest, bodyRest, options) {
  return clips.map(clip => restCompensateClip(clip, donorRest, bodyRest, options));
}
