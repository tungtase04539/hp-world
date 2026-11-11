import {ICON_NAMES, ICON_ALIASES} from './icon-catalog.js';
export function resolveIconName(key) {
  const name = ICON_ALIASES[key] || key;
  if (!ICON_NAMES.includes(name)) throw Error('missing_fixture_icon');
  return name;
}
