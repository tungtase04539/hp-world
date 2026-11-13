import {contentText, uiFormat} from '../../shared/ui_text.js';

// Template selections refer to registered copy; only free entries need moderation.
export function templateText(table, ids, lang) {
  const opener=table.openers.findIndex(row=>row.id===ids?.o), target=table.targets.findIndex(row=>row.id===ids?.t), wish=table.wishes.findIndex(row=>row.id===ids?.w);
  if (Math.min(opener,target,wish)<0) return null;
  return uiFormat(contentText(table,'pattern',lang),{opener:contentText(table,['openers',opener],lang),target:contentText(table,['targets',target],lang),wish:contentText(table,['wishes',wish],lang)});
}
