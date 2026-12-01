import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { SERVICE_DESIGN } from './design.js';
import { serviceRandom, gradeBeat, beatQuality, checkStimulus } from './common.js';

// Proposed training cards: D5 supplies vocabulary/rank sets, not a repair manual.
// The source gap and these game-only associations are retained in every task.
const CARDS = freezeData({
  hoc_viec: [{ part: 'sam_lop', symptoms: [4], work: 'patch_pump', access: 'ma_phanh' }],
  tho: [
    { part: 'bugi', symptoms: [2], work: 'engine', access: 'loc_gio' },
    { part: 'bo_che_hoa_khi', symptoms: [1, 2], work: 'engine', access: 'loc_gio' },
    { part: 'xich_nhong', symptoms: [3], work: 'engine', access: 'dai_cam' },
    { part: 'ma_phanh', symptoms: [6], work: 'engine', access: 'dai_cam' },
  ],
  tho_ca: [
    { part: 'ac_quy_oto', symptoms: [2, 5], work: 'car_truck', access: 'dai_cam' },
    { part: 'ma_phanh_oto', symptoms: [6], work: 'car_truck', access: 'dai_cam' },
    { part: 'day_curoa', symptoms: [3], work: 'car_truck', access: 'dai_cam' },
  ],
});
const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const actions = ['diagnose', 'remove', 'patch', 'pump', 'replace', 'assemble', 'torque', 'test_engine'];
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const finite = (...values) => values.every(Number.isFinite);
const positive = x => Number.isFinite(x) && x > 0;
const bandsValid = bands => ['perfect', 'good'].every(grade => Array.isArray(bands?.[grade]?.predicates) && bands[grade].predicates.length && bands[grade].predicates.every(p =>
  p && typeof p.metric === 'string' && (p.op === 'truthy' || ['eq', 'abs_lte', 'gte', 'lte'].includes(p.op) && Number.isFinite(p.value) && p.value >= 0)));
function ordinary(t) {
  try {
    return t.version === 1 && t.kind === 'service_task' && t.jobId === 'sua_xe' && ranks.includes(t.rank) && t.activeRank === (t.rank === 'chu' ? 'tho_ca' : t.rank) && t.role === 'tho_sua' &&
      Array.isArray(t.parts) && t.parts.length >= 3 && new Set(t.parts).size === t.parts.length && t.parts.every(p => typeof p === 'string') && t.parts.includes(t.fault.partId) &&
      Array.isArray(t.symptoms) && t.symptoms.length > 0 && t.symptoms.every(s => typeof s === 'string') &&
      finite(t.minimumDurationMs, t.durationMs, t.maxDurationMs, t.stimulusToleranceMs) && positive(t.minimumDurationMs) && t.minimumDurationMs <= t.durationMs && t.durationMs <= t.maxDurationMs && t.stimulusToleranceMs >= 0 && positive(t.retryDelayMs) &&
      Number.isFinite(t.torque.startDeg) && positive(t.torque.rotationDeg) && positive(t.torque.rotationMs) && positive(t.torque.arcWidthDeg) && t.torque.arcWidthDeg < t.torque.rotationDeg &&
      Array.isArray(t.steps) && t.steps.length > 3 && new Set(t.steps.map(s => s.id)).size === t.steps.length &&
      t.steps[0].action === 'diagnose' && t.steps.at(-1).action === 'test_engine' && t.steps.at(-1).targetAtMs === t.durationMs &&
      t.steps.every((s, i) => typeof s.id === 'string' && actions.includes(s.action) && t.parts.includes(s.partId) && finite(s.scheduledMs, s.targetAtMs) && s.scheduledMs >= 0 && s.targetAtMs > s.scheduledMs && s.targetAtMs <= t.durationMs && (!i || s.scheduledMs > t.steps[i - 1].targetAtMs + t.torque.rotationMs) && (s.action !== 'torque' || finite(s.arcCenterDeg) && s.arcCenterDeg >= t.torque.arcWidthDeg / 2 && s.arcCenterDeg <= t.torque.rotationDeg - t.torque.arcWidthDeg / 2)) &&
      ['diagnose', 'torque', 'order'].every(k => positive(t.weights[k])) && ['diagnose', 'torque'].every(k => bandsValid(t.tolerances[k])) &&
      exact(t.grades, Object.keys(SERVICE_DESIGN.scoring.grades)) && Object.values(t.grades).every(Number.isFinite) &&
      ['maxEvents', 'eventBytes', 'maxBytes'].every(k => Number.isSafeInteger(t.logLimits[k]) && t.logLimits[k] > 0) && t.logLimits.eventBytes <= SERVICE_DESIGN.logEventBytes && positive(t.validation.minReactionMs);
  } catch { return false; }
}

const makeTask = ruleFunction((seed, rank, ctx = {}) => {
  if (!ranks.includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object' || (ctx.role !== undefined && ctx.role !== 'tho_sua')) return ruleError('invalid_role');
  const design = ctx.design ?? SERVICE_DESIGN, row = design.rows?.find(r => r.id === 'sua_xe'), random = serviceRandom(seed);
  if (!row || !design.mechanicFaults?.parts?.length) return ruleError('invalid_design');
  const activeRank = rank === 'chu' ? 'tho_ca' : rank, cards = CARDS[activeRank], card = cards[Math.floor(random() * cards.length)];
  const partId = card.part, parts = [...design.mechanicFaults.parts];
  const removed = [card.access, partId];
  const sequence = [
    { action: 'diagnose', partId },
    ...removed.map(partId => ({ action: 'remove', partId })),
    { action: activeRank === 'hoc_viec' ? 'patch' : 'replace', partId },
    ...(activeRank === 'hoc_viec' ? [{ action: 'pump', partId }] : []),
    ...removed.slice().reverse().map(partId => ({ action: 'assemble', partId })),
    { action: 'torque', partId }, { action: 'test_engine', partId },
  ];
  const minimumDurationMs = row.shiftMinutes[0] * 60000, maxDurationMs = row.shiftMinutes[1] * 60000;
  const cueLeadMs = 700, retryDelayMs = 180, durationMs = minimumDurationMs + cueLeadMs;
  const torque = structuredClone(design.parameters.torque);
  const steps = sequence.map((s, i) => {
    const targetAtMs = i === sequence.length - 1 ? durationMs : 1500 + i * (minimumDurationMs - 4000) / (sequence.length - 1) + Math.floor(random() * 350);
    return { ...s, id: 'repair_' + i, scheduledMs: targetAtMs - cueLeadMs, targetAtMs,
      ...(s.action === 'torque' ? { arcCenterDeg: torque.arcWidthDeg / 2 + Math.floor(random() * (torque.rotationDeg - torque.arcWidthDeg)) } : {}) };
  });
  const maxEvents = steps.length * 8;
  const task = { version: 1, kind: 'service_task', jobId: 'sua_xe', seed, rank, activeRank, role: 'tho_sua', work: card.work,
    vehicle: activeRank === 'tho_ca' ? (random() < .5 ? 'car' : 'truck') : 'motorbike', parts, fault: { partId },
    symptoms: card.symptoms.map(i => design.mechanicFaults.symptomLabels[i]), steps, stimuli: steps,
    torque, tolerances: Object.fromEntries(row.beats.map(b => [b.id, structuredClone(b.tolerances)])), weights: Object.fromEntries(row.beats.map(b => [b.id, b.weight])),
    minimumDurationMs, maxDurationMs, durationMs, cueLeadMs, retryDelayMs, stimulusToleranceMs: design.stimulusToleranceMs,
    validation: structuredClone(design.validation), grades: structuredClone(design.scoring.grades), frame: structuredClone(design.frame),
    props: row.props.map(id => ({ id, ...structuredClone(design.props[id]) })), cameraPreset: row.camera.default,
    proposal: { source: 'D5 sua_xe rank vocabulary; G6a missingMapping', faultOrderMapping: true, cueLeadMs, retryDelayMs, orderGrade: 'correct chain inherits weaker repair beat; any wrong order soft_fail' },
    logLimits: { maxEvents, eventBytes: design.logEventBytes, maxBytes: maxEvents * (design.logEventBytes + 1) + 1, authorityTotalsPendingG2: true } };
  return ordinary(task) ? freezeData(task) : ruleError('invalid_design');
});

const score = Object.freeze((events, task) => {
  const invalid = code => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags: [code] });
  if (!ordinary(task)) return invalid('invalid_task');
  if (!Array.isArray(events) || events.length > task.logLimits.maxEvents) return invalid('invalid_events');
  const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
  try { if (bytes(events) > task.logLimits.maxBytes) return invalid('log_limit'); } catch { return invalid('invalid_events'); }
  let previous = -1, stepIndex = 0, completed = false, holding = null, failedOrder = false, diagnosisAttempts = 0;
  let diagnosisGrade = 'miss', torqueGrade = 'miss';
  const guessed = new Set(), completedSteps = new Set(), completedActions = new Set(), flags = [];
  for (const event of events) {
    if (!exact(event, ['atMs', 'reactionMs', 'kind', 'payload']) || !finite(event.atMs, event.reactionMs) || event.atMs < 0 || event.reactionMs < 0 || event.atMs <= previous || event.atMs > task.maxDurationMs) return invalid('invalid_envelope');
    try { if (bytes(event) > task.logLimits.eventBytes) return invalid('event_limit'); } catch { return invalid('invalid_envelope'); }
    if (completed) return invalid('completed_step');
    const step = task.steps[stepIndex];
    if (!exact(event.payload, ['stepId', 'partId']) || !task.parts.includes(event.payload.partId) || !task.steps.some(s => s.id === event.payload.stepId)) return invalid('invalid_action');
    if (completedSteps.has(event.payload.stepId)) return invalid('duplicate_step');
    if (completedActions.has(event.kind + ':' + event.payload.partId)) return invalid('duplicate_operation');
    const cueMs = event.kind === 'release' && holding ? holding.cueMs : Math.max(step.scheduledMs, previous < 0 ? 0 : previous + task.retryDelayMs);
    if (!checkStimulus(event, { scheduledMs: cueMs }, task.stimulusToleranceMs).ok) return invalid('stimulus_mismatch');
    if (event.atMs < cueMs) return invalid('early_action');
    previous = event.atMs;
    const rightStep = event.payload.stepId === step.id && event.payload.partId === step.partId;
    if (holding && event.kind !== 'release') return invalid('unpaired_hold');
    if (step.action === 'diagnose' && event.kind === 'diagnose') {
      if (event.payload.stepId !== step.id || guessed.has(event.payload.partId)) return invalid('duplicate_diagnosis');
      guessed.add(event.payload.partId); diagnosisAttempts++;
      if (!rightStep) continue;
      diagnosisGrade = gradeBeat({ attempt: diagnosisAttempts, rightPart: true }, task.tolerances.diagnose);
    } else if (event.kind === 'press' && step.action === 'torque' && rightStep) {
      if (holding) return invalid('duplicate_press');
      holding = { atMs: event.atMs, cueMs, stepId: step.id }; continue;
    } else if (event.kind === 'release') {
      if (!holding || !rightStep || holding.stepId !== step.id) return invalid('unpaired_hold');
      const holdMs = event.atMs - holding.atMs;
      if (!positive(holdMs)) return invalid('invalid_hold');
      const torqueErrorDeg = Math.round((task.torque.startDeg + task.torque.rotationDeg * holdMs / task.torque.rotationMs - step.arcCenterDeg) * 1e9) / 1e9;
      torqueGrade = gradeBeat({ torqueErrorDeg, insideArc: Math.abs(torqueErrorDeg) <= task.torque.arcWidthDeg / 2 }, task.tolerances.torque);
      holding = null;
    } else if (['remove', 'patch', 'pump', 'replace', 'assemble'].includes(event.kind)) {
      if (!['remove', 'patch', 'pump', 'replace', 'assemble'].includes(step.action)) { failedOrder = true; continue; }
      if (!rightStep || event.kind !== step.action) { failedOrder = true; continue; }
    } else if (event.kind === 'test_engine') {
      if (!rightStep || step.action !== 'test_engine' || event.atMs < task.durationMs) return invalid('early_engine_test');
      completed = true;
    } else return invalid('unknown_event');
    completedSteps.add(step.id); completedActions.add(step.action + ':' + step.partId); stepIndex++;
  }
  if (!completed) flags.push('missing_completion');
  if (holding) flags.push('unpaired_hold');
  const orderGrade = failedOrder ? 'soft_fail' : [diagnosisGrade, torqueGrade].includes('miss') ? 'miss' : [diagnosisGrade, torqueGrade].includes('good') ? 'good' : 'perfect';
  const beats = [{ id: 'diagnose', grade: diagnosisGrade, weight: task.weights.diagnose }, { id: 'torque', grade: torqueGrade, weight: task.weights.torque }, { id: 'order', grade: orderGrade, weight: task.weights.order }];
  const quality = beatQuality(beats, task.grades);
  if (!Number.isFinite(quality)) return invalid('invalid_grades');
  return freezeData({ quality, valid: flags.length === 0, flags, beats,
    state: { stepIndex, currentStepId: task.steps[stepIndex]?.id ?? null, completed, holding, diagnosisAttempts, failedOrder, previousAtMs: previous, engine: completed ? (torqueGrade === 'miss' ? 'Lạch cạch' : torqueGrade === 'good' ? 'Rung' : 'Êm') : 'Chưa chạy thử' } });
});

export const mechanicPlugin = definePlugin({ id: 'sua_xe', group: 'service', roles: ['tho_sua'], makeTask, score,
  minDurationS: task => ordinary(task) ? Math.max(task.minimumDurationMs, task.durationMs) / 1000 : 0 });
