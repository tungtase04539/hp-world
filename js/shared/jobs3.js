import { JOB_IDS as IDS } from './quest3_catalog.js';

export const JOB_IDS = IDS;
export const JOB_XP_THRESHOLDS = Object.freeze([0, 150, 400, 800, 1400, 2300, 3500, 5200, 7500, 10500]);

export function jobLevel(xp) {
  if (!Number.isSafeInteger(xp) || xp < 0) return 1;
  for (let i = JOB_XP_THRESHOLDS.length - 1; i > 0; i--) if (xp >= JOB_XP_THRESHOLDS[i]) return i + 1;
  return 1;
}

export function jobAvailable(id, { xe2BikeSeatReady = false, xe2CarSeatReady = false, dosonReady = false } = {}) {
  if (!JOB_IDS.includes(id)) return false;
  if (id === 'xeom') return xe2BikeSeatReady === true;
  if (id === 'taxi') return xe2CarSeatReady === true;
  if (id === 'fisher') return dosonReady === true;
  return true;
}

export const JOB_VARIANTS = Object.freeze(Object.fromEntries(JOB_IDS.map(id => [id, Object.freeze([1, 5, 10].map(level => Object.freeze({ id: `job.${id}.l${level}`, level })))])));

export function jobVariant(id, level) {
  if (!JOB_IDS.includes(id) || !Number.isSafeInteger(level) || level < 1 || level > 10) return null;
  return JOB_VARIANTS[id][level >= 10 ? 2 : level >= 5 ? 1 : 0];
}

export function jobWage({ base, minutesWorked = 0, earnedToday = 0, dailyCap = 1500000, secondJob = false, afkMs = 0, starter = false } = {}) {
  if (![base, minutesWorked, earnedToday, dailyCap, afkMs].every(Number.isFinite) || base < 0 || minutesWorked < 0 || earnedToday < 0 || dailyCap < 1 || afkMs < 0) return 0;
  if (afkMs >= 300000) return 0;
  let factor = minutesWorked >= 240 ? 0.4 : minutesWorked >= 150 ? 0.7 : 1;
  if (earnedToday >= dailyCap) factor *= 0.5;
  if (secondJob) factor *= 1.1;
  return Math.max(starter ? 30000 : 0, Math.floor(base * factor));
}
