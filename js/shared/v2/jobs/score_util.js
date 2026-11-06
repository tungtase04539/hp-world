import { freezeData, ruleFunction, ruleError } from '../econ.js';

// JSON-only evidence: reject nonfinite values, cycles and excessive nesting.
const canonical = (value, depth = 0) => {
  if (depth > 32) throw Error('event_depth');
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(v => canonical(v, depth + 1)).join(',') + ']';
  if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) throw Error('event_value');
  return '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k], depth + 1)).join(',') + '}';
};
export const logLimits = ruleFunction(jobs => freezeData({maxEvents: jobs?.validation?.maxEvents ?? 2000, maxEventBytes: 256}));

export const normalizeLog = ruleFunction((events, limits = {}) => {
  const max = limits.maxEvents ?? 2000;
  if (!Number.isSafeInteger(max) || max < 1 || !Array.isArray(events) || events.length > max) return ruleError('event_limit');
  const out = [];
  for (const event of events) {
    if (!event || typeof event !== 'object' || Array.isArray(event) || !Number.isFinite(event.atMs) || event.atMs < 0 ||
        !Number.isFinite(event.reactionMs) || event.reactionMs < 0) return ruleError('invalid_event');
    // Size the ORIGINAL evidence, including plugin-specific keys, before projecting.
    if (new TextEncoder().encode(canonical(event)).length > 256) return ruleError('event_bytes');
    if (event.kind !== undefined && typeof event.kind !== 'string') return ruleError('invalid_event');
    out.push({atMs: event.atMs, reactionMs: event.reactionMs,
      ...(event.kind === undefined ? {} : {kind: event.kind}),
      ...(event.payload === undefined ? {} : {payload: structuredClone(event.payload)})});
  }
  out.sort((a, b) => a.atMs - b.atMs);
  if (out.some((e, i) => i && e.atMs <= out[i - 1].atMs)) return ruleError('event_order');
  return freezeData(out);
});

// Stable diagnostic fingerprint, never an authentication or receipt key.
export const eventsHash = ruleFunction(events => {
  const text = canonical(events);
  let a = 2166136261, b = 5381;
  for (let i = 0; i < text.length; i++) { a = Math.imul(a ^ text.charCodeAt(i), 16777619); b = Math.imul(b, 33) ^ text.charCodeAt(i); }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
});
export const within = ruleFunction((value, low, high) => [value, low, high].every(Number.isFinite) && low <= value && value <= high);
export const ratio = ruleFunction((value, total) => Number.isFinite(value) && Number.isFinite(total) && value >= 0 && total > 0 ? Math.min(1, value / total) : 0);
export const meanAbsDev = ruleFunction(values => {
  if (!Array.isArray(values) || !values.length || !values.every(Number.isFinite)) return 0;
  const mean = values.reduce((n, v) => n + v, 0) / values.length;
  return values.reduce((n, v) => n + Math.abs(v - mean), 0) / values.length;
});
export const idleGapMs = ruleFunction((events, elapsedS) => {
  if (!Array.isArray(events) || !Number.isFinite(elapsedS) || elapsedS < 0) return 0;
  let previous = 0, gap = 0;
  for (const event of events) { gap = Math.max(gap, event.atMs - previous); previous = event.atMs; }
  return Math.max(gap, elapsedS * 1000 - previous);
});
