// Presentation only: never changes quest eligibility, rewards or saved progress.
export const QUEST_TABS = Object.freeze(['tour', 'daily', 'optional']);
export function questTab(params = {}) {
  if (params.story || params.section === 'resident' || params.step) return 'tour';
  return QUEST_TABS.includes(params.tab) ? params.tab : 'tour';
}
export function inQuestTab(quest, tab) {
  if (tab === 'tour') return quest.kind === 'main';
  if (tab === 'daily') return quest.kind === 'daily';
  return !['main', 'daily'].includes(quest.kind);
}
export function stampSelection(catalog, owned, selected) {
  return catalog.find(s => s.id === selected) || catalog.find(s => !owned.includes(s.id)) || catalog[0];
}
