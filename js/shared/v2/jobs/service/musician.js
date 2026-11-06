import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { SERVICE_DESIGN } from './design.js';
import { beatQuality, checkStimulus } from './common.js';
import { makeBeatMap, gradeTap } from './rhythm.js';

const ownKeys = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const timingLimit = (tol, grade) => tol?.[grade]?.predicates?.find(p => p.op === 'abs_lte' && p.metric === 'timingErrorMs')?.value;
const ordinary = t => t?.version === 1 && t.kind === 'service_task' && t.jobId === 'nghe_si' && ['hoc_viec', 'tho'].includes(t.rank) &&
  t.role === 'nhac_cong' && t.rankCap === 'tho' && t.venueKind === 'none' && Number.isInteger(t.lanes) && t.lanes > 0 &&
  t.logLimits && Number.isSafeInteger(t.logLimits.maxEvents) && Number.isFinite(t.logLimits.eventBytes) && t.logLimits.eventBytes > 0 &&
  Array.isArray(t.stimuli) && t.stimuli.length >= 2 && new Set(t.stimuli.map(b => b.id)).size === t.stimuli.length &&
  [t.minimumDurationMs, t.durationMs, t.maxDurationMs, t.stimulusToleranceMs, t.weight, timingLimit(t.tolerances, 'perfect'), timingLimit(t.tolerances, 'good')].every(Number.isFinite) &&
  t.minimumDurationMs > 0 && t.minimumDurationMs <= t.durationMs && t.durationMs <= t.maxDurationMs && t.stimulusToleranceMs >= 0 && t.weight > 0 &&
  timingLimit(t.tolerances, 'perfect') >= 0 && timingLimit(t.tolerances, 'good') >= timingLimit(t.tolerances, 'perfect') &&
  t.completion && [t.completion.scheduledMs, t.completion.targetAtMs].every(Number.isFinite) && t.completion.targetAtMs === t.durationMs && t.completion.scheduledMs < t.durationMs &&
  t.stimuli.every((b, i) => typeof b.id === 'string' && [b.scheduledMs, b.targetAtMs, b.deadlineMs].every(Number.isFinite) && b.scheduledMs >= 0 && b.targetAtMs > b.scheduledMs && b.deadlineMs >= b.targetAtMs && b.deadlineMs < t.maxDurationMs && Number.isInteger(b.lane) && b.lane >= 0 && b.lane < t.lanes && (!i || b.scheduledMs > t.stimuli[i - 1].targetAtMs));

const makeTask = ruleFunction((seed, rank, ctx = {}) => {
  if (!['hoc_viec', 'tho'].includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object' || (ctx.role !== undefined && ctx.role !== 'nhac_cong')) return ruleError('invalid_role');
  const design = ctx.design ?? SERVICE_DESIGN, row = design.rows?.find(r => r.id === 'nghe_si'), look = design.musician;
  if (!row || row.rankCap !== 'tho' || row.venueKind !== 'none' || !look) return ruleError('invalid_design');
  const tolerances = structuredClone(row.beats[0].tolerances), goodMs = timingLimit(tolerances, 'good');
  if (!Number.isFinite(goodMs) || goodMs < 0) return ruleError('invalid_design');
  const minimumDurationMs = row.shiftMinutes[0] * 60 * 1000, maxDurationMs = row.shiftMinutes[1] * 60 * 1000;
  const map = makeBeatMap(seed, { count: look.countByRank[rank], startAtMs: look.firstTargetMs, endAtMs: minimumDurationMs - look.finaleGapMs, cueLeadMs: look.cueLeadMs, lanes: look.lanes, guardMs: look.cueLeadMs + goodMs, spacingRange: look.spacingRange });
  const stimuli = map.map(b => ({ ...b, deadlineMs: b.targetAtMs + look.cueLeadMs, action: 'tap' }));
  const completion = { scheduledMs: map.at(-1).targetAtMs + goodMs, targetAtMs: Math.max(minimumDurationMs, map.at(-1).targetAtMs + goodMs + look.cueLeadMs), action: 'complete' };
  const maxEvents = stimuli.length + 1;
  const task = { version: 1, kind: 'service_task', jobId: 'nghe_si', seed, rank, role: 'nhac_cong', rankCap: row.rankCap, venueKind: row.venueKind, provisional: true,
    minimumDurationMs, maxDurationMs, durationMs: completion.targetAtMs, stimuli, completion, tolerances, weight: row.beats[0].weight, lanes: look.lanes,
    stimulusToleranceMs: design.stimulusToleranceMs, validation: structuredClone(design.validation), grades: structuredClone(design.scoring.grades),
    frame: structuredClone(design.frame), logLimits: { maxEvents, eventBytes: design.logEventBytes, maxBytes: maxEvents * (design.logEventBytes + 1) + 1, authorityTotalsPendingG2: true } };
  return ordinary(task) ? freezeData(task) : ruleError('invalid_design');
});

const score = ruleFunction((events, task) => {
  const invalid = flags => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags });
  if (!ordinary(task)) return invalid(['invalid_task']);
  if (!Array.isArray(events) || !events.length || events.length > task.logLimits.maxEvents) return invalid(['invalid_events']);
  const flags = [], seen = new Map(); let complete = false, previous = -1;
  for (const event of events) {
    if (!ownKeys(event, ['atMs', 'reactionMs', 'kind', 'payload']) || !Number.isFinite(event.atMs) || !Number.isFinite(event.reactionMs) || event.atMs <= previous || event.atMs > task.maxDurationMs || event.reactionMs < 0 || new TextEncoder().encode(JSON.stringify(event)).length > task.logLimits.eventBytes) return invalid(['invalid_envelope']);
    previous = event.atMs;
    if (complete) return invalid(['invalid_chain']);
    if (event.kind === 'tap') {
      if (!ownKeys(event.payload, ['beatId', 'lane'])) return invalid(['invalid_action']);
      const beat = task.stimuli.find(b => b.id === event.payload.beatId);
      if (!beat || seen.has(beat.id) || !Number.isInteger(event.payload.lane) || event.payload.lane < 0 || event.payload.lane >= task.lanes || event.atMs > beat.deadlineMs) return invalid(['invalid_action']);
      const stimulus = checkStimulus(event, beat, task.stimulusToleranceMs);
      if (!stimulus.ok) flags.push(stimulus.code);
      seen.set(beat.id, event.payload.lane === beat.lane ? gradeTap(event.atMs - beat.targetAtMs, task.tolerances) : 'miss');
    } else if (event.kind === 'complete') {
      if (!ownKeys(event.payload, []) || event.atMs < task.durationMs) return invalid(['invalid_completion']);
      const stimulus = checkStimulus(event, task.completion, task.stimulusToleranceMs);
      if (!stimulus.ok) flags.push(stimulus.code);
      complete = true;
    } else return invalid(['unknown_event']);
  }
  if (!complete) flags.push('missing_completion');
  if (!seen.size) flags.push('missing_action');
  const quality = beatQuality(task.stimuli.map(b => ({ grade: seen.get(b.id) ?? 'miss', weight: task.weight })), task.grades);
  if (!Number.isFinite(quality)) return invalid(['invalid_grades']);
  return freezeData({ quality, valid: flags.length === 0, flags: [...new Set(flags)] });
});

export const musicianPlugin = definePlugin({ id: 'nghe_si', group: 'service', roles: ['nhac_cong'], makeTask, score,
  minDurationS: task => ordinary(task) ? Math.max(task.minimumDurationMs, task.durationMs) / 1000 : 0 });
