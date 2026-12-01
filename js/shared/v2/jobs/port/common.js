// Shared input evidence and deterministic time. No live services are consulted here.
import { freezeData } from '../../econ.js';
import { PORT_DESIGN } from './design.js';

const frozen = value => freezeData(value);
const fail = code => frozen({ ok: false, code });
const clone = value => structuredClone(value);
const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const finite = n => typeof n === 'number' && Number.isFinite(n);
const exact = (obj, keys) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));
const jsonValue = value => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return finite(value);
  if (!value || typeof value !== 'object' || ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  return Object.values(value).every(jsonValue);
};

export const portRandom = Object.freeze(seed => {
  if (!(finite(seed) && Number.isInteger(seed)) && !(typeof seed === 'string' && seed.length)) throw TypeError('invalid_seed');
  let state = 2166136261;
  for (const c of (typeof seed === 'string' ? 's:' : 'i:') + String(seed)) state = Math.imul(state ^ c.codePointAt(0), 16777619) >>> 0;
  return Object.freeze(() => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
});

function policyFor(design) { return design.tuning.recorder; }
function checkTask(task, tuning = PORT_DESIGN.tuning.tasks) {
  if (!task || !task.controls || !finite(task.durationMs) || task.durationMs <= 0) throw TypeError('invalid_task');
  const { keys = [], axes = [], taps = {}, pointer } = task.controls;
  const names = [...keys, ...axes, ...Object.keys(taps), ...(pointer ? [pointer.c] : [])];
  if (!Array.isArray(keys) || !Array.isArray(axes) || names.length > tuning.maxControls ||
      names.some(c => typeof c !== 'string' || !/^[A-Za-z][A-Za-z0-9_]*$/.test(c) || c.length > tuning.controlMaxChars) || new Set(names).size !== names.length ||
      Object.values(taps).some(ids => !Array.isArray(ids) || ids.some(id => !(typeof id === 'string' && id.length <= tuning.idMaxChars && id.length > 0) && !Number.isSafeInteger(id)))) throw TypeError('invalid_controls');
  if (pointer !== undefined && (!pointer || typeof pointer !== 'object' || !Array.isArray(pointer.bounds) || pointer.bounds.length !== 4 || !pointer.bounds.every(finite) ||
      pointer.bounds[0] >= pointer.bounds[2] || pointer.bounds[1] >= pointer.bounds[3] ||
      typeof pointer.c !== 'string' || (pointer.hold !== undefined && !keys.includes(pointer.hold)))) throw TypeError('invalid_pointer');
}
function newState() { return { keys: new Map(), axes: new Map(), samples: new Map(), pointer: null }; }
function held(state) { return [...state.keys.keys()].map(c => ({ kind: 'ku', payload: { c } })).concat([...state.axes.keys()].map(c => ({ kind: 'ax', payload: { c, v: 0 } }))); }
function schema(event, task, policy) {
  if (!exact(event, ['atMs', 'reactionMs', 'kind', 'payload']) || !finite(event.atMs) || event.atMs < 0 || event.atMs > policy.maxAtMs ||
      !finite(event.reactionMs) || event.reactionMs < 0) return 'invalid_event';
  const p = event.payload, c = task.controls;
  if (event.kind === 'kd' || event.kind === 'ku') return exact(p, ['c']) && (c.keys ?? []).includes(p.c) ? null : 'invalid_control';
  if (event.kind === 'ax') return exact(p, ['c', 'v']) && (c.axes ?? []).includes(p.c) && finite(p.v) && Math.abs(p.v) <= 1 &&
    p.v / policy.axisQuantum === Math.round(p.v / policy.axisQuantum) ? null : 'invalid_axis';
  if (event.kind === 'pt') return exact(p, ['x', 'y']) && c.pointer && finite(p.x) && finite(p.y) &&
    p.x >= c.pointer.bounds[0] && p.y >= c.pointer.bounds[1] && p.x <= c.pointer.bounds[2] && p.y <= c.pointer.bounds[3] ? null : 'invalid_pointer';
  if (event.kind === 'tap') return exact(p, ['c', 'id']) && Object.hasOwn(c.taps ?? {}, p.c) && c.taps[p.c].includes(p.id) ? null : 'invalid_id';
  return 'invalid_kind';
}
function cueAnchor(task, provider, prior, event, control, segmentStartMs) {
  const cues = provider ? provider(frozen({ task, events: frozen([...prior]), atMs: event.atMs, segmentStartMs, control,
    kind: event.kind, payload: event.payload })) : (task.cues ?? []);
  if (!Array.isArray(cues)) throw Error('invalid_cues');
  let anchor = 0;
  for (const cue of cues) {
    if (!cue || !finite(cue.atMs) || cue.atMs < 0 || typeof cue.c !== 'string') throw Error('invalid_cues');
    if (cue.c === control && cue.atMs <= segmentStartMs && (cue.id === undefined || cue.id === event.payload.id)) anchor = Math.max(anchor, cue.atMs);
  }
  return anchor;
}
// A transition is prepared without mutating the state; rejected UI samples have no effect.
function prepare(state, event, task, policy, prior, provider, count) {
  const p = event.payload, k = event.kind, at = event.atMs;
  let anchor, start = at, control = p.c, release = false, sampleKey;
  if (k === 'kd' && state.keys.has(p.c)) return fail('already_down');
  if (k === 'ku') {
    const s = state.keys.get(p.c);
    if (!s) return fail('not_down');
    anchor = s.anchor; release = true;
  }
  if (k === 'ax') {
    const s = state.axes.get(p.c);
    if (!p.v) {
      if (!s) return fail('not_down');
      anchor = s.anchor; release = true;
    } else if (s) { anchor = s.anchor; start = s.start; }
    sampleKey = 'ax:' + p.c;
  }
  if (k === 'pt') {
    control = task.controls.pointer.c; sampleKey = 'pt';
    const h = state.keys.get(task.controls.pointer.hold);
    if (h) {
      start = h.start;
      // Freeze the pointer's own matching cue at the press, including replay-derived cues.
      anchor = h.pointerAnchor;
    }
  }
  if (sampleKey && !release) {
    const last = state.samples.get(sampleKey);
    if (last && same(last.payload, p)) return fail('unchanged');
    const min = count >= policy.throttleAtEvents ? policy.throttledMinMs : policy.sampleMinMs;
    if (last && at - last.atMs < min) return fail('sample_interval');
  }
  if (anchor === undefined) anchor = cueAnchor(task, provider, prior, event, control, start);
  const pointerAnchor = k === 'kd' && task.controls.pointer?.hold === p.c
    ? cueAnchor(task, provider, prior, event, task.controls.pointer.c, start) : undefined;
  return { ok: true, anchor, release, commit() {
    if (k === 'kd') state.keys.set(p.c, { anchor, start: at, pointerAnchor });
    if (k === 'ku') state.keys.delete(p.c);
    if (k === 'ax') { if (p.v) state.axes.set(p.c, { anchor, start }); else state.axes.delete(p.c); }
    if (sampleKey) state.samples.set(sampleKey, event);
  }, heldAfter: held(state).length + (k === 'kd' || (k === 'ax' && p.v && !state.axes.has(p.c)) ? 1 : release ? -1 : 0) };
}
function template(submit) {
  if (!submit || typeof submit !== 'object' || Array.isArray(submit) || Object.hasOwn(submit, 'events')) throw TypeError('invalid_submit');
  try { if (!jsonValue(submit)) throw Error(); return frozen(clone(submit)); } catch { throw TypeError('invalid_submit'); }
}

export const createRecorder = Object.freeze(({ task, submit = {}, cueProvider, design = PORT_DESIGN, onEvent, isCaughtUp = () => true } = {}) => {
  checkTask(task, design.tuning.tasks); task = frozen(clone(task)); submit = template(submit);
  const policy = policyFor(design), events = [], state = newState();
  let incomplete = false, stopped = false;
  if (bytes({ ...submit, events: [] }) > policy.maxSubmitBytes) throw RangeError('submit_budget');
  const record = raw => {
    if (!raw || !finite(raw.atMs) || raw.atMs < 0) return fail('invalid_event');
    const atMs = Math.max(raw.atMs, events.length ? events.at(-1).atMs + 1 : 0);
    let payload;
    try { payload = clone(raw.payload); } catch { return fail('invalid_event'); }
    if (raw.kind === 'ax' && finite(payload?.v)) payload.v = Math.round(Math.max(-1, Math.min(1, payload.v)) / policy.axisQuantum) * policy.axisQuantum;
    // Reject out-of-range raw axes rather than disguising corrupt UI values by clamping.
    if (raw.kind === 'ax' && (!finite(raw.payload?.v) || Math.abs(raw.payload.v) > 1)) return fail('invalid_axis');
    const candidate = frozen({ atMs, reactionMs: 0, kind: raw.kind, payload });
    const code = schema(candidate, task, policy);
    if (code) return fail(code);
    let transition;
    try { transition = prepare(state, candidate, task, policy, events, cueProvider, events.length); }
    catch { return fail('invalid_cues'); }
    if (!transition.ok) return transition;
    if (stopped && !transition.release) return fail('incomplete');
    const event = frozen({ ...candidate, reactionMs: atMs - transition.anchor });
    const count = events.length + 1;
    // Each held control reserves a full maximum-sized event + comma. This also protects
    // long fractional timestamps and UTF-8 metadata. No JSON/header bytes are omitted.
    const bodyBytes = bytes({ ...submit, events: [...events, event] });
    if (atMs + transition.heldAfter > policy.maxAtMs || bytes(event) > policy.maxEventBytes || count + transition.heldAfter > policy.maxEvents ||
        bodyBytes + transition.heldAfter * (policy.maxEventBytes + 1) > policy.maxSubmitBytes) {
      incomplete = stopped = true; return frozen({ ok: false, code: 'overflow', incomplete: true, held: held(state) });
    }
    transition.commit(); events.push(event);
    onEvent?.(event);
    return frozen({ ok: true, event });
  };
  const snapshot = () => frozen({ events: [...events], held: held(state), incomplete, stopped,
    bytes: bytes({ ...submit, events }), reservedBytes: held(state).length * (policy.maxEventBytes + 1) });
  const releaseAll = atMs => {
    const results = held(state).map(input => record({ ...input, atMs }));
    return frozen({ ok: results.every(r => r.ok), events: results.filter(r => r.ok).map(r => r.event) });
  };
  const body = () => incomplete || held(state).length ? fail('incomplete') : !isCaughtUp() ? fail('replay_pending') :
    frozen({ ok: true, body: { ...submit, events: [...events] }, bytes: bytes({ ...submit, events }) });
  return frozen({ record: Object.freeze(record), snapshot: Object.freeze(snapshot), body: Object.freeze(body), releaseAll: Object.freeze(releaseAll) });
});

export const validatePortEvents = Object.freeze((events, task, { cueProvider, submit = {}, expectedTask, design = PORT_DESIGN, requireReleased = true } = {}) => {
  const flags = new Set(), add = code => flags.add(code), policy = policyFor(design);
  try { checkTask(task, design.tuning.tasks); task = frozen(clone(task)); submit = template(submit); } catch { return frozen({ ok: false, valid: false, flags: ['invalid_task'], count: 0, bytes: 0 }); }
  if (expectedTask && Object.entries(expectedTask).some(([k, v]) => !same(task[k], v))) add('task_substitution');
  if (!Array.isArray(events)) return frozen({ ok: false, valid: false, flags: ['invalid_events'], count: 0, bytes: 0 });
  if (events.length > policy.maxEvents) add('event_cap');
  let submitBytes = 0;
  try { if (!jsonValue(events)) throw Error(); submitBytes = bytes({ ...submit, events }); } catch { add('invalid_event'); }
  if (submitBytes > policy.maxSubmitBytes) add('submit_budget');
  const state = newState(), prior = [];
  let prev = -1;
  for (let i = 0; i < events.length; i++) {
    const e = events[i], code = schema(e, task, policy);
    if (code) { add(code); continue; }
    if (e.atMs <= prev) add('event_order');
    prev = e.atMs;
    if (bytes(e) > policy.maxEventBytes) add('event_bytes');
    let t;
    try { t = prepare(state, e, task, policy, prior, cueProvider, i); } catch { add('invalid_cues'); continue; }
    if (!t.ok) { add(t.code); continue; }
    if (Math.abs(e.reactionMs - (e.atMs - t.anchor)) > policy.reactionToleranceMs) add('reaction_forged');
    t.commit(); prior.push(frozen(clone(e)));
  }
  if (requireReleased && held(state).length) add('incomplete');
  return frozen({ ok: flags.size === 0, valid: flags.size === 0, flags: [...flags], count: events.length, bytes: submitBytes });
});

export const fixedStep = Object.freeze(({ initialState, step, applyInput = state => state, design = PORT_DESIGN } = {}) => {
  if (typeof step !== 'function') throw TypeError('step_required');
  const { stepSeconds: h, maxBacklogSeconds, maxSubsteps } = design.tuning.simulation;
  let state = frozen(clone(initialState)), tick = 0, targetMs = 0, queue = [], lastQueued = -1, consumed = 0;
  const enqueue = events => {
    if (!Array.isArray(events) || events.some((e, i) => !finite(e.atMs) || e.atMs < tick * h * 1000 || e.atMs <= (i ? events[i - 1].atMs : lastQueued))) throw RangeError('input_order');
    if (events.length) { queue.push(...events.map(e => frozen(clone(e)))); lastQueued = events.at(-1).atMs; }
  };
  const snapshot = () => frozen({ state, tick, atMs: tick * h * 1000, targetMs, queued: queue.length, consumed,
    backlogSeconds: Math.min(maxBacklogSeconds, Math.max(0, (targetMs - tick * h * 1000) / 1000)),
    caughtUp: (tick + 1) * h * 1000 > targetMs + 1e-7 });
  const pump = () => {
    let n = 0;
    while (n < maxSubsteps && (tick + 1) * h * 1000 <= targetMs + 1e-7) {
      const endMs = (tick + 1) * h * 1000;
      // Half-open intervals [tick*h,(tick+1)*h): equality belongs to the NEXT tick.
      while (queue.length && queue[0].atMs < endMs) { state = frozen(applyInput(state, queue.shift())); consumed++; }
      state = frozen(step(state, h, tick)); tick++; n++;
    }
    return frozen({ ...snapshot(), substeps: n });
  };
  const advance = (dtSeconds, events = []) => {
    enqueue(events);
    if (finite(dtSeconds) && dtSeconds > 0 && finite(targetMs + dtSeconds * 1000)) targetMs += dtSeconds * 1000;
    return pump();
  };
  const drainTo = (atMs, events = []) => {
    if (!finite(atMs) || atMs < targetMs) throw RangeError('timeline_order');
    enqueue(events); targetMs = atMs; return pump();
  };
  return frozen({ advance: Object.freeze(advance), drainTo: Object.freeze(drainTo), enqueue: Object.freeze(enqueue), snapshot: Object.freeze(snapshot) });
});

function matches(rule, metrics) {
  return Object.entries(rule.max).every(([k, v]) => finite(metrics[k]) && Math.abs(metrics[k]) <= v) &&
    Object.entries(rule.min).every(([k, v]) => finite(metrics[k]) && metrics[k] >= v) &&
    Object.entries(rule.is).every(([k, v]) => metrics[k] === v);
}
export const gradeBeat = Object.freeze((jobId, beatId, metrics = {}, { design = PORT_DESIGN } = {}) => {
  const b = design.tuning.beats[jobId]?.[beatId];
  if (!b) return fail('unknown_beat');
  if (!metrics || Object.values(metrics).some(v => typeof v === 'number' && !finite(v))) return fail('invalid_metrics');
  if (metrics.complete === false) return frozen({ ok: true, beat: beatId, grade: 'miss', value: 0.8, weight: b.weight, complete: false });
  let grade = b.completionOnly ? 'good' : b.failureGrade ?? 'miss';
  for (const band of ['perfect', 'good', 'ok']) if (b.bands?.[band] && matches(b.bands[band], metrics)) { grade = band; break; }
  return frozen({ ok: true, beat: beatId, grade, value: design.tuning.scoring.grades[grade], weight: b.weight, complete: true });
});

export const qualityFromBeats = Object.freeze((beats, { jobId, required = [], design = PORT_DESIGN } = {}) => {
  const flags = new Set(), seen = new Set(); let sum = 0, weight = 0;
  if (!Array.isArray(beats)) return frozen({ quality: 0.8, valid: false, flags: ['invalid_beats'] });
  for (const b of beats) {
    if (!b || typeof b.id !== 'string' || seen.has(b.id)) { flags.add('duplicate_operation'); continue; }
    seen.add(b.id);
    const rule = design.tuning.beats[jobId]?.[b.beat], value = design.tuning.scoring.grades[b.grade];
    if (!rule || !finite(value) || (b.grade === 'ok' && !rule.bands?.ok)) { flags.add('invalid_beat'); continue; }
    if (b.complete === false) { flags.add('incomplete'); continue; }
    sum += rule.weight * value; weight += rule.weight;
  }
  if (required.some(id => !seen.has(id))) flags.add('incomplete');
  // A role containing completion-only operations has no pace/animation grade.
  return frozen({ quality: weight ? sum / weight : 1, valid: flags.size === 0 && beats.length > 0, flags: beats.length ? [...flags] : ['incomplete'] });
});
