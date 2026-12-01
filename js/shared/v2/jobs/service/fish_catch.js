import { freezeData, ruleError, ruleFunction } from '../../econ.js';
import { SERVICE_DESIGN, RIVER_FISH } from './design.js';
import { serviceRandom } from './common.js';
import { validFishingPool } from './fishing.js';

const positive = n => Number.isFinite(n) && n > 0;
const hoursValid = ranges => Array.isArray(ranges) && ranges.every(r => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] >= 0 && r[0] < r[1] && r[1] <= 24);
const inHours = (hour, ranges) => ranges.some(([start, end]) => hour >= start && hour < end);

function validPolicy(p) {
  try {
    if (!p || !['common', 'rare', 'bestPeriodMultiplier', 'bestWeatherMultiplier'].every(k => positive(p[k]))) return false;
    if (!Number.isSafeInteger(p.maxRare) || p.maxRare < 0 || p.maxRare > SERVICE_DESIGN.catchModel.maxRare || !Number.isSafeInteger(p.dawnDuskExtra) || p.dawnDuskExtra < 0 || p.dawnDuskExtra > RIVER_FISH.length || !hoursValid(p.peakHours)) return false;
    if (!p.periodHours || Object.values(p.periodHours).some(v => !hoursValid([v]))) return false;
    if (!p.weatherMap || !Object.values(p.weatherMap).every(w => w && (Array.isArray(w.states) && w.states.length > 0 && w.states.every(s => typeof s === 'string') || Number.isFinite(w.minWind) && w.minWind >= 0 && w.minWind <= 1))) return false;
    if (!Array.isArray(p.countBands) || !p.countBands.length || p.countBands.at(-1).below !== null) return false;
    let previous = -Infinity;
    return p.countBands.every((b, i) => {
      if (!Number.isSafeInteger(b.count) || b.count < 1 || b.count > RIVER_FISH.length) return false;
      if (b.below === null) return i === p.countBands.length - 1;
      if (!Number.isFinite(b.below) || b.below <= previous) return false;
      previous = b.below; return true;
    });
  } catch { return false; }
}

// Uses only the stored offer, catalogue pool, seed and FINAL verified quality.
// The caller must gate on a valid finished task; quality 0 never becomes a catch.
// Each category is a boolean match, so overlapping tags multiply only once.
export const rollCatches = ruleFunction(({ task, quality } = {}) => {
  const min = SERVICE_DESIGN.scoring.grades.miss, max = SERVICE_DESIGN.scoring.grades.perfect;
  if (!Number.isFinite(quality) || quality < min || quality > max) return ruleError('invalid_quality');
  if (task?.kind !== 'service_task' || task.jobId !== 'ngu_dan_song' || task.version !== 1 ||
      !(typeof task.seed === 'string' && task.seed.length || Number.isInteger(task.seed) && task.seed >= 0 && task.seed <= 0xffffffff) ||
      !validFishingPool(task) || !validPolicy(task.catchPolicy)) return ruleError('invalid_catch_task');
  const { offer, catchPolicy: policy, catchPool: pool } = task;
  if (!offer || !Number.isFinite(offer.gameHour) || offer.gameHour < 0 || offer.gameHour >= 24 || !offer.weather || typeof offer.weather.state !== 'string' || !Number.isFinite(offer.weather.wind) || offer.weather.wind < 0 || offer.weather.wind > 1) return ruleError('invalid_offer');
  if (!pool.every(r => r.catchRules.bestPeriods.every(tag => Object.hasOwn(policy.periodHours, tag)) && r.catchRules.bestWeather.every(tag => Object.hasOwn(policy.weatherMap, tag)))) return ruleError('invalid_catch_pool');
  const band = policy.countBands.find(b => b.below === null || quality < b.below);
  if (!band) return ruleError('invalid_catch_policy');
  const count = band.count + (inHours(offer.gameHour, policy.peakHours) ? policy.dawnDuskExtra : 0);
  const random = serviceRandom(`${task.seed}:fishing:catches`);
  const weighted = pool.map(row => {
    const period = row.catchRules.bestPeriods.some(tag => inHours(offer.gameHour, [policy.periodHours[tag]]));
    const weather = row.catchRules.bestWeather.some(tag => {
      const rule = policy.weatherMap[tag];
      return rule.states?.includes(offer.weather.state) || Number.isFinite(rule.minWind) && offer.weather.wind >= rule.minWind;
    });
    const weight = (row.rare ? policy.rare : policy.common) * (period ? policy.bestPeriodMultiplier : 1) * (weather ? policy.bestWeatherMultiplier : 1);
    return { row, weight };
  });
  if (weighted.some(w => !positive(w.weight))) return ruleError('invalid_catch_weights');
  const catches = []; let rares = 0;
  for (let idx = 0; idx < count; idx++) {
    // Remove the entire rare category, including uncaught rare species.
    const eligible = weighted.filter(w => !w.row.rare || rares < policy.maxRare);
    const total = eligible.reduce((sum, w) => sum + w.weight, 0);
    if (!positive(total)) return ruleError('empty_catch_pool');
    let pick = random() * total, selected = eligible.at(-1).row;
    for (const item of eligible) { pick -= item.weight; if (pick < 0) { selected = item.row; break; } }
    const u = random(), [minG, maxG] = selected.weightG;
    const weightG = Math.round(minG + (maxG - minG) * u * u);
    if (selected.rare) rares++;
    catches.push({ idx, speciesId: selected.id, soId: selected.soId, weightG, rare: selected.rare });
  }
  return freezeData(catches);
});
