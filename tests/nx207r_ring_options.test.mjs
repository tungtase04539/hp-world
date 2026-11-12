import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { BUDGET, PROFILES, RING_BUDGET } from '../js/gfx/budget.js';
import { cityxBudget } from '../js/cityx_policy.js';
import { deriveRows, TIERMAP } from '../tools/gfx/ring_budget.mjs';
import { worstNeedCells } from '../tools/gfx/ring_regions.mjs';
import { toLedgerProfiles } from '../tools/qa/mac/ring_env_probe.mjs';
import {
  INPUT_PATHS, readNx174Factors, serializeRingOptions, sweepRingOptions,
} from '../tools/gfx/ring_options.mjs';

const root = new URL('../', import.meta.url);
const read = file => fs.readFileSync(new URL(file, root));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const ledger = JSON.parse(read('docs/gfx/xb8c1_ledger.json'));
const macResult = JSON.parse(read('docs/gfx/ring_env_mac.json'));
const nx174Text = read('docs/NX174_REPORT.md').toString();
const options = { ledger, macResult, nx174Text };
const original = structuredClone(options);
const study = sweepRingOptions(options);
const factors = readNx174Factors(nx174Text);
const sourceLedger = source => {
  const copy = structuredClone(ledger);
  if (source === 'mac') for (const [profile, row] of Object.entries(toLedgerProfiles(macResult))) {
    copy.profiles[profile].environment = structuredClone(row.environment);
    copy.profiles[profile].stream = structuredClone(row.stream);
  }
  return copy;
};
const current = (source, profile, factor = 'baseline', result = study) =>
  result.grid.find(row => row.source === source && row.profile === profile &&
    row.factor === factor && row.radiusM === BUDGET[profile].kitLodRadiusM[1]);
const order = (a, b) => a.source.localeCompare(b.source) || a.profile.localeCompare(b.profile) ||
  a.c - b.c || a.factor.localeCompare(b.factor) || (a.radiusM ?? 0) - (b.radiusM ?? 0);

function fittingInputs() {
  const copy = structuredClone(options);
  Object.assign(copy.ledger.coverage, { complete: true, inputComplete: true,
    geometryComplete: true, cardsComplete: true, probeSourcesCurrent: true,
    expectedCells: 1, completedCells: 1, expectedEligibleRecords: 1, records: 1 });
  for (const profile of PROFILES) {
    const p = copy.ledger.profiles[profile], mac = copy.macResult.profiles[profile];
    const frames = Array.from({ length: 24 }, () => Object.fromEntries(
      ['water', 'sky', 'hlod'].map(system => [system, { calls: 0, tris: 0 }])));
    p.environment = { frames: structuredClone(frames), allocatedBytes: 0,
      complete: true, allocationComplete: true };
    p.cell = { calls: 1, tris: 100, geometryBytes: 256 };
    p.cards = { plannedBytes: 16, fallbackBytes: 0 };
    p.stream = { ringMs: Array(10).fill(1), legacyMs: Array(10).fill(1), complete: true };
    mac.frames = structuredClone(frames);
    mac.complete = true;
    delete mac.allocationFeed;
    mac.allocation = { allocatedBytes: 0, allocationComplete: true, missing: [] };
    mac.stream = structuredClone(p.stream);
    mac.errors = [];
  }
  return copy;
}

test('CPU current radii at c=1 reproduce deriveRows and literal RING_BUDGET', () => {
  const expected = deriveRows(ledger);
  for (const [i, profile] of PROFILES.entries()) {
    const row = current('cpu', profile);
    assert.ok(row, profile);
    assert.equal(row.needCells, [12, 9, 7, 6, 4][i]);
    for (const key of ['needCells', 'residentCells', 'calls', 'tris', 'residentMiB']) {
      assert.equal(row[key], expected[profile][key], `${profile}.${key}: derived`);
      assert.equal(row[key], RING_BUDGET[profile][key], `${profile}.${key}: literal`);
    }
  }
});

test('every source/profile has the exact radius/factor grid and monotone demand/capacity', () => {
  for (const source of ['cpu', 'mac']) for (const profile of PROFILES) {
    const rows = study.grid.filter(row => row.source === source && row.profile === profile);
    const names = profile === 'T0' ? ['baseline', 'c_T0', 'c_T0max'] :
      ['T1', 'T2M'].includes(profile) ? ['baseline', 'c_T1', 'c_T1geom'] : ['baseline'];
    assert.deepEqual([...new Set(rows.map(row => row.factor))].sort(), names.sort());
    const end = BUDGET[profile].kitLodRadiusM[1], radii = [];
    for (let r = Math.ceil(end * .5); r <= end; r += 10) radii.push(r);
    if (radii.at(-1) !== end) radii.push(end);
    assert.equal(rows.length, radii.length * names.length);
    for (const factor of names) {
      const byRadius = rows.filter(row => row.factor === factor).sort((a, b) => b.radiusM - a.radiusM);
      assert.deepEqual(byRadius.map(row => row.radiusM), radii.toReversed());
      for (const [i, row] of byRadius.entries()) {
        assert.equal(row.needCells, worstNeedCells(row.radiusM).count);
        if (i) assert.ok(row.needCells <= byRadius[i - 1].needCells);
      }
    }
    for (const r of radii) {
      const byFactor = rows.filter(row => row.radiusM === r).sort((a, b) => b.c - a.c);
      for (let i = 1; i < byFactor.length; i++) {
        assert.ok(byFactor[i].capacityCells >= byFactor[i - 1].capacityCells);
      }
    }
  }
});

test('only frame hlod.tris is scaled; all derived measurements and errors are retained verbatim', () => {
  for (const source of ['cpu', 'mac']) for (const profile of PROFILES) {
    for (const row of study.grid.filter(r => r.source === source && r.profile === profile &&
      r.radiusM === BUDGET[profile].kitLodRadiusM[1])) {
      const copy = sourceLedger(source);
      for (const frame of copy.profiles[profile].environment.frames) frame.hlod.tris *= row.c;
      const expected = deriveRows(copy)[profile], base = current(source, profile);
      for (const key of ['calls', 'tris', 'residentMiB', 'residentCells']) {
        assert.equal(row[key], expected[key], `${source}/${profile}/${row.factor}/${key}`);
      }
      assert.equal(row.calls, base.calls);
      assert.equal(row.residentMiB, base.residentMiB);
      assert.equal(row.streamPass, expected.source.streamPass);
      assert.deepEqual(row.errors, expected.source.errors);
      const { perCell, sharedCardBytes } = expected.source;
      const capacity = row.residentMiB <= 0 ? 0 : Math.max(0, Math.min(
        cityxBudget(TIERMAP[profile]).cells, Math.floor(Math.min(row.calls / perCell.calls, row.tris / perCell.tris))));
      assert.equal(row.capacityCells, capacity);
      assert.equal(row.deficit, Math.max(0, row.needCells - capacity));
      assert.equal(row.memoryPass, row.residentMiB > 0 &&
        sharedCardBytes + capacity * perCell.geometryBytes <= row.residentMiB * 2 ** 20);
    }
  }
  assert.deepEqual(options, original, 'caller-owned inputs must not be changed');
  assert.equal(study.sources.mac.label, 'Apple M5, not phone, not laptop');
  assert.equal(study.labels.capacityCells, 'ungated capacity, provisional');
  assert.equal(study.shareRecalibration, 'not evaluated');
});

test('open evidence gates residentCells even when capacity is positive; clean evidence agrees with capacity', () => {
  for (const row of study.grid) {
    assert.ok(row.errors.length);
    assert.equal(row.residentCells, 0);
  }
  const clean = fittingInputs();
  const cleanStudy = sweepRingOptions(clean);
  for (const row of cleanStudy.grid) {
    assert.deepEqual(row.errors, []);
    assert.ok(row.capacityCells > 0);
    assert.equal(row.residentCells, row.capacityCells);
  }
  clean.ledger.coverage.complete = false;
  for (const row of sweepRingOptions(clean).grid) {
    assert.deepEqual(row.errors, ['incomplete whole-ring evidence']);
    assert.ok(row.capacityCells > 0);
    assert.equal(row.residentCells, 0);
  }
});

test('NX174 factors come from labelled measured rows and their actual source lines', () => {
  for (const [key, value] of Object.entries({ c_T0: .4475, c_T0max: .4815, c_T1: .6739, c_T1geom: .5399 })) {
    assert.ok(Math.abs(factors[key] - value) < 5e-5, key);
  }
  assert.equal(factors.c_T0, 42324 / 94579);
  assert.equal(factors.c_T0max, 1356 / 2816);
  assert.equal(factors.c_T1, 213557 / 316917);
  assert.equal(factors.c_T1geom, 1022780 / 1894378);
  assert.equal(factors.callsFactor, 1);
  assert.deepEqual(factors.sources.map(source => source.line), [81, 94, 95, 96, 97, 103, 104, 105, 106, 107]);
  const lines = nx174Text.split(/\r?\n/);
  for (const source of factors.sources) {
    assert.ok(source.name.length);
    assert.equal(source.text, lines[source.line - 1]);
  }
  const shifted = readNx174Factors('\n' + nx174Text);
  assert.deepEqual(shifted.sources.map(source => source.line), factors.sources.map(source => source.line + 1));
  assert.equal(shifted.c_T1, factors.c_T1);
});

test('NX174 parser rejects missing, duplicate, nonnumeric, zero, increasing or changed-call evidence', () => {
  const labels = ['T0/C8', ...Array.from({ length: 4 }, (_, i) => `T0/compass_${i}`),
    'T1+lite2/C8', ...Array.from({ length: 4 }, (_, i) => `T1+lite2/compass_${i}`)];
  for (const label of labels) {
    const line = nx174Text.split('\n').find(value => value.startsWith(`| ${label} |`));
    assert.ok(line, label);
    assert.throws(() => readNx174Factors(nx174Text.replace(line + '\n', '')), /missing/i);
    assert.throws(() => readNx174Factors(nx174Text + '\n' + line), /duplicate/i);
  }
  for (const [before, after] of [
    ['36,631 → 17,430', '0 → 17,430'],
    ['36,631 → 17,430', 'nonnumeric → 17,430'],
    ['36,631 → 17,430', '36,631 → 99,999'],
    ['36,631 → 17,430', '36,631 → 0'],
    ['| 2 → 2 | 16.40 → 16.50', '| 2 → 3 | 16.40 → 16.50'],
    ['1,894,378 to 1,022,780 triangles', '1,894,378 to 2,000,000 triangles'],
    ['1,894,378 to 1,022,780 triangles', '0 to 1,022,780 triangles'],
    ['1,894,378 to 1,022,780 triangles', 'nonnumeric to 1,022,780 triangles'],
  ]) {
    assert.ok(nx174Text.includes(before), before);
    assert.throws(() => readNx174Factors(nx174Text.replace(before, after)), undefined, after);
  }
  assert.throws(() => readNx174Factors(nx174Text.replace('T1 lite2 outer rings reduce', 'removed geometry sentence')), /missing/i);
});

test('Mac input is mandatory and all five converted profiles are required', () => {
  assert.throws(() => sweepRingOptions({ ledger, nx174Text }), /missing.*ring_env_mac/i);
  assert.throws(() => sweepRingOptions({ ...options, macResult: {} }), /schema/i);
  const missingProfile = structuredClone(macResult);
  delete missingProfile.profiles.T0;
  assert.throws(() => sweepRingOptions({ ...options, macResult: missingProfile }), /missing.*T0/i);
});

test('shortfalls and sorted binding constraints are exact, including negative remaining triangles', () => {
  const row = current('cpu', 'T2M');
  assert.equal(row.tris, -269971);
  assert.equal(row.shortfall.tris, 7 * 7938 + 269971);
  assert.equal(row.shortfall.tris, 325537);
  assert.equal(row.shortfall.calls, 17);
  assert.equal(row.shortfall.bytes, Math.max(0,
    ledger.profiles.T2M.cards.plannedBytes + 7 * ledger.profiles.T2M.cell.geometryBytes - row.residentMiB * 2 ** 20));
  assert.deepEqual(row.binding, ['calls', 'cityxCap', 'memory', 'stream', 'tris']);
  for (const gridRow of study.grid) assert.deepEqual(gridRow.binding, gridRow.binding.toSorted());
  const cleanStudy = sweepRingOptions(fittingInputs());
  let fittingCount = 0;
  for (const gridRow of cleanStudy.grid) {
    assert.deepEqual(gridRow.shortfall, { calls: 0, tris: 0, bytes: 0 });
    if (gridRow.capacityCells >= gridRow.needCells) {
      fittingCount++;
      assert.deepEqual(gridRow.binding, []);
    } else assert.deepEqual(gridRow.binding, ['cityxCap']);
  }
  assert.ok(fittingCount > 0);
});

test('decisions preserve primary whole-HLOD evidence, optimistic bounds and open errors', () => {
  assert.equal(study.decisions.length, 22);
  for (const decision of study.decisions) {
    assert.equal(decision.decision, 'no fit in range');
    assert.equal(decision.radiusM, null);
    assert.equal(decision.evidenceStatus, 'ungated: not a fit');
    assert.deepEqual(decision.errors, current(decision.source, decision.profile, decision.factor).errors);
  }
  for (const source of ['cpu', 'mac']) for (const profile of ['T1', 'T2M']) {
    const rows = study.decisions.filter(row => row.source === source && row.profile === profile);
    assert.deepEqual(rows.filter(row => row.primary).map(row => row.factor), ['c_T1']);
    assert.match(rows.find(row => row.factor === 'c_T1').label, /flag hz=lite2, not default/);
    assert.match(rows.find(row => row.factor === 'c_T1geom').label, /optimistic bound.*unchanged ring 0/);
  }
  for (const row of study.decisions.filter(row => ['T2', 'T3'].includes(row.profile))) {
    assert.equal(row.c, 1);
    assert.equal(row.label, 'NX174 not applicable (T2/T3 unchanged)');
  }
  assert.match(study.decisions.find(row => row.factor === 'c_T0').label, /T0 ring 0, default ON/);
  assert.match(study.decisions.find(row => row.factor === 'c_T0max').label, /T0 worst view/);
});

test('a decision selects the largest feasible swept radius and requires memory as well as capacity', () => {
  const clean = fittingInputs(), result = sweepRingOptions(clean);
  for (const decision of result.decisions) {
    const feasible = result.grid.filter(row => row.source === decision.source && row.profile === decision.profile &&
      row.factor === decision.factor && row.capacityCells >= row.needCells && row.memoryPass);
    assert.ok(feasible.length);
    const radius = Math.max(...feasible.map(row => row.radiusM));
    assert.equal(decision.radiusM, radius);
    assert.equal(decision.reductionM, BUDGET[decision.profile].kitLodRadiusM[1] - radius);
    assert.deepEqual(decision.errors, []);
  }
  assert.ok(result.decisions.find(row => row.source === 'cpu' && row.profile === 'T2M').reductionM > 0);
  for (const profile of PROFILES) clean.ledger.profiles[profile].cards.plannedBytes = 2 ** 40;
  for (const decision of sweepRingOptions(clean).decisions) {
    assert.equal(decision.decision, 'no fit in range');
    assert.equal(decision.radiusM, null);
  }
});

test('committed JSON equals fresh in-memory regeneration with seven exact byte hashes', () => {
  assert.deepEqual(INPUT_PATHS.toSorted(), ['docs/gfx/xb8c1_ledger.json', 'docs/gfx/ring_env_mac.json',
    'docs/NX174_REPORT.md', 'js/gfx/budget.js', 'tools/gfx/ring_budget.mjs',
    'tools/gfx/ring_regions.mjs', 'js/horizon_policy.js'].toSorted());
  const inputs = INPUT_PATHS.map(path => ({ path, sha256: sha(read(path)) }));
  const expected = { ...sweepRingOptions(options), inputs };
  const bytes = read('docs/gfx/ring_options.json');
  assert.equal(bytes.toString(), serializeRingOptions(expected));
  assert.deepEqual(JSON.parse(bytes), expected);
  assert.equal(expected.schema, 'hp.gfx.ring-options/1');
  assert.ok(bytes.length <= 256 * 1024);
  assert.deepEqual(study.grid, study.grid.toSorted(order));
  assert.deepEqual(study.decisions, study.decisions.toSorted(order));
  function checkKeys(value) {
    if (!value || typeof value !== 'object') return;
    if (!Array.isArray(value)) assert.deepEqual(Object.keys(value), Object.keys(value).toSorted());
    for (const child of Object.values(value)) checkKeys(child);
  }
  checkKeys(JSON.parse(bytes));
});

test('import has no output and CLI runs deterministically without changing read-only inputs', () => {
  const protectedFiles = ['tools/gfx/ring_budget.mjs', 'js/gfx/budget.js', 'docs/gfx/xb8c1_ledger.json'];
  const before = protectedFiles.map(file => sha(read(file)));
  const module = new URL('../tools/gfx/ring_options.mjs', import.meta.url);
  const imported = spawnSync(process.execPath, ['--input-type=module', '--eval', `await import(${JSON.stringify(module.href)});`],
    { cwd: fileURLToPath(root), encoding: 'utf8', timeout: 300000 });
  assert.equal(imported.status, 0, imported.stderr);
  assert.equal(imported.stdout, '');
  assert.equal(imported.stderr, '');
  const run = () => spawnSync(process.execPath, [fileURLToPath(module), '--out', '-'],
    { cwd: fileURLToPath(root), encoding: 'utf8', timeout: 300000, maxBuffer: 1024 * 1024 });
  const first = run(), second = run();
  assert.equal(first.status, 0, first.stderr);
  assert.equal(second.status, 0, second.stderr);
  assert.equal(first.stdout, second.stdout);
  assert.equal(first.stdout, read('docs/gfx/ring_options.json').toString());
  assert.deepEqual(protectedFiles.map(file => sha(read(file))), before);
});
