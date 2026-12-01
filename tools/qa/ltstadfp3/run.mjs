// Independent BASE calibration, untouched holdout, then native HEAD captures.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { gzipSync, gunzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
import { staticServer } from './static.mjs';
import { inventoryDiff } from './inventory.mjs';

const dispatchBase = process.env.LTSTADFP_BASE_SHA;
if (dispatchBase !== undefined) assert.match(dispatchBase, /^[a-f0-9]{40}$/, 'LTSTADFP_BASE_SHA must be a 40hex commit');
// Legacy default is import-only. main requires an explicit dispatch pin.
export const BASE = dispatchBase ?? 'c005dfef368b74114ed5f1624a7996a3b0209784';
export const CONTROLS = ['street', 'W-column-standing', 'W-mid-standing', 'pitch-to-W', 'RB-boom', 'bench-standing',
  'bench-seated', 'chess-table', 'motorbike', 'aerial', 'lmproc-off', 'W-centre-TP-first', 'W-stand-first'];
export const hash = data => createHash('sha256').update(data).digest('hex');
const same = (a, b) => { try { assert.deepEqual(a, b); return true; } catch { return false; } };

export function calibrateBytes(samples, { sources, frozenAt } = {}) {
  assert.equal(samples.length, 3, 'three independent BASE boots required');
  assert.ok(sources?.length === 3 && new Set(sources.map(s => s.boot)).size === 3 && sources.every(s => s.arm === 'BASE' && s.base === BASE), 'BASE-only budget sources');
  assert.ok(frozenAt && sources.every(s => Date.parse(s.finished) <= Date.parse(frozenAt)), 'freeze follows all BASE sources');
  const floor = new Uint8Array(samples[0].length), pairs = [];
  for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
    assert.equal(samples[a].length, samples[b].length); let count = 0, max = 0;
    for (let i = 0; i < floor.length; i++) { const d = Math.abs(samples[a][i] - samples[b][i]); if (d) count++; max = Math.max(max, d); floor[i] = Math.max(floor[i], d); }
    pairs.push({ a, b, count, max });
  }
  return { floor, D: Math.max(...pairs.map(p => p.count)), pairs, floorHash: hash(floor), sourceHashes: samples.map(hash), sources, frozenAt };
}
export function compareBytes(reference, candidate, budget) {
  assert.equal(reference.length, candidate.length); assert.equal(reference.length, budget.floor.length);
  assert.equal(hash(budget.floor), budget.floorHash, 'immutable per-byte budget');
  let count = 0, max = 0, overBudgetBytes = 0;
  for (let i = 0; i < reference.length; i++) {
    const delta = Math.abs(reference[i] - candidate[i]); if (delta) count++; max = Math.max(max, delta);
    if (delta > budget.floor[i]) overBudgetBytes++;
  }
  return { pass: count <= budget.D && overBudgetBytes === 0, count, max, overBudgetBytes, D: budget.D };
}
export function compareCounters(a, b) {
  // A lower submission/resource count is a regression too. No normalization,
  // +/- tolerance, omission of shadow submissions or cross-boot UUID matching.
  assert.ok(a?.passes?.length && b?.passes?.length, 'raw per-pass evidence required');
  assert.ok(a.frames?.length === 120 && b.frames?.length === 120, '120 counted production frames required');
  return same(a, b);
}
export function compareEvidence(base, head) {
  const errors = [];
  if (!base || !head || !same(base.pre, head.pre) || !same(base.post, head.post) || !same(base.state, head.state)) errors.push('state drift');
  if (!base?.nativePixels || !head?.nativePixels || base.nativePixels.source !== 'production-rendered-readPixels' || head.nativePixels.source !== 'production-rendered-readPixels') errors.push('missing boundary readback');
  if (CONTROLS.includes(head?.label) && head.label.endsWith('-first') && (!head.firstReturn || head.returnFrames !== 1 || !base?.firstReturn || base.returnFrames !== 1)) errors.push('late/missing FIRST return');
  if (head?.label === 'aerial' && (!base?.aerial?.orthographic || !base.aerial.exited || !head.aerial?.orthographic || !head.aerial.exited)) errors.push('aerial proxy');
  if (!base?.counters || !head?.counters || !compareCounters(base.counters, head.counters)) errors.push('counter drift/missing');
  return { pass: errors.length === 0, errors };
}

export function validateNativeViews(run) {
  const errors = [];
  for (const row of run.rows || []) {
    const prefix = `T${row.tier}-${row.profile}`;
    if (!row.ok || row.errors?.length || row.offErrors?.length || row.info?.tier !== row.tier || !/Metal/.test(row.info?.renderer)) errors.push(prefix + ' native boot/errors');
    for (const label of ['W-top-centre', 'W-top-column']) {
      const v = row.views.find(v => v.label === label);
      if (!v || !(v.potential > 0) || v.clearRatio < .95 || v.pitchFrac < .05 || v.aimDeg > 1) errors.push(prefix + ' ' + label + ' pitch rays');
      if (v?.pre.near !== .08 || v.actualRenderNear !== .08 || v.afterRenderNear !== .3 || v.pre.localVisible || v.opaqueSelfHits !== 0 || !v.hiddenSelfCrossCheck?.exact) errors.push(prefix + ' ' + label + ' render near/self');
      if (v?.nearClearance.lookGrid.length !== 403 || !v.nearClearance.lookGrid.every(g => g.clear) || !(v.nearClearance.sweptSeparation > 0)) errors.push(prefix + ' ' + label + ' swept near rectangle');
      if (!v?.ui?.hit || v.ui.overlaps?.length || v.ui.bounds.width < 44 || v.ui.bounds.height < 44 || v.ui.contrast < 4.5) errors.push(prefix + ' ' + label + ' accessible control');
    }
    const night = row.views.find(v => v.label === 'W-centre-night'), english = row.views.find(v => v.label === 'E-button-en');
    if (!(night?.ui?.contrast >= 4.5) || night.pre.near !== .08) errors.push(prefix + ' night');
    if (english?.ui?.label !== 'Third-person view (C)' || !english.ui.hit || english.ui.bounds.height < 44 || english.ui.overlaps?.length) errors.push(prefix + ' English control');
    if (row.anatomy?.length !== 2 || row.anatomy.some(a => !(a.error <= .10))) errors.push(prefix + ' male/female anatomy');
    for (const mode of ['photo', 'cine', 'aerial']) {
      const entry = row.modes?.find(v => v.mode === mode + '-enter'), exit = row.modes?.find(v => v.mode === mode + '-exit');
      if (!entry?.pre.localVisible || exit?.pre.near !== .08 || exit.pre.localVisible) errors.push(prefix + ' native ' + mode + ' suspension');
      if (mode === 'aerial' && !entry?.pre.isOrthographicCamera) errors.push(prefix + ' native aerial proxy');
    }
    if (row.cycles?.count !== 20 || Object.values(row.cycles.growth).some(v => v !== 0) || !same(row.cycles.listenersBefore, row.cycles.listenersAfter)) errors.push(prefix + ' 20-cycle plateau');
  }
  if (!run.rows?.length) errors.push('missing native rows');
  return { pass: !errors.length, errors };
}

function write(out, name, value) { fs.writeFileSync(path.join(out, name), JSON.stringify(value, null, 2) + '\n'); }
function audit(repo, out, attach, name = 'preflight.json') {
  const files = execFileSync('git', ['ls-files', '-z'], { cwd: repo, timeout: 60000 }).toString().split('\0').filter(Boolean);
  const protectedFiles = files.filter(p => /^(js|lib|content|assets|assets_lite|css)\//.test(p) || /^[^/]+\.(html|js)$/.test(p));
  const protectedHashes = Object.fromEntries(protectedFiles.filter(p => fs.existsSync(path.join(repo, p))).map(p => [p, hash(fs.readFileSync(path.join(repo, p)))]));
  const inputs = {};
  const inputPaths = ['phaseD/jobs/LTSTADFP3.md', 'phaseD/jobs/LTSTADFP3F.md', 'phaseD/jobs/LTSTADFP3F-FOLLOWUP.md',
    'phaseD/jobs/LTSTADFP3F_touch_patch.diff', 'advreview/state/LTSTADFP3F.out', 'phaseD/jobs/LTOVAL1.md',
    'phaseD/jobs/LTOVAL2.md', 'phaseD/jobs/STREETBAKE2.md', 'phaseD/jobs/STREETBAKE2R.md', 'phaseD/jobs/DACAU2BFOR.md',
    'phaseD/jobs/phaseE/n1_assets.sh', 'jobs-out/SPECCHK_LTSTADFP4/SPECCHK_LTSTADFP4_REPORT.md', 'box-attach/primer/test_select.mjs'];
  for (const p of inputPaths) inputs[p] = hash(fs.readFileSync(path.join(attach, p)));
  const receipt = 'jobs-out/SPECCHK_LTSTADFP4/SPECCHK_LTSTADFP4_REPORT.md';
  assert.match(fs.readFileSync(path.join(attach, receipt), 'utf8'), /ĐÃ serialize bằng dependency/);
  const dependencies = { LTSTADFP3F: '061ec868f31ee519737b2b0fe6226ad4e74e6e7f',
    LTOVAL1: 'cf8a4af72d1f39cbcb443e1382f2064524e9dfd5', LTOVAL2: 'd5d3464759205afd2d73020cf5d58c1bb8a2a3fa',
    DACAU2BFOR: '0dcad2433b79deeffdca3aaa7bb733bcb1004c69' };
  for (const sha of Object.values(dependencies)) execFileSync('git', ['merge-base', '--is-ancestor', sha, BASE], { cwd: repo, timeout: 10000 });
  const scope = { receipt, sha256: inputs[receipt], dependencies, audit: 'attached ownership receipt + immutable BASE ancestry',
    unrestrictedConflictOwner: 'DACAU2BFOR; serialized by dependency',
    writeSet: ['inventory.mjs', 'browser.mjs', 'run.mjs', 'settle.test.mjs', 'comparator.test.mjs'].map(p => 'tools/qa/ltstadfp3/' + p).concat('docs/LTSTADFP4_REPORT.md') };
  const assets = {};
  for (const p of ['assets/N1_Nam.glb', 'assets/N1_Nu.glb', 'assets_lite/N1_Nam.glb', 'assets_lite/N1_Nu.glb']) {
    const b = fs.readFileSync(path.join(repo, p)), pinned = execFileSync('git', ['show', '0120be106238e95d8db230ce960061a1defa15ec:' + p], { cwd: repo, timeout: 30000, maxBuffer: 32 * 1024 * 1024 });
    assert.equal(b.toString('ascii', 0, 4), 'glTF'); assert.equal(b.readUInt32LE(8), b.length); assert.equal(hash(b), hash(pinned)); assets[p] = { bytes: b.length, sha256: hash(b) };
  }
  const sourceHashes = Object.fromEntries(['inventory.mjs', 'browser.mjs', 'run.mjs', 'static.mjs', 'ui.mjs', 'readback.mjs'].map(p =>
    [p, hash(fs.readFileSync(new URL('./' + p, import.meta.url)))]));
  const result = { base: BASE, headAtStart: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, timeout: 10000 }).toString().trim(), platform: process.platform, arch: process.arch, inputs, protectedHashes, assets, sourceHashes, scope, at: new Date().toISOString() };
  write(out, name, result); return result;
}

async function freeze(repo) {
  const source = `await import(${JSON.stringify(pathToFileURL(repo + '/tests/net/register.mjs').href)});
    const {makeCtx,TARGETS}=await import(${JSON.stringify(pathToFileURL(repo + '/js/lm/index.js').href)});
    const m=await import(${JSON.stringify(pathToFileURL(repo + '/js/lm/svd_lachtray.js').href)});
    const {groundHeightNoDeck}=await import(${JSON.stringify(pathToFileURL(repo + '/js/terrain.js').href)});
    const {makeDeckIndex}=await import(${JSON.stringify(pathToFileURL(repo + '/js/bridges.js').href)});
    const {createHash}=await import('node:crypto');const hash=b=>createHash('sha256').update(b).digest('hex');
    const w={decks:makeDeckIndex([]),lmMasses:[],facadeMats:[]};const {k,pend}=makeCtx('svd_lachtray',TARGETS.svd_lachtray,{world:w,LAND_H:2,groundHeightNoDeck},null);await m.default.build(k);
    const buffers=[];for(const B of pend.builders){for(const[name,b]of B.bufs)buffers.push({name,mk:b.mk,bk:b.bk,arrays:Object.fromEntries(['p','n','c','u','i','e'].filter(n=>b[n]).map(n=>[n,hash(Buffer.from(new Float64Array(b[n]).buffer))]))});for(const[name,v]of B.custom){const x=v.m;buffers.push({name,type:x.type,color:x.color?.toArray(),emissive:x.emissive?.toArray(),emissiveIntensity:x.emissiveIntensity,side:x.side,opacity:x.opacity,transparent:x.transparent,depthWrite:x.depthWrite,depthTest:x.depthTest,roughness:x.roughness,metalness:x.metalness,map:x.map?{width:x.map.image?.width,height:x.map.image?.height,wrapS:x.map.wrapS,wrapT:x.map.wrapT,minFilter:x.map.minFilter,magFilter:x.map.magFilter}:null});}}
    console.log(JSON.stringify({buffers,seats:m.seats,terraces:m.terraces,slabs:m.camSlabs}));`;
  const result = {};
  for (const tier of [1, 3]) result[tier] = JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', source], { cwd: repo, timeout: 120000, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, HP_TIER: String(tier) } }).toString().trim().split('\n').at(-1));
  return result;
}

// Extra FIRST contexts keep the original labels and use the pinned comparators.
// Their independent boots and BASE-only budgets never change the core 52 rows.
function extraEntries(run) {
  const entries = [];
  for (const tier of [1, 3]) for (const profile of ['pc', 'phone']) for (const context of ['look', 'relocation']) {
    const row = run.rows.find(r => r.tier === tier && r.profile === profile);
    const extra = row?.extraFirst?.find(r => r.context === context);
    for (const label of ['W-centre-TP-first', 'W-stand-first']) {
      const view = extra?.views.find(v => v.label === label), key = `T${tier}-${profile}-${context}-${label}`;
      assert.ok(view, 'missing extra FIRST key ' + run.phase + '/' + key);
      entries.push({ key, view });
    }
  }
  return entries;
}
function admitExtraBases(runs) {
  const rows = [], values = runs.map(extraEntries);
  for (let i = 0; i < 16; i++) for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
    const result = compareEvidence(values[a][i].view, values[b][i].view);
    rows.push({ key: values[a][i].key, a: runs[a].phase, b: runs[b].phase, ...result });
  }
  return { rows, pass: rows.length === 48 && rows.every(r => r.pass) };
}
function calibrateExtraRuns(out, runs) {
  const values = runs.map(extraEntries), frozenAt = new Date().toISOString(), rows = [];
  fs.mkdirSync(path.join(out, 'first-budget'), { recursive: true });
  for (const { key } of values[0]) {
    const samples = runs.map(r => gunzipSync(fs.readFileSync(path.join(out, r.phase, key + '.rgba.gz'))));
    const b = calibrateBytes(samples, { sources: runs.map(r => ({ arm: 'BASE', base: BASE, boot: r.phase, finished: r.finished })), frozenAt });
    const file = path.join(out, 'first-budget', key + '.gz'); fs.writeFileSync(file, gzipSync(b.floor)); fs.chmodSync(file, 0o444);
    rows.push({ key, ...b, floor: undefined });
  }
  const budget = { base: BASE, frozenAt, rows }; write(out, 'first-budget.json', budget);
  fs.chmodSync(path.join(out, 'first-budget.json'), 0o444); return budget;
}
function compareExtraRuns(out, bases, candidate, budget) {
  assert.ok(Date.parse(budget.frozenAt) < Date.parse(candidate.started), 'extra FIRST budget frozen before candidate');
  const referenceEntries = bases.map(extraEntries), rows = [];
  for (const { key, view } of extraEntries(candidate)) {
    const b = budget.rows.find(r => r.key === key); assert.ok(b, 'missing extra FIRST budget ' + key);
    const floor = gunzipSync(fs.readFileSync(path.join(out, 'first-budget', key + '.gz')));
    const pixels = gunzipSync(fs.readFileSync(path.join(out, candidate.phase, key + '.rgba.gz')));
    for (const [i, base] of bases.entries()) {
      const before = referenceEntries[i].find(r => r.key === key).view;
      const reference = gunzipSync(fs.readFileSync(path.join(out, base.phase, key + '.rgba.gz')));
      const state = compareEvidence(before, view), rgba = compareBytes(reference, pixels, { ...b, floor });
      rows.push({ key, base: base.phase, candidate: candidate.phase, state, rgba, pass: state.pass && rgba.pass });
    }
  }
  return { rows, pass: rows.length === 48 && rows.every(r => r.pass) };
}

export function admitBaseRuns(runs) {
  assert.equal(runs.length, 3, 'three independent BASE boots required');
  assert.equal(new Set(runs.map(r => r.phase)).size, 3, 'independent BASE identities required');
  assert.ok(runs.every(r => r.phase.startsWith('base')), 'BASE-only admission');
  const rows = [], errors = [];
  for (const run of runs) {
    if (!run.ok) errors.push(run.phase + ' boot/collection failed');
    if (!same(run.rows.map(r => `T${r.tier}-${r.profile}`).sort(), ['T1-pc','T1-phone','T3-pc','T3-phone'])) errors.push(run.phase + ' missing/duplicate native profile');
  }
  for (const row of runs[0].rows) for (const label of CONTROLS) {
    const key = `T${row.tier}-${row.profile}-${label}`;
    const values = runs.map(r => r.rows.find(v => v.tier === row.tier && v.profile === row.profile)?.views.find(v => v.label === label));
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
      const before = values[a], after = values[b];
      if (!before || !after) { errors.push('missing BASE control ' + key); rows.push({ key, a: runs[a].phase, b: runs[b].phase, missing: true }); continue; }
      const comparison = compareEvidence(before, after);
      if (comparison.pass) continue;
      const numeric = [];
      const left = before.counters, right = after.counters;
      for (let i = 0; i < Math.max(left.frames.length, right.frames.length); i++) {
        const x = left.frames[i], y = right.frames[i];
        if (!same(x, y)) numeric.push({ frame: i + 1, before: x, after: y });
      }
      errors.push('BASE/BASE drift ' + key + ' ' + runs[a].phase + '/' + runs[b].phase);
      rows.push({ key, a: runs[a].phase, b: runs[b].phase, errors: comparison.errors, numeric,
        first: same(left.first, right.first) ? null : { before: left.first, after: right.first },
        passes: same(left.passes, right.passes) ? null : { before: left.passes, after: right.passes },
        provenance: inventoryDiff(left.provenance, right.provenance),
        templates: inventoryDiff(left.residency?.templates, right.residency?.templates),
        residents: inventoryDiff(left.residency?.residents, right.residency?.residents),
        residency: same(left.residency, right.residency) ? null : { before: left.residency, after: right.residency },
        state: comparison.errors.includes('state drift') ? { before: { pre: before.pre, post: before.post, state: before.state }, after: { pre: after.pre, post: after.post, state: after.state } } : null });
    }
  }
  return { base: BASE, valid: !errors.length, errors, rows };
}

function calibrateRuns(out, runs) {
  const rows = [], errors = [], frozenAt = new Date().toISOString(); fs.mkdirSync(path.join(out, 'parity-budget'), { recursive: true });
  for (const row of runs[0].rows) for (const label of CONTROLS) {
    const key = `T${row.tier}-${row.profile}-${label}`, values = runs.map(r => r.rows.find(s => s.tier === row.tier && s.profile === row.profile)?.views.find(v => v.label === label));
    assert.ok(values.every(Boolean), 'missing BASE control ' + key);
    if (!values.every(v => same(v.pre, values[0].pre) && same(v.post, values[0].post) && same(v.state, values[0].state))) errors.push('BASE/BASE state differs ' + key);
    if (!values.every(v => compareCounters(v.counters, values[0].counters))) errors.push('BASE/BASE counters differ ' + key);
    const samples = runs.map(r => gunzipSync(fs.readFileSync(path.join(out, r.phase, key + '.rgba.gz'))));
    const b = calibrateBytes(samples, { sources: runs.map(r => ({ arm: 'BASE', base: BASE, boot: r.phase, finished: r.finished })), frozenAt });
    fs.writeFileSync(path.join(out, 'parity-budget', key + '.gz'), gzipSync(b.floor));
    fs.chmodSync(path.join(out, 'parity-budget', key + '.gz'), 0o444);
    rows.push({ key, ...b, floor: undefined });
  }
  const budget = { base: BASE, rows, frozenAt, valid: !errors.length, errors, source: 'BASE only; all three pairs; absolute error for EACH RGBA BYTE' };
  write(out, 'parity-budget.json', budget); fs.chmodSync(path.join(out, 'parity-budget.json'), 0o444); return budget;
}

function compareRuns(out, bases, candidate, budget, holdout = false) {
  assert.ok(Date.parse(budget.frozenAt) < Date.parse(candidate.started), 'budget frozen before holdout/HEAD');
  const results = [];
  for (const row of candidate.rows) for (const label of CONTROLS) {
    const key = `T${row.tier}-${row.profile}-${label}`, head = row.views.find(v => v.label === label), b = budget.rows.find(b => b.key === key);
    assert.ok(head && b, 'missing evidence ' + key);
    const floor = gunzipSync(fs.readFileSync(path.join(out, 'parity-budget', key + '.gz')));
    const pixels = gunzipSync(fs.readFileSync(path.join(out, candidate.phase, key + '.rgba.gz')));
    for (const base of bases) {
      const before = base.rows.find(v => v.tier === row.tier && v.profile === row.profile)?.views.find(v => v.label === label);
      const reference = gunzipSync(fs.readFileSync(path.join(out, base.phase, key + '.rgba.gz')));
      const state = compareEvidence(before, head), rgba = compareBytes(reference, pixels, { ...b, floor });
      results.push({ key, base: base.phase, candidate: candidate.phase, state, rgba, pass: state.pass && rgba.pass });
    }
  }
  return { holdout, calibrationValid: budget.valid, rows: results, pass: budget.valid && results.length === 156 && results.every(r => r.pass) };
}

async function main() {
  const args = process.argv.slice(2), get = (key, d) => { const at = args.indexOf('--' + key); return at < 0 ? d : args[at + 1]; };
  const repo = path.resolve(get('repo', '.')), out = path.resolve(get('out', '/Users/macstudio/hp-world-work/jobs-out/LTSTADFP4/native'));
  const baseRepo = path.resolve(get('base-repo', out + '/baseline-tree'));
  const attach = get('attach', process.env.MAC_ATTACH_DIR);
  assert.match(dispatchBase || '', /^[a-f0-9]{40}$/, 'measurement requires LTSTADFP_BASE_SHA');
  assert.equal(get('base'), BASE, 'CLI/exported BASE must agree'); assert.ok(attach, 'explicit attachment directory required');
  assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64');
  fs.mkdirSync(out, { recursive: true });
  const temp = '/Users/macstudio/hp-world-work/tmp/LTSTADFP4-native'; fs.mkdirSync(temp, { recursive: true });
  process.env.TMPDIR = temp; process.env.HPW_DEBUG_DIR = out;
  const preflight = audit(repo, out, attach);
  assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: baseRepo, timeout: 10000 }).toString().trim(), BASE);
  const baselineAudit = audit(baseRepo, out, attach, 'baseline-preflight.json');
  assert.deepEqual(baselineAudit.protectedHashes, preflight.protectedHashes, 'ALL runtime bytes, including both UI modules and CSS');
  assert.deepEqual(baselineAudit.assets, preflight.assets, 'four pinned GLBs in both trees');
  const baseFreeze = await freeze(baseRepo), headFreeze = await freeze(repo);
  write(out, 'stadium-freeze.json', { base: baseFreeze, head: headFreeze, identical: same(baseFreeze, headFreeze) }); assert.deepEqual(baseFreeze, headFreeze);
  if (get('phase', 'all') === 'preflight') return;
  const { acquireGpu, gpuChromeArgs } = await import('../gpulock.mjs');
  const { PW_URL } = await import('../pw.mjs'); const { chromium } = await import(PW_URL);
  const { bootTestServer } = await import(pathToFileURL(repo + '/server/test/helpers/client.mjs'));
  const { collect, collectSmoke, collectOwner } = await import('./browser.mjs');
  let release, browser, web, baseWeb, game;
  const summary = { base: BASE, started: new Date().toISOString(), ok: false };
  async function close() { await browser?.close(); if (game) await game.app.stop(); await web?.close(); await baseWeb?.close(); release?.(); }
  process.once('SIGTERM', async () => { await close(); process.exitCode = 124; });
  try {
    release = await acquireGpu('LTSTADFP4 native render/parity', 300000);
    browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, timeout:180000, args: [...gpuChromeArgs(), '--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
    summary.chrome = browser.version(); write(out, 'native-admission.json', summary);
    web = await staticServer(repo, out, repo); baseWeb = await staticServer(baseRepo, out, baseRepo);
    game = await bootTestServer({ INVITE_REQUIRED: 'false', DATA_DIR: out + '/native-data' });
    const options = { out, tiers: get('tiers', '1,3').split(',').map(Number), profiles: get('profiles', 'pc,phone').split(','), measure: false };
    async function capture(phase, server) {
      const started = new Date().toISOString(); write(out, phase + '-started.json', { started });
      const rows = await collect(browser, server, game, { ...options, phase });
      const run = { phase, started, finished: new Date().toISOString(), rows, ok: rows.every(r => r.ok) };
      write(out, phase + '.json', run); return run;
    }
    if (get('phase') === 'probe') { const run=await capture('head-probe', web);summary.native=validateNativeViews(run);summary.ok=run.ok&&summary.native.pass;if(!summary.ok)process.exitCode=1;return; }
    if (get('phase') === 'owner') {
      const rows=await collectOwner(browser,web,game,{...options,phase:'head-owner'});write(out,'owner-captures.json',{rows});
      summary.ok=rows.every(r=>r.ok);if(!summary.ok)process.exitCode=1;return;
    }
    const bases = [];
    for (const phase of ['base', 'base-repeat', 'base-third']) bases.push(await capture(phase, baseWeb));
    const admission=admitBaseRuns(bases);write(out,'base-inventory-diff.json',admission);
    const extraAdmission=admitExtraBases(bases);write(out,'first-base-admission.json',extraAdmission);
    summary.baseNative=bases.map(run=>({phase:run.phase,...validateNativeViews(run)}));
    summary.calibrationValid=admission.valid&&extraAdmission.pass;
    if(!summary.calibrationValid)throw Error('BASE/BASE inventory/counter/state admission failed; HEAD parity NOT RUN; see base-inventory-diff.json');
    if(!summary.baseNative.every(r=>r.pass))throw Error('BASE native validators failed; HEAD parity NOT RUN');
    const budget = calibrateRuns(out, bases); summary.budget = { frozenAt: budget.frozenAt, rows: budget.rows.length, nonzero: budget.rows.filter(b => b.D).length };
    const extraBudget=calibrateExtraRuns(out,bases);
    await new Promise(r => setTimeout(r, 2));
    const holdout = await capture('base-holdout', baseWeb); const hold = compareRuns(out, bases, holdout, budget, true); write(out, 'holdout.json', hold);
    const extraHold=compareExtraRuns(out,bases,holdout,extraBudget);write(out,'first-holdout.json',extraHold);
    summary.calibrationValid=budget.valid;summary.holdoutPass=hold.pass;
    if(!hold.pass||!extraHold.pass||!validateNativeViews(holdout).pass)throw Error('untouched BASE holdout failed; HEAD parity NOT RUN; see holdout.json');
    summary.head = [];
    for (let i = 1; i <= 3; i++) {
      const head = await capture('head-' + i, web), result = compareRuns(out, bases, head, budget);
      const extra=compareExtraRuns(out,bases,head,extraBudget);write(out,'first-head-'+i+'.json',extra);
      const native = validateNativeViews(head);
      write(out, 'compare-head-' + i + '.json', { ...result, native, accepted: hold.pass && result.pass && native.pass && extra.pass }); summary.head.push({ phase: head.phase, pass: hold.pass && result.pass && native.pass && extra.pass });
    }
    const smokeRows = await collectSmoke(browser, web, game, { ...options, phase: 'smoke' }); write(out, 'smoke.json', smokeRows);
    const differences = Object.entries(preflight.protectedHashes).filter(([p, h]) => hash(fs.readFileSync(path.join(repo, p))) !== h);
    write(out, 'traffic-final.json', { status: differences.length ? 'CHANGED' : 'UNCHANGED', differences, files: Object.keys(preflight.protectedHashes).length, experiments: 'NOT RUN' });
    summary.ok = summary.head.every(h => h.pass) && smokeRows.every(r => r.ok) && !differences.length;
  } catch (error) { summary.error = error.stack; console.error('LTSTADFP3_NATIVE_FAIL ' + error.message); }
  finally {
    await close();
    const finalAudit=audit(repo,out,attach,'final-audit.json');
    summary.frozenSources=same(preflight.sourceHashes,finalAudit.sourceHashes);
    summary.protectedRuntime=same(preflight.protectedHashes,finalAudit.protectedHashes);
    summary.assetsUnchanged=same(preflight.assets,finalAudit.assets);
    if(!summary.frozenSources||!summary.protectedRuntime||!summary.assetsUnchanged)summary.ok=false;
    fs.rmSync(temp,{recursive:true,force:true});
    summary.finished = new Date().toISOString(); summary.cleaned = true; write(out, 'native-summary.json', summary);
  }
  if (!summary.ok) process.exitCode = 1;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
