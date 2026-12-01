import {relUnlocks} from '../npc.js';
export const unlocks = n => {
  const flags = relUnlocks(n);
  return {meetings: flags.meetings, title: flags.title, story: flags.personalStory};
};
