// G22 proposals: advisory statistics only. No authority or settlement effects.
import { normalizeLog, logLimits } from '../../../../js/shared/v2/jobs/score_util.js';

export const PLAUSIBILITY_POLICY = Object.freeze({
  floorBandMs: 45, floorShare: .8, minN: 16,
  reactionCvMin: .09, intervalCvMin: .1, skewToleranceS: 5,
  precisionRun: 10, replayTasks: 2, maxRows: 20000,
  maxTimeMs: 86400000, maxReactionMs: 600000,
});
// Existing precision metrics in port, food, transport and service plugins.
// Some plugins derive these on the server; absent metrics give no evidence.
export const PRECISION_KEYS = Object.freeze([
  'errorMs', 'timingErrorMs', 'offsetCm', 'yawDeg', 'offsetM', 'headingDeg',
  'lateralM', 'longitudinalM', 'angleDeg', 'offsetMm', 'speedErrorFraction',
  'accuracyMs', 'relativeWeightError', 'torqueErrorDeg',
]);
const P = PLAUSIBILITY_POLICY, empty = Object.freeze([]);
const safe = fn => Object.freeze((...args) => {
  try { return Object.freeze(fn(...args).map(s => Object.freeze(s))); } catch { return empty; }
});
const signal = (code, value, limit, n) => ({code, value, limit, n});
const stats = xs => {
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return {sd, cv: mean > 0 ? sd / mean : 0};
};
const id = x => typeof x === 'string' && x.length > 0 && x.length <= 160;
export const assessShiftLog = safe(({tables, events, elapsedS} = {}) => {
  const validation = tables?.jobs?.validation;
  if (!validation || !Number.isFinite(validation.minReactionMs) || validation.minReactionMs < 0 ||
      !Number.isFinite(validation.minIntervalStddevMs) || !Number.isSafeInteger(validation.minIntervalsForJitter) ||
      !Number.isFinite(elapsedS) || elapsedS < 0 || elapsedS * 1000 > P.maxTimeMs) return [];
  const log = normalizeLog(events, logLimits(tables.jobs));
  if (!Array.isArray(log) || log.length < 2 || log.some(e => e.atMs > P.maxTimeMs || e.reactionMs > P.maxReactionMs)) return [];
  const out = [], reactions = log.map(e => e.reactionMs), floor = validation.minReactionMs;
  if (reactions.some(r => r < floor)) return [];
  if (reactions.length >= P.minN) {
    const share = reactions.filter(r => r < floor + P.floorBandMs).length / reactions.length;
    if (share >= P.floorShare) out.push(signal('reaction_floor', share, P.floorShare, reactions.length));
    const {cv} = stats(reactions);
    if (cv < P.reactionCvMin) out.push(signal('reaction_flat', cv, P.reactionCvMin, reactions.length));
  }
  const intervals = log.slice(1).map((e, i) => e.atMs - log[i].atMs), {sd, cv} = stats(intervals);
  if (intervals.length >= Math.max(P.minN, validation.minIntervalsForJitter) && sd >= validation.minIntervalStddevMs && cv < P.intervalCvMin)
    out.push(signal('interval_periodic', cv, P.intervalCvMin, intervals.length));
  const skew = log.at(-1).atMs / 1000 - elapsedS;
  if (skew > P.skewToleranceS) out.push(signal('clock_skew', skew, P.skewToleranceS, log.length));
  // normalizeLog validated original bytes, but projects unknown top-level keys.
  // Select only the named numeric metrics from the already validated raw data.
  for (const key of PRECISION_KEYS) {
    const values = events.map(e => e[key] ?? e.payload?.[key]).filter(Number.isFinite);
    if (values.length >= P.minN && values.every(v => v === 0)) { out.push(signal('zero_error', 0, 0, values.length)); break; }
  }
  return out;
});
export const assessShiftHistory = safe(({tables, shifts} = {}) => {
  const max = tables?.economy?.quality?.max;
  if (!Number.isFinite(max) || max <= 0 || !Array.isArray(shifts) || shifts.length > P.maxRows) return [];
  const seen = new Set(), valid = [];
  for (const row of shifts) if (row?.valid === true && id(row.taskId) && !seen.has(row.taskId) && Number.isFinite(row.quality)) { seen.add(row.taskId); valid.push(row); }
  const tail = valid.slice(-P.precisionRun);
  return tail.length === P.precisionRun && tail.every(r => r.quality === max) ? [signal('precision_streak', tail.length, P.precisionRun, tail.length)] : [];
});
export const assessReplays = safe(rows => {
  if (!Array.isArray(rows) || rows.length > P.maxRows) return [];
  const hashes = new Map(), flagged = new Map();
  for (const row of rows) if (id(row?.accountId) && id(row.taskId) && id(row.eventsHash)) {
    if (!hashes.has(row.eventsHash)) hashes.set(row.eventsHash, {tasks: new Set(), accounts: new Set()});
    const h = hashes.get(row.eventsHash); h.tasks.add(row.taskId); h.accounts.add(row.accountId);
  }
  for (const {tasks, accounts} of hashes.values()) if (tasks.size >= P.replayTasks) for (const accountId of accounts) {
    const old = flagged.get(accountId);
    if (!old || old.value < tasks.size) flagged.set(accountId, {accountId, ...signal('replayed_log', tasks.size, P.replayTasks, tasks.size)});
  }
  return [...flagged.values()].sort((a, b) => a.accountId < b.accountId ? -1 : a.accountId > b.accountId ? 1 : 0);
});
