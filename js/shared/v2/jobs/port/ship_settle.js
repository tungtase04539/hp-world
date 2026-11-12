// Mixed-job planning only. G0 owns every money/XP formula; G2 owns settlement.
import { freezeData, groupMoneyBonus } from '../../econ.js';
import { settle } from '../host.js';
import { jobRankState } from '../rank.js';
import { PORT_DESIGN } from './design.js';

export const SHIP_ROLE_JOBS = freezeData({ lai_cau: 'lai_cau', ra_hieu: 'boc_xep', chang_buoc: 'boc_xep', xe_tai: 'xe_tai' });
const finite = Number.isFinite;
const nonnegative = n => finite(n) && n >= 0;
const id = s => typeof s === 'string' && /^[a-zA-Z0-9_:-]{1,160}$/.test(s);
const failure = code => freezeData({ ok: false, code });

export const planMixedSettlement = Object.freeze(({ roleJobs, members, tables, modifiers = [] } = {}) => {
  if (!roleJobs || Array.isArray(roleJobs) || !Array.isArray(members) || !tables?.economy || !tables?.jobs?.rows || !tables?.ranks?.rows ||
    !Array.isArray(modifiers) || !modifiers.every(nonnegative)) return failure('invalid_settlement');
  if (Object.entries(roleJobs).some(([role, job]) => !id(role) || !tables.jobs.rows.some(row => row.id === job))) return failure('invalid_role_jobs');
  const seen = new Set();
  for (const m of members) {
    if (!m || !Object.hasOwn(roleJobs, m.role) || (m.npc !== true && (!id(m.accountId) || seen.has(m.accountId)))) return failure('invalid_members');
    if (m.npc !== true) seen.add(m.accountId);
  }
  const prepared = members.map(m => {
    const flags = [], jobId = roleJobs[m.role];
    const rank = jobRankState(tables, { jobId, xp: m.xp, hasVenue: m.hasVenue === true });
    if (m.npc === true) flags.push('npc');
    if (m.withdrawn === true) flags.push('withdrawn');
    if (m.afk === true || !nonnegative(m.afkMs) || m.afkMs >= tables.economy.afkMs) flags.push('afk');
    if (m.verified !== true || m.evaluation?.valid !== true || !nonnegative(m.evaluation?.verifiedMinutes) ||
      !finite(m.evaluation?.quality) || m.evaluation.quality < tables.economy.quality.min || m.evaluation.quality > tables.economy.quality.max) flags.push('invalid_evaluation');
    if (!rank.rank) flags.push('invalid_rank');
    if (!['earnedToday', 'minutesWorkedToday', 'accountAgeMs', 'playedMinutesToday'].every(k => nonnegative(m[k])) ||
      typeof m.isMinor !== 'boolean' || !Array.isArray(m.modifiers ?? modifiers) || !(m.modifiers ?? modifiers).every(nonnegative)) flags.push('invalid_member_context');
    return { m, jobId, rank: rank.rank ?? null, flags, valid: flags.length === 0 };
  });
  const eligible = prepared.filter(p => p.valid);
  // Empty eligibility is observable independently of a finite bus-compatible quality.
  const quality = eligible.length ? eligible.reduce((sum, p) => sum + p.m.evaluation.quality, 0) / eligible.length : tables.economy.quality.min;
  const evidence = prepared.map(p => ({ accountId: p.m.accountId ?? null, deviceId: p.m.deviceId ?? null, npc: p.m.npc === true, verified: p.valid }));
  const devices = new Set(evidence.filter(m => m.verified && !m.npc && typeof m.deviceId === 'string' && m.deviceId.length).map(m => m.deviceId));
  const results = [];
  for (const p of prepared) {
    const { m, jobId, rank, valid, flags } = p;
    const included = valid && typeof m.deviceId === 'string' && m.deviceId.length > 0;
    const groupRealPlayers = included ? devices.size : 0;
    const groupBonus = groupMoneyBonus(tables.economy, evidence, m.accountId);
    if (!finite(groupBonus) || tables.economy.groupMoney[Math.min(4, groupRealPlayers)] !== groupBonus) return failure('group_bonus_contract');
    const reward = valid ? settle(tables, {
      evaluation: { ...m.evaluation, quality }, rank, jobId, modifiers: m.modifiers ?? modifiers, groupRealPlayers,
      minutesWorkedToday: m.minutesWorkedToday, earnedToday: m.earnedToday, accountAgeMs: m.accountAgeMs,
      afkMs: m.afkMs, playedMinutesToday: m.playedMinutesToday, isMinor: m.isMinor, detail: true
    }) : { money: 0, jobXp: 0, talentXpMul: 1, u18Active: false };
    if (!nonnegative(reward.money) || !nonnegative(reward.jobXp)) return failure('settle_contract');
    // Informational receipt flags: eligibility and the real crew were fixed above.
    if (valid) {
      if (m.earnedToday >= reward.dailyCap) flags.push('daily_soft_cap');
      else if (reward.dailyCap <= m.earnedToday + reward.money) flags.push('daily_cap_crossed');
    }
    results.push({ accountId: m.accountId ?? null, role: m.role, jobId, rank, valid, flags, quality,
      verifiedMinutes: valid ? m.evaluation.verifiedMinutes : 0, groupRealPlayers, groupBonus, ...reward });
  }
  return freezeData({ valid: eligible.length > 0, quality, members: results,
    money: results.reduce((sum, m) => sum + m.money, 0), jobXp: results.reduce((sum, m) => sum + m.jobXp, 0) });
});

export const planShipSettlement = Object.freeze(options => {
  if (!Array.isArray(options?.members)) return failure('invalid_settlement');
  const order = options.tables?.ranks?.rows?.map(row => row.id) ?? [];
  const minimum = { lai_cau: 'tho', xe_tai: 'tho_ca', ra_hieu: PORT_DESIGN.ownerDefaults.stevedoreRoleMinimumRank, chang_buoc: PORT_DESIGN.ownerDefaults.stevedoreRoleMinimumRank };
  const members = options.members.map(m => {
    const rank = jobRankState(options.tables, { jobId: SHIP_ROLE_JOBS[m.role], xp: m.xp, hasVenue: m.hasVenue === true });
    return order.indexOf(rank.rank) >= order.indexOf(minimum[m.role]) && order.includes(rank.rank) ? m
      : { ...m, evaluation: { ...m.evaluation, valid: false, flags: [...(m.evaluation?.flags ?? []), 'ineligible_role'] } };
  });
  return planMixedSettlement({ ...options, members, roleJobs: SHIP_ROLE_JOBS });
});
