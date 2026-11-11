import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {freezeData} from '../../../../js/shared/v2/econ.js';
import {createJobHost} from '../../../../js/shared/v2/jobs/host.js';
import {logLimits} from '../../../../js/shared/v2/jobs/score_util.js';
import {SERVICE_DESIGN} from '../../../../js/shared/v2/jobs/service/design.js';
import {GUIDE_PROPOSALS} from '../../../../js/shared/v2/jobs/service/guide.js';
import {combinedInput, evaluate, timingStats} from './timing.mjs';

export const SEARCH_SEEDS = Object.freeze([0, 1, 2, 3, 7, 11, 17, 29, 36, 53, 73, 104, 137, 173, 211, 255]);
export const SEARCH_RANKS = Object.freeze(['hoc_viec', 'tho', 'tho_ca', 'chu']);
const verifiedProofs = new WeakSet();

// Work B depends on these state-machine facts. Production changes require a
// new proof review, even if the sampled human controls still happen to pass.
const sourcePins = {
  huong_dan: [['service/guide.js', '410e8c714acd437409e0580fd2e3be0d362a8fd9d199750bb94c6b202b583788']],
  tra_da: [
    ['food/tra_da.js', 'eabee0326a6323815001495110343f5be0a75f6d8ef280ee16d879b53af02b74'],
    ['food/phu_bep.js', '9255ee153aa8045719ea364cab7a328f4f33054c3cc1dabc5292e8a762a54603'],
    ['food/common.js', '7e2a43136005487ca13e456734ca54700f24ae17c9ff5530decc775cd6fb7d2c'],
  ],
};

// Exhaust integer affine clocks for a fixed payload sequence by intersecting
// cue bounds. A genuine input must have reaction == 120; its anchor fixes
// start as a function of step. No random/time-dependent selection.
function affineClock(plugin, f, policy) {
  if (f.events.some(e => e.kind === 'retry')) return {reason: 'stateful_retry_requires_universal_bound'};
  const cap = f.task.maxDurationMs ?? f.task.durationS * 1000;
  const bounds = f.events.map(e => {
    if (plugin.id === 'tra_da') {
      const cue = f.task.params.plan.find(s => s.cueId === e.payload.cueId);
      return {lower: cue.visibleAtMs + policy.minReactionMs, upper: cue.deadlineMs};
    }
    const stop = f.task.stops[e.payload.stop];
    return {lower: e.kind === 'walk_end' ? 0 : Math.max(e.atMs - e.reactionMs + policy.minReactionMs,
      e.kind === 'stop_done' ? stop.done.targetAtMs : 0), upper: cap};
  });
  bounds.at(-1).lower = Math.max(bounds.at(-1).lower, plugin.minDurationS(f.task) * 1000);
  let stepFloor = 1, stepCeiling = cap;
  if (plugin.id === 'huong_dan') stepFloor = Math.max(...f.task.stops.map(s =>
    Math.max(f.task.tuning.zeroLegMs, Math.ceil(Math.hypot(s.x - s.from.x, s.z - s.from.z) /
      f.task.tuning.paceMps.normal * 1000))));
  if (plugin.id === 'tra_da') stepCeiling = f.task.params.pourFullMs * f.task.params.spillAbove;
  for (const [index, e] of f.events.entries()) {
    if (!f.reactionKinds.includes(e.kind)) continue;
    const anchor = e.atMs - e.reactionMs + policy.minReactionMs;
    let lo = stepFloor, hi = stepCeiling;
    for (const [j, b] of bounds.entries()) {
      const d = j - index;
      if (!d) { if (anchor < b.lower || anchor > b.upper) hi = -1; }
      else if (d > 0) { lo = Math.max(lo, (b.lower - anchor) / d); hi = Math.min(hi, (b.upper - anchor) / d); }
      else { lo = Math.max(lo, (b.upper - anchor) / d); hi = Math.min(hi, (b.lower - anchor) / d); }
    }
    for (let step = Math.ceil(lo); step <= Math.floor(hi); step++) {
      const events = f.retime(f.events.map((e, i) => ({...e, atMs: anchor + (i - index) * step})));
      if (plugin.score(events, f.task).valid) return {events, start: events[0].atMs, step};
    }
  }
  return {reason: 'no_accepted_affine_clock_in_cue_windows'};
}

export function searchHumanClocks(plugin, tables, candidates) {
  const host = createJobHost({tables, plugins: [plugin]}), policy = tables.jobs.validation;
  const records = [];
  let selected = null;
  for (const f of candidates) {
    const raw = plugin.score(f.events, f.task), auth = evaluate(host, plugin, f, f.events);
    const record = {seed: f.seed, rank: f.rank, variant: f.searchVariant, shape: f.shape,
      humanRawAccepted: raw.valid === true, humanHostAccepted: auth.valid === true};
    if (!record.humanRawAccepted || !record.humanHostAccepted) {
      records.push({...record, rejectedHumanFlags: [...new Set([...(raw.flags ?? []), ...(auth.flags ?? [])])]});
      continue;
    }
    const clock = affineClock(plugin, f, policy);
    record.affine = clock.reason ?? {start: clock.start, step: clock.step};
    if (clock.events) {
      const combined = combinedInput(plugin, f, clock.events, policy).events;
      const result = plugin.score(combined, f.task);
      const feasible = result.valid || result.flags.every(flag => ['reaction', 'zero_jitter', 'food_action_rate'].includes(flag));
      if (feasible && timingStats(combined).stddevMs < policy.minIntervalStddevMs) {
        selected ??= {...f, uniformEvents: clock.events};
      }
    }
    records.push(record);
  }
  return {selected, evidence: {seeds: SEARCH_SEEDS, ranks: SEARCH_RANKS, records,
    acceptedHumanLogs: records.filter(r => r.humanRawAccepted && r.humanHostAccepted).length,
    feasibleTimingLogs: records.filter(r => typeof r.affine === 'object').length}};
}

function guideProof(policy) {
  const row = SERVICE_DESIGN.rows.find(r => r.id === 'huong_dan'), seen = new Set(), pool = [];
  for (const stop of SERVICE_DESIGN.tourStops) {
    const landmark = SERVICE_DESIGN.landmarks.find(l => l.id === stop.landmarkId);
    if (landmark && !seen.has(landmark.id)) { seen.add(landmark.id); pool.push(landmark); }
  }
  const rankCounts = SEARCH_RANKS.map(rank => {
    const active = rank === 'chu' ? row.rankContent.chu.useRank : rank;
    return {rank, stops: row.rankContent[active].stops ?? row.rankContent.tho.stops};
  });
  const routes = [...new Set(rankCounts.map(r => r.stops))].map(count => {
    let examined = 0, minimumLongestWalkMs = Infinity, witness;
    const visit = (path, remaining, longest) => {
      if (path.length === count) {
        examined++;
        if (longest < minimumLongestWalkMs) { minimumLongestWalkMs = longest; witness = path.map(p => p.id); }
        return;
      }
      for (const next of remaining) {
        const last = path.at(-1), walk = last ? Math.ceil(Math.hypot(last.x - next.x, last.z - next.z) /
          Math.max(...Object.values(GUIDE_PROPOSALS.paceMps)) * 1000) : GUIDE_PROPOSALS.zeroLegMs;
        visit([...path, next], remaining.filter(p => p !== next), Math.max(longest, walk));
      }
    };
    visit([], pool, 0);
    // Three mandatory events per stop. At most seven with all optional actions;
    // none is legal during a walk, irrespective of seed, time or unlock set.
    const minimumIntervals = count * 3 - 1, maximumIntervals = count * 7 - 1;
    const minimumLowJitterSpanMs = Math.min(...Array.from({length: maximumIntervals - minimumIntervals + 1},
      (_, i) => { const n = minimumIntervals + i; return n * (minimumLongestWalkMs - policy.minIntervalStddevMs * Math.sqrt(n)); }));
    return {stops: count, examined, witness, minimumLongestWalkMs, minimumIntervals, maximumIntervals,
      minimumUniformSpanMs: minimumIntervals * minimumLongestWalkMs, minimumLowJitterSpanMs};
  });
  const maximumSpanMs = row.shiftMinutes[1] * 60000;
  return {method: 'all_ordered_routes_and_all_legal_interval_counts', rankCounts, landmarkCount: pool.length,
    routes, maximumSpanMs, seedCoverage: 'all seeds; enumeration includes every route, not just shortest routes',
    contextCoverage: 'ordinary I1 design/tuning; both paces, every day/night variant and unlock set',
    inequality: 'stddev < s implies span > n * (longestWalkMs - s * sqrt(n))',
    provenInfeasible: routes.every(r => r.minimumLowJitterSpanMs > maximumSpanMs)};
}

function teaProof(plugin, tables) {
  const policy = tables.jobs.validation, shapes = [];
  // Exhaust temporal branches, including lesson/counter beyond ordinary shifts.
  // Role/coOrder/gameHour/reply prose do not affect cadence. All non-heat weather
  // shares clear's count; the source pins bind these facts to the real factory.
  for (const rank of SEARCH_RANKS) for (const mode of ['shift', 'lesson', ...(rank === 'chu' ? ['counter'] : [])]) {
    for (const weather of ['clear', 'heat']) {
      const task = plugin.makeTask(0, rank, {mode, weather: {key: weather}});
      if (task.ok === false) throw Error('NX104 tea proof task: ' + task.code);
      const p = task.params;
      const maximumIntervals = Math.min(logLimits(tables.jobs).maxEvents, p.eventLimits.maxEvents) - 1;
      // Wobble is in [-floor/2,+floor/2]. Relative to any fixed seed its cumulative
      // displacement is <= floor*(step index+1), plus 2 ms for rounding. The final
      // step is reset to (order+1)*period, so it has no seed-dependent slack.
      const windows = p.plan.map(s => {
        const own = p.plan.filter(x => x.orderId === s.orderId), i = own.indexOf(s);
        const slack = i === own.length - 1 ? 0 : policy.minReactionMs * (i + 1) + 2;
        return {cueId: s.cueId, orderId: s.orderId, op: s.op,
          lower: s.visibleAtMs - slack, upper: s.deadlineMs + slack};
      });
      const disjointWindows = windows.slice(1).every((w, i) => w.lower > windows[i].upper);
      const last = windows.filter(w => w.orderId === task.orders.at(-1).id);
      const pour = last.find(w => w.op === 'pour'), ice = last.find(w => w.op === 'ice');
      const maximumPourWindowMs = Math.max(...p.plan.filter(s => s.op === 'pour').map(s => s.deadlineMs - s.visibleAtMs)) + 2;
      const spillHoldMs = p.pourFullMs * p.spillAbove;
      const reactionFloorMs = policy.minReactionMs - 1;
      // Before the FIRST retry every delay is zero. Disjoint windows forbid
      // interleaving. Spill hold/release/retry are consecutive: a > spillHold,
      // a+b <= window-floor, hence a-b > 2*spillHold-window+floor.
      const firstRetryDifferenceMs = 2 * spillHoldMs - maximumPourWindowMs + reactionFloorMs;
      const firstRetryStddevLowerMs = firstRetryDifferenceMs / Math.sqrt(2 * maximumIntervals);
      // Without retry, reaching minDuration requires the last collect/prep_done,
      // hence a successful pour followed by ice_done (even if no ice was added).
      // There is a within-pour interval <= pourWindow and an interval spanning
      // the empty gap to ice. Cancellation/partial logs cannot remove this pair.
      const requiredEndMs = plugin.minDurationS(task) * 1000;
      const lastCueRequired = windows.slice(0, -1).every(w => w.upper < requiredEndMs);
      const pourToIceGapMs = ice.lower - pour.upper;
      const noRetryStddevLowerMs = (pourToIceGapMs - maximumPourWindowMs) / Math.sqrt(2 * maximumIntervals);
      shapes.push({rank, mode, weather, orderCount: task.orders.length, windows,
        maximumIntervals, maximumPourWindowMs, spillHoldMs, reactionFloorMs,
        firstRetryDifferenceMs, firstRetryStddevLowerMs, requiredEndMs,
        lastCueRequired, disjointWindows, pourToIceGapMs, noRetryStddevLowerMs,
        provenInfeasible: disjointWindows && lastCueRequired &&
          firstRetryStddevLowerMs > policy.minIntervalStddevMs && noRetryStddevLowerMs > policy.minIntervalStddevMs});
    }
  }
  return {method: 'all_cadence_branches_with_all_seed_wobble_envelopes_and_first_retry_bound', shapes,
    seedCoverage: 'all seeds, including string seeds; each wobble bounded before rounding',
    actionCoverage: 'all legal logs, including partial orders, cancellations, spills/retries and interleavings',
    inequality: 'for any two intervals a,b, stddev >= abs(a-b)/sqrt(2*n)',
    provenInfeasible: shapes.every(s => s.provenInfeasible)};
}

export function timingFeasibility(plugin, fixture, tables) {
  if (!Object.hasOwn(sourcePins, plugin.id)) return null;
  if (!fixture.clockSearch || fixture.clockSearch.feasibleTimingLogs !== 0) {
    throw Error('NX104 Work B requires a completed unsuccessful ordinary-task search');
  }
  const sources = sourcePins[plugin.id].map(([path, expected]) => {
    const source = fs.readFileSync(new URL('../../../../js/shared/v2/jobs/' + path, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const sha256 = createHash('sha256').update(source).digest('hex');
    if (sha256 !== expected) throw Error('NX104 infeasibility proof needs review after source change: ' + path);
    return {path, sha256};
  });
  const universal = plugin.id === 'huong_dan' ? guideProof(tables.jobs.validation) : teaProof(plugin, tables);
  const proof = freezeData({schemaVersion: 1, jobId: plugin.id,
    cases: ['zero_jitter', 'combination'], approval: 'NEEDS ORCHESTRATOR APPROVAL',
    scope: 'whole production plugin with ordinary I1 inputs', selectedHuman: {seed: fixture.seed, rank: fixture.rank},
    sources, search: fixture.clockSearch, ...universal});
  if (!proof.provenInfeasible) throw Error('NX104 universal timing contradiction no longer holds: ' + plugin.id);
  verifiedProofs.add(proof);
  return proof;
}

// Only proofs recomputed above can authorize these exact Work B cases. Missing,
// copied, fabricated or cross-plugin records cannot create a coverage exception.
export function provenTimingNA(jobId, name, proof) {
  return ['huong_dan', 'tra_da'].includes(jobId) && ['zero_jitter', 'combination'].includes(name) &&
    verifiedProofs.has(proof) && proof.jobId === jobId && proof.provenInfeasible === true;
}
