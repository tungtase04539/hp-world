import { freezeData } from '../econ.js';
import { chapterQuestId } from './ids.js';

export const LEGACY_SIDE_ARC = freezeData({ id: 's_tuan_dau_linh',
  title: { vi: 'Tuần đầu với Linh', en: 'The First Week with Linh' },
  quests: Array.from({ length: 6 }, (_, chapter) => Array.from({ length: 3 }, (_, scene) => `story.${chapter + 1}.${scene + 1}`)).flat(),
});
export const chapterClaims = Object.freeze(chapters => freezeData(chapters.map(chapter => {
  const lastQuestId = chapterQuestId(chapter.scenes.at(-1).id);
  return { chapter: chapter.id, lastQuestId, milestone: `${lastQuestId}.claimed`,
    talentBranch: [...chapter.unlocks.talentBranch],
    legacyMilestone: chapter.chapter >= 1 && chapter.chapter <= 6 ? `story.${chapter.chapter}.3.claimed` : null };
})));
