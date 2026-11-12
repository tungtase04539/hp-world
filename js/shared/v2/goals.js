import {freezeData} from './econ.js';
import {REL_LEVELS, npcId} from './npc.js';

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
