// Offline evidence only. The ring stays O0/OFF; no runtime admission is changed.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {xb8b2AdmitReplica} from './ring_frame_lib.mjs';
import {synchronizedP95, p95, TIERMAP} from './ring_budget.mjs';
import {worstNeedCells, discCells} from './ring_regions.mjs';
import {BUDGET, SHARES, PROFILES} from '../../js/gfx/budget.js';
import {cityxBudget, cityxDistance} from '../../js/cityx_policy.js';

export const RING_ADMIT_SCHEMA='hp.gfx.ring-admit/1';
export const Q1_RESERVE = Object.freeze({profile: 'T3', cells: 12, calls: 60, tris: 150000, bytes: 64 * 1048576, status: 'proposal, not approved'});

const MiB = 1048576;
const RADII = Object.freeze([220, 315, 400, 450]);
const RULES = Object.freeze(['xb8b2', 'xb8b2BudgetOnly', 'racct', 'q1', 'q1strict', 'q1nb4']);
const SCENARIOS = Object.freeze(['p95', 'dense']);
const METRICS = Object.freeze(['calls', 'tris', 'bytes']);
const LABEL = 'Apple M5 Ultra Metal, not phone, not laptop';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const INPUT_FILES = Object.freeze({
  rb1_gpu: 'docs/gfx/rb1_gpu.json',
  rb1_options: 'docs/gfx/rb1_options.json',
  ring_env_mac: 'docs/gfx/ring_env_mac.json',
  ring_frame: 'docs/gfx/ring_frame.json',
  ring_cards: 'docs/gfx/ring_cards.json',
  sectors: 'tools/data/ring/sectors.json',
});
const SOURCE_FILES = Object.freeze([
  'tools/gfx/ring_frame_lib.mjs', 'tools/gfx/ring_budget.mjs', 'tools/gfx/ring_regions.mjs',
  'js/cityx_policy.js', 'js/gfx/budget.js',
]);

class InputError extends Error {
  constructor(input, message, code = 'invalid-input') {
    super(`${input}: ${message}`);
    this.name = 'RingAdmitInputError'; this.input = input; this.code = code;
  }
}
const issue = error => ({code: error.code, input: error.input, message: error.message});
function object(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new InputError(name, 'required object');
  return value;
}
function array(value, name, allowEmpty = false) {
  if (!Array.isArray(value) || (!allowEmpty && !value.length)) throw new InputError(name, 'required array' + (allowEmpty ? '' : ' with samples'));
  return value;
}
function number(value, name, positive = false) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || (positive && value === 0)) throw new InputError(name, 'required finite ' + (positive ? 'positive' : 'nonnegative') + ' number');
  return value;
}
function signed(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new InputError(name, 'required finite coordinate');
  return value;
}
function keyParts(key, name) {
  if (typeof key !== 'string' || !/^-?\d+,-?\d+$/.test(key)) throw new InputError(name, 'invalid cell key');
  const parts = key.split(',').map(Number);
  if (!parts.every(Number.isSafeInteger)) throw new InputError(name, 'cell coordinates must be safe integers');
  return parts;
}
const compareKey = (a, b) => {
  const x = a.split(',').map(Number), y = b.split(',').map(Number);
  return x[0] - y[0] || x[1] - y[1];
};
const sorted = values => [...new Set(values)].sort();
const totals = (calls, tris, bytes) => ({calls, tris, bytes, MiB: bytes / MiB});

/** The only input reader. Only fixed repo-relative data/source paths are read.
 * Raw input documents are retained for callers, but never copied into results.
 * In particular, inherited ring_frame.errors contains machine-specific paths.
 */
export function loadInputs(root = ROOT) {
  const result = {sha256: {}, errors: []};
  for (const [name, file] of [...Object.entries(INPUT_FILES), ...SOURCE_FILES.map(file => [null, file])]) {
    let bytes;
    try { bytes = fs.readFileSync(path.join(root, file)); }
    catch (error) {
      result.errors.push(issue(new InputError(name ?? file, `cannot read ${file} (${error.code ?? 'read-error'})`, error.code === 'ENOENT' ? 'missing-input' : 'invalid-input')));
      continue;
    }
    result.sha256[file] = createHash('sha256').update(bytes).digest('hex');
    if (name) {
      try { result[name] = JSON.parse(bytes.toString('utf8')); }
      catch { result.errors.push(issue(new InputError(name, `invalid JSON in ${file}`))); }
    }
  }
  return result;
}

function recoveredControlBytes(inputs, profile) {
  const control = inputs.ring_frame.profiles?.[profile]?.control;
  // There are no corresponding T2M/T1/T0 controls. Unknown is not zero bytes.
  if (!control && !['T3', 'T2'].includes(profile)) return {unsizedBytes: null, memoryLowerBound: true};
  const views = array(control?.views, `ring_frame.profiles.${profile}.control.views`);
  const samples = []; let lowerBound = false;
  for (const [i, view] of views.entries()) {
    const prefix = `ring_frame.profiles.${profile}.control.views[${i}].textureAudit`;
    object(view, `ring_frame.profiles.${profile}.control.views[${i}]`);
    const audit = object(view.textureAudit, prefix);
    const unsized = array(audit.unsized, prefix + '.unsized', true);
    const unresolved = array(audit.unresolved, prefix + '.unresolved', true);
    let bytes = 0;
    for (const [j, texture] of unsized.entries()) {
      object(texture, `${prefix}.unsized[${j}]`);
      if (texture.bytes === null) { lowerBound = true; continue; }
      bytes += number(texture.bytes, `${prefix}.unsized[${j}].bytes`);
    }
    lowerBound ||= unresolved.length > 0;
    samples.push(bytes);
  }
  return {unsizedBytes: Math.max(...samples), memoryLowerBound: lowerBound};
}

function coreFrame(inputs, profile, groups) {
  const prefix = `rb1_gpu.profiles.${profile}.split.views`;
  const views = array(inputs.rb1_gpu.profiles?.[profile]?.split?.views, prefix);
  const columns = array(inputs.rb1_gpu.groupColumns, 'rb1_gpu.groupColumns');
  columns.forEach((column, i) => { if (typeof column !== 'string') throw new InputError(`rb1_gpu.groupColumns[${i}]`, 'required column name'); });
  const indices = Object.fromEntries(['calls', 'tris'].map(metric => {
    for (const group of groups) {
      const column = `${group}.${metric}Total`, index = columns.indexOf(column);
      if (index < 0 || columns.lastIndexOf(column) !== index) throw new InputError('rb1_gpu.groupColumns', `missing or duplicate ${column}`);
    }
    return [metric, columns.flatMap((column, index) => column.endsWith(`.${metric}Total`) ? [index] : [])];
  }));
  const values = views.map((view, i) => {
    object(view, `${prefix}[${i}]`);
    const frames = array(view.frames, `${prefix}[${i}].frames`);
    for (const [j, frame] of frames.entries()) {
      array(frame, `${prefix}[${i}].frames[${j}]`);
      if (frame.length !== columns.length) throw new InputError(`${prefix}[${i}].frames[${j}]`, 'column count differs');
      frame.forEach((v, k) => number(v, `${prefix}[${i}].frames[${j}][${k}]`));
    }
    return {
      calls: p95(frames.map(frame => indices.calls.reduce((n, index) => n + frame[index], 0))),
      tris: p95(frames.map(frame => indices.tris.reduce((n, index) => n + frame[index], 0))),
      bytes: number(view.allocation?.allocatedBytes, `${prefix}[${i}].allocation.allocatedBytes`),
    };
  });
  const correction = recoveredControlBytes(inputs, profile);
  return {
    frameSource: 'core-max-proxy', measured: false, ...correction,
    off: totals(Math.max(...values.map(v => v.calls)), Math.max(...values.map(v => v.tris)), Math.max(...values.map(v => v.bytes)) + (correction.unsizedBytes ?? 0)),
  };
}

/** Compact RFRAME rows are described by rowColumns, not guessed indices.
 * Require both K walk/high OFF rows at every supplied pose before replacing the
 * conservative core proxy for a profile. A complete flag alone proves nothing.
 * K compact MiB is logical allocation; missing per-K texture audits stay a bound.
 */
function measuredFrames(inputs, profile, poses) {
  if (inputs.ring_frame.complete !== true) return null;
  const rows = inputs.ring_frame.profiles?.[profile]?.rows;
  if (!Array.isArray(rows) || !rows.length) return null;
  const columns = array(inputs.ring_frame.rowColumns, 'ring_frame.rowColumns');
  const index = {};
  for (const name of ['view', 'state', 'radius', 'cells', 'calls', 'tris', 'MiB']) {
    index[name] = columns.indexOf(name);
    if (index[name] < 0) throw new InputError('ring_frame.rowColumns', 'missing ' + name);
  }
  rows.forEach((row, i) => array(row, `ring_frame.profiles.${profile}.rows[${i}]`));
  const byPose = {};
  for (const pose of poses) {
    const off = [];
    for (const mode of ['walk', 'high']) {
      const matches = rows.filter(row => row[index.view] === `${pose.id}_${mode}` && row[index.state] === 'OFF');
      if (!matches.length) return null;
      if (matches.length !== 1) throw new InputError(`ring_frame.profiles.${profile}.rows`, 'duplicate K OFF row ' + pose.id + '_' + mode);
      const row = matches[0], prefix = `ring_frame.profiles.${profile}.rows.${pose.id}_${mode}.OFF`;
      if (row[index.cells] !== 0 || row[index.radius] !== null) throw new InputError(prefix, 'OFF must have zero cells and null radius');
      off.push(totals(number(row[index.calls], prefix + '.calls'), number(row[index.tris], prefix + '.tris'), number(row[index.MiB], prefix + '.MiB') * MiB));
    }
    byPose[pose.id] = {
      frameSource: 'measured', measured: true, unsizedBytes: null, memoryLowerBound: true,
      off: totals(...METRICS.map(metric => Math.max(...off.map(v => v[metric])))),
    };
  }
  const worst = {
    frameSource: 'measured', measured: true, unsizedBytes: null, memoryLowerBound: true,
    off: totals(...METRICS.map(metric => Math.max(...Object.values(byPose).map(v => v.off[metric])))),
  };
  return {byPose, worst};
}

function prepare(inputs) {
  object(inputs, 'inputs');
  for (const [name, schema] of Object.entries({rb1_gpu: 'hp.gfx.rb1-gpu/1', rb1_options: 'hp.gfx.rb1-options/1', ring_env_mac: 'hp.gfx.ring-env-mac/1', ring_frame: 'hp.gfx.ring-frame/1', ring_cards: 'hp.gfx.ring-cards/1', sectors: 'hp.ring.sectors/1'})) {
    object(inputs[name], name);
    if (inputs[name].schema !== schema) throw new InputError(name + '.schema', 'expected ' + schema);
  }
  if (typeof inputs.ring_frame.complete !== 'boolean') throw new InputError('ring_frame.complete', 'required boolean');
  if (inputs.sectors.tile !== 450) throw new InputError('sectors.tile', 'expected CITYX 450 metre grid');
  const sectors = new Set();
  for (const [i, sector] of array(inputs.sectors.sectors, 'sectors.sectors').entries()) {
    object(sector, `sectors.sectors[${i}]`);
    keyParts(sector.key, `sectors.sectors[${i}].key`);
    if (sectors.has(sector.key)) throw new InputError('sectors.sectors', 'duplicate ' + sector.key);
    sectors.add(sector.key);
  }
  const poses = array(inputs.ring_frame.poses, 'ring_frame.poses').map((pose, i) => {
    const prefix = `ring_frame.poses[${i}]`;
    object(pose, prefix);
    if (pose.id !== 'ring_' + (i + 1)) throw new InputError(prefix + '.id', 'expected ring_' + (i + 1));
    keyParts(pose.key, prefix + '.key');
    if (!sectors.has(pose.key)) throw new InputError(prefix + '.key', 'not in sectors');
    return {id: pose.id, key: pose.key, x: signed(pose.x, prefix + '.x'), z: signed(pose.z, prefix + '.z'), ledgerT3Tris: number(pose.ledgerT3Tris, prefix + '.ledgerT3Tris', true)};
  });
  if (poses.length !== 8) throw new InputError('ring_frame.poses', 'expected eight poses');
  const worst = Object.fromEntries(RADII.map(radius => {
    const value = worstNeedCells(radius);
    if (inputs.ring_frame.worstNeedCells?.[radius] !== value.count) throw new InputError(`ring_frame.worstNeedCells.${radius}`, 'does not match worstNeedCells export');
    return [radius, value];
  }));
  const cardMiB = number(inputs.ring_cards.memory?.borrowedMiBWhole, 'ring_cards.memory.borrowedMiBWhole');
  const denseFactor = number(Math.max(...poses.map(p => p.ledgerT3Tris)) / number(inputs.rb1_options.cellByProfile?.T3?.perCell?.tris, 'rb1_options.cellByProfile.T3.perCell.tris', true), 'denseFactor', true);
  const profiles = {};
  for (const profile of PROFILES) {
    const prefix = `rb1_gpu.environment.profiles.${profile}.environment.frames`;
    const frames = array(inputs.rb1_gpu.environment?.profiles?.[profile]?.environment?.frames, prefix);
    frames.forEach((frame, i) => { object(frame, `${prefix}[${i}]`); for (const sys of ['water', 'sky', 'hlod']) for (const metric of ['calls', 'tris']) number(frame[sys]?.[metric], `${prefix}[${i}].${sys}.${metric}`); });
    const allocation = object(inputs.ring_env_mac.profiles?.[profile]?.allocation, `ring_env_mac.profiles.${profile}.allocation`);
    const split = {};
    for (const sys of ['sky', 'water', 'hlod', 'shared']) split[sys] = number(allocation.bySubsystem?.[sys], `ring_env_mac.profiles.${profile}.allocation.bySubsystem.${sys}`);
    const environmentUsed = {...synchronizedP95(frames), bytes: number(allocation.allocatedBytes, `ring_env_mac.profiles.${profile}.allocation.allocatedBytes`)};
    const ringSpecificUsed = {
      ...synchronizedP95(frames.map(frame => ({water: frame.water, sky: frame.sky, hlod: {calls: 0, tris: 0}}))),
      bytes: split.water + split.sky,
    };
    const cell = object(inputs.rb1_options.cellByProfile?.[profile]?.perCell, `rb1_options.cellByProfile.${profile}.perCell`);
    const perCell = {calls: number(cell.calls, `rb1_options.cellByProfile.${profile}.perCell.calls`, true), tris: number(cell.tris, `rb1_options.cellByProfile.${profile}.perCell.tris`, true), bytes: number(cell.geometryBytes, `rb1_options.cellByProfile.${profile}.perCell.geometryBytes`, true)};
    const shareProfile = profile === 'T0' ? 'T1' : profile;
    const core = coreFrame(inputs, profile, Object.keys(SHARES[shareProfile].callsTotal));
    const measured = measuredFrames(inputs, profile, poses);
    profiles[profile] = {
      environmentUsed, ringSpecificUsed, environmentAllocation: split, perCell, shareProfile,
      environmentShare: {calls: SHARES[shareProfile].callsTotal.water_sky_hlod_cityx, tris: SHARES[shareProfile].trisTotal.water_sky_hlod_cityx},
      legacyBudget: cityxBudget(TIERMAP[profile]),
      xb8b2Budget: xb8b2AdmitReplica({profile, envUsed: environmentUsed, cells: []}).budget,
      baseline: measured?.worst ?? core, byPose: measured?.byPose ?? null,
    };
  }
  const hashes = object(inputs.sha256, 'sha256');
  for (const file of [...Object.values(INPUT_FILES), ...SOURCE_FILES]) if (typeof hashes[file] !== 'string' || !/^[a-f0-9]{64}$/.test(hashes[file])) throw new InputError('sha256.' + file, 'required SHA-256');
  return {poses, worst, sectors, cardMiB, denseFactor, profiles};
}

function validateCells(cells) {
  const seen = new Set();
  return array(cells, 'cells', true).map((cell, i) => {
    object(cell, `cells[${i}]`);
    keyParts(cell.key, `cells[${i}].key`);
    if (seen.has(cell.key)) throw new InputError('cells', 'duplicate ' + cell.key);
    seen.add(cell.key);
    const copy = {key: cell.key, d: number(cell.d, `cells[${i}].d`)};
    for (const metric of METRICS) copy[metric] = number(cell[metric], `cells[${i}].${metric}`);
    return copy;
  }).sort((a, b) => a.d - b.d || compareKey(a.key, b.key));
}
function frameLimits(profile) {
  return {calls: BUDGET[profile].callsTotal, tris: BUDGET[profile].trisTotal, bytes: BUDGET[profile].gpuMemMiB * MiB};
}
function projectFrame(baseline, profile, used, count, cardMiB, rule) {
  const limits = frameLimits(profile), cardBytes = count ? cardMiB * MiB : 0;
  const increment = {...totals(used.calls, used.tris, used.bytes + cardBytes), geometryBytes: used.bytes, cardBytes};
  const total = totals(...METRICS.map(metric => baseline.off[metric] + increment[metric]));
  const preExistingOver = METRICS.filter(metric => baseline.off[metric] > limits[metric]);
  return {
    ...baseline, off: {...baseline.off}, limits, increment, total, preExistingOver,
    check: rule.startsWith('q1') ? (rule === 'q1strict' ? 'strict' : 'ignore-pre-existing-over') : 'diagnostic-only',
    withinBudget: METRICS.every(metric => total[metric] <= limits[metric]),
    passesApplicableChecks: METRICS.every(metric => (rule !== 'q1strict' && preExistingOver.includes(metric)) || total[metric] <= limits[metric]),
  };
}
function select({rule, profile, cells, prepared, baseline}) {
  if (!RULES.includes(rule)) throw new InputError('rule', 'unknown rule ' + String(rule));
  if (!PROFILES.includes(profile)) throw new InputError('profile', 'unknown profile ' + String(profile));
  const common = {claim: 'none', applicable: true, informational: rule.startsWith('q1') && profile === 'T2', errors: []};
  if (rule.startsWith('q1') && !['T3', 'T2'].includes(profile)) return {...common, applicable: false, status: 'n/a', admitted: null, keys: [], used: null, binding: [], frame: null};
  if (!rule.startsWith('q1')) {
    const envUsed = prepared.profiles[profile][rule === 'racct' ? 'ringSpecificUsed' : 'environmentUsed'];
    const replica = xb8b2AdmitReplica({profile, envUsed, cells});
    const alone = rule === 'xb8b2BudgetOnly', mode = alone ? 'budgetOnly' : 'combined';
    const admitted = alone ? replica.admittedBudgetOnly : replica.admittedCombined;
    const used = replica.used[mode];
    return {
      ...common, admitted, keys: replica.keys[mode], used,
      // The replica intentionally unions budget-only and combined diagnostics.
      binding: alone ? replica.binding.filter(k => !k.startsWith('combined.')) : replica.binding,
      frame: projectFrame(baseline, profile, used, admitted, prepared.cardMiB, rule),
    };
  }
  const keys = [], used = {calls: 0, tris: 0, bytes: 0}, binding = new Set();
  const limits = frameLimits(profile), preExistingOver = METRICS.filter(metric => baseline.off[metric] > limits[metric]);
  if (rule === 'q1strict') preExistingOver.forEach(metric => binding.add('preExistingOver.' + metric));
  for (const cell of cells) {
    if (rule === 'q1nb4' && cell.d > 220 + 1e-7) { binding.add('radius'); continue; }
    const reasons = [];
    if (keys.length >= Q1_RESERVE.cells) reasons.push('cells');
    for (const metric of METRICS) {
      if (used[metric] + cell[metric] > Q1_RESERVE[metric]) reasons.push(metric);
      if (preExistingOver.includes(metric)) {
        if (rule === 'q1strict') reasons.push('preExistingOver.' + metric);
      } else {
        const extraCard = metric === 'bytes' ? prepared.cardMiB * MiB : 0;
        if (baseline.off[metric] + used[metric] + cell[metric] + extraCard > limits[metric]) reasons.push('frame.' + metric);
      }
    }
    if (reasons.length) { reasons.forEach(reason => binding.add(reason)); continue; }
    keys.push(cell.key);
    METRICS.forEach(metric => { used[metric] += cell[metric]; });
  }
  return {...common, admitted: keys.length, keys, used, binding: sorted(binding), frame: projectFrame(baseline, profile, used, keys.length, prepared.cardMiB, rule)};
}
function inputErrors(inputs) {
  return Array.isArray(inputs?.errors) && inputs.errors.length ? inputs.errors.map(e => ({...e})) : [];
}

/** Cells have {key,d,calls,tris,bytes}; d is distance to the nearest square point.
 * This standalone entry uses the conservative maximum baseline for the profile.
 * simulate selects a matching pose baseline only after complete K coverage.
 */
export function admit({rule, profile, cells, inputs}) {
  const failure = errors => ({admitted: null, keys: [], used: null, binding: [], frame: null, errors, claim: 'none'});
  const errors = inputErrors(inputs); if (errors.length) return failure(errors);
  try {
    const prepared = prepare(inputs), ordered = validateCells(cells);
    return select({rule, profile, cells: ordered, prepared, baseline: prepared.profiles[profile]?.baseline});
  } catch (error) {
    if (!(error instanceof InputError)) throw error;
    return failure([issue(error)]);
  }
}

function candidateCells(prepared, profile, radius, scenario, pose) {
  const [x, z] = pose === null ? prepared.worst[radius].ringPosition : [pose.x, pose.z];
  const cost = prepared.profiles[profile].perCell, factor = scenario === 'dense' ? prepared.denseFactor : 1;
  return validateCells(discCells(x, z, radius).filter(key => pose === null || prepared.sectors.has(key)).map(key => {
    const [ix, iz] = keyParts(key, 'discCells.key');
    return {key, d: cityxDistance({x: ix, z: iz}, {x, z}), calls: cost.calls, tris: cost.tris * factor, bytes: cost.bytes * factor};
  }));
}

export function simulate(inputs) {
  const result = {schema: RING_ADMIT_SCHEMA, claim: 'none', ring: 'O0/OFF', measurementLabel: LABEL, reserve: {...Q1_RESERVE}, frameSource: 'core-max-proxy', measured: false, errors: inputErrors(inputs), inputs: {...inputs?.sha256}, profiles: {}, rows: []};
  if (result.errors.length) return result;
  let prepared;
  try { prepared = prepare(inputs); }
  catch (error) {
    if (!(error instanceof InputError)) throw error;
    result.errors.push(issue(error)); return result;
  }
  result.denseFactor = prepared.denseFactor; result.cardMiB = prepared.cardMiB;
  result.worstNeedCells = Object.fromEntries(RADII.map(radius => [radius, prepared.worst[radius].count]));
  result.poses = prepared.poses.map(pose => ({...pose}));
  result.frameSource = ['T3', 'T2'].every(profile => prepared.profiles[profile].baseline.measured) ? 'measured' : 'core-max-proxy';
  result.measured = result.frameSource === 'measured';
  for (const profile of PROFILES) {
    const p = prepared.profiles[profile];
    result.profiles[profile] = {
      environmentUsed: {...p.environmentUsed}, ringSpecificUsed: {...p.ringSpecificUsed}, environmentAllocation: {...p.environmentAllocation},
      perCell: {...p.perCell}, shareProfile: p.shareProfile, environmentShare: {...p.environmentShare},
      legacyBudget: {...p.legacyBudget}, xb8b2Budget: {...p.xb8b2Budget}, baseline: {...p.baseline, off: {...p.baseline.off}},
    };
    for (const rule of RULES) for (const radius of RADII) for (const pose of [null, ...prepared.poses]) for (const scenario of SCENARIOS) {
      const cells = candidateCells(prepared, profile, radius, scenario, pose);
      const need = totals(...METRICS.map(metric => cells.reduce((n, cell) => n + cell[metric], 0)));
      const baseline = pose && p.byPose ? p.byPose[pose.id] : p.baseline;
      const value = select({rule, profile, cells, prepared, baseline});
      result.rows.push({
        profile, rule, radius, selectionRadius: rule === 'q1nb4' ? Math.min(radius, 220) : radius,
        pose: pose?.id ?? 'worst-case', poseKey: pose?.key ?? null, scenario,
        needCells: cells.length, worstNeedCells: prepared.worst[radius].count, need,
        coversNeed: value.admitted !== null && value.admitted >= cells.length,
        frameSource: baseline.frameSource, measured: baseline.measured, ...value,
      });
    }
  }
  result.summary = compactSummary(result);
  return result;
}

const findRow = (result, profile, rule, radius, scenario) => result.rows.find(row => row.profile === profile && row.rule === rule && row.radius === radius && row.scenario === scenario && row.pose === 'worst-case');
function compactSummary(result) {
  const T3 = Object.fromEntries(RULES.map(rule => {
    const a = findRow(result, 'T3', rule, 315, 'p95'), b = findRow(result, 'T3', rule, 315, 'dense');
    return [rule, {r315: {p95: a.admitted, dense: b.admitted, binding: {p95: a.binding, dense: b.binding}}}];
  }));
  return {T3, need: {T3: {r315: {cells: findRow(result, 'T3', 'q1', 315, 'p95').needCells, p95: findRow(result, 'T3', 'q1', 315, 'p95').need, dense: findRow(result, 'T3', 'q1', 315, 'dense').need}}}, frameSource: result.frameSource, inputs: {...result.inputs}};
}
function canonical(value) {
  if (typeof value === 'number' && !Number.isFinite(value)) throw new InputError('result', 'non-finite number cannot be serialized');
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
  return value;
}
export function serializeResult(result) { return JSON.stringify(canonical(result), null, 2) + '\n'; }

function table(result, profile, rules = RULES) {
  const range = (rule, radius, scenario) => {
    const values = result.rows.filter(row => row.profile === profile && row.rule === rule && row.radius === radius && row.scenario === scenario && row.pose !== 'worst-case').map(row => row.admitted);
    return values.every(v => v === null) ? 'n/a' : `${Math.min(...values)}–${Math.max(...values)}`;
  };
  const lines = ['| Luật | r220: p95 / dense | r315: p95 / dense | r400: p95 / dense | r450: p95 / dense | Chặn tại r315: p95; dense |', '|---|---|---|---|---|---|'];
  for (const rule of rules) {
    const cells = RADII.map(radius => {
      const a = findRow(result, profile, rule, radius, 'p95'), b = findRow(result, profile, rule, radius, 'dense');
      return a.admitted === null ? 'n/a' : `${a.admitted} / ${b.admitted} (${range(rule, radius, 'p95')} / ${range(rule, radius, 'dense')})`;
    });
    const binding = SCENARIOS.map(scenario => findRow(result, profile, rule, 315, scenario).binding.join(', ') || 'đủ ô yêu cầu').join('; ');
    lines.push(`| ${rule} | ${cells.join(' | ')} | ${binding} |`);
  }
  return lines.join('\n');
}

export function renderAdmitMarkdown(result) {
  if (result.errors.length) throw new InputError('result.errors', 'cannot render invalid inputs');
  const s = result.summary.T3, n = result.summary.need.T3.r315, frame = findRow(result, 'T3', 'q1', 315, 'p95').frame;
  const lines = [
    '## Tom tat', '',
    `T3 r315, số ô tổng hợp p95 / dense: xb8b2 ${s.xb8b2.r315.p95}/${s.xb8b2.r315.dense}; xb8b2BudgetOnly ${s.xb8b2BudgetOnly.r315.p95}/${s.xb8b2BudgetOnly.r315.dense}; racct ${s.racct.r315.p95}/${s.racct.r315.dense}.`,
    `Cùng đầu vào: q1 ${s.q1.r315.p95}/${s.q1.r315.dense}; q1strict ${s.q1strict.r315.p95}/${s.q1strict.r315.dense}; q1nb4 ${s.q1nb4.r315.p95}/${s.q1nb4.r315.dense}. Đây là mô phỏng; vòng nhà vẫn O0/OFF.`,
    'Luật cũ bị chặn bởi combined.bytes và combined.tris; cột chỉ ngân sách và racct bị budget.calls.',
    `Q1 tách quỹ 12 ô, 60 calls, 150000 tris, 64 MiB hình học; khung OFF đã vượt: ${frame.preExistingOver.join(', ') || 'không có'}. q1strict chặn cả phần đã vượt này.`,
    `Dense giữ calls, nhân tris và bytes với ${result.denseFactor.toFixed(12)}: 7 ô cần ${n.dense.tris} tris và ${n.dense.MiB.toFixed(6)} MiB, nên Q1 chỉ nhận 4 ô tại r315.`,
    'Chưa đo được khung K trong vòng, chi phí thật từng ô ngoài hai kịch bản, D3D11 và điện thoại. Không kết luận K1, RADMIT hay quyết định Q1.',
    '', '# RING_ADMIT — mô phỏng luật nhận ô', '',
    `${LABEL}. **simulation, not a fit, not an approval**. Mọi hàng có \`claim:"none"\`. T2 vẫn OFF trong wave 2 (K7).`, '',
    'Các số trước ngoặc là hàng tổng hợp tại pha lưới đạt worstNeedCells; trong ngoặc là min–max của tám vị trí. Mỗi cặp là p95 / dense. coversNeed so với số ô của bán kính yêu cầu, kể cả khi NB4 thu bán kính xuống 220 m.', '',
    '## T3', '', table(result, 'T3'), '',
    '## T2 — chỉ tham khảo', '',
    'Q1 dùng cùng các trần đề xuất của T3 và gắn informational:true; không bật T2. q1strict giữ chặn phần khung đã vượt ngân sách T2.', '',
    table(result, 'T2'), '', '## T2M / T1 / T0', '',
    'Ba luật Q1 là n/a. Các cột cũ vẫn được tính; T0 lấy SHARES của T1 và BUDGET của T0.', '',
    ...['T2M', 'T1', 'T0'].flatMap(profile => [`### ${profile}`, '', table(result, profile, RULES.slice(0, 3)), '']),
    '## Đầu vào và phép tính', '',
    '- xb8b2 gọi nguyên xb8b2AdmitReplica với môi trường water + sky + HLOD và allocatedBytes có shared. xb8b2BudgetOnly giữ kết quả admittedBudgetOnly, bỏ chặn combined trong cột chẩn đoán.',
    '- racct gọi cùng replica, chỉ giữ water + sky; HLOD/shared ở phần khung có sẵn (góc nhìn RS4). Không nhập ring_account.mjs.',
    '- Q1 chọn ô gần trước, bỏ ô không vừa rồi thử tiếp; trần quỹ và phần tăng của toàn khung đều được kiểm từng metric. OFF > trần được ghi preExistingOver, không chặn q1/q1nb4; q1strict chặn. Card cộng một lần khi có ít nhất một ô.',
    '- binding ghi các lý do từ chối ô; hết nhu cầu có thể không có binding. Replica cũ gộp chẩn đoán hai lượt chọn như hợp đồng gốc. Không suy số ô tăng thêm từ binding của cột khác.',
    '- worstNeedCells và discCells được nhập trực tiếp. Hàng vị trí chỉ lấy key có trong sectors; d là khoảng cách tới điểm gần nhất của ô vuông. Hàng tổng hợp dùng ringPosition của worstNeedCells, không cắt theo sectors. NB4 dùng cùng vị trí tổng hợp của bán kính gốc: r400 có thể chỉ còn 2 ô ở r220, không phải cực đại riêng của r220.',
    '- p95 là nearest rank. Cộng các nhóm trong từng frame trước khi lấy p95 theo view; lấy max giữa các view cho từng metric. Dense = max ledgerT3Tris / perCell.T3.tris, chỉ nhân tris và bytes.',
    '', `frameSource: **${result.frameSource}**; measured: **${result.measured}** (chỉ nguồn khung OFF; số ô nhận luôn là mô phỏng).`, '',
    `T3 OFF: ${frame.off.calls} calls / ${frame.off.tris} tris / ${frame.off.MiB.toFixed(6)} MiB; ${frame.unsizedBytes === null ? 'phần texture chưa rõ kích thước chưa đo' : 'đã cộng ' + frame.unsizedBytes + ' bytes texture chưa rõ kích thước từ control'}. Card: ${result.cardMiB} MiB.`, '',
    `T3 r315 cần ${n.cells} ô: p95 ${n.p95.calls} calls / ${n.p95.tris} tris / ${n.p95.MiB.toFixed(6)} MiB; dense ${n.dense.calls} / ${n.dense.tris} / ${n.dense.MiB.toFixed(6)} MiB. need chỉ là hình học, chưa cộng card.`, '',
    'Nguồn mặc định là core-max-proxy, vì ring_frame.complete=false và chưa có K OFF/ON trong vòng. Khung proxy dùng max allocation view cộng max tổng unsized bytes trong control của cùng profile; T2M/T1/T0 chưa có phần cộng này nên memoryLowerBound=true. Chỉ khi complete=true và đủ K OFF walk/high khớp cả tám vị trí mới dùng measured cho profile; hàng tổng hợp lấy max K OFF. MiB của K compact vẫn là cận dưới khi không có audit texture K.', '',
    'Các số gọi vẽ và cấp phát logic không đo FPS, VRAM driver hay tốc độ máy đích. Khung đã vượt từ trước vẫn hiện trong withinBudget=false, kể cả khi passesApplicableChecks=true. Không có thay đổi runtime, phê duyệt chủ dự án, quyết định Q1/RADMIT hoặc kết luận K1.', '',
    '## SHA-256', '', '| Tệp | SHA-256 |', '|---|---|',
    ...Object.entries(result.inputs).sort(([a], [b]) => a.localeCompare(b, 'en')).map(([file, hash]) => `| ${file} | ${hash} |`), '',
    '## Dòng máy đọc', '', 'RADMIT_SIM ' + JSON.stringify(canonical(result.summary)), '',
  ];
  const markdown = lines.join('\n');
  if (Buffer.byteLength(markdown) > 48 * 1024) throw new InputError('markdown', 'exceeds 48 KiB');
  return markdown;
}

function cli(args) {
  let md = 'docs/gfx/RING_ADMIT.md', json = null, check = false;
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (seen.has(arg)) throw new InputError('args', 'duplicate ' + arg);
    seen.add(arg);
    if (arg === '--check') check = true;
    else if (arg === '--md' || arg === '--json') {
      if (!args[i + 1] || args[i + 1].startsWith('--')) throw new InputError('args', arg + ' needs a path');
      const value = args[++i]; if (arg === '--md') md = value; else json = value;
    } else throw new InputError('args', 'unknown argument ' + arg);
  }
  if (check && json) throw new InputError('args', '--check accepts --md only');
  const mdFile = path.resolve(ROOT, md), relative = path.relative(ROOT, mdFile);
  if (!relative || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new InputError('--md', 'must name a file inside the repo');
  const result = simulate(loadInputs(ROOT));
  if (result.errors.length) throw new InputError(md, result.errors.map(e => e.message).join('; '));
  const markdown = renderAdmitMarkdown(result);
  if (check) {
    // Checking the generated document is CLI I/O, separate from input loading.
    let actual;
    try { actual = fs.readFileSync(mdFile, 'utf8'); }
    catch { throw new InputError(md, 'cannot read generated markdown'); }
    if (actual !== markdown) throw new InputError(md, 'generated markdown differs');
    return;
  }
  fs.mkdirSync(path.dirname(mdFile), {recursive: true}); fs.writeFileSync(mdFile, markdown);
  if (json) {
    const file = path.resolve(ROOT, json);
    fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, serializeResult(result));
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try { cli(process.argv.slice(2)); }
  catch (error) { process.stderr.write(`RADMITSIM ${error.message}\n`); process.exitCode = 1; }
}
