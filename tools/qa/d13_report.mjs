import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';

// Mirror only the IDs declared in d13.mjs. The regression checks these against
// its source; importing that producer would launch a browser.
export const D13_ADDITIONAL_VIEWS = Object.freeze({
  high: Object.freeze(['high_0', 'high_1']),
  far: Object.freeze(Array.from({length: 8}, (_, i) => `far_${i}`)),
  extra: Object.freeze(Array.from({length: 5}, (_, i) => `street_extra_${i}`)),
});
const slots = ['igpu', 'dgpu'];
const tiers = {lite: 1, auto: 2, full: 3};
const phases = ['before1', 'after1', 'before2', 'after2'];
const sourceFiles = ['js/main.js', 'js/device.js', 'js/spatial_cull.js', 'js/occlusion_cull.js',
  'js/horizon.js', 'js/trees.js', 'tools/qa/d13.mjs'];
const filenames = ['d13-summary.json', 'd13.csv', 'd13-gpu-memory.json', 'CULLING.md'];
const runPattern = /^(igpu|dgpu)-(lite|auto|full)-(before(?:Extra)?[12]|after(?:Extra)?[12]|beforeMemory|afterMemory|afterH)$/;
const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hardware = gpu => typeof gpu === 'string' && gpu.trim() && !/SwiftShader|llvmpipe|Software/i.test(gpu);
const median = values => {
  const a = [...values].sort((x, y) => x - y), i = Math.floor(a.length / 2);
  return a.length ? a.length % 2 ? a[i] : a[i - 1] / 2 + a[i] / 2 : null;
};
const canonicalHashes = hashes => object(hashes) && Object.keys(hashes).length > 0 &&
  Object.entries(hashes).every(([key, value]) => key && typeof value === 'string' && /^[a-f0-9]{64}$/.test(value))
  ? JSON.stringify(Object.entries(hashes).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : null;
const unmeasured = (reason, fields = {}) => ({status: 'UNMEASURED', passed: null, binding: 'UNBOUND', source: null, reason, ...fields});

function manifest(expectedViews) {
  if (!object(expectedViews)) throw Error('expectedViews must declare core, extra and horizon IDs');
  const result = {};
  for (const kind of ['core', 'extra', 'horizon']) {
    const ids = expectedViews[kind];
    if (!Array.isArray(ids) || (kind !== 'horizon' && !ids.length) ||
      ids.some(id => typeof id !== 'string' || !/^[\w-]+$/.test(id)) || new Set(ids).size !== ids.length) {
      throw Error(`expectedViews.${kind} must contain unique declared IDs`);
    }
    result[kind] = [...ids];
  }
  if (result.extra.some(id => result.core.includes(id)) || result.horizon.some(id => !result.core.includes(id))) {
    throw Error('expected core/extra must be disjoint and horizon must be a core subset');
  }
  return result;
}

function measurement(value, label, issues) {
  if (value == null) return null;
  if (!object(value) || !finite(value.p50) || !finite(value.p95) || value.p95 < value.p50 ||
    !Number.isSafeInteger(value.n) || value.n < 1 || value.n > 8) {
    issues.push(`${label}: expected finite nonnegative p50/p95 and 1..8 actual samples`);
    return null;
  }
  return {p50: value.p50, p95: value.p95, n: value.n};
}
function numeric(value, label, issues, required = false) {
  if (value == null && !required) return null;
  if (!finite(value)) { issues.push(`${label}: expected a finite nonnegative measurement`); return null; }
  return value;
}
function normalizeRow(row, index, issues) {
  if (!object(row)) { issues.push(`row ${index}: expected an object`); return {view: {id: null}}; }
  const id = row.view?.id, label = `view ${id ?? index}`;
  if (typeof id !== 'string') issues.push(`${label}: missing view ID`);
  if (row.weather != null && (!object(row.weather) || row.weather.state !== 'clear')) issues.push(`${label}: rendered weather contradicts clear pin`);
  let fullPipeline = null;
  if (row.fullPipeline != null) {
    const full = row.fullPipeline;
    if (!object(full) || typeof full.forcedShadowRefresh !== 'boolean') issues.push(`${label}: invalid fullPipeline capture`);
    else fullPipeline = {forcedShadowRefresh: full.forcedShadowRefresh,
      unmeasured: Object.fromEntries(['cpuSubmitMs', 'gpuMs', 'calls', 'triangles'].filter(key => full[key] == null)
        .map(key => [key, {status: 'UNMEASURED', reason: `Missing optional fullPipeline.${key} measurement`} ])),
      ...Object.fromEntries(['cpuSubmitMs', 'gpuMs', 'calls', 'triangles'].map(key =>
        [key, measurement(full[key], `${label}.fullPipeline.${key}`, issues)]))};
  }
  const unmeasuredFields = Object.fromEntries(['cpuSubmitMs', 'gpuMs', 'fullPipeline', 'geometryBytesEstimate', 'textureBytesEstimate', 'weather']
    .filter(key => row[key] == null).map(key => [key, {status: 'UNMEASURED', reason: key === 'gpuMs'
      ? 'No valid GPU timer samples reported; extension may be unavailable or queries disjoint.' : `Missing optional ${key} measurement`} ]));
  return {view: {id: typeof id === 'string' ? id : null}, unmeasured: unmeasuredFields,
    renderedWeatherState: typeof row.weather?.state === 'string' ? row.weather.state : null,
    calls: numeric(row.calls, `${label}.calls`, issues, true),
    triangles: numeric(row.triangles, `${label}.triangles`, issues, true),
    cpuSubmitMs: measurement(row.cpuSubmitMs, `${label}.cpuSubmitMs`, issues),
    gpuMs: measurement(row.gpuMs, `${label}.gpuMs`, issues), fullPipeline,
    geometryBytesEstimate: numeric(row.geometryBytesEstimate, `${label}.geometryBytesEstimate`, issues),
    textureBytesEstimate: numeric(row.textureBytesEstimate, `${label}.textureBytesEstimate`, issues)};
}
function normalizeRun(input, duplicates, views, current) {
  const run = object(input) ? input : {}, match = runPattern.exec(run.name), issues = [];
  const slot = match?.[1] ?? null, quality = match?.[2] ?? null, phase = match?.[3] ?? null;
  const kind = phase === 'afterH' ? 'horizon' : phase?.endsWith('Memory') ? 'memory' : phase?.includes('Extra') ? 'extra' : 'core';
  const ids = views[kind === 'memory' ? 'extra' : kind];
  if (!match) issues.push('name: not a declared D13 run identity');
  if (duplicates.has(run.name)) issues.push('duplicate run name; all copies excluded');
  if (run.phase !== phase || run.quality !== quality) issues.push('phase/quality differ from run name');
  if (run.tier !== tiers[quality]) issues.push('tier differs from declared quality');
  if (![2, 3, 4].includes(run.schema)) issues.push('schema: only known main-pass capture schemas 2, 3, 4 are supported');
  if (!hardware(run.gpu)) issues.push('missing or non-hardware GPU identity');
  if (run.weatherPinned !== 'clear') issues.push("weatherPinned must be 'clear'");
  if (run.completed !== true) issues.push('producer did not complete this run');
  if (!Array.isArray(run.errors) || run.errors.length) issues.push('capture errors are missing or nonempty');
  if ((kind === 'memory' && quality !== 'lite') || (kind === 'horizon' && (slot !== 'igpu' || quality !== 'lite'))) {
    issues.push('run is outside the producer before/after memory or horizon membership');
  }
  const source = canonicalHashes(run.sourceHashes);
  if (!source || source !== current) issues.push('sourceHashes are missing, invalid or differ from current sources');
  if (!Array.isArray(run.rows)) issues.push('rows: missing measurement records');
  const rows = (Array.isArray(run.rows) ? run.rows : []).map((row, i) => normalizeRow(row, i, issues));
  const viewIds = rows.map(row => row.view.id), seen = new Set();
  const duplicateViews = viewIds.filter(id => seen.has(id) || !seen.add(id));
  const missingViews = ids.filter(id => !seen.has(id)), unexpectedViews = viewIds.filter(id => !ids.includes(id));
  if (duplicateViews.length) issues.push(`duplicate view IDs: ${[...new Set(duplicateViews)].join(', ')}`);
  if (missingViews.length) issues.push(`missing views: ${missingViews.join(', ')}`);
  if (unexpectedViews.length) issues.push(`unexpected views: ${unexpectedViews.join(', ')}`);
  if (run.expectedViews !== ids.length) issues.push('producer expectedViews differs from declared suite');
  return {name: typeof run.name === 'string' ? run.name : null, slot, quality, phase, kind,
    tier: finite(run.tier) ? run.tier : null, schema: finite(run.schema) ? run.schema : null, gpu: typeof run.gpu === 'string' ? run.gpu : null,
    weatherPinned: typeof run.weatherPinned === 'string' ? run.weatherPinned : null, sourceHashes: source ? Object.fromEntries(JSON.parse(source)) : null,
    completed: run.completed === true, errors: Array.isArray(run.errors) ? run.errors.map(String) : null,
    rows, duplicateViews: [...new Set(duplicateViews)], missingViews, unexpectedViews, issues, accepted: false};
}

function compare(records, get, {timing = false, full = false} = {}) {
  const empty = reason => ({status: 'INCOMPARABLE', before: null, after: null, deltaPct: null,
    beforeRepeatRange: null, beforeRepeatSpread: null, reason});
  if (records.length !== 4 || records.some(r => !r.accepted)) return empty('missing or excluded before/after repeat membership');
  if (new Set(records.map(r => r.schema)).size !== 1 || new Set(records.map(r => r.gpu)).size !== 1 ||
    new Set(records.map(r => r.tier)).size !== 1 || new Set(records.map(r => canonicalHashes(r.sourceHashes))).size !== 1) {
    return empty('incompatible schema, tier, GPU or source identity');
  }
  if (full && (records.some(r => r.schema !== 4 || !r.fullPipeline) ||
    new Set(records.map(r => r.fullPipeline.forcedShadowRefresh)).size !== 1)) {
    return empty('full pipeline requires matching schema 4 captures and shadow-refresh mode');
  }
  const values = records.map(get);
  if (values.some(value => !finite(value))) return empty('missing timing/measurement; GPU query may be unavailable or disjoint');
  const before = median([values[0], values[2]]), after = median([values[1], values[3]]);
  const range = [Math.min(values[0], values[2]), Math.max(values[0], values[2])];
  const deltaPct = before > 0 ? (after - before) / before * 100 : null;
  if (deltaPct === null || !Number.isFinite(deltaPct)) return {...empty('zero denominator or nonfinite derived comparison'), beforeRepeatRange: range};
  return {status: timing ? 'EXPLORATORY' : 'OBSERVED', before, after, deltaPct,
    beforeRepeatRange: range, beforeRepeatSpread: range[1] - range[0],
    reason: timing ? 'Two before repeats show observed noise; at most eight samples per capture do not establish a stable p95 or timing-improvement PASS.' : null};
}
function makePairs(runs, views) {
  const accepted = new Map(runs.filter(r => r.accepted).map(r => [r.name, r]));
  const pairs = [];
  for (const slot of slots) for (const quality of Object.keys(tiers)) for (const view of [...views.core, ...views.extra]) {
    const extra = views.extra.includes(view);
    const records = phases.map(basePhase => {
      const phase = extra ? basePhase.replace(/(before|after)/, '$1Extra') : basePhase;
      const name = `${slot}-${quality}-${phase}`, run = accepted.get(name), row = run?.rows.find(r => r.view.id === view);
      return row ? {name, phase, accepted: true, tier: run.tier, schema: run.schema, gpu: run.gpu,
        sourceHashes: run.sourceHashes, weatherPinned: run.weatherPinned, ...row} :
        {name, phase, accepted: false, status: 'UNMEASURED', reason: 'missing or excluded run/view; see runs and exclusions'};
    });
    const calls = compare(records, r => r.calls), triangles = compare(records, r => r.triangles);
    const mainPass = Object.fromEntries([['cpu', 'cpuSubmitMs'], ['gpu', 'gpuMs']].map(([name, key]) =>
      [name, compare(records, r => r[key]?.p50, {timing: true})]));
    const fullPipeline = Object.fromEntries([['cpu', 'cpuSubmitMs'], ['gpu', 'gpuMs'], ['calls', 'calls'], ['triangles', 'triangles']].map(([name, key]) =>
      [name, compare(records, r => r.fullPipeline?.[key]?.p50, {timing: name === 'cpu' || name === 'gpu', full: true})]));
    pairs.push({slot, quality, tier: tiers[quality], view, records, calls, triangles, mainPass, fullPipeline,
      callsBefore: calls.before, callsAfter: calls.after, callsPct: calls.deltaPct,
      trianglesBefore: triangles.before, trianglesAfter: triangles.after, trianglesPct: triangles.deltaPct,
      cpuBefore: mainPass.cpu.before, cpuAfter: mainPass.cpu.after, gpuBefore: mainPass.gpu.before, gpuAfter: mainPass.gpu.after,
      samples: [records.filter((r, i) => i % 2 === 0 && r.accepted).length, records.filter((r, i) => i % 2 === 1 && r.accepted).length]});
  }
  return pairs;
}

// These wrappers identify input files, not attestations. Current unit/water/tour
// logs emit no sourceHashes, so even a valid success remains explicitly UNBOUND.
function logInput(value, label) {
  if (value == null) return {error: `Missing ${label} evidence`, source: null};
  if (typeof value === 'string') return {text: value, source: null};
  if (!object(value) || typeof value.text !== 'string' ||
    Object.keys(value).some(key => !['text', 'source'].includes(key)) ||
    (value.source !== undefined && (typeof value.source !== 'string' || !value.source.trim()))) {
    return {error: `Invalid ${label} evidence; current logs emit text, not supplied success or source attestations`, source: typeof value?.source === 'string' ? value.source : null};
  }
  return {text: value.text, source: value.source ?? null};
}
function parseLog(value, label, fields, parse) {
  const input = logInput(value, label);
  if (input.error) return unmeasured(input.error, {...fields, source: input.source});
  try {
    return {status: 'OBSERVED', binding: 'UNBOUND', source: input.source,
      reason: 'Observed log result; this format emits no sourceHashes and is unbound to current sources.', ...parse(input.text)};
  } catch (error) { return unmeasured(`Invalid ${label}: ${error.message}`, {...fields, source: input.source}); }
}
function parseUnit(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const once = re => { const matches = lines.map(line => re.exec(line)).filter(Boolean); if (matches.length !== 1) throw Error('missing, duplicate or truncated TAP summary'); return matches[0]; };
  once(/^TAP version 13$/);
  const plan = Number(once(/^1\.\.(\d+)$/)[1]);
  const totals = Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key =>
    [key, Number(once(new RegExp(`^# ${key} (\\d+)$`))[1])]));
  const records = lines.map(line => /^(ok|not ok) (\d+) - (.+?)(?:\s+#\s+(SKIP|TODO)\b.*)?$/i.exec(line)).filter(Boolean)
    .map(m => ({id: Number(m[2]), name: m[3], passed: m[1] === 'ok', directive: m[4]?.toUpperCase() ?? null}));
  if (!Number.isSafeInteger(plan) || plan < 1 || records.length !== plan || totals.tests !== plan ||
    records.some((r, i) => r.id !== i + 1) || totals.cancelled !== 0 ||
    totals.pass !== records.filter(r => r.passed && !r.directive).length ||
    totals.fail !== records.filter(r => !r.passed && !r.directive).length ||
    totals.skipped !== records.filter(r => r.directive === 'SKIP').length ||
    totals.todo !== records.filter(r => r.directive === 'TODO').length ||
    totals.pass + totals.fail + totals.skipped + totals.todo !== plan) {
    throw Error('TAP records, unique identities, plan and summary disagree; nested/cancelled logs need their actual supported records');
  }
  return {passed: totals.pass, failed: totals.fail, skipped: totals.skipped, todo: totals.todo, records};
}
const waterNames = ['Cửa sông Cấm', 'Bến Nghiêng Đồ Sơn', 'Hòn Dấu', 'Bến Cát Bà', 'Vịnh Lan Hạ'];
function parseWater(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const records = lines.map(line => /^(.+): (TỚI ĐƯỢC ✓|\*\*\* TẮC \*\*\*|KHÔNG CÓ NƯỚC GẦN)$/.exec(line)).filter(Boolean)
    .map(m => ({name: m[1], result: m[2], reachable: m[2] === 'TỚI ĐƯỢC ✓'}));
  if (records.length !== waterNames.length || new Set(records.map(r => r.name)).size !== records.length ||
    waterNames.some(name => !records.some(r => r.name === name)) ||
    lines.filter(line => /^đã ghi water_debug\.png \d+ x \d+$/.test(line)).length !== 1) throw Error('missing, duplicate or truncated water result records');
  const reachable = records.filter(r => r.reachable).length;
  return {reachable, expected: records.length, passed: reachable === records.length, records};
}
function parseTour(text) {
  const lines = text.replace(/\r/g, '').split('\n');
  const summaries = lines.map(line => /^(\d+) ảnh → .+\s+\(XEM BẰNG MẮT từng ảnh\)$/.exec(line)).filter(Boolean);
  const good = lines.filter(line => line === 'NO JS ERRORS').length, bad = lines.filter(line => line === 'ERRORS:').length;
  if (summaries.length !== 1 || !Number.isSafeInteger(Number(summaries[0][1])) || Number(summaries[0][1]) < 1 ||
    good + bad !== 1) throw Error('missing, conflicting or truncated tour summary/errors');
  return {passed: good === 1, noJsErrors: good === 1, reportedImages: Number(summaries[0][1]), observedImages: null,
    imageCountReason: 'Only the producer-reported count is available; no unique image manifest or manual review is emitted.'};
}
function parseDiag(text, tier) {
  const lines = text.replace(/\r/g, '').split('\n');
  const headers = lines.map(line => /^tier ([123]) \| (.+) \| hpReady ([\d.]+) ms \| start ([\d.]+) ms$/.exec(line)).filter(Boolean);
  const good = lines.filter(line => line === 'TẤT CẢ THỰC THỂ OK — 0 lỗi JS').length;
  const bad = lines.filter(line => line === 'VẤN ĐỀ:').length;
  if (headers.length !== 1 || Number(headers[0][1]) !== tier || !hardware(headers[0][2]) ||
    !finite(Number(headers[0][3])) || Number(headers[0][3]) === 0 || !finite(Number(headers[0][4])) || good + bad !== 1) {
    throw Error('missing or conflicting diagnostic result/header');
  }
  return {passed: good === 1, tier, gpu: headers[0][2]};
}
function queryEvidence(value) {
  if (value == null) return unmeasured('Missing static query probe evidence');
  const record = value.record ?? value, source = value.source ?? null;
  const names = ['static fully occluded', 'camera reveals candidate immediately', 'high camera fail open'];
  const flags = ['requested', 'supported', 'enabled'], counters = ['candidates', 'queries', 'hidden', 'invalidations'];
  if (!object(record) || (value.record && Object.keys(value).some(key => !['record', 'source'].includes(key))) ||
    record.sourceHashes || !hardware(record.gpu) || typeof record.ok !== 'boolean' ||
    record.done !== true || typeof record.webgl2 !== 'boolean' || !Array.isArray(record.errors) ||
    record.errors.some(e => typeof e !== 'string') ||
    !Array.isArray(record.checks) || (record.ok && (!record.webgl2 || record.error || record.errors.length ||
      record.checks.length !== names.length || names.some(name => record.checks.filter(c => c?.name === name).length !== 1))) ||
    record.checks.some(c => !object(c) || !names.includes(c.name) || flags.some(key => typeof c[key] !== 'boolean') ||
      counters.some(key => !Number.isSafeInteger(c[key]) || c[key] < 0))) {
    return unmeasured('Invalid or contradictory current static query probe record', {source});
  }
  if (record.ok) {
    const [occluded, revealed, high] = names.map(name => record.checks.find(c => c.name === name));
    if (!occluded.requested || !occluded.supported || !occluded.enabled || occluded.hidden !== 1 || occluded.queries < 2 ||
      revealed.hidden !== 0 || high.enabled || high.hidden !== 0) return unmeasured('Contradictory static query check results', {source});
  }
  const observedRecord = {gpu: record.gpu, webgl2: record.webgl2, done: record.done, ok: record.ok,
    errors: [...record.errors], checks: record.checks.map(c => Object.fromEntries(['name', ...flags, ...counters].map(key => [key, c[key]])))};
  if (record.error != null) observedRecord.error = String(record.error);
  return {status: 'OBSERVED', binding: 'UNBOUND', source, passed: record.ok && !record.errors.length,
    reason: 'Static probe only; no sourceHashes are emitted and this does not prove in-game occlusion.', record: observedRecord};
}
function memoryEvidence(samples, source = null) {
  const method = 'Sampled WDDM process allocations on the adapter with most committed bytes; independent maxima include driver/render targets/shared RAM, not exact per-view or peak VRAM.';
  const missing = (reason, exclusions = []) => ({...unmeasured(reason), source, method, groups: null, samples: null, exclusions});
  if (samples == null) return missing('Missing WDDM allocation samples');
  if (!Array.isArray(samples) || !samples.length) return missing('No valid WDDM allocation sample records');
  const identities = samples.map(m => object(m) ? `${m.at}/${m.slot}/${m.quality}/${m.phase}/${m.gpuProcessId}` : null);
  const counts = new Map(); for (const id of identities) counts.set(id, (counts.get(id) || 0) + 1);
  const valid = [], exclusions = [], groups = new Map();
  for (const [index, m] of samples.entries()) {
    let reason = null;
    if (!object(m) || m.error) reason = 'invalid/error WDDM sample';
    else if (typeof m.at !== 'string' || !Number.isFinite(Date.parse(m.at)) || !Number.isSafeInteger(m.gpuProcessId) || m.gpuProcessId < 1 ||
      !runPattern.test(`${m.slot}-${m.quality}-${m.phase}`) || counts.get(identities[index]) !== 1 ||
      (m.phase.endsWith('Memory') && m.quality !== 'lite') || (m.phase === 'afterH' && (m.slot !== 'igpu' || m.quality !== 'lite'))) reason = 'missing/duplicate/incompatible WDDM sample identity';
    else if (!Array.isArray(m.adapters) || !m.adapters.length ||
      new Set(m.adapters.map(a => a?.Name)).size !== m.adapters.length ||
      m.adapters.some(a => !object(a) || typeof a.Name !== 'string' || !a.Name.trim() ||
        ['DedicatedUsage', 'SharedUsage', 'TotalCommitted'].some(key => !finite(a[key]))) ||
      ['dedicatedBytes', 'sharedBytes', 'committedBytes'].some(key => m[key] != null && !finite(m[key]))) reason = 'invalid WDDM adapter allocation measurements';
    if (reason) { exclusions.push({index, reason, identity: identities[index],
      error: typeof m?.error === 'string' ? m.error : null}); continue; }
    valid.push({at: m.at, slot: m.slot, quality: m.quality, phase: m.phase, gpuProcessId: m.gpuProcessId,
      ...Object.fromEntries(['dedicatedBytes', 'sharedBytes', 'committedBytes'].filter(key => m[key] != null).map(key => [key, m[key]])),
      adapters: m.adapters.map(a => Object.fromEntries(['Name', 'DedicatedUsage', 'SharedUsage', 'TotalCommitted'].map(key => [key, a[key]])))});
    const primary = [...m.adapters].sort((a, b) => b.TotalCommitted - a.TotalCommitted)[0];
    const key = `${m.slot}/${m.quality}/${m.phase}`;
    const group = groups.get(key) ?? {slot: m.slot, quality: m.quality, phase: m.phase, n: 0,
      maxDedicatedBytes: primary.DedicatedUsage, maxSharedBytes: primary.SharedUsage, maxCommittedBytes: primary.TotalCommitted};
    group.n++;
    group.maxDedicatedBytes = Math.max(group.maxDedicatedBytes, primary.DedicatedUsage);
    group.maxSharedBytes = Math.max(group.maxSharedBytes, primary.SharedUsage);
    group.maxCommittedBytes = Math.max(group.maxCommittedBytes, primary.TotalCommitted);
    groups.set(key, group);
  }
  if (!valid.length) return missing('All WDDM samples excluded', exclusions);
  return {status: 'OBSERVED', binding: 'UNBOUND', source, method, reason: 'Current WDDM samples emit process/time identity, not sourceHashes.',
    groups: [...groups.values()], samples: valid, exclusions};
}

/** Pure, deterministic report construction. No filesystem, clock or processes. */
export function buildD13Report({runs, currentHashes, expectedViews, validationEvidence = {}}) {
  const views = manifest(expectedViews), current = canonicalHashes(currentHashes);
  if (!current) throw Error('currentHashes must contain current SHA-256 key/value identities');
  if (!Array.isArray(runs) || !object(validationEvidence)) throw Error('runs must be an array and validationEvidence an object');
  const nameCounts = new Map(); for (const run of runs) nameCounts.set(run?.name, (nameCounts.get(run?.name) || 0) + 1);
  const duplicates = new Set([...nameCounts].filter(([, count]) => count > 1).map(([name]) => name));
  const normalized = runs.map(run => normalizeRun(run, duplicates, views, current));
  // All main repeats of a quality share a schema, and a GPU slot must name one
  // renderer. Conflicts remain visible; none of their rows fills the matrix.
  for (const slot of slots) {
    const main = normalized.filter(r => r.slot === slot && ['core', 'extra'].includes(r.kind));
    if (new Set(main.map(r => r.gpu).filter(Boolean)).size > 1) for (const r of main) r.issues.push('incompatible GPU identities within slot');
    for (const quality of Object.keys(tiers)) {
      const group = main.filter(r => r.quality === quality);
      if (new Set(group.map(r => r.schema)).size > 1) for (const r of group) r.issues.push('incompatible capture schemas within before/after quality');
    }
  }
  for (const r of normalized) r.accepted = r.issues.length === 0;
  const observed = normalized.filter(r => r.accepted), acceptedNames = new Set(observed.map(r => r.name));
  const expectedRuns = slots.flatMap(slot => Object.keys(tiers).flatMap(quality => ['', 'Extra'].flatMap(suite =>
    phases.map(phase => `${slot}-${quality}-${suite ? phase.replace(/(before|after)/, '$1Extra') : phase}`))));
  const missingRuns = expectedRuns.filter(name => !acceptedNames.has(name));
  const sourceKeys = runs.map(r => canonicalHashes(r?.sourceHashes));
  const sourceUniform = sourceKeys.length > 0 && sourceKeys.every(Boolean) && new Set(sourceKeys).size === 1;
  const sourceMatchesCheckout = sourceUniform && sourceKeys[0] === current;
  const completeMatrix = missingRuns.length === 0 && sourceUniform && sourceMatchesCheckout;
  const pairs = makePairs(normalized, views), street = pairs.filter(p => p.tier === 1 && views.extra.includes(p.view));
  const gate = {completeMatrix, sourceUniform, sourceMatchesCheckout,
    streetGoal: completeMatrix && street.length === slots.length * views.extra.length && street.every(p => p.callsPct !== null && p.callsPct <= -25 && p.trianglesPct !== null && p.trianglesPct <= -30),
    noCallRegressions: completeMatrix && pairs.every(p => p.callsPct !== null && p.callsPct <= 0),
    targets: {callsReductionPct: 25, trianglesReductionPct: 30}, horizonCoverage: false, accepted: false};
  const validation = {
    unitTests: parseLog(validationEvidence.unitTests, 'unit TAP', {passed: null, failed: null, records: null}, parseUnit),
    waterBfs: parseLog(validationEvidence.waterBfs, 'water BFS', {reachable: null, expected: null}, parseWater),
    tour: parseLog(validationEvidence.tour, 'tour', {reportedImages: null, observedImages: null}, parseTour),
    diagFull: parseLog(validationEvidence.diagFull, 'full diagnostic', {}, text => parseDiag(text, 3)),
    diagLite: parseLog(validationEvidence.diagLite, 'lite diagnostic', {}, text => parseDiag(text, 1)),
    visualReview: unmeasured('No manual review record is emitted by the current producer; images, file counts and fixtures do not establish human review.'),
    queryProbe: queryEvidence(validationEvidence.queryProbe),
    queryProbes: Object.fromEntries(slots.map(slot => [slot, queryEvidence(validationEvidence.queryProbes?.[slot])])),
  };
  const wddm = memoryEvidence(validationEvidence.memorySamples, validationEvidence.memorySource);
  const errors = normalized.flatMap(r => r.issues.map(reason => ({run: r.name, reason})));
  for (const key of ['unitTests', 'waterBfs', 'tour', 'diagFull', 'diagLite', 'queryProbe']) {
    if (validationEvidence[key] != null && validation[key].status === 'UNMEASURED') errors.push({evidence: key, reason: validation[key].reason});
  }
  for (const slot of slots) if (validationEvidence.queryProbes?.[slot] != null && validation.queryProbes[slot].status === 'UNMEASURED') {
    errors.push({evidence: `queryProbes.${slot}`, reason: validation.queryProbes[slot].reason});
  }
  errors.push(...wddm.exclusions.map(e => ({evidence: 'memorySamples', ...e})));
  const rowsOf = kind => observed.filter(r => r.kind === kind).reduce((n, r) => n + r.rows.length, 0);
  const allRows = observed.flatMap(r => r.rows), mainRows = rowsOf('core') + rowsOf('extra');
  const counts = {acceptedRuns: observed.length, excludedRuns: normalized.length - observed.length,
    uniqueRunViews: allRows.length, uniqueViews: new Set(allRows.map(r => r.view.id)).size,
    mainRows, horizonRows: rowsOf('horizon') || null, memoryRows: rowsOf('memory') || null,
    expectedMainRows: slots.length * Object.keys(tiers).length * phases.length * (views.core.length + views.extra.length)};
  const summary = {gate, counts, expectedViews: views, currentHashes: Object.fromEntries(JSON.parse(current)),
    validation, wddm, runs: normalized, pairs, missingRuns, errors,
    exclusions: normalized.filter(r => !r.accepted).map(({name, issues, missingViews, unexpectedViews, duplicateViews}) =>
      ({name, issues, missingViews, unexpectedViews, duplicateViews})),
    timing: {status: pairs.some(p => [p.mainPass.cpu, p.mainPass.gpu, p.fullPipeline.cpu, p.fullPipeline.gpu].some(m => m.status === 'EXPLORATORY')) ? 'EXPLORATORY' : 'INCOMPARABLE',
      reason: 'Individual before1/after1/before2/after2 captures and before-repeat ranges are retained; missing/incompatible timings stay null, with no stable p95 or timing-improvement PASS.'}};
  return {summary, csv: renderCsv(observed), markdown: renderMarkdown(summary), memory: {wddm, samples: wddm.samples}};
}

const csvCell = value => value == null ? '' : /[",\n\r]/.test(String(value)) ? `"${String(value).replaceAll('"', '""')}"` : String(value);
function renderCsv(runs) {
  const lines = ['GPU,TIER,phase,schema,view,calls,triangles,cpu_submit_p50_ms,gpu_main_p50_ms,geometry_estimate_MiB,texture_estimate_MiB,errors,full_cpu_submit_p50_ms,full_gpu_p50_ms,full_calls,full_triangles,run'];
  for (const r of runs) for (const row of r.rows) lines.push([r.gpu, r.tier, r.phase, r.schema, row.view.id, row.calls, row.triangles,
    row.cpuSubmitMs?.p50, row.gpuMs?.p50, row.geometryBytesEstimate == null ? null : row.geometryBytesEstimate / 1048576,
    row.textureBytesEstimate == null ? null : row.textureBytesEstimate / 1048576, r.errors.length,
    r.schema === 4 ? row.fullPipeline?.cpuSubmitMs?.p50 : null, r.schema === 4 ? row.fullPipeline?.gpuMs?.p50 : null,
    r.schema === 4 ? row.fullPipeline?.calls?.p50 : null, r.schema === 4 ? row.fullPipeline?.triangles?.p50 : null, r.name].map(csvCell).join(','));
  return lines.join('\n') + '\n';
}
const mdCell = value => value == null ? 'UNMEASURED' : String(value).replaceAll('|', '\\|').replace(/[\r\n]/g, ' ');
const fmt = value => value == null ? 'INCOMPARABLE' : Number(value).toFixed(2);
function renderMarkdown(s) {
  let md = '# D13 — observed evidence and limits\n\nD13 accepted=false. The experiments remain off by default; this report makes no release or visual acceptance claim.\n\n';
  md += `Accepted unique run/view records: ${s.counts.uniqueRunViews}; main matrix: ${s.counts.mainRows}; horizon: ${s.counts.horizonRows ?? 'UNMEASURED (missing accepted horizon evidence)'}; memory spot-check views: ${s.counts.memoryRows ?? 'UNMEASURED (missing accepted spot-check evidence)'}. These are records, not verified image counts.\n\n`;
  md += `completeMatrix=${s.gate.completeMatrix}; sourceUniform=${s.gate.sourceUniform}; sourceMatchesCheckout=${s.gate.sourceMatchesCheckout}. accepted=false.\n\n`;
  md += '## Validation evidence\n\n|Input|Status|Result|Source binding|Reason|\n|---|---|---|---|---|\n';
  for (const [name, v] of Object.entries(s.validation).filter(([key]) => key !== 'queryProbes')) {
    const result = name === 'unitTests' ? v.passed == null ? null : `${v.passed} passed / ${v.failed} failed` :
      name === 'waterBfs' ? v.reachable == null ? null : `${v.reachable}/${v.expected} reachable` :
      name === 'tour' ? v.reportedImages == null ? null : `${v.reportedImages} producer-reported images; JS result=${v.passed}` : v.passed;
    md += `|${name}|${v.status}|${mdCell(result)}|${v.binding}; ${mdCell(v.source)}|${mdCell(v.reason)}|\n`;
  }
  for (const [slot, v] of Object.entries(s.validation.queryProbes)) md += `|static query ${slot}|${v.status}|${mdCell(v.passed)}|${v.binding}; ${mdCell(v.source)}|${mdCell(v.reason)}|\n`;
  md += '\n## Run membership\n\n|Run|Accepted|Unique view records|Issues|\n|---|---|---:|---|\n';
  for (const r of s.runs) md += `|${mdCell(r.name)}|${r.accepted}|${new Set(r.rows.map(v => v.view.id)).size}|${mdCell(r.issues.join('; '))}|\n`;
  md += '\n## A/B workload and exploratory timing\n\nCall/triangle targets remain reductions of at least 25%/30% at every declared TIER1 extra street view, with no call regression anywhere. Timing has no improvement PASS. Each record retains its individual p50/p95/n in JSON; eight samples and two repeats do not establish stable p95. Before-repeat ranges below show observed noise. Full pipeline requires matching schema 4 and shadow mode; main pass, full pipeline and estimates stay separate.\n\n';
  md += '|GPU/quality|View|Call A → B; delta %|Triangle A → B; delta %|Main CPU A → B ms; before range|Main GPU A → B ms; before range|Full CPU A → B ms; before range|Full GPU A → B ms; before range|\n|---|---|---|---|---|---|---|---|\n';
  const timing = v => `${fmt(v.before)} → ${fmt(v.after)}; ${v.beforeRepeatRange?.map(fmt).join('..') ?? 'INCOMPARABLE'}`;
  for (const p of s.pairs) md += `|${p.slot}/${p.quality}|${p.view}|${fmt(p.callsBefore)} → ${fmt(p.callsAfter)}; ${fmt(p.callsPct)}|${fmt(p.trianglesBefore)} → ${fmt(p.trianglesAfter)}; ${fmt(p.trianglesPct)}|${timing(p.mainPass.cpu)}|${timing(p.mainPass.gpu)}|${timing(p.fullPipeline.cpu)}|${timing(p.fullPipeline.gpu)}|\n`;
  md += '\nGeometry/texture byte estimates in the CSV/JSON are not measured VRAM. They exclude driver and render-target costs. Missing optional measurements remain null with their measurement scope; they are never replaced with zero.\n\n## WDDM allocation samples\n\n';
  md += `${s.wddm.status}: ${s.wddm.reason} ${s.wddm.method}\n\n`;
  if (s.wddm.groups) {
    md += '|GPU|quality|phase|samples|max dedicated bytes|max shared bytes|max committed bytes|\n|---|---|---|---:|---:|---:|---:|\n';
    for (const m of s.wddm.groups) md += `|${m.slot}|${m.quality}|${m.phase}|${m.n}|${m.maxDedicatedBytes}|${m.maxSharedBytes}|${m.maxCommittedBytes}|\n`;
  }
  md += '\n## Exclusions and remaining gates\n\n';
  for (const error of s.errors) md += `- ${mdCell(error.run ?? error.evidence)}: ${mdCell(error.reason)}\n`;
  if (s.missingRuns.length) md += `\nMissing/excluded required runs: ${s.missingRuns.map(mdCell).join(', ')}.\n`;
  md += `\nstreetGoal=${s.gate.streetGoal}; noCallRegressions=${s.gate.noCallRegressions}; horizonCoverage=false; accepted=false. Human visual review, continuous zoom/far content and full-pipeline acceptance remain unmeasured.\n`;
  return md;
}

function readOwned(filename, inputRoot) {
  const relative = path.relative(fs.realpathSync(inputRoot), fs.realpathSync(filename));
  if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) throw Error(`input escapes --input-root: ${filename}`);
  if (fs.statSync(filename).size > 16 * 1024 * 1024) throw Error(`input too large: ${filename}`);
  return fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, '');
}
function cliOptions(args, options) {
  const seen = new Set(), errors = [];
  for (let i = 0; i < args.length; i++) {
    const flag = args[i];
    if (!['--input-root', '--out'].includes(flag) || seen.has(flag) || !args[i + 1] || args[i + 1].startsWith('--')) {
      errors.push(`invalid/missing CLI argument: ${flag}`);
      continue;
    }
    seen.add(flag);
    options[flag === '--out' ? 'out' : 'inputRoot'] = path.resolve(args[++i]);
    if (flag === '--out') options.explicitOut = true;
    else options.explicitInput = true;
  }
  if (errors.length) throw Error(errors.join('; '));
  return options;
}
function runCli(args) {
  const options = {inputRoot: fileURLToPath(new URL('../../../', import.meta.url)),
    out: fileURLToPath(new URL('../../docs/perf/', import.meta.url)), explicitOut: false, explicitInput: false};
  let stage;
  try {
    cliOptions(args, options);
    const inputRoot = options.inputRoot, bundleRuns = path.join(inputRoot, 'd13-results');
    const root = options.explicitInput && !fs.existsSync(bundleRuns) ? inputRoot : bundleRuns;
    const runs = [];
    for (const entry of fs.readdirSync(root, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
      const filename = path.join(root, entry.name, 'measurements.json');
      if (!fs.existsSync(filename)) {
        if (runPattern.test(entry.name)) throw Error(`missing measurements.json for ${entry.name}`);
        continue;
      }
      // Ignore explicitly archived preliminary directories, as the old CLI did.
      if (!runPattern.test(entry.name)) continue;
      const record = JSON.parse(readOwned(filename, inputRoot));
      if (!object(record) || (record.name !== undefined && record.name !== entry.name)) throw Error(`contradictory run name: ${entry.name}`);
      runs.push({...record, name: entry.name});
    }
    if (!runs.length) throw Error('no D13 measurement runs in input root');
    const standard = JSON.parse(fs.readFileSync(new URL('./views_std.json', import.meta.url), 'utf8'));
    const expectedViews = {core: [...standard.map(v => v.id), ...D13_ADDITIONAL_VIEWS.high, ...D13_ADDITIONAL_VIEWS.far],
      extra: [...D13_ADDITIONAL_VIEWS.extra], horizon: [...D13_ADDITIONAL_VIEWS.far]};
    const currentHashes = Object.fromEntries(sourceFiles.map(name => [name,
      createHash('sha256').update(fs.readFileSync(new URL(`../../${name}`, import.meta.url))).digest('hex')]));
    const validationEvidence = {};
    for (const [key, file] of Object.entries({unitTests: 'd13-unit.log', waterBfs: 'd13-waterbfs.log',
      tour: 'd13-tour.log', diagFull: 'd13-diag-full.log', diagLite: 'd13-diag-lite.log'})) {
      const filename = path.join(inputRoot, file);
      if (fs.existsSync(filename)) validationEvidence[key] = {text: readOwned(filename, inputRoot), source: file};
    }
    for (const slot of [null, ...slots]) {
      const file = `d13-query-probe${slot ? '-' + slot : ''}.json`, filename = path.join(inputRoot, file);
      if (!fs.existsSync(filename)) continue;
      const evidence = {record: JSON.parse(readOwned(filename, inputRoot)), source: file};
      if (slot) (validationEvidence.queryProbes ??= {})[slot] = evidence;
      else validationEvidence.queryProbe = evidence;
    }
    const memoryFile = path.join(inputRoot, 'd13-gpu-memory.jsonl');
    if (fs.existsSync(memoryFile)) {
      validationEvidence.memorySamples = readOwned(memoryFile, inputRoot).split(/\r?\n/).filter(line => line.trim()).map(line => JSON.parse(line));
      validationEvidence.memorySource = 'd13-gpu-memory.jsonl';
    }
    const report = buildD13Report({runs, currentHashes, expectedViews, validationEvidence});
    if (report.summary.errors.length) throw Error(report.summary.errors.map(e => `${e.run ?? e.evidence}: ${e.reason}`).join('\n'));
    report.summary.generatedAt = new Date().toISOString();
    fs.mkdirSync(options.out, {recursive: true});
    stage = fs.mkdtempSync(path.join(options.out, '.d13-report-'));
    const outputs = {'d13-summary.json': JSON.stringify(report.summary, null, 2) + '\n', 'd13.csv': report.csv,
      'd13-gpu-memory.json': JSON.stringify(report.memory, null, 2) + '\n', 'CULLING.md': report.markdown};
    for (const [file, text] of Object.entries(outputs)) fs.writeFileSync(path.join(stage, file), text);
    for (const file of filenames) fs.renameSync(path.join(stage, file), path.join(options.out, file));
    if (!options.explicitOut) fs.writeFileSync(new URL('../../../CULLING.md', import.meta.url), report.markdown);
    console.log('runs', report.summary.counts.acceptedRuns, 'rows', report.summary.counts.uniqueRunViews, 'pairs', report.summary.pairs.length);
  } catch (error) {
    // An owned --out cannot retain reports from an earlier successful invocation.
    if (options?.explicitOut) for (const file of filenames) fs.rmSync(path.join(options.out, file), {force: true});
    console.error(`D13 report error: ${error.message}`);
    process.exitCode = 1;
  } finally {
    if (stage) fs.rmSync(stage, {recursive: true, force: true});
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) runCli(process.argv.slice(2));
