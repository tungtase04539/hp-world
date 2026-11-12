import { definePlugin, scoreLog } from '../jobs_api.js';
import { shiftPay, jobXp, dailyCap, u18Boost, talentXpMul, clampQuality, groupMoneyBonus, freezeData, ruleFunction, ruleError } from '../econ.js';
import { normalizeLog, logLimits, idleGapMs } from './score_util.js';
import { vnDay } from '../clock.js';

const jobRow = (tables, id) => tables?.jobs?.rows?.find(r => r.id === id);
const maximum = (tables, id, task) => Math.min((jobRow(tables, id)?.shiftMinutes?.[1] ?? 8) * 60,
  Number.isFinite(task?.maxDurationS) && task.maxDurationS > 0 ? task.maxDurationS : Infinity,
  Number.isFinite(task?.maxDurationMs) && task.maxDurationMs > 0 ? task.maxDurationMs / 1000 : Infinity);

const jsonData = (value, seen = new Set()) => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (!value || typeof value !== 'object' || seen.has(value) ||
      ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value)) ||
      Reflect.ownKeys(value).some(key => typeof key === 'symbol')) return false;
  seen.add(value);
  const valid = Object.values(value).every(child => jsonData(child, seen));
  seen.delete(value);
  return valid;
};
export const trustedContext = ruleFunction(ctx => {
  const empty = () => freezeData({position: null, vehicle: null, weather: null});
  if (!ctx || typeof ctx !== 'object') return empty();
  try {
    const point = ctx.position, suppliedVehicle = ctx.vehicle, rain = ctx.weather?.rain;
    const x = point?.x, z = point?.z;
    const position = Number.isFinite(x) && Number.isFinite(z) ? {x, z} : null;
    let vehicle = null;
    if (Number.isFinite(suppliedVehicle) || typeof suppliedVehicle === 'string' && suppliedVehicle.length <= 32) vehicle = suppliedVehicle;
    else if (suppliedVehicle && typeof suppliedVehicle === 'object' &&
        [Object.prototype, null].includes(Object.getPrototypeOf(suppliedVehicle)) && jsonData(suppliedVehicle) &&
        new TextEncoder().encode(JSON.stringify(suppliedVehicle)).length <= 512) vehicle = structuredClone(suppliedVehicle);
    return freezeData({position, vehicle, weather: typeof rain === 'boolean' ? {rain} : null});
  } catch { return empty(); }
});

export const createJobHost = Object.freeze(({tables, plugins = []} = {}) => {
  if (!tables?.economy || !tables?.jobs || !tables?.ranks) throw TypeError('jobs4_tables');
  const all = plugins instanceof Map ? [...plugins.values()] : Array.isArray(plugins) ? plugins : Object.values(plugins);
  const registered = new Map();
  for (const input of all) {
    const plugin = definePlugin(input);
    if (!plugin.id || registered.has(plugin.id)) throw TypeError('invalid_plugin');
    if ('validate' in plugin && typeof plugin.validate !== 'function' ||
        'acceptPolicy' in plugin && plugin.acceptPolicy !== 'required') throw TypeError('invalid_plugin');
    registered.set(plugin.id, plugin);
  }
  const makeOffer = ruleFunction(({jobId, seed, rank, ctx = {}} = {}) => {
    const plugin = registered.get(jobId);
    if (!plugin) return ruleError('plugin_unavailable');
    // Same context boundary as the G0 harness, including injected callbacks.
    // Plugin methods are pure by contract; only task output is persisted.
    const task = plugin.makeTask(seed, rank, ctx);
    if (task?.ok === false) return task;
    const minDurationS = plugin.minDurationS(task);
    if (!Number.isFinite(minDurationS) || minDurationS < 0 || minDurationS > maximum(tables, jobId, task)) return ruleError('invalid_task_duration');
    return freezeData({jobId, rank, seed, task: structuredClone(task), minDurationS, roles: [...plugin.roles]});
  });
  const evaluate = ruleFunction(({jobId, task, events, elapsedS, afkMs = 0, ctx} = {}) => {
    const plugin = registered.get(jobId), normalized = normalizeLog(events, logLimits(tables.jobs));
    const invalid = flags => freezeData({valid: false, quality: 0, flags, verifiedMinutes: 0});
    if (!plugin || !Array.isArray(normalized)) return invalid([normalized?.code ?? 'plugin_unavailable']);
    if (![elapsedS, afkMs].every(n => Number.isFinite(n) && n >= 0)) return invalid(['invalid_duration']);
    const flags = [];
    let minimum;
    try { minimum = plugin.minDurationS(task); } catch { return invalid(['plugin_error']); }
    if (!Number.isFinite(minimum) || minimum < 0) return invalid(['invalid_task_duration']);
    if (elapsedS < minimum) flags.push('too_short');
    if (normalized.some(e => e.atMs > elapsedS * 1000)) flags.push('future_event');
    if (Math.max(afkMs, idleGapMs(normalized, elapsedS)) >= tables.economy.afkMs) flags.push('afk');
    // G0's interface permits scorer-specific fields (the dummy uses `value`).
    // Keep them intact for scoring; normalizeLog is the public envelope projection.
    if (typeof plugin.validate === 'function') {
      let flag;
      try {
        const result = plugin.validate(freezeData(structuredClone(events)), freezeData(structuredClone(task)), trustedContext(ctx));
        if (typeof result?.then === 'function') { Promise.resolve(result).catch(() => {}); flag = 'plugin_error'; }
        else if (result?.ok !== true) flag = typeof result?.code === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(result.code) ? result.code : 'invalid_trusted_context';
      } catch { flag = 'plugin_error'; }
      if (flag) return invalid([...new Set([...flags, flag])]);
    }
    const scored = scoreLog(tables.jobs, plugin, events, task);
    if (scored?.valid !== true) flags.push(...(scored?.flags ?? [scored?.code ?? 'invalid_score']));
    if (flags.length || scored?.valid !== true) return invalid([...new Set(flags)]);
    return freezeData({valid: true, quality: clampQuality(tables.economy, scored.quality), flags: [...scored.flags],
      verifiedMinutes: Math.min(elapsedS, maximum(tables, jobId, task)) / 60});
  });
  return Object.freeze({makeOffer, evaluate, plugin: Object.freeze(id => registered.get(id) ?? null),
    requiresAcceptPolicy: Object.freeze(id => registered.get(id)?.acceptPolicy === 'required'),
    jobIds: Object.freeze([...registered.keys()])});
});

export const settle = ruleFunction((tables, {evaluation, rank, jobId, modifiers = [], groupRealPlayers = 1,
  minutesWorkedToday = 0, earnedToday = 0, accountAgeMs = 0, afkMs = 0, playedMinutesToday = 0,
  isMinor = false, groupBonusPct = 0, roleShare = 1, fromMs, toMs, detail = false} = {}) => {
  const cap = detail === true ? dailyCap(tables?.economy, accountAgeMs) : 0;
  const details = detail === true ? {dailyCap: cap,
    dailyRoomBefore: Number.isFinite(earnedToday) ? Math.max(0, Math.floor(cap - earnedToday)) : 0} : {};
  const zero = () => freezeData({money: 0, jobXp: 0, talentXpMul: 1, u18Active: false, ...details});
  if (evaluation?.valid !== true || !jobRow(tables, jobId) || !Number.isFinite(evaluation.verifiedMinutes) ||
      evaluation.verifiedMinutes < 0 || !Number.isFinite(afkMs) || afkMs < 0 || afkMs >= tables.economy.afkMs ||
      !Number.isFinite(roleShare) || roleShare < 0) return zero();
  const minutes = Math.min(evaluation.verifiedMinutes, maximum(tables, jobId) / 60);
  // G0 jobXp takes played minutes at interval START. A VN midnight resets
  // that counter; split verified duration, then floor XP once for the shift.
  let intervals = [{minutes, playedMinutesToday}];
  if (isMinor && Number.isFinite(fromMs) && Number.isFinite(toMs)) {
    if (fromMs > toMs || minutes * 60000 - (toMs - fromMs) > 1e-6) return zero();
    intervals = [];
    const end = Math.min(toMs, fromMs + minutes * 60000);
    for (let cursor = fromMs; cursor < end;) {
      const midnight = Date.parse(`${vnDay(cursor)}T00:00:00+07:00`) + 24 * 3600000;
      if (!Number.isFinite(midnight) || midnight <= cursor) return zero();
      const next = Math.min(end, midnight);
      intervals.push({minutes: (next - cursor) / 60000, playedMinutesToday: cursor === fromMs ? playedMinutesToday : 0});
      cursor = next;
    }
  }
  const u18Active = isMinor && intervals.some(interval => interval.minutes > 0 &&
    u18Boost(tables.economy, interval).active === true);
  // Scaling the table rate applies role share BEFORE G0's single final floor,
  // decay and soft cap, without copying their formulas or changing XP duration.
  const economy = roleShare === 1 ? tables.economy : {...tables.economy,
    rates: {...tables.economy.rates, [rank]: tables.economy.rates[rank] * roleShare}};
  const money = shiftPay(economy, {rank, seconds: minutes * 60, quality: evaluation.quality, modifiers,
    groupRealPlayers, minutesWorkedToday, earnedToday, dailyCap: dailyCap(tables.economy, accountAgeMs), afkMs});
  const xp = intervals.reduce((sum, interval) => sum + jobXp(tables.economy, {minutes: interval.minutes,
    quality: evaluation.quality, u18Minute: isMinor ? interval.playedMinutesToday : null, originBonus: false}), 0);
  return freezeData({money, jobXp: Math.floor(xp),
    talentXpMul: talentXpMul(tables.economy, {groupBonusPct, u18Active}), u18Active, ...details});
});

// G0 roles are strings. Optional roleShares is metadata, not a second plugin API.
export const roleShares = ruleFunction(plugin => {
  const roles = definePlugin(plugin).roles;
  if (!roles) return ruleError('invalid_plugin');
  const weights = roles.map(id => plugin.roleShares?.[id] ?? 1);
  if (weights.some(n => !Number.isFinite(n) || n < 0)) return ruleError('invalid_role_share');
  const mean = weights.reduce((a, b) => a + b, 0) / weights.length;
  if (!(mean > 0)) return ruleError('invalid_role_share');
  return freezeData(roles.map((id, i) => ({id, share: weights[i] / mean})));
});
export const groupOutcome = ruleFunction((tables, {members, roles} = {}) => {
  if (!Array.isArray(members) || !Array.isArray(roles)) return ruleError('invalid_group');
  const valid = members.filter(m => m.npc !== true && m.evaluation?.valid === true);
  const quality = valid.length ? clampQuality(tables.economy, valid.reduce((n, m) => n + m.evaluation.quality, 0) / valid.length) : 0;
  const evidence = members.map(m => ({accountId: m.accountId, deviceId: m.deviceId, verified: m.evaluation?.valid === true, npc: m.npc === true}));
  return freezeData({quality, payments: members.filter(m => m.npc !== true).map(m => {
    const bonus = groupMoneyBonus(tables.economy, evidence, m.accountId);
    const groupRealPlayers = Math.max(0, tables.economy.groupMoney.indexOf(bonus));
    return {accountId: m.accountId, quality: m.evaluation?.valid === true ? quality : 0, groupRealPlayers, bonus,
      roleShare: roles.find(r => r.id === m.role)?.share ?? 1};
  })});
});
