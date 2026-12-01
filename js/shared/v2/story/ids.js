import { freezeData } from '../econ.js';
import { INTERIM_JOB_IDS } from '../npc.js';

export const GROUP_IDS = freezeData({ cang: 'port', am_thuc: 'food', van_tai: 'transport', dich_vu: 'service' });
export const storyId = Object.freeze(value => {
  if (typeof value !== 'string' || !/^[a-z0-9_.]{1,96}$/i.test(value)) throw new TypeError('invalid_story_id');
  return value.toLowerCase();
});
export const chapterQuestId = Object.freeze(scene => storyId(`v2story.${scene}`));
export const sideQuestId = Object.freeze(scene => storyId(`v2side.${scene}`));
export const taskQuestId = Object.freeze(template => storyId(`v2vp.${template}`));
export const dialogueId = Object.freeze(scene => storyId(`v2d.${scene}`));
export const jobId = Object.freeze(id => Object.hasOwn(INTERIM_JOB_IDS, id) ? INTERIM_JOB_IDS[id] : null);
export const assertInjectiveIds = Object.freeze(ids => {
  const seen = new Set();
  for (const id of ids) {
    const normalized = storyId(id);
    if (seen.has(normalized)) throw new TypeError(`duplicate_story_id:${normalized}`);
    seen.add(normalized);
  }
  return true;
});
