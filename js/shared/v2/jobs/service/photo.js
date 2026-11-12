import { definePlugin } from '../../jobs_api.js';
import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { gameHourFloat, gameTime } from '../../clock.js';
import { CHECKINS } from '../../../../shared/life2.js';
import { SERVICE_DESIGN } from './design.js';
import { serviceRandom, gradeBeat, beatQuality, checkStimulus } from './common.js';
import { shotMetrics, encodeShot, decodeShot, subjectBounds } from './photo_geom.js';
import { tourSim } from './tour_sim.js';

// Editable G6c staging proposals; D5 bands/limits are always read from G6a.
export const PHOTO_PROPOSALS = freezeData({ subjectRadiusM: .85, subjectHeightM: 1, groupSpacingM: 1.2, offsetM: [3, 5], frameHalfFovFraction: .9, sensorHeightMm: 24, lightFrontDeg: 60, lightBackDeg: 120, poseReactionMs: 500, deliveryLeadMs: 2000, deliveryReactionMs: 500, previewFov: 50, previewFill: .45 });
export const PHOTO_POSES = freezeData({ solo: [{ id: 'pose-dung-nghieng', vi: 'Đứng nghiêng' }, { id: 'pose-nhin-qua-vai', vi: 'Nhìn qua vai' }, { id: 'pose-tay-chi-xa', vi: 'Tay chỉ xa' }], group: [{ id: 'pose-hai-nguoi-nam-tay', vi: 'Nắm tay' }, { id: 'pose-hai-nguoi-tua-vai', vi: 'Tựa vai' }, { id: 'pose-nhom-xep-hang', vi: 'Xếp hàng' }] });
const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu'];
const keys = (o, list) => o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).length === list.length && list.every(k => Object.hasOwn(o, k));
const point = t => t && [t.x, t.y, t.z, t.subjectRadiusM].every(Number.isFinite) && t.subjectRadiusM > 0;
const predicate = (t, metric) => t?.perfect?.predicates?.find(p => p.metric === metric);
const finiteData = v => v === null || ['string', 'boolean'].includes(typeof v) || typeof v === 'number' && Number.isFinite(v) || typeof v === 'object' && Object.values(v).every(finiteData);
const ordinary = t => t?.version === 1 && t.kind === 'service_task' && t.jobId === 'chup_anh' && t.role === 'tho_anh' && ranks.includes(t.rank) && ranks.includes(t.activeRank) && point(t.subject) && Array.isArray(t.subjects) && t.subjects.length > 0 && t.subjects.every(point) && point(t.background) && Number.isInteger(t.maxShots) && t.maxShots > 0 && t.maxShots <= SERVICE_DESIGN.parameters.photoShots.maxShots && t.brief && Number.isInteger(t.brief.poseIndex) && t.brief.poseIndex >= 0 && t.brief.poseIndex < 3 && [t.minimumDurationMs, t.durationMs, t.maxDurationMs, t.actionDelayMs, t.stimulusToleranceMs, t.gameHour, t.poseCue?.scheduledMs, t.poseCue?.targetAtMs, t.delivery?.scheduledMs, t.delivery?.targetAtMs].every(Number.isFinite) && t.minimumDurationMs > 0 && t.durationMs >= t.minimumDurationMs && t.durationMs <= t.maxDurationMs && t.gameHour >= 0 && t.gameHour < 24 && t.delivery.targetAtMs === t.durationMs && t.delivery.scheduledMs < t.durationMs && t.tolerances && t.grades && t.logLimits;

const makeTask = ruleFunction((seed, rank, ctx = {}) => {
  if (!ranks.includes(rank)) return ruleError('rank_locked');
  if (!ctx || typeof ctx !== 'object' || (ctx.role !== undefined && ctx.role !== 'tho_anh')) return ruleError('invalid_role');
  const rng = serviceRandom(seed), design = ctx.design ?? SERVICE_DESIGN, row = design.rows?.find(r => r.id === 'chup_anh'), p = { ...PHOTO_PROPOSALS, ...ctx.photoTuning };
  const owner = SERVICE_DESIGN.rows.find(r => r.id === 'chup_anh');
  p.actionDelayMs ??= design.validation?.minReactionMs;
  if (!row || design.logEventBytes !== SERVICE_DESIGN.logEventBytes || JSON.stringify(row.shiftMinutes) !== JSON.stringify(owner.shiftMinutes) || !finiteData(p) || ![p.subjectRadiusM, p.groupSpacingM, p.sensorHeightMm, p.poseReactionMs, p.deliveryLeadMs, p.deliveryReactionMs].every(n => Number.isFinite(n) && n > 0) || !Array.isArray(p.offsetM) || p.offsetM.length !== 2 || p.offsetM[0] < 0 || p.offsetM[1] < p.offsetM[0] || p.frameHalfFovFraction <= 0 || p.frameHalfFovFraction > 1 || p.previewFov <= 0 || p.previewFov >= 180 || p.previewFill <= 0 || p.previewFill >= 1 || p.actionDelayMs < 0 || p.lightFrontDeg < 0 || p.lightBackDeg < p.lightFrontDeg || p.lightBackDeg > 180) return ruleError('invalid_design');
  const gameHour = ctx.gameHour ?? (Number.isFinite(ctx.nowMs) && gameTime(ctx.nowMs).ok !== false ? gameHourFloat(ctx.nowMs) : NaN);
  if (!Number.isFinite(gameHour) || gameHour < 0 || gameHour >= 24) return ruleError('invalid_context');
  const day = gameHour >= 6 && gameHour < 18, rain = design.weatherMap.mua.states.includes(ctx.weatherState ?? ctx.weather?.state);
  const activeRank = rank === 'chu' ? row.rankContent.chu.useRank : rank;
  if (activeRank === 'hoc_viec' && !day || activeRank === 'tho_ca' && day && !rain) return ruleError('no_eligible_brief');
  const eligible = CHECKINS.filter(c => day ? !c.night : true), checkin = eligible[Math.floor(rng() * eligible.length)];
  const range = row.rankContent[activeRank]?.subjects ?? row.rankContent.tho.subjects, count = range[0] + Math.floor(rng() * (range[1] - range[0] + 1));
  const bearing = rng() * Math.PI * 2, offset = p.offsetM[0] + rng() * (p.offsetM[1] - p.offsetM[0]);
  const center = { x: checkin.x + Math.sin(bearing) * offset, y: p.subjectHeightM, z: checkin.z + Math.cos(bearing) * offset };
  const subjects = Array.from({ length: count }, (_, i) => ({ id: `person-${i}`, x: center.x + Math.cos(bearing) * (i - (count - 1) / 2) * p.groupSpacingM, y: center.y, z: center.z - Math.sin(bearing) * (i - (count - 1) / 2) * p.groupSpacingM, subjectRadiusM: p.subjectRadiusM }));
  const subject = { ...center, subjectRadiusM: p.subjectRadiusM + (count - 1) / 2 * p.groupSpacingM };
  const tolerances = structuredClone(row.beats[0].tolerances);
  // APPROACH final cross-check supersedes the D5 subject+time good wording.
  tolerances.good.predicates = tolerances.good.predicates.filter(v => v.metric !== 'timeRow');
  const size = predicate(tolerances, 'subjectFill'), level = predicate(tolerances, 'horizonDeg');
  if (!size || !level) return ruleError('invalid_design');
  const geometry = { frameHalfFovFraction: p.frameHalfFovFraction, sensorHeightMm: p.sensorHeightMm, maxRollDeg: level.value, sizeMin: size.min, sizeMax: size.max, lightFrontDeg: p.lightFrontDeg, lightBackDeg: p.lightBackDeg };
  const dist = subject.subjectRadiusM / Math.tan(p.previewFill * p.previewFov * Math.PI / 360);
  const camera = { x: center.x + Math.sin(bearing) * dist, y: center.y, z: center.z + Math.cos(bearing) * dist, qx: 0, qy: Math.sin(bearing / 2), qz: 0, qw: Math.cos(bearing / 2), fov: p.previewFov };
  const minimumDurationMs = row.shiftMinutes[0] * 60000, maxDurationMs = row.shiftMinutes[1] * 60000, durationMs = minimumDurationMs + p.deliveryReactionMs;
  const maxShots = design.parameters.photoShots.maxShots, maxEvents = 2 * maxShots + 3;
  const task = { version: 1, kind: 'service_task', jobId: 'chup_anh', role: 'tho_anh', seed, rank, activeRank, variant: activeRank === 'tho_ca' ? (day ? 'rain' : 'night') : count === 1 ? 'portrait_day' : 'group',
    checkinId: checkin.id, checkinName: { vi: checkin.vi, en: checkin.en }, subjects, subject, background: { x: checkin.x, y: p.subjectHeightM, z: checkin.z, subjectRadiusM: p.subjectRadiusM }, gameHour,
    brief: { poseIndex: Math.floor(rng() * PHOTO_POSES.solo.length), light: null, backgroundRequired: true, tripod: activeRank === 'tho_ca' }, poses: structuredClone(count === 1 ? PHOTO_POSES.solo : PHOTO_POSES.group), geometry, zoom: structuredClone(design.parameters.photoZoom), maxShots,
    poseCue: { id: 'pose', scheduledMs: 0, targetAtMs: p.poseReactionMs }, actionDelayMs: p.actionDelayMs,
    delivery: { id: 'delivery', scheduledMs: minimumDurationMs - p.deliveryLeadMs, targetAtMs: durationMs }, minimumDurationMs, maxDurationMs, durationMs,
    stimuli: [{ id: 'pose', scheduledMs: 0 }, { id: 'delivery', scheduledMs: minimumDurationMs - p.deliveryLeadMs }],
    tolerances, weight: row.beats[0].weight, grades: structuredClone(design.scoring.grades), stimulusToleranceMs: design.stimulusToleranceMs, validation: structuredClone(design.validation), frame: structuredClone(design.frame),
    tuning: structuredClone(p), view: { camera, position: { x: camera.x, y: 0, z: camera.z }, landmarkId: checkin.id, tags: [] },
    logLimits: { maxEvents, eventBytes: design.logEventBytes, maxBytes: maxEvents * (design.logEventBytes + 1) + 1, authorityTotalsPendingG2: true }, provisional: true };
  if (ctx.tour) {
    if (ctx.tour.task?.kind !== 'service_task' || ctx.tour.task.jobId !== 'huong_dan' || !Array.isArray(ctx.tour.actions)) return ruleError('invalid_tour_context');
    task.tour = { task: structuredClone(ctx.tour.task), actions: structuredClone(ctx.tour.actions), subjectRadiusM: p.subjectRadiusM };
    const sim = tourSim(task.tour.task, task.tour.actions, 0);
    if (sim?.ok === false) return ruleError('invalid_tour_context');
    task.subjects = sim.tourists.map(t => ({ id: t.id, ...t.position, subjectRadiusM: p.subjectRadiusM }));
    task.subject = subjectBounds(task.subjects); task.poses = structuredClone(PHOTO_POSES.group);
    const center = task.subject, dist = center.subjectRadiusM / Math.tan(p.previewFill * p.previewFov * Math.PI / 360);
    task.view.camera = { ...camera, x: center.x + Math.sin(bearing) * dist, y: center.y, z: center.z + Math.cos(bearing) * dist };
    task.view.position = { x: task.view.camera.x, y: 0, z: task.view.camera.z };
    task.brief.backgroundRequired = false; task.brief.groupTour = true;
  }
  const preview = decodeShot(encodeShot({ ...task.view, width: 1600, height: 900 }, 1));
  if (preview?.ok === false) return ruleError('invalid_design');
  task.brief.light = shotMetrics(task, { ...preview, atMs: 0 }).lightClass;
  return ordinary(task) && finiteData(task) ? freezeData(task) : ruleError('invalid_design');
});

const score = ruleFunction((events, task) => {
  const invalid = code => freezeData({ quality: SERVICE_DESIGN.scoring.grades.miss, valid: false, flags: [code] });
  if (!ordinary(task) || !finiteData(task) || task.logLimits.eventBytes !== SERVICE_DESIGN.logEventBytes || task.maxDurationMs > SERVICE_DESIGN.rows.find(r => r.id === 'chup_anh').shiftMinutes[1] * 60000) return invalid('invalid_task');
  if (!Array.isArray(events) || !events.length || events.length > task.logLimits.maxEvents) return invalid('invalid_events');
  let previous = -1, poseIndex = null, tripod = false, shots = 0, delivered = false, chosen = null;
  const metrics = new Map();
  for (const e of events) {
    if (!keys(e, ['atMs', 'reactionMs', 'kind', 'payload']) || !Number.isSafeInteger(e.atMs) || !Number.isSafeInteger(e.reactionMs) || e.atMs < 0 || e.atMs <= previous || e.atMs > task.maxDurationMs || e.reactionMs < 0 || new TextEncoder().encode(JSON.stringify(e)).length > task.logLimits.eventBytes) return invalid('invalid_envelope');
    if (delivered) return invalid('invalid_chain');
    const stimulus = e.kind === 'deliver' ? task.delivery : previous < 0 ? task.poseCue : { scheduledMs: previous + task.actionDelayMs };
    if (!checkStimulus(e, stimulus, task.stimulusToleranceMs).ok) return invalid('stimulus_mismatch');
    if (e.kind === 'pose') {
      if (!keys(e.payload, ['i']) || !Number.isInteger(e.payload.i) || e.payload.i < 0 || e.payload.i >= 3) return invalid('invalid_pose');
      if (poseIndex === e.payload.i) return invalid('duplicate_pose');
      poseIndex = e.payload.i;
    } else if (e.kind === 'tripod') {
      if (poseIndex === null || !keys(e.payload, ['on']) || ![0, 1].includes(e.payload.on)) return invalid('invalid_tripod');
      if (tripod === (e.payload.on === 1)) return invalid('duplicate_tripod');
      tripod = e.payload.on === 1;
    } else if (e.kind === 'shot') {
      if (poseIndex === null || shots >= task.maxShots || e.payload?.s !== shots + 1) return invalid('invalid_shot_ordinal');
      const shot = decodeShot(e.payload);
      if (shot?.ok === false) return invalid(shot.code);
      shots++; const m = shotMetrics(task, { ...shot, atMs: e.atMs }, { poseIndex, tripod });
      if (m?.ok === false) return invalid('invalid_metrics');
      metrics.set(shots, m);
    } else if (e.kind === 'deliver') {
      if (!keys(e.payload, ['s']) || !Number.isInteger(e.payload.s) || !metrics.has(e.payload.s) || e.atMs < task.durationMs) return invalid('invalid_delivery');
      chosen = metrics.get(e.payload.s); delivered = true;
    } else return invalid('unknown_event');
    previous = e.atMs;
  }
  if (!delivered || !chosen) return invalid('missing_delivery');
  const quality = beatQuality([{ grade: gradeBeat(chosen, task.tolerances), weight: task.weight }], task.grades);
  return Number.isFinite(quality) ? freezeData({ quality, valid: true, flags: [] }) : invalid('invalid_grade');
});

export const photoPlugin = definePlugin({ id: 'chup_anh', group: 'service', roles: ['tho_anh'], makeTask, score, minDurationS: t => ordinary(t) ? Math.max(t.minimumDurationMs, t.durationMs) / 1000 : 0 });
