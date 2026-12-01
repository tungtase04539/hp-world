import {freezeData, ruleError, ruleFunction} from '../econ.js';
import {relLevel} from './rel.js';

export const TRI_KY_VERSION = 'tri-ky/1';

export const triKyTitleId = ruleFunction(npcId => {
  const match = typeof npcId === 'string' && /^npc\.([a-z0-9_]+)$/.exec(npcId);
  return match && match[0] === npcId ? 'title_tri_ky_' + match[1] : ruleError('invalid_npc_id');
});

export const triKyEligible = Object.freeze(points => relLevel(points) === 'tri_ky');

const titleText = {vi: 'Tri kỷ của ', en: 'Kindred spirit of '};
export const triKyTitleText = ruleFunction((name, lang = 'vi') => titleText[lang === 'en' ? 'en' : 'vi'] + name);

/** Accept the shared NPC projection and raw DB rows without changing either. */
export const triKyAwards = ruleFunction(relRows => {
  const titles = new Set();
  for (const row of Array.isArray(relRows) ? relRows : []) {
    if (!triKyEligible(row?.points)) continue;
    const title = triKyTitleId(row?.npcId ?? row?.npc_id);
    if (typeof title === 'string') titles.add(title);
  }
  return freezeData([...titles].sort());
});
