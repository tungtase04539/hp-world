#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PATHS, facts16, sha256, jsonBytes, untar } from '../nqocq2/bundle.mjs';
import { readGlb } from '../../lib/glb_io.mjs';
import { winterStretch } from '../nqocq2/build.mjs';
import { freezeWinterEdges, measureFrozenWinter } from './geometry.mjs';
import { runtimePolicy } from '../nqo/runtime_motion.mjs';
import { assertRuntimePolicy } from '../nqo/audit.mjs';

export const BASE = 'ba67c3e6856dad6d0f72424f4c6c899fd75a4b9b';
export const R1 = '9073cf7f5a87f03794ce3aa3ba1d5ec2421d860e';
export const APPROVAL_TAR = 'c8de1be8ce3cd1aa9148d9d43fe6daa845193d46062644d3caf3a3dfc22b34c5';
export const WRITE_SET = Object.freeze([
  'tools/char/nqocq3/build.mjs', 'tools/char/nqocq3/geometry.mjs', 'tools/char/nqocq3/texture.mjs',
  'tools/char/nqocq3/audit.mjs', 'tools/char/nqocq3/preview.mjs', 'tools/char/nqocq3/preview.html',
  'tests/nqo/nqocq3_quality.test.mjs', 'tests/nqo/fixtures/nqocq3_witnesses.json', 'docs/NQOCQ3_REPORT.md',
]);
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const git = args => execFileSync('git', args, { cwd: ROOT, timeout: 60000, maxBuffer: 256 * 1048576 });
const readJSON = async file => JSON.parse(await fs.readFile(file, 'utf8'));
const save = async (file, value) => { await fs.mkdir(path.dirname(file), { recursive: true }); await fs.writeFile(file, jsonBytes(value)); };
const check = (ok, message) => { if (!ok) throw Error('NQOCQ3 ' + message); };

export async function fingerprint(file, expected) {
  const bytes = await fs.readFile(file), row = { file, bytes: bytes.length, sha256: sha256(bytes) };
  check(!expected || row.sha256 === expected, 'input hash mismatch ' + file);
  return row;
}

export async function preflight(out, { attach = process.env.MAC_ATTACH_DIR, previous = '/Users/macstudio/hp-world-work/jobs-out/NQOCQ2F' } = {}) {
  check(attach, 'MAC_ATTACH_DIR required');
  check(git(['rev-parse', 'HEAD']).toString().trim() === BASE || git(['merge-base', '--is-ancestor', BASE, 'HEAD']).length === 0, 'code BASE ancestry');
  const branch = git(['branch', '--show-current']).toString().trim();
  check(branch === 'mac/NQOCQ3', 'own branch required');
  const scopeFile = path.join(attach, 'jobs-out/SPECCHK_NQOCQ3/scope.json'), scope = await readJSON(scopeFile);
  check(scope.id === 'NQOCQ3' && scope.baseObserved === BASE && !scope.dependencies.length && !scope.conflicts.length && !scope.unparsed.length && !scope.missingQueueSpecs.length && scope.rgbDependsOnNqocq3 === false && scope.rows.every(r => !r.intersections.length), 'dispatch scope/intersection/dependency proof');
  check(JSON.stringify(scope.writeSet) === JSON.stringify(WRITE_SET), 'dispatch WRITE_SET');
  const publishRoot = path.join(attach, 'jobs-out/NQOCQ2/publish-rel1');
  const manifestFile = path.join(publishRoot, 'NQOCQ2_MANIFEST.json'), manifestBytes = await fs.readFile(manifestFile), manifest = JSON.parse(manifestBytes);
  const published = await readJSON(path.join(publishRoot, 'PUBLISHED.json'));
  const approvalFile = path.join(attach, 'jobs-out/NQOCQ2F/OWNER_APPROVAL.json'), approval = await readJSON(approvalFile);
  check(published.assetsSha === R1 && published.files === 16 && published.tarSha256 === APPROVAL_TAR && sha256(manifestBytes) === published.manifestSha256, 'published R1 receipt/manifest hash');
  check(approval.decision === 'approved' && approval.candidateTarSha256 === APPROVAL_TAR && /release 1 only/.test(approval.overrides), 'approval limited to release 1');
  check(manifest.files.length === 16 && JSON.stringify(manifest.files.map(r => r.path)) === JSON.stringify(PATHS), 'R1 canonical 16 paths');
  const tarFile = path.join(previous, 'attempt-1/run1/candidate.tar'), tar = await fs.readFile(tarFile);
  check(sha256(tar) === APPROVAL_TAR, 'approval tar hash');
  const archive = untar(tar); check(archive.size === 17 && archive.has('NQOCQ2_MANIFEST.json'), 'approval tar inventory');
  const files = [];
  for (const name of PATHS) {
    const bytes = git(['show', R1 + ':' + name]), expected = manifest.files.find(r => r.path === name);
    check(sha256(bytes) === expected.sha256 && bytes.length === expected.bytes && archive.get(name)?.equals(bytes), 'R1 SHA/bytes/approved preimage ' + name);
    const facts = facts16(bytes, name, { pinJoints: manifest.inputs.pinJoints });
    check(facts.tris >= (expected.tier === 'lite' ? 12000 : 25000) && facts.tris <= (expected.tier === 'lite' ? 14900 : 29900), 'R1 triangle budget');
    const target = path.join(out, 'rel1', name); await fs.mkdir(path.dirname(target), { recursive: true }); await fs.writeFile(target, bytes);
    files.push({ ...facts, id: expected.id, tag: expected.tag, tier: expected.tier, gender: expected.gender,
      gitPreimage: git(['rev-parse', R1 + ':' + name]).toString().trim(), structurePass: true });
  }
  const originalConfig = await readJSON(path.join(previous, 'inputs.json')), originalBaseline = await readJSON(path.join(previous, 'baseline.json'));
  const originalReceipt = await readJSON(path.join(previous, 'receipt.json'));
  const frozen = [], exports = [], crops = [], tools = [], originals = [];
  for (const tag of [...new Set(files.map(f => f.tag))]) {
    const headerFile = path.join(previous, 'frozen', tag, 'surface.json'), header = await readJSON(headerFile);
    frozen.push(await fingerprint(headerFile));
    for (const key of ['occupied', 'chart', 'region', 'skin', 'hair', 'triangle', 'authored']) {
      const r = await fingerprint(path.join(previous, 'frozen', tag, header[key].file), header[key].sha256);
      check(r.bytes === header[key].bytes, 'frozen mask byte length'); frozen.push(r);
    }
    frozen.push(await fingerprint(path.join(previous, 'frozen', tag, 'concept.json')));
    for (const tier of ['full', 'lite']) {
      const expected = originalBaseline.exports.find(r => r.tag === tag && r.tier === tier);
      exports.push(await fingerprint(path.join(previous, 'exports', tag, tier + '.glb'), expected.sha256));
    }
    const expectedCrop = manifest.inputs.crops.find(r => r.tag === tag);
    crops.push(await fingerprint(path.join(originalConfig.crops, tag, '1_front.png'), expectedCrop.sha256));
  }
  const previewFile = path.join(previous, 'preview/index.json'), oldPreview = await readJSON(previewFile);
  // Original PNGs are read and hashed; the old index never substitutes for new R1 captures.
  for (const r of [...oldPreview.shots, ...oldPreview.details]) originals.push(await fingerprint(path.join(previous, 'preview', r.file), r.pngSha256));
  const logo = path.join(attach, 'refs/ngoquyen/logo_thpt_ngoquyen_owner_20261114.jpg');
  const logoExpected = (await fs.readFile(logo + '.sha256', 'utf8')).trim().split(/\s+/)[0];
  tools.push(await fingerprint(logo, logoExpected), await fingerprint(logo + '.sha256'), await fingerprint(path.join(attach, 'refs/ngoquyen/LOGO_PERMISSION.md')));
  const gltfpack = path.join(attach, 'box-attach/A2G-in/gltfpack/library.js');
  for (const r of manifest.gltfpack.files) tools.push(await fingerprint(path.join(path.dirname(gltfpack), r.path), r.sha256));
  process.env.GLTFPACK_MODULE = gltfpack;
  for (const r of ['latin', 'latin-ext', 'vietnamese']) {
    const name = 'assets/fonts/be-vietnam-pro-' + r + '-700-normal.woff2';
    const expected = originalReceipt.tools.find(t => t.path === name); check(expected, 'frozen font hash missing ' + name);
    tools.push(await fingerprint(path.join(ROOT, name), expected.sha256));
  }
  const requireRows = [];
  for (const [file, expressions] of [
    ['tools/char/nqocq2/bundle.mjs', ['export const PATHS=Object\\.freeze', 'export function facts16\\(']],
    ['tools/char/nqocq2/metrics.mjs', ['export function measureQuality\\(', 'export function measurePlateBackground\\(']],
    ['tools/char/nqo/audit.mjs', ['export function auditMotionGate\\(', 'export function assertRuntimePolicy\\(']],
    ['tools/char/nqo/runtime_motion.mjs', ['export async function runtimeMotionMetrics\\(']],
    ['tools/char/nqo/bundle.mjs', ['export function ustar\\(', 'export function untar\\(']],
    ['tools/qa/gpulock.mjs', ['export async function acquireGpu\\(']],
  ]) {
    const bytes = await fs.readFile(path.join(ROOT, file));
    for (const expression of expressions) requireRows.push({ file, expression, sha256: sha256(bytes), pass: new RegExp(expression).test(bytes.toString()) });
  }
  check(requireRows.every(r => r.pass), 'REQUIRES APIs'); assertRuntimePolicy(runtimePolicy);
  const readOnly = [];
  for (const file of git(['ls-files', '-z', '--', 'tools/char/nqo', 'tools/char/nqocq2', 'tests/nqo', 'js', 'content', 'lib', 'assets/fonts', 'KNOWLEDGE.md', 'CLAUDE.md']).toString().split('\0').filter(Boolean)) {
    if (WRITE_SET.includes(file)) continue;
    readOnly.push({ path: file, sha256: sha256(await fs.readFile(path.join(ROOT, file))) });
  }
  const result = {
    schema: 'hp.nqocq3-inputs/1', BASE, R1, expectedParent: R1, branch, attach, previous, gltfpack, logo,
    scope: await fingerprint(scopeFile), approval: await fingerprint(approvalFile), approvalTar: await fingerprint(tarFile),
    published: await fingerprint(path.join(publishRoot, 'PUBLISHED.json')), manifest: await fingerprint(manifestFile),
    previousReceipt: await fingerprint(path.join(previous, 'receipt.json')),
    files, frozen, exports, crops, originals, tools, readOnly, requires: requireRows, runtimePolicy,
    cameras: { viewport: [1280, 720], dpr: 1, fov: 60, day: 10, distanceM: { cloth: 2, hair: 2, logo: 1, anatomy: 1 }, plates: ['#E8EEF5', '#20242A'] },
  };
  await save(path.join(out, 'inputs.json'), result);
  console.log('NQOCQ3_INPUTS R1=' + R1 + ' files=16 approval_tar=' + APPROVAL_TAR + ' originals=' + originals.length);
  return result;
}

export async function baseline(out, options = {}) {
  check(!await fs.stat(path.join(out, 'baseline.json')).catch(() => null), 'baseline already frozen; use fresh output');
  const inputs = await preflight(out, options), winter = [];
  for (const row of inputs.files.filter(r => /^P[78]$/.test(r.id))) {
    const glb = readGlb(await fs.readFile(path.join(out, 'rel1', row.path))), frozen = freezeWinterEdges(glb, { assetSha256: row.sha256 });
    const identityFile = path.join(out, 'winter-identities', row.id + '_' + row.tier + '.json');
    await save(identityFile, frozen);
    const repeats = [];
    for (let i = 0; i < 3; i++) repeats.push(await measureFrozenWinter(glb, frozen));
    check(repeats.every(r => jsonBytes(r).equals(jsonBytes(repeats[0]))), 'BASE geometry repeat mismatch');
    const legacy = await winterStretch(glb);
    check(Math.abs(legacy.p99 - repeats[0].p99) < 1e-10, 'winter legacy anchor mismatch');
    winter.push({ path: row.path, id: row.id, tier: row.tier, sha256: row.sha256,
      identities: await fingerprint(identityFile), identitiesSha256: frozen.identitiesSha256, frozenEdgeCount: frozen.edges.length,
      repeats, legacy });
    console.log('NQOCQ3_BASE ' + row.id + ' ' + row.tier + ' p99=' + repeats[0].p99 + ' maximum=' + repeats[0].maximum + ' coverage=' + repeats[0].coverage);
  }
  const result = { schema: 'hp.nqocq3-baseline/1', BASE, R1, inputsSha256: sha256(await fs.readFile(path.join(out, 'inputs.json'))), winter,
    status: 'BASE_GEOMETRY_FROZEN; native calibration and ideal readability must pass before repair', candidateCreated: false };
  await save(path.join(out, 'baseline.json'), result);
  return result;
}

export async function main(args) {
  const [command, ...rest] = args, options = {};
  for (let i = 0; i < rest.length; i += 2) { check(/^--[a-z-]+$/.test(rest[i]) && rest[i + 1], 'expected --key value'); options[rest[i].slice(2)] = rest[i + 1]; }
  check(options.out, '--out required'); const out = path.resolve(options.out);
  const release2b = ['build', 'pack'].includes(command) && (options.release === '2b' ||
    (await readJSON(path.join(out, 'calibration.json')).catch(e => { if (e.code === 'ENOENT') return null; throw e; }))?.schema === 'hp.nqocq4-calibration/1');
  if (release2b) {
    const { runGuardedStage } = await import('../nqocq4/stages.mjs');
    return runGuardedStage(command, out);
  }
  if (command === 'baseline') return baseline(out);
  throw Error('NQOCQ3 repair/pack unavailable until complete BASE calibration and native-readable ideal are frozen');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try { await main(process.argv.slice(2)); } catch (e) { console.error(e.stack); process.exitCode = 1; }
}
