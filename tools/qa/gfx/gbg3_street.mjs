// Pure comparison of the original 240-cell, native-clock XB5b hardware matrix.
import { isDeepStrictEqual as same } from 'node:util';
import { buildAAEnvelope, compareAAEnvelope, rgbaMetrics } from './gbg3_envelope.mjs';

const PROFILES = ['T3', 'T2', 'T2M', 'T1', 'T0'];
const TIERS = { T3: 3, T2: 2, T2M: 1, T1: 1, T0: 0 };
const STATIC_PINS = ['expected', 'time', 'date', 'weather', 'wetness', 'renderedWetness', 'camera', 'qualityPin', 'dynamics', 'query', 'imageClock', 'perfStatic', 'clockFrozen'];
const PASSES = ['main', 'shadow', 'post', 'other', 'total'];
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const finite = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const positiveInteger = value => Number.isSafeInteger(value) && value > 0;
const pinText = value => typeof value === 'string' && value.length > 0 && value === value.trim();
const isoTime = value => typeof value === 'string' && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const hardware = value => typeof value === 'string' && value.length > 0 && !/swiftshader|software|llvmpipe|lavapipe|unknown|\bwarp\b|microsoft basic render/i.test(value);
const keyOf = row => `${row.profile}/${row.pose}`;
const goodBudget = rows => Array.isArray(rows) && rows.length > 0 && rows.every(row => ['PASS', 'N/A'].includes(row?.status));

function countTotal(value) {
  if (finite(value)) return value;
  if (!record(value) || !PASSES.every(pass => finite(value[pass])) || !Object.values(value).every(finite)) return null;
  return value.total;
}

function inventory(rows, label, issues) {
  const result = new Map(), counts = new Map(PROFILES.map(profile => [profile, 0]));
  if (!Array.isArray(rows)) { issues.push(`${label}: rows missing`); return result; }
  if (rows.length !== 240) issues.push(`${label}: expected 240 rows, observed ${rows.length}`);
  for (const row of rows) {
    if (!record(row) || !PROFILES.includes(row.profile) || typeof row.pose !== 'string' || !row.pose) {
      issues.push(`${label}: invalid profile/pose key`); continue;
    }
    const key = keyOf(row);
    counts.set(row.profile, counts.get(row.profile) + 1);
    if (result.has(key)) issues.push(`${label}: duplicate key ${key}`);
    else result.set(key, row);
  }
  for (const [profile, count] of counts) if (count !== 48) issues.push(`${label}: ${profile} expected 48 rows, observed ${count}`);
  return result;
}

function plannedRows(plan, issues) {
  const rows = [], seen = new Set();
  if (!record(plan) || !Array.isArray(plan.on) || plan.on.length !== 5) {
    issues.push('BASE[0]: complete five-profile ON plan missing'); return new Map();
  }
  for (const boot of plan.on) {
    if (!record(boot) || !PROFILES.includes(boot.profile) || seen.has(boot.profile) || !Array.isArray(boot.poses)) {
      issues.push('BASE[0]: invalid or duplicate ON plan profile'); continue;
    }
    seen.add(boot.profile);
    if (!record(boot.viewport) || !positiveInteger(boot.viewport.width) || !positiveInteger(boot.viewport.height)) issues.push(`BASE[0]: invalid ${boot.profile} plan viewport`);
    for (const pose of boot.poses) rows.push({ ...pose, profile: boot.profile, pose: pose?.id, viewport: boot.viewport });
  }
  return inventory(rows, 'BASE[0] plan', issues);
}

function sameInventory(expected, observed, label, issues) {
  for (const key of expected.keys()) if (!observed.has(key)) issues.push(`${label}: missing ${key}`);
  for (const key of observed.keys()) if (!expected.has(key)) issues.push(`${label}: unexpected ${key}`);
}

function validatePins(pins, label, issues) {
  if (!record(pins)) { issues.push(`${label}: static pins missing`); return; }
  for (const field of STATIC_PINS) if (!Object.hasOwn(pins, field) || pins[field] === undefined) issues.push(`${label}: static pin ${field} missing`);
  for (const field of ['time', 'wetness', 'renderedWetness']) if (!finite(pins[field])) issues.push(`${label}: static pin ${field} is not finite`);
  if (!record(pins.expected)) issues.push(`${label}: static pin expected missing`);
  if (!record(pins.date) || !finite(pins.date.month) || !finite(pins.date.day)) issues.push(`${label}: static pin date invalid`);
  if (typeof pins.weather !== 'string' || !pins.weather) issues.push(`${label}: static pin weather invalid`);
  if (!record(pins.camera) || !['eye', 'direction'].every(field => Array.isArray(pins.camera[field]) && pins.camera[field].length === 3 && pins.camera[field].every(value => typeof value === 'number' && Number.isFinite(value))) || !finite(pins.camera.fov)) {
    issues.push(`${label}: static pin camera invalid`);
  }
  if (pins.qualityPin?.pinned !== true) issues.push(`${label}: static pin qualityPin is not pinned`);
  if (!record(pins.query)) issues.push(`${label}: static pin query missing`);
  if (pins.dynamics?.traffic !== true || pins.dynamics?.npc !== true || pins.dynamics?.paused !== false || pins.dynamics?.seed !== 314159) issues.push(`${label}: static pin dynamics is not native seeded simulation`);
  for (const field of ['imageClock', 'perfStatic', 'clockFrozen']) if (pins[field] !== false) issues.push(`${label}: static pin ${field} must be false for native timing`);
}

function ownerRecord(summary, pose) {
  const original = summary ? structuredClone(summary) : {};
  const failures = Array.isArray(original.failures) ? [...original.failures] : [];
  if (summary?.status !== 'PASS') failures.push('recorded GPU owner verdict failed or missing');
  if (pose?.status !== 'PASS') failures.push('XB5b count/visibility/submission gate');
  if (summary?.countStatus !== 'PASS' || summary?.costs?.status !== 'PASS' || pose?.costs?.status !== 'PASS') failures.push('recorded count/cost gate failed or missing');
  for (const row of [summary, pose]) if (!Array.isArray(row?.pinFailures) || row.pinFailures.length || row.error) failures.push('recorded pin/error gate failed or missing');
  if (!hardware(pose?.measured?.gpu)) failures.push('hardware GPU missing');
  if (!(pose?.measured?.completed >= 60) || !finite(pose?.measured?.w?.frameP95)) failures.push('60 completed frames and frame time required');
  if (!goodBudget(pose?.world?.rows) || !goodBudget(summary?.budget)) failures.push('world budget failed or unmeasured');
  return { ...original, matrixStatus: summary?.status ?? 'MISSING', poseStatus: pose?.status ?? 'MISSING',
    status: failures.length ? 'FAIL' : 'PASS', failures: [...new Set(failures)],
    budget: structuredClone(summary?.budget ?? pose?.world?.rows ?? null),
    poseError: pose?.error ?? null };
}

function validateRun(capture, label, issues) {
  const matrix = capture?.matrix;
  if (!record(matrix)) issues.push(`${label}: matrix missing`);
  if (matrix?.schema !== 'hp.gbg1.street-gpu/1') issues.push(`${label}: original hardware matrix schema required`);
  if (matrix?.frames !== 60) issues.push(`${label}: frame target must be 60`);
  if (!pinText(matrix?.source)) issues.push(`${label}: source pin missing or invalid`);
  if (!pinText(matrix?.base)) issues.push(`${label}: base origin pin missing or invalid`);
  if (!pinText(matrix?.browserVersion)) issues.push(`${label}: browser version missing or invalid`);
  if (!record(matrix?.plan)) issues.push(`${label}: plan missing`);
  if (matrix?.error) issues.push(`${label}: matrix capture error: ${matrix.error}`);
  if (matrix?.boots !== undefined && !Array.isArray(matrix.boots)) issues.push(`${label}: boot inventory invalid`);
  for (const boot of Array.isArray(matrix?.boots) ? matrix.boots : []) if (boot?.error) issues.push(`${label}: boot ${boot.id} error: ${boot.error}`);
  const expectedAudit = { status: 'PASS', launchAttempts: 1, blockedLaunchAttempts: 0, observedBrowserProcesses: 1, maxConcurrent: 1, allBrowsersClosed: true };
  for (const [field, value] of Object.entries(expectedAudit)) if (matrix?.browserAudit?.[field] !== value) issues.push(`${label}: browser audit ${field} must be ${value}`);
  const audit = matrix?.browserAudit;
  if (audit?.telemetryError) issues.push(`${label}: browser audit telemetry failed`);
  if (!positiveInteger(audit?.ownerPid)) issues.push(`${label}: browser audit ownerPid must be a positive safe integer`);
  for (const field of ['startedAt', 'finishedAt']) if (!isoTime(audit?.[field])) issues.push(`${label}: browser audit ${field} must be a canonical ISO timestamp`);
  if (isoTime(audit?.startedAt) && isoTime(audit?.finishedAt) && Date.parse(audit.finishedAt) < Date.parse(audit.startedAt)) issues.push(`${label}: browser audit finishedAt precedes startedAt`);
  if (!Array.isArray(audit?.processIds) || audit.processIds.length !== 1 || !positiveInteger(audit.processIds[0])) issues.push(`${label}: browser audit processIds must contain one positive safe integer`);
  const auditIdentity = positiveInteger(audit?.ownerPid) && isoTime(audit?.startedAt) && isoTime(audit?.finishedAt) && Array.isArray(audit?.processIds) && audit.processIds.length === 1 && positiveInteger(audit.processIds[0])
    ? JSON.stringify([audit.ownerPid, audit.startedAt, audit.finishedAt, audit.processIds[0]]) : null;
  const summaries = inventory(matrix?.rows, `${label} matrix`, issues), poses = inventory(capture?.poses, `${label} poses`, issues);
  sameInventory(summaries, poses, label, issues);
  for (const [key, pose] of poses) {
    const at = `${label}/${key}`, measured = pose.measured, summary = summaries.get(key);
    if (!Number.isSafeInteger(measured?.completed) || measured.completed < 60) issues.push(`${at}: 60 completed frames required`);
    if (!hardware(measured?.gpu)) issues.push(`${at}: real hardware renderer required`);
    if (measured?.tier !== TIERS[pose.profile]) issues.push(`${at}: renderer tier must match profile`);
    for (const field of ['callsP95', 'trisP95']) if (countTotal(measured?.w?.[field]) === null) issues.push(`${at}: finite nonnegative ${field} required`);
    if (!finite(measured?.w?.frameP95)) issues.push(`${at}: finite nonnegative frameP95 required`);
    for (const [field, value] of [['calls', measured?.w?.callsP95], ['triangles', measured?.w?.trisP95], ['frameP95', measured?.w?.frameP95], ['completed', measured?.completed], ['gpu', measured?.gpu], ['tier', measured?.tier]]) {
      if (!same(summary?.[field], value)) issues.push(`${at}: matrix/raw ${field} mismatch`);
    }
    if (typeof pose.png?.file !== 'string' || !pose.png.file) issues.push(`${at}: PNG artifact missing`);
    validatePins(pose.pins, at, issues);
  }
  return { capture, label, matrix, summaries, poses, auditIdentity };
}

/**
 * Keep owner verdicts independent from A/A numeric eligibility. A complete owner
 * FAIL can supply a numeric observation, but can never become an overall PASS.
 * readImage(capture, pose) returns that pose's decoded RGBA image synchronously.
 */
export function compareHardwareStreet(bases, candidate, readImage) {
  const issues = [], evidenceIssues = [], baseRuns = Array.isArray(bases) ? bases : [];
  const result = { schema: 'hp.gbg3.street-aa/1', comparisonMode: 'real-gpu-aa-envelope', pass: false, issues,
    evidenceIssues, calibration: null, comparisons: [], views: [] };
  if (!Array.isArray(bases) || bases.length < 3) evidenceIssues.push('At least three independent BASE runs required');
  if (typeof readImage !== 'function') evidenceIssues.push('Decoded image reader required');
  const runs = [...baseRuns.map((capture, index) => validateRun(capture, `BASE[${index}]`, evidenceIssues)), validateRun(candidate, 'candidate', evidenceIssues)];
  const reference = runs[0], expected = plannedRows(reference?.matrix?.plan, evidenceIssues);
  const auditIdentities = new Map();
  for (const run of runs) {
    sameInventory(expected, run.summaries, `${run.label} matrix plan`, evidenceIssues);
    sameInventory(expected, run.poses, `${run.label} pose plan`, evidenceIssues);
    if (!same(reference?.matrix?.plan, run.matrix?.plan)) evidenceIssues.push(`${run.label}: capture plan mismatch`);
    if (run !== runs.at(-1) && run.matrix?.source !== reference?.matrix?.source) evidenceIssues.push(`${run.label}: BASE source pin mismatch`);
    if (run !== runs.at(-1) && run.matrix?.source !== run.matrix?.base) evidenceIssues.push(`${run.label}: BASE source must equal pinned base origin`);
    if (run.matrix?.base !== reference?.matrix?.base) evidenceIssues.push(`${run.label}: base origin pin mismatch`);
    if (run.matrix?.browserVersion !== reference?.matrix?.browserVersion) evidenceIssues.push(`${run.label}: browser version mismatch`);
    if (run.auditIdentity) {
      if (auditIdentities.has(run.auditIdentity)) evidenceIssues.push(`${run.label}: cloned browser audit identity also used by ${auditIdentities.get(run.auditIdentity)}`);
      else auditIdentities.set(run.auditIdentity, run.label);
    }
    for (const [key, pose] of run.poses) {
      const first = reference?.poses.get(key), planned = expected.get(key);
      for (const field of STATIC_PINS) if (!same(first?.pins?.[field], pose.pins?.[field])) evidenceIssues.push(`${run.label}/${key}: static pin ${field} mismatch`);
      if (planned?.pins && !same(planned.pins, pose.pins?.expected)) evidenceIssues.push(`${run.label}/${key}: expected pin differs from capture plan`);
      for (const field of ['gpu', 'tier']) if (!same(first?.measured?.[field], pose.measured?.[field])) evidenceIssues.push(`${run.label}/${key}: renderer ${field} mismatch`);
      for (const field of ['planSha256', 'passIds']) {
        const a = first?.sample?.[field], b = pose.sample?.[field];
        if ((a != null || b != null) && !same(a, b)) evidenceIssues.push(`${run.label}/${key}: ${field} mismatch`);
      }
    }
  }
  const keys = expected.size ? [...expected.keys()] : [...(reference?.poses.keys() ?? [])];
  const owners = runs.map(run => new Map(keys.map(key => [key, ownerRecord(run.summaries.get(key), run.poses.get(key))])));
  for (let index = 0; index < runs.length; index++) {
    const failed = [...owners[index].values()].filter(row => row.status !== 'PASS').length;
    if (failed) issues.push(`${runs[index].label}: owner gates FAIL in ${failed}/${keys.length} cells`);
    else if (runs[index].matrix?.status !== 'GO') issues.push(`${runs[index].label}: owner matrix status is ${runs[index].matrix?.status ?? 'MISSING'}`);
  }
  result.views = keys.map(key => {
    const entries = owners.map(rows => rows.get(key)), ownerStatus = entries.every(row => row.status === 'PASS') ? 'PASS' : 'FAIL';
    const pose = expected.get(key) ?? reference?.poses.get(key);
    return { key, profile: pose?.profile, pose: pose?.pose, viewport: pose?.viewport, envelope: null, numericPass: false, ownerStatus,
      owners: { bases: entries.slice(0, -1), candidate: entries.at(-1) }, pass: false };
  });
  if (evidenceIssues.length) { issues.push(...evidenceIssues); return result; }
  const image = (run, pose, key) => {
    const decoded = readImage(run.capture, pose), viewport = expected.get(key)?.viewport;
    if (viewport && (decoded?.width !== viewport.width || decoded?.height !== viewport.height)) throw Error(`${run.label}/${key}: decoded image dimensions differ from plan viewport ${viewport.width}x${viewport.height}`);
    return decoded;
  };
  const measurePair = (a, b) => keys.map(key => {
    const left = a.poses.get(key), right = b.poses.get(key), x = left.measured.w, y = right.measured.w;
    return { key, metrics: { ...rgbaMetrics(image(a, left, key), image(b, right, key)),
      calls: Math.abs(countTotal(x.callsP95) - countTotal(y.callsP95)),
      triangles: Math.abs(countTotal(x.trisP95) - countTotal(y.trisP95)), frameMs: Math.abs(x.frameP95 - y.frameP95) } };
  });
  try {
    result.calibration = buildAAEnvelope(runs.slice(0, -1), measurePair);
    result.comparisons = runs.slice(0, -1).map((run, base) => ({ base, ...compareAAEnvelope(result.calibration, measurePair(run, runs.at(-1))) }));
    const envelopes = new Map(result.calibration.rows.map(row => [row.key, row.envelope]));
    const comparisons = result.comparisons.map(comparison => new Map(comparison.rows.map(row => [row.key, row])));
    for (const view of result.views) {
      view.envelope = envelopes.get(view.key);
      view.numericPass = comparisons.every(rows => rows.get(view.key).pass);
      view.pass = view.numericPass && view.ownerStatus === 'PASS';
    }
    for (const comparison of result.comparisons) if (!comparison.pass) issues.push(`Candidate exceeds A/A envelope in ${comparison.rows.filter(row => !row.pass).length} cells against BASE[${comparison.base}]`);
    result.pass = issues.length === 0 && result.views.length === 240 && result.views.every(view => view.pass);
  } catch (error) {
    evidenceIssues.push(`Numeric evidence invalid: ${error.message}`); issues.push(...evidenceIssues);
    result.calibration = null; result.comparisons = [];
    for (const view of result.views) { view.envelope = null; view.numericPass = false; view.pass = false; }
  }
  return result;
}
