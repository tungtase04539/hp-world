// Offline, image-free GLB processing. The local module resolver keeps this CLI
// usable without node_modules, a DOM, downloads, or the browser test shims.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { registerHooks } from 'node:module';
import { readGlb, writeGlb, extractRest, extractClip, accessorBuilder, writeJson } from './feasibility/glb.mjs';
import { sampleClip, retargetNaive, boneDirError, footSlide } from './feasibility/retarget.mjs';
import { fitLine } from './feasibility/math.mjs';

registerHooks({ resolve(specifier, context, next) {
  return specifier === 'three' ? { url: new URL('../../lib/three.module.js', import.meta.url).href, shortCircuit: true } : next(specifier, context);
} });
const THREE = await import('three');
const { NPCM_CANONICAL, restFromSkeleton, restCompensateClip, restReferences } = await import('../../js/npcm/retarget.js');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const classes = ['m_y', 'f_y', 'm_e', 'f_me'];
const paths = { rotation: 'quaternion', translation: 'position', scale: 'scale' };

class CubicSampler extends THREE.Interpolant {
  constructor(times, values, size, rotation, result) { super(times, values, size, result); this.rotation = rotation; }
  copySampleValue_(index) {
    const start = (index * 3 + 1) * this.valueSize;
    for (let c = 0; c < this.valueSize; c++) this.resultBuffer[c] = this.sampleValues[start + c];
    return this.finish();
  }
  finish() {
    if (this.rotation) {
      const length = Math.hypot(...this.resultBuffer);
      if (!length) throw Error('zero cubic quaternion');
      for (let c = 0; c < this.valueSize; c++) this.resultBuffer[c] /= length;
    }
    return this.resultBuffer;
  }
  interpolate_(right, t0, time, t1) {
    const u = (time - t0) / (t1 - t0), u2 = u * u, u3 = u2 * u, size = this.valueSize;
    for (let c = 0; c < size; c++) {
      const a = (right - 1) * size * 3 + c, b = right * size * 3 + c, v = this.sampleValues;
      this.resultBuffer[c] = (2*u3 - 3*u2 + 1)*v[a + size] + (u3 - 2*u2 + u)*(t1 - t0)*v[a + 2*size]
        + (-2*u3 + 3*u2)*v[b + size] + (u3 - u2)*(t1 - t0)*v[b];
    }
    return this.finish();
  }
}

function makeClip(raw) {
  const tracks = raw.channels.map(c => {
    const property = paths[c.path];
    if (!property) throw Error('unsupported channel ' + c.path);
    const C = c.path === 'rotation' ? THREE.QuaternionKeyframeTrack : THREE.VectorKeyframeTrack;
    const mode = c.interpolation;
    if (!['STEP', 'LINEAR', 'CUBICSPLINE'].includes(mode)) throw Error('unsupported interpolation ' + mode);
    const track = new C(c.joint + '.' + property, c.times, c.values, mode === 'STEP' ? THREE.InterpolateDiscrete : THREE.InterpolateLinear);
    if (mode === 'CUBICSPLINE') {
      track.createInterpolant = function(result) { return new CubicSampler(this.times, this.values, c.path === 'rotation' ? 4 : 3, c.path === 'rotation', result); };
      track.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline = true;
    }
    return track;
  });
  return new THREE.AnimationClip(raw.name, raw.duration, tracks);
}

/** Construct only bones and their external root; embedded image bytes are never decoded. */
export function loadRig(file) {
  const glb = readGlb(file), reference = extractRest(glb), root = new THREE.Group();
  root.position.fromArray(reference.rootTransform.translation);
  root.quaternion.fromArray(reference.rootTransform.rotation);
  root.scale.fromArray(reference.rootTransform.scale);
  const bones = Object.keys(reference.joints).map(name => {
    const b = new THREE.Bone(), r = reference.joints[name]; b.name = name;
    b.position.fromArray(r.translation); b.quaternion.fromArray(r.rotation); b.scale.fromArray(r.scale); return b;
  });
  for (const b of bones) {
    const parent = reference.joints[b.name].parent;
    (parent ? bones.find(p => p.name === parent) : root).add(b);
  }
  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones), rest = restFromSkeleton(skeleton);
  const names = (glb.json.animations ?? []).map(a => a.name);
  if (new Set(names).size !== names.length) throw Error('duplicate donor clip name');
  const clips = names.map(name => makeClip(extractClip(glb, name)));
  return { file, glb, reference, root, skeleton, rest, clips };
}

function resolveMap(map, donorNames) {
  if (!map || typeof map !== 'object' || Array.isArray(map)) throw Error('map must be a canonical-name object');
  for (const name of Object.keys(map)) if (!NPCM_CANONICAL.includes(name)) throw Error('non-canonical map name ' + name);
  function resolve(name, active = []) {
    if (active.includes(name)) throw Error('fallback cycle ' + [...active, name].join(' -> '));
    if (!Object.hasOwn(map, name)) throw Error('missing canonical mapping ' + name);
    const value = map[name];
    if (typeof value === 'string') {
      if (!donorNames.includes(value)) throw Error('canonical ' + name + ' missing donor clip ' + value);
      return { name, source: value };
    }
    if (!value || typeof value !== 'object' || Object.keys(value).length !== 1 || !NPCM_CANONICAL.includes(value.fallbackFrom)) throw Error('invalid fallbackFrom for ' + name);
    return { name, source: resolve(value.fallbackFrom, [...active, name]).source, fallbackFrom: value.fallbackFrom };
  }
  return NPCM_CANONICAL.map(name => resolve(name));
}

function isCubic(track) { return !!track.createInterpolant.isInterpolantFactoryMethodGLTFCubicSpline; }

// Fold the external armature into Hips, so a standard GLB reader sees exactly
// 24 nodes with metre units. All other joint locals and animation curves survive.
function flattenRoot(rig, clip) {
  const root = rig.rest.root, q = new THREE.Quaternion().fromArray(root.rotation), scale = new THREE.Vector3().fromArray(root.scale);
  const result = clip.clone();
  for (const track of result.tracks) {
    if (!track.name.startsWith('Hips.')) continue;
    const property = track.name.slice(5), width = property === 'quaternion' ? 4 : 3, cubic = isCubic(track);
    for (let i = 0; i < track.values.length; i += width) {
      const tangent = cubic && Math.floor(i / width) % 3 !== 1;
      if (property === 'quaternion') {
        const v = new THREE.Quaternion().fromArray(track.values, i); v.premultiply(q);
        if (!tangent) v.normalize(); v.toArray(track.values, i);
      } else {
        const v = new THREE.Vector3().fromArray(track.values, i).multiply(scale);
        if (property === 'position') { v.applyQuaternion(q); if (!tangent) v.add(new THREE.Vector3().fromArray(root.translation)); }
        v.toArray(track.values, i);
      }
    }
  }
  return result;
}

function rootRange(clip) {
  const track = clip.tracks.find(t => t.name === 'Hips.position');
  if (!track) return [0, 0, 0];
  const sampler = track.createInterpolant(), samples = [...track.times].map(t => Array.from(sampler.evaluate(t)));
  return [0, 1, 2].map(a => Math.max(...samples.map(v => v[a])) - Math.min(...samples.map(v => v[a])));
}

function inPlace(clip, fallbackPosition) {
  let track = clip.tracks.find(t => t.name === 'Hips.position');
  if (!track) { track = new THREE.VectorKeyframeTrack('Hips.position', [0, clip.duration], [...fallbackPosition, ...fallbackPosition]); clip.tracks.push(track); }
  if (isCubic(track)) {
    // Subtract the same linear function from values and both derivatives.
    for (const a of [0, 2]) {
      const values = Array.from(track.times, (_, i) => track.values[(i*3 + 1)*3 + a]);
      const line = fitLine(Array.from(track.times), values);
      for (let i = 0; i < track.times.length; i++) {
        track.values[(i*3 + 1)*3 + a] -= line.slope*(track.times[i] - track.times[0]);
        track.values[i*9 + a] -= line.slope; track.values[i*9 + 6 + a] -= line.slope;
      }
    }
  } else for (const a of [0, 2]) {
    const values = Array.from(track.times, (_, i) => track.values[i*3 + a]), line = fitLine(Array.from(track.times), values);
    for (let i = 0; i < track.times.length; i++) track.values[i*3 + a] -= line.slope*(track.times[i] - track.times[0]);
  }
  const range = rootRange(clip);
  if (range[0] > .01 + 1e-9 || range[2] > .01 + 1e-9) throw Error(`${clip.name} residual Hips XZ range exceeds 1 cm: ${range}`);
}

function packNodes(rig) {
  return rig.rest.joints.map((name, i) => {
    const r = rig.reference.joints[name], children = rig.rest.parents.flatMap((p, c) => p === i ? [c] : []);
    const n = { name, translation: [...r.translation], rotation: [...r.rotation], scale: [...r.scale] };
    if (children.length) n.children = children;
    if (i === 0) {
      n.translation = [...r.worldPosition]; n.rotation = [...rig.rest.world[0]];
      n.scale = r.scale.map((s, a) => s * rig.rest.root.scale[a]);
    }
    return n;
  });
}

function serializeClips(nodes, clips) {
  const g = { asset: { version: '2.0', generator: 'npcm-clips/1' }, scene: 0, scenes: [{ nodes: [0] }], nodes, animations: [] };
  const builder = accessorBuilder(g);
  for (const clip of clips) {
    const animation = { name: clip.name, channels: [], samplers: [] };
    for (const track of clip.tracks) {
      const [joint, property] = track.name.split('.'), targetPath = Object.keys(paths).find(p => paths[p] === property);
      const node = nodes.findIndex(n => n.name === joint);
      if (node < 0 || !targetPath) throw Error('invalid pack track ' + track.name);
      const input = builder.add(track.times, 'SCALAR'), output = builder.add(track.values, property === 'quaternion' ? 'VEC4' : 'VEC3');
      animation.channels.push({ sampler: animation.samplers.length, target: { node, path: targetPath } });
      animation.samplers.push({ input, output, interpolation: isCubic(track) ? 'CUBICSPLINE' : track.getInterpolation() === THREE.InterpolateDiscrete ? 'STEP' : 'LINEAR' });
    }
    g.animations.push(animation);
  }
  return writeGlb(null, g, builder.finish());
}

export function buildPack({ donor, className, map, out }) {
  if (!classes.includes(className)) throw Error('invalid class ' + className);
  const rig = loadRig(donor), mapping = resolveMap(map, rig.clips.map(c => c.name)), nodes = packNodes(rig);
  const clips = mapping.map(m => {
    const clip = flattenRoot(rig, rig.clips.find(c => c.name === m.source)); clip.name = m.name;
    if (['Walk', 'Run'].includes(m.name)) inPlace(clip, nodes[0].translation);
    return clip;
  });
  const bytes = serializeClips(nodes, clips);
  // Derive the stored rest from the actual animation-only hierarchy, rather
  // than attaching metadata with a different Hips coordinate system.
  const normalized = loadRig(bytes), used = new Set(mapping.map(m => m.source));
  const manifest = {
    schema: 'npcm-clips/1', class: className,
    donor: { file: path.basename(fileURLToPathIfNeeded(donor)), sha256: hash(fs.readFileSync(donor)), rest: normalized.rest },
    clips: clips.map((clip, i) => ({ ...mapping[i], duration: clip.duration,
      keyframes: clip.tracks.reduce((n, t) => n + t.times.length, 0), inPlace: ['Walk', 'Run'].includes(clip.name),
      rootMotion: { rangeM: rootRange(clip), kept: !['Walk', 'Run'].includes(clip.name) } })),
    dropped: rig.clips.map(c => c.name).filter(n => !used.has(n)).sort(), bytes: bytes.length, sha256: hash(bytes),
  };
  fs.mkdirSync(out, { recursive: true });
  const file = path.join(out, className + '.glb'), manifestFile = path.join(out, className + '.json');
  fs.writeFileSync(file, bytes); writeJson(manifestFile, manifest);
  return { file, manifestFile, manifest };
}

function fileURLToPathIfNeeded(file) { return file instanceof URL ? fileURLToPath(file) : file; }

function resetRig(rig) {
  rig.rest.local.forEach((r, i) => {
    const b = rig.skeleton.bones[i]; b.position.fromArray(r.translation); b.quaternion.fromArray(r.rotation); b.scale.fromArray(r.scale);
  });
  rig.root.updateMatrixWorld(true);
}

export function sampleRig(rig, clip, times) {
  resetRig(rig);
  const mixer = new THREE.AnimationMixer(rig.root), action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; action.play();
  const frames = [];
  try {
    for (const time of times) {
      mixer.setTime(time); rig.root.updateMatrixWorld(true); rig.skeleton.update();
      const joints = Object.fromEntries(rig.skeleton.bones.map(b => [b.name, {
        translation: b.position.toArray(), rotation: b.quaternion.toArray(), scale: b.scale.toArray(),
        worldPosition: b.getWorldPosition(new THREE.Vector3()).toArray(), matrix: b.matrixWorld.toArray(),
      }]));
      const finite = Object.values(joints).every(j => [...j.matrix, ...j.translation, ...j.rotation, ...j.scale].every(Number.isFinite)) && Array.from(rig.skeleton.boneMatrices).every(Number.isFinite);
      frames.push({ time, joints, finite });
    }
  } finally { mixer.stopAllAction(); mixer.uncacheRoot(rig.root); resetRig(rig); }
  return frames;
}

const twistChildren = {
  LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot',
  LeftFoot: 'LeftToeBase', RightFoot: 'RightToeBase', Hips: 'Spine02', Spine02: 'Spine01', Head: 'head_end',
};
const project = (v, axis) => v.clone().addScaledVector(axis, -v.dot(axis));
const vec = a => new THREE.Vector3().fromArray(a);

/** Carry anatomical rest references by each pose's world rotation, removing
 * matrix scale before extracting that rotation. Compare about the posed target
 * axis; primary child directions alone cannot detect an axial twist.
 * A degenerate reference excludes the joint from both maxima, explicitly.
 */
export function boneTwistError(sourceFrames, frames, donorRest, bodyRest) {
  if (sourceFrames.length !== frames.length) throw Error('twist frame count mismatch');
  const donor = restReferences(donorRest), body = restReferences(bodyRest), joints = {}, degenerate = new Set();
  const refs = Object.keys(twistChildren).map(name => {
    const d = donorRest.joints.indexOf(name), b = bodyRest.joints.indexOf(name);
    const dr = vec(donor[d].vector), br = vec(body[b].vector);
    if (project(dr, vec(donorRest.dir[d]).normalize()).length() < .2 || project(br, vec(bodyRest.dir[b]).normalize()).length() < .2) degenerate.add(name);
    return { name, dr, br, di: new THREE.Quaternion().fromArray(donorRest.world[d]).normalize().invert(),
      bi: new THREE.Quaternion().fromArray(bodyRest.world[b]).normalize().invert() };
  });
  const rotation = joint => new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().extractRotation(new THREE.Matrix4().fromArray(joint.matrix))).normalize();
  for (let f = 0; f < frames.length; f++) for (const { name, dr, br, di, bi } of refs) {
    if (degenerate.has(name)) continue;
    const s = sourceFrames[f].joints, t = frames[f].joints;
    const axis = vec(t[twistChildren[name]].worldPosition).sub(vec(t[name].worldPosition)).normalize();
    const a = project(dr.clone().applyQuaternion(di).applyQuaternion(rotation(s[name])), axis);
    const b = project(br.clone().applyQuaternion(bi).applyQuaternion(rotation(t[name])), axis);
    if (!axis.lengthSq() || a.length() < .2 || b.length() < .2) { degenerate.add(name); delete joints[name]; continue; }
    a.normalize(); b.normalize();
    const angle = Math.atan2(axis.dot(new THREE.Vector3().crossVectors(b, a)), THREE.MathUtils.clamp(a.dot(b), -1, 1)) * 180 / Math.PI;
    joints[name] = Math.max(joints[name] ?? 0, Math.abs(angle));
  }
  return { twistErrorDeg: Math.max(0, ...Object.values(joints)),
    kneeTwistErrorDeg: Math.max(0, ...Object.entries(joints).filter(([n]) => /(?:UpLeg|Leg)$/.test(n)).map(([, v]) => v)),
    joints, degenerateJoints: Object.keys(twistChildren).filter(n => degenerate.has(n)) };
}

export function measureApplication({ donor, body, clip, corrected }) {
  const raw = extractClip(donor.glb, clip.name), sourceFrames = sampleClip(donor.reference, raw, { inPlace: false });
  const frames = sampleRig(body, corrected, sourceFrames.map(f => f.time));
  const error = boneDirError(sourceFrames, frames, donor.reference, body.reference);
  const slide = footSlide(frames, { details: true });
  const twist = boneTwistError(sourceFrames, frames, donor.rest, body.rest);
  return { finite: frames.every(f => f.finite), fps: 30, frames: frames.length,
    footSlideMm: slide.maxMm, stanceWindows: slide.windows, boneDirErrorDeg: error.maxDeg,
    secondaryBoneDirErrorDeg: error.offsetDeg, hipScale: body.rest.hipY / donor.rest.hipY,
    twistErrorDeg: twist.twistErrorDeg, kneeTwistErrorDeg: twist.kneeTwistErrorDeg,
    twistJoints: twist.joints, degenerateJoints: twist.degenerateJoints };
}

function packsAt(dir) {
  const packs = [];
  for (const className of classes) {
    const manifestFile = path.join(dir, className + '.json'); if (!fs.existsSync(manifestFile)) continue;
    const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8')), file = path.join(dir, className + '.glb'), bytes = fs.readFileSync(file);
    if (manifest.schema !== 'npcm-clips/1' || manifest.class !== className || hash(bytes) !== manifest.sha256 || bytes.length !== manifest.bytes) throw Error('invalid pack manifest ' + className);
    const rig = loadRig(file);
    if (rig.clips.length !== NPCM_CANONICAL.length || !rig.clips.every((c, i) => c.name === NPCM_CANONICAL[i])) throw Error('invalid canonical pack ' + className);
    packs.push({ className, manifest, rig });
  }
  if (!packs.length) throw Error('no class packs in ' + dir);
  return packs;
}

export function applyPacks({ packs, bodies, report, method = 'swing-twist' }) {
  if (!['swing', 'swing-twist'].includes(method)) throw Error('invalid retarget method ' + method);
  const rows = [], failures = [];
  for (const p of packsAt(packs)) for (const file of bodies) {
    const body = loadRig(file), donor = p.rig;
    for (const clip of donor.clips) {
      const corrected = restCompensateClip(clip, p.manifest.donor.rest, body.rest, { method });
      const measured = measureApplication({ donor, body, clip, corrected });
      const reasons = [];
      if (!measured.finite) reasons.push('non-finite matrix');
      if (measured.boneDirErrorDeg > 3) reasons.push('boneDirError > 3 degrees');
      if (measured.twistErrorDeg > 5) reasons.push('twistError > 5 degrees');
      if (['Walk', 'Run'].includes(clip.name) && measured.footSlideMm >= 30) reasons.push('footSlide >= 30 mm');
      const row = { pack: p.className, body: fileURLToPathIfNeeded(file), clip: clip.name,
        method: method === 'swing' ? 'world-rest-compensated' : 'world-rest-swing-twist', ...measured, passed: !reasons.length, failures: reasons };
      rows.push(row);
      if (reasons.length) failures.push({ pack: row.pack, body: row.body, clip: row.clip, reasons });
      const raw = extractClip(donor.glb, clip.name), naive = retargetNaive(donor.reference, body.reference, raw, { inPlace: false });
      const error = boneDirError(naive.sourceFrames, naive.frames, donor.reference, body.reference);
      const twist = boneTwistError(naive.sourceFrames, naive.frames, donor.rest, body.rest);
      rows.push({ pack: p.className, body: row.body, clip: clip.name, method: 'naive-name-only', finite: naive.frames.every(f => Object.values(f.joints).every(j => j.matrix.every(Number.isFinite))),
        fps: naive.fps, frames: naive.frames.length, hipScale: naive.hipScale, footSlideMm: footSlide(naive.frames), boneDirErrorDeg: error.maxDeg, secondaryBoneDirErrorDeg: error.offsetDeg,
        twistErrorDeg: twist.twistErrorDeg, kneeTwistErrorDeg: twist.kneeTwistErrorDeg, twistJoints: twist.joints, degenerateJoints: twist.degenerateJoints });
    }
  }
  const result = { schema: 'npcm-apply/1', thresholds: { boneDirErrorDeg: 3, twistErrorDeg: 5, walkRunFootSlideMmExclusive: 30 }, passed: !failures.length, failures, rows };
  fs.mkdirSync(path.dirname(report), { recursive: true }); writeJson(report, result); return result;
}

function sheetPoses({ packs, glb, out }) {
  const poses = [];
  for (const [className, bodyName] of [['m_y', 'npcM'], ['f_y', 'npcF']]) {
    const pack = packsAt(packs).find(p => p.className === className);
    if (!pack) throw Error('missing sheet pack ' + className);
    const body = loadRig(path.join(glb, bodyName + '_rigged.glb'));
    for (const name of ['Idle', 'Walk', 'Wave', 'Sit']) {
      const clip = pack.rig.clips.find(c => c.name === name), corrected = restCompensateClip(clip, pack.manifest.donor.rest, body.rest);
      const frames = sampleRig(body, corrected, [0, .25, .5, .75].map(f => f*clip.duration));
      frames.forEach((frame, i) => poses.push({ body: bodyName, class: className, clip: name, fraction: i*.25,
        rest: body.reference, frame }));
    }
  }
  fs.mkdirSync(out, { recursive: true }); writeJson(path.join(out, 'motion_poses.json'), { schema: 'npcm-sheet-poses/1', poses });
}

function twistPoses({ packs, glb, classes: classFile, out }) {
  const membership = JSON.parse(fs.readFileSync(classFile, 'utf8')).bodies, available = packsAt(packs), rows = [];
  for (const { npc, class: className } of membership) {
    if (!/^[a-z0-9_]+$/.test(npc)) throw Error('invalid sheet body id');
    const pack = available.find(p => p.className === className);
    if (!pack) throw Error('missing sheet pack ' + className);
    const body = loadRig(path.join(glb, npc + '.glb')), clip = pack.rig.clips.find(c => c.name === 'Walk');
    const fractions = [0, .25, .5, .75];
    const methods = Object.fromEntries(['swing', 'swing-twist'].map(method => [method, sampleRig(body,
      restCompensateClip(clip, pack.manifest.donor.rest, body.rest, { method }), fractions.map(f => f * clip.duration))]));
    const shots = [{ fraction: .25, view: 'front' }];
    if (['thao_hoa', 'hue_nhanghi', 'sau_bien3'].includes(npc)) {
      for (const fraction of [0, .5, .75]) for (const view of ['front', 'quarter']) shots.push({ fraction, view });
    }
    for (const shot of shots) rows.push({ body: npc, class: className, clip: 'Walk', ...shot, rest: body.reference,
      methods: Object.fromEntries(Object.entries(methods).map(([method, frames]) => [method, frames[fractions.indexOf(shot.fraction)]])) });
  }
  // Put the twelve own-class 25% rows first, then the additional views.
  rows.sort((a, b) => Number(b.fraction === .25) - Number(a.fraction === .25));
  fs.mkdirSync(out, { recursive: true });
  writeJson(path.join(out, 'twist_poses.json'), { schema: 'npcm-twist-poses/1', rows });
}

function options(args) {
  const result = { body: [] };
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]?.replace(/^--/, ''), value = args[i + 1];
    if (!args[i]?.startsWith('--') || !value || value.startsWith('--')) throw Error('expected --option value');
    if (!['body', 'donor', 'class', 'map', 'out', 'packs', 'report', 'glb', 'method', 'classes'].includes(key)) throw Error('unknown option ' + key);
    if (key === 'body') result.body.push(value);
    else { if (Object.hasOwn(result, key)) throw Error('duplicate option ' + key); result[key] = value; }
  }
  return result;
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  try {
    const [command, ...args] = process.argv.slice(2), opt = options(args);
    if (command === 'build' && opt.donor && opt.class && opt.map && opt.out) {
      const result = buildPack({ donor: opt.donor, className: opt.class, map: JSON.parse(fs.readFileSync(opt.map, 'utf8')), out: opt.out });
      console.log(JSON.stringify({ file: result.file, manifestFile: result.manifestFile, class: result.manifest.class,
        bytes: result.manifest.bytes, sha256: result.manifest.sha256,
        clips: result.manifest.clips.map(({ name, source, fallbackFrom }) => ({ name, source, ...(fallbackFrom ? { fallbackFrom } : {}) })), dropped: result.manifest.dropped }));
    } else if (command === 'apply' && opt.packs && opt.body.length && opt.report) {
      const result = applyPacks({ packs: opt.packs, bodies: opt.body, report: opt.report, method: opt.method });
      console.log(JSON.stringify({ report: opt.report, passed: result.passed, applications: result.rows.length/2, failures: result.failures }));
      if (!result.passed) process.exitCode = 1;
    } else if (command === 'poses' && opt.packs && opt.glb && opt.out) {
      sheetPoses({ packs: opt.packs, glb: opt.glb, out: opt.out });
    } else if (command === 'twist-poses' && opt.packs && opt.glb && opt.classes && opt.out) {
      twistPoses({ packs: opt.packs, glb: opt.glb, classes: opt.classes, out: opt.out });
    } else throw Error('usage: clipbank.mjs build --donor file --class m_y|f_y|m_e|f_me --map file --out dir | apply --packs dir --body file [--body file] --report file [--method swing|swing-twist] | poses --packs dir --glb dir --out dir | twist-poses --packs dir --glb dir --classes file --out dir');
  } catch (error) { console.error(error.stack); process.exitCode = 1; }
}
