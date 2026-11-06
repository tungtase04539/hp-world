import { jobLevel, JOB_XP_THRESHOLDS } from '../../jobs3.js';
import { rankOf, ruleFunction, freezeData, ruleError } from '../econ.js';
import { validId } from '../ids.js';
import { eventModifiers } from '../events.js';

const rowOf = (tables, id) => validId('job', id) && tables?.jobs?.rows?.find(r => r.id === id);
const inHours = (hour, start, end) => start < end ? hour >= start && hour < end : hour >= start || hour < end;

export const jobRankState = ruleFunction((tables, {xp = 0, hasVenue = false, jobId} = {}) => {
  const row = rowOf(tables, jobId);
  if (!row || !Number.isSafeInteger(xp) || xp < 0) return ruleError('invalid_job_xp');
  const level = jobLevel(xp), nextXp = JOB_XP_THRESHOLDS[level] ?? null;
  const floor = JOB_XP_THRESHOLDS[level - 1];
  return freezeData({level, rank: rankOf(level, {hasVenue, rankCap: row.rankCap}), xp, nextXp,
    progress: nextXp === null ? 1 : (xp - floor) / (nextXp - floor)});
});

export const shiftModifiers = ruleFunction((tables, {jobId, gameHour, weather, streetEvents} = {}) => {
  const row = rowOf(tables, jobId);
  if (!row || !Number.isFinite(gameHour) || gameHour < 0 || gameHour >= 24) return ruleError('invalid_job_hour');
  const modifiers = [];
  if (row.peakHours.some(([start, end]) => inHours(gameHour, start, end))) modifiers.push(row.peakBonus);
  if (inHours(gameHour, 22, 6)) modifiers.push(tables.economy.nightBonus);
  const key = typeof weather === 'string' ? weather : weather?.key;
  if (typeof key === 'string' && Object.hasOwn(row.weatherModifiers, key)) modifiers.push(row.weatherModifiers[key]);
  if (tables.events && Array.isArray(streetEvents)) {
    const extra = eventModifiers(tables.events, streetEvents, jobId);
    if (!Array.isArray(extra)) return extra;
    modifiers.push(...extra);
  }
  return freezeData(modifiers);
});

export const shiftWindowOpen = ruleFunction((tables, {jobId, rank, gameHour} = {}) => {
  const row = rowOf(tables, jobId), order = tables?.ranks?.rows?.map(r => r.id) ?? [];
  if (!row || !order.includes(rank) || !Number.isFinite(gameHour) || gameHour < 0 || gameHour >= 24) return false;
  return row.shiftWindows.some(w => inHours(gameHour, w.start, w.end) && order.indexOf(rank) >= order.indexOf(w.minRank));
});

export const jobOfferable = ruleFunction((tables, {jobId, flags = {}} = {}) => {
  const row = rowOf(tables, jobId);
  return !!row && (row.seaGated !== true || flags.seaOpen === true);
});
