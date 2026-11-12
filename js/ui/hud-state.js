// Pure HUD preferences; no gameplay or account credentials are stored here.
export const GROUPS = ['left', 'right', 'top', 'map', 'bottom'];
export const DEFAULT_KEYS = {left:'F1',right:'F2',top:'F3',map:'F4',bottom:'F5',all:'F6',stroll:'F7'};
export function preferences(value = {}, portrait = false) {
  if (!value || typeof value !== 'object') value = {};
  const collapsed = {}, manual = {};
  for (const id of GROUPS) {
    collapsed[id] = typeof value.collapsed?.[id] === 'boolean' ? value.collapsed[id] : portrait && ['right','top','bottom'].includes(id);
    manual[id] = value.manual?.[id] === true;
  }
  // F1–F10 are unused by game controls. Restrict remapping to this reserved bank.
  const keys = {...DEFAULT_KEYS}, used = new Set();
  for (const id of Object.keys(keys)) {
    const k = value.keys?.[id];
    if (/^F(?:[1-9]|10)$/.test(k) && !used.has(k)) { keys[id] = k; used.add(k); }
    else keys[id] = null;
  }
  for (const id of Object.keys(keys)) if (!keys[id]) {
    keys[id] = Object.values(DEFAULT_KEYS).concat(['F8','F9','F10']).find(k => !used.has(k)); used.add(keys[id]);
  }
  return {collapsed, manual, keys, auto:value.auto !== false, large:value.large === true};
}
export function folded(prefs, id, strolling) {
  return prefs.collapsed[id] || (strolling && !prefs.manual[id]);
}
