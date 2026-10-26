// One-time content upgrade. Completed chapter receipts remain the authority.
export const STORY30_VERSION = 32;
export const STORY_RIDES = Object.freeze({
  S30_1: ['origin','linh_sang'],
  S30_2: ['linh_sang','truc_so'], S30_3: ['truc_so','sau_bien3'],
  S30_4: ['sau_bien3','yen_tra'], S30_5: ['yen_tra','phuc_anh'],
  V2_3: ['truc_so','sau_bien3'], V2_4: ['sau_bien3','phuc_anh'],
});
export function migrateStory30(quests) {
  const reset = new Set(Object.values(quests).filter(p => /^story\.[1-6]\.[1-3]$/.test(p.questId) && p.version < STORY30_VERSION)
    .map(p => p.questId.split('.')[1]));
  for (const p of Object.values(quests)) if (/^story\.[1-6]\.3$/.test(p.questId) && p.status === 'claimed') reset.delete(p.questId.split('.')[1]);
  return Object.fromEntries(Object.entries(quests).filter(([,p]) => !/^story\.[1-6]\.[1-3]$/.test(p.questId) || !reset.has(p.questId.split('.')[1])));
}
export const isStory30 = q => q?.kind === 'main' && q.version >= STORY30_VERSION && /^story\.[1-6]\.[1-3]$/.test(q.id);
// Ride entitlement follows the stable chapter receipt, including pre-v30 saves.
export function storyFarewellRide(progress) {
  if (progress?.status !== 'claimed') return null;
  if (progress.version > 32) return null;
  if (progress.version >= 32) return progress.questId === 'story.4.1' ? 'V2_3' : progress.questId === 'story.5.1' ? 'V2_4' : null;
  const chapter = /^story\.([1-4])\.3$/.exec(progress.questId)?.[1];
  return chapter ? `S30_${Number(chapter) + 1}` : null;
}
