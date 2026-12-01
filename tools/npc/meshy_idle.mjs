// Offline Meshy idle extraction and FK review. Source GLBs never enter the build.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from '../../lib/three.module.js';
import { numericRig, pinnedAsset, hash } from './extract_n1_idle.mjs';
import { retargetMaleIdleClip } from '../../js/npc_idle_variant.js';

export const MALE_BODIES = ['npc4_P3_l0_f0.glb', 'npc4_P3_l0_f1.glb', 'npc4_P4_l0_f0.glb', 'npc4_P5_l0_f0.glb',
  'N1_Nam.glb', 'n2s/N1_body_male.glb', ...['hs', 'hsw', 'cn', 'le'].map(k => `n2/nq_${k}_male.glb`)];
// Numeric gates + native front/side review + actual skinned hand/body tests.
export const SHORTLIST = Object.freeze(['Idle_11', 'Idle_12']);
export function rigFromNumeric(rig) {
  const nodes = rig.nodes.map(n => {
    const o = n.bone ? new THREE.Bone() : new THREE.Group(); o.name = n.name;
    o.position.fromArray(n.position); o.quaternion.fromArray(n.quaternion); o.scale.fromArray(n.scale);
    if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
    return o;
  });
  rig.nodes.forEach((n, i) => n.children.forEach(k => nodes[i].add(nodes[k])));
  const scene = new THREE.Group(); rig.roots.forEach(i => scene.add(nodes[i]));
  const animations = rig.clips.map(c => new THREE.AnimationClip(c.name, -1, c.tracks.map(t => {
    const Track = t.path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
    return new Track(`${t.bone}.${{ rotation: 'quaternion', translation: 'position', scale: 'scale' }[t.path]}`,
      t.times, t.values, t.interpolation === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
  })));
  scene.updateMatrixWorld(true); return { scene, animations };
}

function checkSpine(rig) {
  for (const [parent, child] of [['Hips', 'Spine02'], ['Spine02', 'Spine01'], ['Spine01', 'Spine'], ['Spine', 'neck']]) {
    const n = rig.nodes.find(n => n.name === parent);
    if (!n?.children.some(i => rig.nodes[i].name === child)) throw new Error(`meshy_spine:${parent}/${child}`);
  }
}

// Douglas–Peucker in quaternion space. Retained keys reproduce the original
// interpolant within 0.08 degrees (positions within 0.005 carrier centimetres).
function compact(track) {
  const rotation = track.path === 'rotation', size = rotation ? 4 : 3;
  const keep = new Set([0, track.times.length - 1]);
  const a = new THREE.Quaternion(), b = new THREE.Quaternion(), q = new THREE.Quaternion(), actual = new THREE.Quaternion();
  function reduce(lo, hi) {
    let worst = rotation ? .08 : .005, index = -1;
    if (rotation) { a.fromArray(track.values, lo * size); b.fromArray(track.values, hi * size); }
    for (let i = lo + 1; i < hi; i++) {
      const t = (track.times[i] - track.times[lo]) / (track.times[hi] - track.times[lo]);
      const error = rotation
        ? THREE.MathUtils.radToDeg(q.slerpQuaternions(a, b, t).angleTo(actual.fromArray(track.values, i * size)))
        : Math.hypot(...[0, 1, 2].map(k => track.values[i * size + k] - THREE.MathUtils.lerp(track.values[lo * size + k], track.values[hi * size + k], t)));
      if (error > worst) { worst = error; index = i; }
    }
    if (index >= 0) { keep.add(index); reduce(lo, index); reduce(index, hi); }
  }
  reduce(0, track.times.length - 1);
  const indices = [...keep].sort((a, b) => a - b), round = n => Math.round(n * 1e5) / 1e5;
  return { ...track, times: indices.map(i => round(track.times[i])),
    values: indices.flatMap(i => track.values.slice(i * size, (i + 1) * size).map(round)) };
}

export async function extractCandidates(inputs, { blendSeconds = .6, alignArms = true, alignLegs = false,
  folders = ['idle_a', 'idle_b', 't2m_1_rt', 't2m_2_rt'] } = {}) {
  const candidates = [];
  for (const folder of folders) {
    const dir = path.join(inputs, folder), files = fs.readdirSync(dir).filter(n => n.endsWith('.glb'));
    if (files.length !== 1) throw new Error(`expected_one_glb:${folder}`);
    const bytes = fs.readFileSync(path.join(dir, files[0])), rig = await numericRig(bytes);
    checkSpine(rig);
    for (const clip of rig.clips) {
      const duration = Math.max(...clip.tracks.map(t => t.times.at(-1)));
      const tracks = clip.tracks.filter(t => t.path === 'rotation' || (t.bone === 'Hips' && t.path === 'translation')).map(t => {
        const n = rig.nodes.find(n => n.name === t.bone), values = [...t.values], rotation = t.path === 'rotation', size = rotation ? 4 : 3;
        const q = new THREE.Quaternion(), first = new THREE.Quaternion().fromArray(values);
        // End-only smooth blend closes the actual source motion; no pose layers,
        // head damping, yaw removal, or synthesized weight shifts.
        for (let i = 0; i < t.times.length; i++) {
          const x = Math.max(0, Math.min(1, (t.times[i] - duration + blendSeconds) / blendSeconds)), w = x * x * (3 - 2 * x);
          if (rotation) q.fromArray(values, i * size).normalize().slerp(first, w).normalize().toArray(values, i * size);
          else for (let k = 0; k < size; k++) values[i * size + k] = THREE.MathUtils.lerp(values[i * size + k], values[k], w);
        }
        // Float32 time accessors can end a few ns before duration.
        values.splice(values.length - size, size, ...values.slice(0, size));
        return compact({ bone: t.bone, path: t.path, rest: rotation ? n.quaternion : n.position,
          times: t.times, values, interpolation: t.interpolation });
      });
      if (tracks.length !== 25) throw new Error(`expected_24_rotations_and_hips:${folder}/${clip.name}`);
      const id = folder.startsWith('t2m') ? folder.replace('_rt', '') : clip.name;
      const candidate = { id, schema: 1, source: { folder, file: files[0], sha256: hash(bytes), clip: clip.name,
        license: 'Meshy paid output; attached LICENSE_NOTE.md (2026-10-24)' }, name: 'Idle', duration,
        loopBlendSeconds: blendSeconds, tracks };
      if (alignArms) candidate.armWorld = armWorldTracks(rig, candidate);
      if (alignLegs) candidate.legWorld = legWorldTracks(rig, candidate);
      candidates.push(candidate);
    }
  }
  if (folders.length === 4 && candidates.length !== 14) throw new Error(`candidate_count:${candidates.length}`);
  return candidates;
}

export function retargetClip(gltf, data) {
  return retargetMaleIdleClip(gltf, data);
}

// Source world rotations plus rest directions let each target align its own
// shoulder -> upper arm -> forearm without losing the carrier's motion. Hands
// share the correction so the wrist does not inherit a different rest twist.
export function armWorldTracks(rig, data) {
  return limbWorldTracks(rig, data, ['Shoulder', 'Arm', 'ForeArm', 'Hand']);
}

// Leg rests differ just as much as arm rests (P3's right bind knee is 25°).
// Capture the carrier's world motion, then align each target's bind direction.
export function legWorldTracks(rig, data) {
  return limbWorldTracks(rig, data, ['UpLeg', 'Leg', 'Foot']);
}

function limbWorldTracks(rig, data, parts) {
  const g = rigFromNumeric(rig);
  const arms = ['Left', 'Right'].flatMap(side => parts.map((part, i) => {
    const bone = g.scene.getObjectByName(side + part);
    const child = i < parts.length - 1 ? g.scene.getObjectByName(side + parts[i + 1])
      : parts[i] === 'Foot' ? g.scene.getObjectByName(side + 'ToeBase') : null;
    const axis = child ? child.position.clone().normalize() : new THREE.Vector3(0, 1, 0);
    return { bone, restWorld: bone.getWorldQuaternion(new THREE.Quaternion()).toArray(), axis: axis.toArray(), values: [] };
  }));
  const times = Array.from({ length: Math.ceil(data.duration * 60) + 1 }, (_, i) => Math.min(i / 60, data.duration));
  const mixer = new THREE.AnimationMixer(g.scene); mixer.clipAction(retargetClip(g, data)).play();
  const q = new THREE.Quaternion();
  for (const time of times) {
    // LoopOnce is unnecessary: the closed endpoint equals the first frame.
    mixer.setTime(time); g.scene.updateMatrixWorld(true);
    for (const a of arms) a.bone.getWorldQuaternion(q).normalize().toArray(a.values, a.values.length);
  }
  mixer.stopAllAction(); mixer.uncacheRoot(g.scene);
  return arms.map(a => {
    a.values.splice(-4, 4, ...a.values.slice(0, 4));
    return { ...compact({ bone: a.bone.name, path: 'rotation', times, values: a.values }), restWorld: a.restWorld, axis: a.axis };
  });
}

const deg = THREE.MathUtils.radToDeg;
function reversals(values, threshold = 5) {
  let count = 0, direction = 0, extreme = values[0];
  for (const value of values) {
    if (!direction) { if (Math.abs(value - extreme) > threshold) { direction = Math.sign(value - extreme); extreme = value; } }
    else if ((value - extreme) * direction >= 0) extreme = value;
    else if (Math.abs(value - extreme) > threshold) { count++; direction *= -1; extreme = value; }
  }
  return count;
}
function statistics(values) {
  const unwrapped = [values[0]];
  for (let i = 1; i < values.length; i++) unwrapped[i] = unwrapped[i - 1] + Math.atan2(Math.sin(values[i] - values[i - 1]), Math.cos(values[i] - values[i - 1]));
  const degrees = unwrapped.map(deg); let maxReversals4s = 0;
  for (let i = 0; i + 240 < degrees.length; i += 1) maxReversals4s = Math.max(maxReversals4s, reversals(degrees.slice(i, i + 241)));
  return { range: Math.max(...degrees) - Math.min(...degrees), maxReversals4s,
    speed: Math.max(...degrees.slice(1).map((v, i) => Math.abs(v - degrees[i]) * 60)) };
}

export function measureClip(gltf, clip, seconds = Math.max(16, clip.duration * 2)) {
  const root = gltf.scene, mixer = new THREE.AnimationMixer(root), action = mixer.clipAction(clip).play();
  const bones = []; root.traverse(b => { if (b.isBone) bones.push(b); });
  const sample = { head: [], hips: [], leftFoot: [], rightFoot: [] }, feet = [[], []];
  const p = n => root.getObjectByName(n).getWorldPosition(new THREE.Vector3());
  const yaw = v => Math.atan2(v.x, v.z), up = new THREE.Vector3(0, 1, 0);
  let handFaceCm = Infinity, pointingFrames = 0, maxHeadAngularSpeed = 0, maxHeadAxisSpeed = 0, previousHead = null;
  const head = root.getObjectByName('Head'), axis = new THREE.Vector3(), prevAxes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const hx = new THREE.Vector3(), hy = new THREE.Vector3(), hz = new THREE.Vector3(), hm = new THREE.Matrix4();
  const hq = new THREE.Quaternion(), priorHeadQ = new THREE.Quaternion();
  for (let f = 0; f <= Math.ceil(seconds * 60); f++) {
    mixer.setTime(f / 60); root.updateMatrixWorld(true);
    sample.head.push(yaw(p('headfront').sub(p('Head'))));
    sample.hips.push(yaw(p('LeftUpLeg').sub(p('RightUpLeg')).cross(up)));
    for (const [i, side] of ['Left', 'Right'].entries()) {
      const foot = p(side + 'Foot'), toe = p(side + 'ToeBase');
      sample[i ? 'rightFoot' : 'leftFoot'].push(yaw(toe.clone().sub(foot)));
      feet[i].push([foot, toe]);
      handFaceCm = Math.min(handFaceCm, p(side + 'Hand').distanceTo(p('Head')) * 100);
      const arm = p(side + 'ForeArm').sub(p(side + 'Arm')), forearm = p(side + 'Hand').sub(p(side + 'ForeArm'));
      if (arm.angleTo(new THREE.Vector3(0, -1, 0)) > Math.PI / 3 && arm.angleTo(forearm) < Math.PI / 6) pointingFrames++;
    }
    for (let k = 0; k < 3; k++) {
      axis.setFromMatrixColumn(head.matrixWorld, k).normalize();
      if (previousHead !== null) maxHeadAxisSpeed = Math.max(maxHeadAxisSpeed, deg(axis.angleTo(prevAxes[k])) * 60);
      prevAxes[k].copy(axis);
    }
    // Remove cosmetic shear continuously before measuring the full angular
    // velocity, rather than using only yaw or decomposing a sheared matrix.
    hx.setFromMatrixColumn(head.matrixWorld, 0).normalize(); hy.setFromMatrixColumn(head.matrixWorld, 1);
    hy.addScaledVector(hx, -hy.dot(hx)).normalize(); hz.crossVectors(hx, hy);
    hq.setFromRotationMatrix(hm.makeBasis(hx, hy, hz)).normalize();
    if (previousHead !== null) maxHeadAngularSpeed = Math.max(maxHeadAngularSpeed, deg(priorHeadQ.angleTo(hq)) * 60);
    priorHeadQ.copy(hq);
    previousHead = f;
  }
  // NPCIDLE2's foot marker is the ankle. Also report toe travel separately:
  // a toe can travel as the planted foot pivots. Exact horizontal diameters
  // are independent of which frame happens to be first.
  let footSlidingCm = 0, toeTravelCm = 0;
  for (const frames of feet) for (const joint of [0, 1]) {
    for (let i = 0; i < frames.length; i++) for (let j = i + 1; j < frames.length; j++) {
      const a = frames[i][joint], b = frames[j][joint];
      const travel = Math.hypot(a.x - b.x, a.z - b.z) * 100;
      if (joint === 0) footSlidingCm = Math.max(footSlidingCm, travel);
      else toeTravelCm = Math.max(toeTravelCm, travel);
    }
  }
  mixer.stopAllAction();
  action.reset().setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play(); mixer.setTime(0); root.updateMatrixWorld(true);
  const first = bones.map(b => [0, 1, 2].map(k => new THREE.Vector3().setFromMatrixColumn(b.matrixWorld, k).normalize()));
  const firstPositions = bones.map(b => b.getWorldPosition(new THREE.Vector3()));
  mixer.setTime(clip.duration); root.updateMatrixWorld(true);
  let seamDeg = 0, seamCm = 0;
  bones.forEach((b, i) => {
    seamCm = Math.max(seamCm, b.getWorldPosition(new THREE.Vector3()).distanceTo(firstPositions[i]) * 100);
    for (let k = 0; k < 3; k++) seamDeg = Math.max(seamDeg, deg(first[i][k].angleTo(axis.setFromMatrixColumn(b.matrixWorld, k).normalize())));
  });
  mixer.stopAllAction(); mixer.uncacheRoot(root);
  return { axes: Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, statistics(v)])),
    maxHeadAngularSpeed, maxHeadAxisSpeed, footSlidingCm, toeTravelCm, seamDeg, seamCm,
    gestures: { handFaceCm, pointing: pointingFrames > 30 } };
}

export function failures(m) {
  return [m.axes.head.range > 25 && 'head range >25deg', m.axes.head.maxReversals4s > 2 && 'head reversals >2/4s',
    Math.max(m.axes.head.speed, m.maxHeadAngularSpeed) > 45 && 'head speed >45deg/s',
    m.footSlidingCm > 2 && 'foot sliding >2cm', m.seamDeg > 1 && 'loop seam >1deg',
    m.gestures.handFaceCm < 22 && 'hand near face', m.gestures.pointing && 'pointing'].filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [inputs, out] = process.argv.slice(2);
  if (!inputs || !out) throw new Error('usage: node tools/npc/meshy_idle.mjs INPUTS OUT');
  fs.mkdirSync(out, { recursive: true });
  const candidates = await extractCandidates(inputs), rows = [];
  if (process.argv.includes('--ship')) for (const [i, id] of SHORTLIST.entries()) {
    const data = { ...candidates.find(c => c.id === id), variant: `M${i + 1}` };
    fs.writeFileSync(new URL(`../../content/npc4/idle_male_m${i + 1}.json`, import.meta.url), JSON.stringify(data) + '\n');
  }
  const rigs = [];
  for (const folder of ['assets', 'assets_lite']) for (const body of MALE_BODIES)
    rigs.push({ file: `${folder}/${body}`, rig: await numericRig(pinnedAsset(`${folder}/${body}`)) });
  for (const candidate of candidates) {
    fs.writeFileSync(path.join(out, candidate.id + '.json'), JSON.stringify(candidate) + '\n');
    for (const { file, rig } of rigs) {
      const g = rigFromNumeric(rig); if (file.includes('npc4_P3')) g.scene.scale.x = .93;
      const metrics = measureClip(g, retargetClip(g, candidate));
      rows.push({ id: candidate.id, file, bytes: Buffer.byteLength(JSON.stringify(candidate) + '\n'), ...metrics, rejected: failures(metrics) });
    }
    const own = rows.filter(r => r.id === candidate.id);
    console.log(JSON.stringify({ id: candidate.id, bytes: own[0].bytes,
      head: Math.max(...own.map(r => r.axes.head.range)), speed: Math.max(...own.map(r => Math.max(r.axes.head.speed, r.maxHeadAngularSpeed))),
      slide: Math.max(...own.map(r => r.footSlidingCm)), rejected: [...new Set(own.flatMap(r => r.rejected))] }));
    fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(rows, null, 2) + '\n');
  }
}
