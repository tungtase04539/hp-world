import { GAME_DAY_S } from './clock.js';
import { ruleFunction, freezeData, ruleError, clampQuality } from './econ.js';
const finite = (...xs) => xs.every(Number.isFinite);
const clamp = n => Math.max(0, Math.min(100, n));
export const lazyValue = ruleFunction((value, ratePerSecond, seconds) => finite(value, ratePerSecond, seconds) && seconds >= 0 ? clamp(value + ratePerSecond * seconds) : 0);
export const evaluateNeeds = ruleFunction((table, state, { seconds, mode = 'active', online = true } = {}) => {
  if (!finite(table?.hungerGameDays, table?.idleHungerMul, table?.sleepFullSeconds) || !table?.energyPerMinute || !finite(seconds, state?.hunger, state?.energy) || seconds < 0 || !['active','idle','heavy','running','bench','sleep'].includes(mode) || typeof online !== 'boolean') return ruleError('invalid_needs');
  const dt = online ? seconds : 0;
  const hungerRate = -100 / (table.hungerGameDays * GAME_DAY_S) * (mode === 'idle' ? table.idleHungerMul : 1);
  const energyRate = mode === 'sleep' ? 100 / table.sleepFullSeconds : (table.energyPerMinute[mode] || 0) / 60;
  return freezeData({ hunger: lazyValue(state.hunger, hungerRate, dt), energy: lazyValue(state.energy, energyRate, dt) });
});
export const effects = ruleFunction(stats => {
  if (!finite(stats?.hunger, stats?.energy)) return ruleError('invalid_needs');
  return Object.freeze({ moveMul: stats.hunger < 30 ? .9 : 1, canRun: stats.hunger > 0, heavyTaskMul: stats.energy < 30 ? .9 : 1 });
});
export const drinkTea = ruleFunction((table, stats) => finite(stats?.hunger, stats?.energy, table?.teaEnergy)
  ? freezeData({ hunger: clamp(stats.hunger), energy: clamp(stats.energy + table.teaEnergy) }) : ruleError('invalid_needs'));
export const refreshBuff = ruleFunction((state, now) => state && Number.isFinite(now) && Math.abs(now) < 8e15
  ? freezeData({ ...state, refreshedUntil: now + GAME_DAY_S * 1000 / 24 }) : ruleError('invalid_time'));
export const buffQuality = ruleFunction((tables, quality, state, now) => finite(quality, now, state?.refreshedUntil)
  ? clampQuality(tables.economy, quality * (now < state.refreshedUntil ? tables.needs.buff.qualityMul : 1)) : 0);
