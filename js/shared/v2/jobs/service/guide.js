import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { gameHourFloat, gameTime } from '../../clock.js';
import { SERVICE_DESIGN, TOUR_ENTRIES } from './design.js';
import { serviceRandom, gradeBeat, beatQuality, checkStimulus } from './common.js';
import { tourSim } from './tour_sim.js';

// G6c proposals for route movement/staging, not history or economic rules.
export const GUIDE_PROPOSALS = freezeData({ paceMps: { slow: 2.4, normal: 3.6 }, maxSpeedMps: 4.2, touristSpeedMps: [3.8, 4.4], rallySpeedMps: 6, formationRadiusM: 2, stragglerPauseMs: [800, 2200], stepMs: 200, cueLeadMs: 500, zeroLegMs: 500, stopDwellMs: 18000, goodGatherDelayMs: 8500, storyDelayMs: 10500, answerDelayMs: 13500, tasteDelayMs: 15500 });
const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const keys = (o, list) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === list.length && list.every(k => Object.hasOwn(o, k));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const finiteData = v => v === null || ['string', 'boolean'].includes(typeof v) || typeof v === 'number' && Number.isFinite(v) || typeof v === 'object' && Object.values(v).every(finiteData);
const ordinary = t => t?.version === 1 && t.kind === 'service_task' && t.jobId === 'huong_dan' && t.role === 'huong_dan' && ranks.includes(t.rank) && ranks.includes(t.activeRank) && Array.isArray(t.stops) && t.stops.length === (t.activeRank === 'hoc_viec' ? SERVICE_DESIGN.parameters.huong_dan_hoc_viec.stops : SERVICE_DESIGN.parameters.huong_dan_tho.stops) && new Set(t.stops.map(s => s.id)).size === t.stops.length && t.stops.every((s, i) => s.i === i && [s.x, s.z, s.walk?.scheduledMs, s.walk?.startAtMs, s.walk?.endAtMs, s.gather?.scheduledMs, s.gather?.targetAtMs, s.done?.scheduledMs, s.done?.targetAtMs].every(Number.isFinite) && (!s.story || Array.isArray(s.story.cards) && s.story.cards.length > 0 && s.story.cards.length <= 3) && (!s.question || s.story && s.story.cards.some(c => c.id === s.question.entryId))) && [t.minimumDurationMs, t.durationMs, t.maxDurationMs, t.stimulusToleranceMs].every(Number.isFinite) && t.minimumDurationMs > 0 && t.durationMs >= t.minimumDurationMs && t.durationMs <= t.maxDurationMs && t.durationMs === t.stops.at(-1).done.targetAtMs && Array.isArray(t.tourists) && t.tourists.length >= SERVICE_DESIGN.parameters.tourGroup.minTourists && t.tourists.length <= SERVICE_DESIGN.parameters.tourGroup.maxTourists && t.sim && t.parameters && t.tuning && t.tolerances && t.logLimits && t.grades;

export const guideCards = ruleFunction((stop, soUnlocked, seed) => {
  const rng = serviceRandom(seed);
  if (!stop || typeof stop.zone !== 'string' || !Array.isArray(soUnlocked) || soUnlocked.some(id => typeof id !== 'string')) return ruleError('invalid_unlocks');
  const unlocked = new Set(soUnlocked), eligible = TOUR_ENTRIES.filter(e => unlocked.has(e.id));
  const exact = eligible.filter(e => e.id === stop.id || !!e.landmarkId && e.landmarkId === stop.landmarkId);
  const same = eligible.filter(e => e.zone === stop.zone && !exact.includes(e)).sort((a, b) => Number(b.id.startsWith('so.stories.')) - Number(a.id.startsWith('so.stories.')) || a.id.localeCompare(b.id));
  const other = eligible.filter(e => e.zone !== stop.zone && !exact.includes(e));
  const chosen = [];
  if (exact.length) chosen.push(exact[Math.floor(rng() * exact.length)]);
  if (same.length) chosen.push(same[0]);
  if (other.length) chosen.push(other[Math.floor(rng() * other.length)]);
  for (const row of eligible) if (chosen.length < 3 && !chosen.includes(row)) chosen.push(row);
  return freezeData(chosen.map(c => ({ ...c, taggedStop: c.id === stop.id || !!c.landmarkId && c.landmarkId === stop.landmarkId })));
});

function shortestRoute(pool, count, rng) {
  const rows = [...pool];
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  let best = null, bestM = Infinity;
  const visit = (path, remaining, length) => {
    if (length >= bestM) return;
    if (path.length === count) { best = path; bestM = length; return; }
    for (let i = 0; i < remaining.length; i++) visit([...path, remaining[i]], remaining.filter((_, j) => i !== j), length + (path.length ? distance(path.at(-1), remaining[i]) : 0));
  };
  visit([], rows, 0); return { rows: best, lengthM: bestM };
}

const makeTask = ruleFunction((seed, rank, ctx = {}) => {
  if (!ranks.includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object' || (ctx.role !== undefined && ctx.role !== 'huong_dan')) return ruleError('invalid_role');
  const rng = serviceRandom(seed), design = ctx.design ?? SERVICE_DESIGN, row = design.rows?.find(r => r.id === 'huong_dan'), tuning = structuredClone({ ...GUIDE_PROPOSALS, ...ctx.guideTuning });
  const owner = SERVICE_DESIGN.rows.find(r => r.id === 'huong_dan');
  const range = a => Array.isArray(a) && a.length === 2 && a.every(Number.isFinite) && a[0] >= 0 && a[1] >= a[0];
  if (!row || design.logEventBytes !== SERVICE_DESIGN.logEventBytes || JSON.stringify(row.shiftMinutes) !== JSON.stringify(owner.shiftMinutes) || !finiteData(tuning) || ![tuning.paceMps?.slow, tuning.paceMps?.normal, tuning.maxSpeedMps, tuning.stopDwellMs, tuning.stepMs, tuning.rallySpeedMps, tuning.formationRadiusM].every(n => Number.isFinite(n) && n > 0) || !Number.isSafeInteger(tuning.stepMs) || !range(tuning.touristSpeedMps) || tuning.touristSpeedMps[0] <= 0 || !range(tuning.stragglerPauseMs) || Math.max(...Object.values(tuning.paceMps)) > tuning.maxSpeedMps) return ruleError('invalid_design');
  const activeRank = rank === 'chu' ? row.rankContent.chu.useRank : rank;
  const gameHour = ctx.gameHour ?? (Number.isFinite(ctx.nowMs) && gameTime(ctx.nowMs).ok !== false ? gameHourFloat(ctx.nowMs) : NaN);
  if (!Number.isFinite(gameHour) || gameHour < 0 || gameHour >= 24) return ruleError('invalid_context');
  const variant = activeRank === 'tho_ca' ? gameHour >= 18 || gameHour < 6 ? 'night' : 'am_thuc' : 'old_quarter';
  // The text port supplies existing Sổ food records. There is no new catalogue
  // ingestion, recipe, location alias or invented tasting/history text here.
  const foods = variant === 'am_thuc' ? [...new Set(ctx.soUnlocked ?? [])].filter(id => typeof id === 'string' && /^so\.am_thuc\.mon[0-9]{2}$/.test(id)).map(id => ({ id, row: ctx.prose?.get?.(id) })).filter(f => f.row?.id === f.id.split('.').at(-1) && typeof f.row.zone === 'string' && typeof f.row.title?.vi === 'string' && typeof f.row.taste?.vi === 'string' && typeof f.row.taste?.en === 'string') : [];
  const usedFoods = new Set();
  const count = row.rankContent[activeRank]?.stops ?? row.rankContent.tho.stops, seen = new Set(), pool = [];
  for (const s of design.tourStops) {
    const landmark = design.landmarks.find(l => l.id === s.landmarkId);
    if (landmark && !seen.has(s.landmarkId)) { pool.push({ ...s, x: landmark.x, z: landmark.z, name: structuredClone(landmark.name) }); seen.add(s.landmarkId); }
  }
  if (pool.length < count) return ruleError('insufficient_tour_stops');
  const route = shortestRoute(pool, count, rng), jobMin = row.shiftMinutes[0] * 60000, maxDurationMs = row.shiftMinutes[1] * 60000;
  const travel = route.rows.map((s, i) => i ? Math.ceil(distance(route.rows[i - 1], s) / tuning.paceMps.normal * 1000) : tuning.zeroLegMs);
  const baseMs = travel.reduce((a, b) => a + b, 0) + count * (tuning.stopDwellMs + tuning.cueLeadMs) + (count - 1) * tuning.cueLeadMs;
  const extraDwell = Math.max(0, Math.ceil((jobMin - baseMs) / count)), dwellMs = tuning.stopDwellMs + extraDwell;
  const minimumDurationMs = Math.max(jobMin, Math.ceil(route.lengthM / tuning.maxSpeedMps * 1000 + count * tuning.stopDwellMs));
  if (baseMs + extraDwell * count > maxDurationMs || minimumDurationMs > maxDurationMs) return ruleError('route_too_long');
  const tolerances = Object.fromEntries(row.beats.map(b => [b.id, structuredClone(b.tolerances)]));
  // D5 supplies a perfect gather band only. Eventual gathering is the explicit
  // G6c good-band proposal; no ok band or different quality numbers are added.
  tolerances.gather.good = { predicates: [{ op: 'truthy', metric: 'allInsideRing' }] };
  let cursor = 0;
  const stops = route.rows.map((s, i) => {
    const from = i ? { x: route.rows[i - 1].x, z: route.rows[i - 1].z } : { x: s.x, z: s.z };
    const startAtMs = cursor + tuning.cueLeadMs, endAtMs = startAtMs + travel[i];
    const stop = { ...s, i, from, walk: { id: `walk:${i}`, scheduledMs: cursor, startAtMs, endAtMs }, gather: { id: `gather:${i}`, scheduledMs: endAtMs, targetAtMs: endAtMs + tuning.cueLeadMs }, done: { id: `done:${i}`, scheduledMs: endAtMs + dwellMs - tuning.cueLeadMs, targetAtMs: endAtMs + dwellMs } };
    const cards = guideCards(stop, ctx.soUnlocked ?? [], `${seed}:cards:${i}`);
    if (cards?.ok === false) throw new TypeError(cards.code);
    if (cards.length) {
      stop.story = { id: `story:${i}`, scheduledMs: endAtMs + tuning.storyDelayMs, targetAtMs: endAtMs + tuning.storyDelayMs + tuning.cueLeadMs, cards: structuredClone(cards) };
      const facts = cards.map(c => ({ id: c.id, text: ctx.prose?.get?.(c.id) })).filter(c => typeof c.text?.guideFact?.vi === 'string' && typeof c.text?.guideFact?.en === 'string' && typeof c.text?.title?.vi === 'string');
      if (facts.length) {
        const entry = facts[Math.floor(rng() * facts.length)];
        stop.question = { id: `question:${i}`, scheduledMs: endAtMs + tuning.answerDelayMs, targetAtMs: endAtMs + tuning.answerDelayMs + tuning.cueLeadMs, entryId: entry.id, correctId: entry.id, title: structuredClone(entry.text.title), choices: facts.map(c => ({ id: c.id, fact: structuredClone(c.text.guideFact) })) };
      }
    }
    const tastingCards = foods.filter(f => f.row.zone === stop.zone && !usedFoods.has(f.id)).slice(0, 3);
    if (tastingCards.length) {
      stop.tasting = { id: `taste:${i}`, scheduledMs: endAtMs + tuning.tasteDelayMs, targetAtMs: endAtMs + tuning.tasteDelayMs + tuning.cueLeadMs, cards: tastingCards.map(f => ({ id: f.id, zone: f.row.zone, title: structuredClone(f.row.title) })) };
      for (const f of tastingCards) usedFoods.add(f.id);
    }
    cursor = stop.done.targetAtMs + tuning.cueLeadMs; return stop;
  });
  const group = design.parameters.tourGroup, tourists = Array.from({ length: group.minTourists + Math.floor(rng() * (group.maxTourists - group.minTourists + 1)) }, (_, i) => {
    const angle = rng() * Math.PI * 2, offset = { x: Math.cos(angle) * tuning.formationRadiusM, z: Math.sin(angle) * tuning.formationRadiusM };
    return { id: `tourist-${i}`, position: { x: stops[0].x + offset.x, y: 1, z: stops[0].z + offset.z }, offset, speedMps: tuning.touristSpeedMps[0] + rng() * (tuning.touristSpeedMps[1] - tuning.touristSpeedMps[0]) };
  });
  const cues = stops.map(s => ({ id: `straggler:${s.i}`, touristId: tourists[Math.floor(rng() * tourists.length)].id, scheduledMs: s.walk.startAtMs + Math.floor((s.walk.endAtMs - s.walk.startAtMs) / 3), pauseMs: Math.round(tuning.stragglerPauseMs[0] + rng() * (tuning.stragglerPauseMs[1] - tuning.stragglerPauseMs[0])) }));
  const stimuli = stops.flatMap(s => [s.walk, s.gather, s.story, s.question, s.tasting, s.done].filter(Boolean).map(b => ({ id: b.id, scheduledMs: b.scheduledMs })));
  const maxEvents = stops.reduce((n, s) => n + 4 + Number(!!s.story) + Number(!!s.question) + Number(!!s.tasting), 0);
  const task = { version: 1, kind: 'service_task', jobId: 'huong_dan', role: 'huong_dan', seed, rank, activeRank, variant, gameHour,
    minimumDurationMs, maxDurationMs, durationMs: stops.at(-1).done.targetAtMs, routeLengthM: route.lengthM, routeLowerBoundMs: Math.ceil(route.lengthM / tuning.maxSpeedMps * 1000), origin: { x: stops[0].x, y: 0, z: stops[0].z }, stops, stimuli, tourists,
    sim: { stepMs: tuning.stepMs, cues }, parameters: { ring: structuredClone(design.parameters.ring), lost: structuredClone(design.parameters.lost) }, tuning, tolerances,
    weights: { ...Object.fromEntries(row.beats.map(b => [b.id, b.weight])), tasting: row.beats.find(b => b.id === 'story').weight }, grades: structuredClone(design.scoring.grades), stimulusToleranceMs: design.stimulusToleranceMs, validation: structuredClone(design.validation), frame: structuredClone(design.frame),
    logLimits: { maxEvents, eventBytes: design.logEventBytes, maxBytes: maxEvents * (design.logEventBytes + 1) + 1, authorityTotalsPendingG2: true }, provisional: true };
  return ordinary(task) && finiteData(task) ? freezeData(task) : ruleError('invalid_design');
});

const score = ruleFunction((events, task) => {
  const invalid = code => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags: [code] });
  if (!ordinary(task) || !finiteData(task) || task.logLimits.eventBytes !== SERVICE_DESIGN.logEventBytes || task.maxDurationMs > SERVICE_DESIGN.rows.find(r => r.id === 'huong_dan').shiftMinutes[1] * 60000) return invalid('invalid_task');
  if (!Array.isArray(events) || !events.length || events.length > task.logLimits.maxEvents) return invalid('invalid_events');
  let index = 0, previous = -1, started = null, ended = false;
  const seen = new Set(), grades = [], records = new Map();
  for (const e of events) {
    if (!keys(e, ['atMs', 'reactionMs', 'kind', 'payload']) || !Number.isSafeInteger(e.atMs) || !Number.isSafeInteger(e.reactionMs) || e.atMs < 0 || e.atMs <= previous || e.atMs > task.maxDurationMs || e.reactionMs < 0 || new TextEncoder().encode(JSON.stringify(e)).length > task.logLimits.eventBytes) return invalid('invalid_envelope');
    const s = task.stops[index], p = e.payload;
    if (!s || !p || p.stop !== index || p.role !== task.role) return invalid('invalid_role_or_stop');
    const action = { walk_start: s.walk, walk_end: s.walk, gather: s.gather, story: s.story, answer: s.question, taste: s.tasting, stop_done: s.done }[e.kind];
    if (!action || p.stimulusId !== action.id || seen.has(`${index}:${e.kind}`)) return invalid('invalid_stimulus_or_duplicate');
    const fields = ['stop', 'role', 'stimulusId', ...(e.kind === 'walk_start' ? ['pace'] : ['story', 'answer', 'taste'].includes(e.kind) ? ['id'] : [])];
    if (!keys(p, fields)) return invalid('invalid_action');
    const stimulus = e.kind === 'walk_end' && started ? { scheduledMs: started.atMs } : action;
    if (!checkStimulus(e, stimulus, task.stimulusToleranceMs).ok) return invalid('stimulus_mismatch');
    if (e.kind === 'walk_start') {
      if (started || !Object.hasOwn(task.tuning.paceMps, p.pace)) return invalid('invalid_walk');
      started = e;
    } else if (e.kind === 'walk_end') {
      if (!started || ended || e.atMs - started.atMs < Math.max(task.tuning.zeroLegMs, Math.ceil(distance(s.from, s) / task.tuning.paceMps[started.payload.pace] * 1000))) return invalid('movement_lower_bound');
      ended = true;
    } else {
      if (!ended) return invalid('missing_arrival');
      if (e.kind === 'story') {
        const card = s.story.cards.find(c => c.id === p.id);
        if (!card) return invalid('card_not_offered');
        records.set(`${index}:story`, gradeBeat({ taggedStop: card.taggedStop, sameZone: card.zone === s.zone }, task.tolerances.story));
      } else if (e.kind === 'answer') {
        if (!s.question.choices.some(c => c.id === p.id)) return invalid('answer_not_offered');
        records.set(`${index}:answer`, p.id === s.question.correctId ? 'perfect' : 'miss');
      } else if (e.kind === 'taste') {
        if (!s.tasting.cards.some(c => c.id === p.id)) return invalid('tasting_not_offered');
        records.set(`${index}:taste`, 'perfect');
      } else if (e.kind === 'stop_done') {
        if (e.atMs < s.done.targetAtMs) return invalid('stop_too_short');
        const sim = tourSim(task, events.filter(a => a.atMs <= e.atMs), e.atMs);
        if (sim?.ok === false) return invalid('invalid_sim');
        const gather = sim.gathers.find(g => g.stop === index), g = gradeBeat({ allInsideRing: !!gather && gather.insideAtMs !== null, gatherMs: gather?.gatherMs ?? task.maxDurationMs }, task.tolerances.gather);
        grades.push({ grade: g, weight: task.weights.gather }, { grade: sim.lostIds.length ? 'soft_fail' : gather ? g : 'miss', weight: task.weights.lost });
        if (s.story) grades.push({ grade: records.get(`${index}:story`) ?? 'miss', weight: task.weights.story });
        if (s.question) grades.push({ grade: records.get(`${index}:answer`) ?? 'miss', weight: task.weights.story });
        if (s.tasting) grades.push({ grade: records.get(`${index}:taste`) ?? 'miss', weight: task.weights.tasting });
        index++; started = null; ended = false;
      }
    }
    seen.add(`${p.stop}:${e.kind}`); previous = e.atMs;
  }
  if (index !== task.stops.length) return invalid('missing_completion');
  const quality = beatQuality(grades, task.grades);
  return Number.isFinite(quality) ? freezeData({ quality, valid: true, flags: [] }) : invalid('invalid_grades');
});

export const guidePlugin = definePlugin({ id: 'huong_dan', group: 'service', roles: ['huong_dan'], makeTask, score, minDurationS: t => ordinary(t) ? Math.max(t.minimumDurationMs, t.durationMs, t.routeLowerBoundMs) / 1000 : 0 });
