import { freezeData, ruleFunction, ruleError } from '../../econ.js';
import { SERVICE_DESIGN } from './design.js';

// Opaque seeds: FNV-1a over UTF-8 bytes (replacement encoding for lone surrogates),
// then the identical uint32 LCG used by G0. Numeric seeds are already uint32.
export const serviceRandom = Object.freeze(seed => {
  let state;
  if (typeof seed === 'number' && Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff) state = seed;
  else if (typeof seed === 'string' && seed.length) {
    state = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(seed)) state = Math.imul(state ^ byte, 0x01000193) >>> 0;
  } else throw new TypeError('invalid_service_seed');
  return Object.freeze(() => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  });
});

const matches = (metrics, predicate) => {
  const { op, metric, value, min, max, order } = predicate;
  const actual = metrics?.[metric];
  if (op === 'truthy') return actual === true;
  if (op === 'enum_gte') return Array.isArray(order) && order.includes(value) && order.includes(actual) && order.indexOf(actual) >= order.indexOf(value);
  if (!Number.isFinite(actual)) return false;
  if (op === 'between') return Number.isFinite(min) && Number.isFinite(max) && min <= max && actual >= min && actual <= max;
  if (!Number.isFinite(value)) return false;
  if (op === 'abs_lte') return value >= 0 && Math.abs(actual) <= value;
  if (op === 'lte') return actual <= value;
  if (op === 'gte') return actual >= value;
  if (op === 'eq') return actual === value;
  return false;
};

// An ok band exists only when it is explicitly present in this beat's D5 rules.
export const gradeBeat = Object.freeze((metrics, tolerances) => {
  for (const grade of ['perfect', 'good', 'ok']) {
    const list = tolerances?.[grade]?.predicates;
    if (Array.isArray(list) && list.length && list.every(p => p && matches(metrics, p))) return grade;
  }
  return 'miss';
});

// Pass every scheduled weighted beat, including timed-out misses. Optional beats
// are removed at task construction, never removed according to the player's log.
export const beatQuality = ruleFunction((beats, grades = SERVICE_DESIGN.scoring.grades) => {
  if (!Array.isArray(beats) || !grades || !Number.isFinite(grades.miss)) return ruleError('invalid_beats');
  let weight = 0, sum = 0;
  for (const beat of beats) {
    if (!beat || !Object.hasOwn(grades, beat.grade) || !Number.isFinite(grades[beat.grade]) || !Number.isFinite(beat.weight) || beat.weight <= 0 || (beat.grade === 'ok' && beat.authoredOk !== true)) return ruleError('invalid_grade');
    weight += beat.weight; sum += grades[beat.grade] * beat.weight;
  }
  return weight ? sum / weight : grades.miss;
});

// scheduledMs is the visible ADVANCE cue, targetAtMs is a distinct timing target.
// For interactive cues callers derive the origin from a preceding verified action
// and a task-owned delay; a claimed origin in an event is never accepted here.
export const checkStimulus = Object.freeze((event, stimulus, toleranceMs) => {
  if (!event || !stimulus || !Number.isFinite(event.atMs) || !Number.isFinite(event.reactionMs) || !Number.isFinite(stimulus.scheduledMs) || !Number.isFinite(toleranceMs) || toleranceMs < 0 || stimulus.scheduledMs < 0 || event.reactionMs < 0 || event.atMs < stimulus.scheduledMs || Math.abs(event.reactionMs - (event.atMs - stimulus.scheduledMs)) > toleranceMs) return freezeData({ ok: false, code: 'stimulus_mismatch' });
  return freezeData({ ok: true });
});
