import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { gameTime, gameHourFloat, V2_CLOCK_EPOCH_MS, GAME_DAY_S } from '../../clock.js';
import { biteDelayMs, castPhase } from '../../../life2.js';
import { FISHING_SPOTS } from '../../../fish_spots.js';
import { SERVICE_DESIGN, RIVER_FISH } from './design.js';
import { serviceRandom, gradeBeat, beatQuality, checkStimulus } from './common.js';
import { makeBeatMap, gradeTap } from './rhythm.js';
import serviceContent from '../../../../../content/v2/jobs_service.json' with { type: 'json' };
import { contentTable, contentText } from '../../../ui_text.js';

const SERVICE_CONTENT = contentTable(serviceContent, 'content/v2/jobs_service.json');
export const fishingPropText = Object.freeze((id, lang = 'vi') => contentText(SERVICE_CONTENT, ['props', id], lang));

const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const roles = ['ngu_dan', 'keo_luoi_1', 'keo_luoi_2', 'keo_luoi_3', 'keo_luoi_4'];
const exact = (o, keys) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
const finite = (...v) => v.every(Number.isFinite);
const positive = v => Number.isFinite(v) && v > 0;
const validSeed = seed => typeof seed === 'string' && seed.length > 0 || Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff;
const finiteData = (value, seen = new Set(), depth = 0) => {
  if (value === null || ['string', 'boolean'].includes(typeof value)) return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (!value || typeof value !== 'object' || depth > 32 || seen.has(value) || ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value))) return false;
  seen.add(value);
  const ok = Object.values(value).every(v => finiteData(v, seen, depth + 1));
  seen.delete(value); return ok;
};
const copy = structuredClone;
const utf8 = v => new TextEncoder().encode(JSON.stringify(v)).length;
const timingLimit = (tol, grade) => tol?.[grade]?.predicates?.find(p => p.metric === 'timingErrorMs' && p.op === 'abs_lte')?.value;
const windowValid = c => c && finite(c.scheduledMs, c.targetAtMs, c.deadlineMs) && c.scheduledMs >= 0 && c.targetAtMs > c.scheduledMs && c.deadlineMs >= c.targetAtMs;
const cue = (targetAtMs, leadMs, deadlineMs = targetAtMs + leadMs) => ({ scheduledMs: targetAtMs - leadMs, targetAtMs, deadlineMs });

// Source kind and exact water name; the two Tam Bạc waters have separate pools.
export const waterPool = Object.freeze(spot => {
  if (spot?.kind === 'lake') return freezeData(['ho']);
  if (spot?.kind !== 'river') return null;
  if (spot.water === 'Sông Tam Bạc') return freezeData(['song_tam_bac']);
  if (spot.water === 'Sông Cấm') return freezeData(['song_cam', 'cua_song']);
  if (spot.water === 'Sông Đào Hạ Lý' || spot.water === 'Sông Lạch Tray') return freezeData(['song_cam', 'song_tam_bac', 'cua_song']);
  return null;
});
export const nearestSpot = Object.freeze(position => {
  if (!position || !finite(position.x, position.z)) return null;
  let best = null, distance = Infinity;
  for (const spot of FISHING_SPOTS) {
    const d = Math.hypot(spot.x - position.x, spot.z - position.z);
    if (d < distance || d === distance && spot.id < best.id) { best = spot; distance = d; }
  }
  return best;
});

// Only identity/ranges come from the catalogue. Stored period/weather proposals
// remain task inputs and can be replayed after an authoring change.
export const validFishingPool = Object.freeze(t => {
  try {
    const source = FISHING_SPOTS.find(s => s.id === t.spot.id), waters = waterPool(source);
    if (!source || source.kind !== t.spot.kind || source.water !== t.spot.water || !waters || JSON.stringify(waters) !== JSON.stringify(t.spot.poolWaters)) return false;
    const expected = RIVER_FISH.filter(r => waters.includes(r.catchRules.water));
    return Array.isArray(t.catchPool) && t.catchPool.length === expected.length && t.catchPool.every((r, i) => {
      const original = expected[i];
      return r.id === original.id && r.soId === original.soId && r.rare === original.rare &&
        Array.isArray(r.weightG) && r.weightG.length === 2 && r.weightG.every((n, j) => Number.isSafeInteger(n) && n === original.weightG[j]) &&
        r.catchRules?.water === original.catchRules.water && ['bestPeriods', 'bestWeather'].every(k => Array.isArray(r.catchRules[k]) && r.catchRules[k].every(x => typeof x === 'string'));
    });
  } catch { return false; }
});

export const isFishingTask = Object.freeze(t => {
  try {
    if (!finiteData(t) || !validSeed(t.seed)) return false;
    if (t?.version !== 1 || t.kind !== 'service_task' || t.jobId !== 'ngu_dan_song' || !ranks.includes(t.rank) || t.activeRank !== (t.rank === 'chu' ? 'tho_ca' : t.rank) || !roles.includes(t.role)) return false;
    const row = SERVICE_DESIGN.rows.find(r => r.id === t.jobId);
    if (!finite(t.minimumDurationMs, t.durationMs, t.maxDurationMs, t.epochMs, t.stimulusToleranceMs) || t.minimumDurationMs <= 0 || t.minimumDurationMs > t.durationMs || t.durationMs > t.maxDurationMs || t.stimulusToleranceMs < 0 || Math.abs(t.epochMs) >= 8e15) return false;
    if (t.minimumDurationMs < row.shiftMinutes[0] * 60000 || t.maxDurationMs > row.shiftMinutes[1] * 60000) return false;
    const bounded = c => windowValid(c) && c.deadlineMs <= t.maxDurationMs;
    if (!validFishingPool(t) || !t.offer || !Number.isFinite(t.offer.gameHour) || t.offer.gameHour < 0 || t.offer.gameHour >= 24 || !finite(t.offer.position.x, t.offer.position.z) || nearestSpot(t.offer.position)?.id !== t.spot.id) return false;
    if (!t.offer.weather || typeof t.offer.weather.state !== 'string' || !Number.isFinite(t.offer.weather.wind) || t.offer.weather.wind < 0 || t.offer.weather.wind > 1) return false;
    if (!windowValid(t.completion) || t.completion.targetAtMs !== t.durationMs || !positive(t.cueLeadMs) || !positive(t.retryDelayMs) || !positive(t.validation.minReactionMs)) return false;
    if (!['power', 'spread', 'pull'].every(k => positive(t.weights[k]) && t.tolerances[k]?.perfect?.predicates?.length && t.tolerances[k]?.good?.predicates?.length)) return false;
    if (!['spread', 'pull'].every(k => finite(timingLimit(t.tolerances[k], 'perfect'), timingLimit(t.tolerances[k], 'good')) && timingLimit(t.tolerances[k], 'perfect') >= 0 && timingLimit(t.tolerances[k], 'good') >= timingLimit(t.tolerances[k], 'perfect'))) return false;
    const power = t.tolerances.power;
    if (!['perfect', 'good'].every(k => power[k].predicates.every(p => p.metric === 'powerRatio' && p.op === 'between' && finite(p.min, p.max) && p.min >= 0 && p.min < p.max && p.max <= 1))) return false;
    if (!exact(t.grades, Object.keys(SERVICE_DESIGN.scoring.grades)) || !Object.values(t.grades).every(Number.isFinite) || !positive(t.net.chargeMs) || !positive(t.net.flightMs) || !positive(t.net.sinkMs) || !positive(t.net.spreadDecayMs)) return false;
    if (!['maxEvents', 'eventBytes', 'maxBytes'].every(k => Number.isSafeInteger(t.logLimits[k]) && t.logLimits[k] > 0) || t.logLimits.eventBytes > SERVICE_DESIGN.logEventBytes) return false;
    if (!Array.isArray(t.rounds) || !Array.isArray(t.pulls) || !Array.isArray(t.slots)) return false;
    if (t.mode === 'night_net') {
      if (!['tho_ca', 'chu'].includes(t.rank) || t.offer.clockSource !== 'injected_epoch' || !gameTime(t.epochMs).nightShift || t.rounds.length || !bounded(t.waterCue) || !bounded(t.retrieval)) return false;
      if (t.slots.length < 2 || t.slots.length > 4 || new Set(t.slots.map(s => s.id)).size !== t.slots.length || !t.slots.some(s => s.id === t.role)) return false;
      if (!t.slots.every((s, i) => s.id === `keo_luoi_${i + 1}` && s.baseRole === 'keo_luoi' && typeof s.npc === 'boolean' && (s.id !== t.role || !s.npc))) return false;
      if (t.pulls.length < 2 || new Set(t.pulls.map(b => b.id)).size !== t.pulls.length || !t.pulls.every((b, i) => typeof b.id === 'string' && bounded(b) && b.deadlineMs < t.retrieval.scheduledMs && Number.isInteger(b.lane) && t.slots[b.lane]?.id === b.role && (!i || b.scheduledMs > t.pulls[i - 1].deadlineMs))) return false;
    } else if (t.mode === 'rod_net') {
      if (!['hoc_viec', 'tho'].includes(t.activeRank) || t.role !== 'ngu_dan' || t.rounds.length < 2 || t.pulls.length || t.slots.length || new Set(t.rounds.map(r => r.id)).size !== t.rounds.length) return false;
      if (!t.rounds.every((r, i) => typeof r.id === 'string' && ['rod', 'net'].includes(r.gear) && bounded(r.read) && bounded(r.retrieve) && r.read.deadlineMs < r.retrieve.scheduledMs && r.retrieve.deadlineMs < t.completion.targetAtMs && (!i || r.read.scheduledMs > t.rounds[i - 1].retrieve.deadlineMs) &&
        (r.gear === 'rod' ? bounded(r.cast) && bounded(r.bite) && positive(r.biteDelayMs) && r.bite.scheduledMs === r.cast.targetAtMs + r.biteDelayMs && Date.parse(r.castEpoch.biteAt) === t.epochMs + r.bite.scheduledMs && Date.parse(r.castEpoch.expiresAt) === t.epochMs + r.bite.deadlineMs : bounded(r.hold) && bounded(r.release) && bounded(r.spread)))) return false;
    } else return false;
    return true;
  } catch { return false; }
});

const makeTask = ruleFunction((seed, rank, ctx = {}) => {
  if (!ranks.includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object') return ruleError('invalid_context');
  if (!ctx.position || !finite(ctx.position.x, ctx.position.z)) return ruleError('invalid_position');
  const spot = nearestSpot(ctx.position), waters = waterPool(spot);
  if (!waters) return ruleError('unknown_water');
  const night = ['tho_ca', 'chu'].includes(rank);
  if ((ctx.mode === 'night_net' || ctx.groupTask === 'night_net') && !night) return ruleError('rank_locked');
  if (ctx.mode !== undefined && ctx.mode !== (night ? 'night_net' : 'rod_net') || ctx.groupTask !== undefined && ctx.groupTask !== 'night_net') return ruleError('invalid_mode');
  let epochMs = ctx.now, clockSource = 'injected_epoch';
  if (epochMs === undefined && !night && Number.isFinite(ctx.gameHour) && ctx.gameHour >= 0 && ctx.gameHour < 24) {
    // G6a's isolated stage supplies a game hour. Anchor it explicitly using G0;
    // production offers supply ctx.now. This route cannot open a night shift.
    epochMs = Math.round(V2_CLOCK_EPOCH_MS + ctx.gameHour / 24 * GAME_DAY_S * 1000); clockSource = 'injected_game_hour';
  }
  if (!Number.isFinite(epochMs) || Math.abs(epochMs) >= 8e15) return ruleError('invalid_time');
  epochMs = Math.trunc(epochMs);
  if (night && !gameTime(epochMs).nightShift) return ruleError('night_closed');
  const weather = ctx.weather;
  if (!weather || typeof weather.state !== 'string' || !weather.state.length || !Number.isFinite(weather.wind) || weather.wind < 0 || weather.wind > 1) return ruleError('invalid_weather');
  const design = ctx.design ?? SERVICE_DESIGN, row = design.rows?.find(r => r.id === 'ngu_dan_song');
  if (!row || !design.catchModel || !design.parameters?.netSink || !design.parameters?.nightNet) return ruleError('invalid_design');
  const random = serviceRandom(seed), activeRank = rank === 'chu' ? 'tho_ca' : rank;
  const role = ctx.role ?? (night ? 'keo_luoi_1' : 'ngu_dan');
  if (!roles.includes(role) || !night && role !== 'ngu_dan') return ruleError('invalid_role');
  const pullers = night ? ctx.groupRoles?.length ?? ctx.pullers ?? design.parameters.nightNet.minPullers : 0;
  if (night && (!Number.isInteger(pullers) || pullers < design.parameters.nightNet.minPullers || pullers > design.parameters.nightNet.maxPullers || roles.indexOf(role) < 1 || roles.indexOf(role) > pullers)) return ruleError('invalid_pullers');
  if (night && ctx.groupRoles !== undefined && (!Array.isArray(ctx.groupRoles) || ctx.groupRoles.length !== pullers ||
      !ctx.groupRoles.every((r, i) => r?.id === `keo_luoi_${i + 1}` && typeof r.npc === 'boolean' && (r.id !== role || r.npc === false)))) return ruleError('invalid_roster');
  const minimumDurationMs = row.shiftMinutes[0] * 60000, maxDurationMs = row.shiftMinutes[1] * 60000;
  const cueLeadMs = design.musician.cueLeadMs, retryDelayMs = design.validation.minReactionMs;
  const durationMs = minimumDurationMs + cueLeadMs;
  // G6 timing proposals (milliseconds): charging is 2 s, the D5 flight is .9 s.
  // All of these live in the stored task and are consumed by both UI and scorer.
  const net = { chargeMs: 2000, flightMs: 900, sinkMs: design.parameters.netSink.sinkMs, spreadDecayMs: cueLeadMs };
  const offer = { position: { x: ctx.position.x, z: ctx.position.z }, gameHour: gameHourFloat(epochMs), weather: { state: weather.state, wind: weather.wind }, clockSource };
  // The percentage parser can emit .7000000000000001 for 70%. Normalize only
  // that binary round-off in the stored copy; the HUD and scorer share it.
  const tolerances = Object.fromEntries(row.beats.map(b => [b.id, JSON.parse(JSON.stringify(b.tolerances), (_k, v) => typeof v === 'number' ? Number(v.toPrecision(15)) : v)]));
  const weights = Object.fromEntries(row.beats.map(b => [b.id, b.weight]));
  const rounds = [];
  if (!night) {
    for (let i = 0; i < 4; i++) {
      const start = minimumDurationMs * i / 4, end = minimumDurationMs * (i + 1) / 4;
      const gear = i % 2 ? 'net' : 'rod', read = cue(start + 2000 + Math.floor(random() * 400), cueLeadMs);
      const actionAtMs = start + 6000 + Math.floor(random() * 700);
      const round = { id: `round_${i + 1}`, gear, read, retrieve: cue(end, cueLeadMs, end + retryDelayMs) };
      if (gear === 'rod') {
        const biteSeed = `${seed}:fishing:rod:${i}`, r = serviceRandom(biteSeed);
        const delay = biteDelayMs(max => Math.floor(r() * max), { hour: offer.gameHour, kind: spot.kind });
        const biteAtMs = actionAtMs + delay;
        Object.assign(round, { cast: cue(actionAtMs, cueLeadMs), biteSeed, biteDelayMs: delay,
          bite: cue(biteAtMs + cueLeadMs, cueLeadMs),
          castEpoch: { biteAt: new Date(epochMs + biteAtMs).toISOString(), expiresAt: new Date(epochMs + biteAtMs + cueLeadMs * 2).toISOString() } });
      } else {
        const power = tolerances.power.perfect.predicates[0], powerTarget = (power.min + power.max) / 2;
        const releaseAtMs = actionAtMs + Math.round(net.chargeMs * powerTarget), apexAtMs = releaseAtMs + net.flightMs;
        Object.assign(round, { hold: cue(actionAtMs, cueLeadMs), release: cue(releaseAtMs, releaseAtMs - (actionAtMs - cueLeadMs)),
          spread: { scheduledMs: releaseAtMs, targetAtMs: apexAtMs, deadlineMs: apexAtMs + cueLeadMs } });
      }
      rounds.push(round);
    }
  }
  const slots = night ? Array.from({ length: pullers }, (_, i) => ({ id: `keo_luoi_${i + 1}`, baseRole: 'keo_luoi', npc: ctx.groupRoles?.[i].npc ?? (ctx.groupTask !== 'night_net' && role !== `keo_luoi_${i + 1}`) })) : [];
  const pulls = night ? makeBeatMap(`${seed}:fishing:night`, { count: pullers * 8, startAtMs: 6000, endAtMs: minimumDurationMs - net.sinkMs - cueLeadMs * 2, cueLeadMs, lanes: pullers, guardMs: cueLeadMs * 2 }).map((b, i) => ({ ...b, id: `pull_${i + 1}`, lane: i % pullers, role: slots[i % pullers].id, baseRole: 'keo_luoi', deadlineMs: b.targetAtMs + cueLeadMs })) : [];
  const catchPolicy = { ...copy(design.catchModel), peakHours: copy(design.catchModel.dawnDuskHours), periodHours: copy(design.periodHours), weatherMap: copy(design.weatherMap) };
  // G6a projects ngu_dan_song.peakHours from jobs.json into dawnDuskHours.
  // A host can pass a newer parsed jobs table at offer; replay uses this copy.
  if (ctx.jobsTable !== undefined) {
    const job = ctx.jobsTable?.rows?.find(r => r.id === 'ngu_dan_song');
    if (!job || !Array.isArray(job.peakHours)) return ruleError('invalid_jobs_table');
    catchPolicy.peakHours = copy(job.peakHours);
  }
  const maxEvents = (night ? pulls.filter(b => b.role === role).length + 3 : rounds.length * 6 + 1);
  const task = { version: 1, kind: 'service_task', jobId: 'ngu_dan_song', seed, rank, activeRank, role, baseRole: night ? 'keo_luoi' : 'ngu_dan', mode: night ? 'night_net' : 'rod_net',
    epochMs, offer, spot: { id: spot.id, kind: spot.kind, water: spot.water, x: spot.x, z: spot.z, cx: spot.cx, cz: spot.cz, yaw: spot.yaw, waterY: spot.waterY, poolWaters: [...waters] },
    boat: rank === 'hoc_viec' ? null : { id: 'wooden_river_boat', ...copy(design.props.wooden_river_boat.dims), bowEyePort: 'D7/G5f' },
    rounds, pulls, slots, waterCue: night ? cue(2000, cueLeadMs) : null, retrieval: night ? cue(minimumDurationMs, cueLeadMs) : null,
    completion: cue(durationMs, cueLeadMs, maxDurationMs), minimumDurationMs, durationMs, maxDurationMs, cueLeadMs, retryDelayMs,
    net, tolerances, weights, stimulusToleranceMs: design.stimulusToleranceMs, validation: copy(design.validation), grades: copy(design.scoring.grades), frame: copy(design.frame),
    catchPolicy, catchPool: RIVER_FISH.filter(r => waters.includes(r.catchRules.water)).map(r => copy(r)),
    props: row.props.map(id => ({ id, ...copy(design.props[id]) })), cameraPreset: night ? row.camera.alt[0] : row.camera.default,
    stimuli: night ? pulls : rounds.flatMap(r => [r.read, r.gear === 'rod' ? r.cast : r.hold, r.gear === 'rod' ? r.bite : r.spread, r.retrieve]),
    proposal: { source: 'G6a jobs_service proposals', roundCount: 4, nightBeatsPerSlot: 8, chargeMs: net.chargeMs, flightMs: net.flightMs, cueLeadMs, personalScoreOnly: true, groupAuthority: 'G2/G6f' },
    logLimits: { maxEvents, eventBytes: design.logEventBytes, maxBytes: maxEvents * (design.logEventBytes + 1) + 1, authorityTotalsPendingG2: true } };
  return isFishingTask(task) ? freezeData(task) : ruleError('invalid_design');
});

// The hold cue remains the release reaction origin. Apex and bite origins are
// derived from their preceding VERIFIED release/cast plus stored task delays.
export const fishingCue = Object.freeze((task, event, events = []) => {
  const p = event?.payload, kind = event?.kind;
  if (kind === 'complete') return task.completion.scheduledMs;
  if (kind === 'retrieve_net') return task.retrieval?.scheduledMs;
  if (kind === 'pull') return task.pulls.find(b => b.id === p?.beatId)?.scheduledMs;
  if (kind === 'read_water' && task.mode === 'night_net') return p?.roundId === 'night' ? task.waterCue.scheduledMs : NaN;
  const r = task.rounds.find(r => r.id === p?.roundId); if (!r) return NaN;
  if (kind === 'read_water') return r.read.scheduledMs;
  if (kind === 'rod_cast') return r.cast?.scheduledMs;
  if (kind === 'press' || kind === 'release') return r.hold?.scheduledMs;
  if (kind === 'retrieve') return r.retrieve.scheduledMs;
  const previous = action => events.find(e => e.kind === action && e.payload?.roundId === r.id);
  if (kind === 'hook') return previous('rod_cast') ? previous('rod_cast').atMs + r.biteDelayMs : NaN;
  if (kind === 'spread') return previous('release')?.atMs ?? NaN;
  return NaN;
});
export const rodPhase = Object.freeze((task, round, elapsedMs, castAtMs = round?.cast?.targetAtMs) => {
  if (!round?.castEpoch || !finite(task?.epochMs, elapsedMs, castAtMs)) return 'unsynced';
  const offset = castAtMs - round.cast.targetAtMs;
  const cast = offset ? { biteAt: new Date(Date.parse(round.castEpoch.biteAt) + offset).toISOString(), expiresAt: new Date(Date.parse(round.castEpoch.expiresAt) + offset).toISOString() } : round.castEpoch;
  return castPhase(cast, task.epochMs + elapsedMs);
});

function evaluate(events, task, nowMs) {
  const invalid = code => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags: [code] });
  if (!isFishingTask(task)) return invalid('invalid_task');
  if (!Array.isArray(events) || events.length > task.logLimits.maxEvents || !Number.isFinite(nowMs) || nowMs < 0 || nowMs > task.maxDurationMs) return invalid('invalid_events');
  try { if (utf8(events) > task.logLimits.maxBytes) return invalid('log_limit'); } catch { return invalid('invalid_events'); }
  const grades = new Map(), flags = [], seen = new Set(), verified = [];
  let previous = -1, index = 0, stage = 'read', held = null, completed = false, nightRead = false, netRetrieved = false;
  for (const e of events) {
    if (!exact(e, ['atMs', 'reactionMs', 'kind', 'payload']) || !finite(e.atMs, e.reactionMs) || e.atMs < 0 || e.atMs <= previous || e.atMs > nowMs || e.reactionMs < 0 || utf8(e) > task.logLimits.eventBytes) return invalid('invalid_envelope');
    if (completed) return invalid('after_completion');
    const keys = e.kind === 'pull' ? ['beatId', 'lane', 'role'] : ['complete', 'retrieve_net'].includes(e.kind) ? ['role'] : ['roundId', 'role'];
    if (!exact(e.payload, keys) || e.payload.role !== task.role) return invalid('invalid_action');
    const origin = fishingCue(task, e, verified);
    if (!checkStimulus(e, { scheduledMs: origin }, task.stimulusToleranceMs).ok) return invalid('stimulus_mismatch');
    if (e.reactionMs < task.validation.minReactionMs) return invalid('reaction');
    if (e.kind === 'complete') {
      if (e.atMs < task.durationMs || task.mode === 'rod_net' && index !== task.rounds.length || task.mode === 'night_net' && !netRetrieved) return invalid('missing_steps');
      completed = true;
    } else if (task.mode === 'night_net') {
      if (e.kind === 'read_water') {
        if (nightRead || e.payload.roundId !== 'night' || e.atMs > task.waterCue.deadlineMs) return invalid('invalid_read'); nightRead = true;
      } else if (!nightRead || netRetrieved) return invalid('invalid_chain');
      else if (e.kind === 'pull') {
        const b = task.pulls.find(b => b.id === e.payload.beatId);
        if (!b || b.role !== task.role || seen.has(b.id) || e.payload.lane !== b.lane || e.atMs > b.deadlineMs) return invalid('invalid_pull');
        grades.set(b.id, gradeTap(e.atMs - b.targetAtMs, task.tolerances.pull)); seen.add(b.id);
      } else if (e.kind === 'retrieve_net') {
        if (e.atMs < task.retrieval.targetAtMs) return invalid('early_retrieve'); netRetrieved = true;
      } else return invalid('unknown_event');
    } else {
      const r = task.rounds[index]; if (!r || e.payload.roundId !== r.id || seen.has(`${r.id}:${e.kind}`)) return invalid('invalid_chain');
      if (e.kind === 'read_water') {
        if (stage !== 'read' || e.atMs > r.read.deadlineMs) return invalid('invalid_read'); stage = 'cast';
      } else if (e.kind === 'rod_cast') {
        if (r.gear !== 'rod' || stage !== 'cast' || e.atMs > r.cast.deadlineMs) return invalid('invalid_cast'); stage = 'bite';
      } else if (e.kind === 'hook') {
        const cast = verified.find(v => v.kind === 'rod_cast' && v.payload.roundId === r.id);
        if (r.gear !== 'rod' || stage !== 'bite' || rodPhase(task, r, e.atMs, cast?.atMs) !== 'bite') return invalid('invalid_hook');
        grades.set(`${r.id}:rod`, gradeTap(e.atMs - (origin + task.cueLeadMs), task.tolerances.pull)); stage = 'retrieve';
      } else if (e.kind === 'press') {
        if (r.gear !== 'net' || stage !== 'cast' || held || e.atMs > r.hold.deadlineMs) return invalid('invalid_hold'); held = { atMs: e.atMs, roundId: r.id }; stage = 'held';
      } else if (e.kind === 'release') {
        if (r.gear !== 'net' || stage !== 'held' || !held || held.roundId !== r.id || e.atMs - held.atMs > task.net.chargeMs || e.atMs <= held.atMs) return invalid('invalid_hold');
        grades.set(`${r.id}:power`, gradeBeat({ powerRatio: (e.atMs - held.atMs) / task.net.chargeMs }, task.tolerances.power)); held = null; stage = 'apex';
      } else if (e.kind === 'spread') {
        if (r.gear !== 'net' || stage !== 'apex' || e.atMs > origin + task.net.flightMs + task.cueLeadMs) return invalid('invalid_spread');
        const timingErrorMs = e.atMs - origin - task.net.flightMs;
        grades.set(`${r.id}:spread`, gradeBeat({ timingErrorMs, spreadRatio: Math.max(0, 1 - Math.abs(timingErrorMs) / task.net.spreadDecayMs) }, task.tolerances.spread)); stage = 'retrieve';
      } else if (e.kind === 'retrieve') {
        if (e.atMs < r.retrieve.targetAtMs || held) return invalid('early_retrieve');
        if (stage === 'bite') {
          const cast = verified.find(v => v.kind === 'rod_cast' && v.payload.roundId === r.id);
          if (rodPhase(task, r, e.atMs, cast?.atMs) !== 'expired') return invalid('missing_hook');
        } else if (stage === 'apex') {
          const release = verified.find(v => v.kind === 'release' && v.payload.roundId === r.id);
          if (!release || e.atMs <= release.atMs + task.net.flightMs + task.cueLeadMs + task.net.sinkMs) return invalid('missing_spread');
        } else if (stage !== 'retrieve') return invalid('missing_steps');
        if (r.gear === 'net') {
          const release = verified.find(v => v.kind === 'release' && v.payload.roundId === r.id);
          if (!release || e.atMs < release.atMs + task.net.flightMs + task.net.sinkMs) return invalid('net_not_sunk');
        }
        index++; stage = 'read';
      } else return invalid('unknown_event');
      seen.add(`${r.id}:${e.kind}`);
    }
    previous = e.atMs; verified.push(e);
  }
  const beats = task.mode === 'night_net' ? task.pulls.filter(b => b.role === task.role).map(b => ({ id: b.id, grade: grades.get(b.id) ?? 'miss', weight: task.weights.pull })) : task.rounds.flatMap(r => r.gear === 'rod' ? [{ id: `${r.id}:rod`, grade: grades.get(`${r.id}:rod`) ?? 'miss', weight: task.weights.pull }] : ['power', 'spread'].map(k => ({ id: `${r.id}:${k}`, grade: grades.get(`${r.id}:${k}`) ?? 'miss', weight: task.weights[k] })));
  const quality = beatQuality(beats, task.grades); if (!Number.isFinite(quality)) return invalid('invalid_grades');
  if (!completed) flags.push('missing_completion'); if (held) flags.push('unpaired_hold');
  return freezeData({ quality, valid: flags.length === 0, flags, beats, state: { completed, roundIndex: index, stage, holding: held, nightRead, netRetrieved, previousAtMs: previous, nowMs } });
}
export const fishingProgress = Object.freeze((events, task, nowMs = events?.at?.(-1)?.atMs ?? 0) => evaluate(events, task, nowMs));
export const fisherPlugin = definePlugin({ id: 'ngu_dan_song', group: 'service', roles, groupRoles: freezeData(roles.slice(1)), makeTask,
  score: (events, task) => evaluate(events, task, events?.at?.(-1)?.atMs ?? 0),
  minDurationS: task => isFishingTask(task) ? Math.max(task.minimumDurationMs, task.durationMs) / 1000 : 0 });
