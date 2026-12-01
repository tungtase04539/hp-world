import { jobWage } from '../jobs3.js';
export const freezeData = Object.freeze(value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeData(child);
    Object.freeze(value);
  }
  return value;
});
export const ruleError = Object.freeze(code => Object.freeze({ ok: false, code }));
// Boundary guard: malformed host input never escapes as an exception or NaN.
export const ruleFunction = Object.freeze(fn => Object.freeze((...args) => {
  try {
    const value = fn(...args);
    return typeof value === 'number' && (!Number.isFinite(value) || value < 0) ? 0 : value;
  } catch { return ruleError('invalid_input'); }
}));
const nonnegative = x => Number.isFinite(x) && x >= 0;
const safeMoney = n => Number.isSafeInteger(Math.floor(n)) && n >= 0 ? Math.floor(n) : 0;
const ranks = Object.freeze(['hoc_viec', 'tho', 'tho_ca', 'chu']);
export const clampQuality = ruleFunction((table, q) => Number.isFinite(q) && nonnegative(table?.quality?.min) && nonnegative(table?.quality?.max)
  ? Math.max(table.quality.min, Math.min(table.quality.max, q)) : 0);
export const rankOf = ruleFunction((level, { hasVenue = false, rankCap = 'chu' } = {}) => {
  if (!Number.isInteger(level) || level < 1 || level > 10 || !ranks.includes(rankCap)) return ruleError('invalid_rank');
  const index = level < 4 ? 0 : level < 7 ? 1 : level < 10 || !hasVenue ? 2 : 3;
  return ranks[Math.min(index, ranks.indexOf(rankCap))];
});
export const u18Boost = ruleFunction((table, { playedMinutesToday } = {}) => {
  if (!nonnegative(playedMinutesToday) || !nonnegative(table?.u18?.firstMinutes) || !nonnegative(table?.u18?.xpBonus)) return ruleError('invalid_minutes');
  const active = playedMinutesToday < table.u18.firstMinutes;
  return Object.freeze({ active, jobXpMul: 1 + (active ? table.u18.xpBonus : 0), talentXpMul: 1 + (active ? table.u18.xpBonus : 0) });
});
// u18Minute is played minutes at interval START, or null for an adult. Split at day/origin boundaries.
export const jobXp = ruleFunction((table, { minutes, quality = 1, u18Minute = null, originBonus = false } = {}) => {
  if (!nonnegative(minutes) || !Number.isFinite(quality) || !nonnegative(table?.xpPerMinute) ||
    u18Minute !== null && !nonnegative(u18Minute) || typeof originBonus !== 'boolean') return 0;
  const q = clampQuality(table, quality);
  const boosted = u18Minute === null ? 0 : Math.min(minutes, Math.max(0, table.u18.firstMinutes - u18Minute));
  const xp = table.xpPerMinute * q * (minutes * (1 + (originBonus ? table.origin.xpBonus : 0)) + boosted * table.u18.xpBonus);
  return nonnegative(xp) && xp <= Number.MAX_SAFE_INTEGER ? xp : 0;
});
export const dailyCap = ruleFunction((table, accountAgeMs) => nonnegative(accountAgeMs) && table?.dailyCaps
  ? safeMoney(accountAgeMs < table.dailyCaps.firstAgeHours * 3600000 ? table.dailyCaps.first : table.dailyCaps.later) : 0);
export const groupMoneyBonus = ruleFunction((table, members, accountId) => {
  if (!Array.isArray(members) || typeof accountId !== 'string' || !Array.isArray(table?.groupMoney)) return 0;
  const real = members.filter(m => m && m.npc !== true && m.verified === true && typeof m.accountId === 'string' && typeof m.deviceId === 'string' && m.deviceId.length > 0);
  if (!real.some(m => m.accountId === accountId)) return 0;
  const accounts = new Map(real.map(m => [m.accountId, m.deviceId]));
  return table.groupMoney[Math.min(4, new Set(accounts.values()).size)] || 0;
});
export const talentXpMul = ruleFunction((table, { groupBonusPct = 0, u18Active = false } = {}) => {
  if (!nonnegative(groupBonusPct) || typeof u18Active !== 'boolean' || !nonnegative(table?.u18?.xpBonus)) return 0;
  return 1 + Math.min(100, groupBonusPct + (u18Active ? table.u18.xpBonus * 100 : 0)) / 100;
});
export const shiftPay = ruleFunction((table, args = {}) => {
  const { rank, seconds, quality = 1, modifiers = [], groupRealPlayers = 1,
    minutesWorkedToday = 0, earnedToday = 0, dailyCap: cap, afkMs = 0 } = args;
  if (!nonnegative(table?.rates?.[rank]) || ![seconds, minutesWorkedToday, earnedToday, afkMs].every(nonnegative) ||
    !Number.isFinite(quality) || !Number.isSafeInteger(groupRealPlayers) || groupRealPlayers < 0 || !nonnegative(cap) || cap < 1 ||
    !Array.isArray(modifiers) || !modifiers.every(nonnegative) || !nonnegative(table?.modifierCap) || !Array.isArray(table?.groupMoney)) return 0;
  const group = table.groupMoney[Math.min(4, groupRealPlayers)];
  const base = table.rates[rank] * seconds / 3600 * clampQuality(table, quality) *
    (1 + Math.min(modifiers.reduce((sum, m) => sum + m, 0), table.modifierCap)) * (1 + group);
  if (!Number.isFinite(base) || base > Number.MAX_SAFE_INTEGER) return 0;
  // Exact legacy decay, cap, AFK and floor; deliberately omit starter and secondJob.
  return safeMoney(jobWage({ base, minutesWorked: minutesWorkedToday, earnedToday, dailyCap: cap, afkMs }));
});
export const livingCostPerHour = ruleFunction((table, rank) => safeMoney(table?.livingPerHour?.[rank]));
export const ledgerLimit = ruleFunction((table, kind) => {
  if (typeof kind !== 'string' || !/^[a-z][a-z0-9_]*$/.test(kind)) return 0;
  return safeMoney(table?.ledger?.kinds?.[kind]?.limit ?? table?.ledger?.defaultCredit);
});
export const counterShiftPay = ruleFunction((table, args = {}) => nonnegative(args.customers) ? shiftPay(table, { ...args, rank: 'chu' }) : 0);
// cap is the remaining DAY budget plus already-held till; caller persists both atomically.
export const tillAccrual = ruleFunction((table, { cap, till, minutes, customers, priceFactor = 1, decor = 1, reputation = 1 } = {}) => {
  if (![cap, till, minutes, customers, priceFactor, decor, reputation].every(nonnegative) || !nonnegative(table?.passiveTotal)) return 0;
  const bounded = Math.min(cap, table.passiveTotal), room = Math.max(0, bounded - till);
  // G0 proposal: full utilisation fills one day's budget in 24 real hours. Flow changes speed only.
  const flow = Math.min(10, customers / 16) * Math.min(1.2, priceFactor) * Math.min(2, decor) * Math.min(2, reputation);
  return safeMoney(Math.min(room, bounded * minutes / 1440 * flow));
});
