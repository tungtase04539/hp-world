import GUIDE from '../../content/match4v4/guide.json' with { type: 'json' };
import CARDS from '../../content/match4v4/cards.json' with { type: 'json' };
import HUD from '../../content/match4v4/hud.json' with { type: 'json' };
import QUICK from '../../content/match4v4/quick.json' with { type: 'json' };
import { contentTable, contentText, uiFormat } from '../shared/ui_text.js';
export const content = Object.freeze({guide:contentTable(GUIDE, 'content/match4v4/guide.json'),
  cards:contentTable(CARDS, 'content/match4v4/cards.json'),hud:contentTable(HUD, 'content/match4v4/hud.json'),
  quick:contentTable(QUICK, 'content/match4v4/quick.json')});
export const language = () => globalThis.document?.documentElement?.lang === 'en' ? 'en' : 'vi';
export function copy(key, vars, lang = language()) {
  const text = contentText(content.hud, ['strings', key], lang);
  return vars ? uiFormat(text, vars) : text;
}
