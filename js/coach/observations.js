// Saved quest results are observations for lessons, never reward commands.
// Food is a one-time quest: there may be no new edge after eating early/reload.
export function savedLessonEvent(step, quests) {
  return step?.id === 'food' && quests.food === true ? 'food:eaten' : null;
}
