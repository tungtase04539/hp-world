import {contentText, userText} from '../../shared/ui_text.js';
import {checkBoardText, latestLines} from '../board/rules.js';
import {groupByKhoa} from '../wall/wall.js';

// NQ15 may feed remote entries here without taking ownership of either surface.
export function feedBoardLines({entries = [], seed, templates, lang, canFreeSay = false}) {
  const rows = [...entries].sort((a,b) => (b.at ?? 0) - (a.at ?? 0)).concat(seed);
  const messages = [], schoolNames = templates.schoolNames;
  for (const row of rows) {
    const line = latestLines({entries:row.kind ? [row] : [], seed:row.kind ? [] : [row], templates, lang, n:1})[0];
    const freeSay = Boolean(row.kind !== 'free' || canFreeSay);
    const text = userText(checkBoardText(line, {freeSay, schoolNames}));
    if (!text || !Object.hasOwn(templates.signatures,row.sig)) continue;
    messages.push({text, sig:contentText(templates,['signatures',row.sig],lang)});
    if (messages.length === 12) break;
  }
  return messages.reverse();
}

export function feedWallPanels({entries = [], seed}) { return groupByKhoa(entries, seed.marks); }
