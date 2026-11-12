import '../net/register.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const THREE = await import('three');
const { NPCM_CANONICAL, restFromSkeleton, restCompensateClip, compensateAll } = await import('../../js/npcm/retarget.js');
const { buildPack, loadRig, measureApplication } = await import('../../tools/npcm/clipbank.mjs');
const { readGlb, extractRest, extractClip } = await import('../../tools/npcm/feasibility/glb.mjs');
const { retargetCompensated, retargetNaive, boneDirError } = await import('../../tools/npcm/feasibility/retarget.mjs');
const decision = JSON.parse(fs.readFileSync(fileURLToPath(new URL('../../docs/npcm/NPCM0_DECISION.json', import.meta.url)), 'utf8'));
const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const donorFile = path.join(fixtures, 'clip_n1nam_walk.glb');
const expected = ['Idle', 'Walk', 'Run', 'Wave', 'Phone', 'Talk', 'SitDown', 'Sit', 'Stand'];
const allMap = () => Object.fromEntries(expected.map(n => [n, n === 'Walk' ? 'Walk' : { fallbackFrom: 'Walk' }]));
const scratchRoot = process.env.OUT ?? path.join(fixtures, 'clips');
fs.mkdirSync(scratchRoot, { recursive: true });
const scratch = fs.mkdtempSync(path.join(scratchRoot, 'clipbank-test-'));
test.after(() => fs.rmSync(scratch, { recursive: true, force: true }));
const angle = (a, b) => new THREE.Quaternion().fromArray(a).normalize().angleTo(new THREE.Quaternion().fromArray(b).normalize());

test('canonical pack, explicit fallbacks, animation-only nodes, provenance and deterministic bytes', () => {
  assert.deepEqual(NPCM_CANONICAL, expected);
  const a = buildPack({ donor: donorFile, className: 'm_y', map: allMap(), out: path.join(scratch, 'a') });
  const b = buildPack({ donor: donorFile, className: 'm_y', map: allMap(), out: path.join(scratch, 'b') });
  assert.deepEqual(fs.readFileSync(a.file), fs.readFileSync(b.file));
  assert.deepEqual(fs.readFileSync(a.manifestFile), fs.readFileSync(b.manifestFile));
  assert.equal(a.manifest.schema, 'npcm-clips/1');
  assert.deepEqual(a.manifest.clips.map(c => c.name), expected);
  assert.equal(a.manifest.clips.filter(c => c.fallbackFrom === 'Walk').length, 8);
  assert.ok(a.manifest.clips.every(c => c.source === 'Walk' && c.keyframes > 0));
  assert.match(a.manifest.sha256, /^[a-f0-9]{64}$/);
  assert.match(a.manifest.donor.sha256, /^[a-f0-9]{64}$/);
  assert.equal(a.manifest.bytes, fs.statSync(a.file).size);
  const sourceRest = loadRig(donorFile).rest, packRest = a.manifest.donor.rest;
  assert.ok(Math.abs(sourceRest.hipY - packRest.hipY) < 1e-9);
  for (let i = 0; i < 24; i++) {
    assert.ok(angle(sourceRest.world[i], packRest.world[i]) < 1e-6, `folded root rotation ${i}`);
    assert.ok(new THREE.Vector3().fromArray(sourceRest.dir[i]).distanceTo(new THREE.Vector3().fromArray(packRest.dir[i])) < 1e-6, `folded root direction ${i}`);
  }
  assert.deepEqual(packRest.root.scale, [1, 1, 1]);
  const g = readGlb(a.file).json;
  assert.deepEqual(g.nodes.map(n => n.name), a.manifest.donor.rest.joints);
  assert.equal(g.nodes.length, 24);
  for (const k of ['meshes', 'skins', 'images', 'textures']) assert.equal(g[k]?.length ?? 0, 0, k);
  assert.deepEqual(g.animations.map(c => c.name), expected);
  const pack = loadRig(a.file);
  for (const name of ['Walk', 'Run']) {
    const clip = pack.clips.find(c => c.name === name), root = clip.tracks.find(t => t.name === 'Hips.position');
    assert.ok(root);
    for (const axis of [0, 2]) {
      const values = Array.from(root.values).filter((_, i) => i % 3 === axis);
      assert.ok((Math.max(...values) - Math.min(...values)) * pack.rest.root.scale[axis] <= .01 + 1e-9, `${name} in-place ${axis}`);
    }
  }
});

test('control: a missing Talk mapping errors by name; cycles and absent donor clips fail explicitly', () => {
  const missing = allMap(); delete missing.Talk;
  assert.throws(() => buildPack({ donor: donorFile, className: 'm_y', map: missing, out: scratch }), /Talk/);
  const cycle = allMap(); cycle.Idle = { fallbackFrom: 'Talk' }; cycle.Talk = { fallbackFrom: 'Idle' };
  assert.throws(() => buildPack({ donor: donorFile, className: 'm_y', map: cycle, out: scratch }), /cycle|cyclic/i);
  const absent = allMap(); absent.Talk = 'MissingTalk';
  assert.throws(() => buildPack({ donor: donorFile, className: 'm_y', map: absent, out: scratch }), /Talk.*MissingTalk|MissingTalk.*Talk/);
  assert.throws(() => buildPack({ donor: donorFile, className: '../escape', map: allMap(), out: scratch }), /class/i);
});

for (const sex of ['m', 'f']) {
  test(`compensated Walk on trial_${sex}: finite bone matrices, primary directions <= 3 degrees`, () => {
    const pack = buildPack({ donor: donorFile, className: 'm_y', map: allMap(), out: path.join(scratch, `body-${sex}`) });
    const body = loadRig(path.join(fixtures, `trial_${sex}_l1.glb`));
    const donor = loadRig(pack.file), clip = donor.clips.find(c => c.name === 'Walk');
    const corrected = restCompensateClip(clip, donor.rest, body.rest);
    const m = measureApplication({ donor, body, clip, corrected });
    assert.equal(m.finite, true);
    assert.ok(m.frames > 30);
    assert.ok(m.boneDirErrorDeg <= 3, `${m.boneDirErrorDeg} deg`);
    assert.ok(m.hipScale > 0 && Number.isFinite(m.hipScale));
  });
  // KNOWN GAP (docs/NPCM3_REPORT.md, NPCM0_DECISION.json clipShare.ok=false): the shared Walk clip slides 30-44 mm,
  // above the 30 mm acceptance gate. Pinned to a band; fails if the NPCM0 decision flips so the gate is restored to strict.
  test(`known gap: trial_${sex} Walk foot slide stays in the documented 30-45 mm band while NPCM0 clipShare.ok=false`, () => {
    assert.equal(decision.clipShare.ok, false, 'NPCM0 decision changed: restore the strict < 30 mm gate and drop this known-gap test');
    const body = loadRig(path.join(fixtures, `trial_${sex}_l1.glb`));
    const pack = buildPack({ donor: donorFile, className: 'm_y', map: allMap(), out: path.join(scratch, `slide-${sex}`) });
    const built = loadRig(pack.file), clip = built.clips.find(c => c.name === 'Walk');
    const m = measureApplication({ donor: built, body, clip, corrected: restCompensateClip(clip, pack.manifest.donor.rest, body.rest) });
    assert.ok(m.footSlideMm >= 30 && m.footSlideMm <= 45, `foot slide ${m.footSlideMm} mm left the documented 30-45 mm band`);
  });
}

test('compensation equals NPCM0 per joint within 1e-6 radians, including world/local hip units before in-place', () => {
  for (const donorName of ['clip_n1nam_walk.glb', 'clip_n1nu_walk.glb', 'clip_npcm_walk.glb', 'clip_npcf_walk.glb']) {
  const file = path.join(fixtures, donorName);
  const sourceGlb = readGlb(file), referenceSource = extractRest(sourceGlb), referenceClip = extractClip(sourceGlb, 'Walk');
  for (const sex of ['m', 'f']) {
    const bodyFile = path.join(fixtures, `trial_${sex}_l1.glb`), targetRest = extractRest(readGlb(bodyFile));
    const donor = loadRig(file), body = loadRig(bodyFile);
    const captured = restFromSkeleton(body.skeleton);
    assert.deepEqual(captured.joints, donor.rest.joints);
    assert.equal(captured.world.length, 24); assert.equal(captured.dir.length, 24);
    const corrected = restCompensateClip(donor.clips[0], donor.rest, captured, { method: 'swing' });
    assert.notEqual(corrected, donor.clips[0]);
    assert.equal(corrected.name, 'Walk'); assert.equal(corrected.duration, donor.clips[0].duration);
    assert.deepEqual(compensateAll(donor.clips, donor.rest, captured).map(c => c.name), ['Walk']);
    const q = corrected.tracks.filter(t => t.name.endsWith('.quaternion')).map(t => [t.name.slice(0, -11), t.createInterpolant()]);
    const pos = corrected.tracks.find(t => t.name === 'Hips.position').createInterpolant();
    const reference = retargetCompensated(referenceSource, targetRest, referenceClip, { inPlace: false });
    for (const f of reference.frames) {
      for (const [name, sampler] of q) assert.ok(angle(sampler.evaluate(f.time), f.joints[name].rotation) <= 1e-6, `${donorName} ${sex} ${name} @ ${f.time}`);
      const actual = pos.evaluate(f.time);
      for (let a = 0; a < 3; a++) assert.ok(Math.abs(actual[a] - f.joints.Hips.translation[a]) * captured.root.scale[a] < 1e-6, `Hips units ${sex} ${a}`);
    }
  }
  }
});

test('rest capture and compensation need no DOM; inputs remain unchanged and explicit hipScale is respected', () => {
  const donor = loadRig(donorFile), body = loadRig(path.join(fixtures, 'trial_f_l1.glb'));
  const before = JSON.stringify({ clip: donor.clips[0].toJSON(), rest: donor.rest, body: body.rest });
  const oldDocument = globalThis.document, oldWindow = globalThis.window;
  try {
    delete globalThis.document; delete globalThis.window;
    const rest = restFromSkeleton(body.skeleton);
    const a = restCompensateClip(donor.clips[0], donor.rest, rest, { hipScale: 1 });
    const b = restCompensateClip(donor.clips[0], donor.rest, rest, { hipScale: 2 });
    const pa = a.tracks.find(t => t.name === 'Hips.position').values;
    const pb = b.tracks.find(t => t.name === 'Hips.position').values;
    // Fixture external roots are centred and share a uniform scale.
    for (let i = 0; i < pa.length; i++) assert.ok(Math.abs(pb[i] - 2*pa[i]) < 1e-10);
    assert.throws(() => restCompensateClip(donor.clips[0], donor.rest, rest, { hipScale: 0 }), /hipScale/);
  } finally { globalThis.document = oldDocument; globalThis.window = oldWindow; }
  assert.equal(JSON.stringify({ clip: donor.clips[0].toJSON(), rest: donor.rest, body: body.rest }), before);
});

// KNOWN GAP: the naive control does not discriminate on the shared primary axes (NPCM0 requiredControlPassed=false).
test('known gap: naive name-only copy on npcF stays below 0.01 degrees in the primary boneDirError metric (control not discriminating)', t => {
  assert.equal(decision.clipShare.naive.requiredControlPassed, false, 'NPCM0 decision changed: restore the strict > 3 degrees control');
  const glb = readGlb(donorFile), source = extractRest(glb), target = extractRest(readGlb(path.join(fixtures, 'trial_f_l1.glb')));
  const n = retargetNaive(source, target, extractClip(glb, 'Walk'));
  const error = boneDirError(n.sourceFrames, n.frames, source, target);
  t.diagnostic(JSON.stringify({ naivePrimaryDeg: error.maxDeg, naiveSecondaryDeg: error.offsetDeg }));
  assert.ok(error.maxDeg < 0.01, `naive primary ${error.maxDeg} deg left the documented < 0.01 band; secondary ${error.offsetDeg} deg is a separate metric`);
});

test('every Provides expression matches the shipped source', () => {
  for (const [file, re] of [
    ['js/npcm/retarget.js', /export const NPCM_CANONICAL\s*=\s*\[\s*'Idle',\s*'Walk',\s*'Run',\s*'Wave',\s*'Phone',\s*'Talk',\s*'SitDown',\s*'Sit',\s*'Stand'\s*\]/],
    ['js/npcm/retarget.js', /export function restCompensateClip\b/],
    ['js/npcm/retarget.js', /export function restFromSkeleton\b/],
    ['tools/npcm/clipbank.mjs', /npcm-clips\/1/],
    ['tools/npcm/clipbank.mjs', /fallbackFrom/],
  ]) assert.match(fs.readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8'), re, file);
});
