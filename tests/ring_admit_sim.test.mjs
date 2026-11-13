import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {xb8b2AdmitReplica} from '../tools/gfx/ring_frame_lib.mjs';
import {synchronizedP95, p95} from '../tools/gfx/ring_budget.mjs';
import {worstNeedCells, discCells} from '../tools/gfx/ring_regions.mjs';
import {cityxDistance} from '../js/cityx_policy.js';
import {BUDGET} from '../js/gfx/budget.js';

const moduleURL = new URL('../tools/gfx/ring_admit_sim.mjs', import.meta.url);
let m;
try { m = await import(moduleURL.href); }
catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND' || error.url !== moduleURL.href) throw error;
  m = {};
}
const root = fileURLToPath(new URL('../', import.meta.url));
const MiB = 1048576;
const radii = [220, 315, 400, 450];
const rules = ['xb8b2', 'xb8b2BudgetOnly', 'racct', 'q1', 'q1strict', 'q1nb4'];
let cachedInputs, cachedResult;
function inputs() {
  assert.equal(typeof m.loadInputs, 'function', 'RADMITSIM ring_admit_sim.mjs missing loadInputs');
  return cachedInputs ??= m.loadInputs(root);
}
function result() { return cachedResult ??= m.simulate(inputs()); }
function row(profile, rule, radius = 315, scenario = 'p95', pose = 'worst-case', value = result()) {
  const found = value.rows.find(r => r.profile === profile && r.rule === rule && r.radius === radius && r.scenario === scenario && r.pose === pose);
  assert.ok(found, `missing ${profile}/${rule}/${radius}/${scenario}/${pose}`);
  return found;
}
function close(actual, expected) { assert.ok(Math.abs(actual - expected) <= 1e-6, `${actual} != ${expected}`); }
function cellsFor(input, profile, radius, scenario, pose = 'worst-case') {
  const point = pose === 'worst-case'
    ? worstNeedCells(radius).ringPosition
    : [input.ring_frame.poses.find(p => p.id === pose).x, input.ring_frame.poses.find(p => p.id === pose).z];
  const [x, z] = point;
  const known = new Set(input.sectors.sectors.map(s => s.key));
  const perCell = input.rb1_options.cellByProfile[profile].perCell;
  const k = scenario === 'dense' ? Math.max(...input.ring_frame.poses.map(p => p.ledgerT3Tris)) / input.rb1_options.cellByProfile.T3.perCell.tris : 1;
  return discCells(x, z, radius).filter(key => pose === 'worst-case' || known.has(key)).map(key => {
    const [ix, iz] = key.split(',').map(Number);
    return {key, d: cityxDistance({x: ix, z: iz}, {x, z}), calls: perCell.calls, tris: perCell.tris * k, bytes: perCell.geometryBytes * k};
  });
}

test('RADMITSIM old rule admits 0 ring cells at T3, Q1 reserve admits 7 at r315', () => {
  assert.equal(typeof m.simulate, 'function', 'RADMITSIM ring_admit_sim.mjs missing simulate');
  assert.equal(row('T3', 'xb8b2').admitted, 0);
  assert.equal(row('T3', 'q1').admitted, 7);
});

test('RADMITSIM reproduces every supplied prototype without fitting constants', () => {
  const r = result();
  assert.deepEqual(r.errors, []);
  assert.equal(m.RING_ADMIT_SCHEMA, 'hp.gfx.ring-admit/1');
  assert.deepEqual(m.Q1_RESERVE, {profile: 'T3', cells: 12, calls: 60, tris: 150000, bytes: 64 * MiB, status: 'proposal, not approved'});
  assert.ok(Object.isFrozen(m.Q1_RESERVE));
  assert.deepEqual(r.profiles.T3.environmentUsed, {calls: 22, tris: 1773459, bytes: 414133398});
  assert.deepEqual(r.profiles.T2.environmentUsed, {calls: 22, tris: 1773459, bytes: 303959318});
  assert.deepEqual(r.profiles.T3.ringSpecificUsed, {calls: 4, tris: 9610, bytes: 22681893});
  assert.deepEqual(r.profiles.T3.perCell, {calls: 5, tris: 8055, bytes: 2988370});
  close(r.denseFactor, 30490 / 8055);
  assert.deepEqual(r.worstNeedCells, {220: 4, 315: 7, 400: 9, 450: 12});
  assert.ok(r.rows.filter(v => v.rule === 'xb8b2').every(v => v.admitted === 0));
  for (const radius of radii) {
    assert.equal(row('T3', 'xb8b2BudgetOnly', radius).admitted, radius === 220 ? 4 : 6);
    assert.equal(row('T2', 'xb8b2BudgetOnly', radius).admitted, radius === 220 ? 4 : 5);
    assert.equal(row('T3', 'racct', radius).admitted, radius === 220 ? 4 : 6);
    assert.equal(row('T3', 'q1', radius).admitted, r.worstNeedCells[radius]);
    assert.equal(row('T3', 'q1', radius, 'dense').admitted, 4);
    assert.ok(row('T3', 'xb8b2', radius).binding.includes('combined.bytes'));
    assert.ok(row('T3', 'xb8b2', radius).binding.includes('combined.tris'));
  }
  assert.ok(row('T3', 'racct').binding.includes('budget.calls'));
  const budget = r.profiles.T3.xb8b2Budget;
  assert.equal(budget.cells, 20); assert.equal(budget.triangles, 300000);
  assert.equal(budget.calls, 32); close(budget.bytes, 161061273.6); assert.equal(budget.radius, 900);
  assert.deepEqual(r.poses.map(p => row('T3', 'q1', 315, 'p95', p.id).needCells), [7, 7, 5, 6, 7, 7, 7, 5]);
  assert.equal(row('T3', 'q1').need.calls, 35); assert.equal(row('T3', 'q1').need.tris, 56385);
  close(row('T3', 'q1').need.MiB, 19.949522);
  assert.equal(row('T3', 'q1', 315, 'dense').need.calls, 35);
  assert.equal(row('T3', 'q1', 315, 'dense').need.tris, 213430);
  close(row('T3', 'q1', 315, 'dense').need.MiB, 75.513461);
  const off = row('T3', 'q1').frame.off;
  assert.equal(off.calls, 828); assert.equal(off.tris, 3312105);
  close(off.MiB, 1228.993688 + 10.666668);
  assert.equal(row('T3', 'q1').frame.unsizedBytes, 11184812);
  assert.equal(row('T2', 'q1').frame.unsizedBytes, 11184812);
  assert.equal(r.cardMiB, .15625);
});

test('RADMITSIM old rows equal direct frozen replica for every grid entry', () => {
  const input = inputs();
  for (const value of result().rows.filter(r => ['xb8b2', 'xb8b2BudgetOnly', 'racct'].includes(r.rule))) {
    const cells = cellsFor(input, value.profile, value.radius, value.scenario, value.pose);
    const envUsed = value.rule === 'racct' ? result().profiles[value.profile].ringSpecificUsed : result().profiles[value.profile].environmentUsed;
    const direct = xb8b2AdmitReplica({profile: value.profile, envUsed, cells});
    const mode = value.rule === 'xb8b2BudgetOnly' ? 'budgetOnly' : 'combined';
    assert.equal(value.admitted, direct[mode === 'budgetOnly' ? 'admittedBudgetOnly' : 'admittedCombined']);
    assert.deepEqual(value.keys, direct.keys[mode]);
    assert.deepEqual(value.used, direct.used[mode]);
    assert.deepEqual(value.binding, mode === 'budgetOnly' ? direct.binding.filter(k => !k.startsWith('combined.')) : direct.binding);
  }
});

test('RADMITSIM Q1 dense, strict, NB4 and all 2160 rows retain their limits and scope', () => {
  const r = result();
  assert.equal(r.rows.length, 5 * 6 * 4 * 9 * 2);
  for (const value of r.rows) {
    assert.equal(value.claim, 'none');
    if (value.rule.startsWith('q1') && ['T2M', 'T1', 'T0'].includes(value.profile)) {
      assert.equal(value.admitted, null); assert.equal(value.applicable, false); continue;
    }
    assert.equal(value.coversNeed, value.admitted >= value.needCells);
    if (value.rule.startsWith('q1') && value.profile === 'T2') assert.equal(value.informational, true);
    if (value.rule === 'q1strict' && value.profile === 'T3') {
      assert.equal(value.admitted, 0); assert.ok(value.frame.preExistingOver.includes('calls'));
      assert.ok(value.binding.includes('preExistingOver.calls'));
    }
    if (value.rule === 'q1nb4') assert.ok(value.admitted <= 4);
    if (value.rule === 'q1' && value.profile === 'T3' && value.scenario === 'dense' && value.needCells > 4) assert.ok(value.binding.includes('tris'));
    if (value.rule.startsWith('q1')) {
      assert.ok(value.used.calls <= 60); assert.ok(value.used.tris <= 150000); assert.ok(value.used.bytes <= 64 * MiB);
    }
  }
  assert.equal(row('T3', 'q1', 315, 'dense').used.tris, 121960);
  assert.equal(row('T3', 'q1').frame.withinBudget, false);
  assert.equal(row('T3', 'q1').frame.passesApplicableChecks, true);
});

test('RADMITSIM nearest-first skips a misfit, resolves numeric ties, and charges cards once', () => {
  const cells = [
    {key: '0,0', d: 0, calls: 1, tris: 150001, bytes: 1},
    {key: '10,0', d: 10, calls: 1, tris: 1, bytes: 1},
    {key: '2,0', d: 10, calls: 1, tris: 1, bytes: 1},
  ];
  const value = m.admit({rule: 'q1', profile: 'T3', cells, inputs: inputs()});
  assert.equal(value.admitted, 2); assert.deepEqual(value.keys, ['2,0', '10,0']);
  assert.ok(value.binding.includes('tris'));
  assert.equal(value.frame.increment.cardBytes, .15625 * MiB);
  assert.equal(value.frame.total.bytes, value.frame.off.bytes + 2 + .15625 * MiB);
  assert.deepEqual(value, m.admit({rule: 'q1', profile: 'T3', cells: cells.toReversed(), inputs: inputs()}));
  const bad = m.admit({rule: 'q1', profile: 'T3', cells: [...cells, cells[1]], inputs: inputs()});
  assert.equal(bad.admitted, null); assert.match(bad.errors[0].input, /cells/);
});

function completeK(input, off = {calls: 100, tris: 1000, MiB: 100}) {
  const fixture = structuredClone(input);
  fixture.ring_frame.complete = true;
  const c = fixture.ring_frame.rowColumns;
  for (const profile of ['T3', 'T2']) {
    fixture.ring_frame.profiles[profile].rows = fixture.ring_frame.poses.flatMap(p => ['walk', 'high'].map(mode => c.map(name => ({
      view: `${p.id}_${mode}`, state: 'OFF', radius: null, cells: 0, calls: off.calls, tris: off.tris, MiB: off.MiB,
    })[name] ?? null)));
  }
  return fixture;
}

test('RADMITSIM complete matching K OFF rows use measured frames; flag alone and wrong views do not', () => {
  const fixture = completeK(inputs());
  const measured = m.simulate(fixture);
  assert.deepEqual(measured.errors, []); assert.equal(measured.frameSource, 'measured');
  assert.equal(row('T3', 'q1', 315, 'p95', 'ring_5', measured).measured, true);
  assert.equal(row('T3', 'q1', 315, 'p95', 'ring_5', measured).frame.off.calls, 100);
  assert.equal(row('T3', 'q1strict', 315, 'p95', 'worst-case', measured).admitted, 7);
  fixture.ring_frame.profiles.T3.rows[0][0] = 'C8';
  const unmatched = m.simulate(fixture);
  assert.equal(row('T3', 'q1', 315, 'p95', 'ring_1', unmatched).frameSource, 'core-max-proxy');
  const flagOnly = structuredClone(inputs()); flagOnly.ring_frame.complete = true;
  assert.equal(m.simulate(flagOnly).frameSource, 'core-max-proxy');
});

test('RADMITSIM whole-frame checks each still-available metric and keeps prior overruns separate', () => {
  const sample = [{key: '0,0', d: 0, calls: 5, tris: 10, bytes: 1024}];
  for (const off of [
    {calls: BUDGET.T3.callsTotal - 1, tris: 0, MiB: 1},
    {calls: 1, tris: BUDGET.T3.trisTotal - 1, MiB: 1},
    {calls: 1, tris: 1, MiB: BUDGET.T3.gpuMemMiB - .1},
  ]) {
    const fixture = completeK(inputs(), off);
    const value = m.admit({rule: 'q1', profile: 'T3', cells: sample, inputs: fixture});
    assert.equal(value.admitted, 0); assert.ok(value.binding.some(v => v.startsWith('frame.')));
  }
  const fixture = completeK(inputs(), {calls: 651, tris: 6000001, MiB: 1537});
  const value = m.admit({rule: 'q1', profile: 'T3', cells: sample, inputs: fixture});
  assert.equal(value.admitted, 1); assert.deepEqual(value.frame.preExistingOver, ['calls', 'tris', 'bytes']);
  assert.equal(m.admit({rule: 'q1strict', profile: 'T3', cells: sample, inputs: fixture}).admitted, 0);
});

test('RADMITSIM missing or invalid numeric inputs produce named errors, never invented zero', () => {
  const fixture = structuredClone(inputs());
  delete fixture.rb1_options.cellByProfile.T3.perCell.tris;
  const bad = m.simulate(fixture);
  assert.ok(bad.errors.some(e => e.input === 'rb1_options.cellByProfile.T3.perCell.tris'));
  assert.equal(bad.rows.length, 0);
  const nan = structuredClone(inputs()); nan.rb1_gpu.profiles.T3.split.views[0].frames[0][0] = NaN;
  assert.ok(m.simulate(nan).errors.some(e => e.input.startsWith('rb1_gpu.profiles.T3.split.views')));
  const empty = m.loadInputs(path.join(root, 'tests', 'fixtures', 'radmitsim-absent'));
  assert.ok(empty.errors.some(e => e.code === 'missing-input' && e.input === 'rb1_gpu'));
  const nullCell = m.admit({rule: 'q1', profile: 'T3', cells: [null], inputs: inputs()});
  assert.equal(nullCell.admitted, null); assert.equal(nullCell.errors[0].input, 'cells[0]');
  const noFlag = structuredClone(inputs()); delete noFlag.ring_frame.complete;
  assert.equal(m.simulate(noFlag).errors[0].input, 'ring_frame.complete');
  assert.throws(() => m.serializeResult({bad: NaN}), /non-finite/);
});

test('RADMITSIM synchronized totals, memory lower bounds and dense calls are explicit', () => {
  const input = inputs();
  assert.deepEqual(result().profiles.T3.environmentUsed, {...synchronizedP95(input.rb1_gpu.environment.profiles.T3.environment.frames), bytes: input.ring_env_mac.profiles.T3.allocation.allocatedBytes});
  const columns = input.rb1_gpu.groupColumns;
  const calls = input.rb1_gpu.profiles.T3.split.views.map(v => p95(v.frames.map(f => f.reduce((n, x, i) => n + (columns[i].endsWith('.callsTotal') ? x : 0), 0))));
  assert.equal(row('T3', 'q1').frame.off.calls, Math.max(...calls));
  assert.equal(row('T1', 'xb8b2').frame.memoryLowerBound, true);
  assert.equal(row('T1', 'xb8b2').frame.unsizedBytes, null);
  assert.equal(row('T3', 'q1').frame.memoryLowerBound, false);
  assert.equal(row('T3', 'q1').need.calls, row('T3', 'q1', 315, 'dense').need.calls);
  const extra = structuredClone(input);
  extra.rb1_gpu.groupColumns.push('additional.callsTotal');
  for (const profile of Object.values(extra.rb1_gpu.profiles)) for (const view of profile.split.views) for (const frame of view.frames) frame.push(7);
  assert.equal(row('T3', 'q1', 315, 'p95', 'worst-case', m.simulate(extra)).frame.off.calls, 835);
});

test('RADMITSIM has no input mutation, deterministic serialization and silent import without reads', () => {
  const fixture = inputs();
  const before = JSON.stringify(fixture);
  function freeze(o) { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) freeze(v); } }
  freeze(fixture);
  const first = m.serializeResult(m.simulate(fixture));
  assert.equal(first, m.serializeResult(m.simulate(fixture)));
  assert.equal(JSON.stringify(fixture), before);
  const probe = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs';
    import {pathToFileURL} from 'node:url';
    await import(${JSON.stringify(new URL('../tools/gfx/ring_frame_lib.mjs', import.meta.url).href)});
    await import(${JSON.stringify(new URL('../tools/gfx/ring_budget.mjs', import.meta.url).href)});
    await import(${JSON.stringify(new URL('../tools/gfx/ring_regions.mjs', import.meta.url).href)});
    await import(${JSON.stringify(new URL('../js/cityx_policy.js', import.meta.url).href)});
    const read = fs.readFileSync;
    // Node 24 loads ESM source through this API too; allow only the module's code.
    fs.readFileSync = (file, ...args) => {
      const url = file instanceof URL ? file.href : pathToFileURL(file).href;
      if (url === ${JSON.stringify(moduleURL.href)}) return read(file, ...args);
      throw Error('unexpected input read during import');
    };
    fs.writeFileSync = () => { throw Error('unexpected write during import'); };
    await import(${JSON.stringify(moduleURL.href)});
  `], {cwd: root, encoding: 'utf8', timeout: 30000});
  assert.equal(probe.status, 0, probe.stderr); assert.equal(probe.stdout, ''); assert.equal(probe.stderr, '');
});

test('RADMITSIM committed markdown regenerates, stays compact and contains no machine paths', () => {
  const markdown = m.renderAdmitMarkdown(result());
  assert.equal(fs.readFileSync(path.join(root, 'docs/gfx/RING_ADMIT.md'), 'utf8'), markdown);
  assert.ok(Buffer.byteLength(markdown) <= 48 * 1024); assert.ok(!markdown.includes('\r'));
  for (const forbidden of ['/Users/', '/work/', 'C:\\']) assert.ok(!markdown.includes(forbidden), forbidden);
  assert.ok(markdown.startsWith('## Tom tat\n'));
  const summary = markdown.match(/^RADMIT_SIM (\{.*\})$/m); assert.ok(summary);
  assert.equal(JSON.parse(summary[1]).T3.q1.r315.p95, 7);
  assert.match(markdown, /Apple M5 Ultra Metal, not phone, not laptop/);
  assert.match(markdown, /simulation, not a fit, not an approval/);
});

test('RADMITSIM CLI check succeeds and names a tampered repo copy; unknown args fail', () => {
  inputs();
  const cli = path.join(root, 'tools/gfx/ring_admit_sim.mjs');
  const run = args => spawnSync(process.execPath, [cli, ...args], {cwd: root, encoding: 'utf8', timeout: 30000});
  assert.equal(run(['--check']).status, 0);
  const temporary = fs.mkdtempSync(path.join(root, '.radmit-test-'));
  try {
    const md = path.join(temporary, 'tampered.md');
    fs.copyFileSync(path.join(root, 'docs/gfx/RING_ADMIT.md'), md); fs.appendFileSync(md, 'tampered\n');
    const bad = run(['--check', '--md', md]); assert.equal(bad.status, 1);
    assert.ok((bad.stdout + bad.stderr).includes('tampered.md'));
    assert.equal(run(['--unknown']).status, 1); assert.equal(run(['--md']).status, 1);
  } finally { fs.rmSync(temporary, {recursive: true, force: true}); }
});
