import {createJobHost} from '../../../../js/shared/v2/jobs/host.js';

export function timingStats(events) {
  const intervals = events.slice(1).map((e, i) => e.atMs - events[i].atMs);
  const mean = intervals.reduce((n, v) => n + v, 0) / intervals.length;
  return {eventCount: events.length, intervalCount: intervals.length,
    firstAtMs: events[0].atMs, lastAtMs: events.at(-1).atMs,
    minReactionMs: Math.min(...events.map(e => e.reactionMs)),
    minIntervalMs: Math.min(...intervals),
    stddevMs: Math.sqrt(intervals.reduce((n, v) => n + (v - mean) ** 2, 0) / intervals.length)};
}

const clone = value => structuredClone(value);
export const evaluate = (host, plugin, f, events) => host.evaluate({jobId: plugin.id,
  task: f.task, events, elapsedS: Math.max(plugin.minDurationS(f.task), events.at(-1).atMs / 1000),
  afkMs: 0, ctx: f.ctx ?? f.context});

// Select a real input (never telemetry, release or a pointer sample). Preserve
// the task/payload and rederive all dependent reactions after moving that input.
export function reactionControl(plugin, f, tables) {
  const floor = tables.jobs.validation.minReactionMs, host = createJobHost({tables, plugins: [plugin]});
  for (const [index, input] of f.events.entries()) {
    if (!(f.reactionIndices?.includes(index) || f.reactionKinds.includes(input.kind))) continue;
    let events = clone(f.events);
    if (plugin.group === 'transport') events[index].reactionMs = floor;
    else {
      const shift = input.reactionMs - floor;
      if (plugin.id === 'boc_xep' && index === 0) {
        events = events.map((e, i) => ({...e, atMs: i === events.length - 1 ? e.atMs : e.atMs - shift}));
      } else events[index].atMs = input.atMs - input.reactionMs + floor;
      if (events.some((e, i) => e.atMs < 0 || i && e.atMs <= events[i - 1].atMs)) continue;
      try { events = f.retime(events); } catch { continue; }
    }
    if (events[index].reactionMs !== floor) continue;
    if (events.at(-1).atMs < plugin.minDurationS(f.task) * 1000) continue;
    if (evaluate(host, plugin, f, events).valid === true) return {events, index};
  }
  throw Error('NX104 no accepted equality input for ' + plugin.id);
}

export function fastInput(plugin, f, equality, policy) {
  const events = clone(equality.events), e = events[equality.index];
  if (plugin.group === 'transport') e.reactionMs = policy.minReactionMs - 1;
  else e.atMs--;
  return plugin.group === 'transport' ? events : f.retime(events);
}

export function combinedInput(plugin, f, uniform, policy) {
  let index = uniform.findIndex((e, i) => (f.reactionIndices?.includes(i) || f.reactionKinds.includes(e.kind)) &&
    e.reactionMs === policy.minReactionMs);
  if (plugin.group === 'transport') index = uniform.findIndex(e => f.reactionKinds.includes(e.kind));
  if (index < 0) throw Error('NX104 no genuine reaction at the uniform boundary for ' + plugin.id);
  const events = clone(uniform);
  if (plugin.group === 'transport') events[index].reactionMs = policy.minReactionMs - 1;
  else events[index].atMs--;
  return {events: plugin.group === 'transport' ? events : f.retime(events), index};
}

export function variedInput(plugin, f, equality, tables) {
  const host = createJobHost({tables, plugins: [plugin]});
  for (const delta of [13, 7, -7, -13]) {
    const events = clone(equality.events);
    events[equality.index].atMs += delta;
    if (plugin.group === 'transport') events[equality.index].reactionMs += delta;
    try {
      const retimed = f.retime(events);
      if (timingStats(retimed).stddevMs >= tables.jobs.validation.minIntervalStddevMs &&
          evaluate(host, plugin, f, retimed).valid) return retimed;
    } catch { /* Try another small real input displacement. */ }
  }
  throw Error('NX104 no accepted varied human input for ' + plugin.id);
}

// Find an affine event clock inside the unchanged task's envelope. Anchors are
// task-owned; recomputing reaction evidence is NOT changing a cue or payload.
export function uniformInput(plugin, f, policy) {
  if (f.uniformEvents) return clone(f.uniformEvents);
  if (f.affine) return f.retime(f.events.map((e, i) => ({...clone(e), atMs: f.affine.start + i * f.affine.step})));
  const count = f.events.length, anchors = f.events.map(e => e.atMs - e.reactionMs);
  const cap = f.task.maxDurationMs ?? f.task.durationMs ?? f.task.durationS * 1000;
  const room = anchors.slice(0, -1).map((anchor, i) => (cap - anchor - policy.minReactionMs - 1) / (count - 1 - i));
  const step = Math.floor(Math.min(cap / count, ...room));
  if (!(step > 0)) throw Error('NX104 uniform clock has no room: ' + plugin.id);
  const start = Math.ceil(Math.max(policy.minReactionMs, ...anchors.map((anchor, i) => anchor + policy.minReactionMs - i * step),
    plugin.minDurationS(f.task) * 1000 - (count - 1) * step));
  const inputs = f.events.map((e, i) => ({...clone(e), atMs: start + i * step}));
  return f.retime(inputs);
}
