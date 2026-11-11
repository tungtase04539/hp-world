// Feasibility is a coverage result, never an accepted authoritative gap.
// These bounds use only the unchanged task and the adapter's genuine actions.
export function timingFeasibility(plugin, fixture, policy) {
  const {task, events} = fixture;
  if (plugin.id === 'huong_dan') {
    const longestWalkMs = Math.max(...task.stops.map(stop => Math.max(task.tuning.zeroLegMs,
      Math.ceil(Math.hypot(stop.x - stop.from.x, stop.z - stop.from.z) /
        task.tuning.paceMps.normal * 1000))));
    // Every stop requires start, arrival and completion. Optional actions only
    // increase the number of intervals; no action is legal during a walk.
    const minimumIntervals = task.stops.length * 3 - 1;
    const allowedIntervalCounts = Array.from({length: task.logLimits.maxEvents - minimumIntervals},
      (_, i) => minimumIntervals + i);
    // If stddev < s, each interval differs from the mean by < s*sqrt(n).
    // Therefore an interval >= L forces total span > n*(L-s*sqrt(n)).
    const minimumLowJitterSpanMs = Math.min(...allowedIntervalCounts.map(n =>
      n * (longestWalkMs - policy.minIntervalStddevMs * Math.sqrt(n))));
    return {jobId: plugin.id, seed: fixture.seed, scope: 'unchanged ordinary guide task',
      reason: 'movement lower bound exceeds the uniform-clock duration envelope',
      longestWalkMs, minimumIntervals, maximumIntervals: task.logLimits.maxEvents - 1,
      minimumUniformSpanMs: minimumIntervals * longestWalkMs,
      minimumLowJitterSpanMs, maximumSpanMs: task.maxDurationMs,
      provenInfeasible: minimumLowJitterSpanMs > task.maxDurationMs,
      source: 'service/guide.js:118,129-131,144; three mandatory actions per stop'};
  }
  if (plugin.id === 'tra_da') {
    if (events.some(event => ['cancel', 'retry'].includes(event.kind))) {
      throw Error('NX104 tea affine proof requires a log without retry delays');
    }
    const bounds = events.map(event => {
      const cue = task.params.plan.find(step => step.cueId === event.payload.cueId);
      // Relax to 119 for both cases. The contradiction also covers combination.
      return {lower: cue.visibleAtMs + policy.minReactionMs - 1, upper: cue.deadlineMs};
    });
    let lower = {stepMs: -Infinity}, upper = {stepMs: Infinity};
    for (let i = 0; i < bounds.length; i++) for (let j = i + 1; j < bounds.length; j++) {
      const lowerStep = (bounds[j].lower - bounds[i].upper) / (j - i);
      const upperStep = (bounds[j].upper - bounds[i].lower) / (j - i);
      if (lowerStep > lower.stepMs) lower = {i, j, stepMs: lowerStep,
        fromUpperMs: bounds[i].upper, toLowerMs: bounds[j].lower};
      if (upperStep < upper.stepMs) upper = {i, j, stepMs: upperStep,
        fromLowerMs: bounds[i].lower, toUpperMs: bounds[j].upper};
    }
    const n = events.length - 1, slack = pair => policy.minIntervalStddevMs * Math.sqrt(n / (pair.j - pair.i));
    const minimumLowJitterMeanMs = lower.stepMs - slack(lower);
    const maximumLowJitterMeanMs = upper.stepMs + slack(upper);
    return {jobId: plugin.id, seed: fixture.seed, scope: 'unchanged accepted tea action/payload sequence',
      reason: 'cue/deadline bounds require incompatible equal event intervals',
      intervalCount: n, lower, upper, minimumLowJitterMeanMs, maximumLowJitterMeanMs,
      provenInfeasible: minimumLowJitterMeanMs > maximumLowJitterMeanMs,
      source: 'food/tra_da.js:77; cue visibleAtMs and deadlineMs with no retry delays'};
  }
  return null;
}
