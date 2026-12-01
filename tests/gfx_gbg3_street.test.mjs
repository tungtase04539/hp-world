import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { deflateSync, gzipSync } from 'node:zlib';
import { compareHardwareStreet } from '../tools/qa/gfx/gbg3_street.mjs';

const profiles = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const counts = total => ({ main: total, shadow: 0, post: 0, other: 0, total });
const ids = Array.from({ length: 8 }, (_, scene) => ['main', 'variant'].flatMap(condition => ['walk', 'bike', 'high'].map(camera => `C${scene + 1}_${condition}_${camera}`))).flat();
const expected = { time: 0.5, date: { month: 6, day: 15 }, weather: 'clear', wetness: null };
const plan = { schema: 'hp.xb5b.acceptance-plan/1', seed: 314159, on: profiles.map(profile => ({ id: `on_${profile}`, profile, viewport: { width: 1, height: 1 }, poses: ids.map(id => ({ id, pins: expected })) })) };
const keyOf = pose => `${pose.profile}/${pose.pose}`;
let captureId = 0;

function run(source = 'pristine-base') {
  const identity = ++captureId, startedAt = Date.UTC(2026, 10, 10) + identity * 2000;
  const poses = profiles.flatMap(profile => ids.map(pose => ({
    profile, pose, status: 'PASS', pins: {
      expected: structuredClone(expected), time: 0.5, date: { month: 6, day: 15 }, weather: 'clear', wetness: 0, renderedWetness: 0,
      camera: { eye: [1, 2, 3], direction: [0, 0, 1], fov: 60 }, qualityPin: { pinned: true },
      dynamics: { traffic: true, npc: true, seed: 314159, paused: false },
      query: { gfx2: 'street', qaProfile: profile, qaTier: null, traffic: 'on', aq: '0', cityx: null, perfstatic: null },
      imageClock: false, perfStatic: false, clockFrozen: false, readAt: 100, trafficStats: { active: 1 }, npcStats: { active: 1 },
    },
    measured: { completed: 60, gpu: 'ANGLE NVIDIA Direct3D11', tier: ({ T3: 3, T2: 2, T2M: 1, T1: 1, T0: 0 })[profile], w: { callsP95: counts(100), trisP95: counts(1000), frameP95: 12 } },
    sample: { planSha256: 'a'.repeat(64), passIds: [1, 2, 3, 4, 5, 6, 7, 8], passCounts: { 1: 1 } },
    world: { rows: [{ key: 'frameMs', value: 12, limit: 16.7, status: 'PASS' }, { key: 'callsTotal', value: 100, limit: 300, status: 'PASS' }] },
    costs: { status: 'PASS', failures: [] }, pinFailures: [], png: { file: `on-pixels/on_${profile}_${pose}.png` }, pixel: [10, 10, 10, 255],
  })));
  const matrix = {
    schema: 'hp.gbg1.street-gpu/1', status: 'GO', source, base: 'pristine-base', browserVersion: '157.0.0.0', frames: 60, plan: structuredClone(plan),
    browserAudit: { status: 'PASS', launchAttempts: 1, blockedLaunchAttempts: 0, observedBrowserProcesses: 1, maxConcurrent: 1, allBrowsersClosed: true,
      ownerPid: 10000 + identity, processIds: [20000 + identity], startedAt: new Date(startedAt).toISOString(), finishedAt: new Date(startedAt + 1000).toISOString() },
    rows: poses.map(pose => ({ profile: pose.profile, pose: pose.pose, status: 'PASS', failures: [], countStatus: 'PASS', calls: structuredClone(pose.measured.w.callsP95), triangles: structuredClone(pose.measured.w.trisP95), frameP95: 12, gpu: pose.measured.gpu, tier: pose.measured.tier, completed: 60, budget: structuredClone(pose.world.rows), costs: structuredClone(pose.costs), pinFailures: [], error: null })),
  };
  return { matrix, poses };
}

const fixture = () => ({ bases: [run(), run(), run()], candidate: run('candidate-source') });
const readImage = (_run, pose) => ({ width: 1, height: 1, data: Uint8Array.from(pose.pixel) });
function setMetric(capture, key, name, value) {
  const pose = capture.poses.find(p => keyOf(p) === key), summary = capture.matrix.rows.find(p => keyOf(p) === key);
  if (name === 'calls') { pose.measured.w.callsP95 = counts(value); summary.calls = counts(value); }
  else if (name === 'triangles') { pose.measured.w.trisP95 = counts(value); summary.triangles = counts(value); }
  else { pose.measured.w.frameP95 = value; summary.frameP95 = value; }
}

test('street captures require the same recorded browser version', () => {
  for (const version of [undefined, '', '158.0.0.0']) {
    const { bases, candidate } = fixture(); candidate.matrix.browserVersion = version;
    const result = compareHardwareStreet(bases, candidate, readImage);
    assert.equal(result.pass, false); assert.equal(result.calibration, null);
    assert.ok(result.evidenceIssues.some(issue => issue.includes('browser version')));
  }
});

test('BASE roles require the pinned original source and measured tiers must match profile names', () => {
  for (const mismatch of ['source', 'tier', 'T2M']) {
    const { bases, candidate } = fixture();
    if (mismatch === 'source') for (const capture of bases) capture.matrix.source = 'candidate-source';
    else for (const capture of [...bases, candidate]) {
      const index = mismatch === 'T2M' ? 96 : 0;
      capture.poses[index].measured.tier = mismatch === 'T2M' ? 2 : 1; capture.matrix.rows[index].tier = capture.poses[index].measured.tier;
    }
    const result = compareHardwareStreet(bases, candidate, readImage);
    assert.equal(result.pass, false); assert.equal(result.calibration, null);
    assert.ok(result.evidenceIssues.some(issue => issue.includes(mismatch === 'source' ? 'BASE source' : 'tier must match')));
  }
});

test('explicit count, cost, pin and error failures cannot be overridden by a PASS summary', () => {
  for (const change of [r => { r.countStatus = 'FAIL'; }, r => { r.costs.status = 'FAIL'; }, r => { r.pinFailures.push('clock'); }, r => { r.error = 'rejected'; }]) {
    const { bases, candidate } = fixture(); change(candidate.matrix.rows[0]);
    const result = compareHardwareStreet(bases, candidate, readImage);
    assert.equal(result.pass, false); assert.equal(result.views[0].ownerStatus, 'FAIL');
    assert.equal(result.calibration.baseRuns, 3); assert.equal(result.views[0].numericPass, true);
  }
});

test('calibrated-street CLI reads native matrix and gzip artifacts without requiring result.json', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gbg3-street-cli-'));
  try {
    const chunk = (name, data) => { const header = Buffer.alloc(8); header.writeUInt32BE(data.length); header.write(name, 4); return Buffer.concat([header, data, Buffer.alloc(4)]); };
    const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(1); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 6;
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(Buffer.from([0, 10, 10, 10, 255]))), chunk('IEND', Buffer.alloc(0))]);
    const { bases, candidate } = fixture(), directories = [...bases, candidate].map((capture, index) => {
      const dir = path.join(root, String(index)); fs.mkdirSync(dir);
      for (const pose of capture.poses) pose.png = { file: 'pixels.png', sha256: createHash('sha256').update(png).digest('hex') };
      capture.matrix.boots = [{ id: 'on_all', file: 'boot.json.gz' }];
      fs.writeFileSync(path.join(dir, 'matrix.json'), JSON.stringify(capture.matrix));
      fs.writeFileSync(path.join(dir, 'boot.json.gz'), gzipSync(JSON.stringify({ poses: capture.poses })));
      fs.writeFileSync(path.join(dir, 'pixels.png'), png); return dir;
    });
    const output = path.join(root, 'comparison.json'), cli = fileURLToPath(new URL('../tools/qa/gfx/xb2ch_compare.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [cli, 'calibrated-street', directories[0], directories[3], output, ...directories.slice(1, 3)], { timeout: 30000, encoding: 'utf8', windowsHide: true });
    assert.equal(result.error, undefined); assert.equal(result.status, 0, result.stderr);
    const comparison = JSON.parse(fs.readFileSync(output)); assert.equal(comparison.pass, true); assert.equal(comparison.views.length, 240);
    candidate.poses.at(-1).png.sha256 = '0'.repeat(64);
    fs.writeFileSync(path.join(directories[3], 'boot.json.gz'), gzipSync(JSON.stringify({ poses: candidate.poses })));
    const corrupted = spawnSync(process.execPath, [cli, 'calibrated-street', directories[0], directories[3], output, ...directories.slice(1, 3)], { timeout: 30000, encoding: 'utf8', windowsHide: true });
    assert.equal(corrupted.error, undefined); assert.equal(corrupted.status, 1);
    assert.ok(JSON.parse(fs.readFileSync(output)).evidenceIssues.some(issue => issue.includes('Recorded PNG hash differs')));
  } finally {
    assert.equal(path.dirname(path.resolve(root)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(root).startsWith('gbg3-street-cli-'));
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('all 240 street cells calibrate every BASE pair and compare candidate to every BASE', () => {
  const { bases, candidate } = fixture(), key = 'T3/C1_main_walk';
  for (const [index, capture] of [...bases, candidate].entries()) {
    const value = [0, 2, 5, 3][index];
    setMetric(capture, key, 'calls', 100 + value);
    setMetric(capture, key, 'triangles', 1000 + value * 10);
    setMetric(capture, key, 'frameMs', 12 + value / 10);
    capture.poses.find(p => keyOf(p) === key).pixel = [10 + value, 10, 10, 255];
  }
  const result = compareHardwareStreet(bases, candidate, readImage);
  assert.equal(result.pass, true, result.issues.join('\n'));
  assert.equal(result.comparisonMode, 'real-gpu-aa-envelope');
  assert.deepEqual(result.issues, []);
  assert.equal(result.calibration.baseRuns, 3);
  assert.equal(result.calibration.pairs.length, 3);
  assert.equal(result.calibration.rows.length, 240);
  assert.equal(result.comparisons.length, 3);
  assert.ok(result.comparisons.every(c => c.pass && c.rows.length === 240));
  assert.equal(result.views.length, 240);
  const view = result.views.find(v => v.key === key);
  assert.equal(view.envelope.calls, 5);
  assert.equal(view.envelope.triangles, 50);
  assert.equal(view.envelope.frameMs, 0.5);
  assert.equal(view.ownerStatus, 'PASS');
  assert.equal(view.owners.candidate.budget[0].limit, 16.7);
});

test('one profile cannot borrow another profile numeric envelope', () => {
  const { bases, candidate } = fixture();
  setMetric(bases[2], 'T3/C1_main_walk', 'calls', 200);
  setMetric(candidate, 'T1/C1_main_walk', 'calls', 101);
  const result = compareHardwareStreet(bases, candidate, readImage);
  assert.equal(result.pass, false);
  assert.equal(result.views.find(v => v.key === 'T3/C1_main_walk').envelope.calls, 100);
  const failed = result.views.find(v => v.key === 'T1/C1_main_walk');
  assert.equal(failed.envelope.calls, 0);
  assert.equal(failed.numericPass, false);
  assert.equal(failed.ownerStatus, 'PASS');
  assert.ok(result.comparisons.some(c => !c.pass));
});

test('every required static pin is exact; an A/A or candidate drift blocks numeric calibration', () => {
  const mutate = {
    expected: p => { p.expected.time += 0.01; }, time: p => { p.time += 0.01; },
    date: p => { p.date.day++; }, weather: p => { p.weather = 'rain'; },
    wetness: p => { p.wetness += 0.01; }, renderedWetness: p => { p.renderedWetness += 0.01; },
    camera: p => { p.camera.eye[0]++; }, qualityPin: p => { p.qualityPin.extra = true; },
    dynamics: p => { p.dynamics.seed++; }, query: p => { p.query.aq = '1'; },
    imageClock: p => { p.imageClock = true; }, perfStatic: p => { p.perfStatic = true; }, clockFrozen: p => { p.clockFrozen = true; },
  };
  for (const [field, change] of Object.entries(mutate)) {
    const { bases, candidate } = fixture();
    change((field.length % 2 ? bases[1] : candidate).poses[0].pins);
    let reads = 0;
    const result = compareHardwareStreet(bases, candidate, (...args) => { reads++; return readImage(...args); });
    assert.equal(result.pass, false, field);
    assert.equal(result.calibration, null, field);
    assert.deepEqual(result.comparisons, [], field);
    assert.ok(result.issues.some(issue => issue.includes(field)), field);
    assert.equal(reads, 0, field);
  }
});

test('native read times and moving actor counters are not deterministic static pins', () => {
  const { bases, candidate } = fixture();
  for (const [index, capture] of [...bases, candidate].entries()) {
    for (const pose of capture.poses) {
      pose.pins.readAt += index * 100;
      pose.pins.trafficStats.active += index;
      pose.pins.npcStats.active += index * 2;
      pose.sample.passCounts[1] += index;
    }
  }
  assert.equal(compareHardwareStreet(bases, candidate, readImage).pass, true);
});

test('the complete fixed five-profile plan, 240 unique rows, sources and numeric observations are mandatory', () => {
  const invalid = [
    f => f.bases.pop(), f => f.bases[1].poses.pop(), f => f.candidate.matrix.rows.pop(),
    f => { f.bases[1].poses[1] = structuredClone(f.bases[1].poses[0]); },
    f => { f.candidate.matrix.rows[1] = structuredClone(f.candidate.matrix.rows[0]); },
    f => { f.bases[1].matrix.source = 'other-base'; },
    f => { f.bases[1].matrix.base = 'other-origin'; }, f => { f.candidate.matrix.base = 'other-origin'; },
    f => { f.bases[1].matrix.source = ' '; }, f => { f.bases[1].matrix.base = ''; },
    f => { f.candidate.matrix.plan.seed++; }, f => { f.bases[0].matrix.plan.on[0].poses.pop(); },
    f => { for (const capture of [...f.bases, f.candidate]) delete capture.matrix.plan.on[0].viewport; },
    f => { f.candidate.matrix.frames = 6; },
    f => { f.bases[1].poses[0].measured.completed = 59; f.bases[1].matrix.rows[0].completed = 59; },
    f => { f.candidate.poses[0].measured.gpu = 'ANGLE SwiftShader'; f.candidate.matrix.rows[0].gpu = 'ANGLE SwiftShader'; },
    f => { f.candidate.poses[0].measured.w.frameP95 = null; f.candidate.matrix.rows[0].frameP95 = null; },
    f => { f.bases[2].poses[0].measured.w.callsP95.total = NaN; },
    f => { f.candidate.poses[0].measured.w.trisP95.total = Infinity; },
    f => { delete f.candidate.poses[0].pins.camera; },
    f => { f.candidate.matrix.rows[0].calls.total++; },
  ];
  for (const change of invalid) {
    const f = fixture(); change(f);
    const result = compareHardwareStreet(f.bases, f.candidate, readImage);
    assert.equal(result.pass, false);
    assert.equal(result.calibration, null);
    assert.ok(result.issues.length > 0);
  }
});

test('all browser audit fields must pass exactly before any image is read', () => {
  const invalid = { status: 'FAIL', launchAttempts: 2, blockedLaunchAttempts: 1, observedBrowserProcesses: 2, maxConcurrent: 2, allBrowsersClosed: false };
  for (const [field, value] of Object.entries(invalid)) {
    const { bases, candidate } = fixture();
    candidate.matrix.browserAudit[field] = value;
    let reads = 0;
    const result = compareHardwareStreet(bases, candidate, (...args) => { reads++; return readImage(...args); });
    assert.equal(result.pass, false, field);
    assert.equal(result.calibration, null, field);
    assert.ok(result.issues.some(issue => /audit/i.test(issue) && issue.includes(field)), field);
    assert.equal(reads, 0);
  }
});

test('browser audit identity must describe one real process and valid ordered ISO times', () => {
  const invalid = [
    a => { delete a.ownerPid; }, a => { a.ownerPid = 0; }, a => { a.ownerPid = Number.MAX_SAFE_INTEGER + 1; },
    a => { a.ownerPid = '123'; }, a => { delete a.startedAt; }, a => { a.startedAt = '2026-11-10'; },
    a => { a.finishedAt = 'not a timestamp'; }, a => { a.finishedAt = '2026-02-30T00:00:00.000Z'; },
    a => { a.finishedAt = new Date(Date.parse(a.startedAt) - 1).toISOString(); },
    a => { delete a.processIds; }, a => { a.processIds = []; }, a => { a.processIds.push(99999); },
    a => { a.processIds = [0]; }, a => { a.processIds = ['123']; },
  ];
  for (const change of invalid) {
    const { bases, candidate } = fixture(); change(candidate.matrix.browserAudit);
    let reads = 0;
    const result = compareHardwareStreet(bases, candidate, (...args) => { reads++; return readImage(...args); });
    assert.equal(result.pass, false);
    assert.equal(result.calibration, null);
    assert.ok(result.issues.some(issue => /browser audit/.test(issue)));
    assert.equal(reads, 0);
  }
});

test('cloned audit identities cannot supply an independent BASE or candidate capture', () => {
  for (const target of ['base', 'candidate', 'fourth-base']) {
    const { bases, candidate } = fixture();
    if (target === 'base') bases[1].matrix.browserAudit = structuredClone(bases[0].matrix.browserAudit);
    if (target === 'candidate') candidate.matrix.browserAudit = structuredClone(bases[0].matrix.browserAudit);
    if (target === 'fourth-base') bases.push(structuredClone(bases[0]));
    let reads = 0;
    const result = compareHardwareStreet(bases, candidate, (...args) => { reads++; return readImage(...args); });
    assert.equal(result.pass, false, target);
    assert.equal(result.calibration, null, target);
    assert.ok(result.issues.some(issue => /cloned browser audit identity/.test(issue)), target);
    assert.equal(reads, 0, target);
  }
});

test('decoded image dimensions must match each profile planned viewport', () => {
  for (const wrongCapture of ['base', 'candidate']) {
    const { bases, candidate } = fixture(), wrong = wrongCapture === 'base' ? bases[1] : candidate;
    const result = compareHardwareStreet(bases, candidate, (capture, pose) => capture === wrong
      ? { width: 2, height: 1, data: Uint8Array.from([...pose.pixel, ...pose.pixel]) } : readImage(capture, pose));
    assert.equal(result.pass, false);
    assert.equal(result.calibration, null);
    assert.match(result.issues.join('\n'), /decoded image dimensions differ from plan viewport 1x1/);
  }
  const { bases, candidate } = fixture();
  for (const capture of [...bases, candidate]) capture.matrix.plan.on[0].viewport.width = 0;
  const invalidPlan = compareHardwareStreet(bases, candidate, readImage);
  assert.equal(invalidPlan.pass, false);
  assert.equal(invalidPlan.calibration, null);
  assert.match(invalidPlan.issues.join('\n'), /invalid T3 plan viewport/);
});

test('matching null static pin fields remain invalid evidence', () => {
  for (const field of ['expected', 'time', 'camera', 'qualityPin', 'query', 'dynamics']) {
    const { bases, candidate } = fixture();
    for (const capture of [...bases, candidate]) capture.poses[0].pins[field] = null;
    const result = compareHardwareStreet(bases, candidate, readImage);
    assert.equal(result.pass, false, field);
    assert.equal(result.calibration, null, field);
    assert.ok(result.issues.some(issue => issue.includes(field)), field);
  }
});

test('owner timing failures retain literal budgets and varying error messages while allowing numeric diagnostics', () => {
  const { bases, candidate } = fixture(), key = 'T3/C1_main_walk';
  for (const [index, capture] of [...bases, candidate].entries()) {
    const value = [30, 31, 32, 31][index];
    setMetric(capture, key, 'frameMs', value);
    const pose = capture.poses[0], summary = capture.matrix.rows[0];
    pose.world.rows[0] = { key: 'frameMs', value, limit: 16.7, status: 'FAIL' };
    pose.error = `frame ${value} ms exceeds 16.7 ms`;
    summary.budget = structuredClone(pose.world.rows);
    summary.status = 'FAIL'; summary.failures = ['world budget failed or unmeasured']; summary.error = pose.error;
    capture.matrix.status = 'NO-GO';
  }
  const result = compareHardwareStreet(bases, candidate, readImage);
  assert.equal(result.pass, false);
  assert.ok(result.calibration);
  assert.ok(result.comparisons.every(c => c.pass));
  const view = result.views.find(v => v.key === key);
  assert.equal(view.numericPass, true);
  assert.equal(view.ownerStatus, 'FAIL');
  assert.equal(view.pass, false);
  assert.equal(view.owners.bases[0].budget[0].value, 30);
  assert.equal(view.owners.candidate.budget[0].limit, 16.7);
  assert.match(view.owners.bases[2].error, /32/);
  assert.ok(result.issues.some(issue => /owner/i.test(issue)));
});

test('pose count verdicts remain failures even when the matrix summary claims PASS', () => {
  const { bases, candidate } = fixture();
  candidate.poses[0].status = 'FAIL';
  const result = compareHardwareStreet(bases, candidate, readImage);
  assert.equal(result.pass, false);
  assert.ok(result.calibration);
  assert.equal(result.views[0].numericPass, true);
  assert.equal(result.views[0].ownerStatus, 'FAIL');
  assert.equal(result.views[0].owners.candidate.poseStatus, 'FAIL');
  const other = fixture();
  other.candidate.matrix.status = 'NO-GO';
  const matrixFailure = compareHardwareStreet(other.bases, other.candidate, readImage);
  assert.equal(matrixFailure.pass, false);
  assert.ok(matrixFailure.calibration);
  assert.ok(matrixFailure.issues.some(issue => /owner matrix status/.test(issue)));
});

test('optional plan hashes and pass IDs must match when present without comparing owner error text', () => {
  for (const change of [
    p => { p.sample.planSha256 = 'b'.repeat(64); },
    p => { p.sample.passIds = [1, 2, 3]; },
    p => { delete p.sample.planSha256; },
  ]) {
    const { bases, candidate } = fixture(); change(candidate.poses[0]);
    const result = compareHardwareStreet(bases, candidate, readImage);
    assert.equal(result.pass, false);
    assert.equal(result.calibration, null);
    assert.ok(result.issues.some(issue => /planSha256|passIds/.test(issue)));
  }
});

test('unreadable images fail closed and valid comparison never mutates captures', () => {
  const { bases, candidate } = fixture(), before = structuredClone({ bases, candidate });
  const failed = compareHardwareStreet(bases, candidate, () => { throw Error('PNG missing'); });
  assert.equal(failed.pass, false);
  assert.equal(failed.calibration, null);
  assert.match(failed.issues.join('\n'), /PNG missing/);
  assert.equal(compareHardwareStreet(bases, candidate, readImage).pass, true);
  assert.deepEqual({ bases, candidate }, before);
});
