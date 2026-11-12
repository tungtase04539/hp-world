import {freezeData} from './econ.js';
import {REL_LEVELS, npcId} from './npc.js';
import {PLAYER_REP_VERSION, REP_THRESHOLDS} from './rep/player_rep.js';

export const GOALS_VERSION = 'goals/1';

// design/gameplay-v2/GDD.md:75, goal 2; owner decision #12:
// six chapters, Sổ >= 90%, Thợ in all four job groups, twenty NPCs at Thân or above.
export const GOAL_NGUOI_HAI_PHONG = freezeData({
  id: 'goal_nguoi_hai_phong', title: 'title_nguoi_hai_phong',
  criteria: {chapters: 6, soPct: 90, rankMin: 'tho',
    groups: ['port', 'food', 'transport', 'service'], npcMin: 'than', npcCount: 20},
});

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const ranks = ['hoc_viec', 'tho', 'tho_ca', 'chu']; // Same order as econ.rankOf.
const requiredChapters = Array.from({length: GOAL_NGUOI_HAI_PHONG.criteria.chapters}, (_, i) => `ch${i + 1}`);
function evaluation(have = {}) {
  const rule = GOAL_NGUOI_HAI_PHONG.criteria;
  const criteria = [['chapters', rule.chapters], ['soPct', rule.soPct],
    ['jobGroups', rule.groups.length], ['npcs', rule.npcCount]].map(([id, need]) =>
    ({id, have: have[id] ?? 0, need, met: (have[id] ?? 0) >= need}));
  return freezeData({met: criteria.every(row => row.met), criteria});
}

/** Story-reader facts plus soPct and a content-derived jobGroups {jobId: group}.
 * Only distinct ch1..ch6 count; ch0 is the origin introduction. No I/O or mutation.
 */
export function evaluateNguoiHaiPhong(facts) {
  try {
    if (!record(facts)) return evaluation();
    const rule = GOAL_NGUOI_HAI_PHONG.criteria, have = {};
    if (Array.isArray(facts.chaptersDone) && facts.chaptersDone.every(id => id === 'ch0' || requiredChapters.includes(id))) {
      have.chapters = new Set(facts.chaptersDone.filter(id => requiredChapters.includes(id))).size;
    }
    if (typeof facts.soPct === 'number' && Number.isFinite(facts.soPct) && facts.soPct >= 0 && facts.soPct <= 100) have.soPct = facts.soPct;
    if (record(facts.ranks) && record(facts.jobGroups) && Object.values(facts.ranks).every(rank => ranks.includes(rank))) {
      have.jobGroups = rule.groups.filter(group => Object.entries(facts.ranks).some(([job, rank]) =>
        Object.hasOwn(facts.jobGroups, job) && facts.jobGroups[job] === group && ranks.indexOf(rank) >= ranks.indexOf(rule.rankMin))).length;
    }
    if (record(facts.relLevels)) {
      const relationships = Object.entries(facts.relLevels), minimum = REL_LEVELS.findIndex(row => row.id === rule.npcMin);
      if (relationships.every(([id, level]) => id.startsWith('npc.') && npcId(id.slice(4)) === id && REL_LEVELS.some(row => row.id === level))) {
        have.npcs = relationships.filter(([, level]) => REL_LEVELS.findIndex(row => row.id === level) >= minimum).length;
      }
    }
    return evaluation(have);
  } catch { return evaluation(); }
}

// design/gameplay-v2/GDD.md:74, goal 1; owner decision #12. No monthly reset.
export const GOAL_GOC_PHO = freezeData({
  id: 'goc_pho', title: 'title_goc_pho',
  criteria: {townhouse: 1, boughtFront: 1, shopLevel: 3, zoneRep: REP_THRESHOLDS.cornerZone, homeZone: 1},
});

// NX169 preserves ledger keys verbatim. Case is the only zone equivalence here;
// in particular, cho_sat is not silently reassigned to k3.
export function normalizeGoalZone(zone) {
  return typeof zone === 'string' && /^k[1-8]$/i.test(zone) ? zone.toLowerCase() : null;
}

function cornerEvaluation(townhouse = false, lot = null, homeZone = null, zoneRep = 0) {
  const zone = normalizeGoalZone(lot?.zone), resolved = normalizeGoalZone(homeZone);
  const have = {townhouse: Number(townhouse), boughtFront: Number(!!lot),
    shopLevel: Number.isSafeInteger(lot?.level) && lot.level >= 1 ? lot.level : 0,
    zoneRep, homeZone: Number(!!resolved && !!zone && resolved === zone)};
  const criteria = Object.entries(GOAL_GOC_PHO.criteria).map(([id, need]) => ({
    id, have: have[id], need, met: have[id] >= need,
    ...(id === 'homeZone' && !resolved ? {blocked: 'home_zone_undefined'} : {}),
  }));
  return freezeData({met: criteria.every(row => row.met), criteria, lotId: lot?.id ?? null});
}

/** Account-scoped homes and lots, each front's account-owned upgrade level,
 * NX169/NX198 playerRep read snapshot, and an explicitly resolved homeZone.
 * Evaluate each bought front independently, returning the best progress and ID.
 * G7 js/shared/home.js:homeCostHolding and js/v2/solo/home.js:view treat
 * legacy_free/free as owned (non-rent); rented homes never satisfy this goal.
 */
export function evaluateGocPho(facts) {
  try {
    if (!record(facts)) return cornerEvaluation();
    const townhouse = Array.isArray(facts.homes) && facts.homes.some(home =>
      home?.houseId === 'townhouse' && ['buy', 'legacy_free', 'free'].includes(home.hold));
    const lots = Array.isArray(facts.lots) ? facts.lots.filter(lot =>
      lot?.kind === 'front' && lot.hold === 'buy' && typeof lot.id === 'string' &&
      /^lot\.k[1-8]\.[a-z0-9_]+$/.test(lot.id) && normalizeGoalZone(lot.zone)) : [];
    const zones = facts.playerRep?.schema === PLAYER_REP_VERSION && record(facts.playerRep.zones)
      ? Object.entries(facts.playerRep.zones) : [];
    if (zones.some(([, value]) => !Number.isSafeInteger(value) || value < 0)) return cornerEvaluation(townhouse, null, facts.homeZone);
    const candidates = lots.map(lot => {
      const reputation = zones.filter(([zone]) => normalizeGoalZone(zone) === normalizeGoalZone(lot.zone))
        .reduce((sum, [, value]) => sum + value, 0);
      return cornerEvaluation(townhouse, lot, facts.homeZone, Number.isSafeInteger(reputation) ? reputation : 0);
    });
    const completed = result => result.criteria.filter(row => row.met).length;
    candidates.sort((a, b) => completed(b) - completed(a) ||
      b.criteria[3].have - a.criteria[3].have || b.criteria[2].have - a.criteria[2].have ||
      (a.lotId < b.lotId ? -1 : a.lotId > b.lotId ? 1 : 0));
    return candidates[0] ?? cornerEvaluation(townhouse, null, facts.homeZone);
  } catch { return cornerEvaluation(); }
}
