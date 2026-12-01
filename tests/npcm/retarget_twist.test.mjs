import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const THREE = await import('three');
// Namespace imports let the unchanged base reach the measured regressions.
const retarget = await import('../../js/npcm/retarget.js');
const bank = await import('../../tools/npcm/clipbank.mjs');
const { NPC5_JOINTS: names } = await import('../../js/npc5/rig.js');
const { boneDirError, footSlide } = await import('../../tools/npcm/feasibility/retarget.mjs');
const rad = d => d * Math.PI / 180, deg = r => r * 180 / Math.PI;
const v = a => new THREE.Vector3().fromArray(a);
const q = a => new THREE.Quaternion().fromArray(a).normalize();
const axisQ = (axis, d) => new THREE.Quaternion().setFromAxisAngle(axis, rad(d));
const parents = [-1, 0, 1, 2, 3, 0, 5, 6, 7, 0, 9, 10, 11, 12, 13, 14, 11, 16, 17, 17, 11, 20, 21, 22];
const primary = { Hips: 'Spine02', Spine: 'neck', Head: 'head_end' };
const knees = ['LeftUpLeg', 'LeftLeg', 'RightUpLeg', 'RightLeg'];
const measured = [...knees, 'LeftFoot', 'RightFoot', 'Hips', 'Spine02', 'Head'];
const childOf = name => primary[name] ?? names.find((_, i) => names[parents[i]] === name);
const perpendicular = (a, axis) => a.clone().addScaledVector(axis, -a.dot(axis));
const poseQ = joint => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(new THREE.Matrix4().fromArray(joint.matrix))).normalize();

function rigFromRest(rest) {
  const root = new THREE.Group();
  root.position.fromArray(rest.root.translation); root.quaternion.fromArray(rest.root.rotation); root.scale.fromArray(rest.root.scale);
  const bones = names.map((name, i) => {
    const b = new THREE.Bone(), r = rest.local[i]; b.name = name;
    b.position.fromArray(r.translation); b.quaternion.fromArray(r.rotation); b.scale.fromArray(r.scale); return b;
  });
  bones.forEach((b, i) => (parents[i] < 0 ? root : bones[parents[i]]).add(b));
  root.updateMatrixWorld(true);
  const reference = { rootTransform: { ...rest.root, matrix: root.matrixWorld.toArray() }, joints: Object.fromEntries(bones.map((b, i) => [b.name, {
    ...rest.local[i], parent: names[parents[i]] ?? null, worldPosition: b.getWorldPosition(new THREE.Vector3()).toArray(),
    worldQuaternion: b.getWorldQuaternion(new THREE.Quaternion()).toArray(), matrix: b.matrixWorld.toArray(),
  }])) };
  return { root, skeleton: new THREE.Skeleton(bones), rest, reference };
}

function synthetic({ outward = 0, bend = 8, roll = 0 } = {}) {
  const positions = {
    Hips: [0, 1, 0], Spine02: [0, 1.14, 0], Spine01: [0, 1.28, 0], Spine: [0, 1.42, 0],
    neck: [0, 1.57, 0], Head: [0, 1.66, 0], head_end: [0, 1.82, 0], headfront: [0, 1.70, .12],
  };
  const rotations = {}, markerForward = {};
  for (const [side, sign] of [['Left', 1], ['Right', -1]]) {
    const thigh = new THREE.Vector3(0, -1, 0), out = axisQ(thigh, sign * outward);
    const shin = thigh.clone().applyQuaternion(axisQ(new THREE.Vector3(1, 0, 0), bend)).applyQuaternion(out);
    const hip = new THREE.Vector3(sign * .12, 1, 0), knee = hip.clone().addScaledVector(thigh, .42);
    const foot = knee.clone().addScaledVector(shin, .42), toe = foot.clone().add(new THREE.Vector3(0, 0, .16).applyQuaternion(out));
    for (const [part, p] of [['UpLeg', hip], ['Leg', knee], ['Foot', foot], ['ToeBase', toe]]) positions[side + part] = p.toArray();
    const downFrame = axisQ(new THREE.Vector3(1, 0, 0), 180);
    rotations[side + 'UpLeg'] = out.clone().multiply(downFrame);
    rotations[side + 'Leg'] = out.clone().multiply(axisQ(new THREE.Vector3(1, 0, 0), bend)).multiply(downFrame);
    rotations[side + 'Foot'] = out.clone().multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)));
    // Construction-defined kneecap offsets: six centimetres in the hinge plane.
    const forward = thigh.clone().sub(shin).normalize();
    markerForward[side + 'UpLeg'] = forward.clone(); markerForward[side + 'Leg'] = forward.clone();
    positions[side + 'Shoulder'] = [sign * .10, 1.47, 0]; positions[side + 'Arm'] = [sign * .22, 1.47, 0];
    positions[side + 'ForeArm'] = [sign * .45, 1.39, 0]; positions[side + 'Hand'] = [sign * .68, 1.25, .03];
  }
  const world = names.map((name, i) => {
    const child = childOf(name), direction = child ? v(positions[child]).sub(v(positions[name])).normalize() : null;
    const rotation = rotations[name]?.clone() ?? (direction ? new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction) : rotations[names[parents[i]]]?.clone() ?? new THREE.Quaternion());
    rotations[name] = rotation.clone();
    return roll ? axisQ(direction ?? v(positions[name]).sub(v(positions[names[parents[i]]])).normalize(), roll).multiply(rotation) : rotation;
  });
  const rest = {
    joints: [...names], parents: [...parents], root: { translation: [0, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }, hipY: 1,
    world: world.map(r => r.toArray()), dir: names.map(name => childOf(name) ? v(positions[childOf(name)]).sub(v(positions[name])).normalize().toArray() : [0, 0, 0]),
    local: names.map((name, i) => {
      const p = parents[i], inverse = p < 0 ? new THREE.Quaternion() : world[p].clone().invert();
      return { translation: v(positions[name]).sub(p < 0 ? new THREE.Vector3() : v(positions[names[p]])).applyQuaternion(inverse).toArray(),
        rotation: inverse.clone().multiply(world[i]).toArray(), scale: [1, 1, 1] };
    }),
  };
  return { ...rigFromRest(rest), markerForward };
}

function walk(rig) {
  const times = Array.from({ length: 30 }, (_, i) => i / 30), values = names.map(() => []);
  for (const time of times) {
    const world = rig.rest.world.map(q);
    for (const [side, phase] of [['Left', 0], ['Right', Math.PI]]) {
      const t = time * Math.PI * 2 + phase;
      const hip = axisQ(new THREE.Vector3(1, 0, 0), 25 * Math.sin(t));
      const knee = axisQ(new THREE.Vector3(1, 0, 0), 25 * (1 + Math.cos(t)));
      for (const part of ['UpLeg', 'Leg', 'Foot', 'ToeBase']) {
        const i = names.indexOf(side + part);
        world[i] = hip.clone().multiply(part === 'UpLeg' ? new THREE.Quaternion() : knee).multiply(q(rig.rest.world[i]));
      }
    }
    world.forEach((r, i) => values[i].push(...(parents[i] < 0 ? r : world[parents[i]].clone().invert().multiply(r)).toArray()));
  }
  return new THREE.AnimationClip('Walk', times.at(-1), names.map((name, i) => new THREE.QuaternionKeyframeTrack(name + '.quaternion', times, values[i])));
}

function markers(sourceFrames, targetFrames, donor, body, referencesD = donor.markerForward, referencesT = body.markerForward) {
  let max = 0;
  for (let f = 0; f < sourceFrames.length; f++) for (const name of Object.keys(referencesD)) {
    const i = names.indexOf(name), target = targetFrames[f].joints, source = sourceFrames[f].joints;
    const axis = v(target[childOf(name)].worldPosition).sub(v(target[name].worldPosition)).normalize();
    const carry = (ref, rest, frame) => ref.clone().multiplyScalar(.06).applyQuaternion(q(rest.world[i]).invert()).applyQuaternion(poseQ(frame[name]));
    const a = perpendicular(carry(referencesD[name], donor.rest, source), axis), b = perpendicular(carry(referencesT[name], body.rest, target), axis);
    if (a.length() < .012 || b.length() < .012) continue;
    max = Math.max(max, deg(a.angleTo(b)));
  }
  return max;
}

// Independent geometric oracle also works when boneTwistError is absent on base.
function kneeReferences(rig) {
  const result = {}, p = name => v(rig.reference.joints[name].worldPosition);
  for (const side of ['Left', 'Right']) {
    const thigh = p(side + 'Leg').sub(p(side + 'UpLeg')).normalize(), shin = p(side + 'Foot').sub(p(side + 'Leg')).normalize();
    const normal = thigh.clone().add(shin).normalize(), weight = Math.max(0, Math.min(1, (deg(thigh.angleTo(shin)) - 10) / 10));
    const forward = perpendicular(p(side + 'ToeBase').sub(p(side + 'Foot')).normalize(), normal).multiplyScalar(1 - weight)
      .addScaledVector(perpendicular(thigh.clone().sub(shin), normal), weight).normalize();
    for (const part of ['UpLeg', 'Leg']) result[side + part] = forward.clone();
  }
  return result;
}

function compare(donor, body, clip, options) {
  const corrected = retarget.restCompensateClip(clip, donor.rest, body.rest, options);
  const times = Array.from({ length: Math.floor(clip.duration * 30 + 1e-4) + 1 }, (_, i) => i / 30);
  const source = bank.sampleRig(donor, clip, times), frames = bank.sampleRig(body, corrected, times);
  return { corrected, source, frames, bone: boneDirError(source, frames, donor.reference, body.reference).maxDeg, slide: footSlide(frames) };
}

test('synthetic outward knees: geometric markers expose twist invisible to primary bone directions', t => {
  const donor = synthetic(), body = synthetic({ outward: 40, bend: 25 }), clip = walk(donor);
  const swing = compare(donor, body, clip, { method: 'swing' }), fixed = compare(donor, body, clip);
  const oldError = markers(swing.source, swing.frames, donor, body), newError = markers(fixed.source, fixed.frames, donor, body);
  t.diagnostic(JSON.stringify({ swingMarkerDeg: oldError, fixedMarkerDeg: newError, swingBoneDeg: swing.bone, fixedBoneDeg: fixed.bone, slideDeltaMm: fixed.slide - swing.slide }));
  assert.ok(oldError > 25, `swing marker ${oldError}`); assert.ok(swing.bone <= .01, `swing bone ${swing.bone}`);
  assert.ok(newError <= 2, `default marker ${newError} degrees`); assert.ok(fixed.bone <= 3, `fixed bone ${fixed.bone}`);
  assert.ok(Math.abs(fixed.slide - swing.slide) <= 1, `slide delta ${fixed.slide - swing.slide}`);
});

test('roll-only control: geometry wins over a literal full-frame copy', t => {
  const donor = synthetic(), body = synthetic({ roll: 40 }), clip = walk(donor);
  const swing = compare(donor, body, clip, { method: 'swing' }), fixed = compare(donor, body, clip);
  const a = markers(swing.source, swing.frames, donor, body), b = markers(fixed.source, fixed.frames, donor, body);
  // Literal R = WdRest * inv(WtRest) cancels the target bind frame.
  const times = swing.source.map(f => f.time), values = names.map(() => []);
  for (const frame of swing.source) {
    const world = names.map((name, i) => {
      const R = q(donor.rest.world[i]).multiply(q(body.rest.world[i]).invert());
      return poseQ(frame.joints[name]).multiply(q(donor.rest.world[i]).invert()).multiply(R).multiply(q(body.rest.world[i]));
    });
    world.forEach((r, i) => values[i].push(...(parents[i] < 0 ? r : world[parents[i]].clone().invert().multiply(r)).toArray()));
  }
  const literal = new THREE.AnimationClip('Walk', clip.duration, names.map((n, i) => new THREE.QuaternionKeyframeTrack(n + '.quaternion', times, values[i])));
  const literalError = markers(swing.source, bank.sampleRig(body, literal, times), donor, body);
  t.diagnostic(JSON.stringify({ swingMarkerDeg: a, fixedMarkerDeg: b, literalFrameCopyMarkerDeg: literalError }));
  assert.ok(a <= 2 && b <= 2, `roll-only ${a}, ${b}`); assert.ok(literalError >= 35, `literal copy ${literalError}`);
  assert.equal(typeof retarget.restAlignment, 'function');
  for (const row of retarget.restAlignment(donor.rest, body.rest)) assert.ok(Math.abs(row.twistDeg) <= .5, `${row.joint} ${row.twistDeg}`);
});

test('identical rest preserves every local quaternion within 1e-6 rad', () => {
  const donor = synthetic(), clip = walk(donor), corrected = retarget.restCompensateClip(clip, donor.rest, donor.rest);
  for (const track of clip.tracks) {
    const sampler = corrected.tracks.find(t => t.name === track.name).createInterpolant(), original = track.createInterpolant();
    for (const time of track.times) assert.ok(q(sampler.evaluate(time)).angleTo(q(original.evaluate(time))) <= 1e-6, `${track.name} ${time}`);
  }
});

test('Thao v1 + unchanged f_y Walk: >=30 degree swing residual becomes <=5 without changing slide', t => {
  const fixture = name => JSON.parse(fs.readFileSync(new URL('./fixtures/twist/' + name, import.meta.url), 'utf8'));
  const data = fixture('f_y_walk.json'), donor = rigFromRest(data.rest), body = rigFromRest(fixture('thao_v1_rest.json'));
  const clip = THREE.AnimationClip.parse(data.clip), before = JSON.stringify([clip.toJSON(), donor.rest, body.rest]);
  assert.equal(clip.tracks.length, 25); assert.ok(clip.tracks.every(t => t.name.endsWith('.quaternion') || t.name === 'Hips.position'));
  const swing = compare(donor, body, clip, { method: 'swing' }), fixed = compare(donor, body, clip);
  const refsD = kneeReferences(donor), refsT = kneeReferences(body);
  const oldError = markers(swing.source, swing.frames, donor, body, refsD, refsT), newError = markers(fixed.source, fixed.frames, donor, body, refsD, refsT);
  t.diagnostic(JSON.stringify({ swingKneeDeg: oldError, fixedKneeDeg: newError, swingBoneDeg: swing.bone, fixedBoneDeg: fixed.bone, swingSlideMm: swing.slide, fixedSlideMm: fixed.slide }));
  assert.ok(oldError >= 30, `swing knee ${oldError}`); assert.ok(swing.bone <= 3);
  assert.ok(newError <= 5, `default knee ${newError} degrees`); assert.ok(fixed.bone <= 3);
  assert.ok(Math.abs(fixed.slide - swing.slide) <= 1, `slide ${fixed.slide}, ${swing.slide}`);
  assert.equal(typeof bank.boneTwistError, 'function');
  const swMetric = bank.boneTwistError(swing.source, swing.frames, donor.rest, body.rest);
  const fxMetric = bank.boneTwistError(fixed.source, fixed.frames, donor.rest, body.rest);
  assert.ok(swMetric.kneeTwistErrorDeg >= 30); assert.ok(fxMetric.twistErrorDeg <= 5);
  assert.ok(Math.abs(swMetric.kneeTwistErrorDeg - oldError) < 1e-4);
  const alignment = retarget.restAlignment(donor.rest, body.rest);
  for (const [name, expected] of Object.entries({ LeftUpLeg: 68.1, LeftLeg: 70.1, RightUpLeg: -75, RightLeg: -76.3 })) {
    const row = alignment.find(r => r.joint === name); assert.ok(Math.abs(row.twistDeg - expected) <= 1.5, `${name}: ${row.twistDeg}, expected ${expected}`);
  }
  assert.equal(JSON.stringify([clip.toJSON(), donor.rest, body.rest]), before);
  assert.equal(Object.hasOwn(body.rest, 'positions'), false, 'old manifests have no position extension');
});

test('invalid methods throw and compensateAll forwards the method', () => {
  const donor = synthetic(), body = synthetic({ outward: 40, bend: 25 }), clip = walk(donor);
  for (const method of ['invalid', '', null, 1]) {
    assert.throws(() => retarget.restCompensateClip(clip, donor.rest, body.rest, { method }), /method/i);
    assert.throws(() => retarget.restAlignment(donor.rest, body.rest, { method }), /method/i);
    assert.throws(() => bank.applyPacks({ method }), /method/i);
  }
  const direct = retarget.restCompensateClip(clip, donor.rest, body.rest, { method: 'swing' });
  const [all] = retarget.compensateAll([clip], donor.rest, body.rest, { method: 'swing' });
  for (let i = 0; i < direct.tracks.length; i++) assert.deepEqual(all.tracks[i].values, direct.tracks[i].values);
});

test('references are geometric, leaves inherit alignment, and degeneracy is explicit in the metric', () => {
  assert.equal(typeof retarget.restReferences, 'function'); assert.equal(typeof retarget.restAlignment, 'function');
  const donor = synthetic(), body = synthetic({ outward: 40, bend: 25 });
  const before = JSON.stringify([donor.rest, body.rest]);
  const refs = retarget.restReferences(body.rest), rows = retarget.restAlignment(donor.rest, body.rest);
  assert.equal(refs.length, 24); assert.equal(rows.length, 24);
  for (const [i, row] of rows.entries()) {
    assert.equal(row.joint, names[i]); assert.equal(row.quaternion.length, 4);
    assert.ok(Number.isFinite(row.swingDeg) && Number.isFinite(row.twistDeg) && Number.isFinite(row.weight));
    if (!v(body.rest.dir[i]).lengthSq()) assert.ok(q(row.quaternion).angleTo(q(rows[parents[i]].quaternion)) <= 1e-6, row.joint);
    if (/^(Left|Right)(Arm|ForeArm)$/.test(row.joint)) {
      assert.equal(row.twistDeg, 0); assert.ok(Number.isFinite(row.elbowPlaneDeg));
    }
  }
  assert.equal(JSON.stringify([donor.rest, body.rest]), before);
  // Head reference parallel to its axis must be excluded, never reported as zero.
  const r = structuredClone(donor.rest), i = names.indexOf('headfront');
  r.local[i].translation = [0, .1, 0];
  const degenerate = rigFromRest(r), clip = walk(donor), result = compare(donor, degenerate, clip);
  const metric = bank.boneTwistError(result.source, result.frames, donor.rest, r);
  assert.ok(metric.degenerateJoints.includes('Head')); assert.equal(Object.hasOwn(metric.joints, 'Head'), false);
  assert.equal(retarget.restAlignment(donor.rest, r).find(r => r.joint === 'Head').reference, 'degenerate');
  assert.throws(() => bank.boneTwistError(result.source, [], donor.rest, r), /frame/i);
  assert.deepEqual(Object.keys(metric.joints).sort(), measured.filter(n => n !== 'Head').sort());
});

test('every NPCMRT Provides expression and fixture cap', () => {
  for (const [file, expression] of [
    ['js/npcm/retarget.js', /export function restAlignment\b/],
    ['js/npcm/retarget.js', /export function restReferences\b/],
    ['js/npcm/retarget.js', /'swing-twist'/],
    ['js/npcm/retarget.js', /export function restCompensateClip\b/],
    ['tools/npcm/clipbank.mjs', /export function boneTwistError\b/],
    ['tools/npcm/clipbank.mjs', /twistErrorDeg/],
    ['tools/npcm/clipbank.mjs', /kneeTwistErrorDeg/],
    ['tools/npcm/clipbank.mjs', /world-rest-swing-twist/],
    ['tools/npcm/clipbank.mjs', /twistError > 5 degrees/],
    ['tests/npcm/retarget_twist.test.mjs', /roll-only/],
  ]) assert.match(fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8'), expression, file);
  let total = 0;
  for (const file of fs.readdirSync(new URL('./fixtures/twist/', import.meta.url))) {
    assert.match(file, /\.json$/); const bytes = fs.readFileSync(new URL('./fixtures/twist/' + file, import.meta.url));
    assert.ok(bytes.length <= 65536); total += bytes.length; JSON.parse(bytes);
  }
  assert.ok(total <= 131072);
});
