#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { PATHS, sha256, jsonBytes, facts16 } from '../nqocq2/bundle.mjs';
import { getSharp } from '../../npc4_lite_rebuild.mjs';
import { measurePlateBackground } from '../nqocq2/metrics.mjs';
import { nativeGlyphMetrics } from './texture.mjs';
import { ROOT, BASE, R1 } from './build.mjs';

const json = async name => JSON.parse(await fs.readFile(name, 'utf8'));
const need = (ok, why) => { if (!ok) throw Error('NQOCQ3 audit ' + why); };
const save = (file, value) => fs.writeFile(file, jsonBytes(value));

export const QUALITY_ASSERTIONS = Object.freeze([
  'NQOCQ3 winter', 'NQOCQ3 smudge', 'NQOCQ3 cloth-hair', 'NQOCQ3 logo', 'NQOCQ3 anatomy',
]);

export function assertNativeEvidence(index, inputs, ideal) {
  need(index?.schema === 'hp.nqocq3-baseline-preview/1' && index.base === BASE && index.R1 === R1, 'BASE/R1 preview identity');
  need(index.details?.length === 960 && index.glyphRows?.length === 24, 'missing/extra native rows');
  need(JSON.stringify(index.files?.map(r => r.path)) === JSON.stringify(PATHS), 'exact 16 preview assets');
  for (const r of index.files) need(inputs.files.some(s => s.path === r.path && s.sha256 === r.sha256), 'preview asset SHA');
  need(index.errors?.length === 0 && index.browserCount === 1 && /Metal/.test(index.renderer) &&
    !/SwiftShader|llvmpipe|software/i.test(index.renderer), 'GPU/errors');
  need(index.cleanup?.browserClosed && index.cleanup?.gpuLeaseReleased && index.cleanup?.serverClosed, 'GPU cleanup');
  const seen = new Set();
  for (const r of index.details) {
    const key = [r.id, r.tierName, r.type, r.crop, r.mode, r.plate, r.repeat].join('/');
    need(!seen.has(key), 'duplicate native row ' + key); seen.add(key);
    const source = inputs.files.find(s => s.id === r.id && s.tier === r.tierName);
    need(source && [0, 1, 2].includes(r.repeat) && r.tier === (r.tierName === 'lite' ? 1 : 3), 'native row population/tier');
    need(r.sha256 === (r.type === 'ideal' ? ideal.rows.find(s => s.path === source.path)?.idealSha256 : source.sha256), 'native row GLB binding');
    need(r.viewport?.join() === '1280,720' && r.drawingBuffer?.join() === '1280,720' && r.camera?.fov === 60 &&
      r.camera?.distanceM === (r.type === 'ideal' ? 1 : 2) && Math.abs(r.day - 10) < 1e-8 && r.clip === 'Idle' && r.fraction === 0, 'native camera/light/pose');
    need(/^[a-f0-9]{64}$/.test(r.pngSha256), 'native PNG hash');
  }
  for (const r of inputs.files) for (const repeat of [0, 1, 2]) {
    const rows = index.details.filter(s => s.id === r.id && s.tierName === r.tier && s.repeat === repeat);
    for (const crop of ['torso', 'sleeves', 'back', 'legs']) for (const mode of ['shaded', 'albedo', 'mask'])
      need(rows.some(s => s.type === 'cloth' && s.crop === crop && s.mode === mode), 'missing cloth crop');
    for (const plate of ['#E8EEF5', '#20242A']) for (const mode of ['shaded', 'hair-hidden', 'mask'])
      need(rows.some(s => s.type === 'hair' && s.plate === plate && s.mode === mode), 'missing/duplicate hair plates');
  }
  return true;
}

export function verifyRed(text, exitCode) {
  need(Number(exitCode) === 1, '--verify-red requires exit 1');
  const names = [...text.matchAll(/^not ok \d+ - (.+)$/gm)].map(m => m[1]);
  need(names.length === 5 && QUALITY_ASSERTIONS.every(name => names.filter(s => s === name).length === 1), 'all five named quality assertions must fail exactly once');
  need((text.match(/code: 'ERR_ASSERTION'/g) ?? []).length === 5 && !/ERR_MODULE_NOT_FOUND|MODULE_NOT_FOUND|SyntaxError|timeout|cancelled: [1-9]|# skipped [1-9]/i.test(text), 'setup/environment/skip is not quality red');
  return { pass: true, exitCode: 1, assertions: names };
}

export async function freezeBaselineAudit(out) {
  const inputs = await json(path.join(out, 'inputs.json')), baseline = await json(path.join(out, 'baseline.json'));
  const preview = path.join(out, 'baseline-preview'), index = await json(path.join(preview, 'index.json')), ideal = await json(path.join(out, 'ideal-layout.json'));
  need(sha256(await fs.readFile(path.join(out, 'inputs.json'))) === baseline.inputsSha256 && index.inputsSha256 === baseline.inputsSha256, 'frozen inputs preimage');
  need(sha256(await fs.readFile(path.join(out, 'ideal-layout.json'))) === index.idealLayoutSha256, 'frozen ideal layout');
  assertNativeEvidence(index, inputs, ideal);
  const sharp = getSharp(), plates = [], glyphRows = [], repeats = [], structure = [];
  for (const row of inputs.files) {
    const bytes = await fs.readFile(path.join(out, 'rel1', row.path)); need(sha256(bytes) === row.sha256 && bytes.length === row.bytes, 'R1 asset preimage ' + row.path);
    structure.push(facts16(bytes, row.path));
  }
  for (const row of index.details) {
    const png = await fs.readFile(path.join(preview, row.file)); need(sha256(png) === row.pngSha256, 'PNG changed ' + row.file);
    if (row.type === 'hair' && row.mode !== 'mask') {
      const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const expected = row.plate === '#E8EEF5' ? [232, 238, 245] : [32, 36, 42];
      plates.push({ file: row.file, pngSha256: row.pngSha256, ...measurePlateBackground({ rgba: data, width: info.width, height: info.height }, expected) });
    }
    if (row.type === 'ideal' && row.mode === 'mask') {
      const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const measured = nativeGlyphMetrics({ rgba: data, width: info.width, height: info.height }, ideal.master.glyphs);
      const recorded = index.glyphRows.find(s => s.file === row.file);
      need(recorded && jsonBytes(recorded.glyphs).equals(jsonBytes(measured.glyphs)), 'independent glyph row mismatch');
      glyphRows.push({ id: row.id, tier: row.tierName, repeat: row.repeat, file: row.file, pngSha256: row.pngSha256, ...measured });
    }
    if (row.repeat === 0) {
      const rr = index.details.filter(s => s.id === row.id && s.tierName === row.tierName && s.type === row.type && s.crop === row.crop && s.mode === row.mode && s.plate === row.plate);
      repeats.push({ id: row.id, tier: row.tierName, type: row.type, crop: row.crop, mode: row.mode, plate: row.plate,
        count: rr.length, uniquePngHashes: new Set(rr.map(s => s.pngSha256)).size });
    }
  }
  for (const row of ideal.rows) {
    need(sha256(await fs.readFile(path.join(out, row.glbFile))) === row.idealSha256 &&
      sha256(await fs.readFile(path.join(out, row.donorFile))) === row.donorSha256, 'ideal/donor preimage');
    for (const f of Object.values(row.paths)) need(sha256(await fs.readFile(path.join(out, f.file))) === f.sha256, 'independent ideal map hash');
  }
  const toolHashes = [];
  for (const file of ['build.mjs', 'geometry.mjs', 'texture.mjs', 'audit.mjs', 'preview.mjs', 'preview.html'])
    toolHashes.push({ path: 'tools/char/nqocq3/' + file, sha256: sha256(await fs.readFile(path.join(ROOT, 'tools/char/nqocq3', file))) });
  const failures = [];
  if (glyphRows.some(r => !r.pass)) failures.push('Q3 BASE ideal has missing or undersampled native glyphs; native-readable ideal is not established');
  if (ideal.rows.some(r => r.missingDonors)) failures.push('Q3 independently clean cloth donor coverage incomplete');
  if (plates.some(r => !r.pass)) failures.push('Q2 native plate RGB');
  if (repeats.some(r => r.count !== 3 || r.uniquePngHashes !== 1)) failures.push('BASE native repeat variability requires calibration');
  // Missing annotations remain unmeasured, never zero-valued healthy/defect rows.
  const result = {
    schema: 'hp.nqocq3-calibration/1', BASE, R1, inputsSha256: baseline.inputsSha256,
    baselineSha256: sha256(await fs.readFile(path.join(out, 'baseline.json'))),
    previewSha256: sha256(await fs.readFile(path.join(preview, 'index.json'))),
    idealLayoutSha256: index.idealLayoutSha256, toolHashes, glyphRows, plates, repeats,
    geometryRepeats: baseline.winter.map(r => ({ path: r.path, identitiesSha256: r.identitiesSha256, frozenEdgeCount: r.frozenEdgeCount,
      coverage: r.repeats[0].coverage, p99: r.repeats[0].p99, maximum: r.repeats[0].maximum, repeatNoise: 0 })),
    structure: { files: structure.length, textureBytes: Object.fromEntries(['full','lite'].map(t => [t, structure.filter(r => r.path.startsWith(t === 'full' ? 'assets/' : 'assets_lite/')).reduce((s,r)=>s+r.texGpuBytes,0)])) },
    detectorCalibration: { status: 'NOT RUN: pre-repair native ideal did not pass', healthy: null, defects: null, thresholds: null,
      permittedCutoffs: { clothDeltaE00: [8,12], hairExteriorDeltaE00: [3,6], hairInteriorAbsDeltaL: [12,18] }, maxThreshold: .005 },
    nativeReadableIdeal: false, nativeReadableReview: 'FAIL/UNPROVED; no automatic readability approval from nonempty support',
    repairAuthorizedByCalibration: false, candidateCreated: false, pass: false, failures,
  };
  await save(path.join(out, 'calibration.json'), result);
  await fs.writeFile(path.join(out, 'calibration.json.sha256'), sha256(jsonBytes(result)) + '  calibration.json\n');
  await fs.chmod(path.join(out, 'calibration.json'), 0o444);
  return result;
}

// This verifier refuses release acceptance while the required pre-repair
// calibration is incomplete. It does not trust builder flags or grant the R1
// waiver to a replacement. Candidate Q1–Q6 verification remains unimplemented
// after that prerequisite failure and is reported explicitly.
export async function auditRelease2({ out }) {
  const calibration = await json(path.join(out, 'calibration.json'));
  if (calibration.schema === 'hp.nqocq4-calibration/1') {
    const { auditRelease2b } = await import('../nqocq4/stages.mjs');
    return auditRelease2b({ out });
  }
  const expected = (await fs.readFile(path.join(out, 'calibration.json.sha256'), 'utf8')).split(/\s/)[0];
  need(sha256(await fs.readFile(path.join(out, 'calibration.json'))) === expected, 'calibration preimage tamper');
  const failures = [...calibration.failures];
  if (!calibration.pass || !calibration.nativeReadableIdeal || !calibration.repairAuthorizedByCalibration)
    failures.push('pre-repair BASE calibration did not pass');
  failures.push('NOT RUN: repaired final bytes, complete independent Q1–Q6, paired sheets, two fresh builds, replacement archive/overlay and asset red/green');
  const result = { schema: 'hp.nqocq3-audit/1', BASE, R1, pass: false, candidateReady: false, failures,
    calibrationSha256: expected, candidateTar: null, publicationAuthorized: false };
  await save(path.join(out, 'audit.json'), result); return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  try {
    if (args.includes('--verify-red')) {
      const result = verifyRed(await fs.readFile(args[args.indexOf('--verify-red') + 1], 'utf8'), args[args.indexOf('--exit') + 1]);
      console.log(JSON.stringify(result));
    } else {
      need(args.includes('--out'), '--out required'); const out = path.resolve(args[args.indexOf('--out') + 1]);
      const result = args.includes('--freeze-baseline') ? await freezeBaselineAudit(out) : await auditRelease2({ out });
      console.log(JSON.stringify({ pass: result.pass, failures: result.failures })); if (!result.pass) process.exitCode = 1;
    }
  } catch (e) { console.error(e.stack); process.exitCode = 1; }
}
