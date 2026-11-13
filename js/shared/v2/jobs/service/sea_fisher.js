import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { gameHourFloat } from '../../clock.js';
import { talentParams, withTalent, V2_EFFECTS } from '../../../talent/v2.js';
import { SERVICE_DESIGN } from './design.js';
import { serviceRandom, beatQuality, checkStimulus } from './common.js';
import { makeBeatMap, gradeTap } from './rhythm.js';

// The flag-owning host injects the parsed table; this module never loads content.
const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const roles = ['ngu_dan'];
const areas = ['nearshore', 'offshore'];
const gears = ['throw_net', 'gill_net', 'hand_line', 'pot'];
const boatKinds = ['ds_boat_skiff', 'ds_boat_trawler_s', 'ds_boat_trawler_s_passenger'];
const icons = ['fish-ca-vuoc', 'fish-ca-chinh', 'fish-ca-lang', 'fish-ca-thoi-loi', 'fish-ca-keo', 'fish-ca-he'];
const positive = n => Number.isFinite(n) && n > 0;
const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const subset = (list, allowed) => Array.isArray(list) && list.length > 0 && new Set(list).size === list.length && list.every(x => allowed.includes(x));
const range = r => Array.isArray(r) && r.length === 2 && r.every(positive) && r[0] < r[1];
const hourRanges = ranges => Array.isArray(ranges) && ranges.length > 0 && ranges.every(r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] >= 0 && r[0] < r[1] && r[1] <= 24);
const inHours = (hour, ranges) => ranges.some(([start, end]) => hour >= start && hour < end);
const utf8 = value => new TextEncoder().encode(JSON.stringify(value)).length;
const finiteData = (value, seen = new Set(), depth = 0) => {
  if (value === null || ['string', 'boolean'].includes(typeof value)) return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (!value || typeof value !== 'object' || depth > 20 || seen.has(value) || ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  if (Array.isArray(value) && Object.keys(value).length !== value.length) return false;
  seen.add(value);
  const ok = Object.values(value).every(child => finiteData(child, seen, depth + 1));
  seen.delete(value); return ok;
};
const sameData = (a, b) => a === b || !!a && !!b && typeof a === 'object' && typeof b === 'object' &&
  Array.isArray(a) === Array.isArray(b) && Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every(key => Object.hasOwn(b, key) && sameData(a[key], b[key]));
const closed = (table, area, state) => table.closures.some(row => row.areas.includes(area) && row.weather.includes(state));

function validTable(table) {
  if (!finiteData(table) || table?.version !== 1 || table.owner !== 'G6b' || !table.schema || !table.rowOwners) return false;
  if (!exact(table.areas, areas) || !areas.every(id => range(table.areas[id].distM) && range(table.areas[id].depthM))) return false;
  if (!exact(table.gear, gears) || !gears.every(id => ranks.includes(table.gear[id].minRank) && typeof table.gear[id].nightOnly === 'boolean' && positive(table.gear[id].sinkTimeS) && table.gear[id].sinkTimeS <= 10)) return false;
  if (!range(table.gear.throw_net.openRadiusM) || !range(table.gear.gill_net.lengthM)) return false;
  if (!exact(table.rankMap, ranks) || !ranks.every(rank => {
    const row = table.rankMap[rank];
    return subset(row.boatKinds, boatKinds) && subset(row.areas, areas) && ['npc_crew', 'rented', 'owned'].includes(row.access) && typeof row.nightNetKit === 'boolean';
  })) return false;
  if (!Array.isArray(table.weatherStates) || !table.weatherStates.length || !table.weatherStates.every(x => typeof x === 'string' && x.length) || !hourRanges(table.nightHours)) return false;
  if (!Array.isArray(table.closures) || !table.closures.every(row => subset(row.areas, areas) && subset(row.weather, table.weatherStates))) return false;
  const pool = table.seaSpecies;
  if (!Array.isArray(pool) || pool.length !== icons.length || new Set(pool.map(row => row.icon)).size !== icons.length || new Set(pool.map(row => row.id)).size !== icons.length || pool.filter(row => row.rare).length > 2) return false;
  if (!pool.every(row => icons.includes(row.icon) && row.id === row.icon.replaceAll('-', '_') && row.water === 'sea' && row.soId === null && row.price === null && typeof row.rare === 'boolean' &&
      exact(row.name, ['vi', 'en']) && Object.values(row.name).every(s => typeof s === 'string' && s.trim() && s.normalize('NFC') === s) &&
      subset(row.areas, areas) && subset(row.gear, gears) && range(row.weightRangeKg) && row.weightRangeKg[1] <= 1000 && Math.ceil(row.weightRangeKg[0] * 1000) <= Math.floor(row.weightRangeKg[1] * 1000) &&
      row.catchRules?.water === 'sea' && subset(row.catchRules.bestPeriods, ['day', 'night']) && subset(row.catchRules.bestWeather, table.weatherStates))) return false;
  const s = table.scoring, p = table.catchPolicy;
  if (!s || s.minimumDurationMs !== 240000 || s.maxDurationMs !== 480000 || !integer(s.roundCount, 2, 8) || !integer(s.haulBeatsPerRound, 2, 8) || !integer(s.previewCount, 1, 6) ||
      !positive(s.cueLeadMs) || s.cueLeadMs > 2000 || !positive(s.actionTimeMs) || s.actionTimeMs > 5000 || !positive(s.timingMs?.perfect) || !positive(s.timingMs.good) || s.timingMs.perfect > s.timingMs.good ||
      s.timingMs.good * 1.3 >= s.cueLeadMs || !positive(s.weights?.cast) || !positive(s.weights.haul)) return false;
  if (!p || !['common', 'rare', 'bestPeriodMultiplier', 'bestWeatherMultiplier'].every(k => positive(p[k])) || !integer(p.maxRare, 0, 1) ||
      !positive(p.rareChance) || !positive(p.rareShareMax) || p.rareChance > p.rareShareMax || p.rareShareMax > .1 || !Array.isArray(p.countBands) || !p.countBands.length) return false;
  let previous = SERVICE_DESIGN.scoring.grades.miss;
  return p.countBands.every((band, i) => {
    if (!integer(band.count, 1, s.roundCount)) return false;
    if (band.below === null) return i === p.countBands.length - 1;
    if (!Number.isFinite(band.below) || band.below <= previous || band.below > SERVICE_DESIGN.scoring.grades.perfect) return false;
    previous = band.below; return i < p.countBands.length - 1;
  });
}

function buildTask(seed, rank, ctx) {
  if (!ranks.includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object' || Array.isArray(ctx)) return ruleError('invalid_context');
  if (ctx.flags?.seaOpen !== true) return ruleError('sea_closed');
  const table = ctx.seaTable;
  if (!validTable(table)) return ruleError('invalid_sea_table');
  const gameHour = ctx.gameHour ?? (Number.isFinite(ctx.now) ? gameHourFloat(ctx.now) : NaN);
  if (!Number.isFinite(gameHour) || gameHour < 0 || gameHour >= 24) return ruleError('invalid_time');
  const weather = ctx.weather;
  if (!weather || !table.weatherStates.includes(weather.state) || !Number.isFinite(weather.wind) || weather.wind < 0 || weather.wind > 1) return ruleError('invalid_weather');
  const night = inHours(gameHour, table.nightHours), rankRow = table.rankMap[rank];
  if (night && !rankRow.nightNetKit) return ruleError('night_locked');
  if (ctx.role !== undefined && ctx.role !== roles[0]) return ruleError('invalid_role');
  const nodes = ctx.talentNodes ?? [];
  if (!Array.isArray(nodes) || nodes.length > 64 || !nodes.every(id => typeof id === 'string' && Object.hasOwn(V2_EFFECTS, id))) return ruleError('invalid_talents');
  const talentNodes = [...new Set(nodes)].sort(), params = talentParams(talentNodes, { jobId: 'ngu_dan_bien' });
  const availableAreas = rankRow.areas.filter(area => !closed(table, area, weather.state));
  if (ctx.area !== undefined && !areas.includes(ctx.area)) return ruleError('invalid_area');
  if (ctx.area !== undefined && !rankRow.areas.includes(ctx.area)) return ruleError('area_locked');
  if (ctx.area !== undefined && closed(table, ctx.area, weather.state) || !availableAreas.length) return ruleError('area_closed');
  const availableGear = gears.filter(id => ranks.indexOf(rank) >= ranks.indexOf(table.gear[id].minRank) && (!table.gear[id].nightOnly || night));
  if (ctx.gear !== undefined) {
    if (!gears.includes(ctx.gear)) return ruleError('invalid_gear');
    if (ranks.indexOf(rank) < ranks.indexOf(table.gear[ctx.gear].minRank)) return ruleError('gear_locked');
    if (!availableGear.includes(ctx.gear)) return ruleError('gear_closed');
  }
  if (ctx.boatKind !== undefined && !rankRow.boatKinds.includes(ctx.boatKind)) return ruleError('invalid_boat');
  const random = serviceRandom(seed), area = ctx.area ?? availableAreas[Math.floor(random() * availableAreas.length)];
  const s = table.scoring, cueLeadMs = s.cueLeadMs;
  const actionTimeMs = withTalent(s.actionTimeMs, 'actionTimeMul', params);
  const previewCount = withTalent(s.previewCount, 'previewCount', params);
  const tolerances = Object.fromEntries(['cast', 'haul'].map(kind => [kind, Object.fromEntries(['perfect', 'good'].map(grade => [grade, {
    predicates: [{ metric: 'timingErrorMs', op: 'abs_lte', value: withTalent(s.timingMs[grade], 'timingWindowMul', params) }],
  }]))]));
  const rounds = Array.from({ length: s.roundCount }, (_, index) => {
    const gear = ctx.gear ?? (night && index === 0 ? 'gill_net' : availableGear[Math.floor(random() * availableGear.length)]);
    const start = s.minimumDurationMs * index / s.roundCount, end = s.minimumDurationMs * (index + 1) / s.roundCount;
    const id = `round_${index + 1}`, targetAtMs = start + 2000 + Math.floor(random() * 400), sinkMs = Math.round(table.gear[gear].sinkTimeS * 1000);
    const cast = { scheduledMs: targetAtMs - cueLeadMs, targetAtMs, deadlineMs: targetAtMs + tolerances.cast.good.predicates[0].value };
    const hauls = makeBeatMap(`${seed}:sea:${index}`, { count: s.haulBeatsPerRound, startAtMs: targetAtMs + sinkMs + actionTimeMs + cueLeadMs,
      endAtMs: end - 5000, cueLeadMs, lanes: 2, guardMs: cueLeadMs * 2 }).map((beat, i) => ({ ...beat, id: `${id}_haul_${i + 1}`, deadlineMs: beat.targetAtMs + cueLeadMs }));
    return { id, gear, sinkMs, cast, hauls };
  });
  const durationMs = s.minimumDurationMs + cueLeadMs;
  const completion = { scheduledMs: s.minimumDurationMs, targetAtMs: durationMs, deadlineMs: s.maxDurationMs };
  const stimuli = rounds.flatMap(round => [{ kind: 'cast', roundId: round.id, ...round.cast }, ...round.hauls.map(beat => ({ kind: 'haul', roundId: round.id, ...beat }))]);
  const catchPool = table.seaSpecies.filter(row => row.areas.includes(area) && rounds.some(round => row.gear.includes(round.gear)));
  if (rounds.some(round => !catchPool.some(row => !row.rare && row.gear.includes(round.gear)))) return ruleError('empty_catch_pool');
  const maxEvents = stimuli.length + 1, eventBytes = SERVICE_DESIGN.logEventBytes;
  return { version: 1, kind: 'service_task', jobId: 'ngu_dan_bien', seed, rank, activeRank: rank === 'chu' ? 'tho_ca' : rank, role: roles[0],
    offer: { flags: { seaOpen: true }, gameHour, night, weather: { state: weather.state, wind: weather.wind } },
    request: { area: ctx.area ?? null, gear: ctx.gear ?? null, boatKind: ctx.boatKind ?? null },
    area, areaBounds: structuredClone(table.areas[area]), boat: { kind: ctx.boatKind ?? rankRow.boatKinds[0], access: rankRow.access, nightNetKit: rankRow.nightNetKit },
    rounds, completion, stimuli, minimumDurationMs: s.minimumDurationMs, durationMs, maxDurationMs: s.maxDurationMs, cueLeadMs,
    actionTimeMs, talentNodes, previewCount, preview: structuredClone(stimuli.slice(0, previewCount)), tolerances, weights: structuredClone(s.weights),
    grades: structuredClone(SERVICE_DESIGN.scoring.grades), validation: structuredClone(SERVICE_DESIGN.validation), stimulusToleranceMs: SERVICE_DESIGN.stimulusToleranceMs,
    catchPool: structuredClone(catchPool), catchPolicy: structuredClone(table.catchPolicy), rules: structuredClone(table),
    logLimits: { maxEvents, eventBytes, maxBytes: maxEvents * (eventBytes + 1) + 1 } };
}

// Validate the complete stored schedule, boat, closures, talents and catch pool
// against its injected rule snapshot; JSON round trips and key order are safe.
export function isSeaTask(task) {
  try {
    if (!finiteData(task) || task?.jobId !== 'ngu_dan_bien' || !task.offer || !task.request) return false;
    const expected = buildTask(task.seed, task.rank, { seaTable: task.rules, flags: task.offer.flags, gameHour: task.offer.gameHour,
      weather: task.offer.weather, talentNodes: task.talentNodes, role: task.role,
      ...Object.fromEntries(Object.entries(task.request).filter(([, value]) => value !== null)) });
    return expected.ok !== false && sameData(task, expected);
  } catch { return false; }
}

const makeTask = ruleFunction((seed, rank, ctx = {}) => freezeData(buildTask(seed, rank, ctx)));

function score(events, task) {
  const invalid = code => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags: [code], beats: [], state: { completed: false } });
  try {
    if (!isSeaTask(task)) return invalid('invalid_task');
    if (!Array.isArray(events) || events.length > task.logLimits.maxEvents || utf8(events) > task.logLimits.maxBytes) return invalid('invalid_events');
    const grades = new Map(), casts = new Set(), seen = new Set();
    let previous = -1, completed = false;
    for (const event of events) {
      if (!exact(event, ['atMs', 'reactionMs', 'kind', 'payload']) || !Number.isFinite(event.atMs) || !Number.isFinite(event.reactionMs) || event.atMs < 0 || event.atMs <= previous || event.atMs > task.maxDurationMs || utf8(event) > task.logLimits.eventBytes) return invalid('invalid_envelope');
      if (completed) return invalid('after_completion');
      let stimulus, key;
      if (event.kind === 'complete') {
        if (!exact(event.payload, [])) return invalid('invalid_action');
        stimulus = task.completion;
        if (event.atMs < task.durationMs || casts.size !== task.rounds.length) return invalid('missing_steps');
        completed = true;
      } else {
        const round = task.rounds.find(row => row.id === event.payload?.roundId);
        if (!round) return invalid('invalid_action');
        const index = task.rounds.indexOf(round);
        if (index && !casts.has(task.rounds[index - 1].id)) return invalid('invalid_chain');
        if (event.kind === 'cast') {
          if (!exact(event.payload, ['roundId', 'gear']) || event.payload.gear !== round.gear) return invalid('invalid_action');
          stimulus = round.cast; key = `${round.id}:cast`; casts.add(round.id);
        } else if (event.kind === 'haul') {
          if (!exact(event.payload, ['roundId', 'beatId', 'lane']) || !casts.has(round.id)) return invalid('cast_required');
          stimulus = round.hauls.find(beat => beat.id === event.payload.beatId);
          if (!stimulus || stimulus.lane !== event.payload.lane) return invalid('invalid_action');
          key = stimulus.id;
        } else return invalid('unknown_event');
        if (seen.has(key)) return invalid('duplicate_action');
        seen.add(key);
        grades.set(key, gradeTap(event.atMs - stimulus.targetAtMs, task.tolerances[event.kind]));
      }
      if (event.atMs > stimulus.deadlineMs) return invalid('action_expired');
      if (!checkStimulus(event, stimulus, task.stimulusToleranceMs).ok) return invalid('stimulus_mismatch');
      if (event.reactionMs < task.validation.minReactionMs) return invalid('reaction');
      previous = event.atMs;
    }
    const beats = task.rounds.flatMap(round => [{ id: `${round.id}:cast`, grade: grades.get(`${round.id}:cast`) ?? 'miss', weight: task.weights.cast },
      ...round.hauls.map(beat => ({ id: beat.id, grade: grades.get(beat.id) ?? 'miss', weight: task.weights.haul }))]);
    const quality = beatQuality(beats, task.grades), flags = completed ? [] : ['missing_completion'];
    return freezeData({ quality, valid: flags.length === 0, flags, beats, state: { completed, roundIndex: casts.size, previousAtMs: previous } });
  } catch { return invalid('invalid_events'); }
}

export const seaFisherPlugin = definePlugin({ id: 'ngu_dan_bien', group: 'service', roles, groupRoles: freezeData([]), makeTask, score,
  minDurationS: task => isSeaTask(task) ? task.durationMs / 1000 : 0 });

// rollCatches in fish_catch.js accepts river tasks only. Retain its seeded
// weighted selection, squared gram curve and category-wide rare cap here.
// This returns records for a verified result, with no inventory or collection write.
export function seaCatches(task, result, rng = undefined) {
  try {
    if (!isSeaTask(task)) return ruleError('invalid_catch_task');
    if (rng !== undefined && typeof rng !== 'function') return ruleError('invalid_rng');
    if (result?.valid !== true || !Number.isFinite(result.quality) || result.quality < task.grades.miss || result.quality > task.grades.perfect ||
        !Array.isArray(result.flags) || result.flags.length || result.state?.completed !== true) return freezeData([]);
    const expectedBeats = task.rounds.flatMap(round => [{ id: `${round.id}:cast`, weight: task.weights.cast }, ...round.hauls.map(beat => ({ id: beat.id, weight: task.weights.haul }))]);
    if (!Array.isArray(result.beats) || result.beats.length !== expectedBeats.length || !result.beats.every((beat, i) => beat.id === expectedBeats[i].id && beat.weight === expectedBeats[i].weight) || beatQuality(result.beats, task.grades) !== result.quality) return ruleError('invalid_catch_result');
    const random = rng ?? serviceRandom(`${task.seed}:sea:catches`);
    const next = () => { const value = random(); if (!Number.isFinite(value) || value < 0 || value >= 1) throw new TypeError('invalid_rng'); return value; };
    const policy = task.catchPolicy, count = policy.countBands.find(band => band.below === null || result.quality < band.below).count;
    const catches = []; let rares = 0;
    for (let idx = 0; idx < count; idx++) {
      const roundIndex = idx % task.rounds.length, gear = task.rounds[roundIndex].gear;
      const eligible = task.catchPool.filter(row => row.areas.includes(task.area) && row.gear.includes(gear));
      const rare = next() < policy.rareChance && rares < policy.maxRare && eligible.some(row => row.rare);
      const weighted = eligible.filter(row => row.rare === rare).map(row => ({ row, weight: (row.rare ? policy.rare : policy.common) *
        (row.catchRules.bestPeriods.includes(task.offer.night ? 'night' : 'day') ? policy.bestPeriodMultiplier : 1) *
        (row.catchRules.bestWeather.includes(task.offer.weather.state) ? policy.bestWeatherMultiplier : 1) }));
      const total = weighted.reduce((sum, item) => sum + item.weight, 0);
      if (!positive(total)) return ruleError('empty_catch_pool');
      let pick = next() * total, selected = weighted.at(-1).row;
      for (const item of weighted) { pick -= item.weight; if (pick < 0) { selected = item.row; break; } }
      const u = next(), minG = Math.ceil(selected.weightRangeKg[0] * 1000), maxG = Math.floor(selected.weightRangeKg[1] * 1000);
      if (selected.rare) rares++;
      catches.push({ idx, speciesId: selected.id, soId: null, weightG: Math.round(minG + (maxG - minG) * u * u), rare: selected.rare, roundIndex });
    }
    return freezeData(catches);
  } catch { return ruleError('invalid_rng'); }
}
