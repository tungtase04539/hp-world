export { BOARD_MAX_CHARS, checkBoardText } from '../../shared/board_text.js';

const language = lang => lang === 'en' ? 'en' : 'vi';

export function composeTemplate(templates, { o, t, w } = {}, lang = 'vi') {
  const key = language(lang);
  const parts = {
    opener: templates?.openers?.find(row => row.id === o)?.[key],
    target: templates?.targets?.find(row => row.id === t)?.[key],
    wish: templates?.wishes?.find(row => row.id === w)?.[key],
  };
  const pattern = templates?.pattern?.[key];
  if (typeof pattern !== 'string' || Object.values(parts).some(value => typeof value !== 'string')) return null;
  return pattern.replace(/\{(opener|target|wish)\}/g, (_, part) => parts[part]).normalize('NFC');
}

export function listCombos(templates) {
  const result = [];
  for (const o of templates?.openers ?? []) {
    for (const t of templates?.targets ?? []) {
      for (const w of templates?.wishes ?? []) result.push({ o: o.id, t: t.id, w: w.id });
    }
  }
  return result;
}

export function latestLines({ entries = [], seed = [], templates, n = 4, lang = 'vi' } = {}) {
  const limit = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 4;
  if (!limit) return [];
  const key = language(lang), result = [];
  const ordered = entries.slice().sort((a, b) => (b?.at ?? 0) - (a?.at ?? 0));
  for (const row of [...ordered, ...seed]) {
    const text = row?.kind === 'tpl' ? composeTemplate(templates, row.tpl, key)
      : typeof row?.text === 'string' ? row.text : row?.text?.[key];
    if (typeof text !== 'string' || !text.trim()) continue;
    result.push(text.normalize('NFC'));
    if (result.length === limit) break;
  }
  return result;
}
